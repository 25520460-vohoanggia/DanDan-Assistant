import React from 'react';
import { Mail, CalendarPlus, ChevronRight, CheckCircle2, Clock } from 'lucide-react';

const CATEGORY_COLORS = {
  'Quan trọng': { bg: 'rgba(239, 68, 68, 0.12)', border: 'rgba(239, 68, 68, 0.28)', text: '#ef4444' },
  'Công việc': { bg: 'rgba(124, 58, 237, 0.12)', border: 'rgba(124, 58, 237, 0.28)', text: '#8b5cf6' },
  'Hóa đơn': { bg: 'rgba(14, 165, 233, 0.12)', border: 'rgba(14, 165, 233, 0.28)', text: '#0ea5e9' },
  'Khuyến mãi': { bg: 'rgba(234, 179, 8, 0.12)', border: 'rgba(234, 179, 8, 0.28)', text: '#eab308' },
  'Khác': { bg: 'rgba(100, 116, 139, 0.12)', border: 'rgba(100, 116, 139, 0.28)', text: '#94a3b8' }
};

export default function DashboardEmailCard({ emailData, onOpenEmails, onScheduleCreated }) {
  const messages = emailData?.messages || [];
  const stats = emailData?.stats || {};
  const pendingCount = emailData?.pendingEventCount || 0;
  const totalCount = stats.total ?? messages.length;

  const categories = stats.categories || {
    'Công việc': messages.filter((m) => m.category === 'Công việc').length,
    'Quan trọng': messages.filter((m) => m.category === 'Quan trọng').length,
    'Hóa đơn': messages.filter((m) => m.category === 'Hóa đơn').length,
    'Khuyến mãi': messages.filter((m) => m.category === 'Khuyến mãi').length
  };

  return (
    <div className="card dashboard-email-card">
      <div className="card-title" style={{ marginBottom: 12 }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Mail size={18} color="var(--primary)" />
          Thông báo Email mới & Phân loại AI
          {totalCount > 0 && (
            <span
              style={{
                fontSize: 11.5,
                fontWeight: 700,
                padding: '2px 8px',
                borderRadius: 999,
                background: 'rgba(124, 58, 237, 0.14)',
                color: 'var(--primary)'
              }}
            >
              {totalCount} email
            </span>
          )}
        </span>
        <button
          type="button"
          className="btn btn-secondary"
          style={{ padding: '5px 11px', fontSize: 12 }}
          onClick={onOpenEmails}
        >
          Hộp thư <ChevronRight size={13} />
        </button>
      </div>

      {/* Categorized Pill Counters */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
        {Object.entries(categories).map(([catName, count]) => {
          const style = CATEGORY_COLORS[catName] || CATEGORY_COLORS['Khác'];
          return (
            <div
              key={catName}
              style={{
                padding: '5px 10px',
                borderRadius: 12,
                fontSize: 12,
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                background: style.bg,
                border: `1px solid ${style.border}`,
                color: style.text
              }}
            >
              <span>{catName}</span>
              <span
                style={{
                  fontWeight: 800,
                  fontSize: 11,
                  padding: '1px 5px',
                  borderRadius: 6,
                  background: 'rgba(255, 255, 255, 0.25)'
                }}
              >
                {count || 0}
              </span>
            </div>
          );
        })}

        {pendingCount > 0 && (
          <div
            style={{
              padding: '5px 11px',
              borderRadius: 12,
              fontSize: 12,
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              background: 'rgba(244, 63, 94, 0.14)',
              border: '1px solid rgba(244, 63, 94, 0.3)',
              color: '#f43f5e',
              cursor: 'pointer'
            }}
            onClick={onOpenEmails}
            title="Bấm để duyệt các lịch hẹn được đề xuất từ email"
          >
            <CalendarPlus size={13} />
            <span>{pendingCount} lịch hẹn cần duyệt</span>
          </div>
        )}
      </div>

      {/* Recent Email Previews */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {messages.slice(0, 3).map((item) => {
          const catStyle = CATEGORY_COLORS[item.category] || CATEGORY_COLORS['Khác'];
          const dateStr = item.received_at ? new Date(item.received_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '';
          return (
            <div
              key={item.id}
              style={{
                padding: '9px 12px',
                borderRadius: 13,
                background: 'var(--surface-2)',
                border: '1px solid var(--border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                cursor: 'pointer'
              }}
              onClick={onOpenEmails}
            >
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 2 }}>
                  <span
                    style={{
                      fontSize: 10.5,
                      fontWeight: 700,
                      padding: '1px 6px',
                      borderRadius: 6,
                      background: catStyle.bg,
                      color: catStyle.text
                    }}
                  >
                    {item.category || 'Chung'}
                  </span>
                  <span className="muted" style={{ fontSize: 11.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {item.from_name || item.from_address || 'Người gửi ẩn'}
                  </span>
                  {dateStr && <span className="muted" style={{ fontSize: 10.5, marginLeft: 'auto' }}>{dateStr}</span>}
                </div>
                <div
                  style={{
                    fontSize: 13,
                    fontWeight: 600,
                    color: 'var(--text)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis'
                  }}
                >
                  {item.subject || '(Không có chủ đề)'}
                </div>
              </div>

              {item.extracted_event && item.proposal_status === 'pending' && (
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '3px 8px',
                    borderRadius: 8,
                    background: 'rgba(124, 58, 237, 0.16)',
                    color: 'var(--primary)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    flexShrink: 0
                  }}
                >
                  <CalendarPlus size={12} /> Đề xuất lịch
                </span>
              )}
            </div>
          );
        })}

        {messages.length === 0 && (
          <div className="muted" style={{ fontSize: 12.5, textAlign: 'center', padding: '14px 8px' }}>
            Hộp thư hiện đang trống hoặc chưa đồng bộ. Bấm "Hộp thư" để kết nối IMAP hoặc kiểm tra thư mới.
          </div>
        )}
      </div>
    </div>
  );
}
