import { useMemo, useState } from 'react';
import { operatorApi } from '../../../api/services/operator.api';
import { useAsyncData } from '../../../hooks/useAsyncData';
import { formatDateTime } from '../../../utils/date.util';
import { partitionLicenseBetRounds } from '../../../utils/licenseBetRounds.util';
import CurrencyDisplay from '../../../components/rpg/CurrencyDisplay';
import StatusTag from '../../../components/ui/StatusTag';

const HOUSE_TAX_RATE = 0.05;
const STAKE_COUNTABLE_STATUSES = new Set([
  'PENDING_DEBIT',
  'CONFIRMED',
  'WON',
  'LOST',
  'REFUNDED',
]);

function getBetStatusVariant(status) {
  switch (status) {
    case 'CONFIRMED':
    case 'WON':
      return 'emerald';
    case 'PENDING_DEBIT':
      return 'amber';
    case 'FAILED':
    case 'LOST':
      return 'crimson';
    default:
      return 'neutral';
  }
}

export default function LicenseBetDetailModal({ license, onClose, onInspectTarget, lang = 'vi' }) {
  const [selectedRoundKey, setSelectedRoundKey] = useState('ACTIVE');
  const [selectedCandidate, setSelectedCandidate] = useState('ALL');
  const [ticketScope, setTicketScope] = useState('ALL');
  const [expandedBettors, setExpandedBettors] = useState({});

  const itemId = license?.itemId;

  const {
    data: betsData,
    loading,
    reload,
  } = useAsyncData(
    () => operatorApi.getLicenseBets({ itemId, page: 1, limit: 100 }),
    [itemId],
    { immediate: Boolean(itemId) }
  );

  const rawTickets = useMemo(() => {
    if (Array.isArray(betsData?.items)) return betsData.items;
    if (Array.isArray(betsData?.bets)) return betsData.bets;
    if (Array.isArray(betsData)) return betsData;
    return [];
  }, [betsData]);

  const { activeRound, archivedRounds } = useMemo(
    () => partitionLicenseBetRounds(rawTickets),
    [rawTickets]
  );

  const currentRoundObj = useMemo(() => {
    if (selectedRoundKey === 'ACTIVE') return activeRound;
    return archivedRounds.find((r) => r.roundKey === selectedRoundKey) || activeRound;
  }, [selectedRoundKey, activeRound, archivedRounds]);

  const isViewingActiveRound = currentRoundObj.roundKey === 'ACTIVE';
  const roundTickets = currentRoundObj.tickets;

  const sideSummary = useMemo(() => {
    const map = new Map();

    if (isViewingActiveRound) {
      const investors = Array.isArray(license?.topInvestors) ? license.topInvestors : [];
      for (const inv of investors) {
        const key = String(inv.username || '').trim().toLowerCase();
        if (!key) continue;
        map.set(key, {
          key,
          candidateUsername: inv.username,
          racePercent: inv.progressPercent ?? 0,
          validStake: 0,
          validCount: 0,
          failedCount: 0,
        });
      }
    }

    for (const t of roundTickets) {
      const candName = t.candidateUsername || 'Unknown';
      const key = String(candName).trim().toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          key,
          candidateUsername: candName,
          racePercent: null,
          validStake: 0,
          validCount: 0,
          failedCount: 0,
        });
      }
      const entry = map.get(key);
      const st = String(t.status || '').toUpperCase();
      const amt = Number(t.amount || 0);

      if (STAKE_COUNTABLE_STATUSES.has(st)) {
        entry.validStake += amt;
        entry.validCount += 1;
      } else {
        entry.failedCount += 1;
      }
    }

    const list = [...map.values()];
    const totalValidPool = list.reduce((sum, s) => sum + s.validStake, 0);

    return {
      totalValidPool,
      sides: list.map((s) => {
        const sharePct =
          totalValidPool > 0 ? ((s.validStake / totalValidPool) * 100).toFixed(1) : '0.0';
        const losePool = Math.max(0, totalValidPool - s.validStake);
        const multiplier =
          s.validStake > 0
            ? (1 + (losePool * (1 - HOUSE_TAX_RATE)) / s.validStake).toFixed(2)
            : null;
        return { ...s, sharePct, multiplier };
      }),
    };
  }, [isViewingActiveRound, license, roundTickets]);

  const bettorGroups = useMemo(() => {
    const filtered = roundTickets.filter((t) => {
      const candKey = String(t.candidateUsername || '').trim().toLowerCase();
      if (selectedCandidate !== 'ALL' && candKey !== selectedCandidate) return false;

      const st = String(t.status || '').toUpperCase();
      if (ticketScope === 'VALID' && !STAKE_COUNTABLE_STATUSES.has(st)) return false;
      if (ticketScope === 'FAILED' && STAKE_COUNTABLE_STATUSES.has(st)) return false;
      return true;
    });

    const groupsMap = new Map();
    for (const t of filtered) {
      const bettor = t.bettorUsername || 'Unknown';
      const key = String(bettor).trim().toLowerCase();
      if (!groupsMap.has(key)) {
        groupsMap.set(key, {
          key,
          bettorUsername: bettor,
          validStake: 0,
          validCount: 0,
          failedCount: 0,
          totalPayout: 0,
          wonCount: 0,
          tickets: [],
        });
      }

      const g = groupsMap.get(key);
      const st = String(t.status || '').toUpperCase();
      const amt = Number(t.amount || 0);
      const payout = Number(t.payoutAmount || 0);

      if (STAKE_COUNTABLE_STATUSES.has(st)) {
        g.validStake += amt;
        g.validCount += 1;
      } else {
        g.failedCount += 1;
      }

      if (st === 'WON') g.wonCount += 1;
      g.totalPayout += payout;
      g.tickets.push(t);
    }

    return [...groupsMap.values()].sort(
      (a, b) => b.validStake - a.validStake || b.tickets.length - a.tickets.length
    );
  }, [roundTickets, selectedCandidate, ticketScope]);

  const toggleExpandBettor = (key) => {
    setExpandedBettors((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  if (!license) return null;

  const isBettingOpen = Boolean(license.raceStatus?.isBettingOpen);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-6xl flex-col border-2 border-border-strong bg-surface font-mono text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-border-strong bg-subheader px-5 py-3.5">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold uppercase text-accent-emerald">
                [BETTING POOL AUDIT // {license.displayName || itemId}]
              </span>
              <span className="text-[11px] text-ink-secondary">({itemId})</span>
              {isViewingActiveRound ? (
                <StatusTag
                  label={
                    isBettingOpen
                      ? lang === 'vi'
                        ? 'PHIÊN MỚI // ĐANG MỞ CƯỢC'
                        : 'ACTIVE ROUND // OPEN'
                      : lang === 'vi'
                      ? 'PHIÊN HIỆN TẠI // ĐÃ KHÓA'
                      : 'ACTIVE ROUND // LOCKED'
                  }
                  variant={isBettingOpen ? 'emerald' : 'crimson'}
                />
              ) : (
                <StatusTag
                  label={`${lang === 'vi' ? 'ĐÃ ĐÓNG GÓI // WINNER' : 'ARCHIVED // WINNER'}: ${
                    currentRoundObj.winnerUsername
                  }`}
                  variant="amber"
                />
              )}
            </div>

            <div className="text-[11px] text-ink-secondary tabular-nums">
              {lang === 'vi' ? 'QUỸ HỢP LỆ PHIÊN NÀY' : 'ROUND VALID POOL'}:{' '}
              <strong className="text-ink-primary">
                {sideSummary.totalValidPool.toLocaleString()} Đồng
              </strong>{' '}
              // {lang === 'vi' ? 'PHIẾU TRONG PHIÊN' : 'ROUND RECORDS'}:{' '}
              <strong className="text-ink-primary">{roundTickets.length}</strong>
              {!isViewingActiveRound && currentRoundObj.settledAt && (
                <>
                  {' '}
                  // {lang === 'vi' ? 'CHỐT LÚC' : 'SETTLED AT'}:{' '}
                  <strong className="text-ink-primary">
                    {formatDateTime(currentRoundObj.settledAt, lang)}
                  </strong>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => reload()}
              className="border border-border-strong bg-canvas px-2.5 py-1 font-bold hover:bg-surface"
            >
              [REFRESH]
            </button>
            <button
              type="button"
              onClick={onClose}
              className="border border-border-strong bg-ink-primary px-3 py-1 font-bold text-white hover:bg-accent-crimson"
            >
              [X]
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-b border-border-strong bg-canvas px-5 py-2.5">
          <span className="mr-1 text-[11px] font-bold uppercase text-ink-secondary">
            {lang === 'vi' ? '[LUỒNG DỮ LIỆU]:' : '[ROUND STREAM]:'}
          </span>

          <button
            type="button"
            onClick={() => {
              setSelectedRoundKey('ACTIVE');
              setSelectedCandidate('ALL');
              setExpandedBettors({});
            }}
            className={`border border-border-strong px-2.5 py-1 text-[11px] font-bold tabular-nums ${
              isViewingActiveRound
                ? 'bg-accent-emerald text-white'
                : 'bg-surface text-ink-primary hover:bg-subheader'
            }`}
          >
            {lang === 'vi'
              ? `[PHIÊN HIỆN TẠI (${activeRound.tickets.length} phiếu)]`
              : `[ACTIVE ROUND (${activeRound.tickets.length})]`}
          </button>

          {archivedRounds.map((round) => {
            const isSelected = selectedRoundKey === round.roundKey;
            return (
              <button
                key={round.roundKey}
                type="button"
                onClick={() => {
                  setSelectedRoundKey(round.roundKey);
                  setSelectedCandidate('ALL');
                  setExpandedBettors({});
                }}
                className={`border border-border-strong px-2.5 py-1 text-[11px] font-bold tabular-nums ${
                  isSelected
                    ? 'bg-ink-primary text-white'
                    : 'bg-surface text-ink-primary hover:bg-subheader'
                }`}
              >
                {lang === 'vi'
                  ? `[KỲ ĐÃ CHỐT #${round.roundNumber} // Thắng: ${round.winnerUsername}]`
                  : `[ARCHIVED #${round.roundNumber} // Winner: ${round.winnerUsername}]`}
              </button>
            );
          })}
        </div>

        <div className="grid flex-1 gap-4 overflow-y-auto p-5 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            <div className="flex items-center justify-between border border-border-strong bg-subheader px-3.5 py-2 font-bold uppercase text-ink-primary">
              <span>
                [1 // {lang === 'vi' ? 'TỔNG KẾT THEO CỬA ĐUA' : 'BREAKDOWN BY CANDIDATE'}]
              </span>
              {selectedCandidate !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setSelectedCandidate('ALL')}
                  className="border border-border-strong bg-canvas px-2 py-0.5 text-[10px] font-bold text-accent-amber"
                >
                  [XÓA LỌC CỬA]
                </button>
              )}
            </div>

            {loading ? (
              <div className="border border-border-strong bg-canvas p-4 text-center text-ink-secondary">
                [LOADING POOL BREAKDOWN...]
              </div>
            ) : sideSummary.sides.length === 0 ? (
              <div className="border border-border-strong bg-canvas p-4 text-center text-ink-secondary">
                {lang === 'vi'
                  ? '[PHIÊN NÀY CHƯA CÓ CỬA ĐUA HOẶC PHIẾU CƯỢC]'
                  : '[NO CANDIDATES OR BETS IN THIS ROUND]'}
              </div>
            ) : (
              <div className="space-y-2.5">
                {sideSummary.sides.map((side) => {
                  const isActiveFilter = selectedCandidate === side.key;
                  const isRoundWinner =
                    !isViewingActiveRound &&
                    String(currentRoundObj.winnerUsername || '').toLowerCase() === side.key;

                  return (
                    <div
                      key={side.key}
                      className={`space-y-2 border p-3.5 tabular-nums ${
                        isActiveFilter
                          ? 'border-2 border-accent-emerald bg-canvas'
                          : 'border-border-strong bg-canvas'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5 text-sm font-bold text-ink-primary">
                            <span>{side.candidateUsername}</span>
                            {isRoundWinner && <StatusTag label="WINNER" variant="emerald" />}
                          </div>
                          {side.racePercent !== null && (
                            <div className="text-[10px] text-ink-secondary">
                              {lang === 'vi' ? 'Tiến độ đua hiện tại' : 'Current race progress'}:{' '}
                              <strong>{side.racePercent}%</strong>
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <StatusTag label={`Quỹ: ${side.sharePct}%`} variant="amber" />
                          {side.multiplier && (
                            <StatusTag label={`x${side.multiplier}`} variant="emerald" />
                          )}
                        </div>
                      </div>

                      <div className="h-2 w-full border border-border-strong bg-surface">
                        <div
                          className="h-full bg-accent-emerald"
                          style={{ width: `${Math.min(100, Number(side.sharePct))}%` }}
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-2 text-[11px]">
                        <div>
                          <div className="text-[10px] text-ink-secondary">
                            {lang === 'vi' ? 'TIỀN CƯỢC HỢP LỆ:' : 'VALID STAKE:'}
                          </div>
                          <CurrencyDisplay currency={side.validStake} compact />
                        </div>

                        <div className="text-right">
                          <div className="text-ink-primary">
                            <strong>{side.validCount}</strong>{' '}
                            {lang === 'vi' ? 'phiếu hợp lệ' : 'valid'}
                          </div>
                          {side.failedCount > 0 && (
                            <div className="text-[10px] text-accent-crimson">
                              {side.failedCount} {lang === 'vi' ? 'phiếu lỗi' : 'failed'}
                            </div>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setSelectedCandidate(isActiveFilter ? 'ALL' : side.key)
                        }
                        className={`w-full border border-border-strong py-1 text-[10px] font-bold ${
                          isActiveFilter
                            ? 'bg-ink-primary text-white'
                            : 'bg-surface text-ink-primary hover:bg-subheader'
                        }`}
                      >
                        {isActiveFilter
                          ? lang === 'vi'
                            ? '[ĐANG LỌC NGƯỜI ĐẶT VÀO CỬA NÀY]'
                            : '[FILTERING BY THIS CANDIDATE]'
                          : lang === 'vi'
                          ? '[LỌC NGƯỜI ĐẶT VÀO CỬA NÀY]'
                          : '[FILTER BETTORS FOR THIS SIDE]'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="space-y-3 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border border-border-strong bg-subheader px-3.5 py-2">
              <span className="font-bold uppercase text-ink-primary">
                [2 // {lang === 'vi' ? 'TỔNG KẾT THEO NGƯỜI ĐẶT' : 'SUMMARY BY BETTOR'}] (
                {bettorGroups.length})
              </span>

              <select
                value={ticketScope}
                onChange={(e) => setTicketScope(e.target.value)}
                className="border border-border-strong bg-canvas px-2 py-0.5 text-[11px] font-bold"
              >
                <option value="ALL">
                  {lang === 'vi' ? 'PHIẾU: TẤT CẢ' : 'TICKETS: ALL'}
                </option>
                <option value="VALID">
                  {lang === 'vi' ? 'CHỈ PHIẾU HỢP LỆ' : 'VALID ONLY'}
                </option>
                <option value="FAILED">
                  {lang === 'vi' ? 'CHỈ PHIẾU LỖI (FAILED)' : 'FAILED ONLY'}
                </option>
              </select>
            </div>

            {loading ? (
              <div className="border border-border-strong bg-canvas p-4 text-center text-ink-secondary">
                [LOADING BETTORS SUMMARY...]
              </div>
            ) : bettorGroups.length === 0 ? (
              <div className="border border-border-strong bg-canvas p-4 text-center text-ink-secondary">
                {lang === 'vi'
                  ? '[CHƯA CÓ NGƯỜI ĐẶT NÀO TRONG LUỒNG PHIÊN NÀY]'
                  : '[NO BETTORS IN THIS ROUND STREAM]'}
              </div>
            ) : (
              <div className="space-y-2.5">
                {bettorGroups.map((group) => {
                  const isExpanded = Boolean(expandedBettors[group.key]);

                  return (
                    <div
                      key={group.key}
                      className="border border-border-strong bg-canvas tabular-nums"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <strong className="text-sm text-ink-primary">
                              {group.bettorUsername}
                            </strong>
                            {group.bettorUsername !== 'Unknown' && (
                              <button
                                type="button"
                                onClick={() => onInspectTarget?.(group.bettorUsername)}
                                className="border border-border-strong bg-surface px-1.5 py-0.5 text-[10px] font-bold text-accent-emerald hover:bg-subheader"
                              >
                                [SOI 360]
                              </button>
                            )}
                            {group.wonCount > 0 && (
                              <StatusTag label={`WON x${group.wonCount}`} variant="emerald" />
                            )}
                            {group.failedCount > 0 && (
                              <StatusTag
                                label={`${group.failedCount} LỖI`}
                                variant="crimson"
                              />
                            )}
                          </div>

                          <div className="text-[11px] text-ink-secondary">
                            {lang === 'vi' ? 'Đã đặt hợp lệ' : 'Valid bets'}:{' '}
                            <strong className="text-ink-primary">{group.validCount}</strong>{' '}
                            {lang === 'vi' ? 'lần' : 'times'}
                            {group.totalPayout > 0 && (
                              <>
                                {' '}
                                // {lang === 'vi' ? 'Tổng nhận thưởng' : 'Total payout'}:{' '}
                                <strong className="text-accent-emerald">
                                  +{group.totalPayout.toLocaleString()} Đồng
                                </strong>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1.5">
                          <div className="text-right">
                            <div className="text-[10px] text-ink-secondary">
                              {lang === 'vi' ? 'TỔNG TIỀN HỢP LỆ' : 'TOTAL VALID STAKE'}
                            </div>
                            <CurrencyDisplay currency={group.validStake} compact />
                          </div>

                          <button
                            type="button"
                            onClick={() => toggleExpandBettor(group.key)}
                            className={`border border-border-strong px-2.5 py-1 text-[10px] font-bold ${
                              isExpanded
                                ? 'bg-ink-primary text-white'
                                : 'bg-surface text-ink-primary hover:bg-subheader'
                            }`}
                          >
                            {isExpanded
                              ? lang === 'vi'
                                ? `[THU GỌN (${group.tickets.length})]`
                                : `[COLLAPSE (${group.tickets.length})]`
                              : lang === 'vi'
                              ? `[CHI TIẾT (${group.tickets.length})]`
                              : `[DETAILS (${group.tickets.length})]`}
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="border-t border-border-strong bg-surface p-3">
                          <div className="overflow-x-auto border border-border-subtle">
                            <table className="w-full border-collapse text-left text-[11px]">
                              <thead>
                                <tr className="border-b border-border-strong bg-subheader text-[10px] uppercase text-ink-secondary">
                                  <th className="px-2.5 py-1.5">
                                    {lang === 'vi' ? 'THỜI GIAN' : 'TIME'}
                                  </th>
                                  <th className="px-2.5 py-1.5">
                                    {lang === 'vi' ? 'CỬA ĐẶT' : 'CANDIDATE'}
                                  </th>
                                  <th className="px-2.5 py-1.5 text-right">
                                    {lang === 'vi' ? 'TIỀN CƯỢC' : 'STAKE'}
                                  </th>
                                  <th className="px-2.5 py-1.5 text-right">
                                    {lang === 'vi' ? 'TRẢ THƯỞNG' : 'PAYOUT'}
                                  </th>
                                  <th className="px-2.5 py-1.5 text-right">
                                    {lang === 'vi' ? 'TRẠNG THÁI' : 'STATUS'}
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                {group.tickets.map((tk, idx) => {
                                  const st = String(tk.status || 'PENDING_DEBIT').toUpperCase();
                                  const payout = Number(tk.payoutAmount || 0);
                                  return (
                                    <tr
                                      key={tk.betId || idx}
                                      className="border-b border-border-subtle last:border-b-0"
                                    >
                                      <td className="px-2.5 py-1.5 text-ink-secondary">
                                        {formatDateTime(tk.createdAt, lang)}
                                      </td>
                                      <td className="px-2.5 py-1.5 font-bold text-accent-emerald">
                                        {tk.candidateUsername || 'Unknown'}
                                      </td>
                                      <td className="px-2.5 py-1.5 text-right">
                                        <CurrencyDisplay currency={tk.amount || 0} compact />
                                      </td>
                                      <td className="px-2.5 py-1.5 text-right font-semibold text-accent-emerald">
                                        {payout > 0 ? `+${payout.toLocaleString()} Đ` : '—'}
                                      </td>
                                      <td className="px-2.5 py-1.5 text-right">
                                        <div className="flex flex-col items-end gap-0.5">
                                          <StatusTag
                                            label={st}
                                            variant={getBetStatusVariant(st)}
                                          />
                                          {tk.failReason && (
                                            <span className="text-[9px] text-accent-crimson">
                                              {tk.failReason}
                                            </span>
                                          )}
                                        </div>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}