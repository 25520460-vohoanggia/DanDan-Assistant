import React, { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { PlusSquare, Share, X } from 'lucide-react';
import { SPRINGS } from './MotionPrimitives';

export default function PwaInstallSheet({ open, onClose }) {
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!open) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="modal-center-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-sheet-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0.01 : 0.16 }}
        >
          <button
            type="button"
            className="modal-backdrop-btn"
            aria-label="Đóng hướng dẫn cài ứng dụng"
            onClick={onClose}
          />
          <motion.div
            className="modal-card pwa-sheet-card"
            data-testid="pwa-install-sheet"
            initial={reduced ? { opacity: 1 } : { opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
            transition={reduced ? { duration: 0.01 } : SPRINGS.snappy}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                <img
                  src="/icons/dandan-icon.svg"
                  alt="Biểu tượng ứng dụng DanDan"
                  width={44}
                  height={44}
                  style={{ borderRadius: 12, flexShrink: 0 }}
                />
                <div style={{ minWidth: 0 }}>
                  <h2 id="pwa-sheet-title" style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>
                    Thêm DanDan vào Màn hình chính
                  </h2>
                  <p className="muted" style={{ margin: '2px 0 0', fontSize: 12.5 }}>
                    Mở toàn màn hình như ứng dụng gốc trên iPhone / iPad
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="circle-icon-btn"
                onClick={onClose}
                aria-label="Đóng"
              >
                <X size={16} />
              </button>
            </div>

            <div className="pwa-steps-list">
              <div className="pwa-step-row">
                <Share size={17} style={{ color: 'var(--primary-ink)', flexShrink: 0 }} aria-hidden="true" />
                <span>
                  <strong>1.</strong> Nhấn nút <strong>Chia sẻ</strong> ở thanh công cụ phía dưới Safari.
                </span>
              </div>
              <div className="pwa-step-row">
                <PlusSquare size={17} style={{ color: 'var(--primary-ink)', flexShrink: 0 }} aria-hidden="true" />
                <span>
                  <strong>2.</strong> Chọn <strong>Thêm vào MH chính</strong> (Add to Home Screen).
                </span>
              </div>
            </div>

            <button type="button" className="btn btn-primary" onClick={onClose} style={{ width: '100%' }}>
              Đã hiểu
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
