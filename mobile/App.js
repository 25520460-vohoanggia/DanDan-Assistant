import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, SafeAreaView, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import {
  clearOfflineSessionCache,
  flushOfflineQueue,
  getAutoSyncEnabled,
  getCachedState,
  getCachedUser,
  getOfflineQueue,
  getToken,
  mergeCachedState,
  mobileApi,
  refreshNativeWidget,
  setAutoSyncEnabled,
  setCachedUser
} from './src/services/api';
import AuthScreen from './src/screens/AuthScreen';
import HomeScreen from './src/screens/HomeScreen';
import ScheduleScreen from './src/screens/ScheduleScreen';
import TimersScreen from './src/screens/TimersScreen';
import NewsScreen from './src/screens/NewsScreen';
import EmailScreen from './src/screens/EmailScreen';
import SettingsScreen from './src/screens/SettingsScreen';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false
  })
});

export default function App() {
  const [user, setUser] = useState(null);
  const [tab, setTab] = useState('home');
  const [weather, setWeather] = useState(null);
  const [schedules, setSchedules] = useState([]);
  const [timers, setTimers] = useState([]);
  const [pendingEmailCount, setPendingEmailCount] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [autoSyncEnabled, setAutoSyncState] = useState(true);
  const [pendingQueueCount, setPendingQueueCount] = useState(0);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  const autoSyncRef = useRef(true);
  const userRef = useRef(null);
  autoSyncRef.current = autoSyncEnabled;
  userRef.current = user;

  const refreshQueueCount = useCallback(async () => {
    const queue = await getOfflineQueue();
    setPendingQueueCount(queue.length);
  }, []);

  const loadAll = useCallback(async ({ force = false } = {}) => {
    if (!force && !autoSyncRef.current) {
      await refreshQueueCount();
      return;
    }

    setRefreshing(true);
    try {
      const queueRes = await flushOfflineQueue();
      setPendingQueueCount(queueRes.remaining);

      const [meRes, weatherRes, schedRes, timerRes, emailRes] = await Promise.all([
        mobileApi.getMe(),
        mobileApi.getWeather(),
        mobileApi.getSchedules(),
        mobileApi.getTimers(),
        mobileApi.fetchEmails({ proposalStatus: 'pending' }).catch(() => ({ pendingEventCount: 0 }))
      ]);

      const syncedAt = new Date().toISOString();
      setUser(meRes.user);
      setWeather(weatherRes.weather);
      setSchedules(schedRes.schedules || []);
      setTimers(timerRes.timers || []);
      setPendingEmailCount(emailRes?.pendingEventCount ?? 0);
      setIsOffline(false);
      setLastSyncedAt(syncedAt);

      await Promise.all([
        setCachedUser(meRes.user),
        mergeCachedState({
          weather: weatherRes.weather,
          schedules: schedRes.schedules || [],
          timers: timerRes.timers || [],
          pendingEmailCount: emailRes?.pendingEventCount ?? 0,
          lastSyncedAt: syncedAt
        })
      ]);
      await refreshNativeWidget();
    } catch (err) {
      if (err?.status === 401) {
        await clearOfflineSessionCache();
        setUser(null);
        setPendingEmailCount(0);
        return;
      }
      if (err?.isNetworkError) {
        setIsOffline(true);
        await refreshQueueCount();
        return;
      }
    } finally {
      setRefreshing(false);
    }
  }, [refreshQueueCount]);

  useEffect(() => {
    Notifications.requestPermissionsAsync().catch(() => {});

    (async () => {
      const [token, cachedUser, cachedState, autoSync, queue] = await Promise.all([
        getToken(),
        getCachedUser(),
        getCachedState(),
        getAutoSyncEnabled(),
        getOfflineQueue()
      ]);

      setAutoSyncState(autoSync);
      setPendingQueueCount(queue.length);
      if (cachedState?.lastSyncedAt) {
        setLastSyncedAt(cachedState.lastSyncedAt);
      }

      if (token && cachedUser) {
        // Open immediately from local cache so app works smoothly offline
        setUser(cachedUser);
        if (cachedState.weather) setWeather(cachedState.weather);
        if (Array.isArray(cachedState.schedules)) setSchedules(cachedState.schedules);
        if (Array.isArray(cachedState.timers)) setTimers(cachedState.timers);
        if (typeof cachedState.pendingEmailCount === 'number') {
          setPendingEmailCount(cachedState.pendingEmailCount);
        }
      }

      if (token && autoSync) {
        await loadAll({ force: true });
      }
    })();
  }, [loadAll]);

  // Auto-sync when returning to app or when network/4G comes back while permitted
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && userRef.current && autoSyncRef.current) {
        void loadAll();
      }
    });
    const timerId = setInterval(() => {
      if (userRef.current && autoSyncRef.current && (isOffline || pendingQueueCount > 0)) {
        void loadAll();
      }
    }, 25000);

    return () => {
      sub.remove();
      clearInterval(timerId);
    };
  }, [isOffline, pendingQueueCount, loadAll]);

  async function handleToggleAutoSync(nextVal) {
    const saved = await setAutoSyncEnabled(nextVal);
    setAutoSyncState(saved);
    if (saved) {
      await loadAll({ force: true });
    }
  }

  async function handleOfflineSchedulesChange(nextSchedules) {
    setSchedules(nextSchedules);
    setIsOffline(true);
    await mergeCachedState({ schedules: nextSchedules });
    await refreshQueueCount();
  }

  async function handleOfflineTimersChange(nextTimers) {
    setTimers(nextTimers);
    setIsOffline(true);
    await mergeCachedState({ timers: nextTimers });
    await refreshQueueCount();
  }

  async function handleLogout() {
    await clearOfflineSessionCache();
    setUser(null);
    setSchedules([]);
    setTimers([]);
    setWeather(null);
    setPendingEmailCount(0);
    setPendingQueueCount(0);
    setIsOffline(false);
  }

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="light" />
      {!user ? (
        <AuthScreen onAuthenticated={() => loadAll({ force: true })} />
      ) : (
        <>
          {(isOffline || pendingQueueCount > 0) && (
            <TouchableOpacity
              style={[styles.offlineBanner, isOffline ? styles.offlineBannerWarn : styles.offlineBannerSync]}
              onPress={() => loadAll({ force: true })}
              activeOpacity={0.85}
            >
              <Text style={styles.offlineBannerText}>
                {isOffline
                  ? `Đang mở Offline${pendingQueueCount > 0 ? ` • ${pendingQueueCount} thay đổi chờ đồng bộ khi có mạng/4G` : ' • Tự đồng bộ khi có mạng/4G'}`
                  : `Đang chờ đồng bộ ${pendingQueueCount} thay đổi lên Cloud (chạm để đồng bộ ngay)`}
              </Text>
            </TouchableOpacity>
          )}

          <View style={{ flex: 1 }}>
            {tab === 'home' && (
              <HomeScreen
                user={user}
                weather={weather}
                schedules={schedules}
                timers={timers}
                refreshing={refreshing}
                onRefresh={() => loadAll({ force: true })}
              />
            )}
            {tab === 'schedules' && (
              <ScheduleScreen
                schedules={schedules}
                onReload={() => loadAll({ force: true })}
                onOfflineUpdate={handleOfflineSchedulesChange}
              />
            )}
            {tab === 'timers' && (
              <TimersScreen
                timers={timers}
                onReload={() => loadAll({ force: true })}
                onOfflineUpdate={handleOfflineTimersChange}
              />
            )}
            {tab === 'news' && <NewsScreen />}
            {tab === 'emails' && (
              <EmailScreen
                onScheduleCreated={() => loadAll({ force: true })}
                onPendingCountChange={setPendingEmailCount}
              />
            )}
            {tab === 'settings' && (
              <SettingsScreen
                user={user}
                autoSyncEnabled={autoSyncEnabled}
                onToggleAutoSync={handleToggleAutoSync}
                isOffline={isOffline}
                pendingQueueCount={pendingQueueCount}
                lastSyncedAt={lastSyncedAt}
                onSyncNow={() => loadAll({ force: true })}
                onLogout={handleLogout}
                onReload={() => loadAll({ force: true })}
              />
            )}
          </View>

          <View style={styles.tabBar}>
            {[
              { id: 'home', label: 'Tổng quan' },
              { id: 'schedules', label: 'Lịch hẹn' },
              { id: 'timers', label: 'Đếm ngược' },
              { id: 'news', label: 'Tin tức' },
              { id: 'emails', label: 'Email', badge: pendingEmailCount },
              { id: 'settings', label: 'Cài đặt' }
            ].map((item) => (
              <TouchableOpacity key={item.id} style={styles.tabItem} onPress={() => setTab(item.id)}>
                <View style={styles.tabLabelWrap}>
                  <Text
                    numberOfLines={1}
                    style={[styles.tabText, tab === item.id && styles.tabTextActive]}
                  >
                    {item.label}
                  </Text>
                  {item.badge > 0 ? (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{item.badge > 9 ? '9+' : item.badge}</Text>
                    </View>
                  ) : null}
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0b1020' },
  offlineBanner: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1
  },
  offlineBannerWarn: {
    backgroundColor: 'rgba(245, 158, 11, 0.16)',
    borderBottomColor: 'rgba(245, 158, 11, 0.35)'
  },
  offlineBannerSync: {
    backgroundColor: 'rgba(99, 102, 241, 0.2)',
    borderBottomColor: 'rgba(99, 102, 241, 0.4)'
  },
  offlineBannerText: {
    color: '#fde68a',
    fontSize: 11.5,
    fontWeight: '700',
    textAlign: 'center'
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#131a2e',
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
    paddingVertical: 10,
    paddingHorizontal: 4
  },
  tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 },
  tabLabelWrap: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  tabText: { color: '#94a3b8', fontSize: 11, fontWeight: '600' },
  tabTextActive: { color: '#818cf8', fontWeight: '800' },
  badge: {
    backgroundColor: '#ef4444',
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center'
  },
  badgeText: { color: '#ffffff', fontSize: 10, fontWeight: '800' }
});
