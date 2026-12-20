// SwishFish Maze Wars — Core Constants, Balanced Combat Tuning, Unit Tech & Bosses
// Compact 9x13 cartoon arcade grid for big thumb-friendly tiles and fast, decisive matches.

export const GRID_COLS = 9;
export const GRID_ROWS = 13;

export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DT = 0.1;

export const START_GOLD = 150;
export const BASE_INCOME = 20;
export const INCOME_INTERVAL = 5.0; // punchy 5s income ticks for fast mobile pacing
export const KILL_BOUNTY_RATE = 0.14;
export const SELL_REFUND_RATE = 0.75;

export const HUMAN_START_LIVES = 20;
export const AI_START_LIVES = 20;
export const TOTAL_LEVELS = 10;

export const SEND_COOLDOWN = 0.14;

export const TILE = {
  EMPTY: 0,
  ROCK: 1,      // unbuildable island / coral / volcano rock
  CURRENT: 2,   // unbuildable whirlpool / current barrier
  SPAWN: 3,     // top spawn gate (walkable, unbuildable)
  GOAL: 4,      // bottom goal sanctuary (walkable, unbuildable)
};

// Discrete multiplayer-ready commands
export const CMD = {
  PLACE_TOWER: 'PLACE_TOWER',
  UPGRADE_TOWER: 'UPGRADE_TOWER',
  SELL_TOWER: 'SELL_TOWER',
  SEND_ATTACKER: 'SEND_ATTACKER',
  UPGRADE_ATTACK_TECH: 'UPGRADE_ATTACK_TECH',
};

export const PHASE = {
  TITLE: 'TITLE',
  PLAYING: 'PLAYING',
  LEVEL_CLEAR: 'LEVEL_CLEAR',
  VICTORY: 'VICTORY',
  DEFEAT: 'DEFEAT',
};

// Attacker Tech Levels (Upgrades ALL attackers you send: bigger HP, speed, and golden/fiery visuals!)
// Lets offense decisively out-scale stalemates in mid/late game.
export const ATTACK_TECH_LEVELS = [
  { level: 1, name: 'Tier 1', upgradeCost: 0,   hpMult: 1.00, speedMult: 1.00, incomeMult: 1.00 },
  { level: 2, name: 'Tier 2', upgradeCost: 80,  hpMult: 1.75, speedMult: 1.07, incomeMult: 1.25 },
  { level: 3, name: 'Tier 3', upgradeCost: 165, hpMult: 3.00, speedMult: 1.14, incomeMult: 1.55 },
  { level: 4, name: 'Tier 4', upgradeCost: 300, hpMult: 5.00, speedMult: 1.21, incomeMult: 1.90 },
  { level: 5, name: 'MAX',    upgradeCost: 500, hpMult: 8.20, speedMult: 1.28, incomeMult: 2.35 },
];

export function getAttackTech(level) {
  const idx = Math.max(0, Math.min(ATTACK_TECH_LEVELS.length - 1, level - 1));
  return ATTACK_TECH_LEVELS[idx];
}

export function getNextAttackTechCost(currentLevel) {
  if (currentLevel >= ATTACK_TECH_LEVELS.length) return null;
  return ATTACK_TECH_LEVELS[currentLevel].upgradeCost;
}

// 3 Defender Towers (Tuned for compact 9x13 maps: strong defense, but breakable by upgraded waves & bosses!)
export const TOWERS = {
  coral: {
    id: 'coral',
    name: 'Cloud Shooter',
    shortName: 'Cloud',
    subtitle: 'Fast Single-Target',
    cost: 25,
    color: '#fbbf24',
    accent: '#fef08a',
    ink: '#78350f',
    projectileSpeed: 10.5,
    splashRadius: 0,
    slowFactor: 0,
    slowDuration: 0,
    levels: [
      { level: 1, upgradeCost: 0,  damage: 9,  range: 2.45, fireRate: 2.2 },
      { level: 2, upgradeCost: 40, damage: 17, range: 2.75, fireRate: 2.6 },
      { level: 3, upgradeCost: 80, damage: 30, range: 3.10, fireRate: 3.0 },
    ],
  },
  storm: {
    id: 'storm',
    name: 'Storm Cloud',
    shortName: 'Storm',
    subtitle: 'AoE Splash + 35% Slow',
    cost: 60,
    color: '#818cf8',
    accent: '#c4b5fd',
    ink: '#312e81',
    projectileSpeed: 7.8,
    splashRadius: 1.25,
    slowFactor: 0.35, // slows enemies by 35% for 2s
    slowDuration: 2.0,
    levels: [
      { level: 1, upgradeCost: 0,   damage: 12, range: 2.25, fireRate: 1.00, splashRadius: 1.20 },
      { level: 2, upgradeCost: 85,  damage: 23, range: 2.50, fireRate: 1.15, splashRadius: 1.40 },
      { level: 3, upgradeCost: 150, damage: 40, range: 2.80, fireRate: 1.30, splashRadius: 1.60 },
    ],
  },
  rex: {
    id: 'rex',
    name: 'Swishasaurus Rex',
    shortName: 'Rex',
    subtitle: 'Long-Range Sniper',
    cost: 110,
    color: '#f97316',
    accent: '#fed7aa',
    ink: '#7c2d12',
    projectileSpeed: 12.0,
    splashRadius: 0,
    slowFactor: 0,
    slowDuration: 0,
    levels: [
      { level: 1, upgradeCost: 0,   damage: 56,  range: 3.8, fireRate: 0.55 },
      { level: 2, upgradeCost: 145, damage: 105, range: 4.2, fireRate: 0.65 },
      { level: 3, upgradeCost: 240, damage: 190, range: 4.7, fireRate: 0.76 },
    ],
  },
};

export const TOWER_LIST = [TOWERS.coral, TOWERS.storm, TOWERS.rex];

// 4 Sendable Attacker Units — including King Titan Mega Boss (deals 3 lives damage!)
export const ATTACKERS = {
  fry: {
    id: 'fry',
    name: 'Scout Fry',
    shortName: 'Fry',
    subtitle: 'Fast Swarm',
    cost: 20,
    incomeBonus: 4,
    bounty: Math.max(1, Math.round(20 * KILL_BOUNTY_RATE)), // 3g
    hp: 65,
    speed: 2.30,
    lifeDamage: 1,
    radius: 0.28,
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
    incomeBonus: 10,
    bounty: Math.max(1, Math.round(55 * KILL_BOUNTY_RATE)), // 8g
    hp: 280,
    speed: 1.28,
    lifeDamage: 1,
    radius: 0.34,
    color: '#92400e',
    accent: '#fbbf24',
    ink: '#451a03',
  },
  rider: {
    id: 'rider',
    name: 'Moa Dasher',
    shortName: 'Dasher',
    subtitle: 'Elite Breaker (-2 ❤️)',
    cost: 120,
    incomeBonus: 22,
    bounty: Math.max(1, Math.round(120 * KILL_BOUNTY_RATE)), // 17g
    hp: 560,
    speed: 2.05,
    lifeDamage: 2,
    radius: 0.37,
    color: '#0e7490',
    accent: '#22d3ee',
    ink: '#083344',
  },
  boss: {
    id: 'boss',
    name: 'King Titan',
    shortName: 'Boss',
    subtitle: 'Mega Breaker (-3 ❤️)',
    cost: 220,
    incomeBonus: 42,
    bounty: Math.max(1, Math.round(220 * KILL_BOUNTY_RATE)), // 31g
    hp: 1650,
    speed: 1.38,
    lifeDamage: 3,
    radius: 0.46,
    isBoss: true,
    color: '#dc2626',
    accent: '#fde047',
    ink: '#450a0a',
  },
};

export const ATTACKER_LIST = [ATTACKERS.fry, ATTACKERS.brute, ATTACKERS.rider, ATTACKERS.boss];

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
