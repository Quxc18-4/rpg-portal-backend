const STAGE_RADIUS_MAP = {
  1: 50,
  2: 100,
  3: 150,
  4: 200,
};

export function getZoneRadiusByStage(growthStage = 1) {
  const stage = Math.min(4, Math.max(1, Number(growthStage || 1)));
  return STAGE_RADIUS_MAP[stage] || 50;
}

export function getTerritoryRadius(entity, kind) {
  const resolvedKind = kind || entity?.kind;
  if (resolvedKind === 'SAFEZONE') return Number(entity?.radius || 50);
  if (resolvedKind === 'WAYSTONE') return Number(entity?.radius || 50);
  if (resolvedKind === 'DEN') return 150;
  return getZoneRadiusByStage(entity?.growthStage);
}

const WORLD_TRANSLATIONS = {
  world: { vi: 'Thế Giới Chính', en: 'Overworld' },
  world_nether: { vi: 'Địa Ngục', en: 'The Nether' },
  world_the_end: { vi: 'Hư Không', en: 'The End' },
  dungeon: { vi: 'Phó Bản', en: 'Dungeon' },
};

const ZONE_STATE_TRANSLATIONS = {
  ACTIVE: { vi: 'HOẠT ĐỘNG', en: 'ACTIVE' },
  DEAD_ZONE: { vi: 'VÙNG CHẾT', en: 'DEAD ZONE' },
  DORMANT: { vi: 'NGỦ ĐÔNG', en: 'DORMANT' },
  INACTIVE: { vi: 'TẠM NGƯNG', en: 'INACTIVE' },
};

const DEN_TIER_TRANSLATIONS = {
  COMMON: { vi: 'Thường', en: 'Common' },
  NORMAL: { vi: 'Thường', en: 'Normal' },
  UNCOMMON: { vi: 'Ít Gặp', en: 'Uncommon' },
  RARE: { vi: 'Hiếm', en: 'Rare' },
  ELITE: { vi: 'Tinh Anh', en: 'Elite' },
  EPIC: { vi: 'Sử Thi', en: 'Epic' },
  LEGENDARY: { vi: 'Huyền Thoại', en: 'Legendary' },
  MYTHIC: { vi: 'Thần Thoại', en: 'Mythic' },
  BOSS: { vi: 'Thủ Lĩnh', en: 'Boss' },
};

const DEN_STATE_TRANSLATIONS = {
  ACTIVE: { vi: 'ĐANG MỞ', en: 'ACTIVE' },
  CLEARED: { vi: 'ĐÃ DỌN', en: 'CLEARED' },
  EXPIRED: { vi: 'HẾT HẠN', en: 'EXPIRED' },
  CLOSED: { vi: 'ĐÃ ĐÓNG', en: 'CLOSED' },
};

const WAYSTONE_ACCESS_TRANSLATIONS = {
  PUBLIC: { vi: 'CÔNG KHAI', en: 'PUBLIC' },
  PRIVATE: { vi: 'RIÊNG TƯ', en: 'PRIVATE' },
  FRIEND: { vi: 'BẠN BÈ', en: 'FRIENDS' },
  FRIENDS: { vi: 'BẠN BÈ', en: 'FRIENDS' },
  GUILD: { vi: 'BANG HỘI', en: 'GUILD' },
  OWNER: { vi: 'CHỦ SỞ HỮU', en: 'OWNER' },
};

// Ánh xạ chuẩn từ All_camp.yml (Stage 1 -> Stage 4)
const ZONE_CONFIG_TRANSLATIONS = {
  goblin_camp: {
    vi: ['TIỀN ĐỒN GOBLIN', 'DOANH TRẠI GOBLIN', 'PHÁO ĐÀI GOBLIN', 'VƯƠNG QUỐC GOBLIN'],
    en: ['Goblin Outpost', 'Goblin Encampment', 'Goblin Fortress', 'Goblin Kingdom'],
  },
  slime_swamp: {
    vi: ['VẾT TÍCH SLIME', 'Ổ SLIME', 'QUẦN THỂ SLIME', 'VÙNG DỊCH NHẦY'],
    en: ['Slime Traces', 'Slime Nest', 'Slime Colony', 'Mire of Ooze'],
  },
  rock_slime_cave: {
    vi: ['TÀN TÍCH SLIME', 'Ổ SLIME', 'QUẦN THỂ SLIME', 'VÙNG ĐÁ CỨNG'],
    en: ['Slime Remnants', 'Rock Slime Nest', 'Rock Slime Colony', 'Hardstone Cavern'],
  },
  poison_slime_swamp: {
    vi: ['DẤU VẾT SLIME', 'Ổ SLIME', 'QUẦN THỂ SLIME', 'VÙNG ĐỘC TỐ'],
    en: ['Toxic Traces', 'Venom Slime Nest', 'Venom Slime Colony', 'Toxic Marsh'],
  },
  heat_slime_pool: {
    vi: ['TRO TÀN SLIME', 'Ổ SLIME', 'QUẦN THỂ SLIME', 'VÙNG DUNG NHAM'],
    en: ['Slime Ashes', 'Magma Slime Nest', 'Magma Slime Colony', 'Molten Basin'],
  },
  spider_nest: {
    vi: ['DẤU VẾT NHỆN', 'Ổ NHỆN', 'TỔ NHỆN KHỔNG LỒ', 'VƯƠNG QUỐC NHỆN'],
    en: ['Spider Webbing', 'Spider Nest', 'Giant Arachnid Lair', 'Arachnid Kingdom'],
  },
  bandit_hideout: {
    vi: ['TIỀN TRẠM ĐẠO TẶC', 'DOANH TRẠI ĐẠO TẶC', 'SÀO HUYỆT ĐẠO TẶC', 'CĂN CỨ ĐẠO TẶC'],
    en: ['Bandit Watchpost', 'Bandit Camp', 'Bandit Hideout', 'Bandit Stronghold'],
  },
  undead_graveyard: {
    vi: ['ĐIỂM NHIỄM BỆNH', 'VÙNG LÂY NHIỄM', 'NGHĨA TRANG TÀ ÁC', 'VÙNG ĐẤT CHẾT'],
    en: ['Blighted Spot', 'Infection Zone', 'Cursed Graveyard', 'Deadlands'],
  },
  wolf_den: {
    vi: ['DẤU CHÂN SÓI', 'BẦY SÓI HOANG', 'LÃNH THỔ SÓI', 'VƯƠNG QUỐC SÓI ĐẦU ĐÀN'],
    en: ['Wolf Tracks', 'Feral Wolf Pack', 'Wolf Territory', 'Alpha Wolf Domain'],
  },
  spirit_ruins: {
    vi: ['HIỆN TƯỢNG SƯƠNG GIÁ', 'TÀN TÍCH BĂNG GIÁ', 'ĐIỂM ĐÓNG BĂNG', 'VÙNG TÍCH TỤ MA THUẬT'],
    en: ['Frost Anomaly', 'Glacial Ruins', 'Permafrost Core', 'Arcane Frost Nexus'],
  },
  desert_oasis: {
    vi: ['DẤU VẾT BÒ SÁT', 'Ổ DÃ THÚ', 'SÀO HUYỆT BÒ SÁT', 'VƯƠNG QUỐC SA MẠC'],
    en: ['Reptile Tracks', 'Beast Burrow', 'Reptile Lair', 'Desert Kingdom'],
  },
};

const FAMILY_TRANSLATIONS = {
  goblin_tribe: { vi: 'Bộ Tộc Goblin', en: 'Goblin Tribe' },
  goblin_camp: { vi: 'Bộ Tộc Goblin', en: 'Goblin Tribe' },

  slime_tribe: { vi: 'Chủng Tộc Slime Đầm Lầy', en: 'Swamp Slime Tribe' },
  slime_swamp: { vi: 'Chủng Tộc Slime Đầm Lầy', en: 'Swamp Slime Tribe' },

  cave_slime_tribe: { vi: 'Chủng Tộc Slime Hang Đá', en: 'Cave Slime Tribe' },
  rock_slime_cave: { vi: 'Chủng Tộc Slime Hang Đá', en: 'Cave Slime Tribe' },

  poison_slime_tribe: { vi: 'Chủng Tộc Slime Độc', en: 'Poison Slime Tribe' },
  poison_slime_swamp: { vi: 'Chủng Tộc Slime Độc', en: 'Poison Slime Tribe' },

  heat_slime_tribe: { vi: 'Chủng Tộc Slime Nhiệt', en: 'Heat Slime Tribe' },
  heat_slime_pool: { vi: 'Chủng Tộc Slime Nhiệt', en: 'Heat Slime Tribe' },

  spider_tribe: { vi: 'Bầy Nhện Khổng Lồ', en: 'Giant Spider Brood' },
  spider_nest: { vi: 'Bầy Nhện Khổng Lồ', en: 'Giant Spider Brood' },

  bandit_faction: { vi: 'Băng Đảng Đạo Tặc', en: 'Bandit Faction' },
  bandit_hideout: { vi: 'Băng Đảng Đạo Tặc', en: 'Bandit Faction' },

  undead_horde: { vi: 'Binh Đoàn Xác Sống', en: 'Undead Horde' },
  undead_graveyard: { vi: 'Binh Đoàn Xác Sống', en: 'Undead Horde' },

  wolf_pack: { vi: 'Bầy Sói Hoang', en: 'Feral Wolf Pack' },
  wolf_den: { vi: 'Bầy Sói Hoang', en: 'Feral Wolf Pack' },

  spirit_legion: { vi: 'Quân Đoàn Băng Linh', en: 'Frost Spirit Legion' },
  spirit_ruins: { vi: 'Quân Đoàn Băng Linh', en: 'Frost Spirit Legion' },

  desert_predators: { vi: 'Dã Thú Sa Mạc', en: 'Desert Predators' },
  desert_oasis: { vi: 'Dã Thú Sa Mạc', en: 'Desert Predators' },
};

const MOB_TRANSLATIONS = {
  // Goblin
  goblin: { vi: 'Chiến Binh Goblin', en: 'Goblin Warrior' },
  goblin_shaman: { vi: 'Pháp Sư Goblin', en: 'Goblin Shaman' },
  goblin_rider: { vi: 'Kỵ Sĩ Goblin', en: 'Goblin Rider' },
  hobgoblin_vanguard: { vi: 'Hộ Vệ Hobgoblin', en: 'Hobgoblin Vanguard' },
  goblin_king: { vi: 'Vua Goblin (Boss)', en: 'Goblin King (Boss)' },
  // Slime
  smolslime: { vi: 'Slime Non', en: 'Smol Slime' },
  slime_gai: { vi: 'Slime Gai', en: 'Spiked Slime' },
  slime_nuoc: { vi: 'Slime Nước', en: 'Aqua Slime' },
  slime_da: { vi: 'Slime Đá', en: 'Rock Slime' },
  slime_crystal: { vi: 'Slime Pha Lê', en: 'Crystal Slime' },
  slime_doc_nho: { vi: 'Slime Độc Nhỏ', en: 'Small Venom Slime' },
  slime_doc: { vi: 'Slime Độc', en: 'Venom Slime' },
  slime_doc_biendi: { vi: 'Slime Độc Biến Dị', en: 'Mutated Venom Slime' },
  slime_lua: { vi: 'Slime Lửa', en: 'Fire Slime' },
  // Spider
  nhencon: { vi: 'Nhện Con', en: 'Spiderling' },
  nhentho: { vi: 'Nhện Thợ', en: 'Worker Spider' },
  nhengiapthep: { vi: 'Nhện Giáp Thép', en: 'Ironclad Spider' },
  nhentobac: { vi: 'Nhện Tơ Bạc', en: 'Silverweb Spider' },
  nhentusat: { vi: 'Nhện Tự Sát', en: 'Volatile Spider' },
  nhenchua: { vi: 'Nhện Chúa (Boss)', en: 'Broodmother (Boss)' },
  // Bandit
  daotac: { vi: 'Đạo Tặc', en: 'Bandit' },
  sontacchienbinh: { vi: 'Sơn Tặc Chiến Binh', en: 'Mountain Raider' },
  sontaccungthu: { vi: 'Sơn Tặc Cung Thủ', en: 'Mountain Archer' },
  // Undead
  heonhiembenh: { vi: 'Heo Nhiễm Bệnh', en: 'Plague Boar' },
  xacsong: { vi: 'Xác Sống', en: 'Risen Undead' },
  // Wolf & Snow
  soihoang: { vi: 'Sói Hoang', en: 'Feral Wolf' },
  soicathoangmac: { vi: 'Sói Cát Hoang Mạc', en: 'Dune Wolf' },
  thotuyet: { vi: 'Thỏ Tuyết', en: 'Snow Hare' },
  // Spirit
  phapsubanggia: { vi: 'Pháp Sư Băng Giá', en: 'Frost Mage' },
  // Desert
  rancat: { vi: 'Rắn Cát', en: 'Sand Viper' },
  bocapsamac: { vi: 'Bọ Cạp Sa Mạc', en: 'Desert Scorpion' },
};

function humanizeFallbackId(raw) {
  return String(raw || '')
    .replace(/&[0-9a-fk-or]/gi, '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function getWorldLocalizedName(worldId, lang = 'vi') {
  const key = String(worldId || 'world').toLowerCase().trim();
  const entry = WORLD_TRANSLATIONS[key];
  if (entry) return entry[lang] || entry.vi;
  return humanizeFallbackId(worldId || 'world');
}

export function getLayerLocalizedLabel(layer, lang = 'vi', { includeDepth = false } = {}) {
  const isCave = String(layer || '').toUpperCase() === 'UNDERGROUND';
  if (isCave) {
    if (includeDepth) {
      return lang === 'vi' ? 'HANG ĐỘNG (Y<50)' : 'CAVE (Y<50)';
    }
    return lang === 'vi' ? 'HANG ĐỘNG' : 'CAVE';
  }
  if (includeDepth) {
    return lang === 'vi' ? 'MẶT ĐẤT (Y>=50)' : 'SURFACE (Y>=50)';
  }
  return lang === 'vi' ? 'MẶT ĐẤT' : 'SURFACE';
}

export function getZoneStateLocalizedLabel(
  state,
  growthStage,
  lang = 'vi',
  { includeDuration = false } = {}
) {
  const normalized = String(state || 'ACTIVE').toUpperCase().trim();
  if (normalized === 'DEAD_ZONE') {
    if (includeDuration) {
      return lang === 'vi' ? 'VÙNG CHẾT (15P)' : 'DEAD ZONE (15M)';
    }
    return lang === 'vi' ? 'VÙNG CHẾT' : 'DEAD ZONE';
  }
  const entry = ZONE_STATE_TRANSLATIONS[normalized];
  const stateLabel = entry ? entry[lang] || entry.vi : humanizeFallbackId(normalized);
  if (growthStage !== undefined && growthStage !== null) {
    return lang === 'vi'
      ? `${stateLabel} // GIAI ĐOẠN ${growthStage}`
      : `${stateLabel} // STAGE ${growthStage}`;
  }
  return stateLabel;
}

export function getDenTypeLocalizedLabel(isRift, lang = 'vi', { includeLayer = true } = {}) {
  if (isRift) {
    if (includeLayer) {
      return lang === 'vi' ? 'RÃNH NỨT (HANG ĐỘNG)' : 'RIFT (CAVE)';
    }
    return lang === 'vi' ? 'RÃNH NỨT' : 'RIFT';
  }
  if (includeLayer) {
    return lang === 'vi' ? 'Ổ QUÁI (MẶT ĐẤT)' : 'DEN (SURFACE)';
  }
  return lang === 'vi' ? 'Ổ QUÁI' : 'DEN';
}

export function getDenTierLocalizedName(tier, lang = 'vi') {
  const key = String(tier || '').toUpperCase().trim();
  const entry = DEN_TIER_TRANSLATIONS[key];
  if (entry) return entry[lang] || entry.vi;
  return humanizeFallbackId(tier || 'COMMON');
}

export function getDenStateLocalizedLabel(state, lang = 'vi') {
  const key = String(state || 'ACTIVE').toUpperCase().trim();
  const entry = DEN_STATE_TRANSLATIONS[key];
  if (entry) return entry[lang] || entry.vi;
  return humanizeFallbackId(key);
}

export function getSafezoneTypeLocalizedLabel(isOutpost, lang = 'vi') {
  if (isOutpost) {
    return lang === 'vi' ? 'TIỀN ĐỒN' : 'OUTPOST';
  }
  return lang === 'vi' ? 'THÀNH CHÍNH' : 'MAIN TOWN';
}

export function getWaystoneAccessLocalizedLabel(accessLevel, lang = 'vi') {
  const key = String(accessLevel || 'PUBLIC').toUpperCase().trim();
  const entry = WAYSTONE_ACCESS_TRANSLATIONS[key];
  if (entry) return entry[lang] || entry.vi;
  return humanizeFallbackId(key);
}

export function getEntityKindLocalizedLabel(kind, entity = null, lang = 'vi') {
  const normalized = String(kind || '').toUpperCase().trim();
  if (normalized === 'SAFEZONE') {
    return lang === 'vi' ? 'KHU AN TOÀN' : 'SAFEZONE';
  }
  if (normalized === 'WAYSTONE') {
    return lang === 'vi' ? 'TRỤ DỊCH CHUYỂN' : 'WAYSTONE';
  }
  if (normalized === 'DEN') {
    const isRift = Boolean(entity?.isRift) || (entity?.coordinates?.y ?? 64) < 50;
    return isRift
      ? lang === 'vi'
        ? 'RÃNH NỨT // HANG ĐỘNG'
        : 'RIFT // CAVE'
      : lang === 'vi'
      ? 'Ổ QUÁI // MẶT ĐẤT'
      : 'DEN // SURFACE';
  }
  if (normalized === 'ZONE') {
    return lang === 'vi' ? 'VÙNG QUÁI' : 'MONSTER ZONE';
  }
  return humanizeFallbackId(normalized);
}

export function formatVisitFeeLocalized(visitFee, lang = 'vi') {
  if (!visitFee) return lang === 'vi' ? '0 Đồng' : '0 Coins';
  const raw = Number(visitFee.raw ?? 0);
  const formatted = String(visitFee.formatted || '').trim();
  if (lang === 'vi') {
    return formatted || `${raw.toLocaleString('vi-VN')} Đồng`;
  }
  if (!formatted) {
    return `${raw.toLocaleString('en-US')} ${raw === 1 ? 'Coin' : 'Coins'}`;
  }
  return formatted.replace(/Đồng/gi, raw === 1 ? 'Coin' : 'Coins');
}

export function getZoneLocalizedName(configId, growthStage = 1, lang = 'vi') {
  const key = String(configId || '').toLowerCase().trim();
  const entry = ZONE_CONFIG_TRANSLATIONS[key];
  if (!entry) return humanizeFallbackId(configId || (lang === 'vi' ? 'Vùng Quái' : 'Monster Zone'));
  const names = entry[lang] || entry.vi;
  const idx = Math.min(names.length - 1, Math.max(0, Number(growthStage || 1) - 1));
  return names[idx];
}

export function getFamilyLocalizedName(familyOrZoneId, lang = 'vi') {
  const key = String(familyOrZoneId || '').toLowerCase().trim();
  const entry = FAMILY_TRANSLATIONS[key];
  if (!entry) return humanizeFallbackId(familyOrZoneId || (lang === 'vi' ? 'Hệ Sinh Thái' : 'Ecosystem'));
  return entry[lang] || entry.vi;
}

export function getMobLocalizedName(mobId, lang = 'vi') {
  const raw = String(mobId || '').trim();
  const key = raw.toLowerCase();
  const entry = MOB_TRANSLATIONS[key];
  if (entry) return entry[lang] || entry.vi;

  if (/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(raw)) {
    return raw;
  }
  return humanizeFallbackId(raw);
}

export function resolveNearestMainCity(world, x, z, safezones = []) {
  const mainCities = safezones.filter(
    (sz) => !sz.isOutpost && (sz.world || 'world') === (world || 'world')
  );

  if (mainCities.length === 0) {
    return {
      cityId: null,
      cityName: 'Spawn (0, 0)',
      distance: Math.round(Math.hypot(Number(x || 0), Number(z || 0)) * 10) / 10,
    };
  }

  let nearestCity = mainCities[0];
  let minDist = Infinity;

  for (const city of mainCities) {
    const cx = Number(city.coordinates?.x ?? 0);
    const cz = Number(city.coordinates?.z ?? 0);
    const radius = Number(city.radius ?? 50);
    const distFromEdge = Math.max(0, Math.hypot(Number(x || 0) - cx, Number(z || 0) - cz) - radius);
    if (distFromEdge < minDist) {
      minDist = distFromEdge;
      nearestCity = city;
    }
  }

  return {
    cityId: nearestCity.id,
    cityName: nearestCity.displayName || humanizeFallbackId(nearestCity.id),
    distance: Math.round(minDist * 10) / 10,
  };
}