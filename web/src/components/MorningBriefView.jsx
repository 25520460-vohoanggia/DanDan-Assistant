import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Volume2,
  Square,
  BookmarkPlus,
  CalendarPlus,
  ExternalLink,
  RefreshCw,
  ChevronDown,
  Loader2,
  Check,
  Mail
} from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { api } from '../api';
import { useWorkspace } from '../context/WorkspaceContext';
import { edgeAiEngine } from '../services/edgeAiEngine';
import { useToast } from './ToastProvider';
import { useSound } from './SoundProvider';
import { SlidingPill, SpotlightCard, StaggerGrid, StaggerItem, SPRINGS } from './MotionPrimitives';

const CATEGORY_TABS = [
  { id: 'Tất cả', label: 'Tất cả' },
  { id: 'Công nghệ & AI', label: 'Công nghệ' },
  { id: 'Chứng khoán & Vĩ mô', label: 'Chứng khoán' },
  { id: 'Fintech & Thanh toán', label: 'Fintech' }
];

function formatVietnameseDateShort() {
  try {
    const raw = new Intl.DateTimeFormat('vi-VN', {
      weekday: 'long',
      day: '2-digit',
      month: '2-digit'
    }).format(new Date());
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  } catch {
    return 'Hôm nay';
  }
}

export default function MorningBriefView() {
  const workspace = useWorkspace();
  const { showSuccess, showError } = useToast();
  const { play: playSound } = useSound();
  const reduced = useReducedMotion();

  const brief = workspace?.morningBrief || null;
  const [loading, setLoading] = useState(!brief);
  const [briefError, setBriefError] = useState('');
  const [synthesizing, setSynthesizing] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('Tất cả');
  const [speaking, setSpeaking] = useState(false);
  const [edgeScores, setEdgeScores] = useState({});
  const [watchlistOpen, setWatchlistOpen] = useState(false);
  const watchlistRef = useRef(null);
  const speechCancelledRef = useRef(false);

  async function handleSendBriefEmail() {
    if (sendingEmail) return;
    setSendingEmail(true);
    playSound('send');
    try {
      const res = await api.sendBriefEmail();
      playSound('success');
      showSuccess(`Đã gửi Bản tin sáng về Email (${res?.to || 'hộp thư của bạn'}).`);
    } catch (err) {
      playSound('warning');
      showError(err?.message || 'Không thể gửi Bản tin sáng về Email.');
    } finally {
      setSendingEmail(false);
    }
  }

  const dateCaption = useMemo(() => formatVietnameseDateShort(), []);

  useEffect(() => {
    if (!watchlistOpen) return undefined;
    function onOutside(e) {
      if (watchlistRef.current && !watchlistRef.current.contains(e.target)) {
        setWatchlistOpen(false);
      }
    }
    function onKey(e) {
      if (e.key === 'Escape') setWatchlistOpen(false);
    }
    window.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [watchlistOpen]);

  useEffect(() => {
    let cancelled = false;
    async function bootBrief() {
      if (brief) {
        setLoading(false);
        setBriefError('');
        return;
      }
      setBriefError('');
      try {
        await workspace?.loadMorningBrief?.();
      } catch (err) {
        if (!cancelled) {
          setBriefError(err?.message || 'Không thể tải bản tin sáng lúc này. Kiểm tra kết nối và thử lại.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    bootBrief();
    return () => {
      cancelled = true;
      speechCancelledRef.current = true;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [brief, workspace]);

  const articles = useMemo(() => brief?.articles || [], [brief]);
  const watchlist = useMemo(() => brief?.watchlist || [], [brief]);
  const availableWatchlist = useMemo(() => brief?.availableWatchlist || [], [brief]);
  const digestBullets = useMemo(() => brief?.digestBullets || [], [brief]);

  // Index articles & re-rank instantaneously on-device using Edge Vector similarity when watchlist changes
  useEffect(() => {
    let active = true;
    async function rankArticles() {
      if (articles.length === 0) return;
      const items = articles.map((a) => ({
        id: a.id,
        text: `${a.title}. ${a.takeaway} ${(a.tickers || []).join(' ')} ${a.category}`,
        meta: { title: a.title }
      }));
      await edgeAiEngine.indexCollection('briefArticles', items);

      const selectedLabels = availableWatchlist
        .filter((w) => watchlist.includes(w.id))
        .map((w) => `${w.label} ${(w.keywords || []).slice(0, 3).join(' ')}`)
        .join(' ');
      if (!selectedLabels.trim()) {
        if (active) setEdgeScores({});
        return;
      }
      const res = await edgeAiEngine.semanticSearch(selectedLabels, 'briefArticles', articles.length);
      if (!active) return;
      const map = {};
      (res?.matches || []).forEach((m) => {
        map[m.id] = m.score;
      });
      setEdgeScores(map);
    }
    rankArticles();
    return () => {
      active = false;
    };
  }, [articles, watchlist, availableWatchlist]);

  const rankedArticles = useMemo(() => {
    const filtered = articles.filter((a) => categoryFilter === 'Tất cả' || a.category === categoryFilter);
    return [...filtered].sort((a, b) => (edgeScores[b.id] || 0) - (edgeScores[a.id] || 0));
  }, [articles, categoryFilter, edgeScores]);

  function buildSpeechChunks(lines = []) {
    const rawText = ['Chào buổi sáng cùng DanDan.', ...lines].filter(Boolean).join('. ');
    const sentences = rawText
      .split(/(?<=[.!?;])\s+|\n+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const chunks = [];
    for (const sentence of sentences) {
      if (sentence.length <= 140) {
        chunks.push(sentence);
      } else {
        for (let i = 0; i < sentence.length; i += 135) {
          chunks.push(sentence.slice(i, i + 135).trim());
        }
      }
    }
    return chunks.filter(Boolean);
  }

  function toggleAudioBrief() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || typeof window.SpeechSynthesisUtterance === 'undefined') {
      playSound('warning');
      showError('Thiết bị hiện tại chưa hỗ trợ đọc giọng nói.');
      return;
    }
    if (speaking) {
      speechCancelledRef.current = true;
      window.speechSynthesis.cancel();
      setSpeaking(false);
      playSound('toggleOff');
      return;
    }

    const chunks = buildSpeechChunks(digestBullets);
    if (chunks.length === 0) {
      playSound('warning');
      showError('Chưa có nội dung bản tin để đọc.');
      return;
    }

    // iOS Safari requires cancel() + first speak() synchronously inside the tap handler.
    speechCancelledRef.current = false;
    window.speechSynthesis.cancel();
    const voices = window.speechSynthesis.getVoices?.() || [];
    const viVoice =
      voices.find((v) => String(v.lang || '').toLowerCase() === 'vi-vn') ||
      voices.find((v) => String(v.lang || '').toLowerCase().startsWith('vi')) ||
      null;

    const speakChunkAt = (index) => {
      if (speechCancelledRef.current || index >= chunks.length) {
        setSpeaking(false);
        return;
      }
      const utterance = new window.SpeechSynthesisUtterance(chunks[index]);
      utterance.lang = 'vi-VN';
      utterance.rate = 1.0;
      if (viVoice) utterance.voice = viVoice;
      utterance.onend = () => {
        if (!speechCancelledRef.current) {
          speakChunkAt(index + 1);
        }
      };
      utterance.onerror = () => {
        speechCancelledRef.current = true;
        setSpeaking(false);
      };
      window.speechSynthesis.speak(utterance);
    };

    playSound('toggleOn');
    setSpeaking(true);
    speakChunkAt(0);
  }

  async function handleToggleTopic(topicId) {
    const exists = watchlist.includes(topicId);
    const next = exists ? watchlist.filter((t) => t !== topicId) : [...watchlist, topicId];
    if (next.length === 0) {
      playSound('warning');
      showError('Cần giữ tối thiểu 1 chủ đề quan tâm.');
      return;
    }
    playSound(exists ? 'toggleOff' : 'toggleOn');
    await workspace?.updateWatchlist?.(next);
  }

  async function retryLoadBrief() {
    setBriefError('');
    setLoading(true);
    try {
      await workspace?.loadMorningBrief?.();
    } catch (err) {
      const msg = err?.message || 'Không thể tải bản tin sáng lúc này. Kiểm tra kết nối và thử lại.';
      setBriefError(msg);
      showError(msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleResynthesize() {
    if (synthesizing) return;
    if (!brief) {
      await retryLoadBrief();
      return;
    }
    setSynthesizing(true);
    setBriefError('');
    playSound('send');
    try {
      const res = await api.synthesizeMorningBrief({
        topics: watchlist,
        saveWatchlist: true,
        forceRefresh: true
      });
      workspace?.setMorningBriefDirect?.((prev) => ({
        ...(prev || {}),
        digestBullets: res.digestBullets || prev?.digestBullets || [],
        watchlist: res.watchlist || watchlist,
        updatedAt: res.synthesizedAt || new Date().toISOString()
      }));
      playSound('success');
      showSuccess('Đã cập nhật bản tin sáng.');
    } catch (err) {
      playSound('warning');
      const msg = err.message || 'Không thể cập nhật bản tin.';
      setBriefError(msg);
      showError(msg);
    } finally {
      setSynthesizing(false);
    }
  }

  function handleSaveArticleNote(article) {
    playSound('success');
    showSuccess('Đã lưu bài viết vào Ghi chú.');
    workspace?.createNote?.({
      title: article.title,
      content: `${article.takeaway}${article.url ? `\nNguồn (${article.source}): ${article.url}` : ''}`,
      category: article.category === 'Chứng khoán & Vĩ mô' ? 'finance' : 'reference',
      isPinned: false,
      tags: article.tickers || ['bản tin']
    });
  }

  function handleScheduleRead(article) {
    const startIso = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
    const endIso = new Date(Date.now() + 2.5 * 60 * 60 * 1000).toISOString();
    playSound('success');
    showSuccess('Đã thêm lịch đọc bản tin.');
    workspace?.createSchedule?.({
      title: `Đọc & phân tích: ${article.title.slice(0, 80)}`,
      description: `${article.source} — ${article.takeaway}`,
      startTime: startIso,
      endTime: endIso,
      category: 'personal',
      priority: 'other',
      reminderMinutes: 15
    });
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <header className="page-header">
        <div>
          <h1 className="editorial-heading" style={{ fontSize: 'clamp(24px, 2.5vw, 30px)' }}>
            Bản tin sáng
          </h1>
          <p className="muted" style={{ fontSize: 13, marginTop: 3 }}>
            {dateCaption}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            data-testid="brief-audio-toggle"
            data-sound="none"
            onClick={toggleAudioBrief}
            aria-pressed={speaking}
          >
            {speaking ? <Square size={14} /> : <Volume2 size={14} />}
            <span>{speaking ? 'Dừng đọc' : 'Nghe bản tin'}</span>
            {speaking && !reduced && (
              <span className="audio-eq-bars" aria-hidden="true">
                <span />
                <span />
                <span />
                <span />
              </span>
            )}
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            data-testid="brief-send-email-btn"
            data-sound="none"
            onClick={handleSendBriefEmail}
            disabled={sendingEmail || loading}
          >
            {sendingEmail ? <Loader2 size={14} className="spin" /> : <Mail size={14} />}
            <span>Gửi về Email</span>
          </button>

          <button
            type="button"
            className="circle-icon-btn"
            data-testid="brief-refresh-btn"
            data-sound="none"
            aria-label="Cập nhật bản tin"
            title="Cập nhật bản tin"
            onClick={handleResynthesize}
            disabled={synthesizing || loading}
          >
            <RefreshCw size={15} className={synthesizing ? 'spin' : ''} />
          </button>
        </div>
      </header>

      {/* Clean 3-point summary card */}
      <SpotlightCard as="section" className="card brief-hero-card" data-testid="morning-brief-hero">
        <div className="brief-digest-heading">Tóm tắt sáng nay</div>

        {loading ? (
          <div className="muted" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 0' }}>
            <Loader2 size={15} className="spin" /> Đang tải bản tin...
          </div>
        ) : briefError ? (
          <div
            className="alert alert-danger"
            role="alert"
            data-testid="morning-brief-error"
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}
          >
            <span>{briefError}</span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              data-testid="morning-brief-retry"
              onClick={handleResynthesize}
              disabled={synthesizing || loading}
            >
              <RefreshCw size={14} className={synthesizing ? 'spin' : ''} /> Thử lại
            </button>
          </div>
        ) : (
          <ul className="brief-digest-list" data-testid="brief-digest-bullets">
            {digestBullets.map((line, idx) => (
              <li key={idx}>
                <span className="brief-bullet-index mono">0{idx + 1}</span>
                <span>{line}</span>
              </li>
            ))}
          </ul>
        )}
      </SpotlightCard>

      {/* Single slim horizontal toolbar: category tabs + watchlist popover */}
      <div className="brief-toolbar">
        <div className="brief-cat-tabs" role="tablist" aria-label="Danh mục bản tin">
          {CATEGORY_TABS.map((cat) => {
            const active = categoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-sound="none"
                className={`brief-cat-tab ${active ? 'active' : ''}`}
                onClick={() => {
                  if (!active) playSound('nav');
                  setCategoryFilter(cat.id);
                }}
              >
                {active && <SlidingPill layoutId="brief-cat-pill" className="brief-cat-pill" />}
                <span style={{ position: 'relative', zIndex: 1 }}>{cat.label}</span>
              </button>
            );
          })}
        </div>

        <div ref={watchlistRef} className="brief-watchlist-wrap">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            data-testid="brief-watchlist-toggle"
            data-sound="none"
            aria-expanded={watchlistOpen}
            onClick={() => {
              playSound('tap');
              setWatchlistOpen((v) => !v);
            }}
          >
            <span>Quan tâm ({watchlist.length})</span>
            <ChevronDown size={14} style={{ transform: watchlistOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.16s ease' }} />
          </button>

          <AnimatePresence>
            {watchlistOpen && (
              <motion.div
                className="brief-watchlist-popover"
                data-testid="brief-watchlist-strip"
                role="dialog"
                aria-label="Chủ đề quan tâm"
                initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 4 }}
                transition={reduced ? { duration: 0.01 } : SPRINGS.snappy}
              >
                <div className="brief-watchlist-popover-title">Chủ đề ưu tiên</div>
                <div className="watchlist-strip">
                  {availableWatchlist.map((topic) => {
                    const active = watchlist.includes(topic.id);
                    return (
                      <button
                        key={topic.id}
                        type="button"
                        data-testid={`watchlist-chip-${topic.id}`}
                        data-sound="none"
                        className={`watchlist-chip ${active ? 'active' : ''}`}
                        aria-pressed={active}
                        onClick={() => handleToggleTopic(topic.id)}
                      >
                        {active && <Check size={12} aria-hidden="true" />}
                        <span>{topic.label}</span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Magazine-grade 2-col article cards */}
      {rankedArticles.length === 0 ? (
        <div className="card" style={{ padding: '24px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <span className="muted" style={{ fontSize: 13.5 }}>
            Chưa tải được bài viết RSS mới phù hợp bộ lọc. Bấm Cập nhật để lấy nguồn tin trực tiếp.
          </span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleResynthesize} disabled={synthesizing || loading}>
            <RefreshCw size={14} className={synthesizing ? 'spin' : ''} /> Cập nhật
          </button>
        </div>
      ) : (
      <StaggerGrid className="brief-grid" stagger={0.04} data-testid="morning-brief-grid">
        {rankedArticles.map((article, idx) => {
          const score = Number(edgeScores[article.id] || 0);
          const showScore = score > 0.5;
          return (
            <StaggerItem key={article.id}>
              <motion.article
                className="card brief-article-card"
                layout={!reduced}
                transition={SPRINGS.snappy}
              >
                <div className="brief-article-meta">
                  <div className="brief-article-source-line">
                    <span className="brief-meta-source">{article.source}</span>
                    <span aria-hidden="true">·</span>
                    <span className="brief-meta-sentiment">{article.sentiment}</span>
                  </div>
                  {showScore && (
                    <span className="muted mono brief-relevance-text">
                      {Math.round(score * 100)}% liên quan
                    </span>
                  )}
                </div>

                <h3 className="brief-article-title">{article.title}</h3>
                <p className="muted brief-article-takeaway">{article.takeaway}</p>

                <div className="brief-article-actions">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    data-testid={`brief-save-note-${idx}`}
                    data-sound="none"
                    onClick={() => handleSaveArticleNote(article)}
                  >
                    <BookmarkPlus size={14} /> Lưu ghi chú
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    data-testid={`brief-schedule-${idx}`}
                    data-sound="none"
                    onClick={() => handleScheduleRead(article)}
                  >
                    <CalendarPlus size={14} /> Đặt lịch
                  </button>
                  {article.url && (
                    <a
                      href={article.url}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-ghost btn-sm brief-ext-link"
                      aria-label={`Mở bài viết ${article.title}`}
                      title="Đọc bài gốc"
                    >
                      <ExternalLink size={14} />
                    </a>
                  )}
                </div>
              </motion.article>
            </StaggerItem>
          );
        })}
      </StaggerGrid>
      )}
    </div>
  );
}
