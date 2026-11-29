import React from 'react';
import { CloudRain, Sun, Wind, Droplets, Compass } from 'lucide-react';

export default function WeatherCard({ weather }) {
  if (!weather) {
    return (
      <div className="card weather-card-compact">
        <div className="card-title">
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sun size={18} color="#d97706" /> Thời tiết
          </span>
        </div>
        <div className="muted" style={{ fontSize: 13 }}>Đang tự động cập nhật thời tiết...</div>
      </div>
    );
  }

  const { current, advice, upcomingHours = [] } = weather;
  const isRain = current?.icon?.includes('rain') || current?.icon?.includes('drizzle');

  return (
    <div className="card weather-card-compact">
      <div className="card-title" style={{ marginBottom: 12 }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {isRain ? <CloudRain size={18} color="#0284c7" /> : <Sun size={18} color="#d97706" />}
          Thời tiết — {weather.city}
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14 }}>
        <div>
          <div style={{ fontSize: 36, fontWeight: 800, lineHeight: 1.1, color: 'var(--text)', letterSpacing: '-0.02em' }}>
            {Math.round(current.tempC)}°C
          </div>
          <div style={{ fontSize: 13.5, color: 'var(--muted)', marginTop: 4, fontWeight: 500 }}>
            {current.description}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div className="muted" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5 }}>
            <Droplets size={14} color="#0284c7" /> Độ ẩm {current.humidity}%
          </div>
          <div className="muted" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5 }}>
            <Wind size={14} color="#7c3aed" /> Gió {current.windKmh} km/h
          </div>
        </div>
      </div>

      {advice && (
        <div
          style={{
            marginTop: 14,
            padding: '10px 12px',
            borderRadius: 14,
            background: 'rgba(124, 58, 237, 0.08)',
            border: '1px solid rgba(124, 58, 237, 0.18)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13, marginBottom: 3, color: 'var(--text)' }}>
            <Compass size={14} color="#7c3aed" /> {advice.headline}
          </div>
          <div className="muted" style={{ fontSize: 12, lineHeight: 1.45 }}>{advice.detail}</div>
        </div>
      )}

      {upcomingHours.length > 0 && (
        <div style={{ display: 'flex', gap: 8, overflowX: 'auto', marginTop: 12, paddingBottom: 2 }}>
          {upcomingHours.slice(0, 4).map((h) => (
            <div
              key={h.time}
              style={{
                minWidth: 68,
                padding: '6px 8px',
                borderRadius: 12,
                background: 'var(--surface-2)',
                border: '1px solid var(--border)',
                textAlign: 'center'
              }}
            >
              <div className="muted" style={{ fontSize: 10.5 }}>{h.time.slice(11, 16)}</div>
              <div style={{ fontWeight: 700, margin: '2px 0', fontSize: 13, color: 'var(--text)' }}>{Math.round(h.tempC)}°</div>
              <div className="muted" style={{ fontSize: 10.5 }}>Mưa {h.rainProb}%</div>
            </div>
          ))}
        </div>
      )}

      {!weather.live && weather.warning && (
        <div className="muted" style={{ marginTop: 8, fontSize: 11.5, color: 'var(--warning)' }}>{weather.warning}</div>
      )}
    </div>
  );
}
