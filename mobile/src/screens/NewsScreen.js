import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import {
  cleanupNews,
  deleteNews,
  fetchNews,
  fetchNewsPreferences,
  getCachedState,
  mergeCachedState,
  refreshNews,
  toggleSaveNews,
  updateNewsPreferences
} from '../services/api';
import { COLORS, GLASS_CARD, GLASS_INPUT, SHADOW_GLASS } from '../theme';

const DEFAULT_TOPICS = [
  { id: 'tech', label: 'Công nghệ' },
  { id: 'vietnam', label: 'Việt Nam' },
  { id: 'business', label: 'Kinh doanh' },
  { id: 'world', label: 'Thế giới' },
  { id: 'science', label: 'Khoa học' },
  { id: 'health', label: 'Sức khỏe' },
  { id: 'sports', label: 'Thể thao' }
];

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

export default function NewsScreen() {
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'saved'
  const [searchText, setSearchText] = useState('');
  const [items, setItems] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [digesting, setDigesting] = useState(false);
  const [error, setError] = useState('');

  const [prefsModalVisible, setPrefsModalVisible] = useState(false);
  const [availableTopics, setAvailableTopics] = useState(DEFAULT_TOPICS);
  const [selectedTopics, setSelectedTopics] = useState(['tech', 'vietnam', 'business', 'world']);
  const [customFeeds, setCustomFeeds] = useState([]);
  const [newFeedUrl, setNewFeedUrl] = useState('');
  const [newFeedSource, setNewFeedSource] = useState('');
  const [savingPrefs, setSavingPrefs] = useState(false);

  const loadPreferences = useCallback(async () => {
    try {
      const prefs = await fetchNewsPreferences();
      if (Array.isArray(prefs?.availableTopics) && prefs.availableTopics.length > 0) {
        setAvailableTopics(prefs.availableTopics);
      }
      if (Array.isArray(prefs?.topics) && prefs.topics.length > 0) {
        setSelectedTopics(prefs.topics);
      }
      if (Array.isArray(prefs?.customFeeds)) {
        setCustomFeeds(prefs.customFeeds);
      }
    } catch {
      // Safe fallback to defaults
    }
  }, []);

  const loadNews = useCallback(
    async (mode = filterMode, query = searchText) => {
      setError('');
      try {
        const data = await fetchNews({
          savedOnly: mode === 'saved',
          q: query.trim() || undefined
        });
        const list = Array.isArray(data?.items) ? data.items : [];
        setItems(list);
        setStats(data?.stats || null);
        if (mode === 'all' && !query.trim()) {
          await mergeCachedState({ news: list, newsStats: data?.stats || null });
        }
      } catch (err) {
        if (err?.isNetworkError) {
          const cached = await getCachedState();
          if (Array.isArray(cached?.news)) {
            const offlineList = mode === 'saved' ? cached.news.filter((n) => n.isSaved) : cached.news;
            setItems(offlineList);
            if (cached.newsStats) setStats(cached.newsStats);
            return;
          }
        }
        setError(err.message || 'Không thể tải bản tin AI');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [filterMode, searchText]
  );

  useEffect(() => {
    loadPreferences();
  }, [loadPreferences]);

  useEffect(() => {
    setLoading(true);
    loadNews(filterMode, searchText);
  }, [filterMode, searchText, loadNews]);

  async function handlePullRefresh() {
    setRefreshing(true);
    await loadNews(filterMode, searchText);
  }

  async function handleDigestNow() {
    setDigesting(true);
    setError('');
    try {
      const res = await refreshNews();
      await loadNews(filterMode, searchText);
      Alert.alert(
        'Đã cập nhật bản tin AI',
        res?.message || `Đã tổng hợp thêm ${res?.addedCount ?? 0} bản tin mới.`
      );
    } catch (err) {
      Alert.alert('Lỗi cập nhật tin', err.message);
    } finally {
      setDigesting(false);
    }
  }

  function toggleTopic(topicId) {
    setSelectedTopics((prev) => {
      if (prev.includes(topicId)) {
        return prev.length > 1 ? prev.filter((id) => id !== topicId) : prev;
      }
      return [...prev, topicId];
    });
  }

  function handleAddFeed() {
    const trimmed = newFeedUrl.trim();
    if (!trimmed) return;
    if (!/^https?:\/\//i.test(trimmed)) {
      Alert.alert('URL không hợp lệ', 'Link RSS phải bắt đầu bằng http:// hoặc https://');
      return;
    }
    setCustomFeeds((prev) => [
      ...prev.filter((f) => f.url.toLowerCase() !== trimmed.toLowerCase()),
      { url: trimmed, source: newFeedSource.trim() || undefined, category: 'tech' }
    ]);
    setNewFeedUrl('');
    setNewFeedSource('');
  }

  async function handleSavePreferences() {
    setSavingPrefs(true);
    try {
      await updateNewsPreferences({ topics: selectedTopics, customFeeds });
      setPrefsModalVisible(false);
      const res = await refreshNews();
      await loadNews(filterMode, searchText);
      Alert.alert('Đã lưu tùy chọn', res?.message || 'Đã cập nhật chủ đề & nguồn tin mới.');
    } catch (err) {
      Alert.alert('Lỗi lưu tùy chọn', err.message);
    } finally {
      setSavingPrefs(false);
    }
  }

  async function handleCleanupNow() {
    try {
      const res = await cleanupNews({});
      await loadNews(filterMode, searchText);
      Alert.alert(
        'Dọn tin hết hạn',
        `Đã xóa ${res?.deletedUnsaved ?? 0} tin chưa lưu hết hạn và ${res?.deletedExpiredSaved ?? 0} tin đã lưu quá 7 ngày.`
      );
    } catch (err) {
      Alert.alert('Lỗi', err.message);
    }
  }

  async function handleToggleSave(item) {
    try {
      const res = await toggleSaveNews(item.id, !item.isSaved);
      const updated = res?.item;
      if (updated) {
        setItems((prev) => {
          const next = prev.map((entry) => (entry.id === item.id ? updated : entry));
          return filterMode === 'saved' ? next.filter((entry) => entry.isSaved) : next;
        });
      }
      await loadNews(filterMode, searchText);
    } catch (err) {
      Alert.alert('Lỗi', err.message);
    }
  }

  async function handleDelete(item) {
    try {
      await deleteNews(item.id);
      setItems((prev) => prev.filter((entry) => entry.id !== item.id));
      await loadNews(filterMode, searchText);
    } catch (err) {
      Alert.alert('Lỗi', err.message);
    }
  }

  function handleOpenUrl(url) {
    if (!url) return;
    Linking.openURL(url).catch(() => {
      Alert.alert('Không thể mở liên kết', url);
    });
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
            <Text style={styles.heading}>Tin tức AI (4 giờ/lần)</Text>
            <Text style={styles.sub}>Tóm tắt thông minh & giữ tin quan trọng 7 ngày</Text>
          </View>
          <TouchableOpacity style={styles.prefsBtn} onPress={() => setPrefsModalVisible(true)}>
            <Text style={styles.prefsBtnText}>Chủ đề</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.primaryBtn, digesting && styles.btnDisabled]}
            onPress={handleDigestNow}
            disabled={digesting}
          >
            {digesting ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <Text style={styles.primaryBtnText}>Cập nhật ngay</Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.banner}>
          <View style={{ flex: 1 }}>
            <Text style={styles.bannerTitle}>Tin chưa lưu tự xóa lúc 00:00</Text>
            <Text style={styles.bannerSub}>
              Tin đã lưu được giữ 7 ngày • Bản tin kế tiếp: {formatDateTime(stats?.nextDigestAt)}
            </Text>
            {stats ? (
              <Text style={styles.bannerMeta}>
                Tổng: {stats.total ?? items.length} • Đã lưu: {stats.savedCount ?? 0} • Tự xóa 00:00: {stats.unsavedCount ?? 0}
              </Text>
            ) : null}
          </View>
          <TouchableOpacity style={styles.cleanupBtn} onPress={handleCleanupNow}>
            <Text style={styles.cleanupBtnText}>Dọn ngay</Text>
          </TouchableOpacity>
        </View>

        <TextInput
          style={styles.searchInput}
          value={searchText}
          onChangeText={setSearchText}
          placeholder="Tìm kiếm tin tức theo tiêu đề, nguồn..."
          placeholderTextColor={COLORS.placeholder}
        />

        <View style={styles.filterRow}>
          <TouchableOpacity
            style={[styles.filterPill, filterMode === 'all' && styles.filterPillActive]}
            onPress={() => setFilterMode('all')}
          >
            <Text style={[styles.filterText, filterMode === 'all' && styles.filterTextActive]}>Tất cả</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterPill, filterMode === 'saved' && styles.filterPillActive]}
            onPress={() => setFilterMode('saved')}
          >
            <Text style={[styles.filterText, filterMode === 'saved' && styles.filterTextActive]}>
              Đã lưu (7 ngày)
            </Text>
          </TouchableOpacity>
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.muted}>Đang tải bản tin AI...</Text>
          </View>
        ) : items.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>
              {filterMode === 'saved' ? 'Chưa có tin nào được lưu 7 ngày' : 'Chưa có bản tin nào'}
            </Text>
            <Text style={styles.muted}>
              Nhấn "Cập nhật ngay" hoặc kéo xuống để tổng hợp bản tin AI 4 giờ gần nhất.
            </Text>
          </View>
        ) : (
          items.map((item) => {
            const highlights = Array.isArray(item.aiHighlights) ? item.aiHighlights : [];
            return (
              <View key={item.id} style={styles.card}>
                <View style={styles.metaRow}>
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{item.category || 'Tổng hợp'}</Text>
                  </View>
                  <Text style={styles.sourceText}>{item.source || 'Nguồn RSS'}</Text>
                  {item.isSaved ? (
                    <View style={styles.savedBadge}>
                      <Text style={styles.savedBadgeText}>Lưu 7 ngày</Text>
                    </View>
                  ) : null}
                </View>

                <TouchableOpacity onPress={() => handleOpenUrl(item.url)} disabled={!item.url}>
                  <Text style={styles.cardTitle}>{item.title}</Text>
                </TouchableOpacity>

                {item.summary ? <Text style={styles.summary}>{item.summary}</Text> : null}

                {highlights.length > 0 ? (
                  <View style={styles.highlightsBox}>
                    <Text style={styles.highlightsHeading}>Điểm nổi bật AI</Text>
                    {highlights.map((bullet, idx) => (
                      <Text key={`${item.id}-hl-${idx}`} style={styles.highlightItem}>
                        • {bullet}
                      </Text>
                    ))}
                  </View>
                ) : null}

                <View style={styles.footerRow}>
                  <Text style={styles.expiryText}>
                    {item.isSaved ? 'Hết hạn sau 7 ngày: ' : 'Tự xóa lúc: '}
                    {formatDateTime(item.expiresAt)}
                  </Text>
                  <View style={styles.actionsRow}>
                    <TouchableOpacity
                      style={[styles.saveBtn, item.isSaved && styles.saveBtnActive]}
                      onPress={() => handleToggleSave(item)}
                    >
                      <Text style={[styles.saveBtnText, item.isSaved && styles.saveBtnTextActive]}>
                        {item.isSaved ? '✓ Đã lưu' : 'Lưu 7 ngày'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.delBtn} onPress={() => handleDelete(item)}>
                      <Text style={styles.delBtnText}>Xóa</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      <Modal
        visible={prefsModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setPrefsModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Chủ đề & Nguồn RSS tùy chỉnh</Text>
            <View style={styles.topicGrid}>
              {availableTopics.map((topic) => {
                const active = selectedTopics.includes(topic.id);
                return (
                  <TouchableOpacity
                    key={topic.id}
                    style={[styles.filterPill, active && styles.filterPillActive]}
                    onPress={() => toggleTopic(topic.id)}
                  >
                    <Text style={[styles.filterText, active && styles.filterTextActive]}>
                      {active ? '✓ ' : ''}{topic.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.modalLabel}>Thêm link RSS tùy chỉnh ({customFeeds.length})</Text>
            <TextInput
              style={styles.input}
              value={newFeedUrl}
              onChangeText={setNewFeedUrl}
              placeholder="https://vnexpress.net/rss/giao-duc.rss"
              placeholderTextColor={COLORS.placeholder}
              autoCapitalize="none"
            />
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
              <TextInput
                style={[styles.input, { flex: 1, marginBottom: 0 }]}
                value={newFeedSource}
                onChangeText={setNewFeedSource}
                placeholder="Tên nguồn (tùy chọn)"
                placeholderTextColor={COLORS.placeholder}
              />
              <TouchableOpacity style={styles.addFeedBtn} onPress={handleAddFeed}>
                <Text style={styles.primaryBtnText}>+ Thêm</Text>
              </TouchableOpacity>
            </View>

            {customFeeds.map((feed) => (
              <View key={feed.url} style={styles.feedChip}>
                <Text style={styles.feedChipText} numberOfLines={1}>{feed.source || feed.url}</Text>
                <TouchableOpacity onPress={() => setCustomFeeds((prev) => prev.filter((f) => f.url !== feed.url))}>
                  <Text style={styles.delBtnText}>Xóa</Text>
                </TouchableOpacity>
              </View>
            ))}

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setPrefsModalVisible(false)}
                disabled={savingPrefs}
              >
                <Text style={styles.cancelBtnText}>Đóng</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmBtn, savingPrefs && styles.btnDisabled]}
                onPress={handleSavePreferences}
                disabled={savingPrefs}
              >
                <Text style={styles.primaryBtnText}>{savingPrefs ? 'Đang lưu...' : 'Lưu & Cập nhật'}</Text>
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
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  heading: { color: COLORS.text, fontSize: 21, fontWeight: '700' },
  sub: { color: COLORS.muted, fontSize: 12, marginTop: 2 },
  prefsBtn: {
    backgroundColor: COLORS.glassStrong,
    paddingHorizontal: 12,
    minHeight: 40,
    justifyContent: 'center',
    borderRadius: 13,
    borderWidth: 1,
    borderColor: COLORS.subtleBorder
  },
  prefsBtnText: { color: COLORS.primary, fontWeight: '700', fontSize: 12.5 },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    minHeight: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center'
  },
  btnDisabled: { opacity: 0.65 },
  primaryBtnText: { color: '#ffffff', fontWeight: '700', fontSize: 12.5 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.amberSoft,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.36)',
    borderRadius: 18,
    padding: 12,
    marginBottom: 12
  },
  bannerTitle: { color: COLORS.amber, fontSize: 13, fontWeight: '700' },
  bannerSub: { color: COLORS.text, fontSize: 11.5, marginTop: 2 },
  bannerMeta: { color: COLORS.muted, fontSize: 11.5, marginTop: 4 },
  cleanupBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(217, 119, 6, 0.35)',
    paddingHorizontal: 11,
    minHeight: 36,
    justifyContent: 'center',
    borderRadius: 11
  },
  cleanupBtnText: { color: COLORS.amber, fontSize: 12, fontWeight: '700' },
  searchInput: {
    ...GLASS_INPUT,
    paddingHorizontal: 13,
    paddingVertical: 10,
    marginBottom: 10,
    fontSize: 13.5
  },
  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  filterPill: {
    paddingHorizontal: 15,
    minHeight: 38,
    justifyContent: 'center',
    borderRadius: 999,
    backgroundColor: COLORS.glassCard,
    borderWidth: 1,
    borderColor: COLORS.glassBorder
  },
  filterPillActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.violetBorder
  },
  filterText: { color: COLORS.muted, fontSize: 13, fontWeight: '500' },
  filterTextActive: { color: COLORS.primary, fontWeight: '700' },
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
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  badge: {
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999
  },
  badgeText: { color: COLORS.primary, fontSize: 11, fontWeight: '700' },
  sourceText: { color: COLORS.subtle, fontSize: 11.5, flex: 1 },
  savedBadge: {
    backgroundColor: COLORS.mintSoft,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999
  },
  savedBadgeText: { color: COLORS.mint, fontSize: 11, fontWeight: '700' },
  cardTitle: { color: COLORS.text, fontSize: 16, fontWeight: '700', lineHeight: 22 },
  summary: { color: COLORS.muted, fontSize: 13.5, lineHeight: 20, marginTop: 8 },
  highlightsBox: {
    marginTop: 10,
    padding: 11,
    borderRadius: 14,
    backgroundColor: COLORS.bgSoft,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.28)'
  },
  highlightsHeading: { color: COLORS.sky, fontSize: 12, fontWeight: '700', marginBottom: 4 },
  highlightItem: { color: COLORS.text, fontSize: 12.5, lineHeight: 18, marginTop: 2 },
  footerRow: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.subtleBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8
  },
  expiryText: { color: COLORS.subtle, fontSize: 11.5, flex: 1 },
  actionsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  saveBtn: {
    paddingHorizontal: 11,
    minHeight: 36,
    justifyContent: 'center',
    borderRadius: 11,
    backgroundColor: COLORS.glassStrong,
    borderWidth: 1,
    borderColor: COLORS.subtleBorder
  },
  saveBtnActive: {
    backgroundColor: COLORS.mintSoft,
    borderColor: 'rgba(5, 150, 105, 0.35)'
  },
  saveBtnText: { color: COLORS.muted, fontSize: 12, fontWeight: '700' },
  saveBtnTextActive: { color: COLORS.mint },
  delBtn: {
    paddingHorizontal: 11,
    minHeight: 36,
    justifyContent: 'center',
    borderRadius: 11,
    backgroundColor: COLORS.roseSoft
  },
  delBtnText: { color: COLORS.rose, fontSize: 12, fontWeight: '700' },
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
  modalTitle: { color: COLORS.text, fontSize: 17, fontWeight: '700', marginBottom: 12 },
  modalLabel: { color: COLORS.muted, fontSize: 12.5, fontWeight: '700', marginTop: 8, marginBottom: 6 },
  topicGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  input: {
    ...GLASS_INPUT,
    padding: 11,
    marginBottom: 8,
    fontSize: 13.5
  },
  addFeedBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    borderRadius: 14,
    justifyContent: 'center'
  },
  feedChip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.bg,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.subtleBorder,
    marginBottom: 6
  },
  feedChipText: { color: COLORS.text, fontSize: 12.5, flex: 1, marginRight: 8 },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 10 },
  cancelBtn: {
    backgroundColor: COLORS.primarySoft,
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center'
  },
  cancelBtnText: { color: COLORS.primary, fontSize: 13.5, fontWeight: '700' },
  confirmBtn: {
    flex: 1,
    backgroundColor: COLORS.primary,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center'
  }
});
