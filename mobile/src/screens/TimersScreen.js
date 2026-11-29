import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, Alert } from 'react-native';
import * as Notifications from 'expo-notifications';
import { enqueueOfflineAction, mobileApi, refreshNativeWidget } from '../services/api';
import { COLORS, GLASS_CARD, GLASS_INPUT } from '../theme';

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
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 28 }}>
      <Text style={styles.heading}>Hẹn giờ &amp; Thông báo</Text>

      <View style={styles.card}>
        <TextInput
          style={styles.input}
          value={label}
          onChangeText={setLabel}
          placeholder="Nhãn hẹn giờ"
          placeholderTextColor={COLORS.placeholder}
        />
        <TextInput
          style={styles.input}
          value={minutes}
          onChangeText={setMinutes}
          keyboardType="numeric"
          placeholder="Số phút"
          placeholderTextColor={COLORS.placeholder}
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
              <Text style={{ color: COLORS.mint, fontWeight: '700' }}>Xong</Text>
            </TouchableOpacity>
          )}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent', padding: 16 },
  heading: { color: COLORS.text, fontSize: 22, fontWeight: '700', marginBottom: 14 },
  card: { ...GLASS_CARD, marginBottom: 16 },
  input: {
    ...GLASS_INPUT,
    marginBottom: 10
  },
  btn: {
    backgroundColor: COLORS.mint,
    minHeight: 48,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center'
  },
  btnText: { color: '#ffffff', fontWeight: '700', fontSize: 15 },
  item: {
    ...GLASS_CARD,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    marginBottom: 10,
    borderRadius: 18
  },
  itemTitle: { color: COLORS.text, fontSize: 15.5, fontWeight: '500' },
  muted: { color: COLORS.subtle, fontSize: 12.5, marginTop: 4 },
  doneBtn: {
    minHeight: 40,
    paddingHorizontal: 14,
    justifyContent: 'center',
    backgroundColor: COLORS.mintSoft,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.30)',
    borderRadius: 12
  }
});
