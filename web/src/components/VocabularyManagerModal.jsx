import React, { useMemo, useState } from 'react';
import { BookOpen, Plus, RotateCcw, Search, Trash2, Edit3, X, Upload } from 'lucide-react';
import { parseBulkVocabulary } from '../data/englishWords100';

export default function VocabularyManagerModal({
  words,
  onSaveWords,
  onResetWords,
  onClose
}) {
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [wordInput, setWordInput] = useState('');
  const [ipaInput, setIpaInput] = useState('');
  const [meaningInput, setMeaningInput] = useState('');
  const [exampleInput, setExampleInput] = useState('');

  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [bulkMode, setBulkMode] = useState('append'); // 'append' | 'replace'

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return words;
    return words.filter(
      (item) =>
        item.word.toLowerCase().includes(q) ||
        item.meaning.toLowerCase().includes(q)
    );
  }, [words, search]);

  function startEdit(item) {
    setEditingId(item.id);
    setWordInput(item.word);
    setIpaInput(item.ipa || '');
    setMeaningInput(item.meaning);
    setExampleInput(item.example || '');
  }

  function clearForm() {
    setEditingId(null);
    setWordInput('');
    setIpaInput('');
    setMeaningInput('');
    setExampleInput('');
  }

  function handleSaveSingle(e) {
    e.preventDefault();
    const cleanWord = wordInput.trim();
    const cleanMeaning = meaningInput.trim();
    if (!cleanWord || !cleanMeaning) return;

    if (editingId) {
      const updated = words.map((w) =>
        w.id === editingId
          ? {
              ...w,
              word: cleanWord,
              ipa: ipaInput.trim(),
              meaning: cleanMeaning,
              example: exampleInput.trim()
            }
          : w
      );
      onSaveWords(updated);
      clearForm();
      return;
    }

    const newItem = {
      id: `custom-${Date.now()}`,
      word: cleanWord,
      ipa: ipaInput.trim(),
      pos: '',
      meaning: cleanMeaning,
      example: exampleInput.trim()
    };
    onSaveWords([newItem, ...words]);
    clearForm();
  }

  function handleBulkApply() {
    const parsed = parseBulkVocabulary(bulkText);
    if (parsed.length === 0) return;
    if (bulkMode === 'replace') {
      onSaveWords(parsed);
    } else {
      onSaveWords([...parsed, ...words]);
    }
    setBulkText('');
    setBulkOpen(false);
  }

  return (
    <div className="standby-backdrop" role="dialog" aria-modal="true" aria-label="Kho từ vựng tiếng Anh offline">
      <div className="standby-panel vocab-modal-panel">
        <div className="card-title" style={{ marginBottom: 10 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <BookOpen size={18} color="var(--primary-ink)" />
            Kho {words.length} từ tiếng Anh (Offline)
          </span>
          <button type="button" className="drawer-close-btn" onClick={onClose} aria-label="Đóng kho từ vựng">
            <X size={16} />
          </button>
        </div>

        <p className="muted" style={{ marginTop: 0, marginBottom: 12 }}>
          Mỗi lần màn hình sáng lại trong chế độ Màn hình chờ, hệ thống hiển thị ngẫu nhiên 1 từ từ kho lưu ngay trên máy. Bạn có thể bổ sung hoặc thay thế tùy thích.
        </p>

        <form onSubmit={handleSaveSingle} className="vocab-form-box">
          <div className="grid-2" style={{ gap: 8 }}>
            <input
              className="input"
              placeholder="Từ tiếng Anh (vd: diligence)"
              value={wordInput}
              onChange={(e) => setWordInput(e.target.value)}
              required
            />
            <input
              className="input"
              placeholder="Phiên âm IPA (tùy chọn)"
              value={ipaInput}
              onChange={(e) => setIpaInput(e.target.value)}
            />
          </div>
          <input
            className="input"
            placeholder="Nghĩa tiếng Việt (vd: sự siêng năng)"
            value={meaningInput}
            onChange={(e) => setMeaningInput(e.target.value)}
            required
          />
          <input
            className="input"
            placeholder="Câu ví dụ ngắn (tùy chọn)"
            value={exampleInput}
            onChange={(e) => setExampleInput(e.target.value)}
          />
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="submit" className="btn btn-primary" style={{ padding: '8px 14px', fontSize: 13 }}>
              <Plus size={14} /> {editingId ? 'Lưu thay thế từ' : 'Bổ sung từ mới'}
            </button>
            {editingId && (
              <button type="button" className="btn btn-secondary" onClick={clearForm}>
                Hủy sửa
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary"
              style={{ marginLeft: 'auto' }}
              onClick={() => setBulkOpen((v) => !v)}
            >
              <Upload size={14} /> Nhập / Thay thế hàng loạt
            </button>
            <button type="button" className="btn btn-secondary" onClick={onResetWords}>
              <RotateCcw size={14} /> 100 từ gốc
            </button>
          </div>
        </form>

        {bulkOpen && (
          <div className="vocab-bulk-box">
            <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>
              Dán mỗi dòng theo dạng: <code>word | nghĩa tiếng Việt | /ipa/ | ví dụ</code>
            </div>
            <textarea
              className="textarea"
              rows={4}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={'focus | tập trung | /ˈfəʊkəs/ | Keep your focus.\nsugar | đường ngọt'}
            />
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 8, flexWrap: 'wrap' }}>
              <select
                className="select"
                style={{ width: 230 }}
                value={bulkMode}
                onChange={(e) => setBulkMode(e.target.value)}
              >
                <option value="append">Bổ sung vào danh sách hiện tại</option>
                <option value="replace">Thay thế toàn bộ bộ từ</option>
              </select>
              <button type="button" className="btn btn-primary" onClick={handleBulkApply}>
                Áp dụng danh sách
              </button>
            </div>
          </div>
        )}

        <div style={{ position: 'relative', marginBottom: 10 }}>
          <Search
            size={14}
            color="#64748b"
            style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
          />
          <input
            className="input"
            style={{ paddingLeft: 32 }}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm trong kho từ tiếng Anh..."
          />
        </div>

        <div className="vocab-list-scroll">
          {filtered.map((item) => (
            <div key={item.id} className="list-item" style={{ padding: '10px 12px' }}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: 14.5 }}>{item.word}</strong>
                  {item.ipa && <span className="muted" style={{ fontSize: 12 }}>{item.ipa}</span>}
                </div>
                <div className="muted" style={{ marginTop: 2 }}>{item.meaning}</div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ padding: '6px 9px' }}
                  onClick={() => startEdit(item)}
                  title="Sửa / Thay thế từ này"
                >
                  <Edit3 size={13} />
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  style={{ padding: '6px 9px' }}
                  onClick={() => onSaveWords(words.filter((w) => w.id !== item.id))}
                  disabled={words.length <= 1}
                  title="Xóa từ"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
