import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { COLORS, GLASS_CARD } from '../theme';

export default function HomeScreen({ user, weather, schedules, timers, refreshing, onRefresh }) {
  const upcoming = schedules.filter((s) => !s.isCompleted).slice(0, 5);
  const runningTimers = timers.filter((t) => t.status === 'running');

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 28 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
    >
      <Text style={styles.greeting}>Xin chào, {user.fullName}</Text>
      <Text style={styles.sub}>Đồng bộ Cloud &amp; Widget màn hình ngoài</Text>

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

            {/* DỰ BÁO THEO GIỜ - TRƯỢT SANG TRÁI ĐỂ XEM TIẾP */}
            {weather.upcomingHours && weather.upcomingHours.length > 0 && (
              <View style={{ marginTop: 14 }}>
                <Text style={styles.hourlyHeading}>Dự báo theo giờ (Trượt để xem):</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8, paddingVertical: 4 }}
                >
                  {weather.upcomingHours.map((h, idx) => {
                    const timeStr = h.time ? (h.time.includes('T') ? h.time.split('T')[1].slice(0, 5) : h.time.slice(11, 16)) : '--:--';
                    const isFirst = idx === 0;
                    return (
                      <View
                        key={h.time || idx}
                        style={[
                          styles.hourTile,
                          isFirst && { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft }
                        ]}
                      >
                        <Text style={[styles.hourTileTime, isFirst && { color: COLORS.primary, fontWeight: '700' }]}>
                          {isFirst ? 'Bây giờ' : timeStr}
                        </Text>
                        <Text style={{ fontSize: 18, marginVertical: 3 }}>
                          {h.rainProb > 40 ? '🌧️' : (h.icon?.includes('rain') ? '🌦️' : '☀️')}
                        </Text>
                        <Text style={styles.hourTileTemp}>{Math.round(h.tempC)}°</Text>
                        <Text style={[styles.hourTileRain, h.rainProb > 30 && { color: '#0284c7', fontWeight: '700' }]}>
                          {h.rainProb > 0 ? `Mưa ${h.rainProb}%` : 'Khô ráo'}
                        </Text>
                      </View>
                    );
                  })}
                </ScrollView>
              </View>
            )}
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
  container: { flex: 1, backgroundColor: 'transparent', padding: 16 },
  greeting: { color: COLORS.text, fontSize: 22, fontWeight: '700' },
  sub: { color: COLORS.muted, fontSize: 13, marginBottom: 16 },
  card: {
    ...GLASS_CARD
  },
  cardTitle: { color: COLORS.primary, fontSize: 14, fontWeight: '700', marginBottom: 8 },
  temp: { color: COLORS.text, fontSize: 38, fontWeight: '700' },
  desc: { color: COLORS.muted, fontSize: 14, marginTop: 2 },
  adviceBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 14,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.violetBorder
  },
  adviceTitle: { color: COLORS.text, fontWeight: '700', fontSize: 13.5 },
  adviceDetail: { color: COLORS.muted, fontSize: 12.5, marginTop: 4, lineHeight: 18 },
  hourlyHeading: { fontSize: 11, fontWeight: '700', color: COLORS.muted, textTransform: 'uppercase', marginBottom: 8, letterSpacing: 0.5 },
  hourTile: {
    width: 68,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 14,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.subtleBorder,
    alignItems: 'center',
    justifyContent: 'center'
  },
  hourTileTime: { fontSize: 11, color: COLORS.muted, fontWeight: '600' },
  hourTileTemp: { fontSize: 14, fontWeight: '800', color: COLORS.text, marginVertical: 1 },
  hourTileRain: { fontSize: 9.5, color: COLORS.muted },
  row: { paddingVertical: 10, borderTopWidth: 1, borderTopColor: COLORS.subtleBorder },
  rowTitle: { color: COLORS.text, fontWeight: '500', fontSize: 15 },
  muted: { color: COLORS.subtle, fontSize: 12.5, marginTop: 2 }
});
