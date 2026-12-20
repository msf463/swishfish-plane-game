// SwishFish Maze Wars — Core Constants, Tuning & Command Definitions
// Deterministic 60Hz simulation parameters (multiplayer-ready)

export const GRID_COLS = 13;
export const GRID_ROWS = 18;

export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DT = 0.1;

export const START_GOLD = 150;
export const BASE_INCOME = 15;
export const INCOME_INTERVAL = 6.0; // seconds per income tick
export const KILL_BOUNTY_RATE = 0.15;
export const SELL_REFUND_RATE = 0.75;

export const HUMAN_START_LIVES = 20;
export const AI_START_LIVES = 20;
export const TOTAL_LEVELS = 10;

export const SEND_COOLDOWN = 0.14; // fast-paced spamming cooldown in seconds

// Tile types in the static map layer
export const TILE = {
  EMPTY: 0,
  ROCK: 1,      // unbuildable reef / rock / island obstacle
  CURRENT: 2,   // unbuildable rushing water / whirlpool barrier
  SPAWN: 3,     // top spawn zone (walkable, unbuildable)
  GOAL: 4,      // bottom goal line (walkable, unbuildable)
};

// Discrete multiplayer-ready command types
export const CMD = {
  PLACE_TOWER: 'PLACE_TOWER',
  UPGRADE_TOWER: 'UPGRADE_TOWER',
  SELL_TOWER: 'SELL_TOWER',
  SEND_ATTACKER: 'SEND_ATTACKER',
};

export const PHASE = {
  TITLE: 'TITLE',
  PLAYING: 'PLAYING',
  LEVEL_CLEAR: 'LEVEL_CLEAR',
  VICTORY: 'VICTORY',
  DEFEAT: 'DEFEAT',
};

// 3 Defender Towers (Lv.1 -> Lv.2 -> Lv.3, sellable for 75% total invested gold)
export const TOWERS = {
  coral: {
    id: 'coral',
    name: 'Cloud Shooter',
    shortName: 'Cloud',
    subtitle: 'Fast Single-Target',
    role: 'Cheap mazing wall + rapid sun-pearl DPS',
    cost: 25,
    color: '#fbbf24',
    accent: '#fef08a',
    ink: '#78350f',
    projectileSpeed: 10.5,
    splashRadius: 0,
    slowFactor: 0,
    slowDuration: 0,
    levels: [
      { level: 1, upgradeCost: 0,  damage: 12, range: 2.8, fireRate: 2.4 },
      { level: 2, upgradeCost: 35, damage: 23, range: 3.15, fireRate: 2.9 },
      { level: 3, upgradeCost: 65, damage: 42, range: 3.55, fireRate: 3.5 },
    ],
  },
  storm: {
    id: 'storm',
    name: 'Storm Cloud',
    shortName: 'Storm',
    subtitle: 'AoE Splash + 35% Slow',
    role: 'Chills & splashes packed swarms for 2s',
    cost: 60,
    color: '#818cf8',
    accent: '#c4b5fd',
    ink: '#312e81',
    projectileSpeed: 7.5,
    splashRadius: 1.35,
    slowFactor: 0.35, // reduces speed by 35% -> 65% speed
    slowDuration: 2.0,
    levels: [
      { level: 1, upgradeCost: 0,   damage: 16, range: 2.55, fireRate: 1.05, splashRadius: 1.30 },
      { level: 2, upgradeCost: 80,  damage: 32, range: 2.85, fireRate: 1.25, splashRadius: 1.50 },
      { level: 3, upgradeCost: 135, damage: 58, range: 3.20, fireRate: 1.45, splashRadius: 1.75 },
    ],
  },
  rex: {
    id: 'rex',
    name: 'Swishasaurus Rex',
    shortName: 'Rex',
    subtitle: 'Long-Range Sniper',
    role: 'Volcanic armor-breaker with massive range',
    cost: 110,
    color: '#f97316',
    accent: '#fed7aa',
    ink: '#7c2d12',
    projectileSpeed: 12.5,
    splashRadius: 0,
    slowFactor: 0,
    slowDuration: 0,
    levels: [
      { level: 1, upgradeCost: 0,   damage: 72,  range: 4.5, fireRate: 0.56 },
      { level: 2, upgradeCost: 140, damage: 138, range: 5.0, fireRate: 0.68 },
      { level: 3, upgradeCost: 220, damage: 260, range: 5.6, fireRate: 0.82 },
    ],
  },
};

export const TOWER_LIST = [TOWERS.coral, TOWERS.storm, TOWERS.rex];

// 3 Sendable Attacker Units (Real-time Eco vs. Pressure)
export const ATTACKERS = {
  fry: {
    id: 'fry',
    name: 'Scout Fry',
    shortName: 'Fry',
    subtitle: 'Fast Swarm',
    cost: 20,
    incomeBonus: 3,
    bounty: Math.max(1, Math.round(20 * KILL_BOUNTY_RATE)), // 3g
    hp: 44,
    speed: 2.45, // tiles / sec
    radius: 0.27,
    color: '#64748b',
    accent: '#fde68a',
    ink: '#1e293b',
  },
  brute: {
    id: 'brute',
    name: 'Wishe Brute',
    shortName: 'Brute',
    subtitle: 'Armored Tank',
    cost: 55,
    incomeBonus: 7,
    bounty: Math.max(1, Math.round(55 * KILL_BOUNTY_RATE)), // 8g
    hp: 205,
    speed: 1.15, // tiles / sec
    radius: 0.34,
    color: '#92400e',
    accent: '#fbbf24',
    ink: '#451a03',
  },
  rider: {
    id: 'rider',
    name: 'Moa Dasher',
    shortName: 'Dasher',
    subtitle: 'Elite Breaker',
    cost: 120,
    incomeBonus: 15,
    bounty: Math.max(1, Math.round(120 * KILL_BOUNTY_RATE)), // 18g
    hp: 360,
    speed: 2.05, // tiles / sec
    radius: 0.36,
    color: '#0e7490',
    accent: '#22d3ee',
    ink: '#083344',
  },
};

export const ATTACKER_LIST = [ATTACKERS.fry, ATTACKERS.brute, ATTACKERS.rider];

export function getTowerLevelStats(towerType, level) {
  const def = TOWERS[towerType];
  if (!def) return null;
  const idx = Math.max(0, Math.min(def.levels.length - 1, level - 1));
  return def.levels[idx];
}

export function getTowerUpgradeCost(towerType, currentLevel) {
  const def = TOWERS[towerType];
  if (!def || currentLevel >= def.levels.length) return null;
  return def.levels[currentLevel].upgradeCost;
}
