// SwishFish Maze Wars — Progressive AI Opponent Controller (Levels 1-10)
// Respects per-level tower/tech caps so early levels are fun & winnable while late levels unleash Tier 4-5 Boss waves!

import {
  GRID_COLS,
  GRID_ROWS,
  CMD,
  PHASE,
  TOWERS,
  ATTACKERS,
  getTowerLevelStats,
  getTowerUpgradeCost,
  getNextAttackTechCost,
} from './constants.js';
import { idxOf } from './pathfinding.js';

export class AIController {
  constructor(playerId = 1) {
    this.playerId = playerId;
    this.thinkTimer = 0.45;
    this.savingForPush = false;
    this.pushQueue = [];
    this.blueprintCursor = 0;
    this.lastLevelIndex = -1;
  }

  reset(levelIndex) {
    this.lastLevelIndex = levelIndex;
    this.thinkTimer = 0.4;
    this.savingForPush = false;
    this.pushQueue = [];
    this.blueprintCursor = 0;
  }

  update(sim, dt) {
    if (sim.phase !== PHASE.PLAYING || sim.paused) return;
    if (sim.levelIndex !== this.lastLevelIndex) {
      this.reset(sim.levelIndex);
    }

    this.thinkTimer -= dt;
    if (this.thinkTimer > 0) return;

    const aiCfg = sim.map.ai;
    const board = sim.boards[this.playerId];

    // Rapidly drain queued push waves
    if (this.pushQueue.length > 0) {
      const nextUnit = this.pushQueue[0];
      const res = sim.dispatchCommand(this.playerId, {
        type: CMD.SEND_ATTACKER,
        unitType: nextUnit,
      });
      if (res.ok) {
        this.pushQueue.shift();
        this.thinkTimer = 0.18;
        return;
      }
      if (board.gold < ATTACKERS[nextUnit].cost) {
        this.pushQueue = [];
        this.savingForPush = false;
      }
    }

    this.thinkTimer = aiCfg.thinkInterval * (0.85 + sim.rng() * 0.3);

    const incomingHp = board.attackers.reduce((sum, u) => sum + u.hp, 0);
    const totalDps = this._estimateDps(board);
    const travelTime = Math.max(3.5, board.pathLength / 2.0);
    const defenseCapacity = totalDps * travelTime;
    const underThreat = incomingHp > defenseCapacity * 0.72 || board.attackers.length >= 5;
    const criticalThreat = incomingHp > defenseCapacity * 1.15 || board.lives <= 8;

    const maxTowers = aiCfg.maxTowers || 12;
    const maxTech = aiCfg.maxTech || 3;

    // 1. Opening foundation: place 3 early mazing towers
    if (board.towers.length < 3) {
      if (this._tryBuildNextTower(sim, board, false)) return;
    }

    // 2. Defend when threatened (up to level's tower cap so early levels stay beatable!)
    if (criticalThreat || underThreat) {
      if (board.towers.length >= 4 && sim.rng() < aiCfg.upgradeBias + (criticalThreat ? 0.18 : 0)) {
        if (this._tryUpgradeBestTower(sim, board)) return;
      }
      if (board.towers.length < maxTowers) {
        if (this._tryBuildNextTower(sim, board, criticalThreat)) return;
      }
      if (this._tryUpgradeBestTower(sim, board)) return;
    }

    // 3. Upgrade Attack Tech when income is flowing so AI breaks stalemates too!
    const nextTechCost = getNextAttackTechCost(board.attackTech);
    if (
      nextTechCost !== null &&
      board.attackTech < maxTech &&
      board.gold >= nextTechCost &&
      (board.income >= 26 + board.attackTech * 18 || sim.elapsed > 24 * board.attackTech)
    ) {
      const res = sim.dispatchCommand(this.playerId, { type: CMD.UPGRADE_ATTACK_TECH });
      if (res.ok) return;
    }

    // 4. Execute coordinated wave / Boss push when saved up
    if (this.savingForPush) {
      const pushCost = board.income >= 60 ? ATTACKERS.boss.cost + 40 : aiCfg.wavePushThreshold;
      if (board.gold >= pushCost) {
        this._queueWavePush(sim, board, aiCfg);
        this.savingForPush = false;
        this.thinkTimer = 0.18;
        return;
      }
      return;
    }

    // 5. Balance maze expansion vs. offense
    const desiredTowers = Math.min(maxTowers, 4 + Math.floor(sim.elapsed / 14) + sim.levelIndex);
    if (board.towers.length < desiredTowers && sim.rng() > aiCfg.ecoFocus) {
      if (board.towers.length >= 4 && sim.rng() < aiCfg.upgradeBias) {
        if (this._tryUpgradeBestTower(sim, board)) return;
      }
      if (this._tryBuildNextTower(sim, board, false)) return;
    }

    // 6. Decide to save for a big push / Boss wave
    if (sim.elapsed > 18 && board.income >= 28 && sim.rng() < 0.28 * aiCfg.aggression) {
      this.savingForPush = true;
      return;
    }

    // 7. Standard real-time sending (escalates from Frys -> Brutes -> Dashers -> King Titan Boss!)
    if (this._trySendEcoOrPressure(sim, board, aiCfg)) return;

    // 8. Spare gold fallback
    if (this._tryUpgradeBestTower(sim, board)) return;
    if (board.towers.length < maxTowers) {
      this._tryBuildNextTower(sim, board, false);
    }
  }

  _estimateDps(board) {
    let dps = 0;
    for (let i = 0; i < board.towers.length; i++) {
      const t = board.towers[i];
      const st = getTowerLevelStats(t.type, t.level);
      const mult = t.type === 'storm' ? 1.5 : 1.0;
      dps += st.damage * st.fireRate * mult;
    }
    return dps;
  }

  _queueWavePush(sim, board, aiCfg) {
    let budget = board.gold;
    const queue = [];
    const level = sim.levelIndex + 1;
    const allowBoss = aiCfg.allowBoss !== false;

    // Unleash King Titan Boss!
    if (allowBoss && budget >= ATTACKERS.boss.cost && (level >= 3 || sim.elapsed > 45)) {
      queue.push('boss');
      budget -= ATTACKERS.boss.cost;
    }
    if (budget >= ATTACKERS.rider.cost && (level >= 2 || board.income >= 42)) {
      queue.push('rider');
      budget -= ATTACKERS.rider.cost;
    }
    if (budget >= ATTACKERS.brute.cost) {
      queue.push('brute');
      budget -= ATTACKERS.brute.cost;
    }
    let fryCap = 5;
    while (budget >= ATTACKERS.fry.cost && fryCap > 0) {
      queue.push('fry');
      budget -= ATTACKERS.fry.cost;
      fryCap--;
    }

    if (queue.length > 0) this.pushQueue = queue;
  }

  _trySendEcoOrPressure(sim, board, aiCfg) {
    const level = sim.levelIndex + 1;
    const r = sim.rng();
    const allowBoss = aiCfg.allowBoss !== false;

    if (allowBoss && board.gold >= ATTACKERS.boss.cost && (sim.elapsed > 40 || level >= 4) && r < 0.35 + aiCfg.aggression * 0.25) {
      const res = sim.dispatchCommand(this.playerId, { type: CMD.SEND_ATTACKER, unitType: 'boss' });
      if (res.ok) return true;
    }
    if (board.gold >= ATTACKERS.rider.cost && (sim.elapsed > 20 || level >= 3) && r < 0.32 + aiCfg.aggression * 0.25) {
      const res = sim.dispatchCommand(this.playerId, { type: CMD.SEND_ATTACKER, unitType: 'rider' });
      if (res.ok) return true;
    }
    if (board.gold >= ATTACKERS.brute.cost && (sim.elapsed > 8 || level >= 2) && r < 0.45 + aiCfg.aggression * 0.2) {
      const res = sim.dispatchCommand(this.playerId, { type: CMD.SEND_ATTACKER, unitType: 'brute' });
      if (res.ok) return true;
    }
    if (board.gold >= ATTACKERS.fry.cost) {
      const res = sim.dispatchCommand(this.playerId, { type: CMD.SEND_ATTACKER, unitType: 'fry' });
      if (res.ok) return true;
    }
    return false;
  }

  _tryUpgradeBestTower(sim, board) {
    if (board.towers.length === 0) return false;
    const maxTowerLevel = sim.map.ai.maxTowerLevel || (sim.levelIndex === 0 ? 1 : sim.levelIndex <= 2 ? 2 : 3);
    const candidates = board.towers
      .map((t) => {
        if (t.level >= maxTowerLevel) return null;
        const cost = getTowerUpgradeCost(t.type, t.level);
        if (cost === null || board.gold < cost) return null;
        const typeWeight = t.type === 'rex' ? 30 : t.type === 'storm' ? 24 : 10;
        const score = typeWeight + t.totalDamage * 0.05 + (t.level === 1 ? 12 : 0);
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

    for (let i = 0; i < bp.length; i++) {
      const idx = (this.blueprintCursor + i) % bp.length;
      const slot = bp[idx];
      if (board.occupancy[idxOf(slot.col, slot.row)]) continue;

      let chosenType = slot.type;
      if (board.gold < TOWERS[chosenType].cost) {
        if (chosenType !== 'coral' && board.gold >= TOWERS.coral.cost && !prioritizePower && board.towers.length < 5) {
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

    // Dynamic path-lengthening fallback
    const desiredType =
      prioritizePower && board.gold >= TOWERS.rex.cost
        ? 'rex'
        : board.gold >= TOWERS.storm.cost && board.towers.filter((t) => t.type === 'storm').length < 3
        ? 'storm'
        : 'coral';

    if (board.gold < TOWERS[desiredType].cost) return false;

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
