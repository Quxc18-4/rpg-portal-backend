import { useState } from 'react';
import DataTable from '../../../components/ui/DataTable';
import StatusTag from '../../../components/ui/StatusTag';
import WorldTableToolbar from './WorldTableToolbar';
import {
  getDenStateLocalizedLabel,
  getDenTierLocalizedName,
  getDenTypeLocalizedLabel,
} from '../../../utils/worldLocalization.util';

const PAGE_SIZE = 10;

function formatCountdown(ms, lang = 'vi') {
  const totalSec = Math.max(0, Math.floor(Number(ms || 0) / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    return lang === 'vi' ? `${hrs}g ${mins % 60}p` : `${hrs}h ${mins % 60}m`;
  }
  return lang === 'vi'
    ? `${mins}p ${String(secs).padStart(2, '0')}s`
    : `${mins}m ${String(secs).padStart(2, '0')}s`;
}

export default function WorldDensTab({
  dens = [],
  loading = false,
  onLocateOnMap,
  lang = 'vi',
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTown, setSelectedTown] = useState('ALL');
  const [sortMode, setSortMode] = useState('DIST_ASC');
  const [page, setPage] = useState(1);

  const townOptions = Array.from(
    new Set(dens.map((d) => d.nearestTown?.cityName).filter(Boolean))
  );

  const q = searchQuery.trim().toLowerCase();
  const filtered = dens.filter((d) => {
    if (selectedTown !== 'ALL' && d.nearestTown?.cityName !== selectedTown) {
      return false;
    }
    if (!q) return true;
    const tierLocalized = getDenTierLocalizedName(d.tier, lang);
    const haystack = `${d.localizedMob} ${d.mobType} ${d.tier} ${tierLocalized} ${d.level} ${d.coordinates.x} ${d.coordinates.z}`.toLowerCase();
    return haystack.includes(q);
  });

  const sorted = [...filtered].sort((a, b) => {
    const distA = a.nearestTown?.distance ?? a.distanceFromMainCity ?? 0;
    const distB = b.nearestTown?.distance ?? b.distanceFromMainCity ?? 0;
    if (sortMode === 'DIST_ASC') return distA - distB;
    if (sortMode === 'DIST_DESC') return distB - distA;
    if (sortMode === 'LEVEL_DESC') return Number(b.level) - Number(a.level);
    return Number(a.remainingMs || 0) - Number(b.remainingMs || 0);
  });

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = sorted.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const columns = [
    {
      key: 'mobType',
      header: lang === 'vi' ? 'Ổ QUÁI / RÃNH NỨT' : 'DEN / RIFT',
      render: (row) => (
        <div className="space-y-1 font-mono text-xs">
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <StatusTag
              label={getDenTypeLocalizedLabel(row.isRift, lang, { includeLayer: true })}
              variant={row.isRift ? 'crimson' : 'amber'}
            />
            <span className="font-sans text-sm font-bold text-ink-primary">
              {row.localizedMob}
            </span>
          </div>
          <div className="text-[11px] text-ink-secondary">
            {lang === 'vi'
              ? `Hạng: ${getDenTierLocalizedName(row.tier, lang)} • Cấp ${row.level} • Bán kính 150m`
              : `Tier: ${getDenTierLocalizedName(row.tier, lang)} • Lv.${row.level} • Aura 150m`}
          </div>
        </div>
      ),
    },
    {
      key: 'state',
      width: '190px',
      header: lang === 'vi' ? 'TRẠNG THÁI // HẾT HẠN' : 'STATE // EXPIRES',
      render: (row) => (
        <div className="space-y-1 font-mono text-xs tabular-nums whitespace-nowrap">
          <StatusTag
            label={getDenStateLocalizedLabel(row.state, lang)}
            variant={row.state === 'ACTIVE' ? 'crimson' : 'neutral'}
          />
          <div className="text-[11px] text-accent-amber">
            {formatCountdown(row.remainingMs, lang)}
          </div>
        </div>
      ),
    },
    {
      key: 'coords',
      width: '230px',
      header: lang === 'vi' ? 'TỌA ĐỘ // THÀNH CHÍNH' : 'COORDINATES // NEAREST TOWN',
      render: (row) => (
        <div className="space-y-1 font-mono text-xs tabular-nums whitespace-nowrap">
          <div className="font-bold text-ink-primary">
            {Math.round(row.coordinates.x)}, {Math.round(row.coordinates.y)},{' '}
            {Math.round(row.coordinates.z)}
          </div>
          <div className="text-[11px] text-accent-emerald">
            {row.nearestTown?.cityName}: <strong>{row.nearestTown?.distance}m</strong>
          </div>
        </div>
      ),
    },
    {
      key: 'action',
      align: 'right',
      width: '105px',
      cellClassName: 'whitespace-nowrap',
      header: 'RADAR',
      render: (row) => (
        <button
          type="button"
          onClick={() => onLocateOnMap(row, 'DEN')}
          className="cursor-pointer rounded-none border border-border-strong bg-canvas px-2.5 py-1 font-mono text-[11px] font-bold whitespace-nowrap transition-colors duration-150 hover:bg-ink-primary hover:text-white"
        >
          [{lang === 'vi' ? 'BẢN ĐỒ' : 'MAP'}]
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-2">
      <WorldTableToolbar
        searchQuery={searchQuery}
        onSearchChange={(val) => {
          setSearchQuery(val);
          setPage(1);
        }}
        townOptions={townOptions}
        selectedTown={selectedTown}
        onTownChange={(val) => {
          setSelectedTown(val);
          setPage(1);
        }}
        sortMode={sortMode}
        onSortChange={(val) => {
          setSortMode(val);
          setPage(1);
        }}
        sortOptions={[
          {
            value: 'DIST_ASC',
            label: lang === 'vi' ? 'SẮP XẾP: GẦN THÀNH NHẤT' : 'SORT: NEAREST TOWN',
          },
          {
            value: 'DIST_DESC',
            label: lang === 'vi' ? 'SẮP XẾP: XA THÀNH NHẤT' : 'SORT: FARTHEST TOWN',
          },
          {
            value: 'LEVEL_DESC',
            label: lang === 'vi' ? 'SẮP XẾP: CẤP CAO -> THẤP' : 'SORT: LEVEL HIGH -> LOW',
          },
          {
            value: 'EXPIRES_ASC',
            label: lang === 'vi' ? 'SẮP XẾP: SẮP HẾT HẠN' : 'SORT: EXPIRING SOON',
          },
        ]}
        currentPage={safePage}
        totalPages={totalPages}
        totalItems={sorted.length}
        onPageChange={setPage}
        lang={lang}
      />

      <div
        key={`${q}|${selectedTown}|${sortMode}|${safePage}`}
        className="animate-fade-slide-up"
      >
        <DataTable
          columns={columns}
          rows={paginatedRows}
          rowKey={(row, idx) => row.id || idx}
          loading={loading}
          emptyText={
            lang === 'vi' ? '[KHÔNG CÓ Ổ QUÁI HAY RÃNH NỨT NÀO]' : '[NO ACTIVE DENS OR RIFTS]'
          }
        />
      </div>
    </div>
  );
}