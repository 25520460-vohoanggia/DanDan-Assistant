import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  CalendarCheck,
  Wallet,
  StickyNote,
  AlertTriangle,
  CheckCircle2,
  RotateCw,
  ArrowRight
} from 'lucide-react';
import { formatVnd } from '../utils/labels';
import { SpotlightCard, SpringButton, SPRINGS } from './MotionPrimitives';

export default function DiagnosticFlowCard({
  conflictCount = 0,
  weeklySpent = 0,
  weeklyBudget = 1500000,
  deadlineCount = 0,
  onRescan,
  onPrimaryAction
}) {
  const reduced = useReducedMotion();
  const [step, setStep] = useState(reduced ? 3 : 1);
  const [scanning, setScanning] = useState(!reduced);
  const [scanRun, setScanRun] = useState(0);

  useEffect(() => {
    if (!scanning || reduced) {
      setStep(3);
      setScanning(false);
      return undefined;
    }
    setStep(1);
    const t1 = setTimeout(() => setStep(2), 200);
    const t2 = setTimeout(() => {
      setStep(3);
      setScanning(false);
    }, 440);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [scanning, scanRun, reduced]);

  function triggerRescan() {
    setScanning(true);
    setScanRun((n) => n + 1);
    if (onRescan) onRescan();
  }

  const budgetPct = Math.round((Number(weeklySpent) / Math.max(1, Number(weeklyBudget))) * 100);
  const progressPct = step === 1 ? 34 : step === 2 ? 68 : 100;

  const rows = [
    {
      id: 'schedule',
      icon: CalendarCheck,
      title: 'Lịch trình & Xung đột',
      detail: conflictCount > 0 ? `Phát hiện ${conflictCount} cặp giờ chồng lấn` : 'Không có xung đột khung giờ',
      tone: conflictCount > 0 ? 'warning' : 'ok'
    },
    {
      id: 'budget',
      icon: Wallet,
      title: 'Ngân sách tuần',
      detail: `${formatVnd(weeklySpent)} / ${formatVnd(weeklyBudget)} (${budgetPct}%)`,
      tone: budgetPct >= 85 ? 'warning' : 'ok'
    },
    {
      id: 'deadlines',
      icon: StickyNote,
      title: 'Hạn chót & Ghi chú',
      detail: deadlineCount > 0 ? `${deadlineCount} hạn chót cần theo dõi` : 'Mọi hạn chót đều thông thoáng',
      tone: 'ok'
    }
  ];

  return (
    <SpotlightCard
      as="section"
      className="card"
      data-testid="diagnostic-flow-card"
      style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div className="diag-progress-track" aria-hidden="true">
          <div
            className="diag-progress-bar"
            style={{ transform: `scaleX(${progressPct / 100})` }}
          >
            <span className="diag-progress-shimmer" />
          </div>
        </div>
        <span className="mono muted" style={{ fontSize: 12, flexShrink: 0 }}>
          {scanning ? `${step}/3` : '100%'}
        </span>
      </div>

      {conflictCount > 0 ? (
        <div className="alert alert-warning" style={{ padding: '10px 12px' }}>
          <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ fontSize: 13 }}>
            <strong>Phát hiện {conflictCount} lịch trùng giờ</strong> — nên sắp xếp lại trước giờ hẹn.
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <span style={{ fontWeight: 700, fontSize: 15 }}>Rà soát bởi DanDan</span>
          <span className="muted" style={{ fontSize: 12.5 }}>{scanning ? 'DanDan đang kiểm tra...' : 'Ổn định'}</span>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {rows.map((row, idx) => {
          const Icon = row.icon;
          const isWarn = row.tone === 'warning';
          const checked = step > idx || !scanning;
          return (
            <motion.div
              key={row.id}
              className="diag-status-row"
              data-testid={`diag-row-${row.id}`}
              initial={reduced ? false : { opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={reduced ? { duration: 0.01 } : { ...SPRINGS.snappy, delay: idx * 0.06 }}
            >
              <div className="diag-icon-box">
                <Icon size={16} style={{ color: isWarn ? 'var(--warning-strong)' : 'var(--muted)' }} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: 13.5 }}>{row.title}</div>
                <div className="muted" style={{ fontSize: 12.5 }}>{row.detail}</div>
              </div>
              <motion.span
                key={`${scanRun}-${checked}`}
                initial={reduced ? false : { scale: 0.6, opacity: 0 }}
                animate={{ scale: checked ? 1 : 0.7, opacity: checked ? 1 : 0.35 }}
                transition={SPRINGS.snappy}
                style={{ display: 'inline-flex', flexShrink: 0 }}
              >
                {isWarn ? (
                  <AlertTriangle size={15} style={{ color: 'var(--warning-strong)' }} />
                ) : (
                  <CheckCircle2 size={15} style={{ color: 'var(--success-fill)' }} />
                )}
              </motion.span>
            </motion.div>
          );
        })}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 2 }}>
        <SpringButton
          className="btn btn-ghost btn-sm"
          onClick={triggerRescan}
          style={{ alignSelf: 'center', borderColor: 'transparent', background: 'transparent' }}
        >
          <RotateCw size={14} className={scanning ? 'spin' : ''} /> Quét lại
        </SpringButton>

        <SpringButton
          className="btn btn-primary"
          onClick={onPrimaryAction}
          style={{ width: '100%' }}
        >
          <span>{conflictCount > 0 ? 'Xử lý trùng lịch' : 'Mở DanDan'}</span>
          <ArrowRight size={15} />
        </SpringButton>
      </div>
    </SpotlightCard>
  );
}
