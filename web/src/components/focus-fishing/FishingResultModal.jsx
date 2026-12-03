import React, { useEffect } from 'react';
import { Award, CheckCircle2, AlertTriangle, X } from 'lucide-react';
import PixelSprite from './PixelSprite';

export default function FishingResultModal({
  summary,
  profile,
  onClose
}) {
  useEffect(() => {
    if (!summary) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose?.();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [summary, onClose]);

  if (!summary) return null;

  const isInterrupted = Boolean(summary.interrupted);
  const catches = Array.isArray(summary.catches) ? summary.catches : [];
  const fpBreakdown = Array.isArray(summary.fpBreakdown) ? summary.fpBreakdown : [];
  const unlocked = Array.isArray(summary.unlockedAchievements) ? summary.unlockedAchievements : [];

  return (
    <div className="modal-center-overlay" role="dialog" aria-modal="true" aria-label="Tổng kết phiên">
      <button
        type="button"
        className="modal-backdrop-btn"
        aria-label="Đóng tổng kết phiên"
        onClick={onClose}
      />
      <div className="modal-card ff-modal-wide" data-testid="fishing-result-modal">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {isInterrupted ? (
              <AlertTriangle size={20} style={{ color: 'var(--warning)' }} />
            ) : (
              <CheckCircle2 size={20} style={{ color: 'var(--success-fill)' }} />
            )}
            <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>
              {isInterrupted
                ? 'Phiên hoàn thành (Đã gián đoạn)'
                : `Hoàn thành phiên tập trung ${summary.focusMinutesAdded || 0} phút!`}
            </h2>
          </div>
          <button type="button" className="circle-icon-btn" onClick={onClose} aria-label="Đóng">
            <X size={16} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Top Summary Tiles */}
          <div className="ff-result-kpis">
            <div className="card-elevated">
              <div className="kpi-label">Thời gian hợp lệ</div>
              <div className="kpi-value" style={{ fontSize: 20 }}>
                +{summary.focusMinutesAdded || 0} phút
              </div>
            </div>
            <div className="card-elevated">
              <div className="kpi-label">Fishing Points nhận</div>
              <div className="kpi-value" style={{ fontSize: 20, color: isInterrupted ? 'var(--muted)' : 'var(--success)' }}>
                +{summary.fpAwarded || 0} FP
              </div>
            </div>
            <div className="card-elevated">
              <div className="kpi-label">Chuỗi theo ngày</div>
              <div className="kpi-value" style={{ fontSize: 20 }}>
                {profile?.dailyStreak || 0} ngày
              </div>
            </div>
          </div>

          {isInterrupted && (
            <div className="alert alert-warning">
              <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                Phiên này từng bị gián đoạn do rời trang nên không cộng FP, không tăng cấp độ và không lưu vật phẩm thưởng.
              </span>
            </div>
          )}

          {/* FP Breakdown */}
          {fpBreakdown.length > 0 && (
            <div className="card-elevated" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--muted)' }}>Chi tiết Fishing Points</div>
              {fpBreakdown.map((item) => (
                <div key={item.reason} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5 }}>
                  <span>{item.label}</span>
                  <strong style={{ color: 'var(--success)', fontFamily: 'var(--font-mono)' }}>+{item.amount} FP</strong>
                </div>
              ))}
            </div>
          )}

          {/* Level Up / Sea Unlock Notice */}
          {summary.leveledUp && (
            <div className="alert alert-success">
              <Award size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                Lên <strong>Cấp {summary.newLevel}: {profile?.levelName}</strong>!
                {summary.seaJustUnlocked && ' Đã mở khóa khu vực Vịnh San Hô Biển Xanh!'}
              </span>
            </div>
          )}

          {/* Unlocked Achievements */}
          {unlocked.length > 0 && (
            <div className="card-elevated" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Award size={14} /> Thành tích mới mở khóa
              </div>
              {unlocked.map((ach) => (
                <div key={ach.id} className="pill pill-info" style={{ alignSelf: 'flex-start' }}>
                  {ach.name}
                </div>
              ))}
            </div>
          )}

          {/* Caught Items */}
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>
              Vật phẩm & cá câu được trong phiên ({catches.length})
            </div>
            {catches.length === 0 ? (
              <div className="empty-state-box" style={{ padding: '14px 12px' }}>
                <span className="muted" style={{ fontSize: 12.5 }}>
                  Không có vật phẩm nào được lưu từ phiên này.
                </span>
              </div>
            ) : (
              <div className="ff-result-catches-grid">
                {catches.map((c, idx) => (
                  <div key={`${c.itemKey}-${idx}`} className="ff-catch-result-card">
                    <PixelSprite spriteKey={c.itemKey} size={32} alt={c.itemName} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 12.5, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {c.itemName}
                      </div>
                      <div className="muted" style={{ fontSize: 11 }}>
                        {c.rarity === 'legendary'
                          ? 'Huyền thoại'
                          : c.rarity === 'epic'
                            ? 'Sử thi'
                            : c.rarity === 'rare'
                              ? 'Hiếm'
                              : c.rarity === 'uncommon'
                                ? 'Khá hiếm'
                                : 'Phổ thông'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button type="button" className="btn btn-primary" onClick={onClose}>
            Xong · Tiếp tục chủ động thời gian
          </button>
        </div>
      </div>
    </div>
  );
}
