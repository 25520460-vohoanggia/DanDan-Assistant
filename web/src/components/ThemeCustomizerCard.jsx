import React, { useState } from 'react';
import { Palette, RotateCcw, Check } from 'lucide-react';
import { THEME_PRESETS, buildWebPalette, normalizeHex } from '../theme';

export default function ThemeCustomizerCard({ themeColor, onChangeColor }) {
  const [hexDraft, setHexDraft] = useState(themeColor || '#7c3aed');
  const palette = buildWebPalette(themeColor);

  function handleSelect(hex) {
    const norm = normalizeHex(hex);
    if (!norm) return;
    setHexDraft(norm);
    onChangeColor(norm);
  }

  function handleHexSubmit(e) {
    e.preventDefault();
    const norm = normalizeHex(hexDraft);
    if (norm) {
      onChangeColor(norm);
    }
  }

  return (
    <div className="card">
      <div className="card-title">
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Palette size={18} color="var(--primary-ink)" /> Tùy chỉnh màu giao diện riêng
        </span>
        <button
          type="button"
          className="btn btn-secondary"
          style={{ padding: '6px 11px', fontSize: 12 }}
          onClick={() => handleSelect('#7c3aed')}
        >
          <RotateCcw size={13} /> Mặc định
        </button>
      </div>

      <p className="muted" style={{ marginTop: 0, marginBottom: 14, lineHeight: 1.55 }}>
        Chọn bảng màu gợi ý hoặc tự pha màu yêu thích của bạn. Hệ thống tự cân chỉnh độ tương phản chữ đạt chuẩn dễ đọc trên nền kính mờ.
      </p>

      <div className="swatch-grid">
        {THEME_PRESETS.map((preset) => {
          const active = themeColor.toLowerCase() === preset.hex.toLowerCase();
          return (
            <button
              key={preset.id}
              type="button"
              className={`swatch-btn ${active ? 'active' : ''}`}
              onClick={() => handleSelect(preset.hex)}
            >
              <span className="swatch-dot" style={{ background: preset.hex }}>
                {active && <Check size={12} color="#ffffff" strokeWidth={3} />}
              </span>
              <span>{preset.name}</span>
            </button>
          );
        })}
      </div>

      <form onSubmit={handleHexSubmit} className="custom-color-row">
        <label htmlFor="webColorPicker" style={{ margin: 0, fontSize: 13, fontWeight: 700 }}>
          Tự chọn màu:
        </label>
        <input
          id="webColorPicker"
          type="color"
          value={palette.primary}
          onChange={(e) => handleSelect(e.target.value)}
          className="color-wheel-input"
          aria-label="Chọn màu chủ đạo"
        />
        <input
          className="input"
          style={{ width: 118, fontFamily: 'monospace', textTransform: 'uppercase' }}
          value={hexDraft}
          onChange={(e) => {
            setHexDraft(e.target.value);
            const maybe = normalizeHex(e.target.value);
            if (maybe) onChangeColor(maybe);
          }}
          placeholder="#7C3AED"
          aria-label="Mã màu Hex"
        />
        <span className="pill" style={{ background: 'var(--primary-soft)', color: 'var(--primary-ink)' }}>
          Đang dùng: {palette.primary.toUpperCase()}
        </span>
      </form>
    </div>
  );
}
