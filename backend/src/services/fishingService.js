const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export const FOCUS_DURATION_SECONDS = 25 * 60; // default 25m (1500s)
export const BREAK_DURATION_SECONDS = 5 * 60;  // 300s (legacy compatibility)
export const MIN_FOCUS_MINUTES = 1;
export const MAX_FOCUS_MINUTES = 360;          // up to 6 hours custom
export const FP_PER_VALID_MINUTE = 2;          // 25 mins = 50 FP
export const DAILY_GOAL_MINUTES = 50;
export const BASE_SESSION_FP = 50;
export const STREAK_4_BONUS_FP = 30;
export const DAILY_GOAL_BONUS_FP = 50;

export const FISHING_LEVELS = [
  { level: 1, key: 'fish_lv1', name: 'Cá bảy màu / Cá lòng tong', minMinutes: 0, rarity: 'common', habitat: 'river', description: 'Loài cá nhỏ nhanh nhẹn bơi quanh bờ suối đầu nguồn.' },
  { level: 2, key: 'fish_lv2', name: 'Cá rô đồng', minMinutes: 10, rarity: 'common', habitat: 'river', description: 'Cá đồng khỏe khoắn hay nấp dưới bụi cỏ ven bờ.' },
  { level: 3, key: 'fish_lv3', name: 'Cá chép vàng', minMinutes: 20, rarity: 'uncommon', habitat: 'river', description: 'Vảy vàng óng ánh, biểu tượng của sự bền bỉ và may mắn.' },
  { level: 4, key: 'fish_lv4', name: 'Cá lóc', minMinutes: 30, rarity: 'uncommon', habitat: 'river', description: 'Cá săn mồi điềm tĩnh ẩn mình bên gốc cây thủy sinh.' },
  { level: 5, key: 'fish_lv5', name: 'Cá trê', minMinutes: 40, rarity: 'uncommon', habitat: 'river', description: 'Loài cá đáy hiền hòa hoạt động mạnh khi mặt sông tĩnh lặng.' },
  { level: 6, key: 'fish_lv6', name: 'Cá chẽm', minMinutes: 50, rarity: 'rare', habitat: 'river', description: 'Cá lớn vùng cửa sông, cần sự kiên nhẫn vững vàng để câu.' },
  { level: 7, key: 'fish_lv7', name: 'Cá hề / Cá bướm biển', minMinutes: 60, rarity: 'rare', habitat: 'sea', description: 'Sắc cam rực rỡ giữa rạn san hô — mở khóa vùng nước biển.' },
  { level: 8, key: 'fish_lv8', name: 'Cá nóc gai', minMinutes: 70, rarity: 'rare', habitat: 'sea', description: 'Tròn xoe đáng yêu nhưng biết phòng vệ khi gặp sóng lớn.' },
  { level: 9, key: 'fish_lv9', name: 'Cá ngừ vây xanh', minMinutes: 80, rarity: 'epic', habitat: 'sea', description: 'Vận động viên tốc độ của đại dương xanh thẳm.' },
  { level: 10, key: 'fish_lv10', name: 'Cá kiếm', minMinutes: 90, rarity: 'epic', habitat: 'sea', description: 'Mũi kiếm bạc lướt sóng, chỉ xuất hiện khi tập trung cao độ.' },
  { level: 11, key: 'fish_lv11', name: 'Cá mập đầu búa', minMinutes: 100, rarity: 'legendary', habitat: 'sea', description: 'Chúa tể vùng nước sâu đầy uy nghi và điềm tĩnh.' },
  { level: 12, key: 'fish_lv12', name: 'Cá cần câu (Anglerfish)', minMinutes: 110, rarity: 'legendary', habitat: 'sea', description: 'Sinh vật phát sáng huyền thoại của tầng biển sâu thẳm.' }
];

export const MINUTE_DROP_TABLE = [
  { key: 'seaweed', name: 'Rong / rong biển', weight: 30, category: 'item', rarity: 'common', description: 'Từng nhánh rong xanh mát trôi theo dòng nước.' },
  { key: 'torn_boot', name: 'Ủng lủng', weight: 20, category: 'item', rarity: 'common', description: 'Chiếc ủng cũ kỹ ai đó đánh rơi từ mùa nước nổi.' },
  { key: 'ripped_shirt', name: 'Áo rách', weight: 20, category: 'item', rarity: 'common', description: 'Mảnh áo vải sờn rách mắc vào lưỡi câu.' },
  { key: 'small_fish', name: 'Cá (Ngẫu nhiên)', weight: 25, category: 'fish', rarity: 'uncommon', description: 'Tỉ lệ ra cá và cá cấp cao tăng dần theo số phút ngồi tập trung.' },
  { key: 'gold_necklace', name: 'Dây chuyền vàng', weight: 5, category: 'item', rarity: 'legendary', description: 'Kho báu lấp lánh hiếm gặp dưới đáy sông sâu!' }
];

export const COLLECTION_CATALOG = [
  ...FISHING_LEVELS.map((lv) => ({
    key: lv.key,
    name: lv.name,
    category: 'fish',
    rarity: lv.rarity,
    levelRequired: lv.level,
    habitat: lv.habitat,
    description: lv.description
  })),
  ...MINUTE_DROP_TABLE.filter((item) => item.key !== 'small_fish').map((item) => ({
    key: item.key,
    name: item.name,
    category: item.category,
    rarity: item.rarity,
    levelRequired: 1,
    habitat: 'all',
    description: item.description
  }))
];

export const SHOP_CATALOG = [
  // Rods
  {
    id: 'rod_bamboo',
    category: 'rod',
    name: 'Cần trúc mộc',
    description: 'Chiếc cần tre truyền thống nhẹ tay, phù hợp cho buổi học đầu tiên.',
    price: 0,
    isStarter: true,
    minLevel: 1,
    bonus: { fishRateBonus: 0, rareItemBonus: 0, tierBoost: 0 }
  },
  {
    id: 'rod_carbon',
    category: 'rod',
    name: 'Cần sợi Carbon',
    description: 'Thân cần đen nhám dẻo dai giúp tăng tỉ lệ ra cá và cá cấp cao.',
    price: 60,
    minLevel: 1,
    bonus: { fishRateBonus: 5, rareItemBonus: 1.5, tierBoost: 1 }
  },
  {
    id: 'rod_moonlight',
    category: 'rod',
    name: 'Cần pha lê ánh trăng',
    description: 'Ánh lam dịu nhẹ thu hút cá hiếm và vật phẩm quý dưới đáy nước.',
    price: 140,
    minLevel: 3,
    bonus: { fishRateBonus: 10, rareItemBonus: 3, tierBoost: 2 }
  },
  {
    id: 'rod_golden',
    category: 'rod',
    name: 'Cần hoàng kim DanDan',
    description: 'Cần câu chế tác tinh xảo tối ưu tỉ lệ ra cá hiếm và kho báu.',
    price: 260,
    minLevel: 6,
    bonus: { fishRateBonus: 16, rareItemBonus: 5, tierBoost: 3.5 }
  },

  // Chairs
  {
    id: 'chair_wood',
    category: 'chair',
    name: 'Ghế gỗ bờ sông',
    description: 'Chiếc ghế gỗ mộc mạc vững chãi bên thảm cỏ xanh.',
    price: 0,
    isStarter: true,
    minLevel: 1,
    bonus: { fishRateBonus: 0, rareItemBonus: 0, tierBoost: 0 }
  },
  {
    id: 'chair_camp',
    category: 'chair',
    name: 'Ghế xếp vải bố',
    description: 'Ghế dã ngoại êm ái tăng độ tập trung, giúp dễ gặp cá & đồ hiếm hơn.',
    price: 50,
    minLevel: 1,
    bonus: { fishRateBonus: 3, rareItemBonus: 1.5, tierBoost: 0.7 }
  },
  {
    id: 'chair_rattan',
    category: 'chair',
    name: 'Ghế mây thư giãn',
    description: 'Đan tay thủ công tăng mạnh may mắn câu được kho báu và cá sử thi.',
    price: 120,
    minLevel: 3,
    bonus: { fishRateBonus: 7, rareItemBonus: 3.5, tierBoost: 1.8 }
  },
  {
    id: 'chair_oak_dock',
    category: 'chair',
    name: 'Ghế bành gỗ sồi câu đêm',
    description: 'Ghế câu chuyên dụng có tựa lưng êm, tối ưu cho các phiên treo máy dài.',
    price: 200,
    minLevel: 5,
    bonus: { fishRateBonus: 10, rareItemBonus: 4.5, tierBoost: 2.4 }
  },

  // Internal Chibi Avatar Outfits (kept for profile compatibility, hidden from shop)
  {
    id: 'outfit_male_meadow',
    category: 'outfit_male',
    name: 'Trang phục câu cá nam',
    description: 'Trang phục mặc định của nhân vật câu cá nam.',
    price: 0,
    isStarter: true,
    hiddenInShop: true,
    minLevel: 1
  },
  {
    id: 'outfit_female_meadow',
    category: 'outfit_female',
    name: 'Trang phục câu cá nữ',
    description: 'Trang phục mặc định của nhân vật câu cá nữ.',
    price: 0,
    isStarter: true,
    hiddenInShop: true,
    minLevel: 1
  },

  // Fishing Bait & Lures (accessory slot)
  {
    id: 'acc_none',
    category: 'accessory',
    name: 'Câu mộc không mồi',
    description: 'Thả lưỡi câu trống tự nhiên, giữ nguyên tỉ lệ rơi mặc định.',
    price: 0,
    isStarter: true,
    minLevel: 1,
    bonus: { fishRateBonus: 0, rareItemBonus: 0, tierBoost: 0 }
  },
  {
    id: 'acc_worm_bait',
    category: 'accessory',
    name: 'Hộp mồi giun đất',
    description: 'Mồi tươi quen thuộc giúp cá sông cắn câu nhanh hơn rõ rệt.',
    price: 40,
    minLevel: 1,
    bonus: { fishRateBonus: 4, rareItemBonus: 0, tierBoost: 0.4 }
  },
  {
    id: 'acc_corn_bait',
    category: 'accessory',
    name: 'Mồi bắp ngọt dụ cá chép',
    description: 'Hạt bắp thơm vàng thu hút cá lớn vùng sông hồ và tăng nhẹ đồ hiếm.',
    price: 75,
    minLevel: 2,
    bonus: { fishRateBonus: 6, rareItemBonus: 1.5, tierBoost: 0.9 }
  },
  {
    id: 'acc_firefly_lamp',
    category: 'accessory',
    name: 'Đèn lồng dụ cá đom đóm',
    description: 'Ánh sáng vàng dịu bên bờ nước thu hút vật phẩm quý và cá hiếm.',
    price: 110,
    minLevel: 4,
    bonus: { fishRateBonus: 2, rareItemBonus: 4, tierBoost: 1.2 }
  },
  {
    id: 'acc_glow_lure',
    category: 'accessory',
    name: 'Mồi giả phát quang biển sâu',
    description: 'Mồi dạ quang chuyên săn cá biển cấp cao và kho báu tầng sâu.',
    price: 180,
    minLevel: 7,
    bonus: { fishRateBonus: 8, rareItemBonus: 3, tierBoost: 1.6 }
  },

  // Riverbank Fishing Gear & Decor
  {
    id: 'decor_none',
    category: 'decor',
    name: 'Bờ sông nguyên bản',
    description: 'Giữ nguyên vẻ đẹp tự nhiên của đá và cỏ ven bờ.',
    price: 0,
    isStarter: true,
    minLevel: 1,
    bonus: { fishRateBonus: 0, rareItemBonus: 0, tierBoost: 0 }
  },
  {
    id: 'decor_daisy',
    category: 'decor',
    name: 'Khóm cúc ven bờ',
    description: 'Cụm hoa dại ven suối tạo không gian thư giãn nhẹ nhàng.',
    price: 50,
    minLevel: 1,
    bonus: { fishRateBonus: 1.5, rareItemBonus: 1, tierBoost: 0 }
  },
  {
    id: 'decor_bucket',
    category: 'decor',
    name: 'Xô gỗ đựng cá & phao dự phòng',
    description: 'Bộ đồ nghề gọn gàng giúp thao tác thả câu hiệu quả hơn.',
    price: 55,
    minLevel: 1,
    bonus: { fishRateBonus: 2.5, rareItemBonus: 0, tierBoost: 0.5 }
  },
  {
    id: 'decor_camp_kettle',
    category: 'decor',
    name: 'Ấm trà nóng bên bờ suối',
    description: 'Ấm trà nghi ngút khói sưởi ấm suốt những phiên treo máy dài.',
    price: 90,
    minLevel: 2,
    bonus: { fishRateBonus: 3.5, rareItemBonus: 1.5, tierBoost: 0.8 }
  },
  {
    id: 'decor_lantern',
    category: 'decor',
    name: 'Cọc đèn lồng ven suối',
    description: 'Ánh đèn lồng giấy ấm cúng phản chiếu xuống mặt nước thu hút cá quý.',
    price: 130,
    minLevel: 4,
    bonus: { fishRateBonus: 2, rareItemBonus: 2.5, tierBoost: 1.2 }
  },

  // Fishing Zones
  {
    id: 'zone_riverbank',
    category: 'zone',
    name: 'Bờ sông Thác Bạc',
    description: 'Bờ sông rộng với thác nước xa xa, rừng thông và đá rêu.',
    price: 0,
    isStarter: true,
    minLevel: 1,
    bonus: { fishRateBonus: 0, rareItemBonus: 0, tierBoost: 0 }
  },
  {
    id: 'zone_lotus_pond',
    category: 'zone',
    name: 'Hồ Sen Hoàng Hôn',
    description: 'Mặt hồ tĩnh lặng điểm sắc sen hồng và mây chiều êm dịu.',
    price: 120,
    minLevel: 2,
    bonus: { fishRateBonus: 2.5, rareItemBonus: 0.5, tierBoost: 0.6 }
  },
  {
    id: 'zone_coral_sea',
    category: 'zone',
    name: 'Vịnh San Hô Biển Xanh',
    description: 'Vùng nước biển đặc biệt — mở khóa miễn phí từ Cấp 7!',
    price: 220,
    unlockAtLevel: 7,
    minLevel: 1,
    bonus: { fishRateBonus: 4.5, rareItemBonus: 1.5, tierBoost: 1 }
  },
  {
    id: 'zone_abyss_bay',
    category: 'zone',
    name: 'Biển Đêm Ánh Lân Tinh',
    description: 'Bầu trời sao và sóng biển phát quang — mở khóa từ Cấp 10!',
    price: 320,
    unlockAtLevel: 10,
    minLevel: 1,
    bonus: { fishRateBonus: 6.5, rareItemBonus: 3, tierBoost: 1.8 }
  }
];

export const ACHIEVEMENTS_CATALOG = [
  { id: 'first_focus', name: 'Khởi đầu tĩnh lặng', description: 'Hoàn thành phiên tập trung hợp lệ đầu tiên.' },
  { id: 'streak_4', name: 'Nhịp điệu 4 phiên', description: 'Hoàn thành 4 phiên tập trung hợp lệ liên tiếp.' },
  { id: 'daily_goal', name: 'Đạt mục tiêu ngày', description: 'Hoàn thành mục tiêu tập trung 50 phút trong ngày.' },
  { id: 'sea_unlocked', name: 'Chạm ngõ đại dương', description: 'Đạt Cấp 7 để mở khóa khu vực nước biển.' },
  { id: 'gold_finder', name: 'Người tìm kho báu', description: 'Câu được Dây chuyền vàng quý hiếm.' },
  { id: 'master_angler', name: 'Huyền thoại tầng sâu', description: 'Đạt Cấp 12 — Cá cần câu (Anglerfish).' }
];

export const DEFAULT_EQUIPPED_ITEMS = {
  rod: 'rod_bamboo',
  chair: 'chair_wood',
  outfit_male: 'outfit_male_meadow',
  outfit_female: 'outfit_female_meadow',
  accessory: 'acc_none',
  decor: 'decor_none',
  zone: 'zone_riverbank'
};

export function getTodayVnDate(now = new Date()) {
  const baseMs = now instanceof Date ? now.getTime() : Date.now();
  return new Date(baseMs + VN_OFFSET_MS).toISOString().slice(0, 10);
}

export function getYesterdayVnDate(now = new Date()) {
  const baseMs = now instanceof Date ? now.getTime() : Date.now();
  return new Date(baseMs + VN_OFFSET_MS - DAY_MS).toISOString().slice(0, 10);
}

export function computeFishingLevel(totalValidMinutes = 0) {
  const mins = Math.max(0, Math.floor(Number(totalValidMinutes) || 0));
  return Math.min(12, Math.floor(mins / 10) + 1);
}

export function getLevelInfo(level) {
  const idx = Math.max(0, Math.min(FISHING_LEVELS.length - 1, (Number(level) || 1) - 1));
  return FISHING_LEVELS[idx];
}

export function getStarterItemIds() {
  return SHOP_CATALOG.filter((item) => item.isStarter).map((item) => item.id);
}

export function sanitizeEquippedItems(raw, ownedSet) {
  const base = { ...DEFAULT_EQUIPPED_ITEMS };
  if (raw && typeof raw === 'object') {
    for (const key of Object.keys(base)) {
      const candidate = raw[key];
      if (typeof candidate === 'string' && ownedSet.has(candidate)) {
        const catalogItem = SHOP_CATALOG.find((item) => item.id === candidate);
        if (catalogItem && catalogItem.category === key) {
          base[key] = candidate;
        }
      }
    }
  }
  return base;
}

/**
 * Sums drop-rate & rarity bonuses from all equipped fishing gear (rod, chair, bait/accessory, decor, zone).
 */
export function getGearBonuses(equippedItems = {}) {
  const slots = ['rod', 'chair', 'accessory', 'decor', 'zone'];
  let fishRateBonus = 0;
  let rareItemBonus = 0;
  let tierBoost = 0;
  const resolved = {};

  for (const slot of slots) {
    const itemId = equippedItems?.[slot];
    const item = SHOP_CATALOG.find((i) => i.id === itemId && i.category === slot);
    resolved[slot] = item;
    if (item?.bonus) {
      fishRateBonus += Number(item.bonus.fishRateBonus || 0);
      rareItemBonus += Number(item.bonus.rareItemBonus || 0);
      tierBoost += Number(item.bonus.tierBoost || 0);
    }
  }

  return {
    fishRateBonus: Number(fishRateBonus.toFixed(1)),
    rareItemBonus: Number(rareItemBonus.toFixed(1)),
    tierBoost: Number(tierBoost.toFixed(1)),
    rodId: resolved.rod?.id || DEFAULT_EQUIPPED_ITEMS.rod,
    rodName: resolved.rod?.name || 'Cần trúc mộc',
    chairId: resolved.chair?.id || DEFAULT_EQUIPPED_ITEMS.chair,
    chairName: resolved.chair?.name || 'Ghế gỗ bờ sông'
  };
}

/**
 * Dynamic drop probabilities per minute seated in a focus session.
 * Minute 1 with starter gear preserves base 30/20/20/25/5; sitting longer and
 * buying/equipping better rods & chairs increase fish rate, rare item (gold) rate,
 * and shift species pool toward higher-tier rare fish.
 */
export function getMinuteDropRates(minute = 1, userLevel = 1, equippedItems = null) {
  const m = Math.max(1, Math.floor(Number(minute) || 1));
  const gear = getGearBonuses(equippedItems);
  const timeFishBonus = Math.min(35, (m - 1) * 0.8);
  const timeGoldBonus = m >= 30 ? Math.min(3, (m - 29) * 0.1) : 0;

  const fishRate = Math.min(72, Number((25 + timeFishBonus + gear.fishRateBonus).toFixed(1)));
  const goldRate = Math.min(18, Number((5 + timeGoldBonus + gear.rareItemBonus).toFixed(1)));
  const remainingJunk = Math.max(10, 100 - fishRate - goldRate);
  const seaweedRate = Number((remainingJunk * (30 / 70)).toFixed(1));
  const bootRate = Number((remainingJunk * (20 / 70)).toFixed(1));
  const shirtRate = Number((100 - fishRate - goldRate - seaweedRate - bootRate).toFixed(1));

  // Center of fish tier curve shifts higher the longer user sits, user level, and gear tierBoost
  const lv = Math.max(1, Math.min(12, Number(userLevel) || 1));
  const targetTier = Math.min(12, 1 + (m - 1) / 8 + (lv - 1) * 0.4 + gear.tierBoost);
  const highTierRate = Math.min(
    98,
    Math.max(8, Math.round(((targetTier - 1) / 11) * 85 + 8))
  );

  return {
    minute: m,
    fishRate,
    goldRate,
    seaweedRate,
    bootRate,
    shirtRate,
    fishRateBonus: gear.fishRateBonus,
    rareItemBonus: gear.rareItemBonus,
    tierBoost: gear.tierBoost,
    rodName: gear.rodName,
    chairName: gear.chairName,
    targetTier: Number(targetTier.toFixed(1)),
    highTierSharePercent: highTierRate
  };
}

/**
 * Picks 1 random fish species from levels 1..12 weighted by minutes seated,
 * user level, and rod/chair rarity tier boost.
 */
export function rollFishSpecies(minute = 1, userLevel = 1, randomFn = Math.random, tierBoost = 0) {
  const m = Math.max(1, Math.floor(Number(minute) || 1));
  const lv = Math.max(1, Math.min(12, Number(userLevel) || 1));
  const boost = Math.max(0, Number(tierBoost) || 0);
  const targetTier = Math.min(12, 1 + (m - 1) / 8 + (lv - 1) * 0.4 + boost);
  const sigma = 2.1 + boost * 0.2;

  const weights = FISHING_LEVELS.map((entry) => {
    const dist = entry.level - targetTier;
    const gaussian = Math.exp(-(dist * dist) / (2 * sigma * sigma));
    const earlyGate = m < 10 && entry.level > 6 ? Math.min(1, 0.08 + boost * 0.18) : 1;
    return Math.max(0.02, gaussian * earlyGate);
  });

  const total = weights.reduce((sum, w) => sum + w, 0);
  let r = randomFn() * total;
  for (let i = 0; i < FISHING_LEVELS.length; i += 1) {
    r -= weights[i];
    if (r < 0) {
      return FISHING_LEVELS[i];
    }
  }
  return FISHING_LEVELS[0];
}

/**
 * Rolls strictly 1 random drop for a minute: either 1 random fish OR 1 item (never both).
 */
export function rollMinuteDrop(randomFn = Math.random, { minute = 1, userLevel = 1, equippedItems = null } = {}) {
  const rates = getMinuteDropRates(minute, userLevel, equippedItems);
  const table = [
    { ...MINUTE_DROP_TABLE[0], weight: rates.seaweedRate },
    { ...MINUTE_DROP_TABLE[1], weight: rates.bootRate },
    { ...MINUTE_DROP_TABLE[2], weight: rates.shirtRate },
    { ...MINUTE_DROP_TABLE[3], weight: rates.fishRate },
    { ...MINUTE_DROP_TABLE[4], weight: rates.goldRate }
  ];

  const totalWeight = table.reduce((sum, entry) => sum + entry.weight, 0);
  let r = randomFn() * totalWeight;
  let picked = table[0];
  for (const entry of table) {
    r -= entry.weight;
    if (r < 0) {
      picked = entry;
      break;
    }
  }

  if (picked.key === 'small_fish') {
    const fish = rollFishSpecies(minute, userLevel, randomFn, rates.tierBoost);
    return {
      key: fish.key,
      name: fish.name,
      category: 'fish',
      rarity: fish.rarity,
      tier: fish.level
    };
  }

  return {
    key: picked.key,
    name: picked.name,
    category: picked.category,
    rarity: picked.rarity,
    tier: null
  };
}

export function computeSessionElapsedSeconds(session, nowMs = Date.now()) {
  if (!session) return 0;
  const duration = Math.max(1, Number(session.duration_seconds ?? session.durationSeconds ?? 0));
  const accumulated = Math.max(0, Number(session.accumulated_seconds ?? session.accumulatedSeconds ?? 0));
  if (session.status !== 'running') {
    return Math.min(duration, accumulated);
  }
  const resumedAtMs = Date.parse(session.last_resumed_at || session.lastResumedAt || session.started_at || session.startedAt);
  if (!Number.isFinite(resumedAtMs)) {
    return Math.min(duration, accumulated);
  }
  const activeDelta = Math.max(0, Math.floor((nowMs - resumedAtMs) / 1000));
  return Math.min(duration, accumulated + activeDelta);
}

export function mapFishingProfile(row, ownedItemIds = []) {
  const totalValidMinutes = Math.max(0, Number(row?.total_valid_minutes ?? row?.totalValidMinutes ?? 0));
  const level = computeFishingLevel(totalValidMinutes);
  const todayVn = getTodayVnDate();
  const yesterdayVn = getYesterdayVnDate();
  const isSameDay = row?.daily_goal_date === todayVn;
  const dailyValidMinutes = isSameDay ? Math.max(0, Number(row?.daily_valid_minutes || 0)) : 0;
  const dailyGoalClaimed = isSameDay ? Boolean(row?.daily_goal_claimed) : false;

  const lastFocusDate = row?.last_focus_date || null;
  const rawDailyStreak = Math.max(0, Number(row?.daily_streak ?? 0));
  const dailyStreak =
    lastFocusDate === todayVn || lastFocusDate === yesterdayVn ? rawDailyStreak : 0;
  const streakCheckedToday = lastFocusDate === todayVn;

  const ownedSet = new Set([...getStarterItemIds(), ...ownedItemIds]);
  for (const item of SHOP_CATALOG) {
    if (item.unlockAtLevel && level >= item.unlockAtLevel) {
      ownedSet.add(item.id);
    }
  }

  let rawEquipped = row?.equipped_items;
  if (typeof rawEquipped === 'string') {
    try {
      rawEquipped = JSON.parse(rawEquipped);
    } catch {
      rawEquipped = {};
    }
  }

  let rawAchievements = row?.achievements;
  if (typeof rawAchievements === 'string') {
    try {
      rawAchievements = JSON.parse(rawAchievements);
    } catch {
      rawAchievements = [];
    }
  }

  const levelInfo = getLevelInfo(level);
  const progressIntoLevel = level >= 12 ? 10 : totalValidMinutes % 10;
  const equippedItems = sanitizeEquippedItems(rawEquipped, ownedSet);
  const gearBonuses = getGearBonuses(equippedItems);

  return {
    characterGender: row?.character_gender === 'male' ? 'male' : 'female',
    fpBalance: Math.max(0, Number(row?.fp_balance ?? 0)),
    totalValidMinutes,
    completedSessions: Math.max(0, Number(row?.completed_sessions ?? 0)),
    currentStreak: Math.max(0, Number(row?.current_streak ?? 0)),
    dailyStreak,
    lastFocusDate,
    streakCheckedToday,
    dailyValidMinutes,
    dailyGoalMinutes: DAILY_GOAL_MINUTES,
    dailyGoalClaimed,
    level,
    levelName: levelInfo.name,
    levelInfo,
    progressIntoLevel,
    minutesToNextLevel: level >= 12 ? 0 : 10 - progressIntoLevel,
    seaUnlocked: level >= 7,
    ownedItemIds: Array.from(ownedSet),
    equippedItems,
    gearBonuses,
    achievements: Array.isArray(rawAchievements) ? rawAchievements : []
  };
}

export function mapFishingSession(row, nowMs = Date.now(), userLevel = 1, equippedItems = null) {
  if (!row) return null;
  let tempCatches = row.temp_catches;
  if (typeof tempCatches === 'string') {
    try {
      tempCatches = JSON.parse(tempCatches);
    } catch {
      tempCatches = [];
    }
  }
  const durationSeconds = Number(row.duration_seconds) || FOCUS_DURATION_SECONDS;
  const elapsedSeconds = computeSessionElapsedSeconds(row, nowMs);
  const remainingSeconds = Math.max(0, durationSeconds - elapsedSeconds);
  const currentMinute = Math.max(1, Math.floor(elapsedSeconds / 60) + 1);

  return {
    id: row.id,
    mode: row.mode === 'break' ? 'break' : 'focus',
    label: row.label || 'Phiên tập trung',
    durationSeconds,
    status: row.status,
    accumulatedSeconds: Number(row.accumulated_seconds) || 0,
    elapsedSeconds,
    remainingSeconds,
    startedAt: row.started_at,
    lastResumedAt: row.last_resumed_at,
    pausedAt: row.paused_at || null,
    completedAt: row.completed_at || null,
    isInterrupted: Boolean(row.is_interrupted),
    interruptReason: row.interrupt_reason || '',
    rewardEligible: Boolean(row.reward_eligible) && !Boolean(row.is_interrupted),
    rewardClaimed: Boolean(row.reward_claimed),
    fpAwarded: Number(row.fp_awarded) || 0,
    lastCaughtMinute: Number(row.last_caught_minute) || 0,
    tempCatches: Array.isArray(tempCatches) ? tempCatches : [],
    currentDropRates: getMinuteDropRates(currentMinute, userLevel, equippedItems),
    createdAt: row.created_at
  };
}

export function buildCollectionSummary(catchRows = []) {
  const statsByKey = new Map();
  for (const row of catchRows) {
    const key = row.item_key;
    const prev = statsByKey.get(key) || {
      key,
      count: 0,
      firstCaughtAt: row.caught_at,
      lastCaughtAt: row.caught_at
    };
    prev.count += 1;
    if (row.caught_at && (!prev.firstCaughtAt || row.caught_at < prev.firstCaughtAt)) {
      prev.firstCaughtAt = row.caught_at;
    }
    if (row.caught_at && (!prev.lastCaughtAt || row.caught_at > prev.lastCaughtAt)) {
      prev.lastCaughtAt = row.caught_at;
    }
    statsByKey.set(key, prev);
  }

  const entries = COLLECTION_CATALOG.map((item) => {
    const stat = statsByKey.get(item.key);
    return {
      ...item,
      collected: Boolean(stat && stat.count > 0),
      count: stat?.count || 0,
      firstCaughtAt: stat?.firstCaughtAt || null,
      lastCaughtAt: stat?.lastCaughtAt || null
    };
  });

  const discoveredCount = entries.filter((e) => e.collected).length;
  const totalCount = entries.length;
  const completionPercent = totalCount > 0 ? Math.round((discoveredCount / totalCount) * 100) : 0;

  return {
    entries,
    discoveredCount,
    totalCount,
    completionPercent,
    recentCatches: catchRows.slice(0, 30).map((row) => ({
      id: row.id,
      itemKey: row.item_key,
      itemName: row.item_name,
      category: row.category,
      rarity: row.rarity,
      caughtAt: row.caught_at
    }))
  };
}
