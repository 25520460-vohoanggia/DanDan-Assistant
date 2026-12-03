import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  BookText,
  ShoppingBag,
  Coins,
  RefreshCw,
  AlertCircle,
  History,
  Flame,
  Trash2,
  Maximize2,
  Minimize2,
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  Volume2,
  VolumeX,
  Shuffle,
  EyeOff
} from 'lucide-react';
import { useFocusFishing } from '../../hooks/useFocusFishing';
import { speakVocabularyWord, useFishingVocab } from '../../hooks/useFishingVocab';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useSound } from '../SoundProvider';
import PixelSprite from './PixelSprite';
import FishingScene from './FishingScene';
import FishingTimer, { DURATION_PRESETS, formatClock } from './FishingTimer';
import FishingRatesCard from './FishingRatesCard';
import FishingResultModal from './FishingResultModal';
import FishingShopModal from './FishingShopModal';
import FishingCollectionModal from './FishingCollectionModal';
import FishingVocabModal from './FishingVocabModal';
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

  const { user } = useWorkspace();
  const { enabled: soundEnabled, toggleSound } = useSound();
  const {
    vocabList,
    resolvingWord,
    addWord,
    removeWord,
    resetDefaultDeck,
    pickRandomWord
  } = useFishingVocab(user?.id);

  const [hours, setHours] = useState(0);
  const [minutes, setMinutes] = useState(30);
  const [shopOpen, setShopOpen] = useState(false);
  const [collectionOpen, setCollectionOpen] = useState(false);
  const [vocabOpen, setVocabOpen] = useState(false);
  const [currentVocab, setCurrentVocab] = useState(null);
  const [vocabSecondsLeft, setVocabSecondsLeft] = useState(45);
  const [vocabVisible, setVocabVisible] = useState(true);

  const stageRef = useRef(null);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [isPseudoFullscreen, setIsPseudoFullscreen] = useState(false);
  const isFullscreen = isNativeFullscreen || isPseudoFullscreen;

  const enterFullscreen = useCallback(async () => {
    const el = stageRef.current;
    if (!el) return;
    try {
      if (el.requestFullscreen) {
        await el.requestFullscreen();
        return;
      }
      if (el.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen();
        return;
      }
    } catch {
      // Fallback to CSS full-viewport overlay if browser blocks native fullscreen
    }
    setIsPseudoFullscreen(true);
  }, []);

  const exitFullscreen = useCallback(async () => {
    setIsPseudoFullscreen(false);
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      } else if (document.webkitFullscreenElement && document.webkitExitFullscreen) {
        await document.webkitExitFullscreen();
      }
    } catch {
      // Ignore if already exited
    }
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (isFullscreen) {
      exitFullscreen();
    } else {
      enterFullscreen();
    }
  }, [enterFullscreen, exitFullscreen, isFullscreen]);

  useEffect(() => {
    function syncFullscreenState() {
      const activeEl = document.fullscreenElement || document.webkitFullscreenElement || null;
      const insideStage = Boolean(activeEl && stageRef.current && activeEl === stageRef.current);
      setIsNativeFullscreen(insideStage);
      if (!insideStage && !activeEl) {
        setIsNativeFullscreen(false);
      }
    }
    document.addEventListener('fullscreenchange', syncFullscreenState);
    document.addEventListener('webkitfullscreenchange', syncFullscreenState);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreenState);
      document.removeEventListener('webkitfullscreenchange', syncFullscreenState);
    };
  }, []);

  useEffect(() => {
    function onKeyDown(e) {
      if (shopOpen || collectionOpen || vocabOpen || completionResult) return;
      if (e.key === 'Escape' && isPseudoFullscreen) {
        exitFullscreen();
        return;
      }
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) {
        return;
      }
      if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        toggleFullscreen();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [collectionOpen, completionResult, exitFullscreen, isPseudoFullscreen, shopOpen, toggleFullscreen, vocabOpen]);

  // Rotate a random vocabulary word every 45 seconds while fullscreen standby mode is active
  const nextVocabWord = useCallback(() => {
    setCurrentVocab((prev) => pickRandomWord(prev?.id || null));
    setVocabSecondsLeft(45);
  }, [pickRandomWord]);

  useEffect(() => {
    if (!isFullscreen) return undefined;
    setVocabVisible(true);
    setCurrentVocab((prev) => pickRandomWord(prev?.id || null));
    setVocabSecondsLeft(45);

    const id = setInterval(() => {
      setVocabSecondsLeft((prevSec) => {
        if (prevSec <= 1) {
          setCurrentVocab((curr) => pickRandomWord(curr?.id || null));
          return 45;
        }
        return prevSec - 1;
      });
    }, 1000);

    return () => clearInterval(id);
  }, [isFullscreen, pickRandomWord]);

  useEffect(() => {
    if (!isFullscreen) return;
    if (vocabList.length === 0) {
      setCurrentVocab(null);
      return;
    }
    if (!currentVocab || !vocabList.some((w) => w.id === currentVocab.id)) {
      setCurrentVocab(pickRandomWord(null));
      setVocabSecondsLeft(45);
    }
  }, [currentVocab, isFullscreen, pickRandomWord, vocabList]);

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

  const isRunning = activeSession?.status === 'running';
  const isPaused = activeSession?.status === 'paused';
  const durationSeconds = activeSession?.durationSeconds || selectedMinutes * 60;
  const shownSeconds = activeSession ? displayRemaining : durationSeconds;
  const sessionPct = activeSession
    ? Math.min(100, Math.max(0, Math.round(((durationSeconds - shownSeconds) / durationSeconds) * 100)))
    : 0;
  const readyToComplete = Boolean(activeSession && shownSeconds <= 0);
  const currentMinute = activeSession
    ? Math.max(1, Math.floor((durationSeconds - shownSeconds) / 60) + 1)
    : 1;
  const tempCatchesCount = activeSession?.tempCatches?.length || 0;

  const fullscreenHud = (
    <div className="ff-fs-hud" data-testid="ff-fullscreen-hud">
      <div className="ff-fs-hud-main">
        <div className="ff-fs-clock-group">
          <div className="ff-fs-clock" data-testid="ff-fullscreen-clock">
            {formatClock(shownSeconds)}
          </div>
          <div className="ff-fs-meta">
            <div className="ff-fs-label">
              {activeSession ? activeSession.label || 'Phiên tập trung' : 'Chế độ treo web toàn màn hình'}
            </div>
            <div className="ff-fs-sub">
              {!activeSession
                ? `Sẵn sàng ${selectedMinutes} phút · Chuyển tab vẫn tiếp tục câu`
                : isPaused
                  ? `Đang tạm dừng · Phút ${currentMinute} · Đã câu ${tempCatchesCount} lần`
                  : `Phút ${currentMinute} · ${sessionPct}% · Đã câu ${tempCatchesCount} lần`}
            </div>
          </div>
        </div>

        <div className="ff-fs-actions">
          {!activeSession && (
            <>
              <div className="ff-fs-presets" role="group" aria-label="Chọn nhanh thời gian">
                {DURATION_PRESETS.filter((p) => p.h * 60 + p.m >= 15).map((p) => {
                  const selected = hours === p.h && minutes === p.m;
                  return (
                    <button
                      key={p.label}
                      type="button"
                      className={`ff-fs-chip ${selected ? 'active' : ''}`}
                      onClick={() => {
                        setHours(p.h);
                        setMinutes(p.m);
                      }}
                    >
                      {p.h > 0 ? `${p.h}h` : `${p.m}p`}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                data-testid="ff-fs-start-btn"
                disabled={busyAction}
                onClick={() => startSession({ hours, minutes })}
              >
                <Play size={14} />
                <span>Bắt đầu ({selectedMinutes}p)</span>
              </button>
            </>
          )}

          {activeSession && isRunning && !readyToComplete && (
            <>
              <button
                type="button"
                className="ff-fs-btn"
                disabled={busyAction}
                onClick={pauseSession}
              >
                <Pause size={14} />
                <span>Tạm dừng</span>
              </button>
              <button
                type="button"
                className="ff-fs-btn ff-fs-btn-danger"
                disabled={busyAction}
                onClick={resetSession}
              >
                <RotateCcw size={14} />
                <span>Đặt lại</span>
              </button>
            </>
          )}

          {activeSession && isPaused && !readyToComplete && (
            <>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={busyAction}
                onClick={resumeSession}
              >
                <Play size={14} />
                <span>Tiếp tục</span>
              </button>
              <button
                type="button"
                className="ff-fs-btn ff-fs-btn-danger"
                disabled={busyAction}
                onClick={resetSession}
              >
                <RotateCcw size={14} />
                <span>Đặt lại</span>
              </button>
            </>
          )}

          {activeSession && readyToComplete && (
            <button
              type="button"
              className="btn btn-success btn-sm"
              disabled={busyAction}
              onClick={() => completeSession(activeSession.id)}
            >
              <CheckCircle2 size={14} />
              <span>Hoàn thành phiên</span>
            </button>
          )}

          <button
            type="button"
            className="ff-fs-icon-btn"
            onClick={toggleSound}
            title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
          >
            {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
          </button>

          <button
            type="button"
            className="ff-fs-btn"
            data-testid="ff-fs-exit-btn"
            onClick={exitFullscreen}
            title="Thoát toàn màn hình (Esc)"
          >
            <Minimize2 size={14} />
            <span>Thoát</span>
          </button>
        </div>
      </div>

      <div className="ff-fs-progress-track" aria-hidden="true">
        <div className="ff-fs-progress-fill" style={{ width: `${sessionPct}%` }} />
      </div>
    </div>
  );

  const fullscreenVocabCard = vocabVisible ? (
    <div className="ff-fs-vocab-card" data-testid="ff-fullscreen-vocab-card" role="region" aria-label="Từ vựng ngẫu nhiên">
      <div className="ff-fs-vocab-top">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', minWidth: 0 }}>
          <span className="ff-fs-vocab-topic">
            {currentVocab ? currentVocab.topic : 'Kho từ vựng'}
          </span>
          {currentVocab && (
            <span className="ff-fs-vocab-timer" data-testid="ff-fs-vocab-timer" title="Tự đổi từ mỗi 45 giây">
              {vocabSecondsLeft}s
            </span>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          {currentVocab && (
            <>
              <button
                type="button"
                className="ff-fs-icon-btn"
                onClick={() => speakVocabularyWord(currentVocab.word)}
                title={`Phát âm "${currentVocab.word}"`}
                aria-label={`Phát âm ${currentVocab.word}`}
              >
                <Volume2 size={13} />
              </button>
              <button
                type="button"
                className="ff-fs-icon-btn"
                data-testid="ff-fs-vocab-next-btn"
                onClick={nextVocabWord}
                title="Đổi từ ngẫu nhiên khác"
                aria-label="Đổi từ khác"
              >
                <Shuffle size={13} />
              </button>
            </>
          )}
          <button
            type="button"
            className="ff-fs-btn"
            style={{ minHeight: 26, padding: '0 9px', fontSize: 11 }}
            onClick={() => setVocabOpen(true)}
            title="Thêm / bớt từ vựng"
          >
            <BookText size={12} />
            <span>Từ vựng ({vocabList.length})</span>
          </button>
          <button
            type="button"
            className="ff-fs-icon-btn"
            onClick={() => setVocabVisible(false)}
            title="Thu gọn thẻ từ vựng"
            aria-label="Thu gọn thẻ từ vựng"
          >
            <EyeOff size={13} />
          </button>
        </div>
      </div>

      {currentVocab ? (
        <div className="ff-fs-vocab-body">
          <div className="ff-fs-vocab-word-row">
            <strong className="ff-fs-vocab-word" data-testid="ff-fs-vocab-word">
              {currentVocab.word}
            </strong>
            {currentVocab.pos && <span className="ff-fs-vocab-pos">({currentVocab.pos})</span>}
            {currentVocab.phonetic && <span className="ff-fs-vocab-phonetic">{currentVocab.phonetic}</span>}
          </div>
          <div className="ff-fs-vocab-meaning" data-testid="ff-fs-vocab-meaning">
            {currentVocab.meaning}
          </div>
          {currentVocab.example && (
            <div className="ff-fs-vocab-example">“{currentVocab.example}”</div>
          )}
        </div>
      ) : (
        <div className="ff-fs-vocab-body">
          <div className="ff-fs-vocab-meaning">Danh sách từ vựng đang trống</div>
          <div className="ff-fs-vocab-example">
            Bấm nút “Từ vựng” ở góc trên để thêm từ mới hoặc khôi phục 100 từ mặc định.
          </div>
        </div>
      )}
    </div>
  ) : (
    <button
      type="button"
      className="ff-fs-vocab-pill-restore"
      onClick={() => setVocabVisible(true)}
      title="Hiện thẻ từ vựng (đổi mỗi 45s)"
    >
      <BookText size={13} />
      <span>Hiện từ vựng ({vocabSecondsLeft}s)</span>
    </button>
  );

  const fullscreenOverlay = (
    <>
      {fullscreenVocabCard}
      {fullscreenHud}
    </>
  );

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
            data-testid="ff-open-vocab-btn"
            onClick={() => setVocabOpen(true)}
            title="Quản lý danh sách từ vựng xuất hiện khi treo toàn màn hình"
          >
            <BookText size={14} />
            <span>Từ vựng ({vocabList.length})</span>
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            data-testid="ff-fullscreen-btn"
            onClick={toggleFullscreen}
            title="Mở toàn màn hình để treo web câu cá (F)"
          >
            <Maximize2 size={14} />
            <span>Toàn màn hình</span>
          </button>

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
          <div
            ref={stageRef}
            className={`card ff-scene-card ${isFullscreen ? 'is-fullscreen' : ''} ${
              isPseudoFullscreen ? 'is-pseudo-fullscreen' : ''
            }`}
          >
            <FishingScene
              profile={profile}
              activeSession={activeSession}
              recentCatch={recentCatch}
              isFullscreen={isFullscreen}
              onToggleFullscreen={toggleFullscreen}
              fullscreenControls={fullscreenOverlay}
            />

            {/* Modals stay inside fullscreen stage so completion & vocab editing work seamlessly while hanging */}
            <FishingResultModal
              summary={completionResult}
              profile={profile}
              onClose={() => setCompletionResult(null)}
            />

            <FishingVocabModal
              open={vocabOpen}
              onClose={() => setVocabOpen(false)}
              vocabList={vocabList}
              resolvingWord={resolvingWord}
              onAddWord={addWord}
              onRemoveWord={removeWord}
              onResetDefault={resetDefaultDeck}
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
