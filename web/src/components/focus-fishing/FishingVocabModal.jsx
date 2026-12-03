import React, { useEffect, useMemo, useState } from 'react';
import { BookText, Plus, RotateCcw, Search, Trash2, Volume2, X } from 'lucide-react';

const TOPIC_SUGGESTIONS = [
  'Văn phòng & Công việc',
  'Hợp đồng & Đàm phán',
  'Tài chính & Ngân hàng',
  'Nhân sự & Tuyển dụng',
  'Mua sắm & Vận chuyển',
  'Tùy chỉnh'
];

export function speakVocabularyWord(word) {
  if (typeof window === 'undefined' || !window.speechSynthesis || !word) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(word);
    utter.lang = 'en-US';
    utter.rate = 0.92;
    window.speechSynthesis.speak(utter);
  } catch {
    // Ignore speech synthesis errors
  }
}

export default function FishingVocabModal({
  open,
  onClose,
  vocabList = [],
  onAddWord,
  onRemoveWord,
  onResetDefault
}) {
  const [search, setSearch] = useState('');
  const [topicFilter, setTopicFilter] = useState('all');
  const [word, setWord] = useState('');
  const [pos, setPos] = useState('n');
  const [phonetic, setPhonetic] = useState('');
  const [topic, setTopic] = useState('Tùy chỉnh');
  const [meaning, setMeaning] = useState('');
  const [example, setExample] = useState('');
  const [formError, setFormError] = useState('');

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
    const set = new Set(vocabList.map((item) => item.topic || 'Tùy chỉnh'));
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

  function handleAddSubmit(e) {
    e.preventDefault();
    setFormError('');
    const res = onAddWord?.({
      word,
      pos,
      phonetic,
      topic,
      meaning,
      example
    });
    if (res && !res.ok) {
      setFormError(res.error || 'Không thể thêm từ vựng.');
      return;
    }
    setWord('');
    setPhonetic('');
    setMeaning('');
    setExample('');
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
                Khi bật Toàn màn hình, mỗi 45 giây sẽ tự đổi 1 từ ngẫu nhiên trong danh sách này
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
              onClick={onResetDefault}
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

        {/* Add Word Form */}
        <form className="card-elevated ff-vocab-form" onSubmit={handleAddSubmit} data-testid="ff-vocab-add-form">
          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>Thêm từ vựng mới</div>

          {formError && (
            <div className="alert alert-danger" role="alert" style={{ marginBottom: 10 }}>
              <span>{formError}</span>
            </div>
          )}

          <div className="ff-vocab-form-grid">
            <input
              type="text"
              className="input"
              data-testid="ff-vocab-word-input"
              aria-label="Từ vựng tiếng Anh"
              placeholder="Từ vựng * (vd: Collaboration)"
              value={word}
              onChange={(e) => setWord(e.target.value)}
              required
            />
            <input
              type="text"
              className="input"
              aria-label="Từ loại"
              placeholder="Từ loại (n, v, adj...)"
              value={pos}
              onChange={(e) => setPos(e.target.value)}
            />
            <input
              type="text"
              className="input"
              aria-label="Phiên âm IPA"
              placeholder="Phiên âm (vd: /... /)"
              value={phonetic}
              onChange={(e) => setPhonetic(e.target.value)}
            />
            <input
              type="text"
              className="input"
              list="ff-vocab-topic-options"
              aria-label="Chủ đề từ vựng"
              placeholder="Chủ đề"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
            />
            <datalist id="ff-vocab-topic-options">
              {TOPIC_SUGGESTIONS.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
          </div>

          <div className="ff-vocab-form-row2">
            <input
              type="text"
              className="input"
              data-testid="ff-vocab-meaning-input"
              aria-label="Nghĩa tiếng Việt"
              placeholder="Nghĩa tiếng Việt *"
              value={meaning}
              onChange={(e) => setMeaning(e.target.value)}
              required
            />
            <input
              type="text"
              className="input"
              aria-label="Ví dụ minh họa"
              placeholder="Ví dụ minh họa (tùy chọn)"
              value={example}
              onChange={(e) => setExample(e.target.value)}
            />
            <button type="submit" className="btn btn-primary btn-sm" data-testid="ff-vocab-add-submit">
              <Plus size={14} />
              <span>Thêm</span>
            </button>
          </div>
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
              Hãy thêm từ mới ở biểu mẫu phía trên hoặc bấm “Mặc định (100)” để khôi phục.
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
