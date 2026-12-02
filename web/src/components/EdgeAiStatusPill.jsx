import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Cpu, ShieldCheck, Lock, Database, RefreshCw, CheckCircle2 } from 'lucide-react';
import { useEdgeAi } from '../services/edgeAiEngine';
import { useSound } from './SoundProvider';
import { SPRINGS } from './MotionPrimitives';

export default function EdgeAiStatusPill() {
  const edge = useEdgeAi();
  const { play: playSound } = useSound();
  const reduced = useReducedMotion();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    function onOutside(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    function onKey(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    window.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const statusText =
    edge.status === 'loading'
      ? `Đang tải ${edge.progress}%`
      : edge.status === 'ready'
      ? `Edge AI · ${edge.backend}`
      : 'Edge AI · Sẵn sàng';

  const statusDotClass =
    edge.status === 'loading'
      ? 'status-dot is-syncing'
      : 'status-dot';

  return (
    <div ref={wrapRef} className="edge-pill-wrap">
      <button
        type="button"
        className="edge-status-pill"
        data-testid="edge-ai-status-pill"
        data-sound="none"
        aria-expanded={open}
        aria-label="Kiểm tra hệ thống Edge AI"
        title="Kiến trúc Hybrid Edge + Cloud AI"
        onClick={() => {
          playSound(open ? 'toggleOff' : 'toggleOn');
          setOpen((prev) => !prev);
        }}
      >
        <span className={statusDotClass} aria-hidden="true" />
        <Cpu size={15} aria-hidden="true" />
        <span className="edge-status-label desktop-only">{statusText}</span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="edge-inspector-popover"
            data-testid="edge-ai-inspector"
            role="dialog"
            aria-label="Kiến trúc Hybrid AI"
            initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 4 }}
            transition={reduced ? { duration: 0.01 } : SPRINGS.snappy}
          >
            <div className="edge-inspector-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <ShieldCheck size={16} style={{ color: 'var(--success)' }} />
                <strong style={{ fontSize: 13.5 }}>Kiến trúc Hybrid Edge + Cloud</strong>
              </div>
              <span className="pill pill-info" style={{ fontSize: 11 }}>
                {edge.status === 'ready' ? edge.backend : edge.status === 'loading' ? `${edge.progress}%` : 'Sẵn sàng tại máy'}
              </span>
            </div>

            <div className="muted" style={{ fontSize: 12, lineHeight: 1.45 }}>
              Mô hình nhúng đa ngữ chạy trực tiếp trên Web Worker trình duyệt, kết hợp Gemini 2.5 Flash khi cần tổng hợp sâu.
            </div>

            <div className="edge-metric-grid">
              <div className="edge-metric-cell">
                <span className="muted">Runtime</span>
                <strong>{edge.backend}</strong>
              </div>
              <div className="edge-metric-cell">
                <span className="muted">Độ trễ tại máy</span>
                <strong className="mono">{edge.lastLatencyMs > 0 ? `${edge.lastLatencyMs}ms` : '< 12ms'}</strong>
              </div>
              <div className="edge-metric-cell">
                <span className="muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Database size={11} /> Vector đã lập chỉ mục
                </span>
                <strong className="mono" data-testid="edge-vectors-count">{edge.indexedVectorsCount}</strong>
              </div>
              <div className="edge-metric-cell">
                <span className="muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Lock size={11} /> PII ẩn danh · Lừa đảo
                </span>
                <strong className="mono" data-testid="edge-security-counts">
                  {edge.piiRedactedCount} · {edge.scamsBlockedCount}
                </strong>
              </div>
            </div>

            <div className="edge-model-id mono">
              {edge.modelId} · q8 (WebGPU/WASM)
            </div>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              data-testid="edge-ai-load-btn"
              data-sound="none"
              style={{ width: '100%' }}
              onClick={() => {
                playSound('nav');
                edge.loadModel();
              }}
              disabled={edge.status === 'loading'}
            >
              {edge.status === 'ready' ? (
                <>
                  <CheckCircle2 size={14} style={{ color: 'var(--success)' }} /> Mô hình Edge đã sẵn sàng
                </>
              ) : (
                <>
                  <RefreshCw size={14} className={edge.status === 'loading' ? 'spin' : ''} />
                  {edge.status === 'loading'
                    ? `Đang nạp trọng số (${edge.progress}%)`
                    : 'Tải / Kiểm tra mô hình Edge'}
                </>
              )}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
