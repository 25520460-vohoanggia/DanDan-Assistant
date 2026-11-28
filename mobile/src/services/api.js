import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeModules, Platform } from 'react-native';

const TOKEN_KEY = 'life_os_token';
const API_URL_KEY = 'life_os_api_url';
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

  const res = await fetch(`${baseUrl}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Lỗi máy chủ (${res.status})`);
  }
  return data;
}

export const mobileApi = {
  register: (payload) => request('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) => request('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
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
  syncGoogleCalendar: () => request('/api/calendar/google/sync', { method: 'POST' })
};
