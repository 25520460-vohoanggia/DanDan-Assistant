import React, { useEffect, useState } from 'react';
import { RefreshCw, Download, Upload, Link2, Unlink } from 'lucide-react';
import { api } from '../api';

export default function CalendarSyncSection({ onSchedulesUpdated }) {
  const [status, setStatus] = useState(null);
  const [icsText, setIcsText] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function loadStatus() {
    try {
      const data = await api.getCalendarStatus();
      setStatus(data);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadStatus();
  }, []);

  async function handleConnectGoogle() {
    setError('');
    try {
      const { authUrl } = await api.getGoogleAuthUrl();
      window.location.href = authUrl;
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSyncGoogle() {
    setLoading(true);
    setError('');
    setMessage('');
    try {
      const res = await api.syncGoogleCalendar();
      setMessage(`Đồng bộ thành công: kéo về ${res.importedCount} lịch, đẩy lên ${res.pushedCount} lịch.`);
      await loadStatus();
      await onSchedulesUpdated();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDisconnect() {
    await api.disconnectGoogleCalendar();
    await loadStatus();
  }

  async function handleExportIcs() {
    const text = await api.exportIcs();
    const blob = new Blob([text], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'life-os-schedule.ics';
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleImportIcs(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const res = await api.importIcs(icsText);
      setMessage(`Đã nhập ${res.importedCount} sự kiện từ file .ics vào lịch trình.`);
      setIcsText('');
      await loadStatus();
      await onSchedulesUpdated();
    } catch (err) {
      setError(err.message);
    }
  }

  function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setIcsText(String(reader.result || ''));
    reader.readAsText(file);
  }

  return (
    <div style={{ display: 'grid', gap: 20 }}>
      {error && <div className="error-box">{error}</div>}
      {message && <div className="success-box">{message}</div>}

      <div className="card">
        <div className="card-title">
          <span>Đồng bộ Google Calendar (OAuth 2.0)</span>
          <span className="pill" style={{ background: status?.connected ? 'rgba(16,185,129,0.2)' : 'rgba(148,163,184,0.18)', color: status?.connected ? '#6ee7b7' : '#cbd5e1' }}>
            {status?.connected ? 'Đã kết nối' : 'Chưa kết nối'}
          </span>
        </div>

        <p className="muted" style={{ marginTop: 0 }}>
          Kết nối trực tiếp với Google Calendar để đọc sự kiện và đẩy lịch hẹn mới từ Life OS sang Google Calendar tự động.
        </p>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {!status?.connected ? (
            <button className="btn btn-primary" onClick={handleConnectGoogle}>
              <Link2 size={16} /> Kết nối Google Calendar
            </button>
          ) : (
            <>
              <button className="btn btn-primary" onClick={handleSyncGoogle} disabled={loading}>
                <RefreshCw size={16} /> {loading ? 'Đang đồng bộ...' : 'Đồng bộ ngay'}
              </button>
              <button className="btn btn-danger" onClick={handleDisconnect}>
                <Unlink size={16} /> Ngắt kết nối
              </button>
            </>
          )}
        </div>

        {status && !status.googleOAuthConfigured && (
          <div className="muted" style={{ marginTop: 12, color: '#fcd34d' }}>
            Gợi ý: Để dùng OAuth 2 chiều, điền <code>GOOGLE_CLIENT_ID</code> & <code>GOOGLE_CLIENT_SECRET</code> vào <code>backend/.env</code>. Trong lúc chưa cấu hình, bạn vẫn có thể xuất/nhập file <code>.ics</code> chuẩn Google Calendar ở bên dưới.
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-title">Xuất / Nhập nhanh chuẩn iCalendar (.ics)</div>
        <div style={{ display: 'flex', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
          <button className="btn btn-secondary" onClick={handleExportIcs}>
            <Download size={16} /> Tải file .ics (nhập vào Google Calendar)
          </button>
          <label className="btn btn-secondary" style={{ cursor: 'pointer' }}>
            <Upload size={16} /> Chọn file .ics từ máy tính
            <input type="file" accept=".ics,text/calendar" hidden onChange={handleFileUpload} />
          </label>
        </div>

        <form onSubmit={handleImportIcs}>
          <textarea
            className="textarea"
            rows={5}
            placeholder="Hoặc dán nội dung file .ics xuất từ Google Calendar vào đây..."
            value={icsText}
            onChange={(e) => setIcsText(e.target.value)}
          />
          <button type="submit" className="btn btn-primary" style={{ marginTop: 10 }} disabled={!icsText.trim()}>
            Nhập sự kiện vào lịch trình
          </button>
        </form>
      </div>
    </div>
  );
}
