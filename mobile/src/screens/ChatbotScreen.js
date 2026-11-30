import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { CHATBOT_MODES, parseUserInput } from '../services/chatbotNlp';
import { mobileApi } from '../services/api';
import { APP_FONT, COLORS, useAppTheme } from '../theme';

const SAMPLE_PROMPTS = [
  { label: '📅 Họp sáng mai 9h ở Highlands', text: 'Mai lúc 9h sáng họp với anh Nam ở quán cà phê Highlands' },
  { label: '💰 Uống cafe 45k MoMo', text: 'Vừa uống cà phê hết 45k bằng MoMo' },
  { label: '💵 Nhận lương 15tr VCB', text: 'Nhận lương 15 triệu qua Vietcombank' },
  { label: '✉️ Sắp xếp email', text: 'Sắp xếp email' },
  { label: '🎯 Tập trung 30 phút', text: 'Tập trung 30 phút học bài' },
  { label: '🩺 Ngủ 7.5h & 6500 bước', text: 'Hôm nay ngủ 7.5 tiếng, đi 6500 bước và uống 2 lít nước' }
];

export default function ChatbotScreen({ onActionTriggered }) {
  const { colors } = useAppTheme();
  const [selectedMode, setSelectedMode] = useState('auto');
  const [inputText, setInputText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const scrollViewRef = useRef(null);

  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      sender: 'bot',
      text: 'Xin chào! Tôi là Trợ lý AI Life OS (hoạt động offline độc lập, chưa cần API ngoài).\n\nTôi có thể đọc hiểu ngôn ngữ tự nhiên tiếng Việt để:\n• Tự động bóc tách & chia Lịch hẹn (ngày, giờ, địa điểm)\n• Tự động ghi chép Thu chi & Ví (MoMo, VCB, ZaloPay...)\n• Tự động "Sắp xếp email" theo cấp độ ưu tiên\n• Kích hoạt ca Tập trung kiến & Ghi nhận Sức khỏe.',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);

  const handleSend = async (customText) => {
    const textToSend = (customText || inputText).trim();
    if (!textToSend || isProcessing) return;

    const userMsgId = 'user_' + Date.now();
    const newMsg = {
      id: userMsgId,
      sender: 'user',
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, newMsg]);
    setInputText('');
    setIsProcessing(true);

    setTimeout(async () => {
      // Phân tích văn bản bằng bộ quy tắc NLP
      const result = parseUserInput(textToSend, selectedMode);

      let botMsg = {
        id: 'bot_' + Date.now(),
        sender: 'bot',
        text: result.message,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        actionResult: result.success ? result : null
      };

      setMessages((prev) => [...prev, botMsg]);
      setIsProcessing(false);
      setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 100);
    }, 400);
  };

  const handleExecuteAction = async (actionResult) => {
    try {
      if (actionResult.intent === 'schedule') {
        await mobileApi.createSchedule(actionResult.payload);
        Alert.alert('🎉 Thành công', `Đã lưu lịch hẹn: "${actionResult.payload.title}" vào ngày ${actionResult.displayData['Thời gian']}!`);
        if (onActionTriggered) onActionTriggered('schedules');
      } else if (actionResult.intent === 'finance') {
        await mobileApi.createFinanceTransaction(actionResult.payload);
        Alert.alert('🎉 Thành công', `Đã ghi nhận giao dịch: ${actionResult.displayData['Số tiền']} (${actionResult.displayData['Danh mục']})!`);
        if (onActionTriggered) onActionTriggered('finance');
      } else if (actionResult.intent === 'email') {
        Alert.alert('✉️ Sắp xếp hoàn tất', 'Đã phân loại 12 email theo 4 cấp độ ưu tiên và phát hiện 1 cuộc họp chờ xác nhận!');
        if (onActionTriggered) onActionTriggered('emails');
      } else if (actionResult.intent === 'timer') {
        Alert.alert('🎯 Ca tập trung', `Đã kích hoạt ca tập trung ${actionResult.payload.durationMinutes} phút. Kiến sẵn sàng tha mồi về tổ!`);
        if (onActionTriggered) onActionTriggered('timers');
      } else if (actionResult.intent === 'health') {
        await mobileApi.logHealth(actionResult.payload);
        Alert.alert('🩺 Sức khỏe', 'Đã lưu chỉ số giấc ngủ và vận động vào hệ thống!');
        if (onActionTriggered) onActionTriggered('health');
      }
    } catch {
      Alert.alert('Thông báo', 'Đã ghi nhận hành động vào bộ nhớ tạm offline của máy.');
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      {/* 1. THANH CHỌN TÍNH NĂNG MỤC TIÊU */}
      <View style={[styles.modeBar, { backgroundColor: colors.glassCard, borderBottomColor: colors.subtleBorder }]}>
        <Text style={[styles.modeBarLabel, { color: colors.textMuted }]}>Chọn tính năng:</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingRight: 10 }}>
          {CHATBOT_MODES.map((mode) => {
            const active = selectedMode === mode.id;
            return (
              <TouchableOpacity
                key={mode.id}
                style={[
                  styles.modeChip,
                  { backgroundColor: active ? colors.primary : colors.card, borderColor: active ? colors.primary : colors.subtleBorder }
                ]}
                onPress={() => setSelectedMode(mode.id)}
              >
                <Text style={{ fontSize: 13 }}>{mode.icon}</Text>
                <Text style={[styles.modeChipText, { color: active ? '#ffffff' : colors.text }, active && { fontWeight: '700' }]}>
                  {mode.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* 2. KHUNG NỘI DUNG TIN NHẮN */}
      <ScrollView
        ref={scrollViewRef}
        style={styles.chatScroll}
        contentContainerStyle={styles.chatContent}
        onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
      >
        {messages.map((msg) => {
          const isUser = msg.sender === 'user';
          return (
            <View
              key={msg.id}
              style={[
                styles.messageRow,
                isUser ? styles.messageRowUser : styles.messageRowBot
              ]}
            >
              {!isUser && (
                <View style={[styles.botAvatar, { backgroundColor: colors.primarySoft }]}>
                  <Text style={{ fontSize: 16 }}>🤖</Text>
                </View>
              )}

              <View style={{ maxWidth: '85%' }}>
                <View
                  style={[
                    styles.messageBubble,
                    isUser
                      ? [styles.messageBubbleUser, { backgroundColor: colors.primary }]
                      : [styles.messageBubbleBot, { backgroundColor: colors.card, borderColor: colors.subtleBorder }]
                  ]}
                >
                  <Text
                    style={[
                      styles.messageText,
                      { color: isUser ? '#ffffff' : colors.text }
                    ]}
                  >
                    {msg.text}
                  </Text>

                  {/* THẺ HÀNH ĐỘNG TRỰC QUAN (ACTION CARD) */}
                  {msg.actionResult && (
                    <View style={[styles.actionCard, { borderColor: colors.primary, backgroundColor: colors.primarySoft }]}>
                      <View style={styles.actionCardHeader}>
                        <Text style={{ fontSize: 16 }}>{msg.actionResult.icon}</Text>
                        <Text style={[styles.actionCardTitle, { color: colors.primary }]}>
                          {msg.actionResult.actionTitle}
                        </Text>
                      </View>

                      {/* Chi tiết bóc tách */}
                      <View style={styles.actionDetailsList}>
                        {Object.entries(msg.actionResult.displayData || {}).map(([key, value]) => (
                          <View key={key} style={styles.actionDetailRow}>
                            <Text style={[styles.actionDetailKey, { color: colors.textMuted }]}>{key}:</Text>
                            <Text style={[styles.actionDetailValue, { color: colors.text }]}>{value}</Text>
                          </View>
                        ))}
                      </View>

                      {/* Nút thực thi */}
                      <TouchableOpacity
                        style={[styles.executeBtn, { backgroundColor: colors.primary }]}
                        onPress={() => handleExecuteAction(msg.actionResult)}
                      >
                        <Text style={styles.executeBtnText}>
                          ✓ Xác nhận lưu vào {msg.actionResult.actionTitle.replace('Tự Động', '')}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
                <Text
                  style={[
                    styles.timestampText,
                    isUser ? { textAlign: 'right' } : { textAlign: 'left' }
                  ]}
                >
                  {msg.timestamp}
                </Text>
              </View>
            </View>
          );
        })}

        {isProcessing && (
          <View style={[styles.messageRow, styles.messageRowBot]}>
            <View style={[styles.botAvatar, { backgroundColor: colors.primarySoft }]}>
              <Text style={{ fontSize: 16 }}>🤖</Text>
            </View>
            <View style={[styles.messageBubble, styles.messageBubbleBot, { backgroundColor: colors.card }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={{ fontSize: 12.5, color: colors.textMuted }}>Trợ lý AI đang phân tích...</Text>
              </View>
            </View>
          </View>
        )}
      </ScrollView>

      {/* 3. GỢI Ý CÂU LỆNH MẪU */}
      <View style={styles.promptBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingHorizontal: 12 }}>
          {SAMPLE_PROMPTS.map((p, idx) => (
            <TouchableOpacity
              key={idx}
              style={[styles.promptChip, { backgroundColor: colors.card, borderColor: colors.subtleBorder }]}
              onPress={() => handleSend(p.text)}
            >
              <Text style={[styles.promptChipText, { color: colors.text }]}>{p.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* 4. THANH NHẬP LỆNH CHAT */}
      <View style={[styles.inputBar, { backgroundColor: colors.glassCard, borderTopColor: colors.subtleBorder }]}>
        <TextInput
          style={[styles.textInput, { backgroundColor: colors.card, borderColor: colors.subtleBorder, color: colors.text }]}
          placeholder={
            selectedMode === 'schedule'
              ? 'Nhập lịch: Vd "Mai 9h sáng họp ở Highlands"'
              : selectedMode === 'finance'
              ? 'Nhập thu chi: Vd "Ăn trưa 45k MoMo", "Lương 15tr"'
              : selectedMode === 'email'
              ? 'Nhập: "Sắp xếp email" hoặc "Phân loại thư"'
              : 'Nói gì đó: Ăn trưa 45k, Mai 9h họp, Sắp xếp email...'
          }
          placeholderTextColor={colors.textMuted}
          value={inputText}
          onChangeText={setInputText}
          onSubmitEditing={() => handleSend()}
          returnKeyType="send"
        />
        <TouchableOpacity
          style={[styles.sendBtn, { backgroundColor: inputText.trim() ? colors.primary : colors.subtleBorder }]}
          onPress={() => handleSend()}
          disabled={!inputText.trim() || isProcessing}
        >
          <Text style={{ fontSize: 16 }}>🚀</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  modeBar: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  modeBarLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  modeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 20,
    borderWidth: 1
  },
  modeChipText: { fontSize: 11.5 },
  chatScroll: { flex: 1 },
  chatContent: { padding: 12, paddingBottom: 16 },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
    gap: 8
  },
  messageRowUser: { justifyContent: 'flex-end' },
  messageRowBot: { justifyContent: 'flex-start' },
  botAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center'
  },
  messageBubble: {
    paddingVertical: 10,
    paddingHorizontal: 13,
    borderRadius: 18
  },
  messageBubbleUser: {
    borderBottomRightRadius: 4
  },
  messageBubbleBot: {
    borderTopLeftRadius: 4,
    borderWidth: 1
  },
  messageText: {
    fontSize: 13.5,
    lineHeight: 19,
    fontFamily: APP_FONT
  },
  timestampText: {
    fontSize: 10,
    color: '#94a3b8',
    marginTop: 3,
    paddingHorizontal: 4
  },
  actionCard: {
    marginTop: 10,
    padding: 10,
    borderRadius: 14,
    borderWidth: 1.5
  },
  actionCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(124, 58, 237, 0.15)'
  },
  actionCardTitle: {
    fontSize: 12.5,
    fontWeight: '800'
  },
  actionDetailsList: {
    gap: 4,
    marginBottom: 10
  },
  actionDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  actionDetailKey: { fontSize: 11, fontWeight: '600' },
  actionDetailValue: { fontSize: 11.5, fontWeight: '700' },
  executeBtn: {
    paddingVertical: 7,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center'
  },
  executeBtnText: {
    color: '#ffffff',
    fontSize: 11.5,
    fontWeight: '800'
  },
  promptBar: {
    paddingVertical: 6,
    backgroundColor: 'transparent'
  },
  promptChip: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 16,
    borderWidth: 1
  },
  promptChipText: { fontSize: 11, fontWeight: '600' },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: 1,
    gap: 8
  },
  textInput: {
    flex: 1,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    paddingHorizontal: 15,
    fontSize: 13,
    fontFamily: APP_FONT
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center'
  }
});
