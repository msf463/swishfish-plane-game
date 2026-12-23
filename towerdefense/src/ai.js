// SwishFish Maze Wars — Progressive Snaking-Maze AI Opponent Controller (Levels 1-10 & Ranked AI)
// Dynamically plans alternating horizontal baffle walls tailored to each map's rocks & shrines,
// prunes redundant tiles, and builds real zig-zag snaking mazes while balancing eco & wave pushes.

import {
  GRID_COLS,
  GRID_ROWS,
  TILE,
  CMD,
  PHASE,
  TOWERS,
  ATTACKERS,
  getTowerUpgradeCost,
  getTowerBlueprintUpgradeCost,
  getTowerDeployCost,
  getUnitSendCost,
  getUnitUpgradeCost,
} from './constants.js?v=49';
import {
  idxOf,
  computeFlowField,
  extractSpawnPreviewPaths,
} from './pathfinding.js';

function getExactSpawnDistSum(flowField, spawnTiles) {
  let sum = 0;
  for (let i = 0; i < spawnTiles.length; i++) {
    const d = flowField.dist[idxOf(spawnTiles[i].col, spawnTiles[i].row)];
    if (d < 0) return -1;
    sum += d;
  }
  return sum;
}

function isBuildableTile(grid, col, row) {
  if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) return false;
  const t = grid[row][col];
  return t === TILE.EMPTY || t === TILE.POWER;
}

/**
 * Dynamically computes an optimal alternating-baffle snaking maze plan for ANY 9x13 map
 * (works on all 10 campaign worlds + any custom map edited in the Level Editor!).
 */
export function buildDynamicSnakePlan(map, maxBudget = 20) {
  const grid = map.grid;
  const spawnTiles = map.spawnTiles || [];
  const spawnGroups = map.spawnGroups || [];
  const emptyOcc = new Uint8Array(GRID_COLS * GRID_ROWS);
  const baseFlow = computeFlowField(grid, emptyOcc);
  const baseSum = getExactSpawnDistSum(baseFlow, spawnTiles);
  if (baseSum < 0) return { steps: [], baseAvg: 0, finalAvg: 0 };

  const patterns = [
    { rows: [2, 4, 6, 8, 10], startGap: 'right' },
    { rows: [2, 4, 6, 8, 10], startGap: 'left' },
    { rows: [3, 5, 7, 9, 11], startGap: 'right' },
    { rows: [3, 5, 7, 9, 11], startGap: 'left' },
    { rows: [2, 5, 8, 10], startGap: 'right' },
    { rows: [2, 5, 8, 10], startGap: 'left' },
    { rows: [3, 6, 9, 11], startGap: 'right' },
    { rows: [3, 6, 9, 11], startGap: 'left' },
  ];

  let bestResult = null;

  for (const pat of patterns) {
    const occ = new Uint8Array(GRID_COLS * GRID_ROWS);
    const steps = [];

    for (let rIdx = 0; rIdx < pat.rows.length; rIdx++) {
      const row = pat.rows[rIdx];
      if (row <= 0 || row >= GRID_ROWS - 1) continue;

      const gapSide =
        rIdx % 2 === 0 ? pat.startGap : pat.startGap === 'right' ? 'left' : 'right';

      // Find the farthest passable column on gapSide so we leave a crisp 1-tile hairpin turn!
      let gapCol = -1;
      if (gapSide === 'right') {
        for (let c = GRID_COLS - 1; c >= 0; c--) {
          const t = grid[row][c];
          if (t !== TILE.ROCK) {
            gapCol = c;
            break;
          }
        }
      } else {
        for (let c = 0; c < GRID_COLS; c++) {
          const t = grid[row][c];
          if (t !== TILE.ROCK) {
            gapCol = c;
            break;
          }
        }
      }

      const rowPlaced = [];
      const cols = [];
      if (gapSide === 'right') {
        for (let c = 0; c < GRID_COLS; c++) {
          if (c !== gapCol) cols.push(c);
        }
      } else {
        for (let c = GRID_COLS - 1; c >= 0; c--) {
          if (c !== gapCol) cols.push(c);
        }
      }

      for (const col of cols) {
        if (!isBuildableTile(grid, col, row)) continue;
        const idx = idxOf(col, row);
        if (occ[idx]) continue;

        const testFlow = computeFlowField(grid, occ, col, row);
        const testSum = getExactSpawnDistSum(testFlow, spawnTiles);
        if (testSum < 0) continue;

        occ[idx] = 1;
        rowPlaced.push({ col, row, baffleIdx: rIdx, gapCol, gapSide });
      }

      // Prune any redundant tile on this baffle row whose removal doesn't shorten the path!
      // This exploits existing map rocks for FREE and prevents wasting gold in dead pockets.
      let curFlow = computeFlowField(grid, occ);
      let curSum = getExactSpawnDistSum(curFlow, spawnTiles);
      for (let i = rowPlaced.length - 1; i >= 0; i--) {
        const tile = rowPlaced[i];
        const idx = idxOf(tile.col, tile.row);
        occ[idx] = 0;
        const withoutFlow = computeFlowField(grid, occ);
        const withoutSum = getExactSpawnDistSum(withoutFlow, spawnTiles);
        if (withoutSum >= curSum) {
          // Removing this tile did NOT shorten the snake — drop it to save gold!
          rowPlaced.splice(i, 1);
          curFlow = withoutFlow;
          curSum = withoutSum;
        } else {
          // Essential wall tile — keep it!
          occ[idx] = 1;
        }
      }

      for (const tile of rowPlaced) {
        steps.push(tile);
      }
    }

    // Also evaluate greedy polish nubs on remaining open path tiles (up to maxBudget)
    let curFlow = computeFlowField(grid, occ);
    let curSum = getExactSpawnDistSum(curFlow, spawnTiles);
    let polishIter = 0;
    while (steps.length < maxBudget && polishIter < 10) {
      polishIter++;
      const previewPaths = extractSpawnPreviewPaths(grid, curFlow, spawnGroups);
      const seen = new Set();
      let bestCol = -1;
      let bestRow = -1;
      let bestGain = 1; // require strict path lengthening (>= +2 across spawns)

      for (const path of previewPaths) {
        for (let k = 1; k < path.length - 1; k++) {
          const c = path[k].col;
          const r = path[k].row;
          const key = `${c},${r}`;
          if (seen.has(key)) continue;
          seen.add(key);
          if (!isBuildableTile(grid, c, r) || occ[idxOf(c, r)]) continue;

          const f = computeFlowField(grid, occ, c, r);
          const s = getExactSpawnDistSum(f, spawnTiles);
          if (s < 0) continue;
          const gain = s - curSum;
          if (gain > bestGain) {
            bestGain = gain;
            bestCol = c;
            bestRow = r;
          }
        }
      }

      if (bestCol < 0) break;
      occ[idxOf(bestCol, bestRow)] = 1;
      steps.push({ col: bestCol, row: bestRow, baffleIdx: 99, gapCol: -1, gapSide: 'polish' });
      curFlow = computeFlowField(grid, occ);
      curSum = getExactSpawnDistSum(curFlow, spawnTiles);
    }

    // Trim to maxBudget while recomputing actual achieved length within budget
    const trimmed = steps.slice(0, maxBudget);
    const trimmedOcc = new Uint8Array(GRID_COLS * GRID_ROWS);
    let powerCount = 0;
    for (const s of trimmed) {
      trimmedOcc[idxOf(s.col, s.row)] = 1;
      if (grid[s.row][s.col] === TILE.POWER) powerCount++;
    }
    const finalFlow = computeFlowField(grid, trimmedOcc);
    const finalSum = getExactSpawnDistSum(finalFlow, spawnTiles);
    if (finalSum < 0) continue;

    const avgGain = (finalSum - baseSum) / Math.max(1, spawnTiles.length);
    const efficiency = avgGain / Math.max(1, trimmed.length);
    const score = avgGain * 10 + efficiency * 14 + powerCount * 2.5;

    if (!bestResult || score > bestResult.score) {
      bestResult = {
        score,
        steps: trimmed,
        baseAvg: baseSum / Math.max(1, spawnTiles.length),
        finalAvg: finalSum / Math.max(1, spawnTiles.length),
      };
    }
  }

  if (!bestResult) return { steps: [], baseAvg: baseSum / Math.max(1, spawnTiles.length), finalAvg: baseSum / Math.max(1, spawnTiles.length) };

  // Tag each planned tile with its optimal tower role (Storm at hairpin corners, Rex/Prism on Power Shrines & mid-spine, Coral for fast walls!)
  const finalOcc = new Uint8Array(GRID_COLS * GRID_ROWS);
  for (const s of bestResult.steps) finalOcc[idxOf(s.col, s.row)] = 1;
  const finalFlow = computeFlowField(grid, finalOcc);
  const finalPaths = extractSpawnPreviewPaths(grid, finalFlow, spawnGroups);
  const pathTileSet = new Set();
  for (const p of finalPaths) {
    for (const pt of p) pathTileSet.add(`${pt.col},${pt.row}`);
  }

  const annotated = bestResult.steps.map((s) => {
    const isPower = grid[s.row][s.col] === TILE.POWER;
    const isTurnCorner = s.gapCol >= 0 && Math.abs(s.col - s.gapCol) <= 2;

    // Count how many adjacent path tiles touch this tower (double-sided walls get high path exposure!)
    let pathAdj = 0;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dc === 0 && dr === 0) continue;
        if (pathTileSet.has(`${s.col + dc},${s.row + dr}`)) pathAdj++;
      }
    }

    let role = 'coral'; // Cheap 25g Cloud Shooter builds snaking baffle walls fast!
    if (isPower) {
      role = 'rex';
    } else if (isTurnCorner && pathAdj >= 4) {
      role = 'storm'; // AoE slow right at the hairpin turn hits enemies going in AND coming out!
    } else if (pathAdj >= 6 && s.row >= 4 && s.row <= 9) {
      role = 'storm';
    }

    return {
      col: s.col,
      row: s.row,
      baffleIdx: s.baffleIdx,
      isPower,
      isTurnCorner,
      pathAdj,
      type: role,
    };
  });

  return {
    steps: annotated,
    baseAvg: bestResult.baseAvg,
    finalAvg: bestResult.finalAvg,
  };
}

export function buildRankedAiProfile(aiMmr = 1000) {
  // Normalize 0.0 (Bronze ~900) .. 1.0 (Legend ~2700+)
  const t = Math.max(0, Math.min(1, ((Number(aiMmr) || 1000) - 900) / 1800));
  return {
    goldMult: 0.96 + t * 0.24,
    incomeMult: 0.96 + t * 0.22,
    thinkInterval: 1.0 - t * 0.62,
    maxTowers: Math.round(13 + t * 11),
    maxTowerLevel: t < 0.22 ? 2 : 3,
    maxUnitLevel: Math.min(5, Math.round(2 + t * 3)),
    upgradeBias: 0.26 + t * 0.34,
    ecoFocus: 0.40 + t * 0.2,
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
    this.snakePlan = [];
    this.snakePlanMapKey = '';
    this.lastLevelIndex = -1;
    this.customAiCfg = null;
  }

  setCustomAiConfig(cfg = null) {
    this.customAiCfg = cfg;
    this.lastLevelIndex = -1;
    this.snakePlan = [];
    this.snakePlanMapKey = '';
  }

  reset(levelIndex) {
    this.lastLevelIndex = levelIndex;
    this.thinkTimer = 0.35;
    this.savingForPush = false;
    this.savingTimer = 0;
    this.timeSinceLastSend = 0;
    this.upgradeCooldown = 6;
    this.pushQueue = [];
    this.snakePlan = [];
    this.snakePlanMapKey = '';
  }

  _getAiCfg(sim) {
    const base = this.customAiCfg ? { ...sim.map.ai, ...this.customAiCfg } : { ...sim.map.ai };
    // Ensure every campaign level has enough tower capacity to build a visible, real snaking maze
    // (Level 1: 10 towers -> clean 2-turn snake; Level 10: 23 towers -> tight full-board snake)
    if (!this.customAiCfg) {
      const minSnakeCap = 10 + Math.round(sim.levelIndex * 1.45);
      base.maxTowers = Math.max(base.maxTowers || 10, minSnakeCap);
    }
    return base;
  }

  _ensureSnakePlan(sim, maxTowers) {
    const mapKey = `${sim.levelIndex}:${sim.map.name}:${maxTowers}`;
    if (this.snakePlanMapKey === mapKey && this.snakePlan.length > 0) return;
    const plan = buildDynamicSnakePlan(sim.map, maxTowers);
    this.snakePlan = plan.steps || [];
    this.snakePlanMapKey = mapKey;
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
    const maxTowers = aiCfg.maxTowers || 14;
    const maxUnitLevel = aiCfg.maxUnitLevel || 3;

    this._ensureSnakePlan(sim, maxTowers);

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
      if (board.gold < getUnitSendCost(nextUnit, board.unitLevels[nextUnit] || 1)) {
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

    // 1. Opening Snaking Foundation: immediately seal the first baffle wall & begin the switchback!
    const openingWallCount = Math.min(maxTowers, sim.levelIndex === 0 ? 5 : sim.levelIndex <= 3 ? 6 : 7);
    const coralCost = getTowerDeployCost('coral', board.towerBlueprints.coral || 1);
    if (board.towers.length < openingWallCount) {
      if (this._tryBuildNextTower(sim, board, false, true)) {
        this.thinkTimer = Math.min(this.thinkTimer, 0.42);
        return;
      }
      // If we're a few gold short of finishing our opening snake wall, wait instead of spending 20g on a Scout!
      if (board.gold < coralCost && !criticalThreat) return;
    }

    // 2. Defend when threatened — extend the snake first if path is still short, otherwise mix upgrades & walls!
    if (criticalThreat || underThreat) {
      const pathStillShort = board.pathLength < board.basePathLength + 12 && board.towers.length < maxTowers;
      if (!pathStillShort && board.towers.length >= 6 && sim.rng() < aiCfg.upgradeBias + (criticalThreat ? 0.18 : 0)) {
        if (this._tryUpgradeBestTower(sim, board)) return;
      }
      if (board.towers.length < maxTowers) {
        if (this._tryBuildNextTower(sim, board, criticalThreat, false)) return;
      }
      if (this._tryUpgradeBestTower(sim, board)) return;
    }

    // 3. Execute wave / Boss push when saving
    if (this.savingForPush) {
      const pushCost =
        board.income >= 60 && aiCfg.allowBoss !== false
          ? getUnitSendCost('boss', board.unitLevels.boss || 1) + 40
          : aiCfg.wavePushThreshold;
      if (board.gold >= pushCost) {
        this._queueWavePush(sim, board, aiCfg);
        this.savingForPush = false;
        this.savingTimer = 0;
        this.thinkTimer = 0.18;
        return;
      }
      if (this.savingTimer >= 12) {
        this.savingForPush = false;
        this.savingTimer = 0;
        if (board.gold >= getUnitSendCost('brute', board.unitLevels.brute || 1)) {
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
    if (!criticalThreat && this.timeSinceLastSend >= maxQuietSec && board.gold >= getUnitSendCost('fry', board.unitLevels.fry || 1)) {
      if (this._trySendEcoOrPressure(sim, board, aiCfg)) return;
    }

    // 5. Upgrade individual attacker unit levels
    if (this.upgradeCooldown <= 0 && maxUnitLevel > 1 && sim.elapsed > 18 && sim.rng() < 0.28) {
      if (this._tryUpgradeUnitType(sim, board, maxUnitLevel)) {
        this.upgradeCooldown = 9.5;
        return;
      }
    }

    // 6. Upgrade a tower blueprint on mid/late levels
    if (this.upgradeCooldown <= 0 && sim.levelIndex >= 3 && board.towers.length >= 7 && sim.rng() < 0.16) {
      if (this._tryUpgradeBlueprint(sim, board)) {
        this.upgradeCooldown = 11.0;
        return;
      }
    }

    // 7. Continuous Maze Expansion: reliably build out the planned snaking baffle walls!
    const desiredTowers = Math.min(maxTowers, openingWallCount + Math.floor(sim.elapsed / 7) + Math.floor(sim.levelIndex * 0.7));
    if (board.towers.length < desiredTowers) {
      const hasUnbuiltPlan = this.snakePlan.some((s) => !board.occupancy[idxOf(s.col, s.row)]);
      const buildChance = hasUnbuiltPlan ? 0.78 : Math.max(0.45, 1 - aiCfg.ecoFocus * 0.8);
      if (sim.rng() < buildChance) {
        if (board.towers.length >= 8 && sim.rng() < aiCfg.upgradeBias * 0.75) {
          if (this._tryUpgradeBestTower(sim, board)) return;
        }
        if (this._tryBuildNextTower(sim, board, false, false)) return;
        // Hold just shy of 25g for one tick rather than burning gold on a 20g Scout mid-wall
        if (hasUnbuiltPlan && board.gold < coralCost && this.timeSinceLastSend < maxQuietSec) return;
      }
    }

    // 8. Save for big wave / Boss push
    if (sim.elapsed > 18 && board.income >= 32 && sim.rng() < 0.24 * aiCfg.aggression) {
      this.savingForPush = true;
      this.savingTimer = 0;
      return;
    }

    // 9. Standard eco & pressure sending
    if (this._trySendEcoOrPressure(sim, board, aiCfg)) return;

    // 10. Spare gold fallback: keep extending the snake or upgrading core towers
    if (board.towers.length < maxTowers) {
      if (this._tryBuildNextTower(sim, board, false, false)) return;
    }
    this._tryUpgradeBestTower(sim, board);
  }

  _estimateDps(sim, board) {
    let dps = 0;
    for (let i = 0; i < board.towers.length; i++) {
      const t = board.towers[i];
      const st = sim.getEffectiveTowerStats(t);
      const mult = t.type === 'storm' ? 1.5 : t.type === 'prism' ? 1.65 : 1.0;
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

  _chooseTowerTypeForSlot(sim, board, slot, prioritizePower, isOpeningWall) {
    const hasPrism = Boolean(sim.opponentUnlocks?.prism);
    const rexCost = getTowerDeployCost('rex', board.towerBlueprints.rex || 1);
    const prismCost = getTowerDeployCost('prism', board.towerBlueprints.prism || 1);
    const stormCost = getTowerDeployCost('storm', board.towerBlueprints.storm || 1);
    const coralCost = getTowerDeployCost('coral', board.towerBlueprints.coral || 1);

    const stormCount = board.towers.filter((t) => t.type === 'storm').length;
    const prismCount = board.towers.filter((t) => t.type === 'prism').length;
    const rexCount = board.towers.filter((t) => t.type === 'rex').length;

    // During the opening wall rush, seal fast with cheap Cloud Shooters (and 1 Storm Cloud on a turn corner if affordable!)
    if (isOpeningWall) {
      if ((slot.isTurnCorner || slot.isPower) && stormCount === 0 && board.gold >= stormCost + coralCost * 2) {
        return 'storm';
      }
      return board.gold >= coralCost ? 'coral' : null;
    }

    // Power Shrines & high-value central spine tiles
    if (slot.isPower) {
      if (board.gold >= rexCost && rexCount < 3) return 'rex';
      if (hasPrism && board.gold >= prismCost && prismCount < 2) return 'prism';
      if (board.gold >= stormCost) return 'storm';
      return board.gold >= coralCost ? 'coral' : null;
    }

    // Hairpin turn corners -> Storm Cloud (AoE slow hits both directions!) or Prism (chains across lanes!)
    if (slot.type === 'storm' || slot.isTurnCorner) {
      if (hasPrism && prismCount < 2 && stormCount >= 1 && board.gold >= prismCost && sim.rng() < 0.5) {
        return 'prism';
      }
      if (stormCount < 4 && board.gold >= stormCost) {
        return 'storm';
      }
      if (prioritizePower && board.gold >= rexCost && rexCount < 3) {
        return 'rex';
      }
      return board.gold >= coralCost ? 'coral' : null;
    }

    // Regular baffle wall segment -> cheap Cloud Shooter to snake fast, upgrading to Prism/Rex only if flush with cash
    if (prioritizePower && board.gold >= rexCost + 30 && rexCount < 2) return 'rex';
    if (hasPrism && board.gold >= prismCost + 40 && prismCount < 2) return 'prism';
    return board.gold >= coralCost ? 'coral' : null;
  }

  _tryBuildNextTower(sim, board, prioritizePower, isOpeningWall = false) {
    const coralCost = getTowerDeployCost('coral', board.towerBlueprints.coral || 1);
    if (board.gold < coralCost) return false;

    // Build a lookup of tiles currently on the active attack path so we seal the active shortcut first!
    const livePathSet = new Set();
    for (const path of board.previewPaths || []) {
      for (let k = 1; k < path.length - 1; k++) {
        livePathSet.add(`${path[k].col},${path[k].row}`);
      }
    }

    // 1. Follow the dynamically computed snaking baffle plan!
    // Group by earliest unfinished baffle row so Wall #1 completes before Wall #2, etc.
    const unbuilt = [];
    for (let i = 0; i < this.snakePlan.length; i++) {
      const slot = this.snakePlan[i];
      if (!board.occupancy[idxOf(slot.col, slot.row)]) {
        unbuilt.push(slot);
      }
    }

    if (unbuilt.length > 0) {
      // Find lowest unfinished baffleIdx, then prefer tiles sitting directly on the live path!
      unbuilt.sort((a, b) => {
        if (a.baffleIdx !== b.baffleIdx) return a.baffleIdx - b.baffleIdx;
        const aOnPath = livePathSet.has(`${a.col},${a.row}`) ? 1 : 0;
        const bOnPath = livePathSet.has(`${b.col},${b.row}`) ? 1 : 0;
        if (aOnPath !== bOnPath) return bOnPath - aOnPath;
        return (b.pathAdj || 0) - (a.pathAdj || 0);
      });

      for (let i = 0; i < unbuilt.length; i++) {
        const slot = unbuilt[i];
        const chosenType = this._chooseTowerTypeForSlot(sim, board, slot, prioritizePower, isOpeningWall);
        if (!chosenType) continue;

        const check = sim.previewPlacement(this.playerId, slot.col, slot.row);
        if (!check.valid) continue;

        const res = sim.dispatchCommand(this.playerId, {
          type: CMD.PLACE_TOWER,
          towerType: chosenType,
          col: slot.col,
          row: slot.row,
        });
        if (res.ok) return true;
      }
    }

    // 2. Dynamic post-plan path-lengthening fallback: only place tiles that strictly extend the snake
    // (or sit on high-coverage Power Shrines / adjacent to an existing baffle wall)!
    const curSum = getExactSpawnDistSum(board.flowField, sim.map.spawnTiles);
    let bestTile = null;
    let bestScore = -1;

    const candidateSet = new Set(livePathSet);
    // Also check horizontal neighbors of existing towers to naturally extend baffle walls
    for (const t of board.towers) {
      if (t.col > 0) candidateSet.add(`${t.col - 1},${t.row}`);
      if (t.col < GRID_COLS - 1) candidateSet.add(`${t.col + 1},${t.row}`);
    }

    for (const key of candidateSet) {
      const [c, r] = key.split(',').map(Number);
      if (r <= 0 || r >= GRID_ROWS - 1) continue;
      if (!isBuildableTile(sim.map.grid, c, r) || board.occupancy[idxOf(c, r)]) continue;
      const check = sim.previewPlacement(this.playerId, c, r);
      if (!check.valid) continue;

      const nextSum = getExactSpawnDistSum(check.flowField, sim.map.spawnTiles);
      const exactGain = nextSum >= 0 && curSum >= 0 ? nextSum - curSum : 0;
      const isPower = sim.map.grid[r][c] === TILE.POWER;

      // Require actual path lengthening OR a Power Shrine adjacent to the active path
      if (exactGain <= 0 && !isPower) continue;

      const score = exactGain * 10 + (isPower ? 8 : 0);
      if (score > bestScore) {
        bestScore = score;
        bestTile = { col: c, row: r, isPower, isTurnCorner: exactGain >= 4, type: isPower ? 'rex' : 'coral' };
      }
    }

    if (bestTile) {
      const chosenType = this._chooseTowerTypeForSlot(sim, board, bestTile, prioritizePower, false);
      if (!chosenType) return false;
      return sim.dispatchCommand(this.playerId, {
        type: CMD.PLACE_TOWER,
        towerType: chosenType,
        col: bestTile.col,
        row: bestTile.row,
      }).ok;
    }

    return false;
  }
}
