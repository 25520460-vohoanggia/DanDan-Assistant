import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  AppState,
  BackHandler,
  Dimensions,
  PanResponder,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { APP_FONT, AuroraBackground, COLORS, SHADOW_GLASS, ThemeProvider, useAppTheme } from './src/theme';

try {
  if (!Text.defaultProps) Text.defaultProps = {};
  Text.defaultProps.style = [{ fontFamily: APP_FONT }, Text.defaultProps.style];
  if (!TextInput.defaultProps) TextInput.defaultProps = {};
  TextInput.defaultProps.style = [{ fontFamily: APP_FONT }, TextInput.defaultProps.style];
} catch {
  // Safe fallback if host disables defaultProps mutation
}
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
import FinanceScreen from './src/screens/FinanceScreen';
import HealthScreen from './src/screens/HealthScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import ChatbotScreen from './src/screens/ChatbotScreen';

const DRAWER_WIDTH = Math.min(280, Math.round(Dimensions.get('window').width * 0.78));

const MENU_ITEMS = [
  { id: 'home', label: 'Tổng quan', title: 'Tổng quan' },
  { id: 'chatbot', label: 'Trợ lý AI Chatbot', title: 'Trợ lý AI Thông minh (Offline NLP)' },
  { id: 'schedules', label: 'Lịch hẹn', title: 'Lịch hẹn' },
  { id: 'timers', label: 'Tập trung', title: 'Tập trung & Xây tổ kiến' },
  { id: 'finance', label: 'Thu chi & Ví', title: 'Thu chi & Ví điện tử' },
  { id: 'health', label: 'Sức khỏe AI', title: 'Sức khỏe & Giấc ngủ AI' },
  { id: 'news', label: 'Tin tức AI', title: 'Tin tức AI' },
  { id: 'emails', label: 'Email & Lịch', title: 'Hộp thư AI' },
  { id: 'settings', label: 'Cài đặt', title: 'Cài đặt & Đồng bộ' }
];

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false
  })
});

function MainApp() {
  const { colors } = useAppTheme();
  const [user, setUser] = useState(null);
  const [tab, setTab] = useState('home');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [weather, setWeather] = useState(null);
  const [schedules, setSchedules] = useState([]);
  const [timers, setTimers] = useState([]);
  const [pendingEmailCount, setPendingEmailCount] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [autoSyncEnabled, setAutoSyncState] = useState(true);
  const [pendingQueueCount, setPendingQueueCount] = useState(0);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  const drawerAnim = useRef(new Animated.Value(0)).current;
  const drawerOpenRef = useRef(false);
  const autoSyncRef = useRef(true);
  const userRef = useRef(null);
  autoSyncRef.current = autoSyncEnabled;
  userRef.current = user;
  drawerOpenRef.current = drawerOpen;

  const openDrawer = useCallback(() => {
    setDrawerOpen(true);
    Animated.timing(drawerAnim, {
      toValue: 1,
      duration: 210,
      useNativeDriver: true
    }).start();
  }, [drawerAnim]);

  const closeDrawer = useCallback(() => {
    Animated.timing(drawerAnim, {
      toValue: 0,
      duration: 180,
      useNativeDriver: true
    }).start(() => {
      setDrawerOpen(false);
    });
  }, [drawerAnim]);

  // Left-edge swipe (left -> right) to open drawer
  const edgePanResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (evt, gestureState) =>
        !drawerOpenRef.current &&
        evt.nativeEvent.pageX <= 36 &&
        gestureState.dx > 18 &&
        Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 1.2,
      onPanResponderRelease: (_evt, gestureState) => {
        if (gestureState.dx > 36) {
          openDrawer();
        }
      }
    })
  ).current;

  // Swipe left on drawer to close
  const drawerPanResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_evt, gestureState) =>
        drawerOpenRef.current &&
        gestureState.dx < -16 &&
        Math.abs(gestureState.dx) > Math.abs(gestureState.dy),
      onPanResponderRelease: (_evt, gestureState) => {
        if (gestureState.dx < -36) {
          closeDrawer();
        }
      }
    })
  ).current;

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
    closeDrawer();
    await clearOfflineSessionCache();
    setUser(null);
    setSchedules([]);
    setTimers([]);
    setWeather(null);
    setPendingEmailCount(0);
    setPendingQueueCount(0);
    setIsOffline(false);
  }

  useEffect(() => {
    if (!drawerOpen) return undefined;
    const backSub = BackHandler.addEventListener('hardwareBackPress', () => {
      closeDrawer();
      return true;
    });
    return () => backSub.remove();
  }, [drawerOpen, closeDrawer]);

  const activeMeta = MENU_ITEMS.find((item) => item.id === tab) || MENU_ITEMS[0];

  const drawerTranslateX = drawerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-DRAWER_WIDTH, 0]
  });

  const backdropOpacity = drawerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1]
  });

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="dark" />
      <AuroraBackground />
      {!user ? (
        <AuthScreen onAuthenticated={() => loadAll({ force: true })} />
      ) : (
        <View style={styles.shell} {...edgePanResponder.panHandlers}>
          {/* Top Header Bar with 3-bar Menu */}
          <View style={styles.topHeader}>
            <TouchableOpacity
              style={styles.hamburgerBtn}
              onPress={openDrawer}
              hitSlop={{ top: 6, right: 6, bottom: 6, left: 6 }}
              accessibilityLabel="Mở danh mục công cụ"
            >
              <View style={styles.hamburgerLines}>
                <View style={styles.hamburgerLine} />
                <View style={styles.hamburgerLine} />
                <View style={styles.hamburgerLine} />
              </View>
              {pendingEmailCount > 0 ? <View style={styles.hamburgerDot} /> : null}
            </TouchableOpacity>

            <View style={{ flex: 1 }}>
              <Text style={styles.headerTitle} numberOfLines={1}>{activeMeta.title}</Text>
            </View>

            <TouchableOpacity
              style={styles.syncChip}
              onPress={() => loadAll({ force: true })}
              disabled={refreshing}
            >
              <View style={[styles.statusDot, isOffline ? styles.statusDotWarn : styles.statusDotOk]} />
              <Text style={styles.syncChipText}>
                {refreshing ? 'Đang sync' : isOffline ? 'Offline' : 'Cloud'}
              </Text>
            </TouchableOpacity>
          </View>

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

          {/* Main Screen Body */}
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
            {tab === 'chatbot' && (
              <ChatbotScreen
                onActionTriggered={(targetTab) => {
                  setTab(targetTab);
                  loadAll({ force: true });
                }}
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
            {tab === 'finance' && <FinanceScreen />}
            {tab === 'health' && <HealthScreen />}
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

          {/* Bottom Navigation Bar */}
          <View style={[styles.bottomBar, { backgroundColor: colors.glassCard, borderTopColor: colors.glassBorder }]}>
            <TouchableOpacity
              style={styles.bottomBarItem}
              onPress={() => setTab('home')}
            >
              <Text style={{ fontSize: 18 }}>🏠</Text>
              <Text style={[styles.bottomBarLabel, { color: tab === 'home' ? colors.primary : colors.textMuted }, tab === 'home' && { fontWeight: '700' }]}>
                Tổng quan
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.bottomBarItem}
              onPress={() => setTab('chatbot')}
            >
              <Text style={{ fontSize: 18 }}>🤖</Text>
              <Text style={[styles.bottomBarLabel, { color: tab === 'chatbot' ? colors.primary : colors.textMuted }, tab === 'chatbot' && { fontWeight: '700' }]}>
                Trợ lý AI
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.bottomBarItem}
              onPress={() => setTab('timers')}
            >
              <Text style={{ fontSize: 18 }}>🎯</Text>
              <Text style={[styles.bottomBarLabel, { color: tab === 'timers' ? colors.primary : colors.textMuted }, tab === 'timers' && { fontWeight: '700' }]}>
                Tập trung
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.bottomBarItem}
              onPress={() => setTab('finance')}
            >
              <Text style={{ fontSize: 18 }}>💰</Text>
              <Text style={[styles.bottomBarLabel, { color: tab === 'finance' ? colors.primary : colors.textMuted }, tab === 'finance' && { fontWeight: '700' }]}>
                Ví
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.bottomBarItem}
              onPress={() => setTab('health')}
            >
              <Text style={{ fontSize: 18 }}>🩺</Text>
              <Text style={[styles.bottomBarLabel, { color: tab === 'health' ? colors.primary : colors.textMuted }, tab === 'health' && { fontWeight: '700' }]}>
                Sức khỏe
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.bottomBarItem}
              onPress={() => setTab('emails')}
            >
              <View style={{ position: 'relative' }}>
                <Text style={{ fontSize: 18 }}>✉️</Text>
                {pendingEmailCount > 0 && (
                  <View style={styles.bottomBarBadge}>
                    <Text style={styles.bottomBarBadgeText}>{pendingEmailCount > 9 ? '9+' : pendingEmailCount}</Text>
                  </View>
                )}
              </View>
              <Text style={[styles.bottomBarLabel, { color: tab === 'emails' ? colors.primary : colors.textMuted }, tab === 'emails' && { fontWeight: '700' }]}>
                Email
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.bottomBarItem}
              onPress={openDrawer}
            >
              <Text style={{ fontSize: 18 }}>☰</Text>
              <Text style={[styles.bottomBarLabel, { color: colors.textMuted }]}>
                Thêm
              </Text>
            </TouchableOpacity>
          </View>

          {/* Left Slide-Over Tool Drawer */}
          {drawerOpen && (
            <View style={styles.drawerOverlay} pointerEvents="box-none">
              <Animated.View style={[styles.drawerBackdrop, { opacity: backdropOpacity }]}>
                <Pressable style={{ flex: 1 }} onPress={closeDrawer} />
              </Animated.View>

              <Animated.View
                style={[styles.drawerPanel, { width: DRAWER_WIDTH, transform: [{ translateX: drawerTranslateX }] }]}
                {...drawerPanResponder.panHandlers}
              >
                <View style={styles.drawerHeader}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>
                      {(user.fullName || user.email || 'U').trim().slice(0, 1).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.drawerTitle} numberOfLines={1}>{user.fullName || 'Life OS'}</Text>
                    <Text style={styles.drawerSub} numberOfLines={1}>{user.email}</Text>
                  </View>
                  <TouchableOpacity onPress={closeDrawer} style={styles.drawerCloseBtn}>
                    <Text style={styles.drawerCloseText}>✕</Text>
                  </TouchableOpacity>
                </View>

                <Text style={styles.drawerSectionLabel}>DANH MỤC CÔNG CỤ</Text>
                <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
                  {MENU_ITEMS.map((item) => {
                    const active = tab === item.id;
                    const badge = item.id === 'emails' ? pendingEmailCount : 0;
                    return (
                      <TouchableOpacity
                        key={item.id}
                        style={[styles.drawerItem, active && styles.drawerItemActive]}
                        onPress={() => {
                          setTab(item.id);
                          closeDrawer();
                        }}
                      >
                        <Text style={[styles.drawerItemText, active && styles.drawerItemTextActive]}>
                          {item.label}
                        </Text>
                        {badge > 0 ? (
                          <View style={styles.badge}>
                            <Text style={styles.badgeText}>{badge > 9 ? '9+' : badge}</Text>
                          </View>
                        ) : null}
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                <View style={styles.drawerFooter}>
                  <Text style={styles.drawerFooterText}>
                    Vuốt từ mép trái màn hình sang phải để mở nhanh danh mục
                  </Text>
                </View>
              </Animated.View>
            </View>
          )}
        </View>
      )}
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <MainApp />
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  shell: { flex: 1, position: 'relative' },
  topHeader: {
    height: 60,
    backgroundColor: COLORS.glassCard,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.glassBorder,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12
  },
  hamburgerBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: COLORS.glassStrong,
    borderWidth: 1,
    borderColor: COLORS.subtleBorder,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    ...SHADOW_GLASS
  },
  hamburgerLines: {
    width: 18,
    gap: 4
  },
  hamburgerLine: {
    height: 2,
    borderRadius: 2,
    backgroundColor: COLORS.primary
  },
  hamburgerDot: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.pink,
    borderWidth: 1.5,
    borderColor: '#ffffff'
  },
  headerTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '700'
  },
  syncChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    minHeight: 36,
    borderRadius: 999,
    backgroundColor: COLORS.glassStrong,
    borderWidth: 1,
    borderColor: COLORS.subtleBorder
  },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusDotOk: { backgroundColor: COLORS.mint },
  statusDotWarn: { backgroundColor: COLORS.amber },
  syncChipText: { color: COLORS.muted, fontSize: 12, fontWeight: '700' },
  offlineBanner: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1
  },
  offlineBannerWarn: {
    backgroundColor: COLORS.amberSoft,
    borderBottomColor: 'rgba(245, 158, 11, 0.35)'
  },
  offlineBannerSync: {
    backgroundColor: COLORS.primarySoft,
    borderBottomColor: COLORS.violetBorder
  },
  offlineBannerText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center'
  },
  drawerOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 50,
    flexDirection: 'row'
  },
  drawerBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(30, 27, 75, 0.30)'
  },
  drawerPanel: {
    height: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderRightWidth: 1.5,
    borderRightColor: COLORS.glassBorder,
    paddingTop: 20,
    paddingHorizontal: 14,
    paddingBottom: 16,
    borderTopRightRadius: 24,
    borderBottomRightRadius: 24,
    ...SHADOW_GLASS
  },
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 14,
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.subtleBorder
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 15,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center'
  },
  avatarText: { color: '#ffffff', fontWeight: '700', fontSize: 17 },
  drawerTitle: { color: COLORS.text, fontSize: 15.5, fontWeight: '700' },
  drawerSub: { color: COLORS.subtle, fontSize: 12, marginTop: 1 },
  drawerCloseBtn: {
    minWidth: 40,
    minHeight: 40,
    borderRadius: 12,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center'
  },
  drawerCloseText: { color: COLORS.primary, fontSize: 16, fontWeight: '700' },
  drawerSectionLabel: {
    color: COLORS.subtle,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginBottom: 8,
    paddingHorizontal: 6
  },
  drawerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 15,
    marginBottom: 6
  },
  drawerItemActive: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.violetBorder
  },
  drawerItemText: { color: COLORS.muted, fontSize: 15, fontWeight: '500' },
  drawerItemTextActive: { color: COLORS.primary, fontWeight: '700' },
  badge: {
    backgroundColor: COLORS.pink,
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center'
  },
  badgeText: { color: '#ffffff', fontSize: 11, fontWeight: '700' },
  drawerFooter: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.subtleBorder
  },
  drawerFooterText: { color: COLORS.subtle, fontSize: 12, lineHeight: 17 },
  bottomBar: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    paddingHorizontal: 4
  },
  bottomBarItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4
  },
  bottomBarLabel: {
    fontSize: 10,
    marginTop: 2,
    fontWeight: '500'
  },
  bottomBarBadge: {
    position: 'absolute',
    top: -3,
    right: -8,
    backgroundColor: '#ef4444',
    minWidth: 14,
    height: 14,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3
  },
  bottomBarBadgeText: {
    color: '#ffffff',
    fontSize: 8.5,
    fontWeight: '800'
  }
});
