import React, { useMemo } from 'react';
import { BarChart3 } from 'lucide-react';
import PixelSprite from './PixelSprite';

function computeGearBonuses(profile, shopItems = []) {
  const gearFromProfile = profile?.gearBonuses;
  if (gearFromProfile && typeof gearFromProfile === 'object') {
    return {
      fishRateBonus: Number(gearFromProfile.fishRateBonus || 0),
      rareItemBonus: Number(gearFromProfile.rareItemBonus || 0),
      tierBoost: Number(gearFromProfile.tierBoost || 0),
      rodName: gearFromProfile.rodName || 'Cần trúc mộc',
      chairName: gearFromProfile.chairName || 'Ghế gỗ bờ sông'
    };
  }
  const equipped = profile?.equippedItems || {};
  const slots = ['rod', 'chair', 'accessory', 'decor', 'zone'];
  let fishRateBonus = 0;
  let rareItemBonus = 0;
  let tierBoost = 0;
  let rodName = 'Cần trúc mộc';
  let chairName = 'Ghế gỗ bờ sông';

  for (const slot of slots) {
    const item = shopItems.find((i) => i.id === equipped[slot] && i.category === slot);
    if (slot === 'rod' && item?.name) rodName = item.name;
    if (slot === 'chair' && item?.name) chairName = item.name;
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
    rodName,
    chairName
  };
}

function computeClientDropRates(minute = 1, userLevel = 1, gear = {}) {
  const m = Math.max(1, Math.floor(Number(minute) || 1));
  const timeFishBonus = Math.min(35, (m - 1) * 0.8);
  const timeGoldBonus = m >= 30 ? Math.min(3, (m - 29) * 0.1) : 0;
  const fishRate = Math.min(72, Number((25 + timeFishBonus + (gear.fishRateBonus || 0)).toFixed(1)));
  const goldRate = Math.min(18, Number((5 + timeGoldBonus + (gear.rareItemBonus || 0)).toFixed(1)));
  const remainingJunk = Math.max(10, 100 - fishRate - goldRate);
  const seaweedRate = Number((remainingJunk * (30 / 70)).toFixed(1));
  const bootRate = Number((remainingJunk * (20 / 70)).toFixed(1));
  const shirtRate = Number((100 - fishRate - goldRate - seaweedRate - bootRate).toFixed(1));
  const lv = Math.max(1, Math.min(12, Number(userLevel) || 1));
  const targetTier = Math.min(12, 1 + (m - 1) / 8 + (lv - 1) * 0.4 + (gear.tierBoost || 0));
  const highTierSharePercent = Math.min(98, Math.max(8, Math.round(((targetTier - 1) / 11) * 85 + 8)));

  return {
    minute: m,
    fishRate,
    goldRate,
    seaweedRate,
    bootRate,
    shirtRate,
    fishRateBonus: gear.fishRateBonus || 0,
    rareItemBonus: gear.rareItemBonus || 0,
    tierBoost: gear.tierBoost || 0,
    rodName: gear.rodName,
    chairName: gear.chairName,
    highTierSharePercent
  };
}

export default function FishingRatesCard({
  profile,
  catalog,
  activeSession,
  displayRemaining,
  selectedMinutes = 30
}) {
  const duration = activeSession?.durationSeconds || selectedMinutes * 60 || 1800;
  const shownSeconds = activeSession ? displayRemaining : duration;
  const currentMinute = activeSession
    ? Math.max(1, Math.floor((duration - shownSeconds) / 60) + 1)
    : 1;

  const gear = useMemo(() => computeGearBonuses(profile, catalog?.shop || []), [profile, catalog?.shop]);

  const dropRates = useMemo(() => {
    return computeClientDropRates(currentMinute, profile?.level || 1, gear);
  }, [currentMinute, profile?.level, gear]);

  const tempCatches = activeSession?.tempCatches || [];
  const hasGearBuff = (dropRates.fishRateBonus || 0) > 0 || (dropRates.rareItemBonus || 0) > 0 || (dropRates.tierBoost || 0) > 0;

  return (
    <div className="card ff-rates-card" data-testid="fishing-drop-rates">
      <div className="card-title" style={{ marginBottom: 8 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14.5 }}>
          <BarChart3 size={15} aria-hidden="true" style={{ color: 'var(--primary-ink)' }} />
          Tỉ lệ câu theo phút (Phút {dropRates.minute})
        </span>
        <span className="pill pill-personal" style={{ fontFamily: 'var(--font-mono)' }}>
          Cá: {dropRates.fishRate}%
        </span>
      </div>

      <div className="ff-drop-rate-row">
        <div className="ff-drop-rate-pill">
          <PixelSprite spriteKey="small_fish" size={16} alt="Cá ngẫu nhiên" />
          <span>Cá ngẫu nhiên</span>
          <strong style={{ fontFamily: 'var(--font-mono)' }}>{dropRates.fishRate}%</strong>
        </div>
        <div className="ff-drop-rate-pill">
          <PixelSprite spriteKey="seaweed" size={16} alt="Rong biển" />
          <span>Rong</span>
          <strong style={{ fontFamily: 'var(--font-mono)' }}>{dropRates.seaweedRate}%</strong>
        </div>
        <div className="ff-drop-rate-pill">
          <PixelSprite spriteKey="torn_boot" size={16} alt="Ủng lủng" />
          <span>Ủng</span>
          <strong style={{ fontFamily: 'var(--font-mono)' }}>{dropRates.bootRate}%</strong>
        </div>
        <div className="ff-drop-rate-pill">
          <PixelSprite spriteKey="ripped_shirt" size={16} alt="Áo rách" />
          <span>Áo</span>
          <strong style={{ fontFamily: 'var(--font-mono)' }}>{dropRates.shirtRate}%</strong>
        </div>
        <div className="ff-drop-rate-pill">
          <PixelSprite spriteKey="gold_necklace" size={16} alt="Dây chuyền vàng" />
          <span>Vàng</span>
          <strong style={{ fontFamily: 'var(--font-mono)' }}>{dropRates.goldRate}%</strong>
        </div>
      </div>

      <div className="muted" style={{ fontSize: 12, lineHeight: 1.45 }}>
        Mỗi phút chỉ câu được <strong>1 đồ ngẫu nhiên</strong> (chỉ ra 1 loài cá hoặc 1 vật phẩm).{' '}
        {hasGearBuff
          ? `Bộ ngư cụ (${gear.rodName}, ${gear.chairName} & mồi/bối cảnh) đang cộng +${dropRates.fishRateBonus}% cá, +${dropRates.rareItemBonus}% vàng và +${dropRates.tierBoost} bậc cá hiếm (ưu tiên cá hiếm: ~${dropRates.highTierSharePercent}%).`
          : `Mua cần câu, ghế, mồi dụ cá & đồ nghề ở Cửa hàng hoặc ngồi lâu hơn để tăng tỉ lệ ra cá & đồ hiếm (ưu tiên cá hiếm hiện tại: ~${dropRates.highTierSharePercent}%).`}
      </div>

      {tempCatches.length > 0 && (
        <div style={{ marginTop: 4 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)', marginBottom: 6 }}>
            Vừa câu trong phiên ({tempCatches.length})
          </div>
          <div className="ff-temp-catch-list">
            {[...tempCatches].reverse().slice(0, 6).map((c, idx) => (
              <div key={`${c.minute}-${idx}`} className="ff-temp-catch-chip">
                <PixelSprite spriteKey={c.itemKey} size={18} alt={c.itemName} />
                <span>
                  P{c.minute}: <strong>{c.itemName}</strong>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
