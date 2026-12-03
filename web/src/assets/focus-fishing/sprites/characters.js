import { drawPixelGrid } from '../spriteRenderer';

const OUTFIT_COLORS = {
  outfit_male_meadow: { shirt: '#38bdf8', shirtDark: '#0284c7', pants: '#334155' },
  outfit_male_explorer: { shirt: '#d97706', shirtDark: '#92400e', pants: '#3f6212' },
  outfit_male_diver: { shirt: '#1e3a8a', shirtDark: '#172554', pants: '#0f172a' },
  outfit_female_meadow: { shirt: '#facc15', shirtDark: '#ca8a04', pants: '#78350f' },
  outfit_female_pastel: { shirt: '#f472b6', shirtDark: '#db2777', pants: '#475569' },
  outfit_female_coral: { shirt: '#0ea5e9', shirtDark: '#0369a1', pants: '#1e293b' }
};

export const ROD_COLORS = {
  rod_bamboo: { shaft: '#92400e', tip: '#fde047', bobber: '#ef4444' },
  rod_carbon: { shaft: '#334155', tip: '#38bdf8', bobber: '#f97316' },
  rod_moonlight: { shaft: '#6366f1', tip: '#a5b4fc', bobber: '#22d3ee' },
  rod_golden: { shaft: '#f59e0b', tip: '#fef08a', bobber: '#ec4899' }
};

export const CHAIR_COLORS = {
  chair_wood: { main: '#92400e', highlight: '#d97706', dark: '#451a03' },
  chair_camp: { main: '#16a34a', highlight: '#4ade80', dark: '#1e293b' },
  chair_rattan: { main: '#ea580c', highlight: '#fdba74', dark: '#431407' },
  chair_oak_dock: { main: '#78350f', highlight: '#fbbf24', dark: '#292524' }
};

// 16x20 Chibi RPG pixel character grids (facing right; flipX=true faces left)
const STAND_IDLE_0 = [
  '.....OOOOOO.....',
  '....OHHHHHHO....',
  '...OHHHHHHHHO...',
  '...OHHSSSSSHHO..',
  '...OHSEESSEESHO.',
  '...OHSSSSSSSSHO.',
  '....OHSSSSSSHO..',
  '.....OOSSSSOO...',
  '....OOTTTTTTOO..',
  '...OOSTTTTTSOO..',
  '...OS.TTTTTT.SO.',
  '......OPPPPO....',
  '.....OPP..PPO...',
  '.....OBO..OBO...',
  '.....OOO..OOO...',
  '................'
];

const STAND_WALK_0 = [
  '.....OOOOOO.....',
  '....OHHHHHHO....',
  '...OHHHHHHHHO...',
  '...OHHSSSSSHHO..',
  '...OHSEESSEESHO.',
  '...OHSSSSSSSSHO.',
  '....OHSSSSSSHO..',
  '.....OOSSSSOO...',
  '....OOTTTTTTOO..',
  '...OOSTTTTTSOO..',
  '......TTTTTT....',
  '.....OPPPPPO....',
  '....OPP...PPO...',
  '...OBO.....OBO..',
  '...OOO.....OOO..',
  '................'
];

const STAND_WALK_1 = [
  '................',
  '.....OOOOOO.....',
  '....OHHHHHHO....',
  '...OHHHHHHHHO...',
  '...OHHSSSSSHHO..',
  '...OHSEESSEESHO.',
  '...OHSSSSSSSSHO.',
  '....OHSSSSSSHO..',
  '.....OOSSSSOO...',
  '....OOTTTTTTOO..',
  '.....OTTTTTTO...',
  '.....OPPPPPO....',
  '......OP..PO....',
  '......OB..BO....',
  '......OO..OO....',
  '................'
];

const SIT_FISHING = [
  '.....OOOOOO.....',
  '....OHHHHHHO....',
  '...OHHHHHHHHO...',
  '...OHHSSSSSHHO..',
  '...OHSEESSEESHO.',
  '...OHSSSSSSSSHO.',
  '....OHSSSSSSHO..',
  '.....OOSSSSOO...',
  '....OOTTTTTTOO..',
  '....OSTTTTTTSSO.',
  '.....OTTTTTT.SS.',
  '....OOPPPPPPO...',
  '..........PPO...',
  '..........BBO...',
  '..........OO....',
  '................'
];

const SIT_CATCHING = [
  '.....OOOOOO.....',
  '....OHHHHHHO....',
  '...OHHHHHHHHO...',
  '...OHHSSSSSHHO..',
  '...OHSEESSEESHO.',
  '...OHSSSSSSSSHO.',
  '....OHSSSSSSHO..',
  '.....OOSSSSOO...',
  '...OOOTTTTTTOO..',
  '..OO.STTTTTTS...',
  '.....OTTTTTT....',
  '....OOPPPPPPO...',
  '..........PPO...',
  '..........BBO...',
  '..........OO....',
  '................'
];

const REST_TEA = [
  '.....OOOOOO.....',
  '....OHHHHHHO....',
  '...OHHHHHHHHO...',
  '...OHHSSSSSHHO..',
  '...OHSEESSEESHO.',
  '...OHSSSSSSSSHO.',
  '....OHSSSSSSHO..',
  '.....OOSSSSOO...',
  '....OOTTTTTTOO..',
  '...OOSTTTTTSOO..',
  '.....OTTTTTTSW..',
  '.....OPPPPPO.W..',
  '.....OPP..PPO...',
  '.....OBO..OBO...',
  '.....OOO..OOO...',
  '................'
];

const FEMALE_HAIR_BOW = [
  '....RRR..RRR....',
  '....RRCCCCRR....'
];

const FEMALE_LONG_HAIR = [
  '...OHHHHHHHHO...',
  '..OHHHHHHHHHHO..',
  '..OH........HO..'
];

const STRAW_HAT_GRID = [
  '.....YYYYYY.....',
  '....YGGGGGGY....',
  '...YRRRRRRRRY...',
  '.YYYYYYYYYYYYYY.'
];

/**
 * Draws a chibi RPG pixel character onto a canvas context at pixel coordinates (x, y).
 */
export function drawPixelCharacter(
  ctx,
  {
    x,
    y,
    scale = 3,
    gender = 'female',
    pose = 'idle',
    frame = 0,
    equippedItems = {},
    bobOffsetY = 0,
    flipX = false
  }
) {
  const outfitId = gender === 'male' ? equippedItems.outfit_male : equippedItems.outfit_female;
  const outfit =
    OUTFIT_COLORS[outfitId] ||
    (gender === 'male' ? OUTFIT_COLORS.outfit_male_meadow : OUTFIT_COLORS.outfit_female_meadow);

  const palette = {
    O: '#1e1b18',
    H: gender === 'female' ? '#ea580c' : '#334155',
    S: '#fed7aa',
    E: '#111827',
    T: outfit.shirt,
    P: outfit.pants,
    B: '#78350f',
    W: '#ffffff',
    Y: '#fde047',
    G: '#eab308',
    R: '#0d9488',
    C: '#5eead4'
  };

  let grid = STAND_IDLE_0;
  if (pose === 'walking') {
    grid = frame % 2 === 0 ? STAND_WALK_0 : STAND_WALK_1;
  } else if (pose === 'sitting' || pose === 'fishing') {
    grid = SIT_FISHING;
  } else if (pose === 'catching') {
    grid = SIT_CATCHING;
  } else if (pose === 'resting') {
    grid = REST_TEA;
  }

  const py = Math.round(y + bobOffsetY);

  // Soft isometric ground shadow under character
  ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.beginPath();
  ctx.ellipse(x + 8 * scale, y + 14.5 * scale, 6.2 * scale, 2.2 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  drawPixelGrid(ctx, grid, palette, x, py, scale, flipX);

  if (gender === 'female') {
    drawPixelGrid(ctx, FEMALE_LONG_HAIR, palette, x, py + 2 * scale, scale, flipX);
    if (equippedItems.accessory !== 'acc_straw_hat') {
      drawPixelGrid(ctx, FEMALE_HAIR_BOW, palette, x, py - 1 * scale, scale, flipX);
    }
  }

  if (equippedItems.accessory === 'acc_scarf') {
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(x + 5 * scale, py + 7 * scale, 6 * scale, 1.3 * scale);
  }

  if (equippedItems.accessory === 'acc_straw_hat') {
    drawPixelGrid(ctx, STRAW_HAT_GRID, palette, x, py - 2 * scale, scale, flipX);
  }

  if (pose === 'resting') {
    ctx.fillStyle = '#d97706';
    const cupX = flipX ? x + 2 * scale : x + 12 * scale;
    ctx.fillRect(cupX, py + 10 * scale, 2 * scale, 2 * scale);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    const steamY = frame % 2 === 0 ? py + 7 * scale : py + 6 * scale;
    ctx.fillRect(cupX, steamY, 1 * scale, 2 * scale);
  }
}
