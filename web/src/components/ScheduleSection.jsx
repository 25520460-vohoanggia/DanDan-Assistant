import React, { useState } from 'react';
import { Calendar, Plus, Trash2, CheckCircle2, Circle, Clock } from 'lucide-react';
import { api } from '../api';

const CATEGORY_LABELS = {
  work: 'Công việc',
  personal: 'Cá nhân',
  health: 'Sức khỏe',
  reminder: 'Nhắc nhở'
};

function defaultDateTimeLocal() {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  d.setMinutes(0, 0, 0);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function ScheduleSection({ schedules, onReload, compact = false }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startTime, setStartTime] = useState(defaultDateTimeLocal());
  const [category, setCategory] = useState('personal');
  const [reminderMinutes, setReminderMinutes] = useState(15);
  const [filter, setFilter] = useState('all');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleCreate(e) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setError('');
    try {
      await api.createSchedule({
        title: title.trim(),
        description: description.trim(),
        startTime: new Date(startTime).toISOString(),
        category,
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

  const visible = schedules.filter((s) => (filter === 'all' ? true : s.category === filter));
  const shown = compact ? visible.slice(0, 6) : visible;

  return (
    <div className="card">
      <div className="card-title">
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Calendar size={18} color="#818cf8" /> Lịch hẹn & Thời khóa biểu
        </span>
        {!compact && (
          <select
            className="select"
            style={{ width: 150, padding: '6px 10px', fontSize: 13 }}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">Tất cả</option>
            <option value="work">Công việc</option>
            <option value="personal">Cá nhân</option>
            <option value="health">Sức khỏe</option>
            <option value="reminder">Nhắc nhở</option>
          </select>
        )}
      </div>

      {error && <div className="error-box">{error}</div>}

      <form onSubmit={handleCreate} style={{ display: 'grid', gap: 10, marginBottom: 16 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 160px', gap: 10 }}>
          <input
            className="input"
            placeholder="Thêm lịch hẹn mới (vd: Họp dự án, Uống thuốc...)"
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

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 140px auto', gap: 10 }}>
          <input
            type="datetime-local"
            className="input"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            required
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
          <button type="submit" className="btn btn-primary" disabled={saving}>
            <Plus size={16} /> Thêm
          </button>
        </div>

        {!compact && (
          <input
            className="input"
            placeholder="Ghi chú thêm (tùy chọn)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        )}
      </form>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {shown.length === 0 ? (
          <div className="muted" style={{ padding: '12px 0' }}>Chưa có lịch hẹn nào. Hãy tạo lịch đầu tiên ở trên!</div>
        ) : (
          shown.map((item) => (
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
          ))
        )}
      </div>
    </div>
  );
}
