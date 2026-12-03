import React, { useEffect, useState } from 'react';
import { BookOpen, RefreshCw, X, Clock } from 'lucide-react';
import AntNestScene from './AntNestScene';

export default function FocusStandbyModal({
  activeTimer,
  countdownText,
  progress,
  totalPieces,
  foodMode,
  selectedMinutes = 25,
  inventoryState = null,
  word,
  wordIndex,
  totalWords,
  onNextWord,
  onOpenVocabManager,
  onClose
}) {
  const isFinished = !activeTimer || progress >= 1;
  const [secondsLeft, setSecondsLeft] = useState(30);

  // Tự động chuyển từ vựng sau 30s ở màn hình chờ (Ngẫu nhiên)
  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          if (onNextWord) onNextWord();
          return 30;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [onNextWord]);

  // Đóng nhanh bằng phím Escape
  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape' && onClose) onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleManualNext = () => {
    setSecondsLeft(30);
    if (onNextWord) onNextWord();
  };

  return (
    <div className="standby-backdrop" role="dialog" aria-modal="true" aria-label="Màn hình chờ Tập trung">
      <button
        type="button"
        className="modal-backdrop-btn"
        aria-label="Đóng màn hình chờ"
        onClick={onClose}
      />
      <div className="standby-panel">
        <div className="standby-top">
          <span className="pill" style={{ background: 'var(--primary-soft)', color: 'var(--primary-ink)' }}>
            Màn hình chờ Tập trung (Không treo sáng màn hình)
          </span>
          <button type="button" className="drawer-close-btn" onClick={onClose} aria-label="Đóng màn hình chờ">
            <X size={16} />
          </button>
        </div>

        {/* ── 1. TỪ VỰNG TIẾNG ANH Ở TRÊN ── */}
        {word && (
          <div className="vocab-flashcard" style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span className="muted" style={{ fontSize: 12, fontWeight: 700 }}>
                Từ vựng ngẫu nhiên ({totalWords} từ)
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: 999,
                    background: 'var(--bg-surface)',
                    color: 'var(--primary-ink)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 3
                  }}
                >
                  <Clock size={11} /> Đổi sau {secondsLeft}s
                </span>
                {word.pos && (
                  <span className="pill pill-info">{word.pos}</span>
                )}
              </div>
            </div>

            {/* Thanh đếm ngược 30s trực quan */}
            <div style={{ height: 3, background: 'var(--divider)', borderRadius: 99, overflow: 'hidden', marginBottom: 10 }}>
              <div
                style={{
                  height: '100%',
                  width: `${(secondsLeft / 30) * 100}%`,
                  background: 'var(--primary)',
                  transition: 'width 1s linear'
                }}
              />
            </div>

            <div className="vocab-word-row">
              <span className="vocab-word">{word.word}</span>
              {word.ipa && <span className="vocab-ipa">{word.ipa}</span>}
              {word.topic && (
                <span style={{ fontSize: 11, color: 'var(--muted)', marginLeft: 8 }}>
                  • {word.topic}
                </span>
              )}
            </div>
            <div className="vocab-meaning">{word.meaning}</div>
            {word.example && <div className="vocab-example">“{word.example}”</div>}

            <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={handleManualNext}>
                <RefreshCw size={14} /> Từ tiếp theo ({secondsLeft}s)
              </button>
              <button type="button" className="btn btn-secondary" onClick={onOpenVocabManager}>
                <BookOpen size={14} /> Sửa kho từ ({totalWords})
              </button>
            </div>
          </div>
        )}

        {/* ── 2. ĐỒNG HỒ ĐẾM NGƯỢC Ở DƯỚI ── */}
        <div className="standby-timer-box" style={{ marginBottom: 14 }}>
          <div className="muted" style={{ fontSize: 13 }}>{activeTimer?.label || 'Phiên tập trung'}</div>
          <div className="standby-clock">{countdownText}</div>
        </div>

        {/* ── 3. BẢN ĐỒ KIẾN THA MỒI VỀ TỔ ── */}
        <AntNestScene
          totalPieces={totalPieces}
          progress={progress}
          isRunning={!isFinished}
          isCompleted={isFinished}
          selectedMinutes={selectedMinutes}
          inventoryState={inventoryState}
          compact
        />
      </div>
    </div>
  );
}
