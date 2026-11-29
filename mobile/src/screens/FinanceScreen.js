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

const PLATFORM_META = {
  momo: { name: 'MoMo', icon: '👛', color: '#db2777' },
  zalopay: { name: 'ZaloPay', icon: '⚡', color: '#0284c7' },
  shopeepay: { name: 'ShopeePay', icon: '🛍️', color: '#ea580c' },
  vcb: { name: 'Vietcombank', icon: '🏦', color: '#059669' },
  tcb: { name: 'Techcombank', icon: '🔴', color: '#dc2626' },
  mb: { name: 'MB Bank', icon: '🎖️', color: '#2563eb' },
  tpbank: { name: 'TPBank', icon: '🟣', color: '#7c3aed' },
  cash: { name: 'Tiền mặt', icon: '💵', color: '#16a34a' },
  other: { name: 'Khác', icon: '💳', color: '#64748b' }
};

const CATEGORIES = [
  'Ăn uống',
  'Mua sắm',
  'Di chuyển',
  'Hóa đơn',
  'Lương/Thu nhập',
  'Giải trí',
  'Sức khỏe',
  'Khác'
];

const SAMPLE_NOTIFS = [
  { label: 'MoMo Cafe 45k', text: 'MoMo: Bạn đã thanh toán thành công 45.000đ cho The Coffee House. Mã GD: 981245' },
  { label: 'VCB Lương +15tr', text: 'SD TK 0123... +15,000,000 VND luc 29-11-2026 09:15. So du: 25,420,000 VND. ND: CT Luong T11' },
  { label: 'ShopeePay 180k', text: 'ShopeePay: Thanh toán thành công 180.000đ đơn hàng Shopee #SPX99182' },
  { label: 'MB Bank Cơm 65k', text: 'Bien dong so du: TK 098... -65,000VND vao 12:15 29/11/2026. ND: Com van phong' }
];

function formatVnd(amount) {
  return (Number(amount) || 0).toLocaleString('vi-VN') + ' ₫';
}

export default function FinanceScreen() {
  const { colors } = useAppTheme();
  const [summary, setSummary] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(false);

  // Manual Form
  const [amount, setAmount] = useState('');
  const [type, setType] = useState('expense');
  const [platform, setPlatform] = useState('momo');
  const [category, setCategory] = useState('Ăn uống');
  const [description, setDescription] = useState('');

  // Scanner Form
  const [scannerText, setScannerText] = useState('');
  const [showScanner, setShowScanner] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [sumRes, txRes] = await Promise.all([
        mobileApi.getFinanceSummary().catch(() => ({ summary: null })),
        mobileApi.getFinanceTransactions({ limit: 40 }).catch(() => ({ items: [] }))
      ]);
      setSummary(sumRes.summary || null);
      setTransactions(txRes.items || []);
    } catch {
      // offline fallback
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCreateManual() {
    const cleanNum = Number(amount.replace(/[^\d]/g, ''));
    if (!cleanNum || cleanNum <= 0) {
      Alert.alert('Chưa hợp lệ', 'Vui lòng nhập số tiền lớn hơn 0.');
      return;
    }

    const payload = {
      amount: cleanNum,
      type,
      platform,
      category,
      description: description.trim() || (type === 'income' ? 'Thu tiền' : 'Chi tiêu'),
      transactionTime: new Date().toISOString()
    };

    try {
      await mobileApi.createFinanceTransaction(payload);
      setAmount('');
      setDescription('');
      Alert.alert('Thành công', `Đã lưu giao dịch ${formatVnd(cleanNum)}`);
      await loadData();
    } catch (err) {
      if (err?.isNetworkError) {
        await enqueueOfflineAction({ type: 'createFinanceTransaction', payload });
        const optimistic = {
          id: `offline-tx-${Date.now()}`,
          ...payload,
          source: 'manual',
          createdAt: new Date().toISOString()
        };
        setTransactions([optimistic, ...transactions]);
        setAmount('');
        setDescription('');
        Alert.alert('Đã lưu Offline', 'Giao dịch đã được ghi lại trên máy và sẽ tự đồng bộ khi có mạng.');
        return;
      }
      Alert.alert('Lỗi', err.message);
    }
  }

  async function handleScanNotification() {
    if (!scannerText.trim()) return;
    try {
      const res = await mobileApi.parseFinanceNotification({
        text: scannerText.trim(),
        autoSave: true
      });
      setScannerText('');
      setShowScanner(false);
      Alert.alert(
        'Bóc tách thành công',
        `AI đã nhận diện:\n• Nền tảng: ${res.parsed.platform.toUpperCase()}\n• Số tiền: ${formatVnd(res.parsed.amount)}\n• Danh mục: ${res.parsed.category}`
      );
      await loadData();
    } catch (err) {
      Alert.alert('Lỗi', err.message || 'Không thể bóc tách thông báo này.');
    }
  }

  async function handleDelete(id) {
    Alert.alert('Xác nhận xóa', 'Bạn có chắc chắn muốn xóa giao dịch này?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Xóa',
        style: 'destructive',
        onPress: async () => {
          try {
            await mobileApi.deleteFinanceTransaction(id);
            setTransactions(transactions.filter((t) => t.id !== id));
          } catch {
            setTransactions(transactions.filter((t) => t.id !== id));
          }
        }
      }
    ]);
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} tintColor={colors.primary} />}
    >
      <Text style={[styles.heading, { color: colors.text }]}>Thu chi &amp; Ví điện tử</Text>
      <Text style={[styles.subHeading, { color: colors.textMuted }]}>
        Tự động thống kê giao dịch MoMo, ZaloPay, ShopeePay &amp; Ngân hàng
      </Text>

      {/* Metrics Row */}
      <View style={styles.metricsRow}>
        <View style={[styles.metricCard, { borderColor: colors.subtleBorder }]}>
          <Text style={styles.metricLabel}>Tiền vào (Thu)</Text>
          <Text style={[styles.metricVal, { color: '#10b981' }]}>
            +{formatVnd(summary?.totalIncome || 0)}
          </Text>
        </View>

        <View style={[styles.metricCard, { borderColor: colors.subtleBorder }]}>
          <Text style={styles.metricLabel}>Chi tiêu</Text>
          <Text style={[styles.metricVal, { color: '#ef4444' }]}>
            -{formatVnd(summary?.totalExpense || 0)}
          </Text>
        </View>
      </View>

      {/* Net Balance Card */}
      <View style={[styles.card, { borderColor: colors.subtleBorder }]}>
        <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Số dư ròng tiết kiệm:</Text>
        <Text style={[styles.balanceVal, { color: colors.primary }]}>
          {formatVnd(summary?.netSavings || 0)}
        </Text>
        <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 2 }}>
          Tổng cộng {transactions.length} giao dịch đã ghi nhận
        </Text>
      </View>

      {/* Toggle Notification Scanner */}
      <TouchableOpacity
        style={[styles.scannerToggleBtn, { borderColor: colors.primary }]}
        onPress={() => setShowScanner((v) => !v)}
      >
        <Text style={[styles.scannerToggleText, { color: colors.primary }]}>
          {showScanner ? 'Ẩn bộ quét thông báo' : '✨ Quét thông báo MoMo / Ngân hàng bằng AI'}
        </Text>
      </TouchableOpacity>

      {/* Notification Scanner Box */}
      {showScanner && (
        <View style={[styles.card, { borderColor: colors.primary }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>
            ✨ Mô phỏng quét thông báo SMS / Push
          </Text>
          <Text style={[styles.hint, { color: colors.textMuted }]}>
            Dán nội dung thông báo từ ngân hàng/ví điện tử để AI tự động bóc tách:
          </Text>

          <TextInput
            style={[styles.input, { height: 70, textAlignVertical: 'top', color: colors.text, borderColor: colors.subtleBorder }]}
            multiline
            value={scannerText}
            onChangeText={setScannerText}
            placeholder="MoMo: Bạn đã thanh toán thành công 45.000đ cho The Coffee House..."
            placeholderTextColor={colors.textMuted}
          />

          {/* Sample quick chips */}
          <View style={styles.chipRow}>
            {SAMPLE_NOTIFS.map((s, idx) => (
              <TouchableOpacity
                key={idx}
                style={[styles.chip, { borderColor: colors.subtleBorder }]}
                onPress={() => setScannerText(s.text)}
              >
                <Text style={{ fontSize: 11, color: colors.primary, fontWeight: '700' }}>
                  {s.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity
            style={[styles.btn, { backgroundColor: colors.primary, marginTop: 8 }]}
            onPress={handleScanNotification}
          >
            <Text style={styles.btnText}>AI bóc tách &amp; Lưu ngay</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Manual Input Form */}
      <View style={[styles.card, { borderColor: colors.subtleBorder }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>+ Thêm giao dịch nhanh</Text>

        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 10 }}>
          <TextInput
            style={[styles.input, { flex: 1, marginBottom: 0, color: colors.text, borderColor: colors.subtleBorder }]}
            keyboardType="numeric"
            value={amount}
            onChangeText={setAmount}
            placeholder="Số tiền (VD: 45000)"
            placeholderTextColor={colors.textMuted}
          />

          <View style={styles.typeSelector}>
            <TouchableOpacity
              style={[styles.typeBtn, type === 'expense' && { backgroundColor: '#ef4444' }]}
              onPress={() => setType('expense')}
            >
              <Text style={[styles.typeText, type === 'expense' && { color: '#fff' }]}>Chi</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.typeBtn, type === 'income' && { backgroundColor: '#10b981' }]}
              onPress={() => setType('income')}
            >
              <Text style={[styles.typeText, type === 'income' && { color: '#fff' }]}>Thu</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Platform Selection Chips */}
        <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Nền tảng / Ví:</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {Object.entries(PLATFORM_META).map(([id, p]) => {
              const isSel = platform === id;
              return (
                <TouchableOpacity
                  key={id}
                  style={[
                    styles.platformChip,
                    { borderColor: isSel ? colors.primary : colors.subtleBorder },
                    isSel && { backgroundColor: colors.primarySoft }
                  ]}
                  onPress={() => setPlatform(id)}
                >
                  <Text style={{ fontSize: 13 }}>{p.icon}</Text>
                  <Text style={[styles.platformChipText, { color: isSel ? colors.primary : colors.text }]}>
                    {p.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>

        {/* Category Selection Chips */}
        <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Danh mục:</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {CATEGORIES.map((cat) => {
              const isSel = category === cat;
              return (
                <TouchableOpacity
                  key={cat}
                  style={[
                    styles.platformChip,
                    { borderColor: isSel ? colors.primary : colors.subtleBorder },
                    isSel && { backgroundColor: colors.primarySoft }
                  ]}
                  onPress={() => setCategory(cat)}
                >
                  <Text style={[styles.platformChipText, { color: isSel ? colors.primary : colors.text }]}>
                    {cat}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>

        <TextInput
          style={[styles.input, { color: colors.text, borderColor: colors.subtleBorder }]}
          value={description}
          onChangeText={setDescription}
          placeholder="Mô tả (ví dụ: Cà phê sáng, Mua đồ WinMart...)"
          placeholderTextColor={colors.textMuted}
        />

        <TouchableOpacity
          style={[styles.btn, { backgroundColor: colors.primary }]}
          onPress={handleCreateManual}
        >
          <Text style={styles.btnText}>Lưu giao dịch</Text>
        </TouchableOpacity>
      </View>

      {/* Transaction List */}
      <Text style={[styles.sectionTitle, { color: colors.text }]}>
        Giao dịch gần đây ({transactions.length})
      </Text>

      {transactions.length === 0 ? (
        <View style={[styles.card, { alignItems: 'center', paddingVertical: 24 }]}>
          <Text style={{ fontSize: 28, marginBottom: 4 }}>💳</Text>
          <Text style={{ color: colors.textMuted, fontSize: 13 }}>Chưa có giao dịch nào.</Text>
        </View>
      ) : (
        transactions.map((tx) => {
          const pMeta = PLATFORM_META[tx.platform] || PLATFORM_META.other;
          const isIncome = tx.type === 'income';

          return (
            <View key={tx.id} style={[styles.txCard, { borderColor: colors.subtleBorder }]}>
              <View style={[styles.txIconBox, { borderColor: pMeta.color }]}>
                <Text style={{ fontSize: 18 }}>{pMeta.icon}</Text>
              </View>

              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={[styles.txDesc, { color: colors.text }]}>
                  {tx.description || pMeta.name}
                </Text>
                <Text style={[styles.txMuted, { color: colors.textMuted }]}>
                  {pMeta.name} • {tx.category} • {new Date(tx.transactionTime).toLocaleDateString('vi-VN')}
                </Text>
              </View>

              <View style={{ alignItems: 'flex-end', marginLeft: 8 }}>
                <Text style={[styles.txAmount, { color: isIncome ? '#10b981' : '#ef4444' }]}>
                  {isIncome ? '+' : '-'}{formatVnd(tx.amount)}
                </Text>
                <TouchableOpacity onPress={() => handleDelete(tx.id)} style={{ marginTop: 2, padding: 2 }}>
                  <Text style={{ color: '#ef4444', fontSize: 11 }}>Xóa</Text>
                </TouchableOpacity>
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
  metricsRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  metricCard: {
    ...GLASS_CARD,
    flex: 1,
    padding: 12,
    alignItems: 'center'
  },
  metricLabel: { fontSize: 11, fontWeight: '700', color: '#64748b', fontFamily: APP_FONT },
  metricVal: { fontSize: 16, fontWeight: '800', marginTop: 2, fontFamily: APP_FONT },
  card: { ...GLASS_CARD, padding: 14, marginBottom: 12 },
  cardTitle: { fontSize: 15, fontWeight: '800', marginBottom: 4, fontFamily: APP_FONT },
  balanceVal: { fontSize: 24, fontWeight: '900', marginTop: 2, fontFamily: APP_FONT },
  hint: { fontSize: 12, lineHeight: 16, marginBottom: 8, fontFamily: APP_FONT },
  input: { ...GLASS_INPUT, marginBottom: 10 },
  scannerToggleBtn: {
    borderWidth: 1.5,
    borderRadius: 14,
    paddingVertical: 11,
    alignItems: 'center',
    marginBottom: 12,
    backgroundColor: 'rgba(255,255,255,0.8)'
  },
  scannerToggleText: { fontSize: 13, fontWeight: '800', fontFamily: APP_FONT },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 6 },
  chip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: 'rgba(255,255,255,0.9)'
  },
  typeSelector: {
    flexDirection: 'row',
    width: 100,
    borderRadius: 12,
    backgroundColor: 'rgba(226,232,240,0.6)',
    padding: 3
  },
  typeBtn: { flex: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  typeText: { fontSize: 12, fontWeight: '800', color: '#475569', fontFamily: APP_FONT },
  fieldLabel: { fontSize: 11, fontWeight: '700', marginBottom: 4, fontFamily: APP_FONT },
  platformChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1.2,
    backgroundColor: 'rgba(255,255,255,0.85)'
  },
  platformChipText: { fontSize: 12, fontWeight: '700', fontFamily: APP_FONT },
  btn: { borderRadius: 12, paddingVertical: 12, alignItems: 'center', ...SHADOW_GLASS },
  btnText: { color: '#ffffff', fontSize: 14, fontWeight: '800', fontFamily: APP_FONT },
  sectionTitle: { fontSize: 16, fontWeight: '800', marginTop: 8, marginBottom: 10, fontFamily: APP_FONT },
  txCard: {
    ...GLASS_CARD,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    marginBottom: 8
  },
  txIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1.5,
    backgroundColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  txDesc: { fontSize: 14, fontWeight: '700', fontFamily: APP_FONT },
  txMuted: { fontSize: 11, marginTop: 2, fontFamily: APP_FONT },
  txAmount: { fontSize: 14, fontWeight: '800', fontFamily: APP_FONT }
});
