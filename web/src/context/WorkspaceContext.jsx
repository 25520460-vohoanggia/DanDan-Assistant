import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, getToken, setToken } from '../api';
import { computeFinanceSummary } from '../utils/finance';
import { edgeAiEngine } from '../services/edgeAiEngine';
import { useToast } from '../components/ToastProvider';
import { useSound } from '../components/SoundProvider';

const WorkspaceContext = createContext(null);

const REVALIDATE_STALE_MS = 30_000;
const AUTO_SYNC_STORAGE_KEY = 'dandan_gws_autosync_at';
const AUTO_SYNC_COOLDOWN_MS = 180_000;

function readAutoSyncStamp() {
  try {
    return Number(sessionStorage.getItem(AUTO_SYNC_STORAGE_KEY) || 0);
  } catch {
    return 0;
  }
}

function writeAutoSyncStamp(ts) {
  try {
    if (ts > 0) sessionStorage.setItem(AUTO_SYNC_STORAGE_KEY, String(ts));
    else sessionStorage.removeItem(AUTO_SYNC_STORAGE_KEY);
  } catch {
    // Ignore storage restriction in private mode
  }
}

function matchesKey(row, targetKey) {
  if (!row) return false;
  return row.id === targetKey || row._clientKey === targetKey || String(row.id) === String(targetKey);
}

function makeTempId(prefix) {
  return `tmp_${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function WorkspaceProvider({ children }) {
  const { showError } = useToast();
  const { play: playSound } = useSound();

  const [token, setAuthToken] = useState(() => getToken());
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(Boolean(getToken()));

  const [schedules, setSchedules] = useState([]);
  const [timers, setTimers] = useState([]);
  const [notes, setNotes] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [emails, setEmails] = useState([]);
  const [briefing, setBriefing] = useState(null);
  const [morningBrief, setMorningBrief] = useState(null);
  const [weeklyBudgetVnd, setWeeklyBudgetVnd] = useState(null);
  const [googleStatus, setGoogleStatus] = useState({
    googleOAuthConfigured: false,
    connected: false,
    hasCalendarScope: false,
    hasGmailScope: false,
    email: ''
  });

  const [pendingCount, setPendingCount] = useState(0);
  const [syncError, setSyncError] = useState('');

  const syncVersionRef = useRef(0);
  const pendingMutationsRef = useRef(0);
  const lastSyncedAtRef = useRef(0);
  const briefingRef = useRef(null);
  const schedulesRef = useRef([]);
  const notesRef = useRef([]);
  const transactionsRef = useRef([]);
  const timersRef = useRef([]);
  const emailsRef = useRef([]);
  const googleStatusRef = useRef(googleStatus);
  const autoSyncInFlightRef = useRef(null);

  const tempPromisesRef = useRef(new Map());
  const cancelledTempsRef = useRef(new Set());
  const itemOpVersionRef = useRef(new Map());

  useEffect(() => {
    googleStatusRef.current = googleStatus;
  }, [googleStatus]);

  useEffect(() => {
    briefingRef.current = briefing;
  }, [briefing]);
  useEffect(() => {
    schedulesRef.current = schedules;
  }, [schedules]);
  useEffect(() => {
    notesRef.current = notes;
  }, [notes]);
  useEffect(() => {
    transactionsRef.current = transactions;
  }, [transactions]);
  useEffect(() => {
    timersRef.current = timers;
  }, [timers]);
  useEffect(() => {
    emailsRef.current = emails;
  }, [emails]);

  useEffect(() => {
    if (!token) return;
    edgeAiEngine.scheduleWarmUp();
  }, [token]);

  useEffect(() => {
    if (!token) return undefined;
    const timer = setTimeout(() => {
      edgeAiEngine.indexCollection(
        'notes',
        notes.map((n) => ({
          id: n.id,
          text: `${n.title || ''}. ${n.content || ''}`,
          meta: { title: n.title, content: n.content, category: n.category }
        }))
      );
      edgeAiEngine.indexCollection(
        'schedules',
        schedules.map((s) => ({
          id: s.id,
          text: `${s.title || ''}. ${s.description || ''}`,
          meta: { title: s.title, startTime: s.startTime }
        }))
      );
      edgeAiEngine.indexCollection(
        'emails',
        emails.map((e) => ({
          id: e.id,
          text: `${e.subject || ''} ${e.snippet || ''} ${e.sender || ''}`,
          meta: { subject: e.subject, sender: e.sender, category: e.category }
        }))
      );
    }, 220);
    return () => clearTimeout(timer);
  }, [token, notes, schedules, emails]);

  const financeSummary = useMemo(
    () => computeFinanceSummary(transactions, weeklyBudgetVnd),
    [transactions, weeklyBudgetVnd]
  );
  const syncStatus = syncError ? 'error' : pendingCount > 0 ? 'syncing' : 'idle';

  const beginMutation = useCallback(() => {
    pendingMutationsRef.current += 1;
    setPendingCount(pendingMutationsRef.current);
    setSyncError('');
  }, []);

  const endMutation = useCallback((errorMsg = '') => {
    pendingMutationsRef.current = Math.max(0, pendingMutationsRef.current - 1);
    setPendingCount(pendingMutationsRef.current);
    if (errorMsg) setSyncError(errorMsg);
  }, []);

  const nextItemOp = useCallback((key) => {
    const strKey = String(key);
    const nextVer = (itemOpVersionRef.current.get(strKey) || 0) + 1;
    itemOpVersionRef.current.set(strKey, nextVer);
    return nextVer;
  }, []);

  const isLatestItemOp = useCallback((key, ver) => itemOpVersionRef.current.get(String(key)) === ver, []);

  const resolveRealId = useCallback(async (rawId) => {
    if (!String(rawId).startsWith('tmp_')) return rawId;
    const inflight = tempPromisesRef.current.get(rawId);
    if (!inflight) return null;
    const realRow = await inflight;
    return realRow?.id ?? null;
  }, []);

  const clearWorkspaceState = useCallback(() => {
    syncVersionRef.current += 1;
    tempPromisesRef.current.clear();
    cancelledTempsRef.current.clear();
    itemOpVersionRef.current.clear();
    pendingMutationsRef.current = 0;
    lastSyncedAtRef.current = 0;
    autoSyncInFlightRef.current = null;
    writeAutoSyncStamp(0);
    setPendingCount(0);
    setSyncError('');
    setUser(null);
    setSchedules([]);
    setTimers([]);
    setNotes([]);
    setTransactions([]);
    setEmails([]);
    setBriefing(null);
    setMorningBrief(null);
    setWeeklyBudgetVnd(null);
  }, []);

  const handleAuthFailure = useCallback(() => {
    setToken(null);
    setAuthToken(null);
    clearWorkspaceState();
    setBooting(false);
  }, [clearWorkspaceState]);

  const loadBriefing = useCallback(async (expectedVersion = syncVersionRef.current) => {
    if (!getToken()) return null;
    try {
      const res = await api.aiBriefing();
      if (expectedVersion === syncVersionRef.current && res?.briefing) {
        setBriefing(res.briefing);
        return res.briefing;
      }
    } catch {
      // Decoupled background briefing silently falls back to local synthesis
    }
    return null;
  }, []);

  const bootstrapWorkspace = useCallback(
    async ({ silent = false, forceBriefing = false } = {}) => {
      if (!getToken()) {
        setBooting(false);
        return false;
      }
      const ver = ++syncVersionRef.current;
      if (!silent) {
        setBooting(true);
      }

      try {
        const res = await api.workspaceBootstrap();
        if (ver !== syncVersionRef.current) return false;
        if (silent && pendingMutationsRef.current > 0) {
          return false;
        }

        setUser(res.user || null);
        setSchedules(Array.isArray(res.schedules) ? res.schedules : []);
        setTimers(Array.isArray(res.timers) ? res.timers : []);
        setNotes(Array.isArray(res.notes) ? res.notes : []);
        setTransactions(Array.isArray(res.transactions) ? res.transactions : []);
        setEmails(Array.isArray(res.emails) ? res.emails : []);
        if (Number.isFinite(Number(res.financeSummary?.weeklyBudgetVnd)) && Number(res.financeSummary.weeklyBudgetVnd) > 0) {
          setWeeklyBudgetVnd(Math.round(Number(res.financeSummary.weeklyBudgetVnd)));
        }
        lastSyncedAtRef.current = Date.now();
        setSyncError('');

        if (forceBriefing || !briefingRef.current) {
          setTimeout(() => {
            if (ver === syncVersionRef.current) {
              loadBriefing(ver);
            }
          }, 50);
        }
        return true;
      } catch (err) {
        if (ver !== syncVersionRef.current) return false;
        const msg = String(err?.message || '');
        if (msg.includes('401') || msg.toLowerCase().includes('phiên')) {
          handleAuthFailure();
        } else {
          setSyncError(msg || 'Không thể đồng bộ dữ liệu.');
          if (!silent) showError(msg || 'Không thể đồng bộ dữ liệu.');
        }
        return false;
      } finally {
        if (ver === syncVersionRef.current) {
          setBooting(false);
        }
      }
    },
    [handleAuthFailure, loadBriefing, showError]
  );

  useEffect(() => {
    if (token) {
      bootstrapWorkspace({ silent: false, forceBriefing: true });
    } else {
      setBooting(false);
    }
  }, [token, bootstrapWorkspace]);

  // Silent revalidation ONLY when tab becomes visible after >30s idle (no polling setInterval)
  useEffect(() => {
    function handleVisibility() {
      if (
        document.visibilityState === 'visible' &&
        getToken() &&
        pendingMutationsRef.current === 0 &&
        Date.now() - lastSyncedAtRef.current > REVALIDATE_STALE_MS
      ) {
        bootstrapWorkspace({ silent: true, forceBriefing: false });
      }
    }
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [bootstrapWorkspace]);

  const handleAuthSuccess = useCallback((res) => {
    if (res?.token) {
      setToken(res.token);
      setAuthToken(res.token);
    }
    setUser(res?.user || null);
    setBriefing(null);
    setBooting(true);
  }, []);

  const refreshGoogleStatus = useCallback(async () => {
    if (!getToken()) {
      setGoogleStatus({
        googleOAuthConfigured: false,
        connected: false,
        hasCalendarScope: false,
        hasGmailScope: false,
        email: ''
      });
      return null;
    }
    try {
      const status = await api.getGoogleAuthStatus();
      setGoogleStatus({
        googleOAuthConfigured: Boolean(status?.googleOAuthConfigured),
        connected: Boolean(status?.connected),
        hasCalendarScope: Boolean(status?.hasCalendarScope),
        hasGmailScope: Boolean(status?.hasGmailScope),
        email: status?.email || ''
      });
      return status;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    if (!token) {
      setGoogleStatus({
        googleOAuthConfigured: false,
        connected: false,
        hasCalendarScope: false,
        hasGmailScope: false,
        email: ''
      });
      return;
    }
    refreshGoogleStatus();
  }, [token, refreshGoogleStatus]);

  const logout = useCallback(() => {
    setToken(null);
    setAuthToken(null);
    setGoogleStatus({
      googleOAuthConfigured: false,
      connected: false,
      hasCalendarScope: false,
      hasGmailScope: false,
      email: ''
    });
    clearWorkspaceState();
  }, [clearWorkspaceState]);

  // --- Optimistic Schedules ---
  const createSchedule = useCallback(
    (payload) => {
      const tempId = makeTempId('sched');
      const nowIso = new Date().toISOString();
      const optimistic = {
        id: tempId,
        _clientKey: tempId,
        title: payload.title,
        description: payload.description || '',
        startTime: payload.startTime,
        endTime: payload.endTime || null,
        category: payload.category || 'personal',
        priority: payload.priority || 'other',
        reminderMinutes: Number(payload.reminderMinutes ?? 15),
        isCompleted: false,
        source: 'local',
        createdAt: nowIso,
        updatedAt: nowIso
      };

      setSchedules((prev) => [optimistic, ...prev]);
      const syncVer = syncVersionRef.current;
      beginMutation();

      const reqPromise = api
        .createSchedule(payload)
        .then(async (res) => {
          const created = res?.schedule;
          if (!created || syncVer !== syncVersionRef.current) return created || null;
          if (cancelledTempsRef.current.has(tempId)) {
            cancelledTempsRef.current.delete(tempId);
            await api.deleteSchedule(created.id).catch(() => {});
            return null;
          }
          setSchedules((prev) =>
            prev.map((row) =>
              matchesKey(row, tempId)
                ? {
                    ...created,
                    _clientKey: tempId,
                    ...(itemOpVersionRef.current.has(`sched:${tempId}`) ? { isCompleted: row.isCompleted } : {})
                  }
                : row
            )
          );
          lastSyncedAtRef.current = Date.now();
          endMutation();
          if (googleStatusRef.current?.connected && googleStatusRef.current?.hasCalendarScope) {
            api
              .syncGoogleCalendar()
              .then((syncRes) => {
                if (Array.isArray(syncRes?.schedules) && pendingMutationsRef.current === 0) {
                  setSchedules(syncRes.schedules);
                }
              })
              .catch(() => {});
          }
          return created;
        })
        .catch((err) => {
          if (syncVer === syncVersionRef.current) {
            setSchedules((prev) => prev.filter((row) => !matchesKey(row, tempId)));
            playSound('warning');
            const msg = err?.message || 'Không thể lưu lịch hẹn.';
            showError(msg);
            endMutation(msg);
          } else {
            endMutation();
          }
          return null;
        })
        .finally(() => {
          tempPromisesRef.current.delete(tempId);
        });

      tempPromisesRef.current.set(tempId, reqPromise);
      return optimistic;
    },
    [beginMutation, endMutation, playSound, showError]
  );

  const updateSchedule = useCallback(
    async (itemOrId, patch = {}) => {
      const targetId = typeof itemOrId === 'object' ? itemOrId.id : itemOrId;
      const existing = schedulesRef.current.find((row) => matchesKey(row, targetId));
      const key = existing?._clientKey || targetId;
      const opVer = nextItemOp(`sched:${key}`);
      const syncVer = syncVersionRef.current;

      const cleanPatch = {};
      if (patch.title !== undefined) cleanPatch.title = String(patch.title).trim();
      if (patch.description !== undefined || patch.notes !== undefined) {
        cleanPatch.description = String(patch.description ?? patch.notes ?? '').trim();
      }
      if (patch.startTime !== undefined) cleanPatch.startTime = patch.startTime;
      if (patch.endTime !== undefined) cleanPatch.endTime = patch.endTime;
      if (patch.category !== undefined) cleanPatch.category = patch.category;
      if (patch.priority !== undefined) cleanPatch.priority = patch.priority;
      if (patch.isCompleted !== undefined) cleanPatch.isCompleted = Boolean(patch.isCompleted);
      if (patch.reminderMinutes !== undefined) cleanPatch.reminderMinutes = Number(patch.reminderMinutes);

      if (existing) {
        setSchedules((prev) =>
          prev.map((row) =>
            matchesKey(row, targetId) || matchesKey(row, key)
              ? { ...row, ...cleanPatch, updatedAt: new Date().toISOString() }
              : row
          )
        );
      }

      beginMutation();
      try {
        const realId = await resolveRealId(targetId);
        if (!realId || cancelledTempsRef.current.has(targetId)) {
          endMutation();
          return null;
        }
        const res = await api.updateSchedule(realId, cleanPatch);
        const updated = res?.schedule;
        if (syncVer === syncVersionRef.current && updated && isLatestItemOp(`sched:${key}`, opVer)) {
          setSchedules((prev) =>
            prev.map((row) =>
              matchesKey(row, realId) || matchesKey(row, key)
                ? { ...updated, _clientKey: row._clientKey }
                : row
            )
          );
        }
        lastSyncedAtRef.current = Date.now();
        endMutation();
        if (googleStatusRef.current?.connected && googleStatusRef.current?.hasCalendarScope) {
          api
            .syncGoogleCalendar()
            .then((syncRes) => {
              if (Array.isArray(syncRes?.schedules) && pendingMutationsRef.current === 0) {
                setSchedules(syncRes.schedules);
              }
            })
            .catch(() => {});
        }
        return updated || null;
      } catch (err) {
        if (syncVer === syncVersionRef.current && existing && isLatestItemOp(`sched:${key}`, opVer)) {
          setSchedules((prev) =>
            prev.map((row) => (matchesKey(row, targetId) || matchesKey(row, key) ? existing : row))
          );
          playSound('warning');
          const msg = err?.message || 'Không thể cập nhật lịch hẹn.';
          showError(msg);
          endMutation(msg);
        } else {
          endMutation();
        }
        return null;
      }
    },
    [beginMutation, endMutation, isLatestItemOp, nextItemOp, playSound, resolveRealId, showError]
  );

  const toggleSchedule = useCallback(
    async (item) => {
      const key = item._clientKey || item.id;
      const nextCompleted = !item.isCompleted;
      const opVer = nextItemOp(`sched:${key}`);
      const syncVer = syncVersionRef.current;

      setSchedules((prev) =>
        prev.map((row) => (matchesKey(row, item.id) || matchesKey(row, key) ? { ...row, isCompleted: nextCompleted } : row))
      );

      beginMutation();
      try {
        const realId = await resolveRealId(item.id);
        if (!realId || cancelledTempsRef.current.has(item.id)) {
          endMutation();
          return null;
        }
        const res = await api.updateSchedule(realId, { isCompleted: nextCompleted });
        if (syncVer === syncVersionRef.current && res?.schedule && isLatestItemOp(`sched:${key}`, opVer)) {
          setSchedules((prev) =>
            prev.map((row) => (matchesKey(row, realId) || matchesKey(row, key) ? { ...res.schedule, _clientKey: row._clientKey } : row))
          );
        }
        lastSyncedAtRef.current = Date.now();
        endMutation();
        return res?.schedule || null;
      } catch (err) {
        if (syncVer === syncVersionRef.current && isLatestItemOp(`sched:${key}`, opVer)) {
          setSchedules((prev) =>
            prev.map((row) =>
              matchesKey(row, item.id) || matchesKey(row, key) ? { ...row, isCompleted: !nextCompleted } : row
            )
          );
          playSound('warning');
          const msg = err?.message || 'Không thể cập nhật lịch hẹn.';
          showError(msg);
          endMutation(msg);
        } else {
          endMutation();
        }
        return null;
      }
    },
    [beginMutation, endMutation, isLatestItemOp, nextItemOp, playSound, resolveRealId, showError]
  );

  const deleteSchedule = useCallback(
    async (itemOrId) => {
      const targetId = typeof itemOrId === 'object' ? itemOrId.id : itemOrId;
      const snapshotIndex = schedulesRef.current.findIndex((row) => matchesKey(row, targetId));
      const snapshotItem = snapshotIndex >= 0 ? schedulesRef.current[snapshotIndex] : null;
      const syncVer = syncVersionRef.current;

      setSchedules((prev) => prev.filter((row) => !matchesKey(row, targetId)));

      if (String(targetId).startsWith('tmp_') && tempPromisesRef.current.has(targetId)) {
        cancelledTempsRef.current.add(targetId);
        return true;
      }

      beginMutation();
      try {
        await api.deleteSchedule(targetId);
        lastSyncedAtRef.current = Date.now();
        endMutation();
        if (googleStatusRef.current?.connected && googleStatusRef.current?.hasCalendarScope) {
          api
            .syncGoogleCalendar()
            .then((syncRes) => {
              if (Array.isArray(syncRes?.schedules) && pendingMutationsRef.current === 0) {
                setSchedules(syncRes.schedules);
              }
            })
            .catch(() => {});
        }
        return true;
      } catch (err) {
        if (syncVer === syncVersionRef.current && snapshotItem && !String(err?.message || '').includes('404')) {
          setSchedules((prev) => {
            if (prev.some((row) => matchesKey(row, targetId))) return prev;
            const copy = [...prev];
            copy.splice(Math.min(snapshotIndex, copy.length), 0, snapshotItem);
            return copy;
          });
          playSound('warning');
          const msg = err?.message || 'Không thể xóa lịch hẹn.';
          showError(msg);
          endMutation(msg);
        } else {
          endMutation();
        }
        return false;
      }
    },
    [beginMutation, endMutation, playSound, showError]
  );

  // --- Optimistic Finance ---
  const createTransaction = useCallback(
    (payload) => {
      const tempId = makeTempId('tx');
      const nowIso = payload.transactionTime || new Date().toISOString();
      const optimistic = {
        id: tempId,
        _clientKey: tempId,
        platform: payload.platform || 'other',
        type: payload.type === 'income' ? 'income' : 'expense',
        amount: Number(payload.amount) || 0,
        currency: 'VND',
        category: payload.category || 'Khác',
        description: payload.description || '',
        transactionTime: nowIso,
        source: payload.source || 'manual',
        isFlagged: false,
        note: '',
        createdAt: nowIso
      };

      setTransactions((prev) => [optimistic, ...prev]);
      const syncVer = syncVersionRef.current;
      beginMutation();

      const reqPromise = api
        .createFinanceTransaction(payload)
        .then(async (res) => {
          const created = res?.item;
          if (!created || syncVer !== syncVersionRef.current) return created || null;
          if (cancelledTempsRef.current.has(tempId)) {
            cancelledTempsRef.current.delete(tempId);
            await api.deleteFinanceTransaction(created.id).catch(() => {});
            return null;
          }
          setTransactions((prev) =>
            prev.map((row) => (matchesKey(row, tempId) ? { ...created, _clientKey: tempId } : row))
          );
          if (created.isFlagged) playSound('warning');
          lastSyncedAtRef.current = Date.now();
          endMutation();
          return created;
        })
        .catch((err) => {
          if (syncVer === syncVersionRef.current) {
            setTransactions((prev) => prev.filter((row) => !matchesKey(row, tempId)));
            playSound('warning');
            const msg = err?.message || 'Không thể lưu giao dịch.';
            showError(msg);
            endMutation(msg);
          } else {
            endMutation();
          }
          return null;
        })
        .finally(() => {
          tempPromisesRef.current.delete(tempId);
        });

      tempPromisesRef.current.set(tempId, reqPromise);
      return optimistic;
    },
    [beginMutation, endMutation, playSound, showError]
  );

  const parseAndSaveFinanceNotification = useCallback(
    async (payload) => {
      beginMutation();
      try {
        const res = await api.parseFinanceNotification(payload);
        if (res?.savedItem) {
          setTransactions((prev) => [res.savedItem, ...prev.filter((t) => t.id !== res.savedItem.id)]);
        }
        lastSyncedAtRef.current = Date.now();
        endMutation();
        return res;
      } catch (err) {
        const msg = err?.message || 'Không thể phân tích thông báo.';
        endMutation(msg);
        throw err;
      }
    },
    [beginMutation, endMutation]
  );

  const deleteTransaction = useCallback(
    async (txOrId) => {
      const targetId = typeof txOrId === 'object' ? txOrId.id : txOrId;
      const snapshotIndex = transactionsRef.current.findIndex((row) => matchesKey(row, targetId));
      const snapshotItem = snapshotIndex >= 0 ? transactionsRef.current[snapshotIndex] : null;
      const syncVer = syncVersionRef.current;

      setTransactions((prev) => prev.filter((row) => !matchesKey(row, targetId)));

      if (String(targetId).startsWith('tmp_') && tempPromisesRef.current.has(targetId)) {
        cancelledTempsRef.current.add(targetId);
        return true;
      }

      beginMutation();
      try {
        await api.deleteFinanceTransaction(targetId);
        lastSyncedAtRef.current = Date.now();
        endMutation();
        return true;
      } catch (err) {
        if (syncVer === syncVersionRef.current && snapshotItem && !String(err?.message || '').includes('404')) {
          setTransactions((prev) => {
            if (prev.some((row) => matchesKey(row, targetId))) return prev;
            const copy = [...prev];
            copy.splice(Math.min(snapshotIndex, copy.length), 0, snapshotItem);
            return copy;
          });
          playSound('warning');
          const msg = err?.message || 'Không thể xóa giao dịch.';
          showError(msg);
          endMutation(msg);
        } else {
          endMutation();
        }
        return false;
      }
    },
    [beginMutation, endMutation, playSound, showError]
  );

  // --- Optimistic Notes ---
  const createNote = useCallback(
    (payload) => {
      const tempId = makeTempId('note');
      const nowIso = new Date().toISOString();
      const optimistic = {
        id: tempId,
        _clientKey: tempId,
        title: payload.title,
        content: payload.content || '',
        category: payload.category || 'personal',
        dueAt: payload.dueAt || null,
        isPinned: Boolean(payload.isPinned),
        isDone: false,
        tags: Array.isArray(payload.tags) ? payload.tags : [],
        createdAt: nowIso,
        updatedAt: nowIso
      };

      setNotes((prev) => [optimistic, ...prev]);
      const syncVer = syncVersionRef.current;
      beginMutation();

      const reqPromise = api
        .createNote(payload)
        .then(async (res) => {
          const created = res?.note;
          if (!created || syncVer !== syncVersionRef.current) return created || null;
          if (cancelledTempsRef.current.has(tempId)) {
            cancelledTempsRef.current.delete(tempId);
            await api.deleteNote(created.id).catch(() => {});
            return null;
          }
          setNotes((prev) =>
            prev.map((row) =>
              matchesKey(row, tempId)
                ? {
                    ...created,
                    _clientKey: tempId,
                    ...(itemOpVersionRef.current.has(`note:isPinned:${tempId}`) ? { isPinned: row.isPinned } : {}),
                    ...(itemOpVersionRef.current.has(`note:isDone:${tempId}`) ? { isDone: row.isDone } : {})
                  }
                : row
            )
          );
          lastSyncedAtRef.current = Date.now();
          endMutation();
          return created;
        })
        .catch((err) => {
          if (syncVer === syncVersionRef.current) {
            setNotes((prev) => prev.filter((row) => !matchesKey(row, tempId)));
            playSound('warning');
            const msg = err?.message || 'Không thể lưu ghi chú.';
            showError(msg);
            endMutation(msg);
          } else {
            endMutation();
          }
          return null;
        })
        .finally(() => {
          tempPromisesRef.current.delete(tempId);
        });

      tempPromisesRef.current.set(tempId, reqPromise);
      return optimistic;
    },
    [beginMutation, endMutation, playSound, showError]
  );

  const patchNoteField = useCallback(
    async (note, field) => {
      const key = note._clientKey || note.id;
      const nextVal = !note[field];
      const opVer = nextItemOp(`note:${field}:${key}`);
      const syncVer = syncVersionRef.current;

      setNotes((prev) =>
        prev.map((row) => (matchesKey(row, note.id) || matchesKey(row, key) ? { ...row, [field]: nextVal } : row))
      );

      beginMutation();
      try {
        const realId = await resolveRealId(note.id);
        if (!realId || cancelledTempsRef.current.has(note.id)) {
          endMutation();
          return null;
        }
        const res = await api.updateNote(realId, { [field]: nextVal });
        if (syncVer === syncVersionRef.current && res?.note && isLatestItemOp(`note:${field}:${key}`, opVer)) {
          setNotes((prev) =>
            prev.map((row) => (matchesKey(row, realId) || matchesKey(row, key) ? { ...res.note, _clientKey: row._clientKey } : row))
          );
        }
        lastSyncedAtRef.current = Date.now();
        endMutation();
        return res?.note || null;
      } catch (err) {
        if (syncVer === syncVersionRef.current && isLatestItemOp(`note:${field}:${key}`, opVer)) {
          setNotes((prev) =>
            prev.map((row) =>
              matchesKey(row, note.id) || matchesKey(row, key) ? { ...row, [field]: !nextVal } : row
            )
          );
          playSound('warning');
          const msg = err?.message || 'Không thể cập nhật ghi chú.';
          showError(msg);
          endMutation(msg);
        } else {
          endMutation();
        }
        return null;
      }
    },
    [beginMutation, endMutation, isLatestItemOp, nextItemOp, playSound, resolveRealId, showError]
  );

  const updateNote = useCallback(
    async (noteOrId, patch = {}) => {
      const targetId = typeof noteOrId === 'object' ? noteOrId.id : noteOrId;
      const existing = notesRef.current.find((row) => matchesKey(row, targetId));
      const key = existing?._clientKey || targetId;
      const opVer = nextItemOp(`note:edit:${key}`);
      const syncVer = syncVersionRef.current;

      const cleanPatch = {};
      if (patch.title !== undefined) cleanPatch.title = String(patch.title).trim();
      if (patch.content !== undefined) cleanPatch.content = String(patch.content);
      if (patch.category !== undefined) cleanPatch.category = patch.category;
      if (patch.dueAt !== undefined) cleanPatch.dueAt = patch.dueAt;
      if (patch.isPinned !== undefined) cleanPatch.isPinned = Boolean(patch.isPinned);
      if (patch.isDone !== undefined) cleanPatch.isDone = Boolean(patch.isDone);

      if (existing) {
        setNotes((prev) =>
          prev.map((row) =>
            matchesKey(row, targetId) || matchesKey(row, key)
              ? { ...row, ...cleanPatch, updatedAt: new Date().toISOString() }
              : row
          )
        );
      }

      beginMutation();
      try {
        const realId = await resolveRealId(targetId);
        if (!realId || cancelledTempsRef.current.has(targetId)) {
          endMutation();
          return null;
        }
        const res = await api.updateNote(realId, cleanPatch);
        const updated = res?.note;
        if (syncVer === syncVersionRef.current && updated && isLatestItemOp(`note:edit:${key}`, opVer)) {
          setNotes((prev) =>
            prev.map((row) =>
              matchesKey(row, realId) || matchesKey(row, key)
                ? { ...updated, _clientKey: row._clientKey }
                : row
            )
          );
        }
        lastSyncedAtRef.current = Date.now();
        endMutation();
        return updated || null;
      } catch (err) {
        if (syncVer === syncVersionRef.current && existing && isLatestItemOp(`note:edit:${key}`, opVer)) {
          setNotes((prev) =>
            prev.map((row) => (matchesKey(row, targetId) || matchesKey(row, key) ? existing : row))
          );
          playSound('warning');
          const msg = err?.message || 'Không thể cập nhật ghi chú.';
          showError(msg);
          endMutation(msg);
        } else {
          endMutation();
        }
        return null;
      }
    },
    [beginMutation, endMutation, isLatestItemOp, nextItemOp, playSound, resolveRealId, showError]
  );

  const toggleNotePin = useCallback((note) => patchNoteField(note, 'isPinned'), [patchNoteField]);
  const toggleNoteDone = useCallback((note) => patchNoteField(note, 'isDone'), [patchNoteField]);

  const deleteNote = useCallback(
    async (noteOrId) => {
      const targetId = typeof noteOrId === 'object' ? noteOrId.id : noteOrId;
      const snapshotIndex = notesRef.current.findIndex((row) => matchesKey(row, targetId));
      const snapshotItem = snapshotIndex >= 0 ? notesRef.current[snapshotIndex] : null;
      const syncVer = syncVersionRef.current;

      setNotes((prev) => prev.filter((row) => !matchesKey(row, targetId)));

      if (String(targetId).startsWith('tmp_') && tempPromisesRef.current.has(targetId)) {
        cancelledTempsRef.current.add(targetId);
        return true;
      }

      beginMutation();
      try {
        await api.deleteNote(targetId);
        lastSyncedAtRef.current = Date.now();
        endMutation();
        return true;
      } catch (err) {
        if (syncVer === syncVersionRef.current && snapshotItem && !String(err?.message || '').includes('404')) {
          setNotes((prev) => {
            if (prev.some((row) => matchesKey(row, targetId))) return prev;
            const copy = [...prev];
            copy.splice(Math.min(snapshotIndex, copy.length), 0, snapshotItem);
            return copy;
          });
          playSound('warning');
          const msg = err?.message || 'Không thể xóa ghi chú.';
          showError(msg);
          endMutation(msg);
        } else {
          endMutation();
        }
        return false;
      }
    },
    [beginMutation, endMutation, playSound, showError]
  );

  // --- Optimistic Timers ---
  const createTimerSession = useCallback(
    async ({ label, durationSeconds, replaceIds = [] }) => {
      const tempId = makeTempId('timer');
      const dur = Math.max(10, Number(durationSeconds || 0));
      const targetTime = new Date(Date.now() + dur * 1000).toISOString();
      const optimistic = {
        id: tempId,
        _clientKey: tempId,
        label,
        durationSeconds: dur,
        targetTime,
        status: 'running',
        createdAt: new Date().toISOString()
      };

      const replaceSet = new Set(replaceIds);
      setTimers((prev) => [optimistic, ...prev.filter((t) => !replaceSet.has(t.id))]);
      const syncVer = syncVersionRef.current;
      beginMutation();

      const reqPromise = (async () => {
        try {
          if (replaceIds.length > 0) {
            await Promise.all(
              replaceIds.map((oldId) =>
                String(oldId).startsWith('tmp_') ? Promise.resolve() : api.deleteTimer(oldId).catch(() => {})
              )
            );
          }
          const res = await api.createTimer({ label, durationSeconds: dur, targetTime });
          const created = res?.timer;
          if (created && syncVer === syncVersionRef.current) {
            if (cancelledTempsRef.current.has(tempId)) {
              cancelledTempsRef.current.delete(tempId);
              await api.deleteTimer(created.id).catch(() => {});
              endMutation();
              return null;
            }
            setTimers((prev) =>
              prev.map((row) => (matchesKey(row, tempId) ? { ...created, _clientKey: tempId } : row))
            );
          }
          lastSyncedAtRef.current = Date.now();
          endMutation();
          return created || null;
        } catch (err) {
          if (syncVer === syncVersionRef.current) {
            setTimers((prev) => prev.filter((row) => !matchesKey(row, tempId)));
            playSound('warning');
            showError(err?.message || 'Không thể bật bộ hẹn giờ.');
            endMutation(err?.message || '');
          } else {
            endMutation();
          }
          return null;
        } finally {
          tempPromisesRef.current.delete(tempId);
        }
      })();

      tempPromisesRef.current.set(tempId, reqPromise);
      return optimistic;
    },
    [beginMutation, endMutation, playSound, showError]
  );

  const completeTimer = useCallback(
    async (id) => {
      const syncVer = syncVersionRef.current;
      setTimers((prev) => prev.map((t) => (matchesKey(t, id) ? { ...t, status: 'completed' } : t)));
      beginMutation();
      try {
        const realId = await resolveRealId(id);
        if (!realId) {
          endMutation();
          return;
        }
        const res = await api.updateTimer(realId, { status: 'completed' });
        if (syncVer === syncVersionRef.current && res?.timer) {
          setTimers((prev) => prev.map((t) => (matchesKey(t, realId) ? { ...res.timer, _clientKey: t._clientKey } : t)));
        }
        endMutation();
      } catch (err) {
        if (syncVer === syncVersionRef.current) {
          setTimers((prev) => prev.map((t) => (matchesKey(t, id) ? { ...t, status: 'running' } : t)));
          endMutation(err?.message || '');
        } else {
          endMutation();
        }
      }
    },
    [beginMutation, endMutation, resolveRealId]
  );

  const deleteTimer = useCallback(
    async (id) => {
      const snapshotIndex = timersRef.current.findIndex((row) => matchesKey(row, id));
      const snapshotItem = snapshotIndex >= 0 ? timersRef.current[snapshotIndex] : null;
      const syncVer = syncVersionRef.current;

      setTimers((prev) => prev.filter((row) => !matchesKey(row, id)));
      if (String(id).startsWith('tmp_') && tempPromisesRef.current.has(id)) {
        cancelledTempsRef.current.add(id);
        return true;
      }

      beginMutation();
      try {
        await api.deleteTimer(id);
        endMutation();
        return true;
      } catch (err) {
        if (syncVer === syncVersionRef.current && snapshotItem && !String(err?.message || '').includes('404')) {
          setTimers((prev) => {
            if (prev.some((row) => matchesKey(row, id))) return prev;
            const copy = [...prev];
            copy.splice(Math.min(snapshotIndex, copy.length), 0, snapshotItem);
            return copy;
          });
          endMutation(err?.message || '');
        } else {
          endMutation();
        }
        return false;
      }
    },
    [beginMutation, endMutation]
  );

  // --- AI Execution Direct Merge (0 extra refetches!) ---
  const applyAiExecution = useCallback((execRes) => {
    const items = Array.isArray(execRes?.results) ? execRes.results : [];
    const newSchedules = [];
    const updatedSchedules = [];
    const deletedScheduleIds = new Set();
    const newTx = [];
    const deletedTxIds = new Set();
    const newNotes = [];
    const updatedNotes = [];
    const deletedNoteIds = new Set();
    const newTimers = [];

    items.forEach((entry) => {
      if (!entry) return;
      if (entry.kind === 'create_schedule' && entry.item) newSchedules.push(entry.item);
      else if (entry.kind === 'update_schedule' && entry.item) updatedSchedules.push(entry.item);
      else if (entry.kind === 'delete_schedule' && entry.id !== undefined) deletedScheduleIds.add(String(entry.id));
      else if (entry.kind === 'log_finance' && entry.item) newTx.push(entry.item);
      else if (entry.kind === 'delete_transaction' && entry.id !== undefined) deletedTxIds.add(String(entry.id));
      else if (entry.kind === 'create_note' && entry.item) newNotes.push(entry.item);
      else if (entry.kind === 'update_note' && entry.item) updatedNotes.push(entry.item);
      else if (entry.kind === 'delete_note' && entry.id !== undefined) deletedNoteIds.add(String(entry.id));
      else if (entry.kind === 'start_focus' && entry.item) newTimers.push(entry.item);
    });

    if (newSchedules.length > 0 || updatedSchedules.length > 0 || deletedScheduleIds.size > 0) {
      setSchedules((prev) => {
        const filtered = prev
          .filter((p) => !deletedScheduleIds.has(String(p.id)) && !newSchedules.some((n) => n.id === p.id))
          .map((p) => updatedSchedules.find((u) => String(u.id) === String(p.id)) || p);
        return [...newSchedules, ...filtered];
      });
    }
    if (newTx.length > 0 || deletedTxIds.size > 0) {
      setTransactions((prev) => [
        ...newTx,
        ...prev.filter((p) => !deletedTxIds.has(String(p.id)) && !newTx.some((n) => n.id === p.id))
      ]);
    }
    if (newNotes.length > 0 || updatedNotes.length > 0 || deletedNoteIds.size > 0) {
      setNotes((prev) => {
        const filtered = prev
          .filter((p) => !deletedNoteIds.has(String(p.id)) && !newNotes.some((n) => n.id === p.id))
          .map((p) => updatedNotes.find((u) => String(u.id) === String(p.id)) || p);
        return [...newNotes, ...filtered];
      });
    }
    if (newTimers.length > 0) {
      setTimers((prev) => [...newTimers, ...prev.filter((p) => !newTimers.some((n) => n.id === p.id))]);
    }
    lastSyncedAtRef.current = Date.now();
  }, []);

  // --- Emails Direct Mutations ---
  const mergeEmails = useCallback((incoming = []) => {
    if (!Array.isArray(incoming) || incoming.length === 0) return;
    setEmails((prev) => {
      const seen = new Set(incoming.map((e) => e.id));
      return [...incoming, ...prev.filter((e) => !seen.has(e.id))];
    });
  }, []);

  const updateEmailInStore = useCallback((updatedEmail, createdSchedule = null) => {
    if (updatedEmail) {
      setEmails((prev) => prev.map((e) => (e.id === updatedEmail.id ? updatedEmail : e)));
    }
    if (createdSchedule) {
      setSchedules((prev) => [createdSchedule, ...prev.filter((s) => s.id !== createdSchedule.id)]);
    }
  }, []);

  const removeEmailInStore = useCallback((emailId) => {
    setEmails((prev) => prev.filter((e) => e.id !== emailId));
  }, []);

  const loadMorningBrief = useCallback(async ({ force = false, topics = [] } = {}) => {
    if (!getToken()) return null;
    const res = await api.getMorningBrief(topics);
    if (res) {
      setMorningBrief(res);
    }
    return res;
  }, []);

  const updateWatchlist = useCallback(async (nextWatchlist = []) => {
    const prevBrief = morningBrief;
    setMorningBrief((prev) => (prev ? { ...prev, watchlist: nextWatchlist } : prev));
    try {
      const res = await api.updateMorningWatchlist(nextWatchlist);
      const synth = await api.synthesizeMorningBrief({ topics: res?.watchlist || nextWatchlist });
      setMorningBrief((prev) =>
        prev
          ? {
              ...prev,
              watchlist: res?.watchlist || nextWatchlist,
              digestBullets: synth?.digestBullets || prev.digestBullets,
              updatedAt: synth?.synthesizedAt || new Date().toISOString()
            }
          : prev
      );
      return res;
    } catch (err) {
      if (prevBrief) setMorningBrief(prevBrief);
      return null;
    }
  }, [morningBrief]);

  const runEmailAutopilotBatch = useCallback(
    async ({ emailIds = null, quarantinePhishing = true } = {}) => {
      const prevEmails = emailsRef.current;
      const prevSchedules = schedulesRef.current;
      const prevNotes = notesRef.current;

      beginMutation();
      try {
        const res = await api.emailAutopilotSync({
          commit: true,
          emailIds,
          quarantinePhishing
        });

        if (Array.isArray(res?.createdSchedules) && res.createdSchedules.length > 0) {
          setSchedules((prev) => [
            ...res.createdSchedules,
            ...prev.filter((s) => !res.createdSchedules.some((c) => c.id === s.id))
          ]);
        }
        if (Array.isArray(res?.createdNotes) && res.createdNotes.length > 0) {
          setNotes((prev) => [
            ...res.createdNotes,
            ...prev.filter((n) => !res.createdNotes.some((c) => c.id === n.id))
          ]);
        }
        if (Array.isArray(res?.updatedEmails) && res.updatedEmails.length > 0) {
          const mapUpdated = new Map(res.updatedEmails.map((u) => [u.id, u]));
          setEmails((prev) => prev.map((e) => (mapUpdated.has(e.id) ? mapUpdated.get(e.id) : e)));
        }
        lastSyncedAtRef.current = Date.now();
        endMutation();
        return res;
      } catch (err) {
        setEmails(prevEmails);
        setSchedules(prevSchedules);
        setNotes(prevNotes);
        endMutation(err?.message || 'Không thể chạy Email Autopilot.');
        throw err;
      }
    },
    [beginMutation, endMutation]
  );

  const resetDemoWorkspace = useCallback(async () => {
    beginMutation();
    try {
      await api.resetDemoWorkspace();
      endMutation();
      await bootstrapWorkspace({ silent: true, forceBriefing: true });
    } catch (err) {
      endMutation(err?.message || 'Không thể khôi phục dữ liệu mẫu.');
      throw err;
    }
  }, [beginMutation, bootstrapWorkspace, endMutation]);

  const refreshBriefing = useCallback(async () => {
    const ver = syncVersionRef.current;
    await loadBriefing(ver);
  }, [loadBriefing]);

  const syncAfterCalendarImport = useCallback(() => {
    return bootstrapWorkspace({ silent: true, forceBriefing: false });
  }, [bootstrapWorkspace]);

  const syncGoogleCalendarLive = useCallback(async () => {
    beginMutation();
    try {
      const res = await api.syncGoogleCalendar();
      if (Array.isArray(res?.schedules)) {
        setSchedules(res.schedules);
      } else {
        await bootstrapWorkspace({ silent: true, forceBriefing: false });
      }
      lastSyncedAtRef.current = Date.now();
      endMutation();
      return res;
    } catch (err) {
      const msg = err?.message || 'Không thể đồng bộ Google Calendar.';
      endMutation(msg);
      throw err;
    }
  }, [beginMutation, bootstrapWorkspace, endMutation]);

  const autoSyncGoogleWorkspace = useCallback(
    async ({ force = false, statusOverride = null } = {}) => {
      if (!getToken()) return { synced: false };
      if (autoSyncInFlightRef.current && !force) return autoSyncInFlightRef.current;

      const run = (async () => {
        const status = statusOverride || googleStatusRef.current || (await refreshGoogleStatus());
        const hasCal = Boolean(status?.connected && status?.hasCalendarScope);
        const hasGmail = Boolean(status?.connected && status?.hasGmailScope);
        if (!hasCal && !hasGmail) return { synced: false };

        if (!force && Date.now() - readAutoSyncStamp() < AUTO_SYNC_COOLDOWN_MS) {
          return { synced: false, throttled: true };
        }

        writeAutoSyncStamp(Date.now());
        const [calSettled, emailSettled] = await Promise.allSettled([
          hasCal ? api.syncGoogleCalendar() : Promise.resolve(null),
          hasGmail ? api.syncEmails({ limit: 15 }) : Promise.resolve(null)
        ]);

        const calRes = calSettled.status === 'fulfilled' ? calSettled.value : null;
        const emailRes = emailSettled.status === 'fulfilled' ? emailSettled.value : null;

        if (Array.isArray(calRes?.schedules) && pendingMutationsRef.current === 0) {
          setSchedules(calRes.schedules);
        }
        if (Array.isArray(emailRes?.emails) && emailRes.emails.length > 0) {
          mergeEmails(emailRes.emails);
        }
        lastSyncedAtRef.current = Date.now();
        return {
          synced: true,
          pulledCount: calRes?.pulledCount ?? 0,
          addedEmails: emailRes?.addedCount ?? 0
        };
      })().finally(() => {
        autoSyncInFlightRef.current = null;
      });

      autoSyncInFlightRef.current = run;
      return run;
    },
    [mergeEmails, refreshGoogleStatus]
  );

  useEffect(() => {
    if (!token || booting) return;
    if (!googleStatus.connected || (!googleStatus.hasCalendarScope && !googleStatus.hasGmailScope)) return;
    autoSyncGoogleWorkspace({ force: false, statusOverride: googleStatus });
  }, [token, booting, googleStatus, autoSyncGoogleWorkspace]);

  const retrySync = useCallback(() => {
    setSyncError('');
    return bootstrapWorkspace({ silent: true, forceBriefing: false });
  }, [bootstrapWorkspace]);

  const updateWeeklyBudget = useCallback(
    async (nextBudgetVnd) => {
      const numeric = Math.round(Number(nextBudgetVnd));
      if (!Number.isFinite(numeric) || numeric < 10_000 || numeric > 10_000_000_000) {
        throw new Error('Ngân sách tuần phải từ 10.000 đ đến 10.000.000.000 đ.');
      }
      const prevBudget = weeklyBudgetVnd;
      setWeeklyBudgetVnd(numeric);
      beginMutation();
      try {
        const res = await api.updateFinanceBudget(numeric);
        if (Number.isFinite(Number(res?.weeklyBudgetVnd))) {
          setWeeklyBudgetVnd(Math.round(Number(res.weeklyBudgetVnd)));
        }
        lastSyncedAtRef.current = Date.now();
        endMutation();
        return res;
      } catch (err) {
        setWeeklyBudgetVnd(prevBudget);
        const msg = err?.message || 'Không thể cập nhật ngân sách tuần.';
        endMutation(msg);
        throw err;
      }
    },
    [beginMutation, endMutation, weeklyBudgetVnd]
  );

  const value = useMemo(
    () => ({
      token,
      user,
      booting,
      schedules,
      timers,
      notes,
      transactions,
      emails,
      briefing,
      morningBrief,
      financeSummary,
      syncStatus,
      syncError,
      handleAuthSuccess,
      logout,
      createSchedule,
      updateSchedule,
      toggleSchedule,
      deleteSchedule,
      createTransaction,
      parseAndSaveFinanceNotification,
      deleteTransaction,
      createNote,
      updateNote,
      toggleNotePin,
      toggleNoteDone,
      deleteNote,
      createTimerSession,
      completeTimer,
      deleteTimer,
      applyAiExecution,
      setEmails,
      mergeEmails,
      updateEmailInStore,
      removeEmailInStore,
      setMorningBriefDirect: setMorningBrief,
      loadMorningBrief,
      updateWatchlist,
      runEmailAutopilotBatch,
      resetDemoWorkspace,
      refreshBriefing,
      syncAfterCalendarImport,
      retrySync,
      updateWeeklyBudget,
      googleStatus,
      refreshGoogleStatus,
      syncGoogleCalendarLive,
      autoSyncGoogleWorkspace
    }),
    [
      token,
      user,
      booting,
      schedules,
      timers,
      notes,
      transactions,
      emails,
      briefing,
      morningBrief,
      financeSummary,
      syncStatus,
      syncError,
      handleAuthSuccess,
      logout,
      createSchedule,
      updateSchedule,
      toggleSchedule,
      deleteSchedule,
      createTransaction,
      parseAndSaveFinanceNotification,
      deleteTransaction,
      createNote,
      updateNote,
      toggleNotePin,
      toggleNoteDone,
      deleteNote,
      createTimerSession,
      completeTimer,
      deleteTimer,
      applyAiExecution,
      mergeEmails,
      updateEmailInStore,
      removeEmailInStore,
      loadMorningBrief,
      updateWatchlist,
      runEmailAutopilotBatch,
      resetDemoWorkspace,
      refreshBriefing,
      syncAfterCalendarImport,
      retrySync,
      updateWeeklyBudget,
      googleStatus,
      refreshGoogleStatus,
      syncGoogleCalendarLive,
      autoSyncGoogleWorkspace
    ]
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  return useContext(WorkspaceContext);
}
