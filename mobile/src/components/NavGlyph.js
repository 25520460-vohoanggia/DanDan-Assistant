import React from 'react';
import { View } from 'react-native';

/**
 * Crisp geometric RN icons matching DanDan Web's minimal Lucide stroke language
 * without needing external SVG native linking.
 */
export default function NavGlyph({ name, color = '#685760', size = 20 }) {
  const stroke = Math.max(1.8, size * 0.095);

  if (name === 'today') {
    // Minimal house/overview grid glyph
    return (
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ flexDirection: 'row', gap: 2.5, marginBottom: 2.5 }}>
          <View style={{ width: size * 0.34, height: size * 0.34, borderRadius: 2.5, borderWidth: stroke, borderColor: color }} />
          <View style={{ width: size * 0.34, height: size * 0.34, borderRadius: 2.5, borderWidth: stroke, borderColor: color }} />
        </View>
        <View style={{ flexDirection: 'row', gap: 2.5 }}>
          <View style={{ width: size * 0.34, height: size * 0.34, borderRadius: 2.5, borderWidth: stroke, borderColor: color }} />
          <View style={{ width: size * 0.34, height: size * 0.34, borderRadius: 2.5, borderWidth: stroke, borderColor: color }} />
        </View>
      </View>
    );
  }

  if (name === 'assistant') {
    // Minimal Sparkle diamond glyph
    return (
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <View
          style={{
            width: size * 0.56,
            height: size * 0.56,
            borderRadius: 3,
            borderWidth: stroke,
            borderColor: color,
            transform: [{ rotate: '45deg' }]
          }}
        />
        <View
          style={{
            position: 'absolute',
            width: size * 0.2,
            height: size * 0.2,
            borderRadius: 99,
            backgroundColor: color
          }}
        />
      </View>
    );
  }

  if (name === 'focus') {
    // Minimal Timer / Focus circle glyph
    return (
      <View
        style={{
          width: size * 0.78,
          height: size * 0.78,
          borderRadius: 999,
          borderWidth: stroke,
          borderColor: color,
          alignItems: 'center',
          justifyContent: 'center'
        }}
      >
        <View
          style={{
            position: 'absolute',
            top: size * 0.14,
            width: stroke,
            height: size * 0.26,
            borderRadius: 2,
            backgroundColor: color
          }}
        />
        <View
          style={{
            position: 'absolute',
            right: size * 0.15,
            width: size * 0.22,
            height: stroke,
            borderRadius: 2,
            backgroundColor: color
          }}
        />
      </View>
    );
  }

  if (name === 'schedule') {
    // Minimal calendar box glyph
    return (
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <View
          style={{
            width: size * 0.76,
            height: size * 0.72,
            borderRadius: 4,
            borderWidth: stroke,
            borderColor: color,
            overflow: 'hidden'
          }}
        >
          <View style={{ height: size * 0.22, borderBottomWidth: stroke, borderBottomColor: color, backgroundColor: 'transparent' }} />
        </View>
      </View>
    );
  }

  if (name === 'finance') {
    // Wallet card glyph
    return (
      <View
        style={{
          width: size * 0.82,
          height: size * 0.62,
          borderRadius: 4,
          borderWidth: stroke,
          borderColor: color,
          justifyContent: 'center',
          alignItems: 'flex-end',
          paddingRight: 2.5
        }}
      >
        <View style={{ width: size * 0.2, height: size * 0.2, borderRadius: 99, backgroundColor: color }} />
      </View>
    );
  }

  // 'more' / 3-line menu glyph
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center', gap: 3.2 }}>
      <View style={{ width: size * 0.7, height: stroke, borderRadius: 2, backgroundColor: color }} />
      <View style={{ width: size * 0.7, height: stroke, borderRadius: 2, backgroundColor: color }} />
      <View style={{ width: size * 0.48, height: stroke, borderRadius: 2, backgroundColor: color, alignSelf: 'flex-start', marginLeft: size * 0.15 }} />
    </View>
  );
}
