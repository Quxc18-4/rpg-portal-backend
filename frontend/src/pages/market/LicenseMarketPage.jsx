import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { marketApi } from '../../api/services/market.api';
import { useQueryParams } from '../../hooks/useQueryParams';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useLanguage } from '../../hooks/useLanguage';
import { formatDateTime } from '../../utils/date.util';
import FilterToolbar from '../../components/ui/FilterToolbar';
import DataTable from '../../components/ui/DataTable';
import PaginationBar from '../../components/ui/PaginationBar';
import StatusTag from '../../components/ui/StatusTag';
import PlayerBadge from '../../components/rpg/PlayerBadge';
import LicenseBetModal from './components/LicenseBetModal';
import MyLicenseBetsTab from './components/MyLicenseBetsTab';

export default function LicenseMarketPage() {
  const { lang } = useLanguage();
  const [activeTab, setActiveTab] = useState('POOLS'); // 'POOLS' | 'MY_BETS'
  const [selectedBetLicense, setSelectedBetLicense] = useState(null);
  const [isSearchPending, setIsSearchPending] = useState(false);
  const [resetRevision, setResetRevision] = useState(0);

  const { params, updateParams } = useQueryParams({
    q: '',
    status: 'all',
    page: '1',
    limit: '20',
  });

  const apiStatusParam = params.status === 'open_bet' ? 'active' : params.status || 'all';

  const { data, loading, error, reload } = useAsyncData(
    () =>
      marketApi.getLicenses({
        q: params.q || undefined,
        status: apiStatusParam,
        page: params.page || 1,
        limit: params.limit || 20,
      }),
    [params.q, apiStatusParam, params.page, params.limit]
  );

  const handleResetFilters = () => {
    setIsSearchPending(false);
    setResetRevision((prev) => prev + 1);

    const isAlreadyDefault =
      !params.q &&
      (params.status || 'all') === 'all' &&
      String(params.page || '1') === '1';

    if (isAlreadyDefault) {
      reload();
      return;
    }

    updateParams({
      q: '',
      status: 'all',
      page: '1',
    });
  };

  const rawItems = useMemo(() => data?.items || [], [data]);
  const items = useMemo(() => {
    if (params.status === 'open_bet') {
      return rawItems.filter((row) => Boolean(row.raceStatus?.isBettingOpen));
    }
    return rawItems;
  }, [rawItems, params.status]);

  const summary = data?.summary || { totalPools: 0, activePoolsCount: 0 };
  const pagination = data?.pagination || { page: 1, totalPages: 1, totalItems: 0 };
  const effectiveLoading = loading || isSearchPending;

  const handleOpenPoolByItemId = (itemId) => {
    const matched = items.find((it) => it.itemId === itemId);
    setSelectedBetLicense(matched || { itemId, displayName: itemId });
  };

  const columns = [
    {
      key: 'itemId',
      header: lang === 'vi' ? 'VẬT PHẨM GIẤY PHÉP' : 'LICENSE ITEM',
      render: (row) => {
        const racersCount = Number(row.raceStatus?.activeRacersCount || 0);
        const isOpen = Boolean(row.raceStatus?.isBettingOpen);

        return (
          <div className="space-y-1.5 font-mono text-xs">
            <div className="font-sans text-sm font-bold text-ink-primary">
              {row.displayName || row.itemId}
            </div>
            <div className="flex flex-wrap gap-1">
              {row.raceStatus?.isHotRace && (
                <StatusTag
                  label={lang === 'vi' ? 'ĐUA NÓNG' : 'HOT RACE'}
                  variant="amber"
                />
              )}
              {isOpen ? (
                <StatusTag
                  label={lang === 'vi' ? 'MỞ CƯỢC' : 'BETTING OPEN'}
                  variant="emerald"
                />
              ) : racersCount >= 2 ? (
                <StatusTag
                  label={lang === 'vi' ? 'KHÓA CƯỢC >=70%' : 'LOCKED >=70%'}
                  variant="crimson"
                />
              ) : racersCount === 1 ? (
                <StatusTag
                  label={lang === 'vi' ? 'CHỜ ĐỦ 2 NGƯỜI ĐUA' : 'NEED 2 RACERS'}
                  variant="neutral"
                />
              ) : null}
            </div>
          </div>
        );
      },
    },
    {
      key: 'winnersAndRacers',
      header:
        lang === 'vi'
          ? 'NGƯỜI ĐÃ NHẬN & TOP ĐANG GÓP VỐN'
          : 'RECENT WINNERS & TOP INVESTORS',
      render: (row) => {
        const winners = Array.isArray(row.recentWinners) ? row.recentWinners : [];
        const investors = Array.isArray(row.topInvestors) ? row.topInvestors : [];

        return (
          <div className="space-y-2 text-xs">
            {winners.length > 0 && (
              <div className="space-y-1 border-b border-border-subtle pb-1.5">
                <div className="font-mono text-[10px] font-bold uppercase text-accent-emerald">
                  {lang === 'vi' ? 'ĐÃ NHẬN GIẤY PHÉP:' : 'ISSUED LICENSES:'}
                </div>
                {winners.map((w, idx) => (
                  <div
                    key={`${w.winnerName}-${idx}`}
                    className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]"
                  >
                    <PlayerBadge player={{ username: w.winnerName }} />
                    <span className="text-ink-secondary tabular-nums">
                      {w.completedTarget.toLocaleString()} &rarr;{' '}
                      <strong className="text-accent-amber">
                        {w.nextTarget.toLocaleString()}
                      </strong>
                      {w.completedAt ? ` (${formatDateTime(w.completedAt, lang)})` : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {investors.length > 0 ? (
              <div className="space-y-1">
                <div className="font-mono text-[10px] font-bold uppercase text-ink-secondary">
                  {lang === 'vi'
                    ? `ĐANG ĐUA VÒNG HIỆN TẠI (${row.contributorsCount || investors.length}):`
                    : `CURRENT ROUND RACERS (${row.contributorsCount || investors.length}):`}
                </div>
                {investors.slice(0, 3).map((inv, idx) => (
                  <div
                    key={`${inv.username}-${idx}`}
                    className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] tabular-nums"
                  >
                    <div className="flex items-center gap-1.5">
                      <PlayerBadge player={{ username: inv.username }} />
                      {inv.completedCount > 0 && (
                        <StatusTag
                          label={
                            lang === 'vi'
                              ? `ĐÃ NHẬN x${inv.completedCount}`
                              : `WON x${inv.completedCount}`
                          }
                          variant="emerald"
                        />
                      )}
                    </div>
                    <span className="font-semibold text-ink-primary">
                      {inv.currentAmount.toLocaleString()}/{inv.targetAmount.toLocaleString()} (
                      {inv.progressPercent}%)
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              winners.length === 0 && (
                <span className="font-mono text-xs text-ink-secondary">
                  {lang === 'vi' ? 'CHƯA CÓ NGƯỜI GÓP VỐN' : 'NO CONTRIBUTORS YET'}
                </span>
              )
            )}
          </div>
        );
      },
    },
    {
      key: 'difficultyTarget',
      header: lang === 'vi' ? 'MỐC YÊU CẦU HIỆN TẠI' : 'CURRENT TARGET & POOL',
      align: 'right',
      render: (row) => {
        const target = Number(row.currentTargetAmount || 0);
        const deposited = Number(row.totalActiveDeposited || 0);
        const leaderPct = Number(row.raceStatus?.leaderProgressPercent || 0);

        return (
          <div className="space-y-1.5 font-mono text-xs tabular-nums">
            <div>
              <span className="text-[11px] text-ink-secondary">
                {lang === 'vi' ? 'MỐC ĐỘ KHÓ: ' : 'TARGET: '}
              </span>
              <strong className="text-sm font-bold text-ink-primary">
                {target.toLocaleString()}
              </strong>
            </div>

            <div className="text-[11px] text-ink-secondary">
              {lang === 'vi' ? 'TỔNG ĐÃ GÓP: ' : 'TOTAL POOLED: '}
              <span className="font-semibold text-accent-emerald">
                {deposited.toLocaleString()}
              </span>
            </div>

            <div className="ml-auto w-32 border border-border-strong bg-canvas p-0.5">
              <div
                style={{ width: `${Math.min(100, Math.max(0, leaderPct))}%` }}
                className={`h-1.5 transition-[width] duration-300 ${
                  leaderPct >= 70 ? 'bg-accent-crimson' : 'bg-accent-emerald'
                }`}
              />
            </div>
            <div className="text-[10px] text-ink-secondary">
              {lang === 'vi' ? `DẪN ĐẦU: ${leaderPct}%` : `LEADER: ${leaderPct}%`}
            </div>
          </div>
        );
      },
    },
    {
      key: 'bettingAction',
      header: lang === 'vi' ? 'CÁ CƯỢC // TỶ LỆ' : 'BETTING // ODDS',
      align: 'right',
      render: (row) => {
        const isOpen = Boolean(row.raceStatus?.isBettingOpen);
        const racersCount = Number(row.raceStatus?.activeRacersCount || 0);

        if (racersCount === 0) {
          return (
            <span className="font-mono text-[11px] text-ink-secondary">
              {lang === 'vi' ? '[CHƯA MỞ KÈO]' : '[NO POOL]'}
            </span>
          );
        }

        return (
          <div className="flex flex-col items-end gap-1.5 font-mono text-xs">
            <button
              type="button"
              onClick={() => setSelectedBetLicense(row)}
              className={`cursor-pointer border border-border-strong px-3 py-1.5 text-[11px] font-bold transition-colors duration-150 active:translate-y-px ${
                isOpen
                  ? 'bg-accent-emerald text-white hover:bg-ink-primary'
                  : 'bg-canvas text-ink-primary hover:bg-subheader'
              }`}
            >
              {isOpen
                ? lang === 'vi'
                  ? '[ĐẶT CƯỢC]'
                  : '[PLACE BET]'
                : lang === 'vi'
                ? '[XEM KÈO]'
                : '[VIEW POOL]'}
            </button>
            <span className="text-[10px] text-ink-secondary">
              {isOpen
                ? lang === 'vi'
                  ? 'Khóa ở >= 70%'
                  : 'Locks at >= 70%'
                : racersCount < 2
                ? lang === 'vi'
                  ? 'Cần >= 2 người đua'
                  : 'Needs >= 2 racers'
                : lang === 'vi'
                ? 'Đã khóa nhận cược'
                : 'Betting locked'}
            </span>
          </div>
        );
      },
    },
  ];

  return (
    <div className="animate-fade-slide-up space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border border-border-strong bg-surface p-4">
        <div>
          <div className="font-mono text-xs font-bold uppercase text-accent-emerald">
            [MARKET // SCALING TRADE LICENSES &amp; PARIMUTUEL BETTING]
          </div>
          <h1 className="mt-0.5 text-lg font-bold text-ink-primary">
            {lang === 'vi'
              ? 'DANH MỤC GIẤY PHÉP GIAO DỊCH & SÀN DỰ ĐOÁN'
              : 'TRADE LICENSES & PREDICTION POOL'}
          </h1>
          <div className="mt-1 font-mono text-xs text-ink-secondary tabular-nums">
            {lang === 'vi'
              ? `TỔNG GIẤY PHÉP: ${summary.totalPools} // ĐANG CÓ NGƯỜI ĐUA: ${summary.activePoolsCount}`
              : `TOTAL LICENSES: ${summary.totalPools} // ACTIVE POOLS: ${summary.activePoolsCount}`}
          </div>
        </div>

        <Link
          to="/market"
          className="border border-border-strong bg-canvas px-3 py-1.5 font-mono text-xs font-semibold text-ink-primary transition-colors duration-150 hover:bg-subheader active:translate-y-px"
        >
          &lt; {lang === 'vi' ? 'QUAY LẠI CHỢ ĐẤU GIÁ' : 'BACK TO AUCTIONS'}
        </Link>
      </div>

      {/* Thanh chuyển tab Sàn kèo vs Phiếu cược cá nhân */}
      <div className="flex flex-wrap items-center gap-1.5 border border-border-strong bg-subheader p-2 font-mono text-xs">
        <button
          type="button"
          onClick={() => setActiveTab('POOLS')}
          className={`cursor-pointer border border-border-strong px-3.5 py-1.5 font-bold transition-colors duration-150 active:translate-y-px ${
            activeTab === 'POOLS'
              ? 'bg-ink-primary text-white'
              : 'bg-surface text-ink-primary hover:bg-canvas'
          }`}
        >
          [1 // {lang === 'vi' ? 'SÀN GIẤY PHÉP & KÈO CƯỢC' : 'LICENSES & BETTING POOLS'}]
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('MY_BETS')}
          className={`cursor-pointer border border-border-strong px-3.5 py-1.5 font-bold transition-colors duration-150 active:translate-y-px ${
            activeTab === 'MY_BETS'
              ? 'bg-accent-emerald text-white'
              : 'bg-surface text-ink-primary hover:bg-canvas'
          }`}
        >
          [2 // {lang === 'vi' ? 'PHIẾU CƯỢC CỦA TÔI' : 'MY BETTING TICKETS'}]
        </button>
      </div>

      <div className="overflow-x-hidden">
        {activeTab === 'POOLS' ? (
          <div key="tab-pools" className="animate-page-prev space-y-4">
            <div className="border border-border-strong bg-subheader px-4 py-2.5 font-mono text-xs text-ink-primary">
              <strong>
                [{lang === 'vi' ? 'LUẬT CƯỢC PARIMUTUEL' : 'PARIMUTUEL RULES'}]:
              </strong>{' '}
              {lang === 'vi'
                ? 'Đặt cược vào người chơi đạt 100% mốc giấy phép sớm nhất (cần >= 2 người đua, cấm tự cược & đánh 2 đầu, trần 50 Vàng/kỳ). Kèo khóa ở >= 70%. Thuế tiêu hủy lũy tiến 5%–12%, trần thưởng tối đa x5.0; hoàn 95% (5% tiêu hủy) nếu không ai đoán trúng.'
                : 'Bet on the first racer to reach 100% license target (requires >= 2 racers, no self-betting or hedging, 50 Gold cap/round). Locks at >= 70%. Progressive 5%–12% burn tax, x5.0 max payout cap; 95% refunded (5% burned) if nobody picks the winner.'}
            </div>

            <FilterToolbar
              searchValue={params.q}
              onSearchChange={(q) => updateParams({ q })}
              onSearchPendingChange={setIsSearchPending}
              searchPlaceholder={
                lang === 'vi' ? 'Tìm tên vật phẩm giấy phép...' : 'Search license item name...'
              }
              filters={[
                {
                  key: 'status',
                  label: lang === 'vi' ? 'TRẠNG THÁI' : 'STATUS',
                  value: params.status,
                  onChange: (status) => updateParams({ status }),
                  options: [
                    { value: 'all', label: lang === 'vi' ? 'TẤT CẢ' : 'ALL' },
                    {
                      value: 'open_bet',
                      label: lang === 'vi' ? 'ĐANG MỞ CƯỢC (< 70%)' : 'BETTING OPEN (< 70%)',
                    },
                    {
                      value: 'active',
                      label: lang === 'vi' ? 'ĐANG CÓ NGƯỜI GÓP' : 'ACTIVE POOLS',
                    },
                    { value: 'empty', label: lang === 'vi' ? 'CHƯA AI GÓP' : 'EMPTY POOLS' },
                  ],
                },
              ]}
              onReset={handleResetFilters}
            />

            {error && (
              <div className="animate-fade-slide-up border border-accent-crimson bg-surface px-4 py-3 font-mono text-xs text-accent-crimson">
                [ERROR // {error.message}]
              </div>
            )}

            <div>
              <DataTable
                columns={columns}
                rows={items}
                rowKey={(row, idx) => row.itemId || row.id || idx}
                loading={effectiveLoading}
                isTypingSearch={isSearchPending}
                animateKey={`${params.q}-${params.status}-${params.page}-r${resetRevision}`}
              />
              <PaginationBar
                page={pagination.page}
                totalPages={pagination.totalPages}
                total={pagination.totalItems ?? pagination.total ?? 0}
                onPageChange={(nextPage) =>
                  updateParams({ page: nextPage }, { resetPage: false })
                }
              />
            </div>
          </div>
        ) : (
          <div key="tab-my-bets" className="animate-page-next">
            <MyLicenseBetsTab onSelectLicenseByItemId={handleOpenPoolByItemId} lang={lang} />
          </div>
        )}
      </div>

      {selectedBetLicense && (
        <LicenseBetModal
          key={selectedBetLicense.itemId}
          license={selectedBetLicense}
          onClose={() => setSelectedBetLicense(null)}
          onBetSuccess={() => reload()}
          lang={lang}
        />
      )}
    </div>
  );
}