const API_BASE = import.meta.env.VITE_API_URL || '';

export function getToken() {
  return localStorage.getItem('life_os_token');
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
      ...fetchOptions,
      headers
    });
  } catch {
    throw new Error('Không kết nối được tới Backend (:4000). Hãy kiểm tra đã chạy npm run dev chưa.');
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
    throw new Error(
      data.error ||
        (res.status >= 500
          ? 'Backend (:4000) chưa chạy hoặc gặp lỗi. Hãy chạy npm run dev ở thư mục gốc.'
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
  const { category, savedOnly } = arg || {};
  const query = buildQuery({
    category,
    savedOnly: savedOnly ? 'true' : undefined
  });
  return request(`/api/news${query}`, { token });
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
  const { category, proposalStatus } = arg || {};
  const query = buildQuery({ category, proposalStatus });
  return request(`/api/emails${query}`, { token });
}

export function syncEmails(token) {
  return request('/api/emails/sync', {
    method: 'POST',
    token: typeof token === 'string' ? token : undefined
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
  getMe: () => request('/api/auth/me'),
  updateMe: (payload) => request('/api/auth/me', { method: 'PUT', body: JSON.stringify(payload) }),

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
  refreshNews,
  toggleSaveNews,
  deleteNews,
  cleanupNews,
  fetchEmails,
  syncEmails,
  ingestEmail,
  confirmEmailEvent,
  dismissEmailEvent
};
