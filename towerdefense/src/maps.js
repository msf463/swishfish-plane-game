// SwishFish Maze Wars — 10 Symmetrical Data-Driven Campaign Maps (13x18)
// Legend for ASCII layout strings (13 chars wide x 18 rows tall):
//   'S' = Spawn Zone (top, walkable, unbuildable)
//   'G' = Goal Line (bottom, walkable, unbuildable)
//   '.' = Open Buildable Lagoon Tile
//   '#' = Coral Reef / Rock Island Obstacle (unbuildable, blocks movement)
//   '~' = Swirling Current / Trench Barrier (unbuildable, blocks movement)
//
// All 10 layouts are horizontally symmetrical (col c === col 12-c) so Human and AI compete on identical terrain.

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

  // Group contiguous spawn tiles (for single-spawn vs dual-spawn preview lines)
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
  // LEVEL 1: Wide open arena with 2 minor center coral pillars (teaches basic zig-zag mazing)
  {
    level: 1,
    name: 'Coral Shallows',
    biome: 'lagoon',
    islandSprite: 'atoll',
    tagline: 'Open turquoise waters — build wide zig-zag walls!',
    ai: {
      goldMult: 1.0,
      incomeMult: 1.0,
      thinkInterval: 1.35,
      ecoFocus: 0.42,
      upgradeBias: 0.25,
      wavePushThreshold: 90,
      aggression: 0.35,
      blueprint: [
        // Simple clean serpentine baffles
        { col: 2, row: 4, type: 'coral' }, { col: 3, row: 4, type: 'coral' }, { col: 4, row: 4, type: 'coral' },
        { col: 5, row: 4, type: 'coral' }, { col: 6, row: 4, type: 'storm' }, { col: 7, row: 4, type: 'coral' },
        { col: 8, row: 4, type: 'coral' }, { col: 9, row: 4, type: 'coral' }, { col: 10, row: 4, type: 'coral' },
        { col: 10, row: 8, type: 'coral' }, { col: 9, row: 8, type: 'coral' }, { col: 8, row: 8, type: 'coral' },
        { col: 6, row: 8, type: 'rex' }, { col: 4, row: 8, type: 'coral' }, { col: 3, row: 8, type: 'coral' },
        { col: 2, row: 8, type: 'coral' }, { col: 1, row: 8, type: 'coral' },
        { col: 3, row: 12, type: 'coral' }, { col: 4, row: 12, type: 'coral' }, { col: 5, row: 12, type: 'storm' },
        { col: 6, row: 12, type: 'coral' }, { col: 7, row: 12, type: 'coral' }, { col: 8, row: 12, type: 'coral' },
        { col: 9, row: 12, type: 'coral' }, { col: 10, row: 12, type: 'coral' }, { col: 11, row: 12, type: 'coral' },
      ],
    },
    layout: [
      '....SSSSS....',
      '.............',
      '.............',
      '.............',
      '.............',
      '.............',
      '.....#.#.....',
      '.............',
      '.............',
      '.............',
      '.............',
      '.....#.#.....',
      '.............',
      '.............',
      '.............',
      '.............',
      '.............',
      '....GGGGG....',
    ],
  },

  // LEVEL 2: Wide open arena with minor center pillars & outer reef nibs
  {
    level: 2,
    name: 'Sunlit Atoll',
    biome: 'lagoon',
    islandSprite: 'cove',
    tagline: 'Anchor your zig-zag walls to the coral outcroppings.',
    ai: {
      goldMult: 1.0,
      incomeMult: 1.0,
      thinkInterval: 1.15,
      ecoFocus: 0.46,
      upgradeBias: 0.30,
      wavePushThreshold: 110,
      aggression: 0.42,
      blueprint: [
        { col: 1, row: 4, type: 'coral' }, { col: 2, row: 4, type: 'coral' }, { col: 3, row: 4, type: 'coral' },
        { col: 4, row: 4, type: 'storm' }, { col: 5, row: 4, type: 'coral' }, { col: 6, row: 4, type: 'coral' },
        { col: 7, row: 4, type: 'coral' }, { col: 8, row: 4, type: 'coral' }, { col: 9, row: 4, type: 'coral' },
        { col: 11, row: 7, type: 'coral' }, { col: 10, row: 7, type: 'coral' }, { col: 9, row: 7, type: 'coral' },
        { col: 8, row: 7, type: 'storm' }, { col: 7, row: 7, type: 'coral' }, { col: 6, row: 7, type: 'rex' },
        { col: 5, row: 7, type: 'coral' }, { col: 4, row: 7, type: 'coral' }, { col: 3, row: 7, type: 'coral' },
        { col: 1, row: 11, type: 'coral' }, { col: 2, row: 11, type: 'coral' }, { col: 3, row: 11, type: 'coral' },
        { col: 4, row: 11, type: 'coral' }, { col: 5, row: 11, type: 'storm' }, { col: 6, row: 11, type: 'rex' },
        { col: 7, row: 11, type: 'coral' }, { col: 8, row: 11, type: 'coral' }, { col: 9, row: 11, type: 'coral' },
      ],
    },
    layout: [
      '....SSSSS....',
      '.............',
      '.............',
      '.............',
      '.............',
      '#...........#',
      '.............',
      '.............',
      '......#......',
      '......#......',
      '.............',
      '.............',
      '#...........#',
      '.............',
      '.............',
      '.............',
      '.............',
      '....GGGGG....',
    ],
  },

  // LEVEL 3: Twin lane bottlenecks that merge mid-map
  {
    level: 3,
    name: 'Twin Straits',
    biome: 'reef',
    islandSprite: 'lighthouse',
    tagline: 'Twin bottlenecks merge in the center — build a kill-box!',
    ai: {
      goldMult: 1.0,
      incomeMult: 1.0,
      thinkInterval: 1.0,
      ecoFocus: 0.48,
      upgradeBias: 0.35,
      wavePushThreshold: 130,
      aggression: 0.48,
      blueprint: [
        { col: 4, row: 8, type: 'coral' }, { col: 5, row: 8, type: 'storm' }, { col: 6, row: 8, type: 'rex' },
        { col: 7, row: 8, type: 'coral' }, { col: 8, row: 8, type: 'coral' }, { col: 9, row: 8, type: 'coral' },
        { col: 10, row: 8, type: 'coral' }, { col: 11, row: 8, type: 'coral' },
        { col: 1, row: 11, type: 'coral' }, { col: 2, row: 11, type: 'coral' }, { col: 3, row: 11, type: 'coral' },
        { col: 4, row: 11, type: 'coral' }, { col: 5, row: 11, type: 'coral' }, { col: 6, row: 11, type: 'storm' },
        { col: 7, row: 11, type: 'coral' }, { col: 8, row: 11, type: 'coral' }, { col: 9, row: 11, type: 'coral' },
        { col: 5, row: 14, type: 'rex' }, { col: 6, row: 14, type: 'coral' }, { col: 7, row: 14, type: 'coral' },
        { col: 8, row: 14, type: 'coral' }, { col: 9, row: 14, type: 'coral' }, { col: 10, row: 14, type: 'coral' },
        { col: 11, row: 14, type: 'coral' },
      ],
    },
    layout: [
      '....SSSSS....',
      '.............',
      '.............',
      '.....###.....',
      '##...###...##',
      '##...~~~...##',
      '.....~~~.....',
      '.............',
      '.............',
      '.............',
      '.............',
      '.............',
      '##.........##',
      '##.........##',
      '.............',
      '.............',
      '.............',
      '....GGGGG....',
    ],
  },

  // LEVEL 4: Twin lane bottlenecks with Wishe Lockgate checkpoint
  {
    level: 4,
    name: 'Wishe Lockgate',
    biome: 'reef',
    islandSprite: 'village',
    tagline: 'Funnel both channels around the central sanctuary.',
    ai: {
      goldMult: 1.0,
      incomeMult: 1.0,
      thinkInterval: 0.9,
      ecoFocus: 0.50,
      upgradeBias: 0.38,
      wavePushThreshold: 145,
      aggression: 0.52,
      blueprint: [
        { col: 2, row: 3, type: 'coral' }, { col: 3, row: 3, type: 'coral' },
        { col: 9, row: 3, type: 'coral' }, { col: 10, row: 3, type: 'coral' },
        { col: 1, row: 9, type: 'coral' }, { col: 2, row: 9, type: 'coral' }, { col: 3, row: 9, type: 'storm' },
        { col: 4, row: 9, type: 'coral' }, { col: 5, row: 9, type: 'coral' },
        { col: 7, row: 9, type: 'coral' }, { col: 8, row: 9, type: 'coral' }, { col: 9, row: 9, type: 'storm' },
        { col: 10, row: 9, type: 'coral' }, { col: 11, row: 9, type: 'coral' },
        { col: 6, row: 12, type: 'rex' }, { col: 5, row: 12, type: 'coral' }, { col: 7, row: 12, type: 'coral' },
        { col: 4, row: 12, type: 'coral' }, { col: 8, row: 12, type: 'coral' },
        { col: 3, row: 14, type: 'coral' }, { col: 4, row: 14, type: 'coral' }, { col: 5, row: 14, type: 'storm' },
        { col: 6, row: 14, type: 'coral' }, { col: 7, row: 14, type: 'coral' }, { col: 8, row: 14, type: 'coral' },
      ],
    },
    layout: [
      '....SSSSS....',
      '.............',
      '.............',
      '.....###.....',
      '....#####....',
      '~~~..###..~~~',
      '.............',
      '.............',
      '.....~.~.....',
      '.............',
      '.............',
      '~~~.......~~~',
      '.............',
      '....##.##....',
      '.............',
      '.............',
      '.............',
      '....GGGGG....',
    ],
  },

  // LEVEL 5: Diagonal reef barriers restricting straight horizontal walls
  {
    level: 5,
    name: 'Sunken Reefs',
    biome: 'deep',
    islandSprite: 'pyramid',
    tagline: 'Diagonal coral ridges break up flat walls — weave diagonally!',
    ai: {
      goldMult: 1.0,
      incomeMult: 1.0,
      thinkInterval: 0.82,
      ecoFocus: 0.52,
      upgradeBias: 0.42,
      wavePushThreshold: 165,
      aggression: 0.56,
      blueprint: [
        { col: 4, row: 4, type: 'coral' }, { col: 5, row: 4, type: 'coral' }, { col: 6, row: 4, type: 'storm' },
        { col: 7, row: 4, type: 'coral' }, { col: 8, row: 4, type: 'coral' },
        { col: 5, row: 7, type: 'coral' }, { col: 6, row: 7, type: 'rex' }, { col: 7, row: 7, type: 'coral' },
        { col: 2, row: 9, type: 'coral' }, { col: 3, row: 9, type: 'storm' }, { col: 4, row: 9, type: 'coral' },
        { col: 8, row: 9, type: 'coral' }, { col: 9, row: 9, type: 'storm' }, { col: 10, row: 9, type: 'coral' },
        { col: 4, row: 12, type: 'coral' }, { col: 5, row: 12, type: 'coral' }, { col: 6, row: 12, type: 'rex' },
        { col: 7, row: 12, type: 'coral' }, { col: 8, row: 12, type: 'coral' },
        { col: 2, row: 14, type: 'coral' }, { col: 3, row: 14, type: 'coral' }, { col: 9, row: 14, type: 'coral' },
      ],
    },
    layout: [
      '....SSSSS....',
      '.............',
      '.............',
      '.#.........#.',
      '..#.......#..',
      '...#.....#...',
      '....#...#....',
      '.............',
      '.............',
      '.............',
      '....~...~....',
      '...~.....~...',
      '..~.......~..',
      '.~.........~.',
      '.............',
      '.............',
      '.............',
      '....GGGGG....',
    ],
  },

  // LEVEL 6: Interlocking chevron / diagonal reef ridges
  {
    level: 6,
    name: 'Riptide Chevron',
    biome: 'deep',
    islandSprite: 'atoll',
    tagline: 'Angled riptides demand nimble switchbacks and splash slow.',
    ai: {
      goldMult: 1.0,
      incomeMult: 1.0,
      thinkInterval: 0.74,
      ecoFocus: 0.54,
      upgradeBias: 0.45,
      wavePushThreshold: 185,
      aggression: 0.60,
      blueprint: [
        { col: 2, row: 4, type: 'coral' }, { col: 3, row: 4, type: 'storm' }, { col: 4, row: 4, type: 'coral' },
        { col: 8, row: 4, type: 'coral' }, { col: 9, row: 4, type: 'storm' }, { col: 10, row: 4, type: 'coral' },
        { col: 5, row: 6, type: 'coral' }, { col: 6, row: 6, type: 'rex' }, { col: 7, row: 6, type: 'coral' },
        { col: 3, row: 9, type: 'coral' }, { col: 4, row: 9, type: 'coral' }, { col: 5, row: 9, type: 'storm' },
        { col: 7, row: 9, type: 'storm' }, { col: 8, row: 9, type: 'coral' }, { col: 9, row: 9, type: 'coral' },
        { col: 6, row: 12, type: 'rex' }, { col: 5, row: 13, type: 'coral' }, { col: 7, row: 13, type: 'coral' },
        { col: 3, row: 14, type: 'coral' }, { col: 4, row: 14, type: 'coral' }, { col: 8, row: 14, type: 'coral' },
        { col: 9, row: 14, type: 'coral' },
      ],
    },
    layout: [
      '....SSSSS....',
      '.............',
      '.............',
      '.....~.~.....',
      '....~...~....',
      '...~.....~...',
      '.............',
      '..#.......#..',
      '...#.....#...',
      '....#...#....',
      '.....#.#.....',
      '.............',
      '..~.......~..',
      '.~.........~.',
      '.............',
      '.............',
      '.............',
      '....GGGGG....',
    ],
  },

  // LEVEL 7: Dual spawn corridors & split islands
  {
    level: 7,
    name: 'Split Archipelago',
    biome: 'twilight',
    islandSprite: 'cove',
    tagline: 'Dual spawn gates! Defend both flanks before they converge.',
    ai: {
      goldMult: 1.08,
      incomeMult: 1.08,
      thinkInterval: 0.65,
      ecoFocus: 0.56,
      upgradeBias: 0.50,
      wavePushThreshold: 205,
      aggression: 0.65,
      blueprint: [
        { col: 2, row: 4, type: 'coral' }, { col: 3, row: 4, type: 'storm' }, { col: 4, row: 4, type: 'coral' },
        { col: 8, row: 4, type: 'coral' }, { col: 9, row: 4, type: 'storm' }, { col: 10, row: 4, type: 'coral' },
        { col: 1, row: 7, type: 'coral' }, { col: 2, row: 7, type: 'coral' }, { col: 3, row: 7, type: 'coral' },
        { col: 9, row: 7, type: 'coral' }, { col: 10, row: 7, type: 'coral' }, { col: 11, row: 7, type: 'coral' },
        { col: 6, row: 10, type: 'rex' }, { col: 5, row: 10, type: 'storm' }, { col: 7, row: 10, type: 'storm' },
        { col: 3, row: 12, type: 'coral' }, { col: 4, row: 12, type: 'coral' }, { col: 5, row: 12, type: 'coral' },
        { col: 7, row: 12, type: 'coral' }, { col: 8, row: 12, type: 'coral' }, { col: 9, row: 12, type: 'coral' },
        { col: 6, row: 14, type: 'rex' }, { col: 4, row: 15, type: 'coral' }, { col: 8, row: 15, type: 'coral' },
      ],
    },
    layout: [
      '.SSS.....SSS.',
      '.....###.....',
      '.....###.....',
      '.....~~~.....',
      '.....~~~.....',
      '.....###.....',
      '.....###.....',
      '.............',
      '##.........##',
      '##....#....##',
      '.............',
      '.............',
      '.....~.~.....',
      '.............',
      '.............',
      '.............',
      '.............',
      '....GGGGG....',
    ],
  },

  // LEVEL 8: Dual spawn gates + Moa Moa Trench split islands
  {
    level: 8,
    name: 'Moa Moa Trench',
    biome: 'twilight',
    islandSprite: 'pyramid',
    tagline: 'Abyssal trenches divide the sea into three tactical islands.',
    ai: {
      goldMult: 1.15,
      incomeMult: 1.14,
      thinkInterval: 0.56,
      ecoFocus: 0.58,
      upgradeBias: 0.54,
      wavePushThreshold: 220,
      aggression: 0.70,
      blueprint: [
        { col: 3, row: 3, type: 'coral' }, { col: 4, row: 3, type: 'storm' },
        { col: 8, row: 3, type: 'storm' }, { col: 9, row: 3, type: 'coral' },
        { col: 5, row: 7, type: 'coral' }, { col: 6, row: 7, type: 'rex' }, { col: 7, row: 7, type: 'coral' },
        { col: 2, row: 9, type: 'coral' }, { col: 3, row: 9, type: 'coral' },
        { col: 9, row: 9, type: 'coral' }, { col: 10, row: 9, type: 'coral' },
        { col: 5, row: 11, type: 'storm' }, { col: 6, row: 11, type: 'rex' }, { col: 7, row: 11, type: 'storm' },
        { col: 3, row: 14, type: 'coral' }, { col: 4, row: 14, type: 'coral' }, { col: 5, row: 14, type: 'coral' },
        { col: 7, row: 14, type: 'coral' }, { col: 8, row: 14, type: 'coral' }, { col: 9, row: 14, type: 'coral' },
      ],
    },
    layout: [
      '.SSS.....SSS.',
      '......#......',
      '......#......',
      '.............',
      '..~~.....~~..',
      '..~~..#..~~..',
      '......#......',
      '.............',
      '.............',
      '...~.....~...',
      '...~.....~...',
      '.............',
      '##.........##',
      '##...~~~...##',
      '.............',
      '.............',
      '.............',
      '....GGGGG....',
    ],
  },

  // LEVEL 9: Tight scattered pillars disrupting giant spirals
  {
    level: 9,
    name: 'Basalt Pillars',
    biome: 'volcanic',
    islandSprite: 'volcano',
    tagline: 'Scattered pillars shatter simple spirals — upgrade & relocate!',
    ai: {
      goldMult: 1.22,
      incomeMult: 1.20,
      thinkInterval: 0.45,
      ecoFocus: 0.60,
      upgradeBias: 0.60,
      wavePushThreshold: 240,
      aggression: 0.78,
      blueprint: [
        { col: 4, row: 3, type: 'coral' }, { col: 5, row: 3, type: 'storm' }, { col: 7, row: 3, type: 'storm' }, { col: 8, row: 3, type: 'coral' },
        { col: 6, row: 5, type: 'rex' },
        { col: 2, row: 6, type: 'coral' }, { col: 3, row: 6, type: 'coral' }, { col: 9, row: 6, type: 'coral' }, { col: 10, row: 6, type: 'coral' },
        { col: 5, row: 8, type: 'storm' }, { col: 6, row: 8, type: 'rex' }, { col: 7, row: 8, type: 'storm' },
        { col: 3, row: 10, type: 'coral' }, { col: 4, row: 10, type: 'coral' }, { col: 8, row: 10, type: 'coral' }, { col: 9, row: 10, type: 'coral' },
        { col: 6, row: 12, type: 'rex' }, { col: 5, row: 13, type: 'storm' }, { col: 7, row: 13, type: 'storm' },
        { col: 3, row: 15, type: 'coral' }, { col: 4, row: 15, type: 'coral' }, { col: 8, row: 15, type: 'coral' }, { col: 9, row: 15, type: 'coral' },
      ],
    },
    layout: [
      '....SSSSS....',
      '.............',
      '..#.......#..',
      '.............',
      '....#...#....',
      '.............',
      '.#....#....#.',
      '.............',
      '...#.....#...',
      '.............',
      '.#....~....#.',
      '.............',
      '....#...#....',
      '.............',
      '..#.......#..',
      '.............',
      '.............',
      '....GGGGG....',
    ],
  },

  // LEVEL 10: Final boss caldera — dual spawns + tight volcanic pillar gauntlet
  {
    level: 10,
    name: "Rex's Caldera",
    biome: 'volcanic',
    islandSprite: 'volcano',
    tagline: 'Final Gauntlet! Dual entries & volcanic pillars — master Eco & Micro!',
    ai: {
      goldMult: 1.30,
      incomeMult: 1.28,
      thinkInterval: 0.36,
      ecoFocus: 0.62,
      upgradeBias: 0.68,
      wavePushThreshold: 260,
      aggression: 0.88,
      blueprint: [
        { col: 3, row: 3, type: 'storm' }, { col: 4, row: 3, type: 'coral' },
        { col: 8, row: 3, type: 'coral' }, { col: 9, row: 3, type: 'storm' },
        { col: 6, row: 5, type: 'rex' }, { col: 5, row: 5, type: 'coral' }, { col: 7, row: 5, type: 'coral' },
        { col: 2, row: 7, type: 'coral' }, { col: 3, row: 7, type: 'storm' }, { col: 9, row: 7, type: 'storm' }, { col: 10, row: 7, type: 'coral' },
        { col: 6, row: 9, type: 'rex' }, { col: 5, row: 9, type: 'storm' }, { col: 7, row: 9, type: 'storm' },
        { col: 3, row: 11, type: 'coral' }, { col: 4, row: 11, type: 'coral' }, { col: 8, row: 11, type: 'coral' }, { col: 9, row: 11, type: 'coral' },
        { col: 6, row: 13, type: 'rex' }, { col: 5, row: 14, type: 'storm' }, { col: 7, row: 14, type: 'storm' },
        { col: 4, row: 15, type: 'coral' }, { col: 8, row: 15, type: 'coral' },
      ],
    },
    layout: [
      '.SSS.....SSS.',
      '.....~.~.....',
      '..#.......#..',
      '.............',
      '....#...#....',
      '.............',
      '.~....#....~.',
      '.............',
      '...#.....#...',
      '.............',
      '.#....~....#.',
      '.............',
      '....#...#....',
      '.............',
      '..~.......~..',
      '.............',
      '.............',
      '....GGGGG....',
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
