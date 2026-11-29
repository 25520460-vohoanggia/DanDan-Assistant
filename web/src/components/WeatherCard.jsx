import React from 'react';
import { CloudRain, Sun, Wind, Droplets, RefreshCw, Compass } from 'lucide-react';

export default function WeatherCard({ weather, onRefresh }) {
  if (!weather) {
    return (
      <div className="card">
        <div className="card-title">Thời tiết & Gợi ý hôm nay</div>
        <div className="muted">Đang tải dữ liệu thời tiết...</div>
      </div>
    );
  }

  const { current, advice, upcomingHours = [] } = weather;
  const isRain = current?.icon?.includes('rain') || current?.icon?.includes('drizzle');

  return (
    <div className="card">
      <div className="card-title">
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {isRain ? <CloudRain size={18} color="#0284c7" /> : <Sun size={18} color="#d97706" />}
          Thời tiết — {weather.city}
        </span>
        <button className="btn btn-secondary" style={{ padding: '5px 10px', fontSize: 12 }} onClick={onRefresh}>
          <RefreshCw size={13} /> Cập nhật
        </button>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <div style={{ fontSize: 38, fontWeight: 700, lineHeight: 1.1, color: 'var(--text)' }}>
            {Math.round(current.tempC)}°C
          </div>
          <div style={{ fontSize: 14, color: 'var(--muted)', marginTop: 4 }}>{current.description}</div>
        </div>

        <div style={{ display: 'flex', gap: 16 }}>
          <div className="muted" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <Droplets size={15} color="#0284c7" /> Độ ẩm {current.humidity}%
          </div>
          <div className="muted" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <Wind size={15} color="#7c3aed" /> Gió {current.windKmh} km/h
          </div>
        </div>
      </div>

      <div
        style={{
          marginTop: 16,
          padding: 12,
          borderRadius: 14,
          background: 'rgba(124, 58, 237, 0.08)',
          border: '1px solid rgba(124, 58, 237, 0.18)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 14, marginBottom: 4, color: 'var(--text)' }}>
          <Compass size={15} color="#7c3aed" /> {advice.headline}
        </div>
        <div className="muted">{advice.detail}</div>
      </div>

      {upcomingHours.length > 0 && (
        <div style={{ display: 'flex', gap: 8, overflowX: 'auto', marginTop: 14, paddingBottom: 4 }}>
          {upcomingHours.slice(0, 6).map((h) => (
            <div
              key={h.time}
              style={{
                minWidth: 74,
                padding: '8px 10px',
                borderRadius: 13,
                background: 'var(--surface-2)',
                border: '1px solid var(--border)',
                textAlign: 'center'
              }}
            >
              <div className="muted" style={{ fontSize: 11 }}>{h.time.slice(11, 16)}</div>
              <div style={{ fontWeight: 700, margin: '4px 0', color: 'var(--text)' }}>{Math.round(h.tempC)}°</div>
              <div className="muted" style={{ fontSize: 11 }}>Mưa {h.rainProb}%</div>
            </div>
          ))}
        </div>
      )}

      {!weather.live && weather.warning && (
        <div className="muted" style={{ marginTop: 10, color: 'var(--warning)' }}>{weather.warning}</div>
      )}
    </div>
  );
}
