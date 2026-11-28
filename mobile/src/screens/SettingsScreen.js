import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { getApiUrl, setApiUrl, mobileApi, refreshNativeWidget } from '../services/api';

export default function SettingsScreen({ user, onLogout, onReload }) {
  const [serverUrl, setServerUrl] = useState('');

  useEffect(() => {
    getApiUrl().then(setServerUrl);
  }, []);

  async function saveServer() {
    await setApiUrl(serverUrl);
    await refreshNativeWidget();
    Alert.alert('Thành công', 'Đã lưu địa chỉ Backend và đồng bộ sang Widget.');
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
    <View style={styles.container}>
      <Text style={styles.heading}>Cài đặt & Đồng bộ</Text>

      <View style={styles.card}>
        <Text style={styles.label}>Tài khoản Cloud: {user.email}</Text>
        <Text style={styles.muted}>Thành phố thời tiết: {user.city}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Địa chỉ Backend Server (LAN/Cloud)</Text>
        <TextInput
          style={styles.input}
          value={serverUrl}
          onChangeText={setServerUrl}
          autoCapitalize="none"
        />
        <TouchableOpacity style={styles.btn} onPress={saveServer}>
          <Text style={styles.btnText}>Lưu Server & Cập nhật Widget</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.secondaryBtn} onPress={syncGoogle}>
        <Text style={styles.btnText}>Đồng bộ Google Calendar ngay</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.logoutBtn} onPress={onLogout}>
        <Text style={{ color: '#fca5a5', fontWeight: '700' }}>Đăng xuất</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0b1020', padding: 16 },
  heading: { color: '#f8fafc', fontSize: 22, fontWeight: '800', marginBottom: 14 },
  card: { backgroundColor: '#131a2e', padding: 14, borderRadius: 14, marginBottom: 14 },
  label: { color: '#e2e8f0', fontWeight: '700', marginBottom: 6 },
  muted: { color: '#94a3b8', fontSize: 13 },
  input: {
    backgroundColor: '#0e1425',
    color: '#fff',
    padding: 12,
    borderRadius: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#1e293b'
  },
  btn: { backgroundColor: '#6366f1', padding: 12, borderRadius: 10, alignItems: 'center' },
  secondaryBtn: { backgroundColor: '#1b2440', padding: 14, borderRadius: 12, alignItems: 'center', marginBottom: 12 },
  logoutBtn: { backgroundColor: 'rgba(239,68,68,0.16)', padding: 14, borderRadius: 12, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '700' }
});
