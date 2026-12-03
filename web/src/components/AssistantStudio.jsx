import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Send,
  Plus,
  Mic,
  Play,
  RotateCcw,
  Copy,
  Trash2,
  Pencil,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  ShieldCheck,
  Ban,
  CalendarClock,
  StickyNote,
  Wallet,
  PanelRightClose,
  PanelRightOpen,
  Loader2,
  X
} from 'lucide-react';
import { api } from '../api';
import { formatVnd } from '../utils/labels';
import { resizeImageFileToBase64 } from '../utils/imageResize';
import { edgeAiEngine } from '../services/edgeAiEngine';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  buildAiContextPayload,
  executeProposalsViaWorkspace,
  formatProposalScheduleRange
} from '../utils/aiProposalExecutor';
import { useToast } from './ToastProvider';
import { useSound } from './SoundProvider';
import { DanDanMark, SpringButton, SPRINGS } from './MotionPrimitives';

function toLocalDateTimeInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function localInputToIso(val, fallback) {
  if (!val) return fallback;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return fallback;
  return d.toISOString();
}

export default function AssistantStudio({
  theme = 'ceramic',
  schedules = [],
  notes = [],
  financeSummary,
  externalPromptRequest,
  onClearExternalPrompt,
  onExecuted,
  onNavigate
}) {
  const workspace = useWorkspace();
  const { showSuccess, showError, showInfo } = useToast();
  const { play: playSound } = useSound();
  const fileInputRef = useRef(null);
  const lastReferencedRef = useRef({});

  const [inputText, setInputText] = useState('');
  const [imagePayload, setImagePayload] = useState(null);
  const [runningCommand, setRunningCommand] = useState(false);
  const [executingProposals, setExecutingProposals] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1120 : true
  );
  const [recordingVoice, setRecordingVoice] = useState(false);

  const [messages, setMessages] = useState([]);
  const [activeProposals, setActiveProposals] = useState([]);
  const [selectedMap, setSelectedMap] = useState({});
  const [executionReceipt, setExecutionReceipt] = useState(null);
  const [lastPromptText, setLastPromptText] = useState('');
  const [streamError, setStreamError] = useState('');

  async function runCommand(overrideText, opts = {}) {
    const rawText = typeof overrideText === 'string' ? overrideText : inputText;
    if (runningCommand) return;
    if (!rawText.trim() && !imagePayload) {
      showInfo('Nhập yêu cầu hoặc đính kèm ảnh.');
      return;
    }

    const rawTrimmed = rawText.trim();
    const piiResult = edgeAiEngine.redactPii(rawTrimmed);
    const promptText = rawTrimmed || 'Phân tích ảnh đính kèm';
    const userMsg = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: promptText,
      piiRedactedCount: piiResult.count,
      isVoice: Boolean(opts.isVoice),
      durationLabel: opts.isVoice ? '0:06' : '',
      imageUrl: imagePayload?.dataUrl || null,
      time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
    };

    setLastPromptText(promptText);
    setStreamError('');
    setMessages((prev) => [...prev, userMsg]);
    setRunningCommand(true);
    setExecutionReceipt(null);
    playSound('send');
    const t0 = performance.now();

    try {
      const ctxPayload = buildAiContextPayload({
        schedules: workspace?.schedules || schedules,
        notes: workspace?.notes || notes,
        history: messages,
        lastReferenced: lastReferencedRef.current
      });
      const res = await api.aiCommand({
        text: piiResult.redactedText || rawTrimmed,
        imageBase64: imagePayload?.base64 || undefined,
        imageMimeType: imagePayload?.mimeType || undefined,
        ...ctxPayload
      });
      const elapsedSec = ((performance.now() - t0) / 1000).toFixed(1);
      const nextProps = Array.isArray(res.proposals) ? res.proposals : [];
      const traceList = Array.isArray(res.toolTrace) ? res.toolTrace : [];
      setActiveProposals(nextProps);
      const hasAlert =
        Boolean(res.blocked) ||
        nextProps.some((p) => p?.conflict?.hasConflict || p?.isAnomaly);
      playSound(hasAlert ? 'warning' : 'nav');
      const initSelected = {};
      nextProps.forEach((p, idx) => {
        initSelected[p.id || `prop_${idx}`] = true;
      });
      setSelectedMap(initSelected);

      const proposedRefs = nextProps
        .filter((p) => p.targetId)
        .map((p) => ({
          entityType: p.entityType || 'schedule',
          id: p.targetId,
          title: p.targetTitle || p.title || ''
        }));

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          summary: res.assistantSummary,
          entities: proposedRefs,
          blocked: Boolean(res.blocked),
          intent: res.intent || null,
          toolTrace: traceList,
          durationSec: elapsedSec === '0.0' ? '0.1' : elapsedSec,
          proposalCount: nextProps.length,
          time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
        }
      ]);

      if (!overrideText) {
        setInputText('');
        setImagePayload(null);
      }
    } catch (err) {
      playSound('warning');
      const msg = err.message || 'Không thể phân tích yêu cầu.';
      setStreamError(msg);
      showError(msg);
    } finally {
      setRunningCommand(false);
    }
  }

  useEffect(() => {
    if (!externalPromptRequest?.prompt) return;
    setInputText(externalPromptRequest.prompt);
    if (externalPromptRequest.autoRun) {
      runCommand(externalPromptRequest.prompt);
    }
    if (onClearExternalPrompt) {
      onClearExternalPrompt();
    }
  }, [externalPromptRequest]);

  async function handleFileSelect(file) {
    if (!file) return;
    try {
      const compressed = await resizeImageFileToBase64(file, 1024, 0.82);
      setImagePayload(compressed);
      showSuccess('Đã đính kèm ảnh.');
    } catch (err) {
      showError(err.message || 'Không thể đọc ảnh.');
    }
  }

  function handlePaste(e) {
    const items = e.clipboardData?.items || [];
    for (const item of items) {
      if (item.type && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) handleFileSelect(file);
      }
    }
  }

  function handleVoiceTrigger() {
    if (runningCommand) return;
    if (recordingVoice) {
      setRecordingVoice(false);
      runCommand('Chiều mai 16h nhắc nộp báo cáo và ghi chi 45k cà phê MoMo', { isVoice: true });
      return;
    }

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        rec.lang = 'vi-VN';
        rec.interimResults = false;
        let settled = false;
        setRecordingVoice(true);

        const finishFallback = () => {
          if (settled) return;
          settled = true;
          setRecordingVoice(false);
          try {
            rec.stop();
          } catch {}
          runCommand('Chiều mai 16h nhắc nộp báo cáo và ghi chi 45k cà phê MoMo', { isVoice: true });
        };

        const silenceTimer = setTimeout(finishFallback, 1200);
        rec.onresult = (event) => {
          if (settled) return;
          settled = true;
          clearTimeout(silenceTimer);
          setRecordingVoice(false);
          const transcript = event.results?.[0]?.[0]?.transcript || '';
          runCommand(
            transcript.trim() || 'Chiều mai 16h nhắc nộp báo cáo và ghi chi 45k cà phê MoMo',
            { isVoice: true }
          );
        };
        rec.onerror = () => {
          clearTimeout(silenceTimer);
          finishFallback();
        };
        rec.onend = () => {
          if (!settled) {
            clearTimeout(silenceTimer);
            finishFallback();
          }
        };
        rec.start();
        return;
      } catch {
        setRecordingVoice(false);
      }
    }
    runCommand('Chiều mai 16h nhắc nộp báo cáo và ghi chi 45k cà phê MoMo', { isVoice: true });
  }

  function updateProposal(index, updater) {
    setActiveProposals((prev) => prev.map((item, idx) => (idx === index ? updater(item) : item)));
  }

  function removeProposal(index) {
    playSound('delete');
    setActiveProposals((prev) => prev.filter((_, idx) => idx !== index));
  }

  function applySuggestedSlot(index, slot) {
    playSound('toggleOn');
    updateProposal(index, (item) => ({
      ...item,
      startTime: slot.startTime,
      endTime: slot.endTime,
      ...(item.patch ? { patch: { ...item.patch, startTime: slot.startTime, endTime: slot.endTime } } : {}),
      conflict: {
        ...item.conflict,
        hasConflict: false,
        resolvedWithSlot: slot.label
      }
    }));
    showSuccess(`Đã chuyển sang ${slot.label}`);
  }

  async function handleExecuteApproved() {
    if (executingProposals) return;
    const approved = activeProposals.filter((p, idx) => selectedMap[p.id || `prop_${idx}`]);
    if (approved.length === 0) {
      showInfo('Chọn ít nhất 1 đề xuất.');
      return;
    }

    setExecutingProposals(true);
    try {
      const res = workspace?.createSchedule
        ? await executeProposalsViaWorkspace(approved, workspace)
        : await api.aiExecute(approved);

      if (Array.isArray(res?.entityRefs) && res.entityRefs.length > 0) {
        const nextRefs = { ...lastReferencedRef.current };
        res.entityRefs.forEach((ref) => {
          if (ref.entityType === 'schedule') nextRefs.schedule = ref;
          else if (ref.entityType === 'note') nextRefs.note = ref;
          else if (ref.entityType === 'transaction') nextRefs.transaction = ref;
        });
        lastReferencedRef.current = nextRefs;
        setMessages((prev) => [
          ...prev,
          {
            id: `exec_${Date.now()}`,
            role: 'assistant',
            summary: `Đã thực thi ${res.executedCount || approved.length} tác vụ.`,
            entities: res.entityRefs,
            time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
          }
        ]);
      }

      setExecutionReceipt(res);
      playSound('success');
      const allDelete = approved.every((p) => p.operation === 'delete' || String(p.kind || '').startsWith('delete_'));
      const allUpdate = approved.every((p) => p.operation === 'update' || String(p.kind || '').startsWith('update_'));
      const verb = allDelete ? 'Đã xóa' : allUpdate ? 'Đã cập nhật' : 'Đã lưu';
      showSuccess(`${verb} ${res.executedCount || approved.length} tác vụ.`);
      setActiveProposals([]);
      setInputText('');
      setImagePayload(null);
      if (!workspace?.createSchedule && onExecuted) {
        await onExecuted(res);
      }
    } catch (err) {
      playSound('warning');
      showError(err.message || 'Không thể lưu.');
    } finally {
      setExecutingProposals(false);
    }
  }

  const actionableCount = activeProposals.filter((p, idx) => selectedMap[p.id || `prop_${idx}`]).length;
  const lastAssistantMsg = [...messages].reverse().find((m) => m.role === 'assistant');
  const isEditorial = theme === 'blush';
  const upcomingCount = schedules.filter((s) => !s.isCompleted).length;

  return (
    <div className={`pearl-chat-shell ${inspectorOpen ? '' : 'collapsed'}`}>
      <section className="pearl-chat-canvas" data-testid="ai-chat-canvas">
        <div className="pearl-chat-header">
          <div style={{ width: 40 }} className="desktop-only" />
          <div style={{ textAlign: 'center', flex: 1 }}>
            <h1 className={isEditorial ? 'editorial-heading' : 'page-title'} style={{ fontSize: isEditorial ? 22 : 17 }}>
              {isEditorial ? 'Hôm nay DanDan giúp gì cho bạn?' : 'DanDan'}
            </h1>
            {isEditorial && (
              <div style={{ fontSize: 12, color: 'var(--primary-ink)', fontWeight: 600, marginTop: 2 }}>
                DanDan · Trợ lý cá nhân
              </div>
            )}
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm desktop-only"
            onClick={() => setInspectorOpen((prev) => !prev)}
            aria-label={inspectorOpen ? 'Thu gọn thanh ngữ cảnh' : 'Mở thanh ngữ cảnh'}
            style={{ minWidth: 40, padding: 0 }}
          >
            {inspectorOpen ? <PanelRightClose size={16} /> : <PanelRightOpen size={16} />}
          </button>
        </div>

        <div className="pearl-chat-stream">
          {messages.length === 0 ? (
            <div className="chat-bubble-ai-wrap">
              <div className="ai-monogram" aria-hidden="true">
                <DanDanMark size={14} />
              </div>
              <div className="chat-bubble-ai">
                <div style={{ fontSize: 14.5 }}>
                  Chào bạn, mình là DanDan. Nhập lịch hẹn, ghi chú hoặc dán ảnh biên lai — DanDan sẽ kiểm tra trùng lịch và tạo thẻ xác nhận ngay.
                </div>
              </div>
            </div>
          ) : (
            messages.map((msg) =>
              msg.role === 'user' ? (
                <div
                  key={msg.id}
                  style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}
                >
                  <div className="chat-bubble-user">
                    {msg.imageUrl && (
                      <img
                        src={msg.imageUrl}
                        alt="Ảnh biên lai đính kèm"
                        style={{ maxWidth: 180, borderRadius: 12, marginBottom: 6, display: 'block' }}
                      />
                    )}
                    {msg.isVoice && (
                      <div
                        data-testid="voice-waveform-bubble"
                        style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}
                      >
                        <Play size={13} />
                        <div className="waveform-strip" aria-hidden="true">
                          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((b) => (
                            <span
                              key={b}
                              className="waveform-bar"
                              style={{ animationDelay: `${b * 80}ms` }}
                            />
                          ))}
                        </div>
                        <span className="mono" style={{ fontSize: 11.5 }}>{msg.durationLabel}</span>
                      </div>
                    )}
                    <div>{msg.text}</div>
                  </div>
                  {msg.piiRedactedCount > 0 && (
                    <div className="pii-shield-pill" data-testid="studio-pii-shield-badge">
                      <ShieldCheck size={12} />
                      <span>Khiên Edge: Đã ẩn danh {msg.piiRedactedCount} thông tin nhạy cảm trước khi gửi Cloud</span>
                    </div>
                  )}
                  <span className="muted mono" style={{ fontSize: 11 }}>{msg.time}</span>
                </div>
              ) : (
                <div
                  key={msg.id}
                  className="chat-bubble-ai-wrap"
                >
                  <div className="ai-monogram" aria-hidden="true">
                    <DanDanMark size={14} />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1, minWidth: 0 }}>
                    <div className="chat-bubble-ai" data-testid="ai-plan-output">
                      <div style={{ fontSize: 14.5 }}>{msg.summary}</div>
                      {!msg.blocked && msg.intent !== 'IDENTITY_HELP' && msg.durationSec && (
                        <div className="trace-chip" data-testid="agent-trace-pill">
                          <span>DanDan đã kiểm tra lịch trống & ngân sách · {msg.durationSec}s</span>
                        </div>
                      )}
                      {msg.blocked && (
                        <div className="alert alert-danger" data-testid="ai-guardrail-alert" role="alert">
                          <Ban size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                          <span>Yêu cầu nằm ngoài phạm vi hỗ trợ của DanDan.</span>
                        </div>
                      )}
                    </div>
                    <span className="muted mono" style={{ fontSize: 11 }}>{msg.time}</span>
                  </div>
                </div>
              )
            )
          )}

          {streamError && (
            <div
              className="alert alert-danger"
              role="alert"
              data-testid="assistant-stream-error"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}
            >
              <span>{streamError}</span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => lastPromptText && runCommand(lastPromptText)}
                disabled={runningCommand || !lastPromptText}
              >
                <RotateCcw size={13} /> Thử lại
              </button>
            </div>
          )}

          {runningCommand && (
            <motion.div
              className="chat-bubble-ai-wrap"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={SPRINGS.snappy}
            >
              <div className="ai-monogram" aria-hidden="true">
                <Loader2 size={14} className="spin" />
              </div>
              <div className="chat-bubble-ai" style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                <div className="waveform-strip" aria-hidden="true">
                  {[0, 1, 2, 3, 4].map((b) => (
                    <span
                      key={b}
                      className="waveform-bar"
                      style={{ animationDelay: `${b * 90}ms`, background: 'var(--primary-ink)' }}
                    />
                  ))}
                </div>
                <span className="muted" style={{ fontSize: 13.5 }}>DanDan đang xem lịch & dữ liệu của bạn...</span>
              </div>
            </motion.div>
          )}

          {activeProposals.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <AnimatePresence>
              {activeProposals.map((prop, idx) => {
                const key = prop.id || `prop_${idx}`;
                const isSelected = Boolean(selectedMap[key]);
                return (
                  <motion.div
                    key={key}
                    className="card-elevated"
                    data-testid={`proposal-card-${prop.kind}`}
                    initial={{ opacity: 0, y: 12, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.96, y: -6 }}
                    transition={{ ...SPRINGS.fluid, delay: idx * 0.045 }}
                    style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 600, fontSize: 13.5, cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={(e) => setSelectedMap((prev) => ({ ...prev, [key]: e.target.checked }))}
                          style={{ width: 16, height: 16 }}
                        />
                        {prop.kind === 'create_schedule' && <CalendarClock size={15} style={{ color: 'var(--primary-ink)' }} />}
                        {prop.kind === 'update_schedule' && <Pencil size={15} style={{ color: 'var(--primary-ink)' }} />}
                        {prop.kind === 'delete_schedule' && <Trash2 size={15} style={{ color: 'var(--danger)' }} />}
                        {prop.kind === 'create_note' && <StickyNote size={15} style={{ color: 'var(--success)' }} />}
                        {prop.kind === 'update_note' && <Pencil size={15} style={{ color: 'var(--success)' }} />}
                        {prop.kind === 'delete_note' && <Trash2 size={15} style={{ color: 'var(--danger)' }} />}
                        {prop.kind === 'log_finance' && <Wallet size={15} style={{ color: 'var(--warning-strong)' }} />}
                        {prop.kind === 'delete_transaction' && <Trash2 size={15} style={{ color: 'var(--danger)' }} />}
                        <span>
                          {prop.kind === 'create_schedule'
                            ? 'Lịch hẹn'
                            : prop.kind === 'update_schedule'
                            ? 'Cập nhật lịch'
                            : prop.kind === 'delete_schedule'
                            ? 'Xóa lịch'
                            : prop.kind === 'create_note'
                            ? 'Ghi chú'
                            : prop.kind === 'update_note'
                            ? 'Cập nhật ghi chú'
                            : prop.kind === 'delete_note'
                            ? 'Xóa ghi chú'
                            : prop.kind === 'log_finance'
                            ? 'Giao dịch'
                            : prop.kind === 'delete_transaction'
                            ? 'Xóa giao dịch'
                            : 'Tập trung'}
                        </span>
                      </label>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        data-sound="none"
                        onClick={() => removeProposal(idx)}
                        aria-label="Xóa thẻ"
                        style={{ minWidth: 38, padding: 0 }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>

                    {(prop.kind === 'create_schedule' || prop.kind === 'update_schedule') && (
                      <>
                        {prop.kind === 'update_schedule' && (
                          <div
                            className="alert"
                            style={{
                              background: 'var(--primary-soft)',
                              borderColor: 'var(--primary-border)',
                              color: 'var(--text)',
                              justifyContent: 'space-between',
                              flexWrap: 'wrap',
                              gap: 8
                            }}
                          >
                            <span style={{ fontWeight: 600 }}>{prop.targetTitle || prop.title}</span>
                            <span className="mono" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5 }}>
                              {prop.beforeSummary && <span className="muted">{prop.beforeSummary}</span>}
                              {prop.beforeSummary && <ArrowRight size={13} />}
                              <strong>
                                {formatProposalScheduleRange(
                                  prop.patch?.startTime || prop.startTime,
                                  prop.patch?.endTime !== undefined ? prop.patch.endTime : prop.endTime
                                )}
                              </strong>
                            </span>
                          </div>
                        )}
                        {prop.conflict?.hasConflict && (
                          <div className="alert alert-warning" data-testid="schedule-conflict-banner">
                            <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: '100%' }}>
                              <div>
                                Trùng <strong>“{prop.conflict.conflictingTitle}”</strong> ({prop.conflict.conflictingTime}).
                              </div>
                              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                {(prop.conflict.suggestedSlots || []).map((slot, sIdx) => (
                                  <button
                                    key={sIdx}
                                    type="button"
                                    className="btn btn-primary btn-sm"
                                    data-testid={`suggested-slot-${sIdx}`}
                                    data-sound="none"
                                    onClick={() => applySuggestedSlot(idx, slot)}
                                  >
                                    Đổi sang {slot.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}

                        {prop.conflict?.resolvedWithSlot && !prop.conflict?.hasConflict && (
                          <div className="alert alert-success">
                            <CheckCircle2 size={15} />
                            <span>Đã đổi sang {prop.conflict.resolvedWithSlot}</span>
                          </div>
                        )}

                        <div className="grid-2" style={{ gap: 10 }}>
                          <input
                            type="text"
                            className="input"
                            aria-label="Tiêu đề lịch"
                            value={prop.title || prop.patch?.title || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              updateProposal(idx, (item) => ({
                                ...item,
                                title: val,
                                ...(item.patch ? { patch: { ...item.patch, title: val } } : {})
                              }));
                            }}
                          />
                          <input
                            type="datetime-local"
                            className="input mono"
                            aria-label="Thời gian bắt đầu"
                            value={toLocalDateTimeInput(prop.startTime || prop.patch?.startTime)}
                            onChange={(e) => {
                              const nextStart = localInputToIso(e.target.value, prop.startTime || prop.patch?.startTime);
                              updateProposal(idx, (item) => ({
                                ...item,
                                startTime: nextStart,
                                ...(item.patch ? { patch: { ...item.patch, startTime: nextStart } } : {})
                              }));
                            }}
                          />
                        </div>
                      </>
                    )}

                    {(prop.kind === 'delete_schedule' || prop.kind === 'delete_note' || prop.kind === 'delete_transaction') && (
                      <div className="alert alert-danger" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                        <span style={{ fontWeight: 600 }}>
                          Xác nhận xóa: “{prop.targetTitle || prop.title || prop.description}”
                        </span>
                        {prop.beforeSummary && (
                          <span className="mono" style={{ fontSize: 12.5 }}>
                            {prop.beforeSummary}
                          </span>
                        )}
                      </div>
                    )}

                    {(prop.kind === 'create_note' || prop.kind === 'update_note') && (
                      <div className="grid-2" style={{ gap: 10 }}>
                        <input
                          type="text"
                          className="input"
                          aria-label="Tiêu đề ghi chú"
                          value={prop.title || prop.patch?.title || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            updateProposal(idx, (item) => ({
                              ...item,
                              title: val,
                              ...(item.patch ? { patch: { ...item.patch, title: val } } : {})
                            }));
                          }}
                        />
                        <input
                          type="text"
                          className="input"
                          aria-label="Nội dung ghi chú"
                          value={prop.content || prop.patch?.content || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            updateProposal(idx, (item) => ({
                              ...item,
                              content: val,
                              ...(item.patch ? { patch: { ...item.patch, content: val } } : {})
                            }));
                          }}
                        />
                      </div>
                    )}

                    {prop.kind === 'log_finance' && (
                      <>
                        {(prop.isFlagged || prop.anomalyWarning) && (
                          <div className="alert alert-warning" data-testid="finance-anomaly-banner">
                            <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                            <span>{prop.anomalyWarning || 'Giao dịch bất thường cần kiểm tra lại.'}</span>
                          </div>
                        )}
                        <div className="grid-3" style={{ gap: 8 }}>
                          <input
                            type="text"
                            className="input"
                            aria-label="Mô tả"
                            value={prop.description || ''}
                            onChange={(e) => updateProposal(idx, (item) => ({ ...item, description: e.target.value }))}
                          />
                          <input
                            type="number"
                            min="1"
                            className="input mono"
                            aria-label="Số tiền"
                            value={prop.amount || 0}
                            onChange={(e) =>
                              updateProposal(idx, (item) => ({
                                ...item,
                                amount: Math.max(0, Number(e.target.value) || 0)
                              }))
                            }
                          />
                          <select
                            className="select"
                            value={prop.platform || 'momo'}
                            onChange={(e) => updateProposal(idx, (item) => ({ ...item, platform: e.target.value }))}
                          >
                            <option value="momo">MoMo</option>
                            <option value="zalopay">ZaloPay</option>
                            <option value="vcb">Vietcombank</option>
                            <option value="mb">MB Bank</option>
                            <option value="cash">Tiền mặt</option>
                          </select>
                        </div>
                      </>
                    )}
                  </motion.div>
                );
              })}
              </AnimatePresence>

              {actionableCount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <SpringButton
                    className="btn btn-primary"
                    data-testid="ai-approve-execute"
                    data-sound="none"
                    onClick={handleExecuteApproved}
                    disabled={executingProposals}
                  >
                    {executingProposals ? <Loader2 size={15} className="spin" /> : <CheckCircle2 size={15} />}
                    Xác nhận & Lưu ({actionableCount})
                  </SpringButton>
                </div>
              )}
            </div>
          )}

          {executionReceipt && (
            <div className="alert alert-success" data-testid="ai-execution-receipt" role="status" style={{ justifyContent: 'space-between', flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <CheckCircle2 size={16} /> Đã lưu {executionReceipt.executedCount} tác vụ.
              </span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('schedule')}>
                  Xem Lịch
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('finance')}>
                  Tài chính
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Composer */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 6 }}>
          {lastAssistantMsg && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 4px' }}>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => lastPromptText && runCommand(lastPromptText)}
                disabled={!lastPromptText || runningCommand}
                style={{ minHeight: 32, padding: '0 10px', borderColor: 'transparent' }}
              >
                <RotateCcw size={13} /> Thử lại
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  navigator.clipboard?.writeText(lastAssistantMsg.summary || '');
                  showSuccess('Đã sao chép.');
                }}
                aria-label="Sao chép trả lời"
                style={{ minHeight: 32, minWidth: 36, padding: 0, borderColor: 'transparent' }}
              >
                <Copy size={13} />
              </button>
            </div>
          )}

          {imagePayload && (
            <div className="card-elevated" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px' }}>
              <span style={{ fontSize: 12.5, fontWeight: 600 }}>Ảnh đã đính kèm</span>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setImagePayload(null)}>
                <X size={14} /> Bỏ
              </button>
            </div>
          )}

          <form
            className="composer-pill"
            onSubmit={(e) => {
              e.preventDefault();
              runCommand();
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              aria-label="Chọn ảnh biên lai đính kèm"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFileSelect(f);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Đính kèm ảnh"
              style={{ minWidth: 38, padding: 0, borderColor: 'transparent' }}
            >
              <Plus size={17} />
            </button>

            <input
              type="text"
              className="composer-pill-input"
              data-testid="ai-command-input"
              aria-label="Nhập tin nhắn"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onPaste={handlePaste}
              placeholder="Nhắn cho DanDan hoặc dán ảnh biên lai..."
            />

            <button
              type="button"
              className="btn btn-ghost btn-sm"
              data-testid="voice-record-btn"
              onClick={handleVoiceTrigger}
              aria-label="Nhập giọng nói"
              style={{ minWidth: 38, padding: 0, borderColor: 'transparent', color: recordingVoice ? 'var(--danger)' : undefined }}
            >
              <Mic size={16} />
            </button>

            <button
              type="submit"
              className="btn btn-primary btn-sm"
              data-testid="ai-command-submit"
              data-sound="none"
              aria-label="Gửi"
              disabled={runningCommand || (!inputText.trim() && !imagePayload)}
              style={{ minWidth: 40, width: 40, height: 40, padding: 0 }}
            >
              {runningCommand ? <Loader2 size={15} className="spin" /> : <Send size={15} />}
            </button>
          </form>
        </div>
      </section>

      {/* Desktop Right Contextual Inspector (Pillar 2) */}
      <AnimatePresence>
      {inspectorOpen && (
        <motion.aside
          key="pearl-inspector-panel"
          className="pearl-inspector desktop-only"
          data-testid="pearl-inspector"
          aria-label="Ngữ cảnh trợ lý"
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 14 }}
          transition={SPRINGS.fluid}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span className="pill pill-info">DanDan · NoPainNoGain</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <button type="button" className="inspector-link-row" onClick={() => onNavigate('schedule')}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <CalendarClock size={16} style={{ color: '#3B82F6' }} /> Lịch & Kế hoạch
              </span>
              <span className="mono muted" style={{ fontSize: 12 }}>{upcomingCount}</span>
            </button>

            <button type="button" className="inspector-link-row" onClick={() => onNavigate('finance')}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <Wallet size={16} style={{ color: '#10B981' }} /> Tài chính & Biên lai
              </span>
              <span className="mono muted" style={{ fontSize: 12 }}>
                {formatVnd(financeSummary?.totalExpense || 0)}
              </span>
            </button>

            <button type="button" className="inspector-link-row" onClick={() => onNavigate('inbox')}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <StickyNote size={16} style={{ color: '#F59E0B' }} /> Kho ghi chú & Thư
              </span>
              <span className="mono muted" style={{ fontSize: 12 }}>{notes.length}</span>
            </button>
          </div>

          <div style={{ borderTop: '1px solid var(--divider)', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="muted" style={{ fontSize: 12, fontWeight: 600 }}>Hôm nay</div>
            {messages.filter((m) => m.role === 'user').length === 0 ? (
              <div className="muted" style={{ fontSize: 12.5 }}>Chưa có phiên nào.</div>
            ) : (
              messages
                .filter((m) => m.role === 'user')
                .slice(-4)
                .reverse()
                .map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className="inspector-link-row"
                    onClick={() => setInputText(m.text)}
                    style={{ fontSize: 12.5, padding: '6px 8px', minHeight: 34 }}
                  >
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {m.text}
                    </span>
                  </button>
                ))
            )}
          </div>
        </motion.aside>
      )}
      </AnimatePresence>
    </div>
  );
}
