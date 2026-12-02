import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeModules, Platform } from 'react-native';

const TOKEN_KEY = 'life_os_token';
const API_URL_KEY = 'life_os_api_url';
const CACHED_USER_KEY = 'life_os_cached_user';
const CACHED_STATE_KEY = 'life_os_cached_state';
const AUTO_SYNC_KEY = 'life_os_auto_sync';
const OFFLINE_QUEUE_KEY = 'life_os_offline_queue';
const DEFAULT_API_URL = 'http://10.0.2.2:4000'; // Android Emulator -> Host localhost:4000

const { WidgetBridge } = NativeModules;

export async function getApiUrl() {
  const saved = await AsyncStorage.getItem(API_URL_KEY);
  return saved || DEFAULT_API_URL;
}

export async function setApiUrl(url) {
  const cleaned = url.trim().replace(/\/+$/, '');
  await AsyncStorage.setItem(API_URL_KEY, cleaned);
  if (Platform.OS === 'android' && WidgetBridge?.syncConfig) {
    const token = await AsyncStorage.getItem(TOKEN_KEY);
    WidgetBridge.syncConfig(cleaned, token || '');
  }
  return cleaned;
}

export async function getToken() {
  return AsyncStorage.getItem(TOKEN_KEY);
}

export async function setToken(token) {
  if (token) {
    await AsyncStorage.setItem(TOKEN_KEY, token);
  } else {
    await AsyncStorage.removeItem(TOKEN_KEY);
  }
  if (Platform.OS === 'android' && WidgetBridge?.syncConfig) {
    const apiUrl = await getApiUrl();
    WidgetBridge.syncConfig(apiUrl, token || '');
  }
}

export async function getCachedUser() {
  try {
    const raw = await AsyncStorage.getItem(CACHED_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function setCachedUser(user) {
  if (user) {
    await AsyncStorage.setItem(CACHED_USER_KEY, JSON.stringify(user));
  } else {
    await AsyncStorage.removeItem(CACHED_USER_KEY);
  }
}

export async function getCachedState() {
  try {
    const raw = await AsyncStorage.getItem(CACHED_STATE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export async function mergeCachedState(partial = {}) {
  const current = await getCachedState();
  const next = { ...current, ...partial };
  await AsyncStorage.setItem(CACHED_STATE_KEY, JSON.stringify(next));
  return next;
}

export async function getAutoSyncEnabled() {
  const raw = await AsyncStorage.getItem(AUTO_SYNC_KEY);
  return raw !== 'false';
}

export async function setAutoSyncEnabled(enabled) {
  await AsyncStorage.setItem(AUTO_SYNC_KEY, enabled ? 'true' : 'false');
  return Boolean(enabled);
}

export async function getOfflineQueue() {
  try {
    const raw = await AsyncStorage.getItem(OFFLINE_QUEUE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function enqueueOfflineAction(action) {
  const queue = await getOfflineQueue();
  const next = [
    ...queue,
    {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
      ...action
    }
  ];
  await AsyncStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(next));
  return next.length;
}

export async function clearOfflineSessionCache() {
  await AsyncStorage.multiRemove([
    TOKEN_KEY,
    CACHED_USER_KEY,
    CACHED_STATE_KEY,
    OFFLINE_QUEUE_KEY
  ]);
  if (Platform.OS === 'android' && WidgetBridge?.syncConfig) {
    const apiUrl = await getApiUrl();
    WidgetBridge.syncConfig(apiUrl, '');
  }
}

export async function refreshNativeWidget() {
  if (Platform.OS === 'android' && WidgetBridge?.triggerWidgetUpdate) {
    WidgetBridge.triggerWidgetUpdate();
  }
}

async function request(path, options = {}) {
  const [baseUrl, token] = await Promise.all([getApiUrl(), getToken()]);
  const headers = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {})
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);

  let res;
  try {
    res = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers,
      signal: controller.signal
    });
  } catch {
    const err = new Error('Không có kết nối mạng hoặc không liên lạc được tới máy chủ.');
    err.isNetworkError = true;
    throw err;
  } finally {
    clearTimeout(timer);
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Lỗi máy chủ (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

function buildQuery(params = {}) {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '');
  if (entries.length === 0) return '';
  return '?' + entries.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`).join('&');
}

export const mobileApi = {
  register: (payload) => request('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) => request('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  forgotPassword: (payload) => request('/api/auth/forgot-password', { method: 'POST', body: JSON.stringify(payload) }),
  getMe: () => request('/api/auth/me'),
  updateMe: (payload) => request('/api/auth/me', { method: 'PUT', body: JSON.stringify(payload) }),
  getWeather: () => request('/api/weather'),
  getSchedules: () => request('/api/schedules'),
  createSchedule: (payload) => request('/api/schedules', { method: 'POST', body: JSON.stringify(payload) }),
  updateSchedule: (id, payload) => request(`/api/schedules/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteSchedule: (id) => request(`/api/schedules/${id}`, { method: 'DELETE' }),
  getTimers: () => request('/api/timers'),
  createTimer: (payload) => request('/api/timers', { method: 'POST', body: JSON.stringify(payload) }),
  updateTimer: (id, payload) => request(`/api/timers/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteTimer: (id) => request(`/api/timers/${id}`, { method: 'DELETE' }),
  getCalendarStatus: () => request('/api/calendar/status'),
  syncGoogleCalendar: () => request('/api/calendar/google/sync', { method: 'POST' }),

  // Stage 2: AI News Digest & 00:00 / 7-day retention
  fetchNews: ({ category, savedOnly, q } = {}) =>
    request(`/api/news${buildQuery({ category, savedOnly: savedOnly ? 'true' : undefined, q })}`),
  fetchNewsPreferences: () => request('/api/news/preferences'),
  updateNewsPreferences: (payload) =>
    request('/api/news/preferences', { method: 'PUT', body: JSON.stringify(payload || {}) }),
  refreshNews: () => request('/api/news/refresh', { method: 'POST' }),
  toggleSaveNews: (id, isSaved) =>
    request(`/api/news/${id}/save`, { method: 'PATCH', body: JSON.stringify({ isSaved: Boolean(isSaved) }) }),
  deleteNews: (id) => request(`/api/news/${id}`, { method: 'DELETE' }),
  cleanupNews: (payload = {}) =>
    request('/api/news/cleanup', { method: 'POST', body: JSON.stringify(payload) }),

  // Stage 2: Email Triage & Schedule Extraction
  fetchEmails: ({ category, proposalStatus, priority, archived, q } = {}) =>
    request(`/api/emails${buildQuery({ category, proposalStatus, priority, archived, q })}`),
  syncEmails: (payload) =>
    request('/api/emails/sync', { method: 'POST', ...(payload ? { body: JSON.stringify(payload) } : {}) }),
  fetchEmailSettings: () => request('/api/emails/settings'),
  saveEmailSettings: (payload) =>
    request('/api/emails/settings', { method: 'PUT', body: JSON.stringify(payload || {}) }),
  testEmailSettings: (payload) =>
    request('/api/emails/settings/test', { method: 'POST', body: JSON.stringify(payload || {}) }),
  deleteEmailSettings: () => request('/api/emails/settings', { method: 'DELETE' }),
  archiveEmail: (id, isArchived = true) =>
    request(`/api/emails/${id}/archive`, { method: 'PATCH', body: JSON.stringify({ isArchived: Boolean(isArchived) }) }),
  deleteEmail: (id) => request(`/api/emails/${id}`, { method: 'DELETE' }),
  ingestEmail: (payload) => request('/api/emails/ingest', { method: 'POST', body: JSON.stringify(payload) }),
  confirmEmailEvent: (id, overrides = {}) =>
    request(`/api/emails/${id}/confirm-event`, { method: 'POST', body: JSON.stringify(overrides) }),
  dismissEmailEvent: (id) => request(`/api/emails/${id}/dismiss-event`, { method: 'POST' }),

  // Stage 3: Finance & Health / Lifestyle Advisor
  getFinanceSummary: () => request('/api/finance/summary'),
  getFinanceTransactions: ({ limit, offset, platform, type, category, q } = {}) =>
    request(`/api/finance/transactions${buildQuery({ limit, offset, platform, type, category, q })}`),
  createFinanceTransaction: (payload) =>
    request('/api/finance/transactions', { method: 'POST', body: JSON.stringify(payload) }),
  parseFinanceNotification: (payload) =>
    request('/api/finance/parse-notification', { method: 'POST', body: JSON.stringify(payload) }),
  deleteFinanceTransaction: (id) =>
    request(`/api/finance/transactions/${id}`, { method: 'DELETE' }),

  getHealthDaily: () => request('/api/health-lifestyle/daily'),
  logHealth: (payload) =>
    request('/api/health-lifestyle/log', { method: 'POST', body: JSON.stringify(payload) }),
  getHealthRecent: (days = 7) =>
    request(`/api/health-lifestyle/recent${buildQuery({ days })}`),

  // Focus Fishing (shared 1:1 with Web account data)
  getFishingState: () => request('/api/fishing/state'),
  updateFishingProfile: (payload) =>
    request('/api/fishing/profile', { method: 'PATCH', body: JSON.stringify(payload) }),
  startFishingSession: ({ durationMinutes, label = '' } = {}) =>
    request('/api/fishing/sessions/start', {
      method: 'POST',
      body: JSON.stringify({ durationMinutes, label })
    }),
  pauseFishingSession: (id, reason = 'manual') =>
    request(`/api/fishing/sessions/${id}/pause`, {
      method: 'POST',
      body: JSON.stringify({ reason })
    }),
  resumeFishingSession: (id) =>
    request(`/api/fishing/sessions/${id}/resume`, { method: 'POST' }),
  resetFishingSession: (id) =>
    request(`/api/fishing/sessions/${id}/reset`, { method: 'POST' }),
  tickFishingSession: (id) =>
    request(`/api/fishing/sessions/${id}/tick`, { method: 'POST' }),
  completeFishingSession: (id) =>
    request(`/api/fishing/sessions/${id}/complete`, { method: 'POST' }),
  clearFishingHistory: () =>
    request('/api/fishing/history', { method: 'DELETE' }),
  buyFishingItem: (itemId) =>
    request('/api/fishing/shop/buy', {
      method: 'POST',
      body: JSON.stringify({ itemId })
    }),
  equipFishingItem: (itemId) =>
    request('/api/fishing/shop/equip', {
      method: 'POST',
      body: JSON.stringify({ itemId })
    })
};

export async function flushOfflineQueue() {
  const queue = await getOfflineQueue();
  if (queue.length === 0) return { flushed: 0, remaining: 0 };

  const remaining = [];
  let flushed = 0;

  for (let i = 0; i < queue.length; i += 1) {
    const item = queue[i];
    try {
      if (item.type === 'createSchedule') {
        await mobileApi.createSchedule(item.payload);
      } else if (item.type === 'updateSchedule' && item.targetId) {
        await mobileApi.updateSchedule(item.targetId, item.payload);
      } else if (item.type === 'deleteSchedule' && item.targetId) {
        await mobileApi.deleteSchedule(item.targetId);
      } else if (item.type === 'createTimer') {
        await mobileApi.createTimer(item.payload);
      } else if (item.type === 'updateTimer' && item.targetId) {
        await mobileApi.updateTimer(item.targetId, item.payload);
      } else if (item.type === 'createFinanceTransaction') {
        await mobileApi.createFinanceTransaction(item.payload);
      } else if (item.type === 'logHealth') {
        await mobileApi.logHealth(item.payload);
      }
      flushed += 1;
    } catch (err) {
      if (err?.isNetworkError) {
        remaining.push(...queue.slice(i));
        break;
      }
      // Drop malformed/stale item (e.g. 404 deleted on server) so queue doesn't block
    }
  }

  await AsyncStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(remaining));
  return { flushed, remaining: remaining.length };
}

export const fetchNews = (params) => mobileApi.fetchNews(params);
export const fetchNewsPreferences = () => mobileApi.fetchNewsPreferences();
export const updateNewsPreferences = (payload) => mobileApi.updateNewsPreferences(payload);
export const refreshNews = () => mobileApi.refreshNews();
export const toggleSaveNews = (id, isSaved) => mobileApi.toggleSaveNews(id, isSaved);
export const deleteNews = (id) => mobileApi.deleteNews(id);
export const cleanupNews = (payload) => mobileApi.cleanupNews(payload);
export const fetchEmails = (params) => mobileApi.fetchEmails(params);
export const syncEmails = (payload) => mobileApi.syncEmails(payload);
export const fetchEmailSettings = () => mobileApi.fetchEmailSettings();
export const saveEmailSettings = (payload) => mobileApi.saveEmailSettings(payload);
export const testEmailSettings = (payload) => mobileApi.testEmailSettings(payload);
export const deleteEmailSettings = () => mobileApi.deleteEmailSettings();
export const archiveEmail = (id, isArchived) => mobileApi.archiveEmail(id, isArchived);
export const deleteEmail = (id) => mobileApi.deleteEmail(id);
export const ingestEmail = (payload) => mobileApi.ingestEmail(payload);
export const confirmEmailEvent = (id, overrides) => mobileApi.confirmEmailEvent(id, overrides);
export const dismissEmailEvent = (id) => mobileApi.dismissEmailEvent(id);
