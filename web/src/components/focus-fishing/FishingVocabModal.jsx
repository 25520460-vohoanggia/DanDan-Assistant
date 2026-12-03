import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BookText,
  CheckCircle2,
  ChevronDown,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Volume2,
  X
} from 'lucide-react';
import { speakVocabularyWord } from '../../hooks/useFishingVocab';
import { useToast } from '../ToastProvider';

const TOPIC_SUGGESTIONS = [
  'Văn phòng & Công việc',
  'Hợp đồng & Đàm phán',
  'Tài chính & Ngân hàng',
  'Nhân sự & Tuyển dụng',
  'Mua sắm & Vận chuyển',
  'Từ vựng mở rộng'
];

export default function FishingVocabModal({
  open,
  onClose,
  vocabList = [],
  resolvingWord = false,
  onAddWord,
  onRemoveWord,
  onResetDefault
}) {
  const { showSuccess, showInfo, showError } = useToast();
  const [search, setSearch] = useState('');
  const [topicFilter, setTopicFilter] = useState('all');
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [word, setWord] = useState('');
  const [pos, setPos] = useState('');
  const [phonetic, setPhonetic] = useState('');
  const [topic, setTopic] = useState('');
  const [meaning, setMeaning] = useState('');
  const [example, setExample] = useState('');

  const [feedback, setFeedback] = useState(null); // { type: 'error' | 'warning' | 'success', text: string }

  useEffect(() => {
    if (!open) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose?.();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const topics = useMemo(() => {
    const set = new Set(vocabList.map((item) => item.topic || 'Từ vựng mở rộng'));
    return ['all', ...Array.from(set)];
  }, [vocabList]);

  const filteredWords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vocabList.filter((item) => {
      if (topicFilter !== 'all' && item.topic !== topicFilter) return false;
      if (!q) return true;
      return (
        item.word.toLowerCase().includes(q) ||
        item.meaning.toLowerCase().includes(q) ||
        (item.topic || '').toLowerCase().includes(q) ||
        (item.example || '').toLowerCase().includes(q)
      );
    });
  }, [search, topicFilter, vocabList]);

  if (!open) return null;

  async function handleAddSubmit(e) {
    e.preventDefault();
    if (resolvingWord) return;
    setFeedback(null);

    const res = await onAddWord?.({
      word,
      pos,
      phonetic,
      topic,
      meaning,
      example
    });

    if (!res?.ok) {
      const msg = res?.error || 'Không thể thêm từ vựng.';
      setFeedback({ type: 'error', text: msg });
      showError(msg);
      return;
    }

    setWord('');
    setPos('');
    setPhonetic('');
    setTopic('');
    setMeaning('');
    setExample('');

    if (res.wasMisspelled) {
      const msg = res.duplicate
        ? res.notice
        : `${res.notice} Đã tự động bổ sung đầy đủ phiên âm, nghĩa & ví dụ.`;
      setFeedback({ type: 'warning', text: msg });
      showInfo(msg);
    } else if (res.duplicate) {
      setFeedback({ type: 'warning', text: res.notice });
      showInfo(res.notice);
    } else {
      const msg = `Đã thêm "${res.entry.word}" (${res.entry.meaning}) và tự động bổ sung đầy đủ thông tin.`;
      setFeedback({ type: 'success', text: msg });
      showSuccess(msg);
    }
  }

  return (
    <div className="modal-center-overlay" role="dialog" aria-modal="true" aria-label="Kho từ vựng Focus Fishing">
      <button
        type="button"
        className="modal-backdrop-btn"
        aria-label="Đóng"
        onClick={onClose}
      />
      <div className="modal-card ff-modal-xl" data-testid="fishing-vocab-modal">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 14, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <BookText size={19} style={{ color: 'var(--primary-ink)' }} />
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>Kho từ vựng treo máy</h2>
              <div className="muted" style={{ fontSize: 12 }}>
                Chỉ cần nhập từ tiếng Anh — API tự kiểm tra chính tả và bổ sung đầy đủ phiên âm, nghĩa, ví dụ
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="pill pill-info" style={{ fontFamily: 'var(--font-mono)' }} data-testid="ff-vocab-count">
              {vocabList.length} từ
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              data-testid="ff-vocab-reset-btn"
              onClick={() => {
                onResetDefault?.();
                setFeedback({ type: 'success', text: 'Đã khôi phục danh sách 100 từ mặc định.' });
              }}
              title="Khôi phục danh sách 100 từ mặc định"
            >
              <RotateCcw size={13} />
              <span>Mặc định (100)</span>
            </button>
            <button type="button" className="circle-icon-btn" onClick={onClose} aria-label="Đóng">
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Add Word Form (1-step English word input + auto spellcheck/enrich) */}
        <form className="card-elevated ff-vocab-form" onSubmit={handleAddSubmit} data-testid="ff-vocab-add-form">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 13, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Sparkles size={14} style={{ color: 'var(--primary-ink)' }} />
              Thêm từ vựng mới
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ minHeight: 28, padding: '0 8px', fontSize: 12 }}
              onClick={() => setShowAdvanced((prev) => !prev)}
            >
              <span>{showAdvanced ? 'Ẩn tùy chỉnh' : 'Tùy chỉnh thêm (không bắt buộc)'}</span>
              <ChevronDown
                size={13}
                style={{
                  transform: showAdvanced ? 'rotate(180deg)' : 'rotate(0deg)',
                  transition: 'transform 0.16s ease'
                }}
              />
            </button>
          </div>

          {feedback && (
            <div
              className={`alert ${
                feedback.type === 'error'
                  ? 'alert-danger'
                  : feedback.type === 'warning'
                    ? 'alert-warning'
                    : 'alert-success'
              }`}
              role="status"
              data-testid="ff-vocab-feedback"
            >
              {feedback.type === 'error' ? (
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              ) : feedback.type === 'warning' ? (
                <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              ) : (
                <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              )}
              <span style={{ fontSize: 12.5 }}>{feedback.text}</span>
            </div>
          )}

          <div className="ff-vocab-quick-row">
            <input
              type="text"
              className="input"
              data-testid="ff-vocab-word-input"
              aria-label="Từ vựng tiếng Anh"
              placeholder="Nhập từ tiếng Anh (vd: environment, achivement...)"
              value={word}
              onChange={(e) => setWord(e.target.value)}
              disabled={resolvingWord}
              required
            />
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              data-testid="ff-vocab-add-submit"
              disabled={resolvingWord || !word.trim()}
              style={{ minHeight: 42, padding: '0 16px' }}
            >
              {resolvingWord ? <Loader2 size={14} className="spin" /> : <Plus size={14} />}
              <span>{resolvingWord ? 'Đang kiểm tra...' : 'Thêm từ'}</span>
            </button>
          </div>

          {showAdvanced && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 4 }}>
              <div className="ff-vocab-form-grid">
                <input
                  type="text"
                  className="input"
                  aria-label="Từ loại"
                  placeholder="Từ loại (API tự điền)"
                  value={pos}
                  onChange={(e) => setPos(e.target.value)}
                  disabled={resolvingWord}
                />
                <input
                  type="text"
                  className="input"
                  aria-label="Phiên âm IPA"
                  placeholder="Phiên âm (API tự điền)"
                  value={phonetic}
                  onChange={(e) => setPhonetic(e.target.value)}
                  disabled={resolvingWord}
                />
                <input
                  type="text"
                  className="input"
                  list="ff-vocab-topic-options"
                  aria-label="Chủ đề từ vựng"
                  placeholder="Chủ đề (API tự điền)"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  disabled={resolvingWord}
                />
                <input
                  type="text"
                  className="input"
                  data-testid="ff-vocab-meaning-input"
                  aria-label="Nghĩa tiếng Việt"
                  placeholder="Nghĩa tiếng Việt (API tự điền)"
                  value={meaning}
                  onChange={(e) => setMeaning(e.target.value)}
                  disabled={resolvingWord}
                />
                <datalist id="ff-vocab-topic-options">
                  {TOPIC_SUGGESTIONS.map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
              </div>
              <input
                type="text"
                className="input"
                aria-label="Ví dụ minh họa"
                placeholder="Ví dụ minh họa (để trống để API tự bổ sung)"
                value={example}
                onChange={(e) => setExample(e.target.value)}
                disabled={resolvingWord}
              />
            </div>
          )}
        </form>

        {/* Search & Topic Filters */}
        <div className="ff-vocab-toolbar">
          <div className="ff-vocab-search-wrap">
            <Search size={14} className="ff-vocab-search-icon" aria-hidden="true" />
            <input
              type="text"
              className="input ff-vocab-search-input"
              aria-label="Tìm từ tiếng Anh hoặc nghĩa tiếng Việt"
              placeholder="Tìm từ tiếng Anh, nghĩa tiếng Việt..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="ff-shop-tabs" style={{ marginBottom: 0 }}>
            {topics.map((t) => (
              <button
                key={t}
                type="button"
                className={`btn btn-sm ${topicFilter === t ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setTopicFilter(t)}
              >
                {t === 'all' ? 'Tất cả' : t}
              </button>
            ))}
          </div>
        </div>

        {/* Vocabulary Cards */}
        {filteredWords.length === 0 ? (
          <div className="empty-state-box" style={{ padding: '24px 16px' }}>
            <span style={{ fontWeight: 600, fontSize: 13.5 }}>Không có từ vựng phù hợp</span>
            <span className="muted" style={{ fontSize: 12.5 }}>
              Hãy nhập từ tiếng Anh ở ô phía trên hoặc bấm “Mặc định (100)” để khôi phục.
            </span>
          </div>
        ) : (
          <div className="ff-vocab-list" data-testid="ff-vocab-list">
            {filteredWords.map((item) => (
              <div key={item.id} className="card-elevated ff-vocab-item">
                <div className="ff-vocab-item-head">
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 7, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: 15 }}>{item.word}</strong>
                      {item.pos && (
                        <span className="muted" style={{ fontSize: 12, fontStyle: 'italic' }}>
                          ({item.pos})
                        </span>
                      )}
                      {item.phonetic && (
                        <span className="muted" style={{ fontSize: 12, fontFamily: 'var(--font-mono)' }}>
                          {item.phonetic}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--primary-ink)', marginTop: 2 }}>
                      {item.meaning}
                    </div>
                    {item.example && (
                      <div className="muted" style={{ fontSize: 12, marginTop: 4, lineHeight: 1.45 }}>
                        “{item.example}”
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                    <span className="pill pill-neutral" style={{ fontSize: 11 }}>
                      {item.topic}
                    </span>
                    <button
                      type="button"
                      className="circle-icon-btn"
                      onClick={() => speakVocabularyWord(item.word)}
                      title={`Nghe phát âm "${item.word}"`}
                      aria-label={`Phát âm ${item.word}`}
                    >
                      <Volume2 size={14} />
                    </button>
                    <button
                      type="button"
                      className="circle-icon-btn ff-vocab-delete-btn"
                      data-testid={`ff-vocab-remove-${item.id}`}
                      onClick={() => onRemoveWord?.(item.id)}
                      title={`Xóa "${item.word}" khỏi danh sách`}
                      aria-label={`Xóa ${item.word}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
