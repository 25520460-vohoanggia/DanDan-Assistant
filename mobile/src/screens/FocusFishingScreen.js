import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  AppState,
  Image,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import * as Notifications from 'expo-notifications';
import { mobileApi } from '../services/api';
import { APP_FONT, COLORS, GLASS_CARD, GLASS_INPUT, MONO_FONT, useAppTheme } from '../theme';
import NativePixelSprite from '../components/NativePixelSprite';
import ChibiCharacterSprite from '../components/ChibiCharacterSprite';

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
function getLocalVnDate() {
  return new Date(Date.now() + VN_OFFSET_MS).toISOString().slice(0, 10);
}

const ZONE_IMAGES = {
  zone_riverbank: require('../../assets/focus-fishing/zone_riverbank.jpg'),
  zone_lotus_pond: require('../../assets/focus-fishing/zone_lotus_pond.jpg'),
  zone_coral_sea: require('../../assets/focus-fishing/zone_coral_sea.jpg'),
  zone_abyss_bay: require('../../assets/focus-fishing/zone_abyss_bay.jpg')
};

const ZONE_META = {
  zone_riverbank: { name: 'Bờ sông Thác Bạc', habitat: 'Nước ngọt', sea: false, spot: { leftPct: 0.44, topPct: 0.65 }, lineTarget: { dx: -72, dy: 28 } },
  zone_lotus_pond: { name: 'Hồ Sen Hoàng Hôn', habitat: 'Hồ sen', sea: false, spot: { leftPct: 0.48, topPct: 0.63 }, lineTarget: { dx: 70, dy: 22 } },
  zone_coral_sea: { name: 'Vịnh San Hô Biển Xanh', habitat: 'Nước biển', sea: true, spot: { leftPct: 0.42, topPct: 0.62 }, lineTarget: { dx: 74, dy: 20 } },
  zone_abyss_bay: { name: 'Biển Đêm Ánh Lân Tinh', habitat: 'Biển đêm', sea: true, spot: { leftPct: 0.43, topPct: 0.61 }, lineTarget: { dx: 74, dy: 22 } }
};

const DURATION_PRESETS = [
  { label: '1p', h: 0, m: 1 },
  { label: '15p', h: 0, m: 15 },
  { label: '30p', h: 0, m: 30 },
  { label: '45p', h: 0, m: 45 },
  { label: '1 giờ', h: 1, m: 0 }
];

const SHOP_CATEGORIES = [
  { id: 'all', label: 'Tất cả' },
  { id: 'rod', label: 'Cần câu' },
  { id: 'chair', label: 'Ghế câu' },
  { id: 'outfit_male', label: 'Đồ Nam' },
  { id: 'outfit_female', label: 'Đồ Nữ' },
  { id: 'accessory', label: 'Phụ kiện' },
  { id: 'decor', label: 'Trang trí' },
  { id: 'zone', label: 'Khu vực' }
];

const RARITY_LABELS = {
  common: { text: 'Phổ thông', bg: '#F1F2F1', fg: '#5F646C' },
  uncommon: { text: 'Khá hiếm', bg: 'rgba(22, 163, 74, 0.12)', fg: '#15803D' },
  rare: { text: 'Hiếm', bg: 'rgba(2, 132, 199, 0.12)', fg: '#0369A1' },
  epic: { text: 'Sử thi', bg: 'rgba(124, 58, 237, 0.12)', fg: '#6D28D9' },
  legendary: { text: 'Huyền thoại', bg: 'rgba(217, 119, 6, 0.14)', fg: '#B45309' }
};

function formatClock(totalSeconds) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
  }
  return [m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

function computeClientDropRates(minute = 1, userLevel = 1, profile = null, shopItems = []) {
  const gearFromProfile = profile?.gearBonuses;
  let fishRateBonus = 0;
  let rareItemBonus = 0;
  let tierBoost = 0;
  let rodName = 'Cần trúc mộc';
  let chairName = 'Ghế gỗ bờ sông';

  if (gearFromProfile && typeof gearFromProfile === 'object') {
    fishRateBonus = Number(gearFromProfile.fishRateBonus || 0);
    rareItemBonus = Number(gearFromProfile.rareItemBonus || 0);
    tierBoost = Number(gearFromProfile.tierBoost || 0);
    rodName = gearFromProfile.rodName || rodName;
    chairName = gearFromProfile.chairName || chairName;
  } else if (shopItems.length > 0) {
    const equipped = profile?.equippedItems || {};
    const rodItem = shopItems.find((i) => i.id === equipped.rod && i.category === 'rod');
    const chairItem = shopItems.find((i) => i.id === equipped.chair && i.category === 'chair');
    fishRateBonus = Number(((rodItem?.bonus?.fishRateBonus || 0) + (chairItem?.bonus?.fishRateBonus || 0)).toFixed(1));
    rareItemBonus = Number(((rodItem?.bonus?.rareItemBonus || 0) + (chairItem?.bonus?.rareItemBonus || 0)).toFixed(1));
    tierBoost = Number(((rodItem?.bonus?.tierBoost || 0) + (chairItem?.bonus?.tierBoost || 0)).toFixed(1));
    if (rodItem?.name) rodName = rodItem.name;
    if (chairItem?.name) chairName = chairItem.name;
  }

  const m = Math.max(1, Math.floor(Number(minute) || 1));
  const timeFishBonus = Math.min(35, (m - 1) * 0.8);
  const timeGoldBonus = m >= 30 ? Math.min(3, (m - 29) * 0.1) : 0;
  const fishRate = Math.min(72, Number((25 + timeFishBonus + fishRateBonus).toFixed(1)));
  const goldRate = Math.min(18, Number((5 + timeGoldBonus + rareItemBonus).toFixed(1)));
  const remainingJunk = Math.max(10, 100 - fishRate - goldRate);
  const seaweedRate = Number((remainingJunk * (30 / 70)).toFixed(1));
  const bootRate = Number((remainingJunk * (20 / 70)).toFixed(1));
  const shirtRate = Number((100 - fishRate - goldRate - seaweedRate - bootRate).toFixed(1));
  const lv = Math.max(1, Math.min(12, Number(userLevel) || 1));
  const targetTier = Math.min(12, 1 + (m - 1) / 8 + (lv - 1) * 0.4 + tierBoost);
  const highTierSharePercent = Math.min(98, Math.max(8, Math.round(((targetTier - 1) / 11) * 85 + 8)));

  return {
    minute: m,
    fishRate,
    goldRate,
    seaweedRate,
    bootRate,
    shirtRate,
    fishRateBonus,
    rareItemBonus,
    tierBoost,
    rodName,
    chairName,
    highTierSharePercent
  };
}

export default function FocusFishingScreen({ isOffline = false, onProfileSync }) {
  const { colors } = useAppTheme();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [error, setError] = useState('');

  const [profile, setProfile] = useState(null);
  const [activeSession, setActiveSession] = useState(null);
  const [recentSessions, setRecentSessions] = useState([]);
  const [collection, setCollection] = useState(null);
  const [ledger, setLedger] = useState([]);
  const [catalog, setCatalog] = useState(null);

  const [displayRemaining, setDisplayRemaining] = useState(0);
  const [recentCatch, setRecentCatch] = useState(null);
  const [completionResult, setCompletionResult] = useState(null);

  // Duration setup state (1 minute -> 6 hours)
  const [hoursText, setHoursText] = useState('0');
  const [minutesText, setMinutesText] = useState('30');
  const [label, setLabel] = useState('Phiên tập trung');

  // Modals
  const [shopOpen, setShopOpen] = useState(false);
  const [shopCategory, setShopCategory] = useState('all');
  const [collectionOpen, setCollectionOpen] = useState(false);
  const [collectionTab, setCollectionTab] = useState('fish');

  // Chibi original flow choreography (idle -> walk -> wait -> catch)
  const [walkPoseActive, setWalkPoseActive] = useState(false);
  const prevRunningRef = useRef(false);

  // Scene size & animations
  const [sceneWidth, setSceneWidth] = useState(340);
  const bobAnim = useRef(new Animated.Value(0)).current;
  const anchorRef = useRef({ sessionId: null, remaining: 0, atMs: Date.now() });
  const completingRef = useRef(false);
  const tickingRef = useRef(false);
  const activeSessionRef = useRef(null);
  const currentVnDateRef = useRef(getLocalVnDate());

  useEffect(() => {
    activeSessionRef.current = activeSession;
  }, [activeSession]);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bobAnim, { toValue: 1, duration: 1100, useNativeDriver: true }),
        Animated.timing(bobAnim, { toValue: 0, duration: 1100, useNativeDriver: true })
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [bobAnim]);

  const applySessionAnchor = useCallback((session) => {
    if (!session) {
      setDisplayRemaining(0);
      anchorRef.current = { sessionId: null, remaining: 0, atMs: Date.now() };
      return;
    }
    const rem = Math.max(0, Number(session.remainingSeconds ?? session.durationSeconds ?? 0));
    setDisplayRemaining(rem);
    anchorRef.current = { sessionId: session.id, remaining: rem, atMs: Date.now() };
  }, []);

  const loadState = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
      setError('');
      try {
        const res = await mobileApi.getFishingState();
        if (res.todayDate) currentVnDateRef.current = res.todayDate;
        setProfile(res.profile || null);
        onProfileSync?.(res.profile || null);
        setActiveSession(res.activeSession || null);
        setRecentSessions(Array.isArray(res.recentSessions) ? res.recentSessions : []);
        setCollection(res.collection || null);
        setLedger(Array.isArray(res.ledger) ? res.ledger : []);
        setCatalog(res.catalog || null);
        applySessionAnchor(res.activeSession || null);
      } catch (err) {
        setError(err?.message || 'Không tải được dữ liệu Focus Fishing từ máy chủ.');
      } finally {
        if (!silent) setLoading(false);
        setRefreshing(false);
      }
    },
    [applySessionAnchor, onProfileSync]
  );

  useEffect(() => {
    loadState();
  }, [loadState]);

  // Midnight rollover check (every 30s)
  useEffect(() => {
    const id = setInterval(() => {
      const nowVn = getLocalVnDate();
      if (nowVn !== currentVnDateRef.current) {
        currentVnDateRef.current = nowVn;
        loadState({ silent: true });
      }
    }, 30000);
    return () => clearInterval(id);
  }, [loadState]);

  useEffect(() => {
    const isNowRunning = activeSession?.status === 'running';
    if (isNowRunning && !prevRunningRef.current) {
      setWalkPoseActive(true);
      const t = setTimeout(() => setWalkPoseActive(false), 750);
      prevRunningRef.current = true;
      return () => clearTimeout(t);
    }
    if (!isNowRunning) {
      prevRunningRef.current = false;
      setWalkPoseActive(false);
    }
    return undefined;
  }, [activeSession?.status]);

  const showCatchBanner = useCallback((catches) => {
    if (!Array.isArray(catches) || catches.length === 0) return;
    const latest = catches[catches.length - 1];
    setRecentCatch(latest);
    setTimeout(() => {
      setRecentCatch((curr) =>
        curr && curr.minute === latest.minute && curr.itemKey === latest.itemKey ? null : curr
      );
    }, 3600);
  }, []);

  const completeSession = useCallback(
    async (sessionId, retryOnEarly = true) => {
      if (!sessionId || completingRef.current) return;
      completingRef.current = true;
      try {
        const res = await mobileApi.completeFishingSession(sessionId);
        setActiveSession(null);
        applySessionAnchor(null);
        if (res.profile) {
          setProfile(res.profile);
          onProfileSync?.(res.profile);
        }
        if (res.collection) setCollection(res.collection);
        if (res.ledger) setLedger(res.ledger);
        if (res.session) {
          setRecentSessions((prev) => [res.session, ...prev.filter((s) => s.id !== res.session.id)].slice(0, 12));
        }
        if (res.summary) {
          setCompletionResult(res.summary);
          Notifications.scheduleNotificationAsync({
            content: {
              title: 'Focus Fishing hoàn thành!',
              body: res.summary.interrupted
                ? 'Phiên đã hoàn thành (từng bị gián đoạn: +0 FP).'
                : `Nhận +${res.summary.fpAwarded || 0} FP và ${res.summary.catches?.length || 0} lần câu cá!`
            },
            trigger: null
          }).catch(() => {});
        }
      } catch (err) {
        const msg = String(err?.message || '');
        if (retryOnEarly && msg.includes('chưa đủ thời gian')) {
          setTimeout(() => {
            completingRef.current = false;
            completeSession(sessionId, false);
          }, 1800);
          return;
        }
        Alert.alert('Thông báo', msg || 'Không thể hoàn thành phiên.');
      } finally {
        completingRef.current = false;
      }
    },
    [applySessionAnchor, onProfileSync]
  );

  // 1s UI countdown & periodic backend tick
  useEffect(() => {
    if (!activeSession || activeSession.status !== 'running') {
      return undefined;
    }

    const id = setInterval(() => {
      const elapsedSinceAnchor = Math.floor((Date.now() - anchorRef.current.atMs) / 1000);
      const nextRem = Math.max(0, anchorRef.current.remaining - elapsedSinceAnchor);
      setDisplayRemaining(nextRem);

      const elapsedTotal = activeSession.durationSeconds - nextRem;
      const expectedMinute = Math.floor(elapsedTotal / 60);

      if (
        !tickingRef.current &&
        activeSession.mode === 'focus' &&
        !activeSession.isInterrupted &&
        (expectedMinute > (activeSession.lastCaughtMinute || 0) || elapsedSinceAnchor >= 20)
      ) {
        tickingRef.current = true;
        mobileApi
          .tickFishingSession(activeSession.id)
          .then((res) => {
            if (res.session) {
              setActiveSession(res.session);
              applySessionAnchor(res.session);
            }
            if (Array.isArray(res.newCatches) && res.newCatches.length > 0) {
              showCatchBanner(res.newCatches);
            }
          })
          .catch(() => {})
          .finally(() => {
            tickingRef.current = false;
          });
      }

      if (nextRem <= 0) {
        completeSession(activeSession.id);
      }
    }, 1000);

    return () => clearInterval(id);
  }, [activeSession, applySessionAnchor, completeSession, showCatchBanner]);

  // Android AppState anti-cheat parity (leaving app pauses & flags session)
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      const current = activeSessionRef.current;
      if (!current || current.mode !== 'focus' || current.status !== 'running') return;
      if (nextState === 'background') {
        mobileApi
          .pauseFishingSession(current.id, 'tab_hidden')
          .then((res) => {
            if (res?.session) {
              setActiveSession(res.session);
              applySessionAnchor(res.session);
            }
          })
          .catch(() => {});
      }
    });
    return () => sub.remove();
  }, [applySessionAnchor]);

  const parsedHours = Math.max(0, Math.min(6, Number.parseInt(hoursText || '0', 10) || 0));
  const parsedMinutes = Math.max(0, Math.min(59, Number.parseInt(minutesText || '0', 10) || 0));
  const customTotalMinutes = Math.min(360, Math.max(0, parsedHours * 60 + parsedMinutes));
  const isValidCustomDuration = customTotalMinutes >= 1 && customTotalMinutes <= 360;
  const estimatedFp = Math.max(2, customTotalMinutes * 2);

  async function handleStartSession() {
    if (!isValidCustomDuration) return;
    setBusyAction(true);
    try {
      const res = await mobileApi.startFishingSession({
        durationMinutes: customTotalMinutes,
        label: label.trim() || `Phiên tập trung ${customTotalMinutes} phút`
      });
      setActiveSession(res.session);
      applySessionAnchor(res.session);
      setCompletionResult(null);
    } catch (err) {
      if (err?.message?.includes('chưa kết thúc')) {
        await loadState({ silent: true });
      }
      Alert.alert('Không thể bắt đầu', err?.message || 'Vui lòng kiểm tra kết nối máy chủ.');
    } finally {
      setBusyAction(false);
    }
  }

  async function handlePause() {
    if (!activeSession) return;
    setBusyAction(true);
    try {
      const res = await mobileApi.pauseFishingSession(activeSession.id, 'manual');
      setActiveSession(res.session);
      applySessionAnchor(res.session);
    } catch (err) {
      Alert.alert('Lỗi', err?.message || 'Không thể tạm dừng.');
    } finally {
      setBusyAction(false);
    }
  }

  async function handleResume() {
    if (!activeSession) return;
    setBusyAction(true);
    try {
      const res = await mobileApi.resumeFishingSession(activeSession.id);
      setActiveSession(res.session);
      applySessionAnchor(res.session);
    } catch (err) {
      Alert.alert('Lỗi', err?.message || 'Không thể tiếp tục.');
    } finally {
      setBusyAction(false);
    }
  }

  async function handleReset() {
    if (!activeSession) return;
    setBusyAction(true);
    try {
      await mobileApi.resetFishingSession(activeSession.id);
      setActiveSession(null);
      applySessionAnchor(null);
      await loadState({ silent: true });
    } catch (err) {
      Alert.alert('Lỗi', err?.message || 'Không thể đặt lại phiên.');
    } finally {
      setBusyAction(false);
    }
  }

  async function handleClearHistory() {
    if (busyAction || recentSessions.length === 0) return;
    setBusyAction(true);
    try {
      await mobileApi.clearFishingHistory();
      setRecentSessions([]);
    } catch (err) {
      Alert.alert('Lỗi', err?.message || 'Không thể xóa lịch sử.');
    } finally {
      setBusyAction(false);
    }
  }

  async function handleGenderSwitch(gender) {
    if (busyAction || profile?.characterGender === gender) return;
    setBusyAction(true);
    try {
      const res = await mobileApi.updateFishingProfile({ characterGender: gender });
      if (res.profile) {
        setProfile(res.profile);
        onProfileSync?.(res.profile);
      }
    } catch (err) {
      Alert.alert('Lỗi', err?.message || 'Không thể đổi nhân vật.');
    } finally {
      setBusyAction(false);
    }
  }

  async function handleBuyItem(itemId) {
    setBusyAction(true);
    try {
      const res = await mobileApi.buyFishingItem(itemId);
      if (res.profile) {
        setProfile(res.profile);
        onProfileSync?.(res.profile);
      }
      if (res.ledger) setLedger(res.ledger);
      Alert.alert('Mua thành công', `Đã trang bị ${res.purchasedItem?.name || 'vật phẩm mới'}!`);
    } catch (err) {
      Alert.alert('Không thể mua', err?.message || 'Giao dịch thất bại.');
    } finally {
      setBusyAction(false);
    }
  }

  async function handleEquipItem(itemId) {
    setBusyAction(true);
    try {
      const res = await mobileApi.equipFishingItem(itemId);
      if (res.profile) {
        setProfile(res.profile);
        onProfileSync?.(res.profile);
      }
    } catch (err) {
      Alert.alert('Lỗi', err?.message || 'Không thể trang bị.');
    } finally {
      setBusyAction(false);
    }
  }

  const gender = profile?.characterGender || 'female';
  const equipped = profile?.equippedItems || {};
  const zoneId = equipped.zone || 'zone_riverbank';
  const zoneInfo = ZONE_META[zoneId] || ZONE_META.zone_riverbank;
  const sceneHeight = Math.round((sceneWidth * 9) / 16);

  const isRunning = activeSession?.status === 'running';
  const isPaused = activeSession?.status === 'paused';
  const isInterrupted = Boolean(activeSession?.isInterrupted);
  const durationSeconds = activeSession?.durationSeconds || customTotalMinutes * 60 || 60;
  const shownSeconds = activeSession ? displayRemaining : customTotalMinutes * 60;
  const pct = activeSession
    ? Math.min(100, Math.max(0, Math.round(((durationSeconds - shownSeconds) / durationSeconds) * 100)))
    : 0;
  const currentMinute = activeSession
    ? Math.max(1, Math.floor((durationSeconds - shownSeconds) / 60) + 1)
    : 1;
  const readyToComplete = Boolean(activeSession && shownSeconds <= 0);
  const tempCatches = activeSession?.tempCatches || [];

  const dropRates = useMemo(
    () => computeClientDropRates(currentMinute, profile?.level || 1, profile, catalog?.shop || []),
    [currentMinute, profile, catalog?.shop]
  );
  const hasGearBuff = dropRates.fishRateBonus > 0 || dropRates.rareItemBonus > 0 || dropRates.tierBoost > 0;

  const shopItems = useMemo(() => {
    const all = catalog?.shop || [];
    if (shopCategory === 'all') return all;
    return all.filter((i) => i.category === shopCategory);
  }, [catalog?.shop, shopCategory]);

  const collectionEntries = collection?.entries || [];
  const fishEntries = useMemo(
    () => collectionEntries.filter((e) => e.category === 'fish' && e.key.startsWith('fish_lv')),
    [collectionEntries]
  );
  const itemEntries = useMemo(
    () => collectionEntries.filter((e) => !e.key.startsWith('fish_lv')),
    [collectionEntries]
  );

  const bobTranslateY = bobAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -3.5]
  });

  if (loading && !profile) {
    return (
      <View style={styles.centerBox}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.mutedText, { marginTop: 10 }]}>
          Đang đồng bộ Focus Fishing từ tài khoản DanDan...
        </Text>
      </View>
    );
  }

  if (error && !profile) {
    return (
      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingBottom: 28 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadState(); }} />}
      >
        <View style={styles.card}>
          <Text style={[styles.cardTitle, { color: COLORS.rose }]}>Không kết nối được Focus Fishing</Text>
          <Text style={[styles.mutedText, { marginBottom: 12 }]}>
            {isOffline
              ? 'Focus Fishing sử dụng xác thực phía máy chủ (chống gian lận FP & chuỗi ngày), cần kết nối tới Server DanDan đang đăng nhập.'
              : error}
          </Text>
          <TouchableOpacity style={styles.primaryBtn} onPress={() => loadState()}>
            <Text style={styles.primaryBtnText}>Thử đồng bộ lại</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  }

  const charAnimState = walkPoseActive
    ? 'walk'
    : recentCatch
      ? 'catch'
      : isRunning
        ? 'wait'
        : 'idle';
  const charX = Math.round(sceneWidth * zoneInfo.spot.leftPct) - 28;
  const charY = Math.round(sceneHeight * zoneInfo.spot.topPct) - 42;

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingBottom: 28 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadState({ silent: true });
            }}
            tintColor={colors.primary}
          />
        }
      >
        {/* Top Identity & Progress Strip */}
        <View style={styles.card}>
          <View style={styles.topRow}>
            <View style={styles.avatarRow}>
              <View style={styles.avatarBox}>
                <ChibiCharacterSprite gender={gender} state={charAnimState} size={38} />
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <Text style={styles.brandTitle}>Focus Fishing</Text>
                  <View style={[styles.pill, { backgroundColor: colors.primarySoft, borderColor: colors.violetBorder }]}>
                    <Text style={[styles.pillText, { color: colors.primary }]}>Cấp {profile?.level || 1}/12</Text>
                  </View>
                </View>
                <Text style={styles.mutedText} numberOfLines={1}>
                  {profile?.levelName || 'Cá bảy màu / Cá lòng tong'} · {profile?.completedSessions || 0} phiên
                </Text>
              </View>
            </View>

            <View style={styles.genderSwitch}>
              <TouchableOpacity
                style={[styles.genderBtn, gender === 'female' && styles.genderBtnActive]}
                onPress={() => handleGenderSwitch('female')}
                disabled={busyAction}
              >
                <Text style={[styles.genderBtnText, gender === 'female' && styles.genderBtnTextActive]}>Nữ</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.genderBtn, gender === 'male' && styles.genderBtnActive]}
                onPress={() => handleGenderSwitch('male')}
                disabled={busyAction}
              >
                <Text style={[styles.genderBtnText, gender === 'male' && styles.genderBtnTextActive]}>Nam</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.actionChipsRow}>
            <View style={[styles.metricChip, profile?.streakCheckedToday && styles.metricChipWarm]}>
              <Text style={styles.metricChipText}>Chuỗi: {profile?.dailyStreak ?? 0} ngày</Text>
            </View>
            <View style={styles.metricChip}>
              <Text style={[styles.metricChipText, { fontFamily: MONO_FONT }]}>{profile?.fpBalance ?? 0} FP</Text>
            </View>
            <TouchableOpacity style={styles.secondarySmallBtn} onPress={() => setCollectionOpen(true)}>
              <Text style={styles.secondarySmallBtnText}>Bộ sưu tập ({collection?.completionPercent ?? 0}%)</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.primarySmallBtn, { backgroundColor: COLORS.obsidian }]}
              onPress={() => setShopOpen(true)}
            >
              <Text style={styles.primarySmallBtnText}>Cửa hàng</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Isometric Pixel Art Scene (16:9 Native) */}
        <View style={[styles.card, { padding: 10 }]}>
          <View
            style={[styles.sceneFrame, { height: sceneHeight }]}
            onLayout={(e) => {
              const w = e.nativeEvent.layout.width;
              if (w > 100 && Math.abs(w - sceneWidth) > 4) setSceneWidth(w);
            }}
          >
            <Image source={ZONE_IMAGES[zoneId] || ZONE_IMAGES.zone_riverbank} style={styles.sceneBg} resizeMode="cover" />

            {/* Zone Badge */}
            <View style={styles.zoneBadge}>
              <View style={[styles.zoneDot, { backgroundColor: zoneInfo.sea ? '#0284c7' : '#16a34a' }]} />
              <Text style={styles.zoneBadgeText} numberOfLines={1}>
                {zoneInfo.name} · {zoneInfo.habitat}
              </Text>
            </View>

            {/* Status Pill */}
            <View
              style={[
                styles.stateBadge,
                recentCatch
                  ? { backgroundColor: 'rgba(21, 128, 61, 0.92)' }
                  : isPaused
                    ? { backgroundColor: 'rgba(180, 83, 9, 0.92)' }
                    : null
              ]}
            >
              <Text style={styles.stateBadgeText}>
                {!activeSession
                  ? 'Sẵn sàng thả câu'
                  : recentCatch
                    ? 'Vừa câu được!'
                    : isInterrupted
                      ? 'Đã gián đoạn'
                      : isPaused
                        ? 'Đang tạm dừng'
                        : 'Đang thả câu'}
              </Text>
            </View>

            {/* Equipped Decor next to angler */}
            {equipped.decor && equipped.decor !== 'decor_none' ? (
              <View style={{ position: 'absolute', left: Math.max(8, charX + 42), top: Math.max(24, charY + 14) }}>
                <NativePixelSprite spriteKey={equipped.decor} size={24} />
              </View>
            ) : null}

            {/* Equipped Chair */}
            {equipped.chair ? (
              <View style={{ position: 'absolute', left: charX + 2, top: charY + 12 }}>
                <NativePixelSprite spriteKey={equipped.chair} size={28} />
              </View>
            ) : null}

            {/* 2D Chibi Anime Angler + Bobbing Fishing Float */}
            <Animated.View
              style={{
                position: 'absolute',
                left: charX,
                top: charY,
                transform: [{ translateY: isRunning ? bobTranslateY : 0 }]
              }}
            >
              <ChibiCharacterSprite
                gender={gender}
                state={charAnimState}
                size={60}
                flipX={zoneInfo.lineTarget.dx < 0}
              />
            </Animated.View>

            {isRunning && (
              <Animated.View
                style={[
                  styles.bobberWrap,
                  {
                    left: charX + (zoneInfo.lineTarget.dx < 0 ? -36 : 44),
                    top: charY + 26,
                    transform: [{ translateY: bobTranslateY }]
                  }
                ]}
              >
                <View style={styles.bobberRipple} />
                <View style={styles.bobberFloat} />
              </Animated.View>
            )}

            {/* Catch Toast */}
            {recentCatch && (
              <View style={styles.catchToast}>
                <NativePixelSprite spriteKey={recentCatch.itemKey} size={24} />
                <View style={{ flexShrink: 1 }}>
                  <Text style={styles.catchToastLabel}>Vừa câu được</Text>
                  <Text style={styles.catchToastName} numberOfLines={1}>
                    {recentCatch.itemName}
                  </Text>
                </View>
              </View>
            )}
          </View>
        </View>

        {/* Position 2: Custom Focus Timer Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>
              {activeSession ? activeSession.label || 'Phiên tập trung' : 'Thiết lập thời gian tập trung'}
            </Text>
            <View
              style={[
                styles.pill,
                {
                  backgroundColor: isInterrupted
                    ? COLORS.roseSoft
                    : isRunning
                      ? colors.primarySoft
                      : COLORS.bgElevated,
                  borderColor: isInterrupted ? 'rgba(190, 18, 60, 0.24)' : colors.violetBorder
                }
              ]}
            >
              <Text
                style={[
                  styles.pillText,
                  {
                    fontFamily: MONO_FONT,
                    color: isInterrupted ? COLORS.rose : isRunning ? colors.primary : COLORS.muted
                  }
                ]}
              >
                {!activeSession
                  ? `+${estimatedFp} FP dự kiến`
                  : isInterrupted
                    ? 'Gián đoạn (0 FP)'
                    : `Hợp lệ · +${Math.max(2, Math.round(durationSeconds / 60) * 2)} FP`}
              </Text>
            </View>
          </View>

          {isInterrupted && activeSession && (
            <View style={styles.warningAlert}>
              <Text style={styles.warningAlertText}>
                Phiên từng bị tạm dừng khi bạn thoát ứng dụng nên không đủ điều kiện nhận thưởng (+0 FP). Bấm Tiếp tục hoặc Đặt lại để mở phiên mới.
              </Text>
            </View>
          )}

          {/* Countdown Box */}
          <View style={[styles.countdownBox, { backgroundColor: colors.bgSoft }]}>
            <Text style={styles.countdownDigits}>{formatClock(shownSeconds)}</Text>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${pct}%`, backgroundColor: COLORS.obsidian }]} />
            </View>
            <Text style={styles.mutedText}>
              {!activeSession
                ? `Thời lượng đã chọn: ${customTotalMinutes} phút`
                : `Phút thứ ${currentMinute} · ${pct}% · Đã câu ${tempCatches.length} lần`}
            </Text>
          </View>

          {/* Config controls when idle */}
          {!activeSession && (
            <View style={{ marginTop: 12, gap: 10 }}>
              <View style={styles.durationRow}>
                <View style={styles.durationInputBox}>
                  <TextInput
                    style={styles.durationInput}
                    keyboardType="number-pad"
                    maxLength={1}
                    value={hoursText}
                    onChangeText={(t) => setHoursText(t.replace(/[^\d]/g, ''))}
                    onBlur={() => setHoursText(String(Math.min(6, Math.max(0, Number.parseInt(hoursText || '0', 10) || 0))))}
                  />
                  <Text style={styles.durationUnit}>GIỜ</Text>
                </View>
                <Text style={styles.durationColon}>:</Text>
                <View style={styles.durationInputBox}>
                  <TextInput
                    style={styles.durationInput}
                    keyboardType="number-pad"
                    maxLength={2}
                    value={minutesText}
                    onChangeText={(t) => setMinutesText(t.replace(/[^\d]/g, ''))}
                    onBlur={() => {
                      const clampedM = Math.min(59, Math.max(0, Number.parseInt(minutesText || '0', 10) || 0));
                      setMinutesText(String(clampedM));
                    }}
                  />
                  <Text style={styles.durationUnit}>PHÚT</Text>
                </View>
              </View>

              <View style={styles.presetsRow}>
                {DURATION_PRESETS.map((p) => {
                  const selected = parsedHours === p.h && parsedMinutes === p.m;
                  return (
                    <TouchableOpacity
                      key={p.label}
                      style={[
                        styles.presetPill,
                        selected && { backgroundColor: COLORS.obsidian, borderColor: COLORS.obsidian }
                      ]}
                      onPress={() => {
                        setHoursText(String(p.h));
                        setMinutesText(String(p.m));
                      }}
                    >
                      <Text style={[styles.presetText, selected && { color: '#FFFFFF' }]}>{p.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TextInput
                style={styles.labelInput}
                placeholder="Mục tiêu phiên này (vd: Học từ vựng, Đọc sách)"
                placeholderTextColor={COLORS.placeholder}
                value={label}
                onChangeText={setLabel}
                maxLength={80}
              />

              <TouchableOpacity
                style={[styles.primaryBtn, (!isValidCustomDuration || busyAction) && { opacity: 0.5 }]}
                disabled={!isValidCustomDuration || busyAction}
                onPress={handleStartSession}
              >
                <Text style={styles.primaryBtnText}>
                  {isValidCustomDuration ? `Bắt đầu tập trung (${customTotalMinutes} phút)` : 'Chọn tối thiểu 1 phút'}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Active controls */}
          {activeSession && (
            <View style={styles.activeBtnsRow}>
              {readyToComplete ? (
                <TouchableOpacity
                  style={[styles.primaryBtn, { flex: 1 }]}
                  disabled={busyAction}
                  onPress={() => completeSession(activeSession.id)}
                >
                  <Text style={styles.primaryBtnText}>Hoàn thành &amp; Nhận thưởng</Text>
                </TouchableOpacity>
              ) : isRunning ? (
                <TouchableOpacity
                  style={[styles.secondaryBtn, { flex: 1 }]}
                  disabled={busyAction}
                  onPress={handlePause}
                >
                  <Text style={styles.secondaryBtnText}>Tạm dừng</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={[styles.primaryBtn, { flex: 1 }]}
                  disabled={busyAction}
                  onPress={handleResume}
                >
                  <Text style={styles.primaryBtnText}>Tiếp tục</Text>
                </TouchableOpacity>
              )}

              {!readyToComplete && (
                <TouchableOpacity style={styles.dangerBtn} disabled={busyAction} onPress={handleReset}>
                  <Text style={styles.dangerBtnText}>Đặt lại</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>

        {/* Position 1 (Top in desktop right col): Today's Session History */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Lịch sử phiên hôm nay</Text>
              <Text style={styles.mutedSmall}>Tự làm mới khi qua ngày mới (00:00)</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={[styles.pill, { backgroundColor: COLORS.bgElevated }]}>
                <Text style={[styles.pillText, { fontFamily: MONO_FONT }]}>{recentSessions.length}</Text>
              </View>
              {recentSessions.length > 0 && (
                <TouchableOpacity style={styles.dangerSmallBtn} disabled={busyAction} onPress={handleClearHistory}>
                  <Text style={styles.dangerSmallBtnText}>Xóa lịch sử</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          {recentSessions.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={{ fontWeight: '600', color: COLORS.text, fontSize: 13.5 }}>Chưa có phiên nào hôm nay</Text>
              <Text style={styles.mutedSmall}>Chọn giờ:phút và bắt đầu tập trung để tích lũy FP &amp; câu cá.</Text>
            </View>
          ) : (
            <View style={{ gap: 8 }}>
              {recentSessions.slice(0, 8).map((s) => (
                <View key={s.id} style={styles.historyRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.historyLabel} numberOfLines={1}>
                      {s.label}
                    </Text>
                    <Text style={styles.mutedSmall}>
                      {Math.round((s.durationSeconds || 60) / 60)} phút ·{' '}
                      {s.status === 'cancelled' ? 'Đã đặt lại' : s.isInterrupted ? 'Đã gián đoạn' : 'Hợp lệ'}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.pill,
                      { backgroundColor: s.fpAwarded > 0 ? COLORS.mintSoft : COLORS.bgElevated }
                    ]}
                  >
                    <Text
                      style={[
                        styles.pillText,
                        { fontFamily: MONO_FONT, color: s.fpAwarded > 0 ? COLORS.mint : COLORS.muted }
                      ]}
                    >
                      {s.fpAwarded > 0 ? `+${s.fpAwarded} FP` : '0 FP'}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Live Drop Rates & Gear Bonus Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Tỉ lệ câu theo phút (Phút {dropRates.minute})</Text>
            <View style={[styles.pill, { backgroundColor: COLORS.mintSoft }]}>
              <Text style={[styles.pillText, { fontFamily: MONO_FONT, color: COLORS.mint }]}>
                Cá: {dropRates.fishRate}%
              </Text>
            </View>
          </View>

          <View style={styles.ratesWrap}>
            {[
              { key: 'small_fish', name: 'Cá ngẫu nhiên', val: dropRates.fishRate },
              { key: 'seaweed', name: 'Rong', val: dropRates.seaweedRate },
              { key: 'torn_boot', name: 'Ủng', val: dropRates.bootRate },
              { key: 'ripped_shirt', name: 'Áo', val: dropRates.shirtRate },
              { key: 'gold_necklace', name: 'Vàng', val: dropRates.goldRate }
            ].map((item) => (
              <View key={item.key} style={styles.rateChip}>
                <NativePixelSprite spriteKey={item.key} size={16} />
                <Text style={styles.rateChipText}>{item.name}</Text>
                <Text style={[styles.rateChipVal, { fontFamily: MONO_FONT }]}>{item.val}%</Text>
              </View>
            ))}
          </View>

          <Text style={[styles.mutedSmall, { marginTop: 8, lineHeight: 17 }]}>
            Mỗi phút chỉ câu được 1 món ngẫu nhiên (chỉ ra 1 loài cá hoặc 1 vật phẩm).{' '}
            {hasGearBuff
              ? `Trang bị ${dropRates.rodName} + ${dropRates.chairName} đang cộng +${dropRates.fishRateBonus}% cá, +${dropRates.rareItemBonus}% vàng, +${dropRates.tierBoost} bậc cá hiếm (ưu tiên cá hiếm: ~${dropRates.highTierSharePercent}%).`
              : `Mua cần câu & ghế câu ở Cửa hàng hoặc ngồi lâu hơn để tăng tỉ lệ ra cá & đồ hiếm (~${dropRates.highTierSharePercent}%).`}
          </Text>

          {tempCatches.length > 0 && (
            <View style={{ marginTop: 10 }}>
              <Text style={[styles.mutedSmall, { fontWeight: '700', marginBottom: 6 }]}>
                Vừa câu trong phiên ({tempCatches.length})
              </Text>
              <View style={styles.ratesWrap}>
                {[...tempCatches].reverse().slice(0, 6).map((c, idx) => (
                  <View key={`${c.minute}-${idx}`} style={styles.rateChip}>
                    <NativePixelSprite spriteKey={c.itemKey} size={16} />
                    <Text style={styles.rateChipText}>
                      P{c.minute}: {c.itemName}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Completion Result Modal */}
      <Modal visible={Boolean(completionResult)} transparent animationType="fade" onRequestClose={() => setCompletionResult(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.cardHeader}>
              <Text style={styles.modalTitle}>
                {completionResult?.interrupted
                  ? 'Phiên hoàn thành (Gián đoạn)'
                  : `Hoàn thành ${completionResult?.focusMinutesAdded || 0} phút!`}
              </Text>
              <TouchableOpacity style={styles.closeBtn} onPress={() => setCompletionResult(null)}>
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.kpiRow}>
              <View style={styles.kpiTile}>
                <Text style={styles.mutedSmall}>Thời gian</Text>
                <Text style={styles.kpiVal}>+{completionResult?.focusMinutesAdded || 0}p</Text>
              </View>
              <View style={styles.kpiTile}>
                <Text style={styles.mutedSmall}>Nhận FP</Text>
                <Text style={[styles.kpiVal, { color: COLORS.mint }]}>+{completionResult?.fpAwarded || 0}</Text>
              </View>
              <View style={styles.kpiTile}>
                <Text style={styles.mutedSmall}>Chuỗi ngày</Text>
                <Text style={styles.kpiVal}>{profile?.dailyStreak || 0}</Text>
              </View>
            </View>

            <Text style={[styles.cardTitle, { marginTop: 12, marginBottom: 8 }]}>
              Kết quả câu được ({completionResult?.catches?.length || 0})
            </Text>
            <ScrollView style={{ maxHeight: 220 }}>
              {(completionResult?.catches || []).length === 0 ? (
                <Text style={styles.mutedText}>Không có vật phẩm nào được lưu từ phiên này.</Text>
              ) : (
                <View style={{ gap: 8 }}>
                  {(completionResult?.catches || []).map((c, idx) => {
                    const rMeta = RARITY_LABELS[c.rarity] || RARITY_LABELS.common;
                    return (
                      <View key={`${c.itemKey}-${idx}`} style={styles.historyRow}>
                        <NativePixelSprite spriteKey={c.itemKey} size={28} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.historyLabel}>{c.itemName}</Text>
                          <Text style={[styles.mutedSmall, { color: rMeta.fg }]}>{rMeta.text}</Text>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </ScrollView>

            <TouchableOpacity style={[styles.primaryBtn, { marginTop: 14 }]} onPress={() => setCompletionResult(null)}>
              <Text style={styles.primaryBtnText}>Xong</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Shop Modal */}
      <Modal visible={shopOpen} transparent animationType="slide" onRequestClose={() => setShopOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxHeight: '88%' }]}>
            <View style={styles.cardHeader}>
              <View>
                <Text style={styles.modalTitle}>Cửa hàng Focus Fishing</Text>
                <Text style={styles.mutedSmall}>Số dư: {profile?.fpBalance ?? 0} FP · Cấp {profile?.level || 1}</Text>
              </View>
              <TouchableOpacity style={styles.closeBtn} onPress={() => setShopOpen(false)}>
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ maxHeight: 42, marginBottom: 10 }}>
              <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                {SHOP_CATEGORIES.map((cat) => {
                  const active = shopCategory === cat.id;
                  return (
                    <TouchableOpacity
                      key={cat.id}
                      style={[styles.presetPill, active && { backgroundColor: COLORS.obsidian, borderColor: COLORS.obsidian }]}
                      onPress={() => setShopCategory(cat.id)}
                    >
                      <Text style={[styles.presetText, active && { color: '#FFFFFF' }]}>{cat.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={{ gap: 10, paddingBottom: 8 }}>
                {shopItems.map((item) => {
                  const ownedSet = new Set(profile?.ownedItemIds || []);
                  const isOwned = ownedSet.has(item.id);
                  const isEquipped = equipped[item.category] === item.id;
                  const levelLocked = item.minLevel && (profile?.level ?? 1) < item.minLevel && !isOwned;
                  const canAfford = (profile?.fpBalance ?? 0) >= item.price;

                  return (
                    <View
                      key={item.id}
                      style={[
                        styles.shopItemCard,
                        isEquipped && { borderColor: colors.primary, backgroundColor: colors.bgSoft }
                      ]}
                    >
                      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                        <View style={styles.spriteBox}>
                          <NativePixelSprite spriteKey={item.id} size={36} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.historyLabel}>{item.name}</Text>
                          <Text style={styles.mutedSmall}>{item.description}</Text>
                          {item.bonus && (item.bonus.fishRateBonus > 0 || item.bonus.rareItemBonus > 0 || item.bonus.tierBoost > 0) && (
                            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
                              {item.bonus.fishRateBonus > 0 && (
                                <View style={[styles.pill, { backgroundColor: COLORS.mintSoft }]}>
                                  <Text style={[styles.pillText, { color: COLORS.mint, fontSize: 10 }]}>
                                    +{item.bonus.fishRateBonus}% cá
                                  </Text>
                                </View>
                              )}
                              {item.bonus.rareItemBonus > 0 && (
                                <View style={[styles.pill, { backgroundColor: COLORS.skySoft }]}>
                                  <Text style={[styles.pillText, { color: COLORS.sky, fontSize: 10 }]}>
                                    +{item.bonus.rareItemBonus}% đồ hiếm
                                  </Text>
                                </View>
                              )}
                              {item.bonus.tierBoost > 0 && (
                                <View style={[styles.pill, { backgroundColor: colors.primarySoft }]}>
                                  <Text style={[styles.pillText, { color: colors.primary, fontSize: 10 }]}>
                                    +{item.bonus.tierBoost} bậc cá hiếm
                                  </Text>
                                </View>
                              )}
                            </View>
                          )}
                        </View>
                      </View>

                      <View style={styles.shopItemFoot}>
                        <Text style={[styles.mutedSmall, { fontFamily: MONO_FONT, fontWeight: '700' }]}>
                          {isOwned ? (isEquipped ? 'Đang trang bị' : 'Đã sở hữu') : `${item.price} FP`}
                        </Text>
                        {isEquipped ? (
                          <View style={[styles.pill, { backgroundColor: colors.primarySoft }]}>
                            <Text style={[styles.pillText, { color: colors.primary }]}>Đang dùng</Text>
                          </View>
                        ) : isOwned ? (
                          <TouchableOpacity
                            style={styles.secondarySmallBtn}
                            disabled={busyAction}
                            onPress={() => handleEquipItem(item.id)}
                          >
                            <Text style={styles.secondarySmallBtnText}>Trang bị</Text>
                          </TouchableOpacity>
                        ) : levelLocked ? (
                          <View style={[styles.pill, { backgroundColor: COLORS.bgElevated }]}>
                            <Text style={styles.pillText}>Mở ở Cấp {item.minLevel}</Text>
                          </View>
                        ) : (
                          <TouchableOpacity
                            style={[styles.primarySmallBtn, !canAfford && { opacity: 0.45 }]}
                            disabled={busyAction || !canAfford}
                            onPress={() => handleBuyItem(item.id)}
                          >
                            <Text style={styles.primarySmallBtnText}>
                              {canAfford ? `Mua (${item.price} FP)` : `Thiếu ${item.price - (profile?.fpBalance ?? 0)} FP`}
                            </Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Collection Modal */}
      <Modal visible={collectionOpen} transparent animationType="slide" onRequestClose={() => setCollectionOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxHeight: '88%' }]}>
            <View style={styles.cardHeader}>
              <View>
                <Text style={styles.modalTitle}>Bộ sưu tập &amp; Thành tích</Text>
                <Text style={styles.mutedSmall}>
                  {collection?.discoveredCount || 0}/{collection?.totalCount || 16} mục ({collection?.completionPercent ?? 0}%)
                </Text>
              </View>
              <TouchableOpacity style={styles.closeBtn} onPress={() => setCollectionOpen(false)}>
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
              {[
                { id: 'fish', label: `Cá (${fishEntries.filter((e) => e.collected).length}/${fishEntries.length})` },
                { id: 'items', label: `Đồ (${itemEntries.filter((e) => e.collected).length}/${itemEntries.length})` },
                { id: 'ledger', label: `Lịch sử FP (${ledger.length})` }
              ].map((t) => {
                const active = collectionTab === t.id;
                return (
                  <TouchableOpacity
                    key={t.id}
                    style={[styles.presetPill, active && { backgroundColor: COLORS.obsidian, borderColor: COLORS.obsidian }]}
                    onPress={() => setCollectionTab(t.id)}
                  >
                    <Text style={[styles.presetText, active && { color: '#FFFFFF' }]}>{t.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {collectionTab === 'ledger' ? (
                <View style={{ gap: 8 }}>
                  {ledger.length === 0 ? (
                    <Text style={styles.mutedText}>Chưa có giao dịch FP nào.</Text>
                  ) : (
                    ledger.map((l) => (
                      <View key={l.id} style={styles.historyRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.historyLabel}>{l.description}</Text>
                          <Text style={styles.mutedSmall}>Số dư sau: {l.balanceAfter} FP</Text>
                        </View>
                        <Text
                          style={{
                            fontFamily: MONO_FONT,
                            fontWeight: '700',
                            color: l.delta >= 0 ? COLORS.mint : COLORS.rose
                          }}
                        >
                          {l.delta >= 0 ? `+${l.delta}` : l.delta} FP
                        </Text>
                      </View>
                    ))
                  )}
                </View>
              ) : (
                <View style={{ gap: 8 }}>
                  {(collectionTab === 'fish' ? fishEntries : itemEntries).map((entry) => {
                    const rMeta = RARITY_LABELS[entry.rarity] || RARITY_LABELS.common;
                    return (
                      <View
                        key={entry.key}
                        style={[styles.historyRow, !entry.collected && { opacity: 0.58 }]}
                      >
                        <NativePixelSprite spriteKey={entry.key} size={30} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.historyLabel}>{entry.name}</Text>
                          <Text style={styles.mutedSmall} numberOfLines={2}>
                            {entry.description}
                          </Text>
                        </View>
                        <View style={[styles.pill, { backgroundColor: rMeta.bg }]}>
                          <Text style={[styles.pillText, { color: rMeta.fg, fontSize: 10.5 }]}>
                            {entry.collected ? `×${entry.count}` : 'Chưa có'}
                          </Text>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 14, paddingTop: 12 },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { ...GLASS_CARD },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 10
  },
  cardTitle: { color: COLORS.text, fontSize: 15, fontWeight: '700', flexShrink: 1 },
  brandTitle: { color: COLORS.text, fontSize: 16, fontWeight: '800' },
  mutedText: { color: COLORS.muted, fontSize: 12.5, lineHeight: 18 },
  mutedSmall: { color: COLORS.muted, fontSize: 11.5 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  avatarRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  avatarBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.bgSoft,
    borderWidth: 1,
    borderColor: COLORS.subtleBorder,
    alignItems: 'center',
    justifyContent: 'center'
  },
  genderSwitch: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: 999,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.glassBorder
  },
  genderBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  genderBtnActive: { backgroundColor: '#FFFFFF' },
  genderBtnText: { fontSize: 12, fontWeight: '600', color: COLORS.muted },
  genderBtnTextActive: { color: COLORS.text, fontWeight: '700' },
  actionChipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12, alignItems: 'center' },
  metricChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.subtleBorder
  },
  metricChipWarm: { backgroundColor: COLORS.amberSoft, borderColor: 'rgba(217, 119, 6, 0.25)' },
  metricChipText: { fontSize: 12, fontWeight: '700', color: COLORS.text },
  pill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'transparent'
  },
  pillText: { fontSize: 11, fontWeight: '700', color: COLORS.text },
  sceneFrame: {
    width: '100%',
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#1e293b',
    position: 'relative',
    borderWidth: 1,
    borderColor: COLORS.subtleBorder
  },
  sceneBg: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  zoneBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    maxWidth: '58%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.90)'
  },
  zoneDot: { width: 7, height: 7, borderRadius: 4 },
  zoneBadgeText: { fontSize: 11, fontWeight: '700', color: '#111315' },
  stateBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(20, 22, 25, 0.82)'
  },
  stateBadgeText: { fontSize: 11, fontWeight: '700', color: '#FFFFFF' },
  bobberWrap: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  bobberRipple: {
    position: 'absolute',
    width: 18,
    height: 9,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.72)'
  },
  bobberFloat: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#ef4444',
    borderWidth: 1,
    borderColor: '#ffffff'
  },
  catchToast: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    maxWidth: '72%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderWidth: 1,
    borderColor: COLORS.subtleBorder
  },
  catchToastLabel: { fontSize: 9.5, fontWeight: '700', color: COLORS.muted, textTransform: 'uppercase' },
  catchToastName: { fontSize: 12, fontWeight: '700', color: COLORS.text },
  countdownBox: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    alignItems: 'center',
    gap: 8
  },
  countdownDigits: {
    fontFamily: MONO_FONT,
    fontSize: 40,
    fontWeight: '800',
    color: COLORS.text,
    letterSpacing: -1
  },
  progressTrack: {
    width: '100%',
    height: 7,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden'
  },
  progressFill: { height: '100%', borderRadius: 999 },
  warningAlert: {
    backgroundColor: COLORS.amberSoft,
    borderWidth: 1,
    borderColor: 'rgba(217, 119, 6, 0.28)',
    borderRadius: 12,
    padding: 10,
    marginBottom: 10
  },
  warningAlertText: { fontSize: 12, color: COLORS.amber, lineHeight: 17 },
  durationRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  durationInputBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.glassInput,
    borderWidth: 1,
    borderColor: COLORS.subtleBorder,
    borderRadius: 12,
    paddingHorizontal: 12
  },
  durationInput: {
    flex: 1,
    fontFamily: MONO_FONT,
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.text,
    paddingVertical: 8,
    textAlign: 'center'
  },
  durationUnit: { fontSize: 10.5, fontWeight: '700', color: COLORS.muted },
  durationColon: { fontFamily: MONO_FONT, fontSize: 20, fontWeight: '800', color: COLORS.muted },
  presetsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  presetPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.subtleBorder
  },
  presetText: { fontSize: 12, fontWeight: '700', color: COLORS.text },
  labelInput: { ...GLASS_INPUT, fontSize: 13.5, paddingVertical: 9 },
  primaryBtn: {
    backgroundColor: COLORS.obsidian,
    minHeight: 46,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700', fontFamily: APP_FONT },
  primarySmallBtn: {
    backgroundColor: COLORS.obsidian,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999
  },
  primarySmallBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  secondaryBtn: {
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.subtleBorder,
    minHeight: 46,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16
  },
  secondaryBtnText: { color: COLORS.text, fontSize: 14, fontWeight: '700' },
  secondarySmallBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.subtleBorder,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999
  },
  secondarySmallBtnText: { color: COLORS.text, fontSize: 12, fontWeight: '600' },
  dangerBtn: {
    backgroundColor: COLORS.roseSoft,
    borderWidth: 1,
    borderColor: 'rgba(190, 18, 60, 0.24)',
    minHeight: 46,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16
  },
  dangerBtnText: { color: COLORS.rose, fontSize: 13.5, fontWeight: '700' },
  dangerSmallBtn: {
    backgroundColor: COLORS.roseSoft,
    borderWidth: 1,
    borderColor: 'rgba(190, 18, 60, 0.24)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999
  },
  dangerSmallBtnText: { color: COLORS.rose, fontSize: 11.5, fontWeight: '700' },
  activeBtnsRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  emptyBox: {
    padding: 14,
    borderRadius: 14,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    gap: 4
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 14,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.glassBorder
  },
  historyLabel: { fontSize: 13.5, fontWeight: '700', color: COLORS.text },
  ratesWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  rateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.glassBorder
  },
  rateChipText: { fontSize: 11.5, color: COLORS.text, fontWeight: '500' },
  rateChipVal: { fontSize: 11.5, color: COLORS.text, fontWeight: '700' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(24, 22, 26, 0.45)',
    justifyContent: 'center',
    padding: 16
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.subtleBorder
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: COLORS.text },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.bgElevated,
    alignItems: 'center',
    justifyContent: 'center'
  },
  closeBtnText: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  kpiRow: { flexDirection: 'row', gap: 8 },
  kpiTile: {
    flex: 1,
    padding: 10,
    borderRadius: 14,
    backgroundColor: COLORS.bgElevated,
    alignItems: 'center',
    gap: 3
  },
  shopItemCard: {
    padding: 12,
    borderRadius: 16,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    gap: 10
  },
  spriteBox: {
    width: 48,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    alignItems: 'center',
    justifyContent: 'center'
  },
  shopItemFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8
  }
});
