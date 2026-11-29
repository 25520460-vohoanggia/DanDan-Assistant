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
            trackColor={{ false: '#334155', true: '#6366f1' }}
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
        <Text style={styles.btnText}>Đồng bộ Google Calendar ngay</Text>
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
            placeholderTextColor="#64748b"
          />
          <TouchableOpacity style={styles.btn} onPress={saveServer}>
            <Text style={styles.btnText}>Lưu Server &amp; Cập nhật Widget</Text>
          </TouchableOpacity>
        </View>
      )}

      <TouchableOpacity style={styles.logoutBtn} onPress={onLogout}>
        <Text style={{ color: '#fca5a5', fontWeight: '700' }}>Đăng xuất</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0b1020', padding: 16 },
  heading: { color: '#f8fafc', fontSize: 22, fontWeight: '800', marginBottom: 14 },
  card: {
    backgroundColor: '#131a2e',
    padding: 14,
    borderRadius: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#1e293b'
  },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { color: '#e2e8f0', fontWeight: '700', marginBottom: 4 },
  muted: { color: '#94a3b8', fontSize: 12.5, lineHeight: 18 },
  input: {
    backgroundColor: '#0e1425',
    color: '#fff',
    padding: 12,
    borderRadius: 10,
    marginTop: 6,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#1e293b'
  },
  btn: { backgroundColor: '#6366f1', padding: 12, borderRadius: 10, alignItems: 'center' },
  secondaryBtn: { backgroundColor: '#1b2440', padding: 14, borderRadius: 12, alignItems: 'center', marginBottom: 12 },
  advancedToggle: { alignItems: 'center', paddingVertical: 8, marginBottom: 10 },
  advancedToggleText: { color: '#94a3b8', fontSize: 12.5 },
  logoutBtn: { backgroundColor: 'rgba(239,68,68,0.16)', padding: 14, borderRadius: 12, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '700' }
});
