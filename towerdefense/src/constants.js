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

// Power-Up & Campaign Bonus Constants
export const FLAWLESS_CLEAR_GOLD = 25; // Automatic bonus start gold when clearing a level with 0 lives lost
export const LOOT_GOLD_BONUS = 100; // Victory Loot coin war chest reward
export const FREEZE_DURATIONS = [3.0, 4.0, 5.0]; // Glacier Freeze duration tiers (Lv.1..3)
export const FREEZE_COOLDOWNS = [30, 25, 20]; // Glacier Freeze cooldown tiers in seconds (Lv.1..3)
export const TURBO_CLOCK_MULT = 0.80; // 20% faster income countdown (5.0s -> 4.0s)
export const DOUBLE_SPAWN_EVERY = 5; // Every 5th attacker sent spawns a free twin

export const SINGLE_USE_POWERUP_IDS = ['turbo_clock', 'double_spawn', 'nuke', 'overclock'];
export const MANUAL_MP_LOOT_IDS = ['nuke', 'overclock'];
export const MP_LOOT_IDS = [
  'extra_lives',
  'extra_gold',
  'prism_tower',
  'freeze_dur',
  'freeze_cd',
  'turbo_clock',
  'double_spawn',
  'nuke',
  'overclock',
];

export const POWERUPS = {
  freeze: {
    id: 'freeze',
    name: 'Glacier Freeze',
    shortName: 'Freeze',
    kind: 'cooldown',
    badge: 'ABILITY',
    shortDesc: 'Freeze incoming attackers while cash keeps ticking!',
    rulesDesc:
      'Freezes all enemy attackers on your board while you build your maze and your cash keeps clicking! Starts at 3s freeze / 30s cooldown (upgradeable via Loot to 4s–5s duration and 25s–20s cooldown). Must be unlocked via Campaign Loot before using in Campaign or Multiplayer.',
    accent: '#0284c7',
    bgGrad: ['#f0f9ff', '#bae6fd'],
  },
  turbo_clock: {
    id: 'turbo_clock',
    name: 'Turbo Clock',
    shortName: 'Turbo Cash',
    kind: 'single_use',
    scope: 'level',
    badge: 'WHOLE LEVEL',
    shortDesc: '20% faster cash timer (5s → 4s)',
    rulesDesc:
      'Single-use item that speeds up your income countdown by 20% (5.0s → 4.0s per tick) for the entire level!',
    accent: '#d97706',
    bgGrad: ['#fefce8', '#fde68a'],
  },
  double_spawn: {
    id: 'double_spawn',
    name: 'Double Spawn',
    shortName: '2× Spawn',
    kind: 'single_use',
    scope: 'level',
    badge: 'WHOLE LEVEL',
    shortDesc: 'Every 5th attacker spawns twice!',
    rulesDesc:
      'Single-use item active for the entire level — every 5th attacker you send automatically spawns a free twin right behind it!',
    accent: '#db2777',
    bgGrad: ['#fdf2f8', '#fbcfe8'],
  },
  nuke: {
    id: 'nuke',
    name: 'Abyssal Nuke',
    shortName: 'Nuke',
    kind: 'single_use',
    scope: 'instant',
    badge: 'INSTANT',
    shortDesc: 'Wipe all enemies on your board!',
    rulesDesc:
      'Single-use emergency wipe that vaporizes every enemy attacker currently on your board at once! Grants no kill gold so it stays balanced as a pure last-stand save.',
    accent: '#dc2626',
    bgGrad: ['#fef2f2', '#fecaca'],
  },
  overclock: {
    id: 'overclock',
    name: 'Tower Overclock',
    shortName: 'Overclock',
    kind: 'single_use',
    scope: 'instant',
    badge: 'INSTANT',
    shortDesc: 'Upgrade all built towers +1 Lv!',
    rulesDesc:
      'Single-use power surge that instantly upgrades every tower currently built on your board by +1 level (up to Lv.3)!',
    accent: '#7c3aed',
    bgGrad: ['#f5f3ff', '#ddd6fe'],
  },
};

// Discrete multiplayer-ready commands
export const CMD = {
  PLACE_TOWER: 'PLACE_TOWER',
  UPGRADE_TOWER: 'UPGRADE_TOWER',
  SELL_TOWER: 'SELL_TOWER',
  SEND_ATTACKER: 'SEND_ATTACKER',
  UPGRADE_UNIT_TYPE: 'UPGRADE_UNIT_TYPE',       // Individual attacker Lv.1 -> Lv.5
  UPGRADE_TOWER_BLUEPRINT: 'UPGRADE_TOWER_BLUEPRINT', // Individual tower blueprint Lv.1 -> Lv.3 (new towers spawn at upgraded level!)
  USE_FREEZE: 'USE_FREEZE',                     // Activate Glacier Freeze cooldown ability
  USE_POWERUP: 'USE_POWERUP',                   // Activate single-use item (turbo_clock, double_spawn, nuke, overclock)
};

export const PHASE = {
  TITLE: 'TITLE',
  PLAYING: 'PLAYING',
  LEVEL_CLEAR: 'LEVEL_CLEAR',
  VICTORY: 'VICTORY',
  DEFEAT: 'DEFEAT',
};

// Per-attacker individual upgrade scaling (Lv.1 -> Lv.5)
// Send price, HP, Speed, Income & Bounty all scale up cleanly as a unit levels up!
export const UNIT_LEVEL_TIERS = [
  { level: 1, costMult: 0,    sendCostMult: 1.00, hpMult: 1.00, speedMult: 1.00, incomeMult: 1.00 },
  { level: 2, costMult: 1.00, sendCostMult: 1.35, hpMult: 1.75, speedMult: 1.07, incomeMult: 1.30 },
  { level: 3, costMult: 2.05, sendCostMult: 1.75, hpMult: 3.00, speedMult: 1.14, incomeMult: 1.65 },
  { level: 4, costMult: 3.60, sendCostMult: 2.25, hpMult: 5.00, speedMult: 1.21, incomeMult: 2.05 },
  { level: 5, costMult: 5.80, sendCostMult: 2.85, hpMult: 8.20, speedMult: 1.28, incomeMult: 2.55 },
];

export function getUnitTier(level) {
  const idx = Math.max(0, Math.min(UNIT_LEVEL_TIERS.length - 1, level - 1));
  return UNIT_LEVEL_TIERS[idx];
}

export function getUnitSendCost(unitType, level = 1) {
  const def = ATTACKERS[unitType];
  if (!def) return 0;
  const lv = Math.max(1, Math.min(UNIT_LEVEL_TIERS.length, Number(level) || 1));
  if (lv === 1) return def.cost;
  const tier = getUnitTier(lv);
  return Math.max(def.cost + 5, Math.round((def.cost * tier.sendCostMult) / 5) * 5);
}

export function getUnitBounty(unitType, level = 1) {
  const sendCost = getUnitSendCost(unitType, level);
  return Math.max(1, Math.round(sendCost * KILL_BOUNTY_RATE));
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
  prism: {
    id: 'prism',
    name: 'Pearl Prism',
    shortName: 'Prism',
    subtitle: 'Chain Lightning (3–5 Hits)',
    cost: 85,
    unlockable: true,
    color: '#14b8a6',
    accent: '#99f6e4',
    ink: '#134e4a',
    projectileSpeed: 15.0,
    splashRadius: 0,
    slowFactor: 0,
    slowDuration: 0,
    chainRange: 2.35,
    chainFalloff: 0.68,
    levels: [
      { level: 1, upgradeCost: 0,   blueprintCost: 0,   deployCost: 85,  damage: 22, range: 3.10, fireRate: 1.25, chainTargets: 3 },
      { level: 2, upgradeCost: 115, blueprintCost: 175, deployCost: 155, damage: 42, range: 3.45, fireRate: 1.45, chainTargets: 4 },
      { level: 3, upgradeCost: 195, blueprintCost: 280, deployCost: 270, damage: 74, range: 3.85, fireRate: 1.65, chainTargets: 5 },
    ],
  },
};

export const TOWER_LIST = [TOWERS.coral, TOWERS.storm, TOWERS.rex, TOWERS.prism];

// 5 Sendable All-Wishe Attacker Units (4 base + 1 unlockable Wishe Jet) — individually upgradeable Lv.1 to Lv.5!
export const ATTACKERS = {
  fry: {
    id: 'fry',
    name: 'Wishe Scout',
    shortName: 'Scout',
    subtitle: 'Fast Foot Runner',
    cost: 20,
    upgradeBaseCost: 50,
    incomeBonus: 4,
    bounty: Math.max(1, Math.round(20 * KILL_BOUNTY_RATE)),
    hp: 65,
    speed: 2.30,
    lifeDamage: 1,
    radius: 0.30,
    color: '#64748b',
    accent: '#fde68a',
    ink: '#1e293b',
  },
  brute: {
    id: 'brute',
    name: 'Wishe Cart',
    shortName: 'Cart',
    subtitle: 'Armored War Cart',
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
    name: 'Wishe Copter',
    shortName: 'Copter',
    subtitle: 'Sky Gyro-Pod (-2 ❤️)',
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
  drake: {
    id: 'drake',
    name: 'Wishe Jet',
    shortName: 'Jet',
    subtitle: 'Slow-Immune Rocket (-2 ❤️)',
    cost: 165,
    unlockable: true,
    slowImmune: true,
    upgradeBaseCost: 125,
    incomeBonus: 32,
    bounty: Math.max(1, Math.round(165 * KILL_BOUNTY_RATE)),
    hp: 920,
    speed: 1.98,
    lifeDamage: 2,
    radius: 0.40,
    color: '#ea580c',
    accent: '#fde047',
    ink: '#431407',
  },
  boss: {
    id: 'boss',
    name: 'King Wishe',
    shortName: 'King',
    subtitle: 'Royal Mega Boss (-3 ❤️)',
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

export const ATTACKER_LIST = [ATTACKERS.fry, ATTACKERS.brute, ATTACKERS.rider, ATTACKERS.drake, ATTACKERS.boss];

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

/**
 * Generates the post-round Victory Loot options for the campaign draft between levels:
 *  Core Row:
 *    1) +5 Extra Campaign Lives
 *    2) +100 Extra Starting Coins (next round)
 *    3) Unlock a brand-new character (Pearl Prism / Magma Drake) OR a permanent campaign upgrade (-5 ❤️)
 *  Power-Ups Grid (all shown nicely so the player can pick any 1 reward!):
 *    - Glacier Freeze unlock (3s / 30s CD), OR once unlocked: Freeze Duration (+1s) & Freeze Cooldown (-5s)
 *    - All 4 single-use items: Turbo Clock, Double Spawn, Abyssal Nuke, Tower Overclock
 */
export function generatePostRoundLoot(perks, clearedLevel) {
  const livesChoice = {
    id: 'extra_lives',
    group: 'core',
    kind: 'lives',
    badge: 'SURVIVAL',
    title: '+5 Extra Lives',
    subtitle: 'Heart Potion',
    desc: 'Restore +5 persistent Campaign Lives right now!',
    accent: '#ef4444',
    bgGrad: ['#fff1f2', '#fecdd3'],
    art: { type: 'lives' },
  };

  const goldChoice = {
    id: 'extra_gold',
    group: 'core',
    kind: 'gold',
    amount: LOOT_GOLD_BONUS,
    badge: 'HEAD START',
    title: `+${LOOT_GOLD_BONUS} Start Coins`,
    subtitle: 'Golden War Chest',
    desc: `Begin the next round with +${LOOT_GOLD_BONUS} bonus Gold!`,
    accent: '#eab308',
    bgGrad: ['#fefce8', '#fef08a'],
    art: { type: 'gold' },
  };

  // Slot 3: Unlock Pearl Prism -> Unlock Magma Drake -> Permanent Campaign Upgrades!
  let heroChoice = null;
  if (!perks.unlockedTowers.prism) {
    heroChoice = {
      id: 'unlock_prism',
      group: 'core',
      kind: 'unlock_tower',
      targetId: 'prism',
      badge: 'NEW TOWER!',
      title: 'Pearl Prism',
      subtitle: 'Chain Lightning',
      desc: 'Unlock new defender! Zaps 3–5 enemies at once with bouncing lightning.',
      accent: '#14b8a6',
      bgGrad: ['#f0fdfa', '#99f6e4'],
      art: { type: 'tower', id: 'prism', level: 2 },
    };
  } else if (!perks.unlockedAttackers.drake) {
    heroChoice = {
      id: 'unlock_drake',
      group: 'core',
      kind: 'unlock_attacker',
      targetId: 'drake',
      badge: 'NEW ATTACKER!',
      title: 'Wishe Jet',
      subtitle: 'Slow-Immune Rocket',
      desc: 'Unlock new flying Wishe rocket! Ignores Storm slow, -2 ❤️ breach & +32g/5s!',
      accent: '#ea580c',
      bgGrad: ['#fff7ed', '#fed7aa'],
      art: { type: 'attacker', id: 'drake', level: 2 },
    };
  } else {
    // Rotating pool of permanent campaign-wide upgrades!
    const upgradePool = [];
    const towerCandidates = ['coral', 'storm', 'rex', 'prism'];
    for (const tid of towerCandidates) {
      const cur = perks.startTowerBlueprints[tid] || 1;
      if (cur < 3) {
        const def = TOWERS[tid];
        upgradePool.push({
          id: `perm_tower_${tid}_${cur + 1}`,
          group: 'core',
          kind: 'perm_tower_bp',
          targetId: tid,
          nextLevel: cur + 1,
          badge: 'PERMANENT',
          title: `${def.shortName} Lv.${cur + 1}`,
          subtitle: 'Starter Blueprint',
          desc: `Start EVERY remaining level with ${def.name}s already at Lv.${cur + 1}!`,
          accent: '#0284c7',
          bgGrad: ['#f0f9ff', '#bae6fd'],
          art: { type: 'tower', id: tid, level: cur + 1 },
        });
      }
    }
    const unitCandidates = ['fry', 'brute', 'rider', 'drake', 'boss'];
    for (const uid of unitCandidates) {
      const cur = perks.startUnitLevels[uid] || 1;
      if (cur < 4) {
        const def = ATTACKERS[uid];
        upgradePool.push({
          id: `perm_unit_${uid}_${cur + 1}`,
          group: 'core',
          kind: 'perm_unit_lv',
          targetId: uid,
          nextLevel: cur + 1,
          badge: 'PERMANENT',
          title: `${def.shortName} Lv.${cur + 1}`,
          subtitle: 'Veteran Unit',
          desc: `Start EVERY remaining level with ${def.name}s already upgraded to Lv.${cur + 1}!`,
          accent: '#9333ea',
          bgGrad: ['#faf5ff', '#e9d5ff'],
          art: { type: 'attacker', id: uid, level: cur + 1 },
        });
      }
    }

    if (upgradePool.length > 0) {
      const pickIdx = (clearedLevel * 3 + perks.claimedCount * 2) % upgradePool.length;
      heroChoice = upgradePool[pickIdx];
    } else {
      heroChoice = {
        id: 'perm_income_charter',
        group: 'core',
        kind: 'perm_income',
        amount: 10,
        badge: 'PERMANENT',
        title: '+10g/5s Charter',
        subtitle: 'Royal Economy',
        desc: 'Permanently start EVERY remaining level with +10 extra base income!',
        accent: '#16a34a',
        bgGrad: ['#f0fdf4', '#bbf7d0'],
        art: { type: 'gold' },
      };
    }
  }

  // Unlocking a character or permanent upgrade costs 5 Campaign Lives (risk vs. reward!)
  if (heroChoice) {
    heroChoice.lifeCost = 5;
  }

  // Power-Ups Grid: ALWAYS 6 uniform cards (2 rows x 3 cols) matching the 3 Core cards above (9 identical-size tiles!)
  const powerChoices = [];
  if (!perks.freezeUnlocked) {
    powerChoices.push({
      id: 'unlock_freeze',
      group: 'power',
      kind: 'unlock_freeze',
      badge: 'UNLOCK!',
      title: 'Glacier Freeze',
      subtitle: '3s • 30s CD',
      desc: 'Unlock Freeze for Campaign & Multiplayer! Stops attackers while cash keeps clicking.',
      accent: POWERUPS.freeze.accent,
      bgGrad: POWERUPS.freeze.bgGrad,
      art: { type: 'power', id: 'freeze' },
    });
    powerChoices.push({
      id: 'locked_freeze_cd',
      group: 'power',
      kind: 'upgrade_freeze_cd',
      locked: true,
      lockLabel: '🔒 Locked',
      lockReason: 'Unlock Glacier Freeze first!',
      badge: 'LOCKED',
      title: 'Freeze 25s CD',
      subtitle: 'Get Freeze first',
      desc: 'Unlock Glacier Freeze first to upgrade its cooldown!',
      accent: '#64748b',
      bgGrad: ['#e2e8f0', '#cbd5e1'],
      art: { type: 'power', id: 'freeze' },
    });
  } else {
    const durTier = perks.freezeDurTier || 1;
    const cdTier = perks.freezeCdTier || 1;
    if (durTier < FREEZE_DURATIONS.length) {
      const curD = FREEZE_DURATIONS[durTier - 1];
      const nextD = FREEZE_DURATIONS[durTier];
      powerChoices.push({
        id: `upgrade_freeze_dur_${durTier + 1}`,
        group: 'power',
        kind: 'upgrade_freeze_dur',
        nextTier: durTier + 1,
        badge: 'UPGRADE',
        title: `Freeze ${nextD}s`,
        subtitle: `${curD}s → ${nextD}s Freeze`,
        desc: `Extends Glacier Freeze duration from ${curD}s to ${nextD}s!`,
        accent: '#0284c7',
        bgGrad: ['#e0f2fe', '#bae6fd'],
        art: { type: 'power', id: 'freeze' },
      });
    } else {
      const maxD = FREEZE_DURATIONS[FREEZE_DURATIONS.length - 1];
      powerChoices.push({
        id: 'maxed_freeze_dur',
        group: 'power',
        kind: 'upgrade_freeze_dur',
        locked: true,
        lockLabel: '✓ Maxed',
        lockReason: 'Freeze duration is already maxed!',
        badge: 'MAXED',
        title: `Freeze ${maxD}s`,
        subtitle: 'Max duration',
        desc: 'Glacier Freeze duration is already at max level!',
        accent: '#64748b',
        bgGrad: ['#e2e8f0', '#cbd5e1'],
        art: { type: 'power', id: 'freeze' },
      });
    }

    if (cdTier < FREEZE_COOLDOWNS.length) {
      const curCd = FREEZE_COOLDOWNS[cdTier - 1];
      const nextCd = FREEZE_COOLDOWNS[cdTier];
      powerChoices.push({
        id: `upgrade_freeze_cd_${cdTier + 1}`,
        group: 'power',
        kind: 'upgrade_freeze_cd',
        nextTier: cdTier + 1,
        badge: 'UPGRADE',
        title: `Freeze ${nextCd}s CD`,
        subtitle: `${curCd}s → ${nextCd}s CD`,
        desc: `Cuts Glacier Freeze cooldown from ${curCd}s down to ${nextCd}s!`,
        accent: '#0891b2',
        bgGrad: ['#ecfeff', '#a5f3fc'],
        art: { type: 'power', id: 'freeze' },
      });
    } else {
      const minCd = FREEZE_COOLDOWNS[FREEZE_COOLDOWNS.length - 1];
      powerChoices.push({
        id: 'maxed_freeze_cd',
        group: 'power',
        kind: 'upgrade_freeze_cd',
        locked: true,
        lockLabel: '✓ Maxed',
        lockReason: 'Freeze cooldown is already maxed!',
        badge: 'MAXED',
        title: `Freeze ${minCd}s CD`,
        subtitle: 'Fastest CD',
        desc: 'Glacier Freeze cooldown is already at max level!',
        accent: '#64748b',
        bgGrad: ['#e2e8f0', '#cbd5e1'],
        art: { type: 'power', id: 'freeze' },
      });
    }
  }

  const compactItemSubs = {
    turbo_clock: '20% faster cash',
    double_spawn: '2× every 5th unit',
    nuke: 'Wipe all enemies',
    overclock: 'All towers +1 Lv',
  };

  for (const pid of SINGLE_USE_POWERUP_IDS) {
    const p = POWERUPS[pid];
    const owned = perks.inventory?.[pid] || 0;
    powerChoices.push({
      id: `item_${pid}`,
      group: 'power',
      kind: 'power_item',
      targetId: pid,
      badge: p.badge,
      title: p.name,
      subtitle: compactItemSubs[pid] || p.shortDesc,
      ownedCount: owned,
      desc: p.rulesDesc,
      accent: p.accent,
      bgGrad: p.bgGrad,
      art: { type: 'power', id: pid },
    });
  }

  return [livesChoice, goldChoice, heroChoice, ...powerChoices];
}

/**
 * Generates the 9 uniform Campaign-style Loot cards selectable right before a Multiplayer match.
 * Full-level perks (Lives, Gold, Income Charter, Freeze upgrades, Turbo Clock, Double Spawn)
 * activate automatically at match start; tactical instants (Nuke, Overclock) appear as 1-tap HUD buttons.
 */
export function generateMultiplayerLootChoices(unlocks = null) {
  const hasFreeze = Boolean(unlocks?.freeze);

  const coreChoices = [
    {
      id: 'extra_lives',
      group: 'core',
      kind: 'lives',
      autoActive: true,
      badge: 'SURVIVAL',
      title: '+5 Extra Lives',
      shortName: '+5 Lives',
      subtitle: 'Start with 25 ❤️',
      desc: 'Start this match with 25 Lives instead of 20 — active right away!',
      accent: '#ef4444',
      bgGrad: ['#fff1f2', '#fecdd3'],
      art: { type: 'lives' },
    },
    {
      id: 'extra_gold',
      group: 'core',
      kind: 'gold',
      amount: LOOT_GOLD_BONUS,
      autoActive: true,
      badge: 'HEAD START',
      title: `+${LOOT_GOLD_BONUS} Start Coins`,
      shortName: `+${LOOT_GOLD_BONUS}g Start`,
      subtitle: 'Golden War Chest',
      desc: `Begin the match with +${LOOT_GOLD_BONUS} bonus Gold right away!`,
      accent: '#eab308',
      bgGrad: ['#fefce8', '#fef08a'],
      art: { type: 'gold' },
    },
    {
      id: 'prism_tower',
      group: 'core',
      kind: 'unlock_tower',
      targetId: 'prism',
      autoActive: true,
      badge: 'TOWER PERK',
      title: 'Pearl Prism',
      shortName: 'Pearl Prism',
      subtitle: 'Chain Lightning',
      desc: 'Unlock the Pearl Prism tower for this match — zaps 3–5 enemies at once with zero life cost!',
      accent: '#14b8a6',
      bgGrad: ['#f0fdfa', '#99f6e4'],
      art: { type: 'tower', id: 'prism', level: 2 },
    },
  ];

  const freezeChoices = hasFreeze
    ? [
        {
          id: 'freeze_dur',
          group: 'power',
          kind: 'upgrade_freeze_dur',
          autoActive: true,
          badge: 'AUTO-ACTIVE',
          title: 'Freeze 4s',
          shortName: 'Freeze 4s',
          subtitle: '3s → 4s Freeze',
          desc: 'Extends Glacier Freeze duration from 3s to 4s for the whole match!',
          accent: '#0284c7',
          bgGrad: ['#e0f2fe', '#bae6fd'],
          art: { type: 'power', id: 'freeze' },
        },
        {
          id: 'freeze_cd',
          group: 'power',
          kind: 'upgrade_freeze_cd',
          autoActive: true,
          badge: 'AUTO-ACTIVE',
          title: 'Freeze 25s CD',
          shortName: 'Freeze 25s CD',
          subtitle: '30s → 25s CD',
          desc: 'Cuts Glacier Freeze cooldown from 30s down to 25s for the whole match!',
          accent: '#0891b2',
          bgGrad: ['#ecfeff', '#a5f3fc'],
          art: { type: 'power', id: 'freeze' },
        },
      ]
    : [
        {
          id: 'freeze_dur',
          group: 'power',
          kind: 'upgrade_freeze_dur',
          locked: true,
          lockLabel: '🔒 Locked',
          lockReason: 'Unlock Glacier Freeze in Campaign first!',
          badge: 'LOCKED',
          title: 'Freeze 4s',
          shortName: 'Freeze 4s',
          subtitle: 'Unlock Freeze',
          desc: 'Unlock Glacier Freeze in Campaign first to equip Freeze upgrades in Multiplayer!',
          accent: '#64748b',
          bgGrad: ['#e2e8f0', '#cbd5e1'],
          art: { type: 'power', id: 'freeze' },
        },
        {
          id: 'freeze_cd',
          group: 'power',
          kind: 'upgrade_freeze_cd',
          locked: true,
          lockLabel: '🔒 Locked',
          lockReason: 'Unlock Glacier Freeze in Campaign first!',
          badge: 'LOCKED',
          title: 'Freeze 25s CD',
          shortName: 'Freeze 25s CD',
          subtitle: 'Unlock Freeze',
          desc: 'Unlock Glacier Freeze in Campaign first to equip Freeze upgrades in Multiplayer!',
          accent: '#64748b',
          bgGrad: ['#e2e8f0', '#cbd5e1'],
          art: { type: 'power', id: 'freeze' },
        },
      ];

  const powerChoices = [
    ...freezeChoices,
    {
      id: 'turbo_clock',
      group: 'power',
      kind: 'power_item',
      targetId: 'turbo_clock',
      autoActive: true,
      badge: 'AUTO-ACTIVE',
      title: POWERUPS.turbo_clock.name,
      shortName: POWERUPS.turbo_clock.shortName,
      subtitle: '20% faster cash',
      desc: 'Automatically active all match — income ticks every 4.0s instead of 5.0s!',
      accent: POWERUPS.turbo_clock.accent,
      bgGrad: POWERUPS.turbo_clock.bgGrad,
      art: { type: 'power', id: 'turbo_clock' },
    },
    {
      id: 'double_spawn',
      group: 'power',
      kind: 'power_item',
      targetId: 'double_spawn',
      autoActive: true,
      badge: 'AUTO-ACTIVE',
      title: POWERUPS.double_spawn.name,
      shortName: POWERUPS.double_spawn.shortName,
      subtitle: '2× every 5th unit',
      desc: 'Automatically active all match — every 5th attacker sent spawns a free twin!',
      accent: POWERUPS.double_spawn.accent,
      bgGrad: POWERUPS.double_spawn.bgGrad,
      art: { type: 'power', id: 'double_spawn' },
    },
    {
      id: 'nuke',
      group: 'power',
      kind: 'power_item',
      targetId: 'nuke',
      autoActive: false,
      badge: 'INSTANT',
      title: POWERUPS.nuke.name,
      shortName: POWERUPS.nuke.shortName,
      subtitle: 'Wipe all enemies',
      desc: POWERUPS.nuke.rulesDesc,
      accent: POWERUPS.nuke.accent,
      bgGrad: POWERUPS.nuke.bgGrad,
      art: { type: 'power', id: 'nuke' },
    },
    {
      id: 'overclock',
      group: 'power',
      kind: 'power_item',
      targetId: 'overclock',
      autoActive: false,
      badge: 'INSTANT',
      title: POWERUPS.overclock.name,
      shortName: POWERUPS.overclock.shortName,
      subtitle: 'All towers +1 Lv',
      desc: POWERUPS.overclock.rulesDesc,
      accent: POWERUPS.overclock.accent,
      bgGrad: POWERUPS.overclock.bgGrad,
      art: { type: 'power', id: 'overclock' },
    },
  ];

  return [...coreChoices, ...powerChoices];
}

export function getMultiplayerLootMeta(lootId) {
  const all = generateMultiplayerLootChoices({ freeze: true });
  return all.find((c) => c.id === lootId) || all.find((c) => c.id === 'turbo_clock');
}
