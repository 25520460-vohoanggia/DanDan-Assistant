import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  LayoutDashboard,
  Newspaper,
  MessageSquare,
  CalendarClock,
  Wallet,
  Mail,
  Plus,
  PlayCircle,
  Palette,
  LogOut,
  Volume2,
  VolumeX,
  AlertTriangle,
  Loader2,
  RefreshCw,
  Download
} from 'lucide-react';
import { cleanDisplayName } from './utils/labels';
import { WorkspaceProvider, useWorkspace } from './context/WorkspaceContext';
import { SoundProvider, useSound } from './components/SoundProvider';
import { ToastProvider, useToast } from './components/ToastProvider';
import { PageTransition, SlidingPill, SPRINGS } from './components/MotionPrimitives';
import { usePwaInstall } from './lib/pwa';
import PwaInstallSheet from './components/PwaInstallSheet';
import AuthView from './components/AuthView';
import TodayHub from './components/TodayHub';
import MorningBriefView from './components/MorningBriefView';
import AssistantStudio from './components/AssistantStudio';
import ScheduleFocusView from './components/ScheduleFocusView';
import FinanceView from './components/FinanceView';
import InboxNotesView from './components/InboxNotesView';
import DemoScenarioDrawer from './components/DemoScenarioDrawer';
import AiCommandOverlay from './components/AiCommandOverlay';
import EdgeAiStatusPill from './components/EdgeAiStatusPill';

const NAV_ITEMS = [
  { id: 'today', label: 'Hôm nay', mobileLabel: 'Hôm nay', icon: LayoutDashboard },
  { id: 'brief', label: 'Bản tin sáng', mobileLabel: 'Bản tin', icon: Newspaper },
  { id: 'assistant', label: 'DanDan', mobileLabel: 'DanDan', icon: MessageSquare },
  { id: 'schedule', label: 'Lịch & Tập trung', mobileLabel: 'Lịch', icon: CalendarClock },
  { id: 'finance', label: 'Tài chính', mobileLabel: 'Tài chính', icon: Wallet },
  { id: 'inbox', label: 'Hộp thư & Ghi chú', mobileLabel: 'Hộp thư', icon: Mail }
];

const THEMES = [
  { id: 'ceramic', label: 'Sứ', name: 'Sứ Tối Giản', color: '#F5F6F5' },
  { id: 'blush', label: 'Phấn', name: 'Phấn Biên Tập', color: '#FCF7F8' }
];

function sanitizeTheme(raw) {
  const normalized = String(raw || '').trim().toLowerCase();
  return normalized === 'blush' ? 'blush' : 'ceramic';
}

function AppShell() {
  const { showSuccess } = useToast();
  const { enabled: soundEnabled, toggleSound, play: playSound } = useSound();
  const {
    token,
    user,
    booting,
    schedules,
    timers,
    notes,
    transactions,
    financeSummary,
    syncStatus,
    syncError,
    syncAfterCalendarImport,
    applyAiExecution,
    resetDemoWorkspace,
    handleAuthSuccess,
    logout,
    retrySync
  } = useWorkspace();

  const [activeTab, setActiveTab] = useState('today');
  const [financeSubTab, setFinanceSubTab] = useState('cashflow');
  const [inboxSubTab, setInboxSubTab] = useState('notes');
  const [shieldSeedText, setShieldSeedText] = useState('');
  const [theme, setTheme] = useState(() => sanitizeTheme(localStorage.getItem('life_os_theme_v3')));

  const [orbOpen, setOrbOpen] = useState(false);
  const [orbOrigin, setOrbOrigin] = useState({ x: 0, y: 42 });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [pwaSheetOpen, setPwaSheetOpen] = useState(false);
  const [externalPromptRequest, setExternalPromptRequest] = useState(null);
  const profileRef = useRef(null);
  const shortcutHandledRef = useRef(false);
  const { isStandalone, isIosSafari, canInstall, triggerInstall } = usePwaInstall();

  useEffect(() => {
    if (!token || shortcutHandledRef.current || typeof window === 'undefined') return;
    shortcutHandledRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const action = params.get('action');
    const tab = params.get('tab');
    const sub = params.get('sub');
    let handled = false;
    if (action === 'ask') {
      setOrbOrigin({ x: 0, y: 42 });
      setOrbOpen(true);
      handled = true;
    } else if (tab && NAV_ITEMS.some((item) => item.id === tab)) {
      if (tab === 'finance' && (sub === 'scam' || sub === 'shield')) {
        setFinanceSubTab('shield');
      } else if (tab === 'inbox' && (sub === 'email' || sub === 'notes')) {
        setInboxSubTab(sub);
      }
      setActiveTab(tab);
      handled = true;
    }
    if (handled) {
      params.delete('action');
      params.delete('tab');
      params.delete('sub');
      const qs = params.toString();
      const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash || ''}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, [token]);

  async function handlePwaInstallClick() {
    playSound('tap');
    setProfileOpen(false);
    const res = await triggerInstall();
    if (res?.mode === 'ios' || (isIosSafari && !isStandalone)) {
      setPwaSheetOpen(true);
    }
  }

  useEffect(() => {
    const safeTheme = sanitizeTheme(theme);
    document.documentElement.setAttribute('data-theme', safeTheme);
    document.documentElement.classList.remove('dark', 'theme-dark');
    document.body?.classList.remove('dark', 'theme-dark');
    localStorage.setItem('life_os_theme_v3', safeTheme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      const target = THEMES.find((t) => t.id === safeTheme)?.color || '#F5F6F5';
      metaTheme.setAttribute('content', target);
    }
  }, [theme]);

  useEffect(() => {
    function onKeyDown(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (token) {
          setOrbOrigin({ x: 0, y: 42 });
          setOrbOpen((prev) => !prev);
        }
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

  function handleLogout() {
    playSound('toggleOff');
    logout();
    setProfileOpen(false);
    setActiveTab('today');
    showSuccess('Đã đăng xuất.');
  }

  function navigateTab(nextTab, opts = {}) {
    if (nextTab !== activeTab) {
      playSound('nav');
    }
    if (opts.financeSubTab) setFinanceSubTab(opts.financeSubTab);
    if (opts.inboxSubTab) setInboxSubTab(opts.inboxSubTab);
    if (typeof opts.shieldSeedText === 'string') setShieldSeedText(opts.shieldSeedText);
    setActiveTab(nextTab);
  }

  function handleSpecialScenario(item) {
    playSound('nav');
    if (item?.action === 'open-email-autopilot') {
      navigateTab('inbox', { inboxSubTab: 'email' });
    } else if (item?.action === 'open-scam-shield') {
      navigateTab('finance', { financeSubTab: 'shield', shieldSeedText: item.prompt || '' });
    }
  }

  function selectTheme(nextThemeId) {
    const safeTheme = sanitizeTheme(nextThemeId);
    if (safeTheme !== theme) {
      playSound('toggleOn');
    }
    setTheme(safeTheme);
  }

  function cycleTheme() {
    const next = theme === 'ceramic' ? THEMES[1] : THEMES[0];
    selectTheme(next.id);
    showSuccess(`Giao diện: ${next.name}`);
  }

  function openOrb(triggerEvent) {
    const rect = triggerEvent?.currentTarget?.getBoundingClientRect?.();
    if (rect && typeof window !== 'undefined') {
      const vw = window.innerWidth || 1;
      const vh = window.innerHeight || 1;
      const rawDx = rect.left + rect.width * 0.5 - vw * 0.5;
      const rawDy = rect.top + rect.height * 0.5 - vh * 0.5;
      setOrbOrigin({
        x: Math.max(-140, Math.min(140, Math.round(rawDx * 0.28))),
        y: Math.max(-140, Math.min(140, Math.round(rawDy * 0.28)))
      });
    } else {
      setOrbOrigin({ x: 0, y: 42 });
    }
    setOrbOpen(true);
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
            <img src="/icons/dandan-icon.svg" alt="" className="brand-icon-img" />
          </div>

          <button
            type="button"
            className="rail-plus-btn"
            data-testid="rail-open-orb"
            data-sound="none"
            onClick={openOrb}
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
                    <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--success)' }}>
                      Trải nghiệm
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

                {!isStandalone && (canInstall || isIosSafari) && (
                  <button
                    type="button"
                    className="sound-popover-row"
                    data-testid="profile-pwa-install"
                    data-sound="none"
                    onClick={handlePwaInstallClick}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                      <Download size={14} />
                      <span>Cài ứng dụng</span>
                    </span>
                    <span className="sound-status-badge on">PWA</span>
                  </button>
                )}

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
              <img src="/icons/dandan-icon.svg" alt="" className="brand-icon-img" />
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
              <div
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                className="muted"
                data-testid="workspace-sync-status"
              >
                {syncStatus === 'error' ? (
                  <button type="button" className="sync-retry-btn" onClick={retrySync}>
                    <AlertTriangle size={12} aria-hidden="true" />
                    <span>Lỗi lưu · Thử lại</span>
                  </button>
                ) : syncStatus === 'syncing' ? (
                  <>
                    <Loader2 size={12} className="spin" aria-hidden="true" />
                    <span>Đang lưu...</span>
                  </>
                ) : (
                  <>
                    <span className="mobile-only">Trợ lý cá nhân & Tài chính</span>
                    <span className="desktop-only">Đã đồng bộ</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="header-actions">
            <EdgeAiStatusPill />

            <button
              type="button"
              className="orb-quick-pill desktop-only"
              data-testid="open-orb-overlay-btn"
              data-sound="none"
              onClick={openOrb}
            >
              <span className="orb-mini-dot" aria-hidden="true" />
              <span>Hỏi DanDan</span>
              <span className="kbd-chip">Ctrl K</span>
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
              title="Chuyển giao diện Sứ / Phấn"
              aria-label="Chuyển giao diện Sứ / Phấn"
            >
              <Palette size={17} />
            </button>
          </div>
        </header>

        <main className="main-content">
            {syncError && (
              <div
                className="alert alert-danger"
                role="alert"
                data-testid="workspace-sync-alert"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <AlertTriangle size={16} style={{ flexShrink: 0 }} />
                  <span>{syncError}</span>
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  data-sound="none"
                  onClick={retrySync}
                >
                  <RefreshCw size={14} /> Thử lại
                </button>
              </div>
            )}
            {activeTab === 'today' && (
              <PageTransition key="today">
                <TodayHub
                  schedules={schedules}
                  notes={notes}
                  financeSummary={financeSummary}
                  transactions={transactions}
                  onNavigate={navigateTab}
                  onOpenOrb={openOrb}
                />
              </PageTransition>
            )}

            {activeTab === 'brief' && (
              <PageTransition key="brief">
                <MorningBriefView />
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
                  onExecuted={applyAiExecution}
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
                  onReload={syncAfterCalendarImport}
                />
              </PageTransition>
            )}

            {activeTab === 'finance' && (
              <PageTransition key="finance">
                <FinanceView initialSubTab={financeSubTab} initialShieldText={shieldSeedText} />
              </PageTransition>
            )}

            {activeTab === 'inbox' && (
              <PageTransition key="inbox">
                <InboxNotesView notes={notes} initialSubTab={inboxSubTab} />
              </PageTransition>
            )}
        </main>
      </div>

      {/* Mobile Floating Pill Dock (5 Buttons strictly) */}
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
          data-testid="mobile-nav-brief"
          data-sound="none"
          className={`dock-btn ${activeTab === 'brief' ? 'active' : ''}`}
          onClick={() => navigateTab('brief')}
        >
          {activeTab === 'brief' && <SlidingPill layoutId="mobile-dock-active-pill" className="dock-active-pill" />}
          <Newspaper size={17} />
          <span>Bản tin</span>
        </button>

        <motion.button
          type="button"
          data-testid="mobile-orb-trigger"
          data-sound="none"
          className="dock-btn dock-btn-center"
          onClick={openOrb}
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
          <Mail size={17} />
          <span>Hộp thư</span>
        </button>
      </nav>

      {/* Luminous Orb Overlay (Pillar 1) */}
      <AiCommandOverlay
        open={orbOpen}
        summonOrigin={orbOrigin}
        onClose={() => setOrbOpen(false)}
        user={user}
        financeSummary={financeSummary}
        transactions={transactions}
        onExecuted={applyAiExecution}
        onOpenFullChat={(prompt) => triggerAssistantPrompt(prompt, false)}
      />

      {/* Demo Scenario Slide-Over Drawer */}
      <DemoScenarioDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onSelectScenario={(prompt, autoRun) => triggerAssistantPrompt(prompt, autoRun)}
        onTriggerSpecialScenario={handleSpecialScenario}
        onWorkspaceReset={resetDemoWorkspace}
      />

      <PwaInstallSheet open={pwaSheetOpen} onClose={() => setPwaSheetOpen(false)} />
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <SoundProvider>
        <ToastProvider>
          <WorkspaceProvider>
            <AppShell />
          </WorkspaceProvider>
        </ToastProvider>
      </SoundProvider>
    </MotionConfig>
  );
}
