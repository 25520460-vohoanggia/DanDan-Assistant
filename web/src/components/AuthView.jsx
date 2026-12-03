import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  CalendarCheck,
  ShieldCheck,
  StickyNote,
  ArrowRight,
  Loader2,
  AlertCircle,
  Download
} from 'lucide-react';
import { api, setToken } from '../api';
import { useToast } from './ToastProvider';
import { useSound } from './SoundProvider';
import { SlidingPill, SpringButton, SPRINGS } from './MotionPrimitives';
import { usePwaInstall } from '../lib/pwa';
import PwaInstallSheet from './PwaInstallSheet';

const CITY_OPTIONS = [
  'Ho Chi Minh',
  'Ha Noi',
  'Da Nang',
  'Can Tho',
  'Hai Phong',
  'Nha Trang',
  'Da Lat',
  'Hue',
  'Vung Tau'
];

export default function AuthView({ onAuthSuccess }) {
  const { showSuccess, showError } = useToast();
  const { play: playSound } = useSound();
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [city, setCity] = useState('Ho Chi Minh');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [otpSent, setOtpSent] = useState(false);

  const [loadingGuest, setLoadingGuest] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pwaSheetOpen, setPwaSheetOpen] = useState(false);
  const { canInstall, triggerInstall } = usePwaInstall();

  async function handlePwaInstallClick() {
    playSound('tap');
    const res = await triggerInstall();
    if (res?.mode === 'ios') {
      setPwaSheetOpen(true);
    }
  }

  async function handleGuestEntry() {
    if (loadingGuest || submitting) return;
    setLoadingGuest(true);
    setError('');
    try {
      const res = await api.guestLogin();
      setToken(res.token);
      playSound('orbOpen');
      showSuccess('Đã mở không gian trải nghiệm.');
      onAuthSuccess(res);
    } catch (err) {
      playSound('warning');
      const msg = err.message || 'Không thể mở không gian trải nghiệm.';
      setError(msg);
      showError(msg);
    } finally {
      setLoadingGuest(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting || loadingGuest) return;
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const res = await api.login({ email: email.trim(), password });
        setToken(res.token);
        playSound('success');
        showSuccess('Đăng nhập thành công.');
        onAuthSuccess(res);
      } else if (mode === 'register') {
        const res = await api.register({
          email: email.trim(),
          password,
          fullName: fullName.trim() || 'Người dùng DanDan',
          city
        });
        setToken(res.token);
        playSound('success');
        showSuccess('Tạo tài khoản thành công.');
        onAuthSuccess(res);
      } else if (mode === 'forgot') {
        if (!otpSent) {
          const res = await api.forgotPassword({ email: email.trim() });
          setOtpSent(true);
          playSound('nav');
          setNotice(res.message || 'Đã gửi mã OTP nếu email tồn tại.');
        } else {
          const res = await api.resetPassword({
            email: email.trim(),
            otp: otp.trim(),
            newPassword
          });
          playSound('success');
          setNotice(res.message || 'Đã đặt lại mật khẩu.');
          setMode('login');
          setOtp('');
          setNewPassword('');
          setOtpSent(false);
        }
      }
    } catch (err) {
      playSound('warning');
      const msg = err.message || 'Thao tác thất bại, vui lòng thử lại.';
      setError(msg);
      showError(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <motion.div
        className="auth-hero-card"
        initial={{ opacity: 0, y: 14, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={SPRINGS.fluid}
      >
        <section className="auth-showcase">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div className="brand-mark" aria-hidden="true">
                  <img src="/icons/dandan-icon.svg" alt="" className="brand-icon-img" />
                </div>
                <span className="brand-title" style={{ fontSize: 19 }}>
                  DanDan
                </span>
              </div>
              <span className="muted" style={{ fontSize: 12, fontWeight: 500 }}>
                by NoPainNoGain
              </span>
            </div>

            <h1
              className="page-title"
              style={{ fontSize: 'clamp(23px, 2.5vw, 29px)', lineHeight: 1.28 }}
            >
              DanDan — Lịch trình, ghi chú và dòng tiền trong một dòng lệnh.
            </h1>

            <div className="bento-list">
              <div className="bento-row" style={{ justifyContent: 'flex-start', gap: 12 }}>
                <CalendarCheck size={17} style={{ color: 'var(--primary-ink)', flexShrink: 0 }} />
                <span style={{ fontSize: 14, fontWeight: 500 }}>Tự động phát hiện trùng lịch</span>
              </div>
              <div className="bento-row" style={{ justifyContent: 'flex-start', gap: 12 }}>
                <StickyNote size={17} style={{ color: 'var(--success)', flexShrink: 0 }} />
                <span style={{ fontSize: 14, fontWeight: 500 }}>Hỏi đáp nhanh từ ghi chú</span>
              </div>
              <div className="bento-row" style={{ justifyContent: 'flex-start', gap: 12 }}>
                <ShieldCheck size={17} style={{ color: 'var(--warning-strong)', flexShrink: 0 }} />
                <span style={{ fontSize: 14, fontWeight: 500 }}>Cảnh báo giao dịch bất thường</span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <SpringButton
              className="btn btn-primary"
              data-testid="guest-entry-btn"
              data-sound="none"
              onClick={handleGuestEntry}
              disabled={loadingGuest || submitting}
              style={{ width: '100%', minHeight: 48, fontSize: 15 }}
            >
              {loadingGuest ? <Loader2 size={17} className="spin" /> : null}
              <span>{loadingGuest ? 'Đang khởi tạo...' : 'Trải nghiệm ngay'}</span>
              {!loadingGuest && <ArrowRight size={17} />}
            </SpringButton>
            <div className="muted" style={{ fontSize: 12.5, textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span>Dùng thử ngay · Không cần đăng ký</span>
              {canInstall && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  data-testid="auth-pwa-install-btn"
                  data-sound="none"
                  onClick={handlePwaInstallClick}
                  style={{ minHeight: 32, padding: '0 10px', fontSize: 12 }}
                >
                  <Download size={13} aria-hidden="true" />
                  <span>Cài ứng dụng</span>
                </button>
              )}
            </div>
          </div>
        </section>

        <section className="auth-form-pane">
          <div className="segmented" role="tablist" aria-label="Tài khoản" style={{ width: '100%' }}>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={`segmented-btn ${mode === 'login' ? 'active' : ''}`}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => {
                setMode('login');
                setError('');
                setNotice('');
              }}
            >
              {mode === 'login' && <SlidingPill layoutId="auth-mode-pill" className="segmented-active-pill" />}
              <span>Đăng nhập</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              className={`segmented-btn ${mode === 'register' ? 'active' : ''}`}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => {
                setMode('register');
                setError('');
                setNotice('');
              }}
            >
              {mode === 'register' && <SlidingPill layoutId="auth-mode-pill" className="segmented-active-pill" />}
              <span>Đăng ký</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'forgot'}
              className={`segmented-btn ${mode === 'forgot' ? 'active' : ''}`}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => {
                setMode('forgot');
                setError('');
                setNotice('');
              }}
            >
              {mode === 'forgot' && <SlidingPill layoutId="auth-mode-pill" className="segmented-active-pill" />}
              <span>Khôi phục</span>
            </button>
          </div>

          {error && (
            <div className="alert alert-danger" role="alert">
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div className="alert alert-success" role="status">
              <span>{notice}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <label className="field">
              <span className="field-label">Email</span>
              <input
                type="email"
                className="input"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ten@example.com"
                autoComplete="email"
              />
            </label>

            {mode === 'register' && (
              <>
                <label className="field">
                  <span className="field-label">Họ tên</span>
                  <input
                    type="text"
                    className="input"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Minh Anh"
                  />
                </label>

                <label className="field">
                  <span className="field-label">Thành phố</span>
                  <select className="select" value={city} onChange={(e) => setCity(e.target.value)}>
                    {CITY_OPTIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}

            {(mode === 'login' || mode === 'register') && (
              <label className="field">
                <span className="field-label">Mật khẩu</span>
                <input
                  type="password"
                  className="input"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                />
              </label>
            )}

            {mode === 'forgot' && otpSent && (
              <>
                <label className="field">
                  <span className="field-label">Mã OTP</span>
                  <input
                    type="text"
                    className="input mono"
                    required
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder="123456"
                  />
                </label>
                <label className="field">
                  <span className="field-label">Mật khẩu mới</span>
                  <input
                    type="password"
                    className="input"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Từ 6 ký tự"
                  />
                </label>
              </>
            )}

            <SpringButton
              type="submit"
              className="btn btn-ghost"
              disabled={submitting || loadingGuest}
              style={{ width: '100%', marginTop: 4 }}
            >
              {submitting ? <Loader2 size={16} className="spin" /> : null}
              {mode === 'login' && 'Đăng nhập'}
              {mode === 'register' && 'Tạo tài khoản'}
              {mode === 'forgot' && (otpSent ? 'Đặt lại mật khẩu' : 'Gửi mã OTP')}
            </SpringButton>
          </form>
        </section>
      </motion.div>
      <PwaInstallSheet open={pwaSheetOpen} onClose={() => setPwaSheetOpen(false)} />
    </main>
  );
}
