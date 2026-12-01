import React, { useRef, useState } from 'react';
import { Send, Bot, Calendar, Wallet, Mail, Target, Heart, Sparkles, CheckCircle2 } from 'lucide-react';
import { CHATBOT_MODES, parseUserInput } from '../services/chatbotNlp';
import { api } from '../api';

const SAMPLE_PROMPTS = [
  { label: '📅 Họp sáng mai 9h ở Highlands', text: 'Mai lúc 9h sáng họp với anh Nam ở quán cà phê Highlands' },
  { label: '💰 Uống cafe 45k MoMo', text: 'Vừa uống cà phê hết 45k bằng MoMo' },
  { label: '💵 Nhận lương 15tr VCB', text: 'Nhận lương 15 triệu qua Vietcombank' },
  { label: '✉️ Sắp xếp email', text: 'Sắp xếp email' },
  { label: '🎯 Tập trung 30 phút', text: 'Tập trung 30 phút học bài' },
  { label: '🩺 Ngủ 7.5h & 6500 bước', text: 'Hôm nay ngủ 7.5 tiếng, đi 6500 bước và uống 2 lít nước' }
];

export default function ChatbotSection({ onActionCompleted, onNavigateTab }) {
  const [selectedMode, setSelectedMode] = useState('auto');
  const [inputText, setInputText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const scrollRef = useRef(null);

  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      sender: 'bot',
      text: 'Xin chào! Tôi là Trợ lý AI Life OS (hoạt động offline thông minh, chưa cần API ngoài).\n\nTôi có thể đọc hiểu ngôn ngữ tự nhiên tiếng Việt để:\n• Tự động bóc tách & tạo Lịch hẹn (ngày, giờ, địa điểm)\n• Tự động ghi chép Thu chi & Ví (MoMo, Vietcombank, ZaloPay...)\n• Tự động "Sắp xếp email" theo cấp độ ưu tiên\n• Khởi động ca Tập trung kiến Pomodoro & Ghi nhận Sức khỏe.',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);

  const handleSend = async (customText) => {
    const textToSend = (customText || inputText).trim();
    if (!textToSend || isProcessing) return;

    const userMsg = {
      id: 'user_' + Date.now(),
      sender: 'user',
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setIsProcessing(true);

    setTimeout(() => {
      const result = parseUserInput(textToSend, selectedMode);

      const botMsg = {
        id: 'bot_' + Date.now(),
        sender: 'bot',
        text: result.message,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        actionResult: result.success ? result : null
      };

      setMessages((prev) => [...prev, botMsg]);
      setIsProcessing(false);
      setTimeout(() => {
        if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
      }, 50);
    }, 350);
  };

  const handleExecuteAction = async (actionResult) => {
    try {
      if (actionResult.intent === 'schedule') {
        await api.createSchedule(actionResult.payload);
        alert(`🎉 Đã thêm Lịch hẹn: "${actionResult.payload.title}" vào ngày ${actionResult.displayData['Thời gian']}!`);
        if (onActionCompleted) onActionCompleted();
        if (onNavigateTab) onNavigateTab('schedules');
      } else if (actionResult.intent === 'finance') {
        await api.createFinanceTransaction(actionResult.payload);
        alert(`🎉 Đã lưu giao dịch: ${actionResult.displayData['Số tiền']} (${actionResult.displayData['Danh mục']}) vào Sổ ví!`);
        if (onActionCompleted) onActionCompleted();
        if (onNavigateTab) onNavigateTab('finance');
      } else if (actionResult.intent === 'email') {
        const res = await api.syncEmails().catch(() => api.fetchEmails());
        const total = Array.isArray(res?.emails) ? res.emails.length : (res?.syncedCount ?? 0);
        alert(`✉️ Đã sắp xếp ${total > 0 ? total : 'các'} email theo cấp độ ưu tiên!`);
        if (onActionCompleted) onActionCompleted();
        if (onNavigateTab) onNavigateTab('emails');
      } else if (actionResult.intent === 'timer') {
        const durationSeconds = actionResult.payload.durationSeconds || 25 * 60;
        await api.createTimer({
          label: actionResult.payload.label,
          durationSeconds,
          targetTime: new Date(Date.now() + durationSeconds * 1000).toISOString()
        });
        alert(`🎯 Đã thiết lập ca tập trung ${actionResult.payload.durationMinutes} phút. Kiến xuất phát từ Tổ!`);
        if (onActionCompleted) onActionCompleted();
        if (onNavigateTab) onNavigateTab('timers');
      } else if (actionResult.intent === 'health') {
        await api.logHealth(actionResult.payload);
        alert('🩺 Đã lưu chỉ số sức khỏe & giấc ngủ vào hệ thống!');
        if (onActionCompleted) onActionCompleted();
        if (onNavigateTab) onNavigateTab('health');
      }
    } catch (err) {
      alert(`Không thể thực thi: ${err?.message || 'Vui lòng kiểm tra đăng nhập / kết nối máy chủ.'}`);
    }
  };

  return (
    <div className="card" style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', height: '680px' }}>
      {/* Header & Bộ chọn tính năng mục tiêu */}
      <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)', background: 'var(--surface-2)', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ width: 34, height: 34, borderRadius: 12, background: 'var(--primary)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Bot size={18} />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 14 }}>Trợ lý AI Thông minh (Offline NLP)</div>
            <div className="muted" style={{ fontSize: 11 }}>Tự động bóc tách Lịch hẹn, Thu chi ví, Sắp xếp email theo văn bản</div>
          </div>
        </div>

        {/* Thanh filter phân loại */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {CHATBOT_MODES.map((mode) => {
            const active = selectedMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                className={`filter-pill ${active ? 'active' : ''}`}
                style={{ fontSize: 12, padding: '4px 10px', borderRadius: 20 }}
                onClick={() => setSelectedMode(mode.id)}
              >
                <span>{mode.icon}</span>
                <span>{mode.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Danh sách tin nhắn Chat */}
      <div ref={scrollRef} style={{ flex: 1, overflowY: 'auto', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {messages.map((msg) => {
          const isUser = msg.sender === 'user';
          return (
            <div key={msg.id} style={{ display: 'flex', justifyContent: isUser ? 'flex-end' : 'flex-start', gap: 10 }}>
              {!isUser && (
                <div style={{ width: 30, height: 30, borderRadius: '50%', background: 'var(--surface-2)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, flexShrink: 0, marginTop: 4 }}>
                  🤖
                </div>
              )}
              <div style={{ maxWidth: '80%' }}>
                <div
                  style={{
                    padding: '12px 16px',
                    borderRadius: 18,
                    borderBottomRightRadius: isUser ? 4 : 18,
                    borderTopLeftRadius: !isUser ? 4 : 18,
                    background: isUser ? 'var(--primary)' : 'var(--surface-2)',
                    color: isUser ? '#ffffff' : 'var(--text)',
                    border: isUser ? 'none' : '1px solid var(--border)',
                    fontSize: 13.5,
                    lineHeight: 1.5,
                    whiteSpace: 'pre-wrap'
                  }}
                >
                  {msg.text}

                  {/* THẺ HÀNH ĐỘNG ACTION CARD */}
                  {msg.actionResult && (
                    <div
                      style={{
                        marginTop: 12,
                        padding: 12,
                        borderRadius: 14,
                        background: 'var(--surface)',
                        border: '1.5px solid var(--primary)',
                        color: 'var(--text)',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.06)'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13, marginBottom: 8, paddingBottom: 6, borderBottom: '1px solid var(--border)' }}>
                        <span style={{ fontSize: 16 }}>{msg.actionResult.icon}</span>
                        <span style={{ color: 'var(--primary)' }}>{msg.actionResult.actionTitle}</span>
                      </div>

                      <div style={{ display: 'grid', gap: 5, fontSize: 12, marginBottom: 10 }}>
                        {Object.entries(msg.actionResult.displayData || {}).map(([key, val]) => (
                          <div key={key} style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span className="muted" style={{ fontWeight: 600 }}>{key}:</span>
                            <span style={{ fontWeight: 700 }}>{val}</span>
                          </div>
                        ))}
                      </div>

                      <button
                        type="button"
                        className="btn btn-primary"
                        style={{ width: '100%', fontSize: 12, padding: '7px 12px', justifyContent: 'center' }}
                        onClick={() => handleExecuteAction(msg.actionResult)}
                      >
                        <CheckCircle2 size={14} />
                        <span>Xác nhận lưu vào {msg.actionResult.actionTitle.replace('Tự Động', '')}</span>
                      </button>
                    </div>
                  )}
                </div>
                <div className="muted" style={{ fontSize: 10.5, marginTop: 3, textAlign: isUser ? 'right' : 'left' }}>
                  {msg.timestamp}
                </div>
              </div>
            </div>
          );
        })}

        {isProcessing && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 8 }}>
            <span style={{ fontSize: 14 }}>🤖</span>
            <span className="muted" style={{ fontSize: 12 }}>Trợ lý AI đang bóc tách nội dung...</span>
          </div>
        )}
      </div>

      {/* Gợi ý câu lệnh mẫu */}
      <div style={{ padding: '8px 16px', background: 'var(--surface)', borderTop: '1px solid var(--border)', display: 'flex', gap: 6, overflowX: 'auto', whiteSpace: 'nowrap' }}>
        {SAMPLE_PROMPTS.map((p, idx) => (
          <button
            key={idx}
            type="button"
            className="filter-pill"
            style={{ fontSize: 11, padding: '4px 10px', flexShrink: 0 }}
            onClick={() => handleSend(p.text)}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Thanh nhập liệu */}
      <div style={{ padding: '10px 16px', background: 'var(--surface-2)', borderTop: '1px solid var(--border)', display: 'flex', gap: 8, alignItems: 'center' }}>
        <input
          type="text"
          className="input"
          style={{ flex: 1, borderRadius: 24, padding: '8px 16px', fontSize: 13 }}
          placeholder={
            selectedMode === 'schedule'
              ? 'Nhập lịch: Vd "Mai 9h sáng họp ở Highlands"'
              : selectedMode === 'finance'
              ? 'Nhập thu chi: Vd "Ăn trưa 45k MoMo", "Lương 15tr VCB"'
              : selectedMode === 'email'
              ? 'Nhập: "Sắp xếp email" hoặc "Phân loại thư"'
              : 'Nói gì đó: Ăn trưa 45k, Mai 9h họp với sếp, Sắp xếp email...'
          }
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleSend();
          }}
        />
        <button
          type="button"
          className="btn btn-primary"
          style={{ width: 40, height: 40, padding: 0, borderRadius: '50%', justifyContent: 'center' }}
          disabled={!inputText.trim() || isProcessing}
          onClick={() => handleSend()}
        >
          <Send size={16} />
        </button>
      </div>
    </div>
  );
}
