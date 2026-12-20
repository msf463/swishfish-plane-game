// SwishFish Maze Wars — Core Constants, Individual Unit/Tower Upgrades & Interactive Challenge Tiles

export const GRID_COLS = 9;
export const GRID_ROWS = 13;

export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DT = 0.1;

export const START_GOLD = 150;
export const BASE_INCOME = 20;
export const INCOME_INTERVAL = 5.0; // snappy 5s income ticks
export const KILL_BOUNTY_RATE = 0.14;
export const SELL_REFUND_RATE = 0.75;

export const HUMAN_START_LIVES = 20;
export const AI_START_LIVES = 20;
export const TOTAL_LEVELS = 10;

export const SEND_COOLDOWN = 0.14;

// Terrain Tile Types (including interactive challenge tiles!)
export const TILE = {
  EMPTY: 0,    // Normal open buildable floor
  ROCK: 1,     // Unbuildable cliff / wall / tree / totem / spire
  CURRENT: 2,  // Unbuildable river / pool / chasm / lava
  SPAWN: 3,    // Top/corner spawn gate (walkable, unbuildable)
  GOAL: 4,     // Bottom goal sanctuary (walkable, unbuildable)
  BOOST: 5,    // Walkable, unbuildable: boosts attacker speed +55% (Ice Slide / Gust / Magma Vent)
  POWER: 6,    // Walkable AND buildable: towers placed here gain +30% DMG & +20% Range!
  HEAL: 7,     // Walkable, unbuildable: heals attackers +8% max HP/sec while crossing!
};

export const POWER_TILE_DMG_MULT = 1.30;
export const POWER_TILE_RNG_MULT = 1.20;
export const BOOST_TILE_SPEED_MULT = 1.55;
export const HEAL_TILE_HP_RATE = 0.08; // 8% maxHp per second

// Discrete multiplayer-ready commands
export const CMD = {
  PLACE_TOWER: 'PLACE_TOWER',
  UPGRADE_TOWER: 'UPGRADE_TOWER',
  SELL_TOWER: 'SELL_TOWER',
  SEND_ATTACKER: 'SEND_ATTACKER',
  UPGRADE_UNIT_TYPE: 'UPGRADE_UNIT_TYPE',       // Individual attacker Lv.1 -> Lv.5
  UPGRADE_TOWER_BLUEPRINT: 'UPGRADE_TOWER_BLUEPRINT', // Individual tower blueprint Lv.1 -> Lv.3 (new towers spawn at upgraded level!)
};

export const PHASE = {
  TITLE: 'TITLE',
  PLAYING: 'PLAYING',
  LEVEL_CLEAR: 'LEVEL_CLEAR',
  VICTORY: 'VICTORY',
  DEFEAT: 'DEFEAT',
};

// Per-attacker individual upgrade scaling (Lv.1 -> Lv.5)
// Costs scale cleanly per unit type using unit.upgradeBaseCost
export const UNIT_LEVEL_TIERS = [
  { level: 1, costMult: 0,    hpMult: 1.00, speedMult: 1.00, incomeMult: 1.00 },
  { level: 2, costMult: 1.00, hpMult: 1.75, speedMult: 1.07, incomeMult: 1.30 },
  { level: 3, costMult: 2.05, hpMult: 3.00, speedMult: 1.14, incomeMult: 1.65 },
  { level: 4, costMult: 3.60, hpMult: 5.00, speedMult: 1.21, incomeMult: 2.05 },
  { level: 5, costMult: 5.80, hpMult: 8.20, speedMult: 1.28, incomeMult: 2.55 },
];

export function getUnitTier(level) {
  const idx = Math.max(0, Math.min(UNIT_LEVEL_TIERS.length - 1, level - 1));
  return UNIT_LEVEL_TIERS[idx];
}

export function getUnitUpgradeCost(unitType, currentLevel) {
  const def = ATTACKERS[unitType];
  if (!def || currentLevel >= UNIT_LEVEL_TIERS.length) return null;
  return Math.round(def.upgradeBaseCost * UNIT_LEVEL_TIERS[currentLevel].costMult);
}

// 3 Defender Towers (Individual Blueprint Lv.1->3 + individual on-board tower upgrade Lv.1->3)
// Upgrading a tower's Blueprint makes ALL newly placed towers of that type start at that level (with a built-in builder discount!).
// Existing placed towers remain at their current level until individually upgraded.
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
    projectileSpeed: 10.8,
    splashRadius: 0,
    slowFactor: 0,
    slowDuration: 0,
    levels: [
      { level: 1, upgradeCost: 0,  blueprintCost: 0,   deployCost: 25,  damage: 9,  range: 2.45, fireRate: 2.2 },
      { level: 2, upgradeCost: 40, blueprintCost: 70,  deployCost: 50,  damage: 17, range: 2.75, fireRate: 2.6 },
      { level: 3, upgradeCost: 80, blueprintCost: 140, deployCost: 95,  damage: 30, range: 3.10, fireRate: 3.0 },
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
    projectileSpeed: 8.0,
    splashRadius: 1.25,
    slowFactor: 0.35,
    slowDuration: 2.0,
    levels: [
      { level: 1, upgradeCost: 0,   blueprintCost: 0,   deployCost: 60,  damage: 12, range: 2.25, fireRate: 1.00, splashRadius: 1.20 },
      { level: 2, upgradeCost: 85,  blueprintCost: 130, deployCost: 115, damage: 23, range: 2.50, fireRate: 1.15, splashRadius: 1.40 },
      { level: 3, upgradeCost: 150, blueprintCost: 230, deployCost: 205, damage: 40, range: 2.80, fireRate: 1.30, splashRadius: 1.60 },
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
    projectileSpeed: 12.2,
    splashRadius: 0,
    slowFactor: 0,
    slowDuration: 0,
    levels: [
      { level: 1, upgradeCost: 0,   blueprintCost: 0,   deployCost: 110, damage: 56,  range: 3.8, fireRate: 0.55 },
      { level: 2, upgradeCost: 145, blueprintCost: 210, deployCost: 200, damage: 105, range: 4.2, fireRate: 0.65 },
      { level: 3, upgradeCost: 240, blueprintCost: 340, deployCost: 350, damage: 190, range: 4.7, fireRate: 0.76 },
    ],
  },
};

export const TOWER_LIST = [TOWERS.coral, TOWERS.storm, TOWERS.rex];

// 4 Sendable Attacker Units — individually upgradeable from Lv.1 to Lv.5!
export const ATTACKERS = {
  fry: {
    id: 'fry',
    name: 'Scout Fry',
    shortName: 'Fry',
    subtitle: 'Fast Swarm',
    cost: 20,
    upgradeBaseCost: 50,
    incomeBonus: 4,
    bounty: Math.max(1, Math.round(20 * KILL_BOUNTY_RATE)),
    hp: 65,
    speed: 2.30,
    lifeDamage: 1,
    radius: 0.29,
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
    upgradeBaseCost: 75,
    incomeBonus: 10,
    bounty: Math.max(1, Math.round(55 * KILL_BOUNTY_RATE)),
    hp: 280,
    speed: 1.28,
    lifeDamage: 1,
    radius: 0.35,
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
    upgradeBaseCost: 105,
    incomeBonus: 22,
    bounty: Math.max(1, Math.round(120 * KILL_BOUNTY_RATE)),
    hp: 560,
    speed: 2.05,
    lifeDamage: 2,
    radius: 0.38,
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
    upgradeBaseCost: 145,
    incomeBonus: 42,
    bounty: Math.max(1, Math.round(220 * KILL_BOUNTY_RATE)),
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

export function getTowerBlueprintUpgradeCost(towerType, currentBlueprintLevel) {
  const def = TOWERS[towerType];
  if (!def || currentBlueprintLevel >= def.levels.length) return null;
  return def.levels[currentBlueprintLevel].blueprintCost;
}

export function getTowerDeployCost(towerType, blueprintLevel) {
  const st = getTowerLevelStats(towerType, blueprintLevel);
  return st ? st.deployCost : TOWERS[towerType].cost;
}
