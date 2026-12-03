import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView
} from 'react-native';
import { getApiUrl, mobileApi, setApiUrl, setCachedUser, setToken } from '../services/api';
import { COLORS, GLASS_CARD, GLASS_INPUT } from '../theme';

export default function AuthScreen({ onAuthenticated, onUseOffline }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [showServerConfig, setShowServerConfig] = useState(false);
  const [serverUrl, setServerUrl] = useState('');

  useEffect(() => {
    getApiUrl().then(setServerUrl).catch(() => {});
  }, []);

  async function handleSaveServerUrl() {
    if (!serverUrl.trim()) {
      Alert.alert('Thiếu địa chỉ', 'Vui lòng nhập URL máy chủ (ví dụ https://xxx.awsapprunner.com hoặc http://192.168.1.x:4000).');
      return;
    }
    const saved = await setApiUrl(serverUrl);
    setServerUrl(saved);
    setNotice(`Đã lưu địa chỉ Server: ${saved}`);
    setShowServerConfig(false);
  }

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
      ? 'Tạo tài khoản DanDan'
      : mode === 'forgot'
        ? 'Quên mật khẩu'
        : 'DanDan Mobile';

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <View style={styles.glassPanel}>
        <View style={styles.brandBadge}>
          <View style={styles.brandDot} />
          <Text style={styles.brandBadgeText}>DANDAN · ĐỒNG BỘ TÀI KHOẢN WEB</Text>
        </View>
        <Text style={styles.title}>{titleText}</Text>
        <Text style={styles.subtitleText}>
          Đăng nhập cùng tài khoản Web để đồng bộ Focus Fishing, Lịch hẹn, Tài chính và Trợ lý AI.
        </Text>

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

        {typeof onUseOffline === 'function' && (
          <TouchableOpacity style={styles.offlineBtn} onPress={onUseOffline}>
            <Text style={styles.offlineBtnText}>Dùng chế độ Offline (chưa cần Server)</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.serverToggle}
          onPress={() => setShowServerConfig((v) => !v)}
        >
          <Text style={styles.serverToggleText}>
            {showServerConfig ? 'Ẩn cấu hình Server' : `⚙️ Cấu hình Server AWS / LAN (${serverUrl || 'mặc định'})`}
          </Text>
        </TouchableOpacity>

        {showServerConfig && (
          <View style={styles.serverBox}>
            <Text style={styles.serverHelp}>
              Trên điện thoại thật, hãy nhập URL Web AWS (https://...) hoặc IP LAN máy tính (http://192.168.x.x:4000).
            </Text>
            <TextInput
              style={styles.input}
              placeholder="https://your-app.awsapprunner.com"
              placeholderTextColor={COLORS.placeholder}
              autoCapitalize="none"
              autoCorrect={false}
              value={serverUrl}
              onChangeText={setServerUrl}
            />
            <TouchableOpacity style={styles.saveServerBtn} onPress={handleSaveServerUrl}>
              <Text style={styles.saveServerText}>Lưu địa chỉ Server</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: 'transparent', padding: 20, justifyContent: 'center' },
  glassPanel: {
    ...GLASS_CARD,
    backgroundColor: '#FFFFFF',
    padding: 22,
    borderRadius: 24,
    marginBottom: 0
  },
  brandBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: COLORS.bgSoft,
    borderWidth: 1,
    borderColor: COLORS.violetBorder,
    marginBottom: 10
  },
  brandDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.primary },
  brandBadgeText: { fontSize: 10.5, fontWeight: '700', color: COLORS.primary, letterSpacing: 0.4 },
  title: { color: COLORS.text, fontSize: 24, fontWeight: '800', marginBottom: 6 },
  subtitleText: { color: COLORS.muted, fontSize: 13, lineHeight: 19, marginBottom: 16 },
  helperText: { color: COLORS.muted, fontSize: 13.5, lineHeight: 20, marginBottom: 14 },
  noticeBox: {
    backgroundColor: COLORS.mintSoft,
    borderWidth: 1,
    borderColor: 'rgba(22, 163, 74, 0.25)',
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
    backgroundColor: COLORS.obsidian,
    minHeight: 50,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4
  },
  buttonText: { color: '#ffffff', fontWeight: '700', fontSize: 15.5 },
  switchWrap: { marginTop: 18, minHeight: 40, justifyContent: 'center', alignItems: 'center' },
  switchText: { color: COLORS.muted, fontSize: 13.5 },
  switchAction: { color: COLORS.primary, fontWeight: '700' },
  offlineBtn: {
    marginTop: 10,
    minHeight: 44,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.subtleBorder,
    backgroundColor: COLORS.bgElevated,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14
  },
  offlineBtnText: { color: COLORS.text, fontSize: 13, fontWeight: '600' },
  serverToggle: { marginTop: 14, alignItems: 'center', paddingVertical: 6 },
  serverToggleText: { color: COLORS.subtle, fontSize: 12, textDecorationLine: 'underline', textAlign: 'center' },
  serverBox: {
    marginTop: 10,
    padding: 12,
    borderRadius: 16,
    backgroundColor: COLORS.bgSoft,
    borderWidth: 1,
    borderColor: COLORS.subtleBorder
  },
  serverHelp: { color: COLORS.muted, fontSize: 12, lineHeight: 17, marginBottom: 8 },
  saveServerBtn: {
    backgroundColor: COLORS.obsidian,
    borderRadius: 999,
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center'
  },
  saveServerText: { color: '#ffffff', fontWeight: '700', fontSize: 13.5 }
});
