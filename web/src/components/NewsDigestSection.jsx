import React, { useCallback, useEffect, useState } from 'react';
import {
  Newspaper,
  RefreshCw,
  Trash2,
  Bookmark,
  BookmarkCheck,
  Sparkles,
  Clock,
  ExternalLink,
  Eraser
} from 'lucide-react';
import {
  getToken,
  fetchNews,
  refreshNews,
  toggleSaveNews,
  deleteNews,
  cleanupNews
} from '../api';

function formatCountdownUntil(isoString) {
  if (!isoString) return '--:--:--';
  const targetMs = new Date(isoString).getTime();
  if (Number.isNaN(targetMs)) return '--:--:--';
  const diff = Math.max(0, Math.floor((targetMs - Date.now()) / 1000));
  const h = Math.floor(diff / 3600);
  const m = Math.floor((diff % 3600) / 60);
  const s = diff % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

function formatDateTime(isoString) {
  if (!isoString) return '--';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '--';
  return d.toLocaleString('vi-VN');
}

export default function NewsDigestSection({ compact = false, refreshTrigger = 0, onStatsChange, onOpenFull }) {
  const [items, setItems] = useState([]);
  const [stats, setStats] = useState(null);
  const [knownCategories, setKnownCategories] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [savedOnly, setSavedOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [cleaning, setCleaning] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const loadNews = useCallback(async () => {
    setError('');
    try {
      const token = getToken();
      const data = await fetchNews(token, {
        category: categoryFilter !== 'all' ? categoryFilter : undefined,
        savedOnly
      });
      const list = Array.isArray(data.items) ? data.items : [];
      setItems(list);
      setStats(data.stats || null);
      if (data.stats && onStatsChange) {
        onStatsChange(data.stats);
      }
      setKnownCategories((prev) => {
        const merged = new Set(prev);
        list.forEach((item) => {
          if (item.category) merged.add(item.category);
        });
        return Array.from(merged);
      });
    } catch (err) {
      setError(err.message || 'Không tải được bản tin AI.');
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, savedOnly, onStatsChange]);

  useEffect(() => {
    loadNews();
  }, [loadNews, refreshTrigger]);

  async function handleRefreshNow() {
    setRefreshing(true);
    setError('');
    setMessage('');
    try {
      const res = await refreshNews(getToken());
      setMessage(res.message || `Đã cập nhật ${res.addedCount ?? 0} tin mới vào bản tin AI.`);
      await loadNews();
    } catch (err) {
      setError(err.message || 'Không thể cập nhật tin tức.');
    } finally {
      setRefreshing(false);
    }
  }

  async function handleCleanup() {
    setCleaning(true);
    setError('');
    setMessage('');
    try {
      const res = await cleanupNews(getToken(), {});
      const unsaved = res.deletedUnsaved ?? 0;
      const expiredSaved = res.deletedExpiredSaved ?? 0;
      setMessage(
        `Đã dọn tin hết hạn: xóa ${unsaved} tin chưa lưu và ${expiredSaved} tin quá 7 ngày (còn ${res.remainingCount ?? 0} tin).`
      );
      await loadNews();
    } catch (err) {
      setError(err.message || 'Không thể dọn tin hết hạn.');
    } finally {
      setCleaning(false);
    }
  }

  async function handleToggleSave(item) {
    setBusyId(item.id);
    setError('');
    setMessage('');
    try {
      const nextSaved = !item.isSaved;
      await toggleSaveNews(getToken(), item.id, nextSaved);
      setMessage(
        nextSaved
          ? 'Đã lưu tin để giữ tối đa 7 ngày.'
          : 'Đã bỏ lưu — tin sẽ tự xóa vào 00:00.'
      );
      await loadNews();
    } catch (err) {
      setError(err.message || 'Không thể cập nhật trạng thái lưu.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(id) {
    setBusyId(id);
    setError('');
    setMessage('');
    try {
      await deleteNews(getToken(), id);
      await loadNews();
    } catch (err) {
      setError(err.message || 'Không thể xóa bản tin.');
    } finally {
      setBusyId(null);
    }
  }

  const shownItems = compact ? items.slice(0, 3) : items;

  return (
    <div className="card">
      <div className="card-title">
        <span style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
          <Newspaper size={18} color="#38bdf8" />
          Tin tức AI tổng hợp (4 giờ / lần)
        </span>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-primary"
            style={{ padding: '7px 12px', fontSize: 12.5 }}
            onClick={handleRefreshNow}
            disabled={refreshing}
          >
            <RefreshCw size={14} className={refreshing ? 'spin' : ''} />
            {refreshing ? 'Đang tóm tắt...' : 'Cập nhật tin ngay'}
          </button>
          {!compact && (
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '7px 12px', fontSize: 12.5 }}
              onClick={handleCleanup}
              disabled={cleaning}
            >
              <Eraser size={14} /> {cleaning ? 'Đang dọn...' : 'Dọn tin hết hạn'}
            </button>
          )}
          {compact && onOpenFull && (
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '7px 12px', fontSize: 12.5 }}
              onClick={onOpenFull}
            >
              Xem tất cả
            </button>
          )}
        </div>
      </div>

      <div className="policy-banner">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, color: '#e0e7ff' }}>
            <Sparkles size={14} color="#818cf8" />
            Tổng hợp AI kế tiếp:{' '}
            <span style={{ fontVariantNumeric: 'tabular-nums' }}>
              {stats?.nextDigestAt ? `${formatCountdownUntil(stats.nextDigestAt)} (${formatDateTime(stats.nextDigestAt)})` : 'Mỗi 4 giờ'}
            </span>
          </div>
          <div className="muted" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Clock size={13} color="#fcd34d" />
            <span>
              Tin chưa lưu tự xóa lúc 00:00 (còn{' '}
              <strong style={{ color: '#fde68a', fontVariantNumeric: 'tabular-nums' }}>
                {formatCountdownUntil(stats?.nextCleanupAt)}
              </strong>
              ) • Tin đã lưu giữ tối đa 7 ngày
            </span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <span className="pill pill-info">Tổng: {stats?.total ?? items.length}</span>
          <span className="pill pill-personal">Đã lưu (7 ngày): {stats?.savedCount ?? items.filter((i) => i.isSaved).length}</span>
          <span className="pill pill-reminder">Chưa lưu (xóa 00:00): {stats?.unsavedCount ?? items.filter((i) => !i.isSaved).length}</span>
        </div>
      </div>

      {!compact && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
          <div className="filter-pills">
            <button
              type="button"
              className={`filter-pill ${categoryFilter === 'all' && !savedOnly ? 'active' : ''}`}
              onClick={() => {
                setCategoryFilter('all');
                setSavedOnly(false);
              }}
            >
              Tất cả
            </button>
            <button
              type="button"
              className={`filter-pill ${savedOnly ? 'active' : ''}`}
              onClick={() => setSavedOnly((v) => !v)}
            >
              <BookmarkCheck size={13} /> Đã lưu (7 ngày)
            </button>
            {knownCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`filter-pill ${categoryFilter === cat ? 'active' : ''}`}
                onClick={() => setCategoryFilter((prev) => (prev === cat ? 'all' : cat))}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      )}

      {error && <div className="error-box">{error}</div>}
      {message && <div className="success-box">{message}</div>}

      {loading ? (
        <div className="muted" style={{ padding: '12px 0' }}>Đang tải bản tin AI...</div>
      ) : shownItems.length === 0 ? (
        <div className="muted" style={{ padding: '14px 0' }}>
          Chưa có tin tức phù hợp bộ lọc. Bấm &ldquo;Cập nhật tin ngay&rdquo; để AI tổng hợp bản tin mới nhất!
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {shownItems.map((item) => {
            const highlights = Array.isArray(item.aiHighlights) ? item.aiHighlights : [];
            const isSafeUrl = typeof item.url === 'string' && /^https?:\/\//i.test(item.url);
            return (
              <div
                key={item.id}
                className="list-item"
                style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: 220 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 7 }}>
                      <span className="pill pill-work">{item.category || 'Tin tổng hợp'}</span>
                      <span className="muted" style={{ fontSize: 12 }}>{item.source || 'Nguồn RSS'}</span>
                      <span className="muted" style={{ fontSize: 12 }}>• {formatDateTime(item.fetchedAt || item.createdAt)}</span>
                      <span
                        className={`pill ${item.isSaved ? 'pill-personal' : 'pill-reminder'}`}
                        title={item.expiresAt ? `Hết hạn: ${formatDateTime(item.expiresAt)}` : ''}
                      >
                        {item.isSaved
                          ? `Lưu 7 ngày (đến ${formatDateTime(item.expiresAt)})`
                          : `Xóa lúc 00:00 (${formatDateTime(item.expiresAt)})`}
                      </span>
                    </div>

                    <div style={{ fontWeight: 700, fontSize: 15.5, lineHeight: 1.4, letterSpacing: '-0.01em' }}>
                      {isSafeUrl ? (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          style={{ color: 'var(--text)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                        >
                          {item.title}
                          <ExternalLink size={13} color="#94a3b8" />
                        </a>
                      ) : (
                        item.title
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className={`btn ${item.isSaved ? 'btn-success' : 'btn-secondary'}`}
                      style={{ padding: '6px 11px', fontSize: 12 }}
                      onClick={() => handleToggleSave(item)}
                      disabled={busyId === item.id}
                    >
                      {item.isSaved ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}
                      {item.isSaved ? 'Đã lưu' : 'Lưu 7 ngày'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger"
                      style={{ padding: '6px 9px' }}
                      onClick={() => handleDelete(item.id)}
                      disabled={busyId === item.id}
                      title="Xóa bản tin"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {item.summary && (
                  <div style={{ fontSize: 13.5, color: '#e2e8f0', lineHeight: 1.55 }}>
                    {item.summary}
                  </div>
                )}

                {highlights.length > 0 && (
                  <ul className="highlights-list">
                    {highlights.map((bullet, idx) => (
                      <li key={idx}>{bullet}</li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
