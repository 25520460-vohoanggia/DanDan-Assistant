import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
  Send,
  Settings,
  Search,
  Trash2,
  Archive,
  ArchiveRestore,
  Eye,
  EyeOff,
  PlugZap,
  Unplug,
  ShieldAlert,
  Sparkles,
  Loader2
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { useSound } from './SoundProvider';
import { useToast } from './ToastProvider';
import { analyzeScamHeuristic } from '../services/edgeAiHeuristics';
import {
  getToken,
  syncEmails,
  fetchEmailSettings,
  saveEmailSettings,
  testEmailSettings,
  deleteEmailSettings,
  archiveEmail,
  deleteEmail,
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
  high: { label: 'Ưu tiên cao', color: 'var(--danger)' },
  normal: { label: 'Bình thường', color: 'var(--muted)' },
  low: { label: 'Thấp', color: '#64748b' }
};

const PRESET_HOSTS = {
  gmail: { host: 'imap.gmail.com', port: 993, useTls: true },
  outlook: { host: 'outlook.office365.com', port: 993, useTls: true },
  yahoo: { host: 'imap.mail.yahoo.com', port: 993, useTls: true },
  icloud: { host: 'imap.mail.me.com', port: 993, useTls: true },
  custom: { host: '', port: 993, useTls: true }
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
  onPendingCountChange,
  onOpenFull
}) {
  const workspace = useWorkspace();
  const { play: playSound } = useSound();
  const { showSuccess, showError } = useToast();
  const allEmails = workspace?.emails ?? [];
  const [categoryFilter, setCategoryFilter] = useState('Tất cả');
  const [pendingOnly, setPendingOnly] = useState(false);
  const [highPriorityOnly, setHighPriorityOnly] = useState(false);
  const [archivedMode, setArchivedMode] = useState('active');
  const [searchText, setSearchText] = useState('');

  const [syncing, setSyncing] = useState(false);
  const [runningAutopilot, setRunningAutopilot] = useState(false);
  const [submittingIngest, setSubmittingIngest] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [showIngestForm, setShowIngestForm] = useState(false);
  const [sender, setSender] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  const [showImapPanel, setShowImapPanel] = useState(false);
  const [imapStatus, setImapStatus] = useState(null);
  const [imapProvider, setImapProvider] = useState('gmail');
  const [imapHost, setImapHost] = useState('imap.gmail.com');
  const [imapPort, setImapPort] = useState(993);
  const [imapEmail, setImapEmail] = useState('');
  const [imapPassword, setImapPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [testingImap, setTestingImap] = useState(false);
  const [savingImap, setSavingImap] = useState(false);

  const [drafts, setDrafts] = useState({});

  const { emails, pendingCount, archivedCount, highPriorityCount, countsByCategory } = useMemo(() => {
    const active = allEmails.filter((e) => !e.isArchived);
    const archived = allEmails.filter((e) => Boolean(e.isArchived));
    const counts = { 'Tất cả': active.length };
    active.forEach((e) => {
      const cat = e.category || 'Khác';
      counts[cat] = (counts[cat] || 0) + 1;
    });
    const q = searchText.trim().toLowerCase();
    const list = allEmails.filter((e) => {
      if (archivedMode === 'only' && !e.isArchived) return false;
      if (archivedMode === 'active' && e.isArchived) return false;
      if (categoryFilter !== 'Tất cả' && e.category !== categoryFilter) return false;
      if (pendingOnly && e.proposalStatus !== 'pending') return false;
      if (highPriorityOnly && e.priority !== 'high') return false;
      if (!q) return true;
      return (
        String(e.sender || '').toLowerCase().includes(q) ||
        String(e.subject || '').toLowerCase().includes(q) ||
        String(e.snippet || '').toLowerCase().includes(q)
      );
    });
    return {
      emails: list,
      pendingCount: active.filter((e) => e.proposalStatus === 'pending').length,
      archivedCount: archived.length,
      highPriorityCount: active.filter((e) => e.priority === 'high').length,
      countsByCategory: counts
    };
  }, [allEmails, categoryFilter, pendingOnly, highPriorityOnly, archivedMode, searchText]);

  useEffect(() => {
    if (onPendingCountChange) {
      onPendingCountChange(pendingCount);
    }
  }, [pendingCount, onPendingCountChange]);

  useEffect(() => {
    setDrafts((prev) => {
      const next = { ...prev };
      let changed = false;
      allEmails.forEach((email) => {
        if (email.extractedEvent && !next[email.id]) {
          changed = true;
          next[email.id] = {
            title: email.extractedEvent.title || email.subject || 'Lịch hẹn từ Email',
            startTime: toDateTimeLocalValue(email.extractedEvent.startTime),
            category: email.extractedEvent.category || 'work',
            reminderMinutes: email.extractedEvent.reminderMinutes ?? 15
          };
        }
      });
      return changed ? next : prev;
    });
  }, [allEmails]);

  const loadImapSettings = useCallback(async () => {
    if (compact) return;
    try {
      const data = await fetchEmailSettings(getToken());
      setImapStatus(data);
      setImapProvider(data.provider || 'gmail');
      setImapHost(data.host || 'imap.gmail.com');
      setImapPort(data.port || 993);
      setImapEmail(data.email || '');
    } catch {
      // Keep default disconnected UI
    }
  }, [compact]);

  useEffect(() => {
    loadImapSettings();
  }, [loadImapSettings]);

  function handleProviderChange(nextProvider) {
    setImapProvider(nextProvider);
    const preset = PRESET_HOSTS[nextProvider];
    if (preset && nextProvider !== 'custom') {
      setImapHost(preset.host);
      setImapPort(preset.port);
    }
  }

  async function handleTestImap() {
    setTestingImap(true);
    setError('');
    setMessage('');
    try {
      const res = await testEmailSettings(getToken(), {
        provider: imapProvider,
        host: imapHost.trim(),
        port: Number(imapPort) || 993,
        useTls: Number(imapPort) === 993,
        email: imapEmail.trim(),
        appPassword: imapPassword.trim() || undefined
      });
      setMessage(res.message || 'Kết nối IMAP thành công!');
    } catch (err) {
      setError(err.message || 'Kiểm tra kết nối IMAP thất bại.');
    } finally {
      setTestingImap(false);
    }
  }

  async function handleSaveImap(e) {
    e.preventDefault();
    setSavingImap(true);
    setError('');
    setMessage('');
    try {
      const saved = await saveEmailSettings(getToken(), {
        provider: imapProvider,
        host: imapHost.trim(),
        port: Number(imapPort) || 993,
        useTls: Number(imapPort) === 993,
        email: imapEmail.trim(),
        appPassword: imapPassword.trim() || undefined,
        testConnection: true
      });
      setImapStatus(saved);
      setImapPassword('');
      const syncRes = await syncEmails(getToken(), { mode: 'imap', limit: 15 });
      if (Array.isArray(syncRes?.emails)) workspace?.mergeEmails(syncRes.emails);
      setMessage(
        `${saved.message} ${syncRes.notice || `Đã quét thêm ${syncRes.addedCount ?? 0} email mới.`}`
      );
      setShowImapPanel(false);
    } catch (err) {
      setError(err.message || 'Không thể lưu cấu hình IMAP.');
    } finally {
      setSavingImap(false);
    }
  }

  async function handleDisconnectImap() {
    setSavingImap(true);
    setError('');
    setMessage('');
    try {
      const res = await deleteEmailSettings(getToken());
      setImapStatus(res);
      setImapPassword('');
      setMessage(res.message || 'Đã ngắt kết nối IMAP.');
    } catch (err) {
      setError(err.message || 'Không thể ngắt kết nối IMAP.');
    } finally {
      setSavingImap(false);
    }
  }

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
      const sourceLabel = res.source === 'imap' ? 'Email thật (IMAP)' : 'Email mẫu';
      setMessage(
        res.notice
          ? `${res.notice} (Thêm ${res.addedCount ?? 0} email mới)`
          : `Đã quét hộp thư (${sourceLabel}): thêm ${res.addedCount ?? 0} email mới.`
      );
      if (Array.isArray(res?.emails)) workspace?.mergeEmails(res.emails);
      await loadImapSettings();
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
      if (Array.isArray(res?.emails)) workspace?.mergeEmails(res.emails);
      setMessage(`Đã phân tích và lưu ${res.addedCount ?? 1} email vào hộp thư thông minh.`);
      setSender('');
      setSubject('');
      setBody('');
      setShowIngestForm(false);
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
      workspace?.updateEmailInStore(res.email, res.schedule);
      setMessage(`Đã xác nhận thêm "${res.schedule?.title || overrides.title}" vào Lịch hẹn!`);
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
      const res = await dismissEmailEvent(getToken(), emailId);
      workspace?.updateEmailInStore(res.email);
      setMessage('Đã bỏ qua đề xuất lịch hẹn từ email.');
    } catch (err) {
      setError(err.message || 'Không thể bỏ qua đề xuất lịch.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleArchive(email) {
    const nextArchived = !email.isArchived;
    workspace?.updateEmailInStore({ ...email, isArchived: nextArchived });
    setMessage(nextArchived ? 'Đã chuyển email vào mục Lưu trữ.' : 'Đã khôi phục email về hộp thư chính.');
    try {
      const res = await archiveEmail(getToken(), email.id, nextArchived);
      if (res?.email) workspace?.updateEmailInStore(res.email);
    } catch (err) {
      workspace?.updateEmailInStore(email);
      setError(err.message || 'Không thể cập nhật lưu trữ email.');
    }
  }

  function handleDeleteEmail(emailId) {
    const prev = allEmails.find((e) => e.id === emailId);
    workspace?.removeEmailInStore(emailId);
    setMessage('Đã xóa email khỏi danh sách.');
    deleteEmail(getToken(), emailId).catch((err) => {
      if (prev) workspace?.mergeEmails([prev]);
      setError(err.message || 'Không thể xóa email.');
    });
  }

  const shownEmails = compact ? emails.slice(0, 3) : emails;

  const autopilotStats = useMemo(() => {
    const active = allEmails.filter((e) => !e.isArchived);
    const phishingMap = new Map();
    let scheduleCount = 0;
    let billCount = 0;
    let phishingCount = 0;
    let newsletterCount = 0;

    active.forEach((email) => {
      const scan = analyzeScamHeuristic(`${email.sender || ''} ${email.subject || ''} ${email.snippet || ''} ${email.body || ''}`);
      phishingMap.set(email.id, scan);
      if (scan.verdict === 'nguy_co_lua_dao') {
        phishingCount += 1;
      } else if (email.category === 'Hóa đơn' || email.extractedEvent?.kind === 'bill') {
        billCount += 1;
      } else if (email.extractedEvent && email.proposalStatus === 'pending') {
        scheduleCount += 1;
      } else {
        newsletterCount += 1;
      }
    });

    return {
      phishingMap,
      scheduleCount,
      billCount,
      phishingCount,
      newsletterCount,
      actionableTotal: scheduleCount + billCount + phishingCount
    };
  }, [allEmails]);

  async function handleRunAutopilot() {
    if (runningAutopilot || !workspace?.runEmailAutopilotBatch) return;
    setRunningAutopilot(true);
    setError('');
    setMessage('');
    playSound('send');
    try {
      const res = await workspace.runEmailAutopilotBatch({ quarantinePhishing: true });
      playSound('success');
      const summaryMsg =
        res?.summary ||
        `Đã đồng bộ ${res?.createdSchedules?.length || 0} lịch hẹn, ${res?.createdNotes?.length || 0} hóa đơn và cách ly ${res?.quarantinedIds?.length || 0} email lừa đảo.`;
      setMessage(summaryMsg);
      showSuccess(summaryMsg);
      if (onScheduleCreated && (res?.createdSchedules?.length || 0) > 0) {
        onScheduleCreated(res.createdSchedules[0]);
      }
    } catch (err) {
      playSound('warning');
      const msg = err?.message || 'Không thể chạy Email Autopilot.';
      setError(msg);
      showError(msg);
    } finally {
      setRunningAutopilot(false);
    }
  }

  return (
    <div className="card">
      <div className="card-title">
        <span style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap' }}>
          <Mail size={18} color="var(--primary)" />
          Phân loại Email & Đề xuất Lịch hẹn
          {!compact && (
            <span className={`pill ${imapStatus?.configured ? 'pill-personal' : 'pill-info'}`}>
              {imapStatus?.configured ? `IMAP: ${imapStatus.email}` : 'Hộp thư đồng bộ'}
            </span>
          )}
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
            {syncing ? 'Đang quét...' : imapStatus?.configured ? 'Quét Email thật' : 'Quét hộp thư (Sync)'}
          </button>
          {!compact && (
            <>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ padding: '7px 12px', fontSize: 12.5 }}
                onClick={() => setShowImapPanel((v) => !v)}
              >
                <Settings size={14} /> Kết nối Email thật {showImapPanel ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ padding: '7px 12px', fontSize: 12.5 }}
                onClick={() => setShowIngestForm((v) => !v)}
              >
                <Plus size={14} /> Thử Email tùy chỉnh {showIngestForm ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>
            </>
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

      {!compact && showImapPanel && (
        <form
          onSubmit={handleSaveImap}
          style={{
            padding: 16,
            borderRadius: 13,
            background: 'var(--surface-2)',
            border: '1px solid var(--border-strong)',
            marginBottom: 16,
            display: 'grid',
            gap: 12
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <span style={{ fontWeight: 700, fontSize: 14.5 }}>
              Kết nối hộp thư thật (Gmail / Outlook / Yahoo IMAP)
            </span>
            {imapStatus?.lastSyncAt && (
              <span className="muted" style={{ fontSize: 12 }}>
                Quét gần nhất: {formatDateTime(imapStatus.lastSyncAt)}
              </span>
            )}
          </div>

          <div
            style={{
              padding: '10px 12px',
              borderRadius: 12,
              background: 'rgba(124, 58, 237, 0.08)',
              border: '1px solid rgba(124, 58, 237, 0.24)',
              fontSize: 12.5,
              color: 'var(--text)',
              lineHeight: 1.5
            }}
          >
            <strong>Hướng dẫn nhanh cho Gmail:</strong> Bật <strong>Xác minh 2 bước (2-Step Verification)</strong> trong Tài khoản Google → vào <strong>myaccount.google.com/apppasswords</strong> tạo <strong>Mật khẩu ứng dụng</strong> (16 ký tự) rồi dán vào ô mật khẩu bên dưới (mật khẩu được mã hóa AES-256-GCM trước khi lưu).
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '180px 1fr 110px', gap: 8 }}>
            <select
              className="select"
              value={imapProvider}
              onChange={(e) => handleProviderChange(e.target.value)}
            >
              <option value="gmail">Gmail (IMAP)</option>
              <option value="outlook">Outlook / Hotmail</option>
              <option value="yahoo">Yahoo Mail</option>
              <option value="icloud">iCloud Mail</option>
              <option value="custom">IMAP tùy chỉnh</option>
            </select>
            <input
              className="input"
              placeholder="Máy chủ IMAP (vd: imap.gmail.com)"
              value={imapHost}
              onChange={(e) => setImapHost(e.target.value)}
              required
            />
            <input
              type="number"
              className="input"
              placeholder="Port"
              value={imapPort}
              onChange={(e) => setImapPort(Number(e.target.value) || 993)}
              required
            />
          </div>

          <div className="grid-2">
            <input
              type="email"
              className="input"
              placeholder="Email của bạn (vd: tenban@gmail.com)"
              value={imapEmail}
              onChange={(e) => setImapEmail(e.target.value)}
              required
            />
            <div style={{ position: 'relative' }}>
              <input
                type={showPassword ? 'text' : 'password'}
                className="input"
                style={{ paddingRight: 38 }}
                placeholder={
                  imapStatus?.hasPassword
                    ? 'Đã lưu App Password (để trống nếu giữ nguyên)'
                    : 'Dán Mật khẩu ứng dụng 16 ký tự'
                }
                value={imapPassword}
                onChange={(e) => setImapPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                style={{
                  position: 'absolute',
                  right: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: '#64748b',
                  cursor: 'pointer'
                }}
                title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div>
              {imapStatus?.configured && imapStatus?.source === 'user' && (
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={handleDisconnectImap}
                  disabled={savingImap}
                >
                  <Unplug size={14} /> Ngắt kết nối
                </button>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-secondary" onClick={handleTestImap} disabled={testingImap || savingImap}>
                <PlugZap size={14} /> {testingImap ? 'Đang kiểm tra...' : 'Kiểm tra kết nối'}
              </button>
              <button type="submit" className="btn btn-primary" disabled={savingImap || testingImap}>
                <RefreshCw size={14} className={savingImap ? 'spin' : ''} />
                {savingImap ? 'Đang lưu & quét...' : 'Lưu & Quét ngay'}
              </button>
            </div>
          </div>
        </form>
      )}

      {pendingCount > 0 && (
        <div className="warning-banner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <AlertTriangle size={18} color="var(--warning)" style={{ flexShrink: 0 }} />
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
            background: 'var(--surface-2)',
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
        <div className="autopilot-banner" data-testid="email-autopilot-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: 14 }}>
                <Sparkles size={15} style={{ color: 'var(--primary-ink)' }} />
                <span>Email Autopilot (Tự gom · Đồng bộ · Cách ly Phishing)</span>
              </div>
              <div className="autopilot-buckets">
                <span className="pill pill-work">Lịch hẹn ({autopilotStats.scheduleCount})</span>
                <span className="pill pill-invoice">Hóa đơn ({autopilotStats.billCount})</span>
                <span className="pill pill-important">
                  Cảnh báo lừa đảo ({autopilotStats.phishingCount})
                </span>
                <span className="pill pill-info">Bản tin ({autopilotStats.newsletterCount})</span>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-primary btn-sm"
              data-testid="email-autopilot-sync-btn"
              data-sound="none"
              onClick={handleRunAutopilot}
              disabled={runningAutopilot || autopilotStats.actionableTotal === 0}
            >
              {runningAutopilot ? <Loader2 size={14} className="spin" /> : <Sparkles size={14} />}
              <span>
                {runningAutopilot
                  ? 'Đang đồng bộ...'
                  : autopilotStats.actionableTotal > 0
                  ? `Đồng bộ Autopilot (${autopilotStats.actionableTotal})`
                  : 'Đã đồng bộ sạch'}
              </span>
            </button>
          </div>
        </div>
      )}

      {!compact && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
          <div className="filter-pills">
            {CATEGORIES.map((cat) => {
              const count = cat === 'Tất cả' ? undefined : countsByCategory[cat];
              return (
                <button
                  key={cat}
                  type="button"
                  className={`filter-pill ${categoryFilter === cat && archivedMode === 'active' ? 'active' : ''}`}
                  onClick={() => {
                    setCategoryFilter(cat);
                    setArchivedMode('active');
                  }}
                >
                  {cat}
                  {typeof count === 'number' ? ` (${count})` : ''}
                </button>
              );
            })}
            <button
              type="button"
              className={`filter-pill ${highPriorityOnly ? 'active' : ''}`}
              onClick={() => setHighPriorityOnly((v) => !v)}
            >
              Ưu tiên cao ({highPriorityCount})
            </button>
            <button
              type="button"
              className={`filter-pill ${archivedMode === 'only' ? 'active' : ''}`}
              onClick={() => setArchivedMode((m) => (m === 'only' ? 'active' : 'only'))}
            >
              Đã lưu trữ ({archivedCount})
            </button>
          </div>

          <div style={{ position: 'relative', minWidth: 230, flex: '0 1 280px' }}>
            <Search size={14} color="#64748b" style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
            <input
              className="input"
              style={{ paddingLeft: 32, paddingTop: 7, paddingBottom: 7, fontSize: 13 }}
              placeholder="Tìm người gửi, tiêu đề..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
            />
          </div>
        </div>
      )}

      {error && <div className="error-box">{error}</div>}
      {message && <div className="success-box">{message}</div>}

      {shownEmails.length === 0 ? (
        <div className="muted" style={{ padding: '14px 0' }}>
          Chưa có email nào trong mục này. Bấm &ldquo;{imapStatus?.configured ? 'Quét Email thật' : 'Quét hộp thư (Sync)'}&rdquo; để kiểm tra email mới!
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {shownEmails.map((email) => {
            const draft = drafts[email.id] || {};
            const priorityMeta = PRIORITY_LABELS[email.priority] || PRIORITY_LABELS.normal;
            const catClass = CATEGORY_PILL_CLASS[email.category] || 'pill-info';
            const isPending = email.proposalStatus === 'pending' && email.extractedEvent;
            const phishingScan = autopilotStats.phishingMap.get(email.id);
            const isPhishing = phishingScan?.verdict === 'nguy_co_lua_dao';

            return (
              <div
                key={email.id}
                className="list-item"
                style={{
                  flexDirection: 'column',
                  alignItems: 'stretch',
                  gap: 9,
                  borderColor: isPhishing
                    ? 'rgba(225, 29, 72, 0.48)'
                    : isPending
                    ? 'rgba(245, 158, 11, 0.42)'
                    : undefined
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 7 }}>
                      <span className={`pill ${catClass}`}>{email.category || 'Khác'}</span>
                      {isPhishing && (
                        <span className="pill pill-important" data-testid="email-phishing-badge">
                          <ShieldAlert size={12} /> Nguy cơ lừa đảo {phishingScan.riskScore}% · Edge AI
                        </span>
                      )}
                      <span className="muted" style={{ fontSize: 12, color: priorityMeta.color, fontWeight: 500 }}>
                        • {priorityMeta.label}
                      </span>
                      <span className="muted" style={{ fontSize: 12 }}>• {email.sender}</span>
                      <span className="muted" style={{ fontSize: 12 }}>• {formatDateTime(email.receivedAt || email.createdAt)}</span>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: 15.5, letterSpacing: '-0.01em' }}>{email.subject}</div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    {email.proposalStatus === 'confirmed' && (
                      <span className="pill pill-personal">
                        <CheckCircle2 size={13} /> Đã thêm vào Lịch
                      </span>
                    )}
                    {email.proposalStatus === 'dismissed' && (
                      <span className="pill pill-promo">Đã bỏ qua</span>
                    )}
                    {!compact && (
                      <>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ padding: '6px 9px' }}
                          onClick={() => handleToggleArchive(email)}
                          disabled={busyId === email.id}
                          title={email.isArchived ? 'Khôi phục về hộp thư' : 'Lưu trữ email'}
                        >
                          {email.isArchived ? <ArchiveRestore size={14} /> : <Archive size={14} />}
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger"
                          style={{ padding: '6px 9px' }}
                          onClick={() => handleDeleteEmail(email.id)}
                          disabled={busyId === email.id}
                          title="Xóa email"
                        >
                          <Trash2 size={14} />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="muted" style={{ lineHeight: 1.55, color: 'var(--text)', whiteSpace: 'pre-line' }}>
                  {compact ? (email.snippet || email.body) : (email.body || email.snippet)}
                </div>

                {isPending && (
                  <div className="event-proposal-box">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                      <span style={{ fontWeight: 700, fontSize: 13.5, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 6 }}>
                        <CalendarPlus size={15} color="var(--primary)" />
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
