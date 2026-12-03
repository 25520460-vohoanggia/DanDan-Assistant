import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { SPRINGS } from './MotionPrimitives';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const dismiss = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setToast(null);
  }, []);

  const pushToast = useCallback((message, variant = 'info', durationMs = 3400) => {
    if (!message) return;
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    setToast({ id, message, variant });
    if (durationMs > 0) {
      timerRef.current = setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
        timerRef.current = null;
      }, durationMs);
    }
  }, []);

  const value = useMemo(
    () => ({
      showSuccess: (msg) => pushToast(msg, 'success', 3000),
      showError: (msg) => pushToast(msg, 'error', 3800),
      showInfo: (msg) => pushToast(msg, 'info', 3000)
    }),
    [pushToast]
  );

  const Icon =
    toast?.variant === 'success'
      ? CheckCircle2
      : toast?.variant === 'error'
      ? AlertCircle
      : Info;

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-viewport" role="region" aria-label="Thông báo" aria-live="polite">
        <AnimatePresence initial={false}>
          {toast && (
            <motion.div
              key="active-toast"
              className={`toast-item toast-${toast.variant}`}
              initial={{ opacity: 0, y: -12, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.96, transition: { duration: 0.1 } }}
              transition={SPRINGS.snappy}
            >
              <Icon size={17} className="toast-icon" aria-hidden="true" />
              <span className="toast-text">{toast.message}</span>
              <button
                type="button"
                className="toast-close"
                onClick={dismiss}
                aria-label="Đóng thông báo"
              >
                <X size={14} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      showSuccess: () => {},
      showError: () => {},
      showInfo: () => {}
    };
  }
  return ctx;
}
