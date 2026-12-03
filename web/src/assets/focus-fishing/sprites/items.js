// Pixel art sprites for per-minute drops and shop equipment/decor/zones

export const ITEM_SPRITES = {
  // 5 Minute Drop Items
  seaweed: {
    palette: { O: '#14532d', G: '#22c55e', L: '#86efac', D: '#15803d' },
    grid: [
      '....OO....OO....',
      '...OGLO..OGLO...',
      '...OGDO..OGDO...',
      '..OGLO..OGLO....',
      '..OGDO..OGDO..OO',
      '...OGLO..OGLOOGO',
      '...OGDO..OGDOOGO',
      '..OGLO...OGDO...',
      '..OGDO..OGLO....',
      '...OOOOOOOOO....',
      '................',
      '................'
    ]
  },

  torn_boot: {
    palette: { O: '#292524', B: '#78350f', L: '#b45309', H: '#1c1917', S: '#44403c' },
    grid: [
      '.....OOOOOO.....',
      '.....OBLLBO.....',
      '.....OBHHBO.....',
      '.....OBLLBO.....',
      '.....OBBBOO.....',
      '....OBBBBBBOO...',
      '...OBBHHBBBBBO..',
      '...OBBBBBBBBBO..',
      '...OSSSSSSSSSO..',
      '...OOOOOOOOOOO..',
      '................',
      '................'
    ]
  },

  ripped_shirt: {
    palette: { O: '#1e293b', C: '#93c5fd', D: '#3b82f6', W: '#eff6ff', H: '#475569' },
    grid: [
      '..OOOO....OOOO..',
      '.OCCCOOOOOOCCCO.',
      'OCCCCOCCCCOCCCCO',
      'OCDOOCCWWCCODCCO',
      '.OO.OCCCCCCH.OO.',
      '....OCCCHCCO....',
      '....OCDDCCCO....',
      '....OCC.CCDO....',
      '....OC..O.OO....',
      '....O...........',
      '................',
      '................'
    ]
  },

  small_fish: {
    palette: { O: '#1e293b', S: '#38bdf8', L: '#bae6fd', W: '#ffffff', E: '#0f172a' },
    grid: [
      '................',
      '.....OOOOO......',
      '.OO.OSSSSSO.....',
      'OSSOOSLLLWESO...',
      '.OSOOSSSSSSO....',
      'OSSOOSLLSSO.....',
      '.OO..OOOOO......',
      '................',
      '................',
      '................',
      '................',
      '................'
    ]
  },

  gold_necklace: {
    palette: { O: '#713f12', G: '#facc15', Y: '#fef08a', D: '#ca8a04', R: '#ef4444', W: '#ffffff' },
    grid: [
      '....OOOOOOOO....',
      '...OGYOOOOYGO...',
      '..OGOO....OOGO..',
      '..OG........GO..',
      '..OD........DO..',
      '...OGO....OGO...',
      '....OGGGGGGO....',
      '.....OORROO.....',
      '.....ORWROO.....',
      '......OOOO......',
      '................',
      '................'
    ]
  },

  // Shop Rods
  rod_bamboo: {
    palette: { O: '#3f2e18', B: '#ca8a04', L: '#fde047', W: '#e2e8f0', R: '#ef4444' },
    grid: [
      '...........OO...',
      '..........OBO...',
      '.........OBO..W.',
      '........OBO...W.',
      '.......OBO....W.',
      '......OBO.....R.',
      '.....OBO......R.',
      '....OBO.........',
      '...OBO..........',
      '..OLO...........',
      '.OBO............',
      '.OO.............'
    ]
  },
  rod_carbon: {
    palette: { O: '#0f172a', C: '#334155', H: '#94a3b8', A: '#38bdf8', W: '#e2e8f0' },
    grid: [
      '...........OO...',
      '..........OCO...',
      '.........OCO..W.',
      '........OCO...W.',
      '.......OCO....A.',
      '......OCO.....A.',
      '.....OCO........',
      '....OHO.........',
      '...OCO..........',
      '..OAO...........',
      '.OCO............',
      '.OO.............'
    ]
  },
  rod_moonlight: {
    palette: { O: '#1e1b4b', M: '#6366f1', L: '#a5b4fc', C: '#67e8f9', W: '#ffffff' },
    grid: [
      '...........OO...',
      '..........OMO...',
      '.........OMO..W.',
      '........OMO...C.',
      '.......OMO....C.',
      '......OLO.......',
      '.....OMO........',
      '....OMO.........',
      '...OLO..........',
      '..OCO...........',
      '.OMO............',
      '.OO.............'
    ]
  },
  rod_golden: {
    palette: { O: '#451a03', G: '#f59e0b', Y: '#fef08a', R: '#ec4899', W: '#ffffff' },
    grid: [
      '...........OO...',
      '..........OGO...',
      '.........OGO..W.',
      '........OYO...Y.',
      '.......OGO....R.',
      '......OGO.......',
      '.....OYO........',
      '....OGO.........',
      '...OGO..........',
      '..ORO...........',
      '.OGO............',
      '.OO.............'
    ]
  },

  // Shop Chairs
  chair_wood: {
    palette: { O: '#451a03', B: '#92400e', L: '#d97706' },
    grid: [
      '...OO......OO...',
      '...OBO....OBO...',
      '...OBOOOOOOBO...',
      '...OLLLLLLLLO...',
      '...OBOOOOOOBO...',
      '..OOLLLLLLLLOO..',
      '..OBBBBBBBBBBO..',
      '..OO........OO..',
      '..OBO......OBO..',
      '..OBO......OBO..',
      '..OO........OO..',
      '................'
    ]
  },
  chair_camp: {
    palette: { O: '#1e293b', G: '#16a34a', L: '#4ade80', S: '#94a3b8' },
    grid: [
      '..OO........OO..',
      '..OGOOOOOOOOOG..',
      '..OLLLLLLLLLLO..',
      '..OGGGGGGGGGGO..',
      '...OSOOOOOOSO...',
      '..OOLLLLLLLLOO..',
      '..OGGGGGGGGGGO..',
      '...OSO....OSO...',
      '..OSO......OSO..',
      '.OSO........OSO.',
      '.OO..........OO.',
      '................'
    ]
  },
  chair_rattan: {
    palette: { O: '#431407', W: '#ea580c', L: '#fdba74', C: '#fef3c7' },
    grid: [
      '...OOOOOOOOOO...',
      '..OWWWWWWWWWWO..',
      '..OWLLLLLLLLWO..',
      '..OWWWWWWWWWWO..',
      '..OCCCCCCCCCCO..',
      '..OLLLLLLLLLLO..',
      '..OWWWWWWWWWWO..',
      '...OO......OO...',
      '..OWO......OWO..',
      '..OWO......OWO..',
      '..OO........OO..',
      '................'
    ]
  },
  chair_oak_dock: {
    palette: { O: '#292524', B: '#78350f', L: '#d97706', G: '#fbbf24', C: '#991b1b' },
    grid: [
      '..OOOOOOOOOOOO..',
      '..OBGGGGGGGGBO..',
      '..OBCCCCCCCCBO..',
      '..OBCCCCCCCCBO..',
      '..OLLLLLLLLLLO..',
      '.OOBBBBBBBBBBOO.',
      '.OBCCCCCCCCCCBO.',
      '..OO........OO..',
      '..OBO......OBO..',
      '..OBO......OBO..',
      '..OO........OO..',
      '................'
    ]
  },

  // Shop Outfits
  outfit_male_meadow: {
    palette: { O: '#1e293b', S: '#38bdf8', W: '#f8fafc', P: '#475569' },
    grid: [
      '...OOO....OOO...',
      '..OSSSOOOOSSSO..',
      '.OSSSSSWWSSSSSO.',
      '.OSS.SSSSSS.SSO.',
      '..OO.SSSSSS.OO..',
      '.....SSSSSS.....',
      '.....OPPPPO.....',
      '.....OP..PO.....',
      '.....OP..PO.....',
      '.....OO..OO.....',
      '................',
      '................'
    ]
  },
  outfit_male_explorer: {
    palette: { O: '#292524', K: '#d97706', L: '#fcd34d', G: '#3f6212' },
    grid: [
      '...OOO....OOO...',
      '..OKKKOOOOOKKK..',
      '.OKKKKLLLLKKKKO.',
      '.OKG.KKKKKK.GKO.',
      '..OO.KLLLLK.OO..',
      '.....KKKKKK.....',
      '.....OGGGGO.....',
      '.....OG..GO.....',
      '.....OG..GO.....',
      '.....OO..OO.....',
      '................',
      '................'
    ]
  },
  outfit_male_diver: {
    palette: { O: '#0f172a', N: '#1e3a8a', C: '#06b6d4', Y: '#facc15' },
    grid: [
      '...OOO....OOO...',
      '..ONNNOOOONNNO..',
      '.ONNNNCCCCCNO...',
      '.ONN.NNNNNN.NNO.',
      '..OO.NNYYNN.OO..',
      '.....NNNNNN.....',
      '.....ONNNNO.....',
      '.....ON..NO.....',
      '.....OC..CO.....',
      '.....OO..OO.....',
      '................',
      '................'
    ]
  },
  outfit_female_meadow: {
    palette: { O: '#1e293b', G: '#22c55e', W: '#ffffff', B: '#15803d' },
    grid: [
      '...OOO....OOO...',
      '..OWWWOOOOOWWWO.',
      '.OWWWGGGGGGWWWO.',
      '..OO.GGGGGG.OO..',
      '.....GGGGGG.....',
      '....OGBBBBGO....',
      '....OGGGGGGO....',
      '....OGGGGGGO....',
      '.....OO..OO.....',
      '.....OO..OO.....',
      '................',
      '................'
    ]
  },
  outfit_female_pastel: {
    palette: { O: '#3b0764', P: '#f472b6', L: '#fbcfe8', S: '#831843' },
    grid: [
      '...OOO....OOO...',
      '..OPPPPOOOOPPP..',
      '.OPPPPLLLLPPPPO.',
      '.OPP.PPPPPP.PPO.',
      '..OO.PPPPPP.OO..',
      '....OSSSSSSO....',
      '....OSSSSSSO....',
      '.....OO..OO.....',
      '.....OO..OO.....',
      '................',
      '................',
      '................'
    ]
  },
  outfit_female_coral: {
    palette: { O: '#0f172a', T: '#0ea5e9', W: '#f8fafc', R: '#fb7185' },
    grid: [
      '...OOO....OOO...',
      '..OTTTTOOOOTTT..',
      '.OTTTTWWWWTTTTO.',
      '..OO.TTRRTT.OO..',
      '.....TTTTTT.....',
      '....OTTTTTTO....',
      '....OWWWWWWO....',
      '.....OO..OO.....',
      '.....OO..OO.....',
      '................',
      '................',
      '................'
    ]
  },

  // Shop Accessories
  acc_none: {
    palette: { O: '#94a3b8', L: '#cbd5e1' },
    grid: [
      '................',
      '....OOOOOOOO....',
      '...OLLLLLLLLO...',
      '..OL........LO..',
      '..OL........LO..',
      '..OL........LO..',
      '..OL........LO..',
      '...OLLLLLLLLO...',
      '....OOOOOOOO....',
      '................',
      '................',
      '................'
    ]
  },
  acc_straw_hat: {
    palette: { O: '#713f12', Y: '#fde047', G: '#eab308', R: '#ef4444' },
    grid: [
      '................',
      '.....OOOOOO.....',
      '....OYYYYYYO....',
      '....OGGGGGGO....',
      '....ORRRRRRO....',
      '.OOOGGGGGGGGOOO.',
      'OYYYYYYYYYYYYYYO',
      '.OOOOOOOOOOOOOO.',
      '................',
      '................',
      '................',
      '................'
    ]
  },
  acc_scarf: {
    palette: { O: '#7f1d1d', R: '#ef4444', L: '#fca5a5' },
    grid: [
      '................',
      '....OOOOOOOO....',
      '...ORRRRRRRRO...',
      '...ORLLLLLLRO...',
      '....OOOOOOOO....',
      '.....ORRO.......',
      '.....ORLO.......',
      '.....ORRO.......',
      '......OO........',
      '................',
      '................',
      '................'
    ]
  },
  acc_firefly_lamp: {
    palette: { O: '#1e293b', G: '#facc15', W: '#fef9c3', B: '#78350f' },
    grid: [
      '......OOOO......',
      '.....O....O.....',
      '....OBBBBBBO....',
      '....OWGGGGWO....',
      '....OGWWWWGO....',
      '....OWGGGGWO....',
      '....OBBBBBBO....',
      '.....OOOOOO.....',
      '................',
      '................',
      '................',
      '................'
    ]
  },
  acc_worm_bait: {
    palette: { O: '#451a03', B: '#92400e', D: '#78350f', W: '#fb7185', L: '#fda4af' },
    grid: [
      '................',
      '....OOOOOOOO....',
      '...OBBBBBBBBO...',
      '...ODDDDDDDDO...',
      '...ODWWDDLWDO...',
      '...ODDWLLWWDO...',
      '...OBBBBBBBBO...',
      '....OOOOOOOO....',
      '................',
      '................',
      '................',
      '................'
    ]
  },
  acc_corn_bait: {
    palette: { O: '#422006', Y: '#facc15', L: '#fef08a', G: '#22c55e', B: '#a16207' },
    grid: [
      '.....OOOOOO.....',
      '....OYYYYYYO....',
      '...OYYLYYLYYO...',
      '...OYYYYYYYYO...',
      '...OYYLYYLYYO...',
      '...OGGYYYYGGO...',
      '....OGGGGGGO....',
      '.....OOOOOO.....',
      '................',
      '................',
      '................',
      '................'
    ]
  },
  acc_glow_lure: {
    palette: { O: '#0f172a', C: '#22d3ee', W: '#ecfeff', B: '#0284c7', R: '#f43f5e' },
    grid: [
      '......OOOO......',
      '....OOCWWCOO....',
      '...OCWWCCCCBO...',
      '..OCWCCCCCCBBO..',
      '..OBBCCCCCCBOO..',
      '...OOBBBBBO.RO..',
      '.....OOOOO..OO..',
      '................',
      '................',
      '................',
      '................',
      '................'
    ]
  },

  // Shop Decor
  decor_none: {
    palette: { O: '#64748b', G: '#4ade80', D: '#16a34a' },
    grid: [
      '................',
      '................',
      '....O......O....',
      '...OGO....OGO...',
      '..OGDGO..OGDGO..',
      '..OOOOOOOOOOOO..',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................'
    ]
  },
  decor_daisy: {
    palette: { O: '#14532d', W: '#ffffff', Y: '#facc15', G: '#22c55e', B: '#b45309' },
    grid: [
      '.....OO..OO.....',
      '....OWWOWWWO....',
      '....OWYWWYWO....',
      '.....OO..OO.....',
      '......OGGO......',
      '.....OGGGGO.....',
      '....OBBBBBBO....',
      '....OBBBBBBO....',
      '.....OOOOOO.....',
      '................',
      '................',
      '................'
    ]
  },
  decor_bucket: {
    palette: { O: '#451a03', B: '#b45309', L: '#d97706', S: '#94a3b8', W: '#38bdf8' },
    grid: [
      '.....OOOOOO.....',
      '....O......O....',
      '...OSSSSSSSSO...',
      '...OWWWWWWWWO...',
      '...OBLLLLLLBO...',
      '...OSSSSSSSSO...',
      '...OBBBBBBBBO...',
      '...OBLLLLLLBO...',
      '....OOOOOOOO....',
      '................',
      '................',
      '................'
    ]
  },
  decor_lantern: {
    palette: { O: '#1e293b', R: '#f97316', Y: '#fde047', W: '#fff7ed', B: '#78350f' },
    grid: [
      '.....OOOOOO.....',
      '....ORRRRRRO....',
      '....ORYWWYRO....',
      '....ORYWWYRO....',
      '....ORRRRRRO....',
      '......OBBO......',
      '......OBBO......',
      '......OBBO......',
      '.....OOOOOO.....',
      '................',
      '................',
      '................'
    ]
  },
  decor_camp_kettle: {
    palette: { O: '#1e293b', S: '#94a3b8', L: '#e2e8f0', R: '#ef4444', F: '#f97316', Y: '#fde047' },
    grid: [
      '.......LL.......',
      '......LL........',
      '.....OOOOOO.....',
      '....OSSSSSSO....',
      '...OOLLLLLLOO...',
      '....OSSSSSSO....',
      '....OOOOOOOO....',
      '....OYYFFYYO....',
      '...OORRRRRROO...',
      '....OOOOOOOO....',
      '................',
      '................'
    ]
  },

  // Shop Zones
  zone_riverbank: {
    palette: { S: '#bae6fd', M: '#64748b', W: '#e0f2fe', G: '#22c55e', B: '#0284c7' },
    grid: [
      'SSSSSSSSSSSSSSSS',
      'SSSSMMMMSSSSSSMS',
      'SSSMMWWMMSSSMMMS',
      'GGGGMWWMGGGGGGGG',
      'GGGGMWWMGGGGGGGG',
      'BBBBWWWWBBBBBBBB',
      'BBBBBBBBBBBBBBBB',
      'BBBBBBBBBBBBBBBB',
      '................',
      '................',
      '................',
      '................'
    ]
  },
  zone_lotus_pond: {
    palette: { S: '#fed7aa', P: '#f472b6', G: '#16a34a', B: '#0ea5e9', Y: '#fde047' },
    grid: [
      'SSSSSSSSSSSSSSSS',
      'SSSSSSYYYYSSSSSS',
      'SSSSSSSSSSSSSSSS',
      'BBBBBBBBBBBBBBBB',
      'BBGGGGBBPPBBGGGB',
      'BBGGGGBBBBBBGGGB',
      'BBBBBBBBBBBBBBBB',
      'BBBBBBBBBBBBBBBB',
      '................',
      '................',
      '................',
      '................'
    ]
  },
  zone_coral_sea: {
    palette: { S: '#7dd3fc', B: '#0284c7', D: '#0369a1', C: '#fb7185', Y: '#facc15' },
    grid: [
      'SSSSSSSSSSSSSSSS',
      'SSSSSSSSSSSSSSSS',
      'BBBBBBBBBBBBBBBB',
      'BBBBBBBBBBBBBBBB',
      'BBCCBBBBYYBBBBCC',
      'DDCCDDDDYYDDDDCC',
      'DDDDDDDDDDDDDDDD',
      'DDDDDDDDDDDDDDDD',
      '................',
      '................',
      '................',
      '................'
    ]
  },
  zone_abyss_bay: {
    palette: { N: '#0f172a', W: '#fef08a', D: '#1e1b4b', C: '#22d3ee', P: '#818cf8' },
    grid: [
      'NNWNNNNNNWNNNNNN',
      'NNNNNNWNNNNNNWNN',
      'DDDDDDDDDDDDDDDD',
      'DDDCDDDDDDPDDDDD',
      'DDCCCDDDDPPPDDDD',
      'DDDDDDDDDDDDDDDD',
      'DDDDDDDDDDDDDDDD',
      'DDDDDDDDDDDDDDDD',
      '................',
      '................',
      '................',
      '................'
    ]
  }
};
