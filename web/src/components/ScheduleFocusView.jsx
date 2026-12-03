import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Calendar, Timer, AlertTriangle } from 'lucide-react';
import ScheduleSection from './ScheduleSection';
import FocusSection from './FocusSection';
import { useSound } from './SoundProvider';
import { SlidingPill } from './MotionPrimitives';

function findOverlappingIds(schedules = []) {
  const active = schedules
    .filter((s) => !s.isCompleted && s.startTime)
    .map((s) => {
      const start = new Date(s.startTime).getTime();
      const end = s.endTime ? new Date(s.endTime).getTime() : start + 60 * 60 * 1000;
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
  const { play: playSound } = useSound();
  const [subTab, setSubTab] = useState('schedule');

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
          >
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
