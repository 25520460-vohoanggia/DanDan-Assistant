import React, { useEffect, useState } from 'react';
import { Target, Play, Trash2, Zap, BookOpen, Monitor, Clock } from 'lucide-react';
import { api } from '../api';
import AntNestScene from './AntNestScene';
import FocusStandbyModal from './FocusStandbyModal';
import VocabularyManagerModal from './VocabularyManagerModal';
import { loadEnglishWords } from '../data/englishWords100';

/* ─── Quick-preset buttons ─── */
const PRESETS = [
  { label: '5 phút', h: 0, m: 5, s: 0 },
  { label: '15 phút', h: 0, m: 15, s: 0 },
  { label: '25 phút', h: 0, m: 25, s: 0 },
  { label: '45 phút', h: 0, m: 45, s: 0 },
  { label: '90 phút', h: 1, m: 30, s: 0 },
];

const FOOD_MODES = [
  { key: 'mix', emoji: '🍪', label: 'Bánh quy' },
  { key: 'seed', emoji: '🌾', label: 'Hạt giống' },
  { key: 'sugar', emoji: '🍬', label: 'Đường' },
  { key: 'salt', emoji: '🧂', label: 'Muối' },
];

function formatCountdown(remainingMs) {
  if (remainingMs <= 0) return '00:00:00';
  const s = Math.ceil(remainingMs / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return [h, m, ss].map((v) => String(v).padStart(2, '0')).join(':');
}

export default function FocusSection({ timers = [], onReload }) {
  // Duration state in hours, minutes, seconds (styled like Schedule time selector)
  const [hours, setHours] = useState(0);
  const [minutes, setMinutes] = useState(25);
  const [seconds, setSeconds] = useState(0);

  const [sessionLabel, setSessionLabel] = useState('Phiên tập trung');
  const [foodMode, setFoodMode] = useState('mix');
  const [creating, setCreating] = useState(false);
  const [standbyOpen, setStandbyOpen] = useState(false);
  const [vocabOpen, setVocabOpen] = useState(false);
  const [words, setWords] = useState([]);
  const [currentWord, setCurrentWord] = useState(null);
  const [tick, setTick] = useState(0);

  /* pick a random word on page-visibility change */
  useEffect(() => {
    setWords(loadEnglishWords());
  }, []);

  useEffect(() => {
    function onVisible() {
      if (document.visibilityState === 'visible' && words.length > 0) {
        setCurrentWord(words[Math.floor(Math.random() * words.length)]);
      }
    }
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [words]);

  /* countdown tick */
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const totalSeconds = hours * 3600 + minutes * 60 + seconds;

  async function createTimer() {
    if (totalSeconds < 10) return;
    setCreating(true);
    try {
      await api.createTimer({
        label: sessionLabel.trim() || 'Tập trung',
        durationSeconds: totalSeconds
      });
      await onReload();
    } catch (e) {
      console.error(e);
    } finally {
      setCreating(false);
    }
  }

  async function deleteTimer(id) {
    try {
      await api.deleteTimer(id);
      await onReload();
    } catch {}
  }

  function applyPreset(p) {
    setHours(p.h);
    setMinutes(p.m);
    setSeconds(p.s);
  }

  /* active timers sorted by remaining */
  const now = Date.now();
  const activeTimers = [...timers]
    .filter((t) => !t.completedAt)
    .sort((a, b) => new Date(a.targetTime) - new Date(b.targetTime));

  /* find the most-recent running timer for the ant scene */
  const topTimer = activeTimers[0];
  const topRemaining = topTimer ? Math.max(0, new Date(topTimer.targetTime) - now) / 1000 : 0;
  const topDuration = topTimer ? topTimer.durationSeconds : totalSeconds || 1500;
  const progress = topTimer ? 1 - topRemaining / topDuration : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* ── Cấu hình Phiên Tập trung ── */}
      <div className="card">
        <div className="card-title">
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Target size={18} color="var(--primary)" />
            Tập trung & Hành trình Kiến tha mồi
          </span>
          <span
            style={{
              fontSize: 11.5,
              fontWeight: 700,
              padding: '2px 8px',
              borderRadius: 999,
              background: 'rgba(56, 189, 248, 0.14)',
              color: 'var(--accent)'
            }}
          >
            Offline · Tự đồng bộ
          </span>
        </div>

        {/* Đồng hồ chọn thời gian tập trung - Thiết kế chuẩn ô nhập cân đối như bên Lịch hẹn */}
        <div style={{ marginBottom: 14 }}>
          <label style={{ fontSize: 13, fontWeight: 700, color: 'var(--muted)', display: 'block', marginBottom: 8 }}>
            <Clock size={14} style={{ display: 'inline', marginRight: 5, verticalAlign: 'middle' }} />
            Thời gian đếm ngược (Giờ : Phút : Giây)
          </label>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr auto 1fr', gap: 10, alignItems: 'center' }}>
            <div style={{ position: 'relative' }}>
              <input
                type="number"
                min="0"
                max="23"
                className="input"
                style={{ textAlign: 'center', fontSize: 18, fontWeight: 700, paddingRight: 42 }}
                value={String(hours).padStart(2, '0')}
                onChange={(e) => setHours(Math.min(23, Math.max(0, parseInt(e.target.value, 10) || 0)))}
              />
              <span style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', fontSize: 11, fontWeight: 700, color: 'var(--muted)', pointerEvents: 'none' }}>
                GIỜ
              </span>
            </div>

            <span style={{ fontWeight: 800, fontSize: 20, color: 'var(--muted)' }}>:</span>

            <div style={{ position: 'relative' }}>
              <input
                type="number"
                min="0"
                max="59"
                className="input"
                style={{ textAlign: 'center', fontSize: 18, fontWeight: 700, paddingRight: 45 }}
                value={String(minutes).padStart(2, '0')}
                onChange={(e) => setMinutes(Math.min(59, Math.max(0, parseInt(e.target.value, 10) || 0)))}
              />
              <span style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', fontSize: 11, fontWeight: 700, color: 'var(--muted)', pointerEvents: 'none' }}>
                PHÚT
              </span>
            </div>

            <span style={{ fontWeight: 800, fontSize: 20, color: 'var(--muted)' }}>:</span>

            <div style={{ position: 'relative' }}>
              <input
                type="number"
                min="0"
                max="59"
                className="input"
                style={{ textAlign: 'center', fontSize: 18, fontWeight: 700, paddingRight: 45 }}
                value={String(seconds).padStart(2, '0')}
                onChange={(e) => setSeconds(Math.min(59, Math.max(0, parseInt(e.target.value, 10) || 0)))}
              />
              <span style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', fontSize: 11, fontWeight: 700, color: 'var(--muted)', pointerEvents: 'none' }}>
                GIÂY
              </span>
            </div>
          </div>
        </div>

        {/* Quick presets (5p, 15p, 25p, 45p, 90p) */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
          {PRESETS.map((p) => {
            const isSelected = hours === p.h && minutes === p.m && seconds === p.s;
            return (
              <button
                key={p.label}
                type="button"
                className={`btn ${isSelected ? 'btn-primary' : 'btn-secondary'}`}
                style={{ fontSize: 12.5, padding: '5px 12px', borderRadius: 999 }}
                onClick={() => applyPreset(p)}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        {/* Label input */}
        <div style={{ marginBottom: 14 }}>
          <label style={{ fontSize: 13, fontWeight: 700, color: 'var(--muted)', display: 'block', marginBottom: 6 }}>
            Tên phiên tập trung
          </label>
          <input
            className="input"
            placeholder="Tên phiên (vd: Học từ vựng, Đọc sách, Viết báo cáo...)"
            value={sessionLabel}
            onChange={(e) => setSessionLabel(e.target.value)}
          />
        </div>

        {/* Food mode */}
        <div style={{ marginBottom: 16 }}>
          <label style={{ fontSize: 13, fontWeight: 700, color: 'var(--muted)', display: 'block', marginBottom: 8 }}>
            Loại thức ăn cõng trên lưng kiến
          </label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {FOOD_MODES.map((f) => {
              const active = foodMode === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  className={`btn ${active ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ borderRadius: 999, fontSize: 12.5, padding: '6px 14px' }}
                  onClick={() => setFoodMode(f.key)}
                >
                  <span style={{ marginRight: 4 }}>{f.emoji}</span> {f.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Action buttons */}
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={createTimer}
            disabled={creating || totalSeconds < 10}
            style={{ flex: 1, minWidth: 160 }}
          >
            {creating ? (
              <span className="spin">⏳</span>
            ) : (
              <>
                <Play size={15} style={{ marginRight: 4 }} />
                Bắt đầu tập trung ({formatCountdown(totalSeconds * 1000)})
              </>
            )}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setStandbyOpen(true)}
            style={{ padding: '9px 15px' }}
          >
            <Monitor size={15} style={{ marginRight: 5 }} />
            Màn hình chờ
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setVocabOpen(true)}
            style={{ padding: '9px 15px' }}
          >
            <BookOpen size={15} style={{ marginRight: 5 }} />
            Từ vựng (100 từ)
          </button>
        </div>
      </div>

      {/* ── Bản đồ Hành trình Kiến tha mồi về tổ (Tự vẽ 100% Vector) ── */}
      <div className="card" style={{ padding: '16px' }}>
        <AntNestScene
          progress={progress}
          remainingSeconds={Math.round(topRemaining)}
          totalSeconds={topDuration}
          foodMode={foodMode}
          isRunning={!!topTimer}
          isCompleted={topTimer ? topRemaining <= 0 : false}
        />
      </div>

      {/* ── Active timers list ── */}
      {activeTimers.length > 0 && (
        <div className="card">
          <div className="card-title">
            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Zap size={16} color="var(--primary)" />
              Phiên đang chạy ({activeTimers.length})
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {activeTimers.map((t) => {
              const rem = Math.max(0, new Date(t.targetTime) - now);
              const pct = Math.min(100, Math.round((1 - rem / (t.durationSeconds * 1000)) * 100));
              return (
                <div
                  key={t.id}
                  style={{
                    padding: '12px 14px',
                    borderRadius: 14,
                    background: 'var(--surface-2)',
                    border: '1px solid var(--border)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span style={{ fontWeight: 600, fontSize: 14, color: 'var(--text)' }}>{t.label}</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span
                        style={{
                          fontWeight: 700,
                          fontSize: 18,
                          fontVariantNumeric: 'tabular-nums',
                          color: 'var(--primary)'
                        }}
                      >
                        {formatCountdown(rem)}
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteTimer(t.id)}
                        style={{
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          color: '#ef4444',
                          padding: 4
                        }}
                        title="Xóa phiên tập trung này"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                  <div style={{ height: 6, background: 'rgba(124, 58, 237, 0.12)', borderRadius: 99, overflow: 'hidden' }}>
                    <div
                      style={{
                        height: '100%',
                        width: `${pct}%`,
                        background: 'linear-gradient(90deg, #7c3aed, #06b6d4)',
                        borderRadius: 99,
                        transition: 'width 1s linear'
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Standby Modal */}
      {standbyOpen && (
        <FocusStandbyModal
          activeTimer={topTimer}
          countdownText={formatCountdown(topRemaining * 1000)}
          progress={progress}
          totalPieces={24}
          foodMode={foodMode}
          word={currentWord}
          wordIndex={0}
          totalWords={words.length}
          onNextWord={() => {
            if (words.length > 0) {
              setCurrentWord(words[Math.floor(Math.random() * words.length)]);
            }
          }}
          onOpenVocabManager={() => {
            setStandbyOpen(false);
            setVocabOpen(true);
          }}
          onClose={() => setStandbyOpen(false)}
        />
      )}

      {/* Vocabulary Modal */}
      {vocabOpen && (
        <VocabularyManagerModal
          onClose={() => {
            setVocabOpen(false);
            setWords(loadEnglishWords());
          }}
        />
      )}
    </div>
  );
}
