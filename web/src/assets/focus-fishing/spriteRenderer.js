const spriteDataUrlCache = new Map();

/**
 * Renders a 2D ASCII pixel matrix + color palette onto a crisp offscreen canvas
 * and returns a cached PNG data URL (or draws directly onto a target canvas context).
 */
export function drawPixelGrid(ctx, grid, palette, offsetX = 0, offsetY = 0, scale = 1, flipX = false) {
  if (!Array.isArray(grid) || grid.length === 0) return;
  const rows = grid.length;
  const cols = grid[0].length;

  for (let y = 0; y < rows; y += 1) {
    const row = grid[y];
    for (let x = 0; x < row.length; x += 1) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      const drawX = flipX ? offsetX + (cols - 1 - x) * scale : offsetX + x * scale;
      ctx.fillRect(drawX, offsetY + y * scale, scale, scale);
    }
  }
}

export function renderPixelGridToDataUrl(cacheKey, grid, palette, scale = 4) {
  const fullKey = `${cacheKey}:${scale}`;
  if (spriteDataUrlCache.has(fullKey)) {
    return spriteDataUrlCache.get(fullKey);
  }
  if (typeof document === 'undefined' || !Array.isArray(grid) || grid.length === 0) {
    return '';
  }

  const rows = grid.length;
  const cols = grid[0].length;
  const canvas = document.createElement('canvas');
  canvas.width = cols * scale;
  canvas.height = rows * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = false;
  drawPixelGrid(ctx, grid, palette, 0, 0, scale, false);

  const url = canvas.toDataURL('image/png');
  spriteDataUrlCache.set(fullKey, url);
  return url;
}
