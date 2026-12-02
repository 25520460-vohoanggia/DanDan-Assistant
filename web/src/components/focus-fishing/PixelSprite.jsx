import React, { useMemo } from 'react';
import { FISH_SPRITES } from '../../assets/focus-fishing/sprites/fish';
import { ITEM_SPRITES } from '../../assets/focus-fishing/sprites/items';
import { renderPixelGridToDataUrl } from '../../assets/focus-fishing/spriteRenderer';
import { getChibiSpriteUrl } from '../../assets/focus-fishing/chibiCharacters';

export default function PixelSprite({
  spriteKey,
  size = 40,
  alt = '',
  muted = false,
  state = 'idle',
  className = '',
  style
}) {
  const isCharacter = spriteKey === 'char_male' || spriteKey === 'char_female';

  const src = useMemo(() => {
    if (spriteKey === 'char_male') {
      return getChibiSpriteUrl('male', state);
    }
    if (spriteKey === 'char_female') {
      return getChibiSpriteUrl('female', state);
    }
    const def = FISH_SPRITES[spriteKey] || ITEM_SPRITES[spriteKey];
    if (!def) return '';
    return renderPixelGridToDataUrl(spriteKey, def.grid, def.palette, 4);
  }, [spriteKey, state]);

  if (!src) return null;

  return (
    <img
      src={src}
      alt={alt || spriteKey}
      width={size}
      height={isCharacter ? size : Math.round(size * 0.78)}
      className={className}
      draggable={false}
      style={{
        width: size,
        height: isCharacter ? size : Math.round(size * 0.8),
        objectFit: 'contain',
        imageRendering: isCharacter ? 'auto' : 'pixelated',
        filter: muted ? 'grayscale(1) contrast(0.75) opacity(0.38)' : 'none',
        userSelect: 'none',
        flexShrink: 0,
        ...style
      }}
    />
  );
}
