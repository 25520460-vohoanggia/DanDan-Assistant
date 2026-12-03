import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Calendar,
  Plus,
  Trash2,
  CheckCircle2,
  Circle,
  Mail,
  Loader2,
  Search,
  X,
  LayoutGrid,
  List,
  ChevronDown
} from 'lucide-react';
import { api, getGoogleConnectRedirectUrl } from '../api';
import { useWorkspace } from '../context/WorkspaceContext';
import { useToast } from './ToastProvider';
import { useSound } from './SoundProvider';
import { EmptyStateCard, SPRINGS } from './MotionPrimitives';

const PRIORITY_OPTIONS = [
  { id: 'important_urgent', label: 'Quan trọng' },
  { id: 'not_important_urgent', label: 'Khẩn cấp' },
  { id: 'other', label: 'Thường' }
];

function addHoursToClock(hhmm, deltaHours = 1) {
  const m = String(hhmm || '').match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return '10:00';
  const totalMins = Math.min(23 * 60 + 59, Number(m[1]) * 60 + Number(m[2]) + deltaHours * 60);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(Math.floor(totalMins / 60))}:${pad(totalMins % 60)}`;
}

function defaultDateParts() {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  d.setMinutes(0, 0, 0);
  const pad = (n) => String(n).padStart(2, '0');
  const startClock = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return {
    dateStr: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    timeStr: startClock,
    endTimeStr: addHoursToClock(startClock, 1)
  };
}

function toLocalDateKey(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function formatDayMonth(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}`;
}

function formatClock(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function isGoogleItem(item) {
  return item?.source === 'google_calendar' || Boolean(item?.externalEventId || item?.externalId);
}

function isHighPriorityItem(item) {
  return item?.priority === 'important_urgent' || item?.priority === 'high';
}

function formatTimeBadge(item, includeDate = false) {
  const start = item?.startTime ? new Date(item.startTime) : null;
  if (!start || Number.isNaN(start.getTime())) return '--:--';
  const startClock = formatClock(start);
  const end = item?.endTime ? new Date(item.endTime) : null;
  const hasRange = end && !Number.isNaN(end.getTime()) && end.getTime() > start.getTime();
  const timePart = hasRange ? `${startClock} – ${formatClock(end)}` : startClock;
  return includeDate ? `${formatDayMonth(start)} · ${timePart}` : timePart;
}

export default function ScheduleSection({ schedules: propSchedules, compact = false }) {
  const workspace = useWorkspace();
  const schedules = workspace?.schedules ?? propSchedules ?? [];
  const { showSuccess, showError } = useToast();
  const { play: playSound } = useSound();
  const reduced = useReducedMotion();
  const init = useMemo(() => defaultDateParts(), []);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dateStr, setDateStr] = useState(init.dateStr);
  const [timeStr, setTimeStr] = useState(init.timeStr);
  const [endTimeStr, setEndTimeStr] = useState(init.endTimeStr);
  const [endTimeTouched, setEndTimeTouched] = useState(false);
  const [priority, setPriority] = useState('important_urgent');
  const [category, setCategory] = useState('personal');
  const [reminderMinutes, setReminderMinutes] = useState(15);
  const [error, setError] = useState('');
  const [sendingEmailId, setSendingEmailId] = useState(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [layoutMode, setLayoutMode] = useState('grid');
  const [pastExpanded, setPastExpanded] = useState(false);

  const googleConnected = Boolean(workspace?.googleStatus?.connected && workspace?.googleStatus?.hasCalendarScope);

  const { todayKey, todayLabel, tomorrowKey, tomorrowLabel } = useMemo(() => {
    const now = new Date();
    const todayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const tomorrowDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    return {
      todayKey: toLocalDateKey(todayDate),
      todayLabel: formatDayMonth(todayDate),
      tomorrowKey: toLocalDateKey(tomorrowDate),
      tomorrowLabel: formatDayMonth(tomorrowDate)
    };
  }, []);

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

    let combinedEnd = null;
    if (endTimeStr && String(endTimeStr).trim()) {
      combinedEnd = new Date(`${dateStr}T${endTimeStr}`);
      if (Number.isNaN(combinedEnd.getTime()) || combinedEnd.getTime() <= combined.getTime()) {
        playSound('warning');
        setError('Giờ kết thúc phải sau giờ bắt đầu.');
        return;
      }
    }

    setTitle('');
    setDescription('');
    setEndTimeTouched(false);
    setEndTimeStr(addHoursToClock(timeStr, 1));
    setShowCreateForm(false);
    playSound('success');
    workspace?.createSchedule({
      title: cleanTitle,
      description: description.trim(),
      startTime: combined.toISOString(),
      endTime: combinedEnd ? combinedEnd.toISOString() : null,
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

  const filterPills = useMemo(() => {
    let todayCount = 0;
    let googleCount = 0;
    let importantCount = 0;
    let pendingCount = 0;

    for (const s of schedules) {
      const d = s.startTime ? new Date(s.startTime) : null;
      if (d && !Number.isNaN(d.getTime()) && toLocalDateKey(d) === todayKey) todayCount += 1;
      if (isGoogleItem(s)) googleCount += 1;
      if (isHighPriorityItem(s)) importantCount += 1;
      if (!s.isCompleted) pendingCount += 1;
    }

    return [
      { id: 'all', label: 'Tất cả', count: schedules.length },
      { id: 'today', label: 'Hôm nay', count: todayCount },
      { id: 'google', label: 'Google Calendar', count: googleCount },
      { id: 'important', label: 'Quan trọng', count: importantCount },
      { id: 'pending', label: 'Chưa xong', count: pendingCount }
    ];
  }, [schedules, todayKey]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return schedules.filter((item) => {
      if (activeFilter === 'today') {
        const d = item.startTime ? new Date(item.startTime) : null;
        if (!d || Number.isNaN(d.getTime()) || toLocalDateKey(d) !== todayKey) return false;
      } else if (activeFilter === 'google') {
        if (!isGoogleItem(item)) return false;
      } else if (activeFilter === 'important') {
        if (!isHighPriorityItem(item)) return false;
      } else if (activeFilter === 'pending') {
        if (item.isCompleted) return false;
      }

      if (q) {
        const hayTitle = String(item.title || '').toLowerCase();
        const hayDesc = String(item.description || '').toLowerCase();
        if (!hayTitle.includes(q) && !hayDesc.includes(q)) return false;
      }
      return true;
    });
  }, [schedules, activeFilter, searchQuery, todayKey]);

  const shownItems = compact ? filteredItems.slice(0, 6) : filteredItems;

  const dayGroups = useMemo(() => {
    const buckets = { today: [], tomorrow: [], upcoming: [], past: [] };
    for (const item of shownItems) {
      const d = item.startTime ? new Date(item.startTime) : null;
      if (!d || Number.isNaN(d.getTime())) {
        buckets.upcoming.push(item);
        continue;
      }
      const key = toLocalDateKey(d);
      if (key === todayKey) buckets.today.push(item);
      else if (key === tomorrowKey) buckets.tomorrow.push(item);
      else if (key > tomorrowKey) buckets.upcoming.push(item);
      else buckets.past.push(item);
    }

    const byAsc = (a, b) => (Date.parse(a.startTime) || 0) - (Date.parse(b.startTime) || 0);
    const byDesc = (a, b) => (Date.parse(b.startTime) || 0) - (Date.parse(a.startTime) || 0);
    buckets.today.sort(byAsc);
    buckets.tomorrow.sort(byAsc);
    buckets.upcoming.sort(byAsc);
    buckets.past.sort(byDesc);

    const groups = [];
    if (buckets.today.length > 0) {
      groups.push({ id: 'today', label: `Hôm nay · ${todayLabel}`, items: buckets.today, showDateOnCard: false, muted: false });
    }
    if (buckets.tomorrow.length > 0) {
      groups.push({ id: 'tomorrow', label: `Ngày mai · ${tomorrowLabel}`, items: buckets.tomorrow, showDateOnCard: false, muted: false });
    }
    if (buckets.upcoming.length > 0) {
      groups.push({ id: 'upcoming', label: 'Sắp tới', items: buckets.upcoming, showDateOnCard: true, muted: false });
    }
    if (buckets.past.length > 0) {
      const firstPastDate = buckets.past[0]?.startTime ? new Date(buckets.past[0].startTime) : null;
      const singleDay =
        firstPastDate &&
        !Number.isNaN(firstPastDate.getTime()) &&
        buckets.past.every((item) => {
          const d = item.startTime ? new Date(item.startTime) : null;
          return d && !Number.isNaN(d.getTime()) && toLocalDateKey(d) === toLocalDateKey(firstPastDate);
        });
      const pastLabel = singleDay ? `Đã qua · ${formatDayMonth(firstPastDate)}` : 'Đã qua';
      groups.push({ id: 'past', label: pastLabel, items: buckets.past, showDateOnCard: !singleDay, muted: true });
    }
    return groups;
  }, [shownItems, todayKey, todayLabel, tomorrowKey, tomorrowLabel]);

  const hasNonPastItems = dayGroups.some((g) => g.id !== 'past');
  const shouldShowPastItems = pastExpanded || Boolean(searchQuery.trim()) || !hasNonPastItems;

  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="schedule-section-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Calendar size={18} aria-hidden="true" />
          <span style={{ fontWeight: 700, fontSize: 16 }}>Lịch trình & Sự kiện</span>
          <span className="muted mono" style={{ fontSize: 12.5 }}>
            ({filteredItems.length})
          </span>
        </div>

        {!compact && (
          <div className="schedule-head-controls">
            <div className="segmented" role="group" aria-label="Kiểu hiển thị lịch" data-testid="schedule-layout-switcher">
              <button
                type="button"
                className={`segmented-btn ${layoutMode === 'grid' ? 'active' : ''}`}
                data-testid="layout-grid-btn"
                data-sound="none"
                aria-pressed={layoutMode === 'grid'}
                onClick={() => {
                  if (layoutMode !== 'grid') playSound('tap');
                  setLayoutMode('grid');
                }}
              >
                <LayoutGrid size={14} aria-hidden="true" />
                <span>Bảng Box</span>
              </button>
              <button
                type="button"
                className={`segmented-btn ${layoutMode === 'compact' ? 'active' : ''}`}
                data-testid="layout-compact-btn"
                data-sound="none"
                aria-pressed={layoutMode === 'compact'}
                onClick={() => {
                  if (layoutMode !== 'compact') playSound('tap');
                  setLayoutMode('compact');
                }}
              >
                <List size={14} aria-hidden="true" />
                <span>Danh sách gọn</span>
              </button>
            </div>

            {!googleConnected && (
              <button
                type="button"
                className="schedule-connect-inline-link"
                data-testid="connect-google-calendar-link"
                data-sound="none"
                onClick={() => {
                  playSound('tap');
                  window.location.href = getGoogleConnectRedirectUrl();
                }}
              >
                Kết nối Google Calendar
              </button>
            )}

            <button
              type="button"
              className="btn btn-primary btn-sm"
              data-testid="toggle-schedule-form-btn"
              data-sound="none"
              aria-expanded={showCreateForm}
              onClick={() => {
                playSound(showCreateForm ? 'toggleOff' : 'toggleOn');
                setShowCreateForm((prev) => !prev);
              }}
            >
              {showCreateForm ? <X size={14} /> : <Plus size={14} />}
              <span>{showCreateForm ? 'Đóng' : 'Thêm lịch'}</span>
            </button>
          </div>
        )}
      </div>

      <AnimatePresence initial={false}>
        {showCreateForm && (
          <motion.form
            initial={reduced ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={reduced ? undefined : { opacity: 0, height: 0 }}
            transition={SPRINGS.fluid}
            onSubmit={handleCreate}
            className="schedule-create-drawer"
          >
            {error && (
              <div className="error-box" role="alert">
                {error}
              </div>
            )}
            <div className="schedule-create-row">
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

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8, alignItems: 'end' }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11.5, color: 'var(--muted)' }}>
                <span>Ngày hẹn</span>
                <input
                  type="date"
                  aria-label="Ngày hẹn"
                  className="input mono"
                  value={dateStr}
                  onChange={(e) => setDateStr(e.target.value)}
                  required
                />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11.5, color: 'var(--muted)' }}>
                <span>Giờ bắt đầu</span>
                <input
                  type="time"
                  aria-label="Giờ bắt đầu"
                  data-testid="schedule-start-time-input"
                  className="input mono"
                  value={timeStr}
                  onChange={(e) => {
                    const nextTime = e.target.value;
                    setTimeStr(nextTime);
                    if (!endTimeTouched || !endTimeStr) {
                      setEndTimeStr(addHoursToClock(nextTime, 1));
                    }
                  }}
                  required
                />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11.5, color: 'var(--muted)' }}>
                <span>Giờ kết thúc</span>
                <input
                  type="time"
                  aria-label="Giờ kết thúc"
                  data-testid="schedule-end-time-input"
                  className="input mono"
                  value={endTimeStr}
                  onChange={(e) => {
                    setEndTimeStr(e.target.value);
                    setEndTimeTouched(Boolean(e.target.value));
                  }}
                />
              </label>
              <select className="select" aria-label="Mức độ ưu tiên" value={priority} onChange={(e) => setPriority(e.target.value)}>
                {PRIORITY_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <button type="submit" className="btn btn-primary" data-testid="schedule-create-submit-btn">
                <Plus size={16} /> Tạo lịch
              </button>
            </div>

            {!compact && (
              <div className="schedule-create-row">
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
          </motion.form>
        )}
      </AnimatePresence>

      {!compact && (
        <div className="schedule-filter-toolbar" data-testid="schedule-filter-toolbar">
          <div className="schedule-search-wrap">
            <Search size={15} className="email-search-icon" aria-hidden="true" />
            <input
              type="search"
              className="input email-search-input schedule-search-input"
              data-testid="schedule-search-input"
              aria-label="Tìm lịch học, sự kiện, ghi chú"
              placeholder="Tìm lịch học, sự kiện, ghi chú..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="schedule-search-clear"
                aria-label="Xóa từ khóa tìm kiếm"
                onClick={() => setSearchQuery('')}
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div className="schedule-filter-pills" role="tablist" aria-label="Bộ lọc lịch trình" data-testid="schedule-filter-pills">
            {filterPills.map((pill) => (
              <button
                key={pill.id}
                type="button"
                role="tab"
                aria-selected={activeFilter === pill.id}
                data-testid={`schedule-filter-${pill.id}`}
                data-sound="none"
                className={`schedule-filter-pill ${activeFilter === pill.id ? 'active' : ''}`}
                onClick={() => {
                  if (activeFilter !== pill.id) playSound('tap');
                  setActiveFilter(pill.id);
                }}
              >
                <span>{pill.label}</span>
                <span className="schedule-filter-count mono">{pill.count}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {dayGroups.length === 0 ? (
        <EmptyStateCard
          icon={Calendar}
          title={schedules.length === 0 ? 'Chưa có lịch hẹn nào.' : 'Không tìm thấy lịch phù hợp.'}
          hint={
            schedules.length === 0
              ? 'Bấm Thêm lịch ở trên, đồng bộ Google Calendar hoặc nhấn Ctrl+K để AI lên lịch nhanh.'
              : 'Thử xóa từ khóa tìm kiếm hoặc chọn bộ lọc Tất cả để xem toàn bộ lịch trình.'
          }
        />
      ) : (
        <div className="schedule-groups-stack" data-testid="schedule-groups-stack">
          {dayGroups.map((group) => {
            const isPastGroup = group.id === 'past';
            const isExpanded = !isPastGroup || shouldShowPastItems;

            return (
              <section
                key={group.id}
                className={`schedule-day-group ${group.muted ? 'is-muted' : ''}`}
                data-testid={`schedule-group-${group.id}`}
              >
                {isPastGroup && hasNonPastItems && !searchQuery.trim() ? (
                  <button
                    type="button"
                    className="schedule-day-header is-collapsible"
                    data-testid="toggle-past-schedules-btn"
                    data-sound="none"
                    aria-expanded={isExpanded}
                    onClick={() => {
                      playSound(isExpanded ? 'toggleOff' : 'toggleOn');
                      setPastExpanded((prev) => !prev);
                    }}
                  >
                    <span className="schedule-day-label">
                      <span>{group.label}</span>
                      <span className="schedule-day-count mono">({group.items.length})</span>
                    </span>
                    <ChevronDown
                      size={15}
                      style={{
                        transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                        transition: 'transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)'
                      }}
                    />
                  </button>
                ) : (
                  <div className="schedule-day-header">
                    <span className="schedule-day-label">
                      <span>{group.label}</span>
                      <span className="schedule-day-count mono">({group.items.length})</span>
                    </span>
                  </div>
                )}

                {isExpanded && (
                  <div
                    className={layoutMode === 'compact' ? 'schedule-compact-list' : 'schedule-box-grid'}
                    data-testid={`schedule-container-${group.id}`}
                  >
                    {group.items.map((item) => {
                      const fromGoogle = isGoogleItem(item);
                      const highPriority = isHighPriorityItem(item);
                      const timeText = formatTimeBadge(item, group.showDateOnCard);

                      if (layoutMode === 'compact') {
                        return (
                          <div
                            key={item._clientKey || item.id}
                            className={`schedule-compact-row ${item.isCompleted ? 'is-completed' : ''}`}
                            data-testid="schedule-compact-row"
                          >
                            <button
                              type="button"
                              className="schedule-check-btn"
                              data-sound="none"
                              onClick={() => handleToggle(item)}
                              aria-label={`Đánh dấu ${item.title}`}
                            >
                              {item.isCompleted ? <CheckCircle2 size={18} /> : <Circle size={18} />}
                            </button>
                            <span className="schedule-time-pill mono">{timeText}</span>
                            <div className="schedule-compact-main">
                              <div className="schedule-box-title">{item.title}</div>
                              {item.description && <div className="schedule-compact-desc muted">{item.description}</div>}
                            </div>
                            <div className="schedule-compact-meta">
                              <span className={`schedule-source-badge ${fromGoogle ? 'is-google' : ''}`}>
                                {fromGoogle && <Calendar size={11} aria-hidden="true" />}
                                <span>{fromGoogle ? 'Google Calendar' : 'DanDan'}</span>
                              </span>
                              {highPriority && <span className="pill pill-important">Quan trọng</span>}
                            </div>
                            <div className="schedule-card-actions">
                              <button
                                type="button"
                                className="schedule-icon-btn"
                                data-testid={`send-schedule-reminder-${item.id}`}
                                data-sound="none"
                                onClick={() => handleSendReminderEmail(item)}
                                disabled={sendingEmailId === item.id}
                                title="Gửi nhắc qua Email"
                                aria-label={`Gửi nhắc qua Email cho ${item.title}`}
                              >
                                {sendingEmailId === item.id ? <Loader2 size={15} className="spin" /> : <Mail size={15} />}
                              </button>
                              <button
                                type="button"
                                className="schedule-icon-btn is-danger"
                                data-sound="none"
                                onClick={() => handleDelete(item)}
                                title="Xóa lịch"
                                aria-label={`Xóa lịch ${item.title}`}
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </div>
                        );
                      }

                      return (
                        <motion.article
                          key={item._clientKey || item.id}
                          className={`schedule-card-box ${item.isCompleted ? 'is-completed' : ''}`}
                          data-testid="schedule-card-box"
                          initial={reduced ? false : { opacity: 0.94, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ ...SPRINGS.snappy }}
                        >
                          <div className="schedule-box-top">
                            <span className="schedule-time-pill mono">{timeText}</span>
                            <div className="schedule-box-tags">
                              <span className={`schedule-source-badge ${fromGoogle ? 'is-google' : ''}`}>
                                {fromGoogle && <Calendar size={11} aria-hidden="true" />}
                                <span>{fromGoogle ? 'Google Calendar' : 'DanDan'}</span>
                              </span>
                              {highPriority && <span className="pill pill-important">Quan trọng</span>}
                            </div>
                          </div>

                          <div className="schedule-box-body">
                            <h3 className="schedule-box-title">{item.title}</h3>
                            {item.description && <p className="schedule-box-desc">{item.description}</p>}
                          </div>

                          <div className="schedule-box-footer">
                            <button
                              type="button"
                              className={`schedule-status-toggle ${item.isCompleted ? 'is-done' : ''}`}
                              data-testid={`toggle-schedule-${item.id}`}
                              data-sound="none"
                              onClick={() => handleToggle(item)}
                              aria-label={item.isCompleted ? `Bỏ hoàn thành ${item.title}` : `Hoàn thành ${item.title}`}
                            >
                              {item.isCompleted ? <CheckCircle2 size={16} /> : <Circle size={16} />}
                              <span>{item.isCompleted ? 'Đã xong' : 'Hoàn thành'}</span>
                            </button>

                            <div className="schedule-card-actions">
                              <button
                                type="button"
                                className="schedule-icon-btn"
                                data-testid={`send-schedule-reminder-${item.id}`}
                                data-sound="none"
                                onClick={() => handleSendReminderEmail(item)}
                                disabled={sendingEmailId === item.id}
                                title="Gửi nhắc qua Email"
                                aria-label={`Gửi nhắc qua Email cho ${item.title}`}
                              >
                                {sendingEmailId === item.id ? <Loader2 size={15} className="spin" /> : <Mail size={15} />}
                              </button>
                              <button
                                type="button"
                                className="schedule-icon-btn is-danger"
                                data-sound="none"
                                onClick={() => handleDelete(item)}
                                title="Xóa lịch"
                                aria-label={`Xóa lịch ${item.title}`}
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </div>
                        </motion.article>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
