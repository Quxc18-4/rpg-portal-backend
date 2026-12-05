import { useState } from 'react';
import StatusTag from '../../../components/ui/StatusTag';
import { formatDateTime } from '../../../utils/date.util';
import {
  formatVisitFeeLocalized,
  getDenTierLocalizedName,
  getEntityKindLocalizedLabel,
  getSafezoneTypeLocalizedLabel,
  getTerritoryRadius,
  getWaystoneAccessLocalizedLabel,
  getWorldLocalizedName,
  getZoneStateLocalizedLabel,
} from '../../../utils/worldLocalization.util';

const PRIORITY_RANK = {
  SAFEZONE: 1,
  WAYSTONE: 2,
  DEN: 3,
  ZONE: 4,
};

const STAGE_OBJECTIVES = {
  1: 25,
  2: 50,
  3: 75,
  4: 100,
};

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

export default function WorldInspectorPanel({
  entity,
  allTerritories = [],
  onClose,
  lang = 'vi',
}) {
  const [copied, setCopied] = useState(false);

  const handleCopyCoords = async (coords) => {
    if (!coords) return;
    try {
      await navigator.clipboard.writeText(
        `${Math.round(coords.x)} ${Math.round(coords.y)} ${Math.round(coords.z)}`
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Bỏ qua nếu trình duyệt chặn clipboard
    }
  };

  if (!entity) return null;

  const coords = entity.coordinates;
  const selfRank = PRIORITY_RANK[entity.kind] || 4;
  const selfRadius = getTerritoryRadius(entity, entity.kind);
  const selfWorld = entity.world || coords?.world || 'world';
  const blockUnit = lang === 'vi' ? 'block' : 'blocks';

  const overriddenBy = [];
  const suppressing = [];

  if (coords) {
    for (const other of allTerritories) {
      if (other.id === entity.id && other.kind === entity.kind) continue;
      if (!other.coordinates) continue;
      const otherWorld = other.world || other.coordinates.world || 'world';
      if (otherWorld !== selfWorld) continue;

      const otherRadius = getTerritoryRadius(other, other.kind);
      const dist = Math.hypot(
        coords.x - other.coordinates.x,
        coords.z - other.coordinates.z
      );
      const overlapBlocks = Math.round(selfRadius + otherRadius - dist);
      if (overlapBlocks <= 0) continue;

      const otherRank = PRIORITY_RANK[other.kind] || 4;
      const label =
        other.localizedName ||
        other.localizedMob ||
        other.displayName ||
        other.customName ||
        other.mobType ||
        other.waystoneId ||
        other.id;

      const kindLabel = getEntityKindLocalizedLabel(other.kind, other, lang);

      if (otherRank < selfRank) {
        overriddenBy.push({ kindLabel, label, overlapBlocks });
      } else if (otherRank > selfRank) {
        suppressing.push({ kindLabel, label, overlapBlocks });
      }
    }
  }

  const isUnderground =
    entity.layer === 'UNDERGROUND' || Boolean(entity.isRift) || (coords?.y ?? 64) < 50;

  const title =
    entity.localizedName ||
    entity.localizedMob ||
    entity.displayName ||
    entity.customName ||
    entity.mobType ||
    entity.id;

  const killedCount = entity.progress?.killed ?? 0;
  const stageObjective =
    STAGE_OBJECTIVES[Number(entity.growthStage)] ??
    entity.progress?.objective ??
    25;
  const clearPercent = Math.min(
    100,
    Math.round((killedCount / Math.max(1, stageObjective)) * 100)
  );

  return (
    <div className="rounded-none border-2 border-border-strong bg-surface/95 p-3.5 font-mono text-xs backdrop-blur-xs tabular-nums">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 border-b border-border-strong pb-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusTag
              label={getEntityKindLocalizedLabel(entity.kind, entity, lang)}
              variant={
                entity.kind === 'SAFEZONE'
                  ? 'amber'
                  : entity.kind === 'DEN'
                  ? 'crimson'
                  : entity.kind === 'ZONE'
                  ? 'neutral'
                  : 'emerald'
              }
            />
            {coords && (
              <StatusTag
                label={
                  isUnderground
                    ? lang === 'vi'
                      ? 'Y < 50 (HANG ĐỘNG)'
                      : 'Y < 50 (CAVE)'
                    : lang === 'vi'
                    ? 'Y >= 50 (MẶT ĐẤT)'
                    : 'Y >= 50 (SURFACE)'
                }
                variant="neutral"
              />
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-none border border-border-strong bg-canvas px-2 py-0.5 text-[10px] font-bold transition-colors duration-150 hover:bg-ink-primary hover:text-white"
          >
            [X]
          </button>
        </div>

        <div>
          <h3 className="font-sans text-base font-bold text-ink-primary">{title}</h3>
          {(entity.localizedFamily || entity.familyName) && (
            <div className="mt-0.5 text-[11px] text-ink-secondary">
              {lang === 'vi' ? 'Họ quái vật:' : 'Monster Family:'}{' '}
              <strong className="text-ink-primary">
                {entity.localizedFamily || entity.familyName}
              </strong>
            </div>
          )}
        </div>

        {coords ? (
          <div className="rounded-none border border-border-strong bg-canvas p-2.5">
            <div className="text-[10px] text-ink-secondary">
              {lang === 'vi' ? 'TỌA ĐỘ THẾ GIỚI' : 'COORDINATES'} (
              {getWorldLocalizedName(selfWorld, lang)})
            </div>
            <div className="mt-1 flex items-center justify-between gap-2">
              <strong className="text-sm text-accent-emerald">
                X: {Math.round(coords.x)} | Y: {Math.round(coords.y)} | Z: {Math.round(coords.z)}
              </strong>
              <button
                type="button"
                onClick={() => handleCopyCoords(coords)}
                className={`cursor-pointer rounded-none border border-border-strong px-2 py-0.5 text-[10px] font-bold transition-colors duration-150 ${
                  copied
                    ? 'bg-accent-emerald text-white'
                    : 'bg-surface text-ink-primary hover:bg-subheader'
                }`}
              >
                {copied
                  ? lang === 'vi'
                    ? '[ĐÃ CHÉP]'
                    : '[COPIED]'
                  : lang === 'vi'
                  ? '[SAO CHÉP]'
                  : '[COPY]'}
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-none border border-border-subtle bg-canvas p-2.5 text-[11px] text-ink-secondary">
            {lang === 'vi'
              ? 'Tọa độ được ẩn theo quyền riêng tư Waystone.'
              : 'Coordinates restricted by Waystone privacy settings.'}
          </div>
        )}

        {entity.kind === 'ZONE' && (
          <div className="space-y-2 border-t border-border-subtle pt-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-ink-secondary">{lang === 'vi' ? 'Trạng thái:' : 'State:'}</span>
              <StatusTag
                label={getZoneStateLocalizedLabel(entity.state, entity.growthStage, lang)}
                variant={entity.state === 'DEAD_ZONE' ? 'neutral' : 'crimson'}
              />
            </div>
            <div className="flex justify-between">
              <span className="text-ink-secondary">
                {lang === 'vi' ? 'Cấp độ / Bán kính:' : 'Level / Radius:'}
              </span>
              <strong>
                Lv.{entity.level} • {selfRadius} {blockUnit}
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-secondary">
                {lang === 'vi' ? 'Thành chính gần nhất:' : 'Nearest Town:'}
              </span>
              <strong>
                {entity.nearestTown?.cityName} ({entity.nearestTown?.distance}m)
              </strong>
            </div>
            {entity.state === 'DEAD_ZONE' ? (
              <div className="rounded-none border border-border-strong bg-canvas p-2 text-[11px] text-ink-secondary">
                {lang === 'vi' ? 'Tan biến hoàn toàn sau:' : 'Despawns in:'}{' '}
                <strong className="text-ink-primary">
                  {formatCountdown(entity.deadRemainingMs, lang)}
                </strong>
              </div>
            ) : (
              <div>
                <div className="mb-1 flex justify-between text-[11px]">
                  <span className="text-ink-secondary">
                    {lang === 'vi' ? 'Tiến độ tiêu diệt:' : 'Clear Progress:'}
                  </span>
                  <strong>
                    {killedCount} / {stageObjective}
                  </strong>
                </div>
                <div className="h-2.5 w-full rounded-none border border-border-strong bg-canvas">
                  <div
                    className="h-full bg-accent-crimson transition-[width] duration-300"
                    style={{ width: `${clearPercent}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {entity.kind === 'DEN' && (
          <div className="space-y-2 border-t border-border-subtle pt-2.5">
            <div className="flex justify-between">
              <span className="text-ink-secondary">
                {lang === 'vi' ? 'Hạng / Bán kính:' : 'Tier / Aura:'}
              </span>
              <strong>
                {getDenTierLocalizedName(entity.tier, lang)} • 150 {blockUnit}
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-secondary">
                {lang === 'vi' ? 'Thành chính gần nhất:' : 'Nearest Town:'}
              </span>
              <strong>
                {entity.nearestTown?.cityName} ({entity.nearestTown?.distance}m)
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-secondary">
                {lang === 'vi' ? 'Thời gian còn lại:' : 'Time Remaining:'}
              </span>
              <strong className="text-accent-crimson">
                {formatCountdown(entity.remainingMs, lang)}
              </strong>
            </div>
          </div>
        )}

        {entity.kind === 'SAFEZONE' && (
          <div className="space-y-2 border-t border-border-subtle pt-2.5">
            <div className="flex justify-between">
              <span className="text-ink-secondary">{lang === 'vi' ? 'Phân loại:' : 'Category:'}</span>
              <StatusTag
                label={getSafezoneTypeLocalizedLabel(entity.isOutpost, lang)}
                variant={entity.isOutpost ? 'amber' : 'emerald'}
              />
            </div>
            <div className="flex justify-between">
              <span className="text-ink-secondary">
                {lang === 'vi' ? 'Bán kính bảo vệ:' : 'Protection Radius:'}
              </span>
              <strong>
                {selfRadius} {blockUnit}
              </strong>
            </div>
          </div>
        )}

        {entity.kind === 'WAYSTONE' && (
          <div className="space-y-2 border-t border-border-subtle pt-2.5">
            <div className="flex justify-between">
              <span className="text-ink-secondary">{lang === 'vi' ? 'Chủ sở hữu:' : 'Owner:'}</span>
              <strong>{entity.ownerName}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-secondary">
                {lang === 'vi' ? 'Quyền truy cập:' : 'Access:'}
              </span>
              <StatusTag
                label={getWaystoneAccessLocalizedLabel(entity.accessLevel, lang)}
                variant={entity.accessLevel === 'PRIVATE' ? 'crimson' : 'emerald'}
              />
            </div>
            <div className="flex justify-between">
              <span className="text-ink-secondary">
                {lang === 'vi' ? 'Phí dịch chuyển:' : 'Visit Fee:'}
              </span>
              <strong className="text-accent-emerald">
                {formatVisitFeeLocalized(entity.visitFee, lang)}
              </strong>
            </div>
            {entity.taxStatus?.expiryTime > 0 && (
              <div className="flex justify-between">
                <span className="text-ink-secondary">{lang === 'vi' ? 'Hạn thuế:' : 'Tax Expires:'}</span>
                <span>{formatDateTime(entity.taxStatus.expiryTime, lang)}</span>
              </div>
            )}
          </div>
        )}

        {overriddenBy.length > 0 && (
          <div className="space-y-1 rounded-none border-2 border-accent-crimson bg-canvas p-2.5 text-[11px]">
            <div className="font-bold text-accent-crimson">
              {lang === 'vi'
                ? '[BỊ GHI ĐÈ // CHẶN SPAWN QUÁI]:'
                : '[OVERRIDDEN // SPAWN SUPPRESSED]:'}
            </div>
            {overriddenBy.map((item, idx) => (
              <div key={idx} className="text-ink-primary">
                • [{item.kindLabel}] <strong>{item.label}</strong> (
                {lang === 'vi' ? `lấn ${item.overlapBlocks}m` : `overlaps ${item.overlapBlocks}m`})
              </div>
            ))}
          </div>
        )}

        {suppressing.length > 0 && (
          <div className="space-y-1 rounded-none border border-accent-emerald bg-canvas p-2.5 text-[11px]">
            <div className="font-bold text-accent-emerald">
              {lang === 'vi'
                ? '[ĐANG ÁP CHẾ / GHI ĐÈ LÊN]:'
                : '[SUPPRESSING LOWER TERRITORIES]:'}
            </div>
            {suppressing.map((item, idx) => (
              <div key={idx} className="text-ink-primary">
                • [{item.kindLabel}] <strong>{item.label}</strong> (
                {lang === 'vi' ? `lấn ${item.overlapBlocks}m` : `overlaps ${item.overlapBlocks}m`})
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}