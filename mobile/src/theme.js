import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform, StyleSheet, View } from 'react-native';

export const APP_FONT = Platform.OS === 'android' ? 'Roboto' : 'System';
const THEME_STORAGE_KEY = 'life_os_custom_color';
export const DEFAULT_THEME_HEX = '#7c3aed';

export const THEME_PRESETS = [
  { id: 'lavender', name: 'Lavender', hex: '#7c3aed' },
  { id: 'sky', name: 'Sky Blue', hex: '#0284c7' },
  { id: 'sakura', name: 'Sakura Pink', hex: '#db2777' },
  { id: 'mint', name: 'Mint', hex: '#059669' },
  { id: 'peach', name: 'Peach', hex: '#ea580c' },
  { id: 'indigo', name: 'Cobalt', hex: '#4f46e5' }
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

export const COLORS = {
  bg: '#f3f0ff',
  bgSoft: '#eef6ff',
  surface: '#ffffff',
  card: 'rgba(255, 255, 255, 0.92)',
  glassCard: 'rgba(255, 255, 255, 0.80)',
  glassStrong: 'rgba(255, 255, 255, 0.94)',
  glassSoft: 'rgba(255, 255, 255, 0.62)',
  glassInput: 'rgba(255, 255, 255, 0.88)',
  glassBorder: 'rgba(255, 255, 255, 0.96)',
  violetBorder: 'rgba(124, 58, 237, 0.24)',
  subtleBorder: 'rgba(167, 139, 250, 0.34)',

  text: '#1e1b4b',
  muted: '#4c4870',
  textMuted: '#4c4870',
  textSecondary: '#4c4870',
  subtle: '#6b678f',
  placeholder: '#6b678f',

  primary: '#7c3aed',
  primaryInk: '#7c3aed',
  onPrimary: '#ffffff',
  primaryLight: '#a78bfa',
  primarySoft: 'rgba(124, 58, 237, 0.12)',

  sky: '#0284c7',
  skySoft: 'rgba(56, 189, 248, 0.16)',

  pink: '#db2777',
  pinkSoft: 'rgba(244, 114, 182, 0.16)',

  mint: '#059669',
  mintSoft: 'rgba(16, 185, 129, 0.15)',

  rose: '#be123c',
  roseSoft: 'rgba(244, 63, 94, 0.14)',

  amber: '#b45309',
  amberSoft: 'rgba(245, 158, 11, 0.16)'
};

export function buildMobilePalette(customHex) {
  const primary = normalizeHex(customHex) || DEFAULT_THEME_HEX;
  const rgb = hexToRgb(primary);
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
  const onPrimary = getContrastRatio('#ffffff', primary) >= 4.5 ? '#ffffff' : '#1e1b4b';
  const primaryInk =
    getContrastRatio(primary, '#eef2ff') >= 4.5
      ? primary
      : hslToHex(hsl.h, Math.min(92, Math.max(hsl.s, 45)), 34);
  const bg = hslToHex(hsl.h, Math.min(68, Math.max(24, hsl.s)), 96);

  return {
    ...COLORS,
    bg,
    surface: '#ffffff',
    card: 'rgba(255, 255, 255, 0.94)',
    textMuted: COLORS.muted,
    textSecondary: COLORS.muted,
    primary,
    primaryInk,
    onPrimary,
    primaryLight: hslToHex(hsl.h, Math.min(88, hsl.s), 74),
    primarySoft: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.13)`,
    violetBorder: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.28)`,
    subtleBorder: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.22)`,
    orbPrimary: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.36)`,
    hsl
  };
}

export const SHADOW_GLASS = Platform.select({
  ios: {
    shadowColor: '#5b21b6',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 18
  },
  android: {
    elevation: 4
  },
  default: {}
});

export const GLASS_CARD = {
  backgroundColor: COLORS.glassCard,
  borderRadius: 22,
  borderWidth: 1.5,
  borderColor: COLORS.glassBorder,
  padding: 16,
  marginBottom: 14,
  ...SHADOW_GLASS
};

export const GLASS_INPUT = {
  backgroundColor: COLORS.glassInput,
  borderWidth: 1,
  borderColor: COLORS.subtleBorder,
  borderRadius: 15,
  paddingHorizontal: 14,
  paddingVertical: 12,
  color: COLORS.text,
  fontSize: 15,
  fontFamily: APP_FONT
};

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
      <View style={[styles.orbLavender, { backgroundColor: colors.orbPrimary || 'rgba(196, 181, 253, 0.48)' }]} />
      <View style={styles.orbSky} />
      <View style={styles.orbPink} />
      <View style={styles.orbMint} />
    </View>
  );
}

const styles = StyleSheet.create({
  orbLavender: {
    position: 'absolute',
    top: -90,
    left: -70,
    width: 280,
    height: 280,
    borderRadius: 140
  },
  orbSky: {
    position: 'absolute',
    top: 40,
    right: -85,
    width: 250,
    height: 250,
    borderRadius: 125,
    backgroundColor: 'rgba(165, 243, 252, 0.55)'
  },
  orbPink: {
    position: 'absolute',
    bottom: -70,
    right: -40,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(251, 207, 232, 0.55)'
  },
  orbMint: {
    position: 'absolute',
    bottom: 90,
    left: -90,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(167, 243, 208, 0.35)'
  }
});
