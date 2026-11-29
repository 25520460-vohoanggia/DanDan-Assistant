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
  archiveEmail,
  confirmEmailEvent,
  deleteEmail,
  deleteEmailSettings,
  dismissEmailEvent,
  fetchEmails,
  fetchEmailSettings,
  getCachedState,
  ingestEmail,
  mergeCachedState,
  refreshNativeWidget,
  saveEmailSettings,
  syncEmails,
  testEmailSettings
} from '../services/api';
import { COLORS, GLASS_CARD, GLASS_INPUT, SHADOW_GLASS } from '../theme';

const CATEGORIES = ['Tất cả', 'Quan trọng', 'Công việc', 'Hóa đơn', 'Khuyến mãi'];

const PROVIDERS = [
  { id: 'gmail', label: 'Gmail', host: 'imap.gmail.com', port: '993' },
  { id: 'outlook', label: 'Outlook', host: 'outlook.office365.com', port: '993' },
  { id: 'yahoo', label: 'Yahoo', host: 'imap.mail.yahoo.com', port: '993' },
  { id: 'custom', label: 'Tùy chỉnh', host: '', port: '993' }
];

function getCategoryStyle(category) {
  switch (category) {
    case 'Quan trọng':
      return { bg: COLORS.roseSoft, text: COLORS.rose };
    case 'Công việc':
      return { bg: COLORS.primarySoft, text: COLORS.primary };
    case 'Hóa đơn':
      return { bg: COLORS.amberSoft, text: COLORS.amber };
    case 'Khuyến mãi':
      return { bg: COLORS.mintSoft, text: COLORS.mint };
    default:
      return { bg: COLORS.skySoft, text: COLORS.sky };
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
  const [highOnly, setHighOnly] = useState(false);
  const [archivedMode, setArchivedMode] = useState('active');
  const [searchText, setSearchText] = useState('');
  const [emails, setEmails] = useState([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [archivedCount, setArchivedCount] = useState(0);
  const [countsByCategory, setCountsByCategory] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState('');

  const [imapStatus, setImapStatus] = useState(null);
  const [imapModalVisible, setImapModalVisible] = useState(false);
  const [imapProvider, setImapProvider] = useState('gmail');
  const [imapHost, setImapHost] = useState('imap.gmail.com');
  const [imapPort, setImapPort] = useState('993');
  const [imapEmail, setImapEmail] = useState('');
  const [imapPassword, setImapPassword] = useState('');
  const [savingImap, setSavingImap] = useState(false);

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

  const loadImapSettings = useCallback(async () => {
    try {
      const data = await fetchEmailSettings();
      setImapStatus(data);
      setImapProvider(data.provider || 'gmail');
      setImapHost(data.host || 'imap.gmail.com');
      setImapPort(String(data.port || 993));
      setImapEmail(data.email || '');
    } catch {
      // Ignore if offline
    }
  }, []);

  const loadEmails = useCallback(
    async (category = selectedCategory) => {
      setError('');
      try {
        const queryCat = category === 'Tất cả' ? undefined : category;
        const data = await fetchEmails({
          category: queryCat,
          priority: highOnly ? 'high' : undefined,
          archived: archivedMode,
          q: searchText.trim() || undefined
        });
        const list = Array.isArray(data?.emails) ? data.emails : [];
        const pendingTotal =
          typeof data?.pendingEventCount === 'number'
            ? data.pendingEventCount
            : list.filter((e) => e.proposalStatus === 'pending').length;

        setEmails(list);
        setPendingCount(pendingTotal);
        setArchivedCount(data?.archivedCount ?? 0);
        setCountsByCategory(data?.countsByCategory || {});
        onPendingCountChange?.(pendingTotal);
        notifyNewPending(list);
        if (category === 'Tất cả' && !highOnly && archivedMode === 'active' && !searchText.trim()) {
          await mergeCachedState({ emails: list, pendingEmailCount: pendingTotal });
        }
      } catch (err) {
        if (err?.isNetworkError) {
          const cached = await getCachedState();
          if (Array.isArray(cached?.emails)) {
            setEmails(cached.emails);
            if (typeof cached.pendingEmailCount === 'number') {
              setPendingCount(cached.pendingEmailCount);
            }
            return;
          }
        }
        setError(err.message || 'Không thể tải hộp thư thông minh');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [notifyNewPending, onPendingCountChange, selectedCategory, highOnly, archivedMode, searchText]
  );

  useEffect(() => {
    loadImapSettings();
  }, [loadImapSettings]);

  useEffect(() => {
    setLoading(true);
    loadEmails(selectedCategory);
  }, [loadEmails, selectedCategory]);

  async function handlePullRefresh() {
    setRefreshing(true);
    await loadEmails(selectedCategory);
  }

  function handleSelectProvider(providerObj) {
    setImapProvider(providerObj.id);
    if (providerObj.id !== 'custom') {
      setImapHost(providerObj.host);
      setImapPort(providerObj.port);
    }
  }

  async function handleTestImap() {
    setSavingImap(true);
    try {
      const res = await testEmailSettings({
        provider: imapProvider,
        host: imapHost.trim(),
        port: Number(imapPort) || 993,
        useTls: Number(imapPort) === 993,
        email: imapEmail.trim(),
        appPassword: imapPassword.trim() || undefined
      });
      Alert.alert('Kết nối thành công', res?.message || 'Kết nối IMAP hợp lệ.');
    } catch (err) {
      Alert.alert('Kiểm tra thất bại', err.message);
    } finally {
      setSavingImap(false);
    }
  }

  async function handleSaveImap() {
    setSavingImap(true);
    try {
      const saved = await saveEmailSettings({
        provider: imapProvider,
        host: imapHost.trim(),
        port: Number(imapPort) || 993,
        useTls: Number(imapPort) === 993,
        email: imapEmail.trim(),
        appPassword: imapPassword.trim() || undefined,
        testConnection: true
      });
      setImapStatus(saved);
      setImapPassword('');
      setImapModalVisible(false);
      const syncRes = await syncEmails({ mode: 'imap', limit: 15 });
      await loadEmails(selectedCategory);
      Alert.alert(
        'Đã kết nối Email thật',
        syncRes?.notice || `Đã quét thêm ${syncRes?.addedCount ?? 0} email mới.`
      );
    } catch (err) {
      Alert.alert('Lỗi lưu IMAP', err.message);
    } finally {
      setSavingImap(false);
    }
  }

  async function handleDisconnectImap() {
    setSavingImap(true);
    try {
      const res = await deleteEmailSettings();
      setImapStatus(res);
      setImapPassword('');
      setImapModalVisible(false);
      Alert.alert('Đã ngắt kết nối', res?.message || 'Đã xóa kết nối IMAP.');
    } catch (err) {
      Alert.alert('Lỗi', err.message);
    } finally {
      setSavingImap(false);
    }
  }

  async function handleSyncEmails() {
    setSyncing(true);
    setError('');
    try {
      const res = await syncEmails();
      await loadImapSettings();
      await loadEmails(selectedCategory);
      Alert.alert(
        'Quét Email hoàn tất',
        res?.notice
          ? `${res.notice} (Thêm ${res?.addedCount ?? 0} email mới)`
          : `Đã quét và thêm ${res?.addedCount ?? 0} email mới vào hộp thư phân loại.`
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

  async function handleToggleArchive(email) {
    try {
      await archiveEmail(email.id, !email.isArchived);
      await loadEmails(selectedCategory);
    } catch (err) {
      Alert.alert('Lỗi', err.message);
    }
  }

  async function handleDeleteEmail(email) {
    try {
      await deleteEmail(email.id);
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
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handlePullRefresh} tintColor={COLORS.primary} />}
      >
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.heading}>Hộp thư AI</Text>
            <Text style={styles.sub}>
              {imapStatus?.configured ? `IMAP: ${imapStatus.email}` : 'Chế độ Email mẫu'}
            </Text>
          </View>
          <TouchableOpacity style={styles.testBtn} onPress={() => setImapModalVisible(true)}>
            <Text style={styles.testBtnText}>IMAP</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.testBtn} onPress={() => setTestModalVisible(true)}>
            <Text style={styles.testBtnText}>+ Thử</Text>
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

        <TextInput
          style={styles.searchInput}
          value={searchText}
          onChangeText={setSearchText}
          placeholder="Tìm theo người gửi, tiêu đề..."
          placeholderTextColor={COLORS.placeholder}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryList}
          style={{ marginBottom: 14 }}
        >
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat && archivedMode === 'active';
            const count = cat === 'Tất cả' ? undefined : countsByCategory?.[cat];
            return (
              <TouchableOpacity
                key={cat}
                style={[styles.catPill, active && styles.catPillActive]}
                onPress={() => {
                  setSelectedCategory(cat);
                  setArchivedMode('active');
                }}
              >
                <Text style={[styles.catText, active && styles.catTextActive]}>
                  {cat}
                  {typeof count === 'number' ? ` (${count})` : ''}
                </Text>
              </TouchableOpacity>
            );
          })}
          <TouchableOpacity
            style={[styles.catPill, highOnly && styles.catPillActive]}
            onPress={() => setHighOnly((v) => !v)}
          >
            <Text style={[styles.catText, highOnly && styles.catTextActive]}>Ưu tiên cao</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.catPill, archivedMode === 'only' && styles.catPillActive]}
            onPress={() => setArchivedMode((m) => (m === 'only' ? 'active' : 'only'))}
          >
            <Text style={[styles.catText, archivedMode === 'only' && styles.catTextActive]}>
              Lưu trữ ({archivedCount})
            </Text>
          </TouchableOpacity>
        </ScrollView>

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.muted}>Đang tải hộp thư phân loại...</Text>
          </View>
        ) : emails.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Chưa có email nào trong mục này</Text>
            <Text style={styles.muted}>
              Nhấn "Quét Email" để đồng bộ hoặc "IMAP" để kết nối Gmail/Outlook thật.
            </Text>
          </View>
        ) : (
          emails.map((email) => {
            const isPending = email.proposalStatus === 'pending' && email.extractedEvent;
            const catStyle = getCategoryStyle(email.category);

            return (
              <View key={email.id} style={[styles.card, isPending && styles.cardHighlighted]}>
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
                      <TouchableOpacity style={styles.confirmBtn} onPress={() => handleConfirmEvent(email)}>
                        <Text style={styles.confirmBtnText}>Xác nhận thêm lịch</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.dismissBtn} onPress={() => handleDismissEvent(email)}>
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

                <View style={styles.cardFooterRow}>
                  <TouchableOpacity style={styles.smallActionBtn} onPress={() => handleToggleArchive(email)}>
                    <Text style={styles.smallActionText}>{email.isArchived ? 'Khôi phục' : 'Lưu trữ'}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.smallDeleteBtn} onPress={() => handleDeleteEmail(email)}>
                    <Text style={styles.smallDeleteText}>Xóa</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      <Modal
        visible={imapModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setImapModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Kết nối Email thật (IMAP)</Text>
            <Text style={styles.guideText}>
              Với Gmail: bật Xác minh 2 bước → tạo Mật khẩu ứng dụng 16 ký tự tại myaccount.google.com/apppasswords.
            </Text>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
              {PROVIDERS.map((p) => (
                <TouchableOpacity
                  key={p.id}
                  style={[styles.catPill, imapProvider === p.id && styles.catPillActive]}
                  onPress={() => handleSelectProvider(p)}
                >
                  <Text style={[styles.catText, imapProvider === p.id && styles.catTextActive]}>{p.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={imapHost}
                onChangeText={setImapHost}
                placeholder="imap.gmail.com"
                placeholderTextColor={COLORS.placeholder}
                autoCapitalize="none"
              />
              <TextInput
                style={[styles.input, { width: 76 }]}
                value={imapPort}
                onChangeText={setImapPort}
                placeholder="993"
                placeholderTextColor={COLORS.placeholder}
                keyboardType="numeric"
              />
            </View>
            <TextInput
              style={styles.input}
              value={imapEmail}
              onChangeText={setImapEmail}
              placeholder="tenban@gmail.com"
              placeholderTextColor={COLORS.placeholder}
              autoCapitalize="none"
              keyboardType="email-address"
            />
            <TextInput
              style={styles.input}
              value={imapPassword}
              onChangeText={setImapPassword}
              placeholder={imapStatus?.hasPassword ? 'Đã lưu App Password (để trống nếu giữ)' : 'App Password 16 ký tự'}
              placeholderTextColor={COLORS.placeholder}
              secureTextEntry
            />

            <View style={styles.modalActions}>
              {imapStatus?.configured && imapStatus?.source === 'user' ? (
                <TouchableOpacity style={styles.smallDeleteBtn} onPress={handleDisconnectImap} disabled={savingImap}>
                  <Text style={styles.smallDeleteText}>Ngắt</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity style={styles.dismissBtn} onPress={handleTestImap} disabled={savingImap}>
                <Text style={styles.dismissBtnText}>Kiểm tra</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmBtn, savingImap && styles.btnDisabled]}
                onPress={handleSaveImap}
                disabled={savingImap}
              >
                <Text style={styles.confirmBtnText}>{savingImap ? 'Đang lưu...' : 'Lưu & Quét'}</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity style={{ marginTop: 10, alignItems: 'center' }} onPress={() => setImapModalVisible(false)}>
              <Text style={styles.muted}>Đóng</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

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
              placeholderTextColor={COLORS.placeholder}
              autoCapitalize="none"
            />
            <Text style={styles.modalLabel}>Tiêu đề</Text>
            <TextInput
              style={styles.input}
              value={subjectInput}
              onChangeText={setSubjectInput}
              placeholder="Tiêu đề email..."
              placeholderTextColor={COLORS.placeholder}
            />
            <Text style={styles.modalLabel}>Nội dung</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={bodyInput}
              onChangeText={setBodyInput}
              placeholder="Nhập nội dung có ngày giờ (vd: 14:00 ngày mai)..."
              placeholderTextColor={COLORS.placeholder}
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
  root: { flex: 1, backgroundColor: 'transparent' },
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 28 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 },
  heading: { color: COLORS.text, fontSize: 21, fontWeight: '700' },
  sub: { color: COLORS.muted, fontSize: 12, marginTop: 2 },
  testBtn: {
    backgroundColor: COLORS.glassStrong,
    paddingHorizontal: 10,
    minHeight: 40,
    justifyContent: 'center',
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.subtleBorder
  },
  testBtnText: { color: COLORS.primary, fontSize: 12, fontWeight: '700' },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    minHeight: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center'
  },
  btnDisabled: { opacity: 0.65 },
  primaryBtnText: { color: '#ffffff', fontWeight: '700', fontSize: 12 },
  pendingBanner: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.violetBorder,
    borderRadius: 18,
    padding: 13,
    marginBottom: 12
  },
  pendingBannerTitle: { color: COLORS.primary, fontSize: 13.5, fontWeight: '700' },
  pendingBannerSub: { color: COLORS.text, fontSize: 12, marginTop: 4, lineHeight: 17 },
  searchInput: {
    ...GLASS_INPUT,
    paddingHorizontal: 13,
    paddingVertical: 10,
    marginBottom: 10,
    fontSize: 13.5
  },
  categoryList: { flexDirection: 'row', gap: 8 },
  catPill: {
    paddingHorizontal: 14,
    minHeight: 38,
    justifyContent: 'center',
    borderRadius: 999,
    backgroundColor: COLORS.glassCard,
    borderWidth: 1,
    borderColor: COLORS.glassBorder
  },
  catPillActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.violetBorder
  },
  catText: { color: COLORS.muted, fontSize: 12.5, fontWeight: '500' },
  catTextActive: { color: COLORS.primary, fontWeight: '700' },
  errorBox: {
    backgroundColor: COLORS.roseSoft,
    borderWidth: 1,
    borderColor: 'rgba(244, 63, 94, 0.28)',
    borderRadius: 14,
    padding: 12,
    marginBottom: 12
  },
  errorText: { color: COLORS.rose, fontSize: 13 },
  centerBox: { paddingVertical: 32, alignItems: 'center', gap: 8 },
  emptyCard: {
    ...GLASS_CARD,
    padding: 20,
    alignItems: 'center'
  },
  emptyTitle: { color: COLORS.text, fontSize: 15, fontWeight: '700', marginBottom: 6 },
  card: {
    ...GLASS_CARD,
    padding: 15,
    marginBottom: 12
  },
  cardHighlighted: {
    borderColor: COLORS.violetBorder,
    borderWidth: 1.5,
    backgroundColor: COLORS.glassStrong
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  catBadge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  catBadgeText: { fontSize: 11, fontWeight: '700' },
  highBadge: {
    backgroundColor: COLORS.roseSoft,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999
  },
  highBadgeText: { color: COLORS.rose, fontSize: 11, fontWeight: '700' },
  timeText: { color: COLORS.subtle, fontSize: 11.5, marginLeft: 'auto' },
  senderText: { color: COLORS.primary, fontSize: 12.5, fontWeight: '500' },
  subjectText: { color: COLORS.text, fontSize: 15.5, fontWeight: '700', marginTop: 2 },
  snippetText: { color: COLORS.muted, fontSize: 13.5, lineHeight: 19, marginTop: 6 },
  proposalCard: {
    marginTop: 12,
    padding: 13,
    borderRadius: 16,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.violetBorder
  },
  proposalLabel: { color: COLORS.primary, fontSize: 11.5, fontWeight: '700', marginBottom: 4 },
  proposalTitle: { color: COLORS.text, fontSize: 15, fontWeight: '700' },
  proposalMeta: { color: COLORS.muted, fontSize: 12, marginTop: 4 },
  proposalReason: { color: COLORS.subtle, fontSize: 11.5, marginTop: 4, fontStyle: 'italic' },
  proposalActions: { flexDirection: 'row', gap: 10, marginTop: 10 },
  confirmBtn: {
    flex: 1,
    backgroundColor: COLORS.mint,
    minHeight: 42,
    paddingHorizontal: 12,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center'
  },
  confirmBtnText: { color: '#ffffff', fontSize: 13.5, fontWeight: '700' },
  dismissBtn: {
    backgroundColor: COLORS.glassStrong,
    borderWidth: 1,
    borderColor: COLORS.subtleBorder,
    minHeight: 42,
    paddingHorizontal: 14,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center'
  },
  dismissBtnText: { color: COLORS.muted, fontSize: 13, fontWeight: '700' },
  statusTagConfirmed: {
    marginTop: 10,
    alignSelf: 'flex-start',
    backgroundColor: COLORS.mintSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999
  },
  statusTagConfirmedText: { color: COLORS.mint, fontSize: 11.5, fontWeight: '700' },
  statusTagDismissed: {
    marginTop: 10,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(107, 103, 143, 0.14)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999
  },
  statusTagDismissedText: { color: COLORS.subtle, fontSize: 11.5, fontWeight: '500' },
  cardFooterRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.subtleBorder
  },
  smallActionBtn: {
    paddingHorizontal: 11,
    minHeight: 36,
    justifyContent: 'center',
    borderRadius: 11,
    backgroundColor: COLORS.glassStrong,
    borderWidth: 1,
    borderColor: COLORS.subtleBorder
  },
  smallActionText: { color: COLORS.muted, fontSize: 12, fontWeight: '700' },
  smallDeleteBtn: {
    paddingHorizontal: 11,
    minHeight: 36,
    justifyContent: 'center',
    borderRadius: 11,
    backgroundColor: COLORS.roseSoft
  },
  smallDeleteText: { color: COLORS.rose, fontSize: 12, fontWeight: '700' },
  muted: { color: COLORS.subtle, fontSize: 12.5, textAlign: 'center' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(30, 27, 75, 0.36)',
    justifyContent: 'center',
    padding: 16
  },
  modalCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: 24,
    padding: 18,
    borderWidth: 1.5,
    borderColor: COLORS.glassBorder,
    ...SHADOW_GLASS
  },
  modalTitle: { color: COLORS.text, fontSize: 17, fontWeight: '700', marginBottom: 10 },
  guideText: { color: COLORS.muted, fontSize: 12, lineHeight: 17, marginBottom: 10 },
  modalLabel: { color: COLORS.muted, fontSize: 12, fontWeight: '700', marginBottom: 4 },
  input: {
    ...GLASS_INPUT,
    padding: 11,
    marginBottom: 10
  },
  textArea: { minHeight: 86, textAlignVertical: 'top' },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 6 }
});
