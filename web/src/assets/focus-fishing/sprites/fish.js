// 16x12 pixel art sprites for all 12 Fishing Levels

export const FISH_SPRITES = {
  // 1. Cá bảy màu / Cá lòng tong
  fish_lv1: {
    palette: {
      O: '#1e293b',
      B: '#38bdf8',
      T: '#f472b6',
      Y: '#facc15',
      W: '#f8fafc',
      E: '#0f172a'
    },
    grid: [
      '................',
      '......OOOO......',
      '.OO..OBBBBO.....',
      'OTYOOBBBBBBO....',
      'OTYYOBBBWEBO....',
      '.OTYOBBBBBBO....',
      '.OTYOBBBBBO.....',
      '.OO..OBBBO......',
      '......OOOO......',
      '................',
      '................',
      '................'
    ]
  },

  // 2. Cá rô đồng
  fish_lv2: {
    palette: {
      O: '#1c2419',
      D: '#4d7c0f',
      L: '#a3e635',
      S: '#fde047',
      W: '#f8fafc',
      E: '#0f172a'
    },
    grid: [
      '......OOOO......',
      '....OODDDDOO....',
      '..OODDLSDDLDO...',
      '.ODDDDLSDDWEBO..',
      'ODDODDLSDDDDDDO.',
      'OD.ODDLSDDDDDDO.',
      '.O..ODLSDDDDDO..',
      '....OODDDDDDO...',
      '......OOOOOO....',
      '................',
      '................',
      '................'
    ]
  },

  // 3. Cá chép vàng
  fish_lv3: {
    palette: {
      O: '#451a03',
      G: '#f59e0b',
      Y: '#fde047',
      R: '#ea580c',
      W: '#ffffff',
      E: '#111827'
    },
    grid: [
      '......OOOO......',
      '....OORRRROO....',
      '.OO.ORGGGGGGRO..',
      'OYYOOGGYYYYWEGO.',
      '.OYOOGGYYYYGGGO.',
      'OYYOOGGGGGGGGO..',
      '.OO.OORGGGGRO...',
      '......OOOOOO....',
      '.......OYYO.....',
      '................',
      '................',
      '................'
    ]
  },

  // 4. Cá lóc
  fish_lv4: {
    palette: {
      O: '#0f172a',
      D: '#14532d',
      M: '#3f6212',
      L: '#bef264',
      W: '#f8fafc',
      E: '#111827'
    },
    grid: [
      '................',
      '....OOOOOOOO....',
      '.OOODMDMDMDMDO..',
      'ODDOODMDMDMWEDO.',
      'ODLOMMMMMMMMDDO.',
      'ODDOOLLLLLLLLO..',
      '.OOO.OOOOOOOO...',
      '................',
      '................',
      '................',
      '................',
      '................'
    ]
  },

  // 5. Cá trê (with whiskers)
  fish_lv5: {
    palette: {
      O: '#111827',
      B: '#334155',
      L: '#64748b',
      U: '#cbd5e1',
      W: '#f8fafc',
      E: '#09090b'
    },
    grid: [
      '................',
      '....OOOOOOOO....',
      '.OOOBBBBBBBBBO..',
      'OBBOOBBBBBWEBO..',
      '.OBOOBBBBBBBBOO.',
      'OBBOOBLLUUULLOO.',
      '.OO..OOOOOOOO.O.',
      '.............O.O',
      '................',
      '................',
      '................',
      '................'
    ]
  },

  // 6. Cá chẽm
  fish_lv6: {
    palette: {
      O: '#1e293b',
      S: '#94a3b8',
      L: '#e2e8f0',
      D: '#475569',
      W: '#ffffff',
      E: '#0f172a'
    },
    grid: [
      '......OOOO......',
      '....OODDDDOO....',
      '.OO.ODSSSSSSDO..',
      'OSSOODSSSSWEESO.',
      '.OSOOSLLLLLLSSO.',
      'OSSOOSLLLLLLSO..',
      '.OO.OODSSSSDO...',
      '......OOOOOO....',
      '................',
      '................',
      '................',
      '................'
    ]
  },

  // 7. Cá hề / Cá bướm biển
  fish_lv7: {
    palette: {
      O: '#1e1b18',
      A: '#f97316',
      W: '#ffffff',
      D: '#c2410c',
      E: '#0f172a'
    },
    grid: [
      '.....OOOOOO.....',
      '...OOAAWWAAOO...',
      '.OOAAAWWAAWWAO..',
      'OAAOAAWWAAWEAO..',
      'OAAOAAWWAAWWAO..',
      '.OOAAAWWAAWWAO..',
      '...OOAAWWAAOO...',
      '.....OOOOOO.....',
      '................',
      '................',
      '................',
      '................'
    ]
  },

  // 8. Cá nóc gai
  fish_lv8: {
    palette: {
      O: '#422006',
      Y: '#facc15',
      L: '#fef08a',
      B: '#ca8a04',
      W: '#ffffff',
      E: '#111827'
    },
    grid: [
      '....O..OO..O....',
      '...OOYYYYYYOO...',
      '..OYYYYBYYYWEO..',
      '.OYYBYYYYYYYEO..',
      'OYYYYYLLLLLLYYO.',
      '.OYYLLLLLLLLYYO.',
      '..OYYLLLLLLYYO..',
      '...OOYYYYYYOO...',
      '....O..OO..O....',
      '................',
      '................',
      '................'
    ]
  },

  // 9. Cá ngừ vây xanh
  fish_lv9: {
    palette: {
      O: '#0f172a',
      N: '#1d4ed8',
      B: '#3b82f6',
      S: '#e2e8f0',
      Y: '#facc15',
      W: '#ffffff'
    },
    grid: [
      '.....OO.........',
      '....ONNOOOOO....',
      '.OOONBBBBBBBNO..',
      'ONNOOBBBBBBWENO.',
      '.ONOOBSSSSSSSOO.',
      'ONNOOSSSSSSSYO..',
      '.OO..OOOOOOOO...',
      '......OYYO......',
      '................',
      '................',
      '................',
      '................'
    ]
  },

  // 10. Cá kiếm
  fish_lv10: {
    palette: {
      O: '#0f172a',
      B: '#0284c7',
      L: '#7dd3fc',
      S: '#f1f5f9',
      W: '#ffffff',
      E: '#09090b'
    },
    grid: [
      '.....OO.........',
      '....OBBOOO......',
      '.OO.OBBBBBBO....',
      'OBBOOBBBBBWEOOOO',
      '.OBOOBSSSSSSOOOO',
      'OBBOOOSSSSSO....',
      '.OO...OOOOOO....',
      '................',
      '................',
      '................',
      '................',
      '................'
    ]
  },

  // 11. Cá mập đầu búa
  fish_lv11: {
    palette: {
      O: '#0f172a',
      G: '#475569',
      L: '#94a3b8',
      S: '#e2e8f0',
      W: '#ffffff',
      E: '#020617'
    },
    grid: [
      '......OO........',
      '.....OGGO...OO..',
      '.OO..OGGGOOOGEO.',
      'OGGOOGGGGGGGGGO.',
      '.OGOOGLLLLLLGGO.',
      'OGGOOSSSSSSSSO..',
      '.OO...OOOOOGEO..',
      '............OO..',
      '................',
      '................',
      '................',
      '................'
    ]
  },

  // 12. Cá cần câu (Anglerfish)
  fish_lv12: {
    palette: {
      O: '#09090b',
      P: '#312e81',
      M: '#4f46e5',
      G: '#fde047',
      W: '#f8fafc',
      R: '#f43f5e'
    },
    grid: [
      '..........OOOO..',
      '.........O....G.',
      '....OOOOOO...GGG',
      '..OOPPPPPPO...G.',
      '.OPPPPPWMPPO....',
      'OPPPPPPPMMPPO...',
      'OPPPWWWWWWWWPO..',
      '.OPPWWRRRWWPO...',
      '..OOPPPPPPOO....',
      '....OOOOOO......',
      '................',
      '................'
    ]
  }
};

// Fallback fix for fish_lv2 E/B typo -> map B safely in palette too
FISH_SPRITES.fish_lv2.palette.B = '#a3e635';
