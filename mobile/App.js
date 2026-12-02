import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  AppState,
  BackHandler,
  Dimensions,
  PanResponder,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar as NativeStatusBar,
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
import FocusFishingScreen from './src/screens/FocusFishingScreen';
import NewsScreen from './src/screens/NewsScreen';
import EmailScreen from './src/screens/EmailScreen';
import FinanceScreen from './src/screens/FinanceScreen';
import HealthScreen from './src/screens/HealthScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import ChatbotScreen from './src/screens/ChatbotScreen';
import NavGlyph from './src/components/NavGlyph';

const MENU_ITEMS = [
  { id: 'home', glyph: 'today', label: 'Hôm nay', title: 'DanDan · Hôm nay', desc: 'Thời tiết, Focus Fishing & lịch' },
  { id: 'chatbot', glyph: 'assistant', label: 'Trợ lý AI', title: 'DanDan AI', desc: 'Trò chuyện & thao tác nhanh' },
  { id: 'timers', glyph: 'focus', label: 'Tập trung', title: 'Focus Fishing', desc: 'Câu cá tập trung & nhận FP' },
  { id: 'schedules', glyph: 'schedule', label: 'Lịch hẹn', title: 'Lịch hẹn', desc: 'Quản lý lịch trình & nhắc nhở' },
  { id: 'finance', glyph: 'finance', label: 'Thu chi & Ví', title: 'Thu chi & Ví', desc: 'MoMo, VCB, ZaloPay' },
  { id: 'health', glyph: 'today', label: 'Sức khỏe AI', title: 'Sức khỏe AI', desc: 'Bước chân & giấc ngủ' },
  { id: 'news', glyph: 'assistant', label: 'Tin tức AI', title: 'Tin tức AI', desc: 'Bản tin AI tổng hợp' },
  { id: 'emails', glyph: 'more', label: 'Hộp thư AI', title: 'Hộp thư AI', desc: 'Phân loại & trích xuất lịch' },
  { id: 'settings', glyph: 'more', label: 'Cài đặt', title: 'Cài đặt & Đồng bộ', desc: 'Tài khoản, Server & Giao diện' }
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
  const [fishingProfile, setFishingProfile] = useState(null);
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

  const toggleDrawer = useCallback(() => {
    if (drawerOpenRef.current) {
      closeDrawer();
    } else {
      openDrawer();
    }
  }, [closeDrawer, openDrawer]);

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

  const hydrateFromCache = useCallback(async () => {
    const cachedState = await getCachedState();
    if (Array.isArray(cachedState.schedules)) setSchedules(cachedState.schedules);
    if (Array.isArray(cachedState.timers)) setTimers(cachedState.timers);
  }, []);

  const loadAll = useCallback(async ({ force = false } = {}) => {
    const token = await getToken();
    if (!token) {
      setIsOffline(true);
      await Promise.all([hydrateFromCache(), refreshQueueCount()]);
      return;
    }
    if (!force && !autoSyncRef.current) {
      await refreshQueueCount();
      return;
    }

    setRefreshing(true);
    try {
      const queueRes = await flushOfflineQueue();
      setPendingQueueCount(queueRes.remaining);

      const [meRes, weatherRes, schedRes, timerRes, emailRes, fishingRes] = await Promise.all([
        mobileApi.getMe(),
        mobileApi.getWeather(),
        mobileApi.getSchedules(),
        mobileApi.getTimers(),
        mobileApi.fetchEmails({ proposalStatus: 'pending' }).catch(() => ({ pendingEventCount: 0 })),
        mobileApi.getFishingState().catch(() => ({ profile: null }))
      ]);

      const syncedAt = new Date().toISOString();
      setUser(meRes.user);
      setWeather(weatherRes.weather);
      setSchedules(schedRes.schedules || []);
      setTimers(timerRes.timers || []);
      if (fishingRes?.profile) setFishingProfile(fishingRes.profile);
      setPendingEmailCount(emailRes?.pendingEventCount ?? 0);
      setIsOffline(false);
      setLastSyncedAt(syncedAt);

      await Promise.all([
        setCachedUser(meRes.user),
        mergeCachedState({
          weather: weatherRes.weather,
          schedules: schedRes.schedules || [],
          timers: timerRes.timers || [],
          fishingProfile: fishingRes?.profile || null,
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
        await Promise.all([hydrateFromCache(), refreshQueueCount()]);
        return;
      }
    } finally {
      setRefreshing(false);
    }
  }, [hydrateFromCache, refreshQueueCount]);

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

      if ((token && cachedUser) || cachedUser?.id === 'offline-local') {
        setUser(cachedUser);
        if (!token) setIsOffline(true);
        if (cachedState.weather) setWeather(cachedState.weather);
        if (Array.isArray(cachedState.schedules)) setSchedules(cachedState.schedules);
        if (Array.isArray(cachedState.timers)) setTimers(cachedState.timers);
        if (cachedState.fishingProfile) setFishingProfile(cachedState.fishingProfile);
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
    setFishingProfile(null);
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

  const drawerTranslateY = drawerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-380, 0]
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
        <AuthScreen
          onAuthenticated={() => loadAll({ force: true })}
          onUseOffline={async () => {
            const guestUser = {
              id: 'offline-local',
              email: 'offline@lifeos.local',
              fullName: 'Người dùng Offline',
              city: 'Ho Chi Minh City'
            };
            await setCachedUser(guestUser);
            setIsOffline(true);
            setUser(guestUser);
          }}
        />
      ) : (
        <View style={styles.shell} {...edgePanResponder.panHandlers}>
          {/* Top Header Bar with 3-bar Menu */}
          <View style={styles.topHeader}>
            <TouchableOpacity
              style={[styles.hamburgerBtn, drawerOpen && styles.hamburgerBtnActive]}
              onPress={toggleDrawer}
              hitSlop={{ top: 6, right: 6, bottom: 6, left: 6 }}
              accessibilityLabel="Mở danh mục công cụ sổ xuống"
            >
              <View style={styles.hamburgerLines}>
                <View style={[styles.hamburgerLine, drawerOpen && { transform: [{ rotate: '45deg' }, { translateY: 5 }] }]} />
                <View style={[styles.hamburgerLine, drawerOpen && { opacity: 0 }]} />
                <View style={[styles.hamburgerLine, drawerOpen && { transform: [{ rotate: '-45deg' }, { translateY: -5 }] }]} />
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
                fishingProfile={fishingProfile}
                refreshing={refreshing}
                onRefresh={() => loadAll({ force: true })}
                onOpenFocus={() => setTab('timers')}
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
              <FocusFishingScreen
                isOffline={isOffline}
                onProfileSync={(nextProfile) => {
                  if (nextProfile) setFishingProfile(nextProfile);
                }}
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

          {/* MỤC CÔNG CỤ SỔ XUỐNG TỪ NÚT 3 GẠCH (☰) */}
          {drawerOpen && (
            <View style={styles.dropdownOverlay} pointerEvents="box-none">
              <Animated.View style={[styles.dropdownBackdrop, { opacity: backdropOpacity }]}>
                <Pressable style={{ flex: 1 }} onPress={closeDrawer} />
              </Animated.View>

              <Animated.View
                style={[
                  styles.dropdownPanel,
                  {
                    transform: [{ translateY: drawerTranslateY }],
                    opacity: backdropOpacity,
                    backgroundColor: '#FFFFFF'
                  }
                ]}
              >
                <View style={styles.dropdownHeader}>
                  <View style={[styles.avatar, { backgroundColor: COLORS.obsidian }]}>
                    <Text style={styles.avatarText}>
                      {(user.fullName || user.email || 'U').trim().slice(0, 1).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.dropdownTitle, { color: COLORS.text }]} numberOfLines={1}>
                      {user.fullName || 'DanDan'}
                    </Text>
                    <Text style={[styles.dropdownSub, { color: COLORS.muted }]} numberOfLines={1}>
                      Tài khoản dùng chung Web &amp; APK · {user.email}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={closeDrawer} style={styles.dropdownCloseBtn}>
                    <Text style={styles.dropdownCloseText}>✕</Text>
                  </TouchableOpacity>
                </View>

                <ScrollView style={{ maxHeight: 480 }} showsVerticalScrollIndicator={false}>
                  <View style={styles.dropdownGrid}>
                    {MENU_ITEMS.map((item) => {
                      const active = tab === item.id;
                      const badge = item.id === 'emails' ? pendingEmailCount : 0;
                      return (
                        <TouchableOpacity
                          key={item.id}
                          style={[
                            styles.dropdownGridItem,
                            {
                              backgroundColor: active ? colors.primarySoft : COLORS.bgElevated,
                              borderColor: active ? colors.violetBorder : COLORS.glassBorder
                            }
                          ]}
                          onPress={() => {
                            setTab(item.id);
                            closeDrawer();
                          }}
                          activeOpacity={0.75}
                        >
                          <View style={styles.dropdownItemTop}>
                            <NavGlyph name={item.glyph || 'today'} size={18} color={active ? colors.primary : COLORS.text} />
                            {badge > 0 ? (
                              <View style={styles.badge}>
                                <Text style={styles.badgeText}>{badge > 9 ? '9+' : badge}</Text>
                              </View>
                            ) : null}
                          </View>
                          <Text
                            style={[
                              styles.dropdownItemLabel,
                              { color: active ? colors.primary : COLORS.text },
                              active && { fontWeight: '800' }
                            ]}
                            numberOfLines={1}
                          >
                            {item.label}
                          </Text>
                          <Text style={[styles.dropdownItemDesc, { color: COLORS.muted }]} numberOfLines={1}>
                            {item.desc || ''}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </ScrollView>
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
  root: {
    flex: 1,
    backgroundColor: COLORS.bg,
    paddingTop: Platform.OS === 'android' ? NativeStatusBar.currentHeight || 0 : 0
  },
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
  hamburgerBtnActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.violetBorder
  },
  hamburgerLines: {
    width: 18,
    gap: 4
  },
  hamburgerLine: {
    height: 2,
    borderRadius: 2,
    backgroundColor: COLORS.text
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
  dropdownOverlay: {
    ...StyleSheet.absoluteFillObject,
    top: 60,
    zIndex: 50
  },
  dropdownBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.45)'
  },
  dropdownPanel: {
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    borderBottomWidth: 1.5,
    borderBottomColor: COLORS.glassBorder,
    paddingTop: 14,
    paddingHorizontal: 14,
    paddingBottom: 16,
    ...SHADOW_GLASS
  },
  dropdownHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 12,
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.subtleBorder
  },
  dropdownTitle: {
    fontSize: 15,
    fontWeight: '800'
  },
  dropdownSub: {
    fontSize: 11,
    marginTop: 1
  },
  dropdownCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center'
  },
  dropdownCloseText: {
    color: COLORS.primary,
    fontSize: 15,
    fontWeight: '700'
  },
  dropdownGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between'
  },
  dropdownGridItem: {
    width: '48.5%',
    padding: 10,
    borderRadius: 16,
    borderWidth: 1
  },
  dropdownItemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4
  },
  dropdownItemLabel: {
    fontSize: 13,
    fontWeight: '700'
  },
  dropdownItemDesc: {
    fontSize: 10,
    marginTop: 1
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
  drawerFooterText: { color: COLORS.subtle, fontSize: 12, lineHeight: 17 }
});
