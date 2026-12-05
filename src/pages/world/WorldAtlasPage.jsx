import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { worldApi } from '../../api/services/world.api';
import { useAsyncData } from '../../hooks/useAsyncData';
import { useLanguage } from '../../hooks/useLanguage';
import {
  getFamilyLocalizedName,
  getMobLocalizedName,
  getWorldLocalizedName,
  getZoneLocalizedName,
  resolveNearestMainCity,
} from '../../utils/worldLocalization.util';
import StatusTag from '../../components/ui/StatusTag';
import WorldRadarCanvas from './components/WorldRadarCanvas';
import WorldInspectorPanel from './components/WorldInspectorPanel';
import WorldZonesTab from './components/WorldZonesTab';
import WorldDensTab from './components/WorldDensTab';
import WorldEcosystemsTab from './components/WorldEcosystemsTab';
import WorldWaystonesTab from './components/WorldWaystonesTab';
import WorldSafezonesTab from './components/WorldSafezonesTab';

// Thêm helper này ngay trên component WorldAtlasPage:
function resolveTileWorldName(selectedWorld, availableWorlds = []) {
  if (!Array.isArray(availableWorlds) || availableWorlds.length === 0) {
    return selectedWorld;
  }
  if (availableWorlds.includes(selectedWorld)) {
    return selectedWorld;
  }
  const aliasMap = {
    world: 'minecraft_overworld',
    world_nether: 'minecraft_the_nether',
    world_the_end: 'minecraft_the_end',
  };
  const mapped = aliasMap[selectedWorld];
  if (mapped && availableWorlds.includes(mapped)) {
    return mapped;
  }
  return availableWorlds[0];
}

export default function WorldAtlasPage() {
  const { lang } = useLanguage();

  const [selectedWorld, setSelectedWorld] = useState('world');
  const [layerFilter, setLayerFilter] = useState('ALL');
  const [showLayers, setShowLayers] = useState({
    safezones: true,
    zones: true,
    dens: true,
    waystones: true,
  });
  const [activeView, setActiveView] = useState('RADAR');
  const [selectedEntity, setSelectedEntity] = useState(null);
  const [focusTarget, setFocusTarget] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [tileVersion, setTileVersion] = useState(0);
  const [syncCooldown, setSyncCooldown] = useState(false);

  useEffect(() => {
    if (!isFullscreen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen]);

  const {
    data: mapConfigData,
    reload: reloadMapConfig,
  } = useAsyncData(() => worldApi.getMapConfig(), []);

  const {
    data: safezonesData,
    loading: safezonesLoading,
    reload: reloadSafezones,
  } = useAsyncData(() => worldApi.getSafezones(), []);

  const {
    data: zonesData,
    loading: zonesLoading,
    reload: reloadZones,
  } = useAsyncData(() => worldApi.getZones(), []);

  const {
    data: densData,
    loading: densLoading,
    reload: reloadDens,
  } = useAsyncData(() => worldApi.getDens(), []);

  const {
    data: ecosystemsData,
    loading: ecosystemsLoading,
    reload: reloadEcosystems,
  } = useAsyncData(() => worldApi.getEcosystems(), []);

  const {
    data: waystonesData,
    loading: waystonesLoading,
    reload: reloadWaystones,
  } = useAsyncData(() => worldApi.getWaystones(), []);

  const resolvedMapConfig = {
    tileBaseUrl:
      mapConfigData?.tileBaseUrl || import.meta.env.VITE_WORLD_TILES_URL || '/world-tiles',
    tileSize: Number(mapConfigData?.tileSize || import.meta.env.VITE_WORLD_TILE_SIZE || 512),
    maxZoom: Number(mapConfigData?.maxZoom ?? import.meta.env.VITE_WORLD_MAX_ZOOM ?? 3),
    renderedRadius: Number(
      mapConfigData?.renderedRadius || import.meta.env.VITE_WORLD_RENDER_RADIUS || 30000
    ),
  };

  const allSafezones = Array.isArray(safezonesData?.safezones) ? safezonesData.safezones : [];
  const rawZones = Array.isArray(zonesData?.zones) ? zonesData.zones : [];
  const rawDens = Array.isArray(densData?.dens) ? densData.dens : [];
  const allEcosystems = Array.isArray(ecosystemsData?.ecosystems)
    ? ecosystemsData.ecosystems
    : [];
  const allWaystones = Array.isArray(waystonesData) ? waystonesData : [];

  const isVipIntelUnlocked = Boolean(zonesData?.isVipIntelUnlocked);
  const hiddenLowStageCount = Number(zonesData?.hiddenLowStageCount || 0);

  const enrichedZones = rawZones.map((z) => ({
    ...z,
    localizedName: getZoneLocalizedName(z.configId, z.growthStage, lang),
    localizedFamily: getFamilyLocalizedName(z.familyId, lang),
    nearestTown: resolveNearestMainCity(
      z.world,
      z.coordinates?.x,
      z.coordinates?.z,
      allSafezones
    ),
  }));

  const enrichedDens = rawDens.map((d) => ({
    ...d,
    localizedMob: getMobLocalizedName(d.mobType, lang),
    nearestTown: resolveNearestMainCity(
      d.world,
      d.coordinates?.x,
      d.coordinates?.z,
      allSafezones
    ),
  }));

  // Sửa worldOptions (giữ đúng danh sách thế giới trong DB, tránh tạo option trùng):
  const worldOptions = Array.from(
    new Set([
      'world',
      ...allSafezones.map((s) => s.world).filter(Boolean),
      ...enrichedZones.map((z) => z.world).filter(Boolean),
      ...enrichedDens.map((d) => d.world).filter(Boolean),
    ])
  );

  const resolvedTileWorld = resolveTileWorldName(
    selectedWorld,
    mapConfigData?.availableWorlds
  );

  const matchesLayer = (layer) => layerFilter === 'ALL' || layer === layerFilter;

  const filteredSafezones = allSafezones.filter((sz) => sz.world === selectedWorld);
  const filteredZones = enrichedZones.filter(
    (z) => z.world === selectedWorld && matchesLayer(z.layer)
  );
  const filteredDens = enrichedDens.filter((d) => {
    if (d.world !== selectedWorld) return false;
    const denLayer = d.isRift || (d.coordinates?.y ?? 64) < 50 ? 'UNDERGROUND' : 'SURFACE';
    return matchesLayer(denLayer);
  });
  const filteredWaystones = allWaystones.filter((ws) => {
    if (!ws.coordinates) return true;
    if (ws.coordinates.world !== selectedWorld) return false;
    return matchesLayer(ws.coordinates.layer);
  });

  const allTerritoriesForInspector = [
    ...filteredSafezones.map((s) => ({ ...s, kind: 'SAFEZONE' })),
    ...filteredWaystones.map((w) => ({ ...w, kind: 'WAYSTONE' })),
    ...filteredDens.map((d) => ({ ...d, kind: 'DEN' })),
    ...filteredZones.map((z) => ({ ...z, kind: 'ZONE' })),
  ];

  const handleLocateOnMap = (entity, kind) => {
    const coords = entity.coordinates;
    const targetWorld = entity.world || coords?.world;
    if (targetWorld && targetWorld !== selectedWorld) {
      setSelectedWorld(targetWorld);
    }
    setLayerFilter('ALL');

    const layerKeyMap = {
      SAFEZONE: 'safezones',
      ZONE: 'zones',
      DEN: 'dens',
      WAYSTONE: 'waystones',
    };
    const targetLayerKey = layerKeyMap[kind];
    if (targetLayerKey) {
      setShowLayers((prev) => ({ ...prev, [targetLayerKey]: true }));
    }

    setSelectedEntity({ ...entity, kind });
    if (coords) {
      setFocusTarget({ x: coords.x, z: coords.z, ts: Date.now() });
    }
    setActiveView('RADAR');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

    const handleSyncAll = () => {
    if (syncCooldown) return;
    setSyncCooldown(true);

    reloadSafezones();
    reloadZones();
    reloadDens();
    reloadEcosystems();
    reloadWaystones();
    reloadMapConfig();
    setTileVersion((v) => v + 1);

    setTimeout(() => setSyncCooldown(false), 3000);
  };

  const inspectorKey = selectedEntity
    ? `${selectedEntity.kind}-${
        selectedEntity.id || selectedEntity.waystoneId || selectedEntity.displayName
      }`
    : 'none';

  const viewTabs = [
    {
      key: 'RADAR',
      label: lang === 'vi' ? 'BẢN ĐỒ RADAR' : 'RADAR MAP',
    },
    {
      key: 'ZONES',
      label: `${lang === 'vi' ? 'VÙNG QUÁI' : 'ZONES'} (${filteredZones.length})`,
    },
    {
      key: 'DENS',
      label: `${lang === 'vi' ? 'Ổ QUÁI & RÃNH NỨT' : 'DENS & RIFTS'} (${filteredDens.length})`,
    },
    {
      key: 'ECOSYSTEMS',
      label: `${lang === 'vi' ? 'HỆ SINH THÁI' : 'ECOSYSTEMS'} (${allEcosystems.length})`,
    },
    {
      key: 'WAYSTONES',
      label: `${lang === 'vi' ? 'TRỤ WAYSTONE' : 'WAYSTONES'} (${allWaystones.length})`,
    },
    {
      key: 'SAFEZONES',
      label: `${lang === 'vi' ? 'KHU AN TOÀN' : 'SAFEZONES'} (${filteredSafezones.length})`,
    },
  ];

  return (
    <div className="animate-fade-slide-up space-y-2.5">
      {/* Header chính */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-none border border-border-strong bg-surface px-4 py-2.5">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold uppercase text-accent-emerald">
            <span>
              {lang === 'vi'
                ? '[BẢN ĐỒ THẾ GIỚI // RADAR CHIẾN THUẬT & HỆ SINH THÁI]'
                : '[WORLD ATLAS // TACTICAL RADAR & ECOSYSTEMS]'}
            </span>
            {isVipIntelUnlocked ? (
              <StatusTag
                label={
                  lang === 'vi'
                    ? 'TÌNH BÁO VIP: GIAI ĐOẠN 1-4'
                    : 'VIP INTEL: STAGE 1-4'
                }
                variant="amber"
              />
            ) : (
              <StatusTag
                label={
                  lang === 'vi'
                    ? 'TÌNH BÁO THƯỜNG: GIAI ĐOẠN 3-4'
                    : 'STANDARD INTEL: STAGE 3-4'
                }
                variant="neutral"
              />
            )}
          </div>
          <h1 className="mt-0.5 text-base font-bold text-ink-primary sm:text-lg">
            {lang === 'vi'
              ? 'BẢN ĐỒ CHIẾN THUẬT & HỆ SINH THÁI THẾ GIỚI'
              : 'WORLD TACTICAL ATLAS & ECOSYSTEMS'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <select
            value={selectedWorld}
            onChange={(e) => setSelectedWorld(e.target.value)}
            className="cursor-pointer rounded-none border border-border-strong bg-canvas px-2.5 py-1.5 font-bold text-ink-primary outline-none transition-colors duration-150 focus:border-accent-emerald"
          >
            {worldOptions.map((w) => (
              <option key={w} value={w}>
                {lang === 'vi' ? 'THẾ GIỚI' : 'WORLD'}: {getWorldLocalizedName(w, lang)}
              </option>
            ))}
          </select>

          <div className="flex rounded-none border border-border-strong bg-canvas">
            {[
              { key: 'ALL', label: lang === 'vi' ? 'TẤT CẢ TẦNG' : 'ALL LAYERS' },
              {
                key: 'SURFACE',
                label: lang === 'vi' ? 'MẶT ĐẤT (Y>=50)' : 'SURFACE (Y>=50)',
              },
              {
                key: 'UNDERGROUND',
                label: lang === 'vi' ? 'HANG ĐỘNG (Y<50)' : 'CAVE / RIFT (Y<50)',
              },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setLayerFilter(item.key)}
                className={`cursor-pointer rounded-none px-2.5 py-1.5 text-[11px] font-bold transition-colors duration-150 ${
                  layerFilter === item.key
                    ? 'bg-ink-primary text-white'
                    : 'text-ink-primary hover:bg-subheader'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={syncCooldown}
            onClick={handleSyncAll}
            className="cursor-pointer rounded-none border border-border-strong bg-ink-primary px-3 py-1.5 font-bold text-white transition-all duration-150 hover:bg-accent-emerald disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-ink-primary"
          >
            [{lang === 'vi' ? 'ĐỒNG BỘ' : 'SYNC'}]
          </button>
        </div>
      </div>

      {/* Banner VIP Intel */}
      {!isVipIntelUnlocked && hiddenLowStageCount > 0 && (
        <div className="animate-fade-slide-up flex flex-wrap items-center justify-between gap-2 rounded-none border border-accent-amber bg-surface px-4 py-2 font-mono text-xs">
          <span className="text-ink-primary">
            <strong className="text-accent-amber">
              [{lang === 'vi' ? 'TÌNH BÁO VIP' : 'VIP INTEL'}]:
            </strong>{' '}
            {lang === 'vi'
              ? `Hiện có ${hiddenLowStageCount} Vùng quái sơ cấp (Giai đoạn 1 – 2) đang ẩn với tài khoản thường. Nâng cấp VIP để mở khóa toàn bộ dữ liệu định vị.`
              : `${hiddenLowStageCount} early-stage Zones (Stage 1–2) are hidden for standard accounts. Upgrade to VIP to unlock full radar intel.`}
          </span>
          <Link
            to="/shop"
            className="rounded-none border border-border-strong bg-accent-amber px-3 py-1 font-bold text-white transition-colors duration-150 hover:bg-ink-primary"
          >
            [{lang === 'vi' ? 'MỞ KHÓA VIP' : 'UNLOCK VIP'}]
          </Link>
        </div>
      )}

      {/* Thanh điều hướng 6 chế độ */}
      <div className="grid grid-cols-2 rounded-none border-2 border-border-strong bg-surface font-mono text-xs sm:grid-cols-3 lg:grid-cols-6">
        {viewTabs.map((tab) => {
          const isActive = activeView === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveView(tab.key)}
              className={`cursor-pointer rounded-none border-b border-r border-border-strong px-2.5 py-2 text-center font-bold transition-colors duration-150 last:border-r-0 lg:border-b-0 ${
                isActive
                  ? 'bg-ink-primary text-white'
                  : 'bg-surface text-ink-secondary hover:bg-subheader hover:text-ink-primary'
              }`}
            >
              [{tab.label}]
            </button>
          );
        })}
      </div>

      {/* Khung làm việc thống nhất */}
      {activeView === 'RADAR' ? (
        <div
          className={
            isFullscreen
              ? 'fixed inset-0 z-50 grid grid-cols-1 gap-2.5 bg-canvas p-3 lg:grid-cols-[1fr_330px]'
              : 'grid grid-cols-1 items-start gap-2.5 lg:grid-cols-[1fr_320px]'
          }
        >
          <div className="min-w-0">
            <WorldRadarCanvas
              world={resolvedTileWorld}
              tileVersion={tileVersion}
              mapConfig={resolvedMapConfig}
              safezones={showLayers.safezones ? filteredSafezones : []}
              zones={showLayers.zones ? filteredZones : []}
              dens={showLayers.dens ? filteredDens : []}
              waystones={showLayers.waystones ? filteredWaystones : []}
              selectedEntity={selectedEntity}
              onSelectEntity={setSelectedEntity}
              focusTarget={focusTarget}
              isFullscreen={isFullscreen}
              onToggleFullscreen={() => setIsFullscreen((v) => !v)}
              lang={lang}
            />
          </div>

          <aside className="flex flex-col gap-2.5 font-mono text-xs">
            {/* 1. Công tắc Lớp hiển thị */}
            <div className="rounded-none border-2 border-border-strong bg-surface p-2.5">
              <div className="mb-2 flex items-center justify-between border-b border-border-subtle pb-1.5">
                <span className="font-bold text-ink-primary">
                  [{lang === 'vi' ? 'LỚP HIỂN THỊ RADAR' : 'RADAR LAYERS'}]
                </span>
                <span className="text-[10px] text-ink-secondary">
                  {getWorldLocalizedName(selectedWorld, lang)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {[
                  {
                    key: 'safezones',
                    label: lang === 'vi' ? 'KHU AN TOÀN' : 'SAFEZONES',
                    count: filteredSafezones.length,
                    accent: 'text-[#A16207]',
                  },
                  {
                    key: 'zones',
                    label: lang === 'vi' ? 'VÙNG QUÁI' : 'ZONES',
                    count: filteredZones.length,
                    accent: 'text-[#7C3AED]',
                  },
                  {
                    key: 'dens',
                    label: lang === 'vi' ? 'Ổ & RÃNH NỨT' : 'DENS & RIFTS',
                    count: filteredDens.length,
                    accent: 'text-[#DC2626]',
                  },
                  {
                    key: 'waystones',
                    label: lang === 'vi' ? 'TRỤ DỊCH CHUYỂN' : 'WAYSTONES',
                    count: filteredWaystones.filter((w) => w.coordinates).length,
                    accent: 'text-[#0284C7]',
                  },
                ].map((toggle) => {
                  const active = showLayers[toggle.key];
                  return (
                    <label
                      key={toggle.key}
                      className={`flex cursor-pointer select-none items-center justify-between gap-1 rounded-none border px-2 py-1.5 text-[11px] font-bold transition-colors duration-150 ${
                        active
                          ? 'border-border-strong bg-canvas text-ink-primary'
                          : 'border-border-subtle bg-surface text-ink-secondary opacity-70 hover:opacity-100'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={(e) =>
                            setShowLayers((prev) => ({
                              ...prev,
                              [toggle.key]: e.target.checked,
                            }))
                          }
                        />
                        <span className="truncate">{toggle.label}</span>
                      </span>
                      <span className={`tabular-nums ${active ? toggle.accent : ''}`}>
                        {toggle.count}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* 2. Chú giải ký hiệu */}
            <div className="rounded-none border border-border-strong bg-surface p-2.5 text-[11px]">
              <div className="mb-1.5 border-b border-border-subtle pb-1 font-bold text-ink-primary">
                [{lang === 'vi' ? 'CHÚ GIẢI KÝ HIỆU' : 'TACTICAL LEGEND'}]
              </div>
              <div className="grid grid-cols-2 gap-x-2 gap-y-1 font-bold">
                <span className="text-[#A16207]">
                  {lang === 'vi' ? '[■ KHU AN TOÀN]' : '[■ SAFEZONE]'}
                </span>
                <span className="text-[#0284C7]">
                  {lang === 'vi' ? '[◆ TRỤ DỊCH CHUYỂN]' : '[◆ WAYSTONE]'}
                </span>
                <span className="col-span-2 text-[#DC2626]">
                  {lang === 'vi'
                    ? '[▲ Ổ QUÁI / ▼ RÃNH NỨT (150m)]'
                    : '[▲ DEN / ▼ RIFT (150m)]'}
                </span>
                <span className="text-[#475569]">
                  {lang === 'vi' ? '[GĐ1: 50m]' : '[S1: 50m]'}
                </span>
                <span className="text-[#16A34A]">
                  {lang === 'vi' ? '[GĐ2: 100m]' : '[S2: 100m]'}
                </span>
                <span className="text-[#2563EB]">
                  {lang === 'vi' ? '[GĐ3: 150m]' : '[S3: 150m]'}
                </span>
                <span className="text-[#7C3AED]">
                  {lang === 'vi' ? '[GĐ4: 200m]' : '[S4: 200m]'}
                </span>
                <span className="col-span-2 border-t border-border-subtle pt-1 text-ink-primary">
                  {lang === 'vi' ? '[■ MẶT ĐẤT: NỀN TRƠN]' : '[■ SURFACE: SOLID]'}
                </span>
                <span className="col-span-2 text-ink-secondary">
                  {lang === 'vi'
                    ? '[□ HANG ĐỘNG: CHẤM BI + VIỀN KÉP]'
                    : '[□ CAVE: DOTS + DOUBLE DASH]'}
                </span>
              </div>
            </div>

            {/* 3. Khung Soi chi tiết mục tiêu */}
            {selectedEntity ? (
              <div key={inspectorKey} className="animate-fade-slide-up">
                <WorldInspectorPanel
                  entity={selectedEntity}
                  allTerritories={allTerritoriesForInspector}
                  onClose={() => setSelectedEntity(null)}
                  lang={lang}
                />
              </div>
            ) : (
              <div className="rounded-none border border-dashed border-border-strong bg-subheader/60 p-3 text-[11px] text-ink-secondary">
                <div className="font-bold text-ink-primary">
                  [{lang === 'vi' ? 'CHƯA KHÓA MỤC TIÊU' : 'NO TARGET LOCKED'}]
                </div>
                <p className="mt-1 leading-relaxed">
                  {lang === 'vi'
                    ? 'Bấm vào tâm điểm hoặc vòng tròn lãnh thổ bất kỳ trên Radar để xem tọa độ, bán kính bảo vệ và chồng lấn khu vực.'
                    : 'Click any marker or territory circle on the Radar to inspect coordinates, radius, and overlaps.'}
                </p>
              </div>
            )}
          </aside>
        </div>
      ) : (
        <div key={activeView} className="animate-fade-slide-up">
          {activeView === 'ZONES' && (
            <WorldZonesTab
              zones={filteredZones}
              loading={zonesLoading}
              onLocateOnMap={handleLocateOnMap}
              lang={lang}
            />
          )}

          {activeView === 'DENS' && (
            <WorldDensTab
              dens={filteredDens}
              loading={densLoading}
              onLocateOnMap={handleLocateOnMap}
              lang={lang}
            />
          )}

          {activeView === 'ECOSYSTEMS' && (
            <WorldEcosystemsTab
              ecosystems={allEcosystems}
              loading={ecosystemsLoading}
              lang={lang}
            />
          )}

          {activeView === 'WAYSTONES' && (
            <WorldWaystonesTab
              waystones={allWaystones}
              loading={waystonesLoading}
              onLocateOnMap={handleLocateOnMap}
              lang={lang}
            />
          )}

          {activeView === 'SAFEZONES' && (
            <WorldSafezonesTab
              safezones={filteredSafezones}
              loading={safezonesLoading}
              onLocateOnMap={handleLocateOnMap}
              lang={lang}
            />
          )}
        </div>
      )}
    </div>
  );
}