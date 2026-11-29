import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { api, setToken } from '../api';

const CITIES = [
  { name: 'Ho Chi Minh City', label: 'TP. Hồ Chí Minh' },
  { name: 'Hanoi', label: 'Hà Nội' },
  { name: 'Da Nang', label: 'Đà Nẵng' },
  { name: 'Can Tho', label: 'Cần Thơ' },
  { name: 'Da Lat', label: 'Đà Lạt' },
  { name: 'Nha Trang', label: 'Nha Trang' }
];

export default function AuthView({ onAuthenticated }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'forgot' | 'reset'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [recoveryToken, setRecoveryToken] = useState('');
  const [fullName, setFullName] = useState('');
  const [city, setCity] = useState('Ho Chi Minh City');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const hash = window.location.hash ? window.location.hash.slice(1) : '';
    if (!hash) return;
    const params = new URLSearchParams(hash);
    if (params.get('type') === 'recovery' && params.get('access_token')) {
      setRecoveryToken(params.get('access_token'));
      setMode('reset');
      setNotice('Xác thực Gmail thành công. Hãy nhập mật khẩu mới cho tài khoản của bạn.');
    }
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      if (mode === 'forgot') {
        const res = await api.forgotPassword({
          email,
          redirectTo: window.location.origin
        });
        setNotice(res.message);
        return;
      }

      if (mode === 'reset') {
        const res = await api.resetPassword({
          accessToken: recoveryToken,
          newPassword
        });
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
        setRecoveryToken('');
        setNewPassword('');
        setMode('login');
        setNotice(res.message);
        return;
      }

      const data =
        mode === 'login'
          ? await api.login({ email, password })
          : await api.register({ email, password, fullName, city });

      if (data.requiresEmailConfirmation) {
        setNotice(data.message);
        setMode('login');
        return;
      }

      setToken(data.token);
      onAuthenticated(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const heading =
    mode === 'register'
      ? 'Tạo tài khoản'
      : mode === 'forgot'
        ? 'Quên mật khẩu'
        : mode === 'reset'
          ? 'Đặt lại mật khẩu mới'
          : 'Life OS Assistant';

  return (
    <div className="auth-wrapper">
      <div className="card auth-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
          <div className="brand-badge">
            <Sparkles size={20} />
          </div>
          <h2 style={{ margin: 0, fontSize: 21 }}>{heading}</h2>
        </div>

        {error && <div className="error-box">{error}</div>}
        {notice && <div className="success-box">{notice}</div>}

        <form onSubmit={handleSubmit}>
          {mode === 'register' && (
            <>
              <div className="form-group">
                <label>Họ và tên</label>
                <input
                  className="input"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nguyễn Văn A"
                  required
                />
              </div>
              <div className="form-group">
                <label>Thành phố (để dự báo thời tiết)</label>
                <select className="select" value={city} onChange={(e) => setCity(e.target.value)}>
                  {CITIES.map((c) => (
                    <option key={c.name} value={c.name}>{c.label}</option>
                  ))}
                </select>
              </div>
            </>
          )}

          {mode !== 'reset' && (
            <div className="form-group">
              <label>Email cá nhân (Gmail)</label>
              <input
                type="email"
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@gmail.com"
                required
              />
            </div>
          )}

          {(mode === 'login' || mode === 'register') && (
            <div className="form-group">
              <label>Mật khẩu (tối thiểu 6 ký tự)</label>
              <input
                type="password"
                className="input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                required
              />
            </div>
          )}

          {mode === 'reset' && (
            <div className="form-group">
              <label>Mật khẩu mới (tối thiểu 6 ký tự)</label>
              <input
                type="password"
                className="input"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Nhập mật khẩu mới"
                required
              />
            </div>
          )}

          {mode === 'login' && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: -4, marginBottom: 14 }}>
              <button
                type="button"
                onClick={() => {
                  setMode('forgot');
                  setError('');
                  setNotice('');
                }}
                style={{ background: 'none', border: 'none', color: 'var(--primary)', fontSize: 13, fontWeight: 500, cursor: 'pointer', padding: 0 }}
              >
                Quên mật khẩu?
              </button>
            </div>
          )}

          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
            {loading
              ? 'Đang xử lý...'
              : mode === 'login'
                ? 'Đăng nhập'
                : mode === 'register'
                  ? 'Tạo tài khoản'
                  : mode === 'forgot'
                    ? 'Gửi email xác thực'
                    : 'Cập nhật mật khẩu mới'}
          </button>

          <div style={{ textAlign: 'center', marginTop: 16, fontSize: 13, color: 'var(--muted)' }}>
            {mode === 'login' && 'Chưa có tài khoản? '}
            {mode === 'register' && 'Đã có tài khoản? '}
            <button
              type="button"
              onClick={() => {
                setError('');
                setNotice('');
                setMode(mode === 'login' ? 'register' : 'login');
              }}
              style={{ background: 'none', border: 'none', color: 'var(--primary)', fontWeight: 700, cursor: 'pointer', padding: 0, fontSize: 13 }}
            >
              {mode === 'login'
                ? 'Tạo tài khoản'
                : mode === 'register'
                  ? 'Đăng nhập'
                  : 'Quay lại Đăng nhập'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
