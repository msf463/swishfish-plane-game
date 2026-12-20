// SwishFish Maze Wars — 10 Compact Symmetrical Campaign Maps (9 cols x 13 rows)
// Bigger, chunkier mobile-friendly tiles (~40px on phones) for snappy cartoon mazing & fast duels!
//   'S' = Spawn Zone (top, walkable, unbuildable)
//   'G' = Goal Sanctuary (bottom, walkable, unbuildable)
//   '.' = Open Buildable Lagoon Tile
//   '#' = Tropical Island / Coral / Volcano Rock (unbuildable)
//   '~' = Swirling Whirlpool / Current Barrier (unbuildable)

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
  // LEVEL 1: Compact open lagoon with 2 gentle side islands (teaches fast zig-zag mazing!)
  {
    level: 1,
    name: 'Coral Shallows',
    biome: 'lagoon',
    islandSprite: 'atoll',
    tagline: 'Cozy tropical lagoon — zig-zag your towers & upgrade attackers to break through!',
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
      wavePushThreshold: 110,
      aggression: 0.38,
      blueprint: [
        { col: 2, row: 3, type: 'coral' }, { col: 3, row: 3, type: 'coral' }, { col: 4, row: 3, type: 'storm' },
        { col: 5, row: 3, type: 'coral' }, { col: 6, row: 3, type: 'coral' },
        { col: 6, row: 7, type: 'coral' }, { col: 5, row: 7, type: 'coral' }, { col: 4, row: 7, type: 'rex' },
        { col: 3, row: 7, type: 'coral' }, { col: 2, row: 7, type: 'coral' },
      ],
    },
    layout: [
      '...SSS...',
      '.........',
      '.........',
      '.........',
      '.........',
      '..#...#..',
      '.........',
      '.........',
      '.........',
      '.........',
      '.........',
      '.........',
      '...GGG...',
    ],
  },

  // LEVEL 2: Sunlit Atoll — center palm rock + edge coral outcrops
  {
    level: 2,
    name: 'Sunlit Atoll',
    biome: 'lagoon',
    islandSprite: 'cove',
    tagline: 'Wrap a zig-zag around the central atoll and unleash Tier 2 Brutes!',
    ai: {
      goldMult: 0.98,
      incomeMult: 0.98,
      thinkInterval: 1.25,
      maxTowers: 10,
      maxTech: 3,
      ecoFocus: 0.50,
      upgradeBias: 0.28,
      wavePushThreshold: 140,
      aggression: 0.50,
      blueprint: [
        { col: 1, row: 3, type: 'coral' }, { col: 2, row: 3, type: 'coral' }, { col: 3, row: 3, type: 'storm' },
        { col: 4, row: 3, type: 'coral' }, { col: 5, row: 3, type: 'coral' }, { col: 6, row: 3, type: 'coral' },
        { col: 7, row: 6, type: 'coral' }, { col: 6, row: 6, type: 'coral' }, { col: 5, row: 6, type: 'rex' },
        { col: 3, row: 8, type: 'coral' }, { col: 4, row: 8, type: 'storm' }, { col: 5, row: 8, type: 'coral' },
      ],
    },
    layout: [
      '...SSS...',
      '.........',
      '.........',
      '.........',
      '#.......#',
      '.........',
      '....#....',
      '.........',
      '#.......#',
      '.........',
      '.........',
      '.........',
      '...GGG...',
    ],
  },

  // LEVEL 3: Twin Straits — twin upper bottlenecks merging into a central kill-box
  {
    level: 3,
    name: 'Twin Straits',
    biome: 'reef',
    islandSprite: 'lighthouse',
    tagline: 'Twin straits merge in the middle — chill packed swarms with Storm Clouds!',
    ai: {
      goldMult: 1.0,
      incomeMult: 1.0,
      thinkInterval: 1.10,
      maxTowers: 11,
      maxTech: 3,
      ecoFocus: 0.52,
      upgradeBias: 0.34,
      wavePushThreshold: 165,
      aggression: 0.55,
      blueprint: [
        { col: 3, row: 6, type: 'coral' }, { col: 4, row: 6, type: 'storm' }, { col: 5, row: 6, type: 'rex' },
        { col: 6, row: 6, type: 'coral' }, { col: 7, row: 6, type: 'coral' },
        { col: 1, row: 9, type: 'coral' }, { col: 2, row: 9, type: 'coral' }, { col: 3, row: 9, type: 'storm' },
        { col: 4, row: 9, type: 'coral' }, { col: 5, row: 9, type: 'coral' }, { col: 6, row: 9, type: 'rex' },
      ],
    },
    layout: [
      '...SSS...',
      '.........',
      '.........',
      '...###...',
      '#..~~~..#',
      '.........',
      '.........',
      '.........',
      '.........',
      '#.......#',
      '.........',
      '.........',
      '...GGG...',
    ],
  },

  // LEVEL 4: Wishe Lockgate — twin upper & lower gates with central current island
  {
    level: 4,
    name: 'Wishe Lockgate',
    biome: 'reef',
    islandSprite: 'village',
    tagline: 'Funnel both channels around the lockgate and send a King Titan!',
    ai: {
      goldMult: 1.0,
      incomeMult: 1.0,
      thinkInterval: 0.98,
      maxTowers: 12,
      maxTech: 4,
      ecoFocus: 0.54,
      upgradeBias: 0.38,
      wavePushThreshold: 190,
      aggression: 0.60,
      blueprint: [
        { col: 2, row: 2, type: 'coral' }, { col: 6, row: 2, type: 'coral' },
        { col: 1, row: 6, type: 'coral' }, { col: 2, row: 6, type: 'storm' }, { col: 3, row: 6, type: 'coral' },
        { col: 5, row: 6, type: 'coral' }, { col: 6, row: 6, type: 'storm' }, { col: 7, row: 6, type: 'coral' },
        { col: 4, row: 8, type: 'rex' }, { col: 3, row: 10, type: 'coral' }, { col: 4, row: 10, type: 'storm' }, { col: 5, row: 10, type: 'coral' },
      ],
    },
    layout: [
      '...SSS...',
      '.........',
      '.........',
      '...###...',
      '~~..#..~~',
      '.........',
      '....~....',
      '.........',
      '~~.....~~',
      '...#.#...',
      '.........',
      '.........',
      '...GGG...',
    ],
  },

  // LEVEL 5: Sunken Reefs — diagonal coral barriers blocking straight flat walls
  {
    level: 5,
    name: 'Sunken Reefs',
    biome: 'deep',
    islandSprite: 'pyramid',
    tagline: 'Diagonal coral reefs — build angled mazes & upgrade your Attack Tier!',
    ai: {
      goldMult: 1.02,
      incomeMult: 1.02,
      thinkInterval: 0.88,
      maxTowers: 13,
      maxTech: 4,
      ecoFocus: 0.56,
      upgradeBias: 0.42,
      wavePushThreshold: 220,
      aggression: 0.64,
      blueprint: [
        { col: 3, row: 3, type: 'coral' }, { col: 4, row: 3, type: 'storm' }, { col: 5, row: 3, type: 'coral' },
        { col: 4, row: 5, type: 'rex' },
        { col: 1, row: 6, type: 'coral' }, { col: 2, row: 6, type: 'storm' }, { col: 6, row: 6, type: 'storm' }, { col: 7, row: 6, type: 'coral' },
        { col: 3, row: 9, type: 'coral' }, { col: 4, row: 9, type: 'rex' }, { col: 5, row: 9, type: 'coral' },
        { col: 2, row: 10, type: 'coral' }, { col: 6, row: 10, type: 'coral' },
      ],
    },
    layout: [
      '...SSS...',
      '.........',
      '.#.....#.',
      '..#...#..',
      '...#.#...',
      '.........',
      '.........',
      '...~.~...',
      '..~...~..',
      '.~.....~.',
      '.........',
      '.........',
      '...GGG...',
    ],
  },

  // LEVEL 6: Riptide Chevron — interlocking chevron whirlpools & reef spikes
  {
    level: 6,
    name: 'Riptide Chevron',
    biome: 'deep',
    islandSprite: 'atoll',
    tagline: 'Chevron riptides speed up straight dashes — slow & snipe!',
    ai: {
      goldMult: 1.05,
      incomeMult: 1.04,
      thinkInterval: 0.80,
      maxTowers: 14,
      maxTech: 4,
      ecoFocus: 0.58,
      upgradeBias: 0.46,
      wavePushThreshold: 245,
      aggression: 0.68,
      blueprint: [
        { col: 2, row: 3, type: 'coral' }, { col: 3, row: 3, type: 'storm' }, { col: 5, row: 3, type: 'storm' }, { col: 6, row: 3, type: 'coral' },
        { col: 4, row: 5, type: 'rex' }, { col: 3, row: 6, type: 'coral' }, { col: 5, row: 6, type: 'coral' },
        { col: 4, row: 8, type: 'storm' }, { col: 2, row: 9, type: 'coral' }, { col: 6, row: 9, type: 'coral' },
        { col: 4, row: 10, type: 'rex' }, { col: 3, row: 10, type: 'coral' }, { col: 5, row: 10, type: 'coral' },
      ],
    },
    layout: [
      '...SSS...',
      '.........',
      '...~.~...',
      '..~...~..',
      '.........',
      '.#.....#.',
      '..#...#..',
      '...#.#...',
      '.........',
      '.~.....~.',
      '.........',
      '.........',
      '...GGG...',
    ],
  },

  // LEVEL 7: Split Archipelago — Dual spawn gates & central dividing reef!
  {
    level: 7,
    name: 'Split Archipelago',
    biome: 'twilight',
    islandSprite: 'cove',
    tagline: 'Dual spawn corridors! Hold both flanks before they converge.',
    ai: {
      goldMult: 1.08,
      incomeMult: 1.08,
      thinkInterval: 0.72,
      maxTowers: 15,
      maxTech: 5,
      ecoFocus: 0.60,
      upgradeBias: 0.50,
      wavePushThreshold: 265,
      aggression: 0.72,
      blueprint: [
        { col: 1, row: 3, type: 'coral' }, { col: 2, row: 3, type: 'storm' },
        { col: 6, row: 3, type: 'storm' }, { col: 7, row: 3, type: 'coral' },
        { col: 2, row: 6, type: 'coral' }, { col: 6, row: 6, type: 'coral' },
        { col: 4, row: 7, type: 'rex' }, { col: 3, row: 8, type: 'storm' }, { col: 5, row: 8, type: 'storm' },
        { col: 2, row: 9, type: 'coral' }, { col: 6, row: 9, type: 'coral' },
        { col: 4, row: 10, type: 'rex' }, { col: 3, row: 10, type: 'coral' }, { col: 5, row: 10, type: 'coral' },
      ],
    },
    layout: [
      '.SS...SS.',
      '....#....',
      '....#....',
      '....~....',
      '....~....',
      '....#....',
      '.........',
      '#.......#',
      '.........',
      '...~.~...',
      '.........',
      '.........',
      '...GGG...',
    ],
  },

  // LEVEL 8: Moa Moa Trench — Dual spawns + deep abyssal trench islands
  {
    level: 8,
    name: 'Moa Moa Trench',
    biome: 'twilight',
    islandSprite: 'pyramid',
    tagline: 'Abyssal trenches split the sea — expect armored Boss pushes!',
    ai: {
      goldMult: 1.14,
      incomeMult: 1.14,
      thinkInterval: 0.62,
      maxTowers: 16,
      maxTech: 5,
      ecoFocus: 0.62,
      upgradeBias: 0.55,
      wavePushThreshold: 275,
      aggression: 0.76,
      blueprint: [
        { col: 2, row: 2, type: 'storm' }, { col: 6, row: 2, type: 'storm' },
        { col: 3, row: 4, type: 'coral' }, { col: 5, row: 4, type: 'coral' },
        { col: 4, row: 6, type: 'rex' }, { col: 3, row: 6, type: 'storm' }, { col: 5, row: 6, type: 'storm' },
        { col: 1, row: 8, type: 'coral' }, { col: 7, row: 8, type: 'coral' },
        { col: 4, row: 9, type: 'rex' }, { col: 3, row: 10, type: 'coral' }, { col: 5, row: 10, type: 'coral' },
      ],
    },
    layout: [
      '.SS...SS.',
      '....#....',
      '.........',
      '.~.....~.',
      '.~..#..~.',
      '.........',
      '.........',
      '..~...~..',
      '.........',
      '#..~~~..#',
      '.........',
      '.........',
      '...GGG...',
    ],
  },

  // LEVEL 9: Basalt Pillars — Tight scattered volcanic pillars
  {
    level: 9,
    name: 'Basalt Pillars',
    biome: 'volcanic',
    islandSprite: 'volcano',
    tagline: 'Scattered lava pillars shatter giant walls — micro upgrades & Bosses!',
    ai: {
      goldMult: 1.20,
      incomeMult: 1.20,
      thinkInterval: 0.52,
      maxTowers: 17,
      maxTech: 5,
      ecoFocus: 0.64,
      upgradeBias: 0.60,
      wavePushThreshold: 280,
      aggression: 0.82,
      blueprint: [
        { col: 3, row: 2, type: 'storm' }, { col: 5, row: 2, type: 'storm' },
        { col: 4, row: 4, type: 'rex' }, { col: 2, row: 4, type: 'coral' }, { col: 6, row: 4, type: 'coral' },
        { col: 3, row: 6, type: 'storm' }, { col: 5, row: 6, type: 'storm' },
        { col: 4, row: 8, type: 'rex' }, { col: 2, row: 8, type: 'coral' }, { col: 6, row: 8, type: 'coral' },
        { col: 3, row: 10, type: 'coral' }, { col: 4, row: 10, type: 'storm' }, { col: 5, row: 10, type: 'coral' },
      ],
    },
    layout: [
      '...SSS...',
      '.........',
      '.#.....#.',
      '...#.#...',
      '.........',
      '.#..~..#.',
      '.........',
      '..#...#..',
      '.........',
      '.#..#..#.',
      '.........',
      '.........',
      '...GGG...',
    ],
  },

  // LEVEL 10: Rex's Caldera — Final volcanic dual-entry gauntlet!
  {
    level: 10,
    name: "Rex's Caldera",
    biome: 'volcanic',
    islandSprite: 'volcano',
    tagline: 'Final Boss Arena! Dual entries & volcanic pillars — unleash King Titans!',
    ai: {
      goldMult: 1.26,
      incomeMult: 1.26,
      thinkInterval: 0.44,
      maxTowers: 18,
      maxTech: 5,
      ecoFocus: 0.66,
      upgradeBias: 0.65,
      wavePushThreshold: 290,
      aggression: 0.88,
      blueprint: [
        { col: 2, row: 2, type: 'storm' }, { col: 6, row: 2, type: 'storm' },
        { col: 4, row: 3, type: 'rex' }, { col: 3, row: 4, type: 'coral' }, { col: 5, row: 4, type: 'coral' },
        { col: 4, row: 6, type: 'rex' }, { col: 2, row: 6, type: 'storm' }, { col: 6, row: 6, type: 'storm' },
        { col: 3, row: 8, type: 'coral' }, { col: 5, row: 8, type: 'coral' },
        { col: 4, row: 9, type: 'rex' }, { col: 3, row: 10, type: 'storm' }, { col: 5, row: 10, type: 'storm' },
      ],
    },
    layout: [
      '.SS...SS.',
      '...~.~...',
      '.#.....#.',
      '.........',
      '.~..#..~.',
      '.........',
      '...#.#...',
      '.........',
      '.#..~..#.',
      '.........',
      '..~...~..',
      '.........',
      '...GGG...',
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
