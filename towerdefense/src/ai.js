// SwishFish Maze Wars — Progressive AI Opponent Controller (Levels 1-10)
// Supports individual unit upgrades, tower blueprint upgrades, Power Shrine targeting, and Boss pushes.

import {
  GRID_COLS,
  GRID_ROWS,
  CMD,
  PHASE,
  TOWERS,
  ATTACKERS,
  getTowerUpgradeCost,
  getTowerBlueprintUpgradeCost,
  getTowerDeployCost,
  getUnitSendCost,
  getUnitUpgradeCost,
} from './constants.js?v=46';
import { idxOf } from './pathfinding.js';

export function buildRankedAiProfile(aiMmr = 1000) {
  // Normalize 0.0 (Bronze ~900) .. 1.0 (Legend ~2700+)
  const t = Math.max(0, Math.min(1, ((Number(aiMmr) || 1000) - 900) / 1800));
  return {
    goldMult: 0.96 + t * 0.24,
    incomeMult: 0.96 + t * 0.22,
    thinkInterval: 1.05 - t * 0.68,
    maxTowers: Math.round(9 + t * 11),
    maxTowerLevel: t < 0.22 ? 2 : 3,
    maxUnitLevel: Math.min(5, Math.round(2 + t * 3)),
    upgradeBias: 0.28 + t * 0.34,
    ecoFocus: 0.42 + t * 0.2,
    aggression: 0.45 + t * 0.48,
    wavePushThreshold: Math.round(135 + t * 110),
    allowBoss: t >= 0.15,
  };
}

export class AIController {
  constructor(playerId = 1) {
    this.playerId = playerId;
    this.thinkTimer = 0.45;
    this.savingForPush = false;
    this.savingTimer = 0;
    this.timeSinceLastSend = 0;
    this.upgradeCooldown = 0;
    this.pushQueue = [];
    this.blueprintCursor = 0;
    this.lastLevelIndex = -1;
    this.customAiCfg = null;
  }

  setCustomAiConfig(cfg = null) {
    this.customAiCfg = cfg;
    this.lastLevelIndex = -1;
  }

  reset(levelIndex) {
    this.lastLevelIndex = levelIndex;
    this.thinkTimer = 0.4;
    this.savingForPush = false;
    this.savingTimer = 0;
    this.timeSinceLastSend = 0;
    this.upgradeCooldown = 6;
    this.pushQueue = [];
    this.blueprintCursor = 0;
  }

  _getAiCfg(sim) {
    return this.customAiCfg ? { ...sim.map.ai, ...this.customAiCfg } : sim.map.ai;
  }

  update(sim, dt) {
    if (sim.phase !== PHASE.PLAYING || sim.paused || sim.isHumanPvp()) return;
    if (sim.levelIndex !== this.lastLevelIndex) {
      this.reset(sim.levelIndex);
    }

    this.timeSinceLastSend += dt;
    if (this.savingForPush) this.savingTimer += dt;
    if (this.upgradeCooldown > 0) this.upgradeCooldown -= dt;

    this.thinkTimer -= dt;
    if (this.thinkTimer > 0) return;

    const aiCfg = this._getAiCfg(sim);
    const board = sim.boards[this.playerId];

    if (this.pushQueue.length > 0) {
      const nextUnit = this.pushQueue[0];
      const res = sim.dispatchCommand(this.playerId, {
        type: CMD.SEND_ATTACKER,
        unitType: nextUnit,
      });
      if (res.ok) {
        this.pushQueue.shift();
        this.timeSinceLastSend = 0;
        this.thinkTimer = 0.18;
        return;
      }
      if (board.gold < ATTACKERS[nextUnit].cost) {
        this.pushQueue = [];
        this.savingForPush = false;
        this.savingTimer = 0;
      }
    }

    this.thinkTimer = aiCfg.thinkInterval * (0.85 + sim.rng() * 0.3);

    const incomingHp = board.attackers.reduce((sum, u) => sum + u.hp, 0);
    const totalDps = this._estimateDps(sim, board);
    const travelTime = Math.max(3.5, board.pathLength / 2.0);
    const defenseCapacity = totalDps * travelTime;
    const underThreat = incomingHp > defenseCapacity * 0.72 || board.attackers.length >= 5;
    const criticalThreat = incomingHp > defenseCapacity * 1.15 || board.lives <= 8;

    const maxTowers = aiCfg.maxTowers || 12;
    const maxUnitLevel = aiCfg.maxUnitLevel || 3;

    // 1. Opening foundation: place 3 early mazing towers
    if (board.towers.length < 3) {
      if (this._tryBuildNextTower(sim, board, false)) return;
    }

    // 2. Defend when threatened
    if (criticalThreat || underThreat) {
      if (board.towers.length >= 4 && sim.rng() < aiCfg.upgradeBias + (criticalThreat ? 0.18 : 0)) {
        if (this._tryUpgradeBestTower(sim, board)) return;
      }
      if (board.towers.length < maxTowers) {
        if (this._tryBuildNextTower(sim, board, criticalThreat)) return;
      }
      if (this._tryUpgradeBestTower(sim, board)) return;
    }

    // 3. Execute wave / Boss push when saving (evaluated BEFORE optional upgrades so upgrades never drain push gold!)
    if (this.savingForPush) {
      const pushCost =
        board.income >= 60 && aiCfg.allowBoss !== false
          ? ATTACKERS.boss.cost + 40
          : aiCfg.wavePushThreshold;
      if (board.gold >= pushCost) {
        this._queueWavePush(sim, board, aiCfg);
        this.savingForPush = false;
        this.savingTimer = 0;
        this.thinkTimer = 0.18;
        return;
      }
      // Safety valve: never deadlock saving for more than 12s — launch whatever wave we can afford!
      if (this.savingTimer >= 12) {
        this.savingForPush = false;
        this.savingTimer = 0;
        if (board.gold >= ATTACKERS.brute.cost) {
          this._queueWavePush(sim, board, aiCfg);
          this.thinkTimer = 0.18;
          return;
        }
      } else {
        return;
      }
    }

    // 4. Pressure guarantee: never go quiet for long without attacking the player!
    const maxQuietSec = sim.levelIndex >= 5 ? 5.5 : 8.0;
    if (!criticalThreat && this.timeSinceLastSend >= maxQuietSec && board.gold >= ATTACKERS.fry.cost) {
      if (this._trySendEcoOrPressure(sim, board, aiCfg)) return;
    }

    // 5. Upgrade individual attacker unit levels (with cooldown so AI actually sends upgraded units!)
    if (this.upgradeCooldown <= 0 && maxUnitLevel > 1 && sim.elapsed > 18 && sim.rng() < 0.28) {
      if (this._tryUpgradeUnitType(sim, board, maxUnitLevel)) {
        this.upgradeCooldown = 9.5;
        return;
      }
    }

    // 6. Upgrade a tower blueprint on mid/late levels (with cooldown)
    if (this.upgradeCooldown <= 0 && sim.levelIndex >= 3 && board.towers.length >= 5 && sim.rng() < 0.16) {
      if (this._tryUpgradeBlueprint(sim, board)) {
        this.upgradeCooldown = 11.0;
        return;
      }
    }

    // 7. Balance maze expansion vs. offense
    const desiredTowers = Math.min(maxTowers, 4 + Math.floor(sim.elapsed / 14) + sim.levelIndex);
    if (board.towers.length < desiredTowers && sim.rng() > aiCfg.ecoFocus) {
      if (board.towers.length >= 4 && sim.rng() < aiCfg.upgradeBias) {
        if (this._tryUpgradeBestTower(sim, board)) return;
      }
      if (this._tryBuildNextTower(sim, board, false)) return;
    }

    // 8. Save for big wave / Boss push (only when income can reach pushCost quickly!)
    if (sim.elapsed > 18 && board.income >= 32 && sim.rng() < 0.24 * aiCfg.aggression) {
      this.savingForPush = true;
      this.savingTimer = 0;
      return;
    }

    // 9. Standard eco & pressure sending
    if (this._trySendEcoOrPressure(sim, board, aiCfg)) return;

    // 10. Spare gold fallback
    if (this._tryUpgradeBestTower(sim, board)) return;
    if (board.towers.length < maxTowers) {
      this._tryBuildNextTower(sim, board, false);
    }
  }

  _estimateDps(sim, board) {
    let dps = 0;
    for (let i = 0; i < board.towers.length; i++) {
      const t = board.towers[i];
      const st = sim.getEffectiveTowerStats(t);
      const mult = t.type === 'storm' ? 1.5 : 1.0;
      dps += st.damage * st.fireRate * mult;
    }
    return dps;
  }

  _tryUpgradeUnitType(sim, board, maxUnitLevel) {
    const aiCfg = this._getAiCfg(sim);
    const hasDrake = Boolean(sim.opponentUnlocks?.drake);
    const order = sim.elapsed > 50
      ? (hasDrake ? ['boss', 'drake', 'rider', 'brute', 'fry'] : ['boss', 'rider', 'brute', 'fry'])
      : sim.elapsed > 26
      ? (hasDrake ? ['drake', 'rider', 'brute', 'fry'] : ['rider', 'brute', 'fry'])
      : ['fry', 'brute'];
    for (const unitType of order) {
      if (unitType === 'boss' && aiCfg.allowBoss === false) continue;
      const curLv = board.unitLevels[unitType] || 1;
      if (curLv >= maxUnitLevel) continue;
      const cost = getUnitUpgradeCost(unitType, curLv);
      if (cost !== null && board.gold >= cost) {
        const res = sim.dispatchCommand(this.playerId, { type: CMD.UPGRADE_UNIT_TYPE, unitType });
        if (res.ok) return true;
      }
    }
    return false;
  }

  _tryUpgradeBlueprint(sim, board) {
    const aiCfg = this._getAiCfg(sim);
    const maxBp = aiCfg.maxTowerLevel || 2;
    const types = sim.opponentUnlocks?.prism ? ['prism', 'coral', 'storm', 'rex'] : ['coral', 'storm', 'rex'];
    for (const towerType of types) {
      const cur = board.towerBlueprints[towerType] || 1;
      if (cur >= maxBp) continue;
      const cost = getTowerBlueprintUpgradeCost(towerType, cur);
      if (cost !== null && board.gold >= cost) {
        const res = sim.dispatchCommand(this.playerId, { type: CMD.UPGRADE_TOWER_BLUEPRINT, towerType });
        if (res.ok) return true;
      }
    }
    return false;
  }

  _queueWavePush(sim, board, aiCfg) {
    let budget = board.gold;
    const queue = [];
    const level = sim.levelIndex + 1;
    const allowBoss = aiCfg.allowBoss !== false;
    const hasDrake = Boolean(sim.opponentUnlocks?.drake);

    const bossCost = getUnitSendCost('boss', board.unitLevels.boss || 1);
    const drakeCost = getUnitSendCost('drake', board.unitLevels.drake || 1);
    const riderCost = getUnitSendCost('rider', board.unitLevels.rider || 1);
    const bruteCost = getUnitSendCost('brute', board.unitLevels.brute || 1);
    const fryCost = getUnitSendCost('fry', board.unitLevels.fry || 1);

    if (allowBoss && budget >= bossCost && (level >= 4 || sim.elapsed > 45)) {
      queue.push('boss');
      budget -= bossCost;
    }
    if (hasDrake && budget >= drakeCost && sim.elapsed > 28) {
      queue.push('drake');
      budget -= drakeCost;
    }
    if (budget >= riderCost && (level >= 2 || board.income >= 42)) {
      queue.push('rider');
      budget -= riderCost;
    }
    if (budget >= bruteCost) {
      queue.push('brute');
      budget -= bruteCost;
    }
    let fryCap = 5;
    while (budget >= fryCost && fryCap > 0) {
      queue.push('fry');
      budget -= fryCost;
      fryCap--;
    }

    if (queue.length > 0) this.pushQueue = queue;
  }

  _trySendEcoOrPressure(sim, board, aiCfg) {
    const level = sim.levelIndex + 1;
    const r = sim.rng();
    const allowBoss = aiCfg.allowBoss !== false;
    const hasDrake = Boolean(sim.opponentUnlocks?.drake);

    const bossCost = getUnitSendCost('boss', board.unitLevels.boss || 1);
    const drakeCost = getUnitSendCost('drake', board.unitLevels.drake || 1);
    const riderCost = getUnitSendCost('rider', board.unitLevels.rider || 1);
    const bruteCost = getUnitSendCost('brute', board.unitLevels.brute || 1);
    const fryCost = getUnitSendCost('fry', board.unitLevels.fry || 1);

    if (allowBoss && board.gold >= bossCost && (sim.elapsed > 40 || level >= 4) && r < 0.35 + aiCfg.aggression * 0.25) {
      if (sim.dispatchCommand(this.playerId, { type: CMD.SEND_ATTACKER, unitType: 'boss' }).ok) {
        this.timeSinceLastSend = 0;
        return true;
      }
    }
    if (hasDrake && board.gold >= drakeCost && sim.elapsed > 24 && r < 0.34 + aiCfg.aggression * 0.22) {
      if (sim.dispatchCommand(this.playerId, { type: CMD.SEND_ATTACKER, unitType: 'drake' }).ok) {
        this.timeSinceLastSend = 0;
        return true;
      }
    }
    if (board.gold >= riderCost && (sim.elapsed > 20 || level >= 3) && r < 0.32 + aiCfg.aggression * 0.25) {
      if (sim.dispatchCommand(this.playerId, { type: CMD.SEND_ATTACKER, unitType: 'rider' }).ok) {
        this.timeSinceLastSend = 0;
        return true;
      }
    }
    if (board.gold >= bruteCost && (sim.elapsed > 8 || level >= 2) && r < 0.45 + aiCfg.aggression * 0.2) {
      if (sim.dispatchCommand(this.playerId, { type: CMD.SEND_ATTACKER, unitType: 'brute' }).ok) {
        this.timeSinceLastSend = 0;
        return true;
      }
    }
    if (board.gold >= fryCost) {
      if (sim.dispatchCommand(this.playerId, { type: CMD.SEND_ATTACKER, unitType: 'fry' }).ok) {
        this.timeSinceLastSend = 0;
        return true;
      }
    }
    return false;
  }

  _tryUpgradeBestTower(sim, board) {
    if (board.towers.length === 0) return false;
    const aiCfg = this._getAiCfg(sim);
    const maxTowerLevel = aiCfg.maxTowerLevel || (sim.levelIndex === 0 ? 1 : sim.levelIndex <= 2 ? 2 : 3);
    const candidates = board.towers
      .map((t) => {
        if (t.level >= maxTowerLevel) return null;
        const cost = getTowerUpgradeCost(t.type, t.level);
        if (cost === null || board.gold < cost) return null;
        const typeWeight = t.type === 'rex' ? 30 : t.type === 'prism' ? 28 : t.type === 'storm' ? 24 : 10;
        const score = typeWeight + (t.empowered ? 20 : 0) + t.totalDamage * 0.05 + (t.level === 1 ? 12 : 0);
        return { tower: t, cost, score };
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score);

    if (candidates.length === 0) return false;
    return sim.dispatchCommand(this.playerId, {
      type: CMD.UPGRADE_TOWER,
      towerId: candidates[0].tower.id,
    }).ok;
  }

  _tryBuildNextTower(sim, board, prioritizePower) {
    const bp = sim.map.ai.blueprint || [];
    const hasPrism = Boolean(sim.opponentUnlocks?.prism);

    for (let i = 0; i < bp.length; i++) {
      const idx = (this.blueprintCursor + i) % bp.length;
      const slot = bp[idx];
      if (board.occupancy[idxOf(slot.col, slot.row)]) continue;

      let chosenType = slot.type;
      if (hasPrism && chosenType === 'storm' && board.towers.filter((t) => t.type === 'prism').length < 2 && sim.rng() < 0.45) {
        chosenType = 'prism';
      }
      const costNeeded = getTowerDeployCost(chosenType, board.towerBlueprints[chosenType] || 1);
      if (board.gold < costNeeded) {
        const coralCost = getTowerDeployCost('coral', board.towerBlueprints.coral || 1);
        if (chosenType !== 'coral' && board.gold >= coralCost && !prioritizePower && board.towers.length < 5) {
          chosenType = 'coral';
        } else {
          continue;
        }
      }

      const check = sim.previewPlacement(this.playerId, slot.col, slot.row);
      if (!check.valid) continue;

      const res = sim.dispatchCommand(this.playerId, {
        type: CMD.PLACE_TOWER,
        towerType: chosenType,
        col: slot.col,
        row: slot.row,
      });
      if (res.ok) {
        this.blueprintCursor = (idx + 1) % bp.length;
        return true;
      }
    }

    const rexCost = getTowerDeployCost('rex', board.towerBlueprints.rex || 1);
    const prismCost = getTowerDeployCost('prism', board.towerBlueprints.prism || 1);
    const stormCost = getTowerDeployCost('storm', board.towerBlueprints.storm || 1);
    const coralCost = getTowerDeployCost('coral', board.towerBlueprints.coral || 1);

    const desiredType =
      prioritizePower && board.gold >= rexCost
        ? 'rex'
        : hasPrism && board.gold >= prismCost && board.towers.filter((t) => t.type === 'prism').length < 2
        ? 'prism'
        : board.gold >= stormCost && board.towers.filter((t) => t.type === 'storm').length < 3
        ? 'storm'
        : 'coral';

    const needed =
      desiredType === 'rex'
        ? rexCost
        : desiredType === 'prism'
        ? prismCost
        : desiredType === 'storm'
        ? stormCost
        : coralCost;
    if (board.gold < needed) return false;

    const currentLen = board.pathLength;
    let bestTile = null;
    let bestGain = -1;

    const candidateSet = new Set();
    for (const path of board.previewPaths) {
      for (let k = 1; k < path.length - 1; k++) {
        candidateSet.add(`${path[k].col},${path[k].row}`);
      }
    }
    for (let s = 0; s < 10; s++) {
      const c = 1 + Math.floor(sim.rng() * (GRID_COLS - 2));
      const r = 1 + Math.floor(sim.rng() * (GRID_ROWS - 3));
      candidateSet.add(`${c},${r}`);
    }

    for (const key of candidateSet) {
      const [c, r] = key.split(',').map(Number);
      const check = sim.previewPlacement(this.playerId, c, r);
      if (!check.valid) continue;
      const gain = check.pathLength - currentLen;
      if (gain > bestGain) {
        bestGain = gain;
        bestTile = { col: c, row: r };
      }
    }

    if (bestTile) {
      return sim.dispatchCommand(this.playerId, {
        type: CMD.PLACE_TOWER,
        towerType: desiredType,
        col: bestTile.col,
        row: bestTile.row,
      }).ok;
    }

    return false;
  }
}
