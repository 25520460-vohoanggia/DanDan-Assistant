import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform, StyleSheet, View } from 'react-native';

export const APP_FONT = Platform.OS === 'android' ? 'sans-serif' : 'System';
export const MONO_FONT = Platform.OS === 'android' ? 'monospace' : 'Courier';
const THEME_STORAGE_KEY = 'dandan_mobile_theme_hex';
export const DEFAULT_THEME_HEX = '#b04462'; // DanDan Blush primary ink

export const THEME_PRESETS = [
  { id: 'blush', name: 'Blush Ceramic', hex: '#b04462' },
  { id: 'ceramic', name: 'Obsidian Ceramic', hex: '#141619' },
  { id: 'sky', name: 'Sky Blue', hex: '#0284c7' },
  { id: 'mint', name: 'Sage Mint', hex: '#15803d' },
  { id: 'peach', name: 'Warm Amber', hex: '#d97706' }
];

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
  const norm = normalizeHex(hex) || DEFAULT_THEME_HEX;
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

export function getContrastRatio(hexA, hexB) {
  const lumA = getRelativeLuminance(hexToRgb(hexA));
  const lumB = getRelativeLuminance(hexToRgb(hexB));
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

// DanDan Web Ceramic & Blush Palette (light-first, crisp hairlines, obsidian primary pills)
export const COLORS = {
  bg: '#FCF7F8',
  bgSoft: '#F9EFF2',
  bgElevated: '#F4F2F3',
  surface: '#FFFFFF',
  card: '#FFFFFF',
  glassCard: '#FFFFFF',
  glassStrong: '#FFFFFF',
  glassSoft: '#F9EFF2',
  glassInput: '#F7F5F6',
  glassBorder: 'rgba(24, 22, 26, 0.08)',
  violetBorder: 'rgba(176, 68, 98, 0.24)',
  subtleBorder: 'rgba(24, 22, 26, 0.11)',

  text: '#18161A',
  muted: '#685760',
  textMuted: '#685760',
  textSecondary: '#685760',
  subtle: '#78656E',
  placeholder: '#8A7A82',

  obsidian: '#18161A',
  obsidianText: '#FFFFFF',

  primary: '#B04462',
  primaryInk: '#B04462',
  onPrimary: '#FFFFFF',
  primaryLight: '#F4C6D3',
  primarySoft: 'rgba(194, 89, 117, 0.12)',

  sky: '#0284C7',
  skySoft: 'rgba(2, 132, 199, 0.10)',

  pink: '#C25975',
  pinkSoft: 'rgba(194, 89, 117, 0.12)',

  mint: '#15803D',
  mintSoft: 'rgba(22, 163, 74, 0.11)',

  rose: '#BE123C',
  roseSoft: 'rgba(225, 29, 72, 0.10)',

  amber: '#B45309',
  amberSoft: 'rgba(217, 119, 6, 0.11)'
};

export function buildMobilePalette(customHex) {
  const accent = normalizeHex(customHex) || DEFAULT_THEME_HEX;
  const isPureCeramic = accent === '#141619' || accent === '#18161a';
  const rgb = hexToRgb(accent);
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
  const onPrimary = getContrastRatio('#ffffff', accent) >= 4.5 ? '#ffffff' : '#18161a';
  const bg = isPureCeramic
    ? '#F5F6F5'
    : accent === DEFAULT_THEME_HEX
      ? '#FCF7F8'
      : hslToHex(hsl.h, Math.min(48, Math.max(16, hsl.s)), 97);
  const bgElevated = isPureCeramic
    ? '#F1F2F1'
    : accent === DEFAULT_THEME_HEX
      ? '#F9EFF2'
      : hslToHex(hsl.h, Math.min(44, Math.max(14, hsl.s)), 94);

  return {
    ...COLORS,
    bg,
    bgSoft: bgElevated,
    bgElevated,
    glassSoft: bgElevated,
    glassInput: '#F6F5F6',
    surface: '#FFFFFF',
    card: '#FFFFFF',
    textMuted: COLORS.muted,
    textSecondary: COLORS.muted,
    primary: accent,
    primaryInk: accent,
    onPrimary,
    primaryLight: hslToHex(hsl.h, Math.min(72, hsl.s), 82),
    primarySoft: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.11)`,
    violetBorder: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.24)`,
    subtleBorder: 'rgba(24, 22, 26, 0.10)',
    orbPrimary: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.14)`,
    hsl
  };
}

export const SHADOW_GLASS = Platform.select({
  ios: {
    shadowColor: '#18161A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12
  },
  android: {
    elevation: 2
  },
  default: {}
});

export const CERAMIC_SHADOW = SHADOW_GLASS;

export const GLASS_CARD = {
  backgroundColor: '#FFFFFF',
  borderRadius: 20,
  borderWidth: 1,
  borderColor: 'rgba(24, 22, 26, 0.08)',
  padding: 16,
  marginBottom: 12,
  ...SHADOW_GLASS
};

export const CERAMIC_CARD = GLASS_CARD;

export const GLASS_INPUT = {
  backgroundColor: '#F6F5F6',
  borderWidth: 1,
  borderColor: 'rgba(24, 22, 26, 0.10)',
  borderRadius: 14,
  paddingHorizontal: 14,
  paddingVertical: 11,
  color: COLORS.text,
  fontSize: 15,
  fontFamily: APP_FONT
};

export const CERAMIC_INPUT = GLASS_INPUT;

const ThemeContext = createContext({
  themeColor: DEFAULT_THEME_HEX,
  colors: buildMobilePalette(DEFAULT_THEME_HEX),
  setThemeColor: async () => {}
});

export function ThemeProvider({ children }) {
  const [themeColor, setThemeColorState] = useState(DEFAULT_THEME_HEX);

  useEffect(() => {
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((saved) => {
        const norm = normalizeHex(saved);
        if (norm) setThemeColorState(norm);
      })
      .catch(() => {});
  }, []);

  const setThemeColor = useCallback(async (nextHex) => {
    const norm = normalizeHex(nextHex) || DEFAULT_THEME_HEX;
    setThemeColorState(norm);
    await AsyncStorage.setItem(THEME_STORAGE_KEY, norm).catch(() => {});
    return norm;
  }, []);

  const value = useMemo(
    () => ({
      themeColor,
      colors: buildMobilePalette(themeColor),
      setThemeColor
    }),
    [themeColor, setThemeColor]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme() {
  return useContext(ThemeContext);
}

export function AuroraBackground() {
  const { colors } = useAppTheme();
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg }]} pointerEvents="none">
      <View style={[styles.orbTopRight, { backgroundColor: colors.orbPrimary || 'rgba(194, 89, 117, 0.14)' }]} />
      <View style={styles.orbBottomLeft} />
    </View>
  );
}

const styles = StyleSheet.create({
  orbTopRight: {
    position: 'absolute',
    top: -110,
    right: -80,
    width: 300,
    height: 300,
    borderRadius: 150
  },
  orbBottomLeft: {
    position: 'absolute',
    bottom: -90,
    left: -90,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(244, 198, 211, 0.18)'
  }
});
