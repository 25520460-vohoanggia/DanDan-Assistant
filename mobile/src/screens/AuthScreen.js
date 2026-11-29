import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert
} from 'react-native';
import { mobileApi, setCachedUser, setToken } from '../services/api';

export default function AuthScreen({ onAuthenticated }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập email hợp lệ.');
      return;
    }
    if (mode !== 'forgot' && password.length < 6) {
      Alert.alert('Mật khẩu chưa đạt', 'Mật khẩu phải có ít nhất 6 ký tự.');
      return;
    }
    if (mode === 'register' && !fullName.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập họ và tên.');
      return;
    }

    setLoading(true);
    setNotice('');
    try {
      if (mode === 'forgot') {
        const res = await mobileApi.forgotPassword({ email: cleanEmail });
        const msg =
          res?.message ||
          'Đã gửi liên kết đặt lại mật khẩu về Gmail của bạn. Vui lòng kiểm tra Hộp thư đến hoặc mục Spam.';
        setNotice(msg);
        Alert.alert('Đã gửi email khôi phục', msg);
        return;
      }

      const data =
        mode === 'login'
          ? await mobileApi.login({ email: cleanEmail, password })
          : await mobileApi.register({
              email: cleanEmail,
              password,
              fullName: fullName.trim(),
              city: 'Ho Chi Minh City'
            });

      if (data?.requiresEmailConfirmation) {
        setNotice(data.message || 'Vui lòng kiểm tra email để xác nhận tài khoản trước khi đăng nhập.');
        setMode('login');
        return;
      }

      await Promise.all([setToken(data.token), setCachedUser(data.user)]);
      onAuthenticated(data.user);
    } catch (err) {
      Alert.alert('Thông báo', err.message || 'Không thể kết nối tới máy chủ.');
    } finally {
      setLoading(false);
    }
  }

  const titleText =
    mode === 'register'
      ? 'Tạo tài khoản'
      : mode === 'forgot'
        ? 'Quên mật khẩu'
        : 'Life OS Assistant';

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{titleText}</Text>

      {mode === 'forgot' ? (
        <Text style={styles.helperText}>
          Nhập Gmail bạn đã dùng để tạo tài khoản. Hệ thống sẽ gửi liên kết xác thực đặt lại mật khẩu về hộp thư của bạn.
        </Text>
      ) : null}

      {notice ? (
        <View style={styles.noticeBox}>
          <Text style={styles.noticeText}>{notice}</Text>
        </View>
      ) : null}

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
        placeholder="Email cá nhân (Gmail)"
        placeholderTextColor="#64748b"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />

      {mode !== 'forgot' && (
        <TextInput
          style={styles.input}
          placeholder="Mật khẩu (tối thiểu 6 ký tự)"
          placeholderTextColor="#64748b"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />
      )}

      {mode === 'login' && (
        <TouchableOpacity
          onPress={() => {
            setNotice('');
            setMode('forgot');
          }}
          style={styles.forgotWrap}
        >
          <Text style={styles.forgotText}>Quên mật khẩu?</Text>
        </TouchableOpacity>
      )}

      <TouchableOpacity style={styles.button} onPress={handleSubmit} disabled={loading}>
        <Text style={styles.buttonText}>
          {loading
            ? 'Đang xử lý...'
            : mode === 'login'
              ? 'Đăng nhập'
              : mode === 'register'
                ? 'Tạo tài khoản'
                : 'Gửi email xác thực'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.switchWrap}
        onPress={() => {
          setNotice('');
          setMode(mode === 'login' ? 'register' : 'login');
        }}
      >
        <Text style={styles.switchText}>
          {mode === 'login'
            ? 'Chưa có tài khoản? '
            : mode === 'register'
              ? 'Đã có tài khoản? '
              : ''}
          <Text style={styles.switchAction}>
            {mode === 'login'
              ? 'Tạo tài khoản'
              : mode === 'register'
                ? 'Đăng nhập'
                : 'Quay lại Đăng nhập'}
          </Text>
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0b1020', padding: 24, justifyContent: 'center' },
  title: { color: '#f8fafc', fontSize: 28, fontWeight: '800', marginBottom: 22 },
  helperText: { color: '#94a3b8', fontSize: 13, lineHeight: 19, marginBottom: 14 },
  noticeBox: {
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.35)',
    borderRadius: 10,
    padding: 12,
    marginBottom: 12
  },
  noticeText: { color: '#6ee7b7', fontSize: 12.5, lineHeight: 18 },
  input: {
    backgroundColor: '#131a2e',
    color: '#ffffff',
    borderRadius: 10,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#1e293b'
  },
  forgotWrap: { alignSelf: 'flex-end', marginBottom: 14, marginTop: -2 },
  forgotText: { color: '#818cf8', fontSize: 13, fontWeight: '600' },
  button: { backgroundColor: '#6366f1', padding: 15, borderRadius: 12, alignItems: 'center', marginTop: 4 },
  buttonText: { color: '#ffffff', fontWeight: '700', fontSize: 16 },
  switchWrap: { marginTop: 18, alignItems: 'center' },
  switchText: { color: '#94a3b8', fontSize: 13.5 },
  switchAction: { color: '#818cf8', fontWeight: '700' }
});
