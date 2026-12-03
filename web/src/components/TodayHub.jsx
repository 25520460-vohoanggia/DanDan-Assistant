import React, { useMemo } from 'react';
import {
  Calendar,
  CheckCircle2,
  Circle,
  StickyNote,
  Wallet,
  ShieldCheck,
  AlertTriangle,
  ArrowRight,
  Plus
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { WEEKLY_BUDGET_VND, formatVnd, getNoteCategoryLabel } from '../utils/labels';
import { useToast } from './ToastProvider';
import { useSound } from './SoundProvider';
import SegmentBarMeter from './SegmentBarMeter';
import DiagnosticFlowCard from './DiagnosticFlowCard';
import {
  AnimatedNumber,
  DanDanMark,
  EmptyStateCard,
  SpotlightCard,
  SpringButton,
  SPRINGS
} from './MotionPrimitives';
import { motion } from 'framer-motion';

function formatTimeDatePill(startIso, endIso = null) {
  if (!startIso) return 'Chưa đặt';
  const start = new Date(startIso);
  if (Number.isNaN(start.getTime())) return 'Chưa đặt';
  const startStr = start.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  const end = endIso ? new Date(endIso) : null;
  const hasRange = end && !Number.isNaN(end.getTime()) && end.getTime() > start.getTime();
  const timePart = hasRange
    ? `${startStr} – ${end.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`
    : startStr;
  const dateStr = start.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
  return `${timePart} · ${dateStr}`;
}

function getConflictSummary(schedules = []) {
  const active = schedules
    .filter((s) => !s.isCompleted && s.startTime)
    .map((s) => {
      const start = Date.parse(s.startTime);
      const end = s.endTime ? Date.parse(s.endTime) : start + 60 * 60 * 1000;
      return {
        id: s.id,
        start,
        end: Number.isFinite(end) && end > start ? end : start + 60 * 60 * 1000
      };
    })
    .filter((x) => Number.isFinite(x.start));

  let overlaps = 0;
  const conflictIds = new Set();
  for (let i = 0; i < active.length; i += 1) {
    for (let j = i + 1; j < active.length; j += 1) {
      if (active[i].start < active[j].end && active[i].end > active[j].start) {
        overlaps += 1;
        conflictIds.add(active[i].id);
        conflictIds.add(active[j].id);
      }
    }
  }
  return { conflictCount: overlaps, conflictIds };
}

export default function TodayHub({
  schedules: propSchedules,
  notes: propNotes,
  financeSummary: propFinanceSummary,
  transactions: propTransactions,
  onNavigate,
  onOpenOrb
}) {
  const workspace = useWorkspace();
  const schedules = workspace?.schedules ?? propSchedules ?? [];
  const notes = workspace?.notes ?? propNotes ?? [];
  const financeSummary = workspace?.financeSummary ?? propFinanceSummary;
  const transactions = workspace?.transactions ?? propTransactions ?? [];
  const briefing = workspace?.briefing ?? null;

  const { showSuccess } = useToast();
  const { play: playSound } = useSound();

  const upcomingSchedules = useMemo(
    () =>
      [...schedules]
        .filter((s) => !s.isCompleted)
        .sort((a, b) => new Date(a.startTime) - new Date(b.startTime))
        .slice(0, 4),
    [schedules]
  );

  const pinnedNotes = useMemo(
    () =>
      [...notes]
        .filter((n) => !n.isDone)
        .sort((a, b) => {
          if (Boolean(a.isPinned) !== Boolean(b.isPinned)) return a.isPinned ? -1 : 1;
          if ((a.category === 'deadline') !== (b.category === 'deadline')) {
            return a.category === 'deadline' ? -1 : 1;
          }
          return 0;
        })
        .slice(0, 4),
    [notes]
  );

  const { conflictCount, conflictIds } = useMemo(() => getConflictSummary(schedules), [schedules]);
  const budgetLimit = Number(financeSummary?.weeklyBudgetVnd || WEEKLY_BUDGET_VND);
  const totalIncome = Number(financeSummary?.totalIncome || 0);
  const totalExpense = Number(financeSummary?.totalExpense || 0);
  const netBalance =
    financeSummary?.netBalance ??
    financeSummary?.netSavings ??
    totalIncome - totalExpense;
  const weeklySpent = Number(financeSummary?.weeklyExpense ?? totalExpense);
  const flaggedCount = useMemo(
    () => transactions.filter((t) => Number(t.isFlagged ?? t.is_flagged) === 1).length,
    [transactions]
  );

  const isEmptyWorkspace =
    schedules.length === 0 &&
    notes.length === 0 &&
    transactions.length === 0 &&
    totalIncome === 0 &&
    totalExpense === 0;

  function toggleScheduleDone(item) {
    playSound(item.isCompleted ? 'toggleOff' : 'toggleOn');
    showSuccess(item.isCompleted ? 'Đã mở lại lịch.' : `Xong "${item.title}".`);
    if (workspace?.toggleSchedule) {
      workspace.toggleSchedule(item);
    }
  }

  const budgetPct = Math.min(100, Math.round((weeklySpent / budgetLimit) * 100));
  const needsAttention = conflictCount > 0 || flaggedCount > 0 || budgetPct >= 85;

  const briefingHeadline =
    briefing?.headline ||
    (isEmptyWorkspace
      ? 'Không gian mới sẵn sàng — hãy nhắn DanDan thêm lịch hẹn, ghi chú hoặc giao dịch đầu tiên.'
      : upcomingSchedules.length > 0
      ? `Có ${upcomingSchedules.length} lịch sắp tới, ${pinnedNotes.length} ghi chú mở và ${formatVnd(weeklySpent)} chi tiêu tuần.`
      : `Lịch hôm nay thông thoáng — đang theo dõi ${pinnedNotes.length} ghi chú mở và ngân sách tuần (${budgetPct}%).`);

  const briefingSubline =
    briefing?.suggestedAction ||
    (conflictCount > 0
      ? `Phát hiện ${conflictCount} lịch trùng giờ cần sắp xếp lại.`
      : flaggedCount > 0
      ? `Có ${flaggedCount} giao dịch bất thường cần kiểm tra trong Tài chính.`
      : isEmptyWorkspace
      ? 'Nhập 1 câu lệnh tiếng Việt để DanDan tách lịch, ghi chú và chi tiêu tự động.'
      : 'Lịch trình, ghi chú và chi tiêu tuần đều đang trong tầm kiểm soát.');

  const safetyTone = flaggedCount > 0 || budgetPct >= 90 ? 'danger' : budgetPct >= 75 ? 'warning' : 'success';
  const safetyLabel =
    flaggedCount > 0
      ? `Cảnh báo ${flaggedCount} giao dịch lạ`
      : budgetPct >= 85
      ? 'Sắp chạm ngưỡng tuần'
      : 'Chi tiêu ổn định';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Executive Hero Card */}
      <SpotlightCard
        as="section"
        className="card executive-hero-card"
        data-testid="dandan-briefing-card"
        aria-label="Tóm tắt hôm nay"
      >
        <div className="executive-hero-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <div className="brand-mark" aria-hidden="true">
              <DanDanMark size={16} />
            </div>
            <h1 className="page-title" style={{ fontSize: 'clamp(17px, 2vw, 20px)' }}>
              Tóm tắt hôm nay
            </h1>
          </div>

          {needsAttention && (
            <span className="pill pill-invoice" style={{ flexShrink: 0 }}>
              <AlertTriangle size={13} aria-hidden="true" />
              Cần rà soát
            </span>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <p style={{ fontSize: 14.5, fontWeight: 600, color: 'var(--text)', lineHeight: 1.45 }}>
            {briefingHeadline}
          </p>
          <p className="muted" style={{ fontSize: 12.5, lineHeight: 1.45 }}>
            {briefingSubline}
          </p>
        </div>

        {isEmptyWorkspace && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              data-testid="empty-cta-schedule"
              onClick={() => onNavigate?.('schedule')}
            >
              <Plus size={14} aria-hidden="true" />
              <span>Tạo lịch</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              data-testid="empty-cta-finance"
              onClick={() => onNavigate?.('finance')}
            >
              <Plus size={14} aria-hidden="true" />
              <span>Ghi giao dịch</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              data-testid="empty-cta-notes"
              onClick={() => onNavigate?.('inbox', { inboxSubTab: 'notes' })}
            >
              <Plus size={14} aria-hidden="true" />
              <span>Lưu ghi chú</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              data-testid="empty-cta-imap"
              onClick={() => onNavigate?.('inbox', { inboxSubTab: 'email' })}
            >
              <span>Kết nối Email thật</span>
            </button>
          </div>
        )}

        <button
          type="button"
          className="today-command-trigger"
          data-testid="today-inline-command"
          data-sound="none"
          onClick={onOpenOrb}
        >
          <span className="orb-mini-dot" aria-hidden="true" />
          <span className="today-command-placeholder">
            Nhắn DanDan hoặc dán ảnh biên lai...
          </span>
          <span className="kbd-chip desktop-only">Ctrl K</span>
          <ArrowRight size={15} className="muted" style={{ flexShrink: 0 }} />
        </button>
      </SpotlightCard>

      {/* Row 1: Core Pillar 1 (Work & Time) + Core Pillar 2 (Finance & Safety) — Above the fold */}
      <section className="grid-2" style={{ alignItems: 'start' }}>
        {/* Core Pillar 1: Work & Time */}
        <SpotlightCard as="div" className="card" data-testid="today-schedules-card">
          <div className="card-title" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <Calendar size={16} /> Lịch trình & Hạn chót hôm nay
            </span>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              {conflictCount > 0 && (
                <span className="pill pill-invoice" style={{ fontSize: 11.5 }}>
                  <AlertTriangle size={12} /> Trùng {conflictCount} giờ
                </span>
              )}
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                data-sound="none"
                onClick={() => onNavigate('schedule')}
                style={{ minHeight: 32, padding: '0 10px' }}
              >
                Tất cả
              </button>
            </div>
          </div>

          {upcomingSchedules.length === 0 ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '6px 0', flexWrap: 'wrap' }}>
              <span className="muted" style={{ fontSize: 13.5 }}>
                Chưa có lịch hẹn sắp tới.
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                data-sound="none"
                onClick={onOpenOrb}
                style={{ minHeight: 34 }}
              >
                <Plus size={14} /> Thêm lịch
              </button>
            </div>
          ) : (
            <div className="bento-list">
              {upcomingSchedules.map((item) => {
                const isConflict = conflictIds.has(item.id);
                return (
                  <motion.div
                    key={item._clientKey || item.id}
                    className={`bento-row ${isConflict ? 'schedule-conflict-row' : ''}`}
                    initial={false}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ ...SPRINGS.snappy }}
                  >
                    <motion.button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      data-sound="none"
                      onClick={() => toggleScheduleDone(item)}
                      aria-label={`Hoàn thành ${item.title}`}
                      whileTap={{ scale: 0.88 }}
                      style={{ minWidth: 44, minHeight: 44, padding: 0, borderColor: 'transparent', background: 'transparent' }}
                    >
                      {item.isCompleted ? <CheckCircle2 size={18} style={{ color: 'var(--success-fill)' }} /> : <Circle size={18} />}
                    </motion.button>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {item.title}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3, flexWrap: 'wrap' }}>
                        <span className="time-date-pill mono">{formatTimeDatePill(item.startTime, item.endTime)}</span>
                        {isConflict && (
                          <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--warning)' }}>
                            Trùng khung giờ
                          </span>
                        )}
                      </div>
                    </div>
                    <span
                      className={`pill ${
                        item.priority === 'important_urgent'
                          ? 'pill-important'
                          : item.priority === 'not_important_urgent'
                          ? 'pill-invoice'
                          : 'pill-info'
                      }`}
                    >
                      {item.priority === 'important_urgent' ? 'Ưu tiên' : item.priority === 'not_important_urgent' ? 'Gấp' : 'Thường'}
                    </span>
                  </motion.div>
                );
              })}
            </div>
          )}
        </SpotlightCard>

        {/* Core Pillar 2: Consolidated Finance Snapshot & Digital Safety */}
        <SpotlightCard as="div" className="card" data-testid="finance-snapshot-card">
          <div className="card-title" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <Wallet size={16} /> Tài chính & An toàn ví
            </span>
            <SpringButton
              className="btn btn-ghost btn-sm"
              data-sound="none"
              onClick={() => onNavigate('finance')}
              style={{ minHeight: 32, padding: '0 10px' }}
            >
              Chi tiết
            </SpringButton>
          </div>

          <div className="finance-snapshot-grid">
            <div className="finance-snapshot-pane">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <span className="kpi-label" style={{ marginBottom: 0 }}>Ngân sách tuần</span>
                <span className="mono muted" style={{ fontSize: 11.5 }}>{formatVnd(budgetLimit)}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginTop: 4 }}>
                <AnimatedNumber className="kpi-value" style={{ fontSize: 'clamp(20px, 2vw, 24px)' }} value={budgetPct} formatter={(v) => `${Math.round(v)}%`} />
                <AnimatedNumber className="mono muted" style={{ fontSize: 12 }} value={weeklySpent} formatter={formatVnd} />
              </div>
              <SegmentBarMeter percent={budgetPct} label="Ngân sách tuần" />
            </div>

            <div className="finance-snapshot-pane">
              <span className="kpi-label" style={{ marginBottom: 0 }}>Số dư ròng</span>
              <AnimatedNumber
                className="kpi-value"
                style={{ fontSize: 'clamp(20px, 2vw, 24px)', marginTop: 4 }}
                data-testid="today-net-balance"
                value={netBalance}
                formatter={formatVnd}
              />
              <div className="muted mono" style={{ fontSize: 11.5, marginTop: 6 }}>
                Thu {formatVnd(totalIncome)} · Chi {formatVnd(totalExpense)}
              </div>
            </div>
          </div>

          <div className={`finance-safety-strip tone-${safetyTone}`} style={{ marginTop: 12 }}>
            {flaggedCount > 0 ? <AlertTriangle size={14} /> : <ShieldCheck size={14} />}
            <span style={{ fontWeight: 600, fontSize: 12.5 }}>{safetyLabel}</span>
            <span className="muted" style={{ fontSize: 12, marginLeft: 'auto' }}>
              {flaggedCount > 0 ? 'Cần xác nhận' : 'Bảo vệ 24/7'}
            </span>
          </div>
        </SpotlightCard>
      </section>

      {/* Row 2: Core Pillar 3 (Personal Info Vault) + Live 3-Pillar Diagnostic */}
      <section className="today-quick-bar card-elevated" data-testid="today-hybrid-strip">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <strong style={{ fontSize: 13.5, color: 'var(--text)' }}>Truy cập nhanh</strong>
          <span className="muted" style={{ fontSize: 12.5 }}>
            Bản tin sáng và kiểm tra tin nhắn lừa đảo.
          </span>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            data-testid="today-open-brief"
            data-sound="none"
            onClick={() => onNavigate('brief')}
          >
            Bản tin sáng
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            data-testid="today-open-shield"
            data-sound="none"
            onClick={() => onNavigate('finance', { financeSubTab: 'shield' })}
          >
            Khiên chống lừa đảo
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            data-testid="today-open-schedule"
            data-sound="none"
            onClick={() => onNavigate('schedule')}
          >
            Lịch trình
          </button>
        </div>
      </section>

      <section className="grid-2" style={{ alignItems: 'start' }}>
        <div className="card" data-testid="pinned-notes-card">
          <div className="card-title">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <StickyNote size={16} /> Ghi chú & Hạn chót đã ghim
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              data-sound="none"
              onClick={() => onNavigate('inbox')}
              style={{ minHeight: 32, padding: '0 10px' }}
            >
              Ghi chú
            </button>
          </div>
          {pinnedNotes.length === 0 ? (
            <EmptyStateCard
              icon={StickyNote}
              title="Chưa có ghi chú ghim."
              actionLabel="+ Lưu ghi chú"
              onAction={onOpenOrb}
            />
          ) : (
            <div className="bento-list">
              {pinnedNotes.map((note, idx) => (
                <motion.div
                  key={note.id}
                  className="bento-row"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ ...SPRINGS.snappy, delay: idx * 0.04 }}
                  style={{ alignItems: 'flex-start' }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 13.5 }}>{note.title}</div>
                    {note.content && (
                      <div className="muted" style={{ fontSize: 12.5, marginTop: 2 }}>{note.content}</div>
                    )}
                  </div>
                  <span className="pill pill-neutral">{getNoteCategoryLabel(note.category)}</span>
                </motion.div>
              ))}
            </div>
          )}
        </div>

        <DiagnosticFlowCard
          conflictCount={conflictCount}
          weeklySpent={weeklySpent}
          weeklyBudget={budgetLimit}
          deadlineCount={notes.filter((n) => !n.isDone && n.category === 'deadline').length}
          onRescan={workspace?.refreshBriefing || onReloadWorkspace}
          onPrimaryAction={() => onNavigate('assistant')}
        />
      </section>
    </div>
  );
}
