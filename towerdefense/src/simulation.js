// SwishFish Maze Wars — Deterministic 60Hz GameSimulation
// Zero DOM / Canvas dependencies so logic can run in browser, headless Node tests, or future multiplayer server.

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
  CMD,
  PHASE,
  TOWERS,
  ATTACKERS,
  getTowerLevelStats,
  getTowerUpgradeCost,
} from './constants.js';
import { MAPS } from './maps.js';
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
    this.events = []; // per-frame events consumed by audio/UI
    this.humanCampaignLives = HUMAN_START_LIVES;
    this.totalKills = 0;
    this.totalSent = 0;
    this.campaignTime = 0;
    this.paused = false;

    this.map = MAPS[0];
    this.boards = [this._createBoard(0, MAPS[0], HUMAN_START_LIVES), this._createBoard(1, MAPS[0], AI_START_LIVES)];
  }

  _createBoard(playerId, map, lives) {
    const isAi = playerId === 1;
    const startGold = isAi ? Math.round(START_GOLD * map.ai.goldMult) : START_GOLD;
    const baseIncome = isAi ? Math.round(BASE_INCOME * map.ai.incomeMult) : BASE_INCOME;
    const occupancy = new Uint8Array(GRID_COLS * GRID_ROWS);
    const flowField = computeFlowField(map.grid, occupancy);
    const previewPaths = extractSpawnPreviewPaths(map.grid, flowField, map.spawnGroups);
    const basePathLength = getAveragePathLength(flowField, map.spawnTiles);

    return {
      id: playerId,
      lives,
      gold: startGold,
      income: baseIncome,
      incomeTicks: 0,
      unitsSent: 0,
      kills: 0,
      leaks: 0,
      towers: [],
      attackers: [],
      projectiles: [],
      effects: [],
      popups: [],
      occupancy,
      flowField,
      previewPaths,
      pathLength: basePathLength,
      basePathLength,
      spawnCursor: 0,
      sendCooldowns: { fry: 0, brute: 0, rider: 0 },
      leakFlashTimer: 0,
      incomeFlashTimer: 0,
    };
  }

  startCampaign(startLevelIndex = 0) {
    this.humanCampaignLives = HUMAN_START_LIVES;
    this.totalKills = 0;
    this.totalSent = 0;
    this.campaignTime = 0;
    this.loadLevel(startLevelIndex, true);
    this.phase = PHASE.PLAYING;
    this.paused = false;
    this._emit('campaign_started', { level: startLevelIndex + 1 });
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
  }

  advanceToNextLevel() {
    if (this.levelIndex + 1 >= TOTAL_LEVELS) {
      this.phase = PHASE.VICTORY;
      return;
    }
    this.humanCampaignLives = this.boards[0].lives;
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

  /**
   * Multiplayer-ready discrete command dispatcher.
   * All player and AI mutations flow through here.
   */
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
        result = this._cmdUpgradeTower(board, cmd.towerId);
        break;
      case CMD.SELL_TOWER:
        result = this._cmdSellTower(board, cmd.towerId);
        break;
      case CMD.SEND_ATTACKER:
        result = this._cmdSendAttacker(board, cmd.unitType);
        break;
      default:
        result = { ok: false, error: `Unknown command: ${cmd.type}` };
    }

    if (result.ok) {
      this.commandLog.push({ tick: this.tick, playerId, ...cmd });
    }
    return result;
  }

  _cmdPlaceTower(board, towerType, col, row) {
    const def = TOWERS[towerType];
    if (!def) return { ok: false, error: 'Unknown tower' };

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

    if (board.gold < def.cost) {
      const reason = `Need ${def.cost}g!`;
      if (board.id === 0) {
        this._emit('insufficient_gold', { playerId: board.id, col, row, reason });
      }
      return { ok: false, error: reason };
    }

    board.gold -= def.cost;
    const tower = {
      id: this.nextEntityId++,
      type: towerType,
      col,
      row,
      x: col + 0.5,
      y: row + 0.5,
      level: 1,
      investedGold: def.cost,
      cooldown: 0.08,
      aimAngle: Math.PI / 2,
      recoil: 0,
      buildAnim: 1.0,
      totalDamage: 0,
      kills: 0,
    };

    board.towers.push(tower);
    board.occupancy[idxOf(col, row)] = 1;
    board.flowField = check.flowField;
    board.previewPaths = check.previewPaths;
    board.pathLength = check.pathLength;

    // Immediately re-evaluate attacker waypoints so units steer around new tower smoothly
    this._repathAttackers(board);

    board.effects.push({
      kind: 'build',
      x: tower.x,
      y: tower.y,
      color: def.accent,
      age: 0,
      duration: 0.38,
      radius: 0.72,
    });
    board.popups.push({
      text: `-${def.cost}g`,
      x: tower.x,
      y: tower.y - 0.3,
      color: '#fde68a',
      age: 0,
      duration: 0.75,
      scale: 0.9,
    });

    this._emit('tower_placed', { playerId: board.id, towerId: tower.id, towerType, col, row });
    return { ok: true, tower };
  }

  _cmdUpgradeTower(board, towerId) {
    const tower = this.getTowerById(board.id, towerId);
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
      duration: 0.5,
      radius: 0.95,
    });
    board.popups.push({
      text: `LV.${tower.level}!`,
      x: tower.x,
      y: tower.y - 0.4,
      color: '#fef08a',
      age: 0,
      duration: 0.95,
      scale: 1.05,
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

  _cmdSellTower(board, towerId) {
    const idx = board.towers.findIndex((t) => t.id === towerId);
    if (idx === -1) return { ok: false, error: 'Tower not found' };

    const tower = board.towers[idx];
    const refund = Math.round(tower.investedGold * SELL_REFUND_RATE);
    board.gold += refund;
    board.towers.splice(idx, 1);
    board.occupancy[idxOf(tower.col, tower.row)] = 0;

    // Recompute flow field & smooth repath immediately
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
      radius: 0.65,
    });
    board.popups.push({
      text: `+${refund}g`,
      x: tower.x,
      y: tower.y - 0.3,
      color: '#4ade80',
      age: 0,
      duration: 0.9,
      scale: 1.0,
    });

    this._emit('tower_sold', { playerId: board.id, towerId, refund, col: tower.col, row: tower.row });
    return { ok: true, refund };
  }

  _cmdSendAttacker(senderBoard, unitType) {
    const def = ATTACKERS[unitType];
    if (!def) return { ok: false, error: 'Unknown unit' };

    if ((senderBoard.sendCooldowns[unitType] || 0) > 0) {
      return { ok: false, error: 'Cooldown' };
    }
    if (senderBoard.gold < def.cost) {
      if (senderBoard.id === 0) {
        this._emit('insufficient_gold', { playerId: senderBoard.id, reason: `Need ${def.cost}g!` });
      }
      return { ok: false, error: `Need ${def.cost}g!` };
    }

    const targetBoard = this.boards[1 - senderBoard.id];
    const spawns = this.map.spawnTiles;
    const spawnTile = spawns[targetBoard.spawnCursor % spawns.length];
    targetBoard.spawnCursor += 1;

    senderBoard.gold -= def.cost;
    senderBoard.income += def.incomeBonus;
    senderBoard.unitsSent += 1;
    senderBoard.sendCooldowns[unitType] = SEND_COOLDOWN;
    if (senderBoard.id === 0) this.totalSent += 1;

    const jitterX = (this.rng() - 0.5) * 0.24;
    const startX = spawnTile.col + 0.5 + jitterX;
    const startY = spawnTile.row + 0.22;

    const spIdx = idxOf(spawnTile.col, spawnTile.row);
    const nextC = targetBoard.flowField.nextCol[spIdx];
    const nextR = targetBoard.flowField.nextRow[spIdx];

    const attacker = {
      id: this.nextEntityId++,
      type: unitType,
      x: startX,
      y: startY,
      vx: 0,
      vy: 1,
      hp: def.hp,
      maxHp: def.hp,
      baseSpeed: def.speed,
      radius: def.radius,
      bounty: def.bounty,
      slowTimer: 0,
      slowFactor: 0,
      hitFlash: 0,
      animPhase: this.rng() * Math.PI * 2,
      targetCol: nextC >= 0 ? nextC : spawnTile.col,
      targetRow: nextR >= 0 ? nextR : spawnTile.row,
    };

    targetBoard.attackers.push(attacker);
    targetBoard.effects.push({
      kind: 'spawn',
      x: startX,
      y: startY + 0.2,
      color: def.accent,
      age: 0,
      duration: 0.35,
      radius: 0.55,
    });

    this._emit('attacker_sent', {
      senderId: senderBoard.id,
      targetId: targetBoard.id,
      unitType,
      incomeBonus: def.incomeBonus,
    });
    return { ok: true, attacker };
  }

  _repathAttackers(board) {
    const { nextCol, nextRow, dist } = board.flowField;
    for (let i = 0; i < board.attackers.length; i++) {
      const u = board.attackers[i];
      const uc = Math.max(0, Math.min(GRID_COLS - 1, Math.floor(u.x)));
      const ur = Math.max(0, Math.min(GRID_ROWS - 1, Math.floor(u.y)));
      const ui = idxOf(uc, ur);

      // If current target tile is now occupied or no longer improves distance, switch smoothly to flow-field next tile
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

  /**
   * Advances simulation by exactly one fixed tick (1/60s).
   */
  step(dt = FIXED_DT) {
    if (this.phase !== PHASE.PLAYING || this.paused) return;

    this.tick += 1;
    this.elapsed += dt;
    this.campaignTime += dt;

    // 1. Income timer
    this.incomeTimer += dt;
    if (this.incomeTimer >= INCOME_INTERVAL) {
      this.incomeTimer -= INCOME_INTERVAL;
      for (let p = 0; p < 2; p++) {
        const b = this.boards[p];
        b.gold += b.income;
        b.incomeTicks += 1;
        b.incomeFlashTimer = 0.65;
        b.popups.push({
          text: `+${b.income}g`,
          x: GRID_COLS / 2,
          y: 1.5,
          color: '#fde047',
          age: 0,
          duration: 1.15,
          scale: 1.25,
          isIncome: true,
        });
      }
      this._emit('income_tick', {
        humanIncome: this.boards[0].income,
        aiIncome: this.boards[1].income,
      });
    }

    // 2. Step both boards symmetrically
    for (let p = 0; p < 2; p++) {
      this._stepBoard(this.boards[p], dt);
    }

    // 3. Check Win / Loss conditions
    const human = this.boards[0];
    const ai = this.boards[1];
    this.humanCampaignLives = human.lives;

    if (human.lives <= 0) {
      this.phase = PHASE.DEFEAT;
      this._emit('game_defeat', { level: this.levelIndex + 1 });
    } else if (ai.lives <= 0) {
      if (this.levelIndex + 1 >= TOTAL_LEVELS) {
        this.phase = PHASE.VICTORY;
        this._emit('campaign_victory', { livesRemaining: human.lives });
      } else {
        this.phase = PHASE.LEVEL_CLEAR;
        this._emit('level_clear', { level: this.levelIndex + 1, livesRemaining: human.lives });
      }
    }
  }

  _stepBoard(board, dt) {
    // Cooldowns & HUD flashes
    for (const key of ['fry', 'brute', 'rider']) {
      if (board.sendCooldowns[key] > 0) {
        board.sendCooldowns[key] = Math.max(0, board.sendCooldowns[key] - dt);
      }
    }
    if (board.leakFlashTimer > 0) board.leakFlashTimer = Math.max(0, board.leakFlashTimer - dt);
    if (board.incomeFlashTimer > 0) board.incomeFlashTimer = Math.max(0, board.incomeFlashTimer - dt);

    // Move attackers along flow field
    const { dist, nextCol, nextRow } = board.flowField;
    for (let i = board.attackers.length - 1; i >= 0; i--) {
      const u = board.attackers[i];
      if (u.slowTimer > 0) {
        u.slowTimer = Math.max(0, u.slowTimer - dt);
        if (u.slowTimer === 0) u.slowFactor = 0;
      }
      if (u.hitFlash > 0) u.hitFlash = Math.max(0, u.hitFlash - dt);

      const speed = u.baseSpeed * (1 - u.slowFactor);
      u.animPhase += dt * (4.5 + speed * 2.2);

      const uc = Math.max(0, Math.min(GRID_COLS - 1, Math.floor(u.x)));
      const ur = Math.max(0, Math.min(GRID_ROWS - 1, Math.floor(u.y)));
      const ui = idxOf(uc, ur);

      // Goal tile check
      if (dist[ui] === 0) {
        const gx = uc + 0.5;
        const gy = GRID_ROWS - 0.15;
        const dx = gx - u.x;
        const dy = gy - u.y;
        const len = Math.hypot(dx, dy);
        if (len <= speed * dt + 0.08 || u.y >= GRID_ROWS - 0.25) {
          // Attacker crossed Goal Line!
          board.attackers.splice(i, 1);
          board.lives = Math.max(0, board.lives - 1);
          board.leaks += 1;
          board.leakFlashTimer = 0.65;
          board.effects.push({
            kind: 'leak',
            x: u.x,
            y: GRID_ROWS - 0.4,
            color: '#ef4444',
            age: 0,
            duration: 0.55,
            radius: 1.05,
          });
          board.popups.push({
            text: '-1 LIFE',
            x: Math.max(1.5, Math.min(GRID_COLS - 1.5, u.x)),
            y: GRID_ROWS - 1.1,
            color: '#f87171',
            age: 0,
            duration: 1.05,
            scale: 1.15,
          });
          this._emit('life_lost', { playerId: board.id, livesLeft: board.lives });
          continue;
        }
        u.vx = dx / len;
        u.vy = dy / len;
        u.x += u.vx * speed * dt;
        u.y += u.vy * speed * dt;
        continue;
      }

      // Ensure valid target tile from flow field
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

    // Step towers (cooldowns + target acquisition + firing)
    for (let i = 0; i < board.towers.length; i++) {
      const t = board.towers[i];
      if (t.buildAnim > 0) t.buildAnim = Math.max(0, t.buildAnim - dt * 3.5);
      if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - dt * 5.0);
      if (t.cooldown > 0) t.cooldown = Math.max(0, t.cooldown - dt);

      if (t.cooldown > 0 || board.attackers.length === 0) continue;

      const stats = getTowerLevelStats(t.type, t.level);
      const rangeSq = stats.range * stats.range;

      // Pick attacker in range with lowest flow-field distance to goal (closest to leaking)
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

        board.projectiles.push({
          id: this.nextEntityId++,
          towerId: t.id,
          towerType: t.type,
          level: t.level,
          x: t.x + Math.cos(t.aimAngle) * 0.25,
          y: t.y + Math.sin(t.aimAngle) * 0.25,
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

        this._emit('tower_fired', { playerId: board.id, towerType: t.type, level: t.level });
      }
    }

    // Step projectiles
    for (let i = board.projectiles.length - 1; i >= 0; i--) {
      const p = board.projectiles[i];
      // Track live target if still alive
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

    // Step visual effects & popups
    for (let i = board.effects.length - 1; i >= 0; i--) {
      board.effects[i].age += dt;
      if (board.effects[i].age >= board.effects[i].duration) {
        board.effects.splice(i, 1);
      }
    }
    for (let i = board.popups.length - 1; i >= 0; i--) {
      board.popups[i].age += dt;
      if (board.popups[i].age >= board.popups[i].duration) {
        board.popups.splice(i, 1);
      }
    }
  }

  _resolveProjectileHit(board, p, directTarget) {
    const tower = this.getTowerById(board.id, p.towerId);

    if (p.splashRadius > 0) {
      // Storm Cloud AoE splash + slow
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
        duration: p.towerType === 'rex' ? 0.32 : 0.2,
        radius: p.towerType === 'rex' ? 0.72 : 0.35,
      });
      this._damageAttacker(board, directTarget, p.damage, tower, 0, 0);
    }
  }

  _damageAttacker(board, attacker, amount, tower, slowFactor, slowDuration) {
    attacker.hp -= amount;
    attacker.hitFlash = 0.12;
    if (tower) tower.totalDamage += amount;

    if (slowFactor > 0 && slowDuration > 0) {
      attacker.slowFactor = Math.max(attacker.slowFactor, slowFactor);
      attacker.slowTimer = Math.max(attacker.slowTimer, slowDuration);
    }

    // Crisp floating damage number (cap popup count to stay silky smooth at 60fps during massive swarms)
    if (board.popups.length < 38) {
      board.popups.push({
        text: `-${Math.round(amount)}`,
        x: attacker.x + (this.rng() - 0.5) * 0.25,
        y: attacker.y - 0.25,
        color: slowFactor > 0 ? '#bae6fd' : amount >= 60 ? '#fb923c' : '#ffffff',
        age: 0,
        duration: 0.55,
        scale: amount >= 60 ? 0.98 : 0.78,
      });
    }

    if (attacker.hp <= 0) {
      const idx = board.attackers.indexOf(attacker);
      if (idx !== -1) {
        board.attackers.splice(idx, 1);
      }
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
        duration: 0.34,
        radius: 0.55,
      });
      board.popups.push({
        text: `+${attacker.bounty}g`,
        x: attacker.x,
        y: attacker.y - 0.35,
        color: '#fde047',
        age: 0,
        duration: 0.85,
        scale: 0.95,
      });

      this._emit('attacker_killed', {
        playerId: board.id,
        unitType: attacker.type,
        bounty: attacker.bounty,
      });
    }
  }
}
