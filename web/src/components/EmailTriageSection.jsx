import React, { useCallback, useEffect, useState } from 'react';
import {
  Mail,
  RefreshCw,
  AlertTriangle,
  CalendarPlus,
  X,
  Plus,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Send
} from 'lucide-react';
import {
  getToken,
  fetchEmails,
  syncEmails,
  ingestEmail,
  confirmEmailEvent,
  dismissEmailEvent
} from '../api';

const CATEGORIES = ['Tất cả', 'Quan trọng', 'Công việc', 'Hóa đơn', 'Khuyến mãi'];

const CATEGORY_PILL_CLASS = {
  'Quan trọng': 'pill-important',
  'Công việc': 'pill-work',
  'Hóa đơn': 'pill-invoice',
  'Khuyến mãi': 'pill-promo',
  'Khác': 'pill-info'
};

const PRIORITY_LABELS = {
  high: { label: 'Ưu tiên cao', color: '#fca5a5' },
  normal: { label: 'Bình thường', color: '#94a3b8' },
  low: { label: 'Thấp', color: '#64748b' }
};

function toDateTimeLocalValue(isoString) {
  const d = isoString ? new Date(isoString) : new Date(Date.now() + 24 * 60 * 60 * 1000);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDateTime(isoString) {
  if (!isoString) return '--';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '--';
  return d.toLocaleString('vi-VN');
}

export default function EmailTriageSection({
  onScheduleCreated,
  compact = false,
  refreshTrigger = 0,
  onPendingCountChange,
  onOpenFull
}) {
  const [emails, setEmails] = useState([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [countsByCategory, setCountsByCategory] = useState({});
  const [categoryFilter, setCategoryFilter] = useState('Tất cả');
  const [pendingOnly, setPendingOnly] = useState(false);

  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [submittingIngest, setSubmittingIngest] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [showIngestForm, setShowIngestForm] = useState(false);
  const [sender, setSender] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  const [drafts, setDrafts] = useState({});

  const loadEmails = useCallback(async () => {
    setError('');
    try {
      const data = await fetchEmails(getToken(), {
        category: categoryFilter !== 'Tất cả' ? categoryFilter : undefined,
        proposalStatus: pendingOnly ? 'pending' : undefined
      });
      const list = Array.isArray(data.emails) ? data.emails : [];
      setEmails(list);
      const nextPending = data.pendingEventCount ?? list.filter((e) => e.proposalStatus === 'pending').length;
      setPendingCount(nextPending);
      setCountsByCategory(data.countsByCategory || {});
      if (onPendingCountChange) {
        onPendingCountChange(nextPending);
      }

      setDrafts((prev) => {
        const next = { ...prev };
        list.forEach((email) => {
          if (email.extractedEvent && !next[email.id]) {
            next[email.id] = {
              title: email.extractedEvent.title || email.subject || 'Lịch hẹn từ Email',
              startTime: toDateTimeLocalValue(email.extractedEvent.startTime),
              category: email.extractedEvent.category || 'work',
              reminderMinutes: email.extractedEvent.reminderMinutes ?? 15
            };
          }
        });
        return next;
      });
    } catch (err) {
      setError(err.message || 'Không tải được danh sách email.');
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, pendingOnly, onPendingCountChange]);

  useEffect(() => {
    loadEmails();
  }, [loadEmails, refreshTrigger]);

  function updateDraft(emailId, field, value) {
    setDrafts((prev) => ({
      ...prev,
      [emailId]: {
        ...(prev[emailId] || {}),
        [field]: value
      }
    }));
  }

  async function handleSync() {
    setSyncing(true);
    setError('');
    setMessage('');
    try {
      const res = await syncEmails(getToken());
      setMessage(`Đã quét hộp thư (${res.source || 'sync'}): thêm ${res.addedCount ?? 0} email mới.`);
      await loadEmails();
    } catch (err) {
      setError(err.message || 'Không thể quét hộp thư.');
    } finally {
      setSyncing(false);
    }
  }

  function handleFillSample() {
    setSender('hr@congty-abc.vn');
    setSubject('Thư mời họp Review Quý 4 & Lịch khám sức khỏe');
    setBody('Chào bạn, mời bạn tham gia buổi họp Review Quý 4 vào 14:30 ngày mai tại phòng họp tầng 5. Vui lòng xác nhận tham dự.');
  }

  async function handleIngest(e) {
    e.preventDefault();
    if (!subject.trim() && !body.trim()) return;
    setSubmittingIngest(true);
    setError('');
    setMessage('');
    try {
      const res = await ingestEmail(getToken(), {
        sender: sender.trim() || 'custom@lifeos.local',
        subject: subject.trim() || '(Không có tiêu đề)',
        body: body.trim(),
        receivedAt: new Date().toISOString()
      });
      setMessage(`Đã phân tích và lưu ${res.addedCount ?? 1} email vào hộp thư thông minh.`);
      setSender('');
      setSubject('');
      setBody('');
      setShowIngestForm(false);
      await loadEmails();
    } catch (err) {
      setError(err.message || 'Không thể phân tích email.');
    } finally {
      setSubmittingIngest(false);
    }
  }

  async function handleConfirmEvent(email) {
    setBusyId(email.id);
    setError('');
    setMessage('');
    try {
      const draft = drafts[email.id] || {};
      const overrides = {
        title: (draft.title || email.extractedEvent?.title || email.subject || '').trim(),
        startTime: draft.startTime
          ? new Date(draft.startTime).toISOString()
          : email.extractedEvent?.startTime,
        category: draft.category || email.extractedEvent?.category || 'work',
        reminderMinutes: Number(draft.reminderMinutes ?? email.extractedEvent?.reminderMinutes ?? 15)
      };
      const res = await confirmEmailEvent(getToken(), email.id, overrides);
      setMessage(`Đã xác nhận thêm "${res.schedule?.title || overrides.title}" vào Lịch hẹn!`);
      await loadEmails();
      if (onScheduleCreated) {
        await onScheduleCreated();
      }
    } catch (err) {
      setError(err.message || 'Không thể thêm lịch hẹn từ email.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDismissEvent(emailId) {
    setBusyId(emailId);
    setError('');
    setMessage('');
    try {
      await dismissEmailEvent(getToken(), emailId);
      setMessage('Đã bỏ qua đề xuất lịch hẹn từ email.');
      await loadEmails();
    } catch (err) {
      setError(err.message || 'Không thể bỏ qua đề xuất lịch.');
    } finally {
      setBusyId(null);
    }
  }

  const shownEmails = compact ? emails.slice(0, 3) : emails;

  return (
    <div className="card">
      <div className="card-title">
        <span style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
          <Mail size={18} color="#a5b4fc" />
          Phân loại Email & Đề xuất Lịch hẹn
        </span>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-primary"
            style={{ padding: '7px 12px', fontSize: 12.5 }}
            onClick={handleSync}
            disabled={syncing}
          >
            <RefreshCw size={14} className={syncing ? 'spin' : ''} />
            {syncing ? 'Đang quét...' : 'Quét hộp thư (Sync)'}
          </button>
          {!compact && (
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '7px 12px', fontSize: 12.5 }}
              onClick={() => setShowIngestForm((v) => !v)}
            >
              <Plus size={14} /> Thử Email tùy chỉnh {showIngestForm ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
          )}
          {compact && onOpenFull && (
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '7px 12px', fontSize: 12.5 }}
              onClick={onOpenFull}
            >
              Xem hộp thư
            </button>
          )}
        </div>
      </div>

      {pendingCount > 0 && (
        <div className="warning-banner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <AlertTriangle size={18} color="#fbbf24" style={{ flexShrink: 0 }} />
            <div>
              <strong>Phát hiện lịch hẹn từ Email — Chờ xác nhận</strong>
              <div style={{ fontSize: 12.5, opacity: 0.9, marginTop: 2 }}>
                Có {pendingCount} email chứa thông tin lịch hẹn / hạn chót cần bạn duyệt trước khi đưa vào Lịch.
              </div>
            </div>
          </div>
          {!compact && (
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '6px 11px', fontSize: 12 }}
              onClick={() => setPendingOnly((v) => !v)}
            >
              {pendingOnly ? 'Hiện tất cả Email' : `Lọc ${pendingCount} lịch chờ duyệt`}
            </button>
          )}
        </div>
      )}

      {!compact && showIngestForm && (
        <form
          onSubmit={handleIngest}
          style={{
            padding: 16,
            borderRadius: 13,
            background: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid var(--border-strong)',
            marginBottom: 16,
            display: 'grid',
            gap: 10
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <span style={{ fontWeight: 600, fontSize: 14 }}>Dán & kiểm thử phân loại Email tiếng Việt</span>
            <button type="button" className="btn btn-secondary" style={{ padding: '5px 10px', fontSize: 12 }} onClick={handleFillSample}>
              Điền mẫu nhanh
            </button>
          </div>
          <div className="grid-2">
            <input
              className="input"
              placeholder="Người gửi (vd: hr@congty.vn)"
              value={sender}
              onChange={(e) => setSender(e.target.value)}
            />
            <input
              className="input"
              placeholder="Tiêu đề Email (vd: Mời họp dự án lúc 14:00 ngày 30/11)"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              required
            />
          </div>
          <textarea
            className="textarea"
            rows={3}
            placeholder="Nội dung Email cần AI trích xuất thời gian & phân loại..."
            value={body}
            onChange={(e) => setBody(e.target.value)}
            required
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setShowIngestForm(false)}>
              Đóng
            </button>
            <button type="submit" className="btn btn-primary" disabled={submittingIngest}>
              <Send size={14} /> {submittingIngest ? 'Đang phân tích...' : 'Phân tích & Nhập Email'}
            </button>
          </div>
        </form>
      )}

      {!compact && (
        <div className="filter-pills" style={{ marginBottom: 16 }}>
          {CATEGORIES.map((cat) => {
            const count = cat === 'Tất cả' ? undefined : countsByCategory[cat];
            return (
              <button
                key={cat}
                type="button"
                className={`filter-pill ${categoryFilter === cat ? 'active' : ''}`}
                onClick={() => setCategoryFilter(cat)}
              >
                {cat}
                {typeof count === 'number' ? ` (${count})` : ''}
              </button>
            );
          })}
        </div>
      )}

      {error && <div className="error-box">{error}</div>}
      {message && <div className="success-box">{message}</div>}

      {loading ? (
        <div className="muted" style={{ padding: '12px 0' }}>Đang tải hộp thư thông minh...</div>
      ) : shownEmails.length === 0 ? (
        <div className="muted" style={{ padding: '14px 0' }}>
          Chưa có email nào trong mục này. Bấm &ldquo;Quét hộp thư (Sync)&rdquo; để kiểm tra email mới!
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {shownEmails.map((email) => {
            const draft = drafts[email.id] || {};
            const priorityMeta = PRIORITY_LABELS[email.priority] || PRIORITY_LABELS.normal;
            const catClass = CATEGORY_PILL_CLASS[email.category] || 'pill-info';
            const isPending = email.proposalStatus === 'pending' && email.extractedEvent;

            return (
              <div
                key={email.id}
                className="list-item"
                style={{
                  flexDirection: 'column',
                  alignItems: 'stretch',
                  gap: 9,
                  borderColor: isPending ? 'rgba(245, 158, 11, 0.42)' : undefined
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 7 }}>
                      <span className={`pill ${catClass}`}>{email.category || 'Khác'}</span>
                      <span className="muted" style={{ fontSize: 12, color: priorityMeta.color, fontWeight: 500 }}>
                        • {priorityMeta.label}
                      </span>
                      <span className="muted" style={{ fontSize: 12 }}>• {email.sender}</span>
                      <span className="muted" style={{ fontSize: 12 }}>• {formatDateTime(email.receivedAt || email.createdAt)}</span>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: 15.5, letterSpacing: '-0.01em' }}>{email.subject}</div>
                  </div>

                  {email.proposalStatus === 'confirmed' && (
                    <span className="pill pill-personal">
                      <CheckCircle2 size={13} /> Đã thêm vào Lịch
                    </span>
                  )}
                  {email.proposalStatus === 'dismissed' && (
                    <span className="pill pill-promo">Đã bỏ qua</span>
                  )}
                </div>

                <div className="muted" style={{ lineHeight: 1.55, color: '#cbd5e1' }}>
                  {compact ? (email.snippet || email.body) : (email.body || email.snippet)}
                </div>

                {isPending && (
                  <div className="event-proposal-box">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                      <span style={{ fontWeight: 700, fontSize: 13.5, color: '#e0e7ff', display: 'flex', alignItems: 'center', gap: 6 }}>
                        <CalendarPlus size={15} color="#818cf8" />
                        Đề xuất lịch hẹn trích xuất từ Email
                      </span>
                      {email.extractedEvent?.reason && (
                        <span className="muted" style={{ fontSize: 12 }}>
                          {email.extractedEvent.reason}
                          {email.extractedEvent.confidence ? ` (${Math.round(email.extractedEvent.confidence * 100)}%)` : ''}
                        </span>
                      )}
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: compact ? '1fr' : '1.4fr 1fr 130px 130px', gap: 8, marginBottom: 10 }}>
                      <input
                        className="input"
                        value={draft.title ?? email.extractedEvent.title ?? ''}
                        onChange={(e) => updateDraft(email.id, 'title', e.target.value)}
                        placeholder="Tên lịch hẹn"
                      />
                      <input
                        type="datetime-local"
                        className="input"
                        value={draft.startTime ?? toDateTimeLocalValue(email.extractedEvent.startTime)}
                        onChange={(e) => updateDraft(email.id, 'startTime', e.target.value)}
                      />
                      <select
                        className="select"
                        value={draft.category ?? email.extractedEvent.category ?? 'work'}
                        onChange={(e) => updateDraft(email.id, 'category', e.target.value)}
                      >
                        <option value="work">Công việc</option>
                        <option value="personal">Cá nhân</option>
                        <option value="health">Sức khỏe</option>
                        <option value="reminder">Nhắc nhở</option>
                      </select>
                      <select
                        className="select"
                        value={draft.reminderMinutes ?? email.extractedEvent.reminderMinutes ?? 15}
                        onChange={(e) => updateDraft(email.id, 'reminderMinutes', Number(e.target.value))}
                      >
                        <option value={5}>Nhắc 5p</option>
                        <option value={15}>Nhắc 15p</option>
                        <option value={30}>Nhắc 30p</option>
                        <option value={60}>Nhắc 1h</option>
                      </select>
                    </div>

                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-success"
                        style={{ padding: '7px 14px', fontSize: 13 }}
                        onClick={() => handleConfirmEvent(email)}
                        disabled={busyId === email.id}
                      >
                        <CalendarPlus size={14} /> Xác nhận thêm vào Lịch
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ padding: '7px 14px', fontSize: 13 }}
                        onClick={() => handleDismissEvent(email.id)}
                        disabled={busyId === email.id}
                      >
                        <X size={14} /> Bỏ qua
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
