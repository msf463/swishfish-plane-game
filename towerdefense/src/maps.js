// SwishFish Maze Wars — 10 Distinct Cartoon World Maps with Unique Terrain Challenges (9x13)
// ASCII Map Legend:
//   'S' = Spawn Gate (walkable, unbuildable)
//   'G' = Goal Treasure Sanctuary (walkable, unbuildable)
//   '.' = Open Buildable Floor Tile
//   '#' = Solid Obstacle (Cave Cliff / Palm Trees / Giant Mushrooms / Sky Marble / Lava Spires)
//   '~' = Hazard Chasm (River / Swamp Pool / Sky Clouds / Bubbling Magma)
//   '*' = POWER SHRINE (Buildable! Towers here gain +30% DMG & +20% Range!)
//   '>' = SPEED BOOST PAD (Walkable, unbuildable: Enemies rush +55% faster!)
//   '+' = HEALING SPRING (Walkable, unbuildable: Enemies regen +8% HP/sec — maze around it!)

import { GRID_COLS, GRID_ROWS, TILE } from './constants.js';
import { SUPABASE_CONFIG } from '../../src/config.js';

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
      else if (ch === '*') t = TILE.POWER;
      else if (ch === '>') t = TILE.BOOST;
      else if (ch === '+') t = TILE.HEAL;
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
  // LEVEL 1: CRYSTAL CAVE — Classic purple crystal cavern + 2 Golden Power Shrines!
  {
    level: 1,
    name: 'Crystal Cave',
    biome: 'cave',
    challenge: '✨ Build towers on Gold Shrines (*) for +30% DMG & +20% Range!',
    tagline: 'Open crystal cavern — claim the 2 Power Shrines & weave your maze!',
    tip: 'Place your first towers on the two Gold Shrines, then zig-zag Cloud Shooters across the cavern to stretch the path.',
    ai: {
      goldMult: 0.85,
      incomeMult: 0.85,
      thinkInterval: 1.55,
      maxTowers: 6,
      maxTowerLevel: 1,
      maxUnitLevel: 1,
      allowBoss: false,
      ecoFocus: 0.50,
      upgradeBias: 0.10,
      wavePushThreshold: 115,
      aggression: 0.38,
      blueprint: [
        { col: 3, row: 5, type: 'storm' }, { col: 5, row: 5, type: 'coral' },
        { col: 1, row: 3, type: 'coral' }, { col: 2, row: 3, type: 'coral' },
        { col: 4, row: 5, type: 'coral' }, { col: 6, row: 8, type: 'coral' },
        { col: 7, row: 8, type: 'coral' }, { col: 4, row: 10, type: 'rex' },
      ],
    },
    layout: [
      '##.SSS.##',
      '#.......#',
      '.........',
      '...###...',
      '.........',
      '##.*.*.##',
      '#.......#',
      '.........',
      '...###...',
      '.........',
      '#.......#',
      '#.......#',
      '##.GGG.##',
    ],
  },

  // LEVEL 2: TIKI PALM JUNGLE — Lush tropical palm forest with flank Speed Gust Pads!
  {
    level: 2,
    name: 'Palm Jungle',
    biome: 'jungle',
    challenge: '⚡ Wind Gust Pads (>) boost enemy speed +55% — block the fast flanks!',
    tagline: 'Tropical palm jungle! Force enemies off the fast windy side trails.',
    tip: 'Wall off the outer Wind Gust lanes early so attackers are forced through the slow center under your Gold Shrine tower.',
    ai: {
      goldMult: 0.96,
      incomeMult: 0.96,
      thinkInterval: 1.28,
      maxTowers: 9,
      maxTowerLevel: 2,
      maxUnitLevel: 2,
      allowBoss: false,
      ecoFocus: 0.50,
      upgradeBias: 0.25,
      wavePushThreshold: 140,
      aggression: 0.48,
      blueprint: [
        { col: 4, row: 4, type: 'storm' }, { col: 3, row: 4, type: 'coral' }, { col: 5, row: 4, type: 'coral' },
        { col: 2, row: 6, type: 'coral' }, { col: 6, row: 6, type: 'coral' },
        { col: 4, row: 7, type: 'rex' }, { col: 3, row: 9, type: 'storm' }, { col: 5, row: 9, type: 'coral' },
        { col: 4, row: 10, type: 'coral' },
      ],
    },
    layout: [
      '#.SSSSS.#',
      '.........',
      '.#.....#.',
      '>..#.#..>',
      '>...*...>',
      '.#.....#.',
      '....#....',
      '.~.....~.',
      '>...*...>',
      '.#.....#.',
      '...#.#...',
      '.........',
      '##.GGG.##',
    ],
  },

  // LEVEL 3: WISHE CRYSTAL MINE — Twin mine galleries & golden ore shrines!
  {
    level: 3,
    name: 'Wishe Mine',
    biome: 'mine',
    challenge: '✨ Claim the central Gold Ore Shrines (*) to guard both mine shafts!',
    tagline: 'Twin underground mine galleries — snipe across the crystal chasm.',
    tip: 'A Rex Sniper or Storm Cloud on the center Gold Shrines can cover both left and right mine tunnels at once.',
    ai: {
      goldMult: 1.0,
      incomeMult: 1.0,
      thinkInterval: 1.12,
      maxTowers: 10,
      maxTowerLevel: 2,
      maxUnitLevel: 2,
      allowBoss: false,
      ecoFocus: 0.52,
      upgradeBias: 0.34,
      wavePushThreshold: 165,
      aggression: 0.54,
      blueprint: [
        { col: 4, row: 4, type: 'rex' }, { col: 4, row: 8, type: 'storm' },
        { col: 2, row: 2, type: 'coral' }, { col: 6, row: 2, type: 'coral' },
        { col: 2, row: 5, type: 'storm' }, { col: 6, row: 5, type: 'coral' },
        { col: 2, row: 8, type: 'coral' }, { col: 6, row: 8, type: 'coral' },
        { col: 3, row: 10, type: 'coral' }, { col: 5, row: 10, type: 'coral' },
      ],
    },
    layout: [
      '##.SSS.##',
      '#.......#',
      '...###...',
      '#..###..#',
      '#...*...#',
      '##.....##',
      '...~#~...',
      '##.....##',
      '#...*...#',
      '#..###..#',
      '.........',
      '#.......#',
      '##.GGG.##',
    ],
  },

  // LEVEL 4: SUNSTONE CANYON — Red-rock desert mesa + rushing canyon rapids!
  {
    level: 4,
    name: 'Sunstone Canyon',
    biome: 'canyon',
    challenge: '⚡ Canyon Rapids (>) launch attackers down the center gorge!',
    tagline: 'Red-rock desert cliffs & high-speed canyon currents — chill them!',
    tip: 'Storm Clouds counter the fast center gorge — watch out, the AI can now summon King Titan Bosses!',
    ai: {
      goldMult: 1.0,
      incomeMult: 1.0,
      thinkInterval: 0.98,
      maxTowers: 11,
      maxTowerLevel: 2,
      maxUnitLevel: 3,
      allowBoss: true,
      ecoFocus: 0.54,
      upgradeBias: 0.38,
      wavePushThreshold: 190,
      aggression: 0.60,
      blueprint: [
        { col: 3, row: 4, type: 'storm' }, { col: 5, row: 4, type: 'storm' },
        { col: 4, row: 6, type: 'rex' }, { col: 2, row: 5, type: 'coral' }, { col: 6, row: 5, type: 'coral' },
        { col: 3, row: 8, type: 'coral' }, { col: 5, row: 8, type: 'coral' },
        { col: 4, row: 10, type: 'rex' }, { col: 2, row: 10, type: 'coral' }, { col: 6, row: 10, type: 'coral' },
      ],
    },
    layout: [
      '##.SSS.##',
      '#...>...#',
      '##..>..##',
      '~~~.#.~~~',
      '#..*.*..#',
      '...#.#...',
      '#...*...#',
      '###...###',
      '#...>...#',
      '~~..>..~~',
      '.........',
      '##.....##',
      '##.GGG.##',
    ],
  },

  // LEVEL 5: FROSTBITE GLACIER — Slippery Ice Slide lanes + crystal ice walls!
  {
    level: 5,
    name: 'Frostbite Glacier',
    biome: 'ice_cave',
    challenge: '❄️ Ice Slides (>) rocket enemies +55% faster — counter with Storm Slow!',
    tagline: 'Glacial ice slopes! Slow attackers with Storm Clouds before they slide.',
    tip: 'Place Storm Clouds near the upper and mid bottlenecks to cancel the +55% Ice Slide rush before Dashers slip past.',
    ai: {
      goldMult: 1.02,
      incomeMult: 1.02,
      thinkInterval: 0.88,
      maxTowers: 12,
      maxTowerLevel: 3,
      maxUnitLevel: 3,
      allowBoss: true,
      ecoFocus: 0.56,
      upgradeBias: 0.42,
      wavePushThreshold: 215,
      aggression: 0.64,
      blueprint: [
        { col: 4, row: 2, type: 'storm' }, { col: 4, row: 5, type: 'rex' },
        { col: 2, row: 6, type: 'storm' }, { col: 6, row: 6, type: 'storm' },
        { col: 3, row: 3, type: 'coral' }, { col: 5, row: 3, type: 'coral' },
        { col: 4, row: 7, type: 'coral' }, { col: 3, row: 9, type: 'coral' }, { col: 5, row: 9, type: 'coral' },
        { col: 4, row: 10, type: 'rex' },
      ],
    },
    layout: [
      '##.SSS.##',
      '#.......#',
      '##.....##',
      '.#>.#.<#.'.replace('<', '>'),
      '..#...#..',
      '#...*...#',
      '.>.~.~.>.',
      '#.......#',
      '..#...#..',
      '.##...##.',
      '#...*...#',
      '##.....##',
      '##.GGG.##',
    ],
  },

  // LEVEL 6: TOADSTOOL SWAMP — Giant spotted mushrooms & Healing Moss Springs!
  {
    level: 6,
    name: 'Toadstool Swamp',
    biome: 'grotto',
    challenge: '💚 Healing Springs (+) regenerate enemies +8% HP/s — steer them away!',
    tagline: 'Fairy-tale mushroom swamp! Block paths through the Healing Springs.',
    tip: 'Build walls to divert attackers away from the green Healing Springs and stack heavy DPS on the triple center Gold Shrines.',
    ai: {
      goldMult: 1.05,
      incomeMult: 1.04,
      thinkInterval: 0.80,
      maxTowers: 13,
      maxTowerLevel: 3,
      maxUnitLevel: 3,
      allowBoss: true,
      ecoFocus: 0.58,
      upgradeBias: 0.46,
      wavePushThreshold: 235,
      aggression: 0.68,
      blueprint: [
        { col: 4, row: 4, type: 'rex' }, { col: 3, row: 4, type: 'storm' }, { col: 5, row: 4, type: 'storm' },
        { col: 2, row: 1, type: 'coral' }, { col: 6, row: 1, type: 'coral' },
        { col: 4, row: 7, type: 'rex' }, { col: 2, row: 8, type: 'storm' }, { col: 6, row: 8, type: 'coral' },
        { col: 3, row: 10, type: 'coral' }, { col: 5, row: 10, type: 'coral' },
      ],
    },
    layout: [
      '##.SSS.##',
      '.........',
      '##.~~~.##',
      '##..+..##',
      '...***...',
      '#..###..#',
      '#..+~+..#',
      '.........',
      '##.....##',
      '##..#..##',
      '.........',
      '#.......#',
      '##.GGG.##',
    ],
  },

  // LEVEL 7: AZTEC SUN TEMPLE — Dual Corner Spawns converging on a Golden Altar!
  {
    level: 7,
    name: 'Aztec Temple',
    biome: 'ruins',
    challenge: '🏛️ Dual Corner Spawns! Hold both temple flanks around the 3 Sun Shrines!',
    tagline: 'Ancient golden pyramid ruins — enemies pour from both upper corners!',
    tip: 'Both upper corners spawn units simultaneously — anchor the 3 center Sun Shrines with Storm & Rex to lock down the merge.',
    ai: {
      goldMult: 1.08,
      incomeMult: 1.08,
      thinkInterval: 0.72,
      maxTowers: 14,
      maxTowerLevel: 3,
      maxUnitLevel: 4,
      allowBoss: true,
      ecoFocus: 0.60,
      upgradeBias: 0.50,
      wavePushThreshold: 250,
      aggression: 0.72,
      blueprint: [
        { col: 4, row: 5, type: 'rex' }, { col: 3, row: 5, type: 'storm' }, { col: 5, row: 5, type: 'storm' },
        { col: 2, row: 2, type: 'coral' }, { col: 6, row: 2, type: 'coral' },
        { col: 2, row: 7, type: 'storm' }, { col: 6, row: 7, type: 'storm' },
        { col: 4, row: 9, type: 'rex' }, { col: 3, row: 10, type: 'coral' }, { col: 5, row: 10, type: 'coral' },
      ],
    },
    layout: [
      'SS.###.SS',
      '...###...',
      '....#....',
      '~..#.#..~',
      '.........',
      '##.***##.'.slice(0, 9), // keep strictly symmetrical below
      '.........',
      '~..#.#..~',
      '##.....##',
      '....*....',
      '.........',
      '#.......#',
      '##.GGG.##',
    ],
  },

  // LEVEL 8: MOA ABYSSAL REEF — Glowing neon coral cathedral + Healing Kelp Springs!
  {
    level: 8,
    name: 'Moa Coral Reef',
    biome: 'moa_grotto',
    challenge: '🪸 Dual Abyssal Tunnels + Healing Kelp (+) — upgrade Rex & Storm!',
    tagline: 'Bioluminescent deep-sea reef! Don’t let Bosses heal in the kelp pools.',
    tip: 'Upgrade Rex Snipers early to melt Bosses before they cross the Healing Kelp pools, and pressure the AI with upgraded attackers.',
    ai: {
      goldMult: 1.14,
      incomeMult: 1.14,
      thinkInterval: 0.62,
      maxTowers: 15,
      maxTowerLevel: 3,
      maxUnitLevel: 4,
      allowBoss: true,
      ecoFocus: 0.62,
      upgradeBias: 0.55,
      wavePushThreshold: 265,
      aggression: 0.76,
      blueprint: [
        { col: 4, row: 6, type: 'rex' }, { col: 2, row: 2, type: 'storm' }, { col: 6, row: 2, type: 'storm' },
        { col: 1, row: 4, type: 'coral' }, { col: 7, row: 4, type: 'coral' },
        { col: 3, row: 7, type: 'storm' }, { col: 5, row: 7, type: 'storm' },
        { col: 2, row: 9, type: 'coral' }, { col: 6, row: 9, type: 'coral' },
        { col: 4, row: 9, type: 'rex' },
      ],
    },
    layout: [
      '#.SS#SS.#',
      '#...#...#',
      '....#....',
      '##+.+.~##'.replace('##+.+.~##', '##+.+.+##'),
      '....#....',
      '#..###..#',
      '....*....',
      '##.....##',
      '#..~.~..#',
      '....*....',
      '##..#..##',
      '#.......#',
      '##.GGG.##',
    ],
  },

  // LEVEL 9: CLOUDTOP SKY FORTRESS — Floating white marble islands over bright blue skies!
  {
    level: 9,
    name: 'Cloud Fortress',
    biome: 'sky_fortress',
    challenge: '☁️ Sky Bridges with Gust Boosts (>) & Golden Cloud Shrines (*)!',
    tagline: 'Floating celestial islands! Defend the sky-bridges high above the clouds.',
    tip: 'Snipers on the 3 central Gold Shrines fire right over open clouds — pair them with Storm slow to stop fast sky-bridge pushes.',
    ai: {
      goldMult: 1.20,
      incomeMult: 1.20,
      thinkInterval: 0.52,
      maxTowers: 16,
      maxTowerLevel: 3,
      maxUnitLevel: 5,
      allowBoss: true,
      ecoFocus: 0.64,
      upgradeBias: 0.60,
      wavePushThreshold: 275,
      aggression: 0.82,
      blueprint: [
        { col: 4, row: 3, type: 'rex' }, { col: 3, row: 2, type: 'storm' }, { col: 5, row: 2, type: 'storm' },
        { col: 2, row: 5, type: 'coral' }, { col: 6, row: 5, type: 'coral' },
        { col: 4, row: 6, type: 'storm' }, { col: 3, row: 8, type: 'coral' }, { col: 5, row: 8, type: 'coral' },
        { col: 4, row: 9, type: 'rex' }, { col: 2, row: 10, type: 'storm' }, { col: 6, row: 10, type: 'storm' },
      ],
    },
    layout: [
      '~~.SSS.~~',
      '~.......~',
      '~~..>..~~',
      '....*....',
      '~..#.#..~',
      '.........',
      '~~..*..~~',
      '~>.~~~.>~',
      '.........',
      '~...*...~',
      '~~..>..~~',
      '~.......~',
      '~~.GGG.~~',
    ],
  },

  // LEVEL 10: REX'S VOLCANIC CALDERA — Final Boss Gauntlet with ALL challenge tiles!
  {
    level: 10,
    name: "Rex's Caldera",
    biome: 'caldera',
    challenge: '🌋 FINAL GAUNTLET! Dual Magma Gates, Speed Vents (>), Lava & 3 Shrines (*)!',
    tagline: 'Swishasaurus Rex’s volcanic throne — master shrines, slows & Lv.5 Titans!',
    tip: 'Every hazard collides here: claim all 3 Gold Shrines, steer foes off the Healing Spring, and rush income to overwhelm Rex!',
    ai: {
      goldMult: 1.26,
      incomeMult: 1.26,
      thinkInterval: 0.44,
      maxTowers: 17,
      maxTowerLevel: 3,
      maxUnitLevel: 5,
      allowBoss: true,
      ecoFocus: 0.66,
      upgradeBias: 0.65,
      wavePushThreshold: 285,
      aggression: 0.88,
      blueprint: [
        { col: 4, row: 3, type: 'rex' }, { col: 2, row: 2, type: 'storm' }, { col: 6, row: 2, type: 'storm' },
        { col: 3, row: 5, type: 'storm' }, { col: 5, row: 5, type: 'storm' },
        { col: 4, row: 6, type: 'rex' }, { col: 2, row: 8, type: 'coral' }, { col: 6, row: 8, type: 'coral' },
        { col: 4, row: 9, type: 'rex' }, { col: 3, row: 10, type: 'storm' }, { col: 5, row: 10, type: 'storm' },
      ],
    },
    layout: [
      '#.SS~SS.#',
      '#>..#..>#',
      '##.....##',
      '~..#*#..~',
      '#.......#',
      '##..+..##',
      '....*....',
      '#~..#..~#',
      '#.......#',
      '##.#*#.##',
      '.........',
      '##.....##',
      '##.GGG.##',
    ],
  },
];

// Fix Level 7 row 5 strict symmetry cleanly before parsing
RAW_MAPS[6].layout[5] = '#..***..#';

export const CUSTOM_MAPS_STORAGE_KEY = 'mw_custom_maps_v1';
export const PUBLISHED_MAPS_CACHE_KEY = 'mw_published_maps_cache_v1';

export { parseLayout, RAW_MAPS };

export function buildMapFromRaw(raw) {
  const parsed = parseLayout(raw.layout);
  return {
    ...raw,
    grid: parsed.grid,
    spawnTiles: parsed.spawnTiles,
    goalTiles: parsed.goalTiles,
    spawnGroups: parsed.spawnGroups,
  };
}

function mergeOverrideIntoRaw(baseRaw, override) {
  if (!override || !Array.isArray(override.layout) || override.layout.length !== GRID_ROWS) {
    return null;
  }
  try {
    return buildMapFromRaw({
      ...baseRaw,
      name: override.name || baseRaw.name,
      biome: override.biome || baseRaw.biome,
      challenge: override.challenge || baseRaw.challenge,
      tagline: override.tagline || baseRaw.tagline,
      tip: override.tip || baseRaw.tip,
      ai: override.ai ? { ...baseRaw.ai, ...override.ai } : baseRaw.ai,
      layout: override.layout,
    });
  } catch {
    return null;
  }
}

function loadJsonStorage(key) {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function isTestMapSession() {
  try {
    return typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('testMap');
  } catch {
    return false;
  }
}

const cachedPublished = loadJsonStorage(PUBLISHED_MAPS_CACHE_KEY);
const localDraftOverrides = isTestMapSession() ? loadJsonStorage(CUSTOM_MAPS_STORAGE_KEY) : null;

export const MAPS = RAW_MAPS.map((raw) => {
  const pubOv =
    cachedPublished && typeof cachedPublished === 'object' ? cachedPublished[String(raw.level)] : null;
  const draftOv =
    localDraftOverrides && typeof localDraftOverrides === 'object' ? localDraftOverrides[String(raw.level)] : null;
  const merged = mergeOverrideIntoRaw(raw, draftOv) || mergeOverrideIntoRaw(raw, pubOv);
  return merged || buildMapFromRaw(raw);
});

/**
 * Applies a map of { [level]: overrideObj } or array of override objects onto MAPS in-place
 * so every module (GameSimulation, AIController, UI) immediately uses the latest published maps!
 */
export function applyMapOverrides(listOrMap, { resetMissingToDefault = true } = {}) {
  const byLevel = {};
  if (Array.isArray(listOrMap)) {
    for (const item of listOrMap) {
      if (item && item.level >= 1 && item.level <= RAW_MAPS.length) {
        byLevel[String(item.level)] = item;
      }
    }
  } else if (listOrMap && typeof listOrMap === 'object') {
    Object.assign(byLevel, listOrMap);
  }

  let changed = false;
  for (let i = 0; i < RAW_MAPS.length; i++) {
    const raw = RAW_MAPS[i];
    const ov = byLevel[String(raw.level)];
    const nextMap = ov ? mergeOverrideIntoRaw(raw, ov) : resetMissingToDefault ? buildMapFromRaw(raw) : null;
    if (!nextMap) continue;
    const prevSig = `${MAPS[i].name}|${MAPS[i].biome}|${MAPS[i].layout.join(',')}|${MAPS[i].tagline}|${MAPS[i].tip}`;
    const nextSig = `${nextMap.name}|${nextMap.biome}|${nextMap.layout.join(',')}|${nextMap.tagline}|${nextMap.tip}`;
    if (prevSig !== nextSig) {
      MAPS[i] = nextMap;
      changed = true;
    }
  }
  return changed;
}

/**
 * Fetches live published maps from Supabase (mw_get_published_maps), caches locally,
 * and updates MAPS in-place (skipped during ?testMap local draft playtesting).
 */
export async function loadPublishedMapsFromCloud({ applyToLiveMaps = true } = {}) {
  if (!SUPABASE_CONFIG?.url || !SUPABASE_CONFIG?.anonKey) {
    return { ok: false, maps: [], changed: false };
  }
  try {
    const res = await fetch(`${SUPABASE_CONFIG.url}/rest/v1/rpc/mw_get_published_maps`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_CONFIG.anonKey,
        Authorization: `Bearer ${SUPABASE_CONFIG.anonKey}`,
        'Content-Type': 'application/json',
      },
      body: '{}',
    });
    if (!res.ok) return { ok: false, maps: [], changed: false };
    const data = await res.json();
    const list = Array.isArray(data?.maps) ? data.maps : [];
    const byLevel = {};
    for (const m of list) {
      if (m && m.level >= 1 && m.level <= RAW_MAPS.length) {
        byLevel[String(m.level)] = m;
      }
    }
    try {
      if (Object.keys(byLevel).length > 0) {
        localStorage.setItem(PUBLISHED_MAPS_CACHE_KEY, JSON.stringify(byLevel));
      } else {
        localStorage.removeItem(PUBLISHED_MAPS_CACHE_KEY);
      }
    } catch {
      // ignore storage failure
    }
    let changed = false;
    if (applyToLiveMaps && !isTestMapSession()) {
      changed = applyMapOverrides(byLevel, { resetMissingToDefault: true });
    }
    return { ok: true, maps: list, byLevel, changed };
  } catch {
    return { ok: false, maps: [], changed: false };
  }
}
