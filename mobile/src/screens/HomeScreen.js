import React from 'react';
import { ScrollView, View, Text, StyleSheet, RefreshControl } from 'react-native';

export default function HomeScreen({ user, weather, schedules, timers, refreshing, onRefresh }) {
  const upcoming = schedules.filter((s) => !s.isCompleted).slice(0, 5);
  const runningTimers = timers.filter((t) => t.status === 'running');

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#6366f1" />}
    >
      <Text style={styles.greeting}>Xin chào, {user.fullName}</Text>
      <Text style={styles.sub}>Đồng bộ Cloud & Widget màn hình ngoài</Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Thời tiết — {weather?.city || user.city}</Text>
        {weather ? (
          <>
            <Text style={styles.temp}>{Math.round(weather.current.tempC)}°C</Text>
            <Text style={styles.desc}>{weather.current.description} • Độ ẩm {weather.current.humidity}%</Text>
            <View style={styles.adviceBox}>
              <Text style={styles.adviceTitle}>{weather.advice.headline}</Text>
              <Text style={styles.adviceDetail}>{weather.advice.detail}</Text>
            </View>
          </>
        ) : (
          <Text style={styles.muted}>Đang tải thời tiết...</Text>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Lịch sắp tới ({upcoming.length})</Text>
        {upcoming.length === 0 ? (
          <Text style={styles.muted}>Không có lịch hẹn nào sắp tới.</Text>
        ) : (
          upcoming.map((item) => (
            <View key={item.id} style={styles.row}>
              <Text style={styles.rowTitle}>{item.title}</Text>
              <Text style={styles.muted}>{new Date(item.startTime).toLocaleString('vi-VN')}</Text>
            </View>
          ))
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Bộ hẹn giờ đang chạy ({runningTimers.length})</Text>
        {runningTimers.length === 0 ? (
          <Text style={styles.muted}>Không có bộ đếm giờ đang chạy.</Text>
        ) : (
          runningTimers.map((t) => (
            <View key={t.id} style={styles.row}>
              <Text style={styles.rowTitle}>{t.label}</Text>
              <Text style={styles.muted}>Kết thúc lúc: {new Date(t.targetTime).toLocaleTimeString('vi-VN')}</Text>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0b1020', padding: 16 },
  greeting: { color: '#f8fafc', fontSize: 22, fontWeight: '800' },
  sub: { color: '#94a3b8', fontSize: 13, marginBottom: 16 },
  card: {
    backgroundColor: '#131a2e',
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#1e293b'
  },
  cardTitle: { color: '#a5b4fc', fontSize: 14, fontWeight: '700', marginBottom: 8 },
  temp: { color: '#ffffff', fontSize: 36, fontWeight: '800' },
  desc: { color: '#cbd5e1', fontSize: 14, marginTop: 2 },
  adviceBox: { marginTop: 12, padding: 10, borderRadius: 10, backgroundColor: 'rgba(99, 102, 241, 0.16)' },
  adviceTitle: { color: '#e0e7ff', fontWeight: '700', fontSize: 13 },
  adviceDetail: { color: '#94a3b8', fontSize: 12, marginTop: 4 },
  row: { paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#1e293b' },
  rowTitle: { color: '#f8fafc', fontWeight: '600', fontSize: 15 },
  muted: { color: '#94a3b8', fontSize: 12, marginTop: 2 }
});
