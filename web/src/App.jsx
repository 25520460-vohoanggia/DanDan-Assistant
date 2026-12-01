import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  LayoutDashboard,
  MessageSquare,
  CalendarClock,
  Wallet,
  StickyNote,
  Plus,
  PlayCircle,
  Palette,
  RefreshCw,
  LogOut,
  Volume2,
  VolumeX
} from 'lucide-react';
import { api, getToken, setToken } from './api';
import { cleanDisplayName } from './utils/labels';
import { SoundProvider, useSound } from './components/SoundProvider';
import { ToastProvider, useToast } from './components/ToastProvider';
import { DanDanMark, PageTransition, SlidingPill, SPRINGS } from './components/MotionPrimitives';
import AuthView from './components/AuthView';
import TodayHub from './components/TodayHub';
import AssistantStudio from './components/AssistantStudio';
import ScheduleFocusView from './components/ScheduleFocusView';
import FinanceView from './components/FinanceView';
import InboxNotesView from './components/InboxNotesView';
import DemoScenarioDrawer from './components/DemoScenarioDrawer';
import AiCommandOverlay from './components/AiCommandOverlay';

const NAV_ITEMS = [
  { id: 'today', label: 'Hôm nay', mobileLabel: 'Hôm nay', icon: LayoutDashboard },
  { id: 'assistant', label: 'DanDan', mobileLabel: 'DanDan', icon: MessageSquare },
  { id: 'schedule', label: 'Lịch & Tập trung', mobileLabel: 'Lịch', icon: CalendarClock },
  { id: 'finance', label: 'Tài chính', mobileLabel: 'Tài chính', icon: Wallet },
  { id: 'inbox', label: 'Ghi chú & Thư', mobileLabel: 'Ghi chú', icon: StickyNote }
];

const THEMES = [
  { id: 'ceramic', label: 'Sứ', name: 'Sứ Tối Giản', color: '#F5F6F5' },
  { id: 'blush', label: 'Phấn', name: 'Phấn Biên Tập', color: '#FCF7F8' },
  { id: 'obsidian', label: 'Đêm', name: 'Đêm Kính Mờ', color: '#090B12' }
];

function AppShell() {
  const { showSuccess, showError } = useToast();
  const { enabled: soundEnabled, toggleSound, play: playSound } = useSound();
  const [token, setAuthToken] = useState(() => getToken());
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(Boolean(getToken()));

  const [activeTab, setActiveTab] = useState('today');
  const [theme, setTheme] = useState(() => localStorage.getItem('life_os_theme_v3') || 'ceramic');

  const [weather, setWeather] = useState(null);
  const [schedules, setSchedules] = useState([]);
  const [timers, setTimers] = useState([]);
  const [notes, setNotes] = useState([]);
  const [financeSummary, setFinanceSummary] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [healthDaily, setHealthDaily] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const [orbOpen, setOrbOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [externalPromptRequest, setExternalPromptRequest] = useState(null);
  const profileRef = useRef(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('life_os_theme_v3', theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      const target = THEMES.find((t) => t.id === theme)?.color || '#F5F6F5';
      metaTheme.setAttribute('content', target);
    }
  }, [theme]);

  useEffect(() => {
    function onKeyDown(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (token) setOrbOpen((prev) => !prev);
      }
      if (e.key === 'Escape') {
        setProfileOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [token]);

  useEffect(() => {
    if (!profileOpen) return undefined;
    function handleOutside(e) {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    }
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [profileOpen]);

  const loadWorkspace = useCallback(async () => {
    if (!getToken()) {
      setBooting(false);
      return;
    }
    setRefreshing(true);
    try {
      const meRes = await api.getMe();
      setUser(meRes.user || null);

      const [weatherRes, schedulesRes, timersRes, notesRes, financeRes, txRes, healthRes] =
        await Promise.all([
          api.getWeather(meRes.user?.city).catch(() => null),
          api.getSchedules().catch(() => ({ schedules: [] })),
          api.getTimers().catch(() => ({ timers: [] })),
          api.listNotes().catch(() => ({ notes: [] })),
          api.getFinanceSummary().catch(() => ({ summary: null })),
          api.getFinanceTransactions({ limit: 30 }).catch(() => ({ items: [] })),
          api.getHealthDaily().catch(() => ({ log: null }))
        ]);

      setWeather(weatherRes?.weather || null);
      setSchedules(schedulesRes?.schedules || []);
      setTimers(timersRes?.timers || []);
      setNotes(notesRes?.notes || []);
      setFinanceSummary(financeRes?.summary || null);
      setTransactions(txRes?.items || []);
      setHealthDaily(healthRes?.log || null);
    } catch (err) {
      if (String(err.message || '').includes('401') || String(err.message || '').toLowerCase().includes('phiên')) {
        setToken(null);
        setAuthToken(null);
        setUser(null);
      } else {
        showError(err.message || 'Không thể đồng bộ dữ liệu.');
      }
    } finally {
      setBooting(false);
      setRefreshing(false);
    }
  }, [showError]);

  useEffect(() => {
    if (token) {
      loadWorkspace();
    } else {
      setBooting(false);
    }
  }, [token, loadWorkspace]);

  function handleAuthSuccess(res) {
    setAuthToken(res.token);
    setUser(res.user || null);
    setBooting(true);
    loadWorkspace();
  }

  function handleLogout() {
    playSound('toggleOff');
    setToken(null);
    setAuthToken(null);
    setUser(null);
    setSchedules([]);
    setNotes([]);
    setTimers([]);
    setProfileOpen(false);
    setActiveTab('today');
    showSuccess('Đã đăng xuất.');
  }

  function navigateTab(nextTab) {
    if (nextTab !== activeTab) {
      playSound('nav');
    }
    setActiveTab(nextTab);
  }

  function selectTheme(nextThemeId) {
    if (nextThemeId !== theme) {
      playSound('toggleOn');
    }
    setTheme(nextThemeId);
  }

  function cycleTheme() {
    const idx = THEMES.findIndex((t) => t.id === theme);
    const next = THEMES[(idx + 1) % THEMES.length];
    selectTheme(next.id);
    showSuccess(`Giao diện: ${next.name}`);
  }

  function triggerAssistantPrompt(prompt, autoRun = true) {
    navigateTab('assistant');
    if (prompt) {
      setExternalPromptRequest({ prompt, autoRun, ts: Date.now() });
    }
  }

  if (booting) {
    return (
      <main className="auth-page">
        <div className="card" style={{ padding: 28, textAlign: 'center', maxWidth: 340, width: '100%' }}>
          <div style={{ fontWeight: 700, fontSize: 16 }}>Đang tải DanDan...</div>
        </div>
      </main>
    );
  }

  if (!token) {
    return <AuthView onAuthSuccess={handleAuthSuccess} />;
  }

  const displayName = cleanDisplayName(user?.fullName);
  const isGuestAccount = Boolean(user?.isGuest || String(user?.email || '').includes('guest.demo'));
  const upcomingCount = schedules.filter((s) => !s.isCompleted).length;

  return (
    <div className="app-shell">
      {/* Desktop Slim Icon Rail (Pillar 2) */}
      <aside className="slim-rail" aria-label="Điều hướng">
        <div className="rail-top-group">
          <div
            className="brand-mark rail-brand-mark"
            title="DanDan — Trợ lý cá nhân"
            aria-label="DanDan"
          >
            <DanDanMark size={17} />
          </div>

          <button
            type="button"
            className="rail-plus-btn"
            data-testid="rail-open-orb"
            data-sound="none"
            onClick={() => setOrbOpen(true)}
            title="Hỏi DanDan (Ctrl+K)"
            aria-label="Mở DanDan nổi"
          >
            <Plus size={19} />
          </button>

          <nav className="rail-nav">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const badge =
                item.id === 'schedule'
                  ? upcomingCount
                  : item.id === 'inbox'
                  ? notes.length
                  : 0;
              return (
                <motion.button
                  key={item.id}
                  type="button"
                  data-testid={`nav-${item.id}`}
                  data-sound="none"
                  className={`rail-btn ${isActive ? 'active' : ''}`}
                  onClick={() => navigateTab(item.id)}
                  title={item.label}
                  aria-label={item.label}
                  whileTap={{ scale: 0.94 }}
                  transition={SPRINGS.snappy}
                >
                  {isActive && <SlidingPill layoutId="nav-active-pill" className="rail-active-pill" />}
                  <Icon size={18} aria-hidden="true" />
                  {badge > 0 && <span className="rail-dot-badge">{badge}</span>}
                </motion.button>
              );
            })}
          </nav>
        </div>

        <div className="rail-footer" ref={profileRef}>
          <AnimatePresence>
            {profileOpen && (
              <motion.div
                className="profile-popover"
                role="menu"
                initial={{ opacity: 0, scale: 0.94, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: 6 }}
                transition={SPRINGS.snappy}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <strong style={{ fontSize: 13.5 }}>{displayName}</strong>
                  {isGuestAccount && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: 'var(--success)' }}>
                      <span className="status-dot" /> Trải nghiệm
                    </span>
                  )}
                </div>
                <div className="muted" style={{ fontSize: 11.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {user?.email || ''}
                </div>

                <div className="theme-pill-row" role="group" aria-label="Chọn giao diện">
                  {THEMES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      data-testid={`theme-choice-${t.id}`}
                      data-sound="none"
                      className={`theme-chip ${theme === t.id ? 'active' : ''}`}
                      onClick={() => selectTheme(t.id)}
                    >
                      {theme === t.id && <SlidingPill layoutId="theme-active-pill" className="theme-active-pill" />}
                      <span>{t.label}</span>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  className="sound-popover-row"
                  data-testid="profile-sound-toggle"
                  data-sound="none"
                  onClick={toggleSound}
                  aria-pressed={soundEnabled}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                    {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
                    <span>Âm thanh</span>
                  </span>
                  <span className={`sound-status-badge ${soundEnabled ? 'on' : 'off'}`}>
                    {soundEnabled ? 'Bật' : 'Tắt'}
                  </span>
                </button>

                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  data-sound="none"
                  onClick={handleLogout}
                  style={{ width: '100%', justifyContent: 'flex-start' }}
                >
                  <LogOut size={14} /> Đăng xuất
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          <button
            type="button"
            className="profile-avatar-btn"
            data-testid="profile-menu-trigger"
            onClick={() => setProfileOpen((prev) => !prev)}
            aria-label="Tài khoản và giao diện"
            aria-expanded={profileOpen}
          >
            {displayName.charAt(0).toUpperCase()}
          </button>
        </div>
      </aside>

      <div className="main-workspace">
        {/* Precision Top Header */}
        <header className="precision-header">
          <div className="header-identity">
            <div className="brand-mark header-brand-mark" aria-hidden="true">
              <DanDanMark size={16} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                <span className="brand-title" style={{ fontSize: 14.5, lineHeight: 1.2, flexShrink: 0 }}>
                  DanDan
                </span>
                <span className="muted desktop-only" style={{ fontSize: 12.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  · Chào {displayName}
                </span>
              </div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} className="muted">
                <span className="status-dot" /> Đã đồng bộ
              </div>
            </div>
          </div>

          <div className="header-actions">
            <motion.button
              type="button"
              className="orb-quick-pill"
              data-testid="open-orb-overlay-btn"
              data-sound="none"
              onClick={() => setOrbOpen(true)}
              whileHover={{ y: -1, scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              transition={SPRINGS.snappy}
            >
              <span className="orb-mini-dot" aria-hidden="true" />
              <span className="desktop-only">Hỏi DanDan</span>
              <span className="mobile-only">DanDan</span>
              <span className="kbd-chip desktop-only">Ctrl K</span>
            </motion.button>

            <button
              type="button"
              className="circle-icon-btn mobile-only"
              data-testid="mobile-open-chat-btn"
              data-sound="none"
              onClick={() => navigateTab('assistant')}
              aria-label="Mở chat DanDan"
            >
              <MessageSquare size={17} />
            </button>

            <button
              type="button"
              className="circle-icon-btn"
              data-testid="open-demo-drawer-btn"
              data-sound="none"
              onClick={() => {
                playSound('nav');
                setDrawerOpen(true);
              }}
              title="Kịch bản mẫu"
              aria-label="Kịch bản mẫu"
            >
              <PlayCircle size={17} />
            </button>

            <button
              type="button"
              className={`circle-icon-btn sound-toggle-btn ${soundEnabled ? '' : 'is-muted'}`}
              data-testid="sound-toggle-btn"
              data-sound="none"
              onClick={toggleSound}
              aria-pressed={soundEnabled}
              title={soundEnabled ? 'Tắt âm thanh giao diện' : 'Bật âm thanh giao diện'}
              aria-label={soundEnabled ? 'Tắt âm thanh giao diện' : 'Bật âm thanh giao diện'}
            >
              {soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
            </button>

            <button
              type="button"
              className="circle-icon-btn"
              data-testid="quick-theme-cycle"
              data-sound="none"
              onClick={cycleTheme}
              title="Đổi chủ đề giao diện"
              aria-label="Đổi chủ đề giao diện"
            >
              <Palette size={17} />
            </button>

            <button
              type="button"
              className="circle-icon-btn desktop-only"
              onClick={loadWorkspace}
              disabled={refreshing}
              title="Làm mới"
              aria-label="Làm mới"
            >
              <RefreshCw size={16} className={refreshing ? 'spin' : ''} />
            </button>
          </div>
        </header>

        <main className="main-content">
          <AnimatePresence mode="wait" initial={false}>
            {activeTab === 'today' && (
              <PageTransition key="today">
                <TodayHub
                  weather={weather}
                  schedules={schedules}
                  notes={notes}
                  financeSummary={financeSummary}
                  healthDaily={healthDaily}
                  onNavigate={navigateTab}
                  onOpenOrb={() => setOrbOpen(true)}
                  onReloadWorkspace={loadWorkspace}
                />
              </PageTransition>
            )}

            {activeTab === 'assistant' && (
              <PageTransition key="assistant">
                <AssistantStudio
                  theme={theme}
                  schedules={schedules}
                  notes={notes}
                  financeSummary={financeSummary}
                  externalPromptRequest={externalPromptRequest}
                  onClearExternalPrompt={() => setExternalPromptRequest(null)}
                  onExecuted={loadWorkspace}
                  onNavigate={navigateTab}
                  onOpenDemoDrawer={() => {
                    playSound('nav');
                    setDrawerOpen(true);
                  }}
                />
              </PageTransition>
            )}

            {activeTab === 'schedule' && (
              <PageTransition key="schedule">
                <ScheduleFocusView
                  schedules={schedules}
                  timers={timers}
                  onReload={loadWorkspace}
                />
              </PageTransition>
            )}

            {activeTab === 'finance' && (
              <PageTransition key="finance">
                <FinanceView onFinanceChanged={loadWorkspace} />
              </PageTransition>
            )}

            {activeTab === 'inbox' && (
              <PageTransition key="inbox">
                <InboxNotesView
                  notes={notes}
                  onReloadNotes={loadWorkspace}
                  onReloadSchedules={loadWorkspace}
                />
              </PageTransition>
            )}
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile Floating Pill Dock (Pillar 4) */}
      <nav className="mobile-bottom-dock" aria-label="Điều hướng di động">
        <button
          type="button"
          data-testid="mobile-nav-today"
          data-sound="none"
          className={`dock-btn ${activeTab === 'today' ? 'active' : ''}`}
          onClick={() => navigateTab('today')}
        >
          {activeTab === 'today' && <SlidingPill layoutId="mobile-dock-active-pill" className="dock-active-pill" />}
          <LayoutDashboard size={17} />
          <span>Hôm nay</span>
        </button>

        <button
          type="button"
          data-testid="mobile-nav-schedule"
          data-sound="none"
          className={`dock-btn ${activeTab === 'schedule' ? 'active' : ''}`}
          onClick={() => navigateTab('schedule')}
        >
          {activeTab === 'schedule' && <SlidingPill layoutId="mobile-dock-active-pill" className="dock-active-pill" />}
          <CalendarClock size={17} />
          <span>Lịch</span>
        </button>

        <motion.button
          type="button"
          data-testid="mobile-orb-trigger"
          data-sound="none"
          className="dock-btn dock-btn-center"
          onClick={() => setOrbOpen(true)}
          aria-label="Mở DanDan"
          whileTap={{ scale: 0.92 }}
          transition={SPRINGS.snappy}
        >
          <Plus size={15} strokeWidth={2.4} />
          <span className="dock-dandan-label">DanDan</span>
        </motion.button>

        <button
          type="button"
          data-testid="mobile-nav-finance"
          data-sound="none"
          className={`dock-btn ${activeTab === 'finance' ? 'active' : ''}`}
          onClick={() => navigateTab('finance')}
        >
          {activeTab === 'finance' && <SlidingPill layoutId="mobile-dock-active-pill" className="dock-active-pill" />}
          <Wallet size={17} />
          <span>Tài chính</span>
        </button>

        <button
          type="button"
          data-testid="mobile-nav-inbox"
          data-sound="none"
          className={`dock-btn ${activeTab === 'inbox' ? 'active' : ''}`}
          onClick={() => navigateTab('inbox')}
        >
          {activeTab === 'inbox' && <SlidingPill layoutId="mobile-dock-active-pill" className="dock-active-pill" />}
          <StickyNote size={17} />
          <span>Ghi chú</span>
        </button>
      </nav>

      {/* Luminous Orb Overlay (Pillar 1) */}
      <AiCommandOverlay
        open={orbOpen}
        onClose={() => setOrbOpen(false)}
        user={user}
        financeSummary={financeSummary}
        transactions={transactions}
        onExecuted={loadWorkspace}
        onOpenFullChat={(prompt) => triggerAssistantPrompt(prompt, false)}
      />

      {/* Demo Scenario Slide-Over Drawer */}
      <DemoScenarioDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onSelectScenario={(prompt, autoRun) => triggerAssistantPrompt(prompt, autoRun)}
        onWorkspaceReset={loadWorkspace}
      />
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <SoundProvider>
        <ToastProvider>
          <AppShell />
        </ToastProvider>
      </SoundProvider>
    </MotionConfig>
  );
}
