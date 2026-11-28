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
  const token = getToken();
  const headers = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {})
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers
  });

  if (options.rawText) {
    if (!res.ok) throw new Error('Không thể tải dữ liệu.');
    return res.text();
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Lỗi máy chủ (${res.status})`);
  }
  return data;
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
  importIcs: (icsContent) => request('/api/calendar/ics/import', { method: 'POST', body: JSON.stringify({ icsContent }) })
};
