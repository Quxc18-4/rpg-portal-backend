import { useMemo, useState } from 'react';
import ChestGrid from '../ChestGrid';
import StatusTag from '../../ui/StatusTag';

const CROPS_PER_PAGE = 6;

function formatRemainingDuration(ms, lang = 'vi') {
  const safeMs = Math.max(0, Number(ms) || 0);
  if (safeMs === 0) return lang === 'vi' ? 'SẴN SÀNG THU HOẠCH' : 'READY TO HARVEST';
  const totalSec = Math.floor(safeMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hours > 0) return `${hours}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

export default function PlayerWorldAssetsPanel({
  jobsData = {},
  mountsData = {},
  cropsData = {},
  waystonesData = {},
  questsList = [],
  rewardsList = [],
  extraLoading = false,
  lang = 'vi',
}) {
  const [openMountSaddles, setOpenMountSaddles] = useState({});
  const [cropSort, setCropSort] = useState('ready_first');
  const [cropPage, setCropPage] = useState(1);

  const jobsEntries = Object.entries(jobsData?.jobs || {});
  const mountsList = Array.isArray(mountsData?.mounts) ? mountsData.mounts : [];
  const cropsPlots = Array.isArray(cropsData?.plots) ? cropsData.plots : [];
  const waystonesList = Array.isArray(waystonesData?.waystones) ? waystonesData.waystones : [];

  const sortedCrops = useMemo(() => {
    return [...cropsPlots].sort((a, b) => {
      if (cropSort === 'seed_asc') {
        return String(a.seedId || '').localeCompare(String(b.seedId || ''));
      }
      if (cropSort === 'progress_desc') {
        return Number(b.progressPercent || 0) - Number(a.progressPercent || 0);
      }
      if (Boolean(b.isReady) !== Boolean(a.isReady)) return b.isReady ? 1 : -1;
      return Number(b.progressPercent || 0) - Number(a.progressPercent || 0);
    });
  }, [cropsPlots, cropSort]);

  const totalCropPages = Math.max(1, Math.ceil(sortedCrops.length / CROPS_PER_PAGE));
  const safeCropPage = Math.min(cropPage, totalCropPages);
  const visibleCrops = sortedCrops.slice(
    (safeCropPage - 1) * CROPS_PER_PAGE,
    safeCropPage * CROPS_PER_PAGE
  );

  return (
    <div className="animate-fade-slide-up space-y-4 border border-border-strong bg-surface p-3.5 font-mono text-xs sm:p-4">
      {/* Hàng 1: Nghề nghiệp & Thú cưỡi chia 2 cột rộng */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="border border-border-subtle bg-canvas p-3">
          <div className="font-bold text-ink-primary">
            [JOBS // {lang === 'vi' ? 'NGHỀ NGHIỆP' : 'PROFESSIONS'}]
          </div>
          {jobsEntries.length === 0 ? (
            <div className="mt-2 text-[11px] text-ink-secondary">NONE</div>
          ) : (
            <div className="mt-2 grid gap-2 sm:grid-cols-2 tabular-nums">
              {jobsEntries.map(([jobKey, jobVal]) => (
                <div
                  key={jobKey}
                  className="flex items-center justify-between border border-border-subtle bg-surface px-2.5 py-1.5"
                >
                  <strong className="uppercase">{jobKey}</strong>
                  <span>
                    LV.{jobVal?.level ?? 1} ({jobVal?.exp ?? 0} EXP)
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border border-border-subtle bg-canvas p-3">
          <div className="font-bold text-ink-primary">
            [MOUNTS // {lang === 'vi' ? 'THÚ CƯỠI & TÚI YÊN' : 'MOUNTS & SADDLEBAGS'}:{' '}
            {mountsList.length}]
          </div>
          {mountsList.length === 0 ? (
            <div className="mt-2 text-[11px] text-ink-secondary">NONE</div>
          ) : (
            <div className="mt-2 space-y-2">
              {mountsList.map((m) => {
                const saddleItems = Array.isArray(m.saddleStorage?.items)
                  ? m.saddleStorage.items
                  : [];
                const isOpen = Boolean(openMountSaddles[m.slot]);
                const inferredSaddleSlots = Math.max(
                  9,
                  Number(m.saddleStorage?.size || m.saddleStorage?.capacity) ||
                    Math.ceil(
                      (Math.max(0, ...saddleItems.map((it) => Number(it.slot ?? 0))) + 1) / 9
                    ) * 9
                );

                return (
                  <div key={m.slot} className="border border-border-strong bg-surface p-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        SLOT #{m.slot}: <strong>{m.customName || m.type}</strong> (
                        {saddleItems.length} items)
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setOpenMountSaddles((prev) => ({ ...prev, [m.slot]: !prev[m.slot] }))
                        }
                        className={`border px-2 py-0.5 text-[11px] font-bold transition-colors ${
                          isOpen
                            ? 'border-amber-500 bg-amber-500 text-[#141210]'
                            : 'border-border-strong bg-canvas text-ink-primary hover:bg-subheader'
                        }`}
                      >
                        {isOpen
                          ? lang === 'vi'
                            ? '[ĐÓNG TÚI YÊN]'
                            : '[CLOSE SADDLE]'
                          : lang === 'vi'
                          ? '[MỞ TÚI YÊN]'
                          : '[OPEN SADDLE]'}
                      </button>
                    </div>

                    <div className="guild-collapse" data-open={isOpen ? 'true' : 'false'}>
                      <div className="guild-collapse-inner">
                        <div className="mt-2 overflow-x-auto border-t border-border-subtle pt-2">
                          <ChestGrid
                            items={saddleItems}
                            totalSlots={inferredSaddleSlots}
                            mode="slot"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Hàng 2: Nông trại (Crops) có Sort & Phân trang */}
      <div className="space-y-2.5 border border-border-subtle bg-canvas p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-ink-primary">
              [CROPS // {lang === 'vi' ? 'NÔNG TRẠI' : 'FARMING PLOTS'}:{' '}
              {cropsData?.totalPlots ?? cropsPlots.length}]
            </span>
            <StatusTag
              label={`${lang === 'vi' ? 'SẴN SÀNG' : 'READY'}: ${cropsData?.readyCount ?? 0}`}
              variant={(cropsData?.readyCount ?? 0) > 0 ? 'emerald' : 'neutral'}
            />
          </div>

          {cropsPlots.length > 0 && (
            <select
              value={cropSort}
              onChange={(e) => {
                setCropSort(e.target.value);
                setCropPage(1);
              }}
              className="w-full border border-border-strong bg-surface px-2.5 py-1 text-[11px] font-bold text-ink-primary outline-none sm:w-auto"
            >
              <option value="ready_first">
                {lang === 'vi' ? 'SẮP XẾP: SẴN SÀNG TRƯỚC' : 'SORT: READY FIRST'}
              </option>
              <option value="progress_desc">
                {lang === 'vi' ? 'TIẾN ĐỘ CAO -> THẤP' : 'PROGRESS: HIGH -> LOW'}
              </option>
              <option value="seed_asc">
                {lang === 'vi' ? 'LOẠI HẠT GIỐNG (A-Z)' : 'SEED ID (A-Z)'}
              </option>
            </select>
          )}
        </div>

        {visibleCrops.length === 0 ? (
          <div className="text-[11px] text-ink-secondary">
            [{lang === 'vi' ? 'CHƯA CÓ LUỐNG CÂY NÀO' : 'NO ACTIVE CROP PLOTS'}]
          </div>
        ) : (
          <>
            <div className="grid gap-2.5 md:grid-cols-2 lg:grid-cols-3 tabular-nums">
              {visibleCrops.map((plot, idx) => {
                const pct = Math.min(100, Math.max(0, Number(plot.progressPercent) || 0));
                const coord = plot.coordinates;
                return (
                  <div
                    key={plot.locationKey || idx}
                    className="space-y-1.5 border border-border-strong bg-surface p-2.5"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <strong className="uppercase text-ink-primary">
                        {plot.seedId || 'UNKNOWN_SEED'}
                      </strong>
                      <StatusTag
                        label={plot.isReady ? 'READY' : `${pct}%`}
                        variant={plot.isReady ? 'emerald' : 'amber'}
                      />
                    </div>

                    <div className="h-2 w-full border border-border-strong bg-canvas">
                      <div
                        className={`h-full transition-[width] duration-300 ${
                          plot.isReady ? 'bg-accent-emerald' : 'bg-accent-amber'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-ink-secondary">
                      <span>
                        {lang === 'vi' ? 'Lượt thu' : 'Harvests'}:{' '}
                        <strong className="text-ink-primary">
                          {plot.harvestsLeft ?? 0}/{plot.maxHarvests ?? 1}
                        </strong>
                      </span>
                      <span>{formatRemainingDuration(plot.remainingMs, lang)}</span>
                    </div>

                    {coord && (
                      <div className="flex flex-wrap items-center justify-between gap-1 border-t border-border-subtle pt-1 text-[10px] text-ink-secondary">
                        <span>
                          {coord.world} ({Math.round(coord.x)}, {Math.round(coord.y)},{' '}
                          {Math.round(coord.z)})
                        </span>
                        <StatusTag
                          label={coord.layer || 'SURFACE'}
                          variant={coord.layer === 'UNDERGROUND' ? 'amber' : 'neutral'}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {totalCropPages > 1 && (
              <div className="flex items-center justify-between border-t border-border-subtle pt-2 text-[11px] tabular-nums">
                <span className="text-ink-secondary">
                  {lang === 'vi' ? 'TRANG NÔNG TRẠI' : 'CROP PAGE'}: {safeCropPage} /{' '}
                  {totalCropPages}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safeCropPage <= 1}
                    onClick={() => setCropPage((p) => Math.max(1, p - 1))}
                    className="border border-border-strong bg-surface px-2 py-0.5 font-bold disabled:opacity-40"
                  >
                    {'< TRƯỚC'}
                  </button>
                  <button
                    type="button"
                    disabled={safeCropPage >= totalCropPages}
                    onClick={() => setCropPage((p) => Math.min(totalCropPages, p + 1))}
                    className="border border-border-strong bg-surface px-2 py-0.5 font-bold disabled:opacity-40"
                  >
                    {'SAU >'}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Hàng 3: Waystones, Quests & Rewards */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="border border-border-subtle bg-canvas p-3 lg:col-span-6">
          <div className="font-bold text-ink-primary">
            [WAYSTONES // {lang === 'vi' ? 'ĐIỂM DỊCH CHUYỂN' : 'WAYSTONES'}:{' '}
            {waystonesData?.total ?? waystonesList.length}]
          </div>
          {waystonesList.length === 0 ? (
            <div className="mt-1 text-[11px] text-ink-secondary">NONE</div>
          ) : (
            <div className="mt-1.5 space-y-1 text-[11px] text-ink-secondary">
              {waystonesList.map((ws) => (
                <div key={ws.id || ws.waystoneId}>
                  • <strong className="text-ink-primary">{ws.customName || ws.waystoneId}</strong>{' '}
                  (LV.{ws.level ?? 1})
                  {ws.coordinates
                    ? ` — ${ws.coordinates.world} (${Math.round(ws.coordinates.x)}, ${Math.round(
                        ws.coordinates.y
                      )}, ${Math.round(ws.coordinates.z)})`
                    : ' — UNPLACED'}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border border-border-subtle bg-canvas p-3 lg:col-span-3">
          <div className="font-bold text-ink-primary">
            [QUESTS // {lang === 'vi' ? 'NHIỆM VỤ' : 'QUESTS'}]
          </div>
          <div className="mt-1 text-[11px] text-ink-secondary">
            {extraLoading
              ? '[LOADING...]'
              : `${questsList.length} ${lang === 'vi' ? 'nhiệm vụ' : 'quests'}`}
          </div>
        </div>

        <div className="border border-border-subtle bg-canvas p-3 lg:col-span-3">
          <div className="font-bold text-ink-primary">
            [REWARDS // {lang === 'vi' ? 'HỘP THƯ THƯỞNG' : 'REWARDS'}]
          </div>
          <div className="mt-1 text-[11px] text-ink-secondary">
            {extraLoading
              ? '[LOADING...]'
              : `${rewardsList.length} ${lang === 'vi' ? 'phần thưởng' : 'rewards'}`}
          </div>
        </div>
      </div>
    </div>
  );
}