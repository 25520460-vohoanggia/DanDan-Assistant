import React from 'react';
import { Newspaper, ChevronRight, ExternalLink, Sparkles, Clock } from 'lucide-react';

export default function DashboardNewsCard({ newsItems = [], onOpenNews }) {
  const items = Array.isArray(newsItems) ? newsItems : [];

  return (
    <div className="card dashboard-news-card">
      <div className="card-title" style={{ marginBottom: 12 }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Newspaper size={18} color="var(--accent)" />
          Tin tức AI tổng hợp mới nhất
          {items.length > 0 && (
            <span
              style={{
                fontSize: 11.5,
                fontWeight: 700,
                padding: '2px 8px',
                borderRadius: 999,
                background: 'rgba(56, 189, 248, 0.14)',
                color: 'var(--accent)'
              }}
            >
              {items.length} tin
            </span>
          )}
        </span>
        <button
          type="button"
          className="btn btn-secondary"
          style={{ padding: '5px 11px', fontSize: 12 }}
          onClick={onOpenNews}
        >
          Bản tin đầy đủ <ChevronRight size={13} />
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
        {items.slice(0, 3).map((item) => (
          <div
            key={item.id}
            style={{
              padding: '10px 12px',
              borderRadius: 13,
              background: 'var(--surface-2)',
              border: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              gap: 5
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span
                  style={{
                    fontSize: 10.5,
                    fontWeight: 700,
                    padding: '2px 6px',
                    borderRadius: 6,
                    background: 'rgba(124, 58, 237, 0.1)',
                    color: 'var(--primary)'
                  }}
                >
                  {item.category || 'Chung'}
                </span>
                <span className="muted" style={{ fontSize: 11.5 }}>
                  {item.source || 'Tin tức'}
                </span>
              </div>

              {item.url && (
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="muted"
                  style={{ fontSize: 11, display: 'flex', alignItems: 'center', gap: 3, textDecoration: 'none' }}
                  title="Mở bài viết gốc"
                >
                  Đọc báo <ExternalLink size={11} />
                </a>
              )}
            </div>

            <div
              style={{
                fontSize: 13.5,
                fontWeight: 600,
                color: 'var(--text)',
                lineHeight: 1.35
              }}
            >
              {item.title}
            </div>

            {item.summary && (
              <div
                className="muted"
                style={{
                  fontSize: 12,
                  lineHeight: 1.4,
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden'
                }}
              >
                {item.summary}
              </div>
            )}
          </div>
        ))}

        {items.length === 0 && (
          <div className="muted" style={{ fontSize: 12.5, textAlign: 'center', padding: '14px 8px' }}>
            Hệ thống đang tự động cập nhật bản tin AI chu kỳ 4 giờ/lần. Bấm "Bản tin đầy đủ" để quét tin ngay.
          </div>
        )}
      </div>
    </div>
  );
}
