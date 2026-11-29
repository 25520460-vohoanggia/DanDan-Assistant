import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Target, Play, Square, Trash2, Zap, BookOpen, Monitor } from 'lucide-react';
import { api } from '../api';
import AntNestScene from './AntNestScene';
import FocusStandbyModal from './FocusStandbyModal';
import VocabularyManagerModal from './VocabularyManagerModal';
import { loadEnglishWords } from '../data/englishWords100';

/* ─── Drum Wheel helpers ─── */
function DrumCol({ max, value, onChange, label }) {
  const ref = useRef(null);
  const items = Array.from({ length: max }, (_, i) => i);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ITEM_H = 56;
    el.scrollTop = value * ITEM_H;
  }, [value]);

  function onScroll() {
    const el = ref.current;
    if (!el) return;
    const ITEM_H = 56;
    const idx = Math.round(el.scrollTop / ITEM_H);
    if (idx !== value) onChange(Math.min(max - 1, Math.max(0, idx)));
  }

  return (
    <div className="drum-col">
      <span className="drum-label">{label}</span>
      <div className="drum-viewport">
        <div className="drum-highlight" />
        <div className="drum-scroll" ref={ref} onScroll={onScroll}>
          {items.map(i => (
            <div
              key={i}
              className={`drum-item${i === value ? ' active' : ''}`}
              onClick={() => { onChange(i); ref.current.scrollTop = i * 56; }}
            >
              {String(i).padStart(2, '0')}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function DrumPicker({ hours, minutes, seconds, onChange }) {
  return (
    <div className="focus-drum-row">
      <DrumCol max={24} value={hours} onChange={v => onChange({ hours: v, minutes, seconds })} label="GIỜ" />
      <span className="drum-sep">:</span>
      <DrumCol max={60} value={minutes} onChange={v => onChange({ hours, minutes: v, seconds })} label="PHÚT" />
      <span className="drum-sep">:</span>
      <DrumCol max={60} value={seconds} onChange={v => onChange({ hours, minutes, seconds: v })} label="GIÂY" />
    </div>
  );
}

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

function formatDur(secs) {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (h > 0) return `${h}g ${m}p ${s}s`;
  if (m > 0) return `${m}p ${s}s`;
  return `${s}s`;
}

function formatCountdown(remainingMs) {
  if (remainingMs <= 0) return '00:00:00';
  const s = Math.ceil(remainingMs / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return [h, m, ss].map(v => String(v).padStart(2, '0')).join(':');
}

export default function FocusSection({ timers = [], onReload }) {
  const [drum, setDrum] = useState({ hours: 0, minutes: 25, seconds: 0 });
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
    const id = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const totalSeconds = drum.hours * 3600 + drum.minutes * 60 + drum.seconds;

  async function createTimer() {
    if (totalSeconds < 10) return;
    setCreating(true);
    try {
      await api.createTimer({ label: sessionLabel.trim() || 'Tập trung', durationSeconds: totalSeconds });
      await onReload();
    } catch (e) {
      console.error(e);
    } finally {
      setCreating(false);
    }
  }

  async function deleteTimer(id) {
    try { await api.deleteTimer(id); await onReload(); } catch {}
  }

  function applyPreset(p) {
    setDrum({ hours: p.h, minutes: p.m, seconds: p.s });
  }

  /* active timers sorted by remaining */
  const now = Date.now();
  const activeTimers = [...timers]
    .filter(t => !t.completedAt)
    .sort((a, b) => new Date(a.targetTime) - new Date(b.targetTime));
  const doneTimers = timers.filter(t => t.completedAt);

  /* find the most-recent running timer for the ant scene */
  const topTimer = activeTimers[0];
  const topRemaining = topTimer ? Math.max(0, new Date(topTimer.targetTime) - now) / 1000 : 0;
  const topDuration = topTimer ? topTimer.durationSeconds : totalSeconds || 1500;
  const progress = topTimer ? 1 - topRemaining / topDuration : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* ── Header ── */}
      <div className="glass-card" style={{ padding: '20px 24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
          <Target size={22} color="var(--primary-ink)" />
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: 'var(--text)' }}>
            Tập trung & Mini Game Tổ Kiến
          </h2>
          <span className="pill pill-info" style={{ marginLeft: 'auto', fontSize: 12 }}>
            Offline · Tự đồng bộ
          </span>
        </div>

        {/* Drum picker */}
        <DrumPicker hours={drum.hours} minutes={drum.minutes} seconds={drum.seconds} onChange={setDrum} />

        {/* Quick presets */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14, marginBottom: 14 }}>
          {PRESETS.map(p => (
            <button key={p.label} className="btn-ghost" style={{ fontSize: 13, padding: '5px 12px', borderRadius: 999 }}
              onClick={() => applyPreset(p)}>
              {p.label}
            </button>
          ))}
        </div>

        {/* Label input */}
        <input
          className="glass-input"
          placeholder="Tên phiên tập trung..."
          value={sessionLabel}
          onChange={e => setSessionLabel(e.target.value)}
          style={{ marginBottom: 12 }}
        />

        {/* Food mode */}
        <div style={{ marginBottom: 14 }}>
          <p style={{ fontSize: 12, fontWeight: 700, color: 'var(--muted)', marginBottom: 8 }}>
            Loại thức ăn cho kiến
          </p>
          <div className="food-mode-row">
            {FOOD_MODES.map(f => (
              <button key={f.key}
                className={`food-mode-btn${foodMode === f.key ? ' active' : ''}`}
                onClick={() => setFoodMode(f.key)}>
                {f.emoji} {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Action buttons */}
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn-primary" onClick={createTimer} disabled={creating || totalSeconds < 10}
            style={{ flex: 1, minWidth: 160 }}>
            {creating
              ? <span className="spin">⏳</span>
              : <><Play size={16} style={{ marginRight: 6 }} />Bắt đầu tập trung</>}
          </button>
          <button className="btn-ghost" onClick={() => setStandbyOpen(true)}
            style={{ padding: '10px 16px', borderRadius: 14 }}>
            <Monitor size={15} style={{ marginRight: 6 }} />Màn hình chờ
          </button>
          <button className="btn-ghost" onClick={() => setVocabOpen(true)}
            style={{ padding: '10px 16px', borderRadius: 14 }}>
            <BookOpen size={15} style={{ marginRight: 6 }} />Từ vựng
          </button>
        </div>
      </div>

      {/* ── Ant Nest Scene ── */}
      {(topTimer || totalSeconds > 0) && (
        <div className="glass-card" style={{ padding: '16px 20px' }}>
          <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--muted)', marginBottom: 10, margin: '0 0 10px' }}>
            🐜 Hành trình tập trung — Đang tha mồi về tổ...
          </p>
          <AntNestScene
            progress={progress}
            remainingSeconds={Math.round(topRemaining)}
            totalSeconds={topDuration}
            foodMode={foodMode}
            isRunning={!!topTimer}
          />
        </div>
      )}

      {/* ── Active timers list ── */}
      {activeTimers.length > 0 && (
        <div className="glass-card" style={{ padding: '16px 20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <Zap size={16} color="var(--primary-ink)" />
            <span style={{ fontWeight: 700, fontSize: 15, color: 'var(--text)' }}>
              Đang chạy ({activeTimers.length})
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {activeTimers.map(t => {
              const rem = Math.max(0, new Date(t.targetTime) - now);
              const pct = Math.min(100, Math.round((1 - rem / (t.durationSeconds * 1000)) * 100));
              return (
                <div key={t.id} className="glass-input" style={{ padding: '12px 14px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span style={{ fontWeight: 600, fontSize: 14, color: 'var(--text)' }}>{t.label}</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontWeight: 700, fontSize: 20, fontVariantNumeric: 'tabular-nums', color: 'var(--primary-ink)' }}>
                        {formatCountdown(rem)}
                      </span>
                      <button onClick={() => deleteTimer(t.id)}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#ef4444', padding: 4 }}>
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                  <div style={{ height: 4, background: 'rgba(124,58,237,0.12)', borderRadius: 99, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${pct}%`, background: 'var(--primary)', borderRadius: 99,
                      transition: 'width 1s linear' }} />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4, fontSize: 11, color: 'var(--muted)' }}>
                    <span>Tổng: {formatDur(t.durationSeconds)}</span>
                    <span>{pct}% hoàn thành</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Completed ── */}
      {doneTimers.length > 0 && (
        <div className="glass-card" style={{ padding: '14px 18px' }}>
          <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--muted)', margin: '0 0 8px' }}>
            ✅ Đã hoàn thành hôm nay
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {doneTimers.slice(0, 5).map(t => (
              <div key={t.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '8px 10px', borderRadius: 12, background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)' }}>
                <span style={{ fontSize: 13, color: 'var(--text)', fontWeight: 600 }}>✓ {t.label}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 12, color: 'var(--muted)' }}>{formatDur(t.durationSeconds)}</span>
                  <button onClick={() => deleteTimer(t.id)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: 4 }}>
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Empty state ── */}
      {timers.length === 0 && (
        <div style={{ textAlign: 'center', padding: '32px 16px', color: 'var(--muted)', fontSize: 14 }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>🐜</div>
          <p style={{ margin: 0, fontWeight: 600 }}>Chưa có phiên tập trung nào</p>
          <p style={{ margin: '4px 0 0', fontSize: 12 }}>Chọn thời gian rồi bấm <strong>Bắt đầu tập trung</strong></p>
        </div>
      )}

      {/* ── Modals ── */}
      {standbyOpen && (
        <FocusStandbyModal
          timer={topTimer}
          remainingSeconds={Math.round(topRemaining)}
          totalSeconds={topDuration}
          foodMode={foodMode}
          currentWord={currentWord}
          onClose={() => setStandbyOpen(false)}
        />
      )}
      {vocabOpen && (
        <VocabularyManagerModal onClose={() => { setVocabOpen(false); setWords(loadEnglishWords()); }} />
      )}
    </div>
  );
}
