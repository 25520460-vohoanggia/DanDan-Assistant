import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS, GLASS_CARD, MONO_FONT, useAppTheme } from '../theme';
import NativePixelSprite from '../components/NativePixelSprite';
import ChibiCharacterSprite from '../components/ChibiCharacterSprite';

export default function HomeScreen({
  user,
  weather,
  schedules,
  fishingProfile,
  refreshing,
  onRefresh,
  onOpenFocus
}) {
  const { colors } = useAppTheme();
  const upcoming = schedules.filter((s) => !s.isCompleted).slice(0, 5);
  const gender = fishingProfile?.characterGender || 'female';

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 28 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
    >
      <Text style={styles.greeting}>Chào {user.fullName || 'bạn'}</Text>
      <Text style={styles.sub}>Tóm tắt hôm nay · Đồng bộ chung tài khoản DanDan</Text>

      {/* Focus Fishing Quick Highlight Card */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
            <View style={[styles.avatarBox, { backgroundColor: colors.bgSoft }]}>
              <ChibiCharacterSprite gender={gender} state="idle" size={38} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Focus Fishing</Text>
              <Text style={styles.muted} numberOfLines={1}>
                Cấp {fishingProfile?.level || 1}/12 · {fishingProfile?.levelName || 'Cá bảy màu / Cá lòng tong'}
              </Text>
            </View>
          </View>
          {typeof onOpenFocus === 'function' && (
            <TouchableOpacity style={styles.obsidianPillBtn} onPress={onOpenFocus}>
              <Text style={styles.obsidianPillText}>Câu cá ngay</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.kpiStrip}>
          <View style={[styles.kpiTile, { backgroundColor: colors.bgSoft }]}>
            <Text style={styles.kpiLabel}>Chuỗi ngày</Text>
            <Text style={styles.kpiValue}>{fishingProfile?.dailyStreak ?? 0} ngày</Text>
          </View>
          <View style={[styles.kpiTile, { backgroundColor: colors.bgSoft }]}>
            <Text style={styles.kpiLabel}>Fishing Points</Text>
            <Text style={[styles.kpiValue, { fontFamily: MONO_FONT }]}>{fishingProfile?.fpBalance ?? 0} FP</Text>
          </View>
          <View style={[styles.kpiTile, { backgroundColor: colors.bgSoft }]}>
            <Text style={styles.kpiLabel}>Phút hợp lệ</Text>
            <Text style={[styles.kpiValue, { fontFamily: MONO_FONT }]}>{fishingProfile?.totalValidMinutes ?? 0}p</Text>
          </View>
        </View>
      </View>

      {/* Weather Card */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Thời tiết — {weather?.city || user.city}</Text>
        {weather ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: 4 }}>
              <Text style={styles.temp}>{Math.round(weather.current.tempC)}°C</Text>
              <Text style={styles.desc}>
                {weather.current.description} · Độ ẩm {weather.current.humidity}%
              </Text>
            </View>
            <View style={[styles.adviceBox, { backgroundColor: colors.bgSoft }]}>
              <Text style={styles.adviceTitle}>{weather.advice.headline}</Text>
              <Text style={styles.adviceDetail}>{weather.advice.detail}</Text>
            </View>

            {weather.upcomingHours && weather.upcomingHours.length > 0 && (
              <View style={{ marginTop: 12 }}>
                <Text style={styles.hourlyHeading}>Dự báo theo giờ (Trượt để xem)</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8, paddingVertical: 4 }}
                >
                  {weather.upcomingHours.map((h, idx) => {
                    const timeStr = h.time
                      ? h.time.includes('T')
                        ? h.time.split('T')[1].slice(0, 5)
                        : h.time.slice(11, 16)
                      : '--:--';
                    const isFirst = idx === 0;
                    return (
                      <View
                        key={h.time || idx}
                        style={[
                          styles.hourTile,
                          isFirst && { borderColor: colors.primary, backgroundColor: colors.primarySoft }
                        ]}
                      >
                        <Text style={[styles.hourTileTime, isFirst && { color: colors.primary, fontWeight: '700' }]}>
                          {isFirst ? 'Bây giờ' : timeStr}
                        </Text>
                        <Text style={styles.hourTileTemp}>{Math.round(h.tempC)}°</Text>
                        <Text style={[styles.hourTileRain, h.rainProb > 30 && { color: COLORS.sky, fontWeight: '700' }]}>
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
          <Text style={[styles.muted, { marginTop: 6 }]}>Đang tải thời tiết...</Text>
        )}
      </View>

      {/* Upcoming Schedules Card */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Lịch sắp tới ({upcoming.length})</Text>
        {upcoming.length === 0 ? (
          <Text style={[styles.muted, { marginTop: 6 }]}>Không có lịch hẹn nào sắp tới.</Text>
        ) : (
          <View style={{ gap: 8, marginTop: 10 }}>
            {upcoming.map((item) => (
              <View key={item.id} style={styles.row}>
                <Text style={styles.rowTitle}>{item.title}</Text>
                <Text style={styles.muted}>{new Date(item.startTime).toLocaleString('vi-VN')}</Text>
              </View>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 14, paddingTop: 14 },
  greeting: { color: COLORS.text, fontSize: 22, fontWeight: '800', letterSpacing: -0.3 },
  sub: { color: COLORS.muted, fontSize: 12.5, marginTop: 3, marginBottom: 14 },
  card: { ...GLASS_CARD },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  avatarBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.subtleBorder,
    alignItems: 'center',
    justifyContent: 'center'
  },
  cardTitle: { color: COLORS.text, fontSize: 15.5, fontWeight: '700' },
  obsidianPillBtn: {
    backgroundColor: COLORS.obsidian,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999
  },
  obsidianPillText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  kpiStrip: { flexDirection: 'row', gap: 8, marginTop: 12 },
  kpiTile: {
    flex: 1,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    gap: 2
  },
  kpiLabel: { fontSize: 11, color: COLORS.muted, fontWeight: '600' },
  kpiValue: { fontSize: 14.5, color: COLORS.text, fontWeight: '800' },
  temp: { color: COLORS.text, fontSize: 32, fontWeight: '800', letterSpacing: -1 },
  desc: { color: COLORS.muted, fontSize: 13, flex: 1 },
  adviceBox: {
    marginTop: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.glassBorder
  },
  adviceTitle: { color: COLORS.text, fontSize: 13.5, fontWeight: '700' },
  adviceDetail: { color: COLORS.muted, fontSize: 12.5, marginTop: 3, lineHeight: 18 },
  hourlyHeading: { color: COLORS.muted, fontSize: 12, fontWeight: '600', marginBottom: 6 },
  hourTile: {
    minWidth: 68,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 14,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    alignItems: 'center',
    gap: 3
  },
  hourTileTime: { fontSize: 11, color: COLORS.muted, fontWeight: '600' },
  hourTileTemp: { fontSize: 15, color: COLORS.text, fontWeight: '800' },
  hourTileRain: { fontSize: 10.5, color: COLORS.muted },
  row: {
    padding: 11,
    borderRadius: 14,
    backgroundColor: COLORS.bgElevated,
    borderWidth: 1,
    borderColor: COLORS.glassBorder,
    gap: 2
  },
  rowTitle: { color: COLORS.text, fontSize: 14, fontWeight: '700' },
  muted: { color: COLORS.muted, fontSize: 12 }
});
