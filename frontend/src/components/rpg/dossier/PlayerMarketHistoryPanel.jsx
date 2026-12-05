import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { formatDateTime } from '../../../utils/date.util';
import ChestGrid from '../ChestGrid';
import CurrencyDisplay from '../CurrencyDisplay';
import ItemSlotCell from '../ItemSlotCell';
import DataTable from '../../ui/DataTable';
import StatusTag from '../../ui/StatusTag';

const DEFAULT_PAGE_SIZE = 10;

function getTradeTotalCopper(trade) {
  const offered = Number(
    trade?.perspective?.offered?.currency?.raw ?? trade?.perspective?.offered?.currency ?? 0
  );
  const received = Number(
    trade?.perspective?.received?.currency?.raw ?? trade?.perspective?.received?.currency ?? 0
  );
  return offered + received;
}

export default function PlayerMarketHistoryPanel({
  tradesList = [],
  tradePagination = null,
  tradeQuery = null,
  onTradeQueryChange,
  activeAuctionsList = [],
  historyAuctionsList = [],
  auctionQuery = null,
  onAuctionQueryChange,
  loading = false,
  error = null,
  lang = 'vi',
}) {
  const [selectedTradeModal, setSelectedTradeModal] = useState(null);

  const [localTradeSearch, setLocalTradeSearch] = useState('');
  const [localTradeSort, setLocalTradeSort] = useState('newest');
  const [localTradePage, setLocalTradePage] = useState(1);

  const [localAuctionStatus, setLocalAuctionStatus] = useState('ALL');
  const [localAuctionSearch, setLocalAuctionSearch] = useState('');
  const [localAuctionSort, setLocalAuctionSort] = useState('newest');
  const [localAuctionPage, setLocalAuctionPage] = useState(1);

  useEffect(() => {
    if (!selectedTradeModal) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') setSelectedTradeModal(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selectedTradeModal]);

  const isServerTrade = Boolean(onTradeQueryChange && tradeQuery);
  const isServerAuction = Boolean(onAuctionQueryChange && auctionQuery);

  const processedTrades = useMemo(() => {
    if (isServerTrade) return tradesList;

    const kw = localTradeSearch.trim().toLowerCase();
    const filtered = tradesList.filter((tr) => {
      if (!kw) return true;
      const partner =
        tr.perspective?.partner?.username ||
        tr.side1?.player?.username ||
        tr.side2?.player?.username ||
        '';
      const itemNames = [
        ...(tr.perspective?.offered?.items || []),
        ...(tr.perspective?.received?.items || []),
      ]
        .map((it) => `${it.displayName || ''} ${it.type || ''}`)
        .join(' ');
      return `${partner} ${itemNames}`.toLowerCase().includes(kw);
    });

    return [...filtered].sort((a, b) => {
      if (localTradeSort === 'oldest') {
        return Date.parse(a.tradedAt || a.createdAt || 0) - Date.parse(b.tradedAt || b.createdAt || 0);
      }
      if (localTradeSort === 'value_desc') {
        return getTradeTotalCopper(b) - getTradeTotalCopper(a);
      }
      if (localTradeSort === 'value_asc') {
        return getTradeTotalCopper(a) - getTradeTotalCopper(b);
      }
      return Date.parse(b.tradedAt || b.createdAt || 0) - Date.parse(a.tradedAt || a.createdAt || 0);
    });
  }, [isServerTrade, tradesList, localTradeSearch, localTradeSort]);

  const tradeTotalItems = isServerTrade
    ? tradePagination?.total ?? tradesList.length
    : processedTrades.length;
  const tradeLimit = isServerTrade ? tradeQuery.limit || DEFAULT_PAGE_SIZE : DEFAULT_PAGE_SIZE;
  const tradeTotalPages = isServerTrade
    ? Math.max(1, tradePagination?.totalPages || 1)
    : Math.max(1, Math.ceil(processedTrades.length / tradeLimit));
  const currentTradePage = isServerTrade
    ? Math.min(tradeQuery.page || 1, tradeTotalPages)
    : Math.min(localTradePage, tradeTotalPages);

  const visibleTrades = isServerTrade
    ? tradesList
    : processedTrades.slice(
        (currentTradePage - 1) * tradeLimit,
        currentTradePage * tradeLimit
      );

  const mergedAuctions = useMemo(() => {
    const activeTagged = activeAuctionsList.map((a) => ({
      ...a,
      status: a.status || 'ACTIVE',
    }));
    const historyTagged = historyAuctionsList.map((a) => ({
      ...a,
      status: a.status || 'SOLD',
    }));
    return [...activeTagged, ...historyTagged];
  }, [activeAuctionsList, historyAuctionsList]);

  const processedAuctions = useMemo(() => {
    const statusFilter = isServerAuction ? auctionQuery.status || 'ALL' : localAuctionStatus;
    const kw = (isServerAuction ? auctionQuery.q || '' : localAuctionSearch).trim().toLowerCase();
    const sortMode = isServerAuction ? auctionQuery.sortBy || 'newest' : localAuctionSort;

    const filtered = mergedAuctions.filter((auc) => {
      if (statusFilter !== 'ALL' && String(auc.status).toUpperCase() !== statusFilter) {
        return false;
      }
      if (kw) {
        const text = `${auc.item?.displayName || ''} ${auc.item?.type || ''}`.toLowerCase();
        if (!text.includes(kw)) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      const pA = Number(a.price?.raw ?? a.price ?? 0);
      const pB = Number(b.price?.raw ?? b.price ?? 0);
      const tA = Date.parse(a.soldAt || a.listedAt || 0);
      const tB = Date.parse(b.soldAt || b.listedAt || 0);

      if (sortMode === 'oldest') return tA - tB;
      if (sortMode === 'price_desc') return pB - pA;
      if (sortMode === 'price_asc') return pA - pB;
      return tB - tA;
    });
  }, [
    mergedAuctions,
    isServerAuction,
    auctionQuery,
    localAuctionStatus,
    localAuctionSearch,
    localAuctionSort,
  ]);

  const auctionTotalItems = processedAuctions.length;
  const auctionLimit = isServerAuction ? auctionQuery.limit || DEFAULT_PAGE_SIZE : DEFAULT_PAGE_SIZE;
  const auctionTotalPages = Math.max(1, Math.ceil(auctionTotalItems / auctionLimit));
  const currentAuctionPage = isServerAuction
    ? Math.min(auctionQuery.page || 1, auctionTotalPages)
    : Math.min(localAuctionPage, auctionTotalPages);

  const visibleAuctions = processedAuctions.slice(
    (currentAuctionPage - 1) * auctionLimit,
    currentAuctionPage * auctionLimit
  );

  const tradeColumns = [
    {
      key: 'partner',
      header: lang === 'vi' ? 'ĐỐI TÁC // THỜI GIAN' : 'PARTNER // TIME',
      render: (row) => (
        <div className="font-mono text-xs">
          <div className="font-bold text-ink-primary">
            {row.perspective?.partner?.username || row.side2?.player?.username || 'Unknown'}
          </div>
          <div className="text-[10px] text-ink-secondary">
            {formatDateTime(row.tradedAt || row.createdAt, lang)}
          </div>
        </div>
      ),
    },
    {
      key: 'offered',
      header: lang === 'vi' ? 'ĐÃ ĐƯA RA' : 'OFFERED',
      render: (row) => (
        <div className="font-mono text-xs">
          <CurrencyDisplay currency={row.perspective?.offered?.currency || 0} compact />
          <div className="text-[10px] text-ink-secondary">
            {row.perspective?.offered?.items?.length || 0} {lang === 'vi' ? 'vật phẩm' : 'items'}
          </div>
        </div>
      ),
    },
    {
      key: 'received',
      header: lang === 'vi' ? 'NHẬN LẠI' : 'RECEIVED',
      render: (row) => (
        <div className="font-mono text-xs">
          <CurrencyDisplay currency={row.perspective?.received?.currency || 0} compact />
          <div className="text-[10px] text-ink-secondary">
            {row.perspective?.received?.items?.length || 0} {lang === 'vi' ? 'vật phẩm' : 'items'}
          </div>
        </div>
      ),
    },
    {
      key: 'inspect',
      header: lang === 'vi' ? 'CHI TIẾT' : 'INSPECT',
      align: 'right',
      render: (row) => (
        <button
          type="button"
          onClick={() => setSelectedTradeModal(row)}
          className="border border-border-strong bg-canvas px-2.5 py-1 font-mono text-[11px] font-bold text-ink-primary hover:border-amber-500 hover:bg-amber-500 hover:text-[#141210]"
        >
          [{lang === 'vi' ? 'SOI RƯƠNG' : 'VIEW CHEST'}]
        </button>
      ),
    },
  ];

  const auctionColumns = [
    {
      key: 'item',
      header: lang === 'vi' ? 'VẬT PHẨM ĐẤU GIÁ' : 'AUCTION ITEM',
      render: (row) => (
        <div className="flex items-center gap-2.5 font-mono text-xs">
          <ItemSlotCell item={row.item} size="sm" />
          <div>
            <div className="font-sans text-xs font-bold text-ink-primary">
              {row.item?.displayName || row.item?.type || 'ITEM'}{' '}
              <span className="font-mono text-amber-400">x{row.item?.amount ?? 1}</span>
            </div>
            <div className="text-[10px] text-ink-secondary">
              {formatDateTime(row.soldAt || row.listedAt, lang)}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'price',
      header: lang === 'vi' ? 'GIÁ TRỊ' : 'PRICE',
      align: 'right',
      render: (row) => <CurrencyDisplay currency={row.price || 0} compact />,
    },
    {
      key: 'status',
      header: lang === 'vi' ? 'TRẠNG THÁI' : 'STATUS',
      align: 'right',
      render: (row) => (
        <StatusTag
          label={row.status || 'ACTIVE'}
          variant={
            row.status === 'SOLD' || row.status === 'ACTIVE'
              ? 'emerald'
              : row.status === 'EXPIRED'
              ? 'amber'
              : 'neutral'
          }
        />
      ),
    },
  ];

  return (
    <div className="animate-fade-slide-up space-y-6">
      {error && (
        <div className="border border-accent-crimson bg-surface p-3 font-mono text-xs font-bold text-accent-crimson">
          [MARKET FETCH ERROR // {error?.message || 'REQUEST_FAILED'}]
        </div>
      )}

      {/* ==================== 1. DIRECT TRADES ==================== */}
      <div className="space-y-2.5">
        <div className="flex flex-col gap-2.5 border border-border-strong bg-surface px-4 py-2.5 font-mono text-xs lg:flex-row lg:items-center lg:justify-between">
          <span className="font-bold uppercase text-ink-primary">
            [DIRECT TRADES // {lang === 'vi' ? 'LỊCH SỬ GIAO DỊCH TRỰC TIẾP' : 'DIRECT TRADES'}]
          </span>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={isServerTrade ? tradeQuery.q || '' : localTradeSearch}
              onChange={(e) => {
                const val = e.target.value;
                if (isServerTrade) {
                  onTradeQueryChange({ ...tradeQuery, q: val, page: 1 });
                } else {
                  setLocalTradeSearch(val);
                  setLocalTradePage(1);
                }
              }}
              placeholder={lang === 'vi' ? 'Tìm đối tác / vật phẩm...' : 'Search partner/item...'}
              className="w-full border border-border-strong bg-canvas px-2.5 py-1 text-[11px] text-ink-primary outline-none focus:border-amber-500 sm:w-44"
            />

            <select
              value={isServerTrade ? tradeQuery.sortBy || 'newest' : localTradeSort}
              onChange={(e) => {
                const val = e.target.value;
                if (isServerTrade) {
                  onTradeQueryChange({ ...tradeQuery, sortBy: val, page: 1 });
                } else {
                  setLocalTradeSort(val);
                  setLocalTradePage(1);
                }
              }}
              className="w-full border border-border-strong bg-canvas px-2.5 py-1 text-[11px] font-bold text-ink-primary outline-none sm:w-auto"
            >
              <option value="newest">
                {lang === 'vi' ? 'SẮP XẾP: MỚI NHẤT' : 'SORT: NEWEST'}
              </option>
              <option value="oldest">
                {lang === 'vi' ? 'SẮP XẾP: CŨ NHẤT' : 'SORT: OLDEST'}
              </option>
              {!isServerTrade && (
                <>
                  <option value="value_desc">
                    {lang === 'vi' ? 'TIỀN: CAO -> THẤP' : 'COINS: HIGH -> LOW'}
                  </option>
                  <option value="value_asc">
                    {lang === 'vi' ? 'TIỀN: THẤP -> CAO' : 'COINS: LOW -> HIGH'}
                  </option>
                </>
              )}
            </select>
          </div>
        </div>

        <DataTable
          columns={tradeColumns}
          rows={visibleTrades}
          rowKey={(row, idx) => row.id || idx}
          loading={loading}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 border border-border-strong bg-surface px-4 py-2 font-mono text-xs tabular-nums">
          <span className="text-ink-secondary">
            {lang === 'vi' ? 'TỔNG GIAO DỊCH' : 'TOTAL TRADES'}:{' '}
            <strong className="text-ink-primary">{tradeTotalItems}</strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentTradePage <= 1}
              onClick={() => {
                const prev = Math.max(1, currentTradePage - 1);
                if (isServerTrade) onTradeQueryChange({ ...tradeQuery, page: prev });
                else setLocalTradePage(prev);
              }}
              className="border border-border-strong bg-canvas px-2.5 py-1 font-bold disabled:opacity-40"
            >
              {'< TRƯỚC'}
            </button>
            <span className="font-bold text-ink-primary">
              {currentTradePage} / {tradeTotalPages}
            </span>
            <button
              type="button"
              disabled={currentTradePage >= tradeTotalPages}
              onClick={() => {
                const next = Math.min(tradeTotalPages, currentTradePage + 1);
                if (isServerTrade) onTradeQueryChange({ ...tradeQuery, page: next });
                else setLocalTradePage(next);
              }}
              className="border border-border-strong bg-canvas px-2.5 py-1 font-bold disabled:opacity-40"
            >
              {'SAU >'}
            </button>
          </div>
        </div>
      </div>

      {/* ==================== 2. AUCTION HOUSE ==================== */}
      <div className="space-y-2.5">
        <div className="flex flex-col gap-2.5 border border-border-strong bg-surface px-4 py-2.5 font-mono text-xs lg:flex-row lg:items-center lg:justify-between">
          <span className="font-bold uppercase text-ink-primary">
            [AUCTION HOUSE //{' '}
            {lang === 'vi' ? 'ĐANG BÁN & LỊCH SỬ ĐẤU GIÁ' : 'ACTIVE & PAST AUCTIONS'}]
          </span>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={isServerAuction ? auctionQuery.status || 'ALL' : localAuctionStatus}
              onChange={(e) => {
                const val = e.target.value;
                if (isServerAuction) {
                  onAuctionQueryChange({ ...auctionQuery, status: val, page: 1 });
                } else {
                  setLocalAuctionStatus(val);
                  setLocalAuctionPage(1);
                }
              }}
              className="w-full border border-border-strong bg-canvas px-2.5 py-1 text-[11px] font-bold text-ink-primary outline-none sm:w-auto"
            >
              <option value="ALL">STATUS: ALL</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="SOLD">SOLD</option>
              <option value="EXPIRED">EXPIRED</option>
            </select>

            <input
              type="text"
              value={isServerAuction ? auctionQuery.q || '' : localAuctionSearch}
              onChange={(e) => {
                const val = e.target.value;
                if (isServerAuction) {
                  onAuctionQueryChange({ ...auctionQuery, q: val, page: 1 });
                } else {
                  setLocalAuctionSearch(val);
                  setLocalAuctionPage(1);
                }
              }}
              placeholder={lang === 'vi' ? 'Tìm vật phẩm đấu giá...' : 'Search item...'}
              className="w-full border border-border-strong bg-canvas px-2.5 py-1 text-[11px] text-ink-primary outline-none focus:border-amber-500 sm:w-40"
            />

            <select
              value={isServerAuction ? auctionQuery.sortBy || 'newest' : localAuctionSort}
              onChange={(e) => {
                const val = e.target.value;
                if (isServerAuction) {
                  onAuctionQueryChange({ ...auctionQuery, sortBy: val, page: 1 });
                } else {
                  setLocalAuctionSort(val);
                  setLocalAuctionPage(1);
                }
              }}
              className="w-full border border-border-strong bg-canvas px-2.5 py-1 text-[11px] font-bold text-ink-primary outline-none sm:w-auto"
            >
              <option value="newest">
                {lang === 'vi' ? 'SẮP XẾP: MỚI NHẤT' : 'SORT: NEWEST'}
              </option>
              <option value="oldest">
                {lang === 'vi' ? 'SẮP XẾP: CŨ NHẤT' : 'SORT: OLDEST'}
              </option>
              <option value="price_desc">
                {lang === 'vi' ? 'GIÁ: CAO -> THẤP' : 'PRICE: HIGH -> LOW'}
              </option>
              <option value="price_asc">
                {lang === 'vi' ? 'GIÁ: THẤP -> CAO' : 'PRICE: LOW -> HIGH'}
              </option>
            </select>
          </div>
        </div>

        <DataTable
          columns={auctionColumns}
          rows={visibleAuctions}
          rowKey={(row, idx) => row.id || idx}
          loading={loading}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 border border-border-strong bg-surface px-4 py-2 font-mono text-xs tabular-nums">
          <span className="text-ink-secondary">
            {lang === 'vi' ? 'TỔNG PHIÊN ĐẤU GIÁ' : 'TOTAL AUCTIONS'}:{' '}
            <strong className="text-ink-primary">{auctionTotalItems}</strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentAuctionPage <= 1}
              onClick={() => {
                const prev = Math.max(1, currentAuctionPage - 1);
                if (isServerAuction) onAuctionQueryChange({ ...auctionQuery, page: prev });
                else setLocalAuctionPage(prev);
              }}
              className="border border-border-strong bg-canvas px-2.5 py-1 font-bold disabled:opacity-40"
            >
              {'< TRƯỚC'}
            </button>
            <span className="font-bold text-ink-primary">
              {currentAuctionPage} / {auctionTotalPages}
            </span>
            <button
              type="button"
              disabled={currentAuctionPage >= auctionTotalPages}
              onClick={() => {
                const next = Math.min(auctionTotalPages, currentAuctionPage + 1);
                if (isServerAuction) onAuctionQueryChange({ ...auctionQuery, page: next });
                else setLocalAuctionPage(next);
              }}
              className="border border-border-strong bg-canvas px-2.5 py-1 font-bold disabled:opacity-40"
            >
              {'SAU >'}
            </button>
          </div>
        </div>
      </div>

      {/* Modal soi rương giao dịch qua Portal */}
      {selectedTradeModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-4"
            onClick={() => setSelectedTradeModal(null)}
          >
            <div
              className="animate-fade-slide-up max-h-[90vh] w-full max-w-6xl overflow-y-auto border-2 border-border-strong bg-surface p-3.5 font-mono text-xs sm:p-5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2 border-b border-border-strong pb-3">
                <div className="truncate font-bold uppercase text-ink-primary">
                  [TRADE CHESTS // #{selectedTradeModal.id}]
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTradeModal(null)}
                  className="shrink-0 border border-border-strong bg-canvas px-2.5 py-1 font-bold hover:bg-subheader"
                >
                  [X]
                </button>
              </div>
              <div className="mt-4 grid gap-4 xl:grid-cols-2">
                <div className="space-y-2 overflow-x-auto border border-border-strong bg-canvas p-3">
                  <div className="font-bold">
                    [OFFERED] —{' '}
                    <CurrencyDisplay
                      currency={selectedTradeModal.perspective?.offered?.currency || 0}
                      compact
                    />
                  </div>
                  <ChestGrid
                    items={selectedTradeModal.perspective?.offered?.items || []}
                    totalSlots={18}
                    mode="slot"
                  />
                </div>
                <div className="space-y-2 overflow-x-auto border border-border-strong bg-canvas p-3">
                  <div className="font-bold">
                    [RECEIVED] —{' '}
                    <CurrencyDisplay
                      currency={selectedTradeModal.perspective?.received?.currency || 0}
                      compact
                    />
                  </div>
                  <ChestGrid
                    items={selectedTradeModal.perspective?.received?.items || []}
                    totalSlots={18}
                    mode="slot"
                  />
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}