import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { enqueueOfflineAction, mobileApi } from '../services/api';
import { APP_FONT, GLASS_CARD, GLASS_INPUT, SHADOW_GLASS, useAppTheme } from '../theme';

const QUALITY_OPTIONS = [
  { id: 'poor', label: 'Chưa sâu', icon: '🥱' },
  { id: 'fair', label: 'Bình thường', icon: '😐' },
  { id: 'good', label: 'Ngủ sâu', icon: '😊' },
  { id: 'excellent', label: 'Sảng khoái', icon: '🌟' }
];

export default function HealthScreen() {
  const { colors } = useAppTheme();
  const [dailyData, setDailyData] = useState(null);
  const [recentLogs, setRecentLogs] = useState([]);
  const [loading, setLoading] = useState(false);

  // Form states
  const [sleepHours, setSleepHours] = useState('7.5');
  const [sleepQuality, setSleepQuality] = useState('good');
  const [steps, setSteps] = useState('6500');
  const [waterMl, setWaterMl] = useState('2000');
  const [notes, setNotes] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [dailyRes, recentRes] = await Promise.all([
        mobileApi.getHealthDaily().catch(() => null),
        mobileApi.getHealthRecent(7).catch(() => ({ logs: [] }))
      ]);
      if (dailyRes) {
        setDailyData(dailyRes);
        if (dailyRes.log) {
          setSleepHours(String(dailyRes.log.sleepHours || '7.5'));
          setSleepQuality(dailyRes.log.sleepQuality || 'good');
          setSteps(String(dailyRes.log.steps || '0'));
          setWaterMl(String(dailyRes.log.waterMl || '2000'));
          setNotes(dailyRes.log.notes || '');
        }
      }
      setRecentLogs(recentRes?.logs || []);
    } catch {
      // offline fallback
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSaveLog() {
    const hoursNum = parseFloat(sleepHours.replace(',', '.')) || 7.0;
    const stepsNum = parseInt(steps.replace(/[^\d]/g, ''), 10) || 0;
    const waterNum = parseInt(waterMl.replace(/[^\d]/g, ''), 10) || 2000;

    const payload = {
      sleepHours: hoursNum,
      sleepQuality,
      steps: stepsNum,
      waterMl: waterNum,
      notes: notes.trim(),
      logDate: new Date().toISOString().slice(0, 10)
    };

    try {
      const res = await mobileApi.logHealth(payload);
      setDailyData(res);
      Alert.alert('Thành công', 'Đã lưu chỉ số sức khỏe và cập nhật khuyến nghị AI!');
      const recentRes = await mobileApi.getHealthRecent(7).catch(() => ({ logs: [] }));
      setRecentLogs(recentRes?.logs || []);
    } catch (err) {
      if (err?.isNetworkError) {
        await enqueueOfflineAction({ type: 'logHealth', payload });
        Alert.alert('Đã lưu Offline', 'Dữ liệu sức khỏe sẽ tự động đồng bộ khi có kết nối.');
        return;
      }
      Alert.alert('Lỗi', err.message);
    }
  }

  const advice = dailyData?.lifestyleAdvice;
  const metrics = advice?.metricsSummary;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} tintColor={colors.primary} />}
    >
      <Text style={[styles.heading, { color: colors.text }]}>Sức khỏe &amp; Giấc ngủ AI</Text>
      <Text style={[styles.subHeading, { color: colors.textMuted }]}>
        Thuật toán phân tích giấc ngủ + thời tiết thực tế để gợi ý đi chơi hay nghỉ ngơi
      </Text>

      {/* AI Lifestyle Advisor Hero Card */}
      {advice && (
        <View style={[styles.advisorCard, { borderColor: '#38bdf8' }]}>
          <View style={styles.advisorTopRow}>
            <Text style={styles.advisorBadge}>✨ GỢI Ý LỐI SỐNG THÔNG MINH</Text>
            <View style={styles.scorePill}>
              <Text style={styles.scoreText}>{advice.lifestyleScore}/100</Text>
            </View>
          </View>

          <Text style={styles.advisorHeadline}>{advice.headline}</Text>
          <Text style={styles.advisorDetail}>{advice.detail}</Text>

          {/* Quick Metrics */}
          <View style={styles.pillsRow}>
            <View style={styles.metricPill}>
              <Text style={styles.pillText}>
                🌙 {metrics?.sleepHours || sleepHours}h ngủ
              </Text>
            </View>
            <View style={styles.metricPill}>
              <Text style={styles.pillText}>
                ⛅ {Math.round(metrics?.temperatureC || 30)}°C
              </Text>
            </View>
            <View style={styles.metricPill}>
              <Text style={styles.pillText}>
                🏃 {parseInt(metrics?.steps || steps, 10).toLocaleString('vi-VN')} bước
              </Text>
            </View>
          </View>

          {/* Suggestions */}
          {advice.suggestions?.length > 0 && (
            <View style={styles.suggestionsBox}>
              <Text style={styles.suggestionTitle}>Gợi ý hoạt động hôm nay:</Text>
              {advice.suggestions.map((sug, i) => (
                <Text key={i} style={styles.suggestionItem}>
                  • {sug}
                </Text>
              ))}
            </View>
          )}

          {/* Cautions */}
          {advice.cautions?.length > 0 && (
            <View style={styles.cautionsBox}>
              <Text style={styles.cautionTitle}>⚠️ Lưu ý sức khỏe:</Text>
              {advice.cautions.map((c, i) => (
                <Text key={i} style={styles.cautionItem}>
                  • {c}
                </Text>
              ))}
            </View>
          )}
        </View>
      )}

      {/* Health Logging Form */}
      <View style={[styles.card, { borderColor: colors.subtleBorder }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>
          Cập nhật chỉ số sức khỏe hôm nay
        </Text>

        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
              🌙 Giờ ngủ đêm qua:
            </Text>
            <TextInput
              style={[styles.input, { color: colors.text, borderColor: colors.subtleBorder }]}
              keyboardType="numeric"
              value={sleepHours}
              onChangeText={setSleepHours}
              placeholder="7.5"
              placeholderTextColor={colors.textMuted}
            />
          </View>

          <View style={{ flex: 1 }}>
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
              🏃 Bước chân:
            </Text>
            <TextInput
              style={[styles.input, { color: colors.text, borderColor: colors.subtleBorder }]}
              keyboardType="numeric"
              value={steps}
              onChangeText={setSteps}
              placeholder="6500"
              placeholderTextColor={colors.textMuted}
            />
          </View>
        </View>

        {/* Sleep Quality Chips */}
        <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
          Chất lượng giấc ngủ:
        </Text>
        <View style={styles.qualityRow}>
          {QUALITY_OPTIONS.map((q) => {
            const isSel = sleepQuality === q.id;
            return (
              <TouchableOpacity
                key={q.id}
                style={[
                  styles.qualityChip,
                  { borderColor: isSel ? colors.primary : colors.subtleBorder },
                  isSel && { backgroundColor: colors.primarySoft }
                ]}
                onPress={() => setSleepQuality(q.id)}
              >
                <Text style={{ fontSize: 16 }}>{q.icon}</Text>
                <Text style={[styles.qualityText, { color: isSel ? colors.primary : colors.text }]}>
                  {q.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={[styles.fieldLabel, { color: colors.textSecondary, marginTop: 8 }]}>
          💧 Lượng nước uống (ml):
        </Text>
        <TextInput
          style={[styles.input, { color: colors.text, borderColor: colors.subtleBorder }]}
          keyboardType="numeric"
          value={waterMl}
          onChangeText={setWaterMl}
          placeholder="2000"
          placeholderTextColor={colors.textMuted}
        />

        <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
          Ghi chú trạng thái cơ thể:
        </Text>
        <TextInput
          style={[styles.input, { color: colors.text, borderColor: colors.subtleBorder }]}
          value={notes}
          onChangeText={setNotes}
          placeholder="Cảm giác sảng khoái, không đau đầu..."
          placeholderTextColor={colors.textMuted}
        />

        <TouchableOpacity
          style={[styles.btn, { backgroundColor: colors.primary, marginTop: 4 }]}
          onPress={handleSaveLog}
        >
          <Text style={styles.btnText}>Lưu &amp; Cập nhật gợi ý AI</Text>
        </TouchableOpacity>
      </View>

      {/* History Cards */}
      <Text style={[styles.sectionTitle, { color: colors.text }]}>
        Lịch sử 7 ngày gần nhất ({recentLogs.length})
      </Text>

      {recentLogs.length === 0 ? (
        <View style={[styles.card, { alignItems: 'center', paddingVertical: 20 }]}>
          <Text style={{ fontSize: 26, marginBottom: 4 }}>🌙</Text>
          <Text style={{ color: colors.textMuted, fontSize: 13 }}>
            Chưa có lịch sử sức khỏe. Hãy lưu chỉ số hôm nay!
          </Text>
        </View>
      ) : (
        recentLogs.map((log) => {
          const qMeta = QUALITY_OPTIONS.find((q) => q.id === log.sleepQuality) || QUALITY_OPTIONS[2];
          return (
            <View key={log.id} style={[styles.logCard, { borderColor: colors.subtleBorder }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.logDate, { color: colors.text }]}>{log.logDate}</Text>
                <Text style={[styles.logDetail, { color: colors.textMuted }]}>
                  {qMeta.icon} {log.sleepHours}h ngủ • {log.steps.toLocaleString('vi-VN')} bước • {log.waterMl}ml nước
                </Text>
              </View>
              <View style={[styles.energyBadge, { backgroundColor: colors.primarySoft }]}>
                <Text style={[styles.energyText, { color: colors.primary }]}>
                  {log.energyScore}% NL
                </Text>
              </View>
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 8 },
  heading: { fontSize: 22, fontWeight: '800', fontFamily: APP_FONT },
  subHeading: { fontSize: 13, marginBottom: 12, fontFamily: APP_FONT },
  advisorCard: {
    ...GLASS_CARD,
    padding: 16,
    marginBottom: 14,
    backgroundColor: 'rgba(240, 249, 255, 0.95)',
    borderWidth: 1.5
  },
  advisorTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8
  },
  advisorBadge: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0284c7',
    letterSpacing: 0.8,
    fontFamily: APP_FONT
  },
  scorePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
    backgroundColor: '#0284c7'
  },
  scoreText: { color: '#fff', fontSize: 13, fontWeight: '800', fontFamily: APP_FONT },
  advisorHeadline: { fontSize: 16, fontWeight: '800', color: '#0f172a', marginBottom: 6, fontFamily: APP_FONT },
  advisorDetail: { fontSize: 13, color: '#334155', lineHeight: 18, marginBottom: 10, fontFamily: APP_FONT },
  pillsRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginBottom: 10 },
  metricPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1,
    borderColor: 'rgba(2, 132, 199, 0.2)'
  },
  pillText: { fontSize: 11, fontWeight: '700', color: '#0284c7', fontFamily: APP_FONT },
  suggestionsBox: {
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: 'rgba(226,232,240,0.8)',
    marginBottom: 6
  },
  suggestionTitle: { fontSize: 12, fontWeight: '700', color: '#0369a1', marginBottom: 4, fontFamily: APP_FONT },
  suggestionItem: { fontSize: 12, color: '#1e293b', lineHeight: 16, fontFamily: APP_FONT, marginBottom: 2 },
  cautionsBox: {
    backgroundColor: 'rgba(254, 242, 242, 0.9)',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#fecaca'
  },
  cautionTitle: { fontSize: 12, fontWeight: '700', color: '#b91c1c', marginBottom: 4, fontFamily: APP_FONT },
  cautionItem: { fontSize: 12, color: '#991b1b', lineHeight: 16, fontFamily: APP_FONT },
  card: { ...GLASS_CARD, padding: 14, marginBottom: 12 },
  cardTitle: { fontSize: 15, fontWeight: '800', marginBottom: 8, fontFamily: APP_FONT },
  fieldLabel: { fontSize: 11, fontWeight: '700', marginBottom: 4, fontFamily: APP_FONT },
  input: { ...GLASS_INPUT, marginBottom: 10 },
  qualityRow: { flexDirection: 'row', gap: 6, marginBottom: 10 },
  qualityChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1.2,
    backgroundColor: 'rgba(255,255,255,0.85)'
  },
  qualityText: { fontSize: 11, fontWeight: '700', marginTop: 2, fontFamily: APP_FONT },
  btn: { borderRadius: 12, paddingVertical: 12, alignItems: 'center', ...SHADOW_GLASS },
  btnText: { color: '#ffffff', fontSize: 14, fontWeight: '800', fontFamily: APP_FONT },
  sectionTitle: { fontSize: 16, fontWeight: '800', marginTop: 8, marginBottom: 10, fontFamily: APP_FONT },
  logCard: {
    ...GLASS_CARD,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    marginBottom: 8
  },
  logDate: { fontSize: 14, fontWeight: '700', fontFamily: APP_FONT },
  logDetail: { fontSize: 12, marginTop: 2, fontFamily: APP_FONT },
  energyBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  energyText: { fontSize: 12, fontWeight: '800', fontFamily: APP_FONT }
});
