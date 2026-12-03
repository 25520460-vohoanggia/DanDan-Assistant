const API_BASE = import.meta.env.VITE_API_URL || '';

export function getToken() {
  return localStorage.getItem('life_os_token');
}

export function getGoogleConnectRedirectUrl() {
  const token = getToken();
  return token
    ? `${API_BASE}/api/auth/google/connect?token=${encodeURIComponent(token)}`
    : `${API_BASE}/api/auth/google/connect`;
}

export function setToken(token) {
  if (token) {
    localStorage.setItem('life_os_token', token);
  } else {
    localStorage.removeItem('life_os_token');
  }
}

async function request(path, options = {}) {
  const { token: explicitToken, rawText: wantRawText, ...fetchOptions } = options;
  const token = explicitToken || getToken();
  const headers = {
    ...(fetchOptions.body ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(fetchOptions.headers || {})
  };

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      cache: 'no-store',
      ...fetchOptions,
      headers
    });
  } catch {
    throw new Error('Không kết nối được tới máy chủ API. Vui lòng kiểm tra kết nối mạng hoặc thử tải lại.');
  }

  if (wantRawText) {
    if (!res.ok) throw new Error('Không thể tải dữ liệu.');
    return res.text();
  }

  const rawText = await res.text();
  let data = {};
  try {
    data = rawText ? JSON.parse(rawText) : {};
  } catch {
    data = {};
  }
  if (!res.ok) {
    const serverMessage = data.error || (typeof rawText === 'string' && rawText.trim() && rawText.length < 200 ? rawText.trim() : null);
    throw new Error(
      serverMessage ||
        (res.status >= 500
          ? `Máy chủ API chưa sẵn sàng (${res.status}).`
          : `Lỗi máy chủ (${res.status})`)
    );
  }
  return data;
}

function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '' && value !== 'all') {
      qs.set(key, String(value));
    }
  });
  const str = qs.toString();
  return str ? `?${str}` : '';
}

function unpackOptionalToken(first, second) {
  if (typeof first === 'string' || (first === null && second !== undefined)) {
    return { token: first || undefined, arg: second };
  }
  return { token: undefined, arg: first };
}

export function fetchNews(tokenOrParams, maybeParams) {
  const { token, arg } = unpackOptionalToken(tokenOrParams, maybeParams);
  const { category, savedOnly, q } = arg || {};
  const query = buildQuery({
    category,
    savedOnly: savedOnly ? 'true' : undefined,
    q: q ? String(q).trim() : undefined
  });
  return request(`/api/news${query}`, { token });
}

export function fetchNewsPreferences(token) {
  return request('/api/news/preferences', {
    token: typeof token === 'string' ? token : undefined
  });
}

export function updateNewsPreferences(tokenOrPayload, maybePayload) {
  const { token, arg } = unpackOptionalToken(tokenOrPayload, maybePayload);
  return request('/api/news/preferences', {
    method: 'PUT',
    token,
    body: JSON.stringify(arg || {})
  });
}

export function refreshNews(token) {
  return request('/api/news/refresh', {
    method: 'POST',
    token: typeof token === 'string' ? token : undefined
  });
}

export function toggleSaveNews(tokenOrId, idOrIsSaved, maybeIsSaved) {
  let token;
  let id;
  let isSaved;
  if (maybeIsSaved !== undefined) {
    token = tokenOrId;
    id = idOrIsSaved;
    isSaved = maybeIsSaved;
  } else if (typeof idOrIsSaved === 'boolean') {
    id = tokenOrId;
    isSaved = idOrIsSaved;
  } else {
    token = tokenOrId;
    id = idOrIsSaved;
    isSaved = true;
  }
  return request(`/api/news/${encodeURIComponent(id)}/save`, {
    method: 'PATCH',
    token,
    body: JSON.stringify({ isSaved: Boolean(isSaved) })
  });
}

export function deleteNews(tokenOrId, maybeId) {
  const token = maybeId !== undefined ? tokenOrId : undefined;
  const id = maybeId !== undefined ? maybeId : tokenOrId;
  return request(`/api/news/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token
  });
}

export function cleanupNews(tokenOrPayload, maybePayload) {
  const { token, arg } = unpackOptionalToken(tokenOrPayload, maybePayload);
  return request('/api/news/cleanup', {
    method: 'POST',
    token,
    body: JSON.stringify(arg || {})
  });
}

export function fetchEmails(tokenOrParams, maybeParams) {
  const { token, arg } = unpackOptionalToken(tokenOrParams, maybeParams);
  const { category, proposalStatus, priority, archived, q } = arg || {};
  const query = buildQuery({
    category,
    proposalStatus,
    priority,
    archived,
    q: q ? String(q).trim() : undefined
  });
  return request(`/api/emails${query}`, { token });
}

export function syncEmails(tokenOrPayload, maybePayload) {
  const { token, arg } = unpackOptionalToken(tokenOrPayload, maybePayload);
  return request('/api/emails/sync', {
    method: 'POST',
    token,
    ...(arg ? { body: JSON.stringify(arg) } : {})
  });
}

export function fetchEmailSettings(token) {
  return request('/api/emails/settings', {
    token: typeof token === 'string' ? token : undefined
  });
}

export function saveEmailSettings(tokenOrPayload, maybePayload) {
  const { token, arg } = unpackOptionalToken(tokenOrPayload, maybePayload);
  return request('/api/emails/settings', {
    method: 'PUT',
    token,
    body: JSON.stringify(arg || {})
  });
}

export function testEmailSettings(tokenOrPayload, maybePayload) {
  const { token, arg } = unpackOptionalToken(tokenOrPayload, maybePayload);
  return request('/api/emails/settings/test', {
    method: 'POST',
    token,
    body: JSON.stringify(arg || {})
  });
}

export function deleteEmailSettings(token) {
  return request('/api/emails/settings', {
    method: 'DELETE',
    token: typeof token === 'string' ? token : undefined
  });
}

export function archiveEmail(tokenOrId, idOrArchived, maybeArchived) {
  let token;
  let id;
  let isArchived = true;
  if (maybeArchived !== undefined) {
    token = tokenOrId;
    id = idOrArchived;
    isArchived = Boolean(maybeArchived);
  } else if (typeof idOrArchived === 'boolean') {
    id = tokenOrId;
    isArchived = idOrArchived;
  } else {
    token = tokenOrId;
    id = idOrArchived;
  }
  return request(`/api/emails/${encodeURIComponent(id)}/archive`, {
    method: 'PATCH',
    token,
    body: JSON.stringify({ isArchived })
  });
}

export function deleteEmail(tokenOrId, maybeId) {
  const token = maybeId !== undefined ? tokenOrId : undefined;
  const id = maybeId !== undefined ? maybeId : tokenOrId;
  return request(`/api/emails/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token
  });
}

export function ingestEmail(tokenOrPayload, maybePayload) {
  const { token, arg } = unpackOptionalToken(tokenOrPayload, maybePayload);
  return request('/api/emails/ingest', {
    method: 'POST',
    token,
    body: JSON.stringify(arg || {})
  });
}

export function confirmEmailEvent(tokenOrId, idOrOverrides, maybeOverrides) {
  let token;
  let id;
  let overrides;
  if (
    maybeOverrides !== undefined ||
    (typeof tokenOrId === 'string' && (typeof idOrOverrides === 'string' || typeof idOrOverrides === 'number'))
  ) {
    token = tokenOrId;
    id = idOrOverrides;
    overrides = maybeOverrides || {};
  } else if (typeof idOrOverrides === 'object' && idOrOverrides !== null) {
    id = tokenOrId;
    overrides = idOrOverrides;
  } else {
    id = tokenOrId;
    overrides = {};
  }
  return request(`/api/emails/${encodeURIComponent(id)}/confirm-event`, {
    method: 'POST',
    token,
    body: JSON.stringify(overrides || {})
  });
}

export function dismissEmailEvent(tokenOrId, maybeId) {
  const token = maybeId !== undefined ? tokenOrId : undefined;
  const id = maybeId !== undefined ? maybeId : tokenOrId;
  return request(`/api/emails/${encodeURIComponent(id)}/dismiss-event`, {
    method: 'POST',
    token
  });
}

export const api = {
  register: (payload) => request('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) => request('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  guestLogin: () => request('/api/auth/guest', { method: 'POST', body: JSON.stringify({}) }),
  resetDemoWorkspace: () => request('/api/demo/reset', { method: 'POST', body: JSON.stringify({}) }),
  workspaceBootstrap: () => request('/api/workspace/bootstrap'),
  forgotPassword: (payload) => request('/api/auth/forgot-password', { method: 'POST', body: JSON.stringify(payload) }),
  resetPassword: (payload) => request('/api/auth/reset-password', { method: 'POST', body: JSON.stringify(payload) }),
  getMe: () => request('/api/auth/me'),
  updateMe: (payload) => request('/api/auth/me', { method: 'PUT', body: JSON.stringify(payload) }),

  // --- Stage 4: Agentic AI & Personal Notes ---
  aiCommand: (payload) => request('/api/ai/command', { method: 'POST', body: JSON.stringify(payload || {}) }),
  aiExecute: (proposals) => request('/api/ai/execute', { method: 'POST', body: JSON.stringify({ proposals }) }),
  aiBriefing: () => request('/api/ai/briefing'),
  aiScamScan: (payload) => request('/api/ai/scam-scan', { method: 'POST', body: JSON.stringify(payload || {}) }),

  listNotes: (params = {}) => {
    const qs = buildQuery(params);
    return request(`/api/notes${qs}`);
  },
  createNote: (payload) => request('/api/notes', { method: 'POST', body: JSON.stringify(payload || {}) }),
  updateNote: (id, payload) => request(`/api/notes/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(payload || {}) }),
  deleteNote: (id) => request(`/api/notes/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  askNotes: (question) => request('/api/notes/ask', { method: 'POST', body: JSON.stringify({ question }) }),

  getWeather: (city) => request(`/api/weather${city ? `?city=${encodeURIComponent(city)}` : ''}`),

  getSchedules: () => request('/api/schedules'),
  getWidgetSummary: () => request('/api/schedules/widget-summary'),
  createSchedule: (payload) => request('/api/schedules', { method: 'POST', body: JSON.stringify(payload) }),
  updateSchedule: (id, payload) => request(`/api/schedules/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteSchedule: (id) => request(`/api/schedules/${id}`, { method: 'DELETE' }),

  getTimers: () => request('/api/timers'),
  createTimer: (payload) => request('/api/timers', { method: 'POST', body: JSON.stringify(payload) }),
  updateTimer: (id, payload) => request(`/api/timers/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteTimer: (id) => request(`/api/timers/${id}`, { method: 'DELETE' }),

  getCalendarStatus: () => request('/api/calendar/status'),
  getGoogleAuthUrl: () => request('/api/calendar/google/auth-url'),
  syncGoogleCalendar: () => request('/api/calendar/google/sync', { method: 'POST' }),
  disconnectGoogleCalendar: () => request('/api/calendar/google/disconnect', { method: 'POST' }),
  exportIcs: () => request('/api/calendar/ics/export', { rawText: true }),
  importIcs: (icsContent) => request('/api/calendar/ics/import', { method: 'POST', body: JSON.stringify({ icsContent }) }),

  fetchNews,
  fetchNewsPreferences,
  updateNewsPreferences,
  refreshNews,
  toggleSaveNews,
  deleteNews,
  cleanupNews,
  fetchEmails,
  syncEmails,
  fetchEmailSettings,
  saveEmailSettings,
  testEmailSettings,
  deleteEmailSettings,
  archiveEmail,
  deleteEmail,
  ingestEmail,
  confirmEmailEvent,
  dismissEmailEvent,

  // --- Stage 3: Finance & Health ---
  getFinanceSummary: () => request('/api/finance/summary'),
  updateFinanceBudget: (weeklyBudgetVnd) =>
    request('/api/finance/budget', { method: 'PUT', body: JSON.stringify({ weeklyBudgetVnd }) }),
  getFinanceTransactions: (params = {}) => request(`/api/finance/transactions${buildQuery(params)}`),
  createFinanceTransaction: (payload) => request('/api/finance/transactions', { method: 'POST', body: JSON.stringify(payload) }),
  parseFinanceNotification: (payload) => request('/api/finance/parse-notification', { method: 'POST', body: JSON.stringify(payload) }),
  deleteFinanceTransaction: (id) => request(`/api/finance/transactions/${id}`, { method: 'DELETE' }),

  getHealthDaily: () => request('/api/health-lifestyle/daily'),
  logHealth: (payload) => request('/api/health-lifestyle/log', { method: 'POST', body: JSON.stringify(payload) }),
  getHealthRecent: (days = 7) => request(`/api/health-lifestyle/recent?days=${days}`),
  getLifestyleAdvice: () => request('/api/health-lifestyle/lifestyle-advice'),

  // --- Hybrid Edge + Cloud Morning Brief & Email Autopilot ---
  getMorningBrief: (topics = []) => {
    const qs = Array.isArray(topics) && topics.length > 0 ? `?topics=${encodeURIComponent(topics.join(','))}` : '';
    return request(`/api/brief/morning${qs}`);
  },
  synthesizeMorningBrief: (payload) =>
    request('/api/brief/synthesize', { method: 'POST', body: JSON.stringify(payload || {}) }),
  updateMorningWatchlist: (watchlist) =>
    request('/api/brief/watchlist', { method: 'PUT', body: JSON.stringify({ watchlist }) }),
  emailAutopilotSync: (payload) =>
    request('/api/emails/autopilot-sync', { method: 'POST', body: JSON.stringify(payload || {}) }),

  // --- Focus Fishing (Pomodoro Game) ---
  getFishingState: () => request('/api/fishing/state'),
  updateFishingProfile: (payload) =>
    request('/api/fishing/profile', { method: 'PATCH', body: JSON.stringify(payload || {}) }),
  startFishingSession: (payload) =>
    request('/api/fishing/sessions/start', { method: 'POST', body: JSON.stringify(payload || {}) }),
  pauseFishingSession: (id, reason = 'manual', options = {}) =>
    request(`/api/fishing/sessions/${encodeURIComponent(id)}/pause`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
      ...options
    }),
  resumeFishingSession: (id) =>
    request(`/api/fishing/sessions/${encodeURIComponent(id)}/resume`, { method: 'POST', body: JSON.stringify({}) }),
  resetFishingSession: (id) =>
    request(`/api/fishing/sessions/${encodeURIComponent(id)}/reset`, { method: 'POST', body: JSON.stringify({}) }),
  clearFishingHistory: () =>
    request('/api/fishing/history', { method: 'DELETE' }),
  tickFishingSession: (id) =>
    request(`/api/fishing/sessions/${encodeURIComponent(id)}/tick`, { method: 'POST', body: JSON.stringify({}) }),
  completeFishingSession: (id) =>
    request(`/api/fishing/sessions/${encodeURIComponent(id)}/complete`, { method: 'POST', body: JSON.stringify({}) }),
  buyFishingItem: (itemId) =>
    request('/api/fishing/shop/buy', { method: 'POST', body: JSON.stringify({ itemId }) }),
  equipFishingItem: (itemId) =>
    request('/api/fishing/shop/equip', { method: 'POST', body: JSON.stringify({ itemId }) }),
  resolveFishingVocab: (payload) =>
    request('/api/fishing/vocab/resolve', { method: 'POST', body: JSON.stringify(payload || {}) }),

  // --- Incremental Google OAuth & Gmail SMTP Notifications ---
  getGoogleAuthStartUrl: () => request('/api/auth/google?format=json'),
  getGoogleWorkspaceConnectUrl: () => request('/api/auth/google/connect?format=json'),
  getGoogleAuthStatus: () => request('/api/auth/google/status'),
  disconnectGoogleAuth: () => request('/api/auth/google/disconnect', { method: 'POST' }),
  sendBriefEmail: () =>
    request('/api/notifications/send-brief', { method: 'POST', body: JSON.stringify({}) }),
  sendScheduleReminderEmail: (scheduleId) =>
    request('/api/notifications/send-schedule-reminder', {
      method: 'POST',
      body: JSON.stringify({ scheduleId })
    }),
  sendScamAlertEmail: (payload) =>
    request('/api/notifications/send-scam-alert', {
      method: 'POST',
      body: JSON.stringify(payload || {})
    })
};
