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
  TOEIC_TOPICS,
  loadEnglishWords,
  saveEnglishWords,
  resetEnglishWords,
  aiAutoEnrichWord
} from '../data/englishWords100';
import {
  ANT_FOOD_TIERS,
  WARDROBE_CATALOG,
  getFoodByMinutes,
  getAntInventory,
  saveAntInventory,
  unlockItem,
  equipItem,
  addFoodEarnings,
  DEFAULT_INVENTORY
} from '../data/antCustomData';

const STANDBY_KEY = 'life_os_ant_standby_enabled';
const FOCUS_HISTORY_KEY = 'life_os_mobile_focus_history_v2';

function formatElapsed(elapsedSeconds) {
  if (!elapsedSeconds || elapsedSeconds <= 0) return '00:00:00';
  const s = Math.floor(elapsedSeconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return [h, m, ss].map((v) => String(v).padStart(2, '0')).join(':');
}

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

// Drum Wheel Column Component (iOS Style Wheel Picker)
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

// Mini Game: Ant Nest Journey Animation (Hành trình 2 chiều: Tổ -> Kho mồi -> Tổ, 12 món ăn & Custom trang bị)
function AntNestInteractiveScene({ activeTimer, selectedMinutes, inventory, colors, onOpenWardrobe }) {
  const targetDate = activeTimer ? new Date(activeTimer.targetTime || Date.now()).getTime() : 0;
  const totalSecs = activeTimer?.durationSeconds || (selectedMinutes || 25) * 60;
  const now = Date.now();
  const remainingSecs = Math.max(0, Math.round((targetDate - now) / 1000));
  const progress = activeTimer ? Math.min(1, Math.max(0, 1 - remainingSecs / totalSecs)) : 0;
  const percent = Math.round(progress * 100);
  const isCompleted = activeTimer ? remainingSecs <= 0 : false;

  // Xác định món ăn theo số phút
  const activeFood = getFoodByMinutes(Math.round(totalSecs / 60));

  // Trang bị ngoại hình
  const equipped = inventory?.equipped || DEFAULT_INVENTORY.equipped;
  const currentSkin = WARDROBE_CATALOG.skins.find((s) => s.id === equipped.skin) || WARDROBE_CATALOG.skins[0];
  const currentHat = WARDROBE_CATALOG.hats.find((h) => h.id === equipped.hat) || WARDROBE_CATALOG.hats[0];
  const currentOutfit = WARDROBE_CATALOG.outfits.find((o) => o.id === equipped.outfit) || WARDROBE_CATALOG.outfits[0];
  const currentShoes = WARDROBE_CATALOG.shoes.find((s) => s.id === equipped.shoes) || WARDROBE_CATALOG.shoes[0];

  /**
   * Logic 2 chiều:
   * 0% - 50%: Xuất phát từ Tổ kiến (bên phải) chạy sang Kho thức ăn (bên trái)
   * 50% - 100%: Nhặt thức ăn tại Kho, quay đầu chạy về lại Tổ kiến (bên phải)
   */
  const isPhaseGoingToFood = progress <= 0.5;
  const isCarryingFood = progress > 0.5 && !isCompleted;

  // Tính vị trí X theo tỷ lệ (0: tại Kho thức ăn bên trái, 1: tại Tổ kiến bên phải)
  // Phase 1: progress từ 0 -> 0.5 tương ứng vị trí từ Tổ kiến (1) về Kho (0)
  // Phase 2: progress từ 0.5 -> 1 tương ứng vị trí từ Kho (0) về Tổ kiến (1)
  const journeyFactor = isPhaseGoingToFood
    ? 1 - progress * 2 // 1 -> 0
    : (progress - 0.5) * 2; // 0 -> 1

  const walkPercent = Math.min(100, Math.max(0, journeyFactor * 100));

  // Trạng thái văn bản
  let statusText = 'Sẵn sàng khởi hành từ Tổ kiến...';
  if (isCompleted) {
    statusText = `🎉 Đã tha thành công ${activeFood.name} (${activeFood.weightRange}) về tổ an toàn!`;
  } else if (activeTimer) {
    if (isPhaseGoingToFood) {
      statusText = `🏃 Đang từ tổ tiến về kho thức ăn (${percent}%)...`;
    } else {
      statusText = `🎒 Đang tha ${activeFood.name} (${activeFood.weightRange}) về tổ (${percent}%)...`;
    }
  }

  return (
    <View style={[nestStyles.container, { borderColor: colors.subtleBorder }]}>
      {/* Vùng bản đồ cảnh quan đồng cỏ */}
      <View style={nestStyles.landscapeArea}>
        {/* Điểm A: Kho thức ăn (Góc trên trái) */}
        <View style={nestStyles.foodDepotBadge}>
          <Text style={nestStyles.depotIcon}>{activeFood.icon}</Text>
          <View>
            <Text style={nestStyles.depotTitle}>🧺 Kho thức ăn</Text>
            <Text style={nestStyles.depotSub}>
              {activeFood.name} ({activeFood.weightRange})
            </Text>
          </View>
        </View>

        {/* Điểm B: Tổ kiến (Góc dưới phải) */}
        <View style={nestStyles.nestBadge}>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={nestStyles.nestTitle}>🏡 Tổ kiến</Text>
            <Text style={nestStyles.nestSub}>Kho: {inventory?.totalFoodMg || 0} mg</Text>
          </View>
          <Text style={nestStyles.nestIcon}>🕳️</Text>
        </View>

        {/* Đường mòn nét đứt uốn lượn nối 2 điểm */}
        <View style={nestStyles.trailPath}>
          <View style={nestStyles.trailDashedLine} />

          {/* Các mốc chấm tròn phát sáng (ĐÃ LOẠI BỎ SỐ % THEO YÊU CẦU) */}
          <View style={[nestStyles.checkpointDot, { left: '8%' }]} />
          <View style={[nestStyles.checkpointDot, { left: '32%' }]} />
          <View style={[nestStyles.checkpointDot, { left: '55%' }]} />
          <View style={[nestStyles.checkpointDot, { left: '78%' }]} />
          <View style={[nestStyles.checkpointDot, { left: '94%' }]} />

          {/* Nhân vật Chú kiến Hero trên đường mòn */}
          <View
            style={[
              nestStyles.antRunner,
              {
                left: `${walkPercent}%`,
                transform: [{ scaleX: isPhaseGoingToFood ? -1 : 1 }] // Quay mặt về hướng di chuyển
              }
            ]}
          >
            {/* Phụ kiện trên đầu: Mũ */}
            {currentHat.id !== 'hat_none' && (
              <Text style={nestStyles.antAccessoryHat}>{currentHat.icon}</Text>
            )}

            {/* Thức ăn cõng trên lưng (chỉ hiện khi tha mồi từ Kho về Tổ) */}
            {isCarryingFood && (
              <View style={[nestStyles.carriedFoodBubble, { backgroundColor: activeFood.color }]}>
                <Text style={nestStyles.carriedFoodEmoji}>{activeFood.icon}</Text>
              </View>
            )}

            {/* Biểu tượng kiến với màu da custom */}
            <Text
              style={[
                nestStyles.antEmoji,
                { color: currentSkin.color }
              ]}
            >
              🐜
            </Text>

            {/* Phụ kiện: Trang phục & Giày */}
            <View style={nestStyles.antGearBadges}>
              {currentOutfit.id !== 'outfit_none' && (
                <Text style={nestStyles.gearItemText}>{currentOutfit.icon}</Text>
              )}
              {currentShoes.id !== 'shoes_none' && (
                <Text style={nestStyles.gearItemText}>{currentShoes.icon}</Text>
              )}
            </View>

            {/* Hiệu ứng pháo hoa khi hoàn thành */}
            {isCompleted && <Text style={nestStyles.celebrateEmoji}>🎉</Text>}
          </View>
        </View>
      </View>

      {/* Thanh trạng thái & Nút mở Tủ đồ */}
      <View style={[nestStyles.statusBar, { backgroundColor: colors.glassCard }]}>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 }}>
            <Text style={[nestStyles.statusLabel, { color: colors.text }]}>
              {activeTimer ? `⏱️ ${activeTimer.label}` : '🐾 Sẵn sàng ca tập trung'}
            </Text>
            <View style={[nestStyles.foodTierTag, { backgroundColor: colors.primarySoft }]}>
              <Text style={[nestStyles.foodTierTagText, { color: colors.primary }]}>
                Cấp {activeFood.tier}/12
              </Text>
            </View>
          </View>
          <Text style={[nestStyles.statusDetail, { color: colors.textMuted }]}>
            {statusText}
          </Text>
        </View>

        {onOpenWardrobe && (
          <TouchableOpacity
            style={[nestStyles.wardrobeBtn, { borderColor: colors.primary }]}
            onPress={onOpenWardrobe}
          >
            <Text style={[nestStyles.wardrobeBtnText, { color: colors.primary }]}>
              👗 Tủ đồ ({inventory?.totalFoodMg || 0} mg)
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

export default function TimersScreen({ timers = [], onReload, onOfflineUpdate }) {
  const { colors } = useAppTheme();

  // Drum Picker States
  const [selectedHour, setSelectedHour] = useState(0);
  const [selectedMinute, setSelectedMinute] = useState(25);
  const [selectedSecond, setSelectedSecond] = useState(0);
  const [label, setLabel] = useState('Tập trung xây tổ');

  // Modals & Storage
  const [standbyEnabled, setStandbyEnabled] = useState(true);
  const [showStandbyModal, setShowStandbyModal] = useState(false);
  const [showVocabModal, setShowVocabModal] = useState(false);
  const [showWardrobeModal, setShowWardrobeModal] = useState(false);

  // Vocabulary & Wardrobe Data
  const [vocabulary, setVocabulary] = useState(DEFAULT_ENGLISH_WORDS);
  const [currentWord, setCurrentWord] = useState(DEFAULT_ENGLISH_WORDS[0]);
  const [vocabSearch, setVocabSearch] = useState('');
  const [selectedTopic, setSelectedTopic] = useState('Tất cả');
  const [inventory, setInventory] = useState(DEFAULT_INVENTORY);
  const [wardrobeTab, setWardrobeTab] = useState('skins');
  const [sessionHistory, setSessionHistory] = useState([]);

  // Form input từ vựng mới
  const [newWord, setNewWord] = useState('');
  const [newTopic, setNewTopic] = useState('Văn phòng & Công việc');
  const [newIpa, setNewIpa] = useState('');
  const [newMeaning, setNewMeaning] = useState('');
  const [newExample, setNewExample] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  // Load preferences, inventory, history & vocabulary
  useEffect(() => {
    AsyncStorage.getItem(STANDBY_KEY).then((val) => {
      if (val !== null) setStandbyEnabled(val === 'true');
    });

    getAntInventory().then((inv) => {
      setInventory(inv);
    });

    AsyncStorage.getItem(FOCUS_HISTORY_KEY).then((raw) => {
      if (raw) {
        try {
          setSessionHistory(JSON.parse(raw));
        } catch {}
      }
    });

    loadEnglishWords().then((list) => {
      setVocabulary(list);
      if (list.length > 0) {
        const rand = list[Math.floor(Math.random() * list.length)];
        setCurrentWord(rand);
      }
    });
  }, []);

  const totalMinutes = selectedHour * 60 + selectedMinute + Math.floor(selectedSecond / 60);
  const totalSeconds = selectedHour * 3600 + selectedMinute * 60 + selectedSecond;

  // Tính tự động món ăn theo số phút đã chọn
  const activeFood = getFoodByMinutes(totalMinutes);

  const toggleStandby = async (val) => {
    setStandbyEnabled(val);
    await AsyncStorage.setItem(STANDBY_KEY, String(val));
  };

  const hoursArray = useMemo(() => Array.from({ length: 24 }, (_, i) => i), []);
  const minutesArray = useMemo(() => Array.from({ length: 60 }, (_, i) => i), []);
  const secondsArray = useMemo(() => Array.from({ length: 60 }, (_, i) => i), []);

  const activeTimer = useMemo(() => {
    return timers.find((t) => t.status === 'running') || null;
  }, [timers]);

  const topDuration = activeTimer ? (activeTimer.durationSeconds || totalSeconds || 1500) : totalSeconds || 1500;
  const topRemaining = activeTimer
    ? Math.max(0, Math.round((new Date(activeTimer.targetTime).getTime() - Date.now()) / 1000))
    : 0;
  const elapsedSeconds = activeTimer
    ? Math.min(topDuration, Math.max(0, topDuration - topRemaining))
    : 0;
  const progress = activeTimer ? Math.min(1, Math.max(0, 1 - topRemaining / topDuration)) : 0;

  const todayRecords = useMemo(() => {
    const now = new Date();
    return sessionHistory.filter((s) => {
      if (!s.completedAt) return false;
      const d = new Date(s.completedAt);
      return d.getDate() === now.getDate() && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });
  }, [sessionHistory]);

  const todayCompletedMinutes = useMemo(() => {
    return todayRecords.reduce((sum, s) => sum + Math.round((s.durationSeconds || 0) / 60), 0);
  }, [todayRecords]);

  const todayTotalFoodMg = useMemo(() => {
    return todayRecords.reduce((sum, s) => sum + (Number(s.foodMg) || 0), 0);
  }, [todayRecords]);

  const pickNextWord = useCallback(() => {
    if (!vocabulary || vocabulary.length === 0) return;
    const rand = vocabulary[Math.floor(Math.random() * vocabulary.length)];
    setCurrentWord(rand);
  }, [vocabulary]);

  // Tự động chuyển từ vựng sau 30 giây ở màn hình chờ
  useEffect(() => {
    if (!showStandbyModal) return undefined;
    const interval = setInterval(() => {
      pickNextWord();
    }, 30000);
    return () => clearInterval(interval);
  }, [showStandbyModal, pickNextWord]);

  // Bắt đầu ca tập trung
  const handleStartFocus = async () => {
    if (totalSeconds < 10) {
      Alert.alert('Thời gian quá ngắn', 'Vui lòng chọn thời gian tập trung tối thiểu từ 10 giây.');
      return;
    }

    const payload = {
      label: label.trim() || 'Tập trung xây tổ',
      durationSeconds: totalSeconds,
      targetTime: new Date(Date.now() + totalSeconds * 1000).toISOString(),
      status: 'running'
    };

    try {
      // Xóa các ca cũ đang chạy để ca mới xuất phát hoàn toàn mới từ Tổ kiến
      if (activeTimers && activeTimers.length > 0) {
        for (const t of activeTimers) {
          try {
            await mobileApi.deleteTimer(t.id);
          } catch {}
        }
      }

      if (onOfflineUpdate) {
        onOfflineUpdate({
          id: `timer-${Date.now()}`,
          ...payload
        });
      }

      await mobileApi.createTimer(payload);
      await refreshNativeWidget();
      if (onReload) await onReload();
      Alert.alert('Bắt đầu thành công', `Chú kiến bắt đầu hành trình gom ${activeFood.name} về tổ!`);
    } catch (e) {
      await enqueueOfflineAction('create_timer', payload);
      Alert.alert('Đã lưu Offline', 'Phiên tập trung đã được lưu và sẽ tự đồng bộ khi có mạng.');
    }
  };

  // Hoàn thành hoặc xóa timer
  const handleCompleteTimer = async (id) => {
    try {
      const timerObj = timers.find((t) => t.id === id);
      if (timerObj) {
        const mins = Math.round((timerObj.durationSeconds || 1500) / 60);
        const foodEarned = getFoodByMinutes(mins);
        const updatedInv = await addFoodEarnings(foodEarned.avgMg);
        setInventory({ ...updatedInv });

        // Ghi vào lịch sử ca tập trung
        const record = {
          id: `sess-${Date.now()}`,
          label: timerObj.label || 'Tập trung xây tổ',
          durationSeconds: timerObj.durationSeconds || 1500,
          completedAt: new Date().toISOString(),
          foodName: foodEarned.name,
          foodMg: foodEarned.avgMg,
          foodIcon: foodEarned.icon
        };
        setSessionHistory((prev) => {
          const next = [record, ...prev].slice(0, 50);
          AsyncStorage.setItem(FOCUS_HISTORY_KEY, JSON.stringify(next));
          return next;
        });
      }

      await mobileApi.deleteTimer(id);
      await refreshNativeWidget();
      if (onReload) await onReload();
    } catch (e) {
      await enqueueOfflineAction('delete_timer', { id });
      if (onReload) await onReload();
    }
  };

  // Chức năng AI Tự động hoàn thiện Từ vựng
  const handleAiEnrich = () => {
    const raw = newWord.trim();
    if (!raw) {
      Alert.alert('Thiếu từ vựng', 'Vui lòng nhập từ tiếng Anh trước khi bấm AI hoàn thiện.');
      return;
    }
    setAiLoading(true);
    setTimeout(() => {
      const res = aiAutoEnrichWord(raw);
      setNewTopic(res.topic);
      setNewIpa(res.ipa);
      if (!newMeaning.trim()) setNewMeaning(res.meaning);
      setNewExample(res.example);
      setAiLoading(false);
      Alert.alert('✨ AI hoàn thiện xong', `Đã tự phân loại chủ đề "${res.topic}", phiên âm và ví dụ!`);
    }, 200);
  };

  // Thêm từ vựng mới
  const handleAddWord = async () => {
    const cleanWord = newWord.trim();
    let cleanMeaning = newMeaning.trim();
    if (!cleanWord) {
      Alert.alert('Lỗi', 'Vui lòng nhập từ tiếng Anh.');
      return;
    }

    let finalTopic = newTopic;
    let finalIpa = newIpa.trim();
    let finalExample = newExample.trim();

    if (!finalIpa || !cleanMeaning || !finalExample) {
      const enriched = aiAutoEnrichWord(cleanWord);
      if (!finalTopic) finalTopic = enriched.topic;
      if (!finalIpa) finalIpa = enriched.ipa;
      if (!cleanMeaning) cleanMeaning = enriched.meaning;
      if (!finalExample) finalExample = enriched.example;
    }

    const item = {
      id: `custom-${Date.now()}`,
      word: cleanWord,
      topic: finalTopic,
      pos: 'noun',
      ipa: finalIpa,
      meaning: cleanMeaning,
      example: finalExample
    };

    const updated = [item, ...vocabulary];
    setVocabulary(updated);
    await saveEnglishWords(updated);

    setNewWord('');
    setNewIpa('');
    setNewMeaning('');
    setNewExample('');
    Alert.alert('Thành công', 'Đã lưu từ vựng mới vào kho offline!');
  };

  const handleDeleteWord = async (id) => {
    if (vocabulary.length <= 1) return;
    const updated = vocabulary.filter((w) => w.id !== id);
    setVocabulary(updated);
    await saveEnglishWords(updated);
  };

  const handleResetVocab = async () => {
    Alert.alert(
      'Đặt lại 100 từ gốc',
      'Bạn có chắc muốn khôi phục kho 100 từ vựng TOEIC chuẩn 5 chủ đề không?',
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Đặt lại',
          onPress: async () => {
            const list = await resetEnglishWords();
            setVocabulary(list);
            Alert.alert('Đã khôi phục', 'Đã đặt lại 100 từ vựng TOEIC gốc!');
          }
        }
      ]
    );
  };

  // Mở khóa trang bị kiến
  const handleUnlockWardrobe = async (item) => {
    const res = await unlockItem(item.id, item.cost);
    if (res.success) {
      setInventory({ ...res.inv });
      Alert.alert('🎉 Thành công', `Đã mở khóa: ${item.name}!`);
    } else {
      Alert.alert('Chưa đủ thức ăn', res.message);
    }
  };

  // Mặc trang bị kiến
  const handleEquipWardrobe = async (category, itemId) => {
    const res = await equipItem(category, itemId);
    if (res.success) {
      setInventory({ ...res.inv });
    }
  };

  // Lọc từ vựng
  const filteredVocab = vocabulary.filter((w) => {
    if (selectedTopic !== 'Tất cả' && w.topic !== selectedTopic) return false;
    const q = vocabSearch.toLowerCase();
    return (
      w.word.toLowerCase().includes(q) ||
      w.meaning.toLowerCase().includes(q) ||
      (w.topic && w.topic.toLowerCase().includes(q))
    );
  });

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
      {/* Title */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={styles.heading}>Tập trung & Xây tổ kiến</Text>
        <TouchableOpacity
          style={styles.foodMgPill}
          onPress={() => setShowWardrobeModal(true)}
        >
          <Text style={styles.foodMgPillText}>🌾 {inventory.totalFoodMg} mg</Text>
        </TouchableOpacity>
      </View>
      <Text style={[styles.subHeading, { color: colors.textSecondary }]}>
        Chú kiến thợ sẽ xuất phát từ tổ, tới kho gom thức ăn rồi tha mồi về tổ.
      </Text>

      {/* Mini Game Ant Nest Journey Map */}
      <AntNestInteractiveScene
        activeTimer={activeTimer}
        selectedMinutes={activeTimer ? Math.round(activeTimer.durationSeconds / 60) : totalMinutes}
        inventory={inventory}
        colors={colors}
        onOpenWardrobe={() => setShowWardrobeModal(true)}
      />

      {/* ── BẢNG THỜI GIAN ĐÃ ĐI & HIỆU SUẤT TẬP TRUNG ── */}
      <View style={[styles.card, { borderColor: activeTimer ? colors.primary : colors.subtleBorder }]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <Text style={[styles.cardTitle, { color: colors.primary, marginBottom: 0 }]}>
            ⏱️ Bảng Thời Gian Đã Đi
          </Text>
          <View style={{
            paddingHorizontal: 8,
            paddingVertical: 2,
            borderRadius: 12,
            backgroundColor: activeTimer ? 'rgba(16, 185, 129, 0.15)' : 'rgba(100, 116, 139, 0.12)'
          }}>
            <Text style={{ fontSize: 11, fontWeight: '700', color: activeTimer ? '#10b981' : colors.textMuted }}>
              {activeTimer ? '● Đang chạy' : '○ Sẵn sàng'}
            </Text>
          </View>
        </View>

        {/* Đồng hồ số lớn thời gian đã tập trung */}
        <View style={{
          padding: 14,
          borderRadius: 16,
          backgroundColor: activeTimer ? 'rgba(124, 58, 237, 0.08)' : colors.card,
          borderWidth: 1,
          borderColor: activeTimer ? 'rgba(124, 58, 237, 0.3)' : colors.subtleBorder,
          alignItems: 'center',
          marginBottom: 10
        }}>
          <Text style={{ fontSize: 10.5, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase' }}>
            {activeTimer ? 'Thời gian đã tập trung' : 'Thời gian phiên đã chọn'}
          </Text>
          <Text style={{ fontSize: 32, fontWeight: '800', color: colors.primary, marginVertical: 3 }}>
            {activeTimer ? formatElapsed(elapsedSeconds) : formatElapsed(totalSeconds)}
          </Text>
          <Text style={{ fontSize: 12, color: colors.textSecondary }}>
            {activeTimer
              ? `Mục tiêu: ${Math.round(topDuration / 60)} phút • Còn lại: ${Math.floor(topRemaining / 60)}m ${topRemaining % 60}s`
              : `Dự kiến: ${activeFood.name} (${activeFood.weightRange})`}
          </Text>

          {/* Thanh % tiến độ */}
          <View style={{ width: '100%', height: 6, backgroundColor: 'rgba(124, 58, 237, 0.15)', borderRadius: 99, overflow: 'hidden', marginTop: 8, marginBottom: 6 }}>
            <View style={{ height: '100%', width: `${Math.round(progress * 100)}%`, backgroundColor: colors.primary, borderRadius: 99 }} />
          </View>

          <Text style={{ fontSize: 11.5, fontWeight: '600', color: colors.text }}>
            {activeTimer
              ? (progress < 0.5 ? `🚀 Kiến đang chạy đến kho (${Math.round(progress * 100)}%)` : `🎒 Kiến đang tha ${activeFood.name} về tổ (${Math.round(progress * 100)}%)`)
              : 'Kiến sẵn sàng tại Tổ. Hãy cuộn giờ và bấm Bắt đầu!'}
          </Text>

          {activeTimer ? (
            <TouchableOpacity
              style={{
                marginTop: 10,
                width: '100%',
                paddingVertical: 7,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: 'rgba(239, 68, 68, 0.4)',
                backgroundColor: 'rgba(239, 68, 68, 0.08)',
                alignItems: 'center'
              }}
              onPress={() => handleCompleteTimer(activeTimer.id)}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#ef4444' }}>
                ⏹ Dừng & Đặt lại ca này
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Thống kê 3 ô hôm nay */}
        <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}>
          <View style={{ flex: 1, padding: 8, borderRadius: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.subtleBorder, alignItems: 'center' }}>
            <Text style={{ fontSize: 14, fontWeight: '800', color: colors.text }}>{todayCompletedMinutes}p</Text>
            <Text style={{ fontSize: 10, color: colors.textMuted }}>Đã làm hôm nay</Text>
          </View>
          <View style={{ flex: 1, padding: 8, borderRadius: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.subtleBorder, alignItems: 'center' }}>
            <Text style={{ fontSize: 14, fontWeight: '800', color: '#d97706' }}>{todayTotalFoodMg} mg</Text>
            <Text style={{ fontSize: 10, color: colors.textMuted }}>Thức ăn về kho</Text>
          </View>
          <View style={{ flex: 1, padding: 8, borderRadius: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.subtleBorder, alignItems: 'center' }}>
            <Text style={{ fontSize: 14, fontWeight: '800', color: '#10b981' }}>{todayRecords.length} ca</Text>
            <Text style={{ fontSize: 10, color: colors.textMuted }}>Đã hoàn thành</Text>
          </View>
        </View>

        {/* Lịch sử ca gần đây */}
        {sessionHistory.length > 0 && (
          <View style={{ marginTop: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted }}>
                Lịch sử gần đây ({sessionHistory.length}):
              </Text>
              <TouchableOpacity onPress={() => {
                setSessionHistory([]);
                AsyncStorage.removeItem(FOCUS_HISTORY_KEY);
              }}>
                <Text style={{ fontSize: 10.5, color: '#ef4444' }}>Xóa lịch sử</Text>
              </TouchableOpacity>
            </View>
            {sessionHistory.slice(0, 3).map((item) => (
              <View key={item.id} style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingVertical: 5,
                borderTopWidth: 1,
                borderTopColor: colors.subtleBorder
              }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={{ fontSize: 14 }}>{item.foodIcon || '🌾'}</Text>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: colors.text }}>
                    {item.label} ({Math.round(item.durationSeconds / 60)}p)
                  </Text>
                </View>
                <Text style={{ fontSize: 11, fontWeight: '700', color: '#d97706' }}>
                  +{item.foodMg || 0} mg
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Main Setup Card: iPhone Drum Wheel Picker */}
      <View style={[styles.card, { borderColor: colors.subtleBorder }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>⏱️ Đặt thời gian đếm ngược</Text>
        <Text style={[styles.hint, { color: colors.textMuted }]}>
          Cuộn Giờ, Phút, Giây để định lượng thức ăn kiến tha về
        </Text>

        <TextInput
          style={[styles.input, { borderColor: colors.subtleBorder, color: colors.text }]}
          value={label}
          onChangeText={setLabel}
          placeholder="Mục tiêu tập trung (ví dụ: Học TOEIC, Viết báo cáo...)"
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

        {/* DYNAMIC FOOD TIER CARD (12 CẤP BẬC, MỖI 10 PHÚT) */}
        <Text style={[styles.sectionSubtitle, { color: colors.textSecondary, marginTop: 14 }]}>
          Thức ăn tương ứng theo số phút chọn:
        </Text>
        <View style={[styles.foodDynamicCard, { borderColor: colors.primarySoft }]}>
          <View style={styles.foodDynamicIconBox}>
            <Text style={{ fontSize: 28 }}>{activeFood.icon}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={[styles.foodDynamicName, { color: colors.text }]}>
                {activeFood.name}
              </Text>
              <View style={[styles.foodWeightBadge, { backgroundColor: colors.primarySoft }]}>
                <Text style={[styles.foodWeightBadgeText, { color: colors.primary }]}>
                  {activeFood.weightRange}
                </Text>
              </View>
            </View>
            <Text style={[styles.foodDynamicDesc, { color: colors.textMuted }]}>
              Cấp {activeFood.tier}/12 ({activeFood.minutesThreshold} phút) · {activeFood.desc}
            </Text>
          </View>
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
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              🌙 Màn hình chờ & 100 từ vựng TOEIC
            </Text>
            <Text style={[styles.hint, { color: colors.textMuted }]}>
              Mỗi khi bạn mở sáng màn hình, 1 từ vựng TOEIC kèm chủ đề và ví dụ sẽ hiện lên để ôn luyện.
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
              📚 Quản lý 100 từ TOEIC ({vocabulary.length})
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
          const currentFood = getFoodByMinutes(Math.round((timer.durationSeconds || 1500) / 60));

          return (
            <View key={timer.id} style={[styles.timerCard, { borderColor: colors.subtleBorder }]}>
              <Text style={{ fontSize: 24, marginRight: 10 }}>{currentFood.icon}</Text>
              <View style={{ flex: 1 }}>
                <Text style={[styles.timerLabel, { color: colors.text }]}>
                  {timer.label}
                </Text>
                <Text style={[styles.timerSub, { color: colors.textMuted }]}>
                  {isRunning ? `Còn lại: ${m}m ${s}s (${currentFood.name})` : 'Đã tha mồi về tổ'}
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

      {/* Fullscreen Standby Modal */}
      <Modal visible={showStandbyModal} animationType="fade" transparent={false}>
        <View style={[modalStyles.standbyContainer, { backgroundColor: '#090d16' }]}>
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

          {/* 1. English Vocabulary Card ON TOP */}
          {currentWord && (
            <View style={modalStyles.vocabCard}>
              <View style={modalStyles.vocabHeader}>
                <Text style={modalStyles.vocabWord}>{currentWord.word}</Text>
                {currentWord.topic ? (
                  <View style={modalStyles.posBadge}>
                    <Text style={modalStyles.posText}>{currentWord.topic}</Text>
                  </View>
                ) : null}
              </View>
              {currentWord.ipa ? (
                <Text style={modalStyles.vocabIpa}>{currentWord.ipa}</Text>
              ) : null}
              <Text style={modalStyles.vocabMeaning}>{currentWord.meaning}</Text>
              {currentWord.example ? (
                <View style={modalStyles.exampleBox}>
                  <Text style={modalStyles.exampleLabel}>Ví dụ thực tế:</Text>
                  <Text style={modalStyles.exampleText}>"{currentWord.example}"</Text>
                </View>
              ) : null}
            </View>
          )}

          {/* 2. Ant Nest Miniature & Clock BELOW */}
          <AntNestInteractiveScene
            activeTimer={activeTimer}
            selectedMinutes={activeTimer ? Math.round(activeTimer.durationSeconds / 60) : totalMinutes}
            inventory={inventory}
            colors={colors}
          />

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
              📚 Bộ 100 Từ vựng TOEIC 600+ ({vocabulary.length})
            </Text>
            <TouchableOpacity
              style={modalStyles.manageCloseBtn}
              onPress={() => setShowVocabModal(false)}
            >
              <Text style={{ fontSize: 16, color: colors.textSecondary }}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Filter 5 Chủ đề */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ paddingHorizontal: 16, marginBottom: 8 }}
            contentContainerStyle={{ gap: 6 }}
          >
            {['Tất cả', ...TOEIC_TOPICS].map((top) => (
              <TouchableOpacity
                key={top}
                style={[
                  modalStyles.topicChip,
                  selectedTopic === top && { backgroundColor: colors.primary }
                ]}
                onPress={() => setSelectedTopic(top)}
              >
                <Text
                  style={[
                    modalStyles.topicChipText,
                    selectedTopic === top && { color: '#ffffff', fontWeight: '700' }
                  ]}
                >
                  {top}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Search Box */}
          <View style={{ paddingHorizontal: 16, marginBottom: 8 }}>
            <TextInput
              style={[modalStyles.searchInput, { borderColor: colors.subtleBorder, color: colors.text }]}
              placeholder="Tìm từ vựng, nghĩa tiếng Việt hoặc chủ đề..."
              placeholderTextColor={colors.textMuted}
              value={vocabSearch}
              onChangeText={setVocabSearch}
            />
          </View>

          {/* Add Word Box with AI Auto-enrich */}
          <View style={[modalStyles.addBox, { borderColor: colors.subtleBorder }]}>
            <Text style={[modalStyles.addBoxTitle, { color: colors.text }]}>
              + Thêm từ mới (AI hỗ trợ tự động)
            </Text>

            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 6 }}>
              <TextInput
                style={[modalStyles.miniInput, { flex: 2, borderColor: colors.subtleBorder, color: colors.text }]}
                value={newWord}
                onChangeText={setNewWord}
                placeholder="Từ tiếng Anh (vd: negotiate)"
                placeholderTextColor={colors.textMuted}
              />
              <TouchableOpacity
                style={[modalStyles.aiButton, { backgroundColor: colors.primarySoft }]}
                onPress={handleAiEnrich}
                disabled={aiLoading}
              >
                <Text style={[modalStyles.aiButtonText, { color: colors.primary }]}>
                  {aiLoading ? 'Đang phân tích...' : '🤖 AI Điền'}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 6 }}>
              <TextInput
                style={[modalStyles.miniInput, { flex: 1, borderColor: colors.subtleBorder, color: colors.text }]}
                value={newIpa}
                onChangeText={setNewIpa}
                placeholder="Phiên âm IPA"
                placeholderTextColor={colors.textMuted}
              />
              <TextInput
                style={[modalStyles.miniInput, { flex: 1.5, borderColor: colors.subtleBorder, color: colors.text }]}
                value={newMeaning}
                onChangeText={setNewMeaning}
                placeholder="Nghĩa tiếng Việt"
                placeholderTextColor={colors.textMuted}
              />
            </View>

            <TextInput
              style={[modalStyles.miniInput, { marginBottom: 8, borderColor: colors.subtleBorder, color: colors.text }]}
              value={newExample}
              onChangeText={setNewExample}
              placeholder="Câu ví dụ thực tế trong công việc"
              placeholderTextColor={colors.textMuted}
            />

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <TouchableOpacity
                style={[styles.presetChip, { borderColor: colors.primary, backgroundColor: colors.primary }]}
                onPress={handleAddWord}
              >
                <Text style={{ color: '#ffffff', fontWeight: '700' }}>+ Lưu từ vào kho</Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={handleResetVocab}>
                <Text style={{ color: colors.textMuted, fontSize: 12 }}>↺ 100 từ TOEIC gốc</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Words List */}
          <ScrollView style={{ flex: 1, paddingHorizontal: 16 }} contentContainerStyle={{ paddingBottom: 30 }}>
            {filteredVocab.map((item) => (
              <View
                key={item.id}
                style={[modalStyles.wordRow, { borderColor: colors.subtleBorder }]}
              >
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={[modalStyles.rowWord, { color: colors.text }]}>{item.word}</Text>
                    {item.topic ? (
                      <View style={[modalStyles.topicBadge, { backgroundColor: colors.primarySoft }]}>
                        <Text style={[modalStyles.topicBadgeText, { color: colors.primary }]}>
                          {item.topic}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  {item.ipa ? (
                    <Text style={{ fontSize: 12, color: colors.textMuted, fontFamily: 'monospace' }}>
                      {item.ipa}
                    </Text>
                  ) : null}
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

      {/* Ant Wardrobe Customization Modal */}
      <Modal visible={showWardrobeModal} animationType="slide" transparent={false}>
        <View style={[modalStyles.manageContainer, { backgroundColor: colors.bg }]}>
          <View style={modalStyles.manageHeader}>
            <View>
              <Text style={[modalStyles.manageTitle, { color: colors.text }]}>
                👑 Tủ Đồ & Ngoại Hình Kiến
              </Text>
              <Text style={{ fontSize: 12, color: colors.textMuted }}>
                Dùng thức ăn tích lũy để mở khóa và trang bị
              </Text>
            </View>
            <TouchableOpacity
              style={modalStyles.manageCloseBtn}
              onPress={() => setShowWardrobeModal(false)}
            >
              <Text style={{ fontSize: 16, color: colors.textSecondary }}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Kho thức ăn tích lũy */}
          <View style={modalStyles.wardrobeBalanceBar}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: '#d97706' }}>
              🌾 Kho thức ăn hiện có: {inventory.totalFoodMg} mg
            </Text>
          </View>

          {/* Category Tabs */}
          <View style={modalStyles.wardrobeTabsRow}>
            {[
              { id: 'skins', label: '🐜 Loài kiến' },
              { id: 'hats', label: '🎩 Mũ & Nón' },
              { id: 'outfits', label: '👕 Trang phục' },
              { id: 'shoes', label: '👟 Giày dép' }
            ].map((tab) => (
              <TouchableOpacity
                key={tab.id}
                style={[
                  modalStyles.wardrobeTabBtn,
                  wardrobeTab === tab.id && { backgroundColor: colors.primary }
                ]}
                onPress={() => setWardrobeTab(tab.id)}
              >
                <Text
                  style={[
                    modalStyles.wardrobeTabText,
                    wardrobeTab === tab.id && { color: '#ffffff', fontWeight: '700' }
                  ]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Item Catalog List */}
          <ScrollView style={{ flex: 1, paddingHorizontal: 16 }} contentContainerStyle={{ paddingBottom: 30 }}>
            {(WARDROBE_CATALOG[wardrobeTab] || []).map((item) => {
              const categoryKey = wardrobeTab === 'skins' ? 'skin' : wardrobeTab === 'hats' ? 'hat' : wardrobeTab === 'outfits' ? 'outfit' : 'shoes';
              const isOwned = inventory.unlockedItems.includes(item.id);
              const isEquipped = inventory.equipped?.[categoryKey] === item.id;
              const canAfford = inventory.totalFoodMg >= item.cost;

              return (
                <View
                  key={item.id}
                  style={[
                    modalStyles.wardrobeItemCard,
                    { borderColor: isEquipped ? colors.primary : colors.subtleBorder },
                    isEquipped && { backgroundColor: colors.primarySoft }
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                    {item.icon ? (
                      <Text style={{ fontSize: 28 }}>{item.icon}</Text>
                    ) : (
                      <View style={[modalStyles.skinColorPreview, { backgroundColor: item.color }]} />
                    )}
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={[modalStyles.wardrobeItemName, { color: colors.text }]}>
                          {item.name}
                        </Text>
                        {item.badge && (
                          <View style={modalStyles.wardrobeItemBadge}>
                            <Text style={modalStyles.wardrobeItemBadgeText}>{item.badge}</Text>
                          </View>
                        )}
                      </View>
                      <Text style={[modalStyles.wardrobeItemDesc, { color: colors.textMuted }]}>
                        {item.desc}
                      </Text>
                    </View>
                  </View>

                  {/* Hành động */}
                  <View style={{ marginLeft: 8 }}>
                    {isEquipped ? (
                      <Text style={{ color: colors.primary, fontWeight: '800', fontSize: 13 }}>
                        ● Đang mặc
                      </Text>
                    ) : isOwned ? (
                      <TouchableOpacity
                        style={[modalStyles.actionEquipBtn, { backgroundColor: colors.primary }]}
                        onPress={() => handleEquipWardrobe(categoryKey, item.id)}
                      >
                        <Text style={modalStyles.actionEquipBtnText}>Mặc</Text>
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity
                        style={[
                          modalStyles.actionUnlockBtn,
                          canAfford ? { backgroundColor: '#f59e0b' } : { backgroundColor: '#cbd5e1' }
                        ]}
                        disabled={!canAfford}
                        onPress={() => handleUnlockWardrobe(item)}
                      >
                        <Text style={modalStyles.actionUnlockBtnText}>
                          {item.cost} mg
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              );
            })}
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
  foodMgPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)'
  },
  foodMgPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#d97706'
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
  foodDynamicCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    backgroundColor: 'rgba(245, 158, 11, 0.08)',
    marginBottom: 14
  },
  foodDynamicIconBox: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2
  },
  foodDynamicName: {
    fontSize: 15,
    fontWeight: '800',
    fontFamily: APP_FONT
  },
  foodWeightBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8
  },
  foodWeightBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    fontFamily: APP_FONT
  },
  foodDynamicDesc: {
    fontSize: 12,
    marginTop: 2,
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
  landscapeArea: {
    backgroundColor: '#fbf5eb',
    height: 190,
    position: 'relative',
    padding: 12,
    justifyContent: 'space-between'
  },
  foodDepotBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 3
  },
  depotIcon: {
    fontSize: 20
  },
  depotTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#92400e'
  },
  depotSub: {
    fontSize: 10,
    color: '#64748b'
  },
  nestBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignSelf: 'flex-end',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 3
  },
  nestIcon: {
    fontSize: 20
  },
  nestTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#451a03'
  },
  nestSub: {
    fontSize: 10,
    color: '#64748b'
  },
  trailPath: {
    position: 'absolute',
    top: 90,
    left: 24,
    right: 24,
    height: 36,
    justifyContent: 'center'
  },
  trailDashedLine: {
    height: 4,
    borderWidth: 2,
    borderColor: '#b45309',
    borderStyle: 'dashed',
    borderRadius: 2
  },
  checkpointDot: {
    position: 'absolute',
    top: 13,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#f59e0b',
    borderWidth: 2,
    borderColor: '#ffffff',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 2
  },
  antRunner: {
    position: 'absolute',
    top: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -16
  },
  antEmoji: {
    fontSize: 24
  },
  antAccessoryHat: {
    fontSize: 12,
    position: 'absolute',
    top: -10
  },
  carriedFoodBubble: {
    position: 'absolute',
    top: -16,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ffffff'
  },
  carriedFoodEmoji: {
    fontSize: 12
  },
  antGearBadges: {
    flexDirection: 'row',
    position: 'absolute',
    bottom: -6
  },
  gearItemText: {
    fontSize: 9
  },
  celebrateEmoji: {
    position: 'absolute',
    top: -18,
    fontSize: 18
  },
  statusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9'
  },
  statusLabel: {
    fontSize: 13,
    fontWeight: '700'
  },
  foodTierTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6
  },
  foodTierTagText: {
    fontSize: 10,
    fontWeight: '800'
  },
  statusDetail: {
    fontSize: 11.5,
    lineHeight: 16
  },
  wardrobeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1.2,
    backgroundColor: '#ffffff'
  },
  wardrobeBtnText: {
    fontSize: 11,
    fontWeight: '800'
  }
});

const modalStyles = StyleSheet.create({
  standbyContainer: {
    flex: 1,
    padding: 16,
    justifyContent: 'space-between'
  },
  standbyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: Platform.OS === 'ios' ? 44 : 20,
    marginBottom: 16
  },
  standbyBadge: {
    fontSize: 11,
    fontWeight: '800',
    color: '#38bdf8',
    letterSpacing: 1
  },
  standbyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#ffffff',
    marginTop: 2
  },
  closeStandbyBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)'
  },
  closeStandbyText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700'
  },
  vocabCard: {
    backgroundColor: '#131b2e',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
    marginVertical: 12
  },
  vocabHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6
  },
  vocabWord: {
    fontSize: 24,
    fontWeight: '800',
    color: '#38bdf8'
  },
  posBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(99, 102, 241, 0.2)'
  },
  posText: {
    fontSize: 11,
    color: '#818cf8',
    fontWeight: '700'
  },
  vocabIpa: {
    fontSize: 14,
    color: '#94a3b8',
    fontFamily: 'monospace',
    marginBottom: 8
  },
  vocabMeaning: {
    fontSize: 16,
    color: '#f8fafc',
    fontWeight: '600',
    marginBottom: 10
  },
  exampleBox: {
    backgroundColor: 'rgba(0,0,0,0.25)',
    padding: 10,
    borderRadius: 10
  },
  exampleLabel: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '700'
  },
  exampleText: {
    fontSize: 13,
    color: '#cbd5e1',
    fontStyle: 'italic',
    marginTop: 2
  },
  standbyActions: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: Platform.OS === 'ios' ? 24 : 16
  },
  nextWordBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: '#3b82f6',
    alignItems: 'center'
  },
  nextWordText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 14
  },
  backAppBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center'
  },
  backAppText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 14
  },
  manageContainer: {
    flex: 1,
    paddingTop: Platform.OS === 'ios' ? 44 : 20
  },
  manageHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 10
  },
  manageTitle: {
    fontSize: 17,
    fontWeight: '800'
  },
  manageCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.05)'
  },
  topicChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.06)'
  },
  topicChipText: {
    fontSize: 12,
    color: '#475569'
  },
  searchInput: {
    ...GLASS_INPUT,
    paddingVertical: 8,
    fontSize: 13
  },
  addBox: {
    marginHorizontal: 16,
    marginBottom: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    backgroundColor: 'rgba(255,255,255,0.7)'
  },
  addBoxTitle: {
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 8
  },
  miniInput: {
    ...GLASS_INPUT,
    paddingVertical: 6,
    paddingHorizontal: 10,
    fontSize: 12
  },
  aiButton: {
    paddingHorizontal: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10
  },
  aiButtonText: {
    fontSize: 12,
    fontWeight: '800'
  },
  wordRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1
  },
  rowWord: {
    fontSize: 15,
    fontWeight: '700'
  },
  topicBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4
  },
  topicBadgeText: {
    fontSize: 10,
    fontWeight: '700'
  },
  rowMeaning: {
    fontSize: 13,
    marginTop: 2
  },
  rowExample: {
    fontSize: 12,
    fontStyle: 'italic',
    marginTop: 2
  },
  deleteWordBtn: {
    padding: 8
  },
  wardrobeBalanceBar: {
    marginHorizontal: 16,
    marginBottom: 10,
    padding: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
    alignItems: 'center'
  },
  wardrobeTabsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 6,
    marginBottom: 12
  },
  wardrobeTabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.06)',
    alignItems: 'center'
  },
  wardrobeTabText: {
    fontSize: 11.5,
    color: '#475569'
  },
  wardrobeItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    backgroundColor: '#ffffff',
    marginBottom: 8
  },
  skinColorPreview: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#ffffff'
  },
  wardrobeItemName: {
    fontSize: 14,
    fontWeight: '700'
  },
  wardrobeItemBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
    backgroundColor: '#f1f5f9'
  },
  wardrobeItemBadgeText: {
    fontSize: 10,
    color: '#64748b',
    fontWeight: '600'
  },
  wardrobeItemDesc: {
    fontSize: 11.5,
    marginTop: 2
  },
  actionEquipBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8
  },
  actionEquipBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700'
  },
  actionUnlockBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8
  },
  actionUnlockBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700'
  }
});
