import React, { useState } from 'react';
import { ChevronDown, Award, Compass, Flame } from 'lucide-react';
import PixelSprite from './PixelSprite';

export default function FishingProgress({ profile, activeSession, catalog }) {
  const [expanded, setExpanded] = useState(false);

  const level = profile?.level || 1;
  const levelKey = `fish_lv${level}`;
  const progressIntoLevel = profile?.progressIntoLevel ?? 0;
  const levelPct = level >= 12 ? 100 : Math.min(100, Math.round((progressIntoLevel / 10) * 100));

  const dailyMinutes = profile?.dailyValidMinutes || 0;
  const dailyGoal = profile?.dailyGoalMinutes || 50;
  const dailyPct = Math.min(100, Math.round((dailyMinutes / dailyGoal) * 100));

  const tempCatches = activeSession?.tempCatches || [];
  const dropTable = catalog?.minuteDropTable || [];

  return (
    <div className="card ff-progress-card" style={{ padding: 0, overflow: 'hidden' }}>
      <button
        type="button"
        className="ff-collapse-header"
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <PixelSprite spriteKey={levelKey} size={34} alt={profile?.levelName || 'Cá cấp hiện tại'} />
          <div style={{ textAlign: 'left', minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--text)' }}>
              Cấp {level}/12 · {profile?.levelName || 'Cá bảy màu / Cá lòng tong'}
            </div>
            <div className="muted" style={{ fontSize: 12 }}>
              {level >= 12
                ? 'Đã đạt cấp độ câu cá tối đa'
                : `${progressIntoLevel}/10 phút lên cấp tiếp theo · Tổng ${profile?.totalValidMinutes || 0} phút hợp lệ`}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
          <span className="pill pill-info" style={{ fontFamily: 'var(--font-mono)' }}>
            {levelPct}%
          </span>
          <ChevronDown
            size={17}
            style={{
              color: 'var(--muted)',
              transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: 'transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)'
            }}
          />
        </div>
      </button>

      {/* Always visible thin level bar */}
      <div className="ff-mini-xp-bar">
        <div className="ff-mini-xp-fill" style={{ width: `${levelPct}%` }} />
      </div>

      {expanded && (
        <div className="ff-collapse-body">
          {/* Stats Grid */}
          <div className="ff-progress-stats-grid">
            <div className="card-elevated ff-mini-stat">
              <div className="ff-mini-stat-label">
                <Flame size={13} /> Chuỗi liên tiếp
              </div>
              <div className="ff-mini-stat-val">
                {profile?.currentStreak || 0} phiên
                <span className="muted" style={{ fontSize: 11.5, fontWeight: 500, marginLeft: 6 }}>
                  (4 phiên: +30 FP)
                </span>
              </div>
            </div>

            <div className="card-elevated ff-mini-stat">
              <div className="ff-mini-stat-label">
                <Award size={13} /> Mục tiêu hôm nay
              </div>
              <div className="ff-mini-stat-val">
                {dailyMinutes}/{dailyGoal} phút ({dailyPct}%)
                <span className="muted" style={{ fontSize: 11.5, fontWeight: 500, marginLeft: 6 }}>
                  {profile?.dailyGoalClaimed ? 'Đã nhận +50 FP' : '+50 FP'}
                </span>
              </div>
            </div>

            <div className="card-elevated ff-mini-stat">
              <div className="ff-mini-stat-label">
                <Compass size={13} /> Khu vực nước biển
              </div>
              <div className="ff-mini-stat-val">
                {profile?.seaUnlocked ? 'Đã mở khóa (Cấp 7+)' : `Mở khóa ở Cấp 7 (${Math.max(0, 60 - (profile?.totalValidMinutes || 0))}p nữa)`}
              </div>
            </div>
          </div>

          {/* Current session temporary catch log */}
          <div>
            <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--muted)', marginBottom: 8 }}>
              Nhật ký câu cá phiên hiện tại ({tempCatches.length})
            </div>

            {tempCatches.length === 0 ? (
              <div className="empty-state-box" style={{ padding: '14px 12px' }}>
                <span className="muted" style={{ fontSize: 12.5 }}>
                  Mỗi phút tập trung hợp lệ sẽ câu được 1 vật phẩm ngẫu nhiên.
                </span>
              </div>
            ) : (
              <div className="ff-temp-catch-list">
                {[...tempCatches].reverse().map((c, idx) => (
                  <div key={`${c.minute}-${idx}`} className="ff-temp-catch-chip">
                    <PixelSprite spriteKey={c.itemKey} size={22} alt={c.itemName} />
                    <span>
                      Phút {c.minute}: <strong>{c.itemName}</strong>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Drop rates reference */}
          {dropTable.length > 0 && (
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)', marginBottom: 6 }}>
                Tỉ lệ câu mỗi phút hợp lệ
              </div>
              <div className="ff-drop-rate-row">
                {dropTable.map((item) => (
                  <div key={item.key} className="ff-drop-rate-pill">
                    <PixelSprite spriteKey={item.key} size={18} alt={item.name} />
                    <span>{item.name}</span>
                    <strong style={{ fontFamily: 'var(--font-mono)' }}>{item.weight}%</strong>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
