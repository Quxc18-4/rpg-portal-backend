import { useState } from 'react';
import DataTable from '../../../components/ui/DataTable';
import StatusTag from '../../../components/ui/StatusTag';
import WorldTableToolbar from './WorldTableToolbar';
import {
  getLayerLocalizedLabel,
  getZoneRadiusByStage,
  getZoneStateLocalizedLabel,
} from '../../../utils/worldLocalization.util';

const PAGE_SIZE = 10;

const STAGE_OBJECTIVES = {
  1: 25,
  2: 50,
  3: 75,
  4: 100,
};

function getStageTarget(zone) {
  const stage = Number(zone?.growthStage);
  if (STAGE_OBJECTIVES[stage]) return STAGE_OBJECTIVES[stage];
  if (Number(zone?.progress?.objective) > 0) return Number(zone.progress.objective);
  if (Number(zone?.targetKills) > 0) return Number(zone.targetKills);
  return 25;
}

function getKilledCount(zone) {
  if (typeof zone?.progress === 'object' && zone.progress !== null) {
    return Number(zone.progress.killed) || 0;
  }
  return Number(zone?.progress ?? zone?.killCount ?? zone?.currentKills) || 0;
}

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

export default function WorldZonesTab({
  zones = [],
  loading = false,
  onLocateOnMap,
  lang = 'vi',
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTown, setSelectedTown] = useState('ALL');
  const [sortMode, setSortMode] = useState('DIST_ASC');
  const [page, setPage] = useState(1);

  const townOptions = Array.from(
    new Set(zones.map((z) => z.nearestTown?.cityName).filter(Boolean))
  );

  const q = searchQuery.trim().toLowerCase();
  const filtered = zones.filter((z) => {
    if (selectedTown !== 'ALL' && z.nearestTown?.cityName !== selectedTown) {
      return false;
    }
    if (!q) return true;
    const haystack = `${z.localizedName} ${z.displayName} ${z.localizedFamily} ${z.level} ${z.coordinates.x} ${z.coordinates.z}`.toLowerCase();
    return haystack.includes(q);
  });

  const sorted = [...filtered].sort((a, b) => {
    const distA = a.nearestTown?.distance ?? a.distanceFromMainCity ?? 0;
    const distB = b.nearestTown?.distance ?? b.distanceFromMainCity ?? 0;
    if (sortMode === 'DIST_ASC') return distA - distB;
    if (sortMode === 'DIST_DESC') return distB - distA;
    if (sortMode === 'LEVEL_DESC') return Number(b.level) - Number(a.level);
    return Number(a.level) - Number(b.level);
  });

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = sorted.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const columns = [
    {
      key: 'name',
      header: lang === 'vi' ? 'VÙNG QUÁI // HỌ QUÁI' : 'ZONE // MONSTER FAMILY',
      render: (row) => {
        const isCave = row.layer === 'UNDERGROUND';
        return (
          <div className="space-y-1 font-mono text-xs">
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <StatusTag
                label={getLayerLocalizedLabel(row.layer, lang, { includeDepth: isCave })}
                variant={isCave ? 'neutral' : 'crimson'}
              />
              <span className="font-sans text-sm font-bold text-ink-primary">
                {row.localizedName}
              </span>
              {row.vipExclusive && (
                <StatusTag
                  label={lang === 'vi' ? 'TÌNH BÁO VIP' : 'VIP INTEL'}
                  variant="amber"
                />
              )}
              {row.hasActiveBoss && (
                <StatusTag
                  label={lang === 'vi' ? 'BOSS XUẤT HIỆN' : 'BOSS ACTIVE'}
                  variant="crimson"
                />
              )}
            </div>
            <div className="text-[11px] text-ink-secondary">{row.localizedFamily}</div>
          </div>
        );
      },
    },
    {
      key: 'level',
      width: '195px',
      header: lang === 'vi' ? 'CẤP ĐỘ // THÀNH CHÍNH' : 'LEVEL // NEAREST TOWN',
      render: (row) => (
        <div className="space-y-1 font-mono text-xs tabular-nums whitespace-nowrap">
          <div className="font-bold text-ink-primary">
            Lv.{row.level}{' '}
            <span className="font-normal text-ink-secondary">
              (R={getZoneRadiusByStage(row.growthStage)}m)
            </span>
          </div>
          <div className="text-[11px] text-accent-emerald">
            {row.nearestTown?.cityName}: <strong>{row.nearestTown?.distance}m</strong>
          </div>
        </div>
      ),
    },
    {
      key: 'stage',
      width: '295px',
      header: lang === 'vi' ? 'GIAI ĐOẠN // TIẾN ĐỘ' : 'STAGE // PROGRESS',
      render: (row) => {
        const isDead = row.state === 'DEAD_ZONE';
        const currentKills = getKilledCount(row);
        const targetKills = getStageTarget(row);
        const pct = Math.min(100, Math.round((currentKills / Math.max(1, targetKills)) * 100));
        const respawnMs = row.deadRemainingMs ?? row.respawnRemainingMs ?? row.remainingMs;

        return (
          <div className="space-y-1.5 font-mono text-xs tabular-nums">
            <div className="flex items-center justify-between gap-2 whitespace-nowrap">
              <StatusTag
                label={getZoneStateLocalizedLabel(row.state, row.growthStage, lang, {
                  includeDuration: isDead,
                })}
                variant={isDead ? 'neutral' : row.growthStage >= 4 ? 'crimson' : 'amber'}
              />
              {!isDead && (
                <span className="shrink-0 text-[11px] font-bold text-ink-primary">
                  {currentKills} / {targetKills}
                </span>
              )}
            </div>
            {isDead ? (
              <div className="text-[11px] text-ink-secondary whitespace-nowrap">
                {respawnMs
                  ? `${lang === 'vi' ? 'Tan biến sau' : 'Despawns in'}: ${formatCountdown(
                      respawnMs,
                      lang
                    )}`
                  : lang === 'vi'
                  ? 'Đang tái tạo...'
                  : 'Regenerating...'}
              </div>
            ) : (
              <div className="h-1.5 w-full rounded-none border border-border-strong bg-canvas">
                <div
                  className="h-full bg-accent-crimson transition-[width] duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: 'coords',
      width: '155px',
      cellClassName: 'whitespace-nowrap',
      header: lang === 'vi' ? 'TỌA ĐỘ' : 'COORDINATES',
      render: (row) => (
        <span className="font-mono text-xs font-bold text-ink-primary tabular-nums whitespace-nowrap">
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
          onClick={() => onLocateOnMap(row, 'ZONE')}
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
            value: 'LEVEL_ASC',
            label: lang === 'vi' ? 'SẮP XẾP: CẤP THẤP -> CAO' : 'SORT: LEVEL LOW -> HIGH',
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
            lang === 'vi' ? '[KHÔNG CÓ DỮ LIỆU VÙNG QUÁI]' : '[NO MATCHING MONSTER ZONES]'
          }
        />
      </div>
    </div>
  );
}