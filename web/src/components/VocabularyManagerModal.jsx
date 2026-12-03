import React, { useEffect, useMemo, useState } from 'react';
import { 
  BookOpen, 
  Plus, 
  RotateCcw, 
  Search, 
  Trash2, 
  Edit3, 
  X, 
  CheckCircle2,
  Tag
} from 'lucide-react';
import { 
  TOEIC_TOPICS, 
  loadEnglishWords, 
  saveEnglishWords, 
  resetEnglishWords, 
  aiAutoEnrichWord,
  getAllTopics,
  addCustomTopic
} from '../data/englishWords100';

export default function VocabularyManagerModal({
  words: initialWords,
  onSaveWords,
  onResetWords,
  onClose
}) {
  const [words, setWords] = useState(() => initialWords || loadEnglishWords());
  const [selectedTopic, setSelectedTopic] = useState('Tất cả');
  const [search, setSearch] = useState('');
  const [showAddTopic, setShowAddTopic] = useState(false);
  const [newTopicName, setNewTopicName] = useState('');
  
  // Form inputs
  const [editingId, setEditingId] = useState(null);
  const [wordInput, setWordInput] = useState('');
  const [topicInput, setTopicInput] = useState('Văn phòng & Công việc');
  const [customTopicInput, setCustomTopicInput] = useState('');
  const [posInput, setPosInput] = useState('noun');
  const [ipaInput, setIpaInput] = useState('');
  const [meaningInput, setMeaningInput] = useState('');
  const [exampleInput, setExampleInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSuccessMsg, setAiSuccessMsg] = useState(null);
  const [aiError, setAiError] = useState('');

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape' && onClose) onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const allTopics = useMemo(() => getAllTopics(words), [words]);

  const filtered = useMemo(() => {
    let list = words;
    if (selectedTopic !== 'Tất cả') {
      list = list.filter((w) => w.topic === selectedTopic);
    }
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (item) =>
        item.word.toLowerCase().includes(q) ||
        item.meaning.toLowerCase().includes(q) ||
        (item.topic && item.topic.toLowerCase().includes(q))
    );
  }, [words, selectedTopic, search]);

  function persistList(newList) {
    setWords(newList);
    saveEnglishWords(newList);
    if (onSaveWords) onSaveWords(newList);
  }

  function handleReset() {
    if (window.confirm('Bạn có chắc muốn đặt lại về 100 từ TOEIC chuẩn không?')) {
      const reset = resetEnglishWords();
      setWords(reset);
      if (onResetWords) onResetWords(reset);
      if (onSaveWords) onSaveWords(reset);
    }
  }

  function handleDelete(id) {
    if (words.length <= 1) return;
    const updated = words.filter((w) => w.id !== id);
    persistList(updated);
  }

  function startEdit(item) {
    setEditingId(item.id);
    setWordInput(item.word);
    setTopicInput(item.topic || 'Văn phòng & Công việc');
    setPosInput(item.pos || 'noun');
    setIpaInput(item.ipa || '');
    setMeaningInput(item.meaning);
    setExampleInput(item.example || '');
  }

  function clearForm() {
    setEditingId(null);
    setWordInput('');
    setTopicInput('Văn phòng & Công việc');
    setPosInput('noun');
    setIpaInput('');
    setMeaningInput('');
    setExampleInput('');
    setAiSuccessMsg(null);
  }

  // Chức năng AI Tự động hoàn thiện (Phân loại chủ đề, IPA, Ví dụ)
  function handleAiAutoEnrich() {
    const raw = wordInput.trim();
    if (!raw) {
      setAiError('Vui lòng nhập từ tiếng Anh trước khi tự động điền.');
      return;
    }
    setAiError('');
    setAiLoading(true);

    setTimeout(() => {
      try {
        const enriched = aiAutoEnrichWord(raw);
        setTopicInput(enriched.topic);
        setPosInput(enriched.pos);
        setIpaInput(enriched.ipa);
        if (!meaningInput.trim()) {
          setMeaningInput(enriched.meaning);
        }
        setExampleInput(enriched.example);
        setAiSuccessMsg(`Đã tự phân loại chủ đề "${enriched.topic}", phiên âm IPA và câu ví dụ.`);
        setTimeout(() => setAiSuccessMsg(null), 4000);
      } catch (err) {
        setAiError(err?.message || 'Không thể phân tích từ vựng lúc này.');
      } finally {
        setAiLoading(false);
      }
    }, 250);
  }

  function handleSaveSingle(e) {
    e.preventDefault();
    const cleanWord = wordInput.trim();
    let cleanMeaning = meaningInput.trim();
    if (!cleanWord) return;

    // Nếu người dùng chưa điền đầy đủ, tự động chạy AI để bổ sung
    let finalTopic = topicInput === '__custom__' ? customTopicInput.trim() : topicInput;
    if (!finalTopic) finalTopic = 'Văn phòng & Công việc';
    addCustomTopic(finalTopic);

    let finalIpa = ipaInput.trim();
    let finalPos = posInput;
    let finalExample = exampleInput.trim();

    if (!finalIpa || !cleanMeaning || !finalExample) {
      const enriched = aiAutoEnrichWord(cleanWord);
      if (!finalTopic) finalTopic = enriched.topic;
      if (!finalPos) finalPos = enriched.pos;
      if (!finalIpa) finalIpa = enriched.ipa;
      if (!cleanMeaning) cleanMeaning = enriched.meaning;
      if (!finalExample) finalExample = enriched.example;
    }

    if (editingId) {
      const updated = words.map((w) =>
        w.id === editingId
          ? {
              ...w,
              word: cleanWord,
              topic: finalTopic,
              pos: finalPos,
              ipa: finalIpa,
              meaning: cleanMeaning,
              example: finalExample
            }
          : w
      );
      persistList(updated);
      clearForm();
      return;
    }

    const newItem = {
      id: `word-${Date.now()}`,
      word: cleanWord,
      topic: finalTopic,
      pos: finalPos,
      ipa: finalIpa,
      meaning: cleanMeaning,
      example: finalExample
    };
    persistList([newItem, ...words]);
    clearForm();
  }

  return (
    <div className="standby-backdrop" role="dialog" aria-modal="true" aria-label="Kho từ vựng tiếng Anh TOEIC">
      <button
        type="button"
        className="modal-backdrop-btn"
        aria-label="Đóng kho từ vựng"
        onClick={onClose}
      />
      <div className="standby-panel vocab-modal-panel max-w-4xl" style={{ maxHeight: '92vh', display: 'flex', flexDirection: 'column' }}>
        {/* Header */}
        <div className="card-title" style={{ marginBottom: 8, paddingBottom: 8, borderBottom: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <BookOpen size={20} style={{ color: 'var(--primary-ink)', flexShrink: 0 }} aria-hidden="true" />
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <strong style={{ fontSize: 16 }}>Kho từ vựng TOEIC 600+</strong>
                <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: 'var(--primary-soft)', color: 'var(--primary-ink)' }}>
                  {words.length} từ
                </span>
              </div>
              <p style={{ margin: 0, fontSize: 12, color: 'var(--muted)' }}>
                5 chủ đề cốt lõi · Tự động phân loại chủ đề, phiên âm &amp; ví dụ
              </p>
            </div>
          </div>
          <button type="button" className="drawer-close-btn" onClick={onClose} aria-label="Đóng kho từ vựng">
            <X size={16} />
          </button>
        </div>

        {/* Lọc theo chủ đề */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12, alignItems: 'center' }}>
          {['Tất cả', ...allTopics].map((topic) => {
            const active = selectedTopic === topic;
            return (
              <button
                key={topic}
                type="button"
                onClick={() => setSelectedTopic(topic)}
                className={`btn ${active ? 'btn-primary' : 'btn-secondary'}`}
                style={{
                  fontSize: 12,
                  padding: '4px 11px',
                  borderRadius: 999,
                  fontWeight: active ? 700 : 500
                }}
              >
                {topic}
              </button>
            );
          })}

          {!showAddTopic ? (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowAddTopic(true)}
              style={{
                fontSize: 11.5,
                padding: '4px 10px',
                borderRadius: 999,
                color: 'var(--primary)',
                borderColor: 'var(--primary)',
                borderStyle: 'dashed'
              }}
            >
              <Plus size={13} style={{ marginRight: 3 }} /> Thêm chủ đề mới
            </button>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <input
                className="input"
                aria-label="Tên chủ đề mới"
                placeholder="Tên chủ đề mới..."
                value={newTopicName}
                onChange={(e) => setNewTopicName(e.target.value)}
                style={{ fontSize: 12, padding: '3px 9px', width: 140, height: 28 }}
                autoFocus
              />
              <button
                type="button"
                className="btn btn-primary"
                style={{ fontSize: 11.5, padding: '3px 8px', height: 28 }}
                onClick={() => {
                  const clean = newTopicName.trim();
                  if (clean) {
                    addCustomTopic(clean);
                    setSelectedTopic(clean);
                    setTopicInput(clean);
                    setNewTopicName('');
                    setShowAddTopic(false);
                  }
                }}
              >
                Lưu
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                aria-label="Hủy thêm chủ đề"
                style={{ fontSize: 11.5, padding: '3px 6px', height: 28 }}
                onClick={() => setShowAddTopic(false)}
              >
                <X size={13} />
              </button>
            </div>
          )}
        </div>

        {/* Form thêm / sửa từ vựng */}
        <form onSubmit={handleSaveSingle} className="vocab-form-box" style={{ marginBottom: 12, padding: '12px 14px', borderRadius: 14 }}>
          {aiError && (
            <div className="alert alert-danger" role="alert" style={{ marginBottom: 8, padding: '6px 12px', fontSize: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <span>{aiError}</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleAiAutoEnrich}>
                Thử lại
              </button>
            </div>
          )}
          {aiSuccessMsg && (
            <div role="status" style={{ marginBottom: 8, padding: '6px 12px', borderRadius: 8, background: 'rgba(16, 185, 129, 0.12)', color: '#059669', fontSize: 12, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
              <CheckCircle2 size={14} />
              <span>{aiSuccessMsg}</span>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1.3fr 1fr auto', gap: 8, marginBottom: 8 }}>
            <input
              className="input"
              aria-label="Từ tiếng Anh"
              placeholder="Nhập từ tiếng Anh (vd: negotiate, budget, invoice...)"
              value={wordInput}
              onChange={(e) => setWordInput(e.target.value)}
              required
            />
            <select
              className="select"
              aria-label="Chủ đề từ vựng"
              value={topicInput}
              onChange={(e) => setTopicInput(e.target.value)}
            >
              {allTopics.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
              <option value="__custom__">+ Tự nhập chủ đề khác...</option>
            </select>
            <select
              className="select"
              aria-label="Từ loại"
              value={posInput}
              onChange={(e) => setPosInput(e.target.value)}
            >
              <option value="noun">Danh từ (n)</option>
              <option value="verb">Động từ (v)</option>
              <option value="adjective">Tính từ (adj)</option>
              <option value="adverb">Trạng từ (adv)</option>
            </select>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleAiAutoEnrich}
              disabled={aiLoading || !wordInput.trim()}
              style={{
                fontWeight: 700,
                fontSize: 12.5,
                whiteSpace: 'nowrap'
              }}
              title="Tự động phân loại chủ đề, điền phiên âm IPA, nghĩa và câu ví dụ"
            >
              {aiLoading ? 'Đang phân tích...' : 'Tự động điền'}
            </button>
          </div>

          {topicInput === '__custom__' && (
            <div style={{ marginBottom: 8 }}>
              <input
                className="input"
                aria-label="Tên chủ đề tùy chỉnh"
                placeholder="Nhập tên chủ đề mới của bạn (vd: Logistics, Xuất nhập khẩu, Marketing...)"
                value={customTopicInput}
                onChange={(e) => setCustomTopicInput(e.target.value)}
                required
                style={{ borderColor: 'var(--primary)' }}
              />
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 2fr', gap: 8, marginBottom: 8 }}>
            <input
              className="input"
              aria-label="Phiên âm IPA"
              placeholder="Phiên âm IPA (vd: /nɪˈɡoʊ.ʃi.eɪt/)"
              value={ipaInput}
              onChange={(e) => setIpaInput(e.target.value)}
            />
            <input
              className="input"
              aria-label="Nghĩa tiếng Việt"
              placeholder="Nghĩa tiếng Việt (vd: đàm phán, thương lượng)"
              value={meaningInput}
              onChange={(e) => setMeaningInput(e.target.value)}
              required
            />
          </div>

          <input
            className="input"
            aria-label="Câu ví dụ tiếng Anh"
            placeholder="Câu ví dụ thực tế (vd: They negotiated a new contract with suppliers.)"
            value={exampleInput}
            onChange={(e) => setExampleInput(e.target.value)}
            style={{ marginBottom: 10 }}
          />

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <button type="submit" className="btn btn-primary" style={{ padding: '7px 15px', fontSize: 13, fontWeight: 700 }}>
              <Plus size={14} /> {editingId ? 'Lưu thay thế từ' : 'Thêm từ vựng mới'}
            </button>
            {editingId && (
              <button type="button" className="btn btn-secondary" onClick={clearForm}>
                Hủy sửa
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary"
              style={{ marginLeft: 'auto', fontSize: 12 }}
              onClick={handleReset}
              title="Khôi phục lại 100 từ TOEIC chuẩn ban đầu"
            >
              <RotateCcw size={13} style={{ marginRight: 4 }} /> Khôi phục 100 từ gốc
            </button>
          </div>
        </form>

        {/* Ô tìm kiếm */}
        <div style={{ position: 'relative', marginBottom: 10 }}>
          <Search
            size={14}
            color="#64748b"
            style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
          />
          <input
            className="input"
            aria-label="Tìm kiếm từ vựng"
            style={{ paddingLeft: 32 }}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Tìm kiếm trong ${filtered.length} từ vựng (từ vựng, nghĩa, chủ đề)...`}
          />
        </div>

        {/* Danh sách từ vựng */}
        <div className="vocab-list-scroll" style={{ flex: 1, overflowY: 'auto' }}>
          {filtered.map((item) => (
            <div key={item.id} className="list-item" style={{ padding: '10px 14px', alignItems: 'flex-start' }}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 3 }}>
                  <strong style={{ fontSize: 15, color: 'var(--text)' }}>{item.word}</strong>
                  {item.pos && (
                    <span style={{ fontSize: 11, fontStyle: 'italic', color: 'var(--muted)', background: 'var(--surface-2)', padding: '1px 6px', borderRadius: 4 }}>
                      {item.pos}
                    </span>
                  )}
                  {item.ipa && (
                    <span className="muted" style={{ fontSize: 12.5, fontFamily: 'monospace' }}>
                      {item.ipa}
                    </span>
                  )}
                  {item.topic && (
                    <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 999, background: 'rgba(99, 102, 241, 0.1)', color: '#6366f1', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                      <Tag size={10} />
                      {item.topic}
                    </span>
                  )}
                </div>
                
                <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text)', marginBottom: 2 }}>
                  {item.meaning}
                </div>

                {item.example && (
                  <div style={{ fontSize: 12, color: 'var(--muted)', fontStyle: 'italic', background: 'var(--surface-2)', padding: '4px 8px', borderRadius: 6, marginTop: 4 }}>
                    "{item.example}"
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', gap: 6, marginLeft: 10, alignSelf: 'center' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ padding: '6px 9px' }}
                  onClick={() => startEdit(item)}
                  title="Sửa từ này"
                >
                  <Edit3 size={13} />
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  style={{ padding: '6px 9px' }}
                  onClick={() => handleDelete(item.id)}
                  disabled={words.length <= 1}
                  title="Xóa từ này"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}

          {filtered.length === 0 && (
            <div style={{ textAlign: 'center', padding: '30px 20px', color: 'var(--muted)' }}>
              Không tìm thấy từ vựng phù hợp với từ khóa "{search}".
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
