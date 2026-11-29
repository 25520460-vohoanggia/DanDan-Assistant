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
import {
  APP_FONT,
  COLORS,
  GLASS_CARD,
  GLASS_INPUT,
  SHADOW_GLASS,
  THEME_PRESETS,
  normalizeHex,
  useAppTheme
} from '../theme';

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
  const { themeColor, setThemeColor, colors } = useAppTheme();
  const [customHexInput, setCustomHexInput] = useState(themeColor);
  const [serverUrl, setServerUrl] = useState('');
  const [showAdvancedServer, setShowAdvancedServer] = useState(false);

  useEffect(() => {
    getApiUrl().then(setServerUrl);
  }, []);

  useEffect(() => {
    setCustomHexInput(themeColor);
  }, [themeColor]);

  const handleApplyCustomHex = async () => {
    const valid = normalizeHex(customHexInput);
    if (!valid) {
      Alert.alert('Mã màu chưa hợp lệ', 'Vui lòng nhập định dạng Hex ví dụ: #7c3aed hoặc #0284c7');
      return;
    }
    await setThemeColor(valid);
    Alert.alert('Thành công', `Đã áp dụng màu chủ đạo mới: ${valid}`);
  };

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
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 36 }}>
      <Text style={[styles.heading, { color: colors.text }]}>Cài đặt &amp; Tùy biến</Text>

      {/* Account Profile Card */}
      <View style={[styles.card, { borderColor: colors.subtleBorder }]}>
        <Text style={[styles.label, { color: colors.text }]}>Tài khoản Cloud: {user.email}</Text>
        <Text style={[styles.muted, { color: colors.textMuted }]}>Thành phố thời tiết: {user.city}</Text>
      </View>

      {/* Custom Theme Color Picker Card */}
      <View style={[styles.card, { borderColor: colors.subtleBorder }]}>
        <Text style={[styles.label, { color: colors.text, fontSize: 16 }]}>
          🎨 Tùy biến màu sắc giao diện
        </Text>
        <Text style={[styles.muted, { color: colors.textMuted, marginBottom: 12 }]}>
          Chọn một bảng màu pastel yêu thích hoặc tự nhập mã màu Hex tùy chọn:
        </Text>

        {/* Preset Color Swatches */}
        <View style={styles.swatchesRow}>
          {THEME_PRESETS.map((preset) => {
            const isSelected = themeColor.toLowerCase() === preset.hex.toLowerCase();
            return (
              <TouchableOpacity
                key={preset.id}
                style={[
                  styles.swatchItem,
                  { borderColor: isSelected ? colors.text : 'transparent' }
                ]}
                onPress={() => {
                  setCustomHexInput(preset.hex);
                  setThemeColor(preset.hex);
                }}
              >
                <View style={[styles.swatchCircle, { backgroundColor: preset.hex }]} />
                <Text
                  style={[
                    styles.swatchText,
                    { color: isSelected ? colors.primary : colors.textMuted }
                  ]}
                >
                  {preset.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Custom Hex Input */}
        <View style={styles.hexInputRow}>
          <TextInput
            style={[styles.input, { flex: 1, marginBottom: 0, borderColor: colors.subtleBorder, color: colors.text }]}
            value={customHexInput}
            onChangeText={setCustomHexInput}
            placeholder="#7c3aed"
            placeholderTextColor={colors.textMuted}
            autoCapitalize="none"
          />
          <TouchableOpacity
            style={[styles.btn, { backgroundColor: colors.primary, paddingHorizontal: 16 }]}
            onPress={handleApplyCustomHex}
          >
            <Text style={styles.btnText}>Áp dụng màu</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Cloud & Auto-Sync Settings */}
      <View style={[styles.card, { borderColor: colors.subtleBorder }]}>
        <View style={styles.switchRow}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={[styles.label, { color: colors.text }]}>Tự đồng bộ khi có mạng / 4G</Text>
            <Text style={[styles.muted, { color: colors.textMuted }]}>
              App mở bình thường khi Offline và tự đẩy dữ liệu lên Cloud ngay khi kết nối mạng trở lại.
            </Text>
          </View>
          <Switch
            value={autoSyncEnabled}
            onValueChange={onToggleAutoSync}
            trackColor={{ false: '#cbd5e1', true: colors.primary }}
            thumbColor="#ffffff"
          />
        </View>

        <Text style={[styles.muted, { marginTop: 10, color: colors.textMuted }]}>
          Trạng thái: {isOffline ? 'Đang Offline (lưu cục bộ)' : 'Đang kết nối Cloud'}
          {pendingQueueCount > 0 ? ` • ${pendingQueueCount} mục chờ đồng bộ` : ''}
        </Text>
        {lastSyncedAt ? (
          <Text style={[styles.muted, { marginTop: 4, color: colors.textMuted }]}>
            Đồng bộ gần nhất: {new Date(lastSyncedAt).toLocaleString('vi-VN')}
          </Text>
        ) : null}

        <TouchableOpacity
          style={[styles.btn, { marginTop: 12, backgroundColor: colors.primary }]}
          onPress={onSyncNow}
        >
          <Text style={styles.btnText}>Đồng bộ dữ liệu ngay</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={[styles.secondaryBtn, { borderColor: colors.primary }]}
        onPress={syncGoogle}
      >
        <Text style={[styles.secondaryBtnText, { color: colors.primary }]}>
          Đồng bộ Google Calendar ngay
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.advancedToggle}
        onPress={() => setShowAdvancedServer((v) => !v)}
      >
        <Text style={[styles.advancedToggleText, { color: colors.textMuted }]}>
          {showAdvancedServer ? 'Ẩn cấu hình Server nâng cao' : 'Cấu hình địa chỉ Server nâng cao (LAN/Cloud)'}
        </Text>
      </TouchableOpacity>

      {showAdvancedServer && (
        <View style={[styles.card, { borderColor: colors.subtleBorder }]}>
          <Text style={[styles.label, { color: colors.text }]}>Địa chỉ máy chủ (LAN hoặc Vercel URL)</Text>
          <TextInput
            style={[styles.input, { borderColor: colors.subtleBorder, color: colors.text }]}
            value={serverUrl}
            onChangeText={setServerUrl}
            autoCapitalize="none"
            placeholder="https://ten-mien.vercel.app"
            placeholderTextColor={colors.textMuted}
          />
          <TouchableOpacity
            style={[styles.btn, { backgroundColor: colors.primary }]}
            onPress={saveServer}
          >
            <Text style={styles.btnText}>Lưu Server &amp; Cập nhật Widget</Text>
          </TouchableOpacity>
        </View>
      )}

      <TouchableOpacity style={styles.logoutBtn} onPress={onLogout}>
        <Text style={{ color: '#ef4444', fontWeight: '700', fontSize: 15, fontFamily: APP_FONT }}>
          Đăng xuất
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent', padding: 16 },
  heading: { fontSize: 22, fontWeight: '700', marginBottom: 14, fontFamily: APP_FONT },
  card: {
    ...GLASS_CARD,
    marginBottom: 14
  },
  label: { fontSize: 15, fontWeight: '700', marginBottom: 4, fontFamily: APP_FONT },
  muted: { fontSize: 13, lineHeight: 18, fontFamily: APP_FONT },
  swatchesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14
  },
  swatchItem: {
    alignItems: 'center',
    padding: 6,
    borderRadius: 12,
    borderWidth: 2
  },
  swatchCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginBottom: 4
  },
  swatchText: {
    fontSize: 11,
    fontWeight: '700',
    fontFamily: APP_FONT
  },
  hexInputRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center'
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  input: {
    ...GLASS_INPUT,
    marginBottom: 10
  },
  btn: {
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    ...SHADOW_GLASS
  },
  btnText: { color: '#ffffff', fontWeight: '700', fontSize: 14, fontFamily: APP_FONT },
  secondaryBtn: {
    borderWidth: 1.5,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 12,
    backgroundColor: 'rgba(255,255,255,0.7)'
  },
  secondaryBtnText: { fontWeight: '700', fontSize: 14, fontFamily: APP_FONT },
  advancedToggle: {
    paddingVertical: 8,
    alignItems: 'center',
    marginBottom: 10
  },
  advancedToggleText: { fontSize: 13, textDecorationLine: 'underline', fontFamily: APP_FONT },
  logoutBtn: {
    paddingVertical: 14,
    alignItems: 'center',
    borderRadius: 12,
    backgroundColor: 'rgba(254, 226, 226, 0.7)',
    borderWidth: 1,
    borderColor: '#fca5a5',
    marginTop: 10
  }
});
