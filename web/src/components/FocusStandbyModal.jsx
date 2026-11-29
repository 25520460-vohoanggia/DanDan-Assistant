import React from 'react';
import { BookOpen, RefreshCw, X, Sparkles } from 'lucide-react';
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

  return (
    <div className="standby-backdrop" role="dialog" aria-modal="true" aria-label="Màn hình chờ Tập trung">
      <div className="standby-panel">
        <div className="standby-top">
          <span className="pill" style={{ background: 'var(--primary-soft)', color: 'var(--primary-ink)' }}>
            <Sparkles size={12} /> Màn hình chờ Tập trung (Không treo sáng màn hình)
          </span>
          <button type="button" className="drawer-close-btn" onClick={onClose} aria-label="Đóng màn hình chờ">
            <X size={16} />
          </button>
        </div>

        <div className="standby-timer-box">
          <div className="muted" style={{ fontSize: 13 }}>{activeTimer?.label || 'Phiên tập trung'}</div>
          <div className="standby-clock">{countdownText}</div>
        </div>

        <AntNestScene
          totalPieces={totalPieces}
          progress={progress}
          isRunning={!isFinished}
          isCompleted={isFinished}
          selectedMinutes={selectedMinutes}
          inventoryState={inventoryState}
          compact
        />

        {word && (
          <div className="vocab-flashcard">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span className="muted" style={{ fontSize: 12, fontWeight: 700 }}>
                TỪ VỰNG KHI MỞ MÀN HÌNH ({wordIndex + 1}/{totalWords})
              </span>
              {word.pos && (
                <span className="pill pill-info">{word.pos}</span>
              )}
            </div>
            <div className="vocab-word-row">
              <span className="vocab-word">{word.word}</span>
              {word.ipa && <span className="vocab-ipa">{word.ipa}</span>}
            </div>
            <div className="vocab-meaning">{word.meaning}</div>
            {word.example && <div className="vocab-example">“{word.example}”</div>}

            <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={onNextWord}>
                <RefreshCw size={14} /> Từ tiếp theo
              </button>
              <button type="button" className="btn btn-secondary" onClick={onOpenVocabManager}>
                <BookOpen size={14} /> Sửa kho từ ({totalWords})
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
