import React, { useEffect, useMemo, useState } from 'react';
import {
  Newspaper,
  Volume2,
  Square,
  Sparkles,
  BookmarkPlus,
  CalendarPlus,
  ExternalLink,
  RefreshCw,
  TrendingUp,
  Cpu,
  ShieldCheck,
  Loader2
} from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { api } from '../api';
import { useWorkspace } from '../context/WorkspaceContext';
import { edgeAiEngine } from '../services/edgeAiEngine';
import { useToast } from './ToastProvider';
import { useSound } from './SoundProvider';
import { SpotlightCard, StaggerGrid, StaggerItem, SPRINGS } from './MotionPrimitives';

const CATEGORY_FILTERS = ['Tất cả', 'Công nghệ & AI', 'Chứng khoán & Vĩ mô', 'Fintech & Thanh toán'];

const SENTIMENT_CLASS = {
  'Tích cực': 'pill-work',
  'Thận trọng': 'pill-invoice',
  'Trung lập': 'pill-info'
};

export default function MorningBriefView() {
  const workspace = useWorkspace();
  const { showSuccess, showError } = useToast();
  const { play: playSound } = useSound();
  const reduced = useReducedMotion();

  const brief = workspace?.morningBrief || null;
  const [loading, setLoading] = useState(!brief);
  const [synthesizing, setSynthesizing] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('Tất cả');
  const [speaking, setSpeaking] = useState(false);
  const [edgeScores, setEdgeScores] = useState({});
  const [rerankEngine, setRerankEngine] = useState('edge-local');

  useEffect(() => {
    let cancelled = false;
    async function bootBrief() {
      if (brief) {
        setLoading(false);
        return;
      }
      try {
        await workspace?.loadMorningBrief?.();
      } catch {
        // Error surfaced nicely in empty fallback state
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    bootBrief();
    return () => {
      cancelled = true;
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
      setRerankEngine(res?.engine || 'edge-local');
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

  function toggleAudioBrief() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      playSound('warning');
      showError('Trình duyệt hiện tại không hỗ trợ đọc giọng nói.');
      return;
    }
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      playSound('toggleOff');
      return;
    }

    const script = [
      'Chào buổi sáng cùng DanDan.',
      ...digestBullets,
      'Chúc bạn một ngày làm việc hiệu quả và an toàn tài chính.'
    ].join(' ');

    if (!script.trim()) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(script);
    utterance.lang = 'vi-VN';
    utterance.rate = 1.02;
    const voices = window.speechSynthesis.getVoices?.() || [];
    const viVoice = voices.find((v) => String(v.lang || '').toLowerCase().startsWith('vi'));
    if (viVoice) utterance.voice = viVoice;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    playSound('toggleOn');
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }

  async function handleToggleTopic(topicId) {
    const exists = watchlist.includes(topicId);
    const next = exists ? watchlist.filter((t) => t !== topicId) : [...watchlist, topicId];
    if (next.length === 0) {
      playSound('warning');
      showError('Cần giữ tối thiểu 1 chủ đề trong danh mục quan tâm.');
      return;
    }
    playSound(exists ? 'toggleOff' : 'toggleOn');
    await workspace?.updateWatchlist?.(next);
  }

  async function handleResynthesize() {
    if (synthesizing) return;
    setSynthesizing(true);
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
      showSuccess('Đã cập nhật tổng hợp bản tin sáng.');
    } catch (err) {
      playSound('warning');
      showError(err.message || 'Không thể tổng hợp lại bản tin.');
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <header className="page-header">
        <div>
          <h1 className="editorial-heading" style={{ fontSize: 'clamp(24px, 2.5vw, 30px)' }}>
            Bản tin sáng
          </h1>
          <p className="muted" style={{ fontSize: 13.5, marginTop: 4 }}>
            Tổng hợp Công nghệ · Chứng khoán · An toàn Fintech, xếp hạng trực tiếp bằng Edge Vector tại máy.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          data-testid="brief-refresh-btn"
          data-sound="none"
          onClick={handleResynthesize}
          disabled={synthesizing || loading}
        >
          {synthesizing ? <Loader2 size={14} className="spin" /> : <RefreshCw size={14} />}
          <span>{synthesizing ? 'Đang tổng hợp...' : 'Tổng hợp lại'}</span>
        </button>
      </header>

      {/* Hero Executive Audio Brief Card */}
      <SpotlightCard as="section" className="brief-hero-card" data-testid="morning-brief-hero">
        <div className="brief-hero-top">
          <div style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap' }}>
            <span className="pill pill-info" style={{ fontSize: 11.5 }}>
              <Sparkles size={12} /> DanDan Executive Digest
            </span>
            <span className="pill pill-work" style={{ fontSize: 11.5 }}>
              <Cpu size={12} /> {rerankEngine === 'edge-onnx' ? 'ONNX MiniLM Rerank' : 'Edge Vector Rerank'}
            </span>
          </div>

          <button
            type="button"
            className={`btn ${speaking ? 'btn-primary' : 'btn-secondary'} btn-sm`}
            data-testid="brief-audio-toggle"
            data-sound="none"
            onClick={toggleAudioBrief}
            aria-pressed={speaking}
          >
            {speaking ? <Square size={14} /> : <Volume2 size={14} />}
            <span>{speaking ? 'Dừng đọc' : 'Nghe bản tin sáng'}</span>
            {speaking && !reduced && (
              <span className="audio-eq-bars" aria-hidden="true">
                <span />
                <span />
                <span />
                <span />
              </span>
            )}
          </button>
        </div>

        {loading ? (
          <div className="muted" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 0' }}>
            <Loader2 size={15} className="spin" /> Đang tải bản tin thị trường &amp; công nghệ...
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

      {/* Watchlist & Market Pulse Strip */}
      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 14 }}>
            <TrendingUp size={16} style={{ color: 'var(--primary-ink)' }} />
            <span>Danh mục quan tâm (Watchlist)</span>
          </div>
          <span className="muted" style={{ fontSize: 12 }}>
            Chạm để ưu tiên bài viết phù hợp ngay lập tức tại máy (0ms)
          </span>
        </div>

        <div className="watchlist-strip" data-testid="brief-watchlist-strip">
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
                <span>{topic.label}</span>
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', borderTop: '1px solid var(--divider)', paddingTop: 10 }}>
          {CATEGORY_FILTERS.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`btn btn-sm ${categoryFilter === cat ? 'btn-primary' : 'btn-ghost'}`}
              data-sound="none"
              onClick={() => {
                playSound('nav');
                setCategoryFilter(cat);
              }}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      {/* Editorial News Bento Grid */}
      <StaggerGrid className="brief-grid" stagger={0.04} data-testid="morning-brief-grid">
        {rankedArticles.map((article, idx) => {
          const score = Number(edgeScores[article.id] || 0);
          const isWatchlistMatch = score >= 0.24 || idx < 2;
          return (
            <StaggerItem key={article.id}>
              <motion.article
                className="card brief-article-card"
                layout={!reduced}
                transition={SPRINGS.snappy}
              >
                <div className="brief-article-meta">
                  <span className="pill pill-info" style={{ fontSize: 11 }}>{article.source}</span>
                  <span className={`pill ${SENTIMENT_CLASS[article.sentiment] || 'pill-info'}`} style={{ fontSize: 11 }}>
                    {article.sentiment}
                  </span>
                  {isWatchlistMatch && (
                    <span className="pill pill-work" style={{ fontSize: 11 }}>
                      <ShieldCheck size={11} /> Khớp danh mục quan tâm
                    </span>
                  )}
                </div>

                <h3 className="brief-article-title">{article.title}</h3>
                <p className="muted" style={{ fontSize: 13, lineHeight: 1.5 }}>{article.takeaway}</p>

                <div className="brief-ticker-row">
                  {(article.tickers || []).map((tk) => (
                    <span key={tk} className="tag mono">{tk}</span>
                  ))}
                  {score > 0.12 && (
                    <span className="muted mono" style={{ fontSize: 11, marginLeft: 'auto' }}>
                      {Math.round(score * 100)}% phù hợp
                    </span>
                  )}
                </div>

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
                    <CalendarPlus size={14} /> Đặt lịch đọc
                  </button>
                  {article.url && (
                    <a
                      href={article.url}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-ghost btn-sm"
                      aria-label={`Đọc bài ${article.title}`}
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
    </div>
  );
}
