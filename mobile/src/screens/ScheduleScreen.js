import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import * as Notifications from 'expo-notifications';
import { enqueueOfflineAction, mobileApi, refreshNativeWidget } from '../services/api';

const ROBOTO = Platform.OS === 'android' ? 'Roboto' : 'System';
const WHEEL_ITEM_HEIGHT = 44;
const WHEEL_VISIBLE_COUNT = 5;
const WHEEL_PADDING = WHEEL_ITEM_HEIGHT * 2;

const PRIORITY_OPTIONS = [
  {
    id: 'important_urgent',
    label: 'Quan trọng & khẩn cấp',
    rank: 1,
    bg: 'rgba(239, 68, 68, 0.2)',
    border: '#ef4444',
    text: '#fca5a5'
  },
  {
    id: 'not_important_urgent',
    label: 'Không quan trọng & khẩn cấp',
    rank: 2,
    bg: 'rgba(245, 158, 11, 0.2)',
    border: '#f59e0b',
    text: '#fcd34d'
  },
  {
    id: 'other',
    label: 'Khác',
    rank: 3,
    bg: 'rgba(148, 163, 184, 0.16)',
    border: '#64748b',
    text: '#cbd5e1'
  }
];

function getPriorityMeta(priorityId) {
  return PRIORITY_OPTIONS.find((p) => p.id === priorityId) || PRIORITY_OPTIONS[0];
}

function pad2(n) {
  return String(Number(n) || 0).padStart(2, '0');
}

function formatDateDmy(date) {
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()}`;
}

function formatTimeHm(date) {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

function clampDay(year, month, day) {
  const maxDay = new Date(year, month, 0).getDate();
  return Math.max(1, Math.min(maxDay, day));
}

function WheelColumn({ label, values, selectedValue, onSelect, formatItem = pad2 }) {
  const scrollRef = useRef(null);
  const selectedIndex = Math.max(0, values.indexOf(selectedValue));

  useEffect(() => {
    const timer = setTimeout(() => {
      scrollRef.current?.scrollTo({
        y: selectedIndex * WHEEL_ITEM_HEIGHT,
        animated: false
      });
    }, 30);
    return () => clearTimeout(timer);
  }, [selectedIndex, values.length]);

  function commitScrollOffset(offsetY) {
    const idx = Math.max(0, Math.min(values.length - 1, Math.round(offsetY / WHEEL_ITEM_HEIGHT)));
    const nextVal = values[idx];
    if (nextVal !== undefined && nextVal !== selectedValue) {
      onSelect(nextVal);
    }
  }

  return (
    <View style={styles.wheelCol}>
      <Text style={styles.wheelColLabel}>{label}</Text>
      <View style={styles.wheelViewport}>
        <View pointerEvents="none" style={styles.wheelHighlightBand} />
        <ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          snapToInterval={WHEEL_ITEM_HEIGHT}
          decelerationRate="fast"
          nestedScrollEnabled
          contentContainerStyle={{ paddingVertical: WHEEL_PADDING }}
          onMomentumScrollEnd={(e) => commitScrollOffset(e.nativeEvent.contentOffset.y)}
          onScrollEndDrag={(e) => commitScrollOffset(e.nativeEvent.contentOffset.y)}
        >
          {values.map((val, idx) => {
            const active = val === selectedValue;
            return (
              <TouchableOpacity
                key={val}
                style={styles.wheelItem}
                activeOpacity={0.75}
                onPress={() => {
                  onSelect(val);
                  scrollRef.current?.scrollTo({
                    y: idx * WHEEL_ITEM_HEIGHT,
                    animated: true
                  });
                }}
              >
                <Text style={[styles.wheelItemText, active && styles.wheelItemTextActive]}>
                  {formatItem(val)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
    </View>
  );
}

export default function ScheduleScreen({ schedules, onReload, onOfflineUpdate }) {
  const [title, setTitle] = useState('');
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [priority, setPriority] = useState('important_urgent');
  const [priorityOpen, setPriorityOpen] = useState(false);
  const [sortMode, setSortMode] = useState('time_priority'); // 'time_priority' | 'priority_time'

  // 'date' | 'time' | null
  const [wheelModalMode, setWheelModalMode] = useState(null);
  const [draftDay, setDraftDay] = useState(selectedDate.getDate());
  const [draftMonth, setDraftMonth] = useState(selectedDate.getMonth() + 1);
  const [draftYear, setDraftYear] = useState(selectedDate.getFullYear());
  const [draftHour, setDraftHour] = useState(selectedDate.getHours());
  const [draftMinute, setDraftMinute] = useState(selectedDate.getMinutes());

  function openDateWheel() {
    setDraftDay(selectedDate.getDate());
    setDraftMonth(selectedDate.getMonth() + 1);
    setDraftYear(selectedDate.getFullYear());
    setWheelModalMode('date');
  }

  function openTimeWheel() {
    setDraftHour(selectedDate.getHours());
    setDraftMinute(selectedDate.getMinutes());
    setWheelModalMode('time');
  }

  function confirmWheelSelection() {
    if (wheelModalMode === 'date') {
      const safeDay = clampDay(draftYear, draftMonth, draftDay);
      const next = new Date(selectedDate);
      next.setFullYear(draftYear, draftMonth - 1, safeDay);
      setSelectedDate(next);
    } else if (wheelModalMode === 'time') {
      const next = new Date(selectedDate);
      next.setHours(draftHour, draftMinute, 0, 0);
      setSelectedDate(next);
    }
    setWheelModalMode(null);
  }

  async function scheduleLocalAlarm(itemTitle, startDate) {
    const triggerSeconds = Math.max(10, Math.floor((startDate.getTime() - Date.now()) / 1000) - 15 * 60);
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Nhắc nhở lịch hẹn',
        body: itemTitle
      },
      trigger: { type: 'timeInterval', seconds: triggerSeconds }
    }).catch(() => {});
  }

  async function handleCreate() {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      Alert.alert('Thiếu tên lịch hẹn', 'Vui lòng nhập tên lịch hẹn.');
      return;
    }

    const startDate = new Date(selectedDate);
    startDate.setSeconds(0, 0);

    const payload = {
      title: cleanTitle,
      startTime: startDate.toISOString(),
      category: priority === 'important_urgent' ? 'work' : 'personal',
      priority,
      reminderMinutes: 15
    };

    try {
      await mobileApi.createSchedule(payload);
      await scheduleLocalAlarm(cleanTitle, startDate);
      setTitle('');
      setSelectedDate(new Date());
      setPriority('important_urgent');
      setPriorityOpen(false);
      await onReload();
      await refreshNativeWidget();
    } catch (err) {
      if (err?.isNetworkError) {
        await enqueueOfflineAction({ type: 'createSchedule', payload });
        await scheduleLocalAlarm(cleanTitle, startDate);
        const optimisticItem = {
          id: `offline-${Date.now()}`,
          ...payload,
          isCompleted: false
        };
        setTitle('');
        setSelectedDate(new Date());
        setPriority('important_urgent');
        setPriorityOpen(false);
        if (onOfflineUpdate) {
          await onOfflineUpdate([optimisticItem, ...schedules]);
        }
        Alert.alert('Đã lưu Offline', 'Lịch hẹn đã lưu trên máy và sẽ tự đồng bộ khi có mạng/4G.');
        return;
      }
      Alert.alert('Lỗi', err.message);
    }
  }

  async function handleToggle(item) {
    const nextCompleted = !item.isCompleted;
    try {
      await mobileApi.updateSchedule(item.id, { isCompleted: nextCompleted });
      await onReload();
      await refreshNativeWidget();
    } catch (err) {
      if (err?.isNetworkError) {
        if (!String(item.id).startsWith('offline-')) {
          await enqueueOfflineAction({
            type: 'updateSchedule',
            targetId: item.id,
            payload: { isCompleted: nextCompleted }
          });
        }
        if (onOfflineUpdate) {
          await onOfflineUpdate(
            schedules.map((s) => (s.id === item.id ? { ...s, isCompleted: nextCompleted } : s))
          );
        }
        return;
      }
      Alert.alert('Lỗi', err.message);
    }
  }

  async function handleDelete(id) {
    try {
      await mobileApi.deleteSchedule(id);
      await onReload();
      await refreshNativeWidget();
    } catch (err) {
      if (err?.isNetworkError) {
        if (!String(id).startsWith('offline-')) {
          await enqueueOfflineAction({ type: 'deleteSchedule', targetId: id });
        }
        if (onOfflineUpdate) {
          await onOfflineUpdate(schedules.filter((s) => s.id !== id));
        }
        return;
      }
      Alert.alert('Lỗi', err.message);
    }
  }

  const sortedSchedules = useMemo(() => {
    const list = Array.isArray(schedules) ? [...schedules] : [];
    list.sort((a, b) => {
      if (Boolean(a.isCompleted) !== Boolean(b.isCompleted)) {
        return a.isCompleted ? 1 : -1;
      }
      const timeA = Date.parse(a.startTime) || 0;
      const timeB = Date.parse(b.startTime) || 0;
      const rankA = getPriorityMeta(a.priority || 'other').rank;
      const rankB = getPriorityMeta(b.priority || 'other').rank;

      if (sortMode === 'priority_time') {
        if (rankA !== rankB) return rankA - rankB;
        return timeA - timeB;
      }
      if (timeA !== timeB) return timeA - timeB;
      return rankA - rankB;
    });
    return list;
  }, [schedules, sortMode]);

  const activePriorityMeta = getPriorityMeta(priority);
  const currentYear = new Date().getFullYear();
  const yearOptions = useMemo(
    () => Array.from({ length: 10 }, (_, i) => currentYear - 1 + i),
    [currentYear]
  );
  const monthOptions = useMemo(() => Array.from({ length: 12 }, (_, i) => i + 1), []);
  const maxDaysInDraft = new Date(draftYear, draftMonth, 0).getDate();
  const dayOptions = useMemo(
    () => Array.from({ length: maxDaysInDraft }, (_, i) => i + 1),
    [maxDaysInDraft]
  );
  const hourOptions = useMemo(() => Array.from({ length: 24 }, (_, i) => i), []);
  const minuteOptions = useMemo(() => Array.from({ length: 60 }, (_, i) => i), []);

  return (
    <View style={styles.root}>
      <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 28 }}>
        <Text style={styles.heading}>Lịch hẹn</Text>

        <View style={styles.card}>
          <Text style={styles.fieldLabel}>Lịch hẹn</Text>
          <TextInput
            style={styles.input}
            placeholder="Nhập tên lịch hẹn..."
            placeholderTextColor="#64748b"
            value={title}
            onChangeText={setTitle}
          />

          <Text style={styles.fieldLabel}>Thời gian</Text>
          <View style={styles.pickerSplitRow}>
            <TouchableOpacity
              style={[styles.pickerBox, { flex: 1.15 }]}
              onPress={openDateWheel}
              activeOpacity={0.82}
            >
              <Text style={styles.pickerBoxLabel}>Ngày / Tháng / Năm</Text>
              <Text style={styles.pickerBoxValue}>{formatDateDmy(selectedDate)}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.pickerBox, { flex: 0.85 }]}
              onPress={openTimeWheel}
              activeOpacity={0.82}
            >
              <Text style={styles.pickerBoxLabel}>Thời gian</Text>
              <Text style={styles.pickerBoxValue}>{formatTimeHm(selectedDate)}</Text>
            </TouchableOpacity>
          </View>

          <Text style={[styles.fieldLabel, { marginTop: 12 }]}>Mức độ ưu tiên</Text>
          <TouchableOpacity
            style={[styles.dropdownTrigger, { borderColor: activePriorityMeta.border }]}
            onPress={() => setPriorityOpen((v) => !v)}
            activeOpacity={0.85}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1 }}>
              <View style={[styles.priorityDot, { backgroundColor: activePriorityMeta.border }]} />
              <Text style={[styles.dropdownValue, { color: activePriorityMeta.text }]}>
                {activePriorityMeta.label}
              </Text>
            </View>
            <Text style={styles.dropdownChevron}>{priorityOpen ? '▲' : '▼'}</Text>
          </TouchableOpacity>

          {priorityOpen && (
            <View style={styles.dropdownMenu}>
              {PRIORITY_OPTIONS.map((opt) => {
                const selected = priority === opt.id;
                return (
                  <TouchableOpacity
                    key={opt.id}
                    style={[
                      styles.dropdownOption,
                      selected && { backgroundColor: opt.bg }
                    ]}
                    onPress={() => {
                      setPriority(opt.id);
                      setPriorityOpen(false);
                    }}
                  >
                    <View style={[styles.priorityDot, { backgroundColor: opt.border }]} />
                    <Text
                      style={[
                        styles.dropdownOptionText,
                        selected && { color: opt.text, fontWeight: '700' }
                      ]}
                    >
                      {opt.label}
                    </Text>
                    {selected ? <Text style={[styles.checkMark, { color: opt.text }]}>✓</Text> : null}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          <TouchableOpacity style={styles.btn} onPress={handleCreate}>
            <Text style={styles.btnText}>Tạo lịch hẹn</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.sortRow}>
          <Text style={styles.sortLabel}>Danh sách lịch hẹn ({sortedSchedules.length})</Text>
          <TouchableOpacity
            style={styles.sortToggle}
            onPress={() =>
              setSortMode((m) => (m === 'time_priority' ? 'priority_time' : 'time_priority'))
            }
          >
            <Text style={styles.sortToggleText}>
              {sortMode === 'time_priority' ? 'Xếp: Thời gian → Ưu tiên' : 'Xếp: Ưu tiên → Thời gian'}
            </Text>
          </TouchableOpacity>
        </View>

        {sortedSchedules.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.muted}>Chưa có lịch hẹn nào.</Text>
          </View>
        ) : (
          sortedSchedules.map((item) => {
            const pMeta = getPriorityMeta(item.priority || 'other');
            return (
              <View key={item.id} style={[styles.item, item.isCompleted && { opacity: 0.55 }]}>
                <TouchableOpacity style={{ flex: 1 }} onPress={() => handleToggle(item)}>
                  <View style={[styles.priorityPill, { backgroundColor: pMeta.bg }]}>
                    <Text style={[styles.priorityPillText, { color: pMeta.text }]}>{pMeta.label}</Text>
                  </View>
                  <Text style={[styles.itemTitle, item.isCompleted && { textDecorationLine: 'line-through' }]}>
                    {item.isCompleted ? '✓ ' : '○ '} {item.title}
                  </Text>
                  <Text style={styles.muted}>
                    {new Date(item.startTime).toLocaleString('vi-VN', {
                      hour: '2-digit',
                      minute: '2-digit',
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric'
                    })}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => handleDelete(item.id)} style={styles.delBtn}>
                  <Text style={{ color: '#fca5a5', fontSize: 12, fontWeight: '700', fontFamily: ROBOTO }}>
                    Xóa
                  </Text>
                </TouchableOpacity>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Scrollable Wheel Picker Modal */}
      <Modal
        visible={Boolean(wheelModalMode)}
        transparent
        animationType="fade"
        onRequestClose={() => setWheelModalMode(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {wheelModalMode === 'date' ? 'Chọn Ngày / Tháng / Năm' : 'Chọn Thời gian'}
            </Text>

            {wheelModalMode === 'date' ? (
              <View style={styles.wheelRow}>
                <WheelColumn
                  label="Ngày"
                  values={dayOptions}
                  selectedValue={clampDay(draftYear, draftMonth, draftDay)}
                  onSelect={setDraftDay}
                />
                <WheelColumn
                  label="Tháng"
                  values={monthOptions}
                  selectedValue={draftMonth}
                  onSelect={(nextMonth) => {
                    setDraftMonth(nextMonth);
                    setDraftDay((d) => clampDay(draftYear, nextMonth, d));
                  }}
                />
                <WheelColumn
                  label="Năm"
                  values={yearOptions}
                  selectedValue={draftYear}
                  formatItem={(v) => String(v)}
                  onSelect={(nextYear) => {
                    setDraftYear(nextYear);
                    setDraftDay((d) => clampDay(nextYear, draftMonth, d));
                  }}
                />
              </View>
            ) : (
              <View style={styles.wheelRow}>
                <WheelColumn
                  label="Giờ"
                  values={hourOptions}
                  selectedValue={draftHour}
                  onSelect={setDraftHour}
                />
                <WheelColumn
                  label="Phút"
                  values={minuteOptions}
                  selectedValue={draftMinute}
                  onSelect={setDraftMinute}
                />
              </View>
            )}

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setWheelModalMode(null)}>
                <Text style={styles.cancelBtnText}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmBtn} onPress={confirmWheelSelection}>
                <Text style={styles.btnText}>Xong</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0b1020' },
  container: { flex: 1, padding: 14 },
  heading: { color: '#f8fafc', fontSize: 21, fontWeight: '700', marginBottom: 12, fontFamily: ROBOTO },
  card: {
    backgroundColor: '#131a2e',
    padding: 14,
    borderRadius: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#1e293b'
  },
  fieldLabel: { color: '#cbd5e1', fontSize: 12.5, fontWeight: '700', marginBottom: 6, fontFamily: ROBOTO },
  input: {
    backgroundColor: '#0e1425',
    color: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#334155',
    fontSize: 14,
    fontFamily: ROBOTO
  },
  pickerSplitRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 10
  },
  pickerBox: {
    backgroundColor: '#0e1425',
    borderWidth: 1,
    borderColor: '#4f46e5',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    justifyContent: 'center'
  },
  pickerBoxLabel: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '500',
    marginBottom: 2,
    fontFamily: ROBOTO
  },
  pickerBoxValue: {
    color: '#f8fafc',
    fontSize: 15.5,
    fontWeight: '700',
    fontFamily: ROBOTO
  },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0e1425',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12
  },
  priorityDot: { width: 9, height: 9, borderRadius: 5 },
  dropdownValue: { fontSize: 13.5, fontWeight: '700', fontFamily: ROBOTO },
  dropdownChevron: { color: '#94a3b8', fontSize: 11, fontFamily: ROBOTO },
  dropdownMenu: {
    marginTop: 6,
    backgroundColor: '#0e1425',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 12,
    overflow: 'hidden'
  },
  dropdownOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b'
  },
  dropdownOptionText: { color: '#cbd5e1', fontSize: 13, flex: 1, fontFamily: ROBOTO },
  checkMark: { fontSize: 14, fontWeight: '700', fontFamily: ROBOTO },
  btn: {
    backgroundColor: '#6366f1',
    padding: 13,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 14
  },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 14.5, fontFamily: ROBOTO },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 8
  },
  sortLabel: { color: '#e2e8f0', fontSize: 13.5, fontWeight: '700', fontFamily: ROBOTO },
  sortToggle: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#131a2e',
    borderWidth: 1,
    borderColor: '#334155'
  },
  sortToggleText: { color: '#a5b4fc', fontSize: 11, fontWeight: '700', fontFamily: ROBOTO },
  emptyCard: {
    backgroundColor: '#131a2e',
    padding: 18,
    borderRadius: 12,
    alignItems: 'center'
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#131a2e',
    padding: 14,
    borderRadius: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#1e293b'
  },
  priorityPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 5
  },
  priorityPillText: { fontSize: 10.5, fontWeight: '700', fontFamily: ROBOTO },
  itemTitle: { color: '#f8fafc', fontSize: 14.5, fontWeight: '700', fontFamily: ROBOTO },
  muted: { color: '#94a3b8', fontSize: 12, marginTop: 4, fontFamily: ROBOTO },
  delBtn: { padding: 8, backgroundColor: 'rgba(239,68,68,0.16)', borderRadius: 8 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.8)',
    justifyContent: 'center',
    padding: 20
  },
  modalCard: {
    backgroundColor: '#131a2e',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155'
  },
  modalTitle: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
    textAlign: 'center',
    fontFamily: ROBOTO
  },
  wheelRow: {
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'center'
  },
  wheelCol: {
    flex: 1,
    alignItems: 'center'
  },
  wheelColLabel: {
    color: '#94a3b8',
    fontSize: 11.5,
    fontWeight: '700',
    marginBottom: 6,
    fontFamily: ROBOTO
  },
  wheelViewport: {
    width: '100%',
    height: WHEEL_ITEM_HEIGHT * WHEEL_VISIBLE_COUNT,
    backgroundColor: '#0e1425',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1e293b',
    overflow: 'hidden',
    position: 'relative'
  },
  wheelHighlightBand: {
    position: 'absolute',
    left: 6,
    right: 6,
    top: WHEEL_ITEM_HEIGHT * 2,
    height: WHEEL_ITEM_HEIGHT,
    borderRadius: 10,
    backgroundColor: 'rgba(99, 102, 241, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(129, 140, 248, 0.45)'
  },
  wheelItem: {
    height: WHEEL_ITEM_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center'
  },
  wheelItemText: {
    color: '#64748b',
    fontSize: 16,
    fontWeight: '500',
    fontFamily: ROBOTO
  },
  wheelItemTextActive: {
    color: '#ffffff',
    fontSize: 19,
    fontWeight: '700',
    fontFamily: ROBOTO
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#1e293b',
    alignItems: 'center'
  },
  cancelBtnText: { color: '#cbd5e1', fontSize: 14, fontWeight: '700', fontFamily: ROBOTO },
  confirmBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#6366f1',
    alignItems: 'center'
  }
});
