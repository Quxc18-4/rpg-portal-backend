import { useState } from 'react';
import { marketApi } from '../../api/services/market.api';
import { useQueryParams } from '../../hooks/useQueryParams';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useLanguage } from '../../hooks/useLanguage';
import { formatDateTime } from '../../utils/date.util';
import FilterToolbar from '../../components/ui/FilterToolbar';
import PaginationBar from '../../components/ui/PaginationBar';
import StatusTag from '../../components/ui/StatusTag';
import ItemSlotCell from '../../components/rpg/ItemSlotCell';
import CurrencyDisplay from '../../components/rpg/CurrencyDisplay';
import PlayerBadge from '../../components/rpg/PlayerBadge';

export default function TradeHistoryPage() {
  const { lang } = useLanguage();
  const [isSearchPending, setIsSearchPending] = useState(false);
  const [resetRevision, setResetRevision] = useState(0);

  const { params, updateParams, resetParams } = useQueryParams({
    q: '',
    date: '',
    sortBy: 'newest',
    page: '1',
    limit: '10',
  });

  const { data, loading, error, reload } = useAsyncData(
    () =>
      marketApi.getMyTrades({
        q: params.q || undefined,
        date: params.date || undefined,
        sortBy: params.sortBy || 'newest',
        page: params.page || 1,
        limit: params.limit || 10,
      }),
    [params.q, params.date, params.sortBy, params.page, params.limit]
  );

  const handleResetFilters = () => {
    setIsSearchPending(false);
    setResetRevision((prev) => prev + 1);

    const isAlreadyDefault =
      !params.q &&
      !params.date &&
      (params.sortBy || 'newest') === 'newest' &&
      String(params.page || '1') === '1';

    if (isAlreadyDefault) {
      reload();
      return;
    }

    resetParams();
  };

  const trades = data?.items || [];
  const pagination = data?.pagination || { page: 1, totalPages: 1, total: 0 };
  const effectiveLoading = loading || isSearchPending;

  const loadingMessage = isSearchPending
    ? lang === 'vi'
      ? '[ĐANG CHỜ NGỪNG NHẬP & TÌM KIẾM...]'
      : '[WAITING FOR INPUT & SEARCHING...]'
    : lang === 'vi'
    ? '[ĐANG TẢI NHẬT KÝ GIAO DỊCH...]'
    : '[LOADING TRADE LOGS...]';

  return (
    <div className="space-y-4">
      <div className="border border-border-strong bg-surface p-4">
        <div className="font-mono text-xs font-bold uppercase text-accent-emerald">
          [MARKET // DIRECT TRADE LOGS]
        </div>
        <h1 className="mt-0.5 text-lg font-bold text-ink-primary">
          {lang === 'vi' ? 'NHẬT KÝ GIAO DỊCH TRỰC TIẾP' : 'DIRECT TRADE HISTORY'}
        </h1>
      </div>

      <FilterToolbar
        searchValue={params.q}
        onSearchChange={(q) => updateParams({ q })}
        onSearchPendingChange={setIsSearchPending}
        searchPlaceholder={
          lang === 'vi' ? 'Tìm đối tác hoặc vật phẩm...' : 'Search partner or item...'
        }
        filters={[
          {
            key: 'sortBy',
            label: lang === 'vi' ? 'SẮP XẾP' : 'SORT',
            value: params.sortBy,
            onChange: (sortBy) => updateParams({ sortBy }),
            options: [
              { value: 'newest', label: lang === 'vi' ? 'MỚI NHẤT' : 'NEWEST' },
              { value: 'oldest', label: lang === 'vi' ? 'CŨ NHẤT' : 'OLDEST' },
            ],
          },
        ]}
        rightSlot={
          <div className="flex items-center border border-border-strong bg-canvas transition-colors duration-150 focus-within:border-accent-emerald">
            <label
              htmlFor="trade-date-filter"
              className="border-r border-border-subtle px-2.5 py-1.5 font-mono text-[11px] font-semibold text-ink-secondary"
            >
              {lang === 'vi' ? 'NGÀY' : 'DATE'}
            </label>
            <input
              id="trade-date-filter"
              type="date"
              value={params.date}
              onChange={(e) => updateParams({ date: e.target.value })}
              className="cursor-pointer bg-canvas px-2.5 py-1.5 font-mono text-xs text-ink-primary outline-none"
            />
          </div>
        }
        onReset={handleResetFilters}
      />

      {error && (
        <div className="animate-fade-slide-up border border-accent-crimson bg-surface px-4 py-3 font-mono text-xs text-accent-crimson">
          [ERROR // {error.message}]
        </div>
      )}

      {effectiveLoading ? (
        <div className="relative flex h-[240px] flex-col items-center justify-center gap-2 overflow-hidden border border-border-strong bg-surface p-8 text-center font-mono text-xs">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] overflow-hidden bg-border-subtle">
            <div className="animate-tactical-scan h-full w-1/3 bg-accent-emerald" />
          </div>
          <span className="border border-border-strong bg-subheader px-3 py-1.5 font-bold text-accent-emerald">
            {loadingMessage}
          </span>
          <span className="text-[11px] text-ink-secondary">
            {lang === 'vi'
              ? 'Hệ thống tự động khớp kết quả ngay khi hoàn tất'
              : 'Matching results automatically upon completion'}
          </span>
        </div>
      ) : trades.length === 0 ? (
        <div className="animate-fade-slide-up flex min-h-[220px] items-center justify-center border border-border-strong bg-surface p-8 text-center font-mono text-xs text-ink-secondary">
          [{lang === 'vi' ? 'CHƯA CÓ LỊCH SỬ GIAO DỊCH' : 'NO TRADE RECORDS FOUND'}]
        </div>
      ) : (
        <div
          key={`${params.q}-${params.date}-${params.sortBy}-${params.page}-r${resetRevision}`}
          className="animate-fade-slide-up space-y-3"
        >
          {trades.map((tr) => {
            const partner = tr.perspective?.partner || tr.side2?.player;
            const offered = tr.perspective?.offered || tr.side1;
            const received = tr.perspective?.received || tr.side2;
            const isOneSided =
              (offered?.itemCount === 0 && received?.itemCount > 0) ||
              (received?.itemCount === 0 && offered?.itemCount > 0);

            return (
              <div
                key={tr.id}
                className="border border-border-strong bg-surface transition-colors duration-150 hover:border-accent-emerald"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-strong bg-subheader px-4 py-2 font-mono text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-ink-primary">
                      {lang === 'vi' ? 'ĐỐI TÁC:' : 'PARTNER:'}
                    </span>
                    <PlayerBadge player={partner} />
                    {isOneSided && (
                      <StatusTag
                        label={lang === 'vi' ? 'CHUYỂN 1 CHIỀU' : 'ONE-SIDED'}
                        variant="amber"
                      />
                    )}
                  </div>

                  <div className="text-[11px] text-ink-secondary tabular-nums">
                    {formatDateTime(tr.tradedAt, lang)} // ID: {tr.id}
                  </div>
                </div>

                <div className="grid divide-y divide-border-subtle md:grid-cols-2 md:divide-x md:divide-y-0">
                  <div className="p-4">
                    <div className="flex items-center justify-between border-b border-border-subtle pb-2">
                      <span className="font-mono text-xs font-bold uppercase text-accent-crimson">
                        {lang === 'vi' ? 'ĐÃ ĐƯA RA' : 'OFFERED'} ({offered?.itemCount || 0})
                      </span>
                      <CurrencyDisplay currency={offered?.currency} compact />
                    </div>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {(offered?.items || []).length > 0 ? (
                        offered.items.map((item, idx) => (
                          <ItemSlotCell key={idx} item={item} size="md" />
                        ))
                      ) : (
                        <span className="font-mono text-xs text-ink-secondary">
                          [{lang === 'vi' ? 'KHÔNG CÓ VẬT PHẨM' : 'NO ITEMS'}]
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-4">
                    <div className="flex items-center justify-between border-b border-border-subtle pb-2">
                      <span className="font-mono text-xs font-bold uppercase text-accent-emerald">
                        {lang === 'vi' ? 'ĐÃ NHẬN VỀ' : 'RECEIVED'} ({received?.itemCount || 0})
                      </span>
                      <CurrencyDisplay currency={received?.currency} compact />
                    </div>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {(received?.items || []).length > 0 ? (
                        received.items.map((item, idx) => (
                          <ItemSlotCell key={idx} item={item} size="md" />
                        ))
                      ) : (
                        <span className="font-mono text-xs text-ink-secondary">
                          [{lang === 'vi' ? 'KHÔNG CÓ VẬT PHẨM' : 'NO ITEMS'}]
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {trades.length > 0 && (
        <PaginationBar
          page={pagination.page}
          totalPages={pagination.totalPages}
          total={pagination.total}
          onPageChange={(nextPage) => updateParams({ page: nextPage }, { resetPage: false })}
        />
      )}
    </div>
  );
}