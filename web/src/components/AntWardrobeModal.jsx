import React, { useState } from 'react';
import { 
  WARDROBE_CATALOG, 
  getAntInventory, 
  unlockItem, 
  equipItem 
} from '../data/antCustomData';

export default function AntWardrobeModal({ isOpen, onClose, onInventoryChange }) {
  const [activeTab, setActiveTab] = useState('skins');
  const [inventory, setInventory] = useState(() => getAntInventory());
  const [alertMsg, setAlertMsg] = useState(null);

  if (!isOpen) return null;

  const currentSkin = WARDROBE_CATALOG.skins.find(s => s.id === inventory.equipped.skin) || WARDROBE_CATALOG.skins[0];
  const currentHat = WARDROBE_CATALOG.hats.find(h => h.id === inventory.equipped.hat) || WARDROBE_CATALOG.hats[0];
  const currentOutfit = WARDROBE_CATALOG.outfits.find(o => o.id === inventory.equipped.outfit) || WARDROBE_CATALOG.outfits[0];
  const currentShoes = WARDROBE_CATALOG.shoes.find(s => s.id === inventory.equipped.shoes) || WARDROBE_CATALOG.shoes[0];

  const handleUnlock = (item) => {
    const res = unlockItem(item.id, item.cost);
    if (res.success) {
      setInventory(res.inv);
      if (onInventoryChange) onInventoryChange(res.inv);
      setAlertMsg({ type: 'success', text: `🎉 Đã mở khóa: ${item.name}!` });
    } else {
      setAlertMsg({ type: 'error', text: res.message });
    }
    setTimeout(() => setAlertMsg(null), 3000);
  };

  const handleEquip = (category, itemId) => {
    const res = equipItem(category, itemId);
    if (res.success) {
      setInventory(res.inv);
      if (onInventoryChange) onInventoryChange(res.inv);
      setAlertMsg({ type: 'success', text: `✨ Đã trang bị thành công!` });
    } else {
      setAlertMsg({ type: 'error', text: res.message });
    }
    setTimeout(() => setAlertMsg(null), 2500);
  };

  const items = WARDROBE_CATALOG[activeTab] || [];
  const tabCategoryMap = {
    skins: 'skin',
    hats: 'hat',
    outfits: 'outfit',
    shoes: 'shoes'
  };
  const categoryKey = tabCategoryMap[activeTab];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-4xl max-h-[90vh] bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-amber-500/10 via-purple-500/10 to-indigo-500/10 dark:from-amber-500/20 dark:to-indigo-500/20 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-amber-500 to-indigo-600 flex items-center justify-center text-white text-xl shadow-md">
              👑
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                Tủ Đồ & Phụ Kiện Kiến
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300 font-semibold">
                  Custom
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Dùng thức ăn tích lũy từ các phiên tập trung để đổi trang phục rực rỡ
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Kho thức ăn tích lũy */}
            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 shadow-sm">
              <span className="text-base animate-bounce">🌾</span>
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Thức ăn:</span>
              <span className="text-sm font-extrabold text-amber-600 dark:text-amber-400">
                {inventory.totalFoodMg} <span className="text-xs font-normal">mg</span>
              </span>
            </div>

            <button
              onClick={onClose}
              className="w-9 h-9 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Thông báo Alert */}
        {alertMsg && (
          <div className={`px-6 py-2.5 text-xs font-medium flex items-center justify-between ${
            alertMsg.type === 'success' 
              ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-b border-emerald-200 dark:border-emerald-800' 
              : 'bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border-b border-rose-200 dark:border-rose-800'
          }`}>
            <span>{alertMsg.text}</span>
            <button onClick={() => setAlertMsg(null)} className="opacity-60 hover:opacity-100">✕</button>
          </div>
        )}

        {/* Nội dung chính: 2 cột (Preview bên trái, Danh mục bên phải) */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-12 min-h-0">
          {/* Cột trái: Live Preview nhân vật kiến */}
          <div className="md:col-span-4 p-6 bg-slate-50/70 dark:bg-slate-950/40 border-r border-slate-200 dark:border-slate-800 flex flex-col items-center justify-between">
            <div className="w-full text-center">
              <span className="text-xs uppercase tracking-wider font-bold text-slate-400 dark:text-slate-500">
                Tạo hình hiện tại
              </span>
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-200 mt-1">
                {currentSkin.name}
              </h3>
            </div>

            {/* Khung vector mô phỏng chú kiến */}
            <div className="my-6 relative w-44 h-44 rounded-3xl bg-gradient-to-b from-indigo-50/50 to-amber-50/50 dark:from-slate-800/50 dark:to-slate-900/50 border border-slate-200/80 dark:border-slate-700/60 flex items-center justify-center shadow-inner overflow-hidden">
              {/* Vầng hào quang sáng */}
              <div 
                className="absolute w-28 h-28 rounded-full blur-2xl opacity-40 animate-pulse"
                style={{ backgroundColor: currentSkin.color }}
              />

              {/* Vector minh họa kiến */}
              <svg viewBox="0 0 120 120" className="w-32 h-32 relative z-10 drop-shadow-md">
                {/* 6 chân */}
                <g stroke={currentShoes.id !== 'shoes_none' ? currentShoes.color : currentSkin.color} strokeWidth="3" strokeLinecap="round">
                  <path d="M 45 60 L 30 75 L 20 85" />
                  <path d="M 60 62 L 55 80 L 45 92" />
                  <path d="M 75 60 L 85 78 L 95 90" />
                  <path d="M 45 55 L 35 45 L 25 40" />
                  <path d="M 60 52 L 65 38 L 72 32" />
                  <path d="M 75 55 L 88 42 L 100 36" />
                </g>

                {/* Bụng kiến (Gaster) */}
                <ellipse cx="32" cy="58" rx="20" ry="14" fill={currentSkin.color} transform="rotate(-15 32 58)" />
                {/* Vân bụng */}
                <ellipse cx="30" cy="57" rx="14" ry="10" fill={currentSkin.accentColor} opacity="0.4" transform="rotate(-15 30 57)" />

                {/* Ngực kiến (Thorax) */}
                <ellipse cx="58" cy="56" rx="13" ry="10" fill={currentSkin.color} />

                {/* Áo/Trang phục ngực */}
                {currentOutfit.id === 'outfit_backpack' && (
                  <rect x="48" y="44" width="12" height="15" rx="3" fill="#ea580c" stroke="#9a3412" strokeWidth="1" />
                )}
                {currentOutfit.id === 'outfit_overalls' && (
                  <ellipse cx="58" cy="57" rx="11" ry="8" fill="#2563eb" opacity="0.9" />
                )}
                {currentOutfit.id === 'outfit_cape' && (
                  <path d="M 52 52 Q 35 45 20 62 Q 38 68 54 58 Z" fill="#ef4444" opacity="0.95" />
                )}
                {currentOutfit.id === 'outfit_armor' && (
                  <path d="M 50 50 L 66 50 L 63 64 L 53 64 Z" fill="#94a3b8" stroke="#475569" strokeWidth="1.5" />
                )}

                {/* Đầu kiến (Head) */}
                <ellipse cx="80" cy="54" rx="12" ry="11" fill={currentSkin.color} />
                {/* Mắt lấp lánh */}
                <circle cx="84" cy="51" r="2.8" fill="#ffffff" />
                <circle cx="85" cy="50.5" r="1.2" fill="#0f172a" />

                {/* Râu kiến (Antennae) */}
                <path d="M 87 46 Q 96 38 104 40" fill="none" stroke={currentSkin.color} strokeWidth="1.8" strokeLinecap="round" />
                <path d="M 85 44 Q 92 32 98 28" fill="none" stroke={currentSkin.color} strokeWidth="1.8" strokeLinecap="round" />

                {/* Mũ trên đầu */}
                {currentHat.id === 'hat_leaf' && (
                  <path d="M 74 46 Q 82 34 94 40 Q 86 48 74 46 Z" fill="#22c55e" stroke="#15803d" strokeWidth="1" />
                )}
                {currentHat.id === 'hat_straw' && (
                  <g>
                    <ellipse cx="82" cy="46" rx="12" ry="4" fill="#eab308" />
                    <path d="M 76 46 Q 82 38 88 46 Z" fill="#ca8a04" />
                  </g>
                )}
                {currentHat.id === 'hat_cowboy' && (
                  <g>
                    <path d="M 70 46 Q 82 43 96 46" stroke="#92400e" strokeWidth="2.5" strokeLinecap="round" />
                    <path d="M 76 45 Q 82 36 88 45 Z" fill="#78350f" />
                  </g>
                )}
                {currentHat.id === 'hat_grad' && (
                  <g>
                    <polygon points="82,38 94,42 82,46 70,42" fill="#1e3a8a" />
                    <line x1="82" y1="42" x2="88" y2="47" stroke="#fbbf24" strokeWidth="1.5" />
                  </g>
                )}
                {currentHat.id === 'hat_crown' && (
                  <polygon points="74,45 74,38 78,41 82,36 86,41 90,38 90,45" fill="#f59e0b" stroke="#d97706" strokeWidth="1" />
                )}
              </svg>
            </div>

            {/* Chi tiết trang bị */}
            <div className="w-full space-y-2 text-xs">
              <div className="flex items-center justify-between p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60">
                <span className="text-slate-500">Mũ:</span>
                <span className="font-semibold text-slate-700 dark:text-slate-200">{currentHat.name}</span>
              </div>
              <div className="flex items-center justify-between p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60">
                <span className="text-slate-500">Trang phục:</span>
                <span className="font-semibold text-slate-700 dark:text-slate-200">{currentOutfit.name}</span>
              </div>
              <div className="flex items-center justify-between p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60">
                <span className="text-slate-500">Giày:</span>
                <span className="font-semibold text-slate-700 dark:text-slate-200">{currentShoes.name}</span>
              </div>
            </div>
          </div>

          {/* Cột phải: Tabs và danh sách vật phẩm */}
          <div className="md:col-span-8 p-6 flex flex-col">
            {/* Tabs */}
            <div className="flex items-center gap-2 pb-4 border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
              {[
                { id: 'skins', label: '🐜 Loài Kiến', icon: '🐜' },
                { id: 'hats', label: '🎩 Mũ & Nón', icon: '🎩' },
                { id: 'outfits', label: '👕 Trang Phục', icon: '👕' },
                { id: 'shoes', label: '👟 Giày Dép', icon: '👟' },
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-4 py-2 rounded-2xl text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
                    activeTab === tab.id
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>

            {/* Danh sách thẻ items */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 overflow-y-auto max-h-[460px] pr-1">
              {items.map(item => {
                const isOwned = inventory.unlockedItems.includes(item.id);
                const isEquipped = inventory.equipped[categoryKey] === item.id;
                const canAfford = inventory.totalFoodMg >= item.cost;

                return (
                  <div
                    key={item.id}
                    className={`relative p-4 rounded-2xl border transition-all flex flex-col justify-between ${
                      isEquipped
                        ? 'border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/30 ring-2 ring-indigo-500/30'
                        : isOwned
                        ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700'
                        : 'border-slate-200/80 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-900/40 opacity-90'
                    }`}
                  >
                    <div>
                      {/* Tiêu đề thẻ & biểu tượng */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          {item.icon ? (
                            <span className="text-2xl">{item.icon}</span>
                          ) : (
                            <div
                              className="w-7 h-7 rounded-full shadow-inner border border-white/50"
                              style={{ backgroundColor: item.color }}
                            />
                          )}
                          <div>
                            <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                              {item.name}
                            </h4>
                            {item.badge && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                                {item.badge}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Giá hoặc trạng thái */}
                        {isOwned ? (
                          <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full">
                            ✓ Đã có
                          </span>
                        ) : (
                          <span className="text-xs font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-full flex items-center gap-1">
                            🌾 {item.cost} mg
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-2.5 line-clamp-2">
                        {item.desc}
                      </p>
                    </div>

                    {/* Nút hành động */}
                    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-end">
                      {isEquipped ? (
                        <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                          ● Đang sử dụng
                        </span>
                      ) : isOwned ? (
                        <button
                          onClick={() => handleEquip(categoryKey, item.id)}
                          className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all shadow-sm"
                        >
                          Trang bị
                        </button>
                      ) : (
                        <button
                          onClick={() => handleUnlock(item)}
                          disabled={!canAfford}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 ${
                            canAfford
                              ? 'bg-amber-500 hover:bg-amber-600 text-white shadow-sm'
                              : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed'
                          }`}
                        >
                          <span>Mở khóa ({item.cost} mg)</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
          <span>Mẹo: Tập trung càng lâu, thức ăn tha về càng nặng (lên tới 500 mg)!</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold transition-colors"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
