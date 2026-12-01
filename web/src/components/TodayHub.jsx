import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Circle,
  StickyNote,
  Wallet,
  BatteryCharging,
  MessageSquare,
  Loader2
} from 'lucide-react';
import { api } from '../api';
import { WEEKLY_BUDGET_VND, formatVnd, getNoteCategoryLabel } from '../utils/labels';
import { useToast } from './ToastProvider';
import { useSound } from './SoundProvider';
import SegmentBarMeter from './SegmentBarMeter';
import DiagnosticFlowCard from './DiagnosticFlowCard';
import WeatherCard from './WeatherCard';
import {
  AnimatedNumber,
  DanDanMark,
  EmptyStateCard,
  SpotlightCard,
  SpringButton,
  StaggerGrid,
  StaggerItem,
  SPRINGS
} from './MotionPrimitives';
import { motion } from 'framer-motion';

function formatDateTimeShort(iso) {
  if (!iso) return 'Chưa đặt';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Chưa đặt';
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function countOverlaps(schedules = []) {
  const active = schedules
    .filter((s) => !s.isCompleted && s.startTime)
    .map((s) => {
      const start = Date.parse(s.startTime);
      const end = s.endTime ? Date.parse(s.endTime) : start + 60 * 60 * 1000;
      return { start, end: Number.isFinite(end) && end > start ? end : start + 60 * 60 * 1000 };
    })
    .filter((x) => Number.isFinite(x.start));

  let overlaps = 0;
  for (let i = 0; i < active.length; i += 1) {
    for (let j = i + 1; j < active.length; j += 1) {
      if (active[i].start < active[j].end && active[i].end > active[j].start) {
        overlaps += 1;
      }
    }
  }
  return overlaps;
}

export default function TodayHub({
  weather,
  schedules = [],
  notes = [],
  financeSummary,
  healthDaily,
  onNavigate,
  onOpenOrb,
  onReloadWorkspace
}) {
  const { showSuccess, showError } = useToast();
  const { play: playSound } = useSound();
  const [savingSleep, setSavingSleep] = useState(false);
  const [sleepHours, setSleepHours] = useState(healthDaily?.sleepHours ?? 7);
  const [sleepQuality, setSleepQuality] = useState(healthDaily?.sleepQuality || 'good');
  const [busyScheduleId, setBusyScheduleId] = useState(null);
  const [briefing, setBriefing] = useState(null);

  useEffect(() => {
    if (healthDaily?.sleepHours !== undefined && healthDaily?.sleepHours !== null) {
      setSleepHours(healthDaily.sleepHours);
    }
    if (healthDaily?.sleepQuality) {
      setSleepQuality(healthDaily.sleepQuality);
    }
  }, [healthDaily]);

  const upcomingSchedules = useMemo(
    () =>
      [...schedules]
        .filter((s) => !s.isCompleted)
        .sort((a, b) => new Date(a.startTime) - new Date(b.startTime))
        .slice(0, 4),
    [schedules]
  );

  const pinnedNotes = useMemo(() => notes.filter((n) => !n.isDone).slice(0, 4), [notes]);
  const conflictCount = useMemo(() => countOverlaps(schedules), [schedules]);
  const budgetLimit = Number(financeSummary?.weeklyBudgetVnd || WEEKLY_BUDGET_VND);
  const totalIncome = Number(financeSummary?.totalIncome || 0);
  const totalExpense = Number(financeSummary?.totalExpense || 0);
  const netBalance =
    financeSummary?.netBalance ??
    financeSummary?.netSavings ??
    totalIncome - totalExpense;
  const weeklySpent = Number(financeSummary?.weeklyExpense ?? totalExpense);

  useEffect(() => {
    let cancelled = false;
    api
      .aiBriefing()
      .then((res) => {
        if (!cancelled && res?.briefing) {
          setBriefing(res.briefing);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [schedules.length, notes.length, weeklySpent]);

  async function toggleScheduleDone(item) {
    if (busyScheduleId) return;
    setBusyScheduleId(item.id);
    try {
      await api.updateSchedule(item.id, { isCompleted: !item.isCompleted });
      playSound(item.isCompleted ? 'toggleOff' : 'toggleOn');
      showSuccess(item.isCompleted ? 'Đã mở lại lịch.' : `Xong "${item.title}".`);
      if (onReloadWorkspace) await onReloadWorkspace();
    } catch (err) {
      playSound('warning');
      showError(err.message || 'Không thể cập nhật.');
    } finally {
      setBusyScheduleId(null);
    }
  }

  async function handleSaveEnergy(e) {
    e.preventDefault();
    if (savingSleep) return;
    setSavingSleep(true);
    try {
      await api.logHealth({
        sleepHours: Number(sleepHours) || 7,
        sleepQuality,
        waterGlasses: healthDaily?.waterGlasses ?? 6,
        exerciseMinutes: healthDaily?.exerciseMinutes ?? 20
      });
      playSound('success');
      showSuccess('Đã lưu thể trạng.');
      if (onReloadWorkspace) await onReloadWorkspace();
    } catch (err) {
      playSound('warning');
      showError(err.message || 'Không thể lưu.');
    } finally {
      setSavingSleep(false);
    }
  }

  const budgetPct = Math.min(100, Math.round((weeklySpent / budgetLimit) * 100));
  const energyPct = Math.min(100, Math.round(((Number(sleepHours) || 0) / 8) * 100));
  const briefingHeadline =
    briefing?.headline ||
    (upcomingSchedules.length > 0
      ? `DanDan thấy có ${upcomingSchedules.length} lịch sắp tới và ${pinnedNotes.length} ghi chú đang mở.`
      : `Hôm nay lịch trống — DanDan đang giữ ${pinnedNotes.length} ghi chú cho bạn.`);
  const briefingAction =
    briefing?.suggestedAction ||
    (conflictCount > 0 ? 'Có lịch trùng giờ cần sắp xếp lại.' : 'Sẵn sàng tiếp nhận lệnh mới.');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Concise Daily Briefing Header */}
      <SpotlightCard as="section" className="card briefing-banner" data-testid="dandan-briefing-card" aria-label="Bản tin từ DanDan">
        <div className="briefing-banner-main">
          <div className="brand-mark" aria-hidden="true">
            <DanDanMark size={16} />
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 700, fontSize: 14.5 }}>Bản tin từ DanDan</span>
              {conflictCount > 0 && (
                <span className="pill pill-invoice">{conflictCount} trùng lịch</span>
              )}
            </div>
            <div style={{ fontSize: 13.5, fontWeight: 500, marginTop: 3, lineHeight: 1.45 }}>
              {briefingHeadline}
            </div>
            <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
              {briefingAction}
            </div>
          </div>
        </div>
        <SpringButton className="btn btn-primary btn-sm" data-sound="none" onClick={onOpenOrb} style={{ flexShrink: 0 }}>
          <MessageSquare size={14} /> Hỏi DanDan
        </SpringButton>
      </SpotlightCard>

      {/* Precision 2x2 Bento Metric Tiles (Pillar 3) */}
      <StaggerGrid as="section" className="grid-2" aria-label="Tổng quan nhanh">
        <StaggerItem>
          <SpotlightCard style={{ height: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <span className="kpi-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Wallet size={15} /> Ngân sách tuần
              </span>
              <span className="mono muted" style={{ fontSize: 12.5 }}>{formatVnd(budgetLimit)}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
              <AnimatedNumber className="kpi-value" value={budgetPct} formatter={(v) => `${Math.round(v)}%`} />
              <AnimatedNumber className="mono muted" style={{ fontSize: 12.5 }} value={weeklySpent} formatter={formatVnd} />
            </div>
            <SegmentBarMeter percent={budgetPct} label="Ngân sách tuần" />
          </SpotlightCard>
        </StaggerItem>

        <StaggerItem>
          <SpotlightCard style={{ height: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <span className="kpi-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Wallet size={15} /> Số dư ròng
              </span>
              <SpringButton className="btn btn-ghost btn-sm" data-sound="none" onClick={() => onNavigate('finance')} style={{ minHeight: 30, padding: '0 10px' }}>
                Chi tiết
              </SpringButton>
            </div>
            <AnimatedNumber className="kpi-value" data-testid="today-net-balance" value={netBalance} formatter={formatVnd} />
            <div className="muted mono" style={{ fontSize: 12, marginTop: 8 }}>
              Thu {formatVnd(totalIncome)} · Chi {formatVnd(totalExpense)}
            </div>
          </SpotlightCard>
        </StaggerItem>

        <StaggerItem>
          <SpotlightCard style={{ height: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <span className="kpi-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <BatteryCharging size={15} /> Năng lượng & Giấc ngủ
              </span>
              <span className="muted" style={{ fontSize: 12.5 }}>
                {sleepQuality === 'good' ? 'Tốt' : sleepQuality === 'fair' ? 'Bình thường' : 'Mệt'}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
              <AnimatedNumber
                className="kpi-value"
                value={Number(sleepHours) || 0}
                formatter={(v) => `${Number(v.toFixed(1))}h`}
              />
              <span className="mono muted" style={{ fontSize: 12.5 }}>{energyPct}% mục tiêu</span>
            </div>
            <SegmentBarMeter percent={energyPct} label="Giấc ngủ" />
          </SpotlightCard>
        </StaggerItem>

        <StaggerItem>
          <SpotlightCard style={{ height: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <span className="kpi-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Calendar size={15} /> Lịch hôm nay
              </span>
              <SpringButton className="btn btn-ghost btn-sm" data-sound="none" onClick={onOpenOrb} style={{ minHeight: 30, padding: '0 10px' }}>
                <MessageSquare size={13} /> Hỏi DanDan
              </SpringButton>
            </div>
            <AnimatedNumber
              className="kpi-value"
              value={upcomingSchedules.length}
              formatter={(v) => `${Math.round(v)} lịch`}
            />
            <div className="muted" style={{ fontSize: 12.5, marginTop: 8, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {upcomingSchedules[0]
                ? `${upcomingSchedules[0].title} · ${formatDateTimeShort(upcomingSchedules[0].startTime)}`
                : 'Lịch trình đang trống'}
            </div>
          </SpotlightCard>
        </StaggerItem>
      </StaggerGrid>

      {/* Diagnostic Scanner + Schedule & Pinned Notes */}
      <section className="grid-2" style={{ alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <DiagnosticFlowCard
            conflictCount={conflictCount}
            weeklySpent={weeklySpent}
            weeklyBudget={budgetLimit}
            deadlineCount={notes.filter((n) => !n.isDone && n.category === 'deadline').length}
            onRescan={onReloadWorkspace}
            onPrimaryAction={() => onNavigate('assistant')}
          />

          <form onSubmit={handleSaveEnergy} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontWeight: 600, fontSize: 14.5 }}>Cập nhật giấc ngủ</div>
            <div style={{ display: 'grid', gridTemplateColumns: '90px 1fr auto', gap: 8, alignItems: 'center' }}>
              <input
                type="number"
                step="0.5"
                min="0"
                max="16"
                className="input mono"
                aria-label="Số giờ ngủ"
                value={sleepHours}
                onChange={(e) => setSleepHours(e.target.value)}
              />
              <select className="select" aria-label="Thể trạng" value={sleepQuality} onChange={(e) => setSleepQuality(e.target.value)}>
                <option value="good">Tốt</option>
                <option value="fair">Bình thường</option>
                <option value="poor">Mệt</option>
              </select>
              <button type="submit" className="btn btn-primary btn-sm" data-sound="none" disabled={savingSleep}>
                {savingSleep ? <Loader2 size={14} className="spin" /> : 'Lưu'}
              </button>
            </div>
          </form>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <div className="card-title">
              <span>Lịch sắp tới</span>
              <button type="button" className="btn btn-ghost btn-sm" data-sound="none" onClick={() => onNavigate('schedule')}>
                Tất cả
              </button>
            </div>

            {upcomingSchedules.length === 0 ? (
              <EmptyStateCard
                icon={Calendar}
                title="Chưa có lịch hẹn."
                actionLabel="+ Nhờ DanDan tạo"
                onAction={onOpenOrb}
              />
            ) : (
              <div className="bento-list">
                {upcomingSchedules.map((item, idx) => (
                  <motion.div
                    key={item.id}
                    className="bento-row"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ ...SPRINGS.snappy, delay: idx * 0.04 }}
                  >
                    <motion.button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      data-sound="none"
                      onClick={() => toggleScheduleDone(item)}
                      disabled={busyScheduleId === item.id}
                      aria-label={`Hoàn thành ${item.title}`}
                      whileTap={{ scale: 0.88 }}
                      style={{ minWidth: 40, padding: 0, borderColor: 'transparent', background: 'transparent' }}
                    >
                      {item.isCompleted ? <CheckCircle2 size={18} style={{ color: 'var(--success-fill)' }} /> : <Circle size={18} />}
                    </motion.button>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {item.title}
                      </div>
                      <div className="muted mono" style={{ fontSize: 12 }}>
                        {formatDateTimeShort(item.startTime)}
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
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-title">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                <StickyNote size={16} /> Ghi chú ghim
              </span>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('inbox')}>
                Kho ghi chú
              </button>
            </div>
            {pinnedNotes.length === 0 ? (
              <EmptyStateCard
                icon={StickyNote}
                title="Chưa có ghi chú ghim."
                actionLabel="+ Nhờ DanDan tạo"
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
                      <div className="muted" style={{ fontSize: 12.5, marginTop: 2 }}>{note.content}</div>
                    </div>
                    <span className="pill pill-neutral">{getNoteCategoryLabel(note.category)}</span>
                  </motion.div>
                ))}
              </div>
            )}
          </div>

          <WeatherCard weather={weather} />
        </div>
      </section>
    </div>
  );
}
