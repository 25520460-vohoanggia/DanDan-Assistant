import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { SPRINGS } from './MotionPrimitives';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback((message, variant = 'info', durationMs = 3500) => {
    if (!message) return;
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, variant }]);
    if (durationMs > 0) {
      setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, durationMs);
    }
  }, []);

  const value = useMemo(
    () => ({
      showSuccess: (msg) => pushToast(msg, 'success', 3500),
      showError: (msg) => pushToast(msg, 'error', 4500),
      showInfo: (msg) => pushToast(msg, 'info', 3500)
    }),
    [pushToast]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-viewport" role="region" aria-label="Thông báo" aria-live="polite">
        <AnimatePresence mode="popLayout">
          {toasts.map((toast) => {
            const Icon =
              toast.variant === 'success'
                ? CheckCircle2
                : toast.variant === 'error'
                ? AlertCircle
                : Info;
            return (
              <motion.div
                key={toast.id}
                layout
                className={`toast-item toast-${toast.variant}`}
                initial={{ opacity: 0, y: -14, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.94 }}
                transition={SPRINGS.snappy}
              >
                <Icon size={17} className="toast-icon" aria-hidden="true" />
                <span className="toast-text">{toast.message}</span>
                <button
                  type="button"
                  className="toast-close"
                  onClick={() => dismiss(toast.id)}
                  aria-label="Đóng thông báo"
                >
                  <X size={14} />
                </button>
              </motion.div>
            );
          })}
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
