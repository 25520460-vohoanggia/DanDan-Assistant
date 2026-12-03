import React, { useState } from 'react';
import { BookOpen, ShoppingBag, Coins, RefreshCw, AlertCircle, History, Flame, Trash2 } from 'lucide-react';
import { useFocusFishing } from '../../hooks/useFocusFishing';
import PixelSprite from './PixelSprite';
import FishingScene from './FishingScene';
import FishingTimer from './FishingTimer';
import FishingRatesCard from './FishingRatesCard';
import FishingResultModal from './FishingResultModal';
import FishingShopModal from './FishingShopModal';
import FishingCollectionModal from './FishingCollectionModal';
import './focus-fishing.css';

export default function FocusFishingPage() {
  const {
    loading,
    error,
    busyAction,
    profile,
    activeSession,
    recentSessions,
    collection,
    ledger,
    catalog,
    displayRemaining,
    recentCatch,
    completionResult,
    setCompletionResult,
    reload,
    startSession,
    pauseSession,
    resumeSession,
    resetSession,
    clearHistory,
    completeSession,
    setCharacterGender,
    buyItem,
    equipItem
  } = useFocusFishing();

  const [hours, setHours] = useState(0);
  const [minutes, setMinutes] = useState(30);
  const [shopOpen, setShopOpen] = useState(false);
  const [collectionOpen, setCollectionOpen] = useState(false);

  if (loading && !profile) {
    return (
      <div className="card" style={{ padding: 28, textAlign: 'center' }} data-testid="focus-fishing-loading">
        <div style={{ fontWeight: 600 }}>Đang chuẩn bị bờ sông Focus Fishing...</div>
        <div className="muted" style={{ fontSize: 12.5, marginTop: 4 }}>
          Đang đồng bộ chuỗi ngày, Fishing Points và trạng thái phiên tập trung từ máy chủ.
        </div>
      </div>
    );
  }

  if (error && !profile) {
    return (
      <div className="card" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'flex-start' }}>
        <div className="alert alert-danger" role="alert" style={{ width: '100%' }}>
          <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{error}</span>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => reload()}>
          <RefreshCw size={14} /> Thử tải lại
        </button>
      </div>
    );
  }

  const gender = profile?.characterGender || 'female';
  const dailyStreak = profile?.dailyStreak ?? 0;
  const selectedMinutes = Math.min(360, Math.max(1, hours * 60 + minutes));

  return (
    <section className="ff-page" data-testid="focus-fishing-page" aria-label="Focus Fishing">
      {/* Top Status & Quick Access Strip */}
      <div className="card ff-topbar-card">
        <div className="ff-identity-group">
          <div className="ff-avatar-frame">
            <PixelSprite
              spriteKey={gender === 'male' ? 'char_male' : 'char_female'}
              size={38}
              alt={gender === 'male' ? 'Nhân vật nam' : 'Nhân vật nữ'}
              equippedItems={profile?.equippedItems}
            />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <strong style={{ fontSize: 15 }}>Focus Fishing</strong>
              <span className="pill pill-info">Cấp {profile?.level || 1}/12</span>
            </div>
            <div className="muted" style={{ fontSize: 12.5 }}>
              {profile?.levelName || 'Cá bảy màu / Cá lòng tong'} · {profile?.completedSessions || 0} phiên hoàn thành
            </div>
          </div>
        </div>

        <div className="ff-topbar-actions">
          {/* Male / Female character switch */}
          <div className="ff-gender-toggle" role="group" aria-label="Chọn nhân vật">
            <button
              type="button"
              className={`ff-gender-btn ${gender === 'female' ? 'active' : ''}`}
              disabled={busyAction}
              onClick={() => setCharacterGender('female')}
            >
              Nữ
            </button>
            <button
              type="button"
              className={`ff-gender-btn ${gender === 'male' ? 'active' : ''}`}
              disabled={busyAction}
              onClick={() => setCharacterGender('male')}
            >
              Nam
            </button>
          </div>

          {/* Daily Streak Pill */}
          <div
            className={`ff-streak-pill ${profile?.streakCheckedToday ? 'is-checked' : ''}`}
            data-testid="ff-daily-streak"
            title="Chuỗi ngày tập trung liên tiếp"
          >
            <Flame size={14} style={{ color: profile?.streakCheckedToday ? '#ea580c' : 'var(--muted)' }} />
            <span>Chuỗi: {dailyStreak} ngày</span>
          </div>

          {/* FP Balance */}
          <div className="ff-fp-pill" data-testid="ff-fp-balance" title="Fishing Points">
            <Coins size={14} style={{ color: 'var(--warning-strong)' }} />
            <span>{profile?.fpBalance ?? 0} FP</span>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            data-testid="ff-open-collection-btn"
            onClick={() => setCollectionOpen(true)}
          >
            <BookOpen size={14} />
            <span>Bộ sưu tập ({collection?.completionPercent ?? 0}%)</span>
          </button>

          <button
            type="button"
            className="btn btn-primary btn-sm"
            data-testid="ff-open-shop-btn"
            onClick={() => setShopOpen(true)}
          >
            <ShoppingBag size={14} />
            <span>Cửa hàng</span>
          </button>
        </div>
      </div>

      {/* Balanced 2-Column Workspace: Left (Scene + Timer at pos 2) | Right (History at pos 1 + Rates) */}
      <div className="ff-main-grid">
        <div className="ff-col-left">
          <div className="card ff-scene-card">
            <FishingScene
              profile={profile}
              activeSession={activeSession}
              recentCatch={recentCatch}
            />
          </div>

          {/* Position 2: Thiết lập thời gian tập trung */}
          <FishingTimer
            activeSession={activeSession}
            displayRemaining={displayRemaining}
            busyAction={busyAction}
            hours={hours}
            minutes={minutes}
            onChangeHours={setHours}
            onChangeMinutes={setMinutes}
            onStartFocus={(payload) => startSession(payload)}
            onPause={pauseSession}
            onResume={resumeSession}
            onReset={resetSession}
            onComplete={completeSession}
          />
        </div>

        <div className="ff-col-right">
          {/* Position 1: Lịch sử phiên hôm nay (tự reset khi qua ngày mới) */}
          <div className="card ff-history-card" data-testid="fishing-history-card">
            <div className="card-title" style={{ marginBottom: 8 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 14.5 }}>
                  <History size={15} style={{ color: 'var(--primary-ink)' }} />
                  Lịch sử phiên hôm nay
                </span>
                <span className="muted" style={{ fontSize: 11.5, fontWeight: 400 }}>
                  Tự làm mới khi qua ngày mới
                </span>
              </div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span className="pill pill-neutral" style={{ fontFamily: 'var(--font-mono)' }}>
                  {recentSessions.length}
                </span>
                {recentSessions.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    data-testid="ff-clear-history-btn"
                    disabled={busyAction}
                    onClick={clearHistory}
                    style={{ minHeight: 30, padding: '0 10px', fontSize: 12 }}
                  >
                    <Trash2 size={13} />
                    <span>Xóa lịch sử</span>
                  </button>
                )}
              </div>
            </div>

            {recentSessions.length === 0 ? (
              <div className="empty-state-box" style={{ flex: 1, justifyContent: 'center' }}>
                <span style={{ fontWeight: 600, fontSize: 13.5 }}>Chưa có phiên nào</span>
                <span className="muted" style={{ fontSize: 12.5 }}>
                  Chọn thời gian và bắt đầu phiên tập trung đầu tiên để tích lũy FP & cá.
                </span>
              </div>
            ) : (
              <div className="bento-list ff-history-scroll">
                {recentSessions.slice(0, 8).map((s) => (
                  <div key={s.id} className="bento-row">
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 600,
                          fontSize: 13.5,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        {s.label}
                      </div>
                      <div className="muted" style={{ fontSize: 11.5 }}>
                        {Math.round((s.durationSeconds || 1500) / 60)} phút ·{' '}
                        {s.status === 'cancelled'
                          ? 'Đã đặt lại'
                          : s.isInterrupted
                            ? 'Đã gián đoạn'
                            : 'Hợp lệ'}
                      </div>
                    </div>
                    <span
                      className={`pill ${s.fpAwarded > 0 ? 'pill-personal' : 'pill-neutral'}`}
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {s.fpAwarded > 0 ? `+${s.fpAwarded} FP` : '0 FP'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Tỉ lệ câu theo phút & nhật ký phiên */}
          <FishingRatesCard
            profile={profile}
            catalog={catalog}
            activeSession={activeSession}
            displayRemaining={displayRemaining}
            selectedMinutes={selectedMinutes}
          />
        </div>
      </div>

      {/* Result Modal */}
      <FishingResultModal
        summary={completionResult}
        profile={profile}
        onClose={() => setCompletionResult(null)}
      />

      {/* Shop Modal */}
      <FishingShopModal
        open={shopOpen}
        onClose={() => setShopOpen(false)}
        profile={profile}
        catalog={catalog}
        busyAction={busyAction}
        onBuy={buyItem}
        onEquip={equipItem}
      />

      {/* Collection & Achievements & FP Ledger Modal */}
      <FishingCollectionModal
        open={collectionOpen}
        onClose={() => setCollectionOpen(false)}
        collection={collection}
        profile={profile}
        catalog={catalog}
        ledger={ledger}
      />
    </section>
  );
}
