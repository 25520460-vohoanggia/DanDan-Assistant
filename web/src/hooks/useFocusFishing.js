import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { useToast } from '../components/ToastProvider';
import { useSound } from '../components/SoundProvider';

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
function getLocalVnDate() {
  return new Date(Date.now() + VN_OFFSET_MS).toISOString().slice(0, 10);
}

function formatClockTitle(totalSeconds) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
  }
  return [m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

export function useFocusFishing() {
  const { showSuccess, showError, showInfo } = useToast();
  const { play: playSound } = useSound();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyAction, setBusyAction] = useState(false);

  const [profile, setProfile] = useState(null);
  const [activeSession, setActiveSession] = useState(null);
  const [recentSessions, setRecentSessions] = useState([]);
  const [collection, setCollection] = useState(null);
  const [ledger, setLedger] = useState([]);
  const [catalog, setCatalog] = useState(null);

  const [displayRemaining, setDisplayRemaining] = useState(0);
  const [recentCatch, setRecentCatch] = useState(null);
  const [completionResult, setCompletionResult] = useState(null);

  const anchorRef = useRef({ sessionId: null, remaining: 0, atMs: Date.now() });
  const completingRef = useRef(false);
  const tickingRef = useRef(false);
  const activeSessionRef = useRef(null);
  const currentVnDateRef = useRef(getLocalVnDate());
  const unloadPausedRef = useRef(false);
  const originalTitleRef = useRef(typeof document !== 'undefined' ? document.title : 'DanDan');

  useEffect(() => {
    activeSessionRef.current = activeSession;
  }, [activeSession]);

  const applySessionAnchor = useCallback((session) => {
    if (!session) {
      setDisplayRemaining(0);
      anchorRef.current = { sessionId: null, remaining: 0, atMs: Date.now() };
      return;
    }
    const rem = Math.max(0, Number(session.remainingSeconds ?? session.durationSeconds ?? 0));
    setDisplayRemaining(rem);
    anchorRef.current = { sessionId: session.id, remaining: rem, atMs: Date.now() };
  }, []);

  const loadState = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const res = await api.getFishingState();
      if (res.todayDate) {
        currentVnDateRef.current = res.todayDate;
      }
      setProfile(res.profile || null);
      setActiveSession(res.activeSession || null);
      setRecentSessions(Array.isArray(res.recentSessions) ? res.recentSessions : []);
      setCollection(res.collection || null);
      setLedger(Array.isArray(res.ledger) ? res.ledger : []);
      setCatalog(res.catalog || null);
      applySessionAnchor(res.activeSession || null);
    } catch (err) {
      setError(err.message || 'Không tải được dữ liệu Focus Fishing.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [applySessionAnchor]);

  useEffect(() => {
    loadState();
  }, [loadState]);

  // Auto-reset daily history & daily stats when crossing 00:00 (VN date rollover)
  useEffect(() => {
    const id = setInterval(() => {
      const nowVn = getLocalVnDate();
      if (nowVn !== currentVnDateRef.current) {
        currentVnDateRef.current = nowVn;
        loadState({ silent: true });
      }
    }, 30_000);
    return () => clearInterval(id);
  }, [loadState]);

  const triggerCatchToast = useCallback((catches) => {
    if (!Array.isArray(catches) || catches.length === 0) return;
    const latest = catches[catches.length - 1];
    setRecentCatch(latest);
    playSound('success');
    setTimeout(() => {
      setRecentCatch((curr) => (curr && curr.minute === latest.minute && curr.itemKey === latest.itemKey ? null : curr));
    }, 3400);
  }, [playSound]);

  const completeSession = useCallback(
    async (sessionId, retryOnEarly = true) => {
      if (!sessionId || completingRef.current) return;
      completingRef.current = true;
      try {
        const res = await api.completeFishingSession(sessionId);
        playSound('focusComplete');
        setActiveSession(null);
        applySessionAnchor(null);
        if (res.profile) setProfile(res.profile);
        if (res.collection) setCollection(res.collection);
        if (res.ledger) setLedger(res.ledger);
        if (res.session) {
          setRecentSessions((prev) => [res.session, ...prev.filter((s) => s.id !== res.session.id)].slice(0, 12));
        }
        if (res.summary) {
          setCompletionResult(res.summary);
        }
      } catch (err) {
        const msg = String(err?.message || '');
        if (retryOnEarly && msg.includes('chưa đủ thời gian')) {
          setTimeout(() => {
            completingRef.current = false;
            completeSession(sessionId, false);
          }, 1800);
          return;
        }
        showError(msg || 'Không thể hoàn thành phiên.');
      } finally {
        completingRef.current = false;
      }
    },
    [applySessionAnchor, playSound, showError]
  );

  const syncRunningProgress = useCallback(
    (forceTick = false) => {
      const current = activeSessionRef.current;
      if (!current || current.status !== 'running') return;

      const elapsedSinceAnchor = Math.floor((Date.now() - anchorRef.current.atMs) / 1000);
      const nextRem = Math.max(0, anchorRef.current.remaining - elapsedSinceAnchor);
      setDisplayRemaining(nextRem);

      const elapsedTotal = current.durationSeconds - nextRem;
      const expectedMinute = Math.floor(elapsedTotal / 60);

      // Sync with server whenever a new minute passes, every 20s, or on tab return
      if (
        !tickingRef.current &&
        current.mode === 'focus' &&
        !current.isInterrupted &&
        (forceTick || expectedMinute > (current.lastCaughtMinute || 0) || elapsedSinceAnchor >= 20)
      ) {
        tickingRef.current = true;
        api
          .tickFishingSession(current.id)
          .then((res) => {
            if (res.session) {
              setActiveSession(res.session);
              applySessionAnchor(res.session);
            }
            if (Array.isArray(res.newCatches) && res.newCatches.length > 0) {
              triggerCatchToast(res.newCatches);
            }
          })
          .catch(() => {})
          .finally(() => {
            tickingRef.current = false;
          });
      }

      if (nextRem <= 0) {
        completeSession(current.id);
      }
    },
    [applySessionAnchor, completeSession, triggerCatchToast]
  );

  // Smooth 1s UI countdown + periodic server catch tick
  useEffect(() => {
    if (!activeSession || activeSession.status !== 'running') {
      return undefined;
    }

    const intervalId = setInterval(() => {
      syncRunningProgress(false);
    }, 1000);

    return () => clearInterval(intervalId);
  }, [activeSession, syncRunningProgress]);

  // Show live countdown in browser tab title while running
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    if (activeSession?.status === 'running') {
      document.title = `${formatClockTitle(displayRemaining)} · Focus Fishing — DanDan`;
    } else {
      document.title = originalTitleRef.current;
    }
    return undefined;
  }, [activeSession?.status, displayRemaining]);

  useEffect(() => {
    return () => {
      if (typeof document !== 'undefined') {
        document.title = originalTitleRef.current;
      }
    };
  }, []);

  // Keep running across tab switches; sync immediately on tab return, and only pause when the web unloads/stops
  useEffect(() => {
    function handleVisibilityChange() {
      if (document.visibilityState === 'visible') {
        syncRunningProgress(true);
      }
    }

    function handleWebStop() {
      if (unloadPausedRef.current) return;
      const current = activeSessionRef.current;
      if (!current || current.status !== 'running') return;
      unloadPausedRef.current = true;
      api.pauseFishingSession(current.id, 'web_stopped', { keepalive: true }).catch(() => {});
    }

    function handlePageShow(event) {
      unloadPausedRef.current = false;
      if (event?.persisted) {
        loadState({ silent: true });
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handleWebStop);
    window.addEventListener('beforeunload', handleWebStop);
    window.addEventListener('pageshow', handlePageShow);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handleWebStop);
      window.removeEventListener('beforeunload', handleWebStop);
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, [loadState, syncRunningProgress]);

  const startSession = useCallback(
    async ({ hours = 0, minutes = 25, durationMinutes, label = '' } = {}) => {
      const totalMins =
        durationMinutes !== undefined
          ? Math.max(1, Math.min(360, Math.floor(Number(durationMinutes) || 25)))
          : Math.max(1, Math.min(360, Math.floor(Number(hours) || 0) * 60 + Math.floor(Number(minutes) || 0)));

      setBusyAction(true);
      try {
        const res = await api.startFishingSession({ durationMinutes: totalMins, label });
        setActiveSession(res.session);
        applySessionAnchor(res.session);
        setCompletionResult(null);
        playSound('toggleOn');
        showInfo(`Đã thả cần câu — bắt đầu phiên tập trung ${totalMins} phút!`);
      } catch (err) {
        if (err.message?.includes('chưa kết thúc')) {
          await loadState({ silent: true });
        }
        showError(err.message || 'Không thể bắt đầu phiên.');
      } finally {
        setBusyAction(false);
      }
    },
    [applySessionAnchor, loadState, playSound, showError, showInfo]
  );

  const pauseSession = useCallback(async () => {
    const current = activeSessionRef.current;
    if (!current || current.status !== 'running') return;
    setBusyAction(true);
    try {
      const res = await api.pauseFishingSession(current.id, 'manual');
      setActiveSession(res.session);
      applySessionAnchor(res.session);
      playSound('toggleOff');
    } catch (err) {
      showError(err.message || 'Không thể tạm dừng phiên.');
    } finally {
      setBusyAction(false);
    }
  }, [applySessionAnchor, playSound, showError]);

  const resumeSession = useCallback(async () => {
    const current = activeSessionRef.current;
    if (!current || current.status !== 'paused') return;
    setBusyAction(true);
    try {
      const res = await api.resumeFishingSession(current.id);
      setActiveSession(res.session);
      applySessionAnchor(res.session);
      playSound('toggleOn');
    } catch (err) {
      showError(err.message || 'Không thể tiếp tục phiên.');
    } finally {
      setBusyAction(false);
    }
  }, [applySessionAnchor, playSound, showError]);

  const resetSession = useCallback(async () => {
    const current = activeSessionRef.current;
    if (!current) return;
    setBusyAction(true);
    try {
      await api.resetFishingSession(current.id);
      setActiveSession(null);
      applySessionAnchor(null);
      playSound('toggleOff');
      showInfo('Đã đặt lại phiên tập trung.');
    } catch (err) {
      showError(err.message || 'Không thể đặt lại phiên.');
    } finally {
      setBusyAction(false);
    }
  }, [applySessionAnchor, playSound, showError, showInfo]);

  const clearHistory = useCallback(async () => {
    setBusyAction(true);
    try {
      await api.clearFishingHistory();
      setRecentSessions([]);
      playSound('toggleOff');
      showSuccess('Đã xóa lịch sử phiên hôm nay.');
    } catch (err) {
      showError(err.message || 'Không thể xóa lịch sử.');
    } finally {
      setBusyAction(false);
    }
  }, [playSound, showError, showSuccess]);

  const setCharacterGender = useCallback(
    async (gender) => {
      if (!profile || profile.characterGender === gender) return;
      setBusyAction(true);
      try {
        const res = await api.updateFishingProfile({ characterGender: gender });
        setProfile(res.profile);
        playSound('tap');
      } catch (err) {
        showError(err.message || 'Không thể đổi nhân vật.');
      } finally {
        setBusyAction(false);
      }
    },
    [playSound, profile, showError]
  );

  const buyItem = useCallback(
    async (itemId) => {
      setBusyAction(true);
      try {
        const res = await api.buyFishingItem(itemId);
        if (res.profile) setProfile(res.profile);
        if (res.ledger) setLedger(res.ledger);
        playSound('success');
        showSuccess(`Đã mua và trang bị "${res.purchasedItem?.name || itemId}"!`);
      } catch (err) {
        showError(err.message || 'Không thể mua vật phẩm.');
      } finally {
        setBusyAction(false);
      }
    },
    [playSound, showError, showSuccess]
  );

  const equipItem = useCallback(
    async (itemId) => {
      setBusyAction(true);
      try {
        const res = await api.equipFishingItem(itemId);
        if (res.profile) setProfile(res.profile);
        playSound('toggleOn');
      } catch (err) {
        showError(err.message || 'Không thể trang bị vật phẩm.');
      } finally {
        setBusyAction(false);
      }
    },
    [playSound, showError]
  );

  return {
    loading,
    error,
    busyAction,
    profile,
    activeSession,
    recentSessions,
    collection,
    ledger,
    catalog,
    displayRemaining,
    recentCatch,
    completionResult,
    setCompletionResult,
    reload: loadState,
    startSession,
    pauseSession,
    resumeSession,
    resetSession,
    clearHistory,
    completeSession,
    setCharacterGender,
    buyItem,
    equipItem
  };
}
