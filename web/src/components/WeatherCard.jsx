import React, { useRef } from 'react';
import { CloudRain, Sun, Wind, Droplets, Compass, ChevronLeft, ChevronRight, Cloud, CloudSun } from 'lucide-react';

function getWeatherIcon(iconName, isNight = false) {
  if (iconName?.includes('rain') || iconName?.includes('drizzle')) {
    return <CloudRain size={16} color="#38bdf8" />;
  }
  if (iconName?.includes('cloud-sun') || iconName?.includes('cloud')) {
    return <CloudSun size={16} color="#fbbf24" />;
  }
  if (isNight) {
    return <Cloud size={16} color="#94a3b8" />;
  }
  return <Sun size={16} color="#f59e0b" />;
}

export default function WeatherCard({ weather }) {
  const scrollRef = useRef(null);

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

  function scroll(direction) {
    if (scrollRef.current) {
      const offset = direction === 'left' ? -220 : 220;
      scrollRef.current.scrollBy({ left: offset, behavior: 'smooth' });
    }
  }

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

      {/* DỰ BÁO THEO GIỜ - TRƯỢT SANG TRÁI ĐỂ XEM TIẾP */}
      {upcomingHours.length > 0 && (
        <div style={{ marginTop: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
            <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Dự báo theo giờ (Trượt để xem)
            </span>
            <div style={{ display: 'flex', gap: 4 }}>
              <button
                type="button"
                onClick={() => scroll('left')}
                style={{
                  background: 'var(--surface-2)',
                  border: '1px solid var(--border)',
                  borderRadius: 6,
                  padding: '2px 5px',
                  cursor: 'pointer',
                  color: 'var(--text)',
                  display: 'flex',
                  alignItems: 'center'
                }}
                aria-label="Xem giờ trước"
              >
                <ChevronLeft size={13} />
              </button>
              <button
                type="button"
                onClick={() => scroll('right')}
                style={{
                  background: 'var(--surface-2)',
                  border: '1px solid var(--border)',
                  borderRadius: 6,
                  padding: '2px 5px',
                  cursor: 'pointer',
                  color: 'var(--text)',
                  display: 'flex',
                  alignItems: 'center'
                }}
                aria-label="Trượt xem giờ tiếp theo"
              >
                <ChevronRight size={13} />
              </button>
            </div>
          </div>

          <div
            ref={scrollRef}
            style={{
              display: 'flex',
              gap: 8,
              overflowX: 'auto',
              paddingBottom: 6,
              scrollBehavior: 'smooth',
              WebkitOverflowScrolling: 'touch'
            }}
          >
            {upcomingHours.map((h, idx) => {
              const timeStr = h.time ? (h.time.includes('T') ? h.time.split('T')[1].slice(0, 5) : h.time.slice(11, 16)) : '--:--';
              const hourNum = parseInt(timeStr.slice(0, 2), 10) || 0;
              const isNight = hourNum < 6 || hourNum >= 18;
              const isFirst = idx === 0;

              return (
                <div
                  key={h.time || idx}
                  style={{
                    flex: '0 0 auto',
                    minWidth: 70,
                    padding: '8px 10px',
                    borderRadius: 14,
                    background: isFirst ? 'rgba(124, 58, 237, 0.15)' : 'var(--surface-2)',
                    border: isFirst ? '1.5px solid var(--primary)' : '1px solid var(--border)',
                    textAlign: 'center',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 3
                  }}
                >
                  <div style={{ fontSize: 11, fontWeight: isFirst ? 700 : 500, color: isFirst ? 'var(--primary)' : 'var(--muted)' }}>
                    {isFirst ? 'Bây giờ' : timeStr}
                  </div>
                  <div style={{ margin: '2px 0' }}>
                    {getWeatherIcon(h.icon, isNight)}
                  </div>
                  <div style={{ fontWeight: 800, fontSize: 13.5, color: 'var(--text)' }}>
                    {Math.round(h.tempC)}°
                  </div>
                  <div style={{ fontSize: 10, color: h.rainProb > 30 ? '#0284c7' : 'var(--muted)', fontWeight: h.rainProb > 30 ? 700 : 400 }}>
                    {h.rainProb > 0 ? `Mưa ${h.rainProb}%` : 'Khô ráo'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {!weather.live && weather.warning && (
        <div className="muted" style={{ marginTop: 8, fontSize: 11.5, color: 'var(--warning)' }}>{weather.warning}</div>
      )}
    </div>
  );
}
