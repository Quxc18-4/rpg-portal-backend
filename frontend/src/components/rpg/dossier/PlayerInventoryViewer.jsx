import { useEffect, useRef, useState } from 'react';
import ChestGrid from '../ChestGrid';
import ItemSlotCell from '../ItemSlotCell';
import MinecraftText from '../MinecraftText';
import StatusTag from '../../ui/StatusTag';
import {
  getRawItemLore,
  getRawItemName,
  resolveItemClassification,
} from '../../../utils/minecraftItem.util';

const MAIN_INVENTORY_SLOTS = Array.from({ length: 27 }, (_, i) => i + 9);
const HOTBAR_SLOTS = Array.from({ length: 9 }, (_, i) => i);

const ARMOR_SLOTS = [
  { slot: 39, labelVi: 'MŨ GIÁP', labelEn: 'HELMET' },
  { slot: 38, labelVi: 'ÁO GIÁP', labelEn: 'CHESTPLATE' },
  { slot: 37, labelVi: 'QUẦN GIÁP', labelEn: 'LEGGINGS' },
  { slot: 36, labelVi: 'GIÀY GIÁP', labelEn: 'BOOTS' },
];

function unwrapSearchResponse(rawRes, fallbackKeyword = '') {
  const payload = rawRes?.data?.data ?? rawRes?.data ?? rawRes ?? {};
  return {
    keyword: payload.keyword ?? fallbackKeyword,
    totalMatched: Number(payload.totalMatched ?? (Array.isArray(payload.items) ? payload.items.length : 0)),
    totalQuantity: Number(payload.totalQuantity ?? 0),
    items: Array.isArray(payload.items) ? payload.items : [],
  };
}

function unwrapSearchItem(entry) {
  if (!entry || typeof entry !== 'object') return {};
  const core = entry.item && typeof entry.item === 'object' ? entry.item : entry;
  const containerType = String(entry.containerType || entry.source || core.source || 'VANILLA').toUpperCase();
  const slot = entry.slot ?? core.slot;
  const bagUuid = entry.bagUuid || core.bagUuid || core.tags?.bag_uuid || null;
  const locationLabel =
    entry.locationLabel ||
    (entry.mountName
      ? `${entry.mountName} (${containerType})`
      : entry.bagName
      ? `${entry.bagName} (${containerType}${slot !== undefined ? ` #${slot}` : ''})`
      : `${containerType}${slot !== undefined ? ` #${slot}` : ''}`);

  return {
    ...core,
    containerType,
    locationLabel,
    slot,
    bagUuid,
    bagName: entry.bagName || core.bagName || null,
    mountSlot: entry.mountSlot ?? core.mountSlot,
    mountName: entry.mountName || core.mountName || null,
  };
}

function resolveSearchCellKey(m) {
  const container = String(m.containerType || '').toUpperCase();
  const slotNum = Number(m.slot);
  if (container === 'BACKPACK' && m.bagUuid) return `bag_${m.bagUuid}:${slotNum}`;
  if (container.includes('ENDER')) return `ender:${slotNum}`;
  if (container.includes('TRINKET')) return `trinket:${slotNum}`;
  if (slotNum === 40) return 'offhand:40';
  if (slotNum >= 36 && slotNum <= 39) return `armor:${slotNum}`;
  if (slotNum >= 0 && slotNum < 9) return `hotbar:${slotNum}`;
  return `main:${slotNum}`;
}

export default function PlayerInventoryViewer({
  inventory = {},
  activeSlot = 1,
  onSearch,
  lang = 'vi',
}) {
  const [inspectedState, setInspectedState] = useState(null);
  const [showEnderChest, setShowEnderChest] = useState(false);
  const [openBackpacks, setOpenBackpacks] = useState({});
  const [keyword, setKeyword] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [searching, setSearching] = useState(false);

  const containerRef = useRef(null);
  const leftPanelRef = useRef(null);

  useEffect(() => {
    let rafId = null;

    const updatePosition = () => {
      rafId = null;
      const container = containerRef.current;
      const panel = leftPanelRef.current;
      if (!container || !panel) return;

      if (window.innerWidth < 1024) {
        panel.style.transform = '';
        return;
      }

      const containerRect = container.getBoundingClientRect();
      const containerHeight = container.offsetHeight;
      const panelHeight = panel.offsetHeight;
      const maxOffset = Math.max(0, containerHeight - panelHeight);

      if (maxOffset <= 0) {
        panel.style.transform = '';
        return;
      }

      const topMargin = 84;
      const bottomMargin = 20;
      const anchorTop = Math.min(topMargin, window.innerHeight - panelHeight - bottomMargin);
      const rawOffset = anchorTop - containerRect.top;
      const clampedOffset = Math.max(0, Math.min(rawOffset, maxOffset));

      panel.style.transform = clampedOffset > 0 ? `translate3d(0, ${clampedOffset}px, 0)` : '';
    };

    const scheduleUpdate = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(updatePosition);
    };

    scheduleUpdate();
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });

    let ro = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(scheduleUpdate);
      if (containerRef.current) ro.observe(containerRef.current);
      if (leftPanelRef.current) ro.observe(leftPanelRef.current);
    }

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
      if (ro) ro.disconnect();
    };
  }, []);

  const vanillaInventory = Array.isArray(inventory.vanillaInventory)
    ? inventory.vanillaInventory
    : [];
  const enderChest = Array.isArray(inventory.enderChest) ? inventory.enderChest : [];
  const backpacks = Array.isArray(inventory.backpacks) ? inventory.backpacks : [];
  const trinkets = Array.isArray(inventory.trinkets)
    ? inventory.trinkets
    : Array.isArray(inventory.accessories)
    ? inventory.accessories
    : [];

  const slotItemMap = new Map();
  vanillaInventory.forEach((it) => {
    if (it && it.slot !== undefined) slotItemMap.set(Number(it.slot), it);
  });

  const offhandItem = slotItemMap.get(40) || null;

  const handleSearchSubmit = async (e) => {
    e.preventDefault();
    const trimmed = keyword.trim();
    if (!onSearch || !trimmed) {
      setSearchResults(null);
      return;
    }
    setSearching(true);
    try {
      const res = await onSearch(trimmed);
      setSearchResults(unwrapSearchResponse(res, trimmed));
    } catch {
      setSearchResults({ keyword: trimmed, totalMatched: 0, totalQuantity: 0, items: [] });
    } finally {
      setSearching(false);
    }
  };

  const inspectedItem = inspectedState?.item || null;
  const selectedKey = inspectedState?.key || null;
  const inspectedTier = inspectedItem
    ? resolveItemClassification(inspectedItem, { forceEquipment: inspectedState.forceEquipment })
    : null;
  const inspectedLore = inspectedItem ? getRawItemLore(inspectedItem) : [];

  return (
    <div className="space-y-4">
      {/* Thanh tiêu đề + Quét vật phẩm xuyên túi */}
      <div className="flex flex-col gap-2.5 border border-border-strong bg-surface px-4 py-3 font-mono text-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold uppercase text-amber-400">
            [GUILD ARMORY &amp; VAULT // SLOT #{activeSlot}]
          </span>
          <span className="text-[11px] text-ink-secondary">
            ({vanillaInventory.length} {lang === 'vi' ? 'vật phẩm trên người' : 'carried items'})
          </span>
        </div>

        {onSearch && (
          <form onSubmit={handleSearchSubmit} className="flex w-full items-center gap-1.5 sm:w-auto">
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder={lang === 'vi' ? 'Tìm trong mọi túi...' : 'Search all bags...'}
              className="w-full border border-border-strong bg-canvas px-2.5 py-1 text-xs text-ink-primary outline-none focus:border-amber-500 sm:w-56"
            />
            <button
              type="submit"
              disabled={searching}
              className="shrink-0 border border-amber-500 bg-amber-500 px-3 py-1 font-bold text-[#141210] transition-colors hover:bg-amber-400 disabled:opacity-40"
            >
              {searching ? '[...]' : '[SCAN]'}
            </button>
          </form>
        )}
      </div>

      {/* Kết quả quét vật phẩm xuyên túi */}
      {searchResults && (
        <div className="animate-fade-slide-up space-y-2 border border-amber-500/70 bg-surface p-3.5 font-mono text-xs">
          <div className="flex items-center justify-between gap-2 font-bold text-amber-300">
            <span className="break-all">
              [MATCHED: {searchResults.totalMatched} SLOTS (x
              {searchResults.totalQuantity}) FOR &quot;{searchResults.keyword}&quot;]
            </span>
            <button
              type="button"
              onClick={() => setSearchResults(null)}
              className="shrink-0 border border-border-strong bg-canvas px-2 py-0.5 text-[10px] text-ink-primary hover:border-amber-500"
            >
              [X]
            </button>
          </div>

          {searchResults.items.length === 0 ? (
            <div className="border-t border-border-subtle pt-2 text-[11px] text-ink-secondary">
              [{lang === 'vi' ? 'KHÔNG TÌM THẤY VẬT PHẨM KHỚP TỪ KHÓA' : 'NO MATCHING ITEMS FOUND'}]
            </div>
          ) : (
            <div className="max-h-64 space-y-1.5 overflow-y-auto">
              {searchResults.items.map((rawMatch, idx) => {
                const m = unwrapSearchItem(rawMatch);
                const matchCellKey = resolveSearchCellKey(m);
                const handleFocusMatch = () => {
                  setInspectedState({ item: m, key: matchCellKey });
                  if (m.containerType === 'BACKPACK' && m.bagUuid) {
                    setOpenBackpacks((prev) => ({ ...prev, [m.bagUuid]: true }));
                  }
                  if (m.containerType.includes('ENDER')) {
                    setShowEnderChest(true);
                  }
                };

                return (
                  <div
                    key={`${matchCellKey}_${idx}`}
                    className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-1.5 text-[11px]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <ItemSlotCell item={m} size="sm" onClick={handleFocusMatch} />
                      <button
                        type="button"
                        onClick={handleFocusMatch}
                        className="truncate text-left font-sans text-xs font-bold text-ink-primary hover:text-amber-400"
                      >
                        <MinecraftText text={getRawItemName(m)} defaultColor="#E7E5E4" />{' '}
                        <span className="font-mono text-amber-400">x{m.amount ?? 1}</span>
                      </button>
                    </div>
                    <StatusTag label={m.locationLabel} variant="emerald" />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* BỐ CỤC 2 CỘT CHUẨN GUILD ARMORY */}
      <div ref={containerRef} className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
        {/* CỘT TRÁI (5 CỘT): GIÁP TRỤ + TAY PHỤ + TRANG SỨC + ITEM INSPECTOR */}
        <div
          ref={leftPanelRef}
          className="space-y-4 border border-border-strong bg-surface p-4 will-change-transform lg:col-span-5"
        >
          {/* 01. Giáp trụ đang mặc */}
          <div className="space-y-2.5">
            <div className="font-mono text-xs font-bold uppercase text-ink-primary">
              [01 // {lang === 'vi' ? 'GIÁP TRỤ ĐANG MẶC' : 'EQUIPPED ARMOR'}]
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ARMOR_SLOTS.map((eq) => {
                const eqItem = slotItemMap.get(eq.slot) || null;
                const selectKey = `armor:${eq.slot}`;
                const isSelected = Boolean(eqItem && selectedKey === selectKey);
                return (
                  <div
                    key={eq.slot}
                    onClick={() =>
                      eqItem &&
                      setInspectedState({
                        item: eqItem,
                        forceEquipment: true,
                        key: selectKey,
                      })
                    }
                    className={`flex items-center gap-2.5 border p-2 transition-colors ${
                      eqItem
                        ? isSelected
                          ? 'cursor-pointer border-amber-500 bg-[#231D16]'
                          : 'cursor-pointer border-border-subtle bg-canvas hover:border-amber-600/70'
                        : 'border-border-subtle bg-canvas/60'
                    }`}
                  >
                    <ItemSlotCell item={eqItem} size="md" forceEquipment />
                    <div className="min-w-0 flex-1">
                      <div className="font-mono text-[10px] font-bold uppercase text-ink-secondary">
                        {lang === 'vi' ? eq.labelVi : eq.labelEn}
                      </div>
                      <div className="truncate text-xs font-bold text-ink-primary">
                        {eqItem ? (
                          <MinecraftText
                            text={getRawItemName(eqItem)}
                            defaultColor="#E7E5E4"
                          />
                        ) : (
                          '—'
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 02. Trang bị tay phụ */}
          <div className="space-y-2 border-t border-border-subtle pt-3">
            <div className="font-mono text-xs font-bold uppercase text-ink-primary">
              [02 // {lang === 'vi' ? 'TRANG BỊ TAY PHỤ' : 'OFFHAND SLOT'}]
            </div>
            <div
              onClick={() =>
                offhandItem &&
                setInspectedState({
                  item: offhandItem,
                  forceEquipment: true,
                  key: 'offhand:40',
                })
              }
              className={`flex items-center gap-3 border p-2.5 transition-colors ${
                offhandItem
                  ? selectedKey === 'offhand:40'
                    ? 'cursor-pointer border-amber-500 bg-[#231D16]'
                    : 'cursor-pointer border-border-subtle bg-canvas hover:border-amber-600/70'
                  : 'border-border-subtle bg-canvas/60'
              }`}
            >
              <ItemSlotCell item={offhandItem} size="md" forceEquipment />
              <div className="min-w-0 flex-1">
                <div className="font-mono text-[10px] font-bold uppercase text-ink-secondary">
                  {lang === 'vi' ? 'TAY PHỤ' : 'OFFHAND'}
                </div>
                <div className="truncate text-xs font-bold text-ink-primary">
                  {offhandItem ? (
                    <MinecraftText
                      text={getRawItemName(offhandItem)}
                      defaultColor="#E7E5E4"
                    />
                  ) : (
                    '—'
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* 03. Phụ kiện & Trang sức */}
          {trinkets.length > 0 && (
            <div className="space-y-2 border-t border-border-subtle pt-3">
              <div className="font-mono text-xs font-bold uppercase text-ink-primary">
                [03 // {lang === 'vi' ? 'PHỤ KIỆN & TRANG SỨC (TRINKETS)' : 'TRINKETS & RELICS'}]
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {trinkets.map((tr, tIdx) => {
                  const tItem = tr.item || tr;
                  const selectKey = `trinket:${tr.slot ?? tIdx}`;
                  const isSel = Boolean(tItem && selectedKey === selectKey);
                  const cmd = Number(tItem?.customModelData ?? tItem?.tags?.customModelData ?? 0);
                  const trinketSlotLabel =
                    tr.slotName ||
                    tItem?.tags?.trinket_type ||
                    (cmd === 1001
                      ? 'RING'
                      : cmd === 1101
                      ? 'NECKLACE'
                      : cmd === 1201
                      ? 'BRACELET'
                      : `TRINKET #${tIdx + 1}`);

                  return (
                    <div
                      key={tr.slot ?? tIdx}
                      onClick={() =>
                        tItem &&
                        setInspectedState({
                          item: tItem,
                          forceEquipment: true,
                          key: selectKey,
                        })
                      }
                      className={`flex items-center gap-2.5 border p-2 transition-colors ${
                        tItem
                          ? isSel
                            ? 'cursor-pointer border-amber-500 bg-[#231D16]'
                            : 'cursor-pointer border-border-subtle bg-canvas hover:border-amber-600/70'
                          : 'border-border-subtle bg-canvas/60'
                      }`}
                    >
                      <ItemSlotCell item={tItem} size="md" forceEquipment />
                      <div className="min-w-0 flex-1">
                        <div className="font-mono text-[10px] font-bold uppercase text-ink-secondary">
                          {trinketSlotLabel}
                        </div>
                        <div className="truncate text-xs font-bold text-ink-primary">
                          {tItem ? (
                            <MinecraftText
                              text={getRawItemName(tItem)}
                              defaultColor="#E7E5E4"
                            />
                          ) : (
                            '—'
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Khung soi chi tiết vật phẩm trực tiếp */}
          <div className="space-y-2 border-t border-border-subtle pt-3">
            <div className="flex items-center justify-between font-mono text-xs">
              <span className="font-bold uppercase text-amber-400">
                [ITEM INSPECTOR // {lang === 'vi' ? 'SOI CHỈ SỐ' : 'RELIC LORE'}]
              </span>
              {inspectedItem && (
                <button
                  type="button"
                  onClick={() => setInspectedState(null)}
                  className="border border-border-strong bg-canvas px-1.5 py-0.5 text-[10px] font-bold text-ink-secondary hover:text-ink-primary"
                >
                  [CLEAR]
                </button>
              )}
            </div>

            {!inspectedItem || !inspectedTier ? (
              <div className="border border-border-subtle bg-canvas p-3.5 font-mono text-xs text-ink-secondary">
                {lang === 'vi'
                  ? 'Bấm vào bất kỳ ô trang bị hoặc vật phẩm nào để xem chỉ số chi tiết.'
                  : 'Click any equipment slot or inventory item to inspect its stats and lore.'}
              </div>
            ) : (
              <div
                key={selectedKey || `${inspectedItem.type}-${inspectedItem.slot}`}
                style={{ borderColor: inspectedTier.borderColor }}
                className="animate-fade-slide-up space-y-2 border-2 bg-canvas p-3.5 font-mono text-xs"
              >
                <div className="flex items-start justify-between gap-2 border-b border-border-subtle pb-2">
                  <div className="min-w-0 font-sans text-sm font-bold">
                    <MinecraftText
                      text={getRawItemName(inspectedItem)}
                      defaultColor={inspectedTier.textColor}
                    />
                    {(inspectedItem.amount ?? 1) > 1 && (
                      <span className="ml-1.5 font-mono text-xs text-amber-400">
                        x{inspectedItem.amount}
                      </span>
                    )}
                  </div>

                  <span
                    style={{
                      backgroundColor: inspectedTier.badgeBg,
                      color: inspectedTier.badgeText,
                      borderColor: inspectedTier.borderColor,
                    }}
                    className="shrink-0 border px-1.5 py-0.5 text-[10px] font-bold uppercase"
                  >
                    {inspectedTier.label}
                  </span>
                </div>

                <div className="space-y-1 text-[11px] leading-relaxed">
                  {inspectedLore.length > 0 ? (
                    inspectedLore.map((line, i) =>
                      !line || String(line).trim() === '' ? (
                        <div key={i} className="h-1.5" />
                      ) : (
                        <div key={i}>
                          <MinecraftText text={line} defaultColor="#D6D3D1" />
                        </div>
                      )
                    )
                  ) : (
                    <div className="text-ink-secondary">[NO LORE METADATA]</div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* CỘT PHẢI (7 CỘT): TÚI ĐỒ CHÍNH + HOTBAR + ENDER CHEST + BACKPACKS */}
        <div className="space-y-4 border border-border-strong bg-surface p-4 lg:col-span-7">
          <div className="font-mono text-xs font-bold uppercase text-ink-primary">
            [PLAYER STORAGE // {lang === 'vi' ? 'TÚI ĐỒ CÁ NHÂN' : 'PERSONAL VAULT'}]
          </div>

          <div className="space-y-3 overflow-x-auto">
            <ChestGrid
              gridId="main"
              title={lang === 'vi' ? 'TÚI ĐỒ CHÍNH (27 Ô)' : 'MAIN INVENTORY (27 SLOTS)'}
              items={vanillaInventory}
              slotIndices={MAIN_INVENTORY_SLOTS}
              mode="slot"
              selectedKey={selectedKey}
              onSelectItem={(it, _slot, cellKey) =>
                it && setInspectedState({ item: it, key: cellKey })
              }
            />
            <ChestGrid
              gridId="hotbar"
              title={lang === 'vi' ? 'THANH PHÍM TẮT (9 Ô)' : 'HOTBAR (9 SLOTS)'}
              items={vanillaInventory}
              slotIndices={HOTBAR_SLOTS}
              mode="slot"
              selectedKey={selectedKey}
              onSelectItem={(it, _slot, cellKey) =>
                it && setInspectedState({ item: it, key: cellKey })
              }
            />
          </div>

          {/* Ender Chest */}
          <div className="border border-border-strong bg-canvas p-3 font-mono text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-bold uppercase text-ink-primary">
                  [ENDER CHEST // {lang === 'vi' ? 'RƯƠNG ENDER (27 Ô)' : 'ENDER VAULT (27)'}]
                </span>
                <span className="ml-2 text-[11px] text-ink-secondary tabular-nums">
                  ({enderChest.length}/27 {lang === 'vi' ? 'ô' : 'slots'})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowEnderChest((prev) => !prev)}
                className={`border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  showEnderChest
                    ? 'border-amber-500 bg-amber-500 text-[#141210]'
                    : 'border-border-strong bg-surface text-ink-primary hover:border-amber-500'
                }`}
              >
                {showEnderChest
                  ? lang === 'vi'
                    ? '[ĐÓNG RƯƠNG]'
                    : '[CLOSE VAULT]'
                  : lang === 'vi'
                  ? '[MỞ RƯƠNG]'
                  : '[OPEN VAULT]'}
              </button>
            </div>

            <div className="guild-collapse" data-open={showEnderChest ? 'true' : 'false'}>
              <div className="guild-collapse-inner">
                <div className="mt-3 overflow-x-auto border-t border-border-subtle pt-3">
                  <ChestGrid
                    gridId="ender"
                    items={enderChest}
                    totalSlots={27}
                    mode="slot"
                    selectedKey={selectedKey}
                    onSelectItem={(it, _slot, cellKey) =>
                      it && setInspectedState({ item: it, key: cellKey })
                    }
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Backpacks */}
          <div className="space-y-2.5 border border-border-strong bg-canvas p-3 font-mono text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold uppercase text-ink-primary">
                [BACKPACKS // {lang === 'vi' ? 'BA LÔ MANG THEO' : 'CARRIED BAGS'} (
                {backpacks.length})]
              </span>
              {backpacks.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const next = {};
                      backpacks.forEach((b, idx) => {
                        next[b.bagUuid || idx] = true;
                      });
                      setOpenBackpacks(next);
                    }}
                    className="border border-border-strong bg-surface px-2 py-0.5 text-[10px] font-bold text-ink-primary hover:border-amber-500"
                  >
                    {lang === 'vi' ? 'MỞ TẤT CẢ' : 'EXPAND ALL'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpenBackpacks({})}
                    className="border border-border-strong bg-surface px-2 py-0.5 text-[10px] font-bold text-ink-secondary hover:text-ink-primary"
                  >
                    {lang === 'vi' ? 'THU GỌN' : 'COLLAPSE'}
                  </button>
                </div>
              )}
            </div>

            {backpacks.length === 0 ? (
              <div className="text-[11px] text-ink-secondary">
                [{lang === 'vi' ? 'KHÔNG CÓ BA LÔ NÀO TRONG SLOT NÀY' : 'NO BACKPACKS FOUND'}]
              </div>
            ) : (
              <div className="space-y-2">
                {backpacks.map((b, idx) => {
                  const bagKey = b.bagUuid || idx;
                  const isOpen = Boolean(openBackpacks[bagKey]);
                  const bagItems = Array.isArray(b.items) ? b.items : [];
                  const inferredTotalSlots = Math.max(
                    18,
                    Number(b.size || b.capacity) ||
                      Math.ceil(
                        (Math.max(0, ...bagItems.map((it) => Number(it.slot ?? 0))) + 1) / 9
                      ) * 9
                  );

                  return (
                    <div key={bagKey} className="border border-border-strong bg-surface p-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenBackpacks((prev) => ({ ...prev, [bagKey]: !prev[bagKey] }))
                        }
                        className="flex w-full flex-wrap items-center justify-between gap-2 text-left"
                      >
                        <div>
                          <span className="mr-1.5 font-bold text-emerald-400">
                            {isOpen ? '[-]' : '[+]'}
                          </span>
                          <strong className="text-ink-primary">
                            <MinecraftText
                              text={b.bagName || `Backpack #${idx + 1}`}
                              defaultColor="#E7E5E4"
                            />
                          </strong>{' '}
                          <span className="text-[11px] text-ink-secondary">
                            ({b.parentLocation || 'INVENTORY'} #{b.locatedAtSlot ?? '?'})
                          </span>
                        </div>
                        <span className="text-[11px] font-bold text-ink-secondary tabular-nums">
                          [{bagItems.length}/{inferredTotalSlots} {lang === 'vi' ? 'Ô' : 'SLOTS'}]
                        </span>
                      </button>

                      <div className="guild-collapse" data-open={isOpen ? 'true' : 'false'}>
                        <div className="guild-collapse-inner">
                          <div className="mt-2.5 overflow-x-auto border-t border-border-subtle pt-2.5">
                            <ChestGrid
                              gridId={`bag_${bagKey}`}
                              items={bagItems}
                              totalSlots={inferredTotalSlots}
                              mode="slot"
                              selectedKey={selectedKey}
                              onSelectItem={(it, _slot, cellKey) =>
                                it && setInspectedState({ item: it, key: cellKey })
                              }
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
      </div>
    </div>
  );
}