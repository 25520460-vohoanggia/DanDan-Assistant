import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  RefreshCw,
  CalendarPlus,
  X,
  Plus,
  ChevronDown,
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
  Loader2,
  SlidersHorizontal,
  Pencil
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useWorkspace } from '../context/WorkspaceContext';
import { useSound } from './SoundProvider';
import { useToast } from './ToastProvider';
import { analyzeScamHeuristic } from '../services/edgeAiHeuristics';
import { SlidingPill, SPRINGS } from './MotionPrimitives';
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

const FILTER_TABS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'schedule', label: 'Lịch & Việc' },
  { id: 'invoice', label: 'Hóa đơn' },
  { id: 'alert', label: 'Cảnh báo' }
];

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

function formatCompactTime(isoString) {
  if (!isoString) return '--';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '--';
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())} · ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
}

function cleanSenderName(rawSender) {
  const s = String(rawSender || '').trim();
  if (!s) return 'Không rõ';
  const match = s.match(/^([^<]+)<[^>]+>$/);
  if (match && match[1].trim()) return match[1].trim().replace(/^"|"$/g, '');
  return s;
}

export default function EmailTriageSection({
  onScheduleCreated,
  compact = false,
  onPendingCountChange
}) {
  const workspace = useWorkspace();
  const { play: playSound } = useSound();
  const { showSuccess, showError } = useToast();
  const reduced = useReducedMotion();
  const allEmails = workspace?.emails ?? [];

  const [filterTab, setFilterTab] = useState('all');
  const [archivedMode, setArchivedMode] = useState('active');
  const [searchText, setSearchText] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const optionsRef = useRef(null);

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

  useEffect(() => {
    if (!optionsOpen) return undefined;
    function onOutside(e) {
      if (optionsRef.current && !optionsRef.current.contains(e.target)) {
        setOptionsOpen(false);
      }
    }
    function onKey(e) {
      if (e.key === 'Escape') setOptionsOpen(false);
    }
    window.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [optionsOpen]);

  const autopilotStats = useMemo(() => {
    const active = allEmails.filter((e) => !e.isArchived);
    const phishingMap = new Map();
    let scheduleCount = 0;
    let billCount = 0;
    let phishingCount = 0;

    active.forEach((email) => {
      const scan = analyzeScamHeuristic(`${email.sender || ''} ${email.subject || ''} ${email.snippet || ''} ${email.body || ''}`);
      phishingMap.set(email.id, scan);
      if (scan.verdict === 'nguy_co_lua_dao') {
        phishingCount += 1;
      } else if (email.category === 'Hóa đơn' || email.extractedEvent?.kind === 'bill') {
        billCount += 1;
      } else if (email.extractedEvent && email.proposalStatus === 'pending') {
        scheduleCount += 1;
      }
    });

    return {
      phishingMap,
      scheduleCount,
      billCount,
      phishingCount,
      actionableTotal: scheduleCount + billCount + phishingCount
    };
  }, [allEmails]);

  const { emails, pendingCount, archivedCount } = useMemo(() => {
    const active = allEmails.filter((e) => !e.isArchived);
    const archived = allEmails.filter((e) => Boolean(e.isArchived));
    const q = searchText.trim().toLowerCase();

    const list = allEmails.filter((e) => {
      if (archivedMode === 'only' && !e.isArchived) return false;
      if (archivedMode === 'active' && e.isArchived) return false;

      if (archivedMode === 'active' && filterTab !== 'all') {
        const scan = autopilotStats.phishingMap.get(e.id);
        const isPhish = scan?.verdict === 'nguy_co_lua_dao';
        if (filterTab === 'schedule' && e.category !== 'Công việc' && !e.extractedEvent) return false;
        if (filterTab === 'invoice' && e.category !== 'Hóa đơn' && e.extractedEvent?.kind !== 'bill') return false;
        if (filterTab === 'alert' && !isPhish && e.priority !== 'high' && e.category !== 'Quan trọng') return false;
      }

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
      archivedCount: archived.length
    };
  }, [allEmails, archivedMode, filterTab, searchText, autopilotStats]);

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
    setOptionsOpen(false);
    try {
      const res = await syncEmails(getToken());
      const sourceLabel = res.source === 'imap' ? 'Email thật (IMAP)' : 'Hộp thư';
      const notice = res.notice
        ? `${res.notice} (Thêm ${res.addedCount ?? 0} thư mới)`
        : `Đã quét ${sourceLabel}: thêm ${res.addedCount ?? 0} thư mới.`;
      showSuccess(notice);
      if (Array.isArray(res?.emails)) workspace?.mergeEmails(res.emails);
      await loadImapSettings();
    } catch (err) {
      const msg = err.message || 'Không thể quét hộp thư.';
      setError(msg);
      showError(msg);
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
      showSuccess(`Đã phân tích và lưu ${res.addedCount ?? 1} thư mới.`);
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
      setEditingId(null);
      playSound('success');
      showSuccess(`Đã thêm "${res.schedule?.title || overrides.title}" vào lịch.`);
      if (onScheduleCreated) {
        await onScheduleCreated();
      }
    } catch (err) {
      playSound('warning');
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
      setEditingId(null);
      playSound('toggleOff');
      showSuccess('Đã bỏ qua đề xuất.');
    } catch (err) {
      setError(err.message || 'Không thể bỏ qua đề xuất.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleArchive(email, customToast) {
    const nextArchived = !email.isArchived;
    workspace?.updateEmailInStore({ ...email, isArchived: nextArchived });
    playSound(nextArchived ? 'toggleOn' : 'toggleOff');
    showSuccess(
      customToast || (nextArchived ? 'Đã lưu trữ email.' : 'Đã khôi phục về hộp thư.')
    );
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
    playSound('delete');
    showSuccess('Đã xóa email.');
    deleteEmail(getToken(), emailId).catch((err) => {
      if (prev) workspace?.mergeEmails([prev]);
      setError(err.message || 'Không thể xóa email.');
    });
  }

  const shownEmails = compact ? emails.slice(0, 3) : emails;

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
        `Đã xử lý ${res?.createdSchedules?.length || 0} lịch hẹn, ${res?.createdNotes?.length || 0} hóa đơn và cách ly ${res?.quarantinedIds?.length || 0} thư cảnh báo.`;
      showSuccess(summaryMsg);
      if (onScheduleCreated && (res?.createdSchedules?.length || 0) > 0) {
        onScheduleCreated(res.createdSchedules[0]);
      }
    } catch (err) {
      playSound('warning');
      const msg = err?.message || 'Không thể xử lý hộp thư tự động.';
      setError(msg);
      showError(msg);
    } finally {
      setRunningAutopilot(false);
    }
  }

  const summaryParts = useMemo(() => {
    const parts = [];
    if (autopilotStats.scheduleCount > 0) parts.push(`${autopilotStats.scheduleCount} lịch hẹn`);
    if (autopilotStats.billCount > 0) parts.push(`${autopilotStats.billCount} hóa đơn`);
    if (autopilotStats.phishingCount > 0) parts.push(`${autopilotStats.phishingCount} thư cảnh báo`);
    return parts;
  }, [autopilotStats]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Single slim frosted summary bar when unprocessed items exist */}
      {!compact && autopilotStats.actionableTotal > 0 && (
        <div className="email-summary-bar" data-testid="email-autopilot-card">
          <div className="email-summary-text">
            {summaryParts.join(' · ')}
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            data-testid="email-autopilot-sync-btn"
            data-sound="none"
            onClick={handleRunAutopilot}
            disabled={runningAutopilot}
          >
            {runningAutopilot && <Loader2 size={14} className="spin" />}
            <span>
              {runningAutopilot
                ? 'Đang xử lý...'
                : `Xử lý tất cả (${autopilotStats.actionableTotal})`}
            </span>
          </button>
        </div>
      )}

      {/* Minimal filter tabs + search + quiet options dropdown */}
      {!compact && (
        <div className="email-toolbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div className="brief-cat-tabs" role="tablist" aria-label="Lọc hộp thư">
              {FILTER_TABS.map((tab) => {
                const active = archivedMode === 'active' && filterTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-sound="none"
                    className={`brief-cat-tab ${active ? 'active' : ''}`}
                    onClick={() => {
                      if (!active) playSound('nav');
                      setArchivedMode('active');
                      setFilterTab(tab.id);
                    }}
                  >
                    {active && <SlidingPill layoutId="email-filter-pill" className="brief-cat-pill" />}
                    <span style={{ position: 'relative', zIndex: 1 }}>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {archivedMode === 'only' && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setArchivedMode('active')}
              >
                Đã lưu trữ ({archivedCount}) <X size={13} />
              </button>
            )}
          </div>

          <div className="email-toolbar-right">
            <div className="email-search-wrap">
              <Search size={14} className="email-search-icon" aria-hidden="true" />
              <input
                className="input email-search-input"
                aria-label="Tìm kiếm email"
                placeholder="Tìm thư..."
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
              />
            </div>

            <div ref={optionsRef} className="email-options-wrap">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                data-testid="email-options-toggle"
                data-sound="none"
                aria-expanded={optionsOpen}
                onClick={() => {
                  playSound('tap');
                  setOptionsOpen((v) => !v);
                }}
              >
                <SlidersHorizontal size={13} />
                <span>Tùy chọn</span>
                <ChevronDown size={13} />
              </button>

              <AnimatePresence>
                {optionsOpen && (
                  <motion.div
                    className="email-options-popover"
                    role="menu"
                    initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 4 }}
                    transition={reduced ? { duration: 0.01 } : SPRINGS.snappy}
                  >
                    <button
                      type="button"
                      role="menuitem"
                      className="email-option-item"
                      onClick={handleSync}
                      disabled={syncing}
                    >
                      <RefreshCw size={14} className={syncing ? 'spin' : ''} />
                      <span>{imapStatus?.configured ? 'Quét Email thật' : 'Quét hộp thư'}</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="email-option-item"
                      onClick={() => {
                        setShowImapPanel((v) => !v);
                        setShowIngestForm(false);
                        setOptionsOpen(false);
                      }}
                    >
                      <Settings size={14} />
                      <span>{imapStatus?.configured ? `IMAP (${imapStatus.email})` : 'Kết nối Email thật (IMAP)'}</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="email-option-item"
                      onClick={() => {
                        setShowIngestForm((v) => !v);
                        setShowImapPanel(false);
                        setOptionsOpen(false);
                      }}
                    >
                      <Plus size={14} />
                      <span>Thử email mới</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="email-option-item"
                      onClick={() => {
                        setArchivedMode((m) => (m === 'only' ? 'active' : 'only'));
                        setOptionsOpen(false);
                      }}
                    >
                      <Archive size={14} />
                      <span>
                        {archivedMode === 'only'
                          ? 'Quay lại hộp thư chính'
                          : `Thư đã lưu trữ (${archivedCount})`}
                      </span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      )}

      {!compact && showImapPanel && (
        <form onSubmit={handleSaveImap} className="card email-drawer-panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <span style={{ fontWeight: 700, fontSize: 14 }}>
              Kết nối hộp thư thật (IMAP)
            </span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowImapPanel(false)}>
              <X size={14} />
            </button>
          </div>

          <div className="muted" style={{ fontSize: 12.5, lineHeight: 1.5 }}>
            Dùng App Password 16 ký tự cho Gmail/Outlook (mã hóa AES-256-GCM trước khi lưu).
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
            <select
              className="select"
              aria-label="Nhà cung cấp email IMAP"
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
              aria-label="Máy chủ IMAP"
              placeholder="Máy chủ IMAP (vd: imap.gmail.com)"
              value={imapHost}
              onChange={(e) => setImapHost(e.target.value)}
              required
            />
            <input
              type="number"
              aria-label="Cổng IMAP"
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
              aria-label="Địa chỉ email IMAP"
              className="input"
              placeholder="Email của bạn"
              value={imapEmail}
              onChange={(e) => setImapEmail(e.target.value)}
              required
            />
            <div style={{ position: 'relative' }}>
              <input
                type={showPassword ? 'text' : 'password'}
                aria-label="Mật khẩu ứng dụng IMAP"
                className="input"
                style={{ paddingRight: 38 }}
                placeholder={imapStatus?.hasPassword ? 'Đã lưu App Password' : 'Mật khẩu ứng dụng 16 ký tự'}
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
                  color: 'var(--muted)',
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
                  className="btn btn-danger btn-sm"
                  onClick={handleDisconnectImap}
                  disabled={savingImap}
                >
                  <Unplug size={14} /> Ngắt kết nối
                </button>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleTestImap} disabled={testingImap || savingImap}>
                <PlugZap size={14} /> {testingImap ? 'Đang kiểm tra...' : 'Kiểm tra'}
              </button>
              <button type="submit" className="btn btn-primary btn-sm" disabled={savingImap || testingImap}>
                <RefreshCw size={14} className={savingImap ? 'spin' : ''} />
                {savingImap ? 'Đang lưu...' : 'Lưu & Quét'}
              </button>
            </div>
          </div>
        </form>
      )}

      {!compact && showIngestForm && (
        <form onSubmit={handleIngest} className="card email-drawer-panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <span style={{ fontWeight: 700, fontSize: 14 }}>Thử phân loại email mới</span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleFillSample}>
              Điền mẫu nhanh
            </button>
          </div>
          <div className="grid-2">
            <input
              className="input"
              aria-label="Người gửi email"
              placeholder="Người gửi (vd: hr@congty.vn)"
              value={sender}
              onChange={(e) => setSender(e.target.value)}
            />
            <input
              className="input"
              aria-label="Tiêu đề email"
              placeholder="Tiêu đề email"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              required
            />
          </div>
          <textarea
            className="textarea"
            aria-label="Nội dung email"
            rows={3}
            placeholder="Nội dung email..."
            value={body}
            onChange={(e) => setBody(e.target.value)}
            required
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowIngestForm(false)}>
              Đóng
            </button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={submittingIngest}>
              <Send size={14} /> {submittingIngest ? 'Đang xử lý...' : 'Phân tích & Thêm'}
            </button>
          </div>
        </form>
      )}

      {error && (
        <div className="error-box" role="alert" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
          <span>{error}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleSync} disabled={syncing}>
            <RefreshCw size={13} className={syncing ? 'spin' : ''} /> Thử lại
          </button>
        </div>
      )}
      {message && <div className="success-box" role="status">{message}</div>}

      {shownEmails.length === 0 ? (
        <div className="card muted" style={{ textAlign: 'center', padding: '26px 16px' }}>
          Không có thư nào trong mục này.
        </div>
      ) : (
        <div className="email-list-stack">
          {shownEmails.map((email) => {
            const draft = drafts[email.id] || {};
            const isPending = email.proposalStatus === 'pending' && email.extractedEvent;
            const phishingScan = autopilotStats.phishingMap.get(email.id);
            const isPhishing = phishingScan?.verdict === 'nguy_co_lua_dao';
            const isEditing = editingId === email.id;

            let badgeLabel = email.category || 'Khác';
            let badgeClass = 'pill-info';
            if (isPhishing) {
              badgeLabel = 'Cảnh báo giả mạo';
              badgeClass = 'pill-important';
            } else if (email.category === 'Hóa đơn' || email.extractedEvent?.kind === 'bill') {
              badgeLabel = 'Hóa đơn';
              badgeClass = 'pill-invoice';
            } else if (isPending) {
              badgeLabel = 'Lịch hẹn';
              badgeClass = 'pill-work';
            } else if (email.category === 'Quan trọng') {
              badgeLabel = 'Quan trọng';
              badgeClass = 'pill-important';
            }

            const eventTitle = draft.title ?? email.extractedEvent?.title ?? email.subject;
            const eventTimeLabel = formatCompactTime(draft.startTime || email.extractedEvent?.startTime);

            return (
              <article
                key={email.id}
                className={`card email-row-card ${isPhishing && !email.isArchived ? 'is-phishing' : ''}`}
              >
                <div className="email-row-head">
                  <div className="email-row-meta">
                    <strong className="email-sender">{cleanSenderName(email.sender)}</strong>
                    <span className="muted" aria-hidden="true">·</span>
                    <span className="muted mono email-time">{formatCompactTime(email.receivedAt || email.createdAt)}</span>
                    <span
                      className={`pill ${badgeClass} email-single-tag`}
                      data-testid={isPhishing ? 'email-phishing-badge' : undefined}
                    >
                      {isPhishing && <ShieldAlert size={11} aria-hidden="true" />}
                      <span>{badgeLabel}</span>
                    </span>
                  </div>

                  {!compact && (
                    <div className="email-row-icon-actions">
                      <button
                        type="button"
                        className="icon-action-btn"
                        onClick={() => handleToggleArchive(email)}
                        disabled={busyId === email.id}
                        aria-label={email.isArchived ? 'Khôi phục email' : 'Lưu trữ email'}
                        title={email.isArchived ? 'Khôi phục' : 'Lưu trữ'}
                      >
                        {email.isArchived ? <ArchiveRestore size={14} /> : <Archive size={14} />}
                      </button>
                      <button
                        type="button"
                        className="icon-action-btn is-danger"
                        onClick={() => handleDeleteEmail(email.id)}
                        disabled={busyId === email.id}
                        aria-label="Xóa email"
                        title="Xóa"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  )}
                </div>

                <h3 className="email-subject">{email.subject}</h3>
                <p className="muted email-preview">{email.snippet || email.body}</p>

                {/* Compact 1-line footer */}
                {isPhishing && !email.isArchived ? (
                  <div className="email-row-footer is-phishing">
                    <span className="email-footer-note">
                      <ShieldAlert size={14} /> Phát hiện dấu hiệu lừa đảo ({phishingScan.riskScore}%)
                    </span>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      data-testid={`email-quarantine-${email.id}`}
                      onClick={() => handleToggleArchive(email, 'Đã cách ly thư giả mạo.')}
                      disabled={busyId === email.id}
                    >
                      Cách ly
                    </button>
                  </div>
                ) : isPending ? (
                  <div className="email-proposal-compact">
                    <div className="email-row-footer">
                      <span className="email-footer-note">
                        <CalendarPlus size={14} style={{ color: 'var(--primary-ink)', flexShrink: 0 }} />
                        <span className="email-proposal-summary">
                          Đề xuất: <strong>{eventTimeLabel}</strong> — {eventTitle}
                        </span>
                      </span>
                      <div className="email-footer-actions">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => handleConfirmEvent(email)}
                          disabled={busyId === email.id}
                        >
                          + Thêm lịch
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          data-testid={`email-edit-proposal-${email.id}`}
                          onClick={() => setEditingId(isEditing ? null : email.id)}
                        >
                          <Pencil size={12} /> {isEditing ? 'Đóng' : 'Sửa'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => handleDismissEvent(email.id)}
                          disabled={busyId === email.id}
                          aria-label="Bỏ qua đề xuất"
                          title="Bỏ qua"
                        >
                          Bỏ qua
                        </button>
                      </div>
                    </div>

                    {isEditing && (
                      <div className="email-edit-form" data-testid={`email-edit-form-${email.id}`}>
                        <div className="email-edit-grid">
                          <input
                            className="input"
                            aria-label="Tên lịch hẹn"
                            value={draft.title ?? email.extractedEvent.title ?? ''}
                            onChange={(e) => updateDraft(email.id, 'title', e.target.value)}
                            placeholder="Tên lịch hẹn"
                          />
                          <input
                            type="datetime-local"
                            aria-label="Thời gian lịch hẹn"
                            className="input"
                            value={draft.startTime ?? toDateTimeLocalValue(email.extractedEvent.startTime)}
                            onChange={(e) => updateDraft(email.id, 'startTime', e.target.value)}
                          />
                          <select
                            className="select"
                            aria-label="Nhóm lịch hẹn"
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
                            aria-label="Thời gian nhắc trước"
                            value={draft.reminderMinutes ?? email.extractedEvent.reminderMinutes ?? 15}
                            onChange={(e) => updateDraft(email.id, 'reminderMinutes', Number(e.target.value))}
                          >
                            <option value={5}>Nhắc 5p</option>
                            <option value={15}>Nhắc 15p</option>
                            <option value={30}>Nhắc 30p</option>
                            <option value={60}>Nhắc 1h</option>
                          </select>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setEditingId(null)}
                          >
                            Hủy
                          </button>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => handleConfirmEvent(email)}
                            disabled={busyId === email.id}
                          >
                            Lưu &amp; thêm lịch
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : email.proposalStatus === 'confirmed' ? (
                  <div className="email-row-footer is-confirmed">
                    <span className="email-footer-note" style={{ color: 'var(--success)' }}>
                      <CheckCircle2 size={14} /> Đã thêm vào lịch
                    </span>
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
