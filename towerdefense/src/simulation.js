// SwishFish Maze Wars — Deterministic 60Hz GameSimulation
// Supports individual per-unit upgrades (Lv.1-5), individual tower blueprint upgrades (Lv.1-3),
// and interactive challenge tiles (Power Shrines, Speed Boost Pads, Healing Springs).

import {
  GRID_COLS,
  GRID_ROWS,
  FIXED_DT,
  START_GOLD,
  BASE_INCOME,
  INCOME_INTERVAL,
  SELL_REFUND_RATE,
  HUMAN_START_LIVES,
  AI_START_LIVES,
  TOTAL_LEVELS,
  SEND_COOLDOWN,
  TILE,
  POWER_TILE_DMG_MULT,
  POWER_TILE_RNG_MULT,
  BOOST_TILE_SPEED_MULT,
  HEAL_TILE_HP_RATE,
  FLAWLESS_CLEAR_GOLD,
  LOOT_GOLD_BONUS,
  FREEZE_DURATIONS,
  FREEZE_COOLDOWNS,
  TURBO_CLOCK_MULT,
  DOUBLE_SPAWN_EVERY,
  POWERUPS,
  SINGLE_USE_POWERUP_IDS,
  MANUAL_MP_LOOT_IDS,
  MP_LOOT_IDS,
  CMD,
  PHASE,
  TOWERS,
  ATTACKERS,
  getTowerLevelStats,
  getTowerUpgradeCost,
  getTowerBlueprintUpgradeCost,
  getTowerDeployCost,
  getUnitTier,
  getUnitSendCost,
  getUnitBounty,
  getUnitUpgradeCost,
  generatePostRoundLoot,
} from './constants.js?v=55';
import { MAPS } from './maps.js?v=31';
import {
  idxOf,
  inBounds,
  computeFlowField,
  extractSpawnPreviewPaths,
  validateTowerPlacement,
  getAveragePathLength,
} from './pathfinding.js';

function createRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class GameSimulation {
  constructor() {
    this.phase = PHASE.TITLE;
    this.levelIndex = 0;
    this.tick = 0;
    this.elapsed = 0;
    this.incomeTimer = 0;
    this.nextEntityId = 1;
    this.rng = createRng(1337);
    this.commandLog = [];
    this.events = [];
    this.humanCampaignLives = HUMAN_START_LIVES;
    this.totalKills = 0;
    this.totalSent = 0;
    this.campaignTime = 0;
    this.paused = false;
    this.matchMode = 'campaign'; // 'campaign' | 'pvp_ranked' | 'pvp_friend' | 'ranked_ai'
    this.matchMeta = null;
    this.opponentUnlocks = { prism: false, drake: false, freeze: false };
    this.campaignPerks = this._defaultCampaignPerks();
    this.pendingLootChoices = [];
    this.selectedLootChoice = null;
    this.claimedLootChoice = null;
    this.lastClearFlawless = false;

    this.map = MAPS[0];
    this.boards = [this._createBoard(0, MAPS[0], HUMAN_START_LIVES), this._createBoard(1, MAPS[0], AI_START_LIVES)];
  }

  _defaultCampaignPerks() {
    return {
      bonusStartGold: 0,
      bonusBaseIncome: 0,
      unlockedTowers: { coral: true, storm: true, rex: true, prism: false },
      unlockedAttackers: { fry: true, brute: true, rider: true, drake: false, boss: true },
      startTowerBlueprints: { coral: 1, storm: 1, rex: 1, prism: 1 },
      startUnitLevels: { fry: 1, brute: 1, rider: 1, drake: 1, boss: 1 },
      freezeUnlocked: false,
      freezeDurTier: 1, // 1: 3s, 2: 4s, 3: 5s
      freezeCdTier: 1,  // 1: 30s, 2: 25s, 3: 20s
      inventory: { turbo_clock: 0, double_spawn: 0, nuke: 0, overclock: 0 },
      claimedCount: 0,
    };
  }

  isCompetitiveMode() {
    return this.matchMode !== 'campaign';
  }

  isHumanPvp() {
    return this.matchMode === 'pvp_ranked' || this.matchMode === 'pvp_friend';
  }

  _createBoard(playerId, map, lives, customEco = null, powerConfig = null) {
    const isAi = playerId === 1;
    const perks = this.campaignPerks;
    let startGold;
    let baseIncome;
    if (customEco) {
      startGold = customEco.startGold;
      baseIncome = customEco.baseIncome;
    } else {
      startGold = isAi
        ? Math.round(START_GOLD * map.ai.goldMult)
        : START_GOLD + (perks ? perks.bonusStartGold : 0);
      baseIncome = isAi
        ? Math.round(BASE_INCOME * map.ai.incomeMult)
        : BASE_INCOME + (perks ? perks.bonusBaseIncome : 0);
    }
    const occupancy = new Uint8Array(GRID_COLS * GRID_ROWS);
    const flowField = computeFlowField(map.grid, occupancy);
    const previewPaths = extractSpawnPreviewPaths(map.grid, flowField, map.spawnGroups);
    const basePathLength = getAveragePathLength(flowField, map.spawnTiles);

    const freezeUnlocked = powerConfig
      ? Boolean(powerConfig.freezeUnlocked)
      : !isAi && Boolean(perks?.freezeUnlocked);
    const freezeDurTier = powerConfig ? (powerConfig.freezeDurTier || 1) : (perks?.freezeDurTier || 1);
    const freezeCdTier = powerConfig ? (powerConfig.freezeCdTier || 1) : (perks?.freezeCdTier || 1);
    const freezeDuration = FREEZE_DURATIONS[Math.max(0, Math.min(FREEZE_DURATIONS.length - 1, freezeDurTier - 1))];
    const freezeMaxCooldown = FREEZE_COOLDOWNS[Math.max(0, Math.min(FREEZE_COOLDOWNS.length - 1, freezeCdTier - 1))];

    const turboClockActive = Boolean(powerConfig?.turboClockActive);
    const doubleSpawnActive = Boolean(powerConfig?.doubleSpawnActive);

    return {
      id: playerId,
      lives,
      livesAtStart: lives,
      gold: startGold,
      income: baseIncome,
      incomeTimer: 0,
      incomeInterval: turboClockActive ? INCOME_INTERVAL * TURBO_CLOCK_MULT : INCOME_INTERVAL,
      // Individual attacker levels (Lv.1..5)
      unitLevels: isAi
        ? { fry: 1, brute: 1, rider: 1, drake: 1, boss: 1 }
        : { ...perks.startUnitLevels },
      // Individual tower blueprint levels (Lv.1..3 — new towers default to this level; existing stay as-is!)
      towerBlueprints: isAi
        ? { coral: 1, storm: 1, rex: 1, prism: 1 }
        : { ...perks.startTowerBlueprints },
      incomeTicks: 0,
      unitsSent: 0,
      kills: 0,
      leaks: 0,
      towers: [],
      attackers: [],
      projectiles: [],
      effects: [],
      particles: [],
      popups: [],
      occupancy,
      flowField,
      previewPaths,
      pathLength: basePathLength,
      basePathLength,
      spawnCursor: 0,
      sendCooldowns: { fry: 0, brute: 0, rider: 0, drake: 0, boss: 0 },
      leakFlashTimer: 0,
      incomeFlashTimer: 0,
      screenShake: 0,
      // Power-ups & Glacier Freeze state
      freezeUnlocked,
      freezeDuration,
      freezeMaxCooldown,
      freezeTimer: 0,
      freezeCooldown: 0,
      turboClockActive,
      doubleSpawnActive,
      doubleSpawnCounter: 0,
      nukeFlashTimer: 0,
      overclockFlashTimer: 0,
      matchLootId: powerConfig?.matchLootId || null,
      matchItem: powerConfig?.matchItem ? { id: powerConfig.matchItem, used: false } : null,
    };
  }

  startCampaign(startLevelIndex = 0) {
    this.matchMode = 'campaign';
    this.matchMeta = null;
    this.opponentUnlocks = { prism: false, drake: false, freeze: false };
    this.humanCampaignLives = HUMAN_START_LIVES;
    this.totalKills = 0;
    this.totalSent = 0;
    this.campaignTime = 0;
    this.campaignPerks = this._defaultCampaignPerks();
    this.pendingLootChoices = [];
    this.claimedLootChoice = null;
    this.lastClearFlawless = false;
    this.loadLevel(startLevelIndex, true);
    this.phase = PHASE.PLAYING;
    this.paused = false;
    this._emit('campaign_started', { level: startLevelIndex + 1 });
  }

  startCompetitiveMatch({
    mode = 'pvp_ranked',
    mapIndex = 0,
    seed = 1337,
    myUnlocks = null,
    oppUnlocks = null,
    myItem = 'turbo_clock',
    oppItem = null,
    matchMeta = null,
    aiEcoMult = null,
  } = {}) {
    const clampedMap = Math.max(0, Math.min(TOTAL_LEVELS - 1, Number(mapIndex) || 0));
    this.matchMode = mode;
    this.matchMeta = matchMeta || null;
    this.levelIndex = clampedMap;
    this.map = MAPS[clampedMap];
    this.tick = 0;
    this.elapsed = 0;
    this.incomeTimer = 0;
    this.nextEntityId = 1;
    this.rng = createRng(Number(seed) || 1337);
    this.commandLog = [];
    this.events = [];
    this.totalKills = 0;
    this.totalSent = 0;
    this.campaignTime = 0;
    this.pendingLootChoices = [];
    this.claimedLootChoice = null;
    this.lastClearFlawless = false;

    // Fresh symmetrical competitive perks, carrying over permanently unlocked assets!
    const perks = this._defaultCampaignPerks();
  const validMyLoot = MP_LOOT_IDS.includes(myItem) ? myItem : 'turbo_clock';
    perks.unlockedTowers.prism = validMyLoot === 'prism_tower';
    perks.unlockedAttackers.drake = Boolean(myUnlocks?.drake);
    perks.freezeUnlocked = Boolean(myUnlocks?.freeze);
    this.campaignPerks = perks;
    this.opponentUnlocks = {
      prism: oppItem === 'prism_tower',
      drake: Boolean(oppUnlocks?.drake),
      freeze: Boolean(oppUnlocks?.freeze),
    };

    const resolveMpLoot = (rawId, baseLives, baseEco, hasFreeze) => {
      let lootId = MP_LOOT_IDS.includes(rawId) ? rawId : null;
      if ((lootId === 'freeze_dur' || lootId === 'freeze_cd') && !hasFreeze) {
        lootId = null;
      }
      const eco = { startGold: baseEco.startGold, baseIncome: baseEco.baseIncome };
      let lives = baseLives;
      let freezeDurTier = 1;
      let freezeCdTier = 1;
      let turboClockActive = false;
      let doubleSpawnActive = false;
      let matchItem = null;

      switch (lootId) {
        case 'extra_lives':
          lives += 5;
          break;
        case 'extra_gold':
          eco.startGold += LOOT_GOLD_BONUS;
          break;
        case 'prism_tower':
          // Unlocks Pearl Prism tower for this match with ZERO life penalty!
          break;
        case 'freeze_dur':
          freezeDurTier = 2;
          break;
        case 'freeze_cd':
          freezeCdTier = 2;
          break;
        case 'turbo_clock':
          // Full-level power-up: auto-activated immediately at match start!
          turboClockActive = true;
          break;
        case 'double_spawn':
          // Full-level power-up: auto-activated immediately at match start!
          doubleSpawnActive = true;
          break;
        case 'nuke':
        case 'overclock':
          matchItem = lootId;
          break;
      }

      return {
        lives,
        eco,
        powerConfig: {
          freezeUnlocked: hasFreeze,
          freezeDurTier,
          freezeCdTier,
          turboClockActive,
          doubleSpawnActive,
          matchLootId: lootId,
          matchItem: MANUAL_MP_LOOT_IDS.includes(matchItem) ? matchItem : null,
        },
      };
    };

    const p0BaseEco = { startGold: START_GOLD, baseIncome: BASE_INCOME };
    const p1BaseEco = aiEcoMult
      ? {
          startGold: Math.round(START_GOLD * (aiEcoMult.goldMult || 1)),
          baseIncome: Math.round(BASE_INCOME * (aiEcoMult.incomeMult || 1)),
        }
      : { startGold: START_GOLD, baseIncome: BASE_INCOME };

    const p0Setup = resolveMpLoot(validMyLoot, HUMAN_START_LIVES, p0BaseEco, perks.freezeUnlocked);
    const p1Setup = resolveMpLoot(oppItem, AI_START_LIVES, p1BaseEco, this.opponentUnlocks.freeze);

    this.humanCampaignLives = p0Setup.lives;
    this.boards = [
      this._createBoard(0, this.map, p0Setup.lives, p0Setup.eco, p0Setup.powerConfig),
      this._createBoard(1, this.map, p1Setup.lives, p1Setup.eco, p1Setup.powerConfig),
    ];
    this.phase = PHASE.PLAYING;
    this.paused = false;
    this._emit('competitive_started', { mode, mapIndex: clampedMap, matchMeta: this.matchMeta });
  }

  forceMatchOutcome(didWin, reason = '') {
    if (this.phase !== PHASE.PLAYING || !this.isCompetitiveMode()) return;
    if (didWin) {
      this.boards[1].lives = 0;
      this.phase = PHASE.VICTORY;
      this._emit('match_victory', {
        mode: this.matchMode,
        duration: this.elapsed,
        livesRemaining: this.boards[0].lives,
        matchMeta: this.matchMeta,
        reason,
      });
    } else {
      this.boards[0].lives = 0;
      this.phase = PHASE.DEFEAT;
      this._emit('match_defeat', {
        mode: this.matchMode,
        duration: this.elapsed,
        matchMeta: this.matchMeta,
        reason,
      });
    }
  }

  getLocalBoardSyncSnapshot() {
    const b = this.boards[0];
    return {
      lives: b.lives,
      gold: Math.round(b.gold),
      income: b.income,
      turboClockActive: Boolean(b.turboClockActive),
      doubleSpawnActive: Boolean(b.doubleSpawnActive),
      freezeTimer: Number(b.freezeTimer.toFixed(2)),
      unitLevels: { ...b.unitLevels },
      towerBlueprints: { ...b.towerBlueprints },
      towers: b.towers.map((t) => ({ col: t.col, row: t.row, type: t.type, level: t.level })),
    };
  }

  applyRemoteBoardSync(snap) {
    if (!snap || !this.isHumanPvp() || this.phase !== PHASE.PLAYING) return;
    const b = this.boards[1];
    if (typeof snap.lives === 'number') b.lives = Math.max(0, Math.min(30, snap.lives));
    if (typeof snap.gold === 'number') b.gold = Math.max(0, snap.gold);
    if (typeof snap.income === 'number') b.income = Math.max(10, snap.income);
    if (typeof snap.turboClockActive === 'boolean') {
      b.turboClockActive = snap.turboClockActive;
      b.incomeInterval = b.turboClockActive ? INCOME_INTERVAL * TURBO_CLOCK_MULT : INCOME_INTERVAL;
    }
    if (typeof snap.doubleSpawnActive === 'boolean') {
      b.doubleSpawnActive = snap.doubleSpawnActive;
    }
    if (snap.unitLevels && typeof snap.unitLevels === 'object') {
      b.unitLevels = { ...b.unitLevels, ...snap.unitLevels };
    }
    if (snap.towerBlueprints && typeof snap.towerBlueprints === 'object') {
      b.towerBlueprints = { ...b.towerBlueprints, ...snap.towerBlueprints };
    }
    // Reconcile opponent's towers if any placement/upgrade/sell packet was missed
    if (Array.isArray(snap.towers)) {
      const targetMap = new Map();
      for (const rt of snap.towers) {
        targetMap.set(`${rt.col},${rt.row}`, rt);
      }
      let changed = false;
      for (let i = b.towers.length - 1; i >= 0; i--) {
        const lt = b.towers[i];
        const key = `${lt.col},${lt.row}`;
        const rt = targetMap.get(key);
        if (!rt || rt.type !== lt.type) {
          b.occupancy[idxOf(lt.col, lt.row)] = 0;
          b.towers.splice(i, 1);
          changed = true;
        } else {
          if (rt.level && rt.level !== lt.level) lt.level = rt.level;
          targetMap.delete(key);
        }
      }
      for (const rt of targetMap.values()) {
        if (!inBounds(rt.col, rt.row) || !TOWERS[rt.type]) continue;
        const empowered = this.map.grid[rt.row][rt.col] === TILE.POWER;
        b.occupancy[idxOf(rt.col, rt.row)] = 1;
        b.towers.push({
          id: this.nextEntityId++,
          type: rt.type,
          col: rt.col,
          row: rt.row,
          x: rt.col + 0.5,
          y: rt.row + 0.5,
          level: rt.level || 1,
          empowered,
          investedGold: getTowerDeployCost(rt.type, rt.level || 1),
          cooldown: 0.1,
          aimAngle: Math.PI / 2,
          recoil: 0,
          kills: 0,
          totalDamage: 0,
          buildPop: 0.4,
        });
        changed = true;
      }
      if (changed) {
        b.flowField = computeFlowField(this.map.grid, b.occupancy);
        b.previewPaths = extractSpawnPreviewPaths(this.map.grid, b.flowField, this.map.spawnGroups);
        b.pathLength = getAveragePathLength(b.flowField, this.map.spawnTiles);
        this._repathAttackers(b);
      }
    }
  }

  loadLevel(levelIndex, isFreshCampaign = false) {
    const clamped = Math.max(0, Math.min(TOTAL_LEVELS - 1, levelIndex));
    this.levelIndex = clamped;
    this.map = MAPS[clamped];
    this.tick = 0;
    this.elapsed = 0;
    this.incomeTimer = 0;
    this.nextEntityId = 1;
    this.rng = createRng(10007 * (clamped + 1) + 42);
    this.commandLog = [];
    this.events = [];

    const humanLives = isFreshCampaign ? HUMAN_START_LIVES : this.humanCampaignLives;
    this.boards = [
      this._createBoard(0, this.map, humanLives),
      this._createBoard(1, this.map, AI_START_LIVES),
    ];
    // Consume one-round starting gold bonus once applied to the newly loaded round
    if (!isFreshCampaign) {
      this.campaignPerks.bonusStartGold = 0;
    }
  }

  selectLootChoice(choiceId) {
    if (this.phase !== PHASE.LEVEL_CLEAR || this.claimedLootChoice) {
      return { ok: false, error: 'Loot already locked in' };
    }
    const choice = this.pendingLootChoices.find((c) => c.id === choiceId);
    if (!choice) return { ok: false, error: 'Invalid loot choice' };
    if (choice.locked) return { ok: false, error: choice.lockReason || 'Locked!' };

    const lifeCost = Number(choice.lifeCost) || 0;
    if (lifeCost > 0 && this.boards[0].lives <= lifeCost) {
      return { ok: false, error: `Need at least ${lifeCost + 1} ❤️ to select this!` };
    }

    this.selectedLootChoice = choice;
    const baseLives = this.boards[0].lives;
    const previewLives = baseLives + (choice.kind === 'lives' ? 5 : 0) - lifeCost;
    const previewStartGold =
      START_GOLD +
      this.campaignPerks.bonusStartGold +
      (choice.kind === 'gold' ? Number(choice.amount) || LOOT_GOLD_BONUS : 0);

    return { ok: true, choice, previewLives, previewStartGold };
  }

  claimLootChoice(choiceId = null) {
    if (this.phase !== PHASE.LEVEL_CLEAR || this.claimedLootChoice) {
      return { ok: false, error: 'Loot already claimed' };
    }
    const targetId = choiceId || this.selectedLootChoice?.id;
    const choice = this.pendingLootChoices.find((c) => c.id === targetId);
    if (!choice) return { ok: false, error: 'Invalid loot choice' };
    if (choice.locked) return { ok: false, error: choice.lockReason || 'Locked!' };

    const lifeCost = Number(choice.lifeCost) || 0;
    if (lifeCost > 0) {
      if (this.boards[0].lives <= lifeCost) {
        return { ok: false, error: `Need at least ${lifeCost + 1} ❤️ to claim this!` };
      }
      this.boards[0].lives -= lifeCost;
      this.humanCampaignLives = this.boards[0].lives;
    }

    const perks = this.campaignPerks;
    switch (choice.kind) {
      case 'lives':
        this.boards[0].lives += 5;
        this.humanCampaignLives = this.boards[0].lives;
        break;
      case 'gold':
        perks.bonusStartGold += Number(choice.amount) || LOOT_GOLD_BONUS;
        break;
      case 'unlock_tower':
        perks.unlockedTowers[choice.targetId] = true;
        break;
      case 'unlock_attacker':
        perks.unlockedAttackers[choice.targetId] = true;
        break;
      case 'perm_tower_bp':
        perks.startTowerBlueprints[choice.targetId] = Math.max(
          perks.startTowerBlueprints[choice.targetId] || 1,
          choice.nextLevel
        );
        break;
      case 'perm_unit_lv':
        perks.startUnitLevels[choice.targetId] = Math.max(
          perks.startUnitLevels[choice.targetId] || 1,
          choice.nextLevel
        );
        break;
      case 'perm_income':
        perks.bonusBaseIncome += choice.amount || 10;
        break;
      case 'unlock_freeze':
        perks.freezeUnlocked = true;
        break;
      case 'upgrade_freeze_dur':
        perks.freezeDurTier = Math.min(FREEZE_DURATIONS.length, Math.max(perks.freezeDurTier || 1, choice.nextTier || 2));
        break;
      case 'upgrade_freeze_cd':
        perks.freezeCdTier = Math.min(FREEZE_COOLDOWNS.length, Math.max(perks.freezeCdTier || 1, choice.nextTier || 2));
        break;
      case 'power_item':
        if (choice.targetId && perks.inventory) {
          perks.inventory[choice.targetId] = (perks.inventory[choice.targetId] || 0) + 1;
        }
        break;
    }

    perks.claimedCount += 1;
    this.selectedLootChoice = choice;
    this.claimedLootChoice = choice;
    this._emit('loot_claimed', { choice });
    return { ok: true, choice };
  }

  advanceToNextLevel() {
    if (this.levelIndex + 1 >= TOTAL_LEVELS) {
      this.phase = PHASE.VICTORY;
      return;
    }
    this.humanCampaignLives = this.boards[0].lives;
    this.pendingLootChoices = [];
    this.selectedLootChoice = null;
    this.claimedLootChoice = null;
    this.loadLevel(this.levelIndex + 1, false);
    this.phase = PHASE.PLAYING;
    this.paused = false;
    this._emit('level_started', { level: this.levelIndex + 1 });
  }

  consumeEvents() {
    if (this.events.length === 0) return [];
    const out = this.events;
    this.events = [];
    return out;
  }

  _emit(type, payload = {}) {
    this.events.push({ type, tick: this.tick, ...payload });
  }

  _spawnParticles(board, x, y, count, color, speedMin = 0.8, speedMax = 2.6, size = 0.1) {
    if (board.particles.length > 95) return;
    for (let i = 0; i < count; i++) {
      const ang = this.rng() * Math.PI * 2;
      const spd = speedMin + this.rng() * (speedMax - speedMin);
      board.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.5,
        color,
        size: size * (0.7 + this.rng() * 0.6),
        age: 0,
        duration: 0.28 + this.rng() * 0.28,
      });
    }
  }

  getTowerAt(playerId, col, row) {
    const board = this.boards[playerId];
    for (let i = 0; i < board.towers.length; i++) {
      const t = board.towers[i];
      if (t.col === col && t.row === row) return t;
    }
    return null;
  }

  getTowerById(playerId, towerId) {
    const board = this.boards[playerId];
    for (let i = 0; i < board.towers.length; i++) {
      if (board.towers[i].id === towerId) return board.towers[i];
    }
    return null;
  }

  getEffectiveTowerStats(tower) {
    const base = getTowerLevelStats(tower.type, tower.level);
    if (!base) return null;
    if (!tower.empowered) return base;
    return {
      ...base,
      damage: Math.round(base.damage * POWER_TILE_DMG_MULT),
      range: base.range * POWER_TILE_RNG_MULT,
    };
  }

  previewPlacement(playerId, col, row) {
    const board = this.boards[playerId];
    return validateTowerPlacement(
      this.map.grid,
      board.occupancy,
      board.attackers,
      this.map.spawnTiles,
      this.map.spawnGroups,
      col,
      row
    );
  }

  dispatchCommand(playerId, cmd) {
    if (this.phase !== PHASE.PLAYING) {
      return { ok: false, error: 'Game not active' };
    }
    const board = this.boards[playerId];
    if (!board) return { ok: false, error: 'Invalid player' };

    let result;
    switch (cmd.type) {
      case CMD.PLACE_TOWER:
        result = this._cmdPlaceTower(board, cmd.towerType, cmd.col, cmd.row);
        break;
      case CMD.UPGRADE_TOWER:
        result = this._cmdUpgradeTower(board, cmd.towerId, cmd.col, cmd.row);
        break;
      case CMD.SELL_TOWER:
        result = this._cmdSellTower(board, cmd.towerId, cmd.col, cmd.row);
        break;
      case CMD.SEND_ATTACKER:
        result = this._cmdSendAttacker(board, cmd.unitType);
        break;
      case CMD.UPGRADE_UNIT_TYPE:
        result = this._cmdUpgradeUnitType(board, cmd.unitType);
        break;
      case CMD.UPGRADE_TOWER_BLUEPRINT:
        result = this._cmdUpgradeTowerBlueprint(board, cmd.towerType);
        break;
      case CMD.USE_FREEZE:
        result = this._cmdUseFreeze(board);
        break;
      case CMD.USE_POWERUP:
        result = this._cmdUsePowerUp(board, cmd.itemId);
        break;
      default:
        result = { ok: false, error: `Unknown command: ${cmd.type}` };
    }

    if (result.ok) {
      this.commandLog.push({ tick: this.tick, playerId, ...cmd });
      if (playerId === 0 && typeof this.onLocalCommand === 'function') {
        const netCmd = { ...cmd };
        if (cmd.type === CMD.UPGRADE_TOWER && result.tower) {
          netCmd.col = result.tower.col;
          netCmd.row = result.tower.row;
        } else if (cmd.type === CMD.SELL_TOWER && typeof result.col === 'number') {
          netCmd.col = result.col;
          netCmd.row = result.row;
        }
        this.onLocalCommand(netCmd);
      }
    }
    return result;
  }

  _cmdUpgradeUnitType(board, unitType) {
    const def = ATTACKERS[unitType];
    if (!def) return { ok: false, error: 'Unknown attacker' };
    const curLv = board.unitLevels[unitType] || 1;
    const cost = getUnitUpgradeCost(unitType, curLv);
    if (cost === null) return { ok: false, error: `${def.shortName} Maxed!` };
    if (board.gold < cost) {
      if (board.id === 0) {
        this._emit('insufficient_gold', { playerId: board.id, reason: `Need ${cost}g to upgrade ${def.shortName}!` });
      }
      return { ok: false, error: `Need ${cost}g!` };
    }

    board.gold -= cost;
    board.unitLevels[unitType] = curLv + 1;
    board.income += 4;

    board.popups.push({
      text: `⚔️ ${def.shortName.toUpperCase()} LV.${curLv + 1}!`,
      x: GRID_COLS / 2,
      y: 2.0,
      color: '#fb923c',
      age: 0,
      duration: 1.3,
      scale: 1.2,
      isIncome: true,
    });
    this._emit('unit_type_upgraded', { playerId: board.id, unitType, level: curLv + 1 });
    return { ok: true, unitType, level: curLv + 1 };
  }

  _cmdUpgradeTowerBlueprint(board, towerType) {
    const def = TOWERS[towerType];
    if (!def) return { ok: false, error: 'Unknown tower' };
    const curBp = board.towerBlueprints[towerType] || 1;
    const cost = getTowerBlueprintUpgradeCost(towerType, curBp);
    if (cost === null) return { ok: false, error: `${def.shortName} Blueprint Maxed!` };
    if (board.gold < cost) {
      if (board.id === 0) {
        this._emit('insufficient_gold', { playerId: board.id, reason: `Need ${cost}g for ${def.shortName} Lv.${curBp + 1}!` });
      }
      return { ok: false, error: `Need ${cost}g!` };
    }

    board.gold -= cost;
    board.towerBlueprints[towerType] = curBp + 1;

    board.popups.push({
      text: `🛡️ NEW ${def.shortName.toUpperCase()}S = LV.${curBp + 1}!`,
      x: GRID_COLS / 2,
      y: 2.3,
      color: '#fde047',
      age: 0,
      duration: 1.4,
      scale: 1.15,
      isIncome: true,
    });
    this._emit('tower_blueprint_upgraded', { playerId: board.id, towerType, level: curBp + 1 });
    return { ok: true, towerType, level: curBp + 1 };
  }

  _cmdPlaceTower(board, towerType, col, row) {
    const def = TOWERS[towerType];
    if (!def) return { ok: false, error: 'Unknown tower' };
    if (board.id === 0 && def.unlockable && !this.campaignPerks.unlockedTowers[towerType]) {
      return { ok: false, error: `${def.name} Locked!` };
    }

    const check = validateTowerPlacement(
      this.map.grid,
      board.occupancy,
      board.attackers,
      this.map.spawnTiles,
      this.map.spawnGroups,
      col,
      row
    );
    if (!check.valid) {
      if (board.id === 0) {
        this._emit('placement_rejected', { playerId: board.id, col, row, reason: check.reason });
      }
      return { ok: false, error: check.reason };
    }

    // New towers automatically default to the player's upgraded blueprint level!
    const bpLevel = board.towerBlueprints[towerType] || 1;
    const deployCost = getTowerDeployCost(towerType, bpLevel);

    if (board.gold < deployCost) {
      const reason = `Need ${deployCost}g!`;
      if (board.id === 0) {
        this._emit('insufficient_gold', { playerId: board.id, col, row, reason });
      }
      return { ok: false, error: reason };
    }

    const empowered = this.map.grid[row][col] === TILE.POWER;
    board.gold -= deployCost;

    const tower = {
      id: this.nextEntityId++,
      type: towerType,
      col,
      row,
      x: col + 0.5,
      y: row + 0.5,
      level: bpLevel,
      empowered,
      investedGold: deployCost,
      cooldown: 0.08,
      aimAngle: Math.PI / 2,
      recoil: 0,
      buildAnim: 1.0,
      idlePhase: this.rng() * Math.PI * 2,
      totalDamage: 0,
      kills: 0,
    };

    board.towers.push(tower);
    board.occupancy[idxOf(col, row)] = 1;
    board.flowField = check.flowField;
    board.previewPaths = check.previewPaths;
    board.pathLength = check.pathLength;
    this._repathAttackers(board);

    board.effects.push({
      kind: empowered ? 'upgrade' : 'build',
      x: tower.x,
      y: tower.y,
      color: empowered ? '#fde047' : def.accent,
      age: 0,
      duration: 0.45,
      radius: empowered ? 0.95 : 0.78,
    });
    this._spawnParticles(board, tower.x, tower.y, empowered ? 11 : 7, empowered ? '#fde047' : def.accent, 0.9, 2.6, 0.1);
    board.popups.push({
      text: empowered ? `✨ +30% DMG!` : `-${deployCost}g`,
      x: tower.x,
      y: tower.y - 0.35,
      color: empowered ? '#fef08a' : '#fde68a',
      age: 0,
      duration: 0.85,
      scale: empowered ? 1.05 : 0.9,
    });

    this._emit('tower_placed', { playerId: board.id, towerId: tower.id, towerType, level: bpLevel, empowered, col, row });
    return { ok: true, tower };
  }

  _cmdUpgradeTower(board, towerId, col = null, row = null) {
    let tower = this.getTowerById(board.id, towerId);
    if (!tower && typeof col === 'number' && typeof row === 'number') {
      tower = this.getTowerAt(board.id, col, row);
    }
    if (!tower) return { ok: false, error: 'Tower not found' };
    const cost = getTowerUpgradeCost(tower.type, tower.level);
    if (cost === null) return { ok: false, error: 'Max Level Reached!' };
    if (board.gold < cost) {
      if (board.id === 0) {
        this._emit('insufficient_gold', { playerId: board.id, reason: `Need ${cost}g to Upgrade!` });
      }
      return { ok: false, error: `Need ${cost}g!` };
    }

    board.gold -= cost;
    tower.level += 1;
    tower.investedGold += cost;
    tower.buildAnim = 1.0;

    const def = TOWERS[tower.type];
    board.effects.push({
      kind: 'upgrade',
      x: tower.x,
      y: tower.y,
      color: '#facc15',
      age: 0,
      duration: 0.52,
      radius: 1.0,
    });
    this._spawnParticles(board, tower.x, tower.y, 10, '#fde047', 1.2, 3.0, 0.11);
    board.popups.push({
      text: `★ LV.${tower.level}!`,
      x: tower.x,
      y: tower.y - 0.4,
      color: '#fef08a',
      age: 0,
      duration: 0.95,
      scale: 1.1,
    });

    this._emit('tower_upgraded', {
      playerId: board.id,
      towerId: tower.id,
      towerType: tower.type,
      level: tower.level,
      color: def.color,
    });
    return { ok: true, tower };
  }

  _cmdSellTower(board, towerId, col = null, row = null) {
    let idx = board.towers.findIndex((t) => t.id === towerId);
    if (idx === -1 && typeof col === 'number' && typeof row === 'number') {
      idx = board.towers.findIndex((t) => t.col === col && t.row === row);
    }
    if (idx === -1) return { ok: false, error: 'Tower not found' };

    const tower = board.towers[idx];
    const refund = Math.round(tower.investedGold * SELL_REFUND_RATE);
    board.gold += refund;
    board.towers.splice(idx, 1);
    board.occupancy[idxOf(tower.col, tower.row)] = 0;

    board.flowField = computeFlowField(this.map.grid, board.occupancy);
    board.previewPaths = extractSpawnPreviewPaths(this.map.grid, board.flowField, this.map.spawnGroups);
    board.pathLength = getAveragePathLength(board.flowField, this.map.spawnTiles);
    this._repathAttackers(board);

    board.effects.push({
      kind: 'sell',
      x: tower.x,
      y: tower.y,
      color: '#fde047',
      age: 0,
      duration: 0.35,
      radius: 0.7,
    });
    this._spawnParticles(board, tower.x, tower.y, 8, '#fde047', 1.0, 2.5, 0.1);
    board.popups.push({
      text: `+${refund}g`,
      x: tower.x,
      y: tower.y - 0.3,
      color: '#4ade80',
      age: 0,
      duration: 0.9,
      scale: 1.05,
    });

    this._emit('tower_sold', { playerId: board.id, towerId: tower.id, refund, col: tower.col, row: tower.row });
    return { ok: true, refund, col: tower.col, row: tower.row };
  }

  _cmdSendAttacker(senderBoard, unitType) {
    const def = ATTACKERS[unitType];
    if (!def) return { ok: false, error: 'Unknown unit' };
    if (senderBoard.id === 0 && def.unlockable && !this.campaignPerks.unlockedAttackers[unitType]) {
      return { ok: false, error: `${def.name} Locked!` };
    }

    if ((senderBoard.sendCooldowns[unitType] || 0) > 0) {
      return { ok: false, error: 'Cooldown' };
    }
    const unitLevel = senderBoard.unitLevels[unitType] || 1;
    const sendCost = getUnitSendCost(unitType, unitLevel);
    if (senderBoard.gold < sendCost) {
      if (senderBoard.id === 0) {
        this._emit('insufficient_gold', { playerId: senderBoard.id, reason: `Need ${sendCost}g!` });
      }
      return { ok: false, error: `Need ${sendCost}g!` };
    }

    const tier = getUnitTier(unitLevel);
    const targetBoard = this.boards[1 - senderBoard.id];
    const spawns = this.map.spawnTiles;
    const spawnTile = spawns[targetBoard.spawnCursor % spawns.length];
    targetBoard.spawnCursor += 1;

    const scaledIncome = Math.round(def.incomeBonus * tier.incomeMult);
    const scaledHp = Math.round(def.hp * tier.hpMult);
    const scaledSpeed = def.speed * tier.speedMult;
    const scaledBounty = getUnitBounty(unitType, unitLevel);

    senderBoard.gold -= sendCost;
    senderBoard.income += scaledIncome;
    senderBoard.unitsSent += 1;
    senderBoard.sendCooldowns[unitType] = def.isBoss ? 0.55 : SEND_COOLDOWN;
    if (senderBoard.id === 0) this.totalSent += 1;

    const jitterX = (this.rng() - 0.5) * 0.22;
    const startX = spawnTile.col + 0.5 + jitterX;
    const startY = spawnTile.row + 0.24;

    const spIdx = idxOf(spawnTile.col, spawnTile.row);
    const nextC = targetBoard.flowField.nextCol[spIdx];
    const nextR = targetBoard.flowField.nextRow[spIdx];

    const spawnOne = (offsetX = 0, offsetY = 0) => {
      const spX = Math.max(0.25, Math.min(GRID_COLS - 0.25, startX + offsetX));
      const spY = Math.max(0.12, startY + offsetY);
      const u = {
        id: this.nextEntityId++,
        type: unitType,
        tier: unitLevel,
        isBoss: !!def.isBoss,
        slowImmune: !!def.slowImmune,
        lifeDamage: def.lifeDamage || 1,
        x: spX,
        y: spY,
        vx: 0,
        vy: 1,
        hp: scaledHp,
        maxHp: scaledHp,
        baseSpeed: scaledSpeed,
        radius: def.radius,
        bounty: scaledBounty,
        slowTimer: 0,
        slowFactor: 0,
        boosted: false,
        healing: false,
        hitFlash: 0,
        animPhase: this.rng() * Math.PI * 2,
        targetCol: nextC >= 0 ? nextC : spawnTile.col,
        targetRow: nextR >= 0 ? nextR : spawnTile.row,
      };
      targetBoard.attackers.push(u);
      return u;
    };

    const attacker = spawnOne(0, 0);
    let doubled = false;
    if (senderBoard.doubleSpawnActive) {
      senderBoard.doubleSpawnCounter = (senderBoard.doubleSpawnCounter || 0) + 1;
      if (senderBoard.doubleSpawnCounter % DOUBLE_SPAWN_EVERY === 0) {
        doubled = true;
        spawnOne((this.rng() - 0.5) * 0.28, -0.1);
        targetBoard.popups.push({
          text: '📯 2× DOUBLE!',
          x: Math.max(1.4, Math.min(GRID_COLS - 1.4, startX)),
          y: startY + 0.75,
          color: '#f472b6',
          age: 0,
          duration: 1.05,
          scale: 1.15,
        });
      }
    }

    targetBoard.effects.push({
      kind: def.isBoss ? 'boss_spawn' : 'spawn',
      x: startX,
      y: startY + 0.2,
      color: doubled ? '#f472b6' : def.accent,
      age: 0,
      duration: def.isBoss ? 0.65 : 0.35,
      radius: def.isBoss ? 1.2 : doubled ? 0.85 : 0.58,
    });
    this._spawnParticles(targetBoard, startX, startY + 0.2, def.isBoss ? 14 : doubled ? 10 : 5, doubled ? '#f472b6' : def.accent, 0.8, 2.8, def.isBoss ? 0.14 : 0.08);
    if (def.isBoss) targetBoard.screenShake = 0.32;

    this._emit(def.isBoss ? 'boss_sent' : 'attacker_sent', {
      senderId: senderBoard.id,
      targetId: targetBoard.id,
      unitType,
      tier: unitLevel,
      incomeBonus: scaledIncome,
      doubled,
    });
    return { ok: true, attacker, doubled };
  }

  _cmdUseFreeze(board) {
    if (!board.freezeUnlocked) {
      return { ok: false, error: 'Unlock Glacier Freeze via Campaign Loot first!' };
    }
    if (board.freezeTimer > 0) {
      return { ok: false, error: 'Glacier Freeze already active!' };
    }
    if (board.freezeCooldown > 0) {
      return { ok: false, error: `Freeze cooling down (${Math.ceil(board.freezeCooldown)}s)` };
    }

    board.freezeTimer = board.freezeDuration;
    board.freezeCooldown = board.freezeMaxCooldown;
    board.screenShake = Math.max(board.screenShake, 0.16);
    board.effects.push({
      kind: 'freeze_pulse',
      x: GRID_COLS / 2,
      y: GRID_ROWS / 2,
      color: '#38bdf8',
      age: 0,
      duration: 0.65,
      radius: 5.5,
    });
    for (const u of board.attackers) {
      this._spawnParticles(board, u.x, u.y, 4, '#bae6fd', 0.5, 1.8, 0.09);
    }
    board.popups.push({
      text: `❄️ FROZEN ${board.freezeDuration}s!`,
      x: GRID_COLS / 2,
      y: 2.2,
      color: '#7dd3fc',
      age: 0,
      duration: 1.35,
      scale: 1.3,
      isIncome: true,
    });
    this._emit('power_freeze', {
      playerId: board.id,
      duration: board.freezeDuration,
      cooldown: board.freezeMaxCooldown,
    });
    return { ok: true, duration: board.freezeDuration };
  }

  _cmdUsePowerUp(board, itemId) {
    if (!SINGLE_USE_POWERUP_IDS.includes(itemId)) {
      return { ok: false, error: 'Unknown power-up' };
    }
    const isComp = this.isCompetitiveMode();
    if (!isComp) {
      if (board.id === 0 && (this.campaignPerks.inventory?.[itemId] || 0) <= 0) {
        return { ok: false, error: `No ${POWERUPS[itemId].name} left!` };
      }
    } else if (board.id === 0) {
      if (!board.matchItem || board.matchItem.id !== itemId || board.matchItem.used) {
        return { ok: false, error: 'Match power-up already used!' };
      }
    } else if (board.matchItem?.used) {
      return { ok: false, error: 'Opponent power-up already used' };
    }

    // Pre-validate so players never accidentally waste a single-use item
    if (itemId === 'turbo_clock' && board.turboClockActive) {
      return { ok: false, error: 'Turbo Clock is already active this level!' };
    }
    if (itemId === 'double_spawn' && board.doubleSpawnActive) {
      return { ok: false, error: 'Double Spawn is already active this level!' };
    }
    if (itemId === 'nuke' && board.attackers.length === 0) {
      return { ok: false, error: 'No attackers on your board to wipe!' };
    }
    if (itemId === 'overclock') {
      const upgradeable = board.towers.filter((t) => t.level < 3);
      if (upgradeable.length === 0) {
        return { ok: false, error: 'No Lv.1–2 towers on your board to upgrade!' };
      }
    }

    // Consume charge
    if (!isComp) {
      if (board.id === 0 && this.campaignPerks.inventory) {
        this.campaignPerks.inventory[itemId] = Math.max(0, (this.campaignPerks.inventory[itemId] || 0) - 1);
      }
    } else {
      if (!board.matchItem) board.matchItem = { id: itemId, used: true };
      else board.matchItem.used = true;
    }

    let detail = {};
    if (itemId === 'turbo_clock') {
      board.turboClockActive = true;
      board.incomeInterval = INCOME_INTERVAL * TURBO_CLOCK_MULT;
      board.incomeFlashTimer = 0.8;
      board.popups.push({
        text: '⏳ TURBO CASH! (-20% CD)',
        x: GRID_COLS / 2,
        y: 2.1,
        color: '#fde047',
        age: 0,
        duration: 1.5,
        scale: 1.25,
        isIncome: true,
      });
      this._spawnParticles(board, GRID_COLS / 2, 1.5, 16, '#facc15', 1.2, 3.6, 0.12);
    } else if (itemId === 'double_spawn') {
      board.doubleSpawnActive = true;
      board.doubleSpawnCounter = 0;
      board.popups.push({
        text: '📯 2× EVERY 5TH SPAWN!',
        x: GRID_COLS / 2,
        y: 2.1,
        color: '#f472b6',
        age: 0,
        duration: 1.5,
        scale: 1.25,
        isIncome: true,
      });
      this._spawnParticles(board, GRID_COLS / 2, 1.5, 16, '#ec4899', 1.2, 3.6, 0.12);
    } else if (itemId === 'nuke') {
      // Wipe all attackers on board at once — NO kill gold bounty (balanced emergency save!)
      const wipedCount = board.attackers.length;
      for (const u of board.attackers) {
        this._spawnParticles(board, u.x, u.y, 8, '#fb923c', 1.4, 4.2, 0.13);
        board.effects.push({
          kind: 'hit',
          x: u.x,
          y: u.y,
          color: '#fde047',
          age: 0,
          duration: 0.42,
          radius: 0.8,
        });
      }
      board.attackers.length = 0;
      board.kills += wipedCount;
      if (board.id === 0) this.totalKills += wipedCount;
      board.nukeFlashTimer = 0.85;
      board.screenShake = 0.55;
      board.effects.push({
        kind: 'nuke_wave',
        x: GRID_COLS / 2,
        y: GRID_ROWS / 2,
        color: '#ef4444',
        age: 0,
        duration: 0.75,
        radius: 7.2,
      });
      board.popups.push({
        text: `☢️ ABYSSAL NUKE! (${wipedCount} WIPED)`,
        x: GRID_COLS / 2,
        y: GRID_ROWS / 2,
        color: '#fef08a',
        age: 0,
        duration: 1.6,
        scale: 1.38,
        isIncome: true,
      });
      detail = { wipedCount };
    } else if (itemId === 'overclock') {
      let upgraded = 0;
      for (const t of board.towers) {
        if (t.level < 3) {
          t.level += 1;
          t.buildAnim = 1.0;
          upgraded += 1;
          board.effects.push({
            kind: 'overclock_tower',
            x: t.x,
            y: t.y,
            color: '#c084fc',
            age: 0,
            duration: 0.55,
            radius: 0.95,
          });
          this._spawnParticles(board, t.x, t.y, 8, '#fde047', 1.0, 3.0, 0.11);
        }
      }
      board.overclockFlashTimer = 0.65;
      board.screenShake = 0.24;
      board.popups.push({
        text: `⚡ OVERCLOCK! (${upgraded} TOWERS +1 LV)`,
        x: GRID_COLS / 2,
        y: 2.3,
        color: '#d8b4fe',
        age: 0,
        duration: 1.55,
        scale: 1.28,
        isIncome: true,
      });
      detail = { upgraded };
    }

    this._emit('power_used', { playerId: board.id, itemId, ...detail });
    return { ok: true, itemId, ...detail };
  }

  _repathAttackers(board) {
    const { nextCol, nextRow, dist } = board.flowField;
    for (let i = 0; i < board.attackers.length; i++) {
      const u = board.attackers[i];
      const uc = Math.max(0, Math.min(GRID_COLS - 1, Math.floor(u.x)));
      const ur = Math.max(0, Math.min(GRID_ROWS - 1, Math.floor(u.y)));
      const ui = idxOf(uc, ur);

      const targetInvalid =
        !inBounds(u.targetCol, u.targetRow) ||
        board.occupancy[idxOf(u.targetCol, u.targetRow)] === 1 ||
        dist[idxOf(u.targetCol, u.targetRow)] < 0;

      if (targetInvalid || (nextCol[ui] >= 0 && dist[idxOf(u.targetCol, u.targetRow)] > dist[ui])) {
        if (nextCol[ui] >= 0) {
          u.targetCol = nextCol[ui];
          u.targetRow = nextRow[ui];
        } else {
          u.targetCol = uc;
          u.targetRow = ur;
        }
      }
    }
  }

  step(dt = FIXED_DT) {
    if (this.phase !== PHASE.PLAYING || this.paused) return;

    this.tick += 1;
    this.elapsed += dt;
    this.campaignTime += dt;

    // 1. Per-board income timers (supports Turbo Clock 20% faster countdown independently per player!)
    for (let p = 0; p < 2; p++) {
      const b = this.boards[p];
      const interval = b.turboClockActive ? INCOME_INTERVAL * TURBO_CLOCK_MULT : INCOME_INTERVAL;
      b.incomeInterval = interval;
      b.incomeTimer += dt;
      if (b.incomeTimer >= interval) {
        b.incomeTimer -= interval;
        b.gold += b.income;
        b.incomeTicks += 1;
        b.incomeFlashTimer = 0.65;
        b.popups.push({
          text: `+${b.income}g`,
          x: GRID_COLS / 2,
          y: 1.35,
          color: b.turboClockActive ? '#fbbf24' : '#fde047',
          age: 0,
          duration: 1.15,
          scale: 1.25,
          isIncome: true,
        });
        if (p === 0) {
          this._emit('income_tick', {
            playerId: 0,
            humanIncome: b.income,
            aiIncome: this.boards[1].income,
          });
        }
      }
    }
    this.incomeTimer = this.boards[0].incomeTimer;

    // 2. Step both boards symmetrically
    for (let p = 0; p < 2; p++) {
      this._stepBoard(this.boards[p], dt);
    }

    // 3. Check Win / Loss conditions
    const human = this.boards[0];
    const ai = this.boards[1];
    this.humanCampaignLives = human.lives;

    if (this.isCompetitiveMode()) {
      if (human.lives <= 0) {
        this.phase = PHASE.DEFEAT;
        this._emit('match_defeat', {
          mode: this.matchMode,
          duration: this.elapsed,
          matchMeta: this.matchMeta,
        });
      } else if (ai.lives <= 0) {
        this.phase = PHASE.VICTORY;
        this._emit('match_victory', {
          mode: this.matchMode,
          duration: this.elapsed,
          livesRemaining: human.lives,
          matchMeta: this.matchMeta,
        });
      }
      return;
    }

    if (human.lives <= 0) {
      this.phase = PHASE.DEFEAT;
      this._emit('game_defeat', { level: this.levelIndex + 1 });
    } else if (ai.lives <= 0) {
      const flawless = human.lives >= human.livesAtStart;
      this.lastClearFlawless = flawless;
      if (this.levelIndex + 1 >= TOTAL_LEVELS) {
        this.phase = PHASE.VICTORY;
        this._emit('campaign_victory', { livesRemaining: human.lives, flawless });
      } else {
        if (flawless) {
          this.campaignPerks.bonusStartGold += FLAWLESS_CLEAR_GOLD;
        }
        this.phase = PHASE.LEVEL_CLEAR;
        this.pendingLootChoices = generatePostRoundLoot(this.campaignPerks, this.levelIndex + 1);
        this.selectedLootChoice = null;
        this.claimedLootChoice = null;
        this._emit('level_clear', { level: this.levelIndex + 1, livesRemaining: human.lives, flawless });
      }
    }
  }

  _stepBoard(board, dt) {
    for (const key of ['fry', 'brute', 'rider', 'drake', 'boss']) {
      if (board.sendCooldowns[key] > 0) {
        board.sendCooldowns[key] = Math.max(0, board.sendCooldowns[key] - dt);
      }
    }
    if (board.leakFlashTimer > 0) board.leakFlashTimer = Math.max(0, board.leakFlashTimer - dt);
    if (board.incomeFlashTimer > 0) board.incomeFlashTimer = Math.max(0, board.incomeFlashTimer - dt);
    if (board.screenShake > 0) board.screenShake = Math.max(0, board.screenShake - dt);
    if (board.freezeTimer > 0) board.freezeTimer = Math.max(0, board.freezeTimer - dt);
    if (board.freezeCooldown > 0) board.freezeCooldown = Math.max(0, board.freezeCooldown - dt);
    if (board.nukeFlashTimer > 0) board.nukeFlashTimer = Math.max(0, board.nukeFlashTimer - dt);
    if (board.overclockFlashTimer > 0) board.overclockFlashTimer = Math.max(0, board.overclockFlashTimer - dt);

    const isFrozen = board.freezeTimer > 0;
    const { dist, nextCol, nextRow } = board.flowField;
    for (let i = board.attackers.length - 1; i >= 0; i--) {
      const u = board.attackers[i];
      if (u.hitFlash > 0) u.hitFlash = Math.max(0, u.hitFlash - dt);

      // Glacier Freeze: completely pauses incoming attackers while you build and your cash keeps clicking!
      if (isFrozen) {
        u.frozen = true;
        continue;
      }
      u.frozen = false;

      if (u.slowTimer > 0) {
        u.slowTimer = Math.max(0, u.slowTimer - dt);
        if (u.slowTimer === 0) u.slowFactor = 0;
      }

      const uc = Math.max(0, Math.min(GRID_COLS - 1, Math.floor(u.x)));
      const ur = Math.max(0, Math.min(GRID_ROWS - 1, Math.floor(u.y)));
      const ui = idxOf(uc, ur);
      const tileUnder = this.map.grid[ur][uc];

      // Interactive challenge tiles: Speed Boost & Healing Spring!
      u.boosted = tileUnder === TILE.BOOST;
      u.healing = tileUnder === TILE.HEAL;
      if (u.healing && u.hp < u.maxHp) {
        u.hp = Math.min(u.maxHp, u.hp + u.maxHp * HEAL_TILE_HP_RATE * dt);
        if (this.tick % 20 === 0) {
          this._spawnParticles(board, u.x, u.y - 0.1, 1, '#4ade80', 0.4, 1.0, 0.08);
        }
      }

      const speed = u.baseSpeed * (1 - u.slowFactor) * (u.boosted ? BOOST_TILE_SPEED_MULT : 1.0);
      u.animPhase += dt * (5.2 + speed * 2.5);

      if (dist[ui] === 0) {
        const gx = uc + 0.5;
        const gy = GRID_ROWS - 0.15;
        const dx = gx - u.x;
        const dy = gy - u.y;
        const len = Math.hypot(dx, dy);
        if (len <= speed * dt + 0.08 || u.y >= GRID_ROWS - 0.25) {
          board.attackers.splice(i, 1);
          const dmgLives = u.lifeDamage || 1;
          board.lives = Math.max(0, board.lives - dmgLives);
          board.leaks += dmgLives;
          board.leakFlashTimer = 0.7;
          board.screenShake = u.isBoss ? 0.4 : 0.2;
          board.effects.push({
            kind: 'leak',
            x: u.x,
            y: GRID_ROWS - 0.4,
            color: '#ef4444',
            age: 0,
            duration: 0.6,
            radius: u.isBoss ? 1.5 : 1.0,
          });
          this._spawnParticles(board, u.x, GRID_ROWS - 0.5, u.isBoss ? 16 : 9, '#f87171', 1.2, 3.6, 0.12);
          board.popups.push({
            text: `-${dmgLives} ❤️`,
            x: Math.max(1.2, Math.min(GRID_COLS - 1.2, u.x)),
            y: GRID_ROWS - 1.0,
            color: '#f87171',
            age: 0,
            duration: 1.15,
            scale: u.isBoss ? 1.4 : 1.15,
          });
          this._emit('life_lost', { playerId: board.id, livesLeft: board.lives, dmgLives });
          continue;
        }
        u.vx = dx / len;
        u.vy = dy / len;
        u.x += u.vx * speed * dt;
        u.y += u.vy * speed * dt;
        continue;
      }

      if (!inBounds(u.targetCol, u.targetRow) || board.occupancy[idxOf(u.targetCol, u.targetRow)]) {
        if (nextCol[ui] >= 0) {
          u.targetCol = nextCol[ui];
          u.targetRow = nextRow[ui];
        }
      }

      const tx = u.targetCol + 0.5;
      const ty = u.targetRow + 0.5;
      const dx = tx - u.x;
      const dy = ty - u.y;
      const d = Math.hypot(dx, dy);

      const stepDist = speed * dt;
      if (d <= stepDist + 0.05) {
        u.x = tx;
        u.y = ty;
        const ti = idxOf(u.targetCol, u.targetRow);
        if (nextCol[ti] >= 0) {
          u.targetCol = nextCol[ti];
          u.targetRow = nextRow[ti];
        }
      } else {
        u.vx = dx / d;
        u.vy = dy / d;
        u.x += u.vx * stepDist;
        u.y += u.vy * stepDist;
      }
    }

    // Step towers (respecting Power Shrine empowered bonus!)
    for (let i = 0; i < board.towers.length; i++) {
      const t = board.towers[i];
      t.idlePhase = (t.idlePhase || 0) + dt * 3.8;
      if (t.buildAnim > 0) t.buildAnim = Math.max(0, t.buildAnim - dt * 3.5);
      if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - dt * 5.0);
      if (t.cooldown > 0) t.cooldown = Math.max(0, t.cooldown - dt);

      if (t.cooldown > 0 || board.attackers.length === 0) continue;

      const stats = this.getEffectiveTowerStats(t);
      const rangeSq = stats.range * stats.range;

      let bestTarget = null;
      let bestScore = Infinity;

      for (let j = 0; j < board.attackers.length; j++) {
        const u = board.attackers[j];
        const dx = u.x - t.x;
        const dy = u.y - t.y;
        if (dx * dx + dy * dy > rangeSq) continue;

        const uc = Math.max(0, Math.min(GRID_COLS - 1, Math.floor(u.x)));
        const ur = Math.max(0, Math.min(GRID_ROWS - 1, Math.floor(u.y)));
        const tileDist = dist[idxOf(uc, ur)];
        const fracToNext = Math.hypot(u.targetCol + 0.5 - u.x, u.targetRow + 0.5 - u.y);
        const score = (tileDist >= 0 ? tileDist : 999) + fracToNext * 0.8;

        if (score < bestScore) {
          bestScore = score;
          bestTarget = u;
        }
      }

      if (bestTarget) {
        const def = TOWERS[t.type];
        t.aimAngle = Math.atan2(bestTarget.y - t.y, bestTarget.x - t.x);
        t.cooldown = 1 / stats.fireRate;
        t.recoil = 1.0;

        const muzzleX = t.x + Math.cos(t.aimAngle) * 0.28;
        const muzzleY = t.y + Math.sin(t.aimAngle) * 0.28;

        if (t.type === 'prism') {
          this._firePrismChain(board, t, stats, def, muzzleX, muzzleY, bestTarget);
        } else {
          board.projectiles.push({
            id: this.nextEntityId++,
            towerId: t.id,
            towerType: t.type,
            level: t.level,
            x: muzzleX,
            y: muzzleY,
            targetId: bestTarget.id,
            targetX: bestTarget.x,
            targetY: bestTarget.y,
            speed: def.projectileSpeed,
            damage: stats.damage,
            splashRadius: stats.splashRadius || def.splashRadius || 0,
            slowFactor: def.slowFactor || 0,
            slowDuration: def.slowDuration || 0,
            color: def.color,
            accent: def.accent,
          });
        }

        this._emit('tower_fired', { playerId: board.id, towerType: t.type, level: t.level });
      }
    }

    // Step projectiles
    for (let i = board.projectiles.length - 1; i >= 0; i--) {
      const p = board.projectiles[i];
      let target = null;
      for (let j = 0; j < board.attackers.length; j++) {
        if (board.attackers[j].id === p.targetId) {
          target = board.attackers[j];
          break;
        }
      }
      if (target) {
        p.targetX = target.x;
        p.targetY = target.y;
      }

      const dx = p.targetX - p.x;
      const dy = p.targetY - p.y;
      const d = Math.hypot(dx, dy);
      const stepDist = p.speed * dt;

      if (d <= stepDist + 0.14) {
        this._resolveProjectileHit(board, p, target);
        board.projectiles.splice(i, 1);
      } else {
        p.x += (dx / d) * stepDist;
        p.y += (dy / d) * stepDist;
      }
    }

    // Step effects, particles, popups
    for (let i = board.effects.length - 1; i >= 0; i--) {
      board.effects[i].age += dt;
      if (board.effects[i].age >= board.effects[i].duration) board.effects.splice(i, 1);
    }
    for (let i = board.particles.length - 1; i >= 0; i--) {
      const pt = board.particles[i];
      pt.age += dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 3.2 * dt;
      if (pt.age >= pt.duration) board.particles.splice(i, 1);
    }
    for (let i = board.popups.length - 1; i >= 0; i--) {
      board.popups[i].age += dt;
      if (board.popups[i].age >= board.popups[i].duration) board.popups.splice(i, 1);
    }
  }

  _resolveProjectileHit(board, p, directTarget) {
    const tower = this.getTowerById(board.id, p.towerId);

    if (p.splashRadius > 0) {
      const rSq = p.splashRadius * p.splashRadius;
      board.effects.push({
        kind: 'storm_splash',
        x: p.targetX,
        y: p.targetY,
        color: '#a5b4fc',
        age: 0,
        duration: 0.36,
        radius: p.splashRadius,
      });
      this._spawnParticles(board, p.targetX, p.targetY, 6, '#bae6fd', 1.0, 2.8, 0.08);

      for (let j = board.attackers.length - 1; j >= 0; j--) {
        const u = board.attackers[j];
        const dx = u.x - p.targetX;
        const dy = u.y - p.targetY;
        if (dx * dx + dy * dy <= rSq) {
          this._damageAttacker(board, u, p.damage, tower, p.slowFactor, p.slowDuration);
        }
      }
    } else if (directTarget && directTarget.hp > 0) {
      board.effects.push({
        kind: p.towerType === 'rex' ? 'rex_hit' : 'coral_hit',
        x: directTarget.x,
        y: directTarget.y,
        color: p.color,
        age: 0,
        duration: p.towerType === 'rex' ? 0.34 : 0.2,
        radius: p.towerType === 'rex' ? 0.72 : 0.35,
      });
      if (p.towerType === 'rex') {
        this._spawnParticles(board, directTarget.x, directTarget.y, 7, '#fb923c', 1.1, 3.0, 0.1);
      }
      this._damageAttacker(board, directTarget, p.damage, tower, 0, 0);
    }
  }

  _firePrismChain(board, tower, stats, def, startX, startY, firstTarget) {
    const maxHits = stats.chainTargets || 3;
    const chainRangeSq = (def.chainRange || 2.35) * (def.chainRange || 2.35);
    const falloff = def.chainFalloff || 0.68;

    const hitIds = new Set();
    const chainList = [];
    let current = firstTarget;
    let dmg = stats.damage;

    while (current && chainList.length < maxHits) {
      hitIds.add(current.id);
      chainList.push({ unit: current, x: current.x, y: current.y, damage: dmg });

      // Find nearest un-zapped attacker within chain range
      let nextUnit = null;
      let bestDistSq = chainRangeSq;
      for (let k = 0; k < board.attackers.length; k++) {
        const cand = board.attackers[k];
        if (cand.hp <= 0 || hitIds.has(cand.id)) continue;
        const dx = cand.x - current.x;
        const dy = cand.y - current.y;
        const dSq = dx * dx + dy * dy;
        if (dSq <= bestDistSq) {
          bestDistSq = dSq;
          nextUnit = cand;
        }
      }
      current = nextUnit;
      dmg *= falloff;
    }

    const points = [{ x: startX, y: startY }, ...chainList.map((c) => ({ x: c.x, y: c.y }))];
    board.effects.push({
      kind: 'chain_lightning',
      x: startX,
      y: startY,
      points,
      color: '#2dd4bf',
      age: 0,
      duration: 0.24,
      radius: 0.5,
    });

    for (let k = 0; k < chainList.length; k++) {
      const entry = chainList[k];
      this._spawnParticles(board, entry.x, entry.y, 4, '#5eead4', 0.9, 2.5, 0.08);
      if (entry.unit.hp > 0) {
        this._damageAttacker(board, entry.unit, entry.damage, tower, 0, 0);
      }
    }
  }

  _damageAttacker(board, attacker, amount, tower, slowFactor, slowDuration) {
    attacker.hp -= amount;
    attacker.hitFlash = 0.13;
    if (tower) tower.totalDamage += amount;

    if (slowFactor > 0 && slowDuration > 0 && !attacker.slowImmune) {
      attacker.slowFactor = Math.max(attacker.slowFactor, slowFactor);
      attacker.slowTimer = Math.max(attacker.slowTimer, slowDuration);
    }

    if (board.popups.length < 34) {
      board.popups.push({
        text: `-${Math.round(amount)}`,
        x: attacker.x + (this.rng() - 0.5) * 0.22,
        y: attacker.y - 0.26,
        color: slowFactor > 0 ? '#bae6fd' : amount >= 50 ? '#fb923c' : '#ffffff',
        age: 0,
        duration: 0.52,
        scale: amount >= 50 ? 1.0 : 0.8,
      });
    }

    if (attacker.hp <= 0) {
      const idx = board.attackers.indexOf(attacker);
      if (idx !== -1) board.attackers.splice(idx, 1);
      board.gold += attacker.bounty;
      board.kills += 1;
      if (board.id === 0) this.totalKills += 1;
      if (tower) tower.kills += 1;

      board.effects.push({
        kind: 'kill',
        x: attacker.x,
        y: attacker.y,
        color: '#fde047',
        age: 0,
        duration: 0.38,
        radius: attacker.isBoss ? 1.15 : 0.6,
      });
      this._spawnParticles(board, attacker.x, attacker.y, attacker.isBoss ? 16 : 7, '#fde047', 1.1, 3.2, 0.1);
      board.popups.push({
        text: `+${attacker.bounty}g`,
        x: attacker.x,
        y: attacker.y - 0.35,
        color: '#fde047',
        age: 0,
        duration: 0.85,
        scale: attacker.isBoss ? 1.25 : 0.98,
      });

      this._emit('attacker_killed', {
        playerId: board.id,
        unitType: attacker.type,
        bounty: attacker.bounty,
      });
    }
  }
}
