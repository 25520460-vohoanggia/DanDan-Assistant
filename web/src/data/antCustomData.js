// Danh mục thức ăn và tủ đồ trang bị kiến Life OS
// Dựa trên thời gian tập trung và khối lượng thức ăn tha về

export const ANT_FOOD_TIERS = [
  {
    tier: 1,
    name: 'Vụn bánh mì',
    weightRange: '1–5 mg',
    minMg: 1,
    maxMg: 5,
    avgMg: 3,
    minutesThreshold: 10,
    icon: 'Lv.1',
    color: '#d97706',
    desc: 'Những vụn bánh mì giòn xốp rải rác bên bãi cỏ.'
  },
  {
    tier: 2,
    name: 'Hạt đường',
    weightRange: '2–10 mg',
    minMg: 2,
    maxMg: 10,
    avgMg: 6,
    minutesThreshold: 20,
    icon: 'Lv.2',
    color: '#ec4899',
    desc: 'Hạt tinh thể đường lấp lánh ngọt ngào đầy năng lượng.'
  },
  {
    tier: 3,
    name: 'Vụn bánh quy',
    weightRange: '5–20 mg',
    minMg: 5,
    maxMg: 20,
    avgMg: 12,
    minutesThreshold: 30,
    icon: 'Lv.3',
    color: '#b45309',
    desc: 'Bánh quy bơ sô-cô-la bùi béo thơm phức.'
  },
  {
    tier: 4,
    name: 'Hạt mè',
    weightRange: '2–5 mg',
    minMg: 2,
    maxMg: 5,
    avgMg: 4,
    minutesThreshold: 40,
    icon: 'Lv.4',
    color: '#15803d',
    desc: 'Hạt mè thơm ngon giàu dưỡng chất cho đàn kiến.'
  },
  {
    tier: 5,
    name: 'Hạt gạo vỡ',
    weightRange: '5–15 mg',
    minMg: 5,
    maxMg: 15,
    avgMg: 10,
    minutesThreshold: 50,
    icon: 'Lv.5',
    color: '#ca8a04',
    desc: 'Hạt gạo vỡ trắng ngà từ cánh đồng lúa chín.'
  },
  {
    tier: 6,
    name: 'Hạt kê',
    weightRange: '5–10 mg',
    minMg: 5,
    maxMg: 10,
    avgMg: 8,
    minutesThreshold: 60,
    icon: 'Lv.6',
    color: '#eab308',
    desc: 'Hạt kê tròn mẩy màu vàng ánh óng ả.'
  },
  {
    tier: 7,
    name: 'Mảnh ngũ cốc',
    weightRange: '10–30 mg',
    minMg: 10,
    maxMg: 30,
    avgMg: 20,
    minutesThreshold: 70,
    icon: 'Lv.7',
    color: '#ea580c',
    desc: 'Mảnh yến mạch ngũ cốc giòn tan kích thích vị giác.'
  },
  {
    tier: 8,
    name: 'Vụn khoai tây chiên',
    weightRange: '10–50 mg',
    minMg: 10,
    maxMg: 50,
    avgMg: 30,
    minutesThreshold: 80,
    icon: 'Lv.8',
    color: '#f59e0b',
    desc: 'Miếng khoai tây chiên vàng ươm đậm đà.'
  },
  {
    tier: 9,
    name: 'Hạt gạo nguyên',
    weightRange: '20–30 mg',
    minMg: 20,
    maxMg: 30,
    avgMg: 25,
    minutesThreshold: 90,
    icon: 'Lv.9',
    color: '#f8fafc',
    desc: 'Hạt gạo tròn nguyên vẹn, phần thưởng xứng đáng.'
  },
  {
    tier: 10,
    name: 'Xác côn trùng nhỏ',
    weightRange: '10–100 mg',
    minMg: 10,
    maxMg: 100,
    avgMg: 55,
    minutesThreshold: 100,
    icon: 'Lv.10',
    color: '#475569',
    desc: 'Chiến lợi phẩm giàu đạm thượng hạng cho cả đàn kiến.'
  },
  {
    tier: 11,
    name: 'Hạt đậu xanh',
    weightRange: '100–200 mg',
    minMg: 100,
    maxMg: 200,
    avgMg: 150,
    minutesThreshold: 110,
    icon: 'Lv.11',
    color: '#16a34a',
    desc: 'Hạt đậu xanh béo múp, cần nhiều sức mạnh để tha về.'
  },
  {
    tier: 12,
    name: 'Mảnh thức ăn trái cây',
    weightRange: '50–500 mg',
    minMg: 50,
    maxMg: 500,
    avgMg: 275,
    minutesThreshold: 120,
    icon: 'Lv.12',
    color: '#e11d48',
    desc: 'Mảnh dâu tây ngọt mát mọng nước – món quà cực phẩm.'
  }
];

/**
 * Tính loại thức ăn dựa vào số phút tập trung đã chọn.
 * Quy tắc:
 * - Mỗi loại thức ăn tương ứng 10 phút.
 * - Nếu chọn thời gian giữa 2 món (ví dụ 15', 25'...) thì chọn món có thời gian thấp hơn.
 * - Ví dụ: 1..19 phút -> Tier 1 (10')
 *         20..29 phút -> Tier 2 (20')
 *         ...
 *         >= 120 phút -> Tier 12 (120')
 */
export function getFoodByMinutes(totalMinutes) {
  const m = Math.max(1, Number(totalMinutes) || 1);
  if (m < 20) return ANT_FOOD_TIERS[0];
  if (m >= 120) return ANT_FOOD_TIERS[11];
  
  // m từ 20 đến 119:
  const tierIndex = Math.floor(m / 10) - 1; // 20 -> index 1, 30 -> index 2 ...
  return ANT_FOOD_TIERS[Math.min(tierIndex, ANT_FOOD_TIERS.length - 1)];
}

// Bảng cửa hàng thời trang Kiến
export const WARDROBE_CATALOG = {
  skins: [
    {
      id: 'skin_worker',
      name: 'Kiến Thợ Cần Cù',
      category: 'skin',
      cost: 0,
      color: '#262626',
      accentColor: '#171717',
      desc: 'Chú kiến chăm chỉ nguyên bản với màu đen bóng cổ điển.',
      badge: 'Cơ bản'
    },
    {
      id: 'skin_fire',
      name: 'Kiến Lửa Chiến Binh',
      category: 'skin',
      cost: 30,
      color: '#dc2626',
      accentColor: '#991b1b',
      desc: 'Màu đỏ rực rỡ từ loài kiến lửa hăng say và dũng cảm.',
      badge: 'Hiếm'
    },
    {
      id: 'skin_bullet',
      name: 'Kiến Đạn Rừng Rậm',
      category: 'skin',
      cost: 90,
      color: '#78350f',
      accentColor: '#451a03',
      desc: 'Giáp nâu đồng rắn rỏi của chiến binh rừng Amazon.',
      badge: 'Sử thi'
    },
    {
      id: 'skin_golden',
      name: 'Kiến Chúa Ánh Vàng',
      category: 'skin',
      cost: 250,
      color: '#d97706',
      accentColor: '#b45309',
      desc: 'Toàn thân dát ánh vàng hoàng gia lấp lánh quyền lực.',
      badge: 'Huyền thoại'
    },
    {
      id: 'skin_cyber',
      name: 'Kiến Cyber Neon',
      category: 'skin',
      cost: 600,
      color: '#06b6d4',
      accentColor: '#0e7490',
      desc: 'Ánh sáng neon tương lai công nghệ cao siêu ngầu.',
      badge: 'Thần thoại'
    }
  ],
  hats: [
    {
      id: 'hat_none',
      name: 'Không đội mũ',
      category: 'hat',
      cost: 0,
      icon: 'M0',
      desc: 'Để đầu trần tự nhiên thoáng mát.'
    },
    {
      id: 'hat_leaf',
      name: 'Mũ Lá Tươi Mát',
      category: 'hat',
      cost: 15,
      icon: 'M1',
      color: '#22c55e',
      desc: 'Chiếc lá xanh che mát trên chặng đường tha mồi.'
    },
    {
      id: 'hat_straw',
      name: 'Mũ Rơm Đồng Quê',
      category: 'hat',
      cost: 45,
      icon: 'M2',
      color: '#eab308',
      desc: 'Phong cách thợ gặt chăm chỉ, mộc mạc và gần gũi.'
    },
    {
      id: 'hat_cowboy',
      name: 'Mũ Cao Bồi Viễn Tây',
      category: 'hat',
      cost: 100,
      icon: 'M3',
      color: '#92400e',
      desc: 'Dáng vẻ phong trần của tay cao bồi xa lộ.'
    },
    {
      id: 'hat_grad',
      name: 'Mũ Cử Nhân Học Giả',
      category: 'hat',
      cost: 220,
      icon: 'M4',
      color: '#3b82f6',
      desc: 'Biểu tượng của kiến thức và sự tập trung cao độ.'
    },
    {
      id: 'hat_crown',
      name: 'Vương Miện Hoàng Đế',
      category: 'hat',
      cost: 500,
      icon: 'M5',
      color: '#f59e0b',
      desc: 'Vương miện vàng nạm ngọc dành cho chúa tể tổ kiến.'
    }
  ],
  outfits: [
    {
      id: 'outfit_none',
      name: 'Mặc định',
      category: 'outfit',
      cost: 0,
      icon: 'A0',
      desc: 'Không mặc trang phục phụ.'
    },
    {
      id: 'outfit_backpack',
      name: 'Balo Du Lịch Mini',
      category: 'outfit',
      cost: 25,
      icon: 'A1',
      color: '#f97316',
      desc: 'Balo nhỏ xinh tiện lợi đựng nước và hạt giống.'
    },
    {
      id: 'outfit_overalls',
      name: 'Quần Yếm Công Trình',
      category: 'outfit',
      cost: 70,
      icon: 'A2',
      color: '#3b82f6',
      desc: 'Bộ đồ yếm thợ đào đất siêu bền bỉ.'
    },
    {
      id: 'outfit_cape',
      name: 'Áo Choàng Siêu Anh Hùng',
      category: 'outfit',
      cost: 180,
      icon: 'A3',
      color: '#ef4444',
      desc: 'Tung bay kiêu hãnh trong gió khi tha mồi về tổ.'
    },
    {
      id: 'outfit_armor',
      name: 'Giáp Hiệp Sĩ Hộ Vệ',
      category: 'outfit',
      cost: 450,
      icon: 'A4',
      color: '#64748b',
      desc: 'Bộ giáp hợp kim sáng loáng chống lại mọi kẻ thù.'
    }
  ],
  shoes: [
    {
      id: 'shoes_none',
      name: 'Chân trần',
      category: 'shoes',
      cost: 0,
      icon: 'G0',
      desc: '6 bàn chân thoăn thoắt tiếp đất tự nhiên.'
    },
    {
      id: 'shoes_boots',
      name: 'Ủng Da Leo Rừng',
      category: 'shoes',
      cost: 20,
      icon: 'G1',
      color: '#78350f',
      desc: 'Chống gai nhọn và bám chắc trên sườn dốc đất.'
    },
    {
      id: 'shoes_sneakers',
      name: 'Giày Thể Thao Tốc Độ',
      category: 'shoes',
      cost: 80,
      icon: 'G2',
      color: '#ec4899',
      desc: 'Êm ái trợ lực, giúp kiến sải bước nhanh gấp đôi.'
    },
    {
      id: 'shoes_rocket',
      name: 'Giày Phản Lực Mini',
      category: 'shoes',
      cost: 320,
      icon: 'G3',
      color: '#8b5cf6',
      desc: 'Lướt trên không trung với luồng phản lực mini rực rỡ.'
    }
  ]
};

const INVENTORY_STORAGE_KEY = 'life_os_ant_inventory_v1';

const DEFAULT_INVENTORY = {
  totalFoodMg: 50, // Tặng khởi nghiệp 50 mg cho người dùng trải nghiệm ngay
  unlockedItems: ['skin_worker', 'hat_none', 'outfit_none', 'shoes_none'],
  equipped: {
    skin: 'skin_worker',
    hat: 'hat_none',
    outfit: 'outfit_none',
    shoes: 'shoes_none'
  }
};

/**
 * Đọc dữ liệu tủ đồ từ localStorage
 */
export function getAntInventory() {
  if (typeof window === 'undefined') return DEFAULT_INVENTORY;
  try {
    const raw = localStorage.getItem(INVENTORY_STORAGE_KEY);
    if (!raw) {
      saveAntInventory(DEFAULT_INVENTORY);
      return DEFAULT_INVENTORY;
    }
    const parsed = JSON.parse(raw);
    return {
      totalFoodMg: typeof parsed.totalFoodMg === 'number' ? parsed.totalFoodMg : DEFAULT_INVENTORY.totalFoodMg,
      unlockedItems: Array.isArray(parsed.unlockedItems) ? parsed.unlockedItems : DEFAULT_INVENTORY.unlockedItems,
      equipped: {
        skin: parsed.equipped?.skin || 'skin_worker',
        hat: parsed.equipped?.hat || 'hat_none',
        outfit: parsed.equipped?.outfit || 'outfit_none',
        shoes: parsed.equipped?.shoes || 'shoes_none'
      }
    };
  } catch {
    return DEFAULT_INVENTORY;
  }
}

/**
 * Lưu dữ liệu tủ đồ
 */
export function saveAntInventory(inv) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(INVENTORY_STORAGE_KEY, JSON.stringify(inv));
  } catch (e) {
    console.error('Lỗi lưu Ant Inventory:', e);
  }
}

/**
 * Cộng thêm số mg thức ăn kiếm được sau phiên tập trung
 */
export function addFoodEarnings(mg) {
  const inv = getAntInventory();
  const earned = Math.max(1, Math.round(Number(mg) || 1));
  inv.totalFoodMg = (inv.totalFoodMg || 0) + earned;
  saveAntInventory(inv);
  return inv;
}

/**
 * Mở khóa vật phẩm bằng thức ăn mg
 */
export function unlockItem(itemId, cost) {
  const inv = getAntInventory();
  if (inv.unlockedItems.includes(itemId)) {
    return { success: true, message: 'Đã sở hữu vật phẩm này', inv };
  }
  if (inv.totalFoodMg < cost) {
    return { success: false, message: `Chưa đủ thức ăn! Cần thêm ${cost - inv.totalFoodMg} mg để mở khóa.`, inv };
  }
  inv.totalFoodMg -= cost;
  inv.unlockedItems.push(itemId);
  saveAntInventory(inv);
  return { success: true, message: 'Mở khóa thành công!', inv };
}

/**
 * Trang bị vật phẩm
 */
export function equipItem(category, itemId) {
  const inv = getAntInventory();
  if (!inv.unlockedItems.includes(itemId)) {
    return { success: false, message: 'Bạn chưa mở khóa trang bị này', inv };
  }
  if (inv.equipped) {
    inv.equipped[category] = itemId;
  }
  saveAntInventory(inv);
  return { success: true, message: 'Đã trang bị!', inv };
}
