// Preloaded 2D Chibi Anime transparent PNG sprites (core focus fishing states)

export const CHIBI_STATES = ['idle', 'walk', 'wait', 'catch'];

const imageCache = new Map();

export function getChibiSpriteUrl(gender = 'female', state = 'idle') {
  const safeGender = gender === 'male' ? 'male' : 'female';
  const safeState = CHIBI_STATES.includes(state) ? state : 'idle';
  return `/assets/focus-fishing/characters/${safeGender}/${safeState}.png`;
}

export function getCachedChibiImage(gender = 'female', state = 'idle') {
  const url = getChibiSpriteUrl(gender, state);
  if (typeof Image === 'undefined') return null;
  let img = imageCache.get(url);
  if (!img) {
    img = new Image();
    img.src = url;
    imageCache.set(url, img);
  }
  return img;
}

export function preloadAllChibiSprites() {
  if (typeof Image === 'undefined') return;
  for (const gender of ['male', 'female']) {
    for (const state of CHIBI_STATES) {
      getCachedChibiImage(gender, state);
    }
  }
}
