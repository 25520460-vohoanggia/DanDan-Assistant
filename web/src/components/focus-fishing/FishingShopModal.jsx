import React, { useEffect, useMemo, useState } from 'react';
import { X, ShoppingBag, Check, Lock } from 'lucide-react';
import PixelSprite from './PixelSprite';

const SHOP_CATEGORIES = [
  { id: 'all', label: 'Tất cả' },
  { id: 'rod', label: 'Cần câu' },
  { id: 'chair', label: 'Ghế câu' },
  { id: 'outfit_male', label: 'Đồ Nam' },
  { id: 'outfit_female', label: 'Đồ Nữ' },
  { id: 'accessory', label: 'Phụ kiện' },
  { id: 'decor', label: 'Trang trí' },
  { id: 'zone', label: 'Khu vực' }
];

export default function FishingShopModal({
  open,
  onClose,
  profile,
  catalog,
  busyAction,
  onBuy,
  onEquip
}) {
  const [category, setCategory] = useState('all');

  const items = useMemo(() => {
    const all = catalog?.shop || [];
    if (category === 'all') return all;
    return all.filter((item) => item.category === category);
  }, [catalog, category]);

  useEffect(() => {
    if (!open) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose?.();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const ownedSet = new Set(profile?.ownedItemIds || []);
  const equipped = profile?.equippedItems || {};
  const fpBalance = profile?.fpBalance ?? 0;
  const userLevel = profile?.level ?? 1;

  return (
    <div className="modal-center-overlay" role="dialog" aria-modal="true" aria-label="Cửa hàng Focus Fishing">
      <button
        type="button"
        className="modal-backdrop-btn"
        aria-label="Đóng"
        onClick={onClose}
      />
      <div className="modal-card ff-modal-xl" data-testid="fishing-shop-modal">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ShoppingBag size={19} style={{ color: 'var(--primary-ink)' }} />
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>Cửa hàng Focus Fishing</h2>
              <div className="muted" style={{ fontSize: 12 }}>
                Trang bị cần câu, ghế, trang phục, vật trang trí và mở khóa vùng nước mới
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="pill pill-info" style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5 }}>
              {fpBalance} FP
            </span>
            <button type="button" className="circle-icon-btn" onClick={onClose} aria-label="Đóng">
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Category Filter */}
        <div className="ff-shop-tabs" role="tablist" aria-label="Danh mục cửa hàng">
          {SHOP_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={category === cat.id}
              className={`btn btn-sm ${category === cat.id ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setCategory(cat.id)}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Shop Grid */}
        <div className="ff-shop-grid">
          {items.map((item) => {
            const isOwned = ownedSet.has(item.id);
            const isEquipped = equipped[item.category] === item.id;
            const levelLocked = item.minLevel && userLevel < item.minLevel && !isOwned;
            const canAfford = fpBalance >= item.price;

            return (
              <div key={item.id} className={`card-elevated ff-shop-card ${isEquipped ? 'is-equipped' : ''}`}>
                <div className="ff-shop-item-head">
                  <div className="ff-sprite-box">
                    <PixelSprite spriteKey={item.id} size={44} alt={item.name} />
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: 13.5, color: 'var(--text)' }}>{item.name}</div>
                    <div className="muted" style={{ fontSize: 11.5, marginTop: 2 }}>
                      {item.description}
                    </div>
                    {item.bonus && (item.bonus.fishRateBonus > 0 || item.bonus.rareItemBonus > 0 || item.bonus.tierBoost > 0) && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                        {item.bonus.fishRateBonus > 0 && (
                          <span className="pill pill-personal" style={{ fontSize: 10.5, padding: '1px 7px' }}>
                            +{item.bonus.fishRateBonus}% cá
                          </span>
                        )}
                        {item.bonus.rareItemBonus > 0 && (
                          <span className="pill pill-info" style={{ fontSize: 10.5, padding: '1px 7px' }}>
                            +{item.bonus.rareItemBonus}% đồ hiếm
                          </span>
                        )}
                        {item.bonus.tierBoost > 0 && (
                          <span className="pill pill-invoice" style={{ fontSize: 10.5, padding: '1px 7px' }}>
                            +{item.bonus.tierBoost} bậc cá hiếm
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="ff-shop-item-foot">
                  <span
                    className={`pill ${isOwned ? 'pill-personal' : 'pill-neutral'}`}
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {isOwned
                      ? isEquipped
                        ? 'Đang trang bị'
                        : 'Đã sở hữu'
                      : `${item.price} FP`}
                  </span>

                  {isEquipped ? (
                    <span className="pill pill-info">
                      <Check size={12} /> Đang dùng
                    </span>
                  ) : isOwned ? (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={busyAction}
                      onClick={() => onEquip(item.id)}
                    >
                      Trang bị
                    </button>
                  ) : levelLocked ? (
                    <span className="pill pill-neutral">
                      <Lock size={12} /> Mở ở Cấp {item.minLevel}
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={busyAction || !canAfford}
                      onClick={() => onBuy(item.id)}
                    >
                      {canAfford ? `Mua (${item.price} FP)` : `Thiếu ${item.price - fpBalance} FP`}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
