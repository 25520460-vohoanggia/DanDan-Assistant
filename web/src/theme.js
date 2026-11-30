export const THEME_PRESETS = [
  { id: 'lavender', name: 'Lavender', hex: '#7c3aed' },
  { id: 'sky', name: 'Sky Blue', hex: '#0284c7' },
  { id: 'sakura', name: 'Sakura Pink', hex: '#db2777' },
  { id: 'mint', name: 'Mint', hex: '#059669' },
  { id: 'peach', name: 'Peach', hex: '#ea580c' },
  { id: 'indigo', name: 'Cobalt', hex: '#4f46e5' }
];

const THEME_STORAGE_KEY = 'life_os_custom_color';
const DEFAULT_HEX = '#7c3aed';

export function normalizeHex(input) {
  const raw = String(input || '').trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(raw)) {
    return `#${raw
      .split('')
      .map((c) => c + c)
      .join('')
      .toLowerCase()}`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(raw)) {
    return `#${raw.toLowerCase()}`;
  }
  return null;
}

export function hexToRgb(hex) {
  const norm = normalizeHex(hex) || DEFAULT_HEX;
  const num = parseInt(norm.slice(1), 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255
  };
}

export function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (d !== 0) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
    else if (max === gn) h = ((bn - rn) / d + 2) / 6;
    else h = ((rn - gn) / d + 4) / 6;
  }
  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100)
  };
}

export function hslToHex(h, s, l) {
  const hn = (((h % 360) + 360) % 360) / 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;
  const hue2rgb = (p, q, t) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  let r;
  let g;
  let b;
  if (sn === 0) {
    r = ln;
    g = ln;
    b = ln;
  } else {
    const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
    const p = 2 * ln - q;
    r = hue2rgb(p, q, hn + 1 / 3);
    g = hue2rgb(p, q, hn);
    b = hue2rgb(p, q, hn - 1 / 3);
  }
  const toHex = (x) =>
    Math.round(x * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function getRelativeLuminance({ r, g, b }) {
  const toLin = (c) => {
    const srgb = c / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
}

function getContrastRatio(hexA, hexB) {
  const lumA = getRelativeLuminance(hexToRgb(hexA));
  const lumB = getRelativeLuminance(hexToRgb(hexB));
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

export function buildWebPalette(inputHex) {
  const primary = normalizeHex(inputHex) || DEFAULT_HEX;
  const rgb = hexToRgb(primary);
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);

  // Guarantee accessible ink for text/icons placed on light frosted glass
  const contrastWhite = getContrastRatio('#ffffff', primary);
  const onFill = contrastWhite >= 4.5 ? '#ffffff' : '#1e1b4b';

  let ink = primary;
  if (getContrastRatio(ink, '#eef2ff') < 4.5) {
    ink = hslToHex(hsl.h, Math.min(92, Math.max(hsl.s, 45)), 34);
  }
  const hover = hslToHex(hsl.h, hsl.s, Math.max(24, hsl.l - 9));
  const secondaryOrb = hslToHex((hsl.h + 44) % 360, 82, 82);
  const softBg = hslToHex(hsl.h, Math.min(70, Math.max(25, hsl.s)), 96);

  return {
    primary,
    hover,
    ink,
    onFill,
    softBg,
    softAlpha: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.12)`,
    borderStrong: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.26)`,
    orb1: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.36)`,
    orb2: secondaryOrb,
    hsl
  };
}

export function getSavedWebThemeColor() {
  try {
    return normalizeHex(localStorage.getItem(THEME_STORAGE_KEY)) || DEFAULT_HEX;
  } catch {
    return DEFAULT_HEX;
  }
}

export function applyWebTheme(hexInput) {
  const palette = buildWebPalette(hexInput);
  try {
    const isDark = document.documentElement.classList.contains('dark');
    const root = document.documentElement;
    root.style.setProperty('--primary', isDark ? '#a78bfa' : palette.primary);
    root.style.setProperty('--primary-hover', isDark ? '#c4b5fd' : palette.hover);
    root.style.setProperty('--primary-ink', isDark ? '#c4b5fd' : palette.ink);
    root.style.setProperty('--primary-on-fill', '#ffffff');
    root.style.setProperty('--primary-soft', isDark ? 'rgba(167, 139, 250, 0.2)' : palette.softAlpha);
    // Do NOT override --bg or --surface with light tint in dark mode!
    if (!isDark) {
      root.style.setProperty('--bg', palette.softBg);
    } else {
      root.style.removeProperty('--bg');
    }
  } catch {
    // safe in SSR/test
  }
  return palette;
}
