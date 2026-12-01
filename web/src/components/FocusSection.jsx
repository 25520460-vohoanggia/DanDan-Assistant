import React, { useEffect, useMemo, useRef, useState } from 'react';
import { 
  Target, 
  Play, 
  Trash2, 
  Zap, 
  BookOpen, 
  Monitor, 
  Clock, 
  Shirt, 
  Sparkles,
  Award,
  CheckCircle2,
  RotateCcw,
  Square,
  History,
  TrendingUp,
  Flame
} from 'lucide-react';
import { api } from '../api';
import { useSound } from './SoundProvider';
import AntNestScene from './AntNestScene';
import FocusStandbyModal from './FocusStandbyModal';
import VocabularyManagerModal from './VocabularyManagerModal';
import AntWardrobeModal from './AntWardrobeModal';
import { loadEnglishWords, saveEnglishWords, resetEnglishWords } from '../data/englishWords100';
import { 
  getFoodByMinutes, 
  getAntInventory, 
  addFoodEarnings 
} from '../data/antCustomData';

/* ─── Nút chọn thời gian nhanh ─── */
const PRESETS = [
  { label: '5 phút', h: 0, m: 5, s: 0 },
  { label: '15 phút', h: 0, m: 15, s: 0 },
  { label: '25 phút', h: 0, m: 25, s: 0 },
  { label: '45 phút', h: 0, m: 45, s: 0 },
  { label: '90 phút', h: 1, m: 30, s: 0 },
];

const FOCUS_HISTORY_KEY = 'life_os_focus_history_v2';

function loadFocusHistory() {
  try {
    const raw = localStorage.getItem(FOCUS_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveFocusHistory(list) {
  try {
    localStorage.setItem(FOCUS_HISTORY_KEY, JSON.stringify(list.slice(0, 50)));
  } catch {}
}

function formatCountdown(remainingMs) {
  if (remainingMs <= 0) return '00:00:00';
  const s = Math.ceil(remainingMs / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return [h, m, ss].map((v) => String(v).padStart(2, '0')).join(':');
}

function formatElapsed(elapsedSeconds) {
  if (!elapsedSeconds || elapsedSeconds <= 0) return '00:00:00';
  const s = Math.floor(elapsedSeconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return [h, m, ss].map((v) => String(v).padStart(2, '0')).join(':');
}

function isTodayDate(dateString) {
  if (!dateString) return false;
  const d = new Date(dateString);
  const now = new Date();
  return d.getDate() === now.getDate() &&
         d.getMonth() === now.getMonth() &&
         d.getFullYear() === now.getFullYear();
}

export default function FocusSection({ timers = [], onReload }) {
  const { play: playSound } = useSound();
  // Trạng thái đếm giờ (Giờ : Phút : Giây)
  const [hours, setHours] = useState(0);
  const [minutes, setMinutes] = useState(25);
  const [seconds, setSeconds] = useState(0);

  const [sessionLabel, setSessionLabel] = useState('Phiên tập trung');
  const [creating, setCreating] = useState(false);
  const [standbyOpen, setStandbyOpen] = useState(false);
  const [vocabOpen, setVocabOpen] = useState(false);
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  
  // Dữ liệu từ vựng & tủ đồ kiến
  const [words, setWords] = useState([]);
  const [currentWord, setCurrentWord] = useState(null);
  const [inventory, setInventory] = useState(() => getAntInventory());
  const [sessionHistory, setSessionHistory] = useState(() => loadFocusHistory());
  const [tick, setTick] = useState(0);
  const completedTimersRef = useRef(new Set());

  /* Tải từ vựng ban đầu & chọn ngẫu nhiên 1 từ */
  useEffect(() => {
    const list = loadEnglishWords();
    setWords(list);
    if (list.length > 0) {
      setCurrentWord(list[Math.floor(Math.random() * list.length)]);
    }
  }, []);

  const pickRandomWord = () => {
    if (words.length > 0) {
      let rand = words[Math.floor(Math.random() * words.length)];
      if (words.length > 1 && currentWord && rand.id === currentWord.id) {
        rand = words.find(w => w.id !== currentWord.id) || rand;
      }
      setCurrentWord(rand);
    }
  };

  /* Đổi từ vựng khi màn hình sáng lại */
  useEffect(() => {
    function onVisible() {
      if (document.visibilityState === 'visible' && words.length > 0) {
        pickRandomWord();
      }
    }
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [words, currentWord]);

  /* Countdown tick */
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const totalMinutes = hours * 60 + minutes + Math.floor(seconds / 60);
  const totalSeconds = hours * 3600 + minutes * 60 + seconds;

  // Tính tự động món ăn theo số phút người dùng chọn
  const activeFood = getFoodByMinutes(totalMinutes);

  /* Active timers sorted by remaining */
  const now = Date.now();
  const activeTimers = [...timers]
    .filter((t) => !t.completedAt)
    .sort((a, b) => new Date(a.targetTime) - new Date(b.targetTime));

  const topTimer = activeTimers[0];
  const topRemaining = topTimer ? Math.max(0, new Date(topTimer.targetTime) - now) / 1000 : 0;
  const topDuration = topTimer ? topTimer.durationSeconds : totalSeconds || 1500;
  const progress = topTimer ? Math.min(1, Math.max(0, 1 - topRemaining / topDuration)) : 0;
  const isTopCompleted = topTimer ? topRemaining <= 0 : false;

  // Tính thời gian đã đi (đã làm trong bao lâu)
  const elapsedSeconds = topTimer
    ? Math.min(topDuration, Math.max(0, Math.floor(topDuration - topRemaining)))
    : 0;

  // Thống kê hôm nay
  const todayRecords = useMemo(() => {
    return sessionHistory.filter((s) => isTodayDate(s.completedAt));
  }, [sessionHistory]);

  const todayCompletedMinutes = useMemo(() => {
    return todayRecords.reduce((sum, s) => sum + Math.round((s.durationSeconds || 0) / 60), 0);
  }, [todayRecords]);

  const todayTotalFoodMg = useMemo(() => {
    return todayRecords.reduce((sum, s) => sum + (Number(s.foodMg) || 0), 0);
  }, [todayRecords]);

  // "mỗi lần tập trung kiến sẽ di chuyển 1 lần hoàn toàn mới và xóa đi thời gian cũ"
  async function createTimer() {
    if (totalSeconds < 10) return;
    setCreating(true);
    try {
      // Xóa tất cả các ca cũ để ca mới xuất phát hoàn toàn mới từ Tổ kiến
      for (const t of activeTimers) {
        try {
          await api.deleteTimer(t.id);
        } catch {}
      }
      completedTimersRef.current.clear();

      await api.createTimer({
        label: sessionLabel.trim() || 'Tập trung',
        durationSeconds: totalSeconds
      });
      playSound('toggleOn');
      await onReload();
    } catch (e) {
      playSound('warning');
      console.error(e);
    } finally {
      setCreating(false);
    }
  }

  // Hủy ca hiện tại để đặt lại thời gian và đưa kiến về vị trí xuất phát
  async function cancelCurrentSession() {
    if (!topTimer) return;
    try {
      await api.deleteTimer(topTimer.id);
      completedTimersRef.current.clear();
      playSound('toggleOff');
      await onReload();
    } catch (e) {
      console.error(e);
    }
  }

  function clearHistory() {
    if (window.confirm('Bạn có chắc chắn muốn xóa lịch sử các ca tập trung không?')) {
      setSessionHistory([]);
      saveFocusHistory([]);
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

  // Tặng thưởng thức ăn tích lũy & lưu lịch sử khi phiên hoàn thành
  useEffect(() => {
    if (topTimer && topRemaining <= 0 && !completedTimersRef.current.has(topTimer.id)) {
      completedTimersRef.current.add(topTimer.id);
      playSound('focusComplete');
      const sessionMins = Math.round(topDuration / 60);
      const foodEarned = getFoodByMinutes(sessionMins);
      const newInv = addFoodEarnings(foodEarned.avgMg);
      setInventory(newInv);

      // Lưu ca vào lịch sử để theo dõi
      const record = {
        id: `sess-${Date.now()}`,
        label: topTimer.label || 'Tập trung',
        durationSeconds: topDuration,
        completedAt: new Date().toISOString(),
        foodName: foodEarned.name,
        foodMg: foodEarned.avgMg,
        foodIcon: foodEarned.icon
      };
      setSessionHistory((prev) => {
        const next = [record, ...prev];
        saveFocusHistory(next);
        return next;
      });
    }
  }, [topTimer, topRemaining, topDuration]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* ── Cấu hình Phiên Tập trung ── */}
      <div className="card">
        <div className="card-title">
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Target size={18} color="var(--primary)" />
            Tập trung & Hành trình Kiến tha mồi
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {/* Huy hiệu hiển thị thức ăn tích lũy */}
            <button
              type="button"
              onClick={() => setWardrobeOpen(true)}
              style={{
                fontSize: 11.5,
                fontWeight: 700,
                padding: '3px 10px',
                borderRadius: 999,
                background: 'rgba(245, 158, 11, 0.15)',
                color: '#d97706',
                border: '1px solid rgba(245, 158, 11, 0.3)',
                display: 'flex',
                alignItems: 'center',
                gap: 5,
                cursor: 'pointer'
              }}
              title="Xem tủ đồ & kho thức ăn của kiến"
            >
              <span>🌾 Kho: {inventory.totalFoodMg} mg</span>
              <Shirt size={13} />
            </button>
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
        </div>

        {/* Đồng hồ chọn thời gian tập trung - Cân đối như bên Lịch hẹn */}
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

        {/* Nút chọn nhanh (5p, 15p, 25p, 45p, 90p) */}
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

        {/* Tên phiên tập trung */}
        <div style={{ marginBottom: 14 }}>
          <label style={{ fontSize: 13, fontWeight: 700, color: 'var(--muted)', display: 'block', marginBottom: 6 }}>
            Tên phiên tập trung
          </label>
          <input
            className="input"
            placeholder="Tên phiên (vd: Học từ vựng TOEIC, Đọc tài liệu, Viết code...)"
            value={sessionLabel}
            onChange={(e) => setSessionLabel(e.target.value)}
          />
        </div>

        {/* HIỂN THỊ MÓN ĂN TỰ ĐỘNG THEO SỐ PHÚT CHỌN (12 CẤP BẬC, MỖI 10 PHÚT) */}
        <div style={{ marginBottom: 16 }}>
          <label style={{ fontSize: 13, fontWeight: 700, color: 'var(--muted)', display: 'block', marginBottom: 6 }}>
            Thức ăn kiến sẽ tha về (Tự động mở khóa theo số phút chọn)
          </label>
          <div
            style={{
              padding: '12px 14px',
              borderRadius: 14,
              background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.08), rgba(99, 102, 241, 0.08))',
              border: '1px solid rgba(245, 158, 11, 0.25)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  background: 'var(--surface)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 24,
                  boxShadow: '0 2px 6px rgba(0,0,0,0.06)'
                }}
              >
                {activeFood.icon}
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <strong style={{ fontSize: 14.5, color: 'var(--text)' }}>
                    {activeFood.name}
                  </strong>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      padding: '2px 8px',
                      borderRadius: 999,
                      background: 'rgba(245, 158, 11, 0.2)',
                      color: '#d97706'
                    }}
                  >
                    {activeFood.weightRange}
                  </span>
                  <span style={{ fontSize: 11, color: 'var(--muted)' }}>
                    (Cấp {activeFood.tier}/12)
                  </span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
                  {activeFood.desc} (Mỗi 10 phút tập trung tha về mồi to và nặng hơn)
                </div>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setWardrobeOpen(true)}
              style={{
                fontSize: 12,
                padding: '6px 12px',
                borderRadius: 10,
                whiteSpace: 'nowrap',
                display: 'flex',
                alignItems: 'center',
                gap: 5
              }}
            >
              <Shirt size={14} />
              <span>Tủ đồ & Custom</span>
            </button>
          </div>
        </div>

        {/* Action buttons */}
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-primary"
            data-sound="none"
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
            onClick={() => {
              pickRandomWord();
              setStandbyOpen(true);
            }}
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
            Từ vựng (100 từ TOEIC)
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setWardrobeOpen(true)}
            style={{ padding: '9px 15px', color: '#6366f1' }}
          >
            <Shirt size={15} style={{ marginRight: 5 }} />
            Tủ đồ Kiến (Custom)
          </button>
        </div>
      </div>

      {/* ── BẢN ĐỒ VÀ BẢNG THỜI GIAN ĐÃ ĐI BÊN CẠNH ── */}
      <div className="focus-map-layout">
        {/* Cột trái: Bản đồ Hành trình Kiến tha mồi về tổ (100% Vector Tự vẽ) */}
        <div className="card" style={{ padding: '16px' }}>
          <AntNestScene
            progress={progress}
            remainingSeconds={Math.round(topRemaining)}
            totalSeconds={topDuration}
            selectedMinutes={topTimer ? Math.round(topDuration / 60) : totalMinutes}
            isRunning={!!topTimer && !isTopCompleted}
            isCompleted={isTopCompleted}
            inventoryState={inventory}
            onOpenWardrobe={() => setWardrobeOpen(true)}
          />
        </div>

        {/* Cột phải: Bảng thời gian đã đi bên cạnh để theo dõi xem mình làm trong bao lâu */}
        <div className="card focus-companion-card" style={{ padding: '18px' }}>
          <div className="card-title" style={{ marginBottom: 4, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 15 }}>
              <Clock size={16} color="var(--primary)" /> Bảng Thời Gian Đã Đi
            </span>
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                padding: '2px 8px',
                borderRadius: 999,
                background: topTimer && !isTopCompleted ? 'rgba(16, 185, 129, 0.15)' : 'rgba(100, 116, 139, 0.12)',
                color: topTimer && !isTopCompleted ? '#059669' : 'var(--muted)',
                display: 'flex',
                alignItems: 'center',
                gap: 4
              }}
            >
              <span style={{ width: 6, height: 6, borderRadius: 999, background: topTimer && !isTopCompleted ? '#10b981' : '#94a3b8' }} />
              {topTimer && !isTopCompleted ? 'Đang chạy' : 'Sẵn sàng'}
            </span>
          </div>

          {/* Hộp đồng hồ thời gian đã thực hiện của ca hiện tại */}
          <div className={`focus-companion-timer-box ${topTimer && !isTopCompleted ? 'running' : ''}`}>
            <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--muted)' }}>
              {topTimer && !isTopCompleted ? 'Thời gian đã tập trung' : 'Thời gian phiên đã chọn'}
            </span>

            <div className="focus-elapsed-clock">
              {topTimer && !isTopCompleted ? formatElapsed(elapsedSeconds) : formatCountdown(totalSeconds * 1000)}
            </div>

            <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 8 }}>
              {topTimer ? (
                <>
                  Mục tiêu: <strong style={{ color: 'var(--text)' }}>{Math.round(topDuration / 60)} phút</strong> • Còn lại:{' '}
                  <strong style={{ color: 'var(--primary)' }}>{formatCountdown(topRemaining * 1000)}</strong>
                </>
              ) : (
                <>
                  Dự kiến tha về: <strong style={{ color: '#d97706' }}>{activeFood.name}</strong> ({activeFood.weightRange})
                </>
              )}
            </div>

            {/* Thanh tiến độ */}
            <div style={{ width: '100%', height: 6, background: 'rgba(124, 58, 237, 0.12)', borderRadius: 99, overflow: 'hidden', marginBottom: 8 }}>
              <div
                style={{
                  height: '100%',
                  width: `${Math.round(progress * 100)}%`,
                  background: 'linear-gradient(90deg, var(--primary), #06b6d4)',
                  borderRadius: 99,
                  transition: 'width 1s linear'
                }}
              />
            </div>

            {/* Giai đoạn kiến di chuyển */}
            <div style={{ fontSize: 11.5, color: 'var(--text)', fontWeight: 600 }}>
              {isTopCompleted ? (
                <span style={{ color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                  <CheckCircle2 size={13} /> Hoàn thành! Đã tha về {activeFood.name} (+{activeFood.avgMg} mg)
                </span>
              ) : topTimer ? (
                <span>
                  {progress < 0.5 ? '🚀 ' : '🎒 '}
                  {progress < 0.5
                    ? `Kiến đang chạy đến kho (${Math.round(progress * 100)}%)`
                    : `Kiến đang tha mồi về tổ (${Math.round(progress * 100)}%)`}
                </span>
              ) : (
                <span className="muted" style={{ fontWeight: 500 }}>
                  Kiến ở tại Tổ. Bấm bắt đầu để xuất phát!
                </span>
              )}
            </div>

            {/* Nút hủy / làm mới ca khi đang chạy */}
            {topTimer && !isTopCompleted && (
              <button
                type="button"
                data-sound="none"
                onClick={cancelCurrentSession}
                className="btn btn-secondary"
                style={{
                  marginTop: 10,
                  width: '100%',
                  padding: '5px 12px',
                  fontSize: 12,
                  color: '#ef4444',
                  borderColor: 'rgba(239, 68, 68, 0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5
                }}
              >
                <Square size={13} /> Dừng & Đặt lại ca này
              </button>
            )}
          </div>

          {/* Thống kê hiệu suất hôm nay */}
          <div className="focus-companion-stats">
            <div className="focus-stat-tile">
              <span className="focus-stat-tile-val">{todayCompletedMinutes}p</span>
              <span className="focus-stat-tile-label">Đã làm hôm nay</span>
            </div>
            <div className="focus-stat-tile">
              <span className="focus-stat-tile-val" style={{ color: '#d97706' }}>{todayTotalFoodMg} mg</span>
              <span className="focus-stat-tile-label">Thức ăn về kho</span>
            </div>
            <div className="focus-stat-tile">
              <span className="focus-stat-tile-val" style={{ color: '#059669' }}>{todayRecords.length} ca</span>
              <span className="focus-stat-tile-label">Đã hoàn thành</span>
            </div>
          </div>

          {/* Nhật ký các ca tập trung gần nhất */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
                <History size={13} /> Lịch sử ca gần đây ({sessionHistory.length})
              </span>
              {sessionHistory.length > 0 && (
                <button
                  type="button"
                  onClick={clearHistory}
                  style={{ background: 'none', border: 'none', fontSize: 11, color: '#ef4444', cursor: 'pointer', padding: 0 }}
                >
                  Xóa lịch sử
                </button>
              )}
            </div>

            <div className="focus-history-list">
              {sessionHistory.length === 0 ? (
                <div className="muted" style={{ fontSize: 12, textAlign: 'center', padding: '14px 8px', fontStyle: 'italic' }}>
                  Chưa có ca tập trung nào. Hãy bắt đầu ca đầu tiên!
                </div>
              ) : (
                sessionHistory.slice(0, 5).map((s) => {
                  const mins = Math.round((s.durationSeconds || 0) / 60);
                  const timeStr = s.completedAt ? new Date(s.completedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '--:--';
                  return (
                    <div key={s.id} className="focus-history-item">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                        <span style={{ fontSize: 16 }}>{s.foodIcon || '🌾'}</span>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, color: 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {s.label} ({mins} phút)
                          </div>
                          <div className="muted" style={{ fontSize: 10.5 }}>
                            {s.foodName} • {timeStr}
                          </div>
                        </div>
                      </div>
                      <span style={{ fontSize: 11, fontWeight: 700, color: '#d97706', whiteSpace: 'nowrap' }}>
                        +{s.foodMg || 0} mg
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Standby Modal */}
      {standbyOpen && (
        <FocusStandbyModal
          activeTimer={topTimer}
          countdownText={formatCountdown(topRemaining * 1000)}
          progress={progress}
          totalPieces={24}
          selectedMinutes={topTimer ? Math.round(topDuration / 60) : totalMinutes}
          inventoryState={inventory}
          word={currentWord}
          wordIndex={0}
          totalWords={words.length}
          onNextWord={pickRandomWord}
          onOpenVocabManager={() => {
            setStandbyOpen(false);
            setVocabOpen(true);
          }}
          onClose={() => setStandbyOpen(false)}
        />
      )}

      {/* Vocabulary Modal (100 từ TOEIC, AI phân loại & phiên âm) */}
      {vocabOpen && (
        <VocabularyManagerModal
          words={words}
          onSaveWords={(newWords) => {
            saveEnglishWords(newWords);
            setWords(newWords);
          }}
          onResetWords={(resetWords) => {
            setWords(resetWords);
          }}
          onClose={() => {
            setVocabOpen(false);
            setWords(loadEnglishWords());
          }}
        />
      )}

      {/* Ant Wardrobe Modal (Mũ, Áo, Giày, Loài Kiến) */}
      <AntWardrobeModal
        isOpen={wardrobeOpen}
        onClose={() => setWardrobeOpen(false)}
        onInventoryChange={(newInv) => {
          setInventory({ ...newInv });
        }}
      />
    </div>
  );
}
