import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

export const SPRINGS = {
  snappy: { type: 'spring', stiffness: 420, damping: 32, mass: 0.8 },
  fluid: { type: 'spring', stiffness: 330, damping: 28, mass: 0.9 },
  pill: { type: 'spring', stiffness: 460, damping: 34 }
};

export function PageTransition({ children, className = '', style }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={className}
      style={style}
      initial={reduced ? false : { opacity: 0, y: 8, scale: 0.994 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, y: -4, transition: { duration: 0.12 } }}
      transition={{ duration: reduced ? 0.01 : 0.16, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

const staggerContainerVariants = {
  hidden: {},
  visible: (stagger = 0.045) => ({
    transition: {
      staggerChildren: stagger,
      delayChildren: 0.02
    }
  })
};

const staggerItemVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: 'spring', stiffness: 360, damping: 28 }
  }
};

export function StaggerGrid({
  children,
  className = '',
  style,
  stagger = 0.045,
  as = 'div',
  ...rest
}) {
  const reduced = useReducedMotion();
  const Tag = motion[as] || motion.div;
  return (
    <Tag
      className={className}
      style={style}
      variants={reduced ? undefined : staggerContainerVariants}
      custom={stagger}
      initial={reduced ? false : 'hidden'}
      animate="visible"
      {...rest}
    >
      {children}
    </Tag>
  );
}

export function StaggerItem({ children, className = '', style, as = 'div', ...rest }) {
  const reduced = useReducedMotion();
  const Tag = motion[as] || motion.div;
  return (
    <Tag
      className={className}
      style={style}
      variants={reduced ? undefined : staggerItemVariants}
      {...rest}
    >
      {children}
    </Tag>
  );
}

export function SpotlightCard({
  children,
  className = 'card',
  style,
  hoverLift = -2,
  as = 'div',
  ...rest
}) {
  const ref = useRef(null);
  const reduced = useReducedMotion();
  const Tag = motion[as] || motion.div;

  function handlePointerMove(e) {
    if (reduced || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    ref.current.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
    ref.current.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
  }

  return (
    <Tag
      ref={ref}
      className={`${className} spotlight-card`.trim()}
      style={style}
      onPointerMove={handlePointerMove}
      whileHover={reduced ? undefined : { y: hoverLift }}
      transition={SPRINGS.snappy}
      {...rest}
    >
      {children}
    </Tag>
  );
}

export function AnimatedNumber({
  value = 0,
  formatter = (n) => String(Math.round(n)),
  className = '',
  style,
  'data-testid': dataTestId
}) {
  const target = Number.isFinite(Number(value)) ? Number(value) : 0;
  const reduced = useReducedMotion();
  const [displayVal, setDisplayVal] = useState(target);
  const prevRef = useRef(target);

  useEffect(() => {
    if (reduced) {
      prevRef.current = target;
      setDisplayVal(target);
      return undefined;
    }

    const from = prevRef.current;
    if (from === target) {
      setDisplayVal(target);
      return undefined;
    }

    let rafId = 0;
    const startTime = performance.now();
    const duration = 420;

    const step = (now) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = from + (target - from) * eased;
      setDisplayVal(current);
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        prevRef.current = target;
        setDisplayVal(target);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      prevRef.current = target;
    };
  }, [target, reduced]);

  return (
    <span className={className} style={style} data-testid={dataTestId}>
      {formatter(displayVal)}
    </span>
  );
}

export function SpringButton({
  children,
  className = 'btn',
  type = 'button',
  disabled = false,
  ...rest
}) {
  const reduced = useReducedMotion();
  return (
    <motion.button
      type={type}
      className={className}
      disabled={disabled}
      whileHover={reduced || disabled ? undefined : { y: -1 }}
      whileTap={reduced || disabled ? undefined : { scale: 0.96 }}
      transition={SPRINGS.snappy}
      {...rest}
    >
      {children}
    </motion.button>
  );
}

export function SlidingPill({ layoutId, className = 'sliding-pill-bg', style }) {
  const reduced = useReducedMotion();
  return (
    <motion.span
      layoutId={layoutId}
      className={className}
      style={style}
      aria-hidden="true"
      transition={reduced ? { duration: 0.01 } : SPRINGS.pill}
    />
  );
}

export function EmptyStateCard({
  icon: Icon,
  title,
  hint,
  actionLabel,
  onAction,
  className = ''
}) {
  const reduced = useReducedMotion();
  return (
    <div className={`empty-state-box ${className}`.trim()}>
      <motion.div
        className="empty-state-halo"
        animate={
          reduced
            ? undefined
            : {
                scale: [1, 1.07, 1],
                opacity: [0.78, 1, 0.78]
              }
        }
        transition={{ repeat: Infinity, duration: 2.8, ease: 'easeInOut' }}
      >
        {Icon && <Icon size={20} />}
      </motion.div>
      <div style={{ fontWeight: 600, fontSize: 14 }}>{title}</div>
      {hint && (
        <div className="muted" style={{ fontSize: 12.5, maxWidth: 320 }}>
          {hint}
        </div>
      )}
      {actionLabel && onAction && (
        <SpringButton className="btn btn-primary btn-sm" onClick={onAction} style={{ marginTop: 4 }}>
          {actionLabel}
        </SpringButton>
      )}
    </div>
  );
}

/**
 * Clean geometric "D" monogram mark for DanDan brand touchpoints.
 */
export function DanDanMark({ size = 16 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      style={{ display: 'block', flexShrink: 0 }}
    >
      <path
        d="M6.5 4.5H12.2C16.7 4.5 19.5 7.4 19.5 12C19.5 16.6 16.7 19.5 12.2 19.5H6.5V4.5Z"
        stroke="currentColor"
        strokeWidth="2.35"
        strokeLinejoin="round"
      />
      <circle cx="11.6" cy="12" r="2.1" fill="currentColor" />
    </svg>
  );
}
