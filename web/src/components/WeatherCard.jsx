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
          {isRain ? <CloudRain size={18} color="#38bdf8" /> : <Sun size={18} color="#fbbf24" />}
          Thời tiết — {weather.city}
        </span>
        <button className="btn btn-secondary" style={{ padding: '5px 10px', fontSize: 12 }} onClick={onRefresh}>
          <RefreshCw size={13} /> Cập nhật
        </button>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <div style={{ fontSize: 38, fontWeight: 800, lineHeight: 1.1 }}>
            {Math.round(current.tempC)}°C
          </div>
          <div style={{ fontSize: 14, color: '#cbd5e1', marginTop: 4 }}>{current.description}</div>
        </div>

        <div style={{ display: 'flex', gap: 16 }}>
          <div className="muted" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <Droplets size={15} color="#38bdf8" /> Độ ẩm {current.humidity}%
          </div>
          <div className="muted" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <Wind size={15} color="#a5b4fc" /> Gió {current.windKmh} km/h
          </div>
        </div>
      </div>

      <div
        style={{
          marginTop: 16,
          padding: 12,
          borderRadius: 10,
          background: 'rgba(99, 102, 241, 0.12)',
          border: '1px solid rgba(99, 102, 241, 0.25)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: 14, marginBottom: 4 }}>
          <Compass size={15} color="#a5b4fc" /> {advice.headline}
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
                borderRadius: 10,
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid var(--border)',
                textAlign: 'center'
              }}
            >
              <div className="muted" style={{ fontSize: 11 }}>{h.time.slice(11, 16)}</div>
              <div style={{ fontWeight: 700, margin: '4px 0' }}>{Math.round(h.tempC)}°</div>
              <div className="muted" style={{ fontSize: 11 }}>Mưa {h.rainProb}%</div>
            </div>
          ))}
        </div>
      )}

      {!weather.live && weather.warning && (
        <div className="muted" style={{ marginTop: 10, color: '#fcd34d' }}>{weather.warning}</div>
      )}
    </div>
  );
}
