import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import MinecraftText from './MinecraftText';
import {
  extractUpgradeLevel,
  formatCleanSlotTitle,
  getRawItemLore,
  getRawItemName,
  resolveItemClassification,
} from '../../utils/minecraftItem.util';

const SIZE_CLASSES = {
  sm: 'h-10 w-10 text-[9px] sm:h-11 sm:w-11 sm:text-[10px]',
  md: 'h-12 w-12 text-[10px] sm:h-13 sm:w-13 sm:text-[11px]',
  lg: 'h-14 w-14 text-[11px] sm:h-16 sm:w-16 sm:text-xs',
  fluid: 'aspect-square w-full min-w-[34px] text-[9px] sm:text-[10px] xl:text-[11px]',
  responsive: 'aspect-square w-full min-w-[34px] text-[9px] sm:text-[10px] xl:text-[11px]',
};

export default function ItemSlotCell({
  item = null,
  size = 'md',
  slotIndex = null,
  showSlotIndex = false,
  selected = false,
  onClick,
  showTooltip = true,
  forceEquipment,
  className = '',
}) {
  const [hovered, setHovered] = useState(false);
  const [pointer, setPointer] = useState({ x: 0, y: 0 });
  const [coords, setCoords] = useState({ left: -9999, top: -9999 });
  const tooltipRef = useRef(null);

  const hasItem = Boolean(item && (item.type || item.displayName || item.rawDisplayName));
  const amount = Number(item?.amount ?? 1);
  const tier = resolveItemClassification(hasItem ? item : null, { forceEquipment });
  const rawName = hasItem ? getRawItemName(item) : '';
  const rawLore = hasItem ? getRawItemLore(item) : [];
  const upgradeBadge = hasItem ? extractUpgradeLevel(rawName) : '';
  const cleanTitle = hasItem ? formatCleanSlotTitle(item) : '';

  useLayoutEffect(() => {
    if (!hovered || !hasItem || !showTooltip || !tooltipRef.current) return;

    const rect = tooltipRef.current.getBoundingClientRect();
    const pad = 12;
    const offset = 14;

    let left = pointer.x + offset;
    if (left + rect.width > window.innerWidth - pad) {
      left = pointer.x - rect.width - offset;
    }
    left = Math.max(pad, Math.min(left, window.innerWidth - rect.width - pad));

    let top = pointer.y + offset;
    if (top + rect.height > window.innerHeight - pad) {
      top = pointer.y - rect.height - offset;
    }
    top = Math.max(pad, Math.min(top, window.innerHeight - rect.height - pad));

    setCoords({ left, top });
  }, [hovered, hasItem, showTooltip, pointer.x, pointer.y]);

  return (
    <>
      <button
        type="button"
        onClick={() => onClick?.(item, slotIndex)}
        onMouseEnter={(e) => {
          setPointer({ x: e.clientX, y: e.clientY });
          setHovered(true);
        }}
        onMouseMove={(e) => setPointer({ x: e.clientX, y: e.clientY })}
        onMouseLeave={() => setHovered(false)}
        style={
          hasItem && !selected
            ? { borderColor: `${tier.borderColor}CC` }
            : undefined
        }
        className={`group relative flex shrink-0 select-none flex-col justify-between overflow-hidden border p-1 text-left font-mono transition-colors duration-150 ${
          SIZE_CLASSES[size] || SIZE_CLASSES.md
        } ${
          hasItem
            ? 'bg-[#191613] cursor-pointer hover:!border-amber-400 hover:bg-[#26211C]'
            : 'border-[#25201B] bg-[#110F0D] cursor-default'
        } ${selected ? 'z-10 border-2 border-amber-400 bg-[#2A231C]' : ''} ${className}`}
      >
        {hasItem ? (
          <>
            {/* Thanh chỉ báo phẩm chất ở cạnh trên */}
            <span
              style={{ backgroundColor: tier.borderColor }}
              className="absolute top-0 right-0 left-0 h-[2px]"
            />

            {upgradeBadge && (
              <span className="self-end bg-[#12100E]/90 px-1 text-[8px] font-extrabold leading-tight text-amber-400 tabular-nums">
                {upgradeBadge}
              </span>
            )}

            <span className="my-auto line-clamp-2 w-full break-words font-sans text-[9px] font-semibold leading-tight sm:text-[10px]">
              <MinecraftText text={cleanTitle} defaultColor={tier.textColor} />
            </span>

            {amount > 1 && (
              <span className="self-end bg-[#12100E]/90 px-1 text-[9px] font-bold leading-none text-amber-100 tabular-nums">
                x{amount}
              </span>
            )}
          </>
        ) : (
          showSlotIndex &&
          slotIndex !== null && (
            <span className="m-auto text-[9px] font-semibold text-stone-600">{slotIndex}</span>
          )
        )}
      </button>

      {hovered &&
        hasItem &&
        showTooltip &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={tooltipRef}
            style={{
              left: `${coords.left}px`,
              top: `${coords.top}px`,
              borderColor: `${tier.borderColor}CC`,
            }}
            className="pointer-events-none fixed z-[9999] max-h-[82vh] w-72 max-w-[90vw] overflow-y-auto border-2 bg-[#12100E] p-3 font-mono text-xs text-stone-100 sm:w-80"
          >
            <div className="flex items-start justify-between gap-2 border-b border-[#2E2720] pb-2">
              <div className="font-sans text-sm font-bold">
                <MinecraftText text={rawName} defaultColor={tier.textColor} />
                {amount > 1 && (
                  <span className="ml-1.5 font-mono text-xs text-amber-400">x{amount}</span>
                )}
              </div>
              <span
                style={{
                  backgroundColor: tier.badgeBg,
                  color: tier.badgeText,
                  borderColor: tier.borderColor,
                }}
                className="shrink-0 border px-1.5 py-0.5 text-[9px] font-extrabold uppercase"
              >
                {tier.label}
              </span>
            </div>

            {rawLore.length > 0 && (
              <div className="mt-2 space-y-1 text-[11px] leading-relaxed">
                {rawLore.map((line, idx) =>
                  !line || String(line).trim() === '' ? (
                    <div key={idx} className="h-1.5" />
                  ) : (
                    <div key={idx}>
                      <MinecraftText text={line} defaultColor="#D6D3D1" />
                    </div>
                  )
                )}
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
}