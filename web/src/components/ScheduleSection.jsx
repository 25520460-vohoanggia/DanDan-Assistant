import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Calendar, Plus, Trash2, CheckCircle2, Circle, Clock, Mail, Loader2 } from 'lucide-react';
import { api } from '../api';
import { useWorkspace } from '../context/WorkspaceContext';
import { useToast } from './ToastProvider';
import { useSound } from './SoundProvider';
import { EmptyStateCard, SPRINGS } from './MotionPrimitives';

const CATEGORY_LABELS = {
  work: 'Công việc',
  personal: 'Cá nhân',
  health: 'Sức khỏe',
  reminder: 'Nhắc nhở'
};

const PRIORITY_OPTIONS = [
  { id: 'important_urgent', label: 'Quan trọng', rank: 1, pillClass: 'pill-important' },
  { id: 'not_important_urgent', label: 'Khẩn cấp', rank: 2, pillClass: 'pill-invoice' },
  { id: 'other', label: 'Thường', rank: 3, pillClass: 'pill-info' }
];

function getPriorityMeta(id) {
  return PRIORITY_OPTIONS.find((p) => p.id === id) || PRIORITY_OPTIONS[2];
}

function defaultDateParts() {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  d.setMinutes(0, 0, 0);
  const pad = (n) => String(n).padStart(2, '0');
  return {
    dateStr: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    timeStr: `${pad(d.getHours())}:${pad(d.getMinutes())}`
  };
}

export default function ScheduleSection({ schedules: propSchedules, compact = false }) {
  const workspace = useWorkspace();
  const schedules = workspace?.schedules ?? propSchedules ?? [];
  const { showSuccess, showError } = useToast();
  const { play: playSound } = useSound();
  const reduced = useReducedMotion();
  const init = useMemo(() => defaultDateParts(), []);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dateStr, setDateStr] = useState(init.dateStr);
  const [timeStr, setTimeStr] = useState(init.timeStr);
  const [priority, setPriority] = useState('important_urgent');
  const [category, setCategory] = useState('personal');
  const [reminderMinutes, setReminderMinutes] = useState(15);
  const [filter, setFilter] = useState('all');
  const [sortMode, setSortMode] = useState('time_priority');
  const [error, setError] = useState('');
  const [sendingEmailId, setSendingEmailId] = useState(null);

  async function handleSendReminderEmail(item) {
    if (!item?.id || sendingEmailId) return;
    setSendingEmailId(item.id);
    playSound('send');
    try {
      const res = await api.sendScheduleReminderEmail(item.id);
      playSound('success');
      showSuccess(`Đã gửi nhắc lịch qua Email (${res?.to || 'hộp thư của bạn'}).`);
    } catch (err) {
      playSound('warning');
      showError(err?.message || 'Không thể gửi email nhắc lịch.');
    } finally {
      setSendingEmailId(null);
    }
  }

  function handleCreate(e) {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    setError('');
    const combined = new Date(`${dateStr}T${timeStr || '09:00'}`);
    if (Number.isNaN(combined.getTime())) {
      playSound('warning');
      setError('Thời gian bắt đầu không hợp lệ.');
      return;
    }

    setTitle('');
    setDescription('');
    playSound('success');
    workspace?.createSchedule({
      title: cleanTitle,
      description: description.trim(),
      startTime: combined.toISOString(),
      category,
      priority,
      reminderMinutes: Number(reminderMinutes)
    });
  }

  function handleToggle(item) {
    playSound(item.isCompleted ? 'toggleOff' : 'toggleOn');
    workspace?.toggleSchedule(item);
  }

  function handleDelete(item) {
    playSound('delete');
    workspace?.deleteSchedule(item);
  }

  const visible = useMemo(() => {
    const filtered = schedules.filter((s) => (filter === 'all' ? true : s.category === filter));
    const sorted = [...filtered].sort((a, b) => {
      if (Boolean(a.isCompleted) !== Boolean(b.isCompleted)) {
        return a.isCompleted ? 1 : -1;
      }
      const timeA = Date.parse(a.startTime) || 0;
      const timeB = Date.parse(b.startTime) || 0;
      const rankA = getPriorityMeta(a.priority).rank;
      const rankB = getPriorityMeta(b.priority).rank;
      if (sortMode === 'priority_time') {
        if (rankA !== rankB) return rankA - rankB;
        return timeA - timeB;
      }
      if (timeA !== timeB) return timeA - timeB;
      return rankA - rankB;
    });
    return sorted;
  }, [schedules, filter, sortMode]);

  const shown = compact ? visible.slice(0, 6) : visible;

  return (
    <div className="card">
      <div className="card-title">
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Calendar size={18} color="var(--primary)" /> Lịch hẹn
        </span>
        {!compact && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <select
              className="select"
              style={{ width: 195, padding: '6px 10px', fontSize: 13 }}
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value)}
            >
              <option value="time_priority">Xếp: Thời gian → Ưu tiên</option>
              <option value="priority_time">Xếp: Ưu tiên → Thời gian</option>
            </select>
            <select
              className="select"
              aria-label="Lọc lịch hẹn theo nhóm"
              style={{ width: 140, padding: '6px 10px', fontSize: 13 }}
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="all">Tất cả</option>
              <option value="work">Công việc</option>
              <option value="personal">Cá nhân</option>
              <option value="health">Sức khỏe</option>
              <option value="reminder">Nhắc nhở</option>
            </select>
          </div>
        )}
      </div>

      {error && <div className="error-box" role="alert">{error}</div>}

      <form onSubmit={handleCreate} style={{ display: 'grid', gap: 10, marginBottom: 16 }}>
        <div className="grid-2" style={{ gridTemplateColumns: 'minmax(0, 1fr) 150px', gap: 10 }}>
          <input
            className="input"
            aria-label="Tên lịch hẹn"
            placeholder="Tên lịch hẹn (VD: Họp đồ án)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <select className="select" aria-label="Nhóm lịch hẹn" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="personal">Cá nhân</option>
            <option value="work">Công việc</option>
            <option value="health">Sức khỏe</option>
            <option value="reminder">Nhắc nhở</option>
          </select>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8, alignItems: 'center' }}>
          <input
            type="date"
            aria-label="Ngày hẹn"
            className="input mono"
            value={dateStr}
            onChange={(e) => setDateStr(e.target.value)}
            required
          />
          <input
            type="time"
            aria-label="Giờ hẹn"
            className="input mono"
            value={timeStr}
            onChange={(e) => setTimeStr(e.target.value)}
            required
          />
          <select className="select" aria-label="Mức độ ưu tiên" value={priority} onChange={(e) => setPriority(e.target.value)}>
            {PRIORITY_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>{opt.label}</option>
            ))}
          </select>
          <button type="submit" className="btn btn-primary">
            <Plus size={16} /> Tạo lịch
          </button>
        </div>

        {!compact && (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 150px', gap: 10 }}>
            <input
              className="input"
              aria-label="Ghi chú thêm cho lịch hẹn"
              placeholder="Ghi chú thêm (tùy chọn)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <select
              className="select"
              aria-label="Thời gian nhắc trước"
              value={reminderMinutes}
              onChange={(e) => setReminderMinutes(Number(e.target.value))}
            >
              <option value={5}>Nhắc 5p</option>
              <option value={15}>Nhắc 15p</option>
              <option value={30}>Nhắc 30p</option>
              <option value={60}>Nhắc 1h</option>
            </select>
          </div>
        )}
      </form>

      <div className="bento-list">
        {shown.length === 0 ? (
          <EmptyStateCard icon={Calendar} title="Chưa có lịch hẹn nào." hint="Thêm lịch mới ở biểu mẫu phía trên hoặc nhấn Ctrl+K để AI lên lịch nhanh." />
        ) : (
          shown.map((item) => {
            const pMeta = getPriorityMeta(item.priority);
            return (
              <motion.div
                key={item._clientKey || item.id}
                className="list-item"
                initial={reduced ? false : { opacity: 0.94, y: 6 }}
                animate={{ opacity: item.isCompleted ? 0.58 : 1, y: 0 }}
                transition={{ ...SPRINGS.snappy }}
              >
                <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', flex: 1, minWidth: 0 }}>
                  <motion.button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    data-sound="none"
                    onClick={() => handleToggle(item)}
                    aria-label={`Đánh dấu ${item.title}`}
                    whileTap={{ scale: 0.88 }}
                    style={{ minWidth: 44, padding: 0, borderColor: 'transparent', color: item.isCompleted ? 'var(--success)' : 'var(--muted)' }}
                  >
                    {item.isCompleted ? <CheckCircle2 size={20} /> : <Circle size={20} />}
                  </motion.button>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, textDecoration: item.isCompleted ? 'line-through' : 'none' }}>
                      {item.title}
                    </div>
                    {item.description && <div className="muted" style={{ marginTop: 2, fontSize: 13 }}>{item.description}</div>}
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 6, flexWrap: 'wrap' }}>
                      <span className="muted mono" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12 }}>
                        <Clock size={12} /> {new Date(item.startTime).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                      </span>
                      <span className={`pill ${pMeta.pillClass}`}>{pMeta.label}</span>
                      <span className={`pill pill-${item.category}`}>{CATEGORY_LABELS[item.category] || item.category}</span>
                      {item.source === 'google_calendar' && (
                        <span className="pill pill-info">Google Calendar</span>
                      )}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                  <motion.button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    data-testid={`send-schedule-reminder-${item.id}`}
                    data-sound="none"
                    style={{ minWidth: 44, minHeight: 44, padding: 0 }}
                    onClick={() => handleSendReminderEmail(item)}
                    disabled={sendingEmailId === item.id}
                    title="Gửi nhắc qua Email"
                    aria-label={`Gửi nhắc qua Email cho ${item.title}`}
                    whileTap={{ scale: 0.92 }}
                  >
                    {sendingEmailId === item.id ? <Loader2 size={14} className="spin" /> : <Mail size={14} />}
                  </motion.button>
                  <motion.button
                    type="button"
                    className="btn btn-danger btn-sm"
                    data-sound="none"
                    style={{ minWidth: 44, minHeight: 44, padding: 0, flexShrink: 0 }}
                    onClick={() => handleDelete(item)}
                    aria-label={`Xóa lịch ${item.title}`}
                    whileTap={{ scale: 0.92 }}
                  >
                    <Trash2 size={14} />
                  </motion.button>
                </div>
              </motion.div>
            );
          })
        )}
      </div>
    </div>
  );
}
