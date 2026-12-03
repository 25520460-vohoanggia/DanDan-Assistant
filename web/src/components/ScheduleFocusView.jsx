import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Calendar, Timer, AlertTriangle, ChevronDown, RefreshCw, Loader2 } from 'lucide-react';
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
      const end = s.endTime ? new Date(s.endTime).getTime() : start + 60 * 60 * 1000;
      return { id: s.id, title: s.title, start, end: Math.max(end, start + 30 * 60 * 1000) };
    })
    .filter((x) => Number.isFinite(x.start));

  const conflictPairs = [];
  const conflictSet = new Set();

  for (let i = 0; i < active.length; i += 1) {
    for (let j = i + 1; j < active.length; j += 1) {
      if (active[i].start < active[j].end && active[i].end > active[j].start) {
        conflictSet.add(active[i].id);
        conflictSet.add(active[j].id);
        conflictPairs.push(`${active[i].title} ↔ ${active[j].title}`);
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

  const googleConnected = Boolean(workspace?.googleStatus?.connected && workspace?.googleStatus?.hasCalendarScope);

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
            <ScheduleSection schedules={schedules} onReload={onReload} />

            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '8px 14px 8px 20px',
                  flexWrap: 'wrap'
                }}
              >
                <button
                  type="button"
                  data-sound="none"
                  onClick={() => {
                    playSound(showSync ? 'toggleOff' : 'toggleOn');
                    setShowSync((prev) => !prev);
                  }}
                  style={{
                    flex: 1,
                    minHeight: 44,
                    padding: '6px 0',
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--text)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    cursor: 'pointer',
                    fontWeight: 600,
                    fontSize: 14.5,
                    textAlign: 'left'
                  }}
                  aria-expanded={showSync}
                >
                  <span>Đồng bộ Google Calendar & .ics</span>
                  <ChevronDown
                    size={17}
                    style={{
                      transform: showSync ? 'rotate(180deg)' : 'rotate(0deg)',
                      transition: 'transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)'
                    }}
                  />
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  data-testid="sync-google-calendar-btn"
                  data-sound="none"
                  onClick={handleQuickGoogleSync}
                  disabled={syncingGoogle}
                >
                  {syncingGoogle ? <Loader2 size={14} className="spin" /> : <RefreshCw size={14} />}
                  <span>{googleConnected ? 'Đồng bộ Google Calendar' : 'Kết nối Google Calendar'}</span>
                </button>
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
