import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, Alert } from 'react-native';
import * as Notifications from 'expo-notifications';
import { enqueueOfflineAction, mobileApi, refreshNativeWidget } from '../services/api';

export default function ScheduleScreen({ schedules, onReload, onOfflineUpdate }) {
  const [title, setTitle] = useState('');
  const [hoursFromNow, setHoursFromNow] = useState('1');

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

  async function handleAdd() {
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    const offsetHours = Math.max(0.1, Number(hoursFromNow) || 1);
    const startDate = new Date(Date.now() + offsetHours * 60 * 60 * 1000);
    const payload = {
      title: cleanTitle,
      startTime: startDate.toISOString(),
      category: 'personal',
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

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.heading}>Lịch hẹn & Nhắc nhở</Text>

      <View style={styles.card}>
        <TextInput
          style={styles.input}
          placeholder="Tên lịch hẹn..."
          placeholderTextColor="#64748b"
          value={title}
          onChangeText={setTitle}
        />
        <TextInput
          style={styles.input}
          placeholder="Bắt đầu sau bao nhiêu giờ (vd: 1)"
          placeholderTextColor="#64748b"
          keyboardType="numeric"
          value={hoursFromNow}
          onChangeText={setHoursFromNow}
        />
        <TouchableOpacity style={styles.btn} onPress={handleAdd}>
          <Text style={styles.btnText}>+ Thêm lịch hẹn & Đặt thông báo</Text>
        </TouchableOpacity>
      </View>

      {schedules.map((item) => (
        <View key={item.id} style={[styles.item, item.isCompleted && { opacity: 0.55 }]}>
          <TouchableOpacity style={{ flex: 1 }} onPress={() => handleToggle(item)}>
            <Text style={[styles.itemTitle, item.isCompleted && { textDecorationLine: 'line-through' }]}>
              {item.isCompleted ? '✓ ' : '○ '} {item.title}
            </Text>
            <Text style={styles.muted}>{new Date(item.startTime).toLocaleString('vi-VN')}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => handleDelete(item.id)} style={styles.delBtn}>
            <Text style={{ color: '#fca5a5', fontSize: 12 }}>Xóa</Text>
          </TouchableOpacity>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0b1020', padding: 16 },
  heading: { color: '#f8fafc', fontSize: 22, fontWeight: '800', marginBottom: 14 },
  card: { backgroundColor: '#131a2e', padding: 14, borderRadius: 14, marginBottom: 16 },
  input: {
    backgroundColor: '#0e1425',
    color: '#fff',
    padding: 12,
    borderRadius: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#1e293b'
  },
  btn: { backgroundColor: '#6366f1', padding: 12, borderRadius: 10, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '700' },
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
  itemTitle: { color: '#f8fafc', fontSize: 15, fontWeight: '600' },
  muted: { color: '#94a3b8', fontSize: 12, marginTop: 4 },
  delBtn: { padding: 8, backgroundColor: 'rgba(239,68,68,0.16)', borderRadius: 8 }
});
