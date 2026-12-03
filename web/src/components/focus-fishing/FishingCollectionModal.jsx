import React, { useEffect, useMemo, useState } from 'react';
import { X, BookOpen, Award, History } from 'lucide-react';
import PixelSprite from './PixelSprite';

const RARITY_LABEL = {
  common: { text: 'Phổ thông', cls: 'pill-neutral' },
  uncommon: { text: 'Khá hiếm', cls: 'pill-personal' },
  rare: { text: 'Hiếm', cls: 'pill-info' },
  epic: { text: 'Sử thi', cls: 'pill-invoice' },
  legendary: { text: 'Huyền thoại', cls: 'pill-important' }
};

function formatTime(iso) {
  if (!iso) return 'Chưa có';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Chưa có';
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export default function FishingCollectionModal({
  open,
  onClose,
  collection,
  profile,
  catalog,
  ledger = []
}) {
  const [tab, setTab] = useState('fish');

  const entries = collection?.entries || [];
  const fishEntries = useMemo(() => entries.filter((e) => e.category === 'fish' && e.key.startsWith('fish_lv')), [entries]);
  const itemEntries = useMemo(() => entries.filter((e) => !e.key.startsWith('fish_lv')), [entries]);
  const achievements = catalog?.achievements || [];
  const unlockedMap = useMemo(() => {
    const map = new Map();
    for (const a of profile?.achievements || []) {
      map.set(a.id, a.unlockedAt);
    }
    return map;
  }, [profile]);

  useEffect(() => {
    if (!open) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose?.();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const pct = collection?.completionPercent ?? 0;

  return (
    <div className="modal-center-overlay" role="dialog" aria-modal="true" aria-label="Bộ sưu tập Focus Fishing">
      <button
        type="button"
        className="modal-backdrop-btn"
        aria-label="Đóng"
        onClick={onClose}
      />
      <div className="modal-card ff-modal-xl" data-testid="fishing-collection-modal">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <BookOpen size={19} style={{ color: 'var(--primary-ink)' }} />
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>Bộ sưu tập & Thành tích</h2>
              <div className="muted" style={{ fontSize: 12 }}>
                Hoàn thành {collection?.discoveredCount || 0}/{collection?.totalCount || 16} loài cá & vật phẩm ({pct}%)
              </div>
            </div>
          </div>
          <button type="button" className="circle-icon-btn" onClick={onClose} aria-label="Đóng">
            <X size={16} />
          </button>
        </div>

        {/* Completion Progress Bar */}
        <div className="ff-progress-track" style={{ marginBottom: 14 }}>
          <div className="ff-progress-fill" style={{ width: `${pct}%` }} />
        </div>

        {/* Sub-tabs */}
        <div className="ff-shop-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'fish'}
            className={`btn btn-sm ${tab === 'fish' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setTab('fish')}
          >
            Loài cá ({fishEntries.filter((e) => e.collected).length}/{fishEntries.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'items'}
            className={`btn btn-sm ${tab === 'items' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setTab('items')}
          >
            Vật phẩm ({itemEntries.filter((e) => e.collected).length}/{itemEntries.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'achievements'}
            className={`btn btn-sm ${tab === 'achievements' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setTab('achievements')}
          >
            <Award size={14} /> Thành tích ({unlockedMap.size}/{achievements.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'ledger'}
            className={`btn btn-sm ${tab === 'ledger' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setTab('ledger')}
          >
            <History size={14} /> Lịch sử FP ({ledger.length})
          </button>
        </div>

        {(tab === 'fish' || tab === 'items') && (
          <div className="ff-collection-grid">
            {(tab === 'fish' ? fishEntries : itemEntries).map((entry) => {
              const rarity = RARITY_LABEL[entry.rarity] || RARITY_LABEL.common;
              return (
                <div key={entry.key} className={`card-elevated ff-collection-card ${entry.collected ? 'is-collected' : ''}`}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div className="ff-sprite-box">
                      <PixelSprite
                        spriteKey={entry.key}
                        size={42}
                        alt={entry.name}
                        muted={!entry.collected}
                      />
                    </div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                        {entry.levelRequired > 1 ? `Cấp ${entry.levelRequired} · ` : ''}
                        {entry.name}
                      </div>
                      <div className="muted" style={{ fontSize: 11.5, marginTop: 2 }}>
                        {entry.description}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span className={`pill ${rarity.cls}`}>{rarity.text}</span>
                      <span className="pill pill-neutral" style={{ fontFamily: 'var(--font-mono)' }}>
                        SL: {entry.count}
                      </span>
                    </div>
                    <span className="muted" style={{ fontSize: 11 }}>
                      {entry.collected ? `Gần nhất: ${formatTime(entry.lastCaughtAt)}` : 'Chưa thu thập'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'achievements' && (
          <div className="ff-collection-grid">
            {achievements.map((ach) => {
              const unlockedAt = unlockedMap.get(ach.id);
              return (
                <div key={ach.id} className={`card-elevated ff-collection-card ${unlockedAt ? 'is-collected' : ''}`}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <strong style={{ fontSize: 13.5 }}>{ach.name}</strong>
                    <span className={`pill ${unlockedAt ? 'pill-personal' : 'pill-neutral'}`}>
                      {unlockedAt ? 'Đã đạt' : 'Chưa mở'}
                    </span>
                  </div>
                  <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>{ach.description}</div>
                  {unlockedAt && (
                    <div className="muted" style={{ fontSize: 11, marginTop: 6 }}>
                      Mở khóa lúc: {formatTime(unlockedAt)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {tab === 'ledger' && (
          <div className="bento-list">
            {ledger.length === 0 ? (
              <div className="empty-state-box">
                <span className="muted" style={{ fontSize: 13 }}>
                  Chưa có giao dịch Fishing Points nào. Hoàn thành phiên tập trung đã chọn để nhận +2 FP/phút!
                </span>
              </div>
            ) : (
              ledger.map((row) => (
                <div key={row.id} className="bento-row">
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 13.5 }}>{row.description}</div>
                    <div className="muted" style={{ fontSize: 11.5 }}>{formatTime(row.createdAt)}</div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontWeight: 700,
                        fontSize: 13.5,
                        color: row.delta >= 0 ? 'var(--success)' : 'var(--danger)'
                      }}
                    >
                      {row.delta >= 0 ? `+${row.delta}` : row.delta} FP
                    </div>
                    <div className="muted" style={{ fontSize: 11, fontFamily: 'var(--font-mono)' }}>
                      Số dư: {row.balanceAfter} FP
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
