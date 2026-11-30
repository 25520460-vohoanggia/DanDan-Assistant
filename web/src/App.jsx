import React, { useCallback, useEffect, useState } from 'react';
import {
  Menu,
  X,
  LayoutDashboard,
  Calendar,
  Target,
  RefreshCw,
  User,
  LogOut,
  Smartphone,
  Sparkles,
  Newspaper,
  Mail,
  ChevronRight,
  BellRing,
  Wallet,
  Heart,
  Moon,
  Sun,
  Bot
} from 'lucide-react';
import { api, getToken, setToken } from './api';
import { applyWebTheme, getSavedWebThemeColor } from './theme';
import AuthView from './components/AuthView';
import WeatherCard from './components/WeatherCard';
import ScheduleSection from './components/ScheduleSection';
import FocusSection from './components/FocusSection';
import CalendarSyncSection from './components/CalendarSyncSection';
import NewsDigestSection from './components/NewsDigestSection';
import EmailTriageSection from './components/EmailTriageSection';
import FinanceSection from './components/FinanceSection';
import HealthSection from './components/HealthSection';
import DashboardEmailCard from './components/DashboardEmailCard';
import DashboardNewsCard from './components/DashboardNewsCard';
import ChatbotSection from './components/ChatbotSection';
import './focus-styles.css';

const SECTION_META = {
  dashboard: {
    navLabel: 'Tổng quan',
    crumb: 'Tổng quan',
    subtitle: ''
  },
  chatbot: {
    navLabel: 'Trợ lý AI',
    crumb: 'Trợ lý AI Chatbot',
    title: 'Trợ lý AI Thông minh (Offline NLP)',
    subtitle: 'Tự động đọc hiểu ngôn ngữ tiếng Việt để bóc tách Lịch hẹn, phân loại Thu chi ví và Sắp xếp email theo mức độ ưu tiên.'
  },
  schedules: {
    navLabel: 'Lịch hẹn',
    crumb: 'Lịch hẹn',
    title: 'Lịch hẹn',
    subtitle: 'Tạo, xếp thứ tự theo thời gian & mức độ ưu tiên và đồng bộ theo thời gian thực với ứng dụng Android APK.'
  },
  timers: {
    navLabel: 'Tập trung',
    crumb: 'Tập trung & Xây tổ kiến',
    title: 'Tập trung & Xây tổ kiến',
    subtitle: 'Tạo nhanh các phiên tập trung Pomodoro, nuôi chú kiến thợ vận chuyển lương thực và học từ vựng tiếng Anh.'
  },
  finance: {
    navLabel: 'Thu chi & Ví',
    crumb: 'Quản lý Thu chi & Ví',
    title: 'Quản lý Thu chi Đa nền tảng (MoMo, ZaloPay, Ngân hàng)',
    subtitle: 'Tự động quét thông báo biến động số dư SMS/Push notification và thống kê tài chính trực quan.'
  },
  health: {
    navLabel: 'Sức khỏe & Lối sống',
    crumb: 'Sức khỏe & Lối sống AI',
    title: 'Nhịp sinh học & Gợi ý Lối sống AI',
    subtitle: 'Thuật toán kết hợp chỉ số giấc ngủ, thời tiết thực tế và lịch trình hôm nay để đưa ra khuyến nghị đi chơi hay nghỉ ngơi.'
  },
  news: {
    navLabel: 'Tin tức AI',
    crumb: 'Tin tức AI tổng hợp',
    title: 'Bản tin AI tổng hợp (4 giờ / lần)',
    subtitle: 'Tóm tắt tin tức tự động mỗi 4 giờ — tin chưa lưu tự xóa lúc 00:00, tin đã lưu giữ tối đa 7 ngày.'
  },
  emails: {
    navLabel: 'Email & Lịch',
    crumb: 'Email & Đề xuất Lịch',
    title: 'Phân loại Email & Đề xuất Lịch hẹn',
    subtitle: 'Tự động phân loại hộp thư và trích xuất lịch hẹn tiếng Việt để bạn duyệt trước khi thêm vào Lịch.'
  },
  calendar: {
    navLabel: 'Google Calendar',
    crumb: 'Google Calendar',
    title: 'Đồng bộ Google Calendar',
    subtitle: 'Kết nối Google Calendar OAuth 2.0 hoặc nhập/xuất nhanh tệp chuẩn .ics.'
  },
  account: {
    navLabel: 'Tài khoản & Widget',
    crumb: 'Tài khoản & Widget',
    title: 'Tài khoản Cloud & Xem trước Widget APK',
    subtitle: 'Cấu hình thông tin đồng bộ Cloud, thành phố thời tiết và xem trước màn hình Widget.'
  }
};

function getInitials(name) {
  if (!name) return 'U';
  const parts = String(name).trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function App() {
  const [user, setUser] = useState(null);
  const [cities, setCities] = useState([]);
  const [tab, setTab] = useState('dashboard');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [themeColor, setThemeColor] = useState(() => getSavedWebThemeColor()); const [weather, setWeather] = useState(null);
  const [schedules, setSchedules] = useState([]);
  const [timers, setTimers] = useState([]);
  const [widgetPreview, setWidgetPreview] = useState(null); function handleThemeChange(hex) { setThemeColor(hex); applyWebTheme(hex); }
  const [isDarkMode, setIsDarkMode] = useState(() => {
    const saved = localStorage.getItem('life_os_dark_mode');
    if (saved !== null) return saved === 'true';
    return window.matchMedia?.('(prefers-color-scheme: dark)')?.matches || false;
  });
  const [pendingEmailCount, setPendingEmailCount] = useState(0);
  const [newsCount, setNewsCount] = useState(0);
  const [dashboardNews, setDashboardNews] = useState([]);
  const [dashboardEmails, setDashboardEmails] = useState({ messages: [], stats: {}, pendingEventCount: 0 });
  const [stage2Tick, setStage2Tick] = useState(0);
  const [booting, setBooting] = useState(true);
  const [refreshingAll, setRefreshingAll] = useState(false);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      document.body.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.body.classList.remove('dark');
    }
    localStorage.setItem('life_os_dark_mode', String(isDarkMode));
  }, [isDarkMode]);

  const loadAll = useCallback(async () => {
    setLoadError('');
    setRefreshingAll(true);
    try {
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
        setDashboardNews(newsRes.value.items || []);
        setNewsCount(newsRes.value.stats?.total ?? newsRes.value.items?.length ?? 0);
      }
      if (emailsRes.status === 'fulfilled') {
        setDashboardEmails({
          messages: emailsRes.value.messages || [],
          stats: emailsRes.value.stats || {},
          pendingEventCount: emailsRes.value.pendingEventCount ?? 0
        });
        setPendingEmailCount(emailsRes.value.pendingEventCount ?? 0);
      }
      setStage2Tick((n) => n + 1);
    } finally {
      setRefreshingAll(false);
    }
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

  useEffect(() => {
    if (!drawerOpen) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  function selectTab(nextTab) {
    setTab(nextTab);
    setDrawerOpen(false);
  }

  function handleLogout() {
    setDrawerOpen(false);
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

  const activeMeta = SECTION_META[tab] || SECTION_META.dashboard;
  const activeSchedulesCount = schedules.filter((s) => !s.isCompleted).length;
  const runningTimersCount = timers.filter((t) => t.status === 'running').length;

  const navItems = [
    { id: 'dashboard', label: SECTION_META.dashboard.navLabel, icon: LayoutDashboard },
    { id: 'chatbot', label: SECTION_META.chatbot.navLabel, icon: Bot },
    { id: 'schedules', label: SECTION_META.schedules.navLabel, icon: Calendar, count: activeSchedulesCount },
    { id: 'timers', label: SECTION_META.timers.navLabel, icon: Target, count: runningTimersCount },
    { id: 'finance', label: SECTION_META.finance.navLabel, icon: Wallet },
    { id: 'health', label: SECTION_META.health.navLabel, icon: Heart },
    { id: 'news', label: SECTION_META.news.navLabel, icon: Newspaper, count: newsCount },
    { id: 'emails', label: SECTION_META.emails.navLabel, icon: Mail, badge: pendingEmailCount },
    { id: 'calendar', label: SECTION_META.calendar.navLabel, icon: RefreshCw },
    { id: 'account', label: SECTION_META.account.navLabel, icon: User }
  ];

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <div className="header-left">
            <button
              type="button"
              className="hamburger-btn"
              onClick={() => setDrawerOpen((open) => !open)}
              aria-label="Mở menu điều hướng"
              aria-expanded={drawerOpen}
            >
              <Menu size={20} />
              {pendingEmailCount > 0 && <span className="hamburger-badge">{pendingEmailCount}</span>}
            </button>

            <div className="brand">
              <div className="brand-badge">
                <Sparkles size={18} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 15, letterSpacing: '-0.01em' }}>Life OS</div>
                <div className="muted" style={{ fontSize: 11.5 }}>AI Personal Assistant</div>
              </div>
            </div>

            <div className="header-divider" />

            <div className="header-crumb">
              <span className="muted" style={{ fontSize: 12.5 }}>Không gian làm việc</span>
              <ChevronRight size={14} color="#64748b" />
              <span>{activeMeta.crumb}</span>
            </div>
          </div>

          <div className="header-right">
            {pendingEmailCount > 0 && tab !== 'emails' && (
              <button
                type="button"
                className="btn btn-warning-soft"
                style={{ padding: '7px 12px', fontSize: 12.5 }}
                onClick={() => selectTab('emails')}
              >
                <BellRing size={14} /> {pendingEmailCount} lịch chờ xác nhận
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary dark-mode-toggle"
              onClick={() => setIsDarkMode((prev) => !prev)}
              title={isDarkMode ? 'Chuyển sang Giao diện Sáng' : 'Chuyển sang Giao diện Tối'}
              aria-label="Toggle Dark Mode"
            >
              {isDarkMode ? <Sun size={15} color="#fbbf24" /> : <Moon size={15} color="#818cf8" />}
              <span className="dark-mode-label">{isDarkMode ? 'Giao diện Tối' : 'Giao diện Sáng'}</span>
            </button>
          </div>
        </div>
      </header>

      <div
        className={`drawer-backdrop ${drawerOpen ? 'open' : ''}`}
        onClick={() => setDrawerOpen(false)}
        aria-hidden={!drawerOpen}
      />

      <aside className={`drawer-panel ${drawerOpen ? 'open' : ''}`} aria-label="Menu điều hướng chính">
        <div className="drawer-head">
          <div className="brand">
            <div className="brand-badge">
              <Sparkles size={18} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>Life OS</div>
              <div className="muted" style={{ fontSize: 11.5 }}>Giai đoạn 3 — AI Assistant</div>
            </div>
          </div>
          <button
            type="button"
            className="drawer-close-btn"
            onClick={() => setDrawerOpen(false)}
            aria-label="Đóng menu"
          >
            <X size={16} />
          </button>
        </div>

        <nav className="nav-list">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-btn ${tab === item.id ? 'active' : ''}`}
                onClick={() => selectTab(item.id)}
              >
                <Icon size={17} />
                <span>{item.label}</span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="nav-badge">{item.badge}</span>
                )}
                {typeof item.count === 'number' && (
                  <span className="nav-count">{item.count}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="drawer-footer">
          <div className="drawer-user-card">
            <div className="user-avatar">{getInitials(user.fullName)}</div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 13.5, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user.fullName}
              </div>
              <div className="muted" style={{ fontSize: 11.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user.email}
              </div>
            </div>
          </div>
          <button type="button" className="btn btn-secondary" style={{ width: '100%' }} onClick={handleLogout}>
            <LogOut size={15} /> Đăng xuất
          </button>
        </div>
      </aside>

      <main className="main">
        <div className="page-intro">
          <div>
            <div className="page-breadcrumb">
              <span>Life OS</span>
              <ChevronRight size={12} />
              <span>{activeMeta.crumb}</span>
            </div>
            <h1 className="page-title">
              {tab === 'dashboard' ? `Xin chào, ${user.fullName}` : activeMeta.title}
            </h1>
            {tab !== 'dashboard' && activeMeta.subtitle && (
              <div className="page-subtitle">{activeMeta.subtitle}</div>
            )}
          </div>
        </div>

        {loadError && <div className="error-box">{loadError}</div>}

        {tab === 'dashboard' && (
          <div className="dashboard-overview-container">
            {/* Giao diện Tổng quan cân đối: Cột trái Thời tiết (360px) + Cột phải Email & Tin tức AI */}
            <div className="dashboard-top-grid">
              <WeatherCard weather={weather} />
              <div className="dashboard-digest-stack">
                <DashboardEmailCard
                  emailData={dashboardEmails}
                  onOpenEmails={() => selectTab('emails')}
                  onScheduleCreated={loadAll}
                />
                <DashboardNewsCard
                  newsItems={dashboardNews}
                  onOpenNews={() => selectTab('news')}
                />
              </div>
            </div>
          </div>
        )}

        {tab === 'chatbot' && <ChatbotSection onActionCompleted={loadAll} onNavigateTab={selectTab} />}
        {tab === 'schedules' && <ScheduleSection schedules={schedules} onReload={loadAll} />}
        {tab === 'timers' && <FocusSection timers={timers} onReload={loadAll} />}
        {tab === 'finance' && <FinanceSection />}
        {tab === 'health' && <HealthSection />}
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
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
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
                  <Smartphone size={18} color="#0284c7" /> Xem trước Widget màn hình ngoài APK
                </span>
              </div>
              <div
                style={{
                  background: 'var(--surface-2)',
                  border: '1px solid var(--border-strong)',
                  borderRadius: 18,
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
        </div>
      )}
      </main>
    </div>
  );
}
