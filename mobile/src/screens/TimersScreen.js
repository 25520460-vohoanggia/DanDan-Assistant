import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import * as Notifications from 'expo-notifications';
import { mobileApi, refreshNativeWidget } from '../services/api';

export default function TimersScreen({ timers, onReload }) {
  const [label, setLabel] = useState('Hẹn giờ tập trung');
  const [minutes, setMinutes] = useState('25');

  async function startTimer(mins, customLabel) {
    const durationSeconds = Math.max(10, Number(mins) * 60);
    await mobileApi.createTimer({
      label: customLabel || label,
      durationSeconds
    });

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Hết giờ!',
        body: customLabel || label
      },
      trigger: { type: 'timeInterval', seconds: durationSeconds }
    }).catch(() => {});

    await onReload();
    await refreshNativeWidget();
  }

  async function handleComplete(id) {
    await mobileApi.updateTimer(id, { status: 'completed' });
    await onReload();
    await refreshNativeWidget();
  }

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.heading}>Hẹn giờ & Thông báo</Text>

      <View style={styles.card}>
        <TextInput
          style={styles.input}
          value={label}
          onChangeText={setLabel}
          placeholder="Nhãn hẹn giờ"
          placeholderTextColor="#64748b"
        />
        <TextInput
          style={styles.input}
          value={minutes}
          onChangeText={setMinutes}
          keyboardType="numeric"
          placeholder="Số phút"
          placeholderTextColor="#64748b"
        />
        <TouchableOpacity style={styles.btn} onPress={() => startTimer(minutes, label)}>
          <Text style={styles.btnText}>Bắt đầu đếm ngược</Text>
        </TouchableOpacity>
      </View>

      {timers.map((t) => (
        <View key={t.id} style={styles.item}>
          <View style={{ flex: 1 }}>
            <Text style={styles.itemTitle}>{t.label}</Text>
            <Text style={styles.muted}>
              {t.status === 'completed'
                ? 'Đã hoàn thành'
                : `Báo lúc: ${new Date(t.targetTime).toLocaleTimeString('vi-VN')}`}
            </Text>
          </View>
          {t.status !== 'completed' && (
            <TouchableOpacity style={styles.doneBtn} onPress={() => handleComplete(t.id)}>
              <Text style={{ color: '#6ee7b7', fontWeight: '600' }}>Xong</Text>
            </TouchableOpacity>
          )}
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
  btn: { backgroundColor: '#10b981', padding: 12, borderRadius: 10, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '700' },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#131a2e',
    padding: 14,
    borderRadius: 12,
    marginBottom: 10
  },
  itemTitle: { color: '#f8fafc', fontSize: 15, fontWeight: '600' },
  muted: { color: '#94a3b8', fontSize: 12, marginTop: 4 },
  doneBtn: { padding: 8, backgroundColor: 'rgba(16,185,129,0.16)', borderRadius: 8 }
});
