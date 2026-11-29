import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import * as Notifications from 'expo-notifications';
import { enqueueOfflineAction, mobileApi, refreshNativeWidget } from '../services/api';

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
  return PRIORITY_OPTIONS.find((p) => p.id === priorityId) || PRIORITY_OPTIONS[2];
}

function getDefaultDateParts() {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  d.setMinutes(0, 0, 0);
  return {
    day: d.getDate(),
    month: d.getMonth() + 1,
    year: d.getFullYear(),
    hour: d.getHours(),
    minute: d.getMinutes()
  };
}

function pad2(n) {
  return String(Number(n) || 0).padStart(2, '0');
}

export default function ScheduleScreen({ schedules, onReload, onOfflineUpdate }) {
  const initial = useMemo(() => getDefaultDateParts(), []);
  const [title, setTitle] = useState('');
  const [day, setDay] = useState(initial.day);
  const [month, setMonth] = useState(initial.month);
  const [year, setYear] = useState(initial.year);
  const [hour, setHour] = useState(initial.hour);
  const [minute, setMinute] = useState(initial.minute);
  const [priority, setPriority] = useState('important_urgent');
  const [sortMode, setSortMode] = useState('time_priority'); // 'time_priority' | 'priority_time'

  const [pickerTarget, setPickerTarget] = useState(null); // null | 'day' | 'month' | 'year' | 'hour' | 'minute'

  function applyQuickOffset(daysOffset) {
    const base = new Date();
    base.setDate(base.getDate() + daysOffset);
    setDay(base.getDate());
    setMonth(base.getMonth() + 1);
    setYear(base.getFullYear());
  }

  function buildTargetDate() {
    const safeYear = Math.max(2024, Math.min(2035, Number(year) || new Date().getFullYear()));
    const safeMonth = Math.max(1, Math.min(12, Number(month) || 1));
    const maxDay = new Date(safeYear, safeMonth, 0).getDate();
    const safeDay = Math.max(1, Math.min(maxDay, Number(day) || 1));
    const safeHour = Math.max(0, Math.min(23, Number(hour) || 0));
    const safeMinute = Math.max(0, Math.min(59, Number(minute) || 0));
    return new Date(safeYear, safeMonth - 1, safeDay, safeHour, safeMinute, 0, 0);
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

    const startDate = buildTargetDate();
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
      const rankA = getPriorityMeta(a.priority).rank;
      const rankB = getPriorityMeta(b.priority).rank;

      if (sortMode === 'priority_time') {
        if (rankA !== rankB) return rankA - rankB;
        return timeA - timeB;
      }
      if (timeA !== timeB) return timeA - timeB;
      return rankA - rankB;
    });
    return list;
  }, [schedules, sortMode]);

  function getPickerChoices() {
    if (pickerTarget === 'day') {
      const maxDay = new Date(year, month, 0).getDate();
      return Array.from({ length: maxDay }, (_, i) => i + 1);
    }
    if (pickerTarget === 'month') return Array.from({ length: 12 }, (_, i) => i + 1);
    if (pickerTarget === 'year') {
      const cur = new Date().getFullYear();
      return Array.from({ length: 6 }, (_, i) => cur + i);
    }
    if (pickerTarget === 'hour') return Array.from({ length: 24 }, (_, i) => i);
    if (pickerTarget === 'minute') return Array.from({ length: 12 }, (_, i) => i * 5);
    return [];
  }

  function applyPickerChoice(val) {
    if (pickerTarget === 'day') setDay(val);
    if (pickerTarget === 'month') setMonth(val);
    if (pickerTarget === 'year') setYear(val);
    if (pickerTarget === 'hour') setHour(val);
    if (pickerTarget === 'minute') setMinute(val);
    setPickerTarget(null);
  }

  const pickerTitleMap = {
    day: 'Chọn Ngày',
    month: 'Chọn Tháng',
    year: 'Chọn Năm',
    hour: 'Chọn Giờ',
    minute: 'Chọn Phút'
  };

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
            <Text style={styles.fieldLabel}>Thời gian (Ngày / Tháng / Năm =&gt; Giờ : Phút)</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <TouchableOpacity style={styles.quickBtn} onPress={() => applyQuickOffset(0)}>
                <Text style={styles.quickBtnText}>Hôm nay</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.quickBtn} onPress={() => applyQuickOffset(1)}>
                <Text style={styles.quickBtnText}>Ngày mai</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.dateFlowBox}>
            <View style={styles.pickerGroup}>
              <TouchableOpacity style={styles.dateBox} onPress={() => setPickerTarget('day')}>
                <Text style={styles.dateBoxLabel}>Ngày</Text>
                <Text style={styles.dateBoxValue}>{pad2(day)}</Text>
              </TouchableOpacity>
              <Text style={styles.sep}>/</Text>
              <TouchableOpacity style={styles.dateBox} onPress={() => setPickerTarget('month')}>
                <Text style={styles.dateBoxLabel}>Tháng</Text>
                <Text style={styles.dateBoxValue}>{pad2(month)}</Text>
              </TouchableOpacity>
              <Text style={styles.sep}>/</Text>
              <TouchableOpacity style={[styles.dateBox, { minWidth: 62 }]} onPress={() => setPickerTarget('year')}>
                <Text style={styles.dateBoxLabel}>Năm</Text>
                <Text style={styles.dateBoxValue}>{year}</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.arrowText}>=&gt;</Text>

            <View style={styles.pickerGroup}>
              <TouchableOpacity style={styles.dateBox} onPress={() => setPickerTarget('hour')}>
                <Text style={styles.dateBoxLabel}>Giờ</Text>
                <Text style={styles.dateBoxValue}>{pad2(hour)}</Text>
              </TouchableOpacity>
              <Text style={styles.sep}>:</Text>
              <TouchableOpacity style={styles.dateBox} onPress={() => setPickerTarget('minute')}>
                <Text style={styles.dateBoxLabel}>Phút</Text>
                <Text style={styles.dateBoxValue}>{pad2(minute)}</Text>
              </TouchableOpacity>
            </View>
          </View>

          <Text style={[styles.fieldLabel, { marginTop: 12 }]}>Mức độ ưu tiên</Text>
          <View style={styles.priorityList}>
            {PRIORITY_OPTIONS.map((opt) => {
              const active = priority === opt.id;
              return (
                <TouchableOpacity
                  key={opt.id}
                  style={[
                    styles.priorityBtn,
                    active && { backgroundColor: opt.bg, borderColor: opt.border }
                  ]}
                  onPress={() => setPriority(opt.id)}
                >
                  <View style={[styles.priorityDot, { backgroundColor: opt.border }]} />
                  <Text style={[styles.priorityText, active && { color: opt.text, fontWeight: '800' }]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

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
            const pMeta = getPriorityMeta(item.priority);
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
                  <Text style={{ color: '#fca5a5', fontSize: 12, fontWeight: '700' }}>Xóa</Text>
                </TouchableOpacity>
              </View>
            );
          })
        )}
      </ScrollView>

      <Modal
        visible={Boolean(pickerTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerTarget(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{pickerTitleMap[pickerTarget] || 'Chọn giá trị'}</Text>
            <ScrollView style={{ maxHeight: 260 }}>
              <View style={styles.choiceGrid}>
                {getPickerChoices().map((val) => (
                  <TouchableOpacity
                    key={val}
                    style={styles.choiceBtn}
                    onPress={() => applyPickerChoice(val)}
                  >
                    <Text style={styles.choiceBtnText}>
                      {pickerTarget === 'year' ? String(val) : pad2(val)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
            <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setPickerTarget(null)}>
              <Text style={styles.muted}>Đóng</Text>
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
  heading: { color: '#f8fafc', fontSize: 22, fontWeight: '800', marginBottom: 14 },
  card: {
    backgroundColor: '#131a2e',
    padding: 14,
    borderRadius: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#1e293b'
  },
  fieldLabel: { color: '#cbd5e1', fontSize: 12.5, fontWeight: '700', marginBottom: 6 },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 6
  },
  quickBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 7,
    backgroundColor: '#1b2440',
    borderWidth: 1,
    borderColor: '#334155'
  },
  quickBtnText: { color: '#a5b4fc', fontSize: 11, fontWeight: '700' },
  input: {
    backgroundColor: '#0e1425',
    color: '#fff',
    padding: 12,
    borderRadius: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#1e293b'
  },
  dateFlowBox: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    backgroundColor: '#0e1425',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#1e293b'
  },
  pickerGroup: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dateBox: {
    backgroundColor: '#131a2e',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    alignItems: 'center',
    minWidth: 44
  },
  dateBoxLabel: { color: '#64748b', fontSize: 9.5, fontWeight: '700' },
  dateBoxValue: { color: '#f8fafc', fontSize: 14, fontWeight: '800' },
  sep: { color: '#64748b', fontWeight: '800', fontSize: 14 },
  arrowText: { color: '#818cf8', fontWeight: '800', fontSize: 13, marginHorizontal: 2 },
  priorityList: { gap: 8, marginBottom: 14 },
  priorityBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#0e1425',
    borderWidth: 1,
    borderColor: '#1e293b'
  },
  priorityDot: { width: 9, height: 9, borderRadius: 5 },
  priorityText: { color: '#cbd5e1', fontSize: 13, fontWeight: '600' },
  btn: { backgroundColor: '#6366f1', padding: 13, borderRadius: 11, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 8
  },
  sortLabel: { color: '#e2e8f0', fontSize: 14, fontWeight: '700' },
  sortToggle: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#131a2e',
    borderWidth: 1,
    borderColor: '#334155'
  },
  sortToggleText: { color: '#a5b4fc', fontSize: 11.5, fontWeight: '700' },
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
    borderRadius: 12,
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
  priorityPillText: { fontSize: 10.5, fontWeight: '700' },
  itemTitle: { color: '#f8fafc', fontSize: 15, fontWeight: '600' },
  muted: { color: '#94a3b8', fontSize: 12, marginTop: 4 },
  delBtn: { padding: 8, backgroundColor: 'rgba(239,68,68,0.16)', borderRadius: 8 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.78)',
    justifyContent: 'center',
    padding: 20
  },
  modalCard: {
    backgroundColor: '#131a2e',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155'
  },
  modalTitle: { color: '#f8fafc', fontSize: 16, fontWeight: '800', marginBottom: 12, textAlign: 'center' },
  choiceGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  choiceBtn: {
    width: 56,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#0e1425',
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center'
  },
  choiceBtnText: { color: '#f8fafc', fontWeight: '700', fontSize: 14 },
  modalCloseBtn: { marginTop: 12, alignItems: 'center', paddingVertical: 6 }
});
