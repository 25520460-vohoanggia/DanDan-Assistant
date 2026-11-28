import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import * as Notifications from 'expo-notifications';
import {
  confirmEmailEvent,
  dismissEmailEvent,
  fetchEmails,
  ingestEmail,
  refreshNativeWidget,
  syncEmails
} from '../services/api';

const CATEGORIES = ['Tất cả', 'Quan trọng', 'Công việc', 'Hóa đơn', 'Khuyến mãi'];

function getCategoryStyle(category) {
  switch (category) {
    case 'Quan trọng':
      return { bg: 'rgba(239, 68, 68, 0.18)', text: '#fca5a5' };
    case 'Công việc':
      return { bg: 'rgba(99, 102, 241, 0.2)', text: '#a5b4fc' };
    case 'Hóa đơn':
      return { bg: 'rgba(245, 158, 11, 0.2)', text: '#fcd34d' };
    case 'Khuyến mãi':
      return { bg: 'rgba(16, 185, 129, 0.18)', text: '#6ee7b7' };
    default:
      return { bg: 'rgba(148, 163, 184, 0.18)', text: '#cbd5e1' };
  }
}

function formatDateTime(iso) {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit'
  });
}

async function triggerPendingEventNotification(email) {
  try {
    const currentPerm = await Notifications.getPermissionsAsync();
    let granted = currentPerm?.granted;
    if (!granted && currentPerm?.canAskAgain !== false) {
      const reqPerm = await Notifications.requestPermissionsAsync();
      granted = reqPerm?.granted;
    }
    if (!granted) return;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Phát hiện lịch hẹn từ Email',
        body: email?.extractedEvent?.title
          ? `${email.extractedEvent.title} — Chạm để xác nhận thêm vào lịch`
          : email.subject
      },
      trigger: null
    });
  } catch {
    // Graceful no-op on Expo Go / environments without local notification support
  }
}

export default function EmailScreen({ onScheduleCreated, onPendingCountChange }) {
  const [selectedCategory, setSelectedCategory] = useState('Tất cả');
  const [emails, setEmails] = useState([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [countsByCategory, setCountsByCategory] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState('');

  const [testModalVisible, setTestModalVisible] = useState(false);
  const [senderInput, setSenderInput] = useState('hr@techcorp.vn');
  const [subjectInput, setSubjectInput] = useState('Mời họp đồng bộ dự án Life OS');
  const [bodyInput, setBodyInput] = useState(
    'Chào bạn, mời bạn tham gia buổi họp review tiến độ vào 14:00 ngày mai tại phòng họp A.'
  );
  const [submittingTest, setSubmittingTest] = useState(false);

  const notifiedIdsRef = useRef(new Set());

  const notifyNewPending = useCallback((emailList) => {
    const pendingList = emailList.filter(
      (item) => item.proposalStatus === 'pending' && item.extractedEvent
    );
    for (const pendingItem of pendingList) {
      if (!notifiedIdsRef.current.has(pendingItem.id)) {
        notifiedIdsRef.current.add(pendingItem.id);
        triggerPendingEventNotification(pendingItem);
        break;
      }
    }
  }, []);

  const loadEmails = useCallback(
    async (category = selectedCategory) => {
      setError('');
      try {
        const queryCat = category === 'Tất cả' ? undefined : category;
        const data = await fetchEmails({ category: queryCat });
        const list = Array.isArray(data?.emails) ? data.emails : [];
        const pendingTotal =
          typeof data?.pendingEventCount === 'number'
            ? data.pendingEventCount
            : list.filter((e) => e.proposalStatus === 'pending').length;

        setEmails(list);
        setPendingCount(pendingTotal);
        setCountsByCategory(data?.countsByCategory || {});
        onPendingCountChange?.(pendingTotal);
        notifyNewPending(list);
      } catch (err) {
        setError(err.message || 'Không thể tải hộp thư thông minh');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [notifyNewPending, onPendingCountChange, selectedCategory]
  );

  useEffect(() => {
    setLoading(true);
    loadEmails(selectedCategory);
  }, [loadEmails, selectedCategory]);

  async function handlePullRefresh() {
    setRefreshing(true);
    await loadEmails(selectedCategory);
  }

  async function handleSyncEmails() {
    setSyncing(true);
    setError('');
    try {
      const res = await syncEmails();
      await loadEmails(selectedCategory);
      Alert.alert(
        'Quét Email hoàn tất',
        `Đã quét và thêm ${res?.addedCount ?? 0} email mới vào hộp thư phân loại.`
      );
    } catch (err) {
      Alert.alert('Lỗi quét Email', err.message);
    } finally {
      setSyncing(false);
    }
  }

  async function handleIngestTestEmail() {
    if (!senderInput.trim() || !subjectInput.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập người gửi và tiêu đề email.');
      return;
    }
    setSubmittingTest(true);
    try {
      const res = await ingestEmail({
        sender: senderInput.trim(),
        subject: subjectInput.trim(),
        body: bodyInput.trim(),
        receivedAt: new Date().toISOString()
      });
      setTestModalVisible(false);
      await loadEmails(selectedCategory);
      const inserted = Array.isArray(res?.emails) ? res.emails[0] : null;
      if (inserted?.proposalStatus === 'pending') {
        Alert.alert(
          'Phát hiện lịch hẹn!',
          `AI trích xuất: "${inserted.extractedEvent?.title || inserted.subject}". Hãy xác nhận để thêm vào lịch.`
        );
      } else {
        Alert.alert('Đã phân loại Email', `Danh mục: ${inserted?.category || 'Khác'}`);
      }
    } catch (err) {
      Alert.alert('Lỗi gửi thử Email', err.message);
    } finally {
      setSubmittingTest(false);
    }
  }

  async function handleConfirmEvent(email) {
    try {
      const res = await confirmEmailEvent(email.id, {});
      await loadEmails(selectedCategory);
      await refreshNativeWidget();
      if (onScheduleCreated) {
        await onScheduleCreated(res?.schedule);
      }
      Alert.alert(
        'Đã thêm vào Lịch',
        `Lịch hẹn "${res?.schedule?.title || email.extractedEvent?.title || email.subject}" đã được đồng bộ.`
      );
    } catch (err) {
      Alert.alert('Lỗi xác nhận lịch', err.message);
    }
  }

  async function handleDismissEvent(email) {
    try {
      await dismissEmailEvent(email.id);
      await loadEmails(selectedCategory);
    } catch (err) {
      Alert.alert('Lỗi', err.message);
    }
  }

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handlePullRefresh} tintColor="#6366f1" />}
      >
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.heading}>Hộp thư AI</Text>
            <Text style={styles.sub}>Phân loại tự động & trích xuất lịch hẹn</Text>
          </View>
          <TouchableOpacity
            style={styles.testBtn}
            onPress={() => setTestModalVisible(true)}
          >
            <Text style={styles.testBtnText}>+ Thử Email</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.primaryBtn, syncing && styles.btnDisabled]}
            onPress={handleSyncEmails}
            disabled={syncing}
          >
            {syncing ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <Text style={styles.primaryBtnText}>Quét Email</Text>
            )}
          </TouchableOpacity>
        </View>

        {pendingCount > 0 ? (
          <View style={styles.pendingBanner}>
            <Text style={styles.pendingBannerTitle}>
              🔔 Phát hiện {pendingCount} lịch hẹn từ Email chờ xác nhận
            </Text>
            <Text style={styles.pendingBannerSub}>
              Kiểm tra thẻ nổi bật bên dưới và chọn "Xác nhận thêm lịch" để lưu vào Lịch hẹn.
            </Text>
          </View>
        ) : null}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryList}
          style={{ marginBottom: 14 }}
        >
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            const count = cat === 'Tất cả' ? undefined : countsByCategory?.[cat];
            return (
              <TouchableOpacity
                key={cat}
                style={[styles.catPill, active && styles.catPillActive]}
                onPress={() => setSelectedCategory(cat)}
              >
                <Text style={[styles.catText, active && styles.catTextActive]}>
                  {cat}
                  {typeof count === 'number' ? ` (${count})` : ''}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color="#818cf8" />
            <Text style={styles.muted}>Đang tải hộp thư phân loại...</Text>
          </View>
        ) : emails.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Chưa có email nào trong mục này</Text>
            <Text style={styles.muted}>
              Nhấn "Quét Email" để đồng bộ hộp thư mẫu hoặc "+ Thử Email" để kiểm tra AI trích xuất lịch hẹn.
            </Text>
          </View>
        ) : (
          emails.map((email) => {
            const isPending = email.proposalStatus === 'pending' && email.extractedEvent;
            const catStyle = getCategoryStyle(email.category);

            return (
              <View
                key={email.id}
                style={[styles.card, isPending && styles.cardHighlighted]}
              >
                <View style={styles.metaRow}>
                  <View style={[styles.catBadge, { backgroundColor: catStyle.bg }]}>
                    <Text style={[styles.catBadgeText, { color: catStyle.text }]}>
                      {email.category || 'Khác'}
                    </Text>
                  </View>
                  {email.priority === 'high' ? (
                    <View style={styles.highBadge}>
                      <Text style={styles.highBadgeText}>Ưu tiên cao</Text>
                    </View>
                  ) : null}
                  <Text style={styles.timeText}>{formatDateTime(email.receivedAt)}</Text>
                </View>

                <Text style={styles.senderText}>{email.sender}</Text>
                <Text style={styles.subjectText}>{email.subject}</Text>
                {email.snippet || email.body ? (
                  <Text style={styles.snippetText} numberOfLines={3}>
                    {email.snippet || email.body}
                  </Text>
                ) : null}

                {isPending ? (
                  <View style={styles.proposalCard}>
                    <Text style={styles.proposalLabel}>📅 Đề xuất lịch hẹn từ Email</Text>
                    <Text style={styles.proposalTitle}>{email.extractedEvent.title}</Text>
                    <Text style={styles.proposalMeta}>
                      Thời gian: {formatDateTime(email.extractedEvent.startTime)}
                      {email.extractedEvent.category ? ` • Nhóm: ${email.extractedEvent.category}` : ''}
                    </Text>
                    {email.extractedEvent.reason ? (
                      <Text style={styles.proposalReason}>{email.extractedEvent.reason}</Text>
                    ) : null}
                    <View style={styles.proposalActions}>
                      <TouchableOpacity
                        style={styles.confirmBtn}
                        onPress={() => handleConfirmEvent(email)}
                      >
                        <Text style={styles.confirmBtnText}>Xác nhận thêm lịch</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.dismissBtn}
                        onPress={() => handleDismissEvent(email)}
                      >
                        <Text style={styles.dismissBtnText}>Bỏ qua</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : email.proposalStatus === 'confirmed' ? (
                  <View style={styles.statusTagConfirmed}>
                    <Text style={styles.statusTagConfirmedText}>✓ Đã thêm vào Lịch hẹn</Text>
                  </View>
                ) : email.proposalStatus === 'dismissed' ? (
                  <View style={styles.statusTagDismissed}>
                    <Text style={styles.statusTagDismissedText}>Đã bỏ qua đề xuất lịch</Text>
                  </View>
                ) : null}
              </View>
            );
          })
        )}
      </ScrollView>

      <Modal
        visible={testModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setTestModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Gửi thử Email để AI phân loại</Text>
            <Text style={styles.modalLabel}>Người gửi</Text>
            <TextInput
              style={styles.input}
              value={senderInput}
              onChangeText={setSenderInput}
              placeholder="vd: hr@company.vn"
              placeholderTextColor="#64748b"
              autoCapitalize="none"
            />
            <Text style={styles.modalLabel}>Tiêu đề</Text>
            <TextInput
              style={styles.input}
              value={subjectInput}
              onChangeText={setSubjectInput}
              placeholder="Tiêu đề email..."
              placeholderTextColor="#64748b"
            />
            <Text style={styles.modalLabel}>Nội dung</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={bodyInput}
              onChangeText={setBodyInput}
              placeholder="Nhập nội dung có ngày giờ (vd: 14:00 ngày mai)..."
              placeholderTextColor="#64748b"
              multiline
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.dismissBtn}
                onPress={() => setTestModalVisible(false)}
                disabled={submittingTest}
              >
                <Text style={styles.dismissBtnText}>Đóng</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmBtn, submittingTest && styles.btnDisabled]}
                onPress={handleIngestTestEmail}
                disabled={submittingTest}
              >
                <Text style={styles.confirmBtnText}>
                  {submittingTest ? 'Đang phân tích...' : 'Phân tích & Lưu'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0b1020' },
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 28 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  heading: { color: '#f8fafc', fontSize: 21, fontWeight: '800' },
  sub: { color: '#94a3b8', fontSize: 12, marginTop: 2 },
  testBtn: {
    backgroundColor: '#1b2440',
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#334155'
  },
  testBtnText: { color: '#e2e8f0', fontSize: 12, fontWeight: '700' },
  primaryBtn: {
    backgroundColor: '#6366f1',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center'
  },
  btnDisabled: { opacity: 0.65 },
  primaryBtnText: { color: '#ffffff', fontWeight: '700', fontSize: 12 },
  pendingBanner: {
    backgroundColor: 'rgba(99, 102, 241, 0.18)',
    borderWidth: 1,
    borderColor: '#6366f1',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12
  },
  pendingBannerTitle: { color: '#e0e7ff', fontSize: 13, fontWeight: '800' },
  pendingBannerSub: { color: '#c7d2fe', fontSize: 12, marginTop: 4 },
  categoryList: { flexDirection: 'row', gap: 8 },
  catPill: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#131a2e',
    borderWidth: 1,
    borderColor: '#1e293b'
  },
  catPillActive: {
    backgroundColor: 'rgba(99, 102, 241, 0.22)',
    borderColor: '#6366f1'
  },
  catText: { color: '#94a3b8', fontSize: 12, fontWeight: '600' },
  catTextActive: { color: '#c7d2fe', fontWeight: '700' },
  errorBox: {
    backgroundColor: 'rgba(239, 68, 68, 0.16)',
    borderRadius: 10,
    padding: 12,
    marginBottom: 12
  },
  errorText: { color: '#fca5a5', fontSize: 13 },
  centerBox: { paddingVertical: 32, alignItems: 'center', gap: 8 },
  emptyCard: {
    backgroundColor: '#131a2e',
    borderRadius: 14,
    padding: 20,
    borderWidth: 1,
    borderColor: '#1e293b',
    alignItems: 'center'
  },
  emptyTitle: { color: '#f8fafc', fontSize: 15, fontWeight: '700', marginBottom: 6 },
  card: {
    backgroundColor: '#131a2e',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#1e293b'
  },
  cardHighlighted: {
    borderColor: '#818cf8',
    borderWidth: 1.5,
    backgroundColor: '#161f38'
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  catBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  catBadgeText: { fontSize: 11, fontWeight: '700' },
  highBadge: {
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6
  },
  highBadgeText: { color: '#fca5a5', fontSize: 11, fontWeight: '700' },
  timeText: { color: '#94a3b8', fontSize: 11, marginLeft: 'auto' },
  senderText: { color: '#a5b4fc', fontSize: 12, fontWeight: '600' },
  subjectText: { color: '#f8fafc', fontSize: 15, fontWeight: '700', marginTop: 2 },
  snippetText: { color: '#cbd5e1', fontSize: 13, lineHeight: 18, marginTop: 6 },
  proposalCard: {
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(99, 102, 241, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(129, 140, 248, 0.45)'
  },
  proposalLabel: { color: '#c7d2fe', fontSize: 11, fontWeight: '800', marginBottom: 4 },
  proposalTitle: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
  proposalMeta: { color: '#cbd5e1', fontSize: 12, marginTop: 4 },
  proposalReason: { color: '#94a3b8', fontSize: 11, marginTop: 4, fontStyle: 'italic' },
  proposalActions: { flexDirection: 'row', gap: 10, marginTop: 10 },
  confirmBtn: {
    flex: 1,
    backgroundColor: '#10b981',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 9,
    alignItems: 'center'
  },
  confirmBtnText: { color: '#ffffff', fontSize: 13, fontWeight: '800' },
  dismissBtn: {
    backgroundColor: '#1e293b',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 9,
    alignItems: 'center'
  },
  dismissBtnText: { color: '#cbd5e1', fontSize: 13, fontWeight: '700' },
  statusTagConfirmed: {
    marginTop: 10,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6
  },
  statusTagConfirmedText: { color: '#6ee7b7', fontSize: 11, fontWeight: '700' },
  statusTagDismissed: {
    marginTop: 10,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(148, 163, 184, 0.14)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6
  },
  statusTagDismissedText: { color: '#94a3b8', fontSize: 11, fontWeight: '600' },
  muted: { color: '#94a3b8', fontSize: 12, textAlign: 'center' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.78)',
    justifyContent: 'center',
    padding: 16
  },
  modalCard: {
    backgroundColor: '#131a2e',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155'
  },
  modalTitle: { color: '#f8fafc', fontSize: 17, fontWeight: '800', marginBottom: 12 },
  modalLabel: { color: '#cbd5e1', fontSize: 12, fontWeight: '600', marginBottom: 4 },
  input: {
    backgroundColor: '#0e1425',
    color: '#ffffff',
    padding: 11,
    borderRadius: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#1e293b'
  },
  textArea: { minHeight: 86, textAlignVertical: 'top' },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 6 }
});
