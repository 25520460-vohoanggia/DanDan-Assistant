import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ShieldCheck, RefreshCw, CheckCircle2, Loader2 } from 'lucide-react';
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

  const isLoading = edge.status === 'loading';
  const statusLabel = isLoading
    ? `Đang nạp (${edge.progress}%)`
    : `Sẵn sàng (${edge.backend})`;
  const buttonTooltip = isLoading
    ? `AI tại máy · Đang tải ${edge.progress}%`
    : 'AI tại máy · Sẵn sàng';

  return (
    <div ref={wrapRef} className="edge-pill-wrap">
      <button
        type="button"
        className="circle-icon-btn edge-icon-btn"
        data-testid="edge-ai-status-pill"
        data-sound="none"
        aria-expanded={open}
        aria-label={buttonTooltip}
        title={buttonTooltip}
        onClick={() => {
          playSound(open ? 'toggleOff' : 'toggleOn');
          setOpen((prev) => !prev);
        }}
      >
        {isLoading ? (
          <Loader2 size={16} className="spin" aria-hidden="true" />
        ) : (
          <ShieldCheck size={16} aria-hidden="true" />
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            className="edge-inspector-popover"
            data-testid="edge-ai-inspector"
            role="dialog"
            aria-label="Bảo vệ tại máy (Edge AI)"
            initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 4 }}
            transition={reduced ? { duration: 0.01 } : SPRINGS.snappy}
          >
            <div className="edge-inspector-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <ShieldCheck size={16} style={{ color: 'var(--success-fill)' }} />
                <strong style={{ fontSize: 13.5 }}>Bảo vệ tại máy (Edge AI)</strong>
              </div>
            </div>

            <div className="edge-kv-list">
              <div className="edge-kv-row">
                <span className="muted">Trạng thái</span>
                <strong>{statusLabel}</strong>
              </div>
              <div className="edge-kv-row">
                <span className="muted">Dữ liệu đã lập chỉ mục</span>
                <strong className="mono" data-testid="edge-vectors-count">
                  {edge.indexedVectorsCount} mục
                </strong>
              </div>
              <div className="edge-kv-row">
                <span className="muted">Ẩn danh &amp; Chặn</span>
                <strong className="mono" data-testid="edge-security-counts">
                  {edge.piiRedactedCount} PII · {edge.scamsBlockedCount} cảnh báo
                </strong>
              </div>
            </div>

            <div className="edge-model-caption mono" title={edge.modelId}>
              {edge.modelId}
            </div>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              data-testid="edge-ai-load-btn"
              data-sound="none"
              style={{ width: '100%' }}
              onClick={() => {
                playSound('nav');
                edge.loadModel({ forceRetry: true });
              }}
              disabled={isLoading}
            >
              {edge.status === 'ready' || edge.status === 'ready-lite' ? (
                <>
                  <CheckCircle2 size={14} style={{ color: 'var(--success-fill)' }} />
                  {edge.status === 'ready' ? 'Mô hình đã sẵn sàng' : 'Sẵn sàng (On-Device Fast Engine)'}
                </>
              ) : (
                <>
                  <RefreshCw size={14} className={isLoading ? 'spin' : ''} />
                  {isLoading
                    ? `Đang nạp (${edge.progress}%)`
                    : 'Kiểm tra mô hình'}
                </>
              )}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
