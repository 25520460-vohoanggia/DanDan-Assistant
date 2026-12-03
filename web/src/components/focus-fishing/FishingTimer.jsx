import React, { useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  Timer
} from 'lucide-react';

export const DURATION_PRESETS = [
  { label: '1 phút', h: 0, m: 1 },
  { label: '15 phút', h: 0, m: 15 },
  { label: '30 phút', h: 0, m: 30 },
  { label: '45 phút', h: 0, m: 45 },
  { label: '1 giờ', h: 1, m: 0 }
];

export function formatClock(totalSeconds) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
  }
  return [m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

export default function FishingTimer({
  activeSession,
  displayRemaining,
  busyAction,
  hours,
  minutes,
  onChangeHours,
  onChangeMinutes,
  onStartFocus,
  onPause,
  onResume,
  onReset,
  onComplete
}) {
  const [label, setLabel] = useState('Phiên tập trung');
  const [hoursDraft, setHoursDraft] = useState(null);
  const [minutesDraft, setMinutesDraft] = useState(null);

  const customTotalMinutes = Math.min(360, Math.max(0, hours * 60 + minutes));
  const customTotalSeconds = customTotalMinutes * 60;
  const isValidCustomDuration = customTotalMinutes >= 1 && customTotalMinutes <= 360;

  const isRunning = activeSession?.status === 'running';
  const isPaused = activeSession?.status === 'paused';
  const isInterrupted = Boolean(activeSession?.isInterrupted);
  const duration = activeSession?.durationSeconds || customTotalSeconds || 60;
  const shownSeconds = activeSession ? displayRemaining : customTotalSeconds;
  const pct = activeSession
    ? Math.min(100, Math.max(0, Math.round(((duration - shownSeconds) / duration) * 100)))
    : 0;
  const readyToComplete = Boolean(activeSession && shownSeconds <= 0);
  const currentMinute = activeSession
    ? Math.max(1, Math.floor((duration - shownSeconds) / 60) + 1)
    : 1;
  const tempCatches = activeSession?.tempCatches || [];
  const estimatedFp = Math.max(2, customTotalMinutes * 2);

  return (
    <div className="card ff-timer-card" data-testid="fishing-timer-card">
      <div className="ff-timer-top">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Timer size={16} style={{ color: 'var(--primary-ink)' }} />
          <span style={{ fontWeight: 600, fontSize: 14.5 }}>
            {activeSession ? activeSession.label || 'Phiên tập trung' : 'Thiết lập thời gian tập trung'}
          </span>
        </div>

        <span
          className={`pill ${
            isInterrupted ? 'pill-important' : isRunning ? 'pill-info' : 'pill-neutral'
          }`}
        >
          {!activeSession
            ? `Thưởng dự kiến: +${estimatedFp} FP`
            : isInterrupted
              ? 'Đã gián đoạn (0 FP)'
              : isRunning
                ? `Hợp lệ · +${Math.max(2, Math.round(duration / 60) * 2)} FP`
                : 'Đang tạm dừng'}
        </span>
      </div>

      {/* Interruption warning banner */}
      {isInterrupted && activeSession && (
        <div className="alert alert-warning" role="status" data-testid="fishing-interrupted-alert">
          <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <span style={{ fontSize: 12.5 }}>
            Phiên này đã bị gián đoạn trước đó nên không đủ điều kiện nhận thưởng (+0 FP). Bạn có thể bấm <strong>Tiếp tục</strong> để học tiếp hoặc <strong>Đặt lại</strong> để bắt đầu phiên mới.
          </span>
        </div>
      )}

      {/* Balanced 2-pane layout inside Timer card (Clock + Actions | Custom Time + Goal) */}
      <div className={activeSession ? 'ff-timer-body-active' : 'ff-timer-body-split'}>
        <div className="ff-timer-clock-pane">
          <div className="ff-countdown-block">
            <div className="ff-countdown-digits" data-testid="fishing-countdown">
              {formatClock(shownSeconds)}
            </div>

            <div className="ff-progress-track" aria-label="Tiến độ phiên hiện tại">
              <div className="ff-progress-fill" style={{ width: `${pct}%` }} />
            </div>

            <div className="muted" style={{ fontSize: 12 }}>
              {!activeSession
                ? `Thời lượng đã chọn: ${customTotalMinutes} phút · Chuyển tab vẫn tiếp tục câu`
                : isInterrupted
                  ? 'Đang tiếp tục phiên bị gián đoạn (0 FP)'
                  : isPaused
                    ? 'Đã tạm dừng · Tiến độ và phần thưởng được giữ nguyên'
                    : `Phút thứ ${currentMinute} · ${pct}% · Đã câu ${tempCatches.length} lần`}
            </div>
          </div>

          <div className="ff-controls-row">
            {!activeSession && (
              <button
                type="button"
                className="btn btn-primary"
                data-testid="ff-start-focus-btn"
                disabled={busyAction || !isValidCustomDuration}
                onClick={() => onStartFocus({ hours, minutes, label })}
                style={{ flex: 1 }}
              >
                <Play size={15} />
                <span>
                  {isValidCustomDuration
                    ? `Bắt đầu tập trung (${customTotalMinutes} phút)`
                    : 'Chọn tối thiểu 1 phút'}
                </span>
              </button>
            )}

            {activeSession && isRunning && !readyToComplete && (
              <>
                <button
                  type="button"
                  className="btn btn-secondary"
                  data-testid="ff-pause-btn"
                  disabled={busyAction}
                  onClick={onPause}
                  style={{ flex: 1 }}
                >
                  <Pause size={15} />
                  <span>Tạm dừng</span>
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  data-testid="ff-reset-btn"
                  disabled={busyAction}
                  onClick={onReset}
                >
                  <RotateCcw size={15} />
                  <span>Đặt lại</span>
                </button>
              </>
            )}

            {activeSession && isPaused && !readyToComplete && (
              <>
                <button
                  type="button"
                  className="btn btn-primary"
                  data-testid="ff-resume-btn"
                  disabled={busyAction}
                  onClick={onResume}
                  style={{ flex: 1 }}
                >
                  <Play size={15} />
                  <span>Tiếp tục</span>
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  data-testid="ff-reset-btn"
                  disabled={busyAction}
                  onClick={onReset}
                >
                  <RotateCcw size={15} />
                  <span>Đặt lại</span>
                </button>
              </>
            )}

            {activeSession && readyToComplete && (
              <button
                type="button"
                className="btn btn-success"
                data-testid="ff-complete-btn"
                disabled={busyAction}
                onClick={() => onComplete(activeSession.id)}
                style={{ flex: 1 }}
              >
                <CheckCircle2 size={15} />
                <span>Hoàn thành phiên</span>
              </button>
            )}
          </div>
        </div>

        {/* Custom Duration & Goal Settings (when idle) */}
        {!activeSession && (
          <div className="ff-timer-config-pane">
            <div className="ff-duration-grid">
              <div className="ff-duration-field">
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Số giờ"
                  className="input ff-duration-input"
                  value={hoursDraft !== null ? hoursDraft : String(hours).padStart(2, '0')}
                  onFocus={() => setHoursDraft(String(hours))}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 1);
                    setHoursDraft(digits);
                    const nextH = digits === '' ? 0 : Math.min(6, Math.max(0, parseInt(digits, 10)));
                    onChangeHours(nextH);
                    if (nextH === 6) onChangeMinutes(0);
                  }}
                  onBlur={() => setHoursDraft(null)}
                />
                <span className="ff-duration-unit">GIỜ</span>
              </div>
              <span className="ff-duration-sep">:</span>
              <div className="ff-duration-field">
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Số phút"
                  className="input ff-duration-input"
                  value={minutesDraft !== null ? minutesDraft : String(minutes).padStart(2, '0')}
                  onFocus={() => setMinutesDraft(String(minutes))}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 2);
                    setMinutesDraft(digits);
                    const nextM = digits === '' ? 0 : Math.min(59, Math.max(0, parseInt(digits, 10)));
                    onChangeMinutes(hours === 6 ? 0 : nextM);
                  }}
                  onBlur={() => setMinutesDraft(null)}
                />
                <span className="ff-duration-unit">PHÚT</span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {DURATION_PRESETS.map((p) => {
                const selected = hours === p.h && minutes === p.m;
                return (
                  <button
                    key={p.label}
                    type="button"
                    className={`btn btn-sm ${selected ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => {
                      setHoursDraft(null);
                      setMinutesDraft(null);
                      onChangeHours(p.h);
                      onChangeMinutes(p.m);
                    }}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            <div className="field">
              <label htmlFor="ff-session-label" className="field-label">
                Mục tiêu phiên này
              </label>
              <input
                id="ff-session-label"
                className="input"
                maxLength={80}
                placeholder="Ví dụ: Ôn tập chương 3, Giải đề, Viết báo cáo..."
                value={label}
                onChange={(e) => setLabel(e.target.value)}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
