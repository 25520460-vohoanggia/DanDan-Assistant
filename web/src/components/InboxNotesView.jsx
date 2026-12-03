import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useSpring, useReducedMotion } from 'framer-motion';
import {
  StickyNote,
  Mail,
  Pin,
  CheckCircle2,
  Circle,
  Trash2,
  Plus,
  Search,
  ArrowRight,
  Layers,
  LayoutGrid,
  X,
  Loader2
} from 'lucide-react';
import { api } from '../api';
import { useWorkspace } from '../context/WorkspaceContext';
import { getNoteCategoryLabel } from '../utils/labels';
import { edgeAiEngine } from '../services/edgeAiEngine';
import { useToast } from './ToastProvider';
import { useSound } from './SoundProvider';
import EmailTriageSection from './EmailTriageSection';
import { DanDanMark, EmptyStateCard, SlidingPill, SpotlightCard, SpringButton, SPRINGS } from './MotionPrimitives';

const NOTE_FILTER_CATEGORIES = [
  { id: 'all', label: 'Tất cả' },
  { id: 'work', label: 'Công việc' },
  { id: 'deadline', label: 'Hạn chót' },
  { id: 'personal', label: 'Cá nhân' },
  { id: 'finance', label: 'Tài chính' },
  { id: 'meeting', label: 'Cuộc họp' },
  { id: 'todo', label: 'Việc cần làm' },
  { id: 'reference', label: 'Lưu trữ' }
];

export default function InboxNotesView({ notes: propNotes, initialSubTab = 'notes' }) {
  const workspace = useWorkspace();
  const notes = workspace?.notes ?? propNotes ?? [];
  const { showSuccess, showError } = useToast();
  const { play: playSound } = useSound();
  const reduced = useReducedMotion();
  const [subTab, setSubTab] = useState(initialSubTab === 'email' ? 'email' : 'notes');

  useEffect(() => {
    if (initialSubTab === 'email' || initialSubTab === 'notes') {
      setSubTab(initialSubTab);
    }
  }, [initialSubTab]);
  const [viewMode, setViewMode] = useState('deck'); // 'deck' | 'grid'
  const [deckIndex, setDeckIndex] = useState(0);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [searchText, setSearchText] = useState('');

  const rawRotX = useMotionValue(0);
  const rawRotY = useMotionValue(0);
  const tiltX = useSpring(rawRotX, { stiffness: 260, damping: 24 });
  const tiltY = useSpring(rawRotY, { stiffness: 260, damping: 24 });

  function handleDeckPointerMove(e) {
    if (reduced) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = ((e.clientX - rect.left) / rect.width) - 0.5;
    const py = ((e.clientY - rect.top) / rect.height) - 0.5;
    rawRotX.set(-py * 5.5);
    rawRotY.set(px * 6.5);
  }

  function handleDeckPointerLeave() {
    rawRotX.set(0);
    rawRotY.set(0);
  }

  const [newModalOpen, setNewModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newCategory, setNewCategory] = useState('work');
  const [newPinned, setNewPinned] = useState(true);

  const [askQuestion, setAskQuestion] = useState('');
  const [askingAi, setAskingAi] = useState(false);
  const [askAnswer, setAskAnswer] = useState(null);
  const [askError, setAskError] = useState('');
  const [edgeRagResult, setEdgeRagResult] = useState(null);

  const filteredNotes = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return notes.filter((n) => {
      if (categoryFilter !== 'all' && n.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        String(n.title || '').toLowerCase().includes(q) ||
        String(n.content || '').toLowerCase().includes(q)
      );
    });
  }, [notes, categoryFilter, searchText]);

  const frontNote =
    filteredNotes.length > 0 ? filteredNotes[deckIndex % filteredNotes.length] : null;

  function handleCreateNote(e) {
    e.preventDefault();
    const cleanTitle = newTitle.trim();
    if (!cleanTitle) return;
    workspace?.createNote({
      title: cleanTitle,
      content: newContent.trim(),
      category: newCategory,
      isPinned: newPinned
    });
    setNewTitle('');
    setNewContent('');
    setNewModalOpen(false);
    playSound('success');
    showSuccess('Đã lưu ghi chú.');
  }

  function handleTogglePin(note) {
    playSound(note.isPinned ? 'toggleOff' : 'toggleOn');
    workspace?.toggleNotePin(note);
  }

  function handleToggleDone(note) {
    playSound(note.isDone ? 'toggleOff' : 'toggleOn');
    workspace?.toggleNoteDone(note);
  }

  function handleDeleteNote(note) {
    playSound('delete');
    showSuccess('Đã xóa ghi chú.');
    workspace?.deleteNote(note);
  }

  async function askNotesQuery() {
    const cleanQ = askQuestion.trim();
    if (askingAi || !cleanQ) return;
    setAskingAi(true);
    setAskError('');
    playSound('send');

    // Run Local Vector RAG immediately (<15ms on-device) before Cloud request
    let localRag = null;
    try {
      const items = notes.map((n) => ({
        id: n.id,
        text: `${n.title || ''}. ${n.content || ''}`,
        meta: { title: n.title, content: n.content, category: n.category }
      }));
      if (items.length > 0) {
        await edgeAiEngine.indexCollection('notes', items);
      }
      localRag = await edgeAiEngine.semanticSearch(cleanQ, 'notes', 3);
      if (localRag?.matches?.length > 0) {
        setEdgeRagResult(localRag);
      } else {
        setEdgeRagResult(null);
      }
    } catch {
      setEdgeRagResult(null);
    }

    try {
      const res = await api.askNotes(cleanQ);
      setAskAnswer(res);
      playSound(res?.blocked ? 'warning' : 'nav');
    } catch (err) {
      if (localRag?.matches?.length > 0 && localRag.matches[0].score > 0.15) {
        const top = localRag.matches[0];
        setAskAnswer({
          answer: `Tìm thấy tại máy từ ghi chú "${top.meta?.title}": ${top.meta?.content || ''}`,
          matchedNoteIds: localRag.matches.filter((m) => m.score >= 0.25).map((m) => m.id),
          blocked: false
        });
        playSound('nav');
      } else {
        playSound('warning');
        const msg = err.message || 'Không thể hỏi từ ghi chú.';
        setAskError(msg);
        showError(msg);
      }
    } finally {
      setAskingAi(false);
    }
  }

  async function handleAskNotes(e) {
    e.preventDefault();
    await askNotesQuery();
  }

  const matchedIds = new Set([
    ...(askAnswer?.matchedNoteIds || []),
    ...((edgeRagResult?.matches || []).filter((m) => m.score >= 0.32).map((m) => m.id))
  ]);
  const activeEmailCount = useMemo(
    () => (workspace?.emails || []).filter((e) => !e.isArchived).length,
    [workspace?.emails]
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <header className="page-header">
        <h1 className="editorial-heading" style={{ fontSize: 'clamp(24px, 2.5vw, 30px)' }}>
          Hộp thư &amp; Ghi chú
        </h1>

        <div className="segmented" role="tablist" aria-label="Ghi chú và hộp thư">
          <button
            type="button"
            role="tab"
            data-testid="inbox-tab-notes"
            aria-selected={subTab === 'notes'}
            data-sound="none"
            className={`segmented-btn ${subTab === 'notes' ? 'active' : ''}`}
            onClick={() => {
              if (subTab !== 'notes') playSound('nav');
              setSubTab('notes');
            }}
          >
            {subTab === 'notes' && <SlidingPill layoutId="inbox-tab-pill" className="segmented-active-pill" />}
            <StickyNote size={15} />
            <span>Ghi chú ({notes.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            data-testid="inbox-tab-email"
            aria-selected={subTab === 'email'}
            data-sound="none"
            className={`segmented-btn ${subTab === 'email' ? 'active' : ''}`}
            onClick={() => {
              if (subTab !== 'email') playSound('nav');
              setSubTab('email');
            }}
          >
            {subTab === 'email' && <SlidingPill layoutId="inbox-tab-pill" className="segmented-active-pill" />}
            <Mail size={15} />
            <span>{activeEmailCount > 0 ? `Hộp thư (${activeEmailCount})` : 'Hộp thư'}</span>
          </button>
        </div>
      </header>

      {subTab === 'notes' ? (
        <motion.div
          key="inbox-notes-pane"
          initial={reduced ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
          transition={{ duration: reduced ? 0.01 : 0.18 }}
          style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
        >
          <form onSubmit={handleAskNotes} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, fontSize: 13.5 }} data-testid="notes-ask-heading">
              <DanDanMark size={14} />
              <span>Hỏi DanDan từ ghi chú của bạn</span>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <input
                type="text"
                className="input"
                data-testid="notes-ask-input"
                aria-label="Câu hỏi tìm trong ghi chú"
                value={askQuestion}
                onChange={(e) => setAskQuestion(e.target.value)}
                placeholder="Hỏi về nội dung trong kho ghi chú cá nhân..."
                style={{ flex: 1, minWidth: 210 }}
              />
              <button
                type="submit"
                className="btn btn-primary"
                data-testid="notes-ask-submit"
                data-sound="none"
                disabled={askingAi || !askQuestion.trim()}
              >
                {askingAi ? <Loader2 size={15} className="spin" /> : <DanDanMark size={15} />}
                Hỏi DanDan
              </button>
            </div>

            {edgeRagResult?.matches?.length > 0 && (
              <div className="edge-rag-results" data-testid="notes-edge-rag-results">
                <div className="edge-rag-header">
                  <Search size={13} />
                  <span>
                    Tìm thấy trong ghi chú · {edgeRagResult.elapsedMs}ms
                  </span>
                </div>
                <div className="edge-rag-list">
                  {edgeRagResult.matches.map((m) => (
                    <div key={m.id} className="edge-rag-item">
                      <span style={{ fontWeight: 600 }}>{m.meta?.title || `Ghi chú #${m.id}`}</span>
                      <span className="muted mono" style={{ fontSize: 11.5 }}>
                        {Math.round(m.score * 100)}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {askError && (
              <div
                className="alert alert-danger"
                role="alert"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}
              >
                <span>{askError}</span>
                <button type="button" className="btn btn-secondary btn-sm" onClick={askNotesQuery} disabled={askingAi}>
                  Thử lại
                </button>
              </div>
            )}

            {askAnswer && (
              <div
                className={`alert ${askAnswer.blocked ? 'alert-danger' : 'alert-success'}`}
                data-testid="notes-ask-answer"
                role="status"
              >
                <span>{askAnswer.answer}</span>
              </div>
            )}
          </form>

          {/* Controls + Filter Pills */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {NOTE_FILTER_CATEGORIES.map((c) => {
                const isCatActive = categoryFilter === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={`btn btn-sm ${isCatActive ? 'btn-primary' : 'btn-ghost'}`}
                    style={{ position: 'relative', overflow: 'hidden', background: isCatActive ? 'transparent' : undefined }}
                    onClick={() => {
                      setCategoryFilter(c.id);
                      setDeckIndex(0);
                    }}
                  >
                    {isCatActive && (
                      <SlidingPill
                        layoutId="notes-cat-pill"
                        style={{
                          position: 'absolute',
                          inset: 0,
                          borderRadius: 'var(--radius-pill)',
                          background: 'var(--obsidian-pill)',
                          zIndex: 0
                        }}
                      />
                    )}
                    <span style={{ position: 'relative', zIndex: 1 }}>{c.label}</span>
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ position: 'relative', minWidth: 165 }}>
                <Search size={14} style={{ position: 'absolute', left: 12, top: 14, color: 'var(--muted)' }} />
                <input
                  type="search"
                  className="input"
                  aria-label="Tìm kiếm ghi chú"
                  value={searchText}
                  onChange={(e) => {
                    setSearchText(e.target.value);
                    setDeckIndex(0);
                  }}
                  placeholder="Lọc..."
                  style={{ paddingLeft: 34 }}
                />
              </div>

              <div className="segmented">
                <button
                  type="button"
                  data-sound="none"
                  className={`segmented-btn ${viewMode === 'deck' ? 'active' : ''}`}
                  onClick={() => {
                    if (viewMode !== 'deck') playSound('nav');
                    setViewMode('deck');
                  }}
                  aria-label="Xem dạng xếp chồng"
                >
                  {viewMode === 'deck' && <SlidingPill layoutId="notes-view-pill" className="segmented-active-pill" />}
                  <Layers size={14} /> <span>Xếp chồng</span>
                </button>
                <button
                  type="button"
                  data-sound="none"
                  className={`segmented-btn ${viewMode === 'grid' ? 'active' : ''}`}
                  onClick={() => {
                    if (viewMode !== 'grid') playSound('nav');
                    setViewMode('grid');
                  }}
                  aria-label="Xem dạng lưới"
                >
                  {viewMode === 'grid' && <SlidingPill layoutId="notes-view-pill" className="segmented-active-pill" />}
                  <LayoutGrid size={14} /> <span>Lưới</span>
                </button>
              </div>
            </div>
          </div>

          {/* Layered Stacked Cards Deck (Pillar 4) */}
          {viewMode === 'deck' && frontNote && (
            <section
              className="notes-deck-stage"
              data-testid="notes-stacked-deck"
              style={{ perspective: 900 }}
              onPointerMove={handleDeckPointerMove}
              onPointerLeave={handleDeckPointerLeave}
            >
              {filteredNotes.length > 2 && <div className="deck-card deck-card-back-2" aria-hidden="true" />}
              {filteredNotes.length > 1 && <div className="deck-card deck-card-back-1" aria-hidden="true" />}
              <AnimatePresence mode="popLayout">
                <motion.article
                  key={frontNote.id}
                  className="deck-card deck-card-front"
                  initial={reduced ? false : { opacity: 0, y: 16, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, x: -24, scale: 0.94 }}
                  transition={SPRINGS.fluid}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                    rotateX: reduced ? 0 : tiltX,
                    rotateY: reduced ? 0 : tiltY,
                    transformStyle: 'preserve-3d'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span className="pill pill-info">{getNoteCategoryLabel(frontNote.category)}</span>
                    <span className="mono muted" style={{ fontSize: 12 }}>
                      {(deckIndex % filteredNotes.length) + 1}/{filteredNotes.length}
                    </span>
                  </div>

                  <h2 className="editorial-heading" style={{ fontSize: 21 }}>{frontNote.title}</h2>
                  <p className="muted" style={{ fontSize: 14, lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>
                    {frontNote.content}
                  </p>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, paddingTop: 6, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <SpringButton
                        className={`btn btn-sm ${frontNote.isPinned ? 'btn-primary' : 'btn-ghost'}`}
                        data-sound="none"
                        onClick={() => handleTogglePin(frontNote)}
                        aria-label={`Ghim ${frontNote.title}`}
                      >
                        <Pin size={14} />
                      </SpringButton>
                      <SpringButton
                        className="btn btn-ghost btn-sm"
                        data-sound="none"
                        onClick={() => handleToggleDone(frontNote)}
                      >
                        {frontNote.isDone ? <CheckCircle2 size={14} style={{ color: 'var(--success)' }} /> : <Circle size={14} />}
                        {frontNote.isDone ? 'Đã xong' : 'Xong'}
                      </SpringButton>
                    </div>

                    {filteredNotes.length > 1 && (
                      <SpringButton
                        className="btn btn-primary btn-sm"
                        data-testid="cycle-note-deck-btn"
                        onClick={() => setDeckIndex((prev) => (prev + 1) % filteredNotes.length)}
                      >
                        Tiếp theo <ArrowRight size={14} />
                      </SpringButton>
                    )}
                  </div>
                </motion.article>
              </AnimatePresence>
            </section>
          )}

          {/* Clean 2-Column Note List (shown in grid mode or when deck is empty) */}
          {(viewMode === 'grid' || filteredNotes.length === 0) && (filteredNotes.length === 0 ? (
            <div className="card">
              <EmptyStateCard
                icon={StickyNote}
                title="Chưa có ghi chú phù hợp."
                actionLabel="+ Ghi chú mới"
                onAction={() => setNewModalOpen(true)}
              />
            </div>
          ) : (
            <section className="grid-2">
              {filteredNotes.map((note) => {
                const isMatched = matchedIds.has(note.id);
                return (
                  <SpotlightCard
                    key={note._clientKey || note.id}
                    initial={reduced ? false : { opacity: 0.94, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ ...SPRINGS.snappy }}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 10,
                      borderColor: isMatched ? 'var(--success-fill)' : undefined
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, minWidth: 0 }}>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          data-sound="none"
                          onClick={() => handleToggleDone(note)}
                          aria-label={`Hoàn thành ${note.title}`}
                          style={{ minWidth: 38, padding: 0, borderColor: 'transparent', background: 'transparent' }}
                        >
                          {note.isDone ? <CheckCircle2 size={18} style={{ color: 'var(--success-fill)' }} /> : <Circle size={18} />}
                        </button>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 700, fontSize: 15, textDecoration: note.isDone ? 'line-through' : 'none', opacity: note.isDone ? 0.6 : 1 }}>
                            {note.title}
                          </div>
                          <div className="muted" style={{ fontSize: 13, marginTop: 3, whiteSpace: 'pre-wrap' }}>
                            {note.content}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                        <button
                          type="button"
                          className={`btn btn-sm ${note.isPinned ? 'btn-primary' : 'btn-ghost'}`}
                          data-sound="none"
                          onClick={() => handleTogglePin(note)}
                          aria-label={`Ghim ${note.title}`}
                          style={{ minWidth: 38, padding: 0 }}
                        >
                          <Pin size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          data-sound="none"
                          onClick={() => handleDeleteNote(note)}
                          aria-label={`Xóa ${note.title}`}
                          style={{ minWidth: 38, padding: 0 }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <span className="pill pill-neutral">{getNoteCategoryLabel(note.category)}</span>
                      {isMatched && <span className="pill pill-personal">Khớp câu hỏi</span>}
                    </div>
                  </SpotlightCard>
                );
              })}
            </section>
          ))}

          {/* Floating Solid Obsidian Pill CTA (shown only when notes exist so empty state keeps a single button) */}
          {filteredNotes.length > 0 && (
            <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 6 }}>
              <SpringButton
                className="btn btn-primary"
                data-testid="open-new-note-modal"
                onClick={() => setNewModalOpen(true)}
                style={{ minHeight: 48, padding: '0 24px', fontSize: 14.5 }}
              >
                <Plus size={16} /> Ghi chú mới <ArrowRight size={15} />
              </SpringButton>
            </div>
          )}
        </motion.div>
      ) : (
        <motion.div
          key="inbox-email-pane"
          initial={reduced ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduced ? 0.01 : 0.18 }}
        >
          <EmailTriageSection />
        </motion.div>
      )}

      {/* Clean New Note Modal */}
      <AnimatePresence>
      {newModalOpen && (
        <motion.div
          key="new-note-modal-backdrop"
          className="modal-center-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Ghi chú mới"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0.01 : 0.18 }}
        >
          <button
            type="button"
            className="modal-backdrop-btn"
            aria-label="Đóng hộp thoại ghi chú mới"
            onClick={() => setNewModalOpen(false)}
          />
          <motion.form
            className="modal-card"
            onSubmit={handleCreateNote}
            initial={reduced ? false : { opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 10 }}
            transition={SPRINGS.fluid}
            style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', gap: 14 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 className="editorial-heading" style={{ fontSize: 20 }}>Ghi chú mới</h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setNewModalOpen(false)}
                aria-label="Đóng"
                style={{ minWidth: 40, padding: 0 }}
              >
                <X size={16} />
              </button>
            </div>

            <label className="field">
              <span className="field-label">Tiêu đề</span>
              <input
                type="text"
                className="input"
                required
                autoFocus
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Tiêu đề ngắn..."
              />
            </label>

            <label className="field">
              <span className="field-label">Nội dung</span>
              <textarea
                className="textarea"
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                placeholder="Chi tiết cần ghi nhớ..."
              />
            </label>

            <div className="grid-2" style={{ gap: 10, alignItems: 'center' }}>
              <label className="field">
                <span className="field-label">Phân loại</span>
                <select className="select" value={newCategory} onChange={(e) => setNewCategory(e.target.value)}>
                  {NOTE_FILTER_CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer', paddingTop: 20 }}>
                <input
                  type="checkbox"
                  checked={newPinned}
                  onChange={(e) => setNewPinned(e.target.checked)}
                  style={{ width: 17, height: 17 }}
                />
                <span style={{ fontSize: 13.5, fontWeight: 600 }}>Ghim</span>
              </label>
            </div>

            <SpringButton type="submit" className="btn btn-primary" disabled={!newTitle.trim()}>
              <Plus size={15} />
              Lưu ghi chú
            </SpringButton>
          </motion.form>
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  );
}
