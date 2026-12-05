import { useEffect, useRef, useState } from 'react';
import { playerApi } from '../../../api/services/player.api';
import { useAsyncData } from '../../../hooks/useAsyncData';
import ChestGrid from '../../../components/rpg/ChestGrid';
import ItemSlotCell from '../../../components/rpg/ItemSlotCell';
import MinecraftText from '../../../components/rpg/MinecraftText';
import StatusTag from '../../../components/ui/StatusTag';
import {
  getRawItemLore,
  getRawItemName,
  resolveItemClassification,
} from '../../../utils/minecraftItem.util';

const SCAN_COOLDOWN_SECONDS = 2;
const MAIN_INVENTORY_SLOTS = Array.from({ length: 27 }, (_, i) => i + 9);
const HOTBAR_SLOTS = Array.from({ length: 9 }, (_, i) => i);

const ARMOR_ONLY_SLOTS = [
  { slot: 39, key: 'helmet', label: { vi: 'MŨ GIÁP', en: 'HELMET' } },
  { slot: 38, key: 'chestplate', label: { vi: 'ÁO GIÁP', en: 'CHESTPLATE' } },
  { slot: 37, key: 'leggings', label: { vi: 'QUẦN GIÁP', en: 'LEGGINGS' } },
  { slot: 36, key: 'boots', label: { vi: 'GIÀY GIÁP', en: 'BOOTS' } },
];

const OFFHAND_SLOT_DEF = {
  slot: 40,
  key: 'offHand',
  label: { vi: 'TAY PHỤ', en: 'OFF HAND' },
};

function unwrapSearchResponse(rawRes, fallbackKeyword = '') {
  const level1 = rawRes?.data !== undefined ? rawRes.data : rawRes;
  const payload =
    level1 && typeof level1 === 'object' && !Array.isArray(level1) && level1.data !== undefined
      ? level1.data
      : level1;

  const items = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.items)
    ? payload.items
    : Array.isArray(payload?.matches)
    ? payload.matches
    : Array.isArray(payload?.results)
    ? payload.results
    : Array.isArray(payload?.records)
    ? payload.records
    : [];

  const computedQty = items.reduce((sum, entry) => {
    const core = entry?.item && typeof entry.item === 'object' ? entry.item : entry;
    return sum + Number(core?.amount ?? 1);
  }, 0);

  return {
    keyword: payload?.keyword ?? fallbackKeyword,
    totalMatched: Number(payload?.totalMatched ?? payload?.total ?? items.length),
    totalQuantity:
      payload?.totalQuantity !== undefined && payload?.totalQuantity !== null
        ? Number(payload.totalQuantity)
        : computedQty,
    items,
  };
}

function unwrapSearchItem(entry, lang = 'vi') {
  if (!entry || typeof entry !== 'object') return {};
  const core = entry.item && typeof entry.item === 'object' ? entry.item : entry;
  const containerType = String(
    entry.containerType || entry.source || core.source || 'VANILLA'
  ).toUpperCase();
  const slot = entry.slot ?? core.slot;
  const bagUuid = entry.bagUuid || core.bagUuid || core.tags?.bag_uuid || null;
  const cleanBagName = entry.bagName
    ? String(entry.bagName).replace(/§[0-9a-fk-or]/gi, '')
    : core.bagName
    ? String(core.bagName).replace(/§[0-9a-fk-or]/gi, '')
    : null;

  const slotSuffix =
    slot !== undefined && slot !== null
      ? lang === 'vi'
        ? `Ô #${slot}`
        : `Slot #${slot}`
      : '';

  const locationLabel =
    entry.locationLabel ||
    (cleanBagName
      ? `${cleanBagName}${slotSuffix ? ` (${slotSuffix})` : ''}`
      : `${containerType}${slotSuffix ? ` (${slotSuffix})` : ''}`);

  return {
    ...core,
    containerType,
    locationLabel,
    slot,
    bagUuid,
    bagName: cleanBagName,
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

export default function PlayerInventoryTab({ activeSlotNumber, lang }) {
  const [inspectedState, setInspectedState] = useState(null);
  const [expandedBags, setExpandedBags] = useState({});
  const [keyword, setKeyword] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [scanCooldown, setScanCooldown] = useState(0);

  const containerRef = useRef(null);
  const leftPanelRef = useRef(null);

  // Đếm ngược cooldown 2s cho nút quét túi đồ
  useEffect(() => {
    if (scanCooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setScanCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [scanCooldown]);

  const { data: invPayload, loading: invLoading } = useAsyncData(
    async () => {
      try {
        return await playerApi.getMyInventory({ slot: activeSlotNumber });
      } catch {
        return null;
      }
    },
    [activeSlotNumber]
  );

  useEffect(() => {
    if (invLoading) return undefined;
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
  }, [invLoading]);

  if (invLoading) {
    return (
      <div className="border border-border-strong bg-surface p-8 text-center font-mono text-xs text-ink-secondary">
        [{lang === 'vi' ? 'ĐANG ĐỌC TÚI ĐỒ...' : 'DECODING INVENTORY...'}]
      </div>
    );
  }

  const vanillaInventory = Array.isArray(invPayload?.vanillaInventory)
    ? invPayload.vanillaInventory
    : [];
  const enderChestItems = Array.isArray(invPayload?.enderChest) ? invPayload.enderChest : [];
  const trinketsList = Array.isArray(invPayload?.trinkets) ? invPayload.trinkets : [];
  const backpacksList = Array.isArray(invPayload?.backpacks) ? invPayload.backpacks : [];

  const searchLocally = (trimmed) => {
    const q = trimmed.toLowerCase();
    const matches = [];
    let totalQty = 0;

    const pushIfMatch = (item, containerType, locationLabel, bagUuid = null) => {
      if (!item) return;
      const cleanName = String(getRawItemName(item)).replace(/§[0-9a-fk-or]/gi, '').toLowerCase();
      const rawType = String(item.type || '').toLowerCase();
      const loreJoined = getRawItemLore(item)
        .join(' ')
        .replace(/§[0-9a-fk-or]/gi, '')
        .toLowerCase();
      if (cleanName.includes(q) || rawType.includes(q) || loreJoined.includes(q)) {
        const amt = Number(item.amount ?? 1);
        totalQty += amt;
        matches.push({
          characterSlot: activeSlotNumber,
          containerType,
          bagUuid,
          locationLabel,
          slot: item.slot,
          item,
        });
      }
    };

    vanillaInventory.forEach((it) => {
      const s = Number(it.slot);
      const label =
        s >= 36 && s <= 39
          ? lang === 'vi'
            ? `Trang bị (Slot ${s})`
            : `Equipped (Slot ${s})`
          : s === 40
          ? lang === 'vi'
            ? 'Tay phụ (Slot 40)'
            : 'Off-hand (Slot 40)'
          : s >= 0 && s < 9
          ? lang === 'vi'
            ? `Thanh phím tắt (Slot ${s})`
            : `Hotbar (Slot ${s})`
          : lang === 'vi'
          ? `Túi đồ chính (Slot ${s})`
          : `Main Inventory (Slot ${s})`;
      pushIfMatch(it, 'VANILLA', label);
    });

    enderChestItems.forEach((it) => {
      pushIfMatch(
        it,
        'ENDER_CHEST',
        lang === 'vi' ? `Rương Ender (Slot ${it.slot})` : `Ender Chest (Slot ${it.slot})`
      );
    });

    trinketsList.forEach((it, idx) => {
      pushIfMatch(
        it,
        'TRINKET',
        lang === 'vi' ? `Trang sức #${idx + 1}` : `Trinket #${idx + 1}`
      );
    });

    backpacksList.forEach((bag, bIdx) => {
      const cleanBagName = String(bag.bagName || `Backpack #${bIdx + 1}`).replace(
        /§[0-9a-fk-or]/gi,
        ''
      );
      (bag.items || []).forEach((it) => {
        pushIfMatch(
          it,
          'BACKPACK',
          lang === 'vi'
            ? `${cleanBagName} [${bag.parentLocation} -> Slot ${bag.locatedAtSlot}] - Ô số ${it.slot}`
            : `${cleanBagName} [${bag.parentLocation} -> Slot ${bag.locatedAtSlot}] - Slot #${it.slot}`,
          bag.bagUuid
        );
      });
    });

    return {
      keyword: trimmed,
      totalMatched: matches.length,
      totalQuantity: totalQty,
      items: matches,
    };
  };

  const handleSearchSubmit = async (e) => {
    e.preventDefault();
    if (searching || scanCooldown > 0) return;

    const trimmed = keyword.trim();
    if (!trimmed) {
      setSearchResults(null);
      return;
    }

    setSearching(true);
    setScanCooldown(SCAN_COOLDOWN_SECONDS);

    try {
      if (typeof playerApi.searchMyInventory === 'function') {
        const res = await playerApi.searchMyInventory({ q: trimmed, slot: activeSlotNumber });
        const parsed = unwrapSearchResponse(res, trimmed);
        setSearchResults(parsed.items.length > 0 ? parsed : searchLocally(trimmed));
      } else {
        setSearchResults(searchLocally(trimmed));
      }
    } catch {
      setSearchResults(searchLocally(trimmed));
    } finally {
      setSearching(false);
    }
  };

  const vanillaSlotMap = new Map(vanillaInventory.map((item) => [Number(item.slot), item]));

  const armorGroup = ARMOR_ONLY_SLOTS.map((def) => ({
    key: def.key,
    selectKey: `armor:${def.slot}`,
    label: def.label[lang] || def.label.en,
    item: vanillaSlotMap.get(def.slot) || null,
  }));

  const offhandEntry = {
    key: OFFHAND_SLOT_DEF.key,
    selectKey: `offhand:${OFFHAND_SLOT_DEF.slot}`,
    label: OFFHAND_SLOT_DEF.label[lang] || OFFHAND_SLOT_DEF.label.en,
    item: vanillaSlotMap.get(OFFHAND_SLOT_DEF.slot) || null,
  };

  const trinketsBySlot = new Map(trinketsList.map((t) => [Number(t.slot), t]));
  const trinketGroup = [0, 1, 2, 3].map((slotIdx) => {
    const tItem = trinketsBySlot.get(slotIdx) || trinketsList[slotIdx] || null;
    return {
      key: `trinket_${slotIdx}`,
      selectKey: `trinket:${slotIdx}`,
      label: tItem?.tags?.trinket_type
        ? String(tItem.tags.trinket_type).toUpperCase()
        : lang === 'vi'
        ? `TRANG SỨC #${slotIdx + 1}`
        : `TRINKET #${slotIdx + 1}`,
      item: tItem,
    };
  });

  const firstNonEmptyBagUuid =
    backpacksList.find((b) => Array.isArray(b.items) && b.items.length > 0)?.bagUuid || null;

  const isBagOpen = (bagUuid) => {
    if (expandedBags[bagUuid] !== undefined) return expandedBags[bagUuid];
    return bagUuid === firstNonEmptyBagUuid;
  };

  const toggleBag = (bagUuid) => {
    setExpandedBags((prev) => ({
      ...prev,
      [bagUuid]: !isBagOpen(bagUuid),
    }));
  };

  const toggleAllBags = (openState) => {
    const next = {};
    for (const bag of backpacksList) {
      next[bag.bagUuid] = openState;
    }
    setExpandedBags(next);
  };

  const inspectedItem = inspectedState?.item || null;
  const selectedKey = inspectedState?.key || null;
  const inspectedTier = inspectedItem
    ? resolveItemClassification(inspectedItem, { forceEquipment: inspectedState.forceEquipment })
    : null;
  const inspectedLore = inspectedItem ? getRawItemLore(inspectedItem) : [];
  const isScanDisabled = searching || scanCooldown > 0;

  return (
    <div className="space-y-4">
      {/* Thanh tiêu đề + Quét vật phẩm xuyên túi */}
      <div className="flex flex-col gap-2.5 border border-border-strong bg-surface px-4 py-3 font-mono text-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold uppercase text-amber-400">
            {lang === 'vi'
              ? `[QUÉT TÚI ĐỒ // SLOT #${activeSlotNumber}]`
              : `[INVENTORY SCANNER // SLOT #${activeSlotNumber}]`}
          </span>
          <span className="text-[11px] text-ink-secondary">
            ({vanillaInventory.length} {lang === 'vi' ? 'vật phẩm trên người' : 'carried items'})
          </span>
        </div>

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
            disabled={isScanDisabled}
            className={`relative shrink-0 cursor-pointer overflow-hidden border px-3 py-1 font-bold tabular-nums transition-colors duration-150 active:translate-y-px disabled:cursor-not-allowed ${
              scanCooldown > 0
                ? 'border-accent-amber/70 bg-canvas text-ink-secondary'
                : 'border-amber-500 bg-amber-500 text-[#141210] hover:bg-amber-400 disabled:opacity-40'
            }`}
          >
            {scanCooldown > 0 && (
              <span
                aria-hidden="true"
                style={{
                  width: `${(scanCooldown / SCAN_COOLDOWN_SECONDS) * 100}%`,
                }}
                className="pointer-events-none absolute inset-y-0 left-0 bg-accent-amber/15 transition-[width] duration-1000 linear"
              />
            )}
            <span className="relative z-10">
              {searching
                ? lang === 'vi'
                  ? '[ĐANG QUÉT...]'
                  : '[SCANNING...]'
                : scanCooldown > 0
                ? lang === 'vi'
                  ? `[QUÉT (${scanCooldown}S)]`
                  : `[SCAN (${scanCooldown}S)]`
                : lang === 'vi'
                ? '[QUÉT]'
                : '[SCAN]'}
            </span>
          </button>
        </form>
      </div>

      {/* Kết quả tìm kiếm xuyên túi */}
      {searchResults && (
        <div className="animate-fade-slide-up space-y-2 border border-amber-500/70 bg-surface p-3.5 font-mono text-xs">
          <div className="flex items-center justify-between gap-2 font-bold text-amber-300">
            <span className="break-all">
              {lang === 'vi'
                ? `[KHỚP: ${searchResults.totalMatched} Ô (x${searchResults.totalQuantity}) CHO "${searchResults.keyword}"]`
                : `[MATCHED: ${searchResults.totalMatched} SLOTS (x${searchResults.totalQuantity}) FOR "${searchResults.keyword}"]`}
            </span>
            <button
              type="button"
              onClick={() => setSearchResults(null)}
              aria-label={lang === 'vi' ? 'Đóng kết quả tìm kiếm' : 'Close search results'}
              className="shrink-0 cursor-pointer border border-border-strong bg-canvas px-2 py-0.5 text-[10px] text-ink-primary hover:border-amber-500"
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
                const m = unwrapSearchItem(rawMatch, lang);
                const matchCellKey = resolveSearchCellKey(m);
                const handleFocusMatch = () => {
                  setInspectedState({ item: m, key: matchCellKey });
                  if (m.containerType === 'BACKPACK' && m.bagUuid) {
                    setExpandedBags((prev) => ({ ...prev, [m.bagUuid]: true }));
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
                        className="cursor-pointer truncate text-left font-sans text-xs font-bold text-ink-primary hover:text-amber-400"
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

      <div ref={containerRef} className="grid gap-4 lg:grid-cols-12 lg:items-start">
        {/* Cột trái: Tự động trượt theo tầm mắt khi cuộn túi đồ bên phải */}
        <div
          ref={leftPanelRef}
          className="space-y-4 border border-border-strong bg-surface p-4 will-change-transform lg:col-span-5"
        >
          {/* Category 1: Giáp Trụ */}
          <div className="space-y-2">
            <div className="border-b border-border-subtle pb-1.5 font-mono text-xs font-bold uppercase text-ink-primary">
              [01 // {lang === 'vi' ? 'GIÁP TRỤ ĐANG MẶC' : 'EQUIPPED ARMOR'}]
            </div>
            <div className="grid grid-cols-2 gap-2">
              {armorGroup.map((eq) => {
                const isSelected = Boolean(eq.item && selectedKey === eq.selectKey);
                return (
                  <div
                    key={eq.key}
                    onClick={() =>
                      eq.item &&
                      setInspectedState({
                        item: eq.item,
                        forceEquipment: true,
                        key: eq.selectKey,
                      })
                    }
                    className={`flex items-center gap-2.5 border p-2 transition-colors ${
                      eq.item
                        ? isSelected
                          ? 'cursor-pointer border-amber-500 bg-[#231D16]'
                          : 'cursor-pointer border-border-subtle bg-canvas hover:border-amber-600/70'
                        : 'border-border-subtle bg-canvas/60'
                    }`}
                  >
                    <ItemSlotCell
                      item={eq.item}
                      size="md"
                      forceEquipment
                      onClick={(it) =>
                        it &&
                        setInspectedState({
                          item: it,
                          forceEquipment: true,
                          key: eq.selectKey,
                        })
                      }
                    />
                    <div className="min-w-0">
                      <div className="font-mono text-[10px] font-bold text-ink-secondary">
                        {eq.label}
                      </div>
                      <div className="truncate text-xs font-semibold text-ink-primary">
                        {eq.item ? (
                          <MinecraftText
                            text={getRawItemName(eq.item)}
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

          {/* Category 2: Tay Phụ */}
          <div className="space-y-2">
            <div className="border-b border-border-subtle pb-1.5 font-mono text-xs font-bold uppercase text-ink-primary">
              [02 // {lang === 'vi' ? 'TRANG BỊ TAY PHỤ' : 'OFF-HAND SLOT'}]
            </div>
            <div
              onClick={() =>
                offhandEntry.item &&
                setInspectedState({
                  item: offhandEntry.item,
                  forceEquipment: true,
                  key: offhandEntry.selectKey,
                })
              }
              className={`flex items-center gap-2.5 border p-2 transition-colors ${
                offhandEntry.item
                  ? selectedKey === offhandEntry.selectKey
                    ? 'cursor-pointer border-amber-500 bg-[#231D16]'
                    : 'cursor-pointer border-border-subtle bg-canvas hover:border-amber-600/70'
                  : 'border-border-subtle bg-canvas/60'
              }`}
            >
              <ItemSlotCell
                item={offhandEntry.item}
                size="md"
                forceEquipment
                onClick={(it) =>
                  it &&
                  setInspectedState({
                    item: it,
                    forceEquipment: true,
                    key: offhandEntry.selectKey,
                  })
                }
              />
              <div className="min-w-0">
                <div className="font-mono text-[10px] font-bold text-ink-secondary">
                  {offhandEntry.label}
                </div>
                <div className="truncate text-xs font-semibold text-ink-primary">
                  {offhandEntry.item ? (
                    <MinecraftText
                      text={getRawItemName(offhandEntry.item)}
                      defaultColor="#E7E5E4"
                    />
                  ) : (
                    '—'
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Category 3: Phụ Kiện / Trinkets */}
          <div className="space-y-2">
            <div className="border-b border-border-subtle pb-1.5 font-mono text-xs font-bold uppercase text-ink-primary">
              [03 // {lang === 'vi' ? 'PHỤ KIỆN & TRANG SỨC (TRINKETS)' : 'TRINKET SLOTS'}]
            </div>
            <div className="grid grid-cols-2 gap-2">
              {trinketGroup.map((eq) => {
                const isSelected = Boolean(eq.item && selectedKey === eq.selectKey);
                return (
                  <div
                    key={eq.key}
                    onClick={() =>
                      eq.item &&
                      setInspectedState({
                        item: eq.item,
                        forceEquipment: true,
                        key: eq.selectKey,
                      })
                    }
                    className={`flex items-center gap-2.5 border p-2 transition-colors ${
                      eq.item
                        ? isSelected
                          ? 'cursor-pointer border-amber-500 bg-[#231D16]'
                          : 'cursor-pointer border-border-subtle bg-canvas hover:border-amber-600/70'
                        : 'border-border-subtle bg-canvas/60'
                    }`}
                  >
                    <ItemSlotCell
                      item={eq.item}
                      size="md"
                      forceEquipment
                      onClick={(it) =>
                        it &&
                        setInspectedState({
                          item: it,
                          forceEquipment: true,
                          key: eq.selectKey,
                        })
                      }
                    />
                    <div className="min-w-0">
                      <div className="font-mono text-[10px] font-bold text-ink-secondary">
                        {eq.label}
                      </div>
                      <div className="truncate text-xs font-semibold text-ink-primary">
                        {eq.item ? (
                          <MinecraftText
                            text={getRawItemName(eq.item)}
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

          {/* Item Inspector */}
          <div className="space-y-2 border-t border-border-subtle pt-3">
            <div className="flex items-center justify-between font-mono text-xs">
              <span className="font-bold uppercase text-amber-400">
                [ITEM INSPECTOR // {lang === 'vi' ? 'SOI CHỈ SỐ' : 'RELIC LORE'}]
              </span>
              {inspectedItem && (
                <button
                  type="button"
                  onClick={() => setInspectedState(null)}
                  className="cursor-pointer border border-border-strong bg-canvas px-1.5 py-0.5 text-[10px] font-bold text-ink-secondary hover:text-ink-primary"
                >
                  [{lang === 'vi' ? 'XÓA' : 'CLEAR'}]
                </button>
              )}
            </div>

            {inspectedItem && inspectedTier ? (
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
                    <div className="text-ink-secondary">
                      [{lang === 'vi' ? 'KHÔNG CÓ MÔ TẢ VẬT PHẨM' : 'NO LORE METADATA'}]
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="border border-border-subtle bg-canvas p-3.5 font-mono text-[11px] text-ink-secondary">
                {lang === 'vi'
                  ? 'Bấm vào bất kỳ ô trang bị hoặc vật phẩm nào để xem chỉ số chi tiết.'
                  : 'Click any item slot to inspect attributes and lore.'}
              </div>
            )}
          </div>
        </div>

        {/* Cột phải: Túi đồ chính + Hotbar + EnderChest + Ba lô */}
        <div className="space-y-4 border border-border-strong bg-surface p-4 lg:col-span-7">
          <div className="border-b border-border-subtle pb-2 font-mono text-xs font-bold uppercase text-ink-primary">
            [PLAYER STORAGE // {lang === 'vi' ? 'TÚI ĐỒ CÁ NHÂN' : 'INVENTORY & HOTBAR'}]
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

          {enderChestItems.length > 0 && (
            <div className="overflow-x-auto border-t border-border-subtle pt-3">
              <ChestGrid
                gridId="ender"
                title={lang === 'vi' ? 'RƯƠNG ENDER (27 Ô)' : 'ENDER CHEST (27 SLOTS)'}
                items={enderChestItems}
                totalSlots={27}
                mode="slot"
                selectedKey={selectedKey}
                onSelectItem={(it, _slot, cellKey) =>
                  it && setInspectedState({ item: it, key: cellKey })
                }
              />
            </div>
          )}

          {backpacksList.length > 0 && (
            <div className="space-y-2 border-t border-border-subtle pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
                <span className="font-bold uppercase text-ink-primary">
                  [BACKPACKS // {lang === 'vi' ? 'BA LÔ MANG THEO' : 'NESTED BACKPACKS'} (
                  {backpacksList.length})]
                </span>
                <div className="flex items-center gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => toggleAllBags(true)}
                    className="cursor-pointer border border-border-strong bg-canvas px-2 py-0.5 font-semibold transition-colors hover:border-amber-500 hover:bg-subheader"
                  >
                    {lang === 'vi' ? 'MỞ TẤT CẢ' : 'EXPAND ALL'}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleAllBags(false)}
                    className="cursor-pointer border border-border-strong bg-canvas px-2 py-0.5 font-semibold transition-colors hover:border-amber-500 hover:bg-subheader"
                  >
                    {lang === 'vi' ? 'THU GỌN' : 'COLLAPSE ALL'}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {backpacksList.map((bag) => {
                  const opened = isBagOpen(bag.bagUuid);
                  const cap = Math.max(9, Number(bag.capacity || bag.items?.length || 27));
                  const used = Array.isArray(bag.items) ? bag.items.length : 0;

                  return (
                    <div key={bag.bagUuid} className="border border-border-strong bg-canvas">
                      <button
                        type="button"
                        onClick={() => toggleBag(bag.bagUuid)}
                        className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left font-mono text-xs transition-colors hover:bg-subheader"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-accent-emerald">
                            {opened ? '[-]' : '[+]'}
                          </span>
                          <span className="font-bold text-ink-primary">
                            <MinecraftText text={bag.bagName} defaultColor="#E7E5E4" />
                          </span>
                          <span className="text-[11px] text-ink-secondary">
                            ({bag.parentLocation} #{bag.locatedAtSlot})
                          </span>
                        </div>
                        <span className="font-semibold text-ink-secondary tabular-nums">
                          [{used}/{cap} {lang === 'vi' ? 'Ô' : 'SLOTS'}]
                        </span>
                      </button>

                      <div className="guild-collapse" data-open={opened ? 'true' : 'false'}>
                        <div className="guild-collapse-inner">
                          <div className="overflow-x-auto border-t border-border-subtle bg-surface p-2.5">
                            <ChestGrid
                              gridId={`bag_${bag.bagUuid}`}
                              items={bag.items || []}
                              totalSlots={cap}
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
            </div>
          )}
        </div>
      </div>
    </div>
  );
}