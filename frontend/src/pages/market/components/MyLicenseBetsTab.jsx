import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { playerApi } from '../../../api/services/player.api';
import { useAsyncData } from '../../../hooks/useAsyncData';
import { useAuth } from '../../../hooks/useAuth';
import { formatDateTime } from '../../../utils/date.util';
import CurrencyDisplay from '../../../components/rpg/CurrencyDisplay';
import DataTable from '../../../components/ui/DataTable';
import PaginationBar from '../../../components/ui/PaginationBar';
import StatusTag from '../../../components/ui/StatusTag';

const REFRESH_COOLDOWN_SECONDS = 3;

function getBetStatusMeta(status, lang) {
  switch (status) {
    case 'CONFIRMED':
      return {
        label: lang === 'vi' ? 'ĐÃ XÁC NHẬN' : 'CONFIRMED',
        variant: 'emerald',
      };
    case 'PENDING_DEBIT':
      return {
        label: lang === 'vi' ? 'CHỜ TRỪ TIỀN (~3S)' : 'PENDING DEBIT',
        variant: 'amber',
      };
    case 'WON':
      return {
        label: lang === 'vi' ? 'THẮNG CƯỢC' : 'WON',
        variant: 'emerald',
      };
    case 'REFUNDED':
      return {
        label: lang === 'vi' ? 'HOÀN TIỀN CƯỢC' : 'REFUNDED',
        variant: 'neutral',
      };
    case 'LOST':
      return {
        label: lang === 'vi' ? 'THUA CƯỢC' : 'LOST',
        variant: 'crimson',
      };
    case 'FAILED':
      return {
        label: lang === 'vi' ? 'THẤT BẠI' : 'FAILED',
        variant: 'crimson',
      };
    default:
      return {
        label: status || (lang === 'vi' ? 'KHÔNG RÕ' : 'UNKNOWN'),
        variant: 'neutral',
      };
  }
}

export default function MyLicenseBetsTab({ onSelectLicenseByItemId, lang = 'vi' }) {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [refreshCooldown, setRefreshCooldown] = useState(0);

  const { data, loading, error, reload } = useAsyncData(
    () => playerApi.getMyLicenseBets({ page, limit: 20 }),
    [page, user?.uuid],
    { immediate: Boolean(user) }
  );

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
    reload();
  };

  const items = useMemo(() => (Array.isArray(data?.items) ? data.items : []), [data]);
  const pagination = data?.pagination || { page: 1, totalPages: 1, totalItems: 0 };

  const filteredItems = useMemo(() => {
    if (statusFilter === 'ALL') return items;
    return items.filter((row) => String(row.status || '').toUpperCase() === statusFilter);
  }, [items, statusFilter]);

  const summaryStats = useMemo(() => {
    let activeStaked = 0;
    let activeCount = 0;
    let totalWonPayout = 0;
    let wonCount = 0;
    let pendingCount = 0;

    for (const b of items) {
      const st = String(b.status || '').toUpperCase();
      const amt = Number(b.amount || 0);
      const payout = Number(b.payoutAmount || 0);

      if (st === 'CONFIRMED' || st === 'PENDING_DEBIT') {
        activeStaked += amt;
        activeCount += 1;
      }
      if (st === 'PENDING_DEBIT') {
        pendingCount += 1;
      }
      if (st === 'WON') {
        wonCount += 1;
        totalWonPayout += payout;
      }
    }

    return { activeStaked, activeCount, totalWonPayout, wonCount, pendingCount };
  }, [items]);

  if (!user) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 border border-border-strong bg-surface p-5 font-mono text-xs">
        <div className="space-y-1">
          <div className="font-bold uppercase text-ink-primary">
            [{lang === 'vi' ? 'YÊU CẦU ĐĂNG NHẬP' : 'AUTHENTICATION REQUIRED'}]
          </div>
          <div className="text-ink-secondary">
            {lang === 'vi'
              ? 'Đăng nhập tài khoản đã liên kết nhân vật để theo dõi lịch sử đặt cược và tiền thưởng Parimutuel.'
              : 'Sign in with your linked account to view your Parimutuel bet history and payouts.'}
          </div>
        </div>
        <Link
          to="/login"
          className="border border-border-strong bg-ink-primary px-4 py-2 font-bold text-white transition-colors duration-150 hover:bg-accent-emerald active:translate-y-px"
        >
          [{lang === 'vi' ? 'ĐĂNG NHẬP NGAY' : 'SIGN IN'}]
        </Link>
      </div>
    );
  }

  const isRefreshDisabled = loading || refreshCooldown > 0;
  const refreshCooldownPct =
    refreshCooldown > 0 ? Math.round((refreshCooldown / REFRESH_COOLDOWN_SECONDS) * 100) : 0;

  const columns = [
    {
      key: 'time',
      width: '20%',
      header: lang === 'vi' ? 'THỜI GIAN // MÃ PHIẾU' : 'TIME // TICKET ID',
      render: (row) => (
        <div className="space-y-1 font-mono text-xs tabular-nums">
          <div className="font-semibold text-ink-primary">
            {formatDateTime(row.createdAt, lang)}
          </div>
          <div className="text-[10px] text-ink-secondary">
            #{String(row.betId || '').slice(-8).toUpperCase()}
          </div>
        </div>
      ),
    },
    {
      key: 'licenseAndCandidate',
      width: '32%',
      header: lang === 'vi' ? 'GIẤY PHÉP // CỬA ĐẶT' : 'LICENSE // CANDIDATE',
      render: (row) => (
        <div className="space-y-1 font-mono text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-sans text-sm font-bold text-ink-primary">
              {row.itemDisplayName || row.itemId}
            </span>
            {onSelectLicenseByItemId && row.itemId && (
              <button
                type="button"
                onClick={() => onSelectLicenseByItemId(row.itemId)}
                className="cursor-pointer border border-border-strong bg-canvas px-1.5 py-0.5 text-[10px] font-bold text-ink-primary transition-colors duration-150 hover:bg-subheader active:translate-y-px"
              >
                [{lang === 'vi' ? 'XEM KÈO' : 'POOL'}]
              </button>
            )}
          </div>

          <div className="text-[11px] text-ink-secondary">
            {lang === 'vi' ? 'Đặt vào:' : 'Candidate:'}{' '}
            <strong className="text-accent-emerald">
              {row.candidateUsername || (lang === 'vi' ? 'Không rõ' : 'Unknown')}
            </strong>
          </div>

          {row.winnerName && (
            <div className="text-[11px] text-ink-secondary">
              {lang === 'vi' ? 'Về nhất:' : 'Winner:'}{' '}
              <strong className="text-ink-primary">{row.winnerName}</strong>
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'stake',
      width: '16%',
      align: 'right',
      header: lang === 'vi' ? 'TIỀN ĐẶT CƯỢC' : 'STAKE',
      render: (row) => (
        <div className="tabular-nums">
          <CurrencyDisplay currency={row.formattedAmount || row.amount || 0} compact />
        </div>
      ),
    },
    {
      key: 'payout',
      width: '16%',
      align: 'right',
      header: lang === 'vi' ? 'TIỀN NHẬN VỀ' : 'PAYOUT',
      render: (row) => {
        const st = String(row.status || '').toUpperCase();
        const payout = Number(row.payoutAmount || 0);

        if (payout <= 0) {
          return <span className="font-mono text-xs text-ink-secondary">—</span>;
        }

        return (
          <div className="space-y-0.5 text-right tabular-nums">
            <div className={st === 'WON' ? 'font-bold text-accent-emerald' : 'text-ink-primary'}>
              <CurrencyDisplay currency={row.formattedPayoutAmount || payout} compact />
            </div>
            <div className="font-mono text-[10px] text-ink-secondary">
              {st === 'WON'
                ? lang === 'vi'
                  ? 'Trả thưởng thắng'
                  : 'Win payout'
                : lang === 'vi'
                ? 'Hoàn tiền cược'
                : 'Stake refunded'}
            </div>
          </div>
        );
      },
    },
    {
      key: 'status',
      width: '16%',
      align: 'right',
      header: lang === 'vi' ? 'TRẠNG THÁI' : 'STATUS',
      render: (row) => {
        const st = String(row.status || '').toUpperCase();
        const meta = getBetStatusMeta(st, lang);

        return (
          <div className="flex flex-col items-end gap-1 font-mono text-xs">
            <StatusTag label={meta.label} variant={meta.variant} />
            {row.failReason && (
              <span className="text-[10px] text-accent-crimson">{row.failReason}</span>
            )}
            {row.settledAt && (
              <span className="text-[10px] text-ink-secondary">
                {lang === 'vi' ? 'Chốt:' : 'Settled:'} {formatDateTime(row.settledAt, lang)}
              </span>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      {/* 3 ô thống kê nhanh */}
      <div className="grid gap-3 font-mono text-xs tabular-nums sm:grid-cols-3">
        <div className="border border-border-strong bg-surface p-3.5 transition-colors duration-150 hover:border-accent-emerald">
          <div className="text-[10px] font-bold uppercase text-ink-secondary">
            {lang === 'vi' ? 'TỔNG PHIẾU ĐÃ ĐẶT' : 'TOTAL BET TICKETS'}
          </div>
          <div className="mt-1 text-base font-bold text-ink-primary">
            {Number(pagination.totalItems ?? items.length).toLocaleString()}{' '}
            <span className="text-xs font-normal text-ink-secondary">
              {lang === 'vi' ? 'phiếu' : 'tickets'}
            </span>
          </div>
        </div>

        <div className="border border-border-strong bg-surface p-3.5 transition-colors duration-150 hover:border-accent-emerald">
          <div className="text-[10px] font-bold uppercase text-ink-secondary">
            {lang === 'vi' ? 'ĐANG TREO CƯỢC (TRANG NÀY)' : 'ACTIVE STAKE (THIS PAGE)'}
          </div>
          <div className="mt-1">
            <CurrencyDisplay currency={summaryStats.activeStaked} />
          </div>
          <div className="mt-0.5 text-[10px] text-ink-secondary">
            {summaryStats.activeCount}{' '}
            {lang === 'vi' ? 'phiếu đang chạy' : 'active tickets'}
            {summaryStats.pendingCount > 0
              ? lang === 'vi'
                ? ` (${summaryStats.pendingCount} chờ trừ tiền)`
                : ` (${summaryStats.pendingCount} pending debit)`
              : ''}
          </div>
        </div>

        <div className="border border-border-strong bg-surface p-3.5 transition-colors duration-150 hover:border-accent-emerald">
          <div className="text-[10px] font-bold uppercase text-ink-secondary">
            {lang === 'vi' ? 'TIỀN THẮNG CƯỢC (TRANG NÀY)' : 'WON PAYOUTS (THIS PAGE)'}
          </div>
          <div className="mt-1">
            <CurrencyDisplay currency={summaryStats.totalWonPayout} />
          </div>
          <div className="mt-0.5 text-[10px] text-accent-emerald">
            {summaryStats.wonCount} {lang === 'vi' ? 'phiếu thắng' : 'winning tickets'}
          </div>
        </div>
      </div>

      {/* Thanh công cụ lọc & làm mới */}
      <div className="flex flex-wrap items-center justify-between gap-2 border border-border-strong bg-surface px-4 py-2.5 font-mono text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold uppercase text-ink-primary">
            [{lang === 'vi' ? 'SỔ PHIẾU CƯỢC' : 'MY BETTING LEDGER'} // {user.username}]
          </span>
          {summaryStats.pendingCount > 0 && (
            <StatusTag
              label={
                lang === 'vi'
                  ? `CÓ ${summaryStats.pendingCount} PHIẾU CHỜ TRỪ TIỀN`
                  : `${summaryStats.pendingCount} PENDING DEBIT`
              }
              variant="amber"
            />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="cursor-pointer border border-border-strong bg-canvas px-2.5 py-1 text-[11px] font-bold text-ink-primary outline-none transition-colors duration-150 focus:border-accent-emerald"
          >
            <option value="ALL">
              {lang === 'vi' ? 'TRẠNG THÁI: TẤT CẢ' : 'STATUS: ALL'}
            </option>
            <option value="CONFIRMED">
              {lang === 'vi' ? 'ĐÃ XÁC NHẬN' : 'CONFIRMED'}
            </option>
            <option value="PENDING_DEBIT">
              {lang === 'vi' ? 'CHỜ TRỪ TIỀN' : 'PENDING DEBIT'}
            </option>
            <option value="WON">{lang === 'vi' ? 'THẮNG CƯỢC' : 'WON'}</option>
            <option value="REFUNDED">{lang === 'vi' ? 'HOÀN TIỀN' : 'REFUNDED'}</option>
            <option value="LOST">{lang === 'vi' ? 'THUA CƯỢC' : 'LOST'}</option>
            <option value="FAILED">{lang === 'vi' ? 'THẤT BẠI' : 'FAILED'}</option>
          </select>

          <button
            type="button"
            disabled={isRefreshDisabled}
            onClick={handleManualRefresh}
            className={`relative inline-flex min-w-[126px] items-center justify-center overflow-hidden border px-3 py-1 text-[11px] font-bold tabular-nums transition-colors duration-150 ${
              isRefreshDisabled
                ? 'cursor-not-allowed border-accent-amber/50 bg-canvas text-ink-secondary'
                : 'cursor-pointer border-border-strong bg-ink-primary text-white hover:bg-accent-emerald active:translate-y-px'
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
        </div>
      </div>

      {error && (
        <div className="animate-fade-slide-up border border-accent-crimson bg-surface px-4 py-3 font-mono text-xs text-accent-crimson">
          [ERROR // {error.message}]
        </div>
      )}

      <div>
        <DataTable
          columns={columns}
          rows={filteredItems}
          rowKey={(row, idx) => row.betId || idx}
          loading={loading}
          animateKey={`my-bets-${page}-${statusFilter}`}
          minBodyHeightClass="min-h-[240px]"
        />
        <PaginationBar
          page={pagination.page}
          totalPages={pagination.totalPages}
          total={pagination.totalItems ?? 0}
          onPageChange={(nextPage) => setPage(nextPage)}
        />
      </div>
    </div>
  );
}