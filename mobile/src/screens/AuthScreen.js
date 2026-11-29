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
import { COLORS, GLASS_CARD, GLASS_INPUT } from '../theme';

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
      <View style={styles.glassPanel}>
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
            placeholderTextColor={COLORS.placeholder}
            value={fullName}
            onChangeText={setFullName}
          />
        )}

        <TextInput
          style={styles.input}
          placeholder="Email cá nhân (Gmail)"
          placeholderTextColor={COLORS.placeholder}
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />

        {mode !== 'forgot' && (
          <TextInput
            style={styles.input}
            placeholder="Mật khẩu (tối thiểu 6 ký tự)"
            placeholderTextColor={COLORS.placeholder}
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent', padding: 20, justifyContent: 'center' },
  glassPanel: {
    ...GLASS_CARD,
    backgroundColor: COLORS.glassStrong,
    padding: 22,
    borderRadius: 26,
    marginBottom: 0
  },
  title: { color: COLORS.text, fontSize: 26, fontWeight: '700', marginBottom: 18 },
  helperText: { color: COLORS.muted, fontSize: 13.5, lineHeight: 20, marginBottom: 14 },
  noticeBox: {
    backgroundColor: COLORS.mintSoft,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.32)',
    borderRadius: 14,
    padding: 12,
    marginBottom: 12
  },
  noticeText: { color: COLORS.mint, fontSize: 13, fontWeight: '500', lineHeight: 19 },
  input: {
    ...GLASS_INPUT,
    marginBottom: 12
  },
  forgotWrap: { alignSelf: 'flex-end', minHeight: 36, justifyContent: 'center', marginBottom: 12, marginTop: -4 },
  forgotText: { color: COLORS.primary, fontSize: 13.5, fontWeight: '700' },
  button: {
    backgroundColor: COLORS.primary,
    minHeight: 50,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4
  },
  buttonText: { color: '#ffffff', fontWeight: '700', fontSize: 16 },
  switchWrap: { marginTop: 18, minHeight: 40, justifyContent: 'center', alignItems: 'center' },
  switchText: { color: COLORS.muted, fontSize: 13.5 },
  switchAction: { color: COLORS.primary, fontWeight: '700' }
});
