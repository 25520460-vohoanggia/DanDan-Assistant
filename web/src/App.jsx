import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Calendar,
  Timer,
  RefreshCw,
  User,
  LogOut,
  Smartphone,
  Sparkles,
  Newspaper,
  Mail
} from 'lucide-react';
import { api, getToken, setToken } from './api';
import AuthView from './components/AuthView';
import WeatherCard from './components/WeatherCard';
import ScheduleSection from './components/ScheduleSection';
import TimersSection from './components/TimersSection';
import CalendarSyncSection from './components/CalendarSyncSection';
import NewsDigestSection from './components/NewsDigestSection';
import EmailTriageSection from './components/EmailTriageSection';

export default function App() {
  const [user, setUser] = useState(null);
  const [cities, setCities] = useState([]);
  const [tab, setTab] = useState('dashboard');
  const [weather, setWeather] = useState(null);
  const [schedules, setSchedules] = useState([]);
  const [timers, setTimers] = useState([]);
  const [widgetPreview, setWidgetPreview] = useState(null);
  const [pendingEmailCount, setPendingEmailCount] = useState(0);
  const [newsCount, setNewsCount] = useState(0);
  const [stage2Tick, setStage2Tick] = useState(0);
  const [booting, setBooting] = useState(true);
  const [loadError, setLoadError] = useState('');

  const loadAll = useCallback(async () => {
    setLoadError('');
    const token = getToken();
    const [meRes, weatherRes, schedRes, timerRes, widgetRes] = await Promise.all([
      api.getMe(),
      api.getWeather(),
      api.getSchedules(),
      api.getTimers(),
      api.getWidgetSummary()
    ]);
    setUser(meRes.user);
    setCities(meRes.cities || []);
    setWeather(weatherRes.weather);
    setSchedules(schedRes.schedules);
    setTimers(timerRes.timers);
    setWidgetPreview(widgetRes);

    const [newsRes, emailsRes] = await Promise.allSettled([
      api.fetchNews(token, {}),
      api.fetchEmails(token, {})
    ]);
    if (newsRes.status === 'fulfilled') {
      setNewsCount(newsRes.value.stats?.total ?? newsRes.value.items?.length ?? 0);
    }
    if (emailsRes.status === 'fulfilled') {
      setPendingEmailCount(emailsRes.value.pendingEventCount ?? 0);
    }
    setStage2Tick((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!getToken()) {
      setBooting(false);
      return;
    }
    loadAll()
      .catch(() => {
        setToken(null);
        setUser(null);
      })
      .finally(() => setBooting(false));
  }, [loadAll]);

  function handleLogout() {
    setToken(null);
    setUser(null);
  }

  async function handleCityChange(newCity) {
    const res = await api.updateMe({ city: newCity });
    setUser(res.user);
    const w = await api.getWeather(newCity);
    setWeather(w.weather);
    const widgetRes = await api.getWidgetSummary();
    setWidgetPreview(widgetRes);
  }

  if (booting) {
    return (
      <div className="auth-wrapper">
        <div className="muted">Đang kết nối máy chủ Life OS...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthView
        onAuthenticated={(loggedInUser) => {
          setUser(loggedInUser);
          loadAll().catch((err) => setLoadError(err.message || 'Không tải được dữ liệu máy chủ.'));
        }}
      />
    );
  }

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-badge">
            <Sparkles size={20} />
          </div>
          <div>
            <div style={{ fontWeight: 700 }}>Life OS</div>
            <div className="muted" style={{ fontSize: 12 }}>Giai đoạn 2 — AI Assistant</div>
          </div>
        </div>

        <nav className="nav-list">
          <button className={`nav-btn ${tab === 'dashboard' ? 'active' : ''}`} onClick={() => setTab('dashboard')}>
            <LayoutDashboard size={17} /> Tổng quan
          </button>
          <button className={`nav-btn ${tab === 'schedules' ? 'active' : ''}`} onClick={() => setTab('schedules')}>
            <Calendar size={17} /> Lịch hẹn ({schedules.filter((s) => !s.isCompleted).length})
          </button>
          <button className={`nav-btn ${tab === 'timers' ? 'active' : ''}`} onClick={() => setTab('timers')}>
            <Timer size={17} /> Hẹn giờ ({timers.filter((t) => t.status === 'running').length})
          </button>
          <button className={`nav-btn ${tab === 'news' ? 'active' : ''}`} onClick={() => setTab('news')}>
            <Newspaper size={17} /> Tin tức AI ({newsCount})
          </button>
          <button className={`nav-btn ${tab === 'emails' ? 'active' : ''}`} onClick={() => setTab('emails')}>
            <Mail size={17} /> Email & Lịch
            {pendingEmailCount > 0 && <span className="nav-badge">{pendingEmailCount}</span>}
          </button>
          <button className={`nav-btn ${tab === 'calendar' ? 'active' : ''}`} onClick={() => setTab('calendar')}>
            <RefreshCw size={17} /> Google Calendar
          </button>
          <button className={`nav-btn ${tab === 'account' ? 'active' : ''}`} onClick={() => setTab('account')}>
            <User size={17} /> Tài khoản & Widget
          </button>
        </nav>

        <div style={{ marginTop: 'auto', borderTop: '1px solid var(--border)', paddingTop: 14 }}>
          <div style={{ fontSize: 13, fontWeight: 600 }}>{user.fullName}</div>
          <div className="muted" style={{ fontSize: 12, marginBottom: 10 }}>{user.email}</div>
          <button className="btn btn-secondary" style={{ width: '100%' }} onClick={handleLogout}>
            <LogOut size={15} /> Đăng xuất
          </button>
        </div>
      </aside>

      <main className="main">
        <div className="topbar">
          <div>
            <h1 style={{ margin: 0, fontSize: 22 }}>
              {tab === 'dashboard' && `Xin chào, ${user.fullName}`}
              {tab === 'schedules' && 'Quản lý Lịch hẹn & Nhắc nhở'}
              {tab === 'timers' && 'Bộ đếm giờ & Hẹn giờ'}
              {tab === 'news' && 'Bản tin AI tổng hợp (4 giờ / lần)'}
              {tab === 'emails' && 'Phân loại Email & Đề xuất Lịch hẹn'}
              {tab === 'calendar' && 'Đồng bộ Google Calendar'}
              {tab === 'account' && 'Tài khoản Cloud & Xem trước Widget APK'}
            </h1>
            <div className="muted">Dữ liệu được lưu tập trung trên Database và đồng bộ tức thì với App Android APK</div>
          </div>

          <button className="btn btn-secondary" onClick={() => loadAll().catch((err) => setLoadError(err.message))}>
            <RefreshCw size={15} /> Làm mới dữ liệu
          </button>
        </div>

        {loadError && <div className="error-box">{loadError}</div>}

        {tab === 'dashboard' && (
          <div style={{ display: 'grid', gap: 20 }}>
            <div className="grid-2">
              <WeatherCard weather={weather} onRefresh={loadAll} />
              <TimersSection timers={timers.slice(0, 4)} onReload={loadAll} />
            </div>
            <ScheduleSection schedules={schedules} onReload={loadAll} compact />
            <div className="grid-2">
              <NewsDigestSection
                compact
                refreshTrigger={stage2Tick}
                onStatsChange={(s) => setNewsCount(s?.total ?? 0)}
                onOpenFull={() => setTab('news')}
              />
              <EmailTriageSection
                compact
                refreshTrigger={stage2Tick}
                onPendingCountChange={setPendingEmailCount}
                onScheduleCreated={loadAll}
                onOpenFull={() => setTab('emails')}
              />
            </div>
          </div>
        )}

        {tab === 'schedules' && <ScheduleSection schedules={schedules} onReload={loadAll} />}
        {tab === 'timers' && <TimersSection timers={timers} onReload={loadAll} />}
        {tab === 'news' && (
          <NewsDigestSection
            refreshTrigger={stage2Tick}
            onStatsChange={(s) => setNewsCount(s?.total ?? 0)}
          />
        )}
        {tab === 'emails' && (
          <EmailTriageSection
            refreshTrigger={stage2Tick}
            onPendingCountChange={setPendingEmailCount}
            onScheduleCreated={loadAll}
          />
        )}
        {tab === 'calendar' && <CalendarSyncSection onSchedulesUpdated={loadAll} />}

        {tab === 'account' && (
          <div className="grid-2">
            <div className="card">
              <div className="card-title">Cấu hình tài khoản Cloud</div>
              <div className="form-group">
                <label>Họ tên</label>
                <input className="input" value={user.fullName} disabled />
              </div>
              <div className="form-group">
                <label>Email đồng bộ (dùng để đăng nhập lại khi xóa app)</label>
                <input className="input" value={user.email} disabled />
              </div>
              <div className="form-group">
                <label>Thành phố dự báo thời tiết</label>
                <select className="select" value={user.city} onChange={(e) => handleCityChange(e.target.value)}>
                  {cities.map((c) => (
                    <option key={c.name} value={c.name}>{c.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="card">
              <div className="card-title">
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Smartphone size={18} color="#38bdf8" /> Xem trước Widget màn hình ngoài APK
                </span>
              </div>
              <div
                style={{
                  background: '#080d1a',
                  border: '1px solid rgba(99, 102, 241, 0.35)',
                  borderRadius: 16,
                  padding: 16
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                  <span style={{ fontWeight: 700, fontSize: 14 }}>Life OS Widget</span>
                  <span className="muted">
                    {widgetPreview?.weather ? `${Math.round(widgetPreview.weather.tempC)}°C • ${widgetPreview.weather.city}` : '--'}
                  </span>
                </div>
                {widgetPreview?.upcoming?.length ? (
                  widgetPreview.upcoming.map((u) => (
                    <div key={u.id} style={{ padding: '6px 0', borderTop: '1px solid var(--border)', fontSize: 13 }}>
                      <div style={{ fontWeight: 600 }}>{u.title}</div>
                      <div className="muted" style={{ fontSize: 11 }}>{new Date(u.startTime).toLocaleString('vi-VN')}</div>
                    </div>
                  ))
                ) : (
                  <div className="muted">Không có lịch hẹn sắp tới.</div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
