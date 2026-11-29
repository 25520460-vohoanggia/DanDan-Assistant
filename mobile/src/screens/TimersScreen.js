import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, Alert } from 'react-native';
import * as Notifications from 'expo-notifications';
import { enqueueOfflineAction, mobileApi, refreshNativeWidget } from '../services/api';

export default function TimersScreen({ timers, onReload, onOfflineUpdate }) {
  const [label, setLabel] = useState('Hẹn giờ tập trung');
  const [minutes, setMinutes] = useState('25');

  async function scheduleTimerAlarm(timerLabel, durationSeconds) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Hết giờ!',
        body: timerLabel
      },
      trigger: { type: 'timeInterval', seconds: durationSeconds }
    }).catch(() => {});
  }

  async function startTimer(mins, customLabel) {
    const cleanLabel = String(customLabel || label || 'Hẹn giờ').trim();
    const durationSeconds = Math.max(10, Number(mins) * 60);
    const payload = { label: cleanLabel, durationSeconds };

    try {
      await mobileApi.createTimer(payload);
      await scheduleTimerAlarm(cleanLabel, durationSeconds);
      await onReload();
      await refreshNativeWidget();
    } catch (err) {
      if (err?.isNetworkError) {
        await enqueueOfflineAction({ type: 'createTimer', payload });
        await scheduleTimerAlarm(cleanLabel, durationSeconds);
        const optimisticTimer = {
          id: `offline-timer-${Date.now()}`,
          label: cleanLabel,
          durationSeconds,
          targetTime: new Date(Date.now() + durationSeconds * 1000).toISOString(),
          status: 'running'
        };
        if (onOfflineUpdate) {
          await onOfflineUpdate([optimisticTimer, ...timers]);
        }
        Alert.alert('Đã đặt hẹn giờ Offline', 'Bộ đếm vẫn báo chuông đúng giờ và sẽ tự đồng bộ khi có mạng.');
        return;
      }
      Alert.alert('Lỗi', err.message);
    }
  }

  async function handleComplete(id) {
    try {
      await mobileApi.updateTimer(id, { status: 'completed' });
      await onReload();
      await refreshNativeWidget();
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
        return;
      }
      Alert.alert('Lỗi', err.message);
    }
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
