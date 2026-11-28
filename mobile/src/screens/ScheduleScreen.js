import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, Alert } from 'react-native';
import * as Notifications from 'expo-notifications';
import { mobileApi, refreshNativeWidget } from '../services/api';

export default function ScheduleScreen({ schedules, onReload }) {
  const [title, setTitle] = useState('');
  const [hoursFromNow, setHoursFromNow] = useState('1');

  async function handleAdd() {
    if (!title.trim()) return;
    const offsetHours = Math.max(0.1, Number(hoursFromNow) || 1);
    const startDate = new Date(Date.now() + offsetHours * 60 * 60 * 1000);

    try {
      await mobileApi.createSchedule({
        title: title.trim(),
        startTime: startDate.toISOString(),
        category: 'personal',
        reminderMinutes: 15
      });

      const triggerSeconds = Math.max(10, Math.floor((startDate.getTime() - Date.now()) / 1000) - 15 * 60);
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Nhắc nhở lịch hẹn',
          body: title.trim()
        },
        trigger: { type: 'timeInterval', seconds: triggerSeconds }
      }).catch(() => {});

      setTitle('');
      await onReload();
      await refreshNativeWidget();
    } catch (err) {
      Alert.alert('Lỗi', err.message);
    }
  }

  async function handleToggle(item) {
    await mobileApi.updateSchedule(item.id, { isCompleted: !item.isCompleted });
    await onReload();
    await refreshNativeWidget();
  }

  async function handleDelete(id) {
    await mobileApi.deleteSchedule(id);
    await onReload();
    await refreshNativeWidget();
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
