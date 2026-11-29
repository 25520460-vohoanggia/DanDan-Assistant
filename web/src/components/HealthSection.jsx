import React, { useEffect, useState } from 'react';
import {
  Heart,
  Moon,
  Footprints,
  Droplets,
  Zap,
  Sparkles,
  Sun,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Smile
} from 'lucide-react';
import { api } from '../api';

const QUALITY_OPTIONS = [
  { id: 'poor', label: 'Chưa sâu giấc', icon: '🥱', scoreBonus: 0 },
  { id: 'fair', label: 'Bình thường', icon: '😐', scoreBonus: 10 },
  { id: 'good', label: 'Ngủ sâu & Tốt', icon: '😊', scoreBonus: 20 },
  { id: 'excellent', label: 'Rất sảng khoái', icon: '🌟', scoreBonus: 25 }
];

export default function HealthSection() {
  const [dailyData, setDailyData] = useState(null);
  const [recentLogs, setRecentLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Form states
  const [sleepHours, setSleepHours] = useState(7.5);
  const [sleepQuality, setSleepQuality] = useState('good');
  const [steps, setSteps] = useState(6500);
  const [energyScore, setEnergyScore] = useState(85);
  const [waterMl, setWaterMl] = useState(2000);
  const [notes, setNotes] = useState('');

  async function loadHealth() {
    setLoading(true);
    setError('');
    try {
      const [dailyRes, recentRes] = await Promise.all([
        api.getHealthDaily(),
        api.getHealthRecent(7)
      ]);
      setDailyData(dailyRes);
      setRecentLogs(recentRes.logs || []);

      if (dailyRes.log) {
        setSleepHours(dailyRes.log.sleepHours || 7.0);
        setSleepQuality(dailyRes.log.sleepQuality || 'good');
        setSteps(dailyRes.log.steps || 0);
        setEnergyScore(dailyRes.log.energyScore || 80);
        setWaterMl(dailyRes.log.waterMl || 2000);
        setNotes(dailyRes.log.notes || '');
      }
    } catch (err) {
      setError(err.message || 'Không thể tải dữ liệu sức khỏe.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadHealth();
  }, []);

  async function handleSaveLog(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccessMsg('');
    try {
      const res = await api.logHealth({
        sleepHours: Number(sleepHours) || 7.0,
        sleepQuality,
        steps: Number(steps) || 0,
        energyScore: Number(energyScore) || 80,
        waterMl: Number(waterMl) || 2000,
        notes: notes.trim()
      });
      setDailyData(res);
      setSuccessMsg('Đã cập nhật chỉ số sức khỏe & tái tạo lời khuyên AI thành công!');
      setTimeout(() => setSuccessMsg(''), 3500);
      const recentRes = await api.getHealthRecent(7);
      setRecentLogs(recentRes.logs || []);
    } catch (err) {
      setError(err.message || 'Lỗi khi cập nhật sức khỏe.');
    } finally {
      setSaving(false);
    }
  }

  const advice = dailyData?.lifestyleAdvice;
  const metrics = advice?.metricsSummary;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Alert Banners */}
      {error && (
        <div className="alert alert-error" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <AlertTriangle size={18} /> {error}
        </div>
      )}
      {successMsg && (
        <div className="alert alert-success" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <CheckCircle2 size={18} /> {successMsg}
        </div>
      )}

      {/* AI Lifestyle Advisor Hero Card */}
      {advice && (
        <div
          className="card"
          style={{
            background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.95), rgba(240, 249, 255, 0.95))',
            border: '1.5px solid rgba(2, 132, 199, 0.28)',
            boxShadow: '0 12px 30px rgba(2, 132, 199, 0.12)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 800, textTransform: 'uppercase', letterSpacing: 0.8, color: '#0284c7' }}>
              <Sparkles size={18} /> AI LIFESTYLE ADVISOR • KẾT HỢP GIẤC NGỦ &amp; THỜI TIẾT
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#0284c7', color: '#fff', padding: '5px 14px', borderRadius: 20, fontWeight: 800, fontSize: 13 }}>
              <span>Điểm nhịp sinh học:</span>
              <span style={{ fontSize: 16 }}>{advice.lifestyleScore}/100</span>
            </div>
          </div>

          <h2 style={{ fontSize: 20, fontWeight: 800, color: '#0f172a', marginBottom: 8, lineHeight: 1.4 }}>
            {advice.headline}
          </h2>

          <p style={{ fontSize: 14.5, color: '#334155', lineHeight: 1.6, marginBottom: 16 }}>
            {advice.detail}
          </p>

          {/* Quick Metrics Pills */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
            <span className="preset-chip" style={{ fontSize: 12 }}>
              🌙 Ngủ: <strong>{metrics?.sleepHours || sleepHours}h</strong> ({metrics?.sleepQuality || sleepQuality})
            </span>
            <span className="preset-chip" style={{ fontSize: 12 }}>
              ⛅ Nhiệt độ: <strong>{Math.round(metrics?.temperatureC || 30)}°C</strong> ({metrics?.weatherCondition || 'Nắng nhẹ'})
            </span>
            <span className="preset-chip" style={{ fontSize: 12 }}>
              🏃 Vận động: <strong>{(metrics?.steps || steps).toLocaleString('vi-VN')} bước</strong>
            </span>
            <span className="preset-chip" style={{ fontSize: 12 }}>
              📅 Lịch hôm nay: <strong>{metrics?.pendingSchedulesCount || 0} việc cần làm</strong>
            </span>
          </div>

          {/* Suggested Activities */}
          {advice.suggestions?.length > 0 && (
            <div style={{ background: 'rgba(255, 255, 255, 0.8)', borderRadius: 16, padding: 14, border: '1px solid rgba(226, 232, 240, 0.9)', marginBottom: advice.cautions?.length ? 10 : 0 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#0369a1', marginBottom: 8 }}>
                ✨ Gợi ý hoạt động lý tưởng cho bạn hôm nay:
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13.5, color: '#1e293b', display: 'flex', flexDirection: 'column', gap: 6 }}>
                {advice.suggestions.map((sug, i) => (
                  <li key={i}>{sug}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Cautions */}
          {advice.cautions?.length > 0 && (
            <div style={{ background: 'rgba(254, 242, 242, 0.85)', borderRadius: 16, padding: 12, border: '1px solid #fecaca', marginTop: 10 }}>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: '#b91c1c', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                <AlertTriangle size={15} /> Lưu ý sức khỏe &amp; thời tiết:
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: '#991b1b', display: 'flex', flexDirection: 'column', gap: 4 }}>
                {advice.cautions.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Health Logging Form & History */}
      <div className="grid-2">
        {/* Form: Record Today's Health */}
        <div className="card">
          <div className="card-title">
            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Heart size={18} color="#e11d48" /> Cập nhật chỉ số sức khỏe hôm nay
            </span>
          </div>

          <form onSubmit={handleSaveLog} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', gap: 10 }}>
              <div style={{ flex: 1 }}>
                <label className="muted" style={{ fontSize: 12, fontWeight: 700 }}>
                  🌙 Thời gian ngủ (Giờ)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="24"
                  className="input"
                  value={sleepHours}
                  onChange={(e) => setSleepHours(e.target.value)}
                  required
                />
              </div>

              <div style={{ flex: 1.2 }}>
                <label className="muted" style={{ fontSize: 12, fontWeight: 700 }}>
                  Chất lượng giấc ngủ
                </label>
                <select className="select" value={sleepQuality} onChange={(e) => setSleepQuality(e.target.value)}>
                  {QUALITY_OPTIONS.map((q) => (
                    <option key={q.id} value={q.id}>{q.icon} {q.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <div style={{ flex: 1 }}>
                <label className="muted" style={{ fontSize: 12, fontWeight: 700 }}>
                  🏃 Số bước chân
                </label>
                <input
                  type="number"
                  step="100"
                  min="0"
                  className="input"
                  value={steps}
                  onChange={(e) => setSteps(e.target.value)}
                />
              </div>

              <div style={{ flex: 1 }}>
                <label className="muted" style={{ fontSize: 12, fontWeight: 700 }}>
                  💧 Nước uống (ml)
                </label>
                <input
                  type="number"
                  step="100"
                  min="0"
                  className="input"
                  value={waterMl}
                  onChange={(e) => setWaterMl(e.target.value)}
                />
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <label className="muted" style={{ fontSize: 12, fontWeight: 700 }}>
                  ⚡ Mức năng lượng cơ thể cảm nhận ({energyScore}%)
                </label>
              </div>
              <input
                type="range"
                min="10"
                max="100"
                value={energyScore}
                onChange={(e) => setEnergyScore(e.target.value)}
                className="input"
                style={{ padding: 0 }}
              />
            </div>

            <div>
              <label className="muted" style={{ fontSize: 12, fontWeight: 700 }}>
                Ghi chú trạng thái cơ thể
              </label>
              <input
                type="text"
                className="input"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Hôm nay thấy sảng khoái, uống đủ nước..."
              />
            </div>

            <button type="submit" disabled={saving} className="btn btn-primary" style={{ marginTop: 4 }}>
              <Heart size={16} /> {saving ? 'Đang lưu...' : 'Lưu chỉ số & Tái tạo gợi ý AI'}
            </button>
          </form>
        </div>

        {/* History: Recent 7 days */}
        <div className="card">
          <div className="card-title" style={{ marginBottom: 12 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Calendar size={18} color="var(--primary)" /> Lịch sử theo dõi 7 ngày gần nhất
            </span>
          </div>

          {recentLogs.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '30px 0', color: 'var(--text-muted)' }}>
              Chưa có dữ liệu lịch sử sức khỏe. Hãy lưu chỉ số đầu tiên!
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {recentLogs.map((log) => {
                const qMeta = QUALITY_OPTIONS.find((q) => q.id === log.sleepQuality) || QUALITY_OPTIONS[2];
                return (
                  <div
                    key={log.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '10px 14px',
                      borderRadius: 14,
                      background: 'var(--surface-2)',
                      border: '1px solid var(--border)'
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>
                        {log.logDate}
                      </div>
                      <div className="muted" style={{ fontSize: 12, marginTop: 2, display: 'flex', gap: 8 }}>
                        <span>{qMeta.icon} {log.sleepHours}h ngủ</span>
                        <span>•</span>
                        <span>{log.steps.toLocaleString('vi-VN')} bước</span>
                        <span>•</span>
                        <span>{log.waterMl}ml nước</span>
                      </div>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <span
                        style={{
                          fontWeight: 800,
                          fontSize: 13,
                          padding: '4px 10px',
                          borderRadius: 12,
                          background: 'rgba(124, 58, 237, 0.1)',
                          color: 'var(--primary)'
                        }}
                      >
                        Năng lượng: {log.energyScore}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
