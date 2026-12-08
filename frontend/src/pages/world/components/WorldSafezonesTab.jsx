import { useState } from 'react';
import DataTable from '../../../components/ui/DataTable';
import StatusTag from '../../../components/ui/StatusTag';
import WorldTableToolbar from './WorldTableToolbar';
import { getSafezoneTypeLocalizedLabel } from '../../../utils/worldLocalization.util';

const PAGE_SIZE = 10;

export default function WorldSafezonesTab({
  safezones = [],
  loading = false,
  onLocateOnMap,
  lang = 'vi',
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState('TOWNS_FIRST');
  const [page, setPage] = useState(1);

  const q = searchQuery.trim().toLowerCase();
  const filtered = safezones.filter((sz) => {
    if (!q) return true;
    const categoryLabel = getSafezoneTypeLocalizedLabel(sz.isOutpost, lang);
    return `${sz.displayName} ${sz.id} ${categoryLabel}`.toLowerCase().includes(q);
  });

  const sorted = [...filtered].sort((a, b) => {
    if (sortMode === 'TOWNS_FIRST') {
      if (a.isOutpost !== b.isOutpost) return a.isOutpost ? 1 : -1;
    }
    return Number(b.radius || 0) - Number(a.radius || 0);
  });

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = sorted.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const columns = [
    {
      key: 'name',
      header: lang === 'vi' ? 'KHU AN TOÀN' : 'SAFEZONE',
      render: (row) => (
        <div className="flex items-center gap-2 font-mono text-xs whitespace-nowrap">
          <StatusTag
            label={getSafezoneTypeLocalizedLabel(row.isOutpost, lang)}
            variant={row.isOutpost ? 'amber' : 'emerald'}
          />
          <span className="font-sans text-sm font-bold text-ink-primary">{row.displayName}</span>
        </div>
      ),
    },
    {
      key: 'radius',
      width: '170px',
      cellClassName: 'whitespace-nowrap',
      header: lang === 'vi' ? 'BÁN KÍNH BẢO VỆ' : 'RADIUS',
      render: (row) => (
        <span className="font-mono text-xs font-bold tabular-nums">
          {row.radius} {lang === 'vi' ? 'block' : 'blocks'}
        </span>
      ),
    },
    {
      key: 'coords',
      width: '180px',
      cellClassName: 'whitespace-nowrap',
      header: lang === 'vi' ? 'TỌA ĐỘ' : 'COORDINATES',
      render: (row) => (
        <span className="font-mono text-xs font-bold tabular-nums">
          {Math.round(row.coordinates.x)}, {Math.round(row.coordinates.y)},{' '}
          {Math.round(row.coordinates.z)}
        </span>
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
          onClick={() => onLocateOnMap(row, 'SAFEZONE')}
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
        searchPlaceholder={
          lang === 'vi' ? 'Tìm thành chính hoặc tiền đồn...' : 'Search town or outpost...'
        }
        sortMode={sortMode}
        onSortChange={(val) => {
          setSortMode(val);
          setPage(1);
        }}
        sortOptions={[
          {
            value: 'TOWNS_FIRST',
            label: lang === 'vi' ? 'ƯU TIÊN: THÀNH CHÍNH' : 'SORT: MAIN TOWNS FIRST',
          },
          {
            value: 'RADIUS_DESC',
            label: lang === 'vi' ? 'BÁN KÍNH: LỚN -> NHỎ' : 'SORT: RADIUS LARGE -> SMALL',
          },
        ]}
        currentPage={safePage}
        totalPages={totalPages}
        totalItems={sorted.length}
        onPageChange={setPage}
        lang={lang}
      />

      <div
        key={`${q}|${sortMode}|${safePage}`}
        className="animate-fade-slide-up"
      >
        <DataTable
          columns={columns}
          rows={paginatedRows}
          rowKey={(row, idx) => row.id || idx}
          loading={loading}
          emptyText={
            lang === 'vi' ? '[KHÔNG CÓ DỮ LIỆU KHU AN TOÀN]' : '[NO SAFEZONE RECORDS]'
          }
        />
      </div>
    </div>
  );
}