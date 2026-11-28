import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { mobileApi, setToken, getApiUrl, setApiUrl } from '../services/api';

export default function AuthScreen({ onAuthenticated }) {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [serverUrl, setServerUrl] = useState('');
  const [showServer, setShowServer] = useState(false);
  const [loading, setLoading] = useState(false);

  async function toggleServerConfig() {
    if (!showServer) {
      const current = await getApiUrl();
      setServerUrl(current);
    }
    setShowServer(!showServer);
  }

  async function handleSubmit() {
    setLoading(true);
    try {
      if (serverUrl.trim()) {
        await setApiUrl(serverUrl);
      }
      const data =
        mode === 'login'
          ? await mobileApi.login({ email, password })
          : await mobileApi.register({ email, password, fullName, city: 'Ho Chi Minh City' });
      await setToken(data.token);
      onAuthenticated(data.user);
    } catch (err) {
      Alert.alert('Lỗi', err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Life OS Assistant</Text>
      <Text style={styles.subtitle}>Đồng bộ lịch trình, hẹn giờ & thời tiết trên Cloud</Text>

      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, mode === 'login' && styles.tabActive]}
          onPress={() => setMode('login')}
        >
          <Text style={styles.tabText}>Đăng nhập</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, mode === 'register' && styles.tabActive]}
          onPress={() => setMode('register')}
        >
          <Text style={styles.tabText}>Tạo tài khoản</Text>
        </TouchableOpacity>
      </View>

      {mode === 'register' && (
        <TextInput
          style={styles.input}
          placeholder="Họ và tên"
          placeholderTextColor="#64748b"
          value={fullName}
          onChangeText={setFullName}
        />
      )}

      <TextInput
        style={styles.input}
        placeholder="Email cá nhân"
        placeholderTextColor="#64748b"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />

      <TextInput
        style={styles.input}
        placeholder="Mật khẩu (tối thiểu 6 ký tự)"
        placeholderTextColor="#64748b"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />

      <TouchableOpacity onPress={toggleServerConfig} style={{ marginBottom: 12 }}>
        <Text style={{ color: '#818cf8', fontSize: 13 }}>
          {showServer ? 'Ẩn cấu hình Server' : 'Cấu hình địa chỉ Backend Server (LAN/Cloud)'}
        </Text>
      </TouchableOpacity>

      {showServer && (
        <TextInput
          style={styles.input}
          placeholder="http://192.168.1.x:4000"
          placeholderTextColor="#64748b"
          autoCapitalize="none"
          value={serverUrl}
          onChangeText={setServerUrl}
        />
      )}

      <TouchableOpacity style={styles.button} onPress={handleSubmit} disabled={loading}>
        <Text style={styles.buttonText}>{loading ? 'Đang xử lý...' : mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0b1020', padding: 24, justifyContent: 'center' },
  title: { color: '#f8fafc', fontSize: 28, fontWeight: '800', marginBottom: 6 },
  subtitle: { color: '#94a3b8', fontSize: 14, marginBottom: 24 },
  tabs: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  tab: { flex: 1, padding: 12, borderRadius: 10, backgroundColor: '#131a2e', alignItems: 'center' },
  tabActive: { backgroundColor: '#6366f1' },
  tabText: { color: '#ffffff', fontWeight: '600' },
  input: {
    backgroundColor: '#131a2e',
    color: '#ffffff',
    borderRadius: 10,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#1e293b'
  },
  button: { backgroundColor: '#6366f1', padding: 15, borderRadius: 12, alignItems: 'center', marginTop: 6 },
  buttonText: { color: '#ffffff', fontWeight: '700', fontSize: 16 }
});
