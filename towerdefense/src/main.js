// SwishFish Maze Wars — Main Orchestrator & 60Hz Fixed-Timestep Game Loop

import {
  FIXED_DT,
  MAX_FRAME_DT,
  START_GOLD,
  INCOME_INTERVAL,
  SELL_REFUND_RATE,
  TOTAL_LEVELS,
  TILE,
  CMD,
  PHASE,
  TOWERS,
  TOWER_LIST,
  ATTACKERS,
  ATTACKER_LIST,
  UNIT_LEVEL_TIERS,
  POWERUPS,
  SINGLE_USE_POWERUP_IDS,
  DOUBLE_SPAWN_EVERY,
  FLAWLESS_CLEAR_GOLD,
  getTowerLevelStats,
  getTowerUpgradeCost,
  getTowerBlueprintUpgradeCost,
  getTowerDeployCost,
  getUnitTier,
  getUnitSendCost,
  getUnitUpgradeCost,
  generateMultiplayerLootChoices,
  getMultiplayerLootMeta,
} from './constants.js?v=55';
import { MAPS, loadPublishedMapsFromCloud } from './maps.js?v=31';
import { GameSimulation } from './simulation.js?v=55';
import { AIController, buildRankedAiProfile } from './ai.js?v=55';
import { SoundEngine } from './audio.js?v=47';
import { AssetManager } from './assets.js';
import { GameRenderer } from './renderer.js?v=47';
import { InputController } from './input.js?v=33';
import {
  MazeOnlineClient,
  RealtimeMatchChannel,
  RANK_TIERS,
  MAX_CAMPAIGN_MEDAL_MMR,
  getRankTier,
  getNextRankTier,
  getLevelMedalMeta,
  getNextLevelMedal,
  gradeLevelClear,
  pickRankedAiOpponent,
  formatTimeShort,
} from './online.js?v=55';

const RING_CIRCUMFERENCE = 2 * Math.PI * 11;
const APP_BUILD = 'v58';
const TUTORIAL_TOTAL_STEPS = 5;
const TUTORIAL_COOKIE_NAME = 'sf_mw_tutorial_v1';
const TUTORIAL_STORAGE_KEY = 'sf_mw_tutorial_done_v1';

function readTutorialCookie() {
  try {
    const parts = (document.cookie || '').split(';');
    for (const part of parts) {
      const eq = part.indexOf('=');
      if (eq < 0) continue;
      if (part.slice(0, eq).trim() === TUTORIAL_COOKIE_NAME) {
        return decodeURIComponent(part.slice(eq + 1).trim()) === '1';
      }
    }
  } catch {
    // ignore cookie errors
  }
  return false;
}

function writeTutorialCookie() {
  try {
    document.cookie = `${TUTORIAL_COOKIE_NAME}=1; path=/; max-age=31536000; SameSite=Lax`;
  } catch {
    // ignore cookie errors
  }
}

function readTutorialStorage() {
  try {
    const raw = localStorage.getItem(TUTORIAL_STORAGE_KEY);
    if (!raw) return { done: false, users: {} };
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return {
        done: Boolean(parsed.done),
        users: parsed.users && typeof parsed.users === 'object' ? parsed.users : {},
      };
    }
  } catch {
    // ignore
  }
  return { done: false, users: {} };
}

function writeTutorialStorage(username = '') {
  try {
    const cur = readTutorialStorage();
    cur.done = true;
    const uname = String(username || '').trim().toLowerCase();
    if (uname && uname !== 'new player') {
      cur.users[uname] = true;
    }
    localStorage.setItem(TUTORIAL_STORAGE_KEY, JSON.stringify(cur));
  } catch {
    // ignore
  }
}
const BIOME_ICONS = {
  cave: '💎',
  jungle: '🌴',
  mine: '⛏️',
  canyon: '🏜️',
  ice_cave: '❄️',
  grotto: '🍄',
  ruins: '🏛️',
  moa_grotto: '🪸',
  sky_fortress: '☁️',
  caldera: '🌋',
};

/**
 * Lightweight 60fps Cartoon Celebration Overlay Renderer:
 * Launches falling victory confetti ribbons/stars on win AND themed hearts/coins/stars bursts on Loot selection!
 */
class VictoryFxController {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext('2d') : null;
    this.particles = [];
    this.w = 390;
    this.h = 844;
    this.dpr = 1;
  }

  _syncSize() {
    if (!this.canvas || !this.canvas.parentElement) return;
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const w = Math.max(200, Math.floor(rect.width));
    const h = Math.max(200, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (w !== this.w || h !== this.h || dpr !== this.dpr || this.canvas.width !== Math.round(w * dpr)) {
      this.w = w;
      this.h = h;
      this.dpr = dpr;
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
  }

  clear() {
    this.particles = [];
    if (this.ctx) {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
  }

  launchVictoryConfetti() {
    this._syncSize();
    const colors = ['#facc15', '#fb923c', '#4ade80', '#38bdf8', '#f472b6', '#a78bfa', '#ffffff'];
    for (let i = 0; i < 70; i++) {
      const side = i % 2 === 0 ? 0.15 : 0.85;
      const spreadX = (Math.random() - 0.5) * this.w * 0.85;
      this.particles.push({
        shape: i % 4 === 0 ? 'star' : 'ribbon',
        x: this.w * side + spreadX * 0.45,
        y: -12 - Math.random() * 60,
        vx: (Math.random() - 0.5) * 210,
        vy: 85 + Math.random() * 195,
        gravity: 220,
        size: 6 + Math.random() * 6,
        color: colors[i % colors.length],
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10,
        age: 0,
        duration: 1.9 + Math.random() * 1.4,
      });
    }
  }

  launchLootBurst(clientX, clientY, kind) {
    this._syncSize();
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    const ox = clientX - rect.left;
    const oy = clientY - rect.top;

    const palette =
      kind === 'lives'
        ? ['#f43f5e', '#fb7185', '#fef08a', '#fda4af']
        : kind === 'gold'
        ? ['#fde047', '#facc15', '#f59e0b', '#fef9c3']
        : ['#2dd4bf', '#fde047', '#fb923c', '#a855f7', '#38bdf8'];
    const shape = kind === 'lives' ? 'heart' : kind === 'gold' ? 'coin' : 'star';

    for (let i = 0; i < 42; i++) {
      const ang = (Math.PI * 2 * i) / 42 + (Math.random() - 0.5) * 0.3;
      const spd = 95 + Math.random() * 230;
      this.particles.push({
        shape: i % 3 === 0 ? 'star' : shape,
        x: ox,
        y: oy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 90,
        gravity: 360,
        size: 7 + Math.random() * 6,
        color: palette[i % palette.length],
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 12,
        age: 0,
        duration: 0.95 + Math.random() * 0.65,
      });
    }
  }

  stepAndRender(dt) {
    if (!this.ctx || this.particles.length === 0) return;
    this._syncSize();
    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.age >= p.duration) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;

      const alpha = p.age > p.duration * 0.68 ? Math.max(0, 1 - (p.age - p.duration * 0.68) / (p.duration * 0.32)) : 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);

      if (p.shape === 'ribbon') {
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size * 0.7, -p.size * 0.35, p.size * 1.4, p.size * 0.7);
      } else if (p.shape === 'coin') {
        const stretch = Math.max(0.25, Math.abs(Math.cos(p.rot * 1.6)));
        ctx.scale(stretch, 1);
        ctx.fillStyle = p.color;
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.75, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (p.shape === 'heart') {
        const r = p.size * 0.7;
        ctx.fillStyle = p.color;
        ctx.strokeStyle = '#881337';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, r * 0.7);
        ctx.bezierCurveTo(-r * 1.1, r * 0.1, -r * 1.0, -r * 0.8, 0, -r * 0.3);
        ctx.bezierCurveTo(r * 1.0, -r * 0.8, r * 1.1, r * 0.1, 0, r * 0.7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // Sparkle star
        ctx.fillStyle = p.color;
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const rad = k % 2 === 0 ? p.size * 0.85 : p.size * 0.36;
          const a = (k * Math.PI) / 4;
          if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
          else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }
}

/**
 * Interactive Live Cartoon Game-Map Background for the Title Screen:
 * Renders a full-bleed emerald/turquoise checkered Maze Wars board with rock maze walls,
 * Power Shrines, Speed Pads, animated dashed path, Treasure Chest, real in-game tower tiles
 * (no circles!), marching cartoon attackers, live projectiles/chain lightning, AND tap-anywhere FX!
 */
class TitleHeroAnimator {
  constructor(canvas, renderer) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext('2d') : null;
    this.renderer = renderer;
    this.t = 0;
    this.w = 390;
    this.h = 844;
    this.dpr = 1;
    this.cols = 9;
    this.rows = 19;
    this.ts = 44;
    this.ox = 0;
    this.oy = 0;

    // 9x19 symmetrical cartoon maze layout (rock walls, shrines, speed pads, winding path)
    this.walls = new Set();
    this.mushrooms = [];
    this.lilypads = [];
    this.shrines = [];
    this.boosts = [];
    this.towers = [];
    this.waypoints = [];
    this.attackers = [];
    this.projectiles = [];
    this.lightnings = [];
    this.particles = [];
    this.ripples = [];
    this.popups = [];
    this.tilePops = new Map();
    this.spawnTimer = 0.2;
    this.nextId = 1;

    this._buildMapScene();
  }

  _buildMapScene() {
    // Rich cartoon maze obstacles framed nicely around the outer edges & mid-corridors
    const wallCoords = [
      [0, 1], [1, 1], [7, 1], [8, 1],
      [0, 4], [1, 4], [7, 4], [8, 4],
      [3, 5], [4, 5], [5, 5],
      [0, 8], [8, 8],
      [2, 9], [6, 9],
      [0, 12], [1, 12], [7, 12], [8, 12],
      [3, 13], [4, 13], [5, 13],
      [0, 16], [1, 16], [7, 16], [8, 16],
    ];
    this.walls.clear();
    for (const [c, r] of wallCoords) this.walls.add(`${c},${r}`);

    this.mushrooms = [
      { c: 0, r: 1, color: '#ef4444' },
      { c: 8, r: 1, color: '#a855f7' },
      { c: 1, r: 4, color: '#ef4444' },
      { c: 7, r: 4, color: '#a855f7' },
      { c: 4, r: 5, color: '#ef4444' },
      { c: 0, r: 12, color: '#a855f7' },
      { c: 8, r: 12, color: '#ef4444' },
      { c: 1, r: 16, color: '#ef4444' },
      { c: 7, r: 16, color: '#a855f7' },
    ];

    this.lilypads = [
      { c: 2, r: 2, ang: 0.4 },
      { c: 6, r: 3, ang: 2.1 },
      { c: 1, r: 7, ang: 1.2 },
      { c: 7, r: 10, ang: 3.8 },
      { c: 2, r: 15, ang: 0.8 },
      { c: 3, r: 17, ang: 2.9 },
    ];

    this.shrines = [
      { c: 1, r: 2 },
      { c: 7, r: 2 },
      { c: 1, r: 17 },
      { c: 7, r: 17 },
    ];

    this.boosts = [
      { c: 2, r: 6 },
      { c: 6, r: 11 },
      { c: 2, r: 14 },
    ];

    // Real in-game cartoon towers sitting directly on square map tiles (NO circles!)
    this.towers = [
      { id: 1, type: 'coral', level: 2, c: 1, r: 2, aim: 0.3, recoil: 0, cd: 0.4, pop: 0, range: 3.4, empowered: true },
      { id: 2, type: 'rex', level: 2, c: 7, r: 2, aim: 2.5, recoil: 0, cd: 1.1, pop: 0, range: 4.5, empowered: true },
      { id: 3, type: 'prism', level: 2, c: 1, r: 17, aim: -0.4, recoil: 0, cd: 0.7, pop: 0, range: 4.2, empowered: true },
      { id: 4, type: 'storm', level: 2, c: 7, r: 17, aim: -2.5, recoil: 0, cd: 0.9, pop: 0, range: 4.0, empowered: true },
      { id: 5, type: 'coral', level: 3, c: 0, r: 10, aim: 0.2, recoil: 0, cd: 0.6, pop: 0, range: 3.4, empowered: false },
      { id: 6, type: 'prism', level: 2, c: 8, r: 6, aim: 2.8, recoil: 0, cd: 0.8, pop: 0, range: 3.6, empowered: false },
    ];

    // Winding snake maze path from top Spawn down to bottom Goal Chest
    this.waypoints = [
      { x: 4.5, y: 0.3 },
      { x: 4.5, y: 3.5 },
      { x: 2.5, y: 3.5 },
      { x: 2.5, y: 6.5 },
      { x: 6.5, y: 6.5 },
      { x: 6.5, y: 11.5 },
      { x: 2.5, y: 11.5 },
      { x: 2.5, y: 14.5 },
      { x: 6.5, y: 14.5 },
      { x: 6.5, y: 17.5 },
      { x: 4.5, y: 17.5 },
      { x: 4.5, y: 18.2 },
    ];

    // Pre-populate 4 playful marching attackers along the maze right on load
    this.attackers = [];
    const starters = [
      { type: 'fry', seg: 1, dist: 0.4 },
      { type: 'brute', seg: 3, dist: 1.5 },
      { type: 'rider', seg: 6, dist: 1.0 },
      { type: 'drake', seg: 8, dist: 1.2 },
    ];
    for (const s of starters) this._spawnDemoAttacker(s.type, s.seg);
  }

  _spawnDemoAttacker(forceType = null, startSeg = 0) {
    if (this.attackers.length >= 10) return;
    const pool = ['fry', 'fry', 'brute', 'rider', 'drake'];
    const type = forceType || pool[Math.floor(Math.random() * pool.length)];
    const start = this.waypoints[Math.min(startSeg, this.waypoints.length - 2)];
    const speeds = { fry: 1.9, brute: 1.05, rider: 1.65, drake: 1.55 };
    const hps = { fry: 42, brute: 115, rider: 80, drake: 92 };
    this.attackers.push({
      id: this.nextId++,
      type,
      tier: 2,
      x: start.x,
      y: start.y,
      seg: startSeg,
      hp: hps[type] || 60,
      maxHp: hps[type] || 60,
      speed: speeds[type] || 1.4,
      slowTimer: 0,
      hitFlash: 0,
      walkPhase: Math.random() * 6,
      angle: Math.PI / 2,
      radius: type === 'brute' ? 0.34 : 0.28,
      slowImmune: type === 'drake',
    });
  }

  _syncSize() {
    if (!this.canvas || !this.canvas.parentElement) return;
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const w = Math.max(280, Math.floor(rect.width));
    const h = Math.max(400, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (w !== this.w || h !== this.h || dpr !== this.dpr || this.canvas.width !== Math.round(w * dpr)) {
      this.w = w;
      this.h = h;
      this.dpr = dpr;
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
    // Fit 9 columns edge-to-edge cleanly while covering full height!
    this.ts = Math.max(w / this.cols, h / this.rows);
    this.ox = (w - this.cols * this.ts) / 2;
    this.oy = (h - this.rows * this.ts) / 2;
  }

  _burst(wx, wy, count, colors, speed = 2.6) {
    if (this.particles.length > 90) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 0.7 + Math.random() * speed;
      this.particles.push({
        x: wx,
        y: wy,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 0.5,
        color: colors[i % colors.length],
        size: 0.08 + Math.random() * 0.09,
        age: 0,
        dur: 0.35 + Math.random() * 0.3,
      });
    }
  }

  /**
   * Interactive Tap-Anywhere Magic on the Title Map!
   * Fires chain lightning, tile bounce, sparkles, tower volleys, and playful popups!
   */
  handleTap(clientX, clientY, fromLogo = false) {
    if (!this.canvas) return;
    this._syncSize();
    const rect = this.canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const wx = (px - this.ox) / this.ts;
    const wy = (py - this.oy) / this.ts;
    const tc = Math.max(0, Math.min(this.cols - 1, Math.floor(wx)));
    const tr = Math.max(0, Math.min(this.rows - 1, Math.floor(wy)));

    // Bounce tapped tile
    this.tilePops.set(`${tc},${tr}`, 1.0);

    // Expanding magic ripple ring
    this.ripples.push({
      x: wx,
      y: wy,
      color: fromLogo ? '#fde047' : '#5eead4',
      age: 0,
      dur: 0.52,
      maxR: fromLogo ? 2.4 : 1.55,
    });

    // Sparkle explosion
    this._burst(
      wx,
      wy,
      fromLogo ? 22 : 13,
      fromLogo ? ['#fde047', '#6ee7b7', '#38bdf8', '#fb923c', '#ffffff'] : ['#5eead4', '#fde047', '#38bdf8', '#ffffff'],
      fromLogo ? 3.8 : 2.7
    );

    // Find nearest tower and fire a celebratory bolt straight to the tap!
    let nearestTower = null;
    let bestD = Infinity;
    for (const tw of this.towers) {
      const d = Math.hypot(tw.c + 0.5 - wx, tw.r + 0.5 - wy);
      if (d < bestD) {
        bestD = d;
        nearestTower = tw;
      }
    }
    if (nearestTower) {
      nearestTower.pop = 1.0;
      nearestTower.recoil = 1.0;
      nearestTower.aim = Math.atan2(wy - (nearestTower.r + 0.5), wx - (nearestTower.c + 0.5));
      this.lightnings.push({
        points: [
          { x: nearestTower.c + 0.5, y: nearestTower.r + 0.5 },
          { x: wx, y: wy },
        ],
        color: nearestTower.type === 'rex' ? '#fb923c' : nearestTower.type === 'storm' ? '#a5b4fc' : '#2dd4bf',
        age: 0,
        dur: 0.3,
      });
    }

    // Zap any marching attacker near the tap!
    let hitAny = false;
    for (let i = this.attackers.length - 1; i >= 0; i--) {
      const u = this.attackers[i];
      if (Math.hypot(u.x - wx, u.y - wy) <= 1.75) {
        hitAny = true;
        u.hp -= 45;
        u.hitFlash = 0.2;
        this._burst(u.x, u.y, 8, ['#fde047', '#fb923c', '#ffffff'], 2.4);
        if (u.hp <= 0) {
          this.attackers.splice(i, 1);
          this.popups.push({ text: '+10g', x: u.x, y: u.y - 0.3, color: '#fde047', age: 0, dur: 0.85 });
        }
      }
    }

    if (fromLogo) {
      this.popups.push({ text: '⚔️ MAZE WARS!', x: wx, y: wy - 0.35, color: '#fde047', age: 0, dur: 0.95 });
      this._spawnDemoAttacker('drake', 0);
    } else if (!hitAny) {
      const words = ['⚡ ZAP!', '✨ POW!', '★ BOOST!', '💥 BOOM!'];
      this.popups.push({
        text: words[Math.floor(Math.random() * words.length)],
        x: wx,
        y: wy - 0.25,
        color: '#fef08a',
        age: 0,
        dur: 0.8,
      });
      if (this.attackers.length < 7) this._spawnDemoAttacker(null, 0);
    }
  }

  _stepSim(dt) {
    // Spawn playful waves
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 1.65;
      this._spawnDemoAttacker(null, 0);
    }

    // Step tile bounces
    for (const [k, v] of this.tilePops.entries()) {
      const nv = v - dt * 3.2;
      if (nv <= 0) this.tilePops.delete(k);
      else this.tilePops.set(k, nv);
    }

    // Step attackers along maze waypoints
    for (let i = this.attackers.length - 1; i >= 0; i--) {
      const u = this.attackers[i];
      if (u.slowTimer > 0) u.slowTimer = Math.max(0, u.slowTimer - dt);
      if (u.hitFlash > 0) u.hitFlash = Math.max(0, u.hitFlash - dt);
      const spd = u.speed * (u.slowTimer > 0 && !u.slowImmune ? 0.65 : 1.0);
      u.walkPhase += dt * spd * 4.5;

      const target = this.waypoints[u.seg + 1];
      if (!target) {
        // Reached treasure chest: pop sparkles & loop!
        this._burst(u.x, u.y, 7, ['#fde047', '#f59e0b', '#ffffff'], 2.0);
        this.attackers.splice(i, 1);
        continue;
      }
      const dx = target.x - u.x;
      const dy = target.y - u.y;
      const d = Math.hypot(dx, dy);
      if (d <= spd * dt + 0.05) {
        u.x = target.x;
        u.y = target.y;
        u.seg += 1;
      } else {
        u.angle = Math.atan2(dy, dx);
        u.x += (dx / d) * spd * dt;
        u.y += (dy / d) * spd * dt;
      }
    }

    // Step live towers aiming & firing
    for (const tw of this.towers) {
      if (tw.recoil > 0) tw.recoil = Math.max(0, tw.recoil - dt * 4);
      if (tw.pop > 0) tw.pop = Math.max(0, tw.pop - dt * 3.5);
      tw.cd -= dt;
      if (tw.cd > 0) continue;

      let best = null;
      let bestDist = tw.range;
      const tx = tw.c + 0.5;
      const ty = tw.r + 0.5;
      for (const u of this.attackers) {
        const d = Math.hypot(u.x - tx, u.y - ty);
        if (d <= bestDist) {
          bestDist = d;
          best = u;
        }
      }
      if (!best) continue;

      tw.aim = Math.atan2(best.y - ty, best.x - tx);
      tw.recoil = 1.0;

      if (tw.type === 'prism') {
        tw.cd = 1.05;
        const pts = [{ x: tx, y: ty }, { x: best.x, y: best.y }];
        best.hp -= 22;
        best.hitFlash = 0.14;
        this._burst(best.x, best.y, 4, ['#5eead4', '#ffffff'], 1.8);
        // Bounce lightning to a 2nd attacker if nearby
        for (const u2 of this.attackers) {
          if (u2 !== best && Math.hypot(u2.x - best.x, u2.y - best.y) < 2.8) {
            pts.push({ x: u2.x, y: u2.y });
            u2.hp -= 15;
            u2.hitFlash = 0.14;
            break;
          }
        }
        this.lightnings.push({ points: pts, color: '#2dd4bf', age: 0, dur: 0.25 });
      } else {
        tw.cd = tw.type === 'coral' ? 0.55 : tw.type === 'storm' ? 1.15 : 1.35;
        this.projectiles.push({
          type: tw.type,
          x: tx,
          y: ty,
          targetId: best.id,
          tx: best.x,
          ty: best.y,
          speed: tw.type === 'rex' ? 9.5 : 7.2,
          color: tw.type === 'coral' ? '#fde047' : tw.type === 'storm' ? '#a5b4fc' : '#fb923c',
        });
      }
    }

    // Step projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const u = this.attackers.find((a) => a.id === p.targetId);
      if (u) {
        p.tx = u.x;
        p.ty = u.y;
      }
      const dx = p.tx - p.x;
      const dy = p.ty - p.y;
      const d = Math.hypot(dx, dy);
      if (d <= p.speed * dt + 0.14) {
        if (u) {
          u.hp -= p.type === 'rex' ? 38 : p.type === 'storm' ? 18 : 14;
          u.hitFlash = 0.14;
          if (p.type === 'storm') u.slowTimer = 1.8;
        }
        this._burst(p.tx, p.ty, p.type === 'coral' ? 3 : 6, [p.color, '#ffffff'], 2.0);
        if (p.type === 'storm') {
          this.ripples.push({ x: p.tx, y: p.ty, color: '#a5b4fc', age: 0, dur: 0.34, maxR: 1.05 });
        }
        this.projectiles.splice(i, 1);
      } else {
        p.x += (dx / d) * p.speed * dt;
        p.y += (dy / d) * p.speed * dt;
      }
    }

    // Clean defeated attackers with gold burst
    for (let i = this.attackers.length - 1; i >= 0; i--) {
      const u = this.attackers[i];
      if (u.hp <= 0) {
        this._burst(u.x, u.y, 9, ['#fde047', '#fb923c', '#ffffff'], 2.5);
        this.popups.push({ text: '+6g', x: u.x, y: u.y - 0.25, color: '#fde047', age: 0, dur: 0.75 });
        this.attackers.splice(i, 1);
      }
    }

    // Step FX
    for (let i = this.lightnings.length - 1; i >= 0; i--) {
      this.lightnings[i].age += dt;
      if (this.lightnings[i].age >= this.lightnings[i].dur) this.lightnings.splice(i, 1);
    }
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      this.ripples[i].age += dt;
      if (this.ripples[i].age >= this.ripples[i].dur) this.ripples.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.age += dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 3.5 * dt;
      if (pt.age >= pt.dur) this.particles.splice(i, 1);
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      this.popups[i].age += dt;
      if (this.popups[i].age >= this.popups[i].dur) this.popups.splice(i, 1);
    }
  }

  _drawRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  stepAndRender(dt) {
    if (!this.ctx) return;
    this._syncSize();
    this.t += dt;
    this._stepSim(dt);

    const ctx = this.ctx;
    const ts = this.ts;
    const ox = this.ox;
    const oy = this.oy;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // 1. Vibrant checkered cartoon Maze Wars terrain tiles!
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const x = ox + c * ts;
        const y = oy + r * ts;
        const isEven = (c + r) % 2 === 0;
        ctx.fillStyle = isEven ? '#5db87a' : '#4fa874';
        ctx.fillRect(x, y, ts + 0.5, ts + 0.5);

        // Subtle tile border grid lines matching actual game board
        ctx.strokeStyle = 'rgba(13, 45, 34, 0.16)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, ts - 1, ts - 1);

        // Tap bounce highlight on tapped tile!
        const pop = this.tilePops.get(`${c},${r}`);
        if (pop) {
          ctx.fillStyle = `rgba(254, 240, 138, ${pop * 0.45})`;
          ctx.fillRect(x + 2, y + 2, ts - 4, ts - 4);
        }
      }
    }

    // 2. Top Spawn Chevrons (cols 3,4,5 row 0)
    for (const sc of [3, 4, 5]) {
      const x = ox + sc * ts;
      const y = oy + 0 * ts;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.58)';
      ctx.fillRect(x + 2, y + 2, ts - 4, ts - 4);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x + ts * 0.28, y + ts * 0.34);
      ctx.lineTo(x + ts * 0.5, y + ts * 0.62);
      ctx.lineTo(x + ts * 0.72, y + ts * 0.34);
      ctx.stroke();
    }

    // 3. Cute cartoon lilypads
    for (const lp of this.lilypads) {
      const cx = ox + (lp.c + 0.5) * ts;
      const cy = oy + (lp.r + 0.5) * ts;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(lp.ang + Math.sin(this.t * 1.4 + lp.c) * 0.08);
      ctx.fillStyle = '#14b8a6';
      ctx.strokeStyle = '#0f3f3a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, ts * 0.3, 0.35, Math.PI * 2 - 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 4. Speed Boost Pads (>)
    for (const bp of this.boosts) {
      const x = ox + bp.c * ts;
      const y = oy + bp.r * ts;
      ctx.fillStyle = 'rgba(14, 165, 233, 0.42)';
      this._drawRoundRect(ctx, x + 3, y + 3, ts - 6, ts - 6, 7);
      ctx.fill();
      const pulse = 0.55 + 0.45 * Math.sin(this.t * 5 + bp.r);
      ctx.strokeStyle = `rgba(224, 242, 254, ${pulse})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x + ts * 0.34, y + ts * 0.26);
      ctx.lineTo(x + ts * 0.66, y + ts * 0.5);
      ctx.lineTo(x + ts * 0.34, y + ts * 0.74);
      ctx.stroke();
    }

    // 5. Golden Power Shrines (★)
    for (const sh of this.shrines) {
      const x = ox + sh.c * ts;
      const y = oy + sh.r * ts;
      const glow = 0.32 + 0.16 * Math.sin(this.t * 3.6 + sh.c);
      ctx.fillStyle = `rgba(250, 204, 21, ${glow})`;
      this._drawRoundRect(ctx, x + 2, y + 2, ts - 4, ts - 4, 8);
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // 6. Chunky cartoon mossy Rock Maze Walls + colorful mushrooms
    for (const key of this.walls) {
      const [c, r] = key.split(',').map(Number);
      const x = ox + c * ts;
      const y = oy + r * ts;
      ctx.fillStyle = '#1e3a34';
      this._drawRoundRect(ctx, x + 2, y + 2, ts - 4, ts - 4, 8);
      ctx.fill();
      ctx.fillStyle = '#33594e';
      this._drawRoundRect(ctx, x + 4, y + 3, ts - 8, ts - 10, 6);
      ctx.fill();
      ctx.strokeStyle = '#0c1f1c';
      ctx.lineWidth = 2;
      this._drawRoundRect(ctx, x + 2, y + 2, ts - 4, ts - 4, 8);
      ctx.stroke();
    }
    for (const m of this.mushrooms) {
      const cx = ox + (m.c + 0.5) * ts;
      const cy = oy + (m.r + 0.52) * ts;
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(cx - 3.5, cy, 7, 7);
      ctx.fillStyle = m.color;
      ctx.strokeStyle = '#172533';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, 8.5, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx - 3, cy - 3.5, 1.8, 0, Math.PI * 2);
      ctx.arc(cx + 3, cy - 2.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 7. Animated golden dashed maze path
    ctx.save();
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.75)';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([8, 8]);
    ctx.lineDashOffset = -this.t * 26;
    ctx.beginPath();
    for (let i = 0; i < this.waypoints.length; i++) {
      const px = ox + this.waypoints[i].x * ts;
      const py = oy + this.waypoints[i].y * ts;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();

    // 8. Bottom Golden Goal Treasure Chest (col 4, row 18)
    {
      const gx = ox + 4 * ts;
      const gy = oy + 17.65 * ts;
      ctx.fillStyle = 'rgba(250, 204, 21, 0.45)';
      this._drawRoundRect(ctx, gx - 2, gy - 2, ts + 4, ts + 4, 10);
      ctx.fill();
      // Cartoon chest body
      ctx.fillStyle = '#b45309';
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 2.2;
      this._drawRoundRect(ctx, gx + 5, gy + 8, ts - 10, ts - 14, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(gx + 5, gy + ts * 0.44, ts - 10, 5);
      ctx.fillRect(gx + ts * 0.5 - 4, gy + ts * 0.36, 8, 10);
      ctx.strokeRect(gx + ts * 0.5 - 4, gy + ts * 0.36, 8, 10);
    }

    // 9. Real In-Game Cartoon Towers on Square Rounded Tiles (NO circles!)
    for (const tw of this.towers) {
      const x = ox + tw.c * ts;
      const y = oy + tw.r * ts;
      const cx = x + ts * 0.5;
      const cy = y + ts * 0.5;
      const scale = 1 + tw.pop * 0.18;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);

      // Crisp square rounded cartoon tower pedestal tile (exact gameplay tile look!)
      ctx.fillStyle = tw.empowered ? '#fef9c3' : '#f1f5f9';
      ctx.strokeStyle = '#0f2233';
      ctx.lineWidth = 2.2;
      this._drawRoundRect(ctx, -ts * 0.44, -ts * 0.44, ts * 0.88, ts * 0.88, 9);
      ctx.fill();
      ctx.stroke();

      if (this.renderer && typeof this.renderer._drawTowerSprite === 'function') {
        this.renderer._drawTowerSprite(ctx, tw.type, tw.level, 0, 1, ts * 0.94, tw.aim, tw.recoil, this.t * 2.2 + tw.id);
      }
      ctx.restore();
    }

    // 10. Real In-Game Cartoon Attackers marching along the maze!
    for (const u of this.attackers) {
      const ux = ox + u.x * ts;
      const uy = oy + u.y * ts;
      const bob = Math.sin(u.walkPhase) * 2.2;
      const wobble = Math.sin(u.walkPhase * 0.8) * 0.12;
      if (this.renderer && typeof this.renderer._drawAttackerBody === 'function') {
        ctx.save();
        this.renderer._drawAttackerBody(ctx, u, ux, uy + bob, ts * 0.96, wobble, u.angle);
        ctx.restore();
      }
    }

    // 11. Live Projectiles
    for (const p of this.projectiles) {
      const px = ox + p.x * ts;
      const py = oy + p.y * ts;
      ctx.fillStyle = p.color;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(px, py, p.type === 'rex' ? 6.5 : 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 12. Crackling Chain Lightning Arcs
    for (const ln of this.lightnings) {
      const alpha = 1 - ln.age / ln.dur;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = ln.color;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let k = 0; k < ln.points.length - 1; k++) {
        const ax = ox + ln.points[k].x * ts;
        const ay = oy + ln.points[k].y * ts;
        const bx = ox + ln.points[k + 1].x * ts;
        const by = oy + ln.points[k + 1].y * ts;
        const mx = (ax + bx) * 0.5 + (Math.random() - 0.5) * 14;
        const my = (ay + by) * 0.5 + (Math.random() - 0.5) * 14;
        ctx.moveTo(ax, ay);
        ctx.lineTo(mx, my);
        ctx.lineTo(bx, by);
      }
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.restore();
    }

    // 13. Expanding Tap & Splash Ripples
    for (const rp of this.ripples) {
      const prog = rp.age / rp.dur;
      ctx.save();
      ctx.globalAlpha = 1 - prog;
      ctx.strokeStyle = rp.color;
      ctx.lineWidth = 3 * (1 - prog * 0.5);
      ctx.beginPath();
      ctx.arc(ox + rp.x * ts, oy + rp.y * ts, prog * rp.maxR * ts, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 14. Sparkle Particles
    for (const pt of this.particles) {
      const alpha = 1 - pt.age / pt.dur;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(ox + pt.x * ts, oy + pt.y * ts, pt.size * ts, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 15. Cheeky Floating Popups
    for (const pop of this.popups) {
      const prog = pop.age / pop.dur;
      const px = ox + pop.x * ts;
      const py = oy + (pop.y - prog * 0.9) * ts;
      ctx.save();
      ctx.globalAlpha = 1 - prog;
      ctx.font = '900 13px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3.5;
      ctx.strokeText(pop.text, px, py);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, px, py);
      ctx.restore();
    }

    // Subtle soft radial vignette so the center UI buttons read crisply over the vibrant live map!
    const vig = ctx.createRadialGradient(this.w * 0.5, this.h * 0.48, this.w * 0.25, this.w * 0.5, this.h * 0.5, this.h * 0.65);
    vig.addColorStop(0, 'rgba(7, 26, 28, 0.24)');
    vig.addColorStop(1, 'rgba(6, 22, 26, 0.52)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, this.w, this.h);

    ctx.restore();
  }
}

class MazeWarsApp {
  constructor() {
    this.sim = new GameSimulation();
    this.ai = new AIController(1);
    this.sound = new SoundEngine();
    this.assets = new AssetManager();
    this.assets.preloadAll();

    this.uiState = {
      viewingEnemy: false,
      selectedBuildType: 'coral',
      selectedTowerId: null,
      hoverTile: null,
      hoverPreview: null,
      invalidFlash: null,
    };

    this.toastTimeout = null;
    this.accumulator = 0;
    this.lastTime = 0;
    this.hudDirty = true;
    this.infoTab = 'towers';
    this.infoPreviewLevels = {};
    this.lastDockIconLevel = {};
    this.pausedByInfo = false;
    this.pausedByLevelIntro = false;
    this.introPreviewLevelIndex = null;
    this.introBackTarget = null;
    this.infoClosedAt = 0;
    this.viewToggledAt = 0;

    // Online Multiplayer, Matchmaking & Unified Ranking state
    this.online = new MazeOnlineClient();
    this.pvpChannel = null;
    this.queuePollTimer = null;
    this.queueStartedAt = 0;
    this.queueActive = false;
    this.friendWaitMatchId = null;
    this.friendPollTimer = null;
    this.friendRoomCode = '';
    this.pvpSyncAccum = 0;
    this.pvpResultReported = false;
    this.pendingRankedAiOpp = null;
    this.lbTab = 'overall';
    this.tutorialActive = false;
    this.tutorialSimRunning = false;
    this.tutorialState = null;
    this.readyRoomMatch = null;
    this.readyRoomSlot = 1;
    this.readyRoomMyReady = false;
    this.readyRoomAiConfig = null;
    this.friendGuestLastStatus = '';
    this.matchCountdownTimers = [];
    this.joiningFriendRoom = false;
    this.mpOpenedAt = 0;
    this.mpCurrentView = 'idle';
    this.lastCompMatch = null;
    this.rematchRequested = false;
    this.rematchOppRequested = false;
    this.rematchPollTimer = null;

    this.sim.onLocalCommand = (cmd) => {
      if (this.pvpChannel && this.sim.isHumanPvp()) {
        this.pvpChannel.sendCommand(cmd);
      }
    };

    this._cacheDom();
    this.renderer = new GameRenderer(this.el.canvas, this.el.miniCanvas, this.assets);
    this.victoryFx = new VictoryFxController(this.el.victoryFxCanvas);
    this.titleHero = new TitleHeroAnimator(this.el.titleHeroCanvas, this.renderer);
    this.input = new InputController({
      canvas: this.el.canvas,
      renderer: this.renderer,
      sim: this.sim,
      uiState: this.uiState,
      sound: this.sound,
      callbacks: {
        onSelectionChange: () => this.syncSelectionUI(),
        onHudDirty: () => {
          this.hudDirty = true;
        },
        onToast: (msg, kind) => this.showToast(msg, kind),
        selectBuild: (type) => this.toggleBuildTool(type),
        toggleEnemyView: () => this.toggleEnemyView(),
        upgradeSelected: () => this.upgradeSelectedTower(),
        sellSelected: () => this.sellSelectedTower(),
        openAttackerUpgrades: () => this.openInfoGuide('attackers'),
        canPlaceTile: (col, row) => this._tutorialCanPlaceTile(col, row),
        onTowerPlaced: (col, row, towerType) => this._tutorialOnTowerPlaced(col, row, towerType),
        canSendUnit: (unitType) => this._tutorialCanSendUnit(unitType),
        onAttackerSent: (unitType) => this._tutorialOnAttackerSent(unitType),
      },
    });

    this._bindDomEvents();
    this._buildLevelPicker();
    this._populateDockIcons();
    this._buildPowerUpStaticUI();
    const syncSize = () => {
      this.input.resetPointerState();
      this.renderer.resize();
      if (this.tutorialActive) {
        this._positionTutorialSpotlight();
      }
    };
    syncSize();
    window.addEventListener('resize', syncSize);
    window.addEventListener('orientationchange', () => {
      syncSize();
      setTimeout(syncSize, 150);
      setTimeout(syncSize, 400);
    });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', syncSize);
    }
    if (typeof ResizeObserver !== 'undefined' && this.el.canvas.parentElement) {
      new ResizeObserver(() => this.renderer.resize()).observe(this.el.canvas.parentElement);
    }

    this.syncUnlockVisibility();
    this.syncSelectionUI();
    this.syncHud(true);

    this._splashTimers = [];
    this._splashActive = false;
    this._stampAudio = null;
    const testMapParam = (() => {
      try {
        const p = new URLSearchParams(window.location.search).get('testMap');
        const n = Number(p);
        return Number.isInteger(n) && n >= 1 && n <= TOTAL_LEVELS ? n : null;
      } catch {
        return null;
      }
    })();
    const initialInviteRoom = this._peekInviteRoomParam();
    if (testMapParam) {
      this.startNewCampaign(testMapParam - 1);
      this.showToast(`🧪 Playtesting Custom World ${testMapParam} — Tap Back to return to Editor!`, 'info', 4200);
    } else {
      this.finishSplash();
    }
    this._initAutoUpdateCheck();

    this.online.onChange = () => this.renderProfileSummary();
    this.renderProfileSummary();
    this.online.init().then(() => {
      this.renderProfileSummary();
      this._checkInviteRoomParam(initialInviteRoom);
    });
    if (!testMapParam) {
      loadPublishedMapsFromCloud({ applyToLiveMaps: true }).then((res) => {
        if (res?.changed) {
          this._buildLevelPicker();
          if (this.sim.phase === PHASE.TITLE) {
            this.sim.loadLevel(this.sim.levelIndex, true);
          }
        }
      });
    }

    window.__SWISHFISH_MAZE_WARS__ = this;

    this.lastTime = performance.now();
    requestAnimationFrame((t) => this._frame(t));
  }

  _cacheDom() {
    const q = (id) => document.getElementById(id);
    this.el = {
      canvas: q('gameCanvas'),
      miniCanvas: q('miniCanvas'),
      humanLivesPill: q('humanLivesPill'),
      humanLivesVal: q('humanLivesVal'),
      aiLivesPill: q('aiLivesPill'),
      aiLivesVal: q('aiLivesVal'),
      levelPill: q('levelPill'),
      goldBox: q('goldBox'),
      goldVal: q('goldVal'),
      incomeBox: q('incomeBox'),
      incomeRingFg: q('incomeRingFg'),
      incomeVal: q('incomeVal'),
      incomeSecVal: q('incomeSecVal'),
      viewToggleBtn: q('viewToggleBtn'),
      viewToggleText: q('viewToggleText'),
      hudFreezeBtn: q('hudFreezeBtn'),
      hudFreezeCdFill: q('hudFreezeCdFill'),
      hudFreezeIcon: q('hudFreezeIcon'),
      hudFreezeLabel: q('hudFreezeLabel'),
      hudItemsBtn: q('hudItemsBtn'),
      hudItemsIcon: q('hudItemsIcon'),
      hudItemsEmoji: q('hudItemsEmoji'),
      hudItemsLabel: q('hudItemsLabel'),
      hudItemsCount: q('hudItemsCount'),
      hudActiveBuffs: q('hudActiveBuffs'),
      enemyBannerBtn: q('enemyBannerBtn'),
      toastBanner: q('toastBanner'),
      towerContextBar: q('towerContextBar'),
      tbName: q('tbName'),
      tbLevel: q('tbLevel'),
      tbStats: q('tbStats'),
      tbUpgradeBtn: q('tbUpgradeBtn'),
      tbUpgradeLabel: q('tbUpgradeLabel'),
      tbUpgradeCost: q('tbUpgradeCost'),
      tbSellBtn: q('tbSellBtn'),
      tbSellRefund: q('tbSellRefund'),
      tbCloseBtn: q('tbCloseBtn'),
      btnMute: q('btnMute'),
      btnPause: q('btnPause'),
      attackerStatsBtn: q('attackerStatsBtn'),
      attackerUpgradeDot: q('attackerUpgradeDot'),
      towerStatsBtn: q('towerStatsBtn'),
      towerUpgradeDot: q('towerUpgradeDot'),
      sendBtnGroup: q('sendBtnGroup'),
      buildBtnGroup: q('buildBtnGroup'),
      incBadges: {
        fry: q('incFryBadge'),
        brute: q('incBruteBadge'),
        rider: q('incRiderBadge'),
        drake: q('incDrakeBadge'),
        boss: q('incBossBadge'),
      },
      unitLvTags: {
        fry: q('lvFryTag'),
        brute: q('lvBruteTag'),
        rider: q('lvRiderTag'),
        drake: q('lvDrakeTag'),
        boss: q('lvBossTag'),
      },
      unitCostVals: {
        fry: q('costFryVal'),
        brute: q('costBruteVal'),
        rider: q('costRiderVal'),
        drake: q('costDrakeVal'),
        boss: q('costBossVal'),
      },
      towerLvTags: {
        coral: q('lvCoralTag'),
        storm: q('lvStormTag'),
        rex: q('lvRexTag'),
        prism: q('lvPrismTag'),
      },
      towerCostVals: {
        coral: q('costCoralVal'),
        storm: q('costStormVal'),
        rex: q('costRexVal'),
        prism: q('costPrismVal'),
      },
      sendButtons: {
        fry: q('sendFryBtn'),
        brute: q('sendBruteBtn'),
        rider: q('sendRiderBtn'),
        drake: q('sendDrakeBtn'),
        boss: q('sendBossBtn'),
      },
      buildButtons: {
        coral: q('buildCoralBtn'),
        storm: q('buildStormBtn'),
        rex: q('buildRexBtn'),
        prism: q('buildPrismBtn'),
      },
      splashOverlay: q('splashOverlay'),
      splashStamp: q('splashStamp'),
      titleOverlay: q('titleOverlay'),
      titleHeroCanvas: q('titleHeroCanvas'),
      mazeLogoEmblem: q('mazeLogoEmblem'),
      titleProfileCard: q('titleProfileCard'),
      titleTierCrest: q('titleTierCrest'),
      titleTierIco: q('titleTierIco'),
      titleTierName: q('titleTierName'),
      titleUsername: q('titleUsername'),
      titleVerifiedDot: q('titleVerifiedDot'),
      titleRankSub: q('titleRankSub'),
      titleMmrMedal: q('titleMmrMedal'),
      titleMmrVal: q('titleMmrVal'),
      titleProgressLeft: q('titleProgressLeft'),
      titleProgressRight: q('titleProgressRight'),
      titleProgressFill: q('titleProgressFill'),
      titlePvpStat: q('titlePvpStat'),
      titleRankedStat: q('titleRankedStat'),
      titleCampStat: q('titleCampStat'),
      titleUnlocksStrip: q('titleUnlocksStrip'),
      mwVersionTag: q('mwVersionTag'),
      openAccountBtn: q('openAccountBtn'),
      startCampaignBtn: q('startCampaignBtn'),
      openMpBtn: q('openMpBtn'),
      openLevelsBtn: q('openLevelsBtn'),
      openLeaderboardBtn: q('openLeaderboardBtn'),
      openGuideFromTitleBtn: q('openGuideFromTitleBtn'),
      openRulesBtn: q('openRulesBtn'),
      levelsOverlay: q('levelsOverlay'),
      closeLevelsBtn: q('closeLevelsBtn'),
      closeLevelsDoneBtn: q('closeLevelsDoneBtn'),
      rulesOverlay: q('rulesOverlay'),
      closeRulesBtn: q('closeRulesBtn'),
      closeRulesDoneBtn: q('closeRulesDoneBtn'),
      mmrInfoOverlay: q('mmrInfoOverlay'),
      closeMmrInfoBtn: q('closeMmrInfoBtn'),
      closeMmrInfoDoneBtn: q('closeMmrInfoDoneBtn'),
      mmrToLeaderboardBtn: q('mmrToLeaderboardBtn'),
      mmrModalCrestIco: q('mmrModalCrestIco'),
      mmrModalScoreLine: q('mmrModalScoreLine'),
      mmrModalNextLine: q('mmrModalNextLine'),
      mmrLeagueGrid: q('mmrLeagueGrid'),
      levelPickerGrid: q('levelPickerGrid'),
      pvpConnBanner: q('pvpConnBanner'),
      mpOverlay: q('mpOverlay'),
      closeMpBtn: q('closeMpBtn'),
      mpMyMmrPill: q('mpMyMmrPill'),
      mpArsenalTags: q('mpArsenalTags'),
      mpIdleView: q('mpIdleView'),
      mpSearchView: q('mpSearchView'),
      mpRoomWaitView: q('mpRoomWaitView'),
      mpJoiningView: q('mpJoiningView'),
      mpJoiningTitle: q('mpJoiningTitle'),
      mpJoiningSub: q('mpJoiningSub'),
      mpReadyView: q('mpReadyView'),
      mpQueueLivePill: q('mpQueueLivePill'),
      findRankedBtn: q('findRankedBtn'),
      createFriendRoomBtn: q('createFriendRoomBtn'),
      friendCodeInput: q('friendCodeInput'),
      joinFriendRoomBtn: q('joinFriendRoomBtn'),
      mpFriendMsg: q('mpFriendMsg'),
      mpAiPreviewTag: q('mpAiPreviewTag'),
      mpAiDesc: q('mpAiDesc'),
      fightRankedAiBtn: q('fightRankedAiBtn'),
      mpSearchStatus: q('mpSearchStatus'),
      mpSearchMeta: q('mpSearchMeta'),
      searchFightAiBtn: q('searchFightAiBtn'),
      cancelSearchBtn: q('cancelSearchBtn'),
      friendRoomCodeDisplay: q('friendRoomCodeDisplay'),
      friendRoomWorldNote: q('friendRoomWorldNote'),
      friendGuestStatusBox: q('friendGuestStatusBox'),
      friendGuestStatusIco: q('friendGuestStatusIco'),
      friendGuestStatusTitle: q('friendGuestStatusTitle'),
      friendGuestStatusSub: q('friendGuestStatusSub'),
      friendGuestProgTrack: q('friendGuestProgTrack'),
      friendGuestProgFill: q('friendGuestProgFill'),
      copyFriendInviteBtn: q('copyFriendInviteBtn'),
      cancelFriendRoomBtn: q('cancelFriendRoomBtn'),
      readyRoomScroll: q('readyRoomScroll'),
      readyRoomCodeTag: q('readyRoomCodeTag'),
      readyWorldTitle: q('readyWorldTitle'),
      readyP1Card: q('readyP1Card'),
      readyP1SlotLbl: q('readyP1SlotLbl'),
      readyP1Name: q('readyP1Name'),
      readyP1Mmr: q('readyP1Mmr'),
      readyP1Status: q('readyP1Status'),
      readyP2Card: q('readyP2Card'),
      readyP2SlotLbl: q('readyP2SlotLbl'),
      readyP2Name: q('readyP2Name'),
      readyP2Mmr: q('readyP2Mmr'),
      readyP2Status: q('readyP2Status'),
      readyH2hPill: q('readyH2hPill'),
      readyH2hLbl: q('readyH2hLbl'),
      readyH2hScore: q('readyH2hScore'),
      readySelectedItemTag: q('readySelectedItemTag'),
      readyLootCoreGrid: q('readyLootCoreGrid'),
      readyLootPowerGrid: q('readyLootPowerGrid'),
      readyStatusHint: q('readyStatusHint'),
      readyToggleBtn: q('readyToggleBtn'),
      leaveReadyRoomBtn: q('leaveReadyRoomBtn'),
      matchCountdownOverlay: q('matchCountdownOverlay'),
      matchCountdownKicker: q('matchCountdownKicker'),
      matchCountdownNum: q('matchCountdownNum'),
      matchCountdownSub: q('matchCountdownSub'),
      leaderboardOverlay: q('leaderboardOverlay'),
      closeLeaderboardBtn: q('closeLeaderboardBtn'),
      closeLeaderboardDoneBtn: q('closeLeaderboardDoneBtn'),
      lbMyTier: q('lbMyTier'),
      lbMyName: q('lbMyName'),
      lbMyRank: q('lbMyRank'),
      lbMyMmr: q('lbMyMmr'),
      lbMyPvpRec: q('lbMyPvpRec'),
      lbMyRankedRec: q('lbMyRankedRec'),
      lbMyCampScore: q('lbMyCampScore'),
      lbTabOverall: q('lbTabOverall'),
      lbTabPvp: q('lbTabPvp'),
      lbTabCampaign: q('lbTabCampaign'),
      lbTabRivals: q('lbTabRivals'),
      lbListBody: q('lbListBody'),
      accountOverlay: q('accountOverlay'),
      closeAccountBtn: q('closeAccountBtn'),
      acctCurrentStatus: q('acctCurrentStatus'),
      acctUsernameInput: q('acctUsernameInput'),
      acctPinInput: q('acctPinInput'),
      acctFormMsg: q('acctFormMsg'),
      acctSubmitBtn: q('acctSubmitBtn'),
      acctSwitchBtn: q('acctSwitchBtn'),
      infoOverlay: q('infoOverlay'),
      infoTitle: q('infoTitle'),
      infoGoldPill: q('infoGoldPill'),
      infoGoldVal: q('infoGoldVal'),
      infoSubLabel: q('infoSubLabel'),
      tabTowersBtn: q('tabTowersBtn'),
      tabAttackersBtn: q('tabAttackersBtn'),
      infoListBody: q('infoListBody'),
      closeInfoBtn: q('closeInfoBtn'),
      closeInfoDoneBtn: q('closeInfoDoneBtn'),
      levelIntroOverlay: q('levelIntroOverlay'),
      introWorldIcon: q('introWorldIcon'),
      introWorldKicker: q('introWorldKicker'),
      introWorldTitle: q('introWorldTitle'),
      introBestBanner: q('introBestBanner'),
      introBestScoreLine: q('introBestScoreLine'),
      introBestSubLine: q('introBestSubLine'),
      introLivesVal: q('introLivesVal'),
      introGoldVal: q('introGoldVal'),
      introOppLabel: q('introOppLabel'),
      introOppVal: q('introOppVal'),
      introFeaturesList: q('introFeaturesList'),
      introLoadoutLbl: q('introLoadoutLbl'),
      introLoadoutList: q('introLoadoutList'),
      backFromLevelIntroBtn: q('backFromLevelIntroBtn'),
      startLevelIntroBtn: q('startLevelIntroBtn'),
      pauseOverlay: q('pauseOverlay'),
      pauseTitle: q('pauseTitle'),
      pauseMapSummary: q('pauseMapSummary'),
      resumeBtn: q('resumeBtn'),
      restartCampaignFromPauseBtn: q('restartCampaignFromPauseBtn'),
      quitToTitleBtn: q('quitToTitleBtn'),
      itemSatchelOverlay: q('itemSatchelOverlay'),
      itemSatchelList: q('itemSatchelList'),
      closeItemSatchelBtn: q('closeItemSatchelBtn'),
      resumeFromSatchelBtn: q('resumeFromSatchelBtn'),
      rulesPowerupsList: q('rulesPowerupsList'),
      replayTutorialBtn: q('replayTutorialBtn'),
      tutorialOverlay: q('tutorialOverlay'),
      tutSpotlight: q('tutSpotlight'),
      tutInvitePill: q('tutInvitePill'),
      tutCard: q('tutCard'),
      tutStepBadge: q('tutStepBadge'),
      tutDots: q('tutDots'),
      tutSkipBtn: q('tutSkipBtn'),
      tutTitle: q('tutTitle'),
      tutBody: q('tutBody'),
      tutProgressPill: q('tutProgressPill'),
      tutActionsRow: q('tutActionsRow'),
      tutActionBtn: q('tutActionBtn'),
      levelClearOverlay: q('levelClearOverlay'),
      levelClearCard: q('levelClearCard'),
      victoryFxCanvas: q('victoryFxCanvas'),
      clearTitle: q('clearTitle'),
      clearMedalShowcase: q('clearMedalShowcase'),
      clearMedalIcon: q('clearMedalIcon'),
      clearMedalTierName: q('clearMedalTierName'),
      clearMedalScoreTag: q('clearMedalScoreTag'),
      clearMedalBreakdown: q('clearMedalBreakdown'),
      clearMedalMmrPill: q('clearMedalMmrPill'),
      clearRankBadge: q('clearRankBadge'),
      clearFlawlessBadge: q('clearFlawlessBadge'),
      clearLivesTile: q('clearLivesTile'),
      clearLivesVal: q('clearLivesVal'),
      clearGoldTile: q('clearGoldTile'),
      clearStartGoldVal: q('clearStartGoldVal'),
      clearKillsVal: q('clearKillsVal'),
      lootHeading: q('lootHeading'),
      lootCardsGrid: q('lootCardsGrid'),
      lootPowerHeading: q('lootPowerHeading'),
      lootPowerGrid: q('lootPowerGrid'),
      lootClaimedBanner: q('lootClaimedBanner'),
      nextLevelKicker: q('nextLevelKicker'),
      nextLevelName: q('nextLevelName'),
      nextLevelTag: q('nextLevelTag'),
      nextLevelBtn: q('nextLevelBtn'),
      pvpResultOverlay: q('pvpResultOverlay'),
      pvpResultBadge: q('pvpResultBadge'),
      pvpResultTitle: q('pvpResultTitle'),
      pvpResultSub: q('pvpResultSub'),
      pvpEloDelta: q('pvpEloDelta'),
      pvpNewTierBadge: q('pvpNewTierBadge'),
      pvpNewMmrVal: q('pvpNewMmrVal'),
      pvpH2hBanner: q('pvpH2hBanner'),
      pvpH2hOpp: q('pvpH2hOpp'),
      pvpH2hScoreBox: q('pvpH2hScoreBox'),
      pvpH2hScore: q('pvpH2hScore'),
      pvpH2hLeadTag: q('pvpH2hLeadTag'),
      pvpTimeVal: q('pvpTimeVal'),
      pvpRecordVal: q('pvpRecordVal'),
      pvpRankedRecVal: q('pvpRankedRecVal'),
      pvpRematchStatus: q('pvpRematchStatus'),
      pvpRematchBtn: q('pvpRematchBtn'),
      pvpPlayAgainBtn: q('pvpPlayAgainBtn'),
      pvpViewRankingsBtn: q('pvpViewRankingsBtn'),
      pvpBackTitleBtn: q('pvpBackTitleBtn'),
      victoryOverlay: q('victoryOverlay'),
      winMedalShowcase: q('winMedalShowcase'),
      winMedalIcon: q('winMedalIcon'),
      winMedalTierName: q('winMedalTierName'),
      winMedalScoreTag: q('winMedalScoreTag'),
      winMedalBreakdown: q('winMedalBreakdown'),
      winMedalMmrPill: q('winMedalMmrPill'),
      campaignWinRankBadge: q('campaignWinRankBadge'),
      winLivesVal: q('winLivesVal'),
      winKillsVal: q('winKillsVal'),
      winSentVal: q('winSentVal'),
      playAgainWinBtn: q('playAgainWinBtn'),
      winViewRankingsBtn: q('winViewRankingsBtn'),
      defeatOverlay: q('defeatOverlay'),
      defeatSummary: q('defeatSummary'),
      defeatLevelVal: q('defeatLevelVal'),
      defeatKillsVal: q('defeatKillsVal'),
      defeatSentVal: q('defeatSentVal'),
      retryCampaignBtn: q('retryCampaignBtn'),
      backTitleDefeatBtn: q('backTitleDefeatBtn'),
    };
  }

  _buildPowerUpStaticUI() {
    if (this.el.hudFreezeIcon) {
      this.el.hudFreezeIcon.src = this.renderer.renderPowerIconDataUrl('freeze');
    }

    // Populate Rules Modal Power-Ups & Single-Use Items visual guide with actual cartoon icons!
    if (this.el.rulesPowerupsList) {
      const ruleItems = [
        POWERUPS.freeze,
        POWERUPS.turbo_clock,
        POWERUPS.double_spawn,
        POWERUPS.nuke,
        POWERUPS.overclock,
      ];
      const rows = ruleItems.map((p) => {
        const iconUrl = this.renderer.renderPowerIconDataUrl(p.id);
        return `
          <div class="mw-rules-power-card">
            <img class="mw-rules-power-ico" src="${iconUrl}" alt="" aria-hidden="true" />
            <div class="mw-rules-power-body">
              <div class="mw-rules-power-title-row">
                <strong>${p.name}</strong>
                <span class="mw-rules-power-badge" style="background:${p.accent}">${p.badge}</span>
              </div>
              <p>${p.rulesDesc}</p>
            </div>
          </div>
        `;
      });
      const flawlessIcon = this.renderer.renderPowerIconDataUrl('flawless');
      rows.push(`
        <div class="mw-rules-power-card">
          <img class="mw-rules-power-ico" src="${flawlessIcon}" alt="" aria-hidden="true" />
          <div class="mw-rules-power-body">
            <div class="mw-rules-power-title-row">
              <strong>Flawless Clear Bonus</strong>
              <span class="mw-rules-power-badge" style="background:#16a34a">+${FLAWLESS_CLEAR_GOLD} GOLD</span>
            </div>
            <p>Clear any Campaign world with <b>0 lives lost</b> to automatically start the next round with <b>+${FLAWLESS_CLEAR_GOLD} bonus coins</b> (stacks with Victory Loot!).</p>
          </div>
        </div>
      `);
      this.el.rulesPowerupsList.innerHTML = rows.join('');
    }

    this._renderMpItemPicker();
  }

  _renderMpItemPicker() {
    const coreGrid = this.el.readyLootCoreGrid;
    const powerGrid = this.el.readyLootPowerGrid;
    const unlocks = this.online.getUnlockedAssets();
    const choices = generateMultiplayerLootChoices(unlocks);
    const selectedId = this.online.getSelectedMpItem();
    const selectedMeta = getMultiplayerLootMeta(selectedId);

    if (this.el.readySelectedItemTag) {
      this.el.readySelectedItemTag.textContent = selectedMeta?.shortName || 'Turbo Cash';
    }
    if (!coreGrid || !powerGrid) return;

    coreGrid.innerHTML = '';
    powerGrid.innerHTML = '';

    const scrollContainer = this.el.readyRoomScroll;
    let lastScrollDragAt = 0;

    const applySelectionVisuals = (activeId) => {
      const allCards = this.el.mpReadyView
        ? this.el.mpReadyView.querySelectorAll('.mw-loot-card')
        : [];
      allCards.forEach((el) => {
        el.classList.remove('mw-loot-picked', 'mw-loot-dimmed');
        const oldStamp = el.querySelector('.mw-loot-stamp');
        if (oldStamp) oldStamp.remove();
        if (el.dataset.mpItem === activeId) {
          el.classList.add('mw-loot-picked');
          const stamp = document.createElement('span');
          stamp.className = 'mw-loot-stamp';
          stamp.textContent = '✓ SELECTED';
          el.appendChild(stamp);
        } else if (!el.classList.contains('mw-loot-locked')) {
          el.classList.add('mw-loot-dimmed');
        }
      });
    };

    const renderMpLootCard = (choice, targetGrid) => {
      const isLocked = Boolean(choice.locked);
      const isPicked = !isLocked && choice.id === selectedId;

      const card = document.createElement('button');
      card.type = 'button';
      card.className = `mw-loot-card${isLocked ? ' mw-loot-locked' : isPicked ? ' mw-loot-picked' : ' mw-loot-dimmed'}`;
      card.dataset.mpItem = choice.id;
      card.disabled = isLocked;
      if (!isLocked) {
        card.style.background = `linear-gradient(180deg, ${choice.bgGrad[0]} 0%, ${choice.bgGrad[1]} 100%)`;
      }

      const footerPillHtml = isLocked
        ? `<span class="mw-loot-lock-pill">${choice.lockLabel || '🔒 Locked'}</span>`
        : '';
      const lockArtOverlay = isLocked
        ? `<span class="mw-loot-lock-overlay" aria-hidden="true">🔒</span>`
        : '';
      const stampHtml = isPicked ? `<span class="mw-loot-stamp">✓ SELECTED</span>` : '';

      card.innerHTML = `
        <span class="mw-loot-badge" style="background:${isLocked ? '#64748b' : choice.accent}">${choice.badge}</span>
        <span class="mw-loot-art-wrap">
          <canvas class="mw-loot-art" width="128" height="128"></canvas>
          ${lockArtOverlay}
        </span>
        <span class="mw-loot-title">${choice.title}</span>
        <span class="mw-loot-sub">${choice.subtitle}</span>
        ${footerPillHtml}
        ${stampHtml}
      `;
      targetGrid.appendChild(card);
      this.renderer.renderLootArt(card.querySelector('canvas'), choice.art);

      if (isLocked) return;

      let startX = 0;
      let startY = 0;
      let startScrollTop = 0;
      let didDrag = false;

      card.addEventListener(
        'touchstart',
        (e) => {
          const t = e.touches && e.touches[0];
          if (!t) return;
          startX = t.clientX;
          startY = t.clientY;
          startScrollTop = scrollContainer ? scrollContainer.scrollTop : 0;
          didDrag = false;
        },
        { passive: true }
      );

      card.addEventListener(
        'touchmove',
        (e) => {
          const t = e.touches && e.touches[0];
          if (!t) return;
          const dx = Math.abs(t.clientX - startX);
          const dy = Math.abs(t.clientY - startY);
          const curScroll = scrollContainer ? scrollContainer.scrollTop : 0;
          if (dx > 8 || dy > 8 || Math.abs(curScroll - startScrollTop) > 2) {
            didDrag = true;
          }
        },
        { passive: true }
      );

      card.addEventListener(
        'touchend',
        () => {
          const curScroll = scrollContainer ? scrollContainer.scrollTop : 0;
          if (didDrag || Math.abs(curScroll - startScrollTop) > 2) {
            didDrag = true;
            lastScrollDragAt = performance.now();
          }
        },
        { passive: true }
      );

      card.addEventListener(
        'touchcancel',
        () => {
          didDrag = true;
          lastScrollDragAt = performance.now();
        },
        { passive: true }
      );

      card.addEventListener('click', (e) => {
        if (didDrag || performance.now() - lastScrollDragAt < 350) {
          didDrag = false;
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        this.sound.unlock();
        const savedId = this.online.setSelectedMpItem(choice.id);
        this.sound.playLootClaim();
        if (this.el.readySelectedItemTag) {
          const meta = getMultiplayerLootMeta(savedId);
          this.el.readySelectedItemTag.textContent = meta?.shortName || choice.title;
        }
        applySelectionVisuals(savedId);
        if (this.readyRoomMatch?.id) {
          this.online.setFriendReady(this.readyRoomMatch.id, this.readyRoomMyReady, savedId).catch(() => {});
        }
      });
    };

    choices.filter((c) => c.group !== 'power').forEach((c) => renderMpLootCard(c, coreGrid));
    choices.filter((c) => c.group === 'power').forEach((c) => renderMpLootCard(c, powerGrid));
  }

  openItemSatchel() {
    if (this.sim.phase !== PHASE.PLAYING || this.sim.isCompetitiveMode()) return;
    if (!this.el.itemSatchelOverlay || !this.el.itemSatchelList) return;
    this.sound.unlock();
    this.input.resetPointerState();
    this.sim.paused = true;
    this.pausedBySatchel = true;

    const board = this.sim.boards[0];
    const inv = this.sim.campaignPerks.inventory || {};
    this.el.itemSatchelList.innerHTML = '';

    for (const pid of SINGLE_USE_POWERUP_IDS) {
      const p = POWERUPS[pid];
      const count = inv[pid] || 0;
      const isAlreadyActive =
        (pid === 'turbo_clock' && board.turboClockActive) ||
        (pid === 'double_spawn' && board.doubleSpawnActive);
      const canUse = count > 0 && !isAlreadyActive;
      const iconUrl = this.renderer.renderPowerIconDataUrl(pid);

      const row = document.createElement('div');
      row.className = `mw-satchel-row ${count > 0 ? 'mw-satchel-owned' : 'mw-satchel-empty'}`;
      row.innerHTML = `
        <img class="mw-satchel-ico" src="${iconUrl}" alt="" aria-hidden="true" />
        <div class="mw-satchel-body">
          <div class="mw-satchel-title-row">
            <strong>${p.name}</strong>
            <span class="mw-satchel-qty${count === 0 ? ' mw-satchel-qty-zero' : ''}">×${count}</span>
          </div>
          <span class="mw-satchel-desc">${p.shortDesc}</span>
        </div>
        <button class="mw-satchel-use-btn" type="button" ${canUse ? '' : 'disabled'}>
          ${isAlreadyActive ? 'ACTIVE' : count > 0 ? 'Use' : 'None'}
        </button>
      `;
      const useBtn = row.querySelector('.mw-satchel-use-btn');
      if (canUse && useBtn) {
        useBtn.addEventListener('click', () => {
          this.closeItemSatchel();
          this._activateSingleUsePowerUp(pid);
        });
      }
      this.el.itemSatchelList.appendChild(row);
    }

    this.el.itemSatchelOverlay.classList.remove('mw-hidden');
  }

  closeItemSatchel() {
    if (this.el.itemSatchelOverlay) {
      this.el.itemSatchelOverlay.classList.add('mw-hidden');
    }
    if (this.pausedBySatchel) {
      this.pausedBySatchel = false;
      if (this.sim.phase === PHASE.PLAYING && !this.pausedByLevelIntro) {
        this.sim.paused = false;
      }
    }
  }

  _activateSingleUsePowerUp(itemId) {
    if (this.sim.phase !== PHASE.PLAYING) return;
    this.sound.unlock();
    const res = this.sim.dispatchCommand(0, { type: CMD.USE_POWERUP, itemId });
    if (!res.ok) {
      this.sound.playInvalid();
      this.showToast(res.error || 'Cannot use item right now!', 'error');
      return;
    }
    this.hudDirty = true;
    this.syncHud(true);
    this._processEvents();
  }

  _buildLevelPicker() {
    if (this.el.mwVersionTag) {
      this.el.mwVersionTag.textContent = APP_BUILD;
    }
    this.el.levelPickerGrid.innerHTML = '';
    MAPS.forEach((m, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const best = this.online?.getLevelBestRecord ? this.online.getLevelBestRecord(m.level) : null;
      btn.className = `mw-world-card-btn${best?.cleared ? ' mw-world-cleared' : ''}`;
      btn.title = `Level ${m.level}: ${m.name}`;
      const ico = BIOME_ICONS[m.biome] || '🗺️';
      const scoreBadge = best?.cleared && best.medal
        ? `<span class="mw-world-score-pill mw-wm-${best.medal.id}">${best.medal.emoji} ${best.medal.name}</span>`
        : '';
      btn.innerHTML = `
        <span class="mw-world-num-badge">${ico}</span>
        <span class="mw-world-card-meta">
          <span class="mw-world-card-top">
            <span class="mw-world-card-lv">World ${m.level}</span>
            ${scoreBadge}
          </span>
          <span class="mw-world-card-name">${m.name}</span>
        </span>
      `;
      btn.addEventListener('click', () => {
        this.sound.unlock();
        if (this.el.levelsOverlay) this.el.levelsOverlay.classList.add('mw-hidden');
        this.openLevelPreview(idx);
      });
      this.el.levelPickerGrid.appendChild(btn);
    });
  }

  _populateDockIcons() {
    if (!this.renderer || typeof this.renderer.renderDockIconDataUrl !== 'function') return;
    const applyIcon = (btn, kind, id) => {
      if (!btn) return;
      const ico = btn.querySelector('.mw-unit-ico');
      if (!ico) return;
      const url = this.renderer.renderDockIconDataUrl(kind, id, 1);
      if (url) {
        ico.style.backgroundImage = `url("${url}")`;
        ico.classList.add('mw-sprite-ico');
      }
    };
    for (const [unitType, btn] of Object.entries(this.el.sendButtons)) {
      applyIcon(btn, 'attacker', unitType);
    }
    for (const [towerType, btn] of Object.entries(this.el.buildButtons)) {
      applyIcon(btn, 'tower', towerType);
    }
  }

  _bindDomEvents() {
    this.el.attackerStatsBtn.addEventListener('click', () => {
      if (this.tutorialActive) {
        this.showToast('👆 Follow the highlighted tutorial step (or tap Skip)!', 'info');
        return;
      }
      this.sound.unlock();
      this.openInfoGuide('attackers');
    });
    this.el.towerStatsBtn.addEventListener('click', () => {
      if (this.tutorialActive) {
        this.showToast('👆 Follow the highlighted tutorial step (or tap Skip)!', 'info');
        return;
      }
      this.sound.unlock();
      this.openInfoGuide('towers');
    });

    for (const [unitType, btn] of Object.entries(this.el.sendButtons)) {
      this.input.bindSendButton(btn, unitType);
    }

    for (const [towerType, btn] of Object.entries(this.el.buildButtons)) {
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.sound.unlock();
        this.toggleBuildTool(towerType);
      });
    }

    this.el.tbUpgradeBtn.addEventListener('click', () => {
      this.sound.unlock();
      this.upgradeSelectedTower();
    });
    this.el.tbSellBtn.addEventListener('click', () => {
      this.sound.unlock();
      this.sellSelectedTower();
    });
    this.el.tbCloseBtn.addEventListener('click', () => {
      this.uiState.selectedTowerId = null;
      this.syncSelectionUI();
    });

    const bindViewToggle = (el, onlyWhenEnemy = false) => {
      const handler = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (onlyWhenEnemy && !this.uiState.viewingEnemy) return;
        this.toggleEnemyView();
      };
      el.addEventListener('touchend', handler, { passive: false });
      el.addEventListener('click', handler);
    };
    bindViewToggle(this.el.viewToggleBtn, false);
    bindViewToggle(this.el.enemyBannerBtn, true);

    this.el.openGuideFromTitleBtn.addEventListener('click', () => {
      this.sound.unlock();
      this.openInfoGuide('towers');
    });
    this.el.tabTowersBtn.addEventListener('click', () => this.renderInfoTab('towers'));
    this.el.tabAttackersBtn.addEventListener('click', () => this.renderInfoTab('attackers'));

    const bindFastClose = (el) => {
      el.addEventListener(
        'touchend',
        (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.closeInfoGuide();
        },
        { passive: false }
      );
      el.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.closeInfoGuide();
      });
    };
    bindFastClose(this.el.closeInfoBtn);
    bindFastClose(this.el.closeInfoDoneBtn);

    // Also allow tapping the dark backdrop outside the card to close!
    this.el.infoOverlay.addEventListener(
      'touchend',
      (e) => {
        if (e.target === this.el.infoOverlay) {
          e.preventDefault();
          this.closeInfoGuide();
        }
      },
      { passive: false }
    );
    this.el.infoOverlay.addEventListener('click', (e) => {
      if (e.target === this.el.infoOverlay) {
        this.closeInfoGuide();
      }
    });

    this.el.btnMute.addEventListener('click', () => {
      const muted = this.sound.toggleMute();
      this.el.btnMute.classList.toggle('mw-is-muted', muted);
      const onIco = this.el.btnMute.querySelector('.mw-mute-on');
      const offIco = this.el.btnMute.querySelector('.mw-mute-off');
      if (onIco) onIco.classList.toggle('mw-hidden', muted);
      if (offIco) offIco.classList.toggle('mw-hidden', !muted);
    });
    this.el.btnPause.addEventListener('click', () => {
      if (this.tutorialActive) return;
      this.togglePause();
    });

    this.el.startCampaignBtn.addEventListener('click', () => {
      this.sound.unlock();
      this.requireAccountAndTutorialThen(() => this.startNewCampaign(0), {
        promptMessage:
          'Create a SwishFish Username + 4-digit PIN (or sign in with your Plane Game account) to start your Campaign & join the Global Leaderboard!',
        ctaLabel: '▶ Start Level 1!',
      });
    });
    this.el.resumeBtn.addEventListener('click', () => this.togglePause(false));
    this.el.restartCampaignFromPauseBtn.addEventListener('click', () => this.startNewCampaign(0));
    this.el.quitToTitleBtn.addEventListener('click', () => {
      if (this.sim.isCompetitiveMode() && this.sim.phase === PHASE.PLAYING) {
        this._forfeitActiveMatch();
      } else {
        this.showTitle();
      }
    });

    // Helper for instant iOS standalone close buttons + backdrop close
    const bindFastAction = (el, fn) => {
      if (!el) return;
      el.addEventListener(
        'touchend',
        (e) => {
          e.preventDefault();
          e.stopPropagation();
          fn();
        },
        { passive: false }
      );
      el.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        fn();
      });
    };

    // Title Screen -> Account, Ranking Card, Multiplayer Hub, Global Rankings, Rules
    this.el.openAccountBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.sound.unlock();
      this.pendingAfterAuth = null;
      this.openAccountModal();
    });
    if (this.el.splashOverlay) {
      this.el.splashOverlay.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.sound.unlock();
        this.finishSplash();
      });
    }
    if (this.el.titleOverlay) {
      this.el.titleOverlay.addEventListener('pointerdown', (e) => {
        if (e.target === this.el.titleHeroCanvas || e.target === this.el.titleOverlay) {
          this.sound.unlock();
          if (this.titleHero) {
            this.titleHero.handleTap(e.clientX, e.clientY, false);
          }
          this.sound.playSend();
        }
      });
    }
    if (this.el.mazeLogoEmblem) {
      const triggerLogoBoing = () => {
        this.sound.unlock();
        const el = this.el.mazeLogoEmblem;
        el.classList.remove('mw-logo-boing');
        void el.offsetWidth;
        el.classList.add('mw-logo-boing');
        const rect = el.getBoundingClientRect();
        if (this.titleHero) {
          this.titleHero.handleTap(rect.left + rect.width * 0.5, rect.top + rect.height * 0.5, true);
        }
        this.sound.playUpgrade();
      };
      this.el.mazeLogoEmblem.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        triggerLogoBoing();
      });
      this.el.mazeLogoEmblem.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          triggerLogoBoing();
        }
      });
    }
    if (this.el.titleMmrMedal) {
      this.el.titleMmrMedal.addEventListener('click', (e) => {
        e.stopPropagation();
        this.sound.unlock();
        this.openMmrInfo();
      });
    }
    if (this.el.titleProfileCard) {
      this.el.titleProfileCard.addEventListener('click', () => {
        this.sound.unlock();
        this.openMmrInfo();
      });
    }
    this.el.openMpBtn.addEventListener('click', () => {
      this.sound.unlock();
      this.requireAccountAndTutorialThen(() => this.openMultiplayerHub(), {
        promptMessage:
          'Create a SwishFish Username + 4-digit PIN (or sign in) to battle online in Ranked PvP, Friend Rooms & Ranked AI!',
        ctaLabel: '⚔️ Open Multiplayer!',
      });
    });
    if (this.el.openLevelsBtn && this.el.levelsOverlay) {
      this.el.openLevelsBtn.addEventListener('click', () => {
        this.sound.unlock();
        this._buildLevelPicker();
        this.el.levelsOverlay.classList.remove('mw-hidden');
      });
      const closeLevels = () => this.el.levelsOverlay.classList.add('mw-hidden');
      bindFastAction(this.el.closeLevelsBtn, closeLevels);
      bindFastAction(this.el.closeLevelsDoneBtn, closeLevels);
      this.el.levelsOverlay.addEventListener('click', (e) => {
        if (e.target === this.el.levelsOverlay) closeLevels();
      });
    }
    this.el.openLeaderboardBtn.addEventListener('click', () => {
      this.sound.unlock();
      this.openLeaderboard('overall');
    });
    this.el.openRulesBtn.addEventListener('click', () => {
      this.sound.unlock();
      this.el.rulesOverlay.classList.remove('mw-hidden');
    });
    const closeRules = () => this.el.rulesOverlay.classList.add('mw-hidden');
    bindFastAction(this.el.closeRulesBtn, closeRules);
    bindFastAction(this.el.closeRulesDoneBtn, closeRules);
    if (this.el.replayTutorialBtn) {
      bindFastAction(this.el.replayTutorialBtn, () => {
        this.sound.unlock();
        closeRules();
        this.startInteractiveTutorial({
          isReplay: true,
          ctaLabel: '🏠 Back to Title',
          onComplete: () => this.showTitle(),
        });
      });
    }
    if (this.el.tutSkipBtn) {
      bindFastAction(this.el.tutSkipBtn, () => {
        this.sound.unlock();
        this._finishTutorial(true);
      });
    }
    if (this.el.tutActionBtn) {
      bindFastAction(this.el.tutActionBtn, () => {
        this.sound.unlock();
        this._handleTutorialActionClick();
      });
    }
    this.el.rulesOverlay.addEventListener('click', (e) => {
      if (e.target === this.el.rulesOverlay) closeRules();
    });

    if (this.el.mmrInfoOverlay) {
      bindFastAction(this.el.closeMmrInfoBtn, () => this.closeMmrInfo());
      bindFastAction(this.el.closeMmrInfoDoneBtn, () => this.closeMmrInfo());
      bindFastAction(this.el.mmrToLeaderboardBtn, () => {
        this.closeMmrInfo();
        this.openLeaderboard('overall');
      });
      this.el.mmrInfoOverlay.addEventListener('click', (e) => {
        if (e.target === this.el.mmrInfoOverlay) this.closeMmrInfo();
      });
    }

    // HUD Power-Up Controls (Glacier Freeze + Pause-on-Open Item Satchel / 1-Tap PvP Item)
    if (this.el.hudFreezeBtn) {
      this.el.hudFreezeBtn.addEventListener('click', () => {
        if (this.sim.phase !== PHASE.PLAYING || this.sim.paused) return;
        this.sound.unlock();
        const res = this.sim.dispatchCommand(0, { type: CMD.USE_FREEZE });
        if (!res.ok) {
          this.sound.playInvalid();
          this.showToast(res.error || 'Freeze not ready!', 'error');
          return;
        }
        this.hudDirty = true;
        this.syncHud(true);
        this._processEvents();
      });
    }
    if (this.el.hudItemsBtn) {
      this.el.hudItemsBtn.addEventListener('click', () => {
        if (this.sim.phase !== PHASE.PLAYING) return;
        this.sound.unlock();
        if (this.sim.isCompetitiveMode()) {
          const item = this.sim.boards[0].matchItem;
          if (!item || item.used) {
            this.sound.playInvalid();
            this.showToast('Match power-up already used!', 'info');
            return;
          }
          this._activateSingleUsePowerUp(item.id);
        } else {
          if (this.sim.paused && !this.pausedBySatchel) return;
          this.openItemSatchel();
        }
      });
    }
    if (this.el.itemSatchelOverlay) {
      bindFastAction(this.el.closeItemSatchelBtn, () => this.closeItemSatchel());
      bindFastAction(this.el.resumeFromSatchelBtn, () => this.closeItemSatchel());
      this.el.itemSatchelOverlay.addEventListener('click', (e) => {
        if (e.target === this.el.itemSatchelOverlay) this.closeItemSatchel();
      });
    }

    // Multiplayer Hub controls (never let stray backdrop taps or post-tutorial ghost clicks cancel a Friend/Ready room!)
    bindFastAction(this.el.closeMpBtn, () => {
      if (this.mpCurrentView !== 'idle' || this.joiningFriendRoom) return;
      if (performance.now() - this.mpOpenedAt < 450) return;
      this.closeMultiplayerHub();
    });
    this.el.mpOverlay.addEventListener('click', (e) => {
      if (e.target !== this.el.mpOverlay) return;
      if (
        this.mpCurrentView !== 'idle' ||
        this.joiningFriendRoom ||
        this.friendWaitMatchId ||
        this.readyRoomMatch ||
        this.readyRoomAiConfig ||
        this.queueActive ||
        performance.now() - this.mpOpenedAt < 450
      ) {
        return;
      }
      this.closeMultiplayerHub();
    });
    this.el.findRankedBtn.addEventListener('click', () => {
      if (this.joiningFriendRoom || performance.now() - this.mpOpenedAt < 450) return;
      this.sound.unlock();
      this.startRankedQueue();
    });
    this.el.cancelSearchBtn.addEventListener('click', () => this.cancelRankedQueue());
    this.el.searchFightAiBtn.addEventListener('click', () => {
      this.sound.unlock();
      this.enterAiReadyRoom();
    });
    this.el.fightRankedAiBtn.addEventListener('click', () => {
      if (this.joiningFriendRoom || this.readyRoomMatch || this.readyRoomAiConfig || this.friendWaitMatchId) return;
      if (performance.now() - this.mpOpenedAt < 450) return;
      this.sound.unlock();
      this.enterAiReadyRoom();
    });
    this.el.createFriendRoomBtn.addEventListener('click', () => {
      this.sound.unlock();
      this.createFriendRoom();
    });
    this.el.joinFriendRoomBtn.addEventListener('click', () => {
      this.sound.unlock();
      this.joinFriendRoom(this.el.friendCodeInput.value);
    });
    this.el.friendCodeInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.joinFriendRoom(this.el.friendCodeInput.value);
      }
    });
    this.el.copyFriendInviteBtn.addEventListener('click', () => this.copyFriendInviteLink());
    this.el.cancelFriendRoomBtn.addEventListener('click', () => this.cancelFriendRoom());
    if (this.el.readyToggleBtn) {
      this.el.readyToggleBtn.addEventListener('click', () => {
        this.sound.unlock();
        this.toggleFriendReady();
      });
    }
    if (this.el.leaveReadyRoomBtn) {
      this.el.leaveReadyRoomBtn.addEventListener('click', () => {
        this.sound.unlock();
        this.leaveFriendReadyRoom();
      });
    }

    // Global Rankings Leaderboard controls
    bindFastAction(this.el.closeLeaderboardBtn, () => this.closeLeaderboard());
    bindFastAction(this.el.closeLeaderboardDoneBtn, () => this.closeLeaderboard());
    this.el.leaderboardOverlay.addEventListener('click', (e) => {
      if (e.target === this.el.leaderboardOverlay) this.closeLeaderboard();
    });
    this.el.lbTabOverall.addEventListener('click', () => this.loadLeaderboardTab('overall'));
    this.el.lbTabPvp.addEventListener('click', () => this.loadLeaderboardTab('pvp'));
    this.el.lbTabCampaign.addEventListener('click', () => this.loadLeaderboardTab('campaign'));
    if (this.el.lbTabRivals) {
      this.el.lbTabRivals.addEventListener('click', () => this.loadLeaderboardTab('rivals'));
    }

    // Shared SwishFish Account modal controls
    bindFastAction(this.el.closeAccountBtn, () => this.closeAccountModal());
    this.el.accountOverlay.addEventListener('click', (e) => {
      if (e.target === this.el.accountOverlay) this.closeAccountModal();
    });
    this.el.acctSubmitBtn.addEventListener('click', () => this.handleAccountSubmit());
    this.el.acctPinInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.handleAccountSubmit();
      }
    });
    this.el.acctSwitchBtn.addEventListener('click', () => this.handleAccountSwitch());

    // PvP / Ranked AI Result overlay controls
    if (this.el.pvpRematchBtn) {
      this.el.pvpRematchBtn.addEventListener('click', () => this.handleRematchClick());
    }
    this.el.pvpPlayAgainBtn.addEventListener('click', () => {
      this.sound.unlock();
      this._stopRematchPolling(true);
      this.showTitle();
      this.openMultiplayerHub();
    });
    this.el.pvpViewRankingsBtn.addEventListener('click', () => {
      this._stopRematchPolling(true);
      this.showTitle();
      this.openLeaderboard('rivals');
    });
    this.el.pvpBackTitleBtn.addEventListener('click', () => {
      this._stopRematchPolling(true);
      this.showTitle();
    });

    if (this.el.backFromLevelIntroBtn) {
      this.el.backFromLevelIntroBtn.addEventListener('click', () => this.backFromLevelIntro());
    }
    if (this.el.startLevelIntroBtn) {
      this.el.startLevelIntroBtn.addEventListener('click', () => this.closeLevelIntroAndStart());
    }

    this.el.nextLevelBtn.addEventListener('click', () => {
      if (this.el.nextLevelBtn.disabled) return;
      this.sound.unlock();

      // Lock in the player's currently selected Victory Loot reward right as they advance!
      if (!this.sim.claimedLootChoice) {
        const res = this.sim.claimLootChoice();
        if (!res.ok) {
          this.sound.playInvalid();
          this.showToast(res.error || 'Pick a Loot Reward first!', 'error');
          return;
        }
        const choice = res.choice;
        if (
          choice &&
          (choice.kind === 'unlock_tower' || choice.kind === 'unlock_attacker' || choice.kind === 'unlock_freeze')
        ) {
          this.online.savePermanentUnlocks({
            prism: this.sim.campaignPerks.unlockedTowers.prism,
            drake: this.sim.campaignPerks.unlockedAttackers.drake,
            freeze: this.sim.campaignPerks.freezeUnlocked,
          });
        }
      }

      this.victoryFx.clear();
      this.uiState.viewingEnemy = false;
      this.uiState.selectedTowerId = null;
      this.uiState.hoverTile = null;
      this.uiState.hoverPreview = null;
      this.sim.advanceToNextLevel();
      this.ai.reset(this.sim.levelIndex);
      this._hideAllOverlays();
      this.syncUnlockVisibility();
      this.syncSelectionUI();
      this.syncHud(true);
      this.openLevelIntro();
    });

    this.el.playAgainWinBtn.addEventListener('click', () => this.startNewCampaign(0));
    this.el.winViewRankingsBtn.addEventListener('click', () => {
      this.showTitle();
      this.openLeaderboard('overall');
    });
    this.el.retryCampaignBtn.addEventListener('click', () => this.startNewCampaign(0));
    this.el.backTitleDefeatBtn.addEventListener('click', () => this.showTitle());
  }

  openInfoGuide(tab = 'towers') {
    if (performance.now() - this.infoClosedAt < 350) return;
    this.input.resetPointerState();
    if (this.sim.phase === PHASE.PLAYING && !this.sim.paused && !this.sim.isHumanPvp()) {
      this.sim.paused = true;
      this.pausedByInfo = true;
    } else if (this.el.infoOverlay.classList.contains('mw-hidden')) {
      this.pausedByInfo = false;
    }
    this.el.closeInfoDoneBtn.textContent = this.sim.phase === PHASE.PLAYING ? '▶ Back to Battle' : '← Back to Title';
    this.renderInfoTab(tab, false);
    this.el.infoOverlay.classList.remove('mw-hidden');
  }

  closeInfoGuide() {
    if (this.el.infoOverlay.classList.contains('mw-hidden')) return;
    this.infoClosedAt = performance.now();
    this.el.infoOverlay.classList.add('mw-hidden');
    if (this.pausedByInfo && !this.pausedByLevelIntro && this.sim.phase === PHASE.PLAYING) {
      this.sim.paused = false;
    }
    this.pausedByInfo = false;
  }

  upgradeIndividualAttacker(unitType) {
    if (this.sim.phase !== PHASE.PLAYING) return;
    const res = this.sim.dispatchCommand(0, { type: CMD.UPGRADE_UNIT_TYPE, unitType });
    if (!res.ok) {
      this.sound.playInvalid();
      this.showToast(res.error || 'Cannot Upgrade!', 'error');
      return;
    }
    this.infoPreviewLevels[`attacker:${unitType}`] = res.level;
    this._processEvents();
    this.syncHud(true);
    this.renderInfoTab('attackers', true);
    const def = ATTACKERS[unitType];
    const newSendCost = getUnitSendCost(unitType, res.level);
    this.showToast(`⚔️ ${def.name} → Lv.${res.level} (${newSendCost}g/send, +4g/5s)!`, 'info');
  }

  upgradeTowerBlueprint(towerType) {
    if (this.sim.phase !== PHASE.PLAYING) return;
    const res = this.sim.dispatchCommand(0, { type: CMD.UPGRADE_TOWER_BLUEPRINT, towerType });
    if (!res.ok) {
      this.sound.playInvalid();
      this.showToast(res.error || 'Cannot Upgrade Blueprint!', 'error');
      return;
    }
    this.infoPreviewLevels[`tower:${towerType}`] = res.level;
    this._processEvents();
    this.syncHud(true);
    this.renderInfoTab('towers', true);
    const def = TOWERS[towerType];
    this.showToast(`🛡️ New ${def.shortName}s now auto-build at Lv.${res.level}!`, 'info');
  }

  renderInfoTab(tab, preserveScroll = false) {
    this.infoTab = tab;
    const isTowers = tab === 'towers';
    const inGame = this.sim.phase === PHASE.PLAYING;
    const human = this.sim.boards[0];
    const prevScroll = preserveScroll ? this.el.infoListBody.scrollTop : 0;

    this.el.tabTowersBtn.classList.toggle('mw-tab-active', isTowers);
    this.el.tabAttackersBtn.classList.toggle('mw-tab-active', !isTowers);
    this.el.tabTowersBtn.setAttribute('aria-selected', String(isTowers));
    this.el.tabAttackersBtn.setAttribute('aria-selected', String(!isTowers));

    this.el.infoTitle.textContent = isTowers ? '🛡️ Defenses' : '⚔️ Attackers';
    if (inGame) {
      this.el.infoGoldPill.classList.remove('mw-hidden');
      this.el.infoGoldVal.textContent = `${Math.floor(human.gold)}`;
    } else {
      this.el.infoGoldPill.classList.add('mw-hidden');
    }

    const container = this.el.infoListBody;
    container.innerHTML = '';

    const barHtml = (label, pct, valText, color) => `
      <div class="mw-bar-row">
        <span class="mw-bar-label">${label}</span>
        <div class="mw-bar-track"><div class="mw-bar-fill" style="width:${pct}%;background:${color}"></div></div>
        <span class="mw-bar-val">${valText}</span>
      </div>
    `;

    // Helper: attaches horizontal swipe + arrow/dot switching to a unit card
    const attachLevelSwipe = (card, maxLv, getLv, setLv) => {
      const prevBtn = card.querySelector('.mw-lv-prev');
      const nextBtn = card.querySelector('.mw-lv-next');
      const dots = Array.from(card.querySelectorAll('.mw-lv-dot'));
      const step = (delta) => {
        const cur = getLv();
        const next = Math.max(1, Math.min(maxLv, cur + delta));
        if (next === cur) return;
        this.sound.unlock();
        this.sound.playToggleView();
        setLv(next);
      };
      if (prevBtn) prevBtn.addEventListener('click', () => step(-1));
      if (nextBtn) nextBtn.addEventListener('click', () => step(1));
      dots.forEach((dot, idx) => {
        dot.addEventListener('click', () => {
          const target = idx + 1;
          if (target === getLv()) return;
          this.sound.unlock();
          this.sound.playToggleView();
          setLv(target);
        });
      });

      // Touch swipe left/right without blocking vertical modal scroll
      let sx = 0;
      let sy = 0;
      let tracking = false;
      card.addEventListener(
        'touchstart',
        (e) => {
          if (e.touches.length !== 1) return;
          if (e.target.closest('button')) return;
          sx = e.touches[0].clientX;
          sy = e.touches[0].clientY;
          tracking = true;
        },
        { passive: true }
      );
      card.addEventListener(
        'touchend',
        (e) => {
          if (!tracking || !e.changedTouches.length) return;
          tracking = false;
          const dx = e.changedTouches[0].clientX - sx;
          const dy = e.changedTouches[0].clientY - sy;
          if (Math.abs(dx) >= 28 && Math.abs(dx) > Math.abs(dy) * 1.15) {
            step(dx < 0 ? 1 : -1);
          }
        },
        { passive: true }
      );
    };

    if (isTowers) {
      this.el.infoSubLabel.textContent = inGame
        ? 'Swipe any defense ⇄ to preview Lv.1–3, or upgrade blueprints!'
        : 'Swipe any defense ⇄ to preview stats, icons & cost from Lv.1 to Lv.3!';

      // Unified linear global scale across ALL defenses & ALL levels (Lv.1-3) for true apples-to-apples comparison
      let maxTowerDmg = 1;
      let maxTowerRate = 1;
      let maxTowerDps = 1;
      let maxTowerRange = 1;
      for (const t of TOWER_LIST) {
        for (const lvSt of t.levels) {
          const dps = lvSt.damage * lvSt.fireRate;
          if (lvSt.damage > maxTowerDmg) maxTowerDmg = lvSt.damage;
          if (lvSt.fireRate > maxTowerRate) maxTowerRate = lvSt.fireRate;
          if (dps > maxTowerDps) maxTowerDps = dps;
          if (lvSt.range > maxTowerRange) maxTowerRange = lvSt.range;
        }
      }
      const towerDmgPct = (dmg) => Math.max(4, Math.min(100, Math.round((dmg / maxTowerDmg) * 100)));
      const towerRatePct = (rate) => Math.max(4, Math.min(100, Math.round((rate / maxTowerRate) * 100)));
      const towerDpsPct = (dps) => Math.max(4, Math.min(100, Math.round((dps / maxTowerDps) * 100)));
      const towerRangePct = (rng) => Math.max(4, Math.min(100, Math.round((rng / maxTowerRange) * 100)));

      const buildTowerBars = (def, st) => {
        const dps = st.damage * st.fireRate;
        const dmgColor = def.id === 'rex' ? '#ef4444' : def.id === 'prism' ? '#14b8a6' : '#f59e0b';
        return [
          ['Damage', towerDmgPct(st.damage), `${st.damage} dmg`, dmgColor],
          ['Speed', towerRatePct(st.fireRate), `${st.fireRate.toFixed(2)}/s`, '#22c55e'],
          ['DPS', towerDpsPct(dps), `${Math.round(dps)} dps`, '#818cf8'],
          ['Range', towerRangePct(st.range), `${st.range.toFixed(2)} tiles`, '#38bdf8'],
        ];
      };

      const getTowerRoleLabel = (def, st) => {
        if (def.id === 'storm') return `AoE Splash (${(st.splashRadius || 1.2).toFixed(1)}t) • 35% Slow`;
        if (def.id === 'prism') return `Chain Lightning (${st.chainTargets || 3} Hits)`;
        return def.subtitle;
      };

      const unlockedTowerCount = TOWER_LIST.filter(
        (t) => !t.unlockable || this.sim.campaignPerks.unlockedTowers[t.id]
      ).length;
      this.el.tabTowersBtn.textContent = `🛡️ Defenses (${unlockedTowerCount})`;

      for (const def of TOWER_LIST) {
        const isLocked = !!def.unlockable && !this.sim.campaignPerks.unlockedTowers[def.id];
        const bpLv = inGame ? human.towerBlueprints[def.id] || 1 : 1;
        const maxLv = def.levels.length;
        const key = `tower:${def.id}`;
        let previewLv = Math.max(1, Math.min(maxLv, this.infoPreviewLevels[key] || bpLv));
        this.infoPreviewLevels[key] = previewLv;

        const bpCost = getTowerBlueprintUpgradeCost(def.id, bpLv);
        const nextSt = bpCost !== null ? getTowerLevelStats(def.id, bpLv + 1) : null;
        const nextDeploy = bpCost !== null ? getTowerDeployCost(def.id, bpLv + 1) : getTowerDeployCost(def.id, bpLv);
        const canAfford = inGame && !isLocked && bpCost !== null && human.gold >= bpCost;

        const upgradeBlock = isLocked
          ? `<div class="mw-uc-locked-pill">🔒 Win a Round to Unlock via Victory Loot!</div>`
          : inGame
          ? bpCost === null
            ? `<div class="mw-uc-upgrade-wrap">
                <button class="mw-uc-upgrade-btn mw-uc-maxed" type="button" disabled>★ MAXED — New ${def.shortName}s spawn Lv.3 (${getTowerDeployCost(def.id, 3)}g)</button>
              </div>`
            : `<div class="mw-uc-upgrade-wrap">
                <button class="mw-uc-upgrade-btn" data-bp-upgrade="${def.id}" type="button" ${canAfford ? '' : 'disabled'}>
                  <span>⬆ Upgrade → Lv.${bpLv + 1} (${nextSt.damage} dmg • ${nextDeploy}g)</span>
                  <span class="mw-uc-upgrade-cost">💰 ${bpCost}g</span>
                </button>
              </div>`
          : '';

        const card = document.createElement('div');
        card.className = 'mw-unit-card';
        card.innerHTML = `
          <div class="mw-uc-head">
            <canvas class="mw-uc-portrait" width="116" height="116"></canvas>
            <div class="mw-uc-meta">
              <div class="mw-uc-name-row">
                <span class="mw-uc-name">${isLocked ? '🔒 ' : ''}${def.name}</span>
                <span class="mw-uc-cost-pill"></span>
              </div>
              <div class="mw-uc-role">${def.subtitle}</div>
              <div class="mw-lv-pager" aria-label="Preview tower levels">
                <button class="mw-lv-arrow mw-lv-prev" type="button" aria-label="Previous level">‹</button>
                <div class="mw-lv-pager-mid">
                  <div class="mw-lv-dots">
                    ${Array.from({ length: maxLv }, (_, i) => `<button class="mw-lv-dot" type="button" aria-label="Level ${i + 1}"></button>`).join('')}
                  </div>
                  <span class="mw-lv-swipe-hint">⇄ Lv.1/${maxLv}</span>
                </div>
                <button class="mw-lv-arrow mw-lv-next" type="button" aria-label="Next level">›</button>
              </div>
            </div>
          </div>
          <div class="mw-bars-grid"></div>
          ${upgradeBlock}
        `;
        container.appendChild(card);

        const canvas = card.querySelector('canvas');
        const costPill = card.querySelector('.mw-uc-cost-pill');
        const roleEl = card.querySelector('.mw-uc-role');
        const barsEl = card.querySelector('.mw-bars-grid');
        const prevBtn = card.querySelector('.mw-lv-prev');
        const nextBtn = card.querySelector('.mw-lv-next');
        const hintEl = card.querySelector('.mw-lv-swipe-hint');
        const dotEls = Array.from(card.querySelectorAll('.mw-lv-dot'));

        const syncCardLevel = (lv, animate = false) => {
          previewLv = lv;
          this.infoPreviewLevels[key] = lv;
          const st = getTowerLevelStats(def.id, lv);
          const deployCost = getTowerDeployCost(def.id, lv);

          costPill.className = `mw-uc-cost-pill mw-pill-lv${lv}`;
          costPill.textContent = isLocked ? `Lv.${lv} • ${deployCost}g` : `Lv.${lv}/${maxLv} • ${deployCost}g`;
          roleEl.textContent = getTowerRoleLabel(def, st);
          hintEl.textContent = inGame && lv === bpLv ? `★ Lv.${lv} Active` : `⇄ Lv.${lv}/${maxLv}`;
          prevBtn.disabled = lv <= 1;
          nextBtn.disabled = lv >= maxLv;
          dotEls.forEach((d, idx) => d.classList.toggle('mw-dot-active', idx + 1 === lv));
          barsEl.innerHTML = buildTowerBars(def, st).map((b) => barHtml(...b)).join('');
          this.renderer.renderPortrait(canvas, 'tower', def.id, lv);
          if (animate) {
            canvas.classList.remove('mw-portrait-pop');
            void canvas.offsetWidth;
            canvas.classList.add('mw-portrait-pop');
            setTimeout(() => canvas.classList.remove('mw-portrait-pop'), 210);
          }
        };

        syncCardLevel(previewLv, false);
        attachLevelSwipe(card, maxLv, () => previewLv, (lv) => syncCardLevel(lv, true));

        const upBtn = card.querySelector(`[data-bp-upgrade="${def.id}"]`);
        if (upBtn) {
          upBtn.addEventListener('click', () => {
            this.sound.unlock();
            this.upgradeTowerBlueprint(def.id);
          });
        }
      }
    } else {
      this.el.infoSubLabel.textContent = inGame
        ? 'Swipe any attacker ⇄ to preview Lv.1–5, or upgrade in battle!'
        : 'Swipe any attacker ⇄ to preview stats, icons & cost from Lv.1 to Lv.5!';

      // Unified global scale across ALL attackers & ALL levels (Lv.1-5) so relative strength is directly comparable!
      const topTier = UNIT_LEVEL_TIERS[UNIT_LEVEL_TIERS.length - 1];
      let maxUnitHp = 1;
      let maxUnitSpd = 1;
      let maxUnitInc = 1;
      let maxUnitBreach = 1;
      for (const a of ATTACKER_LIST) {
        const topHp = Math.round(a.hp * topTier.hpMult);
        const topSpd = a.speed * topTier.speedMult;
        const topInc = Math.round(a.incomeBonus * topTier.incomeMult);
        if (topHp > maxUnitHp) maxUnitHp = topHp;
        if (topSpd > maxUnitSpd) maxUnitSpd = topSpd;
        if (topInc > maxUnitInc) maxUnitInc = topInc;
        if (a.lifeDamage > maxUnitBreach) maxUnitBreach = a.lifeDamage;
      }
      const unitHpPct = (hp) => Math.max(5, Math.min(100, Math.round(Math.pow(hp / maxUnitHp, 0.5) * 100)));
      const unitSpdPct = (spd) => Math.max(6, Math.min(100, Math.round((spd / maxUnitSpd) * 100)));
      const unitIncPct = (inc) => Math.max(4, Math.min(100, Math.round((inc / maxUnitInc) * 100)));
      const unitBreachPct = (dmg) => Math.min(100, Math.round((dmg / maxUnitBreach) * 100));

      const buildUnitBars = (def, hp, spd, inc) => [
        ['Health', unitHpPct(hp), `${hp.toLocaleString()} HP`, '#ef4444'],
        ['Speed', unitSpdPct(spd), `${spd.toFixed(2)} t/s`, '#22c55e'],
        ['Income', unitIncPct(inc), `+${inc}g/${INCOME_INTERVAL}s`, '#eab308'],
        [
          'Breach',
          unitBreachPct(def.lifeDamage),
          `-${def.lifeDamage} ❤️`,
          def.isBoss ? '#dc2626' : '#f97316',
        ],
      ];

      const unlockedUnitCount = ATTACKER_LIST.filter(
        (u) => !u.unlockable || this.sim.campaignPerks.unlockedAttackers[u.id]
      ).length;
      this.el.tabAttackersBtn.textContent = `⚔️ Attackers (${unlockedUnitCount})`;

      for (const def of ATTACKER_LIST) {
        const isLocked = !!def.unlockable && !this.sim.campaignPerks.unlockedAttackers[def.id];
        const unitLv = inGame ? human.unitLevels[def.id] || 1 : 1;
        const maxLv = UNIT_LEVEL_TIERS.length;
        const key = `attacker:${def.id}`;
        let previewLv = Math.max(1, Math.min(maxLv, this.infoPreviewLevels[key] || unitLv));
        this.infoPreviewLevels[key] = previewLv;

        const upCost = getUnitUpgradeCost(def.id, unitLv);
        const nextTier = upCost !== null ? getUnitTier(unitLv + 1) : null;
        const nextHp = nextTier ? Math.round(def.hp * nextTier.hpMult) : Math.round(def.hp * getUnitTier(unitLv).hpMult);
        const nextSendCost = upCost !== null ? getUnitSendCost(def.id, unitLv + 1) : getUnitSendCost(def.id, unitLv);
        const canAfford = inGame && !isLocked && upCost !== null && human.gold >= upCost;

        const upgradeBlock = isLocked
          ? `<div class="mw-uc-locked-pill">🔒 Win Rounds to Unlock via Victory Loot!</div>`
          : inGame
          ? upCost === null
            ? `<div class="mw-uc-upgrade-wrap">
                <button class="mw-uc-upgrade-btn mw-uc-maxed" type="button" disabled>★ ${def.shortName} MAXED (Lv.${maxLv} • ${getUnitSendCost(def.id, maxLv)}g)</button>
              </div>`
            : `<div class="mw-uc-upgrade-wrap">
                <button class="mw-uc-upgrade-btn" data-unit-upgrade="${def.id}" type="button" ${canAfford ? '' : 'disabled'}>
                  <span>⬆ Upgrade → Lv.${unitLv + 1} (${nextHp.toLocaleString()} HP • ${nextSendCost}g)</span>
                  <span class="mw-uc-upgrade-cost">💰 ${upCost}g</span>
                </button>
              </div>`
          : '';

        const card = document.createElement('div');
        card.className = 'mw-unit-card';
        card.innerHTML = `
          <div class="mw-uc-head">
            <canvas class="mw-uc-portrait" width="116" height="116"></canvas>
            <div class="mw-uc-meta">
              <div class="mw-uc-name-row">
                <span class="mw-uc-name">${isLocked ? '🔒 ' : def.isBoss ? '👑 ' : ''}${def.name}</span>
                <span class="mw-uc-cost-pill"></span>
              </div>
              <div class="mw-uc-role">${def.subtitle}</div>
              <div class="mw-lv-pager" aria-label="Preview attacker levels">
                <button class="mw-lv-arrow mw-lv-prev" type="button" aria-label="Previous level">‹</button>
                <div class="mw-lv-pager-mid">
                  <div class="mw-lv-dots">
                    ${Array.from({ length: maxLv }, (_, i) => `<button class="mw-lv-dot" type="button" aria-label="Level ${i + 1}"></button>`).join('')}
                  </div>
                  <span class="mw-lv-swipe-hint">⇄ Lv.1/${maxLv}</span>
                </div>
                <button class="mw-lv-arrow mw-lv-next" type="button" aria-label="Next level">›</button>
              </div>
            </div>
          </div>
          <div class="mw-bars-grid"></div>
          ${upgradeBlock}
        `;
        container.appendChild(card);

        const canvas = card.querySelector('canvas');
        const costPill = card.querySelector('.mw-uc-cost-pill');
        const barsEl = card.querySelector('.mw-bars-grid');
        const prevBtn = card.querySelector('.mw-lv-prev');
        const nextBtn = card.querySelector('.mw-lv-next');
        const hintEl = card.querySelector('.mw-lv-swipe-hint');
        const dotEls = Array.from(card.querySelectorAll('.mw-lv-dot'));

        const syncCardLevel = (lv, animate = false) => {
          previewLv = lv;
          this.infoPreviewLevels[key] = lv;
          const tier = getUnitTier(lv);
          const hp = Math.round(def.hp * tier.hpMult);
          const spd = def.speed * tier.speedMult;
          const inc = Math.round(def.incomeBonus * tier.incomeMult);
          const sendCost = getUnitSendCost(def.id, lv);

          costPill.className = `mw-uc-cost-pill mw-pill-lv${lv}`;
          costPill.textContent = isLocked ? `Lv.${lv} • ${sendCost}g` : `Lv.${lv}/${maxLv} • ${sendCost}g`;
          hintEl.textContent = inGame && lv === unitLv ? `★ Lv.${lv} Active` : `⇄ Lv.${lv}/${maxLv}`;
          prevBtn.disabled = lv <= 1;
          nextBtn.disabled = lv >= maxLv;
          dotEls.forEach((d, idx) => d.classList.toggle('mw-dot-active', idx + 1 === lv));
          barsEl.innerHTML = buildUnitBars(def, hp, spd, inc).map((b) => barHtml(...b)).join('');
          this.renderer.renderPortrait(canvas, 'attacker', def.id, lv);
          if (animate) {
            canvas.classList.remove('mw-portrait-pop');
            void canvas.offsetWidth;
            canvas.classList.add('mw-portrait-pop');
            setTimeout(() => canvas.classList.remove('mw-portrait-pop'), 210);
          }
        };

        syncCardLevel(previewLv, false);
        attachLevelSwipe(card, maxLv, () => previewLv, (lv) => syncCardLevel(lv, true));

        const upBtn = card.querySelector(`[data-unit-upgrade="${def.id}"]`);
        if (upBtn) {
          upBtn.addEventListener('click', () => {
            this.sound.unlock();
            this.upgradeIndividualAttacker(def.id);
          });
        }
      }
    }

    container.scrollTop = prevScroll;
  }

  syncUnlockVisibility() {
    const perks = this.sim.campaignPerks;
    const prismUnlocked = !!perks.unlockedTowers.prism;
    const drakeUnlocked = !!perks.unlockedAttackers.drake;

    if (this.el.buildButtons.prism) {
      this.el.buildButtons.prism.classList.toggle('mw-hidden', !prismUnlocked);
    }
    if (this.el.buildBtnGroup) {
      this.el.buildBtnGroup.classList.toggle('mw-btn-group-4', prismUnlocked);
    }

    if (this.el.sendButtons.drake) {
      this.el.sendButtons.drake.classList.toggle('mw-hidden', !drakeUnlocked);
    }
    if (this.el.sendBtnGroup) {
      this.el.sendBtnGroup.classList.toggle('mw-btn-group-5', drakeUnlocked);
      this.el.sendBtnGroup.classList.toggle('mw-btn-group-4', !drakeUnlocked);
    }

    this.el.tabTowersBtn.textContent = `🛡️ Defenses (${prismUnlocked ? 4 : 3})`;
    this.el.tabAttackersBtn.textContent = `⚔️ Attackers (${drakeUnlocked ? 5 : 4})`;
  }

  startNewCampaign(startLevelIndex = 0, { skipIntro = false } = {}) {
    this._cleanupOnlineSession();
    this.victoryFx.clear();
    this.uiState.viewingEnemy = false;
    this.uiState.selectedBuildType = 'coral';
    this.uiState.selectedTowerId = null;
    this.uiState.hoverTile = null;
    this.uiState.hoverPreview = null;
    this.uiState.invalidFlash = null;

    this.ai.setCustomAiConfig(null);
    this.sim.startCampaign(startLevelIndex);
    this.ai.reset(startLevelIndex);
    this._hideAllOverlays();
    this.syncUnlockVisibility();
    this.syncSelectionUI();
    this.syncHud(true);
    if (!skipIntro) {
      this.openLevelIntro({ backTarget: startLevelIndex === 0 ? 'title' : null });
    }
  }

  openLevelPreview(levelIndex) {
    const idx = Math.max(0, Math.min(MAPS.length - 1, Number(levelIndex) || 0));
    const map = MAPS[idx];
    if (!this.el.levelIntroOverlay || !map) return;

    this.introPreviewLevelIndex = idx;
    this.introBackTarget = 'levels';
    this.pausedByLevelIntro = false;

    this._renderLevelIntroCard({
      map,
      isRankedAi: false,
      isPreview: true,
      lives: 20,
      startGold: START_GOLD,
      backTarget: 'levels',
    });
    this.el.levelIntroOverlay.classList.remove('mw-hidden');
  }

  openLevelIntro({ backTarget = null } = {}) {
    if (!this.el.levelIntroOverlay || !this.sim.map) return;
    const map = this.sim.map;
    const humanBoard = this.sim.boards[0];
    const isRankedAi = this.sim.matchMode === 'ranked_ai';

    // Pause simulation strictly until player explicitly taps Start!
    this.input.resetPointerState();
    this.sim.paused = true;
    this.pausedByLevelIntro = true;
    this.introPreviewLevelIndex = null;
    this.introBackTarget = isRankedAi ? null : backTarget;

    this._renderLevelIntroCard({
      map,
      isRankedAi,
      isPreview: false,
      lives: humanBoard ? humanBoard.lives : 20,
      startGold: humanBoard ? Math.floor(humanBoard.gold) : START_GOLD,
      backTarget: this.introBackTarget,
    });

    if (this.el.toastBanner) this.el.toastBanner.classList.add('mw-hidden');
    this.el.levelIntroOverlay.classList.remove('mw-hidden');
  }

  _renderLevelIntroCard({ map, isRankedAi = false, isPreview = false, lives = 20, startGold = START_GOLD, backTarget = null }) {
    // Count map special tiles directly from the live grid
    let powerCount = 0;
    let boostCount = 0;
    let healCount = 0;
    let hazardCount = 0;
    for (let r = 0; r < map.grid.length; r++) {
      const row = map.grid[r];
      for (let c = 0; c < row.length; c++) {
        const t = row[c];
        if (t === TILE.POWER) powerCount++;
        else if (t === TILE.BOOST) boostCount++;
        else if (t === TILE.HEAL) healCount++;
        else if (t === TILE.CURRENT) hazardCount++;
      }
    }
    const dualSpawns = (map.spawnGroups?.length || 1) > 1;

    this.el.introWorldIcon.textContent = BIOME_ICONS[map.biome] || '🗺️';
    this.el.introWorldKicker.textContent = isRankedAi
      ? `🤖 RANKED AI MATCH • WORLD ${map.level}`
      : `WORLD ${map.level} OF ${TOTAL_LEVELS} • CAMPAIGN`;
    this.el.introWorldTitle.textContent = map.name;

    // Personal Best Score Banner for this world
    if (this.el.introBestBanner) {
      if (isRankedAi) {
        this.el.introBestBanner.classList.add('mw-hidden');
      } else {
        const best = this.online.getLevelBestRecord(map.level);
        this.el.introBestBanner.classList.remove('mw-hidden');
        this.el.introBestBanner.classList.toggle('mw-best-cleared', best.cleared);
        if (best.cleared && best.medal) {
          const nextMedal = getNextLevelMedal(best.medal.id);
          this.el.introBestScoreLine.textContent = `${best.medal.emoji} ${best.medal.name} Medal • ${best.rating}/100 (+${best.mmr}/50 MMR)`;
          this.el.introBestSubLine.textContent = nextMedal
            ? `⚡ Best ${formatTimeShort(best.bestTime)} (Target ${formatTimeShort(best.parSec)}) • Hit ${nextMedal.minRating}+ for ${nextMedal.emoji} +${nextMedal.mmr - best.mmr} MMR`
            : `⚡ Best ${formatTimeShort(best.bestTime)} • Max 💎 Platinum Earned!`;
        } else {
          this.el.introBestScoreLine.textContent = `🏅 Medal: Unranked (0/50 MMR)`;
          this.el.introBestSubLine.textContent = `Target Time ${formatTimeShort(best.parSec)} • 🥉+10 • 🥈+20 • 🥇+35 • 💎+50 MMR`;
        }
      }
    }

    this.el.introLivesVal.textContent = `❤️ ${lives}`;
    this.el.introGoldVal.textContent = `💰 ${startGold}g`;
    if (isRankedAi && this.sim.matchMeta) {
      this.el.introOppLabel.textContent = 'Rival';
      this.el.introOppVal.textContent = `${this.sim.matchMeta.opponentName} (${this.sim.matchMeta.opponentMmr})`;
    } else {
      this.el.introOppLabel.textContent = 'AI Threat';
      const maxLv = map.ai?.maxUnitLevel || 1;
      const bossTag = map.ai?.allowBoss ? ' • 👑 Boss' : '';
      this.el.introOppVal.textContent = `Lv.${maxLv}${bossTag}`;
    }

    // Build Map Specials list using ACTUAL live-rendered biome game tile icons!
    const features = [];
    if (powerCount > 0) {
      features.push({
        cls: 'mw-intro-feat-shrine',
        tileType: TILE.POWER,
        fallbackIco: '✨',
        title: `${powerCount} Gold Power Shrine${powerCount > 1 ? 's' : ''}`,
        desc: 'Build towers on glowing gold star tiles for +30% DMG & +20% Range.',
      });
    }
    if (boostCount > 0) {
      features.push({
        cls: 'mw-intro-feat-boost',
        tileType: TILE.BOOST,
        fallbackIco: '⚡',
        title: `${boostCount} Speed Boost Pad${boostCount > 1 ? 's' : ''}`,
        desc: 'Enemies sprint +55% faster across chevron pads — wall around or slow them!',
      });
    }
    if (healCount > 0) {
      features.push({
        cls: 'mw-intro-feat-heal',
        tileType: TILE.HEAL,
        fallbackIco: '💚',
        title: `${healCount} Healing Spring${healCount > 1 ? 's' : ''}`,
        desc: 'Enemies regenerate +8% HP/sec on green cross tiles — force paths away!',
      });
    }
    if (dualSpawns) {
      features.push({
        cls: 'mw-intro-feat-gates',
        tileType: TILE.SPAWN,
        fallbackIco: '🚪',
        title: 'Dual Spawn Gates',
        desc: 'Attackers enter from 2 separate upper portals — guard both lanes!',
      });
    }
    if (hazardCount > 0 && features.length < 3) {
      features.push({
        cls: '',
        tileType: TILE.CURRENT,
        fallbackIco: '🌊',
        title: 'Chasms & Hazard Pools',
        desc: 'Unwalkable terrain gaps — towers shoot right over them while enemies detour.',
      });
    }
    if (features.length === 0) {
      features.push({
        cls: '',
        tileType: TILE.EMPTY,
        fallbackIco: '🧱',
        title: 'Open Maze Arena',
        desc: 'Place towers directly on floor tiles to weave a long, winding kill zone.',
      });
    }

    this.el.introFeaturesList.innerHTML = features
      .map((f) => {
        const tileUrl =
          this.renderer && typeof this.renderer.renderTileIconDataUrl === 'function'
            ? this.renderer.renderTileIconDataUrl(f.tileType, map.biome)
            : '';
        const iconMarkup = tileUrl
          ? `<img class="mw-intro-feat-tile" src="${tileUrl}" alt="" aria-hidden="true" />`
          : `<span class="mw-intro-feat-ico" aria-hidden="true">${f.fallbackIco}</span>`;
        return `
          <div class="mw-intro-feat ${f.cls}">
            ${iconMarkup}
            <div class="mw-intro-feat-body">
              <strong>${f.title}</strong>
              <span>${f.desc}</span>
            </div>
          </div>
        `;
      })
      .join('');

    this._renderIntroActiveLoadout({ isPreview, isRankedAi, startGold });

    if (this.el.backFromLevelIntroBtn) {
      if (backTarget === 'levels') {
        this.el.backFromLevelIntroBtn.textContent = '← Levels';
        this.el.backFromLevelIntroBtn.classList.remove('mw-hidden');
      } else if (backTarget === 'title') {
        this.el.backFromLevelIntroBtn.textContent = '← Title';
        this.el.backFromLevelIntroBtn.classList.remove('mw-hidden');
      } else {
        this.el.backFromLevelIntroBtn.classList.add('mw-hidden');
      }
    }

    this.el.startLevelIntroBtn.textContent = isRankedAi
      ? '▶ Start Ranked Match'
      : isPreview
      ? `▶ Play Level ${map.level}`
      : `▶ Start Level ${map.level}`;
  }

  _renderIntroActiveLoadout({ isPreview = false, isRankedAi = false, startGold = START_GOLD } = {}) {
    if (!this.el.introLoadoutList) return;
    const items = [];
    const r = this.renderer;
    const pwrUrl = (id) => (r && typeof r.renderPowerIconDataUrl === 'function' ? r.renderPowerIconDataUrl(id) : '');
    const dockUrl = (kind, id, lv = 1) =>
      r && typeof r.renderDockIconDataUrl === 'function' ? r.renderDockIconDataUrl(kind, id, lv) : '';

    if (!isPreview) {
      const human = this.sim.boards[0];
      const perks = this.sim.campaignPerks;

      // 1. Glacier Freeze ability
      if (human?.freezeUnlocked) {
        items.push({
          cls: 'mw-perk-freeze',
          iconUrl: pwrUrl('freeze'),
          fallback: '❄️',
          title: 'Glacier Freeze',
          sub: `${human.freezeDuration}s • ${human.freezeMaxCooldown}s CD`,
        });
      }

      // 2. Active Power-Up Items (Competitive match loot OR Campaign satchel inventory)
      if (isRankedAi) {
        const lootId = human?.matchLootId || human?.matchItem?.id;
        if (lootId) {
          const meta = getMultiplayerLootMeta(lootId);
          items.push({
            cls: 'mw-perk-power',
            iconUrl: POWERUPS[lootId] ? pwrUrl(lootId) : lootId === 'freeze_dur' || lootId === 'freeze_cd' ? pwrUrl('freeze') : '',
            fallback: lootId === 'extra_lives' ? '❤️' : lootId === 'extra_gold' ? '💰' : lootId === 'prism_tower' ? '💎' : '🎁',
            title: meta?.title || 'Match Loot',
            sub: meta?.autoActive ? 'Auto-Active • Full Match' : 'Match Item • 1×',
          });
        }
      } else if (perks?.inventory) {
        const shortSubById = {
          turbo_clock: 'Cash 5s → 4s',
          double_spawn: '2× every 5th unit',
          nuke: 'Wipes your board',
          overclock: '+1 Lv all towers',
        };
        for (const pid of SINGLE_USE_POWERUP_IDS) {
          const qty = perks.inventory[pid] || 0;
          if (qty <= 0) continue;
          const pDef = POWERUPS[pid];
          items.push({
            cls: 'mw-perk-power',
            iconUrl: pwrUrl(pid),
            fallback: '⚡',
            title: `${pDef.name} ×${qty}`,
            sub: shortSubById[pid] || pDef.shortDesc,
          });
        }
      }

      // 3. Economy bonuses (Campaign round start gold bonus & permanent base income bonus)
      if (!isRankedAi) {
        const bonusGold = Math.max(0, Math.floor(startGold) - START_GOLD);
        if (bonusGold > 0) {
          items.push({
            cls: 'mw-perk-gold',
            iconUrl: pwrUrl('flawless'),
            fallback: '💰',
            title: `+${bonusGold}g Start Gold`,
            sub: 'Active this round',
          });
        }
        if ((perks?.bonusBaseIncome || 0) > 0) {
          items.push({
            cls: 'mw-perk-gold',
            iconUrl: '',
            fallback: '📈',
            title: `+${perks.bonusBaseIncome}g Income`,
            sub: 'Every income tick',
          });
        }
      }

      // 4. Unlocked Hero Tower & Hero Attacker
      if (perks?.unlockedTowers?.prism) {
        const bpLv = perks.startTowerBlueprints?.prism || 1;
        items.push({
          cls: 'mw-perk-unlock',
          iconUrl: dockUrl('tower', 'prism', bpLv),
          fallback: '💎',
          title: bpLv > 1 ? `Pearl Prism Lv.${bpLv}` : 'Pearl Prism',
          sub: 'Unlocked Tower',
        });
      }
      if (perks?.unlockedAttackers?.drake) {
        const uLv = perks.startUnitLevels?.drake || 1;
        items.push({
          cls: 'mw-perk-unlock',
          iconUrl: dockUrl('attacker', 'drake', uLv),
          fallback: '🐉',
          title: uLv > 1 ? `Wishe Jet Lv.${uLv}` : 'Wishe Jet',
          sub: 'Unlocked Attacker',
        });
      }

      // 5. Permanent Starting Blueprint & Unit Level Upgrades (Campaign)
      if (!isRankedAi && perks) {
        for (const t of TOWER_LIST) {
          if (t.id === 'prism') continue;
          const bpLv = perks.startTowerBlueprints?.[t.id] || 1;
          if (bpLv > 1) {
            items.push({
              cls: 'mw-perk-upgrade',
              iconUrl: dockUrl('tower', t.id, bpLv),
              fallback: '🛡️',
              title: `${t.shortName} Lv.${bpLv}`,
              sub: 'Start Blueprint',
            });
          }
        }
        for (const u of ATTACKER_LIST) {
          if (u.id === 'drake') continue;
          const uLv = perks.startUnitLevels?.[u.id] || 1;
          if (uLv > 1) {
            items.push({
              cls: 'mw-perk-upgrade',
              iconUrl: dockUrl('attacker', u.id, uLv),
              fallback: '⚔️',
              title: `${u.shortName} Lv.${uLv}`,
              sub: 'Start Unit Lv',
            });
          }
        }
      }
    }

    if (this.el.introLoadoutLbl) {
      this.el.introLoadoutLbl.textContent =
        items.length > 0
          ? `🎒 Active Loot & Power-Ups (${items.length})`
          : '🎒 Active Loot & Power-Ups';
    }

    if (items.length === 0) {
      const emptyMsg = isPreview
        ? 'Fresh run — clear this world to earn Victory Loot & Power-Ups!'
        : isRankedAi
          ? 'No special unlocks active — earn Freeze & Hero Units in Campaign!'
          : 'No bonus loot active yet — clear a world to earn Victory Loot & Power-Ups!';
      this.el.introLoadoutList.innerHTML = `<div class="mw-intro-loadout-empty">${emptyMsg}</div>`;
      return;
    }

    const singleClass = items.length === 1 ? ' mw-intro-loadout-single' : '';
    this.el.introLoadoutList.innerHTML = `
      <div class="mw-intro-loadout-grid${singleClass}">
        ${items
          .map((item) => {
            const ico = item.iconUrl
              ? `<img class="mw-intro-perk-ico" src="${item.iconUrl}" alt="" aria-hidden="true" />`
              : `<span class="mw-intro-perk-emoji" aria-hidden="true">${item.fallback}</span>`;
            return `
              <div class="mw-intro-perk-chip ${item.cls}">
                ${ico}
                <div class="mw-intro-perk-copy">
                  <strong>${item.title}</strong>
                  <span>${item.sub}</span>
                </div>
              </div>
            `;
          })
          .join('')}
      </div>
    `;
  }

  backFromLevelIntro() {
    if (!this.el.levelIntroOverlay || this.el.levelIntroOverlay.classList.contains('mw-hidden')) return;
    this.sound.unlock();
    this.sound.playToggleView();
    const target = this.introBackTarget;
    this.el.levelIntroOverlay.classList.add('mw-hidden');
    this.introPreviewLevelIndex = null;
    this.introBackTarget = null;
    this.pausedByLevelIntro = false;

    if (target === 'levels') {
      if (this.sim.phase !== PHASE.TITLE) {
        this.showTitle();
      }
      this._buildLevelPicker();
      if (this.el.levelsOverlay) this.el.levelsOverlay.classList.remove('mw-hidden');
    } else {
      this.showTitle();
    }
  }

  closeLevelIntroAndStart() {
    if (!this.el.levelIntroOverlay || this.el.levelIntroOverlay.classList.contains('mw-hidden')) return;
    this.sound.unlock();

    // Launched directly from Select World preview modal!
    if (this.introPreviewLevelIndex !== null) {
      const idx = this.introPreviewLevelIndex;
      const lv = MAPS[idx]?.level || idx + 1;
      this.el.levelIntroOverlay.classList.add('mw-hidden');
      this.introPreviewLevelIndex = null;
      this.introBackTarget = null;
      this.requireAccountAndTutorialThen(
        () => {
          this.sound.playUpgrade();
          this.startNewCampaign(idx, { skipIntro: true });
        },
        {
          promptMessage: `Pick a SwishFish Username + 4-digit PIN (or sign in) to play Level ${lv} and save your best score!`,
          ctaLabel: `▶ Play Level ${lv}!`,
        }
      );
      return;
    }

    this.sound.playUpgrade();
    this.el.levelIntroOverlay.classList.add('mw-hidden');
    this.pausedByLevelIntro = false;
    this.introBackTarget = null;
    if (this.sim.phase === PHASE.PLAYING) {
      this.sim.paused = false;
    }
  }

  _initAutoUpdateCheck() {
    const checkNow = async () => {
      if (
        this.sim.phase !== PHASE.TITLE ||
        this.tutorialActive ||
        this.joiningFriendRoom ||
        this.friendWaitMatchId ||
        this.readyRoomMatch ||
        this.readyRoomAiConfig ||
        this.queueActive ||
        (this.el.accountOverlay && !this.el.accountOverlay.classList.contains('mw-hidden')) ||
        (this.el.mpOverlay && !this.el.mpOverlay.classList.contains('mw-hidden'))
      ) {
        return;
      }
      try {
        const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
        if (!res || !res.ok) return;
        const data = await res.json();
        const remote = data && typeof data.build === 'string' ? data.build.trim() : '';
        if (!remote || remote === APP_BUILD) return;
        const guardKey = 'mw_reloaded_build';
        try {
          if (sessionStorage.getItem(guardKey) === remote) return;
          sessionStorage.setItem(guardKey, remote);
        } catch {
          // ignore storage errors
        }
        const url = new URL(window.location.href);
        url.searchParams.set('u', remote);
        window.location.replace(url.toString());
      } catch {
        // offline or transient network error — ignore silently
      }
    };
    setTimeout(checkNow, 1500);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') checkNow();
    });
    window.addEventListener('pageshow', (e) => {
      if (e.persisted) checkNow();
    });
  }

  _setScreenTheme(mode) {
    const root = document.documentElement;
    root.classList.remove('mw-on-splash', 'mw-on-title', 'mw-on-game');
    root.classList.add(mode === 'splash' ? 'mw-on-splash' : mode === 'game' ? 'mw-on-game' : 'mw-on-title');
    const meta = document.getElementById('mwThemeColor');
    if (meta) {
      meta.setAttribute('content', mode === 'splash' ? '#38bdf8' : mode === 'game' ? '#061e32' : '#2c654d');
    }
  }

  _clearSplashTimers() {
    if (!this._splashTimers) return;
    while (this._splashTimers.length > 0) {
      clearTimeout(this._splashTimers.pop());
    }
  }

  playSplashIntro() {
    const splash = this.el.splashOverlay;
    const stamp = this.el.splashStamp;
    if (!splash) {
      this._setScreenTheme('title');
      this.el.titleOverlay.classList.remove('mw-hidden');
      return;
    }

    this._clearSplashTimers();
    this._splashActive = true;
    this._setScreenTheme('splash');
    this.el.titleOverlay.classList.add('mw-hidden');
    splash.classList.remove('mw-hidden', 'mw-splash-shake');
    if (stamp) stamp.classList.remove('mw-stamped');

    try {
      this._stampAudio = new Audio('../assets/audio/adventuresStampPreload.wav');
      this._stampAudio.volume = 0.72;
    } catch {
      this._stampAudio = null;
    }

    // Slam the red ADVENTURES stamp down onto the SwishFish brand logo
    this._splashTimers.push(
      setTimeout(() => {
        if (!this._splashActive) return;
        if (stamp) stamp.classList.add('mw-stamped');
        splash.classList.add('mw-splash-shake');
        if (this._stampAudio && !this.sound.muted) {
          this._stampAudio.currentTime = 0;
          this._stampAudio.play().catch(() => {});
        }
      }, 850)
    );

    // Transition cleanly into the interactive live Maze Wars title screen
    this._splashTimers.push(
      setTimeout(() => {
        this.finishSplash();
      }, 2350)
    );
  }

  finishSplash() {
    this._clearSplashTimers();
    this._splashActive = false;
    if (this.el.splashOverlay) {
      this.el.splashOverlay.classList.add('mw-hidden');
      this.el.splashOverlay.classList.remove('mw-splash-shake');
    }
    if (this.sim.phase === PHASE.TITLE) {
      this._setScreenTheme('title');
      this.el.titleOverlay.classList.remove('mw-hidden');
    }
  }

  showTitle() {
    this._cleanupOnlineSession();
    this.sim.phase = PHASE.TITLE;
    this.sim.paused = false;
    this.uiState.viewingEnemy = false;
    this.uiState.selectedTowerId = null;
    this._hideAllOverlays();
    this._setScreenTheme('title');
    this.el.titleOverlay.classList.remove('mw-hidden');
    this.renderProfileSummary();
  }

  togglePause(forceState) {
    if (this.sim.phase !== PHASE.PLAYING) return;
    if (this.pausedByLevelIntro) return;
    this.input.resetPointerState();
    const isLivePvp = this.sim.isHumanPvp();
    const isComp = this.sim.isCompetitiveMode();
    const currentlyOpen = !this.el.pauseOverlay.classList.contains('mw-hidden');
    const shouldOpen = typeof forceState === 'boolean' ? forceState : !currentlyOpen;

    if (!isLivePvp) {
      this.sim.paused = shouldOpen;
    }

    if (shouldOpen) {
      if (isComp) {
        const oppName = this.sim.matchMeta?.opponentName || 'Opponent';
        this.el.pauseTitle.textContent = isLivePvp ? '⚔️ Live PvP Match' : '🤖 Ranked AI Match';
        this.el.pauseMapSummary.textContent = `vs ${oppName} • ${this.sim.map.name}`;
        this.el.resumeBtn.textContent = isLivePvp ? '▶ Return to Match' : '▶ Resume';
        this.el.restartCampaignFromPauseBtn.classList.add('mw-hidden');
        this.el.quitToTitleBtn.textContent = '🏳️ Forfeit Match';
      } else {
        this.el.pauseTitle.textContent = '⏸ Game Paused';
        this.el.pauseMapSummary.textContent = `Level ${this.sim.map.level}/${TOTAL_LEVELS} — ${this.sim.map.name}`;
        this.el.resumeBtn.textContent = '▶ Resume';
        this.el.restartCampaignFromPauseBtn.classList.remove('mw-hidden');
        this.el.quitToTitleBtn.textContent = '🏠 Title Screen';
      }
      this.el.pauseOverlay.classList.remove('mw-hidden');
    } else {
      this.el.pauseOverlay.classList.add('mw-hidden');
    }
  }

  // ==================== ONLINE PROFILE, ACCOUNT, LEADERBOARD & MULTIPLAYER ====================

  openMmrInfo() {
    if (!this.el.mmrInfoOverlay) return;
    this.renderProfileSummary();
    const mmr = this.online.getOverallMmr();
    const tier = getRankTier(mmr);
    const nextTier = getNextRankTier(mmr);
    const uname = this.online.getDisplayName();

    if (this.el.mmrModalCrestIco) {
      this.el.mmrModalCrestIco.textContent = tier.emoji;
    }
    if (this.el.mmrModalScoreLine) {
      this.el.mmrModalScoreLine.textContent = `${uname} • ${mmr} MMR`;
    }
    if (this.el.mmrModalNextLine) {
      if (nextTier) {
        const needed = Math.max(1, nextTier.min - mmr);
        this.el.mmrModalNextLine.textContent = `Only ${needed} more MMR to level up into ${nextTier.emoji} ${nextTier.name} League!`;
      } else {
        this.el.mmrModalNextLine.textContent = '👑 Top of the Reef! You reached the highest Legend League!';
      }
    }
    if (this.el.mmrLeagueGrid) {
      this.el.mmrLeagueGrid.innerHTML = RANK_TIERS.map((t) => {
        const isCurrent = t.id === tier.id;
        return `
          <div class="mw-mmr-league-chip ${isCurrent ? 'mw-is-current' : ''}">
            ${isCurrent ? '<span class="mw-mmr-you-tag">YOU</span>' : ''}
            <span class="mw-mmr-lc-ico">${t.emoji}</span>
            <span class="mw-mmr-lc-name">${t.name}</span>
            <span class="mw-mmr-lc-min">${t.min === 0 ? 'Start' : `${t.min}+`}</span>
          </div>
        `;
      }).join('');
    }

    this.el.mmrInfoOverlay.classList.remove('mw-hidden');
  }

  closeMmrInfo() {
    if (this.el.mmrInfoOverlay) {
      this.el.mmrInfoOverlay.classList.add('mw-hidden');
    }
  }

  renderProfileSummary() {
    const p = this.online.profile;
    const mmr = this.online.getOverallMmr();
    const tier = getRankTier(mmr);
    const nextTier = getNextRankTier(mmr);
    const uname = this.online.getDisplayName();
    const unlocks = this.online.getUnlockedAssets();

    if (this.el.titleTierCrest) {
      this.el.titleTierCrest.style.background = `linear-gradient(180deg, ${tier.bg} 0%, rgba(10, 22, 40, 0.85) 100%)`;
      this.el.titleTierCrest.style.borderColor = tier.color;
    }
    if (this.el.titleTierIco) {
      this.el.titleTierIco.textContent = tier.emoji;
    }
    if (this.el.titleTierName) {
      this.el.titleTierName.textContent = tier.name.toUpperCase();
      this.el.titleTierName.style.color = tier.color;
    }
    if (this.el.titleUsername) {
      this.el.titleUsername.textContent = uname;
    }
    if (this.el.titleVerifiedDot) {
      this.el.titleVerifiedDot.classList.toggle('mw-hidden', !this.online.hasPin);
    }
    if (this.el.titleMmrVal) {
      this.el.titleMmrVal.textContent = `${mmr}`;
    }
    if (this.el.titleRankSub) {
      this.el.titleRankSub.textContent = !this.online.ready
        ? '🏆 Syncing...'
        : !this.online.isSignedIn()
        ? '🔒 Sign In to Rank'
        : this.online.rank
        ? `🏆 Global #${this.online.rank}`
        : '🏆 Unranked';
    }
    if (this.el.openAccountBtn) {
      this.el.openAccountBtn.textContent = this.online.isSignedIn() ? '👤 Switch' : '👤 Sign In';
    }

    // Next-League Progress Bar
    if (this.el.titleProgressLeft && this.el.titleProgressRight && this.el.titleProgressFill) {
      this.el.titleProgressLeft.textContent = `${tier.emoji} ${tier.name} League`;
      if (nextTier) {
        const floor = tier.id === 'bronze' ? 850 : tier.min;
        const span = Math.max(1, nextTier.min - floor);
        const pct = Math.max(8, Math.min(98, Math.round(((mmr - floor) / span) * 100)));
        const needed = Math.max(1, nextTier.min - mmr);
        this.el.titleProgressRight.textContent = `${needed} MMR to ${nextTier.emoji} ${nextTier.name}`;
        this.el.titleProgressFill.style.width = `${pct}%`;
      } else {
        this.el.titleProgressRight.textContent = '👑 Top League Reached!';
        this.el.titleProgressFill.style.width = '100%';
      }
    }

    // Crisp Competitive Stat Chips
    const w = p?.pvp_wins || 0;
    const l = p?.pvp_losses || 0;
    const rw = p?.pvp_ranked_wins || 0;
    const rl = p?.pvp_ranked_losses || 0;
    const lv = p?.highest_level_cleared || 0;
    if (this.el.titlePvpStat) this.el.titlePvpStat.textContent = `⚔️ PvP ${w}-${l}`;
    if (this.el.titleRankedStat) this.el.titleRankedStat.textContent = `🏅 Ranked ${rw}-${rl}`;
    if (this.el.titleCampStat) this.el.titleCampStat.textContent = `🗺️ ${lv}/10`;

    if (this.el.titleUnlocksStrip) {
      const chips = [];
      if (unlocks.prism) chips.push('<span class="mw-unlock-chip">💎 Pearl Prism Ready</span>');
      if (unlocks.drake) chips.push('<span class="mw-unlock-chip mw-unlock-chip-drake">🚀 Wishe Jet Ready</span>');
      if (unlocks.freeze) chips.push('<span class="mw-unlock-chip mw-unlock-chip-freeze">❄️ Glacier Freeze Ready</span>');
      if (chips.length > 0) {
        this.el.titleUnlocksStrip.innerHTML = chips.join('');
        this.el.titleUnlocksStrip.classList.remove('mw-hidden');
      } else {
        this.el.titleUnlocksStrip.classList.add('mw-hidden');
      }
    }

    // Update Multiplayer Hub header pills too
    if (this.el.mpMyMmrPill) {
      this.el.mpMyMmrPill.textContent = `${tier.emoji} ${mmr} MMR`;
    }
    if (this.el.mpArsenalTags) {
      const tags = [];
      if (unlocks.drake) tags.push('✈️ Jet');
      if (unlocks.freeze) tags.push('❄️ Freeze');
      this.el.mpArsenalTags.textContent =
        tags.length > 0
          ? `Base + ${tags.join(' + ')}`
          : 'Base Units (Unlock Jet & Freeze in Campaign!)';
    }
    if (this.el.mpQueueLivePill) {
      const q = this.online.queueCount || 0;
      this.el.mpQueueLivePill.textContent = q > 0 ? `● ${q} Searching` : '● Live';
    }
  }

  requireAccountThen(actionFn, promptMessage = '') {
    if (this.online.isSignedIn()) {
      actionFn();
      return;
    }
    this.pendingAfterAuth = actionFn;
    this.openAccountModal(promptMessage);
  }

  hasCompletedTutorial() {
    const uname = this.online.isSignedIn() ? String(this.online.getDisplayName() || '').trim().toLowerCase() : '';
    const store = readTutorialStorage();
    if (uname && store.users[uname]) return true;
    if (readTutorialCookie() || store.done) return true;
    if (this.online.hasExistingGameHistory()) {
      // Returning veteran on a new device/browser: auto-persist cookie so they skip cleanly
      this.markTutorialCompleted();
      return true;
    }
    return false;
  }

  markTutorialCompleted() {
    const uname = this.online.isSignedIn() ? this.online.getDisplayName() : '';
    writeTutorialCookie();
    writeTutorialStorage(uname);
  }

  requireAccountAndTutorialThen(actionFn, { promptMessage = '', ctaLabel = '▶ Start Playing!', inviteRoom = '' } = {}) {
    this.requireAccountThen(() => {
      if (this.hasCompletedTutorial()) {
        actionFn();
        return;
      }
      this.startInteractiveTutorial({
        onComplete: actionFn,
        ctaLabel,
        inviteRoom,
        isReplay: false,
      });
    }, promptMessage);
  }

  startInteractiveTutorial({ onComplete = null, ctaLabel = '▶ Start Level 1!', inviteRoom = '', isReplay = false } = {}) {
    this._cleanupOnlineSession();
    this.input.resetPointerState();
    this._hideAllOverlays();

    // Load Crystal Cave (World 1) as a safe practice arena with starter snake flanks & 220g practice gold
    this.sim.startCampaign(0);
    this.sim.paused = false;
    this.ai.reset(0);

    const human = this.sim.boards[0];
    const enemy = this.sim.boards[1];
    human.gold = 220;
    enemy.gold = 220;

    // Pre-place right-flank starter towers + right shrine so tapping just 3 tiles completes a dramatic S-curve snake!
    const starterTowers = [
      [6, 3], [7, 3], [8, 3],
      [5, 5],
      [6, 8], [7, 8], [8, 8],
    ];
    for (const [col, row] of starterTowers) {
      human.gold += 25;
      this.sim.dispatchCommand(0, { type: CMD.PLACE_TOWER, towerType: 'coral', col, row });
    }
    human.gold = 220;

    // Pre-place a few enemy towers so spying on Enemy Base in Step 4 looks like a real match!
    for (const [col, row] of [[3, 5], [5, 5], [4, 8]]) {
      enemy.gold += 25;
      this.sim.dispatchCommand(1, { type: CMD.PLACE_TOWER, towerType: 'coral', col, row });
    }
    enemy.gold = 220;
    human.popups = [];
    human.particles = [];
    enemy.popups = [];
    enemy.particles = [];
    for (const t of human.towers) t.buildAnim = 0;
    for (const t of enemy.towers) t.buildAnim = 0;
    this.sim.consumeEvents();

    this.uiState.viewingEnemy = false;
    this.uiState.selectedBuildType = null;
    this.uiState.selectedTowerId = null;
    this.uiState.hoverTile = null;
    this.uiState.hoverPreview = null;
    this.uiState.tutorialMode = true;
    this.uiState.tutorialTargetTiles = [];
    this.uiState.tutorialShowSpawnGoal = false;

    this.tutorialActive = true;
    this.tutorialSimRunning = false;
    this.tutorialState = {
      step: 1,
      snakeTargets: [
        { col: 2, row: 5, label: 'TAP!' },
        { col: 3, row: 5, label: 'TAP!' },
        { col: 4, row: 5, label: 'TAP!' },
      ],
      snakePlaced: 0,
      frysSent: 0,
      enemySpied: false,
      payoutSeen: false,
      startIncomeTicks: 0,
      onComplete,
      ctaLabel,
      inviteRoom: inviteRoom || '',
      isReplay: Boolean(isReplay),
    };

    this.syncUnlockVisibility();
    this.syncSelectionUI();
    this.syncHud(true);

    if (this.el.tutInvitePill) {
      if (inviteRoom) {
        this.el.tutInvitePill.textContent = `🔗 Friend Room ${inviteRoom} waiting — finish Quick Guide (or Skip) to join!`;
        this.el.tutInvitePill.classList.remove('mw-hidden');
      } else {
        this.el.tutInvitePill.classList.add('mw-hidden');
      }
    }

    if (this.el.tutorialOverlay) {
      this.el.tutorialOverlay.classList.remove('mw-hidden', 'mw-tut-blocking');
    }
    this.renderer.resize();
    this._applyTutorialStep(1);
    requestAnimationFrame(() => this._positionTutorialSpotlight());
  }

  _clearTutorialPulsePills() {
    const els = [
      this.el.humanLivesPill,
      this.el.aiLivesPill,
      this.el.incomeBox,
      this.el.towerStatsBtn,
      this.el.attackerStatsBtn,
    ];
    for (const el of els) {
      if (el) el.classList.remove('mw-tut-pulse-pill');
    }
  }

  _applyTutorialStep(step) {
    if (!this.tutorialActive || !this.tutorialState) return;
    const st = this.tutorialState;
    const totalSteps = TUTORIAL_TOTAL_STEPS;
    st.step = step;
    this._clearTutorialPulsePills();

    // Notify host live while an invited friend walks through the tutorial!
    if (st.inviteRoom) {
      const uname = this.online.isSignedIn() ? this.online.getDisplayName() : '';
      this.online.pingFriendInvite(st.inviteRoom, 'tutorial', uname, step);
    }

    // Render 5 crisp progress dots
    if (this.el.tutDots) {
      this.el.tutDots.innerHTML = Array.from({ length: totalSteps }, (_, i) => {
        const n = i + 1;
        const cls = n < step ? 'mw-dot-done' : n === step ? 'mw-dot-active' : '';
        return `<span class="mw-tut-dot ${cls}"></span>`;
      }).join('');
    }

    const card = this.el.tutCard;
    const layer = this.el.tutorialOverlay;
    card.classList.remove('mw-tut-pos-top', 'mw-tut-pos-bottom', 'mw-tut-pos-center', 'mw-tut-pos-overview');
    layer.classList.remove('mw-tut-blocking');
    this.el.tutProgressPill.classList.add('mw-hidden');
    this.el.tutActionsRow.classList.add('mw-hidden');
    if (this.el.tutSkipBtn) this.el.tutSkipBtn.classList.add('mw-hidden');
    this.uiState.tutorialTargetTiles = [];
    this.uiState.tutorialShowSpawnGoal = false;

    if (step === 1) {
      // Step 1: Spawn, Goal & 20 Lives in one clean glance
      this.tutorialSimRunning = false;
      this.uiState.tutorialShowSpawnGoal = true;
      this.el.tutStepBadge.textContent = `STEP 1 / ${totalSteps}`;
      this.el.tutTitle.textContent = '🗺️ Defend & Attack (20 Lives)';
      this.el.tutBody.innerHTML = `
        <div class="mw-tut-final-cards">
          <div class="mw-tut-final-box mw-tut-final-rank">
            <span class="mw-tut-final-ico" aria-hidden="true">🛡️</span>
            <div>
              <strong>Defend Your Goal (❤️ 20 Lives)</strong>
              <span>Stop enemies marching from <b>Spawn (top)</b> to your <b>Goal (bottom)</b>.</span>
            </div>
          </div>
          <div class="mw-tut-final-box mw-tut-final-loot">
            <span class="mw-tut-final-ico" aria-hidden="true">⚔️</span>
            <div>
              <strong>Break Rival’s Base (💀 20 Lives)</strong>
              <span>Send attackers to your rival’s base — drop their lives to <b>0</b> first to win!</span>
            </div>
          </div>
        </div>
      `;
      card.classList.add('mw-tut-pos-overview');
      if (this.el.humanLivesPill) this.el.humanLivesPill.classList.add('mw-tut-pulse-pill');
      if (this.el.aiLivesPill) this.el.aiLivesPill.classList.add('mw-tut-pulse-pill');
      this.el.tutActionsRow.classList.remove('mw-hidden');
      this.el.tutActionBtn.disabled = false;
      this.el.tutActionBtn.textContent = 'Let’s Build a Maze! →';
      st.spotlightEl = null;
    } else if (step === 2) {
      // Step 2: Cloud Shooter pre-selected -> tap 3 glowing tiles to snake the path + hit a Gold Power Shrine!
      this.tutorialSimRunning = false;
      this.uiState.selectedBuildType = 'coral';
      this.syncSelectionUI();
      this.el.tutStepBadge.textContent = `STEP 2 / ${totalSteps}`;
      this.el.tutTitle.textContent = '🐍 Snake the Attack Line!';
      this.el.tutBody.innerHTML =
        'Tap the <b>3 glowing tiles</b> to place <b>Cloud Towers</b> and <b>SNAKE</b> enemies back &amp; forth! (Gold ⭐ tiles boost power; never fully block the path.)';
      card.classList.add('mw-tut-pos-bottom');
      this._syncTutorialSnakeTargets();
      st.spotlightEl = this.el.canvas;
    } else if (step === 3) {
      // Step 3: Sending attackers = MORE GOLD every 5 seconds!
      this.tutorialSimRunning = false;
      this.uiState.selectedBuildType = null;
      this.syncSelectionUI();
      this.el.tutStepBadge.textContent = `STEP 3 / ${totalSteps}`;
      this.el.tutTitle.textContent = '💰 Send Attackers = More Gold!';
      this.el.tutBody.innerHTML =
        '<b>The more attackers you send, the MORE GOLD you earn every 5 seconds!</b> Tap <b>Scout (20g)</b> 3 times and watch your <b>+Gold/5s</b> income ring jump!';
      card.classList.add('mw-tut-pos-top');
      if (this.el.incomeBox) this.el.incomeBox.classList.add('mw-tut-pulse-pill');
      this._syncTutorialSendProgress();
      st.spotlightEl = this.el.sendButtons.fry;
    } else if (step === 4) {
      // Step 4: Live sim running — spy on Enemy Base to watch your attackers push their maze!
      this.tutorialSimRunning = true;
      st.enemySpied = false;
      const human = this.sim.boards[0];
      if (this.sim.boards[1].attackers.length < 2) {
        human.gold += 40;
        human.sendCooldowns.fry = 0;
        this.sim.dispatchCommand(0, { type: CMD.SEND_ATTACKER, unitType: 'fry' });
        human.sendCooldowns.fry = 0;
        this.sim.dispatchCommand(0, { type: CMD.SEND_ATTACKER, unitType: 'fry' });
        this.sim.consumeEvents();
      }
      this.el.tutStepBadge.textContent = `STEP 4 / ${totalSteps}`;
      this.el.tutTitle.textContent = '👁️ Spy on Enemy Base';
      this.el.tutBody.innerHTML =
        'Tap <b>👁️ Enemy Base</b> above to see your rival’s maze and watch your attackers push! (You can still send attackers while spying.)';
      card.classList.add('mw-tut-pos-bottom');
      st.spotlightEl = this.el.viewToggleBtn;
    } else if (step === 5) {
      // Step 5: Quick Upgrade, Loot & Rank send-off -> straight into the game!
      this.tutorialSimRunning = false;
      this.uiState.viewingEnemy = false;
      this.syncSelectionUI();
      this.el.tutStepBadge.textContent = `STEP 5 / ${totalSteps} • READY!`;
      if (this.el.tutSkipBtn) this.el.tutSkipBtn.classList.add('mw-hidden');
      this.el.tutTitle.textContent = '🚀 Upgrade, Loot & Win!';
      this.el.tutBody.innerHTML = `
        <div class="mw-tut-final-cards">
          <div class="mw-tut-final-box mw-tut-final-loot">
            <span class="mw-tut-final-ico" aria-hidden="true">⬆️</span>
            <div>
              <strong>Upgrade &amp; Keep Sending!</strong>
              <span>Tap <b>UPGR</b> (left) to upgrade towers &amp; attackers, or tap any tower on the board. Keep sending attackers to snowball your <b>+Gold/5s</b>!</span>
            </div>
          </div>
          <div class="mw-tut-final-box mw-tut-final-rank">
            <span class="mw-tut-final-ico" aria-hidden="true">🏆</span>
            <div>
              <strong>Win Loot &amp; Climb the Ranks</strong>
              <span>Win rounds to pick <b>Victory Loot</b> (lives, coins, Freeze, new units) &amp; boost your <b>Global MMR</b> for Multiplayer!</span>
            </div>
          </div>
        </div>
      `;
      layer.classList.add('mw-tut-blocking');
      card.classList.add('mw-tut-pos-center');
      if (this.el.towerStatsBtn) this.el.towerStatsBtn.classList.add('mw-tut-pulse-pill');
      if (this.el.attackerStatsBtn) this.el.attackerStatsBtn.classList.add('mw-tut-pulse-pill');
      this.el.tutActionsRow.classList.remove('mw-hidden');
      this.el.tutActionBtn.disabled = false;
      this.el.tutActionBtn.textContent = st.ctaLabel || '▶ Start Playing!';
      st.spotlightEl = null;
    }

    this.syncHud(true);
    this._positionTutorialSpotlight();
  }

  _positionTutorialSpotlight() {
    if (!this.tutorialActive || !this.tutorialState || !this.el.tutSpotlight) return;
    const target = this.tutorialState.spotlightEl;
    const spot = this.el.tutSpotlight;
    if (!target || typeof target.getBoundingClientRect !== 'function') {
      spot.style.left = '-9999px';
      spot.style.top = '-9999px';
      spot.style.width = '0px';
      spot.style.height = '0px';
      return;
    }
    const r = target.getBoundingClientRect();
    const pad = target === this.el.canvas ? 2 : 5;
    spot.style.left = `${Math.max(2, r.left - pad)}px`;
    spot.style.top = `${Math.max(2, r.top - pad)}px`;
    spot.style.width = `${Math.max(12, r.width + pad * 2)}px`;
    spot.style.height = `${Math.max(12, r.height + pad * 2)}px`;
  }

  _syncTutorialSnakeTargets() {
    if (!this.tutorialState) return;
    const remaining = this.tutorialState.snakeTargets.filter(
      (t) => !this.sim.getTowerAt(0, t.col, t.row)
    );
    this.uiState.tutorialTargetTiles = remaining;
    const placed = 3 - remaining.length;
    this.tutorialState.snakePlaced = placed;
    const pathLen = Math.round(this.sim.boards[0].pathLength || 15);
    this.el.tutProgressPill.textContent =
      placed >= 3
        ? `🐍 Nice! Path stretched to ${pathLen} tiles!`
        : `🐍 Placed: ${placed} / 3 • Path: ${pathLen} tiles`;
    this.el.tutProgressPill.classList.remove('mw-hidden');
  }

  _syncTutorialSendProgress() {
    if (!this.tutorialState) return;
    const sent = this.tutorialState.frysSent;
    const inc = this.sim.boards[0].income;
    if (sent === 0) {
      this.el.tutProgressPill.textContent = `💰 Income: +${inc}g / 5s • Tap Scout (0 / 3)`;
    } else if (sent < 3) {
      this.el.tutProgressPill.textContent = `📈 Income jumped to +${inc}g / 5s! (${sent} / 3)`;
    } else {
      this.el.tutProgressPill.textContent = `🔥 +${inc}g every 5s! More attackers = more gold!`;
    }
    this.el.tutProgressPill.classList.remove('mw-hidden');
  }

  _tutorialCanPlaceTile(col, row) {
    if (!this.tutorialActive || !this.tutorialState) return true;
    const st = this.tutorialState;
    if (st.step !== 2) {
      this.showToast('👆 Follow the highlighted tutorial step!', 'info');
      return false;
    }
    const allowed = this.uiState.tutorialTargetTiles.some((t) => t.col === col && t.row === row);
    if (!allowed) {
      this.showToast('✨ Tap one of the 3 glowing TAP! tiles on the board!', 'info');
      return false;
    }
    return true;
  }

  _tutorialOnTowerPlaced(col, row) {
    if (!this.tutorialActive || !this.tutorialState) return;
    const st = this.tutorialState;
    this._processEvents();
    this.syncHud(true);

    if (st.step === 2) {
      this._syncTutorialSnakeTargets();
      if (this.uiState.tutorialTargetTiles.length === 0) {
        this.sound.playUpgrade();
        setTimeout(() => {
          if (this.tutorialActive && this.tutorialState?.step === 2) {
            this._applyTutorialStep(3);
          }
        }, 500);
      }
    }
  }

  _tutorialCanSendUnit(unitType) {
    if (!this.tutorialActive || !this.tutorialState) return true;
    if (this.tutorialState.step === 3 && unitType === 'fry' && this.tutorialState.frysSent < 3) {
      this.sim.boards[0].sendCooldowns.fry = 0; // allow smooth rapid tapping
      return true;
    }
    this.showToast('👆 Follow the highlighted tutorial step!', 'info');
    return false;
  }

  _tutorialOnAttackerSent(unitType) {
    if (!this.tutorialActive || !this.tutorialState) return;
    const st = this.tutorialState;
    if (st.step === 3 && unitType === 'fry') {
      st.frysSent += 1;
      this._processEvents();
      this.syncHud(true);
      this._syncTutorialSendProgress();

      if (st.frysSent >= 3) {
        this.sound.playUpgrade();
        // Trigger an immediate +32g payout & send 2 practice foes into the player's snaked maze!
        this.tutorialSimRunning = true;
        st.startIncomeTicks = this.sim.boards[0].incomeTicks;
        st.payoutSeen = false;
        this.sim.boards[0].incomeTimer = Math.max(0, INCOME_INTERVAL - 0.55);
        this.sim.incomeTimer = this.sim.boards[0].incomeTimer;
        const enemy = this.sim.boards[1];
        enemy.gold = Math.max(enemy.gold, 80);
        enemy.sendCooldowns.fry = 0;
        this.sim.dispatchCommand(1, { type: CMD.SEND_ATTACKER, unitType: 'fry' });
        enemy.sendCooldowns.fry = 0;
        this.sim.dispatchCommand(1, { type: CMD.SEND_ATTACKER, unitType: 'fry' });
        this.sim.consumeEvents();

        // Advance smoothly once they see their boosted +32g payout tick!
        setTimeout(() => {
          if (this.tutorialActive && this.tutorialState?.step === 3) {
            this._applyTutorialStep(4);
          }
        }, 1250);
      }
    }
  }

  _handleTutorialActionClick() {
    if (!this.tutorialActive || !this.tutorialState) return;
    const step = this.tutorialState.step;
    if (step === 1) {
      this.sound.playToggleView();
      this._applyTutorialStep(2);
    } else if (step === 4) {
      this.sound.playToggleView();
      this._applyTutorialStep(5);
    } else if (step === 5) {
      this._finishTutorial(false);
    }
  }

  _finishTutorial(skipped = false) {
    if (!this.tutorialActive) return;
    const st = this.tutorialState;
    this._clearTutorialPulsePills();
    this.tutorialActive = false;
    this.tutorialSimRunning = false;
    this.tutorialState = null;
    this.uiState.tutorialMode = false;
    this.uiState.tutorialTargetTiles = [];
    this.uiState.tutorialShowSpawnGoal = false;
    this.uiState.viewingEnemy = false;
    this.uiState.selectedBuildType = null;
    this.uiState.selectedTowerId = null;

    // CRITICAL: Stop & pause the tutorial's World 1 practice AI simulation immediately!
    // Otherwise _frame() would start stepping the AI live behind the Multiplayer Hub / Ready Room!
    this.sim.phase = PHASE.TITLE;
    this.sim.paused = true;
    this.accumulator = 0;
    this.input.resetPointerState();

    if (this.el.infoOverlay && !this.el.infoOverlay.classList.contains('mw-hidden')) {
      this.el.infoOverlay.classList.add('mw-hidden');
      this.pausedByInfo = false;
    }
    if (this.el.tutorialOverlay) {
      this.el.tutorialOverlay.classList.add('mw-hidden', 'mw-tut-blocking');
    }
    if (this.el.tutInvitePill) {
      this.el.tutInvitePill.classList.add('mw-hidden');
    }

    // Save completion to BOTH browser cookie and localStorage!
    this.markTutorialCompleted();

    if (!skipped) {
      this.sound.playUpgrade();
    }
    if (typeof st?.onComplete === 'function') {
      // Keep clean title backdrop underneath any modal opened by onComplete (e.g. Multiplayer Hub)
      if (this.el.titleOverlay) {
        this.el.titleOverlay.classList.remove('mw-hidden');
      }
      st.onComplete();
    } else {
      this.showTitle();
    }
  }

  _peekInviteRoomParam() {
    try {
      const params = new URLSearchParams(window.location.search);
      let room = (params.get('room') || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (room.length !== 4 && window.location.hash) {
        const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
        room = (hashParams.get('room') || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      }
      if (room.length === 4) {
        try {
          sessionStorage.setItem('mw_pending_invite_room', JSON.stringify({ room, ts: Date.now() }));
        } catch {
          // ignore storage errors
        }
        return room;
      }
      // Fallback: recover pending invite if the browser refreshed right after opening the link
      try {
        const saved = JSON.parse(sessionStorage.getItem('mw_pending_invite_room') || 'null');
        if (saved && typeof saved.room === 'string' && saved.room.length === 4 && Date.now() - (saved.ts || 0) < 300000) {
          return saved.room;
        }
      } catch {
        // ignore storage errors
      }
    } catch {
      // ignore
    }
    return '';
  }

  _checkInviteRoomParam(preDetectedRoom = '') {
    try {
      const room = (preDetectedRoom || this._peekInviteRoomParam() || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '');
      if (room.length === 4) {
        try {
          sessionStorage.removeItem('mw_pending_invite_room');
        } catch {
          // ignore
        }
        // Clear query/hash cleanly without reloading so future manual refreshes don't re-trigger
        const cleanUrl = `${window.location.origin}${window.location.pathname}`;
        window.history.replaceState({}, '', cleanUrl);
        this.finishSplash();
        // Immediately notify the waiting host that their friend opened the invite link!
        const initName = this.online.isSignedIn() ? this.online.getDisplayName() : '';
        this.online.pingFriendInvite(room, 'setting_up', initName, 0).catch(() => {});
        this.requireAccountAndTutorialThen(
          () => {
            this.openMultiplayerHub({ autoJoinRoom: room });
          },
          {
            promptMessage: `Sign in or create a SwishFish Username + 4-digit PIN to join Friend Room ${room}!`,
            ctaLabel: `⚔️ Join Friend Room ${room}!`,
            inviteRoom: room,
          }
        );
      }
    } catch {
      // ignore
    }
  }

  openAccountModal(customPrompt = '') {
    this.el.acctFormMsg.classList.add('mw-hidden');
    this.el.acctFormMsg.classList.remove('mw-msg-ok');
    this.el.acctPinInput.value = '';
    if (this.online.isSignedIn()) {
      const name = this.online.getDisplayName();
      this.el.acctUsernameInput.value = name;
      this.el.acctCurrentStatus.textContent = `✓ Signed in as ${name} — synced with SwishFish: The Plane Game & Global Rankings!`;
      this.el.acctSubmitBtn.textContent = '✓ Switch / Sign Into Account';
      this.el.acctSwitchBtn.classList.remove('mw-hidden');
    } else {
      this.el.acctUsernameInput.value = '';
      this.el.acctCurrentStatus.textContent =
        customPrompt ||
        'Create your SwishFish Username + 4-digit PIN (or sign in with your Plane Game account) to save progress & appear on Global Rankings!';
      this.el.acctSubmitBtn.textContent = this.pendingAfterAuth ? '✓ Save Username & Start!' : '✓ Claim Username / Sign In';
      this.el.acctSwitchBtn.classList.add('mw-hidden');
    }
    this.el.accountOverlay.classList.remove('mw-hidden');
  }

  closeAccountModal() {
    this.pendingAfterAuth = null;
    this.el.accountOverlay.classList.add('mw-hidden');
  }

  async handleAccountSubmit() {
    const uname = this.el.acctUsernameInput.value.trim();
    const pin = this.el.acctPinInput.value.trim();
    this.el.acctSubmitBtn.disabled = true;
    this.el.acctSubmitBtn.textContent = 'Syncing...';
    this.el.acctFormMsg.classList.add('mw-hidden');
    this.el.acctFormMsg.classList.remove('mw-msg-ok');

    const res = await this.online.claimOrLoginWithPin(uname, pin);
    this.el.acctSubmitBtn.disabled = false;

    if (!res.ok) {
      this.el.acctFormMsg.textContent = res.error || 'Could not sign in.';
      this.el.acctFormMsg.classList.remove('mw-hidden');
      this.el.acctSubmitBtn.textContent = this.pendingAfterAuth ? '✓ Save Username & Start!' : '✓ Claim Username / Sign In';
      return;
    }

    this.el.acctFormMsg.textContent =
      res.mode === 'login'
        ? `✓ Welcome back, ${res.username}! Account & rank synced.`
        : `✓ Claimed ${res.username}! Shared with Plane Game & Rankings.`;
    this.el.acctFormMsg.classList.add('mw-msg-ok');
    this.el.acctFormMsg.classList.remove('mw-hidden');
    this.renderProfileSummary();

    const nextAction = this.pendingAfterAuth;
    this.pendingAfterAuth = null;
    setTimeout(() => {
      this.el.accountOverlay.classList.add('mw-hidden');
      if (typeof nextAction === 'function') {
        nextAction();
      }
    }, 650);
  }

  async handleAccountSwitch() {
    this.el.acctSwitchBtn.disabled = true;
    await this.online.switchAccount();
    this.el.acctSwitchBtn.disabled = false;
    this.openAccountModal();
  }

  openLeaderboard(tab = 'overall') {
    this.el.leaderboardOverlay.classList.remove('mw-hidden');
    this.loadLeaderboardTab(tab);
  }

  closeLeaderboard() {
    this.el.leaderboardOverlay.classList.add('mw-hidden');
  }

  async loadLeaderboardTab(tab = 'overall') {
    this.lbTab = tab;
    this.el.lbTabOverall.classList.toggle('mw-tab-active', tab === 'overall');
    this.el.lbTabPvp.classList.toggle('mw-tab-active', tab === 'pvp');
    this.el.lbTabCampaign.classList.toggle('mw-tab-active', tab === 'campaign');
    if (this.el.lbTabRivals) {
      this.el.lbTabRivals.classList.toggle('mw-tab-active', tab === 'rivals');
    }

    const esc = (s) =>
      String(s || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    if (tab === 'rivals') {
      this.el.lbListBody.innerHTML = '<div class="mw-lb-loading">Loading your head-to-head rival records...</div>';
      const signedIn = this.online.isSignedIn();
      const me = signedIn ? this.online.profile : null;
      const myMmr = Number(me?.overall_mmr) || this.online.getOverallMmr();
      const myTier = getRankTier(myMmr);
      this.el.lbMyTier.textContent = `${myTier.emoji} ${myTier.name}`;
      this.el.lbMyTier.style.background = myTier.bg;
      this.el.lbMyTier.style.color = myTier.color;
      this.el.lbMyName.textContent = signedIn ? me?.username || this.online.getDisplayName() : 'Not Signed In';
      this.el.lbMyRank.textContent = signedIn && this.online.rank ? `#${this.online.rank}` : 'Unranked';
      this.el.lbMyMmr.textContent = signedIn ? `${myMmr}` : '--';
      this.el.lbMyPvpRec.textContent = signedIn ? `${me?.pvp_wins || 0}-${me?.pvp_losses || 0}` : '--';
      this.el.lbMyRankedRec.textContent = signedIn ? `${me?.pvp_ranked_wins || 0}-${me?.pvp_ranked_losses || 0}` : '--';
      this.el.lbMyCampScore.textContent = signedIn ? `${me?.campaign_score || 0}/${MAX_CAMPAIGN_MEDAL_MMR}` : '--';

      const data = await this.online.getH2hRecords();
      if (this.lbTab !== 'rivals') return;
      const rivals = data?.rivals || [];
      if (rivals.length === 0) {
        this.el.lbListBody.innerHTML =
          '<div class="mw-lb-loading">No head-to-head matches yet! Battle a friend or Ranked challenger to start keeping score.</div>';
        return;
      }

      const formatShortDate = (iso) => {
        if (!iso) return '';
        const d = new Date(iso);
        if (Number.isNaN(d.getTime())) return '';
        return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      };

      this.el.lbListBody.innerHTML = rivals
        .map((r) => {
          const wins = Number(r.wins) || 0;
          const losses = Number(r.losses) || 0;
          const total = Math.max(1, wins + losses);
          const winPct = Math.round((wins / total) * 100);
          const stateCls = wins > losses ? 'mw-rival-leading' : wins < losses ? 'mw-rival-trailing' : 'mw-rival-tied';
          const badge = wins > losses ? '🔥' : wins < losses ? '⚔️' : '🤝';
          const tier = getRankTier(r.opponent_mmr || 1000);
          const modeTag = r.is_ai
            ? '<span class="mw-rival-tag">AI</span>'
            : '<span class="mw-rival-tag mw-rival-tag-pvp">PVP</span>';
          const dateStr = formatShortDate(r.last_played);
          return `
            <div class="mw-rival-row ${stateCls}">
              <div class="mw-rival-badge-col" aria-hidden="true">${badge}</div>
              <div class="mw-lb-info">
                <div class="mw-lb-uname">${tier.emoji} ${esc(r.opponent_name)}${modeTag}</div>
                <div class="mw-lb-meta">${r.opponent_mmr || 1000} MMR • ${total} ${total === 1 ? 'match' : 'matches'}${dateStr ? ` • ${dateStr}` : ''}</div>
              </div>
              <div class="mw-rival-score-col">
                <span class="mw-rival-wl-pill">${wins} – ${losses}</span>
                <span class="mw-rival-pct">${winPct}% win</span>
              </div>
            </div>
          `;
        })
        .join('');
      return;
    }

    this.el.lbListBody.innerHTML = '<div class="mw-lb-loading">Loading live rankings...</div>';

    const data = await this.online.getLeaderboard(tab);
    if (this.lbTab !== tab) return;
    if (!data?.ok) {
      this.el.lbListBody.innerHTML = `<div class="mw-lb-loading">${data?.error || 'Could not load rankings.'}</div>`;
      return;
    }

    const signedIn = this.online.isSignedIn();
    const me = signedIn ? data.me || this.online.profile : null;
    const myMmr = Number(me?.overall_mmr) || 1000;
    const myTier = getRankTier(myMmr);
    this.el.lbMyTier.textContent = `${myTier.emoji} ${myTier.name}`;
    this.el.lbMyTier.style.background = myTier.bg;
    this.el.lbMyTier.style.color = myTier.color;
    this.el.lbMyName.textContent = signedIn ? me?.username || this.online.getDisplayName() : 'Not Signed In';
    this.el.lbMyRank.textContent = signedIn && data.my_rank ? `#${data.my_rank}` : 'Unranked';
    this.el.lbMyMmr.textContent = signedIn ? `${myMmr}` : '--';
    this.el.lbMyPvpRec.textContent = signedIn ? `${me?.pvp_wins || 0}-${me?.pvp_losses || 0}` : '--';
    this.el.lbMyRankedRec.textContent = signedIn ? `${me?.pvp_ranked_wins || 0}-${me?.pvp_ranked_losses || 0}` : '--';
    this.el.lbMyCampScore.textContent = signedIn ? `${me?.campaign_score || 0}/${MAX_CAMPAIGN_MEDAL_MMR}` : '--';

    const entries = data.entries || [];
    const guestBanner = !signedIn
      ? `<div class="mw-lb-guest-cta">
           <span>🔒 Sign in with a SwishFish Username + PIN to join the Global Leaderboard!</span>
           <button type="button" class="mw-pc-acct-btn" id="lbSignInNowBtn">👤 Sign In</button>
         </div>`
      : '';

    if (entries.length === 0) {
      this.el.lbListBody.innerHTML = `${guestBanner}<div class="mw-lb-loading">No ranked players yet — claim a username to claim #1!</div>`;
      const btn = document.getElementById('lbSignInNowBtn');
      if (btn) {
        btn.addEventListener('click', () => {
          this.closeLeaderboard();
          this.openAccountModal();
        });
      }
      return;
    }

    const pvpExplainerBanner =
      tab === 'pvp'
        ? `<div class="mw-lb-pvp-note">
             <span>⚔️ Starts at <b>1000 PvP</b> &bull; Wins vs higher-MMR players earn more; losses vs lower-MMR cost more (Campaign counts toward MMR).</span>
           </div>`
        : '';

    const rowsHtml = entries
      .map((row) => {
        const tier = getRankTier(row.overall_mmr);
        const posText = row.rank === 1 ? '🥇' : row.rank === 2 ? '🥈' : row.rank === 3 ? '🥉' : `#${row.rank}`;
        const primaryMetric =
          tab === 'pvp'
            ? `${row.pvp_elo} PvP`
            : tab === 'campaign'
            ? `${row.campaign_score} MMR`
            : `${row.overall_mmr} MMR`;
        const metaText =
          tab === 'campaign'
            ? `Lv ${row.highest_level_cleared}/10 • ${row.overall_mmr} MMR`
            : `PvP ${row.pvp_wins}-${row.pvp_losses} • vs Ranked ${row.pvp_ranked_wins}W • Lv ${row.highest_level_cleared}/10`;
        return `
          <div class="mw-lb-row ${row.is_me ? 'mw-lb-me' : ''}">
            <div class="mw-lb-pos ${row.rank <= 3 ? 'mw-lb-top3' : ''}">${posText}</div>
            <div class="mw-lb-info">
              <div class="mw-lb-uname">${tier.emoji} ${esc(row.username)}${row.is_me ? ' (You)' : ''}</div>
              <div class="mw-lb-meta">${metaText}</div>
            </div>
            <div class="mw-lb-score">${primaryMetric}</div>
          </div>
        `;
      })
      .join('');
    this.el.lbListBody.innerHTML = guestBanner + pvpExplainerBanner + rowsHtml;
    const btn = document.getElementById('lbSignInNowBtn');
    if (btn) {
      btn.addEventListener('click', () => {
        this.closeLeaderboard();
        this.openAccountModal();
      });
    }
  }

  _setMpView(view) {
    this.mpCurrentView = view;
    this.el.mpIdleView.classList.toggle('mw-hidden', view !== 'idle');
    this.el.mpSearchView.classList.toggle('mw-hidden', view !== 'search');
    this.el.mpRoomWaitView.classList.toggle('mw-hidden', view !== 'room');
    if (this.el.mpJoiningView) {
      this.el.mpJoiningView.classList.toggle('mw-hidden', view !== 'joining');
    }
    if (this.el.mpReadyView) {
      this.el.mpReadyView.classList.toggle('mw-hidden', view !== 'ready');
    }
    // Hide top-right ✕ while in an active room/join/ready/search view so accidental taps (or
    // double-taps from tutorial Skip ✕) can never kill the room — each view has its own Leave/Cancel button!
    if (this.el.closeMpBtn) {
      this.el.closeMpBtn.classList.toggle('mw-hidden', view !== 'idle');
    }
  }

  openMultiplayerHub({ autoJoinRoom = '' } = {}) {
    this._stopLobbyTimers();
    this.mpOpenedAt = performance.now();
    this.el.mpFriendMsg.classList.add('mw-hidden');
    if (this.sim.phase !== PHASE.PLAYING) {
      this.sim.paused = true;
    }

    // Refresh matched Ranked AI preview for player's current MMR
    const opp = pickRankedAiOpponent(this.online.getOverallMmr());
    this.pendingRankedAiOpp = opp;
    this.el.mpAiPreviewTag.textContent = `${opp.tier.emoji} ${opp.mmr} MMR`;
    this.el.mpAiDesc.textContent = `Challenger ready: ${opp.name} (${opp.tier.name} ${opp.mmr} MMR) on a random world — updates your Ranked Rating!`;

    const joinCode = String(autoJoinRoom || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');

    if (joinCode.length === 4) {
      this.el.friendCodeInput.value = joinCode;
      if (this.el.mpJoiningTitle) {
        this.el.mpJoiningTitle.textContent = `Joining Room ${joinCode}...`;
      }
      if (this.el.mpJoiningSub) {
        this.el.mpJoiningSub.textContent = 'Entering your friend’s Ready Room...';
      }
      this._setMpView('joining');
    } else {
      this._setMpView('idle');
    }

    this.renderProfileSummary();
    this.el.mpOverlay.classList.remove('mw-hidden');

    if (joinCode.length === 4) {
      this.joinFriendRoom(joinCode);
    } else {
      // Refresh live queue count in background
      this.online.syncProfile();
    }
  }

  closeMultiplayerHub() {
    if (this.joiningFriendRoom) return;
    if (this.queueActive) {
      this.cancelRankedQueue();
    }
    if (this.friendWaitMatchId) {
      this.cancelFriendRoom();
    }
    if (this.readyRoomMatch || this.readyRoomAiConfig) {
      this.leaveFriendReadyRoom();
    }
    this._stopLobbyTimers();
    this.el.mpOverlay.classList.add('mw-hidden');
    if (this.sim.phase !== PHASE.PLAYING && this.el.titleOverlay) {
      this.el.titleOverlay.classList.remove('mw-hidden');
    }
  }

  _stopLobbyTimers() {
    if (this.queuePollTimer) {
      clearInterval(this.queuePollTimer);
      this.queuePollTimer = null;
    }
    if (this.friendPollTimer) {
      clearInterval(this.friendPollTimer);
      this.friendPollTimer = null;
    }
  }

  async startRankedQueue() {
    this._stopLobbyTimers();
    this.queueActive = true;
    this.queueStartedAt = Date.now();
    this._setMpView('search');
    this.el.mpSearchStatus.textContent = 'Matching within ±150 MMR (0s)';
    this.el.mpSearchMeta.textContent = 'Connecting to matchmaking...';

    const pollOnce = async () => {
      if (!this.queueActive) return;
      const res = await this.online.queuePoll();
      if (!this.queueActive) return;
      if (!res?.ok) {
        this.el.mpSearchStatus.textContent = res?.error || 'Retrying matchmaking...';
        return;
      }
      if (res.status === 'matched' && res.match) {
        this.queueActive = false;
        this._stopLobbyTimers();
        if (res.match.status === 'ready_check') {
          this.sound.playUpgrade();
          this.enterFriendReadyRoom(res.match, res.my_slot);
        } else {
          this.startHumanPvpMatch(res.match, res.my_slot, { withCountdown: true });
        }
        return;
      }
      const sec = Math.max(0, Math.round((Date.now() - this.queueStartedAt) / 1000));
      const rangeStr = res.search_range >= 5000 ? 'Any MMR' : `±${res.search_range || 150} MMR`;
      const qCount = Math.max(1, Number(res.queue_count) || 1);
      this.el.mpSearchStatus.textContent = `Matching within ${rangeStr} (${sec}s)`;
      this.el.mpSearchMeta.textContent = `${qCount} ${qCount === 1 ? 'player' : 'players'} searching • Random World`;
    };

    await pollOnce();
    if (this.queueActive) {
      this.queuePollTimer = setInterval(pollOnce, 1600);
    }
  }

  async cancelRankedQueue() {
    this.queueActive = false;
    this._stopLobbyTimers();
    this._setMpView('idle');
    await this.online.queueLeave();
  }

  async createFriendRoom() {
    this._stopLobbyTimers();
    this.el.mpFriendMsg.classList.add('mw-hidden');
    this.el.createFriendRoomBtn.disabled = true;
    this.el.createFriendRoomBtn.textContent = 'Creating...';

    const res = await this.online.createFriendRoom();
    this.el.createFriendRoomBtn.disabled = false;
    this.el.createFriendRoomBtn.textContent = '+ Create Room';

    if (!res?.ok || !res.match) {
      this.el.mpFriendMsg.textContent = res?.error || 'Could not create room.';
      this.el.mpFriendMsg.classList.remove('mw-hidden');
      return;
    }

    this.friendWaitMatchId = res.match.id;
    this.friendRoomCode = res.room_code;
    this.friendGuestLastStatus = '';
    const world = MAPS[res.match.map_index] || MAPS[0];
    this.el.friendRoomCodeDisplay.textContent = res.room_code;
    this.el.friendRoomWorldNote.textContent = `World: ${world.name} • Waiting for friend to join...`;
    this.el.copyFriendInviteBtn.textContent = '📋 Copy Invite Link';
    this._renderFriendGuestStatus(null);
    this._setMpView('room');

    // Sync host's currently chosen Match Power-Up into the room record right away
    this.online.setFriendReady(res.match.id, false, this.online.getSelectedMpItem()).catch(() => {});

    this.friendPollTimer = setInterval(async () => {
      if (!this.friendWaitMatchId) return;
      const poll = await this.online.pollFriendRoom(this.friendWaitMatchId, false);
      if (!poll?.ok || !this.friendWaitMatchId) return;
      if (poll.status === 'waiting' && poll.match) {
        this._renderFriendGuestStatus(poll.match);
      } else if (poll.status === 'ready_check' && poll.match) {
        const match = poll.match;
        this.friendWaitMatchId = null;
        this._stopLobbyTimers();
        this.sound.playUpgrade();
        if (navigator.vibrate) navigator.vibrate([80, 50, 80]);
        this.enterFriendReadyRoom(match, 1);
      } else if (poll.status === 'active' && poll.match) {
        const match = poll.match;
        this.friendWaitMatchId = null;
        this._stopLobbyTimers();
        this.startHumanPvpMatch(match, 1, { withCountdown: true });
      } else if (poll.status === 'cancelled') {
        this.friendWaitMatchId = null;
        this._stopLobbyTimers();
        this._setMpView('idle');
      }
    }, 1200);
  }

  async joinFriendRoom(rawCode) {
    if (this.joiningFriendRoom) return;
    const code = String(rawCode || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    this.el.mpFriendMsg.classList.add('mw-hidden');
    if (code.length !== 4) {
      this._setMpView('idle');
      this.el.mpFriendMsg.textContent = 'Enter a 4-character room code.';
      this.el.mpFriendMsg.classList.remove('mw-hidden');
      return;
    }

    this.joiningFriendRoom = true;
    this.el.joinFriendRoomBtn.disabled = true;
    this.el.joinFriendRoomBtn.textContent = '...';
    if (this.el.mpJoiningTitle) this.el.mpJoiningTitle.textContent = `Joining Room ${code}...`;
    this._setMpView('joining');

    let res = null;
    try {
      res = await this.online.joinFriendRoom(code);
    } finally {
      this.joiningFriendRoom = false;
      this.el.joinFriendRoomBtn.disabled = false;
      this.el.joinFriendRoomBtn.textContent = 'Join';
    }

    if (!res?.ok || !res.match) {
      this._setMpView('idle');
      this.el.mpFriendMsg.textContent = res?.error || 'Room not found.';
      this.el.mpFriendMsg.classList.remove('mw-hidden');
      return;
    }

    const mySlot = res.my_slot || 2;
    if (res.status === 'ready_check' || res.match.status === 'ready_check') {
      this.sound.playUpgrade();
      this.enterFriendReadyRoom(res.match, mySlot);
    } else {
      this.startHumanPvpMatch(res.match, mySlot, { withCountdown: true });
    }
  }

  async cancelFriendRoom() {
    const mid = this.friendWaitMatchId;
    this.friendWaitMatchId = null;
    this.friendRoomCode = '';
    this.friendGuestLastStatus = '';
    this._stopLobbyTimers();
    this._setMpView('idle');
    if (mid) {
      await this.online.pollFriendRoom(mid, true);
    }
  }

  _renderFriendGuestStatus(match) {
    const box = this.el.friendGuestStatusBox;
    if (!box) return;
    const rawStatus = String(match?.guest_status || '').trim();
    const guestName = String(match?.guest_name || '').trim();
    const step = Math.max(1, Math.min(TUTORIAL_TOTAL_STEPS, Number(match?.guest_step) || 1));

    if (rawStatus === 'tutorial') {
      box.className = 'mw-guest-status-box mw-guest-tutorial';
      if (this.el.friendGuestStatusIco) this.el.friendGuestStatusIco.textContent = '🎓';
      if (this.el.friendGuestStatusTitle) {
        this.el.friendGuestStatusTitle.textContent = `${guestName || 'Your friend'} is doing the Tutorial (Step ${step} / ${TUTORIAL_TOTAL_STEPS})`;
      }
      if (this.el.friendGuestStatusSub) {
        this.el.friendGuestStatusSub.textContent = 'They’ll auto-join your Ready Room as soon as they finish!';
      }
      if (this.el.friendGuestProgTrack) this.el.friendGuestProgTrack.classList.remove('mw-hidden');
      if (this.el.friendGuestProgFill) {
        this.el.friendGuestProgFill.style.width = `${Math.round((step / TUTORIAL_TOTAL_STEPS) * 100)}%`;
      }
      if (this.friendGuestLastStatus !== 'tutorial') {
        this.sound.playToggleView();
      }
    } else if (rawStatus === 'setting_up') {
      box.className = 'mw-guest-status-box mw-guest-active';
      if (this.el.friendGuestStatusIco) this.el.friendGuestStatusIco.textContent = '👤';
      if (this.el.friendGuestStatusTitle) {
        this.el.friendGuestStatusTitle.textContent = guestName
          ? `${guestName} opened your link!`
          : 'Friend opened your link!';
      }
      if (this.el.friendGuestStatusSub) {
        this.el.friendGuestStatusSub.textContent = 'Setting up their SwishFish username & PIN...';
      }
      if (this.el.friendGuestProgTrack) this.el.friendGuestProgTrack.classList.add('mw-hidden');
      if (this.friendGuestLastStatus !== 'setting_up') {
        this.sound.playToggleView();
      }
    } else {
      box.className = 'mw-guest-status-box mw-guest-idle';
      if (this.el.friendGuestStatusIco) this.el.friendGuestStatusIco.textContent = '⏳';
      if (this.el.friendGuestStatusTitle) {
        this.el.friendGuestStatusTitle.textContent = 'Waiting for friend to open link...';
      }
      if (this.el.friendGuestStatusSub) {
        this.el.friendGuestStatusSub.textContent = 'Share the link below — they’ll join automatically!';
      }
      if (this.el.friendGuestProgTrack) this.el.friendGuestProgTrack.classList.add('mw-hidden');
    }

    this.friendGuestLastStatus = rawStatus;
  }

  _renderReadyH2hPill(oppName, rec = null) {
    const pill = this.el.readyH2hPill;
    if (!pill || !oppName) {
      if (pill) pill.classList.add('mw-hidden');
      return;
    }
    const wins = Number(rec?.wins) || 0;
    const losses = Number(rec?.losses) || 0;
    const total = wins + losses;
    pill.classList.remove('mw-hidden', 'mw-h2h-leading', 'mw-h2h-trailing', 'mw-h2h-tied');
    if (total === 0) {
      if (this.el.readyH2hLbl) this.el.readyH2hLbl.textContent = `⚔️ First Battle vs ${oppName}`;
      if (this.el.readyH2hScore) this.el.readyH2hScore.textContent = '0 – 0';
      return;
    }
    const cls = wins > losses ? 'mw-h2h-leading' : wins < losses ? 'mw-h2h-trailing' : 'mw-h2h-tied';
    pill.classList.add(cls);
    const statusWord = wins > losses ? 'Leading' : wins < losses ? 'Trailing' : 'Tied';
    if (this.el.readyH2hLbl) this.el.readyH2hLbl.textContent = `🤝 Series vs ${oppName} (${statusWord})`;
    if (this.el.readyH2hScore) this.el.readyH2hScore.textContent = `${wins} – ${losses}`;
  }

  enterAiReadyRoom(fixedOpp = null, avoidMapIndex = null) {
    if (this.queueActive) {
      this.queueActive = false;
      this.online.queueLeave();
    }
    if (this.friendWaitMatchId) {
      this.online.pollFriendRoom(this.friendWaitMatchId, true);
      this.friendWaitMatchId = null;
    }
    if (this.readyRoomMatch) {
      this.online.pollFriendRoom(this.readyRoomMatch.id, true);
      this.readyRoomMatch = null;
      this.readyRoomMyReady = false;
    }
    this._stopLobbyTimers();
    this._stopRematchPolling();

    const opp = fixedOpp || this.pendingRankedAiOpp || pickRankedAiOpponent(this.online.getOverallMmr());
    this.pendingRankedAiOpp = null;
    let mapIndex = Math.floor(Math.random() * TOTAL_LEVELS);
    if (typeof avoidMapIndex === 'number' && TOTAL_LEVELS > 1 && mapIndex === avoidMapIndex) {
      mapIndex = (avoidMapIndex + 1 + Math.floor(Math.random() * (TOTAL_LEVELS - 1))) % TOTAL_LEVELS;
    }
    const seed = Math.floor(Math.random() * 900000) + 10000;
    this.readyRoomAiConfig = { opp, mapIndex, seed };

    if (this.el.mpOverlay) {
      this.el.mpOverlay.classList.remove('mw-hidden');
    }
    this._setMpView('ready');
    this._renderMpItemPicker();
    if (this.el.readyRoomScroll) this.el.readyRoomScroll.scrollTop = 0;

    const world = MAPS[mapIndex] || MAPS[0];
    const myName = this.online.getDisplayName() || 'You';
    const myMmr = this.online.getOverallMmr();

    if (this.el.readyRoomCodeTag) this.el.readyRoomCodeTag.textContent = 'RANKED AI';
    if (this.el.readyWorldTitle) this.el.readyWorldTitle.textContent = `🗺️ World ${mapIndex + 1}: ${world.name}`;

    if (this.el.readyP1SlotLbl) this.el.readyP1SlotLbl.textContent = 'YOU';
    if (this.el.readyP1Name) this.el.readyP1Name.textContent = myName;
    if (this.el.readyP1Mmr) this.el.readyP1Mmr.textContent = `${myMmr} MMR`;
    if (this.el.readyP1Card) this.el.readyP1Card.classList.remove('mw-card-ready');
    if (this.el.readyP1Status) {
      this.el.readyP1Status.textContent = '🎁 Picking Loot';
      this.el.readyP1Status.className = 'mw-ready-pill mw-ready-waiting';
    }

    if (this.el.readyP2SlotLbl) this.el.readyP2SlotLbl.textContent = 'AI CHALLENGER';
    if (this.el.readyP2Name) this.el.readyP2Name.textContent = opp.name;
    if (this.el.readyP2Mmr) this.el.readyP2Mmr.textContent = `${opp.mmr} MMR`;
    if (this.el.readyP2Card) this.el.readyP2Card.classList.add('mw-card-ready');
    if (this.el.readyP2Status) {
      this.el.readyP2Status.textContent = '✅ READY!';
      this.el.readyP2Status.className = 'mw-ready-pill mw-ready-done';
    }

    this._renderReadyH2hPill(opp.name, this.online.getLocalH2hVs(opp.name));

    if (this.el.readyToggleBtn) {
      this.el.readyToggleBtn.classList.remove('mw-btn-is-ready');
      this.el.readyToggleBtn.disabled = false;
      this.el.readyToggleBtn.textContent = '✅ I’m Ready to Battle!';
    }
    if (this.el.leaveReadyRoomBtn) {
      this.el.leaveReadyRoomBtn.textContent = '← Back to Multiplayer';
    }
    if (this.el.readyStatusHint) {
      this.el.readyStatusHint.textContent =
        'Pick 1 Campaign Loot perk above — full-level perks activate automatically when battle starts!';
    }
  }

  enterFriendReadyRoom(match, mySlot = 1) {
    this._stopLobbyTimers();
    this._stopRematchPolling();
    this.readyRoomAiConfig = null;
    this.readyRoomMatch = match;
    this.readyRoomSlot = mySlot;
    this.readyRoomMyReady = Boolean(mySlot === 1 ? match.p1_ready : match.p2_ready);

    if (this.el.mpOverlay) {
      this.el.mpOverlay.classList.remove('mw-hidden');
    }
    this._setMpView('ready');
    this._renderMpItemPicker();
    if (this.el.readyRoomScroll) this.el.readyRoomScroll.scrollTop = 0;
    this._syncReadyRoomUI(match);

    // Show immediate local H2H then hydrate authoritative cloud series vs opponent
    const oppName = mySlot === 1 ? match.p2_name || 'Friend' : match.p1_name || 'Host';
    this._renderReadyH2hPill(oppName, this.online.getLocalH2hVs(oppName));
    const roomMatchId = match.id;
    this.online.getH2hRecords(oppName).then((res) => {
      if (this.readyRoomMatch?.id !== roomMatchId) return;
      if (res?.vs_opponent) {
        this._renderReadyH2hPill(oppName, res.vs_opponent);
      }
    });

    // Sync our selected Match Loot into the room record right away
    this.online.setFriendReady(match.id, this.readyRoomMyReady, this.online.getSelectedMpItem()).catch(() => {});

    this.friendPollTimer = setInterval(async () => {
      if (!this.readyRoomMatch) return;
      const poll = await this.online.pollFriendRoom(this.readyRoomMatch.id, false);
      if (!this.readyRoomMatch || !poll?.ok) return;
      if (poll.status === 'active' && poll.match) {
        const m = poll.match;
        const slot = this.readyRoomSlot;
        this.readyRoomMatch = null;
        this.readyRoomMyReady = false;
        this._stopLobbyTimers();
        this.startHumanPvpMatch(m, slot, { withCountdown: true });
      } else if (poll.status === 'ready_check' && poll.match) {
        const prevOppReady = Boolean(
          this.readyRoomSlot === 1 ? this.readyRoomMatch.p2_ready : this.readyRoomMatch.p1_ready
        );
        const nextOppReady = Boolean(
          this.readyRoomSlot === 1 ? poll.match.p2_ready : poll.match.p1_ready
        );
        this.readyRoomMatch = poll.match;
        if (!prevOppReady && nextOppReady) {
          this.sound.playUpgrade();
          if (navigator.vibrate) navigator.vibrate([60, 40, 60]);
        }
        this._syncReadyRoomUI(poll.match);
      } else if (poll.status === 'cancelled') {
        const wasFriend = this.readyRoomMatch?.mode === 'friend';
        this.readyRoomMatch = null;
        this.readyRoomMyReady = false;
        this._stopLobbyTimers();
        this._setMpView('idle');
        this.showToast(wasFriend ? 'Opponent left the Friend Room.' : 'Opponent left the Match Lobby.', 'info', 2600);
      }
    }, 1000);
  }

  _syncReadyRoomUI(match) {
    if (!match) return;
    const isRankedPvp = match.mode === 'ranked';
    const world = MAPS[match.map_index] || MAPS[0];
    const p1Name = match.p1_name || (isRankedPvp ? 'Player 1' : 'Host');
    const p2Name = match.p2_name || (isRankedPvp ? 'Player 2' : 'Friend');
    const p1Mmr = Number(match.p1_mmr) || 1000;
    const p2Mmr = Number(match.p2_mmr) || 1000;
    const p1Ready = Boolean(match.p1_ready);
    const p2Ready = Boolean(match.p2_ready);
    const isP1 = this.readyRoomSlot === 1;
    const myReady = isP1 ? p1Ready : p2Ready;
    const oppReady = isP1 ? p2Ready : p1Ready;
    const oppName = isP1 ? p2Name : p1Name;

    this.readyRoomMyReady = myReady;

    if (this.el.readyRoomCodeTag) {
      this.el.readyRoomCodeTag.textContent = isRankedPvp
        ? 'RANKED PVP'
        : `ROOM ${match.room_code || '----'}`;
    }
    if (this.el.readyWorldTitle) {
      this.el.readyWorldTitle.textContent = `🗺️ World ${(Number(match.map_index) || 0) + 1}: ${world.name}`;
    }

    if (this.el.readyP1SlotLbl) this.el.readyP1SlotLbl.textContent = isRankedPvp ? 'PLAYER 1' : 'HOST';
    if (this.el.readyP1Name) this.el.readyP1Name.textContent = `${p1Name}${isP1 ? ' (You)' : ''}`;
    if (this.el.readyP1Mmr) this.el.readyP1Mmr.textContent = `${p1Mmr} MMR`;
    if (this.el.readyP1Card) this.el.readyP1Card.classList.toggle('mw-card-ready', p1Ready);
    if (this.el.readyP1Status) {
      this.el.readyP1Status.textContent = p1Ready ? '✅ READY!' : '⏳ Not Ready';
      this.el.readyP1Status.className = `mw-ready-pill ${p1Ready ? 'mw-ready-done' : 'mw-ready-waiting'}`;
    }

    if (this.el.readyP2SlotLbl) this.el.readyP2SlotLbl.textContent = isRankedPvp ? 'PLAYER 2' : 'GUEST';
    if (this.el.readyP2Name) this.el.readyP2Name.textContent = `${p2Name}${!isP1 ? ' (You)' : ''}`;
    if (this.el.readyP2Mmr) this.el.readyP2Mmr.textContent = `${p2Mmr} MMR`;
    if (this.el.readyP2Card) this.el.readyP2Card.classList.toggle('mw-card-ready', p2Ready);
    if (this.el.readyP2Status) {
      this.el.readyP2Status.textContent = p2Ready ? '✅ READY!' : '⏳ Not Ready';
      this.el.readyP2Status.className = `mw-ready-pill ${p2Ready ? 'mw-ready-done' : 'mw-ready-waiting'}`;
    }

    if (this.el.readyToggleBtn) {
      this.el.readyToggleBtn.classList.toggle('mw-btn-is-ready', myReady);
      this.el.readyToggleBtn.textContent = myReady
        ? '✅ Ready! (Tap to Unready)'
        : '✅ I’m Ready to Battle!';
    }
    if (this.el.leaveReadyRoomBtn) {
      this.el.leaveReadyRoomBtn.textContent = '✕ Leave Room';
    }

    if (this.el.readyStatusHint) {
      if (p1Ready && p2Ready) {
        this.el.readyStatusHint.textContent = 'Both players ready! Starting 3-2-1 countdown...';
      } else if (myReady) {
        this.el.readyStatusHint.textContent = `You’re locked in! Waiting for ${oppName} to tap Ready...`;
      } else if (oppReady) {
        this.el.readyStatusHint.textContent = `${oppName} is READY! Pick your loot & tap Ready to launch!`;
      } else {
        this.el.readyStatusHint.textContent =
          'Pick 1 Campaign Loot perk above & tap Ready — full-level perks activate automatically!';
      }
    }
  }

  async toggleFriendReady() {
    this.sound.unlock();
    if (this.readyRoomAiConfig) {
      const cfg = this.readyRoomAiConfig;
      this.readyRoomAiConfig = null;
      this.sound.playUpgrade();
      this.startRankedAiMatch(cfg);
      return;
    }
    if (!this.readyRoomMatch) return;
    const nextReady = !this.readyRoomMyReady;
    const mid = this.readyRoomMatch.id;
    const item = this.online.getSelectedMpItem();
    if (this.el.readyToggleBtn) this.el.readyToggleBtn.disabled = true;

    const res = await this.online.setFriendReady(mid, nextReady, item);
    if (this.el.readyToggleBtn) this.el.readyToggleBtn.disabled = false;

    if (!res?.ok) {
      this.showToast(res?.error || 'Could not update ready state.');
      return;
    }

    if (nextReady) this.sound.playUpgrade();
    else this.sound.playToggleView();

    if (res.status === 'active' && res.match) {
      const slot = this.readyRoomSlot;
      this.readyRoomMatch = null;
      this.readyRoomMyReady = false;
      this._stopLobbyTimers();
      this.startHumanPvpMatch(res.match, slot, { withCountdown: true });
    } else if (res.match) {
      this.readyRoomMatch = res.match;
      this._syncReadyRoomUI(res.match);
    }
  }

  async leaveFriendReadyRoom() {
    const mid = this.readyRoomMatch?.id;
    this.readyRoomMatch = null;
    this.readyRoomMyReady = false;
    this.readyRoomAiConfig = null;
    this._stopLobbyTimers();
    this._setMpView('idle');
    if (mid) {
      await this.online.pollFriendRoom(mid, true);
    }
  }

  _clearMatchCountdown() {
    if (Array.isArray(this.matchCountdownTimers)) {
      for (const t of this.matchCountdownTimers) clearTimeout(t);
      this.matchCountdownTimers = [];
    }
    if (this.el.matchCountdownOverlay) {
      this.el.matchCountdownOverlay.classList.add('mw-hidden');
    }
  }

  _startMatchCountdown(oppName, mapName) {
    this._clearMatchCountdown();
    const ov = this.el.matchCountdownOverlay;
    if (!ov) return;

    this.sim.paused = true;
    ov.classList.remove('mw-hidden');
    if (this.el.matchCountdownKicker) {
      this.el.matchCountdownKicker.textContent = '⚔️ BOTH PLAYERS READY!';
    }
    if (this.el.matchCountdownSub) {
      this.el.matchCountdownSub.textContent = `vs ${oppName} • ${mapName}`;
    }

    const showStep = (label, isGo = false) => {
      const numEl = this.el.matchCountdownNum;
      if (numEl) {
        numEl.textContent = label;
        numEl.style.animation = 'none';
        void numEl.offsetWidth;
        numEl.style.animation = '';
      }
      if (isGo) {
        this.sound.playPowerUp();
        if (navigator.vibrate) navigator.vibrate([90]);
        if (this.el.matchCountdownSub) {
          this.el.matchCountdownSub.textContent = 'Build your maze & send attackers!';
        }
        this.sim.paused = false;
      } else {
        this.sound.playToggleView();
      }
    };

    showStep('3', false);
    this.matchCountdownTimers.push(
      setTimeout(() => showStep('2', false), 850),
      setTimeout(() => showStep('1', false), 1700),
      setTimeout(() => showStep('GO!', true), 2550),
      setTimeout(() => {
        if (this.el.matchCountdownOverlay) {
          this.el.matchCountdownOverlay.classList.add('mw-hidden');
        }
        this.matchCountdownTimers = [];
      }, 3150)
    );
  }

  async copyFriendInviteLink() {
    if (!this.friendRoomCode) return;
    const rawPath = window.location.pathname || '/towerdefense/';
    const cleanPath = rawPath.endsWith('/') || rawPath.endsWith('.html') ? rawPath : `${rawPath}/`;
    const url = `${window.location.origin}${cleanPath}?room=${this.friendRoomCode}`;
    const shareText = `Battle me in SwishFish Maze Wars! Room Code: ${this.friendRoomCode}`;
    try {
      if (navigator.share) {
        // Pass URL ONLY in `url` (never duplicated inside `text`!) so iOS/Android share sheets send 1 clean link
        await navigator.share({ title: 'SwishFish Maze Wars', text: shareText, url });
        this.el.copyFriendInviteBtn.textContent = '✓ Invite Shared!';
        setTimeout(() => {
          if (this.el.copyFriendInviteBtn) this.el.copyFriendInviteBtn.textContent = '📋 Copy Invite Link';
        }, 2000);
        return;
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      // fall through to clipboard if share API failed
    }
    try {
      await navigator.clipboard.writeText(`${shareText}\n${url}`);
      this.el.copyFriendInviteBtn.textContent = '✓ Invite Link Copied!';
    } catch {
      this.el.copyFriendInviteBtn.textContent = `Code: ${this.friendRoomCode}`;
    }
    setTimeout(() => {
      if (this.el.copyFriendInviteBtn) this.el.copyFriendInviteBtn.textContent = '📋 Copy Invite Link';
    }, 2000);
  }

  startRankedAiMatch(aiRoomConfig = null) {
    if (this.queueActive) {
      this.queueActive = false;
      this.online.queueLeave();
    }
    if (this.friendWaitMatchId) {
      this.online.pollFriendRoom(this.friendWaitMatchId, true);
      this.friendWaitMatchId = null;
    }
    if (this.readyRoomMatch) {
      this.online.pollFriendRoom(this.readyRoomMatch.id, true);
      this.readyRoomMatch = null;
      this.readyRoomMyReady = false;
    }
    this.readyRoomAiConfig = null;
    this._cleanupOnlineSession();
    this.victoryFx.clear();

    const opp = aiRoomConfig?.opp || this.pendingRankedAiOpp || pickRankedAiOpponent(this.online.getOverallMmr());
    this.pendingRankedAiOpp = null;
    const mapIndex = typeof aiRoomConfig?.mapIndex === 'number'
      ? aiRoomConfig.mapIndex
      : Math.floor(Math.random() * TOTAL_LEVELS);
    const seed = aiRoomConfig?.seed || Math.floor(Math.random() * 900000) + 10000;
    const aiProfile = buildRankedAiProfile(opp.mmr);
    const myUnlocks = this.online.getUnlockedAssets();
    const myLootId = this.online.getSelectedMpItem();

    this.uiState.viewingEnemy = false;
    this.uiState.selectedBuildType = 'coral';
    this.uiState.selectedTowerId = null;
    this.uiState.hoverTile = null;
    this.uiState.hoverPreview = null;
    this.uiState.invalidFlash = null;
    this.pvpResultReported = false;

    this.ai.setCustomAiConfig(aiProfile);
    this.sim.startCompetitiveMatch({
      mode: 'ranked_ai',
      mapIndex,
      seed,
      myUnlocks,
      oppUnlocks: opp.unlocks,
      myItem: myLootId,
      aiEcoMult: { goldMult: aiProfile.goldMult, incomeMult: aiProfile.incomeMult },
      matchMeta: {
        opponentName: opp.name,
        opponentMmr: opp.mmr,
        opponentTier: opp.tier,
        oppUnlocks: opp.unlocks,
        isHumanPvp: false,
      },
    });
    this.ai.reset(mapIndex);
    this._hideAllOverlays();
    this.syncUnlockVisibility();
    this.syncSelectionUI();
    this.syncHud(true);
    if (aiRoomConfig) {
      this._startMatchCountdown(opp.name, this.sim.map.name);
    } else {
      this.openLevelIntro();
    }
  }

  startHumanPvpMatch(match, mySlot, { withCountdown = false } = {}) {
    this._cleanupOnlineSession();
    this.victoryFx.clear();

    const isP1 = mySlot === 1;
    const oppName = isP1 ? match.p2_name || 'Challenger' : match.p1_name || 'Challenger';
    const oppMmr = Number(isP1 ? match.p2_mmr : match.p1_mmr) || 1000;
    const myUnlocks = this.online.getUnlockedAssets();
    const oppUnlocks = (isP1 ? match.p2_unlocks : match.p1_unlocks) || { prism: false, drake: false, freeze: false };
    const myItem = (isP1 ? match.p1_item : match.p2_item) || this.online.getSelectedMpItem();
    const oppItem = (isP1 ? match.p2_item : match.p1_item) || null;
    const mode = match.mode === 'friend' ? 'pvp_friend' : 'pvp_ranked';

    this.uiState.viewingEnemy = false;
    this.uiState.selectedBuildType = 'coral';
    this.uiState.selectedTowerId = null;
    this.uiState.hoverTile = null;
    this.uiState.hoverPreview = null;
    this.uiState.invalidFlash = null;
    this.pvpSyncAccum = 0;
    this.pvpResultReported = false;

    this.ai.setCustomAiConfig(null);
    this.sim.startCompetitiveMatch({
      mode,
      mapIndex: match.map_index,
      seed: match.seed,
      myUnlocks,
      oppUnlocks,
      myItem,
      oppItem,
      matchMeta: {
        matchId: match.id,
        mySlot,
        roomCode: match.room_code || null,
        opponentName: oppName,
        opponentMmr: oppMmr,
        opponentTier: getRankTier(oppMmr),
        isHumanPvp: true,
      },
    });

    this.pvpChannel = new RealtimeMatchChannel(match.id, mySlot, {
      onCommand: (cmd) => {
        if (this.sim.phase !== PHASE.PLAYING || !this.sim.isHumanPvp()) return;
        this.sim.dispatchCommand(1, cmd);
        this.hudDirty = true;
      },
      onSync: (snap) => {
        this.sim.applyRemoteBoardSync(snap);
        this.hudDirty = true;
      },
      onDefeated: () => {
        if (this.sim.phase === PHASE.PLAYING && this.sim.isHumanPvp()) {
          this.sim.forceMatchOutcome(true, 'Opponent base breached!');
        }
      },
      onForfeit: () => {
        if (this.sim.phase === PHASE.PLAYING && this.sim.isHumanPvp()) {
          this.sim.forceMatchOutcome(true, `${oppName} forfeited!`);
        }
      },
      onStatusChange: (st) => {
        if (!this.el.pvpConnBanner) return;
        if (st === 'reconnecting' && this.sim.phase === PHASE.PLAYING) {
          this.el.pvpConnBanner.textContent = '📡 Reconnecting live match...';
          this.el.pvpConnBanner.classList.remove('mw-hidden');
        } else if (st === 'connected') {
          this.el.pvpConnBanner.classList.add('mw-hidden');
        }
      },
    });
    this.pvpChannel.connect();

    this._hideAllOverlays();
    this.syncUnlockVisibility();
    this.syncSelectionUI();
    this.syncHud(true);
    if (withCountdown) {
      this._startMatchCountdown(oppName, this.sim.map.name);
    } else {
      const modeTag = mode === 'pvp_friend' ? '🔗 Friend Match' : '⚔️ Ranked PvP';
      this.showToast(`${modeTag} vs ${oppName} (${oppMmr} MMR) • ${this.sim.map.name}`, 'info', 3200);
    }
  }

  _forfeitActiveMatch() {
    this.el.pauseOverlay.classList.add('mw-hidden');
    this.sim.paused = false;
    if (this.pvpChannel && this.sim.isHumanPvp()) {
      this.pvpChannel.sendForfeit(this.sim.elapsed);
    }
    this.sim.forceMatchOutcome(false, 'Forfeited match');
    this._processEvents();
  }

  _cleanupOnlineSession() {
    this._stopLobbyTimers();
    this._stopRematchPolling();
    this._clearMatchCountdown();
    this.readyRoomMatch = null;
    this.readyRoomMyReady = false;
    this.readyRoomAiConfig = null;
    if (this.queueActive) {
      this.queueActive = false;
      this.online.queueLeave();
    }
    if (this.pvpChannel) {
      this.pvpChannel.close();
      this.pvpChannel = null;
    }
    if (this.el.pvpConnBanner) {
      this.el.pvpConnBanner.classList.add('mw-hidden');
    }
  }

  _stopRematchPolling(cancelRemote = false) {
    if (this.rematchPollTimer) {
      clearInterval(this.rematchPollTimer);
      this.rematchPollTimer = null;
    }
    if (cancelRemote && this.rematchRequested && this.lastCompMatch?.matchId) {
      const mid = this.lastCompMatch.matchId;
      this.rematchRequested = false;
      this.online.requestRematch(mid, false).catch(() => {});
    }
  }

  _renderPvpH2hBanner(oppName, h2h = null) {
    const banner = this.el.pvpH2hBanner;
    if (!banner) return;
    const wins = Number(h2h?.wins) || 0;
    const losses = Number(h2h?.losses) || 0;
    banner.classList.remove('mw-h2h-leading', 'mw-h2h-trailing', 'mw-h2h-tied');
    const state = wins > losses ? 'leading' : wins < losses ? 'trailing' : 'tied';
    banner.classList.add(`mw-h2h-${state}`);
    if (this.el.pvpH2hOpp) this.el.pvpH2hOpp.textContent = `vs ${oppName}`;
    if (this.el.pvpH2hScore) this.el.pvpH2hScore.textContent = `${wins} – ${losses}`;
    if (this.el.pvpH2hLeadTag) {
      this.el.pvpH2hLeadTag.textContent =
        state === 'leading' ? 'LEADING' : state === 'trailing' ? 'TRAILING' : 'TIED';
    }
  }

  _syncRematchUI() {
    const btn = this.el.pvpRematchBtn;
    const statusEl = this.el.pvpRematchStatus;
    const ctx = this.lastCompMatch;
    if (!btn || !ctx) return;

    const oppName = ctx.opponentName || 'Opponent';
    btn.classList.remove('mw-rematch-waiting', 'mw-rematch-hot');

    if (ctx.mode === 'ranked_ai') {
      btn.textContent = `🔁 Rematch ${oppName}`;
      if (statusEl) statusEl.classList.add('mw-hidden');
      return;
    }

    if (this.rematchRequested) {
      btn.textContent = '⏳ Waiting for Rematch... (Tap to Cancel)';
      btn.classList.add('mw-rematch-waiting');
      if (statusEl) {
        statusEl.textContent = `⏳ Rematch invite sent — waiting for ${oppName} to accept...`;
        statusEl.className = 'mw-rematch-status';
      }
    } else if (this.rematchOppRequested) {
      btn.textContent = `🔥 Accept Rematch vs ${oppName}!`;
      btn.classList.add('mw-rematch-hot');
      if (statusEl) {
        statusEl.textContent = `🔥 ${oppName} wants a Rematch! Tap below to jump into a new World!`;
        statusEl.className = 'mw-rematch-status mw-rematch-incoming';
      }
    } else {
      btn.textContent = `🔁 Rematch ${oppName}`;
      if (statusEl) statusEl.classList.add('mw-hidden');
    }
  }

  _startRematchPolling(matchId, mySlot) {
    this._stopRematchPolling();
    if (!matchId) return;
    this.rematchPollTimer = setInterval(async () => {
      if (!this.lastCompMatch || this.lastCompMatch.matchId !== matchId) {
        this._stopRematchPolling();
        return;
      }
      if (this.el.pvpResultOverlay?.classList.contains('mw-hidden')) {
        this._stopRematchPolling();
        return;
      }
      const res = await this.online.pollRematch(matchId);
      if (!res?.ok || !this.lastCompMatch || this.lastCompMatch.matchId !== matchId) return;

      if (res.status === 'created' && res.rematch_match) {
        this._stopRematchPolling();
        this.sound.playUpgrade();
        if (navigator.vibrate) navigator.vibrate([70, 40, 70]);
        this.el.pvpResultOverlay.classList.add('mw-hidden');
        this.enterFriendReadyRoom(res.rematch_match, res.my_slot || mySlot);
        return;
      }

      const oppReq = Boolean(mySlot === 1 ? res.p2_rematch : res.p1_rematch);
      const myReq = Boolean(mySlot === 1 ? res.p1_rematch : res.p2_rematch);
      const newlyIncoming = !this.rematchOppRequested && oppReq && !myReq;
      this.rematchOppRequested = oppReq;
      this.rematchRequested = myReq;
      this._syncRematchUI();
      if (newlyIncoming) {
        this.sound.playUpgrade();
        if (navigator.vibrate) navigator.vibrate([60, 40, 60]);
      }
    }, 1200);
  }

  async handleRematchClick() {
    this.sound.unlock();
    const ctx = this.lastCompMatch;
    if (!ctx) {
      this.showTitle();
      this.openMultiplayerHub();
      return;
    }

    // Ranked AI: instant rematch against the same AI challenger on a fresh random World!
    if (ctx.mode === 'ranked_ai') {
      this._stopRematchPolling();
      this.sound.playUpgrade();
      this.el.pvpResultOverlay.classList.add('mw-hidden');
      this.enterAiReadyRoom(ctx.aiOpp, ctx.mapIndex);
      return;
    }

    // Human PvP (Friend or Ranked): atomic two-way rematch handshake via Supabase!
    if (!ctx.matchId) {
      this.showTitle();
      this.openMultiplayerHub();
      return;
    }

    const nextReq = !this.rematchRequested;
    if (this.el.pvpRematchBtn) this.el.pvpRematchBtn.disabled = true;
    const res = await this.online.requestRematch(ctx.matchId, nextReq);
    if (this.el.pvpRematchBtn) this.el.pvpRematchBtn.disabled = false;

    if (!res?.ok) {
      this.showToast(res?.error || 'Could not start rematch.', 'error');
      return;
    }

    if (res.status === 'created' && res.rematch_match) {
      this._stopRematchPolling();
      this.sound.playUpgrade();
      if (navigator.vibrate) navigator.vibrate([70, 40, 70]);
      this.el.pvpResultOverlay.classList.add('mw-hidden');
      this.enterFriendReadyRoom(res.rematch_match, res.my_slot || ctx.mySlot || 1);
      return;
    }

    this.rematchRequested = nextReq;
    this.rematchOppRequested = Boolean(ctx.mySlot === 1 ? res.p2_rematch : res.p1_rematch);
    if (nextReq) this.sound.playUpgrade();
    else this.sound.playToggleView();
    this._syncRematchUI();
  }

  async _handleCompetitiveEnd(didWin, ev = {}) {
    if (this.pvpResultReported) return;
    this.pvpResultReported = true;
    this.input.resetPointerState();

    const meta = this.sim.matchMeta || {};
    const mode = this.sim.matchMode;
    const duration = Math.max(1, Math.round(this.sim.elapsed));
    const oppName = meta.opponentName || 'Opponent';
    const oppMmr = meta.opponentMmr || 1000;

    if (this.pvpChannel && this.sim.isHumanPvp() && !didWin && ev.reason !== 'Forfeited match') {
      this.pvpChannel.sendDefeated(duration);
    }

    // Save match context for 1-Tap Rematch
    this.lastCompMatch = {
      mode,
      matchId: meta.matchId || null,
      mySlot: meta.mySlot || 1,
      opponentName: oppName,
      opponentMmr: oppMmr,
      mapIndex: this.sim.levelIndex,
      aiOpp:
        mode === 'ranked_ai'
          ? {
              name: oppName,
              mmr: oppMmr,
              tier: meta.opponentTier || getRankTier(oppMmr),
              unlocks: meta.oppUnlocks || { prism: false, drake: false, freeze: false },
            }
          : null,
    };
    this.rematchRequested = false;
    this.rematchOppRequested = false;

    // Update immediate local Head-to-Head preview (authoritative cloud H2H overlays below for human PvP!)
    const immediateH2h = this.online.recordLocalH2h(oppName, didWin, oppMmr, mode === 'ranked_ai');
    this._renderPvpH2hBanner(oppName, immediateH2h);

    // Populate immediate UI while RPC computes authoritative Elo delta
    const modeLabel = mode === 'pvp_friend' ? 'FRIEND MATCH' : mode === 'ranked_ai' ? 'RANKED AI' : 'RANKED PVP';
    this.el.pvpResultBadge.textContent = didWin ? `🏆 ${modeLabel} VICTORY!` : `💀 ${modeLabel} DEFEAT`;
    this.el.pvpResultBadge.className = `mw-badge-pill ${didWin ? 'mw-badge-win' : 'mw-badge-lose'}`;
    this.el.pvpResultTitle.textContent = didWin ? `${oppName} Defeated!` : 'Your Base Fell!';
    this.el.pvpResultSub.textContent = `${ev.reason ? ev.reason + ' • ' : ''}vs ${oppName} (${oppMmr} MMR) • ${this.sim.map.name}`;
    this.el.pvpEloDelta.textContent = 'Calculating...';
    this.el.pvpEloDelta.classList.remove('mw-elo-neg');
    this.el.pvpTimeVal.textContent = formatTimeShort(duration);

    const curProf = this.online.profile;
    const curMmr = this.online.getOverallMmr();
    const curTier = getRankTier(curMmr);
    this.el.pvpNewTierBadge.textContent = `${curTier.emoji} ${curTier.name}`;
    this.el.pvpNewMmrVal.textContent = `${curMmr} MMR`;
    this.el.pvpRecordVal.textContent = `${curProf?.pvp_wins || 0}-${curProf?.pvp_losses || 0}`;
    this.el.pvpRankedRecVal.textContent = `${curProf?.pvp_ranked_wins || 0}-${curProf?.pvp_ranked_losses || 0}`;

    this._hideAllOverlays();
    this.el.pvpResultOverlay.classList.remove('mw-hidden');
    this._syncRematchUI();

    let res = null;
    if (meta.isHumanPvp && meta.matchId) {
      const mySlot = meta.mySlot || 1;
      const winnerSlot = didWin ? mySlot : 3 - mySlot;
      res = await this.online.reportMatchResult(meta.matchId, winnerSlot, duration);
      // Start live Rematch polling while on the result screen
      if (!this.el.pvpResultOverlay.classList.contains('mw-hidden')) {
        this._startRematchPolling(meta.matchId, mySlot);
      }
    } else if (mode === 'ranked_ai') {
      res = await this.online.recordRankedAiResult(didWin, oppMmr, this.sim.levelIndex, duration);
    }

    // Close WebSocket shortly after notifying peer
    setTimeout(() => {
      if (this.pvpChannel && this.sim.phase !== PHASE.PLAYING) {
        this.pvpChannel.close();
        this.pvpChannel = null;
      }
    }, 600);

    if (res?.ok) {
      const delta = Number(res.my_elo_delta) || 0;
      const prof = res.profile || this.online.profile;
      const newMmr = Number(prof?.overall_mmr) || this.online.getOverallMmr();
      const newTier = getRankTier(newMmr);
      this.el.pvpEloDelta.textContent = `${delta >= 0 ? '+' : ''}${delta} MMR`;
      this.el.pvpEloDelta.classList.toggle('mw-elo-neg', delta < 0);
      this.el.pvpNewTierBadge.textContent = `${newTier.emoji} ${newTier.name}`;
      this.el.pvpNewTierBadge.style.background = newTier.bg;
      this.el.pvpNewTierBadge.style.color = newTier.color;
      this.el.pvpNewMmrVal.textContent = `${newMmr} MMR`;
      if (mode === 'ranked_ai') {
        this.el.pvpRecordVal.textContent = `${prof?.ai_ranked_wins || 0}-${prof?.ai_ranked_losses || 0} AI`;
      } else {
        this.el.pvpRecordVal.textContent = `${prof?.pvp_wins || 0}-${prof?.pvp_losses || 0}`;
      }
      this.el.pvpRankedRecVal.textContent = `${prof?.pvp_ranked_wins || 0}-${prof?.pvp_ranked_losses || 0}`;
      if (res.h2h) {
        this._renderPvpH2hBanner(res.h2h.opponent_name || oppName, res.h2h);
      }
      this.renderProfileSummary();
    } else {
      this.el.pvpEloDelta.textContent = didWin ? 'Victory!' : 'Defeat';
    }
  }

  toggleBuildTool(towerType) {
    if (this.tutorialActive && this.tutorialState) {
      if (this.tutorialState.step === 2 && towerType === 'coral') {
        this.uiState.selectedBuildType = 'coral';
        this.syncSelectionUI();
        return;
      }
      this.showToast('👆 Follow the highlighted tutorial step!', 'info');
      return;
    }

    this.input.resetPointerState();
    const wasViewingEnemy = this.uiState.viewingEnemy;
    if (wasViewingEnemy) {
      this.uiState.viewingEnemy = false;
    }
    this.uiState.selectedTowerId = null;
    // When returning from Enemy Base by tapping a Build button, ALWAYS select that tower (never toggle it off!)
    this.uiState.selectedBuildType =
      !wasViewingEnemy && this.uiState.selectedBuildType === towerType ? null : towerType;
    this.uiState.hoverTile = null;
    this.uiState.hoverPreview = null;
    this.syncSelectionUI();
    if (wasViewingEnemy) {
      this.syncHud(true);
    }
  }

  toggleEnemyView() {
    if (this.sim.phase !== PHASE.PLAYING) return;
    if (this.tutorialActive && this.tutorialState) {
      if (this.tutorialState.step !== 4) {
        this.showToast('👆 Follow the highlighted tutorial step!', 'info');
        return;
      }
    }
    const now = performance.now();
    if (now - this.viewToggledAt < 220) return;
    this.viewToggledAt = now;

    this.sound.unlock();
    this.sound.playToggleView();
    this.input.resetPointerState();
    this.uiState.viewingEnemy = !this.uiState.viewingEnemy;
    this.uiState.selectedTowerId = null;
    this.uiState.hoverTile = null;
    this.uiState.hoverPreview = null;
    this.syncSelectionUI();
    this.syncHud(true);

    if (this.tutorialActive && this.tutorialState && this.tutorialState.step === 4) {
      if (this.uiState.viewingEnemy) {
        this.tutorialState.enemySpied = true;
        this.el.tutTitle.textContent = '👀 Watching Enemy Base!';
        this.el.tutBody.innerHTML =
          'See your attackers pushing their maze? Tap <b>🏠 My Base</b> anytime to jump back and build!';
        this.el.tutActionsRow.classList.remove('mw-hidden');
        this.el.tutActionBtn.disabled = false;
        this.el.tutActionBtn.textContent = 'Got it! Almost Ready →';
      } else if (this.tutorialState.enemySpied) {
        this._applyTutorialStep(5);
      }
    }
  }

  upgradeSelectedTower() {
    if (!this.uiState.selectedTowerId) return;
    const res = this.sim.dispatchCommand(0, {
      type: CMD.UPGRADE_TOWER,
      towerId: this.uiState.selectedTowerId,
    });
    if (!res.ok) {
      this.sound.playInvalid();
      this.showToast(res.error || 'Cannot Upgrade!', 'error');
    } else {
      this.syncSelectionUI();
      this.hudDirty = true;
    }
  }

  sellSelectedTower() {
    if (!this.uiState.selectedTowerId) return;
    const res = this.sim.dispatchCommand(0, {
      type: CMD.SELL_TOWER,
      towerId: this.uiState.selectedTowerId,
    });
    if (res.ok) {
      this.uiState.selectedTowerId = null;
      this.syncSelectionUI();
      this.hudDirty = true;
    }
  }

  showToast(message, kind = 'error', durationMs = 1900) {
    const el = this.el.toastBanner;
    el.textContent = message;
    el.classList.remove('mw-hidden', 'mw-toast-info');
    if (kind === 'info') el.classList.add('mw-toast-info');
    if (this.toastTimeout) clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => {
      el.classList.add('mw-hidden');
    }, durationMs);
  }

  _hideAllOverlays() {
    this._clearSplashTimers();
    this._clearMatchCountdown();
    this._stopRematchPolling();
    this._splashActive = false;
    this._setScreenTheme('game');
    if (this.el.splashOverlay) this.el.splashOverlay.classList.add('mw-hidden');
    this.el.titleOverlay.classList.add('mw-hidden');
    if (this.el.levelsOverlay) this.el.levelsOverlay.classList.add('mw-hidden');
    this.el.rulesOverlay.classList.add('mw-hidden');
    if (this.el.mmrInfoOverlay) this.el.mmrInfoOverlay.classList.add('mw-hidden');
    if (this.el.tutorialOverlay) this.el.tutorialOverlay.classList.add('mw-hidden', 'mw-tut-blocking');
    if (this.el.tutInvitePill) this.el.tutInvitePill.classList.add('mw-hidden');
    this.el.mpOverlay.classList.add('mw-hidden');
    this.el.leaderboardOverlay.classList.add('mw-hidden');
    this.el.accountOverlay.classList.add('mw-hidden');
    this.el.infoOverlay.classList.add('mw-hidden');
    if (this.el.levelIntroOverlay) this.el.levelIntroOverlay.classList.add('mw-hidden');
    this.pausedByLevelIntro = false;
    this.pausedBySatchel = false;
    this.introPreviewLevelIndex = null;
    this.introBackTarget = null;
    this.el.pauseOverlay.classList.add('mw-hidden');
    if (this.el.itemSatchelOverlay) this.el.itemSatchelOverlay.classList.add('mw-hidden');
    this.el.levelClearOverlay.classList.add('mw-hidden');
    this.el.pvpResultOverlay.classList.add('mw-hidden');
    this.el.victoryOverlay.classList.add('mw-hidden');
    this.el.defeatOverlay.classList.add('mw-hidden');
  }

  syncSelectionUI() {
    for (const [type, btn] of Object.entries(this.el.buildButtons)) {
      btn.classList.toggle('mw-selected', !this.uiState.viewingEnemy && this.uiState.selectedBuildType === type);
    }

    const enemy = this.uiState.viewingEnemy;
    const oppLabel = this.sim.isCompetitiveMode()
      ? `${this.sim.matchMeta?.opponentName || 'Opponent'} (${this.sim.matchMeta?.opponentMmr || 1000})`
      : 'AI BASE';
    this.el.viewToggleBtn.classList.toggle('mw-viewing-enemy', enemy);
    this.el.viewToggleText.textContent = enemy
      ? 'My Base'
      : this.sim.isCompetitiveMode()
      ? `${this.sim.matchMeta?.opponentName || 'Rival'}`
      : 'Enemy Base';
    this.el.enemyBannerBtn.textContent = `WATCHING ${oppLabel.toUpperCase()} • Tap to Return to My Base`;
    this.el.enemyBannerBtn.classList.toggle('mw-hidden', !enemy);

    const tower = !enemy && this.uiState.selectedTowerId ? this.sim.getTowerById(0, this.uiState.selectedTowerId) : null;
    if (!tower) {
      this.el.towerContextBar.classList.add('mw-hidden');
      return;
    }

    const def = TOWERS[tower.type];
    const st = this.sim.getEffectiveTowerStats(tower);
    const upCost = getTowerUpgradeCost(tower.type, tower.level);
    const refund = Math.round(tower.investedGold * SELL_REFUND_RATE);
    const humanGold = this.sim.boards[0].gold;

    this.el.tbName.textContent = tower.empowered ? `✨ ${def.name}` : def.name;
    this.el.tbLevel.textContent = `Lv.${tower.level}/3`;

    let statStr = `DMG ${st.damage} • RNG ${st.range.toFixed(2)} • ${st.fireRate.toFixed(2)}/s`;
    if (tower.empowered) statStr += ' • Shrine +30%';
    else if (def.slowFactor > 0) statStr += ' • 35% Slow';
    this.el.tbStats.textContent = statStr;

    if (upCost === null) {
      this.el.tbUpgradeLabel.textContent = 'MAX';
      this.el.tbUpgradeCost.textContent = 'Lv.3';
      this.el.tbUpgradeBtn.disabled = true;
    } else {
      const nextBase = getTowerLevelStats(tower.type, tower.level + 1);
      const nextDmg = tower.empowered ? Math.round(nextBase.damage * 1.3) : nextBase.damage;
      this.el.tbUpgradeLabel.textContent = `⬆ Lv.${tower.level + 1} (${nextDmg})`;
      this.el.tbUpgradeCost.textContent = `${upCost}g`;
      this.el.tbUpgradeBtn.disabled = humanGold < upCost;
    }

    this.el.tbSellRefund.textContent = `+${refund}g`;
    this.el.towerContextBar.classList.remove('mw-hidden');
  }

  syncHud(force = false) {
    const human = this.sim.boards[0];
    const ai = this.sim.boards[1];

    // Per-board income countdown ring (20% faster 4.0s when Turbo Clock is active!)
    const interval = human.incomeInterval || INCOME_INTERVAL;
    const frac = Math.min(1, (human.incomeTimer || 0) / interval);
    const offset = RING_CIRCUMFERENCE * (1 - frac);
    this.el.incomeRingFg.style.strokeDasharray = `${RING_CIRCUMFERENCE.toFixed(2)}`;
    this.el.incomeRingFg.style.strokeDashoffset = `${offset.toFixed(2)}`;
    const secsLeft = Math.max(0.1, interval - (human.incomeTimer || 0));
    this.el.incomeSecVal.textContent = `${secsLeft.toFixed(1)}s`;
    if (this.el.incomeBox) {
      this.el.incomeBox.classList.toggle('mw-turbo-active', Boolean(human.turboClockActive));
    }

    // Live Glacier Freeze button state (smooth 60fps countdown / cooldown sweep!)
    if (this.el.hudFreezeBtn) {
      const unlocked = Boolean(human.freezeUnlocked);
      this.el.hudFreezeBtn.classList.toggle('mw-hidden', !unlocked);
      if (unlocked) {
        const isActive = human.freezeTimer > 0;
        const isCooling = !isActive && human.freezeCooldown > 0;
        this.el.hudFreezeBtn.classList.toggle('mw-pwr-active', isActive);
        this.el.hudFreezeBtn.classList.toggle('mw-pwr-cooling', isCooling);
        this.el.hudFreezeBtn.classList.toggle('mw-pwr-ready', !isActive && !isCooling);
        if (this.el.hudFreezeLabel) {
          this.el.hudFreezeLabel.textContent = isActive
            ? `${human.freezeTimer.toFixed(1)}s`
            : isCooling
            ? `${Math.ceil(human.freezeCooldown)}s`
            : `${human.freezeDuration}s`;
        }
        if (this.el.hudFreezeCdFill) {
          const cdPct = isCooling && human.freezeMaxCooldown > 0
            ? Math.min(100, Math.round((human.freezeCooldown / human.freezeMaxCooldown) * 100))
            : 0;
          this.el.hudFreezeCdFill.style.width = `${cdPct}%`;
        }
      }
    }

    if (!force && !this.hudDirty && this.sim.tick % 6 !== 0) return;
    this.hudDirty = false;

    // Sync Battle Items (Campaign) vs 1-Tap Match Power-Up (Multiplayer) button
    if (this.el.hudItemsBtn) {
      if (this.sim.isCompetitiveMode()) {
        const mi = human.matchItem;
        const pDef = mi ? POWERUPS[mi.id] : null;
        this.el.hudItemsBtn.classList.toggle('mw-hidden', !pDef);
        if (pDef) {
          if (this.el.hudItemsIcon) {
            this.el.hudItemsIcon.src = this.renderer.renderPowerIconDataUrl(pDef.id);
            this.el.hudItemsIcon.classList.remove('mw-hidden');
          }
          if (this.el.hudItemsEmoji) this.el.hudItemsEmoji.classList.add('mw-hidden');
          if (this.el.hudItemsCount) this.el.hudItemsCount.classList.add('mw-hidden');
          if (this.el.hudItemsLabel) {
            this.el.hudItemsLabel.textContent = mi.used ? 'Used' : pDef.shortName;
          }
          this.el.hudItemsBtn.classList.toggle('mw-pwr-used', Boolean(mi.used));
          this.el.hudItemsBtn.classList.remove('mw-pwr-empty');
        }
      } else {
        this.el.hudItemsBtn.classList.remove('mw-hidden', 'mw-pwr-used');
        const inv = this.sim.campaignPerks.inventory || {};
        const totalOwned = SINGLE_USE_POWERUP_IDS.reduce((sum, id) => sum + (inv[id] || 0), 0);
        if (this.el.hudItemsIcon) this.el.hudItemsIcon.classList.add('mw-hidden');
        if (this.el.hudItemsEmoji) this.el.hudItemsEmoji.classList.remove('mw-hidden');
        if (this.el.hudItemsLabel) this.el.hudItemsLabel.textContent = 'Items';
        if (this.el.hudItemsCount) {
          this.el.hudItemsCount.textContent = `${totalOwned}`;
          this.el.hudItemsCount.classList.toggle('mw-hidden', totalOwned <= 0);
        }
        this.el.hudItemsBtn.classList.toggle('mw-pwr-empty', totalOwned <= 0);
      }
    }

    // Active whole-level & freeze status pills on the board corner
    if (this.el.hudActiveBuffs) {
      const chips = [];
      if (human.freezeTimer > 0) {
        chips.push(
          `<span class="mw-buff-chip mw-buff-chip-freeze"><img src="${this.renderer.renderPowerIconDataUrl('freeze')}" alt="" />Frozen ${human.freezeTimer.toFixed(1)}s</span>`
        );
      }
      if (human.turboClockActive) {
        chips.push(
          `<span class="mw-buff-chip mw-buff-chip-turbo"><img src="${this.renderer.renderPowerIconDataUrl('turbo_clock')}" alt="" />Cash 4.0s</span>`
        );
      }
      if (human.doubleSpawnActive) {
        const mod = (human.doubleSpawnCounter || 0) % DOUBLE_SPAWN_EVERY;
        chips.push(
          `<span class="mw-buff-chip mw-buff-chip-double"><img src="${this.renderer.renderPowerIconDataUrl('double_spawn')}" alt="" />2× (${mod}/${DOUBLE_SPAWN_EVERY})</span>`
        );
      }
      this.el.hudActiveBuffs.innerHTML = chips.join('');
      this.el.hudActiveBuffs.classList.toggle('mw-hidden', chips.length === 0);
    }

    this.el.humanLivesVal.textContent = `${human.lives}`;
    this.el.aiLivesVal.textContent = `${ai.lives}`;
    if (this.sim.isCompetitiveMode()) {
      const badge =
        this.sim.matchMode === 'pvp_friend'
          ? 'FRIEND'
          : this.sim.matchMode === 'ranked_ai'
          ? 'RANKED'
          : 'PVP';
      this.el.levelPill.textContent = badge;
    } else {
      this.el.levelPill.textContent = `LV ${this.sim.map.level}/${TOTAL_LEVELS}`;
    }

    this.el.goldVal.textContent = `${Math.floor(human.gold)}`;
    this.el.incomeVal.textContent = `+${human.income}`;

    // Individual Attacker dock buttons + affordability dot on Attacker Stats/Upgrade button
    let anyUnitUpgradeReady = false;
    for (const [unitType, btn] of Object.entries(this.el.sendButtons)) {
      const def = ATTACKERS[unitType];
      if (!btn || (def.unlockable && !this.sim.campaignPerks.unlockedAttackers[unitType])) continue;
      const uLv = human.unitLevels[unitType] || 1;
      const tier = getUnitTier(uLv);
      const sendCost = getUnitSendCost(unitType, uLv);
      const upCost = getUnitUpgradeCost(unitType, uLv);
      if (upCost !== null && human.gold >= upCost) anyUnitUpgradeReady = true;

      btn.classList.toggle('mw-unaffordable', human.gold < sendCost);
      if (this.el.unitCostVals[unitType]) {
        this.el.unitCostVals[unitType].textContent = `${sendCost}g`;
      }
      if (this.el.incBadges[unitType]) {
        const inc = Math.round(def.incomeBonus * tier.incomeMult);
        this.el.incBadges[unitType].textContent = `+${inc}`;
      }
      const lvTag = this.el.unitLvTags[unitType];
      if (lvTag) {
        if (uLv > 1) {
          lvTag.textContent = `L${uLv}`;
          lvTag.classList.remove('mw-hidden');
        } else {
          lvTag.classList.add('mw-hidden');
        }
      }
      const icoKey = `attacker:${unitType}`;
      if (this.lastDockIconLevel[icoKey] !== uLv && this.renderer?.renderDockIconDataUrl) {
        this.lastDockIconLevel[icoKey] = uLv;
        const icoEl = btn.querySelector('.mw-unit-ico');
        const url = this.renderer.renderDockIconDataUrl('attacker', unitType, uLv);
        if (icoEl && url) icoEl.style.backgroundImage = `url("${url}")`;
      }
    }
    this.el.attackerUpgradeDot.classList.toggle('mw-hidden', !anyUnitUpgradeReady);
    this.el.attackerStatsBtn.classList.toggle('mw-stat-ready', anyUnitUpgradeReady);

    // Individual Tower Blueprint dock buttons + affordability dot on Defense Stats/Upgrade button
    let anyTowerUpgradeReady = false;
    for (const [towerType, btn] of Object.entries(this.el.buildButtons)) {
      const def = TOWERS[towerType];
      if (!btn || (def.unlockable && !this.sim.campaignPerks.unlockedTowers[towerType])) continue;
      const bpLv = human.towerBlueprints[towerType] || 1;
      const deployCost = getTowerDeployCost(towerType, bpLv);
      const bpCost = getTowerBlueprintUpgradeCost(towerType, bpLv);
      if (bpCost !== null && human.gold >= bpCost) anyTowerUpgradeReady = true;

      btn.classList.toggle('mw-unaffordable', human.gold < deployCost);
      if (this.el.towerCostVals[towerType]) {
        this.el.towerCostVals[towerType].textContent = `${deployCost}g`;
      }
      const lvTag = this.el.towerLvTags[towerType];
      if (lvTag) {
        if (bpLv > 1) {
          lvTag.textContent = `L${bpLv}`;
          lvTag.classList.remove('mw-hidden');
        } else {
          lvTag.classList.add('mw-hidden');
        }
      }
      const icoKey = `tower:${towerType}`;
      if (this.lastDockIconLevel[icoKey] !== bpLv && this.renderer?.renderDockIconDataUrl) {
        this.lastDockIconLevel[icoKey] = bpLv;
        const icoEl = btn.querySelector('.mw-unit-ico');
        const url = this.renderer.renderDockIconDataUrl('tower', towerType, bpLv);
        if (icoEl && url) icoEl.style.backgroundImage = `url("${url}")`;
      }
    }
    this.el.towerUpgradeDot.classList.toggle('mw-hidden', !anyTowerUpgradeReady);
    this.el.towerStatsBtn.classList.toggle('mw-stat-ready', anyTowerUpgradeReady);

    if (this.uiState.selectedTowerId) {
      const tower = this.sim.getTowerById(0, this.uiState.selectedTowerId);
      if (tower) {
        const upCost = getTowerUpgradeCost(tower.type, tower.level);
        this.el.tbUpgradeBtn.disabled = upCost === null || human.gold < upCost;
      }
    }
  }

  _processEvents() {
    const events = this.sim.consumeEvents();
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      switch (ev.type) {
        case 'tower_placed':
          if (ev.playerId === 0) this.sound.playPlace();
          this.hudDirty = true;
          break;
        case 'tower_upgraded':
          if (ev.playerId === 0) this.sound.playUpgrade();
          this.hudDirty = true;
          break;
        case 'tower_sold':
          if (ev.playerId === 0) this.sound.playSell();
          this.hudDirty = true;
          break;
        case 'unit_type_upgraded':
          if (ev.playerId === 0) this.sound.playTechUpgrade();
          else {
            const def = ATTACKERS[ev.unitType];
            const oppTag = this.sim.isCompetitiveMode() ? this.sim.matchMeta?.opponentName || 'Opponent' : 'AI';
            this.showToast(`⚠️ ${oppTag} upgraded ${def ? def.shortName : 'Unit'} to Lv.${ev.level}!`, 'error');
          }
          this.hudDirty = true;
          break;
        case 'tower_blueprint_upgraded':
          if (ev.playerId === 0) this.sound.playTechUpgrade();
          this.hudDirty = true;
          break;
        case 'attacker_sent':
          if (ev.senderId === 0) this.sound.playSend();
          this.hudDirty = true;
          break;
        case 'boss_sent':
          this.sound.playBossSpawn();
          if (ev.senderId === 0) {
            const oppTag = this.sim.isCompetitiveMode() ? this.sim.matchMeta?.opponentName || 'Opponent' : 'AI';
            this.showToast(`👑 King Wishe Boss sent at ${oppTag}! (-3 ❤️)`, 'info');
          } else {
            this.showToast(`⚠️ INCOMING KING WISHE BOSS! (-3 ❤️)`, 'error');
          }
          this.hudDirty = true;
          break;
        case 'tower_fired':
          if ((ev.playerId === 0 && !this.uiState.viewingEnemy) || (ev.playerId === 1 && this.uiState.viewingEnemy)) {
            this.sound.playFire(ev.towerType);
          }
          break;
        case 'attacker_killed':
          if (ev.playerId === 0) this.sound.playKill();
          this.hudDirty = true;
          break;
        case 'income_tick':
          this.sound.playIncome();
          this.el.goldBox.classList.add('mw-gold-pop');
          setTimeout(() => this.el.goldBox.classList.remove('mw-gold-pop'), 220);
          this.hudDirty = true;
          break;
        case 'life_lost': {
          const isHuman = ev.playerId === 0;
          this.sound.playLifeLost(isHuman);
          const pill = isHuman ? this.el.humanLivesPill : this.el.aiLivesPill;
          pill.classList.remove('mw-pulse-hit');
          void pill.offsetWidth;
          pill.classList.add('mw-pulse-hit');
          if (isHuman && this.uiState.viewingEnemy) {
            this.showToast(`⚠️ Your base leaked -${ev.dmgLives} ❤️! (${ev.livesLeft} left)`, 'error');
          }
          this.hudDirty = true;
          break;
        }
        case 'power_freeze':
          this.sound.playFreeze();
          if (ev.playerId === 0) {
            this.showToast(`❄️ Glacier Freeze! Attackers frozen for ${ev.duration}s`, 'info', 2200);
          } else {
            this.showToast(`❄️ Opponent activated Glacier Freeze!`, 'info', 2000);
          }
          this.hudDirty = true;
          break;
        case 'power_used': {
          const pDef = POWERUPS[ev.itemId];
          if (ev.itemId === 'nuke') this.sound.playNuke();
          else if (ev.itemId === 'overclock') this.sound.playOverclock();
          else this.sound.playPowerUp();
          if (ev.playerId === 0 && pDef) {
            if (ev.itemId === 'nuke') {
              this.showToast(`☢️ Abyssal Nuke wiped ${ev.wipedCount || 0} attackers!`, 'info', 2400);
            } else if (ev.itemId === 'overclock') {
              this.showToast(`⚡ Tower Overclock upgraded ${ev.upgraded || 0} towers!`, 'info', 2400);
            } else {
              this.showToast(`✨ ${pDef.name} activated for this level!`, 'info', 2400);
            }
          } else if (pDef) {
            this.showToast(`⚠️ Opponent activated ${pDef.name}!`, 'error', 2200);
          }
          this.hudDirty = true;
          break;
        }
        case 'level_clear':
          this.sound.playLevelClear();
          this._showLevelClearOverlay();
          break;
        case 'campaign_victory':
          this.sound.playVictory();
          this._showVictoryOverlay();
          break;
        case 'game_defeat':
          this.sound.playDefeat();
          this._showDefeatOverlay();
          break;
        case 'match_victory':
          this.sound.playVictory();
          this._handleCompetitiveEnd(true, ev);
          break;
        case 'match_defeat':
          this.sound.playDefeat();
          this._handleCompetitiveEnd(false, ev);
          break;
      }
    }
  }

  _renderLevelMedalCard(prefix, { runGrade, clearSec, livesLost, mmrDelta = 0, medalUpgraded = false, prevTier = null, bestTier = null, syncing = false, signedIn = true }) {
    const isWin = prefix === 'win';
    const card = isWin ? this.el.winMedalShowcase : this.el.clearMedalShowcase;
    const icoEl = isWin ? this.el.winMedalIcon : this.el.clearMedalIcon;
    const tierEl = isWin ? this.el.winMedalTierName : this.el.clearMedalTierName;
    const scoreEl = isWin ? this.el.winMedalScoreTag : this.el.clearMedalScoreTag;
    const breakEl = isWin ? this.el.winMedalBreakdown : this.el.clearMedalBreakdown;
    const mmrEl = isWin ? this.el.winMedalMmrPill : this.el.clearMedalMmrPill;
    if (!card || !runGrade) return;

    const meta = getLevelMedalMeta(runGrade.tier);
    card.className = `mw-medal-showcase mw-medal-${meta.id}`;
    // Replay celebratory slam animation cleanly
    card.style.animation = 'none';
    void card.offsetWidth;
    card.style.animation = '';

    if (icoEl) icoEl.textContent = meta.emoji;
    if (tierEl) tierEl.textContent = isWin ? `WORLD 10 ${meta.name.toUpperCase()}` : `${meta.name.toUpperCase()} RANK`;
    if (scoreEl) scoreEl.textContent = `${runGrade.rating}/100`;

    const leakLabel = livesLost === 0 ? '0 leaks' : `${livesLost} leak${livesLost === 1 ? '' : 's'}`;
    if (breakEl) {
      breakEl.textContent = `⚡ ${formatTimeShort(clearSec)} (${runGrade.speedPts} Spd) • 🛡️ ${leakLabel} (${runGrade.defensePts} Def)`;
    }

    if (mmrEl) {
      mmrEl.classList.remove('mw-mmr-claimed');
      if (syncing) {
        mmrEl.textContent = `✨ Grading ${meta.name} (+${meta.mmr} MMR max)...`;
      } else if (!signedIn) {
        mmrEl.textContent = `🏅 ${meta.name} (+${meta.mmr} MMR with Account)`;
      } else if (mmrDelta > 0 && prevTier) {
        const prevMeta = getLevelMedalMeta(prevTier);
        mmrEl.textContent = `⬆️ ${prevMeta.name} → ${meta.name}! +${mmrDelta} MMR`;
      } else if (mmrDelta > 0) {
        mmrEl.textContent = `🎉 NEW ${meta.name.toUpperCase()}! +${mmrDelta} MMR`;
      } else {
        const heldMeta = getLevelMedalMeta(bestTier || meta.id);
        const nextMedal = getNextLevelMedal(heldMeta.id);
        mmrEl.classList.add('mw-mmr-claimed');
        if (nextMedal) {
          mmrEl.textContent = `✓ ${heldMeta.name} Claimed (+0 MMR • ${nextMedal.minRating}+ for ${nextMedal.emoji} +${nextMedal.mmr - heldMeta.mmr})`;
        } else {
          mmrEl.textContent = `💎 Max Platinum Already Claimed (+0 MMR)`;
        }
      }
    }
  }

  _showLevelClearOverlay() {
    this.input.resetPointerState();
    const human = this.sim.boards[0];
    const nextMap = MAPS[this.sim.levelIndex + 1];
    const startGoldNext = START_GOLD + this.sim.campaignPerks.bonusStartGold;
    const clearSec = Math.max(1, Math.round(this.sim.elapsed));
    const livesLost = Math.max(0, (human.livesAtStart || human.lives) - human.lives);
    const flawless = Boolean(this.sim.lastClearFlawless);
    const runGrade = gradeLevelClear(this.sim.map.level, clearSec, livesLost, human.lives);

    this.el.clearTitle.textContent = `${this.sim.map.name} Cleared!`;
    this.el.clearLivesVal.textContent = `❤️ ${human.lives}`;
    this.el.clearStartGoldVal.textContent = `💰 ${startGoldNext}g`;
    this.el.clearKillsVal.textContent = `${human.kills}`;
    this.el.clearLivesTile.classList.remove('mw-stat-boosted', 'mw-stat-cost');
    this.el.clearGoldTile.classList.toggle('mw-stat-boosted', flawless);

    if (this.el.clearFlawlessBadge) {
      this.el.clearFlawlessBadge.textContent = `🛡️ Flawless! +${FLAWLESS_CLEAR_GOLD} Start Coins`;
      this.el.clearFlawlessBadge.classList.toggle('mw-hidden', !flawless);
    }

    if (this.el.clearRankBadge) {
      this.el.clearRankBadge.classList.add('mw-hidden');
    }

    // Immediately show the fun animated Bronze/Silver/Gold/Platinum medal card!
    const preBest = this.online.getLevelBestRecord(this.sim.map.level);
    this._renderLevelMedalCard('clear', {
      runGrade,
      clearSec,
      livesLost,
      mmrDelta: Math.max(0, runGrade.mmr - (preBest.cleared ? preBest.mmr : 0)),
      prevTier: preBest.cleared ? preBest.tier : null,
      bestTier: preBest.cleared && preBest.mmr >= runGrade.mmr ? preBest.tier : runGrade.tier,
      syncing: this.online.isSignedIn(),
      signedIn: this.online.isSignedIn(),
    });

    this.online
      .recordCampaignClear(
        this.sim.map.level,
        clearSec,
        human.lives,
        {
          prism: this.sim.campaignPerks.unlockedTowers.prism,
          drake: this.sim.campaignPerks.unlockedAttackers.drake,
          freeze: this.sim.campaignPerks.freezeUnlocked,
        },
        livesLost
      )
      .then((res) => {
        if (res?.ok) {
          this._renderLevelMedalCard('clear', {
            runGrade,
            clearSec,
            livesLost,
            mmrDelta: Number(res.mmr_delta) || 0,
            medalUpgraded: Boolean(res.medal_upgraded),
            prevTier: res.prev_tier || null,
            bestTier: res.best_medal?.tier || runGrade.tier,
            syncing: false,
            signedIn: true,
          });
          if (this.el.clearRankBadge) {
            if (res.is_new_pb) {
              this.el.clearRankBadge.textContent = `⚡ NEW SPEED PB! ${formatTimeShort(clearSec)}`;
              this.el.clearRankBadge.classList.remove('mw-hidden');
            } else {
              this.el.clearRankBadge.classList.add('mw-hidden');
            }
          }
        } else {
          const loc = res?.local;
          this._renderLevelMedalCard('clear', {
            runGrade,
            clearSec,
            livesLost,
            mmrDelta: loc?.localMmrDelta || 0,
            medalUpgraded: Boolean(loc?.medalUpgraded),
            prevTier: loc?.prevTier || null,
            bestTier: loc?.bestMedal?.tier || runGrade.tier,
            syncing: false,
            signedIn: this.online.isSignedIn(),
          });
        }
      });

    if (nextMap) {
      this.el.nextLevelKicker.textContent = `UP NEXT • LEVEL ${nextMap.level} / ${TOTAL_LEVELS}`;
      this.el.nextLevelName.textContent = nextMap.name;
      this.el.nextLevelTag.textContent = nextMap.challenge;
    }

    // Lock Continue button until player picks 1 Victory Loot Reward!
    this.el.nextLevelBtn.disabled = true;
    this.el.nextLevelBtn.classList.remove('mw-next-ready');
    this.el.nextLevelBtn.textContent = '🎁 Pick a Loot Reward Above';
    this.el.lootHeading.innerHTML = '<span>🎁</span> Pick 1 Victory Loot Reward!';

    // Render Core Loot Cards (top 3) + ALL Power-Up Loot Cards cleanly below!
    const coreGrid = this.el.lootCardsGrid;
    const powerGrid = this.el.lootPowerGrid;
    coreGrid.innerHTML = '';
    if (powerGrid) powerGrid.innerHTML = '';

    const choices = this.sim.pendingLootChoices || [];
    const coreChoices = choices.filter((c) => c.group !== 'power');
    const powerChoices = choices.filter((c) => c.group === 'power');

    const scrollContainer = this.el.levelClearCard || this.el.levelClearOverlay;
    let lastScrollDragAt = 0;

    const attachPickHandlers = (card, choice, cantAffordLives) => {
      let startX = 0;
      let startY = 0;
      let startScrollTop = 0;
      let didDrag = false;

      card.addEventListener(
        'touchstart',
        (e) => {
          const t = e.touches && e.touches[0];
          if (!t) return;
          startX = t.clientX;
          startY = t.clientY;
          startScrollTop = scrollContainer ? scrollContainer.scrollTop : 0;
          didDrag = false;
        },
        { passive: true }
      );

      card.addEventListener(
        'touchmove',
        (e) => {
          const t = e.touches && e.touches[0];
          if (!t) return;
          const dx = Math.abs(t.clientX - startX);
          const dy = Math.abs(t.clientY - startY);
          const curScroll = scrollContainer ? scrollContainer.scrollTop : 0;
          if (dx > 8 || dy > 8 || Math.abs(curScroll - startScrollTop) > 2) {
            didDrag = true;
          }
        },
        { passive: true }
      );

      card.addEventListener(
        'touchend',
        () => {
          const curScroll = scrollContainer ? scrollContainer.scrollTop : 0;
          if (didDrag || Math.abs(curScroll - startScrollTop) > 2) {
            didDrag = true;
            lastScrollDragAt = performance.now();
          }
        },
        { passive: true }
      );

      card.addEventListener(
        'touchcancel',
        () => {
          didDrag = true;
          lastScrollDragAt = performance.now();
        },
        { passive: true }
      );

      card.addEventListener('click', (e) => {
        if (didDrag || performance.now() - lastScrollDragAt < 350) {
          didDrag = false;
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        if (cantAffordLives) return;
        this._handleLootPick(choice, card);
      });
    };

    const renderUniformLootCard = (choice, targetGrid) => {
      const lifeCost = Number(choice.lifeCost) || 0;
      const isLocked = Boolean(choice.locked);
      const cantAffordLives = !isLocked && lifeCost > 0 && human.lives <= lifeCost;
      const isDisabled = isLocked || cantAffordLives;

      const card = document.createElement('button');
      card.type = 'button';
      card.className = `mw-loot-card${isLocked ? ' mw-loot-locked' : cantAffordLives ? ' mw-loot-unaffordable' : ''}`;
      card.dataset.lootId = choice.id;
      card.disabled = isDisabled;
      if (!isLocked) {
        card.style.background = `linear-gradient(180deg, ${choice.bgGrad[0]} 0%, ${choice.bgGrad[1]} 100%)`;
      }

      let footerPillHtml = '';
      if (isLocked) {
        footerPillHtml = `<span class="mw-loot-lock-pill">${choice.lockLabel || '🔒 Locked'}</span>`;
      } else if (lifeCost > 0) {
        footerPillHtml = `<span class="mw-loot-cost${cantAffordLives ? ' mw-loot-cost-locked' : ''}">${
          cantAffordLives ? `Need ${lifeCost + 1}+ ❤️` : `Costs -${lifeCost} ❤️`
        }</span>`;
      } else if (choice.ownedCount > 0) {
        footerPillHtml = `<span class="mw-loot-owned-tag">Own ×${choice.ownedCount}</span>`;
      }

      const lockArtOverlay = isLocked ? `<span class="mw-loot-lock-overlay" aria-hidden="true">${choice.badge === 'MAXED' ? '✓' : '🔒'}</span>` : '';

      card.innerHTML = `
        <span class="mw-loot-badge" style="background:${isLocked ? '#64748b' : choice.accent}">${choice.badge}</span>
        <span class="mw-loot-art-wrap">
          <canvas class="mw-loot-art" width="128" height="128"></canvas>
          ${lockArtOverlay}
        </span>
        <span class="mw-loot-title">${choice.title}</span>
        <span class="mw-loot-sub">${choice.subtitle}</span>
        ${footerPillHtml}
      `;
      targetGrid.appendChild(card);
      this.renderer.renderLootArt(card.querySelector('canvas'), choice.art);
      attachPickHandlers(card, choice, isDisabled);
    };

    coreChoices.forEach((choice) => renderUniformLootCard(choice, coreGrid));

    if (powerGrid) {
      if (this.el.lootPowerHeading) {
        this.el.lootPowerHeading.classList.toggle('mw-hidden', powerChoices.length === 0);
      }
      powerChoices.forEach((choice) => renderUniformLootCard(choice, powerGrid));
    }

    this._hideAllOverlays();
    this.el.levelClearOverlay.classList.remove('mw-hidden');

    // Replay bouncy card entrance & launch full-screen celebratory confetti!
    this.el.levelClearCard.style.animation = 'none';
    void this.el.levelClearCard.offsetWidth;
    this.el.levelClearCard.style.animation = '';
    this.victoryFx.clear();
    this.victoryFx.launchVictoryConfetti();
  }

  _handleLootPick(choice, cardEl) {
    if (this.sim.claimedLootChoice) return;
    if (this.sim.selectedLootChoice && this.sim.selectedLootChoice.id === choice.id) return;
    this.sound.unlock();
    const res = this.sim.selectLootChoice(choice.id);
    if (!res.ok) {
      this.sound.playInvalid();
      this.showToast(res.error || 'Cannot select loot!', 'error');
      return;
    }

    this.sound.playLootClaim();

    // Highlight newly selected card with ✓ SELECTED badge while keeping all other cards clickable to switch!
    const lootRoot = this.el.levelClearCard || this.el.lootCardsGrid;
    const allCards = lootRoot.querySelectorAll('.mw-loot-card');
    allCards.forEach((el) => {
      el.classList.remove('mw-loot-picked', 'mw-loot-dimmed');
      const oldStamp = el.querySelector('.mw-loot-stamp');
      if (oldStamp) oldStamp.remove();
      if (el === cardEl) {
        el.classList.add('mw-loot-picked');
        const stamp = document.createElement('span');
        stamp.className = 'mw-loot-stamp';
        stamp.textContent = '✓ SELECTED';
        el.appendChild(stamp);
      } else {
        el.classList.add('mw-loot-dimmed');
      }
    });

    // Fire celebratory hearts / coins / electric stars right from the selected card!
    const rect = cardEl.getBoundingClientRect();
    this.victoryFx.launchLootBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, choice.kind);

    // Live-preview updated stat tiles cleanly (resetting any previous selection's preview!)
    const lifeCost = Number(choice.lifeCost) || 0;
    const flawless = Boolean(this.sim.lastClearFlawless);
    this.el.clearLivesVal.textContent = `❤️ ${res.previewLives}`;
    this.el.clearStartGoldVal.textContent = `💰 ${res.previewStartGold}g`;
    this.el.clearLivesTile.classList.remove('mw-stat-boosted', 'mw-stat-cost');
    this.el.clearGoldTile.classList.remove('mw-stat-boosted');
    if (choice.kind === 'lives') {
      void this.el.clearLivesTile.offsetWidth;
      this.el.clearLivesTile.classList.add('mw-stat-boosted');
    } else if (lifeCost > 0) {
      void this.el.clearLivesTile.offsetWidth;
      this.el.clearLivesTile.classList.add('mw-stat-cost');
    }
    if (choice.kind === 'gold' || flawless) {
      void this.el.clearGoldTile.offsetWidth;
      this.el.clearGoldTile.classList.add('mw-stat-boosted');
    }

    // Update heading & enable Continue button (locks in selection when tapped!)
    this.el.lootHeading.innerHTML = '<span>✨</span> Selected — Tap any to switch!';

    const nextMap = MAPS[this.sim.levelIndex + 1];
    this.el.nextLevelBtn.disabled = false;
    this.el.nextLevelBtn.classList.add('mw-next-ready');
    this.el.nextLevelBtn.textContent = nextMap ? `▶ Continue to Level ${nextMap.level} →` : '▶ Continue →';
  }

  _showVictoryOverlay() {
    const human = this.sim.boards[0];
    const clearSec = Math.max(1, Math.round(this.sim.elapsed));
    const livesLost = Math.max(0, (human.livesAtStart || human.lives) - human.lives);
    const runGrade = gradeLevelClear(this.sim.map.level, clearSec, livesLost, human.lives);

    this.el.winLivesVal.textContent = `❤️ ${human.lives}`;
    this.el.winKillsVal.textContent = `${this.sim.totalKills}`;
    this.el.winSentVal.textContent = `${this.sim.totalSent}`;

    const preBest = this.online.getLevelBestRecord(this.sim.map.level);
    this._renderLevelMedalCard('win', {
      runGrade,
      clearSec,
      livesLost,
      mmrDelta: Math.max(0, runGrade.mmr - (preBest.cleared ? preBest.mmr : 0)),
      prevTier: preBest.cleared ? preBest.tier : null,
      bestTier: preBest.cleared && preBest.mmr >= runGrade.mmr ? preBest.tier : runGrade.tier,
      syncing: this.online.isSignedIn(),
      signedIn: this.online.isSignedIn(),
    });

    if (this.el.campaignWinRankBadge) {
      this.el.campaignWinRankBadge.classList.add('mw-hidden');
    }
    this.online
      .recordCampaignClear(
        this.sim.map.level,
        clearSec,
        human.lives,
        {
          prism: this.sim.campaignPerks.unlockedTowers.prism,
          drake: this.sim.campaignPerks.unlockedAttackers.drake,
          freeze: this.sim.campaignPerks.freezeUnlocked,
        },
        livesLost
      )
      .then((res) => {
        if (res?.ok) {
          this._renderLevelMedalCard('win', {
            runGrade,
            clearSec,
            livesLost,
            mmrDelta: Number(res.mmr_delta) || 0,
            medalUpgraded: Boolean(res.medal_upgraded),
            prevTier: res.prev_tier || null,
            bestTier: res.best_medal?.tier || runGrade.tier,
            syncing: false,
            signedIn: true,
          });
          if (this.el.campaignWinRankBadge && res.profile) {
            this.el.campaignWinRankBadge.textContent = `🏅 Campaign ${res.profile.campaign_score}/${MAX_CAMPAIGN_MEDAL_MMR} MMR • Total ${res.profile.overall_mmr} MMR`;
            this.el.campaignWinRankBadge.classList.remove('mw-hidden');
          }
        } else {
          const loc = res?.local;
          this._renderLevelMedalCard('win', {
            runGrade,
            clearSec,
            livesLost,
            mmrDelta: loc?.localMmrDelta || 0,
            medalUpgraded: Boolean(loc?.medalUpgraded),
            prevTier: loc?.prevTier || null,
            bestTier: loc?.bestMedal?.tier || runGrade.tier,
            syncing: false,
            signedIn: this.online.isSignedIn(),
          });
        }
      });

    this._hideAllOverlays();
    this.el.victoryOverlay.classList.remove('mw-hidden');
  }

  _showDefeatOverlay() {
    this.el.defeatSummary.textContent = `Fell on Level ${this.sim.map.level} — ${this.sim.map.name}`;
    this.el.defeatLevelVal.textContent = `${this.sim.map.level} / ${TOTAL_LEVELS}`;
    this.el.defeatKillsVal.textContent = `${this.sim.totalKills}`;
    this.el.defeatSentVal.textContent = `${this.sim.totalSent}`;
    this._hideAllOverlays();
    this.el.defeatOverlay.classList.remove('mw-hidden');
  }

  _frame(now) {
    const rawDt = Math.min(MAX_FRAME_DT, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (this.uiState.invalidFlash && this.uiState.invalidFlash.timer > 0) {
      this.uiState.invalidFlash.timer = Math.max(0, this.uiState.invalidFlash.timer - rawDt);
    }

    if (this.sim.phase === PHASE.PLAYING && !this.sim.paused) {
      if (this.tutorialActive) {
        if (this.tutorialSimRunning) {
          this.accumulator += rawDt;
          while (this.accumulator >= FIXED_DT) {
            // Keep practice boards safe so tutorial never ends early
            if (this.sim.boards[0].lives < 5) this.sim.boards[0].lives = 20;
            if (this.sim.boards[1].lives < 5) this.sim.boards[1].lives = 20;
            this.sim.step(FIXED_DT);
            this.accumulator -= FIXED_DT;
          }
          if (
            this.tutorialState &&
            this.tutorialState.step === 3 &&
            !this.tutorialState.payoutSeen &&
            this.sim.boards[0].incomeTicks > this.tutorialState.startIncomeTicks
          ) {
            this.tutorialState.payoutSeen = true;
            this.el.tutProgressPill.textContent = `✅ Paid +${this.sim.boards[0].income}g! More attackers = more gold!`;
          }
        } else {
          this.accumulator = 0;
        }
        this._processEvents();
        this.syncHud(false);
      } else {
        this.accumulator += rawDt;
        while (this.accumulator >= FIXED_DT) {
          this.ai.update(this.sim, FIXED_DT);
          this.sim.step(FIXED_DT);
          this.accumulator -= FIXED_DT;
        }

        // Live Human PvP: 2.0s board heartbeat + opponent disconnect watchdog
        if (this.sim.isHumanPvp() && this.pvpChannel) {
          this.pvpSyncAccum += rawDt;
          if (this.pvpSyncAccum >= 2.0) {
            this.pvpSyncAccum = 0;
            this.pvpChannel.sendSync(this.sim.getLocalBoardSyncSnapshot());
          }
          const silentMs = this.pvpChannel.msSinceLastRemote();
          if (silentMs > 22000 && this.sim.elapsed > 10) {
            this.sim.forceMatchOutcome(true, 'Opponent disconnected');
          } else if (silentMs > 9000 && this.sim.elapsed > 6 && this.el.pvpConnBanner) {
            const secsLeft = Math.max(1, Math.ceil((22000 - silentMs) / 1000));
            this.el.pvpConnBanner.textContent = `📡 Waiting for opponent... (${secsLeft}s)`;
            this.el.pvpConnBanner.classList.remove('mw-hidden');
          } else if (silentMs <= 9000 && this.pvpChannel.joined && this.el.pvpConnBanner) {
            this.el.pvpConnBanner.classList.add('mw-hidden');
          }
        }

        this._processEvents();
        this.syncHud(false);
      }
    }

    this.renderer.render(this.sim, this.uiState, rawDt);
    this.victoryFx.stepAndRender(rawDt);
    if (this.titleHero && !this.el.titleOverlay.classList.contains('mw-hidden')) {
      this.titleHero.stepAndRender(rawDt);
    }
    requestAnimationFrame((t) => this._frame(t));
  }
}

new MazeWarsApp();
