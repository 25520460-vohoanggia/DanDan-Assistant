import React, { useMemo, useState } from 'react';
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
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import * as Notifications from 'expo-notifications';
import { enqueueOfflineAction, mobileApi, refreshNativeWidget } from '../services/api';

const ROBOTO = Platform.OS === 'android' ? 'Roboto' : 'System';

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

function getDefaultDate() {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  d.setMinutes(0, 0, 0);
  return d;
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

export default function ScheduleScreen({ schedules, onReload, onOfflineUpdate }) {
  const [title, setTitle] = useState('');
  const [selectedDate, setSelectedDate] = useState(() => getDefaultDate());
  const [priority, setPriority] = useState('important_urgent');
  const [priorityOpen, setPriorityOpen] = useState(false);
  const [sortMode, setSortMode] = useState('time_priority'); // 'time_priority' | 'priority_time'

  // Fallback modal picker for non-Android environments
  const [fallbackModalVisible, setFallbackModalVisible] = useState(false);

  function applyQuickOffset(daysOffset) {
    setSelectedDate((prev) => {
      const next = new Date();
      next.setDate(next.getDate() + daysOffset);
      next.setHours(prev.getHours(), prev.getMinutes(), 0, 0);
      return next;
    });
  }

  function openMaterialTimePicker(baseDate = selectedDate) {
    if (Platform.OS === 'android' && DateTimePickerAndroid?.open) {
      DateTimePickerAndroid.open({
        value: baseDate,
        mode: 'time',
        is24Hour: true,
        onChange: (event, pickedTime) => {
          if (event?.type === 'set' && pickedTime) {
            setSelectedDate((prev) => {
              const merged = new Date(baseDate);
              merged.setHours(pickedTime.getHours(), pickedTime.getMinutes(), 0, 0);
              return merged;
            });
          }
        }
      });
      return;
    }
    setFallbackModalVisible(true);
  }

  function openMaterialDatePicker({ chainTime = true } = {}) {
    if (Platform.OS === 'android' && DateTimePickerAndroid?.open) {
      DateTimePickerAndroid.open({
        value: selectedDate,
        mode: 'date',
        onChange: (event, pickedDate) => {
          if (event?.type === 'set' && pickedDate) {
            const nextDate = new Date(selectedDate);
            nextDate.setFullYear(
              pickedDate.getFullYear(),
              pickedDate.getMonth(),
              pickedDate.getDate()
            );
            setSelectedDate(nextDate);
            if (chainTime) {
              openMaterialTimePicker(nextDate);
            }
          }
        }
      });
      return;
    }
    setFallbackModalVisible(true);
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

          <View style={styles.labelRow}>
            <Text style={styles.fieldLabel}>Thời gian</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <TouchableOpacity style={styles.quickBtn} onPress={() => applyQuickOffset(0)}>
                <Text style={styles.quickBtnText}>Hôm nay</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.quickBtn} onPress={() => applyQuickOffset(1)}>
                <Text style={styles.quickBtnText}>Ngày mai</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Material 3 Outlined DateTimePicker Trigger */}
          <View style={styles.m3PickerRow}>
            <TouchableOpacity
              style={[styles.m3FieldBox, { flex: 1.25 }]}
              onPress={() => openMaterialDatePicker({ chainTime: true })}
              activeOpacity={0.8}
            >
              <Text style={styles.m3FieldLabel}>Ngày / Tháng / Năm</Text>
              <Text style={styles.m3FieldValue}>{formatDateDmy(selectedDate)}</Text>
            </TouchableOpacity>

            <Text style={styles.arrowText}>=&gt;</Text>

            <TouchableOpacity
              style={[styles.m3FieldBox, { flex: 0.9 }]}
              onPress={() => openMaterialTimePicker(selectedDate)}
              activeOpacity={0.8}
            >
              <Text style={styles.m3FieldLabel}>Giờ : Phút</Text>
              <Text style={styles.m3FieldValue}>{formatTimeHm(selectedDate)}</Text>
            </TouchableOpacity>
          </View>

          <Text style={[styles.fieldLabel, { marginTop: 14 }]}>Mức độ ưu tiên</Text>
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

      {/* Non-Android / fallback Material 3 style quick adjuster */}
      <Modal
        visible={fallbackModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setFallbackModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Chọn ngày &amp; giờ (Material 3)</Text>
            <Text style={[styles.muted, { textAlign: 'center', marginBottom: 12 }]}>
              {formatDateDmy(selectedDate)} =&gt; {formatTimeHm(selectedDate)}
            </Text>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
              <TouchableOpacity
                style={styles.stepBtn}
                onPress={() => applyQuickOffset(0)}
              >
                <Text style={styles.stepBtnText}>Hôm nay</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.stepBtn}
                onPress={() => applyQuickOffset(1)}
              >
                <Text style={styles.stepBtnText}>Ngày mai</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.stepBtn}
                onPress={() => setSelectedDate((d) => new Date(d.getTime() + 60 * 60 * 1000))}
              >
                <Text style={styles.stepBtnText}>+1 Giờ</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity style={styles.btn} onPress={() => setFallbackModalVisible(false)}>
              <Text style={styles.btnText}>Xong</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0b1020' },
  container: { flex: 1, padding: 16 },
  heading: { color: '#f8fafc', fontSize: 22, fontWeight: '700', marginBottom: 14, fontFamily: ROBOTO },
  card: {
    backgroundColor: '#131a2e',
    padding: 14,
    borderRadius: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#1e293b'
  },
  fieldLabel: { color: '#cbd5e1', fontSize: 12.5, fontWeight: '700', marginBottom: 6, fontFamily: ROBOTO },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: 6
  },
  quickBtn: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#1b2440',
    borderWidth: 1,
    borderColor: '#334155'
  },
  quickBtnText: { color: '#a5b4fc', fontSize: 11, fontWeight: '700', fontFamily: ROBOTO },
  input: {
    backgroundColor: '#0e1425',
    color: '#fff',
    padding: 12,
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#334155',
    fontFamily: ROBOTO
  },
  m3PickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  m3FieldBox: {
    backgroundColor: '#0e1425',
    borderWidth: 1,
    borderColor: '#4f46e5',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9
  },
  m3FieldLabel: {
    color: '#94a3b8',
    fontSize: 10.5,
    fontWeight: '500',
    marginBottom: 2,
    fontFamily: ROBOTO
  },
  m3FieldValue: {
    color: '#f8fafc',
    fontSize: 15,
    fontWeight: '700',
    fontFamily: ROBOTO
  },
  arrowText: { color: '#818cf8', fontWeight: '700', fontSize: 13, fontFamily: ROBOTO },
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
  btnText: { color: '#fff', fontWeight: '700', fontSize: 15, fontFamily: ROBOTO },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 8
  },
  sortLabel: { color: '#e2e8f0', fontSize: 14, fontWeight: '700', fontFamily: ROBOTO },
  sortToggle: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#131a2e',
    borderWidth: 1,
    borderColor: '#334155'
  },
  sortToggleText: { color: '#a5b4fc', fontSize: 11.5, fontWeight: '700', fontFamily: ROBOTO },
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
  itemTitle: { color: '#f8fafc', fontSize: 15, fontWeight: '700', fontFamily: ROBOTO },
  muted: { color: '#94a3b8', fontSize: 12, marginTop: 4, fontFamily: ROBOTO },
  delBtn: { padding: 8, backgroundColor: 'rgba(239,68,68,0.16)', borderRadius: 8 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.78)',
    justifyContent: 'center',
    padding: 20
  },
  modalCard: {
    backgroundColor: '#131a2e',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#334155'
  },
  modalTitle: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 8,
    textAlign: 'center',
    fontFamily: ROBOTO
  },
  stepBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#0e1425',
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center'
  },
  stepBtnText: { color: '#e2e8f0', fontSize: 12.5, fontWeight: '700', fontFamily: ROBOTO }
});
