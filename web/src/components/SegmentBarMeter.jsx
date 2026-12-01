import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

export default function SegmentBarMeter({ percent = 0, segments = 14, label = '' }) {
  const reduced = useReducedMotion();
  const clamped = Math.max(0, Math.min(100, Math.round(Number(percent) || 0)));
  const filledCount = Math.round((clamped / 100) * segments);
  const activeColor =
    clamped > 95 ? 'var(--danger-strong)' : clamped > 80 ? 'var(--warning-strong)' : 'var(--meter-fill)';

  return (
    <div data-testid="segment-bar-meter" aria-label={`${label ? `${label}: ` : ''}${clamped}%`}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 4 }} className="muted mono">
        <span>0%</span>
        <span>100%</span>
      </div>
      <div className="segment-meter-grid" role="img" aria-label={`${clamped}%`}>
        {Array.from({ length: segments }).map((_, idx) => {
          const filled = idx < filledCount;
          return (
            <motion.span
              key={idx}
              className={`segment-bar ${filled ? 'filled' : ''}`}
              initial={reduced ? false : { scaleY: 0.2, opacity: 0 }}
              animate={{
                scaleY: 1,
                opacity: filled ? 1 : 0.45
              }}
              transition={
                reduced
                  ? { duration: 0.01 }
                  : { type: 'spring', stiffness: 380, damping: 24, delay: idx * 0.025 }
              }
              style={{
                background: filled ? activeColor : undefined
              }}
            />
          );
        })}
      </div>
    </div>
  );
}
