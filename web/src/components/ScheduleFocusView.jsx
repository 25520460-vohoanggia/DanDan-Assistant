import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Calendar, Timer, AlertTriangle, ChevronDown, RefreshCw, Loader2, CheckCircle2, Clock } from 'lucide-react';
import ScheduleSection from './ScheduleSection';
import CalendarSyncSection from './CalendarSyncSection';
import FocusSection from './FocusSection';
import { useWorkspace } from '../context/WorkspaceContext';
import { getGoogleConnectRedirectUrl } from '../api';
import { useToast } from './ToastProvider';
import { useSound } from './SoundProvider';
import { SlidingPill, SPRINGS } from './MotionPrimitives';

function findOverlappingIds(schedules = []) {
  const active = schedules
    .filter((s) => !s.isCompleted && s.startTime)
    .map((s) => {
      const start = new Date(s.startTime).getTime();
      const end = s.endTime ? new Date(s.endTime).getTime() : start + 45 * 60 * 1000;
      return { ...s, start, end };
    })
    .sort((a, b) => a.start - b.start);

  const conflictSet = new Set();
  const conflictPairs = [];
  for (let i = 0; i < active.length; i += 1) {
    for (let j = i + 1; j < active.length; j += 1) {
      if (active[j].start < active[i].end) {
        conflictSet.add(active[i].id);
        conflictSet.add(active[j].id);
        conflictPairs.push(`${active[i].title} ↔ ${active[j].title}`);
      } else {
        break;
      }
    }
  }
  return { conflictSet, conflictPairs };
}

export default function ScheduleFocusView({ schedules = [], timers = [], onReload }) {
  const workspace = useWorkspace();
  const { showSuccess, showError } = useToast();
  const { play: playSound } = useSound();
  const [subTab, setSubTab] = useState('schedule');
  const [showSync, setShowSync] = useState(false);
  const [syncingGoogle, setSyncingGoogle] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  const googleConnected = Boolean(workspace?.googleStatus?.connected && workspace?.googleStatus?.hasCalendarScope);
  const googleSyncedCount = useMemo(
    () => schedules.filter((s) => s.source === 'google_calendar' || Boolean(s.externalEventId || s.externalId)).length,
    [schedules]
  );

  const lastSyncedClock = useMemo(() => {
    if (!lastSyncedAt) return '';
    return new Date(lastSyncedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  }, [lastSyncedAt]);

  async function handleQuickGoogleSync() {
    if (syncingGoogle) return;
    if (!googleConnected) {
      playSound('tap');
      window.location.href = getGoogleConnectRedirectUrl();
      return;
    }
    setSyncingGoogle(true);
    playSound('send');
    try {
      const res = await workspace.syncGoogleCalendarLive();
      const pulled = res?.pulledCount ?? res?.importedCount ?? 0;
      const pushed = res?.pushedCount ?? 0;
      setLastSyncedAt(Date.now());
      playSound('success');
      showSuccess(`Đã đồng bộ Google Calendar: kéo về ${pulled}, đẩy lên ${pushed} lịch.`);
    } catch (err) {
      playSound('warning');
      showError(err?.message || 'Không thể đồng bộ Google Calendar.');
    } finally {
      setSyncingGoogle(false);
    }
  }

  const { conflictSet, conflictPairs } = useMemo(() => findOverlappingIds(schedules), [schedules]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <header className="page-header">
        <h1 className="page-title">Lịch & Tập trung</h1>

        <div className="segmented" role="tablist" aria-label="Chế độ lịch và tập trung">
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'schedule'}
            data-sound="none"
            className={`segmented-btn ${subTab === 'schedule' ? 'active' : ''}`}
            onClick={() => {
              if (subTab !== 'schedule') playSound('nav');
              setSubTab('schedule');
            }}
          >
            {subTab === 'schedule' && <SlidingPill layoutId="schedule-tab-pill" className="segmented-active-pill" />}
            <Calendar size={15} />
            <span>Lịch hẹn ({schedules.filter((s) => !s.isCompleted).length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'focus'}
            data-sound="none"
            className={`segmented-btn ${subTab === 'focus' ? 'active' : ''}`}
            onClick={() => {
              if (subTab !== 'focus') playSound('nav');
              setSubTab('focus');
            }}
          >
            {subTab === 'focus' && <SlidingPill layoutId="schedule-tab-pill" className="segmented-active-pill" />}
            <Timer size={15} />
            <span>Tập trung</span>
          </button>
        </div>
      </header>

      {subTab === 'schedule' && conflictSet.size > 0 && (
        <div className="alert alert-warning" role="status">
          <AlertTriangle size={17} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            Trùng {conflictPairs.length} cặp giờ: <strong>{conflictPairs.join(' · ')}</strong>
          </span>
        </div>
      )}

      <AnimatePresence mode="wait" initial={false}>
        {subTab === 'schedule' ? (
          <motion.div
            key="sub-schedule"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
          >
            <div className="card schedule-sync-header-card" data-testid="schedule-sync-header-card">
              <div className="schedule-sync-header-row">
                <div className="schedule-sync-info">
                  <div className="schedule-sync-title-line">
                    <span className="schedule-sync-title">Đồng bộ Google Calendar</span>
                    {(googleConnected || googleSyncedCount > 0) && (
                      <span className="pill pill-personal" data-testid="google-calendar-synced-badge">
                        <CheckCircle2 size={12} aria-hidden="true" />
                        <span>Đã đồng bộ Google Calendar</span>
                      </span>
                    )}
                    {googleSyncedCount > 0 && (
                      <span className="pill pill-neutral mono" data-testid="google-calendar-synced-count">
                        {googleSyncedCount} sự kiện
                      </span>
                    )}
                    {lastSyncedClock && (
                      <span className="muted mono schedule-sync-time">
                        <Clock size={12} aria-hidden="true" />
                        <span>{lastSyncedClock}</span>
                      </span>
                    )}
                  </div>
                  <p className="muted schedule-sync-subtitle">
                    {googleConnected
                      ? 'Đồng bộ 2 chiều sự kiện Google Calendar hoặc nhập xuất tệp .ics ngay trong bảng lịch.'
                      : 'Kết nối Google Calendar để tự động kéo lịch học, lịch họp về bảng thẻ theo ngày.'}
                  </p>
                </div>

                <div className="schedule-sync-actions">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    data-testid="toggle-ics-sync-btn"
                    data-sound="none"
                    aria-expanded={showSync}
                    onClick={() => {
                      playSound(showSync ? 'toggleOff' : 'toggleOn');
                      setShowSync((prev) => !prev);
                    }}
                  >
                    <span>Tùy chọn .ics</span>
                    <ChevronDown
                      size={15}
                      style={{
                        transform: showSync ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)'
                      }}
                    />
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    data-testid="sync-google-calendar-btn"
                    data-sound="none"
                    onClick={handleQuickGoogleSync}
                    disabled={syncingGoogle}
                  >
                    {syncingGoogle ? <Loader2 size={14} className="spin" /> : <RefreshCw size={14} />}
                    <span>{googleConnected ? 'Đồng bộ Google Calendar' : 'Kết nối Google Calendar'}</span>
                  </button>
                </div>
              </div>

              <AnimatePresence initial={false}>
                {showSync && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={SPRINGS.fluid}
                    style={{ overflow: 'hidden', borderTop: '1px solid var(--divider)' }}
                  >
                    <div style={{ padding: '14px 20px 20px' }}>
                      <CalendarSyncSection onSchedulesUpdated={onReload} />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <ScheduleSection schedules={schedules} onReload={onReload} />
          </motion.div>
        ) : (
          <motion.div
            key="sub-focus"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
          >
            <FocusSection timers={timers} onReload={onReload} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
