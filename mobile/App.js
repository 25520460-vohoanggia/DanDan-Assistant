import React, { useCallback, useEffect, useState } from 'react';
import { SafeAreaView, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { getToken, setToken, mobileApi } from './src/services/api';
import AuthScreen from './src/screens/AuthScreen';
import HomeScreen from './src/screens/HomeScreen';
import ScheduleScreen from './src/screens/ScheduleScreen';
import TimersScreen from './src/screens/TimersScreen';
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
  const [refreshing, setRefreshing] = useState(false);

  const loadAll = useCallback(async () => {
    setRefreshing(true);
    try {
      const [meRes, weatherRes, schedRes, timerRes] = await Promise.all([
        mobileApi.getMe(),
        mobileApi.getWeather(),
        mobileApi.getSchedules(),
        mobileApi.getTimers()
      ]);
      setUser(meRes.user);
      setWeather(weatherRes.weather);
      setSchedules(schedRes.schedules);
      setTimers(timerRes.timers);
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
            {tab === 'settings' && <SettingsScreen user={user} onLogout={handleLogout} onReload={loadAll} />}
          </View>

          <View style={styles.tabBar}>
            {[
              { id: 'home', label: 'Tổng quan' },
              { id: 'schedules', label: 'Lịch hẹn' },
              { id: 'timers', label: 'Hẹn giờ' },
              { id: 'settings', label: 'Cài đặt' }
            ].map((item) => (
              <TouchableOpacity key={item.id} style={styles.tabItem} onPress={() => setTab(item.id)}>
                <Text style={[styles.tabText, tab === item.id && styles.tabTextActive]}>{item.label}</Text>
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
    paddingVertical: 12
  },
  tabItem: { flex: 1, alignItems: 'center' },
  tabText: { color: '#94a3b8', fontSize: 13, fontWeight: '600' },
  tabTextActive: { color: '#818cf8', fontWeight: '800' }
});
