import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';

export const APP_FONT = Platform.OS === 'android' ? 'Roboto' : 'System';

export const COLORS = {
  bg: '#f3f0ff',
  bgSoft: '#eef6ff',
  glassCard: 'rgba(255, 255, 255, 0.80)',
  glassStrong: 'rgba(255, 255, 255, 0.94)',
  glassSoft: 'rgba(255, 255, 255, 0.62)',
  glassInput: 'rgba(255, 255, 255, 0.88)',
  glassBorder: 'rgba(255, 255, 255, 0.96)',
  violetBorder: 'rgba(124, 58, 237, 0.24)',
  subtleBorder: 'rgba(167, 139, 250, 0.34)',

  text: '#1e1b4b',
  muted: '#4c4870',
  subtle: '#6b678f',
  placeholder: '#8b87ad',

  primary: '#7c3aed',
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

export function AuroraBackground() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={styles.orbLavender} />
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
    borderRadius: 140,
    backgroundColor: 'rgba(196, 181, 253, 0.48)'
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
