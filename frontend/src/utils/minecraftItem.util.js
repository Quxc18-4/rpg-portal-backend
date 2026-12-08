const MC_COLOR_MAP = {
  '0': '#18181B', // Black
  '1': '#1D4ED8', // Dark Blue
  '2': '#15803D', // Dark Green
  '3': '#0E7490', // Dark Aqua
  '4': '#B91C1C', // Dark Red
  '5': '#9333EA', // Dark Purple
  '6': '#F59E0B', // Gold
  '7': '#A1A1AA', // Gray
  '8': '#71717A', // Dark Gray
  '9': '#3B82F6', // Blue
  a: '#22C55E',   // Green
  b: '#06B6D4',   // Aqua
  c: '#EF4444',   // Red
  d: '#E879F9',   // Light Purple
  e: '#FACC15',   // Yellow
  f: '#F4F4F5',   // White
};

const NAMED_COLOR_TO_CODE = {
  black: '0',
  dark_blue: '1',
  dark_green: '2',
  dark_aqua: '3',
  dark_red: '4',
  dark_purple: '5',
  gold: '6',
  gray: '7',
  dark_gray: '8',
  blue: '9',
  green: 'a',
  aqua: 'b',
  red: 'c',
  light_purple: 'd',
  yellow: 'e',
  white: 'f',
};

const RANK_STYLES = {
  COMMON: {
    key: 'COMMON',
    label: 'COMMON',
    borderColor: '#71717A',
    textColor: '#D4D4D8',
    badgeBg: '#27272A',
    badgeText: '#D4D4D8',
  },
  UNCOMMON: {
    key: 'UNCOMMON',
    label: 'UNCOMMON',
    borderColor: '#22C55E',
    textColor: '#86EFAC',
    badgeBg: '#14532D',
    badgeText: '#86EFAC',
  },
  RARE: {
    key: 'RARE',
    label: 'RARE',
    borderColor: '#06B6D4',
    textColor: '#67E8F9',
    badgeBg: '#164E63',
    badgeText: '#67E8F9',
  },
  EPIC: {
    key: 'EPIC',
    label: 'EPIC',
    borderColor: '#9333EA',
    textColor: '#D8B4FE',
    badgeBg: '#3B0764',
    badgeText: '#D8B4FE',
  },
  MYTHICAL: {
    key: 'MYTHICAL',
    label: 'MYTHICAL',
    borderColor: '#E879F9',
    textColor: '#F5D0FE',
    badgeBg: '#701A75',
    badgeText: '#F5D0FE',
  },
  HEROIC: {
    key: 'HEROIC',
    label: 'HEROIC',
    borderColor: '#F59E0B',
    textColor: '#FDE68A',
    badgeBg: '#78350F',
    badgeText: '#FDE68A',
  },
  MYTHIC: {
    key: 'MYTHIC',
    label: 'MYTHIC',
    borderColor: '#EF4444',
    textColor: '#FCA5A5',
    badgeBg: '#7F1D1D',
    badgeText: '#FCA5A5',
  },
  LEGENDARY: {
    key: 'LEGENDARY',
    label: 'LEGENDARY',
    borderColor: '#F59E0B',
    textColor: '#FDE68A',
    badgeBg: '#78350F',
    badgeText: '#FDE68A',
  },
  DIVINE: {
    key: 'DIVINE',
    label: 'DIVINE',
    borderColor: '#FACC15',
    textColor: '#FEF08A',
    badgeBg: '#713F12',
    badgeText: '#FEF08A',
  },
};

// Hệ 1: Vũ khí, Giáp trụ & Trinket (TIERS 8 bậc)
const EQUIPMENT_CODE_TO_TIER = {
  '7': 'COMMON',
  '8': 'COMMON',
  f: 'COMMON',
  a: 'UNCOMMON',
  '2': 'UNCOMMON',
  b: 'RARE',
  '3': 'RARE',
  '9': 'RARE',
  '1': 'RARE',
  '5': 'EPIC',
  d: 'MYTHICAL',
  '6': 'HEROIC',
  c: 'LEGENDARY',
  '4': 'LEGENDARY',
  e: 'DIVINE',
};

// Hệ 2: Vật phẩm thường / Nguyên liệu / Túi / Khác (enum Rarity 6 bậc)
const ITEM_CODE_TO_RARITY = {
  '7': 'COMMON',
  '8': 'COMMON',
  f: 'COMMON',
  a: 'UNCOMMON',
  '2': 'UNCOMMON',
  b: 'RARE',
  '3': 'RARE',
  '9': 'RARE',
  '1': 'RARE',
  '5': 'EPIC',
  d: 'EPIC',
  c: 'MYTHIC',
  '4': 'MYTHIC',
  '6': 'LEGENDARY',
  e: 'LEGENDARY',
};

const ARMOR_SUFFIXES = ['_HELMET', '_CHESTPLATE', '_LEGGINGS', '_BOOTS'];
const ALWAYS_WEAPON_MATERIALS = new Set(['BOW', 'CROSSBOW', 'SHIELD', 'TRIDENT', 'MACE']);
const CLASS_SPECIAL_WEAPONS = new Set(['STICK', 'BLAZE_ROD', 'LEAD', 'SHEARS']);

export function stripMinecraftColors(rawText) {
  if (!rawText) return '';
  return String(rawText)
    .replace(/[§&]x(?:[§&][0-9a-fA-F]){6}/g, '')
    .replace(/&#[0-9a-fA-F]{6}/g, '')
    .replace(/<#[0-9a-fA-F]{6}>/g, '')
    .replace(/[§&][0-9a-fk-orA-FK-OR]/g, '')
    .replace(/<\/?[a-z_]+>/gi, '')
    .trim();
}

export function getRawItemName(item) {
  if (!item) return '';
  return (
    item.rawDisplayName ||
    item.legacyDisplayName ||
    item.displayName ||
    item.name ||
    item.type ||
    ''
  );
}

export function getRawItemLore(item) {
  if (!item) return [];
  if (Array.isArray(item.rawLore) && item.rawLore.length > 0) return item.rawLore;
  if (Array.isArray(item.lore)) return item.lore;
  return [];
}

export function extractUpgradeLevel(rawDisplayName = '') {
  const clean = stripMinecraftColors(rawDisplayName);
  const match = clean.match(/\[\+(\d+)\]/);
  return match ? `+${match[1]}` : '';
}

export function formatCleanSlotTitle(item) {
  if (!item) return '';
  const rawName =
    item.rawDisplayName || item.legacyDisplayName || item.displayName || item.name || '';
  const cleanName = stripMinecraftColors(rawName);
  if (cleanName) {
    const withoutPlus = cleanName.replace(/\[\+\d+\]/g, '').trim();
    return withoutPlus || cleanName;
  }

  return String(item.type || 'ITEM')
    .replace(/^minecraft:/i, '')
    .split('_')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : ''))
    .join(' ');
}

export function isEquipmentOrTrinket(item, options = {}) {
  if (!item) return false;
  if (options.forceEquipment === true) return true;
  if (options.forceEquipment === false) return false;

  const tags = item.tags && typeof item.tags === 'object' ? item.tags : {};

  if (
    tags.trinket_type ||
    tags.weapon_type ||
    tags.armor_type ||
    tags.equipment_type ||
    tags.rpg_class ||
    tags.gear_tier !== undefined
  ) {
    return true;
  }

  const explicitCategory = String(
    item.category || tags.category || tags.rpg_category || ''
  ).toUpperCase();
  if (['WEAPON', 'ARMOR', 'EQUIPMENT', 'TRINKET', 'ACCESSORY'].includes(explicitCategory)) {
    return true;
  }
  if (['ITEM', 'MATERIAL', 'CONSUMABLE', 'BAG', 'MISC'].includes(explicitCategory)) {
    return false;
  }

  const cleanLore = getRawItemLore(item).map(stripMinecraftColors).join(' | ').toLowerCase();
  if (cleanLore) {
    if (
      cleanLore.includes('phân loại: vũ khí') ||
      cleanLore.includes('phân loại: giáp') ||
      cleanLore.includes('phân loại: trang bị') ||
      cleanLore.includes('phân loại: trang sức') ||
      cleanLore.includes('phân loại: phụ kiện')
    ) {
      return true;
    }
    if (
      cleanLore.includes('phân loại: vật phẩm') ||
      cleanLore.includes('phân loại: nguyên liệu') ||
      cleanLore.includes('phân loại: tiêu hao') ||
      cleanLore.includes('phân loại: túi')
    ) {
      return false;
    }
  }

  const cmd = Number(item.customModelData ?? tags.customModelData ?? 0);
  if ([1001, 1101, 1201].includes(cmd)) {
    return true;
  }

  const mat = String(item.type || '')
    .replace(/^minecraft:/i, '')
    .toUpperCase();

  if (!mat) return false;

  if (ARMOR_SUFFIXES.some((suffix) => mat.endsWith(suffix))) return true;
  if (mat.endsWith('_SWORD') || ALWAYS_WEAPON_MATERIALS.has(mat)) return true;

  const isSpecialWeaponMat =
    mat.endsWith('_HOE') || mat.endsWith('_AXE') || CLASS_SPECIAL_WEAPONS.has(mat);
  if (isSpecialWeaponMat) {
    const hasRpgLore = getRawItemLore(item).length > 0;
    const hasCustomName = Boolean(item.displayName || item.rawDisplayName);
    if (hasRpgLore || hasCustomName || tags.rpg_item_id) {
      return true;
    }
  }

  return false;
}

export function parseMinecraftSegments(rawText, defaultColor = '#F4F4F5') {
  if (rawText === null || rawText === undefined) return [];
  let text = String(rawText);

  text = text
    .replace(/<#([0-9a-fA-F]{6})>/g, '&#$1')
    .replace(/<\/?[a-z_]+>/gi, (tag) => {
      const cleanTag = tag.replace(/[<>/]/g, '').toLowerCase();
      if (tag.startsWith('</')) return '§r';
      if (cleanTag === 'bold' || cleanTag === 'b') return '§l';
      if (cleanTag === 'italic' || cleanTag === 'i' || cleanTag === 'em') return '§o';
      if (cleanTag === 'underlined' || cleanTag === 'u') return '§n';
      if (cleanTag === 'strikethrough' || cleanTag === 'st') return '§m';
      if (cleanTag === 'reset') return '§r';
      if (NAMED_COLOR_TO_CODE[cleanTag]) return `§${NAMED_COLOR_TO_CODE[cleanTag]}`;
      return '';
    });

  const tokenRegex =
    /(?:[§&]x(?:[§&][0-9a-fA-F]){6}|&#[0-9a-fA-F]{6}|[§&][0-9a-fk-orA-FK-OR])/g;

  const segments = [];
  let currentColor = defaultColor;
  let currentCode = null;
  let bold = false;
  let italic = false;
  let underline = false;
  let strikethrough = false;

  let lastIndex = 0;
  let match;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        text: text.slice(lastIndex, match.index),
        color: currentColor,
        code: currentCode,
        bold,
        italic,
        underline,
        strikethrough,
      });
    }

    const token = match[0];
    if (token.length === 14 && (token[1] === 'x' || token[1] === 'X')) {
      const hexDigits = token.replace(/[§&xX]/g, '');
      currentColor = `#${hexDigits}`;
      currentCode = currentColor;
      bold = false;
      italic = false;
      underline = false;
      strikethrough = false;
    } else if (token.startsWith('&#')) {
      currentColor = `#${token.slice(2)}`;
      currentCode = currentColor;
      bold = false;
      italic = false;
      underline = false;
      strikethrough = false;
    } else {
      const code = token[1].toLowerCase();
      if (MC_COLOR_MAP[code]) {
        currentColor = MC_COLOR_MAP[code];
        currentCode = code;
        bold = false;
        italic = false;
        underline = false;
        strikethrough = false;
      } else if (code === 'l') {
        bold = true;
      } else if (code === 'o') {
        italic = true;
      } else if (code === 'n') {
        underline = true;
      } else if (code === 'm') {
        strikethrough = true;
      } else if (code === 'r') {
        currentColor = defaultColor;
        currentCode = null;
        bold = false;
        italic = false;
        underline = false;
        strikethrough = false;
      }
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    segments.push({
      text: text.slice(lastIndex),
      color: currentColor,
      code: currentCode,
      bold,
      italic,
      underline,
      strikethrough,
    });
  }

  return segments;
}

function buildStyleResult(rankKey, overrideColor, isGear) {
  const base = RANK_STYLES[rankKey] || RANK_STYLES.COMMON;

  if (rankKey === 'LEGENDARY' && isGear) {
    return {
      ...base,
      borderColor: overrideColor || '#EF4444',
      textColor: '#FCA5A5',
      badgeBg: '#7F1D1D',
      badgeText: '#FCA5A5',
      group: 'EQUIPMENT',
    };
  }

  return {
    ...base,
    borderColor: overrideColor || base.borderColor,
    textColor: overrideColor || base.textColor,
    group: isGear ? 'EQUIPMENT' : 'ITEM',
  };
}

export function resolveItemClassification(item, options = {}) {
  if (!item) return { ...RANK_STYLES.COMMON, group: 'ITEM' };

  const isGear = isEquipmentOrTrinket(item, options);
  const codeMap = isGear ? EQUIPMENT_CODE_TO_TIER : ITEM_CODE_TO_RARITY;

  // 1. Lấy mã màu đầu tiên trên tên vật phẩm từ server đẩy lên
  const nameSegments = parseMinecraftSegments(getRawItemName(item), null);
  const firstColoredSeg = nameSegments.find((s) => s.code && s.text.trim().length > 0);

  if (firstColoredSeg) {
    const code = String(firstColoredSeg.code).toLowerCase();
    if (MC_COLOR_MAP[code]) {
      const rankKey = codeMap[code] || 'COMMON';
      return buildStyleResult(rankKey, MC_COLOR_MAP[code], isGear);
    }
    if (code.startsWith('#')) {
      return buildStyleResult(isGear ? 'HEROIC' : 'LEGENDARY', code, isGear);
    }
  }

  // 2. Trường hợp backend gửi màu riêng (item.color / nameColor / tags.color)
  const rawServerColor = String(
    item.color || item.nameColor || item.tags?.color || ''
  )
    .trim()
    .toLowerCase();

  if (rawServerColor) {
    const normalizedKey = rawServerColor.replace(/^[§&]/, '');
    if (MC_COLOR_MAP[normalizedKey]) {
      return buildStyleResult(
        codeMap[normalizedKey] || 'COMMON',
        MC_COLOR_MAP[normalizedKey],
        isGear
      );
    }
    if (NAMED_COLOR_TO_CODE[normalizedKey]) {
      const mcCode = NAMED_COLOR_TO_CODE[normalizedKey];
      return buildStyleResult(codeMap[mcCode] || 'COMMON', MC_COLOR_MAP[mcCode], isGear);
    }
    if (rawServerColor.startsWith('#')) {
      const matchedCode = Object.entries(MC_COLOR_MAP).find(
        ([, hex]) => hex.toLowerCase() === rawServerColor
      )?.[0];
      if (matchedCode) {
        return buildStyleResult(
          codeMap[matchedCode] || 'COMMON',
          MC_COLOR_MAP[matchedCode],
          isGear
        );
      }
      return buildStyleResult(isGear ? 'HEROIC' : 'LEGENDARY', rawServerColor, isGear);
    }
  }

  // 3. Trường hợp backend gửi tường minh tier / rarity
  const explicitRank = String(
    item.tier || item.rarity || item.tags?.tier || item.tags?.rarity || ''
  )
    .trim()
    .toUpperCase();

  if (explicitRank && RANK_STYLES[explicitRank]) {
    return buildStyleResult(explicitRank, null, isGear);
  }

  return buildStyleResult('COMMON', null, isGear);
}