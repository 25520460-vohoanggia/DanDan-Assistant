import React, { useState } from 'react';
import { 
  WARDROBE_CATALOG, 
  getAntInventory, 
  unlockItem, 
  equipItem 
} from '../data/antCustomData';
import { X, Check } from 'lucide-react';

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
    <div className="ant-wardrobe-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="ant-wardrobe-dialog" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="ant-wardrobe-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              background: 'linear-gradient(135deg, #f59e0b, #6366f1)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 20
            }}>
              👑
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <strong style={{ fontSize: 16 }}>Tủ Đồ & Phụ Kiện Kiến</strong>
                <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: 'rgba(245, 158, 11, 0.2)', color: '#d97706' }}>
                  Custom
                </span>
              </div>
              <p style={{ margin: 0, fontSize: 12, color: 'var(--muted)' }}>
                Dùng thức ăn tích lũy từ các phiên tập trung để đổi trang phục rực rỡ
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 12px',
              borderRadius: 999,
              background: 'rgba(245, 158, 11, 0.15)',
              border: '1px solid rgba(245, 158, 11, 0.3)'
            }}>
              <span>🌾</span>
              <span style={{ fontSize: 12, color: 'var(--muted)' }}>Thức ăn:</span>
              <strong style={{ fontSize: 13, color: '#d97706' }}>{inventory.totalFoodMg} mg</strong>
            </div>
            <button
              type="button"
              className="drawer-close-btn"
              onClick={onClose}
              aria-label="Đóng tủ đồ"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Thông báo Alert */}
        {alertMsg && (
          <div style={{
            padding: '8px 16px',
            fontSize: 12,
            fontWeight: 600,
            background: alertMsg.type === 'success' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
            color: alertMsg.type === 'success' ? '#059669' : '#dc2626',
            borderBottom: '1px solid var(--border)'
          }}>
            {alertMsg.text}
          </div>
        )}

        {/* Nội dung chính: 2 cột (Preview bên trái, Danh mục bên phải) */}
        <div className="ant-wardrobe-body">
          {/* Cột trái: Live Preview nhân vật kiến */}
          <div className="ant-wardrobe-preview">
            <div style={{ textAlign: 'center', width: '100%' }}>
              <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--muted)' }}>
                Tạo hình hiện tại
              </div>
              <div style={{ fontSize: 15, fontWeight: 800, marginTop: 2, color: 'var(--text)' }}>
                {currentSkin.name}
              </div>
            </div>

            {/* Khung vector mô phỏng chú kiến */}
            <div style={{
              margin: '20px 0',
              width: 170,
              height: 170,
              borderRadius: 24,
              background: 'radial-gradient(circle, rgba(124, 58, 237, 0.1) 0%, rgba(245, 158, 11, 0.08) 100%)',
              border: '1.5px solid var(--border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              position: 'relative',
              boxShadow: 'inset 0 2px 10px rgba(0,0,0,0.06)'
            }}>
              <svg viewBox="0 0 120 120" style={{ width: 130, height: 130 }}>
                {/* 6 chân */}
                <g stroke={currentShoes.id !== 'shoes_none' ? currentShoes.color : currentSkin.color} strokeWidth="3" strokeLinecap="round">
                  <path d="M 45 60 L 30 75 L 20 85" />
                  <path d="M 60 62 L 55 80 L 45 92" />
                  <path d="M 75 60 L 85 78 L 95 90" />
                  <path d="M 45 55 L 35 45 L 25 40" />
                  <path d="M 60 52 L 65 38 L 72 32" />
                  <path d="M 75 55 L 88 42 L 100 36" />
                </g>

                {/* Bụng kiến */}
                <ellipse cx="32" cy="58" rx="20" ry="14" fill={currentSkin.color} transform="rotate(-15 32 58)" />
                <ellipse cx="30" cy="57" rx="14" ry="10" fill={currentSkin.accentColor} opacity="0.4" transform="rotate(-15 30 57)" />

                {/* Ngực kiến */}
                <ellipse cx="58" cy="56" rx="13" ry="10" fill={currentSkin.color} />

                {/* Áo/Trang phục */}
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

                {/* Đầu kiến */}
                <ellipse cx="80" cy="54" rx="12" ry="11" fill={currentSkin.color} />
                <circle cx="84" cy="51" r="2.8" fill="#ffffff" />
                <circle cx="85" cy="50.5" r="1.2" fill="#0f172a" />

                {/* Râu kiến */}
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
            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 10px', borderRadius: 8, background: 'var(--surface)', border: '1px solid var(--border)' }}>
                <span className="muted">Mũ:</span>
                <strong style={{ color: 'var(--text)' }}>{currentHat.name}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 10px', borderRadius: 8, background: 'var(--surface)', border: '1px solid var(--border)' }}>
                <span className="muted">Trang phục:</span>
                <strong style={{ color: 'var(--text)' }}>{currentOutfit.name}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 10px', borderRadius: 8, background: 'var(--surface)', border: '1px solid var(--border)' }}>
                <span className="muted">Giày:</span>
                <strong style={{ color: 'var(--text)' }}>{currentShoes.name}</strong>
              </div>
            </div>
          </div>

          {/* Cột phải: Tabs và danh sách vật phẩm */}
          <div className="ant-wardrobe-content">
            {/* Tabs */}
            <div className="ant-wardrobe-tabs">
              {[
                { id: 'skins', label: '🐜 Loài Kiến' },
                { id: 'hats', label: '🎩 Mũ & Nón' },
                { id: 'outfits', label: '👕 Trang Phục' },
                { id: 'shoes', label: '👟 Giày Dép' },
              ].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`ant-wardrobe-tab-btn ${activeTab === tab.id ? 'active' : ''}`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Danh sách thẻ items */}
            <div className="ant-wardrobe-grid">
              {items.map(item => {
                const isOwned = inventory.unlockedItems.includes(item.id);
                const isEquipped = inventory.equipped[categoryKey] === item.id;
                const canAfford = inventory.totalFoodMg >= item.cost;

                return (
                  <div
                    key={item.id}
                    className={`ant-wardrobe-card ${isEquipped ? 'equipped' : ''}`}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          {item.icon ? (
                            <span style={{ fontSize: 22 }}>{item.icon}</span>
                          ) : (
                            <div
                              style={{
                                width: 24,
                                height: 24,
                                borderRadius: 999,
                                backgroundColor: item.color,
                                border: '2px solid rgba(255,255,255,0.6)'
                              }}
                            />
                          )}
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--text)' }}>
                              {item.name}
                            </div>
                            {item.badge && (
                              <span style={{ fontSize: 10, padding: '1px 6px', borderRadius: 999, background: 'rgba(124, 58, 237, 0.15)', color: 'var(--primary)' }}>
                                {item.badge}
                              </span>
                            )}
                          </div>
                        </div>

                        {isOwned ? (
                          <span style={{ fontSize: 11, fontWeight: 700, color: '#059669', background: 'rgba(16, 185, 129, 0.15)', padding: '2px 7px', borderRadius: 999 }}>
                            ✓ Đã có
                          </span>
                        ) : (
                          <span style={{ fontSize: 11, fontWeight: 700, color: '#d97706', background: 'rgba(245, 158, 11, 0.15)', padding: '2px 7px', borderRadius: 999 }}>
                            🌾 {item.cost} mg
                          </span>
                        )}
                      </div>

                      <p style={{ margin: '8px 0 0 0', fontSize: 11.5, color: 'var(--muted)', lineHeight: 1.4 }}>
                        {item.desc}
                      </p>
                    </div>

                    <div style={{ marginTop: 12, paddingTop: 8, borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end' }}>
                      {isEquipped ? (
                        <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: 4 }}>
                          <Check size={14} /> Đang sử dụng
                        </span>
                      ) : isOwned ? (
                        <button
                          type="button"
                          onClick={() => handleEquip(categoryKey, item.id)}
                          className="btn btn-primary"
                          style={{ fontSize: 11.5, padding: '4px 12px', borderRadius: 8 }}
                        >
                          Trang bị
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleUnlock(item)}
                          disabled={!canAfford}
                          className="btn btn-secondary"
                          style={{
                            fontSize: 11.5,
                            padding: '4px 12px',
                            borderRadius: 8,
                            opacity: canAfford ? 1 : 0.5,
                            cursor: canAfford ? 'pointer' : 'not-allowed',
                            color: canAfford ? '#d97706' : 'var(--muted)'
                          }}
                        >
                          Mở khóa ({item.cost} mg)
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
        <div className="ant-wardrobe-footer">
          <span>Mẹo: Tập trung càng lâu, thức ăn tha về càng nặng (lên tới 500 mg)!</span>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-secondary"
            style={{ padding: '5px 14px', fontSize: 12 }}
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
