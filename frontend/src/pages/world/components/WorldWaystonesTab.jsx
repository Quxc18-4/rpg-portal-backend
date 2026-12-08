import { useState } from 'react';
import DataTable from '../../../components/ui/DataTable';
import StatusTag from '../../../components/ui/StatusTag';
import WorldTableToolbar from './WorldTableToolbar';
import {
  formatVisitFeeLocalized,
  getWaystoneAccessLocalizedLabel,
  getWorldLocalizedName,
} from '../../../utils/worldLocalization.util';

const PAGE_SIZE = 10;

export default function WorldWaystonesTab({
  waystones = [],
  loading = false,
  onLocateOnMap,
  lang = 'vi',
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState('ACCESS_FIRST');
  const [page, setPage] = useState(1);

  const q = searchQuery.trim().toLowerCase();
  const filtered = waystones.filter((ws) => {
    if (!q) return true;
    const accessLocalized = getWaystoneAccessLocalizedLabel(ws.accessLevel, lang);
    const haystack = `${ws.customName || ''} ${ws.waystoneId || ''} ${ws.ownerName || ''} ${accessLocalized}`.toLowerCase();
    return haystack.includes(q);
  });

  const sorted = [...filtered].sort((a, b) => {
    if (sortMode === 'ACCESS_FIRST') {
      const rank = { OWNER: 1, FRIEND: 2, PRIVATE: 3, PUBLIC: 4 };
      return (rank[a.accessLevel] || 9) - (rank[b.accessLevel] || 9);
    }
    return Number(a.visitFee?.raw || 0) - Number(b.visitFee?.raw || 0);
  });

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = sorted.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const columns = [
    {
      key: 'name',
      header: lang === 'vi' ? 'TRỤ DỊCH CHUYỂN // CHỦ SỞ HỮU' : 'WAYSTONE // OWNER',
      render: (row) => (
        <div className="space-y-1 font-mono text-xs">
          <div className="font-sans text-sm font-bold text-ink-primary">
            {row.customName || row.waystoneId}
          </div>
          <div className="text-[11px] text-ink-secondary">
            {lang === 'vi' ? 'Chủ sở hữu:' : 'Owner:'} <strong>{row.ownerName}</strong> • Lv.
            {row.level}
          </div>
        </div>
      ),
    },
    {
      key: 'fee',
      width: '165px',
      cellClassName: 'whitespace-nowrap',
      header: lang === 'vi' ? 'PHÍ DỊCH CHUYỂN' : 'VISIT FEE',
      render: (row) => (
        <span className="font-mono text-xs font-bold text-accent-emerald tabular-nums">
          {formatVisitFeeLocalized(row.visitFee, lang)}
        </span>
      ),
    },
    {
      key: 'coords',
      width: '280px',
      header: lang === 'vi' ? 'TỌA ĐỘ // QUYỀN TRUY CẬP' : 'COORDINATES // ACCESS',
      render: (row) => (
        <div className="space-y-1 font-mono text-xs tabular-nums whitespace-nowrap">
          <StatusTag
            label={getWaystoneAccessLocalizedLabel(row.accessLevel, lang)}
            variant={
              row.accessLevel === 'PRIVATE'
                ? 'crimson'
                : row.accessLevel === 'PUBLIC'
                ? 'neutral'
                : 'emerald'
            }
          />
          {row.coordinates ? (
            <div className="font-bold text-ink-primary">
              [{getWorldLocalizedName(row.coordinates.world, lang)}] {row.coordinates.x},{' '}
              {row.coordinates.y}, {row.coordinates.z}
            </div>
          ) : (
            <div className="text-[11px] text-ink-secondary">
              {lang === 'vi' ? '[ẨN TỌA ĐỘ CÔNG KHAI]' : '[COORDINATES HIDDEN]'}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'action',
      align: 'right',
      width: '105px',
      cellClassName: 'whitespace-nowrap',
      header: 'RADAR',
      render: (row) =>
        row.coordinates ? (
          <button
            type="button"
            onClick={() => onLocateOnMap(row, 'WAYSTONE')}
            className="cursor-pointer rounded-none border border-border-strong bg-canvas px-2.5 py-1 font-mono text-[11px] font-bold whitespace-nowrap transition-colors duration-150 hover:bg-ink-primary hover:text-white"
          >
            [{lang === 'vi' ? 'BẢN ĐỒ' : 'MAP'}]
          </button>
        ) : (
          <span className="font-mono text-[10px] text-ink-secondary">—</span>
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
          lang === 'vi' ? 'Tìm tên trụ hoặc chủ sở hữu...' : 'Search waystone or owner...'
        }
        sortMode={sortMode}
        onSortChange={(val) => {
          setSortMode(val);
          setPage(1);
        }}
        sortOptions={[
          {
            value: 'ACCESS_FIRST',
            label: lang === 'vi' ? 'ƯU TIÊN: ĐÃ MỞ KHÓA TỌA ĐỘ' : 'SORT: UNLOCKED FIRST',
          },
          {
            value: 'FEE_ASC',
            label: lang === 'vi' ? 'PHÍ DỊCH CHUYỂN: THẤP -> CAO' : 'SORT: FEE LOW -> HIGH',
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
            lang === 'vi' ? '[KHÔNG CÓ DỮ LIỆU TRỤ DỊCH CHUYỂN]' : '[NO WAYSTONE RECORDS]'
          }
        />
      </div>
    </div>
  );
}