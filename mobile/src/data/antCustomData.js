import AsyncStorage from '@react-native-async-storage/async-storage';

// Danh mục thức ăn và tủ đồ trang bị kiến Life OS Mobile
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
    icon: '🍞',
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
    icon: '🍬',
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
    icon: '🍪',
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
    icon: '🌱',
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
    icon: '🌾',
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
    icon: '✨',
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
    icon: '🥣',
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
    icon: '🍟',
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
    icon: '🍚',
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
    icon: '🦗',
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
    icon: '🫘',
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
    icon: '🍓',
    color: '#e11d48',
    desc: 'Mảnh dâu tây ngọt mát mọng nước – món quà cực phẩm.'
  }
];

export function getFoodByMinutes(totalMinutes) {
  const m = Math.max(1, Number(totalMinutes) || 1);
  if (m < 20) return ANT_FOOD_TIERS[0];
  if (m >= 120) return ANT_FOOD_TIERS[11];
  const tierIndex = Math.floor(m / 10) - 1;
  return ANT_FOOD_TIERS[Math.min(tierIndex, ANT_FOOD_TIERS.length - 1)];
}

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
      icon: '❌',
      desc: 'Để đầu trần tự nhiên thoáng mát.'
    },
    {
      id: 'hat_leaf',
      name: 'Mũ Lá Tươi Mát',
      category: 'hat',
      cost: 15,
      icon: '🍃',
      color: '#22c55e',
      desc: 'Chiếc lá xanh che mát trên chặng đường tha mồi.'
    },
    {
      id: 'hat_straw',
      name: 'Mũ Rơm Đồng Quê',
      category: 'hat',
      cost: 45,
      icon: '👒',
      color: '#eab308',
      desc: 'Phong cách thợ gặt chăm chỉ, mộc mạc và gần gũi.'
    },
    {
      id: 'hat_cowboy',
      name: 'Mũ Cao Bồi Viễn Tây',
      category: 'hat',
      cost: 100,
      icon: '🤠',
      color: '#92400e',
      desc: 'Dáng vẻ phong trần của tay cao bồi xa lộ.'
    },
    {
      id: 'hat_grad',
      name: 'Mũ Cử Nhân Học Giả',
      category: 'hat',
      cost: 220,
      icon: '🎓',
      color: '#3b82f6',
      desc: 'Biểu tượng của kiến thức và sự tập trung cao độ.'
    },
    {
      id: 'hat_crown',
      name: 'Vương Miện Hoàng Đế',
      category: 'hat',
      cost: 500,
      icon: '👑',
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
      icon: '🐜',
      desc: 'Không mặc trang phục phụ.'
    },
    {
      id: 'outfit_backpack',
      name: 'Balo Du Lịch Mini',
      category: 'outfit',
      cost: 25,
      icon: '🎒',
      color: '#f97316',
      desc: 'Balo nhỏ xinh tiện lợi đựng nước và hạt giống.'
    },
    {
      id: 'outfit_overalls',
      name: 'Quần Yếm Công Trình',
      category: 'outfit',
      cost: 70,
      icon: '🦺',
      color: '#3b82f6',
      desc: 'Bộ đồ yếm thợ đào đất siêu bền bỉ.'
    },
    {
      id: 'outfit_cape',
      name: 'Áo Choàng Siêu Anh Hùng',
      category: 'outfit',
      cost: 180,
      icon: '🦸',
      color: '#ef4444',
      desc: 'Tung bay kiêu hãnh trong gió khi tha mồi về tổ.'
    },
    {
      id: 'outfit_armor',
      name: 'Giáp Hiệp Sĩ Hộ Vệ',
      category: 'outfit',
      cost: 450,
      icon: '🛡️',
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
      icon: '🐾',
      desc: '6 bàn chân thoăn thoắt tiếp đất tự nhiên.'
    },
    {
      id: 'shoes_boots',
      name: 'Ủng Da Leo Rừng',
      category: 'shoes',
      cost: 20,
      icon: '🥾',
      color: '#78350f',
      desc: 'Chống gai nhọn và bám chắc trên sườn dốc đất.'
    },
    {
      id: 'shoes_sneakers',
      name: 'Giày Thể Thao Tốc Độ',
      category: 'shoes',
      cost: 80,
      icon: '👟',
      color: '#ec4899',
      desc: 'Êm ái trợ lực, giúp kiến sải bước nhanh gấp đôi.'
    },
    {
      id: 'shoes_rocket',
      name: 'Giày Phản Lực Mini',
      category: 'shoes',
      cost: 320,
      icon: '🚀',
      color: '#8b5cf6',
      desc: 'Lướt trên không trung với luồng phản lực mini rực rỡ.'
    }
  ]
};

const INVENTORY_STORAGE_KEY = 'life_os_ant_inventory_v1';

export const DEFAULT_INVENTORY = {
  totalFoodMg: 50,
  unlockedItems: ['skin_worker', 'hat_none', 'outfit_none', 'shoes_none'],
  equipped: {
    skin: 'skin_worker',
    hat: 'hat_none',
    outfit: 'outfit_none',
    shoes: 'shoes_none'
  }
};

let cachedInventory = { ...DEFAULT_INVENTORY };

export async function getAntInventory() {
  try {
    const raw = await AsyncStorage.getItem(INVENTORY_STORAGE_KEY);
    if (!raw) {
      await saveAntInventory(DEFAULT_INVENTORY);
      cachedInventory = { ...DEFAULT_INVENTORY };
      return cachedInventory;
    }
    const parsed = JSON.parse(raw);
    cachedInventory = {
      totalFoodMg: typeof parsed.totalFoodMg === 'number' ? parsed.totalFoodMg : DEFAULT_INVENTORY.totalFoodMg,
      unlockedItems: Array.isArray(parsed.unlockedItems) ? parsed.unlockedItems : DEFAULT_INVENTORY.unlockedItems,
      equipped: {
        skin: parsed.equipped?.skin || 'skin_worker',
        hat: parsed.equipped?.hat || 'hat_none',
        outfit: parsed.equipped?.outfit || 'outfit_none',
        shoes: parsed.equipped?.shoes || 'shoes_none'
      }
    };
    return cachedInventory;
  } catch {
    return cachedInventory;
  }
}

export function getCachedInventorySync() {
  return cachedInventory;
}

export async function saveAntInventory(inv) {
  try {
    cachedInventory = { ...inv };
    await AsyncStorage.setItem(INVENTORY_STORAGE_KEY, JSON.stringify(inv));
  } catch (e) {
    console.error('Lỗi lưu Ant Inventory Mobile:', e);
  }
}

export async function addFoodEarnings(mg) {
  const inv = await getAntInventory();
  const earned = Math.max(1, Math.round(Number(mg) || 1));
  inv.totalFoodMg = (inv.totalFoodMg || 0) + earned;
  await saveAntInventory(inv);
  return inv;
}

export async function unlockItem(itemId, cost) {
  const inv = await getAntInventory();
  if (inv.unlockedItems.includes(itemId)) {
    return { success: true, message: 'Đã sở hữu vật phẩm này', inv };
  }
  if (inv.totalFoodMg < cost) {
    return { success: false, message: `Chưa đủ thức ăn! Cần thêm ${cost - inv.totalFoodMg} mg để mở khóa.`, inv };
  }
  inv.totalFoodMg -= cost;
  inv.unlockedItems.push(itemId);
  await saveAntInventory(inv);
  return { success: true, message: 'Mở khóa thành công!', inv };
}

export async function equipItem(category, itemId) {
  const inv = await getAntInventory();
  if (!inv.unlockedItems.includes(itemId)) {
    return { success: false, message: 'Bạn chưa mở khóa trang bị này', inv };
  }
  if (inv.equipped) {
    inv.equipped[category] = itemId;
  }
  await saveAntInventory(inv);
  return { success: true, message: 'Đã trang bị!', inv };
}
