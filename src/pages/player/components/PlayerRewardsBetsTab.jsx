import { playerApi } from '../../../api/services/player.api';
import { useAsyncData } from '../../../hooks/useAsyncData';
import { formatDateTime } from '../../../utils/date.util';
import CurrencyDisplay from '../../../components/rpg/CurrencyDisplay';
import DataTable from '../../../components/ui/DataTable';
import StatusTag from '../../../components/ui/StatusTag';

function formatKitCooldown(remainingMs, lang) {
  const ms = Number(remainingMs || 0);
  const oneYearMs = 365 * 24 * 60 * 60 * 1000;
  if (ms > oneYearMs) {
    return lang === 'vi' ? 'Đã nhận (Quà 1 lần)' : 'Claimed (One-time)';
  }
  const totalMins = Math.max(1, Math.ceil(ms / 60000));
  if (totalMins < 60) {
    return lang === 'vi' ? `Còn ${totalMins} phút` : `${totalMins}m cooldown`;
  }
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return lang === 'vi'
    ? `Còn ${hours}g ${mins > 0 ? `${mins}p` : ''}`.trim()
    : `${hours}h ${mins > 0 ? `${mins}m` : ''} cooldown`.trim();
}

function formatBetStatusLabel(rawStatus, lang) {
  const st = String(rawStatus || '').toUpperCase();
  if (lang !== 'vi') return st;
  if (st === 'WON') return 'THẮNG CƯỢC';
  if (st === 'LOST') return 'THUA CƯỢC';
  if (st === 'FAILED') return 'THẤT BẠI';
  if (st === 'REFUNDED') return 'HOÀN TIỀN';
  if (st === 'PENDING' || st === 'ACTIVE') return 'ĐANG CHỜ';
  return st;
}

export default function PlayerRewardsBetsTab({ lang }) {
  const { data: rewardsData, loading: rewardsLoading } = useAsyncData(async () => {
    try {
      return await playerApi.getMyRewards();
    } catch {
      return null;
    }
  }, []);

  const { data: betsData, loading: betsLoading } = useAsyncData(async () => {
    try {
      return await playerApi.getMyLicenseBets({ page: 1, limit: 20 });
    } catch {
      return null;
    }
  }, []);

  const rewardRows = (() => {
    if (!rewardsData) return [];
    const rows = [];
    for (const bounty of rewardsData.bountyRewards?.pendingList || []) {
      rows.push({
        id: `bounty_${bounty.bountyId}`,
        type: lang === 'vi' ? 'THƯỞNG TRUY NÃ' : 'BOUNTY REWARD',
        title: bounty.zoneName || bounty.bountyId,
        detail: `+${Number(bounty.reputation || 0).toLocaleString()} REP`,
        statusKey: 'UNCLAIMED',
        statusLabel: lang === 'vi' ? 'CHƯA NHẬN' : 'UNCLAIMED',
      });
    }
    for (const kit of rewardsData.kits || []) {
      rows.push({
        id: `kit_${kit.kitName}`,
        type: lang === 'vi' ? 'GÓI QUÀ VIP / NGÀY' : 'VIP / DAILY KIT',
        title: `${lang === 'vi' ? 'GÓI QUÀ' : 'KIT'}: ${String(kit.kitName).toUpperCase()}`,
        detail: kit.canClaim
          ? lang === 'vi'
            ? 'Sẵn sàng nhận trong game'
            : 'Ready to claim in-game'
          : formatKitCooldown(kit.remainingMs, lang),
        statusKey: kit.canClaim ? 'AVAILABLE' : 'COOLDOWN',
        statusLabel: kit.canClaim
          ? lang === 'vi'
            ? 'CÓ THỂ NHẬN'
            : 'AVAILABLE'
          : lang === 'vi'
          ? 'ĐANG HỒI'
          : 'COOLDOWN',
      });
    }
    return rows;
  })();

  const betsList = Array.isArray(betsData?.items) ? betsData.items : [];

  const betColumns = [
    {
      key: 'item',
      header: lang === 'vi' ? 'KÈO GIẤY PHÉP' : 'LICENSE POOL',
      render: (row) => (
        <div className="font-mono text-xs">
          <div className="font-bold text-ink-primary">{row.itemDisplayName || row.itemId}</div>
          <div className="text-[11px] text-ink-secondary">
            {lang === 'vi' ? 'Đặt vào: ' : 'Pick: '}
            <strong className="text-ink-primary">{row.candidateUsername}</strong>
          </div>
        </div>
      ),
    },
    {
      key: 'amount',
      header: lang === 'vi' ? 'TIỀN CƯỢC' : 'STAKE',
      align: 'right',
      render: (row) => <CurrencyDisplay currency={row.formattedAmount || row.amount} compact />,
    },
    {
      key: 'payout',
      header: lang === 'vi' ? 'THƯỞNG NHẬN' : 'PAYOUT',
      align: 'right',
      render: (row) =>
        row.payoutAmount > 0 ? (
          <CurrencyDisplay currency={row.formattedPayoutAmount || row.payoutAmount} compact />
        ) : (
          <span className="font-mono text-xs text-ink-secondary">—</span>
        ),
    },
    {
      key: 'status',
      header: lang === 'vi' ? 'KẾT QUẢ' : 'RESULT',
      align: 'right',
      render: (row) => {
        const st = String(row.status || '').toUpperCase();
        const variant =
          st === 'WON'
            ? 'emerald'
            : st === 'LOST' || st === 'FAILED'
            ? 'crimson'
            : st === 'REFUNDED'
            ? 'amber'
            : 'neutral';
        return (
          <div className="space-y-1 font-mono text-xs">
            <div>
              <StatusTag label={formatBetStatusLabel(st, lang)} variant={variant} />
            </div>
            <div className="text-[10px] text-ink-secondary">
              {formatDateTime(row.settledAt || row.createdAt, lang)}
            </div>
          </div>
        );
      },
    },
  ];

  return (
    <div className="animate-fade-slide-up grid gap-4 lg:grid-cols-12 lg:items-start">
      <div className="space-y-3 lg:col-span-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border border-border-strong bg-surface px-4 py-2.5 font-mono text-xs">
          <span className="font-bold uppercase text-ink-primary">
            [REWARDS // {lang === 'vi' ? 'HÒM THƯỞNG & ĐIỂM DANH' : 'REWARDS & CHECK-IN'}]
          </span>
          {rewardsData?.monthlyCheckIn && (
            <span className="text-[11px] font-bold text-accent-emerald tabular-nums">
              {lang === 'vi' ? 'ĐIỂM DANH' : 'CHECK-IN'}: {rewardsData.monthlyCheckIn.currentProgress}/
              {rewardsData.monthlyCheckIn.maxDays}
            </span>
          )}
        </div>

        {rewardsLoading ? (
          <div className="border border-border-strong bg-surface p-6 text-center font-mono text-xs text-ink-secondary">
            [{lang === 'vi' ? 'ĐANG TẢI HÒM THƯỞNG...' : 'LOADING REWARDS...'}]
          </div>
        ) : rewardRows.length === 0 ? (
          <div className="border border-border-strong bg-surface p-6 text-center font-mono text-xs text-ink-secondary">
            [{lang === 'vi' ? 'KHÔNG CÓ PHẦN THƯỞNG KHẢ DỤNG' : 'NO REWARDS AVAILABLE'}]
          </div>
        ) : (
          <div className="divide-y divide-border-subtle border border-border-strong bg-surface">
            {rewardRows.map((row) => (
              <div
                key={row.id}
                className="flex items-center justify-between gap-3 px-4 py-3 font-mono text-xs"
              >
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase text-ink-secondary">
                    {row.type}
                  </div>
                  <div className="truncate font-bold text-ink-primary">{row.title}</div>
                  <div className="mt-0.5 text-[11px] text-ink-secondary">{row.detail}</div>
                </div>

                <div className="shrink-0">
                  <StatusTag
                    label={row.statusLabel}
                    variant={
                      row.statusKey === 'UNCLAIMED' || row.statusKey === 'AVAILABLE'
                        ? 'emerald'
                        : 'neutral'
                    }
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-3 lg:col-span-7">
        <div className="border border-border-strong bg-surface px-4 py-2.5 font-mono text-xs font-bold uppercase text-ink-primary">
          [LICENSE BETS // {lang === 'vi' ? 'LỊCH SỬ CƯỢC GIẤY PHÉP' : 'MY LICENSE BETS'}]
        </div>
        <DataTable
          columns={betColumns}
          rows={betsList}
          rowKey={(row, idx) => row.betId || idx}
          loading={betsLoading}
        />
      </div>
    </div>
  );
}