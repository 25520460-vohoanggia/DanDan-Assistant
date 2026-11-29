import React, { useMemo, useState } from 'react';
import { Calendar, Plus, Trash2, CheckCircle2, Circle, Clock } from 'lucide-react';
import { api } from '../api';

const CATEGORY_LABELS = {
  work: 'Công việc',
  personal: 'Cá nhân',
  health: 'Sức khỏe',
  reminder: 'Nhắc nhở'
};

const PRIORITY_OPTIONS = [
  { id: 'important_urgent', label: 'Quan trọng & khẩn cấp', rank: 1, pillClass: 'pill-important' },
  { id: 'not_important_urgent', label: 'Không quan trọng & khẩn cấp', rank: 2, pillClass: 'pill-invoice' },
  { id: 'other', label: 'Khác', rank: 3, pillClass: 'pill-info' }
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

export default function ScheduleSection({ schedules, onReload, compact = false }) {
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
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleCreate(e) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setError('');
    try {
      const combined = new Date(`${dateStr}T${timeStr || '09:00'}`);
      await api.createSchedule({
        title: title.trim(),
        description: description.trim(),
        startTime: combined.toISOString(),
        category,
        priority,
        reminderMinutes: Number(reminderMinutes)
      });
      setTitle('');
      setDescription('');
      await onReload();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(item) {
    await api.updateSchedule(item.id, { isCompleted: !item.isCompleted });
    await onReload();
  }

  async function handleDelete(id) {
    await api.deleteSchedule(id);
    await onReload();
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
          <Calendar size={18} color="#818cf8" /> Lịch hẹn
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

      {error && <div className="error-box">{error}</div>}

      <form onSubmit={handleCreate} style={{ display: 'grid', gap: 10, marginBottom: 16 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 160px', gap: 10 }}>
          <input
            className="input"
            placeholder="Lịch hẹn (vd: Họp dự án, Uống thuốc...)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="personal">Cá nhân</option>
            <option value="work">Công việc</option>
            <option value="health">Sức khỏe</option>
            <option value="reminder">Nhắc nhở</option>
          </select>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 130px 1fr auto', gap: 8, alignItems: 'center' }}>
          <input
            type="date"
            className="input"
            value={dateStr}
            onChange={(e) => setDateStr(e.target.value)}
            required
          />
          <span className="muted" style={{ fontWeight: 700 }}>=&gt;</span>
          <input
            type="time"
            className="input"
            value={timeStr}
            onChange={(e) => setTimeStr(e.target.value)}
            required
          />
          <select className="select" value={priority} onChange={(e) => setPriority(e.target.value)}>
            {PRIORITY_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>{opt.label}</option>
            ))}
          </select>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            <Plus size={16} /> Tạo lịch hẹn
          </button>
        </div>

        {!compact && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 160px', gap: 10 }}>
            <input
              className="input"
              placeholder="Ghi chú thêm (tùy chọn)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <select
              className="select"
              value={reminderMinutes}
              onChange={(e) => setReminderMinutes(Number(e.target.value))}
            >
              <option value={5}>Nhắc trước 5p</option>
              <option value={15}>Nhắc trước 15p</option>
              <option value={30}>Nhắc trước 30p</option>
              <option value={60}>Nhắc trước 1h</option>
            </select>
          </div>
        )}
      </form>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {shown.length === 0 ? (
          <div className="muted" style={{ padding: '12px 0' }}>Chưa có lịch hẹn nào. Hãy tạo lịch đầu tiên ở trên!</div>
        ) : (
          shown.map((item) => {
            const pMeta = getPriorityMeta(item.priority);
            return (
              <div key={item.id} className="list-item" style={{ opacity: item.isCompleted ? 0.6 : 1 }}>
                <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                  <button
                    type="button"
                    onClick={() => handleToggle(item)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 2, color: item.isCompleted ? '#10b981' : '#94a3b8' }}
                  >
                    {item.isCompleted ? <CheckCircle2 size={20} /> : <Circle size={20} />}
                  </button>
                  <div>
                    <div style={{ fontWeight: 600, textDecoration: item.isCompleted ? 'line-through' : 'none' }}>
                      {item.title}
                    </div>
                    {item.description && <div className="muted" style={{ marginTop: 2 }}>{item.description}</div>}
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 6, flexWrap: 'wrap' }}>
                      <span className="muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Clock size={12} /> {new Date(item.startTime).toLocaleString('vi-VN')}
                      </span>
                      <span className={`pill ${pMeta.pillClass}`}>{pMeta.label}</span>
                      <span className={`pill pill-${item.category}`}>{CATEGORY_LABELS[item.category] || item.category}</span>
                      {item.source === 'google_calendar' && (
                        <span className="pill" style={{ background: 'rgba(56, 189, 248, 0.18)', color: '#7dd3fc' }}>
                          Google Calendar
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-danger"
                  style={{ padding: '6px 9px' }}
                  onClick={() => handleDelete(item.id)}
                  title="Xóa lịch hẹn"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
