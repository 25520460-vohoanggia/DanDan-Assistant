import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  AppState,
  Dimensions,
  Easing,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { enqueueOfflineAction, mobileApi, refreshNativeWidget } from '../services/api';
import { APP_FONT, GLASS_CARD, GLASS_INPUT, SHADOW_GLASS, useAppTheme } from '../theme';
import {
  DEFAULT_ENGLISH_WORDS,
  loadEnglishWords,
  parseBulkVocabulary,
  resetEnglishWords,
  saveEnglishWords
} from '../data/englishWords100';

const STANDBY_KEY = 'life_os_ant_standby_enabled';
const FOOD_PREF_KEY = 'life_os_ant_food_type';

const FOOD_OPTIONS = [
  { id: 'mix', name: 'Hỗn hợp', icon: '✨', detail: 'Hạt, đường & muối' },
  { id: 'seed', name: 'Hạt kê', icon: '🌾', detail: 'Năng lượng bền bỉ' },
  { id: 'sugar', name: 'Đường ngọt', icon: '🍬', detail: 'Tỉnh táo làm việc' },
  { id: 'salt', name: 'Hạt muối', icon: '🧂', detail: 'Vững vàng ý chí' }
];

const PRESET_DURATIONS = [
  { label: '5 phút', seconds: 5 * 60 },
  { label: '15 phút', seconds: 15 * 60 },
  { label: '25 phút (Pomodoro)', seconds: 25 * 60 },
  { label: '45 phút', seconds: 45 * 60 },
  { label: '60 phút', seconds: 60 * 60 },
  { label: '90 phút', seconds: 90 * 60 }
];

const ITEM_HEIGHT = 44;
const VISIBLE_ITEMS = 3;

// Drum Wheel Column Component
function DrumWheelColumn({ label, items, selectedValue, onSelect, colors }) {
  const scrollRef = useRef(null);
  const isUserScrolling = useRef(false);

  useEffect(() => {
    const idx = items.indexOf(selectedValue);
    if (idx >= 0 && scrollRef.current && !isUserScrolling.current) {
      scrollRef.current.scrollTo({ y: idx * ITEM_HEIGHT, animated: false });
    }
  }, [selectedValue, items]);

  const handleMomentumEnd = (e) => {
    isUserScrolling.current = false;
    const y = e.nativeEvent.contentOffset.y;
    const idx = Math.max(0, Math.min(items.length - 1, Math.round(y / ITEM_HEIGHT)));
    onSelect(items[idx]);
  };

  return (
    <View style={wheelStyles.column}>
      <Text style={[wheelStyles.colLabel, { color: colors.textSecondary }]}>{label}</Text>
      <View style={wheelStyles.wheelWrapper}>
        <View
          style={[
            wheelStyles.selectionBar,
            { borderColor: colors.primary, backgroundColor: colors.primarySoft }
          ]}
          pointerEvents="none"
        />
        <ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          snapToInterval={ITEM_HEIGHT}
          decelerationRate="fast"
          onScrollBeginDrag={() => {
            isUserScrolling.current = true;
          }}
          onMomentumScrollEnd={handleMomentumEnd}
          contentContainerStyle={{
            paddingVertical: ITEM_HEIGHT
          }}
        >
          {items.map((val) => {
            const isSelected = val === selectedValue;
            return (
              <TouchableOpacity
                key={val}
                activeOpacity={0.7}
                style={wheelStyles.item}
                onPress={() => onSelect(val)}
              >
                <Text
                  style={[
                    wheelStyles.itemText,
                    isSelected
                      ? { color: colors.primary, fontWeight: '800', fontSize: 20 }
                      : { color: colors.textMuted, fontSize: 16 }
                  ]}
                >
                  {String(val).padStart(2, '0')}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
    </View>
  );
}

// Mini Game: Ant Nest Animation Component
function AntNestInteractiveScene({ activeTimer, foodType, colors }) {
  const walkAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(walkAnim, {
          toValue: 1,
          duration: 3200,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true
        }),
        Animated.timing(walkAnim, {
          toValue: 0,
          duration: 2800,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true
        })
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [walkAnim]);

  const targetDate = activeTimer ? new Date(activeTimer.targetTime || Date.now()).getTime() : 0;
  const totalSecs = activeTimer?.durationSeconds || 1500;
  const now = Date.now();
  const remainingSecs = Math.max(0, Math.round((targetDate - now) / 1000));
  const progress = Math.min(1, Math.max(0, 1 - remainingSecs / totalSecs));
  const percent = Math.round(progress * 100);

  // Food calculation: starts with 12 items on stockpile, diminishes as time progresses
  const totalStockpilePieces = 12;
  const piecesMoved = Math.round(progress * totalStockpilePieces);
  const piecesLeft = Math.max(0, totalStockpilePieces - piecesMoved);

  const getFoodIcon = (idx) => {
    if (foodType === 'seed') return '🌾';
    if (foodType === 'sugar') return '🍬';
    if (foodType === 'salt') return '🧂';
    const set = ['🌾', '🍬', '🧂'];
    return set[idx % set.length];
  };

  const translateX = walkAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [18, 195]
  });

  const scaleX = walkAnim.interpolate({
    inputRange: [0, 0.49, 0.5, 1],
    outputRange: [1, 1, -1, -1]
  });

  return (
    <View style={[nestStyles.container, { borderColor: colors.subtleBorder }]}>
      {/* Sky & Surface Area */}
      <View style={nestStyles.skyArea}>
        <View style={nestStyles.sunOrb} />
        <Text style={nestStyles.skyText}>🌾 Kho thức ăn dự trữ</Text>
        <View style={nestStyles.stockpile}>
          {Array.from({ length: totalStockpilePieces }).map((_, i) => (
            <Text
              key={`stock-${i}`}
              style={[
                nestStyles.foodPiece,
                { opacity: i < piecesLeft ? 1 : 0.15 }
              ]}
            >
              {getFoodIcon(i)}
            </Text>
          ))}
        </View>
      </View>

      {/* Surface Grass Ground */}
      <View style={nestStyles.surfaceDivider}>
        <Text style={nestStyles.grassDetail}>🌿 🌱 🌾 🌱 🌿 🌱 🌾</Text>
      </View>

      {/* Underground Ant Tunnel & Nest */}
      <View style={nestStyles.soilArea}>
        <View style={nestStyles.tunnelPath}>
          {/* Animated Ant */}
          <Animated.View
            style={[
              nestStyles.antContainer,
              {
                transform: [{ translateX }, { scaleX }]
              }
            ]}
          >
            <Text style={nestStyles.antSprite}>🐜</Text>
            {/* Food carried by ant when moving towards nest (toValue: 1) */}
            <Animated.Text
              style={[
                nestStyles.carriedFood,
                {
                  opacity: walkAnim.interpolate({
                    inputRange: [0, 0.49, 0.5, 1],
                    outputRange: [1, 1, 0, 0]
                  })
                }
              ]}
            >
              {getFoodIcon(piecesMoved)}
            </Animated.Text>
          </Animated.View>
        </View>

        {/* Underground Chamber (Nest Pantry) */}
        <View style={[nestStyles.undergroundChamber, { borderColor: colors.primary }]}>
          <Text style={nestStyles.chamberTitle}>Tổ kiến ({piecesMoved}/{totalStockpilePieces})</Text>
          <View style={nestStyles.chamberStorage}>
            {Array.from({ length: piecesMoved }).map((_, i) => (
              <Text key={`nest-${i}`} style={nestStyles.nestFoodPiece}>
                {getFoodIcon(i)}
              </Text>
            ))}
          </View>
        </View>
      </View>

      {/* Live Status Bar */}
      <View style={[nestStyles.statusBar, { backgroundColor: colors.glassCard }]}>
        <View style={{ flex: 1 }}>
          <Text style={[nestStyles.statusLabel, { color: colors.textSecondary }]}>
            {activeTimer ? `Đang vận chuyển: ${activeTimer.label}` : 'Sẵn sàng bắt đầu ca mới'}
          </Text>
          <Text style={[nestStyles.statusDetail, { color: colors.textMuted }]}>
            {activeTimer
              ? `Đã gom được ${percent}% lương thực vào tổ (${piecesMoved}/${totalStockpilePieces} kiện)`
              : 'Chọn thời gian và nhấn Bắt đầu để chú kiến thợ lên đường!'}
          </Text>
        </View>
        {activeTimer && (
          <View style={[nestStyles.percentPill, { backgroundColor: colors.primary }]}>
            <Text style={nestStyles.percentText}>{percent}%</Text>
          </View>
        )}
      </View>
    </View>
  );
}

export default function TimersScreen({ timers, onReload, onOfflineUpdate }) {
  const { colors } = useAppTheme();

  // Drum Picker States
  const [selectedHour, setSelectedHour] = useState(0);
  const [selectedMinute, setSelectedMinute] = useState(25);
  const [selectedSecond, setSelectedSecond] = useState(0);
  const [label, setLabel] = useState('Tập trung xây tổ');

  // Preferences & Modals
  const [foodType, setFoodType] = useState('mix');
  const [standbyEnabled, setStandbyEnabled] = useState(true);
  const [showStandbyModal, setShowStandbyModal] = useState(false);
  const [showVocabModal, setShowVocabModal] = useState(false);

  // Vocabulary & Screen Wake
  const [vocabulary, setVocabulary] = useState(DEFAULT_ENGLISH_WORDS);
  const [currentWord, setCurrentWord] = useState(DEFAULT_ENGLISH_WORDS[0]);
  const [vocabSearch, setVocabSearch] = useState('');
  const [newWord, setNewWord] = useState('');
  const [newMeaning, setNewMeaning] = useState('');
  const [newIpa, setNewIpa] = useState('');
  const [newExample, setNewExample] = useState('');
  const [bulkInput, setBulkInput] = useState('');
  const [showBulkInput, setShowBulkInput] = useState(false);

  // Load preferences and vocabulary
  useEffect(() => {
    AsyncStorage.getItem(STANDBY_KEY).then((val) => {
      if (val !== null) setStandbyEnabled(val === 'true');
    });
    AsyncStorage.getItem(FOOD_PREF_KEY).then((val) => {
      if (val) setFoodType(val);
    });
    loadEnglishWords().then((list) => {
      setVocabulary(list);
      if (list.length > 0) {
        const rand = list[Math.floor(Math.random() * list.length)];
        setCurrentWord(rand);
      }
    });
  }, []);

  const toggleStandby = async (val) => {
    setStandbyEnabled(val);
    await AsyncStorage.setItem(STANDBY_KEY, String(val));
  };

  const handleFoodSelect = async (fId) => {
    setFoodType(fId);
    await AsyncStorage.setItem(FOOD_PREF_KEY, fId);
  };

  const runningTimers = useMemo(
    () => timers.filter((t) => t.status === 'running'),
    [timers]
  );
  const activeTimer = runningTimers[0] || null;

  // Pick next random vocabulary word
  const pickNextWord = useCallback(() => {
    if (!vocabulary || vocabulary.length === 0) return;
    const rand = vocabulary[Math.floor(Math.random() * vocabulary.length)];
    setCurrentWord(rand);
  }, [vocabulary]);

  // AppState Listener for Screen Wake (Turn on screen / Resume app)
  // Per requirement: No wakelock. Screen turns off normally to save battery.
  // When user wakes screen (state goes to 'active'), show standby flashcard!
  useEffect(() => {
    const handleAppStateChange = (nextAppState) => {
      if (nextAppState === 'active') {
        if (standbyEnabled && activeTimer) {
          pickNextWord();
          setShowStandbyModal(true);
        }
      }
    };

    const sub = AppState.addEventListener('change', handleAppStateChange);
    return () => sub.remove();
  }, [standbyEnabled, activeTimer, pickNextWord]);

  async function scheduleTimerAlarm(timerLabel, durationSeconds) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: '🎉 Hoàn thành ca tập trung!',
        body: `Chú kiến đã vận chuyển trọn vẹn lương thực về tổ: "${timerLabel}"`
      },
      trigger: { type: 'timeInterval', seconds: durationSeconds }
    }).catch(() => {});
  }

  // Start new Focus Timer
  async function handleStartFocus() {
    const totalSecs = selectedHour * 3600 + selectedMinute * 60 + selectedSecond;
    if (totalSecs < 10) {
      Alert.alert('Thời gian quá ngắn', 'Vui lòng chọn thời gian tập trung ít nhất 10 giây.');
      return;
    }

    const cleanLabel = String(label || 'Tập trung xây tổ').trim();
    const payload = { label: cleanLabel, durationSeconds: totalSecs };

    try {
      await mobileApi.createTimer(payload);
      await scheduleTimerAlarm(cleanLabel, totalSecs);
      await onReload();
      await refreshNativeWidget();
      if (standbyEnabled) {
        pickNextWord();
        setShowStandbyModal(true);
      }
    } catch (err) {
      if (err?.isNetworkError) {
        await enqueueOfflineAction({ type: 'createTimer', payload });
        await scheduleTimerAlarm(cleanLabel, totalSecs);
        const optimistic = {
          id: `offline-timer-${Date.now()}`,
          label: cleanLabel,
          durationSeconds: totalSecs,
          targetTime: new Date(Date.now() + totalSecs * 1000).toISOString(),
          status: 'running'
        };
        if (onOfflineUpdate) {
          await onOfflineUpdate([optimistic, ...timers]);
        }
        Alert.alert(
          'Đã lưu Offline',
          'Ca tập trung đã bắt đầu. Khi có mạng app sẽ tự động đồng bộ lên Cloud.'
        );
        if (standbyEnabled) {
          pickNextWord();
          setShowStandbyModal(true);
        }
        return;
      }
      Alert.alert('Lỗi', err.message);
    }
  }

  // Complete / Stop timer
  async function handleCompleteTimer(id) {
    try {
      await mobileApi.updateTimer(id, { status: 'completed' });
      await onReload();
      await refreshNativeWidget();
      if (showStandbyModal) setShowStandbyModal(false);
    } catch (err) {
      if (err?.isNetworkError) {
        if (!String(id).startsWith('offline-')) {
          await enqueueOfflineAction({
            type: 'updateTimer',
            targetId: id,
            payload: { status: 'completed' }
          });
        }
        if (onOfflineUpdate) {
          await onOfflineUpdate(
            timers.map((t) => (t.id === id ? { ...t, status: 'completed' } : t))
          );
        }
        if (showStandbyModal) setShowStandbyModal(false);
        return;
      }
      Alert.alert('Lỗi', err.message);
    }
  }

  // Vocabulary handlers
  const handleAddWord = async () => {
    if (!newWord.trim() || !newMeaning.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập ít nhất Từ tiếng Anh và Nghĩa.');
      return;
    }
    const item = {
      id: `custom-${Date.now()}`,
      word: newWord.trim(),
      meaning: newMeaning.trim(),
      ipa: newIpa.trim(),
      pos: '',
      example: newExample.trim()
    };
    const updated = [item, ...vocabulary];
    setVocabulary(updated);
    await saveEnglishWords(updated);
    setNewWord('');
    setNewMeaning('');
    setNewIpa('');
    setNewExample('');
    Alert.alert('Thành công', `Đã thêm từ "${item.word}" vào bộ từ vựng.`);
  };

  const handleDeleteWord = async (id) => {
    const updated = vocabulary.filter((w) => w.id !== id);
    setVocabulary(updated);
    await saveEnglishWords(updated);
  };

  const handleResetWords = async () => {
    Alert.alert('Khôi phục từ vựng', 'Bạn có chắc chắn muốn đặt lại về 100 từ tiếng Anh mặc định?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Khôi phục',
        style: 'destructive',
        onPress: async () => {
          const list = await resetEnglishWords();
          setVocabulary(list);
          setCurrentWord(list[0]);
          Alert.alert('Đã khôi phục', 'Bộ 100 từ vựng tiếng Anh gốc đã được thiết lập lại.');
        }
      }
    ]);
  };

  const handleBulkImport = async () => {
    const parsed = parseBulkVocabulary(bulkInput);
    if (parsed.length === 0) {
      Alert.alert('Chưa có từ', 'Vui lòng nhập định dạng: Từ | Nghĩa | Phiên âm | Ví dụ');
      return;
    }
    const updated = [...parsed, ...vocabulary];
    setVocabulary(updated);
    await saveEnglishWords(updated);
    setBulkInput('');
    setShowBulkInput(false);
    Alert.alert('Nhập thành công', `Đã thêm ${parsed.length} từ mới vào bộ từ vựng!`);
  };

  const filteredVocab = vocabulary.filter(
    (w) =>
      w.word.toLowerCase().includes(vocabSearch.toLowerCase()) ||
      w.meaning.toLowerCase().includes(vocabSearch.toLowerCase())
  );

  const hoursArray = Array.from({ length: 13 }, (_, i) => i);
  const minutesArray = Array.from({ length: 60 }, (_, i) => i);
  const secondsArray = Array.from({ length: 60 }, (_, i) => i);

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
      {/* Title */}
      <Text style={styles.heading}>Tập trung &amp; Xây tổ kiến</Text>
      <Text style={[styles.subHeading, { color: colors.textSecondary }]}>
        Chú kiến thợ sẽ vận chuyển đồ ăn về tổ theo đúng thời gian bạn tập trung.
      </Text>

      {/* Mini Game Ant Nest Cutaway */}
      <AntNestInteractiveScene activeTimer={activeTimer} foodType={foodType} colors={colors} />

      {/* Main Setup Card: iPhone Drum Wheel Picker */}
      <View style={[styles.card, { borderColor: colors.subtleBorder }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>⏱️ Đặt thời gian đếm ngược</Text>
        <Text style={[styles.hint, { color: colors.textMuted }]}>
          Cuộn tự do Giờ, Phút, Giây theo phong cách iOS Wheel Picker
        </Text>

        <TextInput
          style={[styles.input, { borderColor: colors.subtleBorder, color: colors.text }]}
          value={label}
          onChangeText={setLabel}
          placeholder="Mục tiêu tập trung (ví dụ: Đọc sách, Viết báo cáo...)"
          placeholderTextColor={colors.textMuted}
        />

        {/* iPhone-style 3-Column Drum Wheel */}
        <View style={styles.drumWheelContainer}>
          <DrumWheelColumn
            label="Giờ"
            items={hoursArray}
            selectedValue={selectedHour}
            onSelect={setSelectedHour}
            colors={colors}
          />
          <DrumWheelColumn
            label="Phút"
            items={minutesArray}
            selectedValue={selectedMinute}
            onSelect={setSelectedMinute}
            colors={colors}
          />
          <DrumWheelColumn
            label="Giây"
            items={secondsArray}
            selectedValue={selectedSecond}
            onSelect={setSelectedSecond}
            colors={colors}
          />
        </View>

        {/* Quick Presets */}
        <Text style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>
          Phím tắt thời gian nhanh:
        </Text>
        <View style={styles.presetsRow}>
          {PRESET_DURATIONS.map((p) => (
            <TouchableOpacity
              key={p.label}
              style={[styles.presetChip, { borderColor: colors.subtleBorder }]}
              onPress={() => {
                const h = Math.floor(p.seconds / 3600);
                const m = Math.floor((p.seconds % 3600) / 60);
                const s = p.seconds % 60;
                setSelectedHour(h);
                setSelectedMinute(m);
                setSelectedSecond(s);
              }}
            >
              <Text style={[styles.presetText, { color: colors.primary }]}>{p.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Food Choice */}
        <Text style={[styles.sectionSubtitle, { color: colors.textSecondary, marginTop: 14 }]}>
          Loại lương thực kiến tha về tổ:
        </Text>
        <View style={styles.foodRow}>
          {FOOD_OPTIONS.map((opt) => {
            const isSelected = foodType === opt.id;
            return (
              <TouchableOpacity
                key={opt.id}
                style={[
                  styles.foodCard,
                  { borderColor: isSelected ? colors.primary : colors.subtleBorder },
                  isSelected && { backgroundColor: colors.primarySoft }
                ]}
                onPress={() => handleFoodSelect(opt.id)}
              >
                <Text style={styles.foodIcon}>{opt.icon}</Text>
                <Text
                  style={[
                    styles.foodName,
                    { color: isSelected ? colors.primary : colors.text }
                  ]}
                >
                  {opt.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Start Button */}
        <TouchableOpacity
          style={[styles.startBtn, { backgroundColor: colors.primary }]}
          onPress={handleStartFocus}
        >
          <Text style={styles.startBtnText}>🐜 Bắt đầu ca tập trung</Text>
        </TouchableOpacity>
      </View>

      {/* Standby Mode & English Words Control */}
      <View style={[styles.card, { borderColor: colors.subtleBorder }]}>
        <View style={styles.switchRow}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>🌙 Màn hình chờ &amp; Học 100 từ tiếng Anh</Text>
            <Text style={[styles.hint, { color: colors.textMuted }]}>
              Không treo sáng màn hình (tắt màn hình tự nhiên tiết kiệm pin). Mỗi khi bạn mở sáng màn hình, 1 trong 100 từ vựng sẽ xuất hiện để ôn luyện.
            </Text>
          </View>
          <Switch
            value={standbyEnabled}
            onValueChange={toggleStandby}
            trackColor={{ false: '#cbd5e1', true: colors.primary }}
            thumbColor="#ffffff"
          />
        </View>

        <View style={styles.vocabActionRow}>
          <TouchableOpacity
            style={[styles.vocabBtn, { borderColor: colors.primary }]}
            onPress={() => {
              pickNextWord();
              setShowStandbyModal(true);
            }}
          >
            <Text style={[styles.vocabBtnText, { color: colors.primary }]}>
              👁️ Mở thử màn hình chờ
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.vocabBtn, { borderColor: colors.subtleBorder }]}
            onPress={() => setShowVocabModal(true)}
          >
            <Text style={[styles.vocabBtnText, { color: colors.text }]}>
              📚 Quản lý 100 từ ({vocabulary.length})
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Running / Active Timers List */}
      <Text style={[styles.sectionHeading, { color: colors.text }]}>
        Ca tập trung hiện tại ({timers.length})
      </Text>
      {timers.length === 0 ? (
        <View style={[styles.card, { alignItems: 'center', paddingVertical: 24 }]}>
          <Text style={{ fontSize: 32, marginBottom: 6 }}>🐜</Text>
          <Text style={{ color: colors.textMuted, fontSize: 14 }}>
            Chưa có ca tập trung nào. Hãy cuộn giờ và bấm Bắt đầu!
          </Text>
        </View>
      ) : (
        timers.map((timer) => {
          const isRunning = timer.status === 'running';
          const target = new Date(timer.targetTime || Date.now()).getTime();
          const rem = Math.max(0, Math.round((target - Date.now()) / 1000));
          const m = Math.floor(rem / 60);
          const s = rem % 60;

          return (
            <View key={timer.id} style={[styles.timerCard, { borderColor: colors.subtleBorder }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.timerLabel, { color: colors.text }]}>
                  {timer.label}
                </Text>
                <Text style={[styles.timerSub, { color: colors.textMuted }]}>
                  {isRunning ? `Còn lại: ${m}m ${s}s` : 'Đã hoàn thành xuất sắc'}
                </Text>
              </View>

              <TouchableOpacity
                style={[
                  styles.timerActionBtn,
                  isRunning ? { backgroundColor: '#10b981' } : { backgroundColor: '#ef4444' }
                ]}
                onPress={() => handleCompleteTimer(timer.id)}
              >
                <Text style={styles.timerActionText}>
                  {isRunning ? '✓ Xong' : 'Xóa'}
                </Text>
              </TouchableOpacity>
            </View>
          );
        })
      )}

      {/* Fullscreen Standby Modal (Appears when screen wakes) */}
      <Modal visible={showStandbyModal} animationType="fade" transparent={false}>
        <View style={[modalStyles.standbyContainer, { backgroundColor: '#090d16' }]}>
          {/* Header */}
          <View style={modalStyles.standbyHeader}>
            <View>
              <Text style={modalStyles.standbyBadge}>🐜 CHẾ ĐỘ TẬP TRUNG</Text>
              <Text style={modalStyles.standbyTitle}>
                {activeTimer ? activeTimer.label : 'Ca tập trung xây tổ'}
              </Text>
            </View>
            <TouchableOpacity
              style={modalStyles.closeStandbyBtn}
              onPress={() => setShowStandbyModal(false)}
            >
              <Text style={modalStyles.closeStandbyText}>✕ Đóng</Text>
            </TouchableOpacity>
          </View>

          {/* Ant Nest Miniature in Standby */}
          <AntNestInteractiveScene activeTimer={activeTimer} foodType={foodType} colors={colors} />

          {/* English Vocabulary Card */}
          {currentWord && (
            <View style={modalStyles.vocabCard}>
              <View style={modalStyles.vocabHeader}>
                <Text style={modalStyles.vocabWord}>{currentWord.word}</Text>
                {currentWord.pos ? (
                  <View style={modalStyles.posBadge}>
                    <Text style={modalStyles.posText}>{currentWord.pos}</Text>
                  </View>
                ) : null}
              </View>
              {currentWord.ipa ? (
                <Text style={modalStyles.vocabIpa}>{currentWord.ipa}</Text>
              ) : null}
              <Text style={modalStyles.vocabMeaning}>{currentWord.meaning}</Text>
              {currentWord.example ? (
                <View style={modalStyles.exampleBox}>
                  <Text style={modalStyles.exampleLabel}>Ví dụ:</Text>
                  <Text style={modalStyles.exampleText}>"{currentWord.example}"</Text>
                </View>
              ) : null}
            </View>
          )}

          {/* Standby Actions */}
          <View style={modalStyles.standbyActions}>
            <TouchableOpacity style={modalStyles.nextWordBtn} onPress={pickNextWord}>
              <Text style={modalStyles.nextWordText}>📖 Từ tiếp theo</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={modalStyles.backAppBtn}
              onPress={() => setShowStandbyModal(false)}
            >
              <Text style={modalStyles.backAppText}>Quay lại ứng dụng</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Vocabulary Management Modal */}
      <Modal visible={showVocabModal} animationType="slide" transparent={false}>
        <View style={[modalStyles.manageContainer, { backgroundColor: colors.bg }]}>
          <View style={modalStyles.manageHeader}>
            <Text style={[modalStyles.manageTitle, { color: colors.text }]}>
              📚 Bộ 100 Từ vựng tiếng Anh ({vocabulary.length})
            </Text>
            <TouchableOpacity
              style={modalStyles.manageCloseBtn}
              onPress={() => setShowVocabModal(false)}
            >
              <Text style={{ color: colors.primary, fontWeight: '700' }}>Xong</Text>
            </TouchableOpacity>
          </View>

          <TextInput
            style={[styles.input, { borderColor: colors.subtleBorder, color: colors.text }]}
            value={vocabSearch}
            onChangeText={setVocabSearch}
            placeholder="Tìm kiếm từ tiếng Anh hoặc nghĩa tiếng Việt..."
            placeholderTextColor={colors.textMuted}
          />

          <View style={modalStyles.manageBtnRow}>
            <TouchableOpacity
              style={[modalStyles.utilBtn, { borderColor: colors.subtleBorder }]}
              onPress={() => setShowBulkInput((v) => !v)}
            >
              <Text style={[modalStyles.utilBtnText, { color: colors.text }]}>
                {showBulkInput ? 'Ẩn nhập hàng loạt' : '+ Nhập hàng loạt'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[modalStyles.utilBtn, { borderColor: '#ef4444' }]}
              onPress={handleResetWords}
            >
              <Text style={[modalStyles.utilBtnText, { color: '#ef4444' }]}>Khôi phục 100 từ</Text>
            </TouchableOpacity>
          </View>

          {/* Bulk Input Box */}
          {showBulkInput && (
            <View style={[styles.card, { borderColor: colors.subtleBorder }]}>
              <Text style={[styles.hint, { color: colors.textMuted }]}>
                Mỗi dòng một từ theo định dạng: Từ | Nghĩa | Phiên âm | Ví dụ
              </Text>
              <TextInput
                style={[
                  styles.input,
                  { height: 80, textAlignVertical: 'top', borderColor: colors.subtleBorder, color: colors.text }
                ]}
                multiline
                value={bulkInput}
                onChangeText={setBulkInput}
                placeholder="focus | sự tập trung | /ˈfəʊkəs/ | Keep your focus."
                placeholderTextColor={colors.textMuted}
              />
              <TouchableOpacity
                style={[styles.startBtn, { backgroundColor: colors.primary, marginTop: 8 }]}
                onPress={handleBulkImport}
              >
                <Text style={styles.startBtnText}>Lưu các từ mới</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Add Word Form */}
          <View style={[styles.card, { borderColor: colors.subtleBorder, marginVertical: 8 }]}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>+ Thêm 1 từ nhanh</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput
                style={[styles.input, { flex: 1, borderColor: colors.subtleBorder, color: colors.text }]}
                value={newWord}
                onChangeText={setNewWord}
                placeholder="Từ tiếng Anh"
                placeholderTextColor={colors.textMuted}
              />
              <TextInput
                style={[styles.input, { flex: 1, borderColor: colors.subtleBorder, color: colors.text }]}
                value={newMeaning}
                onChangeText={setNewMeaning}
                placeholder="Nghĩa tiếng Việt"
                placeholderTextColor={colors.textMuted}
              />
            </View>
            <TouchableOpacity
              style={[styles.presetChip, { alignSelf: 'flex-start', marginTop: 8, borderColor: colors.primary }]}
              onPress={handleAddWord}
            >
              <Text style={{ color: colors.primary, fontWeight: '700' }}>+ Lưu từ vào máy</Text>
            </TouchableOpacity>
          </View>

          {/* Words List */}
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 30 }}>
            {filteredVocab.map((item) => (
              <View
                key={item.id}
                style={[modalStyles.wordRow, { borderColor: colors.subtleBorder }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[modalStyles.rowWord, { color: colors.text }]}>
                    {item.word}{' '}
                    <Text style={{ fontSize: 13, color: colors.textMuted, fontWeight: '400' }}>
                      {item.ipa}
                    </Text>
                  </Text>
                  <Text style={[modalStyles.rowMeaning, { color: colors.textSecondary }]}>
                    {item.meaning}
                  </Text>
                  {item.example ? (
                    <Text style={[modalStyles.rowExample, { color: colors.textMuted }]}>
                      "{item.example}"
                    </Text>
                  ) : null}
                </View>
                <TouchableOpacity
                  style={modalStyles.deleteWordBtn}
                  onPress={() => handleDeleteWord(item.id)}
                >
                  <Text style={{ color: '#ef4444', fontSize: 13 }}>Xóa</Text>
                </TouchableOpacity>
              </View>
            ))}
          </ScrollView>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 8
  },
  heading: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0f172a',
    fontFamily: APP_FONT
  },
  subHeading: {
    fontSize: 13,
    marginBottom: 14,
    lineHeight: 18,
    fontFamily: APP_FONT
  },
  card: {
    ...GLASS_CARD,
    marginBottom: 14,
    padding: 16
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
    fontFamily: APP_FONT
  },
  hint: {
    fontSize: 12,
    marginBottom: 12,
    lineHeight: 16,
    fontFamily: APP_FONT
  },
  input: {
    ...GLASS_INPUT,
    marginBottom: 12
  },
  drumWheelContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderRadius: 16,
    paddingVertical: 8,
    marginVertical: 10,
    borderWidth: 1,
    borderColor: 'rgba(226,232,240,0.8)'
  },
  sectionSubtitle: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 6,
    marginBottom: 8,
    fontFamily: APP_FONT
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8
  },
  presetChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    backgroundColor: 'rgba(255,255,255,0.85)'
  },
  presetText: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: APP_FONT
  },
  foodRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14
  },
  foodCard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 14,
    borderWidth: 1.5,
    backgroundColor: 'rgba(255,255,255,0.8)'
  },
  foodIcon: {
    fontSize: 22,
    marginBottom: 4
  },
  foodName: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: APP_FONT
  },
  startBtn: {
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 6,
    ...SHADOW_GLASS
  },
  startBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
    fontFamily: APP_FONT
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  vocabActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12
  },
  vocabBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1.2,
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.8)'
  },
  vocabBtnText: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: APP_FONT
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 8,
    marginBottom: 10,
    fontFamily: APP_FONT
  },
  timerCard: {
    ...GLASS_CARD,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    marginBottom: 10
  },
  timerLabel: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: APP_FONT
  },
  timerSub: {
    fontSize: 13,
    marginTop: 2,
    fontFamily: APP_FONT
  },
  timerActionBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10
  },
  timerActionText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 13,
    fontFamily: APP_FONT
  }
});

const wheelStyles = StyleSheet.create({
  column: {
    flex: 1,
    alignItems: 'center'
  },
  colLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 4,
    fontFamily: APP_FONT
  },
  wheelWrapper: {
    height: ITEM_HEIGHT * VISIBLE_ITEMS,
    width: 68,
    overflow: 'hidden',
    position: 'relative',
    alignItems: 'center'
  },
  selectionBar: {
    position: 'absolute',
    top: ITEM_HEIGHT,
    left: 0,
    right: 0,
    height: ITEM_HEIGHT,
    borderTopWidth: 1.5,
    borderBottomWidth: 1.5,
    borderRadius: 8
  },
  item: {
    height: ITEM_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center'
  },
  itemText: {
    fontFamily: APP_FONT
  }
});

const nestStyles = StyleSheet.create({
  container: {
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    marginBottom: 14,
    backgroundColor: '#ffffff',
    ...SHADOW_GLASS
  },
  skyArea: {
    backgroundColor: '#bae6fd',
    padding: 12,
    position: 'relative'
  },
  sunOrb: {
    position: 'absolute',
    top: 8,
    right: 12,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#fbbf24'
  },
  skyText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0369a1',
    fontFamily: APP_FONT,
    marginBottom: 4
  },
  stockpile: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4
  },
  foodPiece: {
    fontSize: 16
  },
  surfaceDivider: {
    backgroundColor: '#86efac',
    paddingVertical: 2,
    paddingHorizontal: 8,
    alignItems: 'center'
  },
  grassDetail: {
    fontSize: 11
  },
  soilArea: {
    backgroundColor: '#78350f',
    padding: 12,
    position: 'relative'
  },
  tunnelPath: {
    height: 40,
    backgroundColor: '#451a03',
    borderRadius: 20,
    justifyContent: 'center',
    paddingHorizontal: 8,
    marginBottom: 8
  },
  antContainer: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center'
  },
  antSprite: {
    fontSize: 22
  },
  carriedFood: {
    position: 'absolute',
    top: -8,
    right: -4,
    fontSize: 12
  },
  undergroundChamber: {
    backgroundColor: '#451a03',
    borderRadius: 14,
    padding: 10,
    borderWidth: 1
  },
  chamberTitle: {
    color: '#fef3c7',
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 4,
    fontFamily: APP_FONT
  },
  chamberStorage: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    minHeight: 24
  },
  nestFoodPiece: {
    fontSize: 15
  },
  statusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderTopWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)'
  },
  statusLabel: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: APP_FONT
  },
  statusDetail: {
    fontSize: 11,
    marginTop: 2,
    fontFamily: APP_FONT
  },
  percentPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    marginLeft: 10
  },
  percentText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
    fontFamily: APP_FONT
  }
});

const modalStyles = StyleSheet.create({
  standbyContainer: {
    flex: 1,
    padding: 20,
    paddingTop: Platform.OS === 'ios' ? 54 : 32,
    justifyContent: 'space-between'
  },
  standbyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12
  },
  standbyBadge: {
    color: '#38bdf8',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    fontFamily: APP_FONT
  },
  standbyTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800',
    marginTop: 2,
    fontFamily: APP_FONT
  },
  closeStandbyBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.1)'
  },
  closeStandbyText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '600',
    fontFamily: APP_FONT
  },
  vocabCard: {
    backgroundColor: 'rgba(30, 41, 59, 0.85)',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    marginVertical: 12
  },
  vocabHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  vocabWord: {
    color: '#38bdf8',
    fontSize: 28,
    fontWeight: '800',
    fontFamily: APP_FONT
  },
  posBadge: {
    backgroundColor: 'rgba(56, 189, 248, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8
  },
  posText: {
    color: '#38bdf8',
    fontSize: 12,
    fontWeight: '700',
    fontFamily: APP_FONT
  },
  vocabIpa: {
    color: '#94a3b8',
    fontSize: 16,
    marginTop: 4,
    fontFamily: APP_FONT
  },
  vocabMeaning: {
    color: '#f8fafc',
    fontSize: 18,
    fontWeight: '700',
    marginTop: 10,
    fontFamily: APP_FONT
  },
  exampleBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(15, 23, 42, 0.7)'
  },
  exampleLabel: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '700',
    fontFamily: APP_FONT,
    marginBottom: 2
  },
  exampleText: {
    color: '#e2e8f0',
    fontSize: 14,
    fontStyle: 'italic',
    fontFamily: APP_FONT
  },
  standbyActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10
  },
  nextWordBtn: {
    flex: 1,
    backgroundColor: '#38bdf8',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center'
  },
  nextWordText: {
    color: '#0f172a',
    fontSize: 15,
    fontWeight: '800',
    fontFamily: APP_FONT
  },
  backAppBtn: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center'
  },
  backAppText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
    fontFamily: APP_FONT
  },
  manageContainer: {
    flex: 1,
    padding: 16,
    paddingTop: Platform.OS === 'ios' ? 50 : 20
  },
  manageHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12
  },
  manageTitle: {
    fontSize: 18,
    fontWeight: '800',
    fontFamily: APP_FONT
  },
  manageCloseBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6
  },
  manageBtnRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10
  },
  utilBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.7)'
  },
  utilBtnText: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: APP_FONT
  },
  wordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 8,
    backgroundColor: 'rgba(255,255,255,0.75)'
  },
  rowWord: {
    fontSize: 15,
    fontWeight: '800',
    fontFamily: APP_FONT
  },
  rowMeaning: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 2,
    fontFamily: APP_FONT
  },
  rowExample: {
    fontSize: 12,
    marginTop: 2,
    fontStyle: 'italic',
    fontFamily: APP_FONT
  },
  deleteWordBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4
  }
});
