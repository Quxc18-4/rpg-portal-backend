import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { marketApi } from '../../../api/services/market.api';
import { useAsyncData } from '../../../hooks/useAsyncData';
import { useAuth } from '../../../hooks/useAuth';
import CurrencyDisplay from '../../../components/rpg/CurrencyDisplay';
import StatusTag from '../../../components/ui/StatusTag';

const MIN_BET_COPPER = 10;
const DEFAULT_MAX_BET_COPPER = 204800; // 50 Vàng
const DEFAULT_MAX_MULTIPLIER = 5;
const COPPER_PER_SILVER = 64;
const COPPER_PER_GOLD = 4096;
const REFRESH_COOLDOWN_SECONDS = 3;

function computeProgressiveTaxRate(totalPool) {
  if (totalPool >= 204800) return 0.12;
  if (totalPool >= 40960) return 0.08;
  return 0.05;
}

function translateBetError(err, lang) {
  const code = err?.response?.data?.message || err?.messageKey || err?.message || '';
  const upper = String(code).toUpperCase();

  if (upper.includes('BET_SELF_NOT_ALLOWED')) {
    return lang === 'vi'
      ? 'Không thể tự đặt cược cho chính mình để tránh thao túng tiến độ.'
      : 'Self-betting is prohibited to prevent race manipulation.';
  }
  if (upper.includes('BET_INSUFFICIENT_RACERS')) {
    return lang === 'vi'
      ? 'Cần ít nhất 2 người chơi đang góp vốn để mở kèo dự đoán.'
      : 'At least 2 active racers are required to open betting.';
  }
  if (upper.includes('BET_OPPOSITE_SIDE_LOCKED')) {
    return lang === 'vi'
      ? 'Bạn đã chọn một ứng viên khác trong kỳ này. Không được phép đặt chéo 2 cửa.'
      : 'You already backed another candidate in this round. Cross-side betting is locked.';
  }
  if (upper.includes('BET_MAX_CAP_EXCEEDED')) {
    return lang === 'vi'
      ? 'Vượt trần cược tối đa 50 Vàng (204,800 Đồng) cho mỗi người trong một kỳ.'
      : 'Exceeds the 50 Gold (204,800 Copper) stake cap per player per round.';
  }
  if (upper.includes('BET_COOLDOWN_ACTIVE')) {
    return lang === 'vi'
      ? 'Vui lòng chờ 15 giây giữa các lần đặt cược trên cùng một mặt hàng.'
      : 'Please wait 15 seconds between bets on the same item pool.';
  }
  if (upper.includes('BET_PENDING_IN_PROGRESS')) {
    return lang === 'vi'
      ? 'Bạn đang có 1 phiếu cược chờ server game trừ tiền (PENDING_DEBIT). Vui lòng đợi ~3 giây.'
      : 'You already have a bet awaiting in-game debit (PENDING_DEBIT). Please wait ~3s.';
  }
  if (upper.includes('BET_LOCKED_THRESHOLD')) {
    return lang === 'vi'
      ? 'Kèo đã khóa vì người dẫn đầu đạt >= 70% hoặc đang chờ hệ thống chốt kết quả.'
      : 'Betting is locked because the leader reached >= 70% or settlement is pending.';
  }
  if (upper.includes('BET_INVALID_AMOUNT')) {
    return lang === 'vi'
      ? `Số tiền cược không hợp lệ (tối thiểu ${MIN_BET_COPPER} Đồng).`
      : `Invalid bet amount (minimum ${MIN_BET_COPPER} Copper).`;
  }
  if (upper.includes('BET_INVALID_CANDIDATE')) {
    return lang === 'vi'
      ? 'Ứng viên được chọn không hợp lệ hoặc chưa góp vốn vào giấy phép này.'
      : 'Selected candidate is invalid or has no active contribution.';
  }
  return err?.response?.data?.message || err?.message || 'ERROR';
}

export default function LicenseBetModal({ license, onClose, onBetSuccess, lang = 'vi' }) {
  const { user } = useAuth();
  const itemId = license?.itemId;

  const [selectedCandidateUuid, setSelectedCandidateUuid] = useState('');
  const [totalCopper, setTotalCopper] = useState(64);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitReceipt, setSubmitReceipt] = useState(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshCooldown, setRefreshCooldown] = useState(0);

  const {
    data: poolData,
    loading,
    error: loadError,
    reload: reloadPool,
  } = useAsyncData(
    () => marketApi.getLicenseBettingPool(itemId),
    [itemId],
    { immediate: Boolean(itemId) }
  );

  // Cooldown 3 giây cho nút làm mới thủ công
  useEffect(() => {
    if (refreshCooldown <= 0) return undefined;
    const timer = setTimeout(() => {
      setRefreshCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [refreshCooldown]);

  const handleManualRefresh = () => {
    if (loading || refreshCooldown > 0) return;
    setRefreshCooldown(REFRESH_COOLDOWN_SECONDS);
    reloadPool();
  };

  // Khóa cuộn nền & hỗ trợ phím ESC đóng modal
  useEffect(() => {
    if (!license) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) {
        onClose?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [license, submitting, onClose]);

  // Tự động cập nhật tỷ lệ & tiến độ đua mỗi 8 giây khi kèo đang mở
  useEffect(() => {
    if (!license || !autoRefresh || !poolData?.isBettingOpen) return undefined;
    const timer = setInterval(() => {
      reloadPool();
    }, 8000);
    return () => clearInterval(timer);
  }, [license, autoRefresh, poolData?.isBettingOpen, reloadPool]);

  const candidates = useMemo(
    () => (Array.isArray(poolData?.candidates) ? poolData.candidates : []),
    [poolData]
  );

  const currentUserUuid = user?.uuid || '';

  const activeCandidate = useMemo(() => {
    const eligible = candidates.filter(
      (c) => !currentUserUuid || c.candidateUuid !== currentUserUuid
    );
    if (eligible.length === 0) return null;
    if (selectedCandidateUuid) {
      const found = eligible.find((c) => c.candidateUuid === selectedCandidateUuid);
      if (found) return found;
    }
    return eligible[0];
  }, [candidates, selectedCandidateUuid, currentUserUuid]);

  const maxBetCopper = Number(poolData?.maxBetPerRound ?? DEFAULT_MAX_BET_COPPER);
  const maxMultiplier = Number(poolData?.maxPayoutMultiplier ?? DEFAULT_MAX_MULTIPLIER);
  const numericStake = Math.min(
    maxBetCopper,
    Math.max(0, Math.floor(Number(totalCopper) || 0))
  );

  const breakdown = useMemo(() => {
    const gold = Math.floor(numericStake / COPPER_PER_GOLD);
    const remAfterGold = numericStake % COPPER_PER_GOLD;
    const silver = Math.floor(remAfterGold / COPPER_PER_SILVER);
    const copper = remAfterGold % COPPER_PER_SILVER;
    return { gold, silver, copper };
  }, [numericStake]);

  const handleUnitChange = (unit, rawVal) => {
    const val = Math.max(0, Math.floor(Number(rawVal) || 0));
    const nextGold = unit === 'gold' ? val : breakdown.gold;
    const nextSilver = unit === 'silver' ? val : breakdown.silver;
    const nextCopper = unit === 'copper' ? val : breakdown.copper;
    const combined =
      nextGold * COPPER_PER_GOLD + nextSilver * COPPER_PER_SILVER + nextCopper;
    setTotalCopper(Math.min(maxBetCopper, combined));
  };

  const payoutEstimate = useMemo(() => {
    if (!activeCandidate || numericStake < MIN_BET_COPPER) return null;
    const currentTotalPool = Number(poolData?.totalPool || 0);
    const currentWinPool = Number(activeCandidate.poolStaked || 0);
    const losePool = Math.max(0, currentTotalPool - currentWinPool);

    const projectedTotalPool = currentTotalPool + numericStake;
    const taxRate = computeProgressiveTaxRate(projectedTotalPool);

    const newWinPool = currentWinPool + numericStake;
    const distributableLosePool = Math.floor(losePool * (1 - taxRate));
    const rawProfit =
      newWinPool > 0 ? Math.floor((numericStake / newWinPool) * distributableLosePool) : 0;
    const maxProfit = numericStake * (maxMultiplier - 1);
    const estimatedProfit = Math.min(rawProfit, maxProfit);
    const burnedByCap = Math.max(0, rawProfit - estimatedProfit);
    const estimatedTotalPayout = numericStake + estimatedProfit;
    const effectiveMultiplier =
      numericStake > 0 ? (estimatedTotalPayout / numericStake).toFixed(2) : '1.00';

    return {
      taxPct: Math.round(taxRate * 100),
      estimatedProfit,
      estimatedTotalPayout,
      effectiveMultiplier,
      isCapped: burnedByCap > 0,
    };
  }, [activeCandidate, numericStake, poolData, maxMultiplier]);

  const handleSubmitBet = async (e) => {
    e.preventDefault();
    if (!activeCandidate || submitting) return;

    if (numericStake < MIN_BET_COPPER) {
      setSubmitError(
        lang === 'vi'
          ? `Mức cược tối thiểu là ${MIN_BET_COPPER} Đồng.`
          : `Minimum bet is ${MIN_BET_COPPER} Copper.`
      );
      return;
    }

    setSubmitting(true);
    setSubmitError('');
    setSubmitReceipt(null);

    try {
      const res = await marketApi.placeLicenseBet(itemId, {
        candidateUuid: activeCandidate.candidateUuid,
        amount: numericStake,
      });
      setSubmitReceipt(res);
      await reloadPool();
      onBetSuccess?.();
    } catch (err) {
      setSubmitError(translateBetError(err, lang));
    } finally {
      setSubmitting(false);
    }
  };

  if (!license) return null;

  const isInitialLoading = loading && !poolData;
  const isBettingOpen = Boolean(poolData?.isBettingOpen);
  const lockThreshold = Number(poolData?.lockThresholdPercent ?? 70);
  const minRacers = Number(poolData?.minActiveRacers ?? 2);
  const leaderPct = Number(
    poolData?.leaderProgressPercent ?? license.raceStatus?.leaderProgressPercent ?? 0
  );
  const houseTaxPct = Number(poolData?.houseTaxPercent ?? 5);

  const isRefreshDisabled = loading || refreshCooldown > 0;
  const refreshCooldownPct =
    refreshCooldown > 0 ? Math.round((refreshCooldown / REFRESH_COOLDOWN_SECONDS) * 100) : 0;

  const quickPresets =
    lang === 'vi'
      ? [
          { label: '+1 Bạc (64Đ)', add: 64 },
          { label: '+8 Bạc (512Đ)', add: 512 },
          { label: '+1 Vàng (4,096Đ)', add: 4096 },
          { label: '+5 Vàng', add: 4096 * 5 },
        ]
      : [
          { label: '+1 Silver (64C)', add: 64 },
          { label: '+8 Silver (512C)', add: 512 },
          { label: '+1 Gold (4,096C)', add: 4096 },
          { label: '+5 Gold', add: 4096 * 5 },
        ];

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 transition-opacity duration-150"
      onClick={() => {
        if (!submitting) onClose?.();
      }}
    >
      <div
        className="animate-fade-slide-up flex max-h-[92vh] w-full max-w-4xl flex-col border-2 border-border-strong bg-surface font-mono text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Modal */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-border-strong bg-subheader px-5 py-3.5">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold uppercase text-accent-emerald">
                [PARIMUTUEL BETTING // {poolData?.displayName || license.displayName || itemId}]
              </span>
              {!isInitialLoading && (
                <StatusTag
                  label={
                    isBettingOpen
                      ? lang === 'vi'
                        ? 'ĐANG MỞ CƯỢC'
                        : 'BETTING OPEN'
                      : candidates.length < minRacers
                      ? lang === 'vi'
                        ? `CHỜ ĐỦ ${minRacers} NGƯỜI ĐUA`
                        : `NEED ${minRacers} RACERS`
                      : lang === 'vi'
                      ? `ĐÃ KHÓA (>=${lockThreshold}%)`
                      : `LOCKED (>=${lockThreshold}%)`
                  }
                  variant={isBettingOpen ? 'emerald' : 'crimson'}
                />
              )}
            </div>
            <div className="text-[11px] text-ink-secondary">
              {lang === 'vi'
                ? `Trần cược: 50 Vàng/kỳ • Trần thưởng: x${maxMultiplier}.0 (vượt trần tiêu hủy chống lạm phát).`
                : `Stake cap: 50 Gold/round • Max payout: x${maxMultiplier}.0 (excess burned).`}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isBettingOpen && (
              <button
                type="button"
                onClick={() => setAutoRefresh((prev) => !prev)}
                className={`cursor-pointer border border-border-strong px-2.5 py-1 text-[11px] font-bold transition-colors duration-150 active:translate-y-px ${
                  autoRefresh
                    ? 'bg-accent-emerald/15 text-accent-emerald'
                    : 'bg-canvas text-ink-secondary hover:bg-surface'
                }`}
              >
                {autoRefresh
                  ? lang === 'vi'
                    ? '[TỰ ĐỘNG 8S: BẬT]'
                    : '[LIVE 8S: ON]'
                  : lang === 'vi'
                  ? '[TỰ ĐỘNG 8S: TẮT]'
                  : '[LIVE 8S: OFF]'}
              </button>
            )}
            <button
              type="button"
              disabled={isRefreshDisabled}
              onClick={handleManualRefresh}
              className={`relative inline-flex min-w-[126px] items-center justify-center overflow-hidden border px-2.5 py-1 font-bold tabular-nums transition-colors duration-150 ${
                isRefreshDisabled
                  ? 'cursor-not-allowed border-accent-amber/50 bg-canvas text-ink-secondary'
                  : 'cursor-pointer border-border-strong bg-canvas text-ink-primary hover:bg-surface active:translate-y-px'
              }`}
            >
              <span className="relative z-10">
                {loading
                  ? lang === 'vi'
                    ? '[ĐANG TẢI...]'
                    : '[REFRESHING...]'
                  : refreshCooldown > 0
                  ? `[${lang === 'vi' ? 'LÀM MỚI' : 'REFRESH'} (${refreshCooldown}S)]`
                  : lang === 'vi'
                  ? '[LÀM MỚI]'
                  : '[REFRESH]'}
              </span>
              {refreshCooldown > 0 && !loading && (
                <span
                  style={{ width: `${refreshCooldownPct}%` }}
                  className="pointer-events-none absolute inset-y-0 left-0 bg-accent-amber/20 transition-[width] duration-700 ease-linear"
                />
              )}
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="cursor-pointer border border-border-strong bg-ink-primary px-3 py-1 font-bold text-white transition-colors duration-150 hover:bg-accent-crimson active:translate-y-px disabled:opacity-50"
            >
              [X]
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* 3 ô thống kê kèo */}
          <div className="grid gap-3 tabular-nums sm:grid-cols-3">
            <div className="border border-border-strong bg-canvas p-3">
              <div className="text-[10px] font-bold uppercase text-ink-secondary">
                {lang === 'vi' ? 'TỔNG QUỸ CƯỢC HIỆN TẠI' : 'TOTAL ACTIVE POOL'}
              </div>
              <div className="mt-1 text-sm font-bold text-ink-primary">
                <CurrencyDisplay
                  currency={poolData?.formattedTotalPool || poolData?.totalPool || 0}
                />
              </div>
            </div>

            <div className="border border-border-strong bg-canvas p-3">
              <div className="text-[10px] font-bold uppercase text-ink-secondary">
                {lang === 'vi' ? 'TIẾN ĐỘ DẪN ĐẦU // MỐC KHÓA' : 'LEADER // LOCK THRESHOLD'}
              </div>
              <div className="mt-1 text-sm font-bold text-ink-primary">
                <span
                  className={
                    leaderPct >= lockThreshold ? 'text-accent-crimson' : 'text-accent-emerald'
                  }
                >
                  {leaderPct}%
                </span>{' '}
                / {lockThreshold}%
              </div>
            </div>

            <div className="border border-border-strong bg-canvas p-3">
              <div className="text-[10px] font-bold uppercase text-ink-secondary">
                {lang === 'vi' ? 'THUẾ TIÊU HỦY LŨY TIẾN' : 'PROGRESSIVE BURN TAX'}
              </div>
              <div className="mt-1 text-sm font-bold text-accent-amber">
                {houseTaxPct}%{' '}
                <span className="text-[11px] font-normal text-ink-secondary">
                  (5% / 8% / 12%)
                </span>
              </div>
            </div>
          </div>

          {loadError && (
            <div className="animate-fade-slide-up border border-accent-crimson bg-canvas p-3 text-accent-crimson">
              [ERROR // {loadError.message}]
            </div>
          )}

          {/* Danh sách ứng viên */}
          <div className="space-y-2">
            <div className="border border-border-strong bg-subheader px-3.5 py-2 font-bold uppercase text-ink-primary">
              [1 //{' '}
              {lang === 'vi'
                ? `CHỌN ỨNG VIÊN DỰ ĐOÁN VỀ NHẤT (${candidates.length} CỬA ĐUA — CẤM TỰ CƯỢC)`
                : `SELECT CANDIDATE (${candidates.length} RACERS — NO SELF-BET)`}
              ]
            </div>

            {isInitialLoading ? (
              <div className="border border-border-strong bg-canvas p-4 text-center text-ink-secondary">
                {lang === 'vi'
                  ? '[ĐANG TẢI KÈO CƯỢC & TỶ LỆ...]'
                  : '[LOADING BETTING POOL & ODDS...]'}
              </div>
            ) : candidates.length === 0 ? (
              <div className="border border-border-strong bg-canvas p-4 text-center text-ink-secondary">
                {lang === 'vi'
                  ? '[CHƯA CÓ NGƯỜI CHƠI NÀO GÓP VỐN Ở VÒNG NÀY]'
                  : '[NO ACTIVE RACERS IN THIS ROUND]'}
              </div>
            ) : (
              <div className="grid gap-2.5 md:grid-cols-2">
                {candidates.map((cand) => {
                  const isSelf = Boolean(user?.uuid && cand.candidateUuid === user.uuid);
                  const isSelected =
                    !isSelf && activeCandidate?.candidateUuid === cand.candidateUuid;
                  const totalPool = Number(poolData?.totalPool || 0);
                  const sharePct =
                    totalPool > 0 ? ((cand.poolStaked / totalPool) * 100).toFixed(0) : '0';

                  return (
                    <button
                      key={cand.candidateUuid}
                      type="button"
                      disabled={isSelf}
                      onClick={() => {
                        if (isSelf) return;
                        setSelectedCandidateUuid(cand.candidateUuid);
                        setSubmitError('');
                      }}
                      className={`flex flex-col justify-between space-y-2 border p-3.5 text-left tabular-nums transition-colors duration-150 ${
                        isSelf
                          ? 'cursor-not-allowed border-border-subtle bg-canvas opacity-65'
                          : isSelected
                          ? 'cursor-pointer border-2 border-accent-emerald bg-canvas'
                          : 'cursor-pointer border-border-strong bg-surface hover:bg-canvas'
                      }`}
                    >
                      <div className="flex w-full flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-ink-primary">
                            {isSelf ? '[X] ' : isSelected ? '[●] ' : '[ ] '}
                            {cand.candidateUsername}
                          </span>
                          {isSelf && (
                            <StatusTag
                              label={lang === 'vi' ? 'BẠN // CẤM TỰ CƯỢC' : 'YOU // LOCKED'}
                              variant="crimson"
                            />
                          )}
                          {!isSelf && cand.completedCount > 0 && (
                            <StatusTag
                              label={
                                lang === 'vi'
                                  ? `THẮNG x${cand.completedCount}`
                                  : `WON x${cand.completedCount}`
                              }
                              variant="neutral"
                            />
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <StatusTag
                            label={
                              lang === 'vi' ? `Quỹ: ${sharePct}%` : `Pool: ${sharePct}%`
                            }
                            variant="amber"
                          />
                          <StatusTag
                            label={
                              cand.estimatedMultiplier
                                ? `x${cand.estimatedMultiplier}${
                                    cand.isMultiplierCapped
                                      ? lang === 'vi'
                                        ? ' TRẦN'
                                        : ' MAX'
                                      : ''
                                  }`
                                : lang === 'vi'
                                ? 'MỞ CỬA'
                                : 'NEW'
                            }
                            variant="emerald"
                          />
                        </div>
                      </div>

                      <div className="w-full space-y-1">
                        <div className="flex justify-between text-[11px] text-ink-secondary">
                          <span>{lang === 'vi' ? 'Tiến độ đua:' : 'Race progress:'}</span>
                          <strong className="text-ink-primary">
                            {Number(cand.currentAmount || 0).toLocaleString()} /{' '}
                            {Number(cand.targetAmount || 0).toLocaleString()} ({cand.progressPercent}
                            %)
                          </strong>
                        </div>
                        <div className="h-2 w-full border border-border-strong bg-surface">
                          <div
                            className={`h-full transition-[width] duration-300 ${
                              cand.progressPercent >= lockThreshold
                                ? 'bg-accent-crimson'
                                : 'bg-accent-emerald'
                            }`}
                            style={{ width: `${Math.min(100, Number(cand.progressPercent || 0))}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex w-full items-center justify-between border-t border-border-subtle pt-2 text-[11px]">
                        <span className="text-ink-secondary">
                          {lang === 'vi' ? 'Đã đặt cửa này:' : 'Staked on side:'}
                        </span>
                        <div className="flex items-center gap-2">
                          <CurrencyDisplay currency={cand.poolStaked || 0} compact />
                          <span className="text-[10px] text-ink-secondary">
                            ({cand.ticketCount || 0} {lang === 'vi' ? 'phiếu' : 'tickets'})
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Khu vực đặt cược */}
          {!isInitialLoading && candidates.length > 0 && (
            <div className="space-y-3 border border-border-strong bg-canvas p-4">
              <div className="font-bold uppercase text-ink-primary">
                [2 // {lang === 'vi' ? 'NHẬP MỨC CƯỢC & XÁC NHẬN' : 'STAKE AMOUNT & CONFIRM'}]
              </div>

              {!isBettingOpen ? (
                <div className="border border-accent-crimson bg-surface p-3 text-accent-crimson">
                  {candidates.length < minRacers
                    ? lang === 'vi'
                      ? `[CHƯA ĐỦ NGƯỜI ĐUA] Cần tối thiểu ${minRacers} người chơi đang góp vốn để mở nhận cược.`
                      : `[INSUFFICIENT RACERS] Requires at least ${minRacers} active racers to open betting.`
                    : lang === 'vi'
                    ? `[KÈO ĐÃ ĐÓNG NHẬN CƯỢC] Người dẫn đầu đã chạm mốc >= ${lockThreshold}% hoặc kèo đang chờ chốt kết quả.`
                    : `[BETTING CLOSED] Leader reached >= ${lockThreshold}% or round is awaiting settlement.`}
                </div>
              ) : !user ? (
                <div className="flex flex-wrap items-center justify-between gap-3 border border-border-strong bg-surface p-3">
                  <span className="text-ink-secondary">
                    {lang === 'vi'
                      ? 'Bạn cần đăng nhập tài khoản đã liên kết nhân vật để đặt cược.'
                      : 'Sign in with a linked game account to place bets.'}
                  </span>
                  <Link
                    to="/login"
                    className="border border-border-strong bg-ink-primary px-3 py-1.5 font-bold text-white transition-colors duration-150 hover:bg-accent-emerald active:translate-y-px"
                  >
                    [{lang === 'vi' ? 'ĐĂNG NHẬP NGAY' : 'SIGN IN'}]
                  </Link>
                </div>
              ) : !activeCandidate ? (
                <div className="border border-accent-crimson bg-surface p-3 text-accent-crimson">
                  {lang === 'vi'
                    ? '[KHÔNG CÓ CỬA HỢP LỆ] Hiện chỉ có mình bạn đang đua và hệ thống cấm tự đặt cược cho bản thân.'
                    : '[NO ELIGIBLE CANDIDATE] You are the only racer and self-betting is disabled.'}
                </div>
              ) : (
                <form onSubmit={handleSubmitBet} className="space-y-3">
                  <div className="grid gap-2.5 tabular-nums sm:grid-cols-4">
                    <div>
                      <label className="mb-1 block text-[10px] font-bold text-ink-secondary">
                        {lang === 'vi' ? 'VÀNG (1V = 4,096Đ)' : 'GOLD (1G = 4,096C)'}
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="50"
                        value={breakdown.gold}
                        onChange={(e) => handleUnitChange('gold', e.target.value)}
                        className="w-full border border-border-strong bg-surface px-2.5 py-1.5 text-xs font-bold text-ink-primary outline-none transition-colors duration-150 focus:border-accent-emerald"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[10px] font-bold text-ink-secondary">
                        {lang === 'vi' ? 'BẠC (1B = 64Đ)' : 'SILVER (1S = 64C)'}
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={breakdown.silver}
                        onChange={(e) => handleUnitChange('silver', e.target.value)}
                        className="w-full border border-border-strong bg-surface px-2.5 py-1.5 text-xs font-bold text-ink-primary outline-none transition-colors duration-150 focus:border-accent-emerald"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[10px] font-bold text-ink-secondary">
                        {lang === 'vi' ? 'ĐỒNG (TỐI THIỂU 10Đ)' : 'COPPER (MIN 10C)'}
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={breakdown.copper}
                        onChange={(e) => handleUnitChange('copper', e.target.value)}
                        className="w-full border border-border-strong bg-surface px-2.5 py-1.5 text-xs font-bold text-ink-primary outline-none transition-colors duration-150 focus:border-accent-emerald"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[10px] font-bold text-accent-emerald">
                        {lang === 'vi' ? 'TỔNG (TỐI ĐA 204,800Đ)' : 'TOTAL (MAX 204,800C)'}
                      </label>
                      <input
                        type="number"
                        min={MIN_BET_COPPER}
                        max={maxBetCopper}
                        value={numericStake}
                        onChange={(e) =>
                          setTotalCopper(
                            Math.min(
                              maxBetCopper,
                              Math.max(0, Math.floor(Number(e.target.value) || 0))
                            )
                          )
                        }
                        className="w-full border-2 border-accent-emerald bg-surface px-2.5 py-1.5 text-xs font-bold text-ink-primary outline-none transition-colors duration-150"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 tabular-nums">
                    <span className="text-[10px] font-bold text-ink-secondary">
                      {lang === 'vi' ? 'CHỌN NHANH:' : 'QUICK STAKE:'}
                    </span>
                    {quickPresets.map((preset) => (
                      <button
                        key={preset.add}
                        type="button"
                        onClick={() =>
                          setTotalCopper((prev) => Math.min(maxBetCopper, prev + preset.add))
                        }
                        className="cursor-pointer border border-border-strong bg-surface px-2 py-0.5 text-[11px] font-bold text-ink-primary transition-colors duration-150 hover:bg-subheader active:translate-y-px"
                      >
                        {preset.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setTotalCopper(maxBetCopper)}
                      className="cursor-pointer border border-border-strong bg-surface px-2 py-0.5 text-[11px] font-bold text-accent-amber transition-colors duration-150 hover:bg-subheader active:translate-y-px"
                    >
                      {lang === 'vi' ? '[TỐI ĐA 50V]' : '[MAX 50G]'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTotalCopper(MIN_BET_COPPER)}
                      className="cursor-pointer border border-border-strong bg-surface px-2 py-0.5 text-[11px] font-bold text-accent-crimson transition-colors duration-150 hover:bg-subheader active:translate-y-px"
                    >
                      {lang === 'vi' ? '[ĐẶT LẠI 10Đ]' : '[RESET 10C]'}
                    </button>
                  </div>

                  {activeCandidate && (
                    <div className="space-y-1.5 border border-border-strong bg-surface p-3 text-[11px] tabular-nums">
                      <div className="flex justify-between">
                        <span className="text-ink-secondary">
                          {lang === 'vi' ? 'Cửa đặt đã chọn:' : 'Selected candidate:'}
                        </span>
                        <strong className="text-accent-emerald">
                          {activeCandidate.candidateUsername} ({activeCandidate.progressPercent}%)
                        </strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-ink-secondary">
                          {lang === 'vi' ? 'Số tiền trừ ví trong game:' : 'In-game wallet debit:'}
                        </span>
                        <CurrencyDisplay currency={numericStake} compact />
                      </div>
                      {payoutEstimate && (
                        <div className="flex justify-between border-t border-border-subtle pt-1.5">
                          <span className="text-ink-secondary">
                            {lang === 'vi'
                              ? `Ước tính nhận về (thuế ${payoutEstimate.taxPct}%, trần x${maxMultiplier}.0):`
                              : `Est. return (${payoutEstimate.taxPct}% burn, max x${maxMultiplier}.0):`}
                          </span>
                          <strong className="text-accent-emerald">
                            {payoutEstimate.estimatedTotalPayout.toLocaleString()}{' '}
                            {lang === 'vi' ? 'Đồng' : 'Copper'} (x
                            {payoutEstimate.effectiveMultiplier}
                            {payoutEstimate.isCapped
                              ? lang === 'vi'
                                ? ' — ĐẠT TRẦN'
                                : ' — CAPPED'
                              : ''}
                            )
                          </strong>
                        </div>
                      )}
                      <div className="text-[10px] text-ink-secondary">
                        *{' '}
                        {lang === 'vi'
                          ? `Mỗi tài khoản chỉ được theo 1 cửa/kỳ (tối đa 50 Vàng, cooldown 15s). Kèo khóa ở >= ${lockThreshold}%. Nếu không ai đoán trúng, hoàn 95% (5% tiêu hủy).`
                          : `Single side per round (max 50 Gold, 15s cooldown). Locks at >= ${lockThreshold}%. 95% refunded (5% burned) if no winner is picked.`}
                      </div>
                    </div>
                  )}

                  {submitError && (
                    <div className="animate-fade-slide-up border border-accent-crimson bg-surface p-2.5 text-accent-crimson">
                      [ERROR // {submitError}]
                    </div>
                  )}

                  {submitReceipt && (
                    <div className="animate-fade-slide-up space-y-1 border-2 border-accent-emerald bg-surface p-3 text-accent-emerald">
                      <div className="font-bold">
                        [
                        {lang === 'vi'
                          ? 'PHIẾU CƯỢC ĐÃ GHI NHẬN'
                          : 'BET TICKET RECORDED'}{' '}
                        // ID: {submitReceipt.betId}]
                      </div>
                      <div className="text-[11px] text-ink-primary">
                        {lang === 'vi'
                          ? `Đã gửi lệnh trừ ${numericStake.toLocaleString()} Đồng vào server Minecraft cho cửa ${submitReceipt.candidateUsername}. Trạng thái: ${submitReceipt.status}.`
                          : `Debit command for ${numericStake.toLocaleString()} Copper sent to Minecraft server for ${submitReceipt.candidateUsername}. Status: ${submitReceipt.status}.`}
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={submitting || numericStake < MIN_BET_COPPER || !activeCandidate}
                      className="cursor-pointer border border-border-strong bg-accent-emerald px-5 py-2 font-bold text-white transition-colors duration-150 hover:bg-ink-primary active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {submitting
                        ? lang === 'vi'
                          ? '[ĐANG GỬI LỆNH TRỪ TIỀN...]'
                          : '[SUBMITTING BET...]'
                        : lang === 'vi'
                        ? `[XÁC NHẬN ĐẶT CƯỢC // ${numericStake.toLocaleString()} ĐỒNG]`
                        : `[CONFIRM BET // ${numericStake.toLocaleString()} COPPER]`}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}