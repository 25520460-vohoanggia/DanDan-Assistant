import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowUp,
  ArrowRight,
  Paperclip,
  CheckCircle2,
  AlertTriangle,
  Ban,
  RotateCcw,
  Maximize2,
  Pencil,
  Trash2,
  CalendarClock,
  X,
  Loader2,
  ShieldCheck
} from 'lucide-react';
import { api } from '../api';
import { cleanDisplayName, formatVnd } from '../utils/labels';
import { edgeAiEngine } from '../services/edgeAiEngine';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  buildAiContextPayload,
  executeProposalsViaWorkspace,
  formatProposalScheduleRange
} from '../utils/aiProposalExecutor';
import { useToast } from './ToastProvider';
import { useSound } from './SoundProvider';
import AiOrb from './AiOrb';
import { AnimatedNumber, SPRINGS } from './MotionPrimitives';

function formatShortK(amount) {
  const n = Number(amount || 0);
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace('.0', '')}tr`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`;
  return String(n);
}

export default function AiCommandOverlay({
  open,
  summonOrigin,
  onClose,
  user,
  financeSummary,
  transactions = [],
  onExecuted,
  onOpenFullChat
}) {
  const workspace = useWorkspace();
  const { showSuccess, showError } = useToast();
  const { play: playSound } = useSound();
  const reduced = useReducedMotion();
  const [inputText, setInputText] = useState('');
  const [phase, setPhase] = useState('idle'); // 'idle' | 'active'
  const [loading, setLoading] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [userPrompt, setUserPrompt] = useState('');
  const [plan, setPlan] = useState(null);
  const [showChart, setShowChart] = useState(false);
  const [activeBarIdx, setActiveBarIdx] = useState(0);
  const [spawning, setSpawning] = useState(false);
  const [lastPiiRedaction, setLastPiiRedaction] = useState(null);
  const [edgeRagMatches, setEdgeRagMatches] = useState([]);
  const [commandError, setCommandError] = useState('');
  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);
  const prevOpenRef = useRef(false);
  const suppressCloseSoundRef = useRef(false);
  const historyRef = useRef([]);
  const lastReferencedRef = useRef({});
  const inputRef = useRef(null);
  const closeTimerRef = useRef(null);
  const spawnTimerRef = useRef(null);
  const focusTimerRef = useRef(null);

  const origin = {
    x: Number.isFinite(summonOrigin?.x) ? summonOrigin.x : 0,
    y: Number.isFinite(summonOrigin?.y) ? summonOrigin.y : 42
  };

  function resetOverlay() {
    setPhase('idle');
    setPlan(null);
    setUserPrompt('');
    setShowChart(false);
    setInputText('');
    setLastPiiRedaction(null);
    setEdgeRagMatches([]);
    setCommandError('');
  }

  useEffect(() => {
    clearTimeout(closeTimerRef.current);
    clearTimeout(spawnTimerRef.current);
    clearTimeout(focusTimerRef.current);

    if (open) {
      setMounted(true);
      setClosing(false);
      setSpawning(!reduced);
      if (!prevOpenRef.current) {
        playSound('orbOpen');
      }
      spawnTimerRef.current = setTimeout(() => setSpawning(false), reduced ? 10 : 380);
      focusTimerRef.current = setTimeout(() => {
        inputRef.current?.focus({ preventScroll: true });
      }, reduced ? 20 : 140);
    } else if (prevOpenRef.current) {
      setSpawning(false);
      if (!suppressCloseSoundRef.current) {
        playSound('orbClose');
      }
      suppressCloseSoundRef.current = false;

      if (reduced) {
        setClosing(false);
        setMounted(false);
        resetOverlay();
      } else {
        setClosing(true);
        closeTimerRef.current = setTimeout(() => {
          setClosing(false);
          setMounted(false);
          resetOverlay();
        }, 200);
      }
    }

    prevOpenRef.current = open;
    return () => {
      clearTimeout(spawnTimerRef.current);
      clearTimeout(focusTimerRef.current);
    };
  }, [open, reduced, playSound]);

  useEffect(() => () => clearTimeout(closeTimerRef.current), []);

  useEffect(() => {
    if (!open) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const spendingBars = useMemo(() => {
    const expenseTxs = transactions.filter((t) => t.type !== 'income');
    const grouped = {};
    expenseTxs.forEach((t) => {
      const cat = t.category || 'Khác';
      grouped[cat] = (grouped[cat] || 0) + Number(t.amount || 0);
    });
    const list = Object.entries(grouped)
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
    return list;
  }, [transactions]);

  const maxBar = Math.max(...spendingBars.map((b) => b.value), 1);
  const displayName = cleanDisplayName(user?.fullName);

  async function submitPrompt(rawText, forceChart = false) {
    const clean = String(rawText || '').trim();
    if (!clean || loading) return;

    const piiResult = edgeAiEngine.redactPii(clean);
    setLastPiiRedaction(piiResult.count > 0 ? piiResult : null);
    setEdgeRagMatches([]);
    setCommandError('');

    setUserPrompt(clean);
    setPhase('active');
    setLoading(true);
    setInputText('');
    playSound('send');
    const wantsFinanceChart =
      forceChart || /chi tiêu|ngân sách|tài chính|tuần này tiêu/i.test(clean);
    setShowChart(wantsFinanceChart);
    setActiveBarIdx(0);

    try {
      const ctxPayload = buildAiContextPayload({
        schedules: workspace?.schedules || [],
        notes: workspace?.notes || [],
        history: historyRef.current,
        lastReferenced: lastReferencedRef.current
      });
      const [ragRes, res] = await Promise.all([
        edgeAiEngine.semanticSearch(clean, 'notes', 2).catch(() => ({ matches: [] })),
        api.aiCommand({
          text: piiResult.redactedText || clean,
          ...ctxPayload
        })
      ]);
      const topMatches = (ragRes?.matches || [])
        .filter((m) => m.score >= 0.34)
        .map((m) => ({ ...m, elapsedMs: ragRes.elapsedMs || 2 }));
      setEdgeRagMatches(topMatches);
      setPlan(res);
      const proposedRefs = (Array.isArray(res?.proposals) ? res.proposals : [])
        .filter((p) => p.targetId)
        .map((p) => ({ entityType: p.entityType || 'schedule', id: p.targetId, title: p.targetTitle || p.title || '' }));
      historyRef.current = [
        ...historyRef.current,
        { role: 'user', text: piiResult.redactedText || clean },
        { role: 'assistant', text: res?.assistantSummary || '', entities: proposedRefs }
      ].slice(-6);
      const hasAlert =
        Boolean(res?.blocked) ||
        (Array.isArray(res?.proposals) &&
          res.proposals.some((p) => p?.conflict?.hasConflict || p?.isAnomaly));
      playSound(hasAlert ? 'warning' : 'nav');
    } catch (err) {
      playSound('warning');
      const msg = err.message || 'Không thể phân tích yêu cầu lúc này.';
      setCommandError(msg);
      showError(msg);
    } finally {
      setLoading(false);
    }
  }

  function applyFreeSlot(propIndex, slot) {
    playSound('toggleOn');
    setPlan((prev) => {
      if (!prev) return prev;
      const nextProps = prev.proposals.map((p, idx) =>
        idx === propIndex
          ? {
              ...p,
              startTime: slot.startTime,
              endTime: slot.endTime,
              ...(p.patch ? { patch: { ...p.patch, startTime: slot.startTime, endTime: slot.endTime } } : {}),
              conflict: { ...p.conflict, hasConflict: false, resolvedWithSlot: slot.label }
            }
          : p
      );
      return { ...prev, proposals: nextProps };
    });
  }

  async function handleExecute() {
    if (!plan?.proposals?.length || executing) return;
    setExecuting(true);
    try {
      const res = workspace?.createSchedule
        ? await executeProposalsViaWorkspace(plan.proposals, workspace)
        : await api.aiExecute(plan.proposals);

      if (Array.isArray(res?.entityRefs) && res.entityRefs.length > 0) {
        const nextRefs = { ...lastReferencedRef.current };
        res.entityRefs.forEach((ref) => {
          if (ref.entityType === 'schedule') nextRefs.schedule = ref;
          else if (ref.entityType === 'note') nextRefs.note = ref;
          else if (ref.entityType === 'transaction') nextRefs.transaction = ref;
        });
        lastReferencedRef.current = nextRefs;
        historyRef.current = [
          ...historyRef.current,
          { role: 'assistant', text: `Đã thực thi ${res.executedCount} tác vụ.`, entities: res.entityRefs }
        ].slice(-6);
      }

      suppressCloseSoundRef.current = true;
      playSound('success');
      const allDelete = plan.proposals.every((p) => p.operation === 'delete' || String(p.kind || '').startsWith('delete_'));
      const allUpdate = plan.proposals.every((p) => p.operation === 'update' || String(p.kind || '').startsWith('update_'));
      const verb = allDelete ? 'Đã xóa' : allUpdate ? 'Đã cập nhật' : 'Đã lưu';
      showSuccess(`${verb} ${res.executedCount || plan.proposals.length} tác vụ.`);
      if (!workspace?.createSchedule && onExecuted) await onExecuted(res);
      onClose();
    } catch (err) {
      playSound('warning');
      const msg = err.message || 'Không thể lưu đề xuất.';
      setCommandError(msg);
      showError(msg);
    } finally {
      setExecuting(false);
    }
  }

  const proposals = Array.isArray(plan?.proposals) ? plan.proposals : [];
  const isClosing = closing || !open;
  const shouldRender = open || mounted;
  const orbState = isClosing
    ? 'closing'
    : loading
    ? 'thinking'
    : phase === 'active'
    ? 'docked'
    : inputText.trim().length > 0
    ? 'typing'
    : spawning
    ? 'spawning'
    : 'idle';

  const dockedScale = 52 / 120;

  return (
    <AnimatePresence>
      {shouldRender && (
        <motion.div
          key="orb-backdrop"
          className="orb-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Trợ lý DanDan nổi"
          data-testid="ai-orb-overlay"
          onClick={isClosing ? undefined : onClose}
          style={{ pointerEvents: isClosing ? 'none' : 'auto' }}
          initial={{ opacity: 0 }}
          animate={{ opacity: isClosing ? 0 : 1 }}
          transition={{ duration: reduced ? 0.01 : isClosing ? 0.19 : 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
          {/* Apple Intelligence Perimeter Viewport Mesh & Edge Prism Sweep */}
          <motion.div
            className="orb-viewport-aura"
            aria-hidden="true"
            initial={reduced ? { opacity: 0.26 } : { opacity: 0, scale: 1.045 }}
            animate={
              reduced
                ? { opacity: isClosing ? 0 : 0.24 }
                : isClosing
                ? { opacity: 0, scale: 1.03 }
                : { opacity: [0, 0.9, 0.38], scale: [1.045, 1, 1] }
            }
            transition={{ duration: reduced ? 0.01 : isClosing ? 0.18 : 0.62, ease: [0.22, 1, 0.36, 1] }}
          />
          {!reduced && (
            <motion.div
              className="orb-edge-halo"
              aria-hidden="true"
              initial={{ opacity: 0, scale: 1.015 }}
              animate={
                isClosing
                  ? { opacity: 0, scale: 1.01 }
                  : { opacity: [0, 0.92, 0.34], scale: [1.015, 1, 1] }
              }
              transition={{ duration: isClosing ? 0.17 : 0.72, ease: [0.22, 1, 0.36, 1] }}
            />
          )}

          <motion.div
            key="orb-dialog-shell"
            className="orb-dialog-shell"
            onClick={(e) => e.stopPropagation()}
            initial={
              reduced
                ? { opacity: 0 }
                : { opacity: 0, x: origin.x, y: origin.y, scale: 0.78 }
            }
            animate={
              reduced
                ? { opacity: isClosing ? 0 : 1 }
                : isClosing
                ? { opacity: 0, x: origin.x * 0.75, y: origin.y * 0.75, scale: 0.84 }
                : { opacity: 1, x: 0, y: 0, scale: 1 }
            }
            transition={
              reduced
                ? { duration: 0.01 }
                : isClosing
                ? { duration: 0.185, ease: [0.32, 0, 0.67, 0] }
                : { type: 'spring', stiffness: 340, damping: 27, mass: 0.86 }
            }
          >
            <motion.div
              className="orb-dialog-flare"
              aria-hidden="true"
              initial={reduced ? false : { opacity: 0.92, scaleX: 0.55 }}
              animate={
                reduced
                  ? { opacity: isClosing ? 0 : 0.45 }
                  : isClosing
                  ? { opacity: 0, scaleX: 0.7 }
                  : { opacity: [0.95, 0.48], scaleX: [0.55, 1] }
              }
              transition={{ duration: reduced ? 0.01 : 0.48, ease: [0.22, 1, 0.36, 1] }}
            />

            <div className="orb-dialog">
              <motion.div
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}
                initial={reduced ? false : { opacity: 0, y: -6 }}
                animate={{ opacity: isClosing ? 0 : 1, y: isClosing ? -4 : 0 }}
                transition={{ duration: reduced ? 0.01 : 0.2, delay: reduced || isClosing ? 0 : 0.05 }}
              >
                <div style={{ display: 'flex', gap: 6 }}>
                  {phase === 'active' && (
                    <motion.button
                      type="button"
                      className="btn btn-sm"
                      onClick={resetOverlay}
                      whileTap={reduced ? undefined : { scale: 0.96 }}
                      style={{
                        background: 'rgba(255,255,255,0.08)',
                        borderColor: 'rgba(255,255,255,0.14)',
                        color: '#E2E8F0'
                      }}
                    >
                      <RotateCcw size={13} /> Mới
                    </motion.button>
                  )}
                  <motion.button
                    type="button"
                    className="btn btn-sm"
                    data-testid="orb-open-full-chat"
                    data-sound="none"
                    whileTap={reduced ? undefined : { scale: 0.96 }}
                    onClick={() => {
                      suppressCloseSoundRef.current = true;
                      onClose();
                      if (onOpenFullChat) onOpenFullChat(userPrompt);
                    }}
                    style={{
                      background: 'rgba(255,255,255,0.08)',
                      borderColor: 'rgba(255,255,255,0.14)',
                      color: '#E2E8F0'
                    }}
                  >
                    <Maximize2 size={13} /> Khung chat đầy đủ
                  </motion.button>
                </div>
                <motion.button
                  type="button"
                  className="btn btn-sm"
                  data-sound="none"
                  onClick={onClose}
                  aria-label="Đóng"
                  whileTap={reduced ? undefined : { scale: 0.92 }}
                  style={{
                    minWidth: 38,
                    padding: 0,
                    background: 'rgba(255,255,255,0.08)',
                    borderColor: 'rgba(255,255,255,0.14)',
                    color: '#E2E8F0'
                  }}
                >
                  <X size={15} />
                </motion.button>
              </motion.div>

              {/* Persistent Interactive 3D Crystal-Liquid Orb Stage */}
              <motion.div
                className={`orb-stage ${phase}`}
                data-testid={`orb-stage-${phase}`}
                initial={reduced ? false : { opacity: 0, scale: 0.32 }}
                animate={{
                  opacity: isClosing ? 0 : 1,
                  height: phase === 'active' ? 56 : 128,
                  scale: isClosing ? 0.38 : phase === 'active' ? dockedScale : 1
                }}
                transition={
                  reduced
                    ? { duration: 0.01 }
                    : isClosing
                    ? { duration: 0.18, ease: [0.32, 0, 0.67, 0] }
                    : { type: 'spring', stiffness: 320, damping: 25, delay: phase === 'idle' && spawning ? 0.02 : 0 }
                }
              >
                {!reduced && phase === 'idle' && !isClosing && (
                  <motion.div
                    className="orb-summon-ring"
                    aria-hidden="true"
                    initial={{ opacity: 0.88, scale: 0.28 }}
                    animate={{ opacity: 0, scale: 1.68 }}
                    transition={{ duration: 0.62, ease: [0.16, 1, 0.3, 1], delay: 0.04 }}
                  />
                )}
                <AiOrb state={orbState} size={120} pulseKey={inputText.length} interactive />
              </motion.div>

              <AnimatePresence mode="wait">
                {phase === 'idle' ? (
                  <motion.div
                    key="orb-idle-body"
                    initial={reduced ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: isClosing ? 0 : 1, y: isClosing ? 8 : 0 }}
                    exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8, transition: { duration: 0.14 } }}
                    transition={{ duration: reduced ? 0.01 : isClosing ? 0.14 : 0.24, delay: reduced || isClosing ? 0 : 0.08 }}
                    style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
                  >
                    <div style={{ textAlign: 'center', marginTop: 2 }}>
                      <div style={{ fontSize: 23, fontWeight: 700, letterSpacing: '-0.02em', color: '#F8FAFC' }}>
                        Chào {displayName}
                      </div>
                      <div style={{ fontSize: 22, fontWeight: 600, letterSpacing: '-0.02em', color: '#E2E8F0', marginTop: 2 }}>
                        <span className="orb-brand-accent">DanDan</span> giúp gì cho bạn?
                      </div>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="orb-active-body"
                    initial={reduced ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: isClosing ? 0 : 1, y: isClosing ? 8 : 0 }}
                    exit={reduced ? { opacity: 0 } : { opacity: 0, transition: { duration: 0.15 } }}
                    transition={reduced ? { duration: 0.01 } : SPRINGS.fluid}
                    style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
                  >
                    <motion.div
                      initial={reduced ? false : { opacity: 0, scale: 0.95, y: 8 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      transition={SPRINGS.snappy}
                      style={{
                        alignSelf: 'flex-end',
                        maxWidth: '82%',
                        padding: '10px 15px',
                        borderRadius: 18,
                        background: 'rgba(255,255,255,0.09)',
                        border: '1px solid rgba(255,255,255,0.12)',
                        fontSize: 13.5,
                        color: '#F8FAFC'
                      }}
                    >
                      {userPrompt}
                    </motion.div>

                    {lastPiiRedaction?.count > 0 && (
                      <div className="pii-shield-pill orb-dark-pill" data-testid="orb-pii-shield-badge">
                        <ShieldCheck size={13} />
                        <span>
                          Khiên Edge: Đã ẩn danh {lastPiiRedaction.count} thông tin nhạy cảm trước khi gửi Cloud
                        </span>
                      </div>
                    )}

                    {edgeRagMatches.length > 0 && (
                      <div className="edge-rag-mini" data-testid="orb-edge-rag-chip">
                        <span>
                          Edge Vector · {Math.round(edgeRagMatches[0].score * 100)}% khớp “{edgeRagMatches[0].meta?.title || 'Ghi chú'}” · {edgeRagMatches[0].elapsedMs}ms tại máy
                        </span>
                      </div>
                    )}

                    {loading ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#94A3B8', fontSize: 13.5 }}>
                        <Loader2 size={15} className="spin" /> DanDan đang xem lịch & dữ liệu của bạn...
                      </div>
                    ) : (
                      <>
                        {plan?.assistantSummary && (
                          <motion.div
                            initial={reduced ? false : { opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: reduced ? 0.01 : 0.2 }}
                            style={{ fontSize: 14.5, lineHeight: 1.55, color: '#E2E8F0' }}
                          >
                            {plan.assistantSummary}
                          </motion.div>
                        )}

                        {plan?.blocked && (
                          <motion.div
                            initial={reduced ? false : { opacity: 0, scale: 0.97 }}
                            animate={{ opacity: 1, scale: 1 }}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 10,
                              padding: '10px 12px',
                              borderRadius: 14,
                              background: 'rgba(244,63,94,0.14)',
                              border: '1px solid rgba(251,113,133,0.30)',
                              color: '#FDA4AF',
                              fontSize: 13
                            }}
                          >
                            <Ban size={16} />
                            <span>Yêu cầu nằm ngoài phạm vi hỗ trợ của DanDan.</span>
                          </motion.div>
                        )}

                        {commandError && (
                          <div
                            role="alert"
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 10,
                              padding: '10px 12px',
                              borderRadius: 14,
                              background: 'rgba(244,63,94,0.14)',
                              border: '1px solid rgba(251,113,133,0.32)',
                              color: '#FECDD3',
                              fontSize: 13
                            }}
                          >
                            <span>{commandError}</span>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => submitPrompt(userPrompt, showChart)}
                            >
                              <RotateCcw size={13} /> Thử lại
                            </button>
                          </div>
                        )}

                        {showChart && (
                          <motion.div
                            className="orb-chart-card"
                            data-testid="orb-luminous-chart"
                            initial={reduced ? false : { opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={SPRINGS.fluid}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#94A3B8', marginBottom: 6 }}>
                              <span>Chi tiêu theo nhóm</span>
                              <AnimatedNumber
                                className="mono"
                                value={Number(financeSummary?.totalExpense ?? 0)}
                                formatter={formatVnd}
                              />
                            </div>
                            {spendingBars.length === 0 ? (
                              <div style={{ fontSize: 12.5, color: '#94A3B8', padding: '12px 0' }}>
                                Chưa có giao dịch chi tiêu trong tuần.
                              </div>
                            ) : (
                              <div className="orb-bars-row">
                                {spendingBars.map((bar, idx) => {
                                  const heightPct = Math.max(22, Math.round((bar.value / maxBar) * 100));
                                  const isLit = idx === activeBarIdx;
                                  return (
                                    <button
                                      key={bar.label}
                                      type="button"
                                      className={`orb-bar-col ${isLit ? 'lit' : ''}`}
                                      data-testid={`orb-bar-${idx}`}
                                      onMouseEnter={() => setActiveBarIdx(idx)}
                                      onClick={() => setActiveBarIdx(idx)}
                                    >
                                      <span className="orb-bar-tooltip">{formatShortK(bar.value)}</span>
                                      <motion.div
                                        className="orb-bar-fill"
                                        initial={reduced ? false : { scaleY: 0.15, opacity: 0 }}
                                        animate={{ scaleY: 1, opacity: 1 }}
                                        transition={
                                          reduced
                                            ? { duration: 0.01 }
                                            : { type: 'spring', stiffness: 320, damping: 24, delay: idx * 0.045 }
                                        }
                                        style={{
                                          height: `${Math.round(heightPct * 0.72)}%`,
                                          transformOrigin: 'bottom center'
                                        }}
                                      />
                                      <span style={{ fontSize: 10.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>
                                        {bar.label}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </motion.div>
                        )}

                        {proposals.length > 0 && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                            {proposals.map((prop, idx) => {
                              const isUpdate = prop.operation === 'update' || String(prop.kind || '').startsWith('update_');
                              const isDelete = prop.operation === 'delete' || String(prop.kind || '').startsWith('delete_');
                              const badgeLabel =
                                prop.kind === 'update_schedule'
                                  ? 'Cập nhật lịch'
                                  : prop.kind === 'delete_schedule'
                                  ? 'Xóa lịch'
                                  : prop.kind === 'update_note'
                                  ? 'Cập nhật ghi chú'
                                  : prop.kind === 'delete_note'
                                  ? 'Xóa ghi chú'
                                  : prop.kind === 'delete_transaction'
                                  ? 'Xóa giao dịch'
                                  : prop.kind === 'create_schedule'
                                  ? 'Lịch hẹn mới'
                                  : prop.kind === 'create_note'
                                  ? 'Ghi chú mới'
                                  : prop.kind === 'log_finance'
                                  ? 'Giao dịch'
                                  : 'Tập trung';
                              const afterRange =
                                prop.kind === 'update_schedule' || prop.kind === 'create_schedule'
                                  ? formatProposalScheduleRange(
                                      prop.patch?.startTime || prop.startTime,
                                      prop.patch?.endTime !== undefined ? prop.patch.endTime : prop.endTime
                                    )
                                  : '';

                              return (
                                <motion.div
                                  key={prop.id || idx}
                                  data-testid={`orb-proposal-${prop.kind}`}
                                  initial={reduced ? false : { opacity: 0, y: 12, scale: 0.97 }}
                                  animate={{ opacity: 1, y: 0, scale: 1 }}
                                  transition={
                                    reduced
                                      ? { duration: 0.01 }
                                      : { type: 'spring', stiffness: 360, damping: 28, delay: idx * 0.05 }
                                  }
                                  style={{
                                    padding: '10px 12px',
                                    borderRadius: 14,
                                    background: isDelete
                                      ? 'rgba(244,63,94,0.12)'
                                      : isUpdate
                                      ? 'rgba(79,70,229,0.16)'
                                      : 'rgba(255,255,255,0.05)',
                                    border: isDelete
                                      ? '1px solid rgba(251,113,133,0.34)'
                                      : isUpdate
                                      ? '1px solid rgba(129,140,248,0.38)'
                                      : '1px solid rgba(255,255,255,0.10)',
                                    fontSize: 13
                                  }}
                                >
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                                    <span
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 4,
                                        fontSize: 11,
                                        fontWeight: 600,
                                        color: isDelete ? '#FDA4AF' : isUpdate ? '#A5B4FC' : '#94A3B8'
                                      }}
                                    >
                                      {isDelete ? (
                                        <Trash2 size={12} />
                                      ) : isUpdate ? (
                                        <Pencil size={12} />
                                      ) : (
                                        <CalendarClock size={12} />
                                      )}
                                      {badgeLabel}
                                    </span>
                                  </div>

                                  <div style={{ fontWeight: 600, color: '#F8FAFC' }}>
                                    {prop.targetTitle || prop.title || prop.description || prop.taskTitle}
                                  </div>

                                  {isUpdate && (prop.beforeSummary || afterRange) && (
                                    <div
                                      className="mono"
                                      style={{
                                        marginTop: 5,
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 6,
                                        flexWrap: 'wrap',
                                        fontSize: 11.5,
                                        color: '#CBD5E1'
                                      }}
                                    >
                                      {prop.beforeSummary && <span style={{ opacity: 0.75 }}>{prop.beforeSummary}</span>}
                                      {prop.beforeSummary && afterRange && <ArrowRight size={12} style={{ color: '#A5B4FC' }} />}
                                      {afterRange && <strong style={{ color: '#E0E7FF' }}>{afterRange}</strong>}
                                    </div>
                                  )}

                                  {!isUpdate && (afterRange || (isDelete && prop.beforeSummary)) && (
                                    <div className="mono" style={{ marginTop: 4, fontSize: 11.5, color: isDelete ? '#FECDD3' : '#CBD5E1' }}>
                                      {isDelete ? prop.beforeSummary : afterRange}
                                    </div>
                                  )}

                                  {prop.conflict?.hasConflict && (
                                    <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 6, color: '#FBBF24' }}>
                                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                                        <AlertTriangle size={14} /> Trùng “{prop.conflict.conflictingTitle}”
                                      </span>
                                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                        {(prop.conflict.suggestedSlots || []).map((slot, sIdx) => (
                                          <button
                                            key={sIdx}
                                            type="button"
                                            className="btn btn-sm"
                                            data-sound="none"
                                            onClick={() => applyFreeSlot(idx, slot)}
                                            style={{ background: '#4F46E5', color: '#FFFFFF', border: 'none', minHeight: 34 }}
                                          >
                                            Đổi {slot.label}
                                          </button>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                </motion.div>
                              );
                            })}

                            <motion.button
                              type="button"
                              className={`btn btn-sm ${
                                proposals.every((p) => p.operation === 'delete') ? 'btn-danger' : 'btn-success'
                              }`}
                              data-sound="none"
                              onClick={handleExecute}
                              disabled={executing}
                              whileTap={reduced ? undefined : { scale: 0.96 }}
                              style={{ alignSelf: 'flex-end' }}
                            >
                              {executing ? <Loader2 size={14} className="spin" /> : <CheckCircle2 size={14} />}
                              {proposals.every((p) => p.operation === 'delete')
                                ? `Xác nhận xóa (${proposals.length})`
                                : `Xác nhận & Lưu (${proposals.length})`}
                            </motion.button>
                          </div>
                        )}
                      </>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              <motion.form
                className="orb-composer-pill"
                initial={reduced ? false : { opacity: 0, y: 14, scale: 0.96 }}
                animate={{
                  opacity: isClosing ? 0 : 1,
                  y: isClosing ? 10 : 0,
                  scale: isClosing ? 0.96 : 1
                }}
                transition={
                  reduced
                    ? { duration: 0.01 }
                    : isClosing
                    ? { duration: 0.14 }
                    : { type: 'spring', stiffness: 360, damping: 28, delay: 0.15 }
                }
                onSubmit={(e) => {
                  e.preventDefault();
                  submitPrompt(inputText);
                }}
              >
                <span
                  style={{ width: 34, height: 34, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8' }}
                  aria-hidden="true"
                >
                  <Paperclip size={16} />
                </span>
                <input
                  ref={inputRef}
                  type="text"
                  className="composer-pill-input"
                  data-testid="orb-input"
                  aria-label="Nhập yêu cầu cho DanDan"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Nhắn cho DanDan hoặc dán ảnh biên lai..."
                  style={{ color: '#F8FAFC' }}
                />
                <motion.button
                  type="submit"
                  className="orb-send-btn"
                  data-testid="orb-send-btn"
                  data-sound="none"
                  aria-label="Gửi"
                  disabled={!inputText.trim() || loading}
                  animate={{
                    scale: inputText.trim() ? 1 : 0.88,
                    opacity: inputText.trim() ? 1 : 0.45
                  }}
                  whileTap={inputText.trim() && !reduced ? { scale: 0.9 } : undefined}
                  transition={SPRINGS.snappy}
                >
                  <ArrowUp size={17} />
                </motion.button>
              </motion.form>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
