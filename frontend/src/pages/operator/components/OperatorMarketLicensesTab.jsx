import { useMemo, useState } from 'react';
import { operatorApi } from '../../../api/services/operator.api';
import { marketApi } from '../../../api/services/market.api';
import { useAsyncData } from '../../../hooks/useAsyncData';
import { formatDateTime } from '../../../utils/date.util';
import CurrencyDisplay from '../../../components/rpg/CurrencyDisplay';
import ItemSlotCell from '../../../components/rpg/ItemSlotCell';
import DataTable from '../../../components/ui/DataTable';
import StatusTag from '../../../components/ui/StatusTag';
import LicenseBetDetailModal from './LicenseBetDetailModal';
import { partitionLicenseBetRounds } from '../../../utils/licenseBetRounds.util';

const HOUSE_TAX_RATE = 0.05;
const ACTIVE_ROUND_STATUSES = new Set(['PENDING_DEBIT', 'CONFIRMED']);

function resolveAuctionExpiry(row) {
  return row?.expireAt || row?.expiresAt || row?.expiredAt || row?.endTime || row?.soldAt || null;
}

export default function OperatorMarketLicensesTab({ onInspectTarget, lang = 'vi' }) {
  const [selectedAuction, setSelectedAuction] = useState(null);
  const [selectedLicensePool, setSelectedLicensePool] = useState(null);

  const [licenseSearchInput, setLicenseSearchInput] = useState('');
  const [licenseSearch, setLicenseSearch] = useState('');
  const [betPoolFilter, setBetPoolFilter] = useState('ALL');
  const [licensePage, setLicensePage] = useState(1);

  const { data: auctionsData, loading: auctionsLoading } = useAsyncData(
    () => operatorApi.getAuctions({ page: 1, limit: 25 }),
    []
  );

  const { data: licensesData, loading: licensesLoading } = useAsyncData(() => {
    const params = { page: licensePage, limit: 10 };
    if (licenseSearch.trim()) params.q = licenseSearch.trim();
    if (betPoolFilter === 'ACTIVE_RACE') params.status = 'active';
    return marketApi.getLicenses(params);
  }, [licensePage, licenseSearch, betPoolFilter]);

  const { data: licenseBetsData } = useAsyncData(
    () => operatorApi.getLicenseBets({ page: 1, limit: 100 }),
    []
  );

  const handleLicenseSearchSubmit = (e) => {
    e.preventDefault();
    setLicensePage(1);
    setLicenseSearch(licenseSearchInput.trim());
  };

  const auctionsList = Array.isArray(auctionsData?.items) ? auctionsData.items : [];
  const rawLicensesList = Array.isArray(licensesData?.items) ? licensesData.items : [];
  const rawLicensePage = licensesData?.pagination || {};
  const licensePagination = {
    page: Number(rawLicensePage.page || licensePage),
    totalPages: Math.max(1, Number(rawLicensePage.totalPages ?? rawLicensePage.pages ?? 1)),
    total: Number(rawLicensePage.totalItems ?? rawLicensePage.total ?? rawLicensesList.length),
  };

  const allBetsList = useMemo(() => {
    if (Array.isArray(licenseBetsData?.items)) return licenseBetsData.items;
    if (Array.isArray(licenseBetsData?.bets)) return licenseBetsData.bets;
    if (Array.isArray(licenseBetsData)) return licenseBetsData;
    return [];
  }, [licenseBetsData]);

  // Chỉ tính quỹ & tỷ lệ từ PHIÊN HIỆN TẠI (CONFIRMED / PENDING_DEBIT), tách riêng số kỳ cũ đã đóng gói
  const activeStatsByItemId = useMemo(() => {
    const ticketsByItem = new Map();
    for (const b of allBetsList) {
      if (!b.itemId) continue;
      if (!ticketsByItem.has(b.itemId)) ticketsByItem.set(b.itemId, []);
      ticketsByItem.get(b.itemId).push(b);
    }

    const statsMap = new Map();
    for (const [itemId, itemTickets] of ticketsByItem.entries()) {
      const { activeRound, archivedRounds } = partitionLicenseBetRounds(itemTickets);
      const byCandidateLower = new Map();
      const rawCandidateNames = new Map();
      let activeValidCount = 0;

      for (const t of activeRound.tickets) {
        const st = String(t.status || '').toUpperCase();
        if (!ACTIVE_ROUND_STATUSES.has(st)) continue;
        activeValidCount += 1;
        const amt = Number(t.amount || 0);
        const candName = t.candidateUsername || 'Unknown';
        const lowerKey = String(candName).trim().toLowerCase();
        byCandidateLower.set(lowerKey, (byCandidateLower.get(lowerKey) || 0) + amt);
        if (!rawCandidateNames.has(lowerKey)) {
          rawCandidateNames.set(lowerKey, candName);
        }
      }

      statsMap.set(itemId, {
        activeValidStake: activeRound.validStake,
        activeValidCount,
        archivedRoundsCount: archivedRounds.length,
        byCandidateLower,
        rawCandidateNames,
      });
    }

    return statsMap;
  }, [allBetsList]);

  const filteredLicensesList = useMemo(() => {
    return rawLicensesList.filter((row) => {
      const isBettingOpen = Boolean(row.raceStatus?.isBettingOpen);
      const activeRacers = Number(row.raceStatus?.activeRacersCount || 0);
      if (betPoolFilter === 'BETTING_OPEN') return isBettingOpen;
      if (betPoolFilter === 'LOCKED_80') return !isBettingOpen && activeRacers > 0;
      if (betPoolFilter === 'HOT_RACE') return Boolean(row.raceStatus?.isHotRace);
      return true;
    });
  }, [rawLicensesList, betPoolFilter]);

  const auctionColumns = [
    {
      key: 'item',
      width: '44%',
      header: lang === 'vi' ? 'VẬT PHẨM ĐẤU GIÁ' : 'AUCTION ITEM',
      render: (row) => (
        <div className="flex items-center gap-2.5 font-mono text-xs">
          <ItemSlotCell item={row.item} size="sm" onClick={() => setSelectedAuction(row)} />
          <div>
            <div className="font-bold text-ink-primary">
              {row.item?.displayName || row.item?.type || 'ITEM'} x{row.item?.amount ?? 1}
            </div>
            <div className="text-[11px] text-ink-secondary">
              Seller: <strong>{row.seller?.username || 'Unknown'}</strong>
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'price',
      width: '26%',
      header: lang === 'vi' ? 'GIÁ NIÊM YẾT' : 'LISTED PRICE',
      align: 'right',
      render: (row) => <CurrencyDisplay currency={row.price || 0} compact />,
    },
    {
      key: 'status',
      width: '30%',
      header: lang === 'vi' ? 'HẠN ĐẤU GIÁ // CHI TIẾT' : 'EXPIRY // INSPECT',
      align: 'right',
      render: (row) => {
        const expiryVal = resolveAuctionExpiry(row);
        return (
          <div className="flex flex-col items-end gap-1 font-mono text-xs">
            <div className="flex items-center gap-1.5">
              <StatusTag
                label={row.status || 'ACTIVE'}
                variant={row.status === 'ACTIVE' ? 'emerald' : 'neutral'}
              />
              <button
                type="button"
                onClick={() => setSelectedAuction(row)}
                className="border border-border-strong bg-canvas px-1.5 py-0.5 text-[10px] font-bold hover:bg-ink-primary hover:text-white"
              >
                [CHI TIẾT]
              </button>
            </div>
            <div className="text-[10px] text-ink-secondary">
              {expiryVal
                ? `${lang === 'vi' ? 'Hết hạn:' : 'Exp:'} ${formatDateTime(expiryVal, lang)}`
                : formatDateTime(row.listedAt, lang)}
            </div>
          </div>
        );
      },
    },
  ];

  const licenseBettingColumns = [
    {
      key: 'pool',
      width: '30%',
      header: lang === 'vi' ? 'KÈO GIẤY PHÉP // TRẠNG THÁI' : 'BETTING POOL // STATE',
      render: (row) => {
        const isOpen = Boolean(row.raceStatus?.isBettingOpen);
        const activeRacers = Number(row.raceStatus?.activeRacersCount || 0);
        const stat = activeStatsByItemId.get(row.itemId);

        return (
          <div className="space-y-1">
            <div className="font-sans text-sm font-bold text-ink-primary">
              {row.displayName || row.itemId}
            </div>
            <div className="text-[10px] text-ink-secondary">{row.itemId}</div>
            <div className="flex flex-wrap gap-1 pt-0.5">
              {row.raceStatus?.isHotRace && <StatusTag label="HOT RACE" variant="amber" />}
              {isOpen ? (
                <StatusTag
                  label={lang === 'vi' ? 'ĐANG MỞ CƯỢC' : 'BETTING OPEN'}
                  variant="emerald"
                />
              ) : activeRacers > 0 ? (
                <StatusTag
                  label={lang === 'vi' ? 'KHÓA CƯỢC >=80%' : 'LOCKED >=80%'}
                  variant="crimson"
                />
              ) : (
                <StatusTag
                  label={lang === 'vi' ? 'CHƯA CÓ CỬA ĐUA' : 'NO RACERS'}
                  variant="neutral"
                />
              )}
              {stat?.archivedRoundsCount > 0 && (
                <StatusTag
                  label={
                    lang === 'vi'
                      ? `${stat.archivedRoundsCount} KỲ CŨ`
                      : `${stat.archivedRoundsCount} ARCHIVED`
                  }
                  variant="neutral"
                />
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: 'odds',
      width: '44%',
      header: lang === 'vi' ? 'CỬA ĐUA & TỶ LỆ PHIÊN HIỆN TẠI' : 'ACTIVE ROUND ODDS',
      render: (row) => {
        const id = row.itemId;
        const investors = Array.isArray(row.topInvestors) ? row.topInvestors : [];
        const stat = activeStatsByItemId.get(id);
        const activePool = stat?.activeValidStake || 0;

        if (investors.length === 0 && activePool === 0) {
          return (
            <span className="text-[11px] text-ink-secondary">
              {lang === 'vi' ? '[PHIÊN MỚI CHƯA CÓ CƯỢC]' : '[NEW ROUND — NO BETS]'}
            </span>
          );
        }

        const candidates =
          investors.length > 0
            ? investors.slice(0, 3).map((inv) => {
                const lowerKey = String(inv.username || '').trim().toLowerCase();
                const stakedOnCandidate = stat?.byCandidateLower.get(lowerKey) || 0;
                const poolSharePct =
                  activePool > 0 ? ((stakedOnCandidate / activePool) * 100).toFixed(0) : '0';
                const losePool = Math.max(0, activePool - stakedOnCandidate);
                const multiplier =
                  stakedOnCandidate > 0
                    ? (1 + (losePool * (1 - HOUSE_TAX_RATE)) / stakedOnCandidate).toFixed(2)
                    : null;
                return {
                  username: inv.username,
                  racePct: inv.progressPercent ?? 0,
                  stakedOnCandidate,
                  poolSharePct,
                  multiplier,
                };
              })
            : [...(stat?.byCandidateLower.entries() || [])].map(
                ([lowerKey, stakedOnCandidate]) => {
                  const poolSharePct =
                    activePool > 0 ? ((stakedOnCandidate / activePool) * 100).toFixed(0) : '0';
                  const losePool = Math.max(0, activePool - stakedOnCandidate);
                  const multiplier =
                    stakedOnCandidate > 0
                      ? (1 + (losePool * (1 - HOUSE_TAX_RATE)) / stakedOnCandidate).toFixed(2)
                      : null;
                  return {
                    username: stat.rawCandidateNames.get(lowerKey) || lowerKey,
                    racePct: null,
                    stakedOnCandidate,
                    poolSharePct,
                    multiplier,
                  };
                }
              );

        return (
          <div className="space-y-1.5 text-[11px] tabular-nums">
            {candidates.map((c) => (
              <div
                key={c.username}
                className="border-b border-border-subtle pb-1 last:border-b-0 last:pb-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <strong className="text-ink-primary">{c.username}</strong>
                  <div className="flex items-center gap-1.5">
                    {c.racePct !== null && (
                      <span className="text-[10px] text-ink-secondary">
                        ({lang === 'vi' ? 'Đua' : 'Race'}: {c.racePct}%)
                      </span>
                    )}
                    <StatusTag label={`Quỹ: ${c.poolSharePct}%`} variant="amber" />
                    {c.multiplier && <StatusTag label={`x${c.multiplier}`} variant="emerald" />}
                  </div>
                </div>
                {c.stakedOnCandidate > 0 && (
                  <div className="mt-0.5 text-right">
                    <CurrencyDisplay currency={c.stakedOnCandidate} compact />
                  </div>
                )}
              </div>
            ))}
          </div>
        );
      },
    },
    {
      key: 'controls',
      width: '26%',
      align: 'right',
      header: lang === 'vi' ? 'QUỸ PHIÊN MỚI // BẢNG PHỤ' : 'ACTIVE POOL // AUDIT',
      render: (row) => {
        const id = row.itemId;
        const stat = activeStatsByItemId.get(id);
        const activePool = stat?.activeValidStake || 0;

        return (
          <div className="flex flex-col items-end gap-1.5 tabular-nums">
            <CurrencyDisplay currency={activePool} compact />
            <div className="text-[10px] text-ink-secondary">
              {stat?.activeValidCount || 0}{' '}
              {lang === 'vi' ? 'phiếu phiên này' : 'active tickets'}
            </div>
            <button
              type="button"
              onClick={() => setSelectedLicensePool(row)}
              className="border border-border-strong bg-canvas px-2.5 py-0.5 text-[10px] font-bold text-ink-primary hover:bg-ink-primary hover:text-white"
            >
              {lang === 'vi' ? '[MỞ BẢNG PHỤ]' : '[OPEN AUDIT]'}
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="grid items-start gap-4 lg:grid-cols-12">
      {/* Cột trái: Phiên đấu giá toàn server */}
      <div className="space-y-3 lg:col-span-5">
        <div className="border border-border-strong bg-surface px-4 py-2.5 font-mono text-xs font-bold uppercase text-ink-primary">
          [LIVE AUCTIONS // {lang === 'vi' ? 'PHIÊN ĐẤU GIÁ TOÀN SERVER' : 'SERVER AUCTIONS'}]
        </div>
        <DataTable
          columns={auctionColumns}
          rows={auctionsList}
          rowKey={(row, idx) => row.id || idx}
          loading={auctionsLoading}
        />
      </div>

      {/* Cột phải: Giám sát tỷ lệ Parimutuel & Quỹ kèo giấy phép */}
      <div className="space-y-3 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2 border border-border-strong bg-surface px-4 py-2.5 font-mono text-xs">
          <span className="font-bold uppercase text-ink-primary">
            [LICENSE BETTING POOLS //{' '}
            {lang === 'vi' ? 'GIÁM SÁT QUỸ & TỶ LỆ CƯỢC' : 'POOLS & PARIMUTUEL ODDS'}]
          </span>
          <span className="text-[11px] text-ink-secondary tabular-nums">
            {lang === 'vi' ? 'TỔNG KÈO' : 'POOLS'}:{' '}
            <strong className="text-ink-primary">{licensePagination.total}</strong>
          </span>
        </div>

        <form
          onSubmit={handleLicenseSearchSubmit}
          className="flex flex-wrap items-center gap-2 border border-border-strong bg-surface p-2.5 font-mono text-xs"
        >
          <input
            type="text"
            value={licenseSearchInput}
            onChange={(e) => setLicenseSearchInput(e.target.value)}
            placeholder={lang === 'vi' ? 'Tìm tên vật phẩm / mã kèo...' : 'Search pool...'}
            className="min-w-[140px] flex-1 border border-border-strong bg-canvas px-2.5 py-1 text-xs"
          />
          <select
            value={betPoolFilter}
            onChange={(e) => {
              setLicensePage(1);
              setBetPoolFilter(e.target.value);
            }}
            className="border border-border-strong bg-canvas px-2 py-1 text-xs font-semibold"
          >
            <option value="ALL">ALL POOLS</option>
            <option value="BETTING_OPEN">
              {lang === 'vi' ? 'ĐANG MỞ CƯỢC (<80%)' : 'BETTING OPEN (<80%)'}
            </option>
            <option value="LOCKED_80">
              {lang === 'vi' ? 'KHÓA CƯỢC (>=80%)' : 'LOCKED (>=80%)'}
            </option>
            <option value="HOT_RACE">HOT RACE</option>
          </select>
          <button
            type="submit"
            className="border border-border-strong bg-ink-primary px-3 py-1 font-bold text-white"
          >
            [LỌC]
          </button>
        </form>

        <DataTable
          columns={licenseBettingColumns}
          rows={filteredLicensesList}
          rowKey={(row, idx) => row.itemId || row.id || idx}
          loading={licensesLoading}
        />

        <div className="flex items-center justify-between border border-border-strong bg-surface px-3 py-2 font-mono text-xs tabular-nums">
          <span className="text-[11px] text-ink-secondary">
            {lang === 'vi' ? 'HIỂN THỊ' : 'SHOWING'} {filteredLicensesList.length} /{' '}
            {licensePagination.total}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={licensePage <= 1}
              onClick={() => setLicensePage((p) => Math.max(1, p - 1))}
              className="border border-border-strong bg-canvas px-2 py-0.5 font-bold disabled:opacity-40"
            >
              {'< TRƯỚC'}
            </button>
            <span className="font-bold text-ink-primary">
              {licensePagination.page} / {licensePagination.totalPages}
            </span>
            <button
              type="button"
              disabled={licensePage >= licensePagination.totalPages}
              onClick={() => setLicensePage((p) => p + 1)}
              className="border border-border-strong bg-canvas px-2 py-0.5 font-bold disabled:opacity-40"
            >
              {'SAU >'}
            </button>
          </div>
        </div>
      </div>

      {/* Bảng phụ 2 cột có phân luồng Phiên Hiện Tại vs Kỳ Đã Đóng Gói */}
      {selectedLicensePool && (
        <LicenseBetDetailModal
          key={selectedLicensePool.itemId}
          license={selectedLicensePool}
          onClose={() => setSelectedLicensePool(null)}
          onInspectTarget={onInspectTarget}
          lang={lang}
        />
      )}

      {/* Modal Chi tiết Phiên Đấu Giá */}
      {selectedAuction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setSelectedAuction(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto border-2 border-border-strong bg-surface p-5 font-mono text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border-strong pb-3">
              <div className="font-bold uppercase text-ink-primary">
                [AUCTION LISTING // #{selectedAuction.id}]
              </div>
              <button
                type="button"
                onClick={() => setSelectedAuction(null)}
                className="border border-border-strong bg-canvas px-2.5 py-1 font-bold hover:bg-subheader"
              >
                [X]
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div className="flex items-start gap-3.5 border border-border-subtle bg-canvas p-3.5">
                <ItemSlotCell item={selectedAuction.item} size="lg" />
                <div className="space-y-1">
                  <div className="text-sm font-bold text-ink-primary">
                    {selectedAuction.item?.displayName || selectedAuction.item?.type} x
                    {selectedAuction.item?.amount ?? 1}
                  </div>
                  <div className="text-xs text-ink-secondary">
                    Seller: <strong>{selectedAuction.seller?.username || 'Unknown'}</strong>
                  </div>
                  <div>
                    <CurrencyDisplay currency={selectedAuction.price || 0} />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 border border-border-subtle bg-canvas p-3.5 text-xs">
                <div>
                  <span className="text-[11px] text-ink-secondary">LISTED AT:</span>
                  <div className="font-bold text-ink-primary">
                    {formatDateTime(selectedAuction.listedAt, lang)}
                  </div>
                </div>
                <div>
                  <span className="text-[11px] text-ink-secondary">EXPIRES AT:</span>
                  <div className="font-bold text-accent-amber">
                    {formatDateTime(resolveAuctionExpiry(selectedAuction), lang)}
                  </div>
                </div>
              </div>

              {Array.isArray(selectedAuction.item?.lore) &&
                selectedAuction.item.lore.length > 0 && (
                  <div className="border-2 border-mc-tooltip-border bg-mc-tooltip-bg p-3.5 text-xs text-[#AAAAAA]">
                    {selectedAuction.item.lore.map((line, i) => (
                      <div key={i}>{line || '\u00A0'}</div>
                    ))}
                  </div>
                )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}