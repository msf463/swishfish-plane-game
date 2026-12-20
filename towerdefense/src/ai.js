// SwishFish Maze Wars — Progressive AI Opponent Controller (Levels 1-10)
// Operates strictly through sim.dispatchCommand(1, cmd) so it obeys identical rules
// and can be cleanly swapped for a WebSockets remote player controller later.

import {
  GRID_COLS,
  GRID_ROWS,
  CMD,
  PHASE,
  TOWERS,
  ATTACKERS,
  getTowerLevelStats,
  getTowerUpgradeCost,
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
    this.thinkTimer = 0.35;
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
    const humanBoard = sim.boards[1 - this.playerId];

    // Faster reaction when actively unleashing a queued push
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
      // If we ran short on gold, abort remaining push queue
      if (board.gold < ATTACKERS[nextUnit].cost) {
        this.pushQueue = [];
        this.savingForPush = false;
      }
    }

    this.thinkTimer = aiCfg.thinkInterval * (0.85 + sim.rng() * 0.3);

    // Assess threat on AI's board
    const incomingHp = board.attackers.reduce((sum, u) => sum + u.hp, 0);
    const totalDps = this._estimateDps(board);
    const travelTime = Math.max(4, board.pathLength / 2.2);
    const defenseCapacity = totalDps * travelTime;
    const underThreat = incomingHp > defenseCapacity * 0.72 || board.attackers.length >= 6;
    const criticalThreat = incomingHp > defenseCapacity * 1.15 || board.lives <= 8;

    // 1. Opening foundation: always place at least 3 early mazing towers first
    if (board.towers.length < 3) {
      if (this._tryBuildNextTower(sim, board, false)) return;
    }

    // 2. If under active pressure, defend first (build maze/slow/sniper or upgrade!)
    if (criticalThreat || underThreat) {
      if (board.towers.length >= 4 && sim.rng() < aiCfg.upgradeBias + (criticalThreat ? 0.2 : 0)) {
        if (this._tryUpgradeBestTower(sim, board)) return;
      }
      if (this._tryBuildNextTower(sim, board, criticalThreat)) return;
      if (this._tryUpgradeBestTower(sim, board)) return;
    }

    // 3. Wave push execution when saving gold for a coordinated attack
    if (this.savingForPush) {
      if (board.gold >= aiCfg.wavePushThreshold) {
        this._queueWavePush(sim, board, humanBoard, aiCfg);
        this.savingForPush = false;
        this.thinkTimer = 0.16;
        return;
      }
      // Don't spend eco gold while saving unless threatened (handled above)
      return;
    }

    // 4. Decide between Economy Sending vs. Expanding/Upgrading Maze
    const desiredTowerCount = Math.min(28, 7 + sim.levelIndex * 2 + Math.floor(sim.elapsed / 12));
    const wantsDefense = board.towers.length < desiredTowerCount && sim.rng() > aiCfg.ecoFocus;

    if (wantsDefense) {
      if (board.towers.length >= 5 && sim.rng() < aiCfg.upgradeBias) {
        if (this._tryUpgradeBestTower(sim, board)) return;
      }
      if (this._tryBuildNextTower(sim, board, false)) return;
    }

    // 5. Economy / Pressure Attacks
    // Chance to start saving for a coordinated push after early game
    if (sim.elapsed > 14 && board.income >= 24 && sim.rng() < 0.22 * aiCfg.aggression) {
      this.savingForPush = true;
      return;
    }

    // Standard eco & pressure sends
    if (this._trySendEcoOrPressure(sim, board, aiCfg)) return;

    // 6. Fallback: invest spare gold into defense/upgrades
    if (this._tryUpgradeBestTower(sim, board)) return;
    this._tryBuildNextTower(sim, board, false);
  }

  _estimateDps(board) {
    let dps = 0;
    for (let i = 0; i < board.towers.length; i++) {
      const t = board.towers[i];
      const st = getTowerLevelStats(t.type, t.level);
      const mult = t.type === 'storm' ? 1.55 : 1.0;
      dps += st.damage * st.fireRate * mult;
    }
    return dps;
  }

  _queueWavePush(sim, board, humanBoard, aiCfg) {
    let budget = board.gold;
    const queue = [];
    const level = sim.levelIndex + 1;

    // Lead with a tanky Brute so fast units survive behind it
    if (budget >= ATTACKERS.brute.cost) {
      queue.push('brute');
      budget -= ATTACKERS.brute.cost;
    }
    // Add elite Moa Dasher on mid/late levels or when rich
    if ((level >= 3 || board.income >= 35) && budget >= ATTACKERS.rider.cost) {
      queue.push('rider');
      budget -= ATTACKERS.rider.cost;
    }
    // Second tank on tough levels
    if (level >= 6 && budget >= ATTACKERS.brute.cost && sim.rng() < aiCfg.aggression) {
      queue.push('brute');
      budget -= ATTACKERS.brute.cost;
    }
    // Fill remainder with fast Scout Frys to overwhelm single-target towers
    let fryCap = 6;
    while (budget >= ATTACKERS.fry.cost && fryCap > 0) {
      queue.push('fry');
      budget -= ATTACKERS.fry.cost;
      fryCap--;
    }

    this.pushQueue = queue;
  }

  _trySendEcoOrPressure(sim, board, aiCfg) {
    const level = sim.levelIndex + 1;
    const r = sim.rng();

    // Late-game elite breaker
    if (board.gold >= ATTACKERS.rider.cost && (level >= 4 || board.income >= 42) && r < 0.25 + aiCfg.aggression * 0.25) {
      const res = sim.dispatchCommand(this.playerId, { type: CMD.SEND_ATTACKER, unitType: 'rider' });
      if (res.ok) return true;
    }
    // Mid-game tank
    if (board.gold >= ATTACKERS.brute.cost && (sim.elapsed > 10 || level >= 2) && r < 0.45 + aiCfg.aggression * 0.2) {
      const res = sim.dispatchCommand(this.playerId, { type: CMD.SEND_ATTACKER, unitType: 'brute' });
      if (res.ok) return true;
    }
    // Early & steady eco swarm
    if (board.gold >= ATTACKERS.fry.cost) {
      const res = sim.dispatchCommand(this.playerId, { type: CMD.SEND_ATTACKER, unitType: 'fry' });
      if (res.ok) return true;
    }
    return false;
  }

  _tryUpgradeBestTower(sim, board) {
    if (board.towers.length === 0) return false;
    // Prefer upgrading Storm or Rex towers, or towers with most damage/kills
    const candidates = board.towers
      .map((t) => {
        const cost = getTowerUpgradeCost(t.type, t.level);
        if (cost === null || board.gold < cost) return null;
        const typeWeight = t.type === 'rex' ? 30 : t.type === 'storm' ? 24 : 10;
        const score = typeWeight + t.totalDamage * 0.05 + (t.level === 1 ? 12 : 0);
        return { tower: t, cost, score };
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score);

    if (candidates.length === 0) return false;
    const pick = candidates[0];
    const res = sim.dispatchCommand(this.playerId, {
      type: CMD.UPGRADE_TOWER,
      towerId: pick.tower.id,
    });
    return res.ok;
  }

  _tryBuildNextTower(sim, board, prioritizePower) {
    const bp = sim.map.ai.blueprint || [];

    // 1. Try preset map mazing blueprint slots first
    for (let i = 0; i < bp.length; i++) {
      const idx = (this.blueprintCursor + i) % bp.length;
      const slot = bp[idx];
      if (board.occupancy[idxOf(slot.col, slot.row)]) continue;

      let chosenType = slot.type;
      // Downgrade to coral if low on gold and we urgently need a maze block, or upgrade choice if rich
      if (board.gold < TOWERS[chosenType].cost) {
        if (chosenType !== 'coral' && board.gold >= TOWERS.coral.cost && !prioritizePower && board.towers.length < 6) {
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

    // 2. Dynamic heuristic mazing fallback: scan sample tiles along the active path to lengthen the maze!
    const desiredType =
      prioritizePower && board.gold >= TOWERS.rex.cost
        ? 'rex'
        : board.gold >= TOWERS.storm.cost && board.towers.filter((t) => t.type === 'storm').length < 4
        ? 'storm'
        : 'coral';

    if (board.gold < TOWERS[desiredType].cost) return false;

    const currentLen = board.pathLength;
    let bestTile = null;
    let bestGain = -1;

    // Sample candidate tiles near the current preview path (high chance of extending the maze!)
    const candidateSet = new Set();
    for (const path of board.previewPaths) {
      for (let k = 2; k < path.length - 2; k++) {
        const pt = path[k];
        candidateSet.add(`${pt.col},${pt.row}`);
      }
    }
    // Also add a few deterministic pseudo-random open tiles
    for (let s = 0; s < 14; s++) {
      const c = 1 + Math.floor(sim.rng() * (GRID_COLS - 2));
      const r = 2 + Math.floor(sim.rng() * (GRID_ROWS - 4));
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
      const res = sim.dispatchCommand(this.playerId, {
        type: CMD.PLACE_TOWER,
        towerType: desiredType,
        col: bestTile.col,
        row: bestTile.row,
      });
      return res.ok;
    }

    return false;
  }
}
