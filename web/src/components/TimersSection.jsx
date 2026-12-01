import React, { useEffect, useState } from 'react';
import { Timer, Play, Trash2, Check } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';

function formatCountdown(targetTime) {
  const diff = Math.max(0, Math.floor((new Date(targetTime).getTime() - Date.now()) / 1000));
  const h = Math.floor(diff / 3600);
  const m = Math.floor((diff % 3600) / 60);
  const s = diff % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return { diff, text: `${pad(h)}:${pad(m)}:${pad(s)}` };
}

function playBeep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // AudioContext blocked until user interaction
  }
}

export default function TimersSection({ timers: propTimers }) {
  const workspace = useWorkspace();
  const timers = workspace?.timers ?? propTimers ?? [];
  const [label, setLabel] = useState('Tập trung làm việc');
  const [minutes, setMinutes] = useState(25);
  const [, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  function createQuickTimer(mins, customLabel) {
    workspace?.createTimerSession({
      label: customLabel || label || `Hẹn giờ ${mins} phút`,
      durationSeconds: Number(mins) * 60
    });
  }

  function handleSubmit(e) {
    e.preventDefault();
    createQuickTimer(minutes, label);
  }

  function handleComplete(id) {
    playBeep();
    workspace?.completeTimer(id);
  }

  function handleDelete(id) {
    workspace?.deleteTimer(id);
  }

  return (
    <div className="card">
      <div className="card-title">
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Timer size={18} color="#059669" /> Hẹn giờ & Đếm ngược (Đồng bộ Widget)
        </span>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'grid', gridTemplateColumns: '1fr 110px auto', gap: 10, marginBottom: 12 }}>
        <input
          className="input"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Nhãn hẹn giờ (vd: Nghỉ giải lao)"
        />
        <input
          type="number"
          min="1"
          max="720"
          className="input"
          value={minutes}
          onChange={(e) => setMinutes(Number(e.target.value))}
          title="Số phút"
        />
        <button type="submit" className="btn btn-primary">
          <Play size={15} /> Bắt đầu
        </button>
      </form>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
        {[5, 15, 25, 45].map((m) => (
          <button
            key={m}
            type="button"
            className="btn btn-secondary"
            style={{ padding: '6px 12px', fontSize: 12 }}
            onClick={() => createQuickTimer(m, `Hẹn giờ nhanh ${m} phút`)}
          >
            +{m} phút
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {timers.length === 0 ? (
          <div className="muted">Chưa có bộ đếm giờ nào.</div>
        ) : (
          timers.map((t) => {
            const { diff, text } = formatCountdown(t.targetTime);
            const isFinished = t.status === 'completed' || diff === 0;
            return (
              <div key={t.id} className="list-item">
                <div>
                  <div style={{ fontWeight: 600 }}>{t.label}</div>
                  <div
                    style={{
                      fontSize: 22,
                      fontWeight: 700,
                      fontVariantNumeric: 'tabular-nums',
                      color: isFinished ? 'var(--success)' : 'var(--text)',
                      marginTop: 4
                    }}
                  >
                    {t.status === 'completed' ? 'Đã hoàn thành' : diff === 0 ? '00:00:00 — Hết giờ!' : text}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {t.status !== 'completed' && (
                    <button className="btn btn-secondary" style={{ padding: '6px 10px' }} onClick={() => handleComplete(t.id)}>
                      <Check size={14} /> Xong
                    </button>
                  )}
                  <button className="btn btn-danger" style={{ padding: '6px 10px' }} onClick={() => handleDelete(t.id)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
