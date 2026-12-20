// SwishFish Maze Wars — 10 Distinct Maze-Like Cartoon Cave & Rocky Landscape Maps (9x13)
// Every level features its own unique biome, rocky cliff walls, chasms/rivers/lava,
// built-in maze corridors, and symmetrical open chambers for creative tower mazing!
//   'S' = Spawn Gate (top, walkable, unbuildable)
//   'G' = Goal Sanctuary (bottom, walkable, unbuildable)
//   '.' = Open Buildable Floor Tile
//   '#' = Connected Cartoon Rock / Cave Wall / Cliff / Crystal Ridge (unbuildable)
//   '~' = Connected Animated Cave River / Chasm / Ice Crevasse / Magma Pool (unbuildable)

import { GRID_COLS, GRID_ROWS, TILE } from './constants.js';

function parseLayout(rows) {
  if (rows.length !== GRID_ROWS) {
    throw new Error(`Expected ${GRID_ROWS} rows, got ${rows.length}`);
  }
  const grid = [];
  const spawnTiles = [];
  const goalTiles = [];

  for (let r = 0; r < GRID_ROWS; r++) {
    const line = rows[r];
    if (line.length !== GRID_COLS) {
      throw new Error(`Row ${r} expected ${GRID_COLS} cols, got ${line.length}`);
    }
    const rowArr = new Uint8Array(GRID_COLS);
    for (let c = 0; c < GRID_COLS; c++) {
      const ch = line[c];
      let t = TILE.EMPTY;
      if (ch === '#') t = TILE.ROCK;
      else if (ch === '~') t = TILE.CURRENT;
      else if (ch === 'S') {
        t = TILE.SPAWN;
        spawnTiles.push({ col: c, row: r });
      } else if (ch === 'G') {
        t = TILE.GOAL;
        goalTiles.push({ col: c, row: r });
      }
      rowArr[c] = t;
    }
    grid.push(rowArr);
  }

  const spawnGroups = [];
  let curGroup = [];
  for (let i = 0; i < spawnTiles.length; i++) {
    const sp = spawnTiles[i];
    if (
      curGroup.length === 0 ||
      (curGroup[curGroup.length - 1].row === sp.row &&
        curGroup[curGroup.length - 1].col + 1 === sp.col)
    ) {
      curGroup.push(sp);
    } else {
      spawnGroups.push(curGroup);
      curGroup = [sp];
    }
  }
  if (curGroup.length) spawnGroups.push(curGroup);

  return { grid, spawnTiles, goalTiles, spawnGroups };
}

const RAW_MAPS = [
  // LEVEL 1: CRYSTAL CAVE — Cozy cartoon Swishfish crystal cavern with sculpted rocky baffles!
  {
    level: 1,
    name: 'Crystal Cave',
    biome: 'cave',
    tagline: 'Mossy crystal cavern! Connect towers between rock walls to extend the cave maze.',
    ai: {
      goldMult: 0.85,
      incomeMult: 0.85,
      thinkInterval: 1.55,
      maxTowers: 6,
      maxTowerLevel: 1,
      maxTech: 1,
      allowBoss: false,
      ecoFocus: 0.50,
      upgradeBias: 0.10,
      wavePushThreshold: 115,
      aggression: 0.38,
      blueprint: [
        { col: 1, row: 3, type: 'coral' }, { col: 2, row: 3, type: 'coral' },
        { col: 3, row: 5, type: 'coral' }, { col: 4, row: 5, type: 'storm' }, { col: 5, row: 5, type: 'coral' },
        { col: 6, row: 8, type: 'coral' }, { col: 7, row: 8, type: 'coral' },
        { col: 4, row: 10, type: 'rex' },
      ],
    },
    layout: [
      '##.SSS.##',
      '#.......#',
      '.........',
      '...###...',
      '.........',
      '##.....##',
      '#.......#',
      '.........',
      '...###...',
      '.........',
      '#.......#',
      '#.......#',
      '##.GGG.##',
    ],
  },

  // LEVEL 2: WISHE MINE SHAFT — Golden underground mine with twin crystal galleries!
  {
    level: 2,
    name: 'Wishe Mine',
    biome: 'mine',
    tagline: 'Golden crystal mine shafts! Funnel attackers through the twin timber galleries.',
    ai: {
      goldMult: 0.96,
      incomeMult: 0.96,
      thinkInterval: 1.28,
      maxTowers: 9,
      maxTowerLevel: 2,
      maxTech: 2,
      allowBoss: false,
      ecoFocus: 0.50,
      upgradeBias: 0.26,
      wavePushThreshold: 140,
      aggression: 0.48,
      blueprint: [
        { col: 2, row: 2, type: 'coral' }, { col: 6, row: 2, type: 'coral' },
        { col: 4, row: 4, type: 'storm' }, { col: 2, row: 5, type: 'coral' }, { col: 6, row: 5, type: 'coral' },
        { col: 4, row: 7, type: 'rex' }, { col: 2, row: 8, type: 'storm' }, { col: 6, row: 8, type: 'coral' },
        { col: 4, row: 10, type: 'coral' },
      ],
    },
    layout: [
      '##.SSS.##',
      '#.......#',
      '...###...',
      '#..###..#',
      '#.......#',
      '##.....##',
      '...~#~...',
      '##.....##',
      '#.......#',
      '#..###..#',
      '.........',
      '#.......#',
      '##.GGG.##',
    ],
  },

  // LEVEL 3: MOSSY GROTTO — Underground glowing cave pools & winding rocky tunnels!
  {
    level: 3,
    name: 'Mossy Grotto',
    biome: 'grotto',
    tagline: 'Glowing cave pools force tight rocky bends — Storm Clouds shine here!',
    ai: {
      goldMult: 1.0,
      incomeMult: 1.0,
      thinkInterval: 1.12,
      maxTowers: 10,
      maxTowerLevel: 2,
      maxTech: 3,
      allowBoss: false,
      ecoFocus: 0.52,
      upgradeBias: 0.34,
      wavePushThreshold: 165,
      aggression: 0.54,
      blueprint: [
        { col: 2, row: 1, type: 'coral' }, { col: 6, row: 1, type: 'coral' },
        { col: 4, row: 4, type: 'storm' }, { col: 3, row: 4, type: 'coral' }, { col: 5, row: 4, type: 'coral' },
        { col: 4, row: 7, type: 'rex' }, { col: 2, row: 8, type: 'storm' }, { col: 6, row: 8, type: 'coral' },
        { col: 3, row: 10, type: 'coral' }, { col: 5, row: 10, type: 'coral' },
      ],
    },
    layout: [
      '##.SSS.##',
      '.........',
      '##.~~~.##',
      '##.....##',
      '.........',
      '#..###..#',
      '#..~~~..#',
      '.........',
      '##.....##',
      '##..#..##',
      '.........',
      '#.......#',
      '##.GGG.##',
    ],
  },

  // LEVEL 4: SUNSTONE CANYON — Vibrant red-rock mesa cliffs & canyon river switchbacks!
  {
    level: 4,
    name: 'Sunstone Canyon',
    biome: 'canyon',
    tagline: 'Red-rock canyon walls & rushing river bends — lock down the center gorge!',
    ai: {
      goldMult: 1.0,
      incomeMult: 1.0,
      thinkInterval: 0.98,
      maxTowers: 11,
      maxTowerLevel: 2,
      maxTech: 3,
      allowBoss: true,
      ecoFocus: 0.54,
      upgradeBias: 0.38,
      wavePushThreshold: 190,
      aggression: 0.60,
      blueprint: [
        { col: 3, row: 2, type: 'coral' }, { col: 5, row: 2, type: 'coral' },
        { col: 4, row: 4, type: 'storm' }, { col: 2, row: 5, type: 'coral' }, { col: 6, row: 5, type: 'coral' },
        { col: 4, row: 6, type: 'rex' }, { col: 3, row: 8, type: 'storm' }, { col: 5, row: 8, type: 'coral' },
        { col: 2, row: 10, type: 'coral' }, { col: 6, row: 10, type: 'coral' }, { col: 4, row: 10, type: 'rex' },
      ],
    },
    layout: [
      '##.SSS.##',
      '#.......#',
      '##.....##',
      '~~~.#.~~~',
      '#.......#',
      '...#.#...',
      '#.......#',
      '###...###',
      '#.......#',
      '~~..#..~~',
      '.........',
      '##.....##',
      '##.GGG.##',
    ],
  },

  // LEVEL 5: FROSTBITE CAVERN — Sparkling cartoon ice cave with diagonal glacial ridges!
  {
    level: 5,
    name: 'Frostbite Cave',
    biome: 'ice_cave',
    tagline: 'Glacial ice ridges carve diagonal passages — stack slow & sniper towers!',
    ai: {
      goldMult: 1.02,
      incomeMult: 1.02,
      thinkInterval: 0.88,
      maxTowers: 12,
      maxTowerLevel: 3,
      maxTech: 4,
      allowBoss: true,
      ecoFocus: 0.56,
      upgradeBias: 0.42,
      wavePushThreshold: 215,
      aggression: 0.64,
      blueprint: [
        { col: 4, row: 2, type: 'storm' }, { col: 3, row: 3, type: 'coral' }, { col: 5, row: 3, type: 'coral' },
        { col: 4, row: 5, type: 'rex' }, { col: 2, row: 6, type: 'storm' }, { col: 6, row: 6, type: 'storm' },
        { col: 4, row: 7, type: 'coral' }, { col: 3, row: 9, type: 'coral' }, { col: 5, row: 9, type: 'coral' },
        { col: 4, row: 10, type: 'rex' },
      ],
    },
    layout: [
      '##.SSS.##',
      '#.......#',
      '##.....##',
      '.##...##.',
      '..#...#..',
      '#.......#',
      '...~.~...',
      '#.......#',
      '..#...#..',
      '.##...##.',
      '#.......#',
      '##.....##',
      '##.GGG.##',
    ],
  },

  // LEVEL 6: SUNKEN TEMPLE RUINS — Ancient stone labyrinth with symmetrical pillar rooms!
  {
    level: 6,
    name: 'Sunken Ruins',
    biome: 'ruins',
    tagline: 'Ancient stone temple labyrinth! Turn the sunken chambers into a kill-maze.',
    ai: {
      goldMult: 1.05,
      incomeMult: 1.04,
      thinkInterval: 0.80,
      maxTowers: 13,
      maxTowerLevel: 3,
      maxTech: 4,
      allowBoss: true,
      ecoFocus: 0.58,
      upgradeBias: 0.46,
      wavePushThreshold: 235,
      aggression: 0.68,
      blueprint: [
        { col: 2, row: 2, type: 'coral' }, { col: 6, row: 2, type: 'coral' },
        { col: 4, row: 3, type: 'storm' }, { col: 3, row: 5, type: 'coral' }, { col: 5, row: 5, type: 'coral' },
        { col: 3, row: 6, type: 'rex' }, { col: 2, row: 7, type: 'storm' }, { col: 6, row: 7, type: 'storm' },
        { col: 4, row: 9, type: 'rex' }, { col: 3, row: 10, type: 'coral' }, { col: 5, row: 10, type: 'coral' },
      ],
    },
    layout: [
      '##.SSS.##',
      '#.......#',
      '...#.#...',
      '##.....##',
      '~..#.#..~',
      '#.......#',
      '##..~..##',
      '#.......#',
      '~..#.#..~',
      '##.....##',
      '.........',
      '#.......#',
      '##.GGG.##',
    ],
  },

  // LEVEL 7: BIOLUMINESCENT GROTTO — Moa Moa's dual-tunnel glowing crystal cave!
  {
    level: 7,
    name: 'Moa Grotto',
    biome: 'moa_grotto',
    tagline: 'Dual glowing cave tunnels! Defend both crystal flanks before they merge.',
    ai: {
      goldMult: 1.08,
      incomeMult: 1.08,
      thinkInterval: 0.72,
      maxTowers: 14,
      maxTowerLevel: 3,
      maxTech: 5,
      allowBoss: true,
      ecoFocus: 0.60,
      upgradeBias: 0.50,
      wavePushThreshold: 250,
      aggression: 0.72,
      blueprint: [
        { col: 2, row: 2, type: 'storm' }, { col: 6, row: 2, type: 'storm' },
        { col: 1, row: 4, type: 'coral' }, { col: 7, row: 4, type: 'coral' },
        { col: 4, row: 6, type: 'rex' }, { col: 3, row: 7, type: 'storm' }, { col: 5, row: 7, type: 'storm' },
        { col: 2, row: 9, type: 'coral' }, { col: 6, row: 9, type: 'coral' },
        { col: 4, row: 9, type: 'rex' },
      ],
    },
    layout: [
      '#.SS#SS.#',
      '#...#...#',
      '....#....',
      '##..~..##',
      '....#....',
      '#..###..#',
      '.........',
      '##.....##',
      '#..~.~..#',
      '.........',
      '##..#..##',
      '#.......#',
      '##.GGG.##',
    ],
  },

  // LEVEL 8: STORMPEAK CRAGS — Jagged high-mountain rock passes & swirling wind chasms!
  {
    level: 8,
    name: 'Stormpeak Crags',
    biome: 'storm_crags',
    tagline: 'Narrow mountain passes above the clouds — watch for dual Boss raids!',
    ai: {
      goldMult: 1.14,
      incomeMult: 1.14,
      thinkInterval: 0.62,
      maxTowers: 15,
      maxTowerLevel: 3,
      maxTech: 5,
      allowBoss: true,
      ecoFocus: 0.62,
      upgradeBias: 0.55,
      wavePushThreshold: 265,
      aggression: 0.76,
      blueprint: [
        { col: 2, row: 2, type: 'storm' }, { col: 6, row: 2, type: 'storm' },
        { col: 3, row: 4, type: 'coral' }, { col: 5, row: 4, type: 'coral' },
        { col: 4, row: 5, type: 'rex' }, { col: 2, row: 7, type: 'storm' }, { col: 6, row: 7, type: 'storm' },
        { col: 4, row: 7, type: 'rex' }, { col: 3, row: 10, type: 'coral' }, { col: 5, row: 10, type: 'coral' },
      ],
    },
    layout: [
      '#.SS#SS.#',
      '....#....',
      '#~.....~#',
      '#...#...#',
      '##.....##',
      '..~...~..',
      '###...###',
      '.........',
      '##..#..##',
      '~.......~',
      '.........',
      '##.....##',
      '##.GGG.##',
    ],
  },

  // LEVEL 9: MAGMA TUNNELS — Winding underground lava chambers & obsidian pillars!
  {
    level: 9,
    name: 'Magma Tunnels',
    biome: 'magma_cave',
    tagline: 'Bubbling lava tunnels wind tightly — upgrade Rex snipers & push Tier 4-5!',
    ai: {
      goldMult: 1.20,
      incomeMult: 1.20,
      thinkInterval: 0.52,
      maxTowers: 16,
      maxTowerLevel: 3,
      maxTech: 5,
      allowBoss: true,
      ecoFocus: 0.64,
      upgradeBias: 0.60,
      wavePushThreshold: 275,
      aggression: 0.82,
      blueprint: [
        { col: 3, row: 2, type: 'storm' }, { col: 5, row: 2, type: 'storm' },
        { col: 4, row: 3, type: 'rex' }, { col: 2, row: 5, type: 'coral' }, { col: 6, row: 5, type: 'coral' },
        { col: 4, row: 6, type: 'storm' }, { col: 3, row: 8, type: 'coral' }, { col: 5, row: 8, type: 'coral' },
        { col: 4, row: 8, type: 'rex' }, { col: 2, row: 10, type: 'storm' }, { col: 6, row: 10, type: 'storm' },
      ],
    },
    layout: [
      '##.SSS.##',
      '#.......#',
      '##..~..##',
      '.#.....#.',
      '~..#.#..~',
      '#.......#',
      '##.....##',
      '~..~~~..~',
      '#.......#',
      '.#..#..#.',
      '.........',
      '##.....##',
      '##.GGG.##',
    ],
  },

  // LEVEL 10: REX'S VOLCANIC CALDERA — Ultimate twin-tunnel volcanic cave labyrinth!
  {
    level: 10,
    name: "Rex's Caldera",
    biome: 'caldera',
    tagline: 'Final Volcanic Labyrinth! Dual magma gates & obsidian crags — unleash Tier 5 Titans!',
    ai: {
      goldMult: 1.26,
      incomeMult: 1.26,
      thinkInterval: 0.44,
      maxTowers: 17,
      maxTowerLevel: 3,
      maxTech: 5,
      allowBoss: true,
      ecoFocus: 0.66,
      upgradeBias: 0.65,
      wavePushThreshold: 285,
      aggression: 0.88,
      blueprint: [
        { col: 2, row: 2, type: 'storm' }, { col: 6, row: 2, type: 'storm' },
        { col: 4, row: 3, type: 'rex' }, { col: 3, row: 5, type: 'storm' }, { col: 5, row: 5, type: 'storm' },
        { col: 4, row: 6, type: 'rex' }, { col: 2, row: 8, type: 'coral' }, { col: 6, row: 8, type: 'coral' },
        { col: 4, row: 9, type: 'rex' }, { col: 3, row: 10, type: 'storm' }, { col: 5, row: 10, type: 'storm' },
      ],
    },
    layout: [
      '#.SS~SS.#',
      '#...#...#',
      '##.....##',
      '~..#.#..~',
      '#.......#',
      '##..~..##',
      '.........',
      '#~..#..~#',
      '#.......#',
      '##.#.#.##',
      '.........',
      '##.....##',
      '##.GGG.##',
    ],
  },
];

export const MAPS = RAW_MAPS.map((raw) => {
  const parsed = parseLayout(raw.layout);
  return {
    ...raw,
    grid: parsed.grid,
    spawnTiles: parsed.spawnTiles,
    goalTiles: parsed.goalTiles,
    spawnGroups: parsed.spawnGroups,
  };
});
