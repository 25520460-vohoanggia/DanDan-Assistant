import React, { useMemo } from 'react';
import { View } from 'react-native';
import { getSpriteSpec } from '../assets/pixelSprites';

export default function NativePixelSprite({
  spriteKey,
  size = 32,
  equippedItems = {},
  pose = 'idle',
  flipX = false
}) {
  const spec = useMemo(
    () => getSpriteSpec(spriteKey, { equippedItems, pose }),
    [spriteKey, equippedItems, pose]
  );

  const grid = spec?.grid || [];
  const palette = spec?.palette || {};
  const rows = grid.length || 12;
  const cols = grid[0]?.length || 16;
  const pixelSize = Math.max(1, size / Math.max(rows, cols));

  return (
    <View
      style={{
        width: cols * pixelSize,
        height: rows * pixelSize,
        flexDirection: 'column',
        transform: flipX ? [{ scaleX: -1 }] : undefined
      }}
      pointerEvents="none"
    >
      {grid.map((rowStr, rIdx) => (
        <View key={rIdx} style={{ flexDirection: 'row', height: pixelSize }}>
          {Array.from(rowStr).map((ch, cIdx) => (
            <View
              key={cIdx}
              style={{
                width: pixelSize,
                height: pixelSize,
                backgroundColor: ch !== '.' && palette[ch] ? palette[ch] : 'transparent'
              }}
            />
          ))}
        </View>
      ))}
    </View>
  );
}
