import React, { useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { getApiUrl, mobileApi, refreshNativeWidget, setApiUrl } from '../services/api';
import { COLORS, GLASS_CARD, GLASS_INPUT, SHADOW_GLASS } from '../theme';

export default function SettingsScreen({
  user,
  autoSyncEnabled = true,
  onToggleAutoSync,
  isOffline = false,
  pendingQueueCount = 0,
  lastSyncedAt,
  onSyncNow,
  onLogout,
  onReload
}) {
  const [serverUrl, setServerUrl] = useState('');
  const [showAdvancedServer, setShowAdvancedServer] = useState(false);

  useEffect(() => {
    getApiUrl().then(setServerUrl);
  }, []);

  async function saveServer() {
    await setApiUrl(serverUrl);
    await refreshNativeWidget();
    Alert.alert('Thành công', 'Đã lưu địa chỉ máy chủ đồng bộ.');
  }

  async function syncGoogle() {
    try {
      const res = await mobileApi.syncGoogleCalendar();
      Alert.alert('Đồng bộ thành công', `Kéo về ${res.importedCount}, đẩy lên ${res.pushedCount} lịch.`);
      await onReload();
    } catch (err) {
      Alert.alert('Thông báo', err.message);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 28 }}>
      <Text style={styles.heading}>Cài đặt &amp; Đồng bộ</Text>

      <View style={styles.card}>
        <Text style={styles.label}>Tài khoản Cloud: {user.email}</Text>
        <Text style={styles.muted}>Thành phố thời tiết: {user.city}</Text>
      </View>

      <View style={styles.card}>
        <View style={styles.switchRow}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={styles.label}>Tự đồng bộ khi có mạng / 4G</Text>
            <Text style={styles.muted}>
              App mở bình thường khi Offline và tự đẩy dữ liệu lên Cloud ngay khi kết nối mạng trở lại.
            </Text>
          </View>
          <Switch
            value={autoSyncEnabled}
            onValueChange={onToggleAutoSync}
            trackColor={{ false: '#cbd5e1', true: COLORS.primary }}
            thumbColor="#ffffff"
          />
        </View>

        <Text style={[styles.muted, { marginTop: 10 }]}>
          Trạng thái: {isOffline ? 'Đang Offline (lưu cục bộ)' : 'Đang kết nối Cloud'}
          {pendingQueueCount > 0 ? ` • ${pendingQueueCount} mục chờ đồng bộ` : ''}
        </Text>
        {lastSyncedAt ? (
          <Text style={[styles.muted, { marginTop: 4 }]}>
            Đồng bộ gần nhất: {new Date(lastSyncedAt).toLocaleString('vi-VN')}
          </Text>
        ) : null}

        <TouchableOpacity style={[styles.btn, { marginTop: 12 }]} onPress={onSyncNow}>
          <Text style={styles.btnText}>Đồng bộ dữ liệu ngay</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.secondaryBtn} onPress={syncGoogle}>
        <Text style={styles.secondaryBtnText}>Đồng bộ Google Calendar ngay</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.advancedToggle}
        onPress={() => setShowAdvancedServer((v) => !v)}
      >
        <Text style={styles.advancedToggleText}>
          {showAdvancedServer ? 'Ẩn cấu hình Server nâng cao' : 'Cấu hình địa chỉ Server nâng cao (LAN/Cloud)'}
        </Text>
      </TouchableOpacity>

      {showAdvancedServer && (
        <View style={styles.card}>
          <Text style={styles.label}>Địa chỉ máy chủ (LAN hoặc Vercel URL)</Text>
          <TextInput
            style={styles.input}
            value={serverUrl}
            onChangeText={setServerUrl}
            autoCapitalize="none"
            placeholder="https://ten-mien.vercel.app"
            placeholderTextColor={COLORS.placeholder}
          />
          <TouchableOpacity style={styles.btn} onPress={saveServer}>
            <Text style={styles.btnText}>Lưu Server &amp; Cập nhật Widget</Text>
          </TouchableOpacity>
        </View>
      )}

      <TouchableOpacity style={styles.logoutBtn} onPress={onLogout}>
        <Text style={{ color: COLORS.rose, fontWeight: '700', fontSize: 15 }}>Đăng xuất</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent', padding: 16 },
  heading: { color: COLORS.text, fontSize: 22, fontWeight: '700', marginBottom: 14 },
  card: {
    ...GLASS_CARD
  },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { color: COLORS.text, fontWeight: '700', marginBottom: 4 },
  muted: { color: COLORS.muted, fontSize: 12.5, lineHeight: 18 },
  input: {
    ...GLASS_INPUT,
    marginTop: 6,
    marginBottom: 10
  },
  btn: {
    backgroundColor: COLORS.primary,
    minHeight: 48,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center'
  },
  secondaryBtn: {
    backgroundColor: COLORS.glassStrong,
    borderWidth: 1,
    borderColor: COLORS.subtleBorder,
    minHeight: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    ...SHADOW_GLASS
  },
  secondaryBtnText: { color: COLORS.primary, fontWeight: '700', fontSize: 14.5 },
  advancedToggle: { alignItems: 'center', minHeight: 40, justifyContent: 'center', marginBottom: 10 },
  advancedToggleText: { color: COLORS.subtle, fontSize: 13 },
  logoutBtn: {
    backgroundColor: COLORS.roseSoft,
    borderWidth: 1,
    borderColor: 'rgba(244, 63, 94, 0.28)',
    minHeight: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center'
  },
  btnText: { color: '#ffffff', fontWeight: '700', fontSize: 15 }
});
