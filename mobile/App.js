import React, { useCallback, useEffect, useState } from 'react';
import { SafeAreaView, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { getToken, setToken, mobileApi } from './src/services/api';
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

  const loadAll = useCallback(async () => {
    setRefreshing(true);
    try {
      const [meRes, weatherRes, schedRes, timerRes, emailRes] = await Promise.all([
        mobileApi.getMe(),
        mobileApi.getWeather(),
        mobileApi.getSchedules(),
        mobileApi.getTimers(),
        mobileApi.fetchEmails({ proposalStatus: 'pending' }).catch(() => ({ pendingEventCount: 0 }))
      ]);
      setUser(meRes.user);
      setWeather(weatherRes.weather);
      setSchedules(schedRes.schedules);
      setTimers(timerRes.timers);
      setPendingEmailCount(emailRes?.pendingEventCount ?? 0);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    Notifications.requestPermissionsAsync().catch(() => {});
    getToken().then((token) => {
      if (token) {
        loadAll().catch(() => setToken(null));
      }
    });
  }, [loadAll]);

  async function handleLogout() {
    await setToken(null);
    setUser(null);
    setPendingEmailCount(0);
  }

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="light" />
      {!user ? (
        <AuthScreen onAuthenticated={() => loadAll()} />
      ) : (
        <>
          <View style={{ flex: 1 }}>
            {tab === 'home' && (
              <HomeScreen
                user={user}
                weather={weather}
                schedules={schedules}
                timers={timers}
                refreshing={refreshing}
                onRefresh={loadAll}
              />
            )}
            {tab === 'schedules' && <ScheduleScreen schedules={schedules} onReload={loadAll} />}
            {tab === 'timers' && <TimersScreen timers={timers} onReload={loadAll} />}
            {tab === 'news' && <NewsScreen />}
            {tab === 'emails' && (
              <EmailScreen
                onScheduleCreated={loadAll}
                onPendingCountChange={setPendingEmailCount}
              />
            )}
            {tab === 'settings' && <SettingsScreen user={user} onLogout={handleLogout} onReload={loadAll} />}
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
