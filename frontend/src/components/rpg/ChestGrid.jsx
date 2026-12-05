import ItemSlotCell from './ItemSlotCell';
import { useLanguage } from '../../hooks/useLanguage';

export default function ChestGrid({
  gridId = 'grid',
  title,
  items = [],
  totalSlots = 27,
  slotIndices = null,
  mode = 'slot',
  selectedSlot = null,
  selectedKey = null,
  onSelectItem,
  showEmptyIndices = false,
  forceEquipment,
}) {
  const { lang } = useLanguage();

  const effectiveTotal = Array.isArray(slotIndices) ? slotIndices.length : totalSlots;

  const slots = (() => {
    if (mode === 'sequential') {
      const count = Math.max(effectiveTotal, items.length);
      return Array.from({ length: count }, (_, idx) => ({
        index: idx,
        item: items[idx] || null,
      }));
    }

    const slotMap = new Map();
    for (const item of items) {
      if (item && item.slot !== undefined && item.slot !== null) {
        slotMap.set(Number(item.slot), item);
      }
    }

    const indices = Array.isArray(slotIndices)
      ? slotIndices
      : Array.from({ length: totalSlots }, (_, idx) => idx);

    return indices.map((slotIdx) => ({
      index: slotIdx,
      item: slotMap.get(slotIdx) || null,
    }));
  })();

  const filledCount = slots.filter((s) => s.item !== null).length;

  return (
    <div className="block w-full border border-[#3A322A] bg-[#141210] p-2.5 sm:p-3">
      {title && (
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-[#2A241E] pb-1.5 font-mono text-[11px] font-bold text-stone-300">
          <span className="truncate uppercase text-amber-100">{title}</span>
          <span className="shrink-0 text-stone-400 tabular-nums">
            [{filledCount}/{effectiveTotal} {lang === 'vi' ? 'Ô' : 'SLOTS'}]
          </span>
        </div>
      )}

      <div className="overflow-x-auto">
        <div className="grid w-full min-w-[318px] grid-cols-9 gap-1 sm:gap-1.5">
          {slots.map(({ index, item }) => {
            const cellKey = `${gridId}:${index}`;
            const isSelected =
              item !== null &&
              (selectedKey !== null ? selectedKey === cellKey : selectedSlot === index);

            return (
              <ItemSlotCell
                key={cellKey}
                item={item}
                size="fluid"
                slotIndex={index}
                showSlotIndex={showEmptyIndices}
                selected={isSelected}
                forceEquipment={forceEquipment}
                onClick={(clickedItem, clickedSlot) =>
                  onSelectItem?.(clickedItem, clickedSlot, cellKey)
                }
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}