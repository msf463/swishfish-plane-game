// SwishFish Maze Wars — Main Orchestrator & 60Hz Fixed-Timestep Game Loop

import {
  FIXED_DT,
  MAX_FRAME_DT,
  START_GOLD,
  INCOME_INTERVAL,
  SELL_REFUND_RATE,
  TOTAL_LEVELS,
  CMD,
  PHASE,
  TOWERS,
  TOWER_LIST,
  ATTACKERS,
  ATTACKER_LIST,
  UNIT_LEVEL_TIERS,
  getTowerLevelStats,
  getTowerUpgradeCost,
  getTowerBlueprintUpgradeCost,
  getTowerDeployCost,
  getUnitTier,
  getUnitUpgradeCost,
} from './constants.js?v=11';
import { MAPS } from './maps.js';
import { GameSimulation } from './simulation.js?v=11';
import { AIController, buildRankedAiProfile } from './ai.js?v=10';
import { SoundEngine } from './audio.js?v=10';
import { AssetManager } from './assets.js';
import { GameRenderer } from './renderer.js?v=10';
import { InputController } from './input.js';
import {
  MazeOnlineClient,
  RealtimeMatchChannel,
  getRankTier,
  getNextRankTier,
  pickRankedAiOpponent,
  formatTimeShort,
} from './online.js?v=14';

const RING_CIRCUMFERENCE = 2 * Math.PI * 11;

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
 * Full-Screen Animated Cartoon Ocean-Sky Background for the Title Screen:
 * Sunlit sky rays, drifting fluffy clouds, layered turquoise-to-deep-ocean waves,
 * swaying coral/kelp silhouettes, shimmering bubbles, and playful SwishFish characters!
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
    this.sprites = {};
    this.bubbles = Array.from({ length: 28 }, (_, i) => ({
      x: (i * 47 + 19) % 420,
      y: (i * 61 + 30) % 860,
      r: 2.4 + (i % 5) * 1.5,
      spd: 18 + (i % 6) * 7,
      wob: i * 1.25,
    }));
    this.clouds = [
      { x: 48, y: 54, s: 1.05, spd: 8.5 },
      { x: 290, y: 38, s: 1.2, spd: 6.0 },
      { x: 175, y: 92, s: 0.82, spd: 10.5 },
      { x: 340, y: 126, s: 0.72, spd: 7.5 },
    ];
    this._buildSprites();
  }

  _buildSprites() {
    if (!this.renderer || typeof document === 'undefined') return;
    const specs = [
      ['coral', 'tower', 'coral', 2],
      ['prism', 'tower', 'prism', 2],
      ['storm', 'tower', 'storm', 2],
      ['rex', 'tower', 'rex', 2],
      ['fry', 'attacker', 'fry', 2],
      ['rider', 'attacker', 'rider', 2],
      ['drake', 'attacker', 'drake', 2],
    ];
    for (const [key, kind, id, lv] of specs) {
      const c = document.createElement('canvas');
      c.width = 96;
      c.height = 96;
      this.renderer.renderPortrait(c, kind, id, lv);
      this.sprites[key] = c;
    }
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
  }

  _drawBadgeSprite(ctx, key, cx, cy, size, rot = 0, alpha = 0.94) {
    const img = this.sprites[key];
    if (!img) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#0c2d48';
    ctx.stroke();
    ctx.clip();
    ctx.drawImage(img, -size * 0.5, -size * 0.5, size, size);
    ctx.restore();
  }

  stepAndRender(dt) {
    if (!this.ctx) return;
    this._syncSize();
    this.t += dt;
    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;
    const horizon = h * 0.27;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // 1. Full-screen sunny sky-to-deep-reef gradient
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#38bdf8');
    bg.addColorStop(0.24, '#0ea5e9');
    bg.addColorStop(0.54, '#0284c7');
    bg.addColorStop(0.82, '#035388');
    bg.addColorStop(1, '#072442');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // 2. Rotating sunlit god-rays from top sky
    ctx.save();
    ctx.translate(w * 0.5, -24);
    for (let i = -3; i <= 3; i++) {
      ctx.save();
      ctx.rotate(i * 0.24 + Math.sin(this.t * 0.35 + i) * 0.035);
      ctx.fillStyle = 'rgba(254, 249, 195, 0.10)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-32, h * 0.95);
      ctx.lineTo(32, h * 0.95);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // 3. Drifting cartoon clouds across the upper sky
    for (const cl of this.clouds) {
      cl.x += cl.spd * dt;
      if (cl.x > w + 70) cl.x = -70;
      ctx.save();
      ctx.translate(cl.x, cl.y);
      ctx.scale(cl.s, cl.s);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.arc(-16, 3, 12, 0, Math.PI * 2);
      ctx.arc(0, -4, 16, 0, Math.PI * 2);
      ctx.arc(17, 3, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 4. Layered animated ocean waves cascading down the screen
    const drawWave = (yBase, amp, freq, phase, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + 10; x += 10) {
        const y = yBase + Math.sin(x * freq + this.t * phase) * amp;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    };
    drawWave(horizon, 7, 0.022, 1.4, 'rgba(56, 189, 248, 0.42)');
    drawWave(horizon + 26, 6, 0.026, -1.9, 'rgba(14, 165, 233, 0.45)');
    drawWave(h * 0.56, 8, 0.019, 1.5, 'rgba(3, 105, 161, 0.48)');
    drawWave(h * 0.76, 7, 0.024, -1.7, 'rgba(7, 56, 98, 0.62)');
    drawWave(h * 0.90, 5, 0.03, 2.0, 'rgba(6, 32, 61, 0.85)');

    // 5. Gentle swaying seafloor kelp silhouettes along the bottom edges
    const kelpSpots = [24, 58, w - 58, w - 22];
    ctx.strokeStyle = 'rgba(13, 148, 136, 0.35)';
    ctx.lineCap = 'round';
    for (let k = 0; k < kelpSpots.length; k++) {
      const kx = kelpSpots[k];
      const kh = 54 + (k % 2) * 24;
      const sway = Math.sin(this.t * 1.6 + k * 1.4) * 10;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(kx, h + 4);
      ctx.quadraticCurveTo(kx + sway, h - kh * 0.55, kx - sway * 0.5, h - kh);
      ctx.stroke();
    }

    // 6. Rising sparkling bubbles across the whole ocean
    for (const b of this.bubbles) {
      b.y -= b.spd * dt;
      if (b.y < -12) {
        b.y = h + 10;
        b.x = (b.x + 89) % w;
      }
      const bx = b.x + Math.sin(this.t * 2.0 + b.wob) * 5;
      ctx.beginPath();
      ctx.arc(bx, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(224, 242, 254, 0.26)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // 7. Playful SwishFish defenders & attackers floating/swimming around the full screen!
    // Upper-left & upper-right flanking sky guardians
    this._drawBadgeSprite(ctx, 'coral', 34, horizon - 14 + Math.sin(this.t * 2.8) * 5, 44, Math.sin(this.t * 2.1) * 0.08, 0.92);
    this._drawBadgeSprite(ctx, 'rex', w - 34, horizon - 14 + Math.sin(this.t * 2.6 + 1.8) * 5, 44, -Math.sin(this.t * 2.3) * 0.08, 0.92);

    // Mid-ocean swimming Scout Fry & Storm Rider
    const fryX = ((this.t * 44) % (w + 100)) - 50;
    const fryY = horizon + 26 + Math.sin(this.t * 4.5) * 6;
    this._drawBadgeSprite(ctx, 'fry', fryX, fryY, 32, Math.sin(this.t * 5) * 0.12, 0.85);

    const riderX = w + 55 - ((this.t * 36 + 160) % (w + 110));
    const riderY = h * 0.63 + Math.cos(this.t * 3.8) * 7;
    this._drawBadgeSprite(ctx, 'rider', riderX, riderY, 36, Math.cos(this.t * 4.2) * 0.1, 0.72);

    // Deep-reef gliding Magma Drake & flanking Pearl Prism / Storm Cloud near bottom
    const drakeX = ((this.t * 30 + 210) % (w + 110)) - 55;
    const drakeY = h - 34 + Math.sin(this.t * 3.4) * 5;
    this._drawBadgeSprite(ctx, 'drake', drakeX, drakeY, 38, Math.sin(this.t * 4) * 0.1, 0.82);

    this._drawBadgeSprite(ctx, 'prism', 30, h - 42 + Math.sin(this.t * 3.1 + 0.8) * 4, 38, Math.sin(this.t * 2.6) * 0.07, 0.78);
    this._drawBadgeSprite(ctx, 'storm', w - 30, h - 42 + Math.cos(this.t * 2.9) * 4, 38, -Math.cos(this.t * 2.4) * 0.07, 0.78);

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
    this.pausedByInfo = false;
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
      },
    });

    this._bindDomEvents();
    this._buildLevelPicker();
    const syncSize = () => {
      this.input.resetPointerState();
      this.renderer.resize();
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

    this.online.onChange = () => this.renderProfileSummary();
    this.renderProfileSummary();
    this.online.init().then(() => {
      this.renderProfileSummary();
      this._checkInviteRoomParam();
    });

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
      incomeRingFg: q('incomeRingFg'),
      incomeVal: q('incomeVal'),
      incomeSecVal: q('incomeSecVal'),
      viewToggleBtn: q('viewToggleBtn'),
      viewToggleText: q('viewToggleText'),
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
      titleOverlay: q('titleOverlay'),
      titleHeroCanvas: q('titleHeroCanvas'),
      titleProfileCard: q('titleProfileCard'),
      titleTierCrest: q('titleTierCrest'),
      titleTierIco: q('titleTierIco'),
      titleTierName: q('titleTierName'),
      titleUsername: q('titleUsername'),
      titleVerifiedDot: q('titleVerifiedDot'),
      titleRankSub: q('titleRankSub'),
      titleMmrVal: q('titleMmrVal'),
      titleProgressLeft: q('titleProgressLeft'),
      titleProgressRight: q('titleProgressRight'),
      titleProgressFill: q('titleProgressFill'),
      titlePvpStat: q('titlePvpStat'),
      titleRankedStat: q('titleRankedStat'),
      titleCampStat: q('titleCampStat'),
      titleUnlocksStrip: q('titleUnlocksStrip'),
      openAccountBtn: q('openAccountBtn'),
      startCampaignBtn: q('startCampaignBtn'),
      openMpBtn: q('openMpBtn'),
      openLeaderboardBtn: q('openLeaderboardBtn'),
      openGuideFromTitleBtn: q('openGuideFromTitleBtn'),
      openRulesBtn: q('openRulesBtn'),
      rulesOverlay: q('rulesOverlay'),
      closeRulesBtn: q('closeRulesBtn'),
      closeRulesDoneBtn: q('closeRulesDoneBtn'),
      levelPickerGrid: q('levelPickerGrid'),
      pvpConnBanner: q('pvpConnBanner'),
      mpOverlay: q('mpOverlay'),
      closeMpBtn: q('closeMpBtn'),
      mpMyMmrPill: q('mpMyMmrPill'),
      mpArsenalTags: q('mpArsenalTags'),
      mpIdleView: q('mpIdleView'),
      mpSearchView: q('mpSearchView'),
      mpRoomWaitView: q('mpRoomWaitView'),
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
      copyFriendInviteBtn: q('copyFriendInviteBtn'),
      cancelFriendRoomBtn: q('cancelFriendRoomBtn'),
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
      pauseOverlay: q('pauseOverlay'),
      pauseTitle: q('pauseTitle'),
      pauseMapSummary: q('pauseMapSummary'),
      resumeBtn: q('resumeBtn'),
      restartCampaignFromPauseBtn: q('restartCampaignFromPauseBtn'),
      quitToTitleBtn: q('quitToTitleBtn'),
      levelClearOverlay: q('levelClearOverlay'),
      levelClearCard: q('levelClearCard'),
      victoryFxCanvas: q('victoryFxCanvas'),
      clearTitle: q('clearTitle'),
      clearRankBadge: q('clearRankBadge'),
      clearLivesTile: q('clearLivesTile'),
      clearLivesVal: q('clearLivesVal'),
      clearGoldTile: q('clearGoldTile'),
      clearStartGoldVal: q('clearStartGoldVal'),
      clearKillsVal: q('clearKillsVal'),
      lootHeading: q('lootHeading'),
      lootCardsGrid: q('lootCardsGrid'),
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
      pvpTimeVal: q('pvpTimeVal'),
      pvpRecordVal: q('pvpRecordVal'),
      pvpRankedRecVal: q('pvpRankedRecVal'),
      pvpPlayAgainBtn: q('pvpPlayAgainBtn'),
      pvpViewRankingsBtn: q('pvpViewRankingsBtn'),
      pvpBackTitleBtn: q('pvpBackTitleBtn'),
      victoryOverlay: q('victoryOverlay'),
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

  _buildLevelPicker() {
    this.el.levelPickerGrid.innerHTML = '';
    MAPS.forEach((m, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mw-lp-btn';
      btn.textContent = `${m.level}`;
      btn.title = `Level ${m.level}: ${m.name}`;
      btn.addEventListener('click', () => {
        this.sound.unlock();
        this.requireAccountThen(
          () => this.startNewCampaign(idx),
          `Pick a SwishFish Username + 4-digit PIN (or sign in) to start Level ${m.level} and save your rank!`
        );
      });
      this.el.levelPickerGrid.appendChild(btn);
    });
  }

  _bindDomEvents() {
    this.el.attackerStatsBtn.addEventListener('click', () => {
      this.sound.unlock();
      this.openInfoGuide('attackers');
    });
    this.el.towerStatsBtn.addEventListener('click', () => {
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
      this.el.btnMute.textContent = muted ? '🔇' : '🔊';
    });
    this.el.btnPause.addEventListener('click', () => this.togglePause());

    this.el.startCampaignBtn.addEventListener('click', () => {
      this.sound.unlock();
      this.requireAccountThen(
        () => this.startNewCampaign(0),
        'Create a SwishFish Username + 4-digit PIN (or sign in with your Plane Game account) to start your Campaign & join the Global Leaderboard!'
      );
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
    if (this.el.titleProfileCard) {
      this.el.titleProfileCard.addEventListener('click', () => {
        this.sound.unlock();
        this.openLeaderboard('overall');
      });
    }
    this.el.openMpBtn.addEventListener('click', () => {
      this.sound.unlock();
      this.requireAccountThen(
        () => this.openMultiplayerHub(),
        'Create a SwishFish Username + 4-digit PIN (or sign in) to battle online in Ranked PvP, Friend Rooms & Ranked AI!'
      );
    });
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
    this.el.rulesOverlay.addEventListener('click', (e) => {
      if (e.target === this.el.rulesOverlay) closeRules();
    });

    // Multiplayer Hub controls
    bindFastAction(this.el.closeMpBtn, () => this.closeMultiplayerHub());
    this.el.mpOverlay.addEventListener('click', (e) => {
      if (e.target === this.el.mpOverlay) this.closeMultiplayerHub();
    });
    this.el.findRankedBtn.addEventListener('click', () => {
      this.sound.unlock();
      this.startRankedQueue();
    });
    this.el.cancelSearchBtn.addEventListener('click', () => this.cancelRankedQueue());
    this.el.searchFightAiBtn.addEventListener('click', () => {
      this.sound.unlock();
      this.startRankedAiMatch();
    });
    this.el.fightRankedAiBtn.addEventListener('click', () => {
      this.sound.unlock();
      this.startRankedAiMatch();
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

    // Global Rankings Leaderboard controls
    bindFastAction(this.el.closeLeaderboardBtn, () => this.closeLeaderboard());
    bindFastAction(this.el.closeLeaderboardDoneBtn, () => this.closeLeaderboard());
    this.el.leaderboardOverlay.addEventListener('click', (e) => {
      if (e.target === this.el.leaderboardOverlay) this.closeLeaderboard();
    });
    this.el.lbTabOverall.addEventListener('click', () => this.loadLeaderboardTab('overall'));
    this.el.lbTabPvp.addEventListener('click', () => this.loadLeaderboardTab('pvp'));
    this.el.lbTabCampaign.addEventListener('click', () => this.loadLeaderboardTab('campaign'));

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
    this.el.pvpPlayAgainBtn.addEventListener('click', () => {
      this.sound.unlock();
      this.showTitle();
      this.openMultiplayerHub();
    });
    this.el.pvpViewRankingsBtn.addEventListener('click', () => {
      this.showTitle();
      this.openLeaderboard('overall');
    });
    this.el.pvpBackTitleBtn.addEventListener('click', () => this.showTitle());

    this.el.nextLevelBtn.addEventListener('click', () => {
      if (this.el.nextLevelBtn.disabled) return;
      this.sound.unlock();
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
      this.showToast(`Lv.${this.sim.map.level} ${this.sim.map.name} • ${this.sim.map.challenge}`, 'info', 2800);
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
    if (this.pausedByInfo && this.sim.phase === PHASE.PLAYING) {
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
    this._processEvents();
    this.syncHud(true);
    this.renderInfoTab('attackers', true);
    const def = ATTACKERS[unitType];
    this.showToast(`⚔️ ${def.name} upgraded to Lv.${res.level}! (+4g/5s)`, 'info');
  }

  upgradeTowerBlueprint(towerType) {
    if (this.sim.phase !== PHASE.PLAYING) return;
    const res = this.sim.dispatchCommand(0, { type: CMD.UPGRADE_TOWER_BLUEPRINT, towerType });
    if (!res.ok) {
      this.sound.playInvalid();
      this.showToast(res.error || 'Cannot Upgrade Blueprint!', 'error');
      return;
    }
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

    this.el.infoTitle.textContent = isTowers ? '🛡️ Defenses & Blueprints' : '⚔️ Attackers & Upgrades';
    if (inGame) {
      this.el.infoGoldPill.classList.remove('mw-hidden');
      this.el.infoGoldVal.textContent = `${Math.floor(human.gold)}`;
    } else {
      this.el.infoGoldPill.classList.add('mw-hidden');
    }

    const container = this.el.infoListBody;
    container.innerHTML = '';

    const barHtml = (label, pct, rank, valText, color) => `
      <div class="mw-bar-row">
        <span class="mw-bar-label">${label}</span>
        <div class="mw-bar-track"><div class="mw-bar-fill" style="width:${pct}%;background:${color}"></div></div>
        <span class="mw-bar-rank mw-rank-${rank}">${rank}</span>
        <span class="mw-bar-val">${valText}</span>
      </div>
    `;

    if (isTowers) {
      this.el.infoSubLabel.textContent = inGame
        ? 'Upgrade a tower blueprint so ALL newly placed towers spawn upgraded! Existing stay as-is.'
        : 'Upgrade blueprints so newly built towers auto-spawn at Lv.2–3!';

      const towerProfiles = {
        coral: {
          tip: 'Best cheap maze builder! Rapid fire shreds Scout Frys early.',
          bars: (st) => [
            ['Strength', Math.min(100, Math.round((st.damage / 35) * 100)), st.level === 3 ? 'A' : 'B', `${st.damage} dmg`, '#f59e0b'],
            ['Speed', 96, 'S', `${st.fireRate.toFixed(1)}/s`, '#22c55e'],
            ['Range', Math.min(100, Math.round((st.range / 4.7) * 100)), 'B', `${st.range.toFixed(1)}`, '#38bdf8'],
            ['Utility', 34, 'C', 'Single Hit', '#818cf8'],
          ],
          badges: ['Cheap Wall', 'Fast DPS'],
        },
        storm: {
          tip: 'Essential choke-point tower! Slows swarms & Bosses by 35% for 2s.',
          bars: (st) => [
            ['Strength', Math.min(100, Math.round((st.damage / 45) * 100)), st.level === 3 ? 'A' : 'B', `${st.damage} AoE`, '#f59e0b'],
            ['Speed', 58, 'B', `${st.fireRate.toFixed(2)}/s`, '#22c55e'],
            ['Range', Math.min(100, Math.round((st.range / 4.7) * 100)), 'B', `${st.range.toFixed(1)}`, '#38bdf8'],
            ['Utility', 100, 'S', '35% Slow+AoE', '#818cf8'],
          ],
          badges: ['AoE Splash', '35% Slow (2s)'],
        },
        rex: {
          tip: 'Volcanic boss-killer! Massive range snipes Brutes & King Titans.',
          bars: (st) => [
            ['Strength', 100, 'S', `${st.damage} dmg`, '#ef4444'],
            ['Speed', 36, 'C', `${st.fireRate.toFixed(2)}/s`, '#22c55e'],
            ['Range', 100, 'S', `${st.range.toFixed(1)}`, '#38bdf8'],
            ['Utility', 64, 'B', 'Boss Sniper', '#818cf8'],
          ],
          badges: ['Longest Range', 'Armor Breaker'],
        },
        prism: {
          tip: 'Unlock via Victory Loot! Bounces crackling Chain Lightning across 3–5 enemies at once!',
          bars: (st) => [
            ['Strength', Math.min(100, Math.round((st.damage / 75) * 100)), st.level >= 2 ? 'S' : 'A', `${st.damage} ×${st.chainTargets || 3}`, '#14b8a6'],
            ['Speed', 74, 'A', `${st.fireRate.toFixed(2)}/s`, '#22c55e'],
            ['Range', Math.min(100, Math.round((st.range / 4.7) * 100)), 'A', `${st.range.toFixed(1)}`, '#38bdf8'],
            ['Utility', 96, 'S', `${st.chainTargets || 3}-Hit Chain`, '#818cf8'],
          ],
          badges: ['Chain Lightning', 'Multi-Target'],
        },
      };

      const unlockedTowerCount = TOWER_LIST.filter(
        (t) => !t.unlockable || this.sim.campaignPerks.unlockedTowers[t.id]
      ).length;
      this.el.tabTowersBtn.textContent = `🛡️ Defenses (${unlockedTowerCount})`;

      for (const def of TOWER_LIST) {
        const p = towerProfiles[def.id];
        const isLocked = !!def.unlockable && !this.sim.campaignPerks.unlockedTowers[def.id];
        const bpLv = inGame ? human.towerBlueprints[def.id] || 1 : 1;
        const st = getTowerLevelStats(def.id, bpLv);
        const deployCost = getTowerDeployCost(def.id, bpLv);
        const bpCost = getTowerBlueprintUpgradeCost(def.id, bpLv);
        const nextSt = bpCost !== null ? getTowerLevelStats(def.id, bpLv + 1) : null;
        const nextDeploy = bpCost !== null ? getTowerDeployCost(def.id, bpLv + 1) : deployCost;
        const canAfford = inGame && !isLocked && bpCost !== null && human.gold >= bpCost;

        const upgradeBlock = isLocked
          ? `<div class="mw-uc-locked-pill">🔒 Win a Round to Unlock via Victory Loot!</div>`
          : inGame
          ? bpCost === null
            ? `<div class="mw-uc-upgrade-wrap">
                <button class="mw-uc-upgrade-btn mw-uc-maxed" type="button" disabled>★ Blueprint MAXED — New ${def.shortName}s spawn Lv.3 (${deployCost}g)</button>
              </div>`
            : `<div class="mw-uc-upgrade-wrap">
                <button class="mw-uc-upgrade-btn" data-bp-upgrade="${def.id}" type="button" ${canAfford ? '' : 'disabled'}>
                  <span>⬆ New ${def.shortName}s → Lv.${bpLv + 1} (${nextSt.damage} dmg)</span>
                  <span class="mw-uc-upgrade-cost">💰 ${bpCost}g</span>
                </button>
                <div class="mw-uc-upgrade-note">New ${def.shortName}s deploy at Lv.${bpLv + 1} (${nextDeploy}g). Existing towers stay Lv.${bpLv} until tapped.</div>
              </div>`
          : `<div class="mw-uc-upgrade-note">In battle: upgrade blueprint (Lv.2: ${def.levels[1].blueprintCost}g • Lv.3: ${def.levels[2].blueprintCost}g) so new builds auto-spawn upgraded!</div>`;

        const card = document.createElement('div');
        card.className = 'mw-unit-card';
        card.innerHTML = `
          <div class="mw-uc-head">
            <canvas class="mw-uc-portrait" width="108" height="108"></canvas>
            <div class="mw-uc-meta">
              <div class="mw-uc-name-row">
                <span class="mw-uc-name">${isLocked ? '🔒 ' : ''}${def.name}</span>
                <span class="mw-uc-cost-pill">${isLocked ? 'LOOT UNLOCK' : `Lv.${bpLv}/3 • ${deployCost}g`}</span>
              </div>
              <div class="mw-uc-role">${def.subtitle}</div>
              <div class="mw-uc-badges">
                ${p.badges.map((b) => `<span class="mw-mini-tag">${b}</span>`).join('')}
                <span class="mw-mini-tag mw-mini-tag-green">✨ Shrine: +30% DMG</span>
              </div>
            </div>
          </div>
          <div class="mw-bars-grid">
            ${p.bars(st).map((b) => barHtml(...b)).join('')}
          </div>
          ${upgradeBlock}
          <div class="mw-uc-tip">💡 ${p.tip}</div>
        `;
        container.appendChild(card);
        this.renderer.renderPortrait(card.querySelector('canvas'), 'tower', def.id, bpLv);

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
        ? 'Upgrade each attacker individually (Lv.1 → Lv.5) for huge HP, Speed & +Income!'
        : 'Upgrade each attacker individually from Lv.1 up to Lv.5 in battle!';

      const unitProfiles = {
        fry: {
          tip: 'Fastest unit & highest income-per-gold! Upgrade early to overwhelm Cloud Shooters.',
          bars: (hp, spd, inc) => [
            ['Health', Math.min(100, Math.round((hp / 540) * 100)), hp >= 180 ? 'A' : 'C', `${hp} HP`, '#ef4444'],
            ['Speed', 100, 'S', `${spd.toFixed(1)} t/s`, '#22c55e'],
            ['Breach', 34, 'C', '-1 ❤️', '#f97316'],
            ['Eco Value', 100, 'S', `+${inc}/5s`, '#eab308'],
          ],
        },
        brute: {
          tip: 'Heavy armored tank! Upgrades give a glowing miner headlamp & giant HP wall.',
          bars: (hp, spd, inc) => [
            ['Health', Math.min(100, Math.round((hp / 1600) * 100)), hp >= 700 ? 'S' : 'B', `${hp} HP`, '#ef4444'],
            ['Speed', 44, 'C', `${spd.toFixed(1)} t/s`, '#22c55e'],
            ['Breach', 34, 'C', '-1 ❤️', '#f97316'],
            ['Eco Value', 86, 'A', `+${inc}/5s`, '#eab308'],
          ],
        },
        rider: {
          tip: 'Bioluminescent elite breaker! Deals -2 ❤️ on breach & tears through weak mazes.',
          bars: (hp, spd, inc) => [
            ['Health', Math.min(100, Math.round((hp / 2200) * 100)), hp >= 1400 ? 'S' : 'A', `${hp} HP`, '#ef4444'],
            ['Speed', 90, 'A', `${spd.toFixed(1)} t/s`, '#22c55e'],
            ['Breach', 68, 'A', '-2 ❤️', '#f97316'],
            ['Eco Value', 88, 'A', `+${inc}/5s`, '#eab308'],
          ],
        },
        drake: {
          tip: 'Unlock via Victory Loot! Immune to Storm Cloud slow — flies straight past slow traps!',
          bars: (hp, spd, inc) => [
            ['Health', Math.min(100, Math.round((hp / 2600) * 100)), hp >= 1500 ? 'S' : 'A', `${hp} HP`, '#ef4444'],
            ['Speed', 86, 'A', `${spd.toFixed(1)} t/s`, '#22c55e'],
            ['Breach', 70, 'A', '-2 ❤️', '#f97316'],
            ['Eco Value', 92, 'S', `+${inc}/5s`, '#eab308'],
          ],
        },
        boss: {
          tip: 'Crowned Mega Boss! Massive HP, deals -3 ❤️ on breach & crushes late-game stalemates!',
          bars: (hp, spd, inc) => [
            ['Health', 100, 'S', `${hp} HP`, '#ef4444'],
            ['Speed', 56, 'B', `${spd.toFixed(1)} t/s`, '#22c55e'],
            ['Breach', 100, 'S', '-3 ❤️ BOSS', '#dc2626'],
            ['Eco Value', 94, 'S', `+${inc}/5s`, '#eab308'],
          ],
        },
      };

      const unlockedUnitCount = ATTACKER_LIST.filter(
        (u) => !u.unlockable || this.sim.campaignPerks.unlockedAttackers[u.id]
      ).length;
      this.el.tabAttackersBtn.textContent = `⚔️ Attackers (${unlockedUnitCount})`;

      for (const def of ATTACKER_LIST) {
        const p = unitProfiles[def.id];
        const isLocked = !!def.unlockable && !this.sim.campaignPerks.unlockedAttackers[def.id];
        const unitLv = inGame ? human.unitLevels[def.id] || 1 : 1;
        const tier = getUnitTier(unitLv);
        const hp = Math.round(def.hp * tier.hpMult);
        const spd = def.speed * tier.speedMult;
        const inc = Math.round(def.incomeBonus * tier.incomeMult);

        const upCost = getUnitUpgradeCost(def.id, unitLv);
        const nextTier = upCost !== null ? getUnitTier(unitLv + 1) : null;
        const nextHp = nextTier ? Math.round(def.hp * nextTier.hpMult) : hp;
        const nextInc = nextTier ? Math.round(def.incomeBonus * nextTier.incomeMult) : inc;
        const canAfford = inGame && !isLocked && upCost !== null && human.gold >= upCost;

        const upgradeBlock = isLocked
          ? `<div class="mw-uc-locked-pill">🔒 Win Rounds to Unlock via Victory Loot!</div>`
          : inGame
          ? upCost === null
            ? `<div class="mw-uc-upgrade-wrap">
                <button class="mw-uc-upgrade-btn mw-uc-maxed" type="button" disabled>★ ${def.shortName} MAXED (Lv.${UNIT_LEVEL_TIERS.length})</button>
              </div>`
            : `<div class="mw-uc-upgrade-wrap">
                <button class="mw-uc-upgrade-btn" data-unit-upgrade="${def.id}" type="button" ${canAfford ? '' : 'disabled'}>
                  <span>⬆ Upgrade ${def.shortName} → Lv.${unitLv + 1} (${nextHp} HP)</span>
                  <span class="mw-uc-upgrade-cost">💰 ${upCost}g</span>
                </button>
                <div class="mw-uc-upgrade-note">Next Lv.${unitLv + 1}: ${hp}→${nextHp} HP • +${nextInc}g/send • Instant +4g/5s bonus!</div>
              </div>`
          : `<div class="mw-uc-upgrade-note">In battle: upgrade ${def.shortName} individually from Lv.1 → Lv.5 (starts at ${getUnitUpgradeCost(def.id, 1)}g).</div>`;

        const card = document.createElement('div');
        card.className = 'mw-unit-card';
        card.innerHTML = `
          <div class="mw-uc-head">
            <canvas class="mw-uc-portrait" width="108" height="108"></canvas>
            <div class="mw-uc-meta">
              <div class="mw-uc-name-row">
                <span class="mw-uc-name">${isLocked ? '🔒 ' : def.isBoss ? '👑 ' : ''}${def.name}</span>
                <span class="mw-uc-cost-pill">${isLocked ? 'LOOT UNLOCK' : `Lv.${unitLv}/5 • ${def.cost}g`}</span>
              </div>
              <div class="mw-uc-role">${def.subtitle}</div>
              <div class="mw-uc-badges">
                <span class="mw-mini-tag mw-mini-tag-green">+${inc}g / 5s Income</span>
                <span class="mw-mini-tag ${def.lifeDamage >= 2 ? 'mw-mini-tag-red' : ''}">-${def.lifeDamage} ❤️ Breach</span>
                ${def.slowImmune ? '<span class="mw-mini-tag">🔥 Slow-Immune</span>' : ''}
              </div>
            </div>
          </div>
          <div class="mw-bars-grid">
            ${p.bars(hp, spd, inc).map((b) => barHtml(...b)).join('')}
          </div>
          ${upgradeBlock}
          <div class="mw-uc-tip">💡 ${p.tip}</div>
        `;
        container.appendChild(card);
        this.renderer.renderPortrait(card.querySelector('canvas'), 'attacker', def.id, unitLv);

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

  startNewCampaign(startLevelIndex = 0) {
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
    this.showToast(`Lv.${this.sim.map.level} ${this.sim.map.name} • ${this.sim.map.challenge}`, 'info', 2800);
  }

  showTitle() {
    this._cleanupOnlineSession();
    this.sim.phase = PHASE.TITLE;
    this.sim.paused = false;
    this.uiState.viewingEnemy = false;
    this.uiState.selectedTowerId = null;
    this._hideAllOverlays();
    this.el.titleOverlay.classList.remove('mw-hidden');
    this.renderProfileSummary();
  }

  togglePause(forceState) {
    if (this.sim.phase !== PHASE.PLAYING) return;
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
      if (unlocks.drake) chips.push('<span class="mw-unlock-chip mw-unlock-chip-drake">🐉 Magma Drake Ready</span>');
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
      if (unlocks.prism) tags.push('💎 Prism');
      if (unlocks.drake) tags.push('🐉 Drake');
      this.el.mpArsenalTags.textContent =
        tags.length > 0 ? `All Base + ${tags.join(' + ')}` : 'Base Units (Unlock Prism & Drake in Campaign!)';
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

  _checkInviteRoomParam() {
    try {
      const params = new URLSearchParams(window.location.search);
      const room = (params.get('room') || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (room.length === 4) {
        // Clear query param cleanly without reloading so refresh doesn't re-trigger
        const cleanUrl = `${window.location.origin}${window.location.pathname}`;
        window.history.replaceState({}, '', cleanUrl);
        this.requireAccountThen(() => {
          this.openMultiplayerHub();
          this.el.friendCodeInput.value = room;
          this.joinFriendRoom(room);
        }, `Sign in or create a SwishFish Username + 4-digit PIN to join Friend Room ${room}!`);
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
    this.el.lbListBody.innerHTML = '<div class="mw-lb-loading">Loading live rankings...</div>';

    const data = await this.online.getLeaderboard(tab);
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
    this.el.lbMyCampScore.textContent = signedIn ? `${me?.campaign_score || 0}/600` : '--';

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

    const esc = (s) =>
      String(s || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    const rowsHtml = entries
      .map((row) => {
        const tier = getRankTier(row.overall_mmr);
        const posText = row.rank === 1 ? '🥇' : row.rank === 2 ? '🥈' : row.rank === 3 ? '🥉' : `#${row.rank}`;
        const primaryMetric =
          tab === 'pvp'
            ? `${row.pvp_elo} Elo`
            : tab === 'campaign'
            ? `${row.campaign_score} pts`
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
    this.el.lbListBody.innerHTML = guestBanner + rowsHtml;
    const btn = document.getElementById('lbSignInNowBtn');
    if (btn) {
      btn.addEventListener('click', () => {
        this.closeLeaderboard();
        this.openAccountModal();
      });
    }
  }

  _setMpView(view) {
    this.el.mpIdleView.classList.toggle('mw-hidden', view !== 'idle');
    this.el.mpSearchView.classList.toggle('mw-hidden', view !== 'search');
    this.el.mpRoomWaitView.classList.toggle('mw-hidden', view !== 'room');
  }

  openMultiplayerHub() {
    this._stopLobbyTimers();
    this.el.mpFriendMsg.classList.add('mw-hidden');
    this._setMpView('idle');

    // Refresh matched Ranked AI preview for player's current MMR
    const opp = pickRankedAiOpponent(this.online.getOverallMmr());
    this.pendingRankedAiOpp = opp;
    this.el.mpAiPreviewTag.textContent = `${opp.tier.emoji} ${opp.mmr} MMR`;
    this.el.mpAiDesc.textContent = `Challenger ready: ${opp.name} (${opp.tier.name} ${opp.mmr} MMR) on a random world — updates your Ranked Rating!`;

    this.renderProfileSummary();
    this.el.mpOverlay.classList.remove('mw-hidden');
    // Refresh live queue count in background
    this.online.syncProfile();
  }

  closeMultiplayerHub() {
    if (this.queueActive) {
      this.cancelRankedQueue();
    }
    if (this.friendWaitMatchId) {
      this.cancelFriendRoom();
    }
    this._stopLobbyTimers();
    this.el.mpOverlay.classList.add('mw-hidden');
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
        this.startHumanPvpMatch(res.match, res.my_slot);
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
    const world = MAPS[res.match.map_index] || MAPS[0];
    this.el.friendRoomCodeDisplay.textContent = res.room_code;
    this.el.friendRoomWorldNote.textContent = `World: ${world.name} • Waiting for friend to join...`;
    this.el.copyFriendInviteBtn.textContent = '📋 Copy Invite Link';
    this._setMpView('room');

    this.friendPollTimer = setInterval(async () => {
      if (!this.friendWaitMatchId) return;
      const poll = await this.online.pollFriendRoom(this.friendWaitMatchId, false);
      if (!poll?.ok) return;
      if (poll.status === 'active' && poll.match) {
        const match = poll.match;
        this.friendWaitMatchId = null;
        this._stopLobbyTimers();
        this.startHumanPvpMatch(match, 1);
      } else if (poll.status === 'cancelled') {
        this.friendWaitMatchId = null;
        this._stopLobbyTimers();
        this._setMpView('idle');
      }
    }, 1500);
  }

  async joinFriendRoom(rawCode) {
    const code = String(rawCode || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    this.el.mpFriendMsg.classList.add('mw-hidden');
    if (code.length !== 4) {
      this.el.mpFriendMsg.textContent = 'Enter a 4-character room code.';
      this.el.mpFriendMsg.classList.remove('mw-hidden');
      return;
    }

    this.el.joinFriendRoomBtn.disabled = true;
    this.el.joinFriendRoomBtn.textContent = '...';
    const res = await this.online.joinFriendRoom(code);
    this.el.joinFriendRoomBtn.disabled = false;
    this.el.joinFriendRoomBtn.textContent = 'Join';

    if (!res?.ok || !res.match) {
      this.el.mpFriendMsg.textContent = res?.error || 'Room not found.';
      this.el.mpFriendMsg.classList.remove('mw-hidden');
      return;
    }

    this.startHumanPvpMatch(res.match, res.my_slot || 2);
  }

  async cancelFriendRoom() {
    const mid = this.friendWaitMatchId;
    this.friendWaitMatchId = null;
    this.friendRoomCode = '';
    this._stopLobbyTimers();
    this._setMpView('idle');
    if (mid) {
      await this.online.pollFriendRoom(mid, true);
    }
  }

  async copyFriendInviteLink() {
    if (!this.friendRoomCode) return;
    const url = `${window.location.origin}${window.location.pathname}?room=${this.friendRoomCode}`;
    const text = `Battle me in SwishFish Maze Wars! Room Code: ${this.friendRoomCode} — ${url}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'SwishFish Maze Wars', text, url });
        this.el.copyFriendInviteBtn.textContent = '✓ Invite Shared!';
        return;
      }
    } catch {
      // fall through to clipboard
    }
    try {
      await navigator.clipboard.writeText(url);
      this.el.copyFriendInviteBtn.textContent = '✓ Invite Link Copied!';
    } catch {
      this.el.copyFriendInviteBtn.textContent = `Code: ${this.friendRoomCode}`;
    }
    setTimeout(() => {
      if (this.el.copyFriendInviteBtn) this.el.copyFriendInviteBtn.textContent = '📋 Copy Invite Link';
    }, 2000);
  }

  startRankedAiMatch() {
    if (this.queueActive) {
      this.queueActive = false;
      this.online.queueLeave();
    }
    if (this.friendWaitMatchId) {
      this.online.pollFriendRoom(this.friendWaitMatchId, true);
      this.friendWaitMatchId = null;
    }
    this._cleanupOnlineSession();
    this.victoryFx.clear();

    const opp = this.pendingRankedAiOpp || pickRankedAiOpponent(this.online.getOverallMmr());
    this.pendingRankedAiOpp = null;
    const mapIndex = Math.floor(Math.random() * TOTAL_LEVELS);
    const seed = Math.floor(Math.random() * 900000) + 10000;
    const aiProfile = buildRankedAiProfile(opp.mmr);
    const myUnlocks = this.online.getUnlockedAssets();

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
      aiEcoMult: { goldMult: aiProfile.goldMult, incomeMult: aiProfile.incomeMult },
      matchMeta: {
        opponentName: opp.name,
        opponentMmr: opp.mmr,
        opponentTier: opp.tier,
        isHumanPvp: false,
      },
    });
    this.ai.reset(mapIndex);
    this._hideAllOverlays();
    this.syncUnlockVisibility();
    this.syncSelectionUI();
    this.syncHud(true);
    this.showToast(`🤖 Ranked vs ${opp.name} (${opp.mmr} MMR) • ${this.sim.map.name}`, 'info', 3000);
  }

  startHumanPvpMatch(match, mySlot) {
    this._cleanupOnlineSession();
    this.victoryFx.clear();

    const isP1 = mySlot === 1;
    const oppName = isP1 ? match.p2_name || 'Challenger' : match.p1_name || 'Challenger';
    const oppMmr = Number(isP1 ? match.p2_mmr : match.p1_mmr) || 1000;
    const myUnlocks = this.online.getUnlockedAssets();
    const oppUnlocks = (isP1 ? match.p2_unlocks : match.p1_unlocks) || { prism: false, drake: false };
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
    const modeTag = mode === 'pvp_friend' ? '🔗 Friend Match' : '⚔️ Ranked PvP';
    this.showToast(`${modeTag} vs ${oppName} (${oppMmr} MMR) • ${this.sim.map.name}`, 'info', 3200);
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

    let res = null;
    if (meta.isHumanPvp && meta.matchId) {
      const mySlot = meta.mySlot || 1;
      const winnerSlot = didWin ? mySlot : 3 - mySlot;
      res = await this.online.reportMatchResult(meta.matchId, winnerSlot, duration);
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
      this.renderProfileSummary();
    } else {
      this.el.pvpEloDelta.textContent = didWin ? 'Victory!' : 'Defeat';
    }
  }

  toggleBuildTool(towerType) {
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
    this.el.titleOverlay.classList.add('mw-hidden');
    this.el.rulesOverlay.classList.add('mw-hidden');
    this.el.mpOverlay.classList.add('mw-hidden');
    this.el.leaderboardOverlay.classList.add('mw-hidden');
    this.el.accountOverlay.classList.add('mw-hidden');
    this.el.infoOverlay.classList.add('mw-hidden');
    this.el.pauseOverlay.classList.add('mw-hidden');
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
      ? '🏠 Return to My Base'
      : this.sim.isCompetitiveMode()
      ? `👁️ Watch ${this.sim.matchMeta?.opponentName || 'Opponent'}`
      : '👁️ View Enemy Base';
    this.el.enemyBannerBtn.textContent = `👁️ WATCHING ${oppLabel.toUpperCase()} • Tap to Return to My Base`;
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

    let statStr = `DMG ${st.damage} • RNG ${st.range.toFixed(1)} • ${st.fireRate.toFixed(1)}/s`;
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

    const frac = Math.min(1, this.sim.incomeTimer / INCOME_INTERVAL);
    const offset = RING_CIRCUMFERENCE * (1 - frac);
    this.el.incomeRingFg.style.strokeDasharray = `${RING_CIRCUMFERENCE.toFixed(2)}`;
    this.el.incomeRingFg.style.strokeDashoffset = `${offset.toFixed(2)}`;
    const secsLeft = Math.max(0.1, INCOME_INTERVAL - this.sim.incomeTimer);
    this.el.incomeSecVal.textContent = `${secsLeft.toFixed(1)}s`;

    if (!force && !this.hudDirty && this.sim.tick % 6 !== 0) return;
    this.hudDirty = false;

    this.el.humanLivesVal.textContent = `${human.lives}`;
    this.el.aiLivesVal.textContent = `${ai.lives}`;
    if (this.sim.isCompetitiveMode()) {
      const badge =
        this.sim.matchMode === 'pvp_friend'
          ? '🔗 Friend'
          : this.sim.matchMode === 'ranked_ai'
          ? '🤖 Ranked'
          : '⚔️ PvP';
      this.el.levelPill.textContent = badge;
    } else {
      this.el.levelPill.textContent = `Lv ${this.sim.map.level}/${TOTAL_LEVELS}`;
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
      const upCost = getUnitUpgradeCost(unitType, uLv);
      if (upCost !== null && human.gold >= upCost) anyUnitUpgradeReady = true;

      btn.classList.toggle('mw-unaffordable', human.gold < def.cost);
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
            this.showToast(`👑 King Titan Boss sent at ${oppTag}! (-3 ❤️)`, 'info');
          } else {
            this.showToast(`⚠️ INCOMING KING TITAN BOSS! (-3 ❤️)`, 'error');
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

  _showLevelClearOverlay() {
    this.input.resetPointerState();
    const human = this.sim.boards[0];
    const nextMap = MAPS[this.sim.levelIndex + 1];
    const startGoldNext = START_GOLD + this.sim.campaignPerks.bonusStartGold;
    const clearSec = Math.max(1, Math.round(this.sim.elapsed));

    this.el.clearTitle.textContent = `${this.sim.map.name} Cleared!`;
    this.el.clearLivesVal.textContent = `❤️ ${human.lives}`;
    this.el.clearStartGoldVal.textContent = `💰 ${startGoldNext}g`;
    this.el.clearKillsVal.textContent = `${human.kills}`;
    this.el.clearLivesTile.classList.remove('mw-stat-boosted', 'mw-stat-cost');
    this.el.clearGoldTile.classList.remove('mw-stat-boosted');

    if (this.el.clearRankBadge) {
      this.el.clearRankBadge.textContent = `⚡ Cleared in ${formatTimeShort(clearSec)} • Syncing Rank...`;
      this.el.clearRankBadge.classList.remove('mw-hidden');
    }
    this.online
      .recordCampaignClear(this.sim.map.level, clearSec, human.lives, {
        prism: this.sim.campaignPerks.unlockedTowers.prism,
        drake: this.sim.campaignPerks.unlockedAttackers.drake,
      })
      .then((res) => {
        if (!this.el.clearRankBadge) return;
        if (res?.ok) {
          const parts = [`⚡ ${formatTimeShort(clearSec)}`];
          if (res.is_new_pb) parts.push('NEW SPEED PB!');
          if (res.mmr_delta > 0) parts.push(`+${res.mmr_delta} MMR`);
          else if (res.profile) parts.push(`${res.profile.overall_mmr} MMR`);
          this.el.clearRankBadge.textContent = parts.join(' • ');
        } else {
          this.el.clearRankBadge.textContent = `⚡ Cleared in ${formatTimeShort(clearSec)}`;
        }
      });

    if (nextMap) {
      this.el.nextLevelKicker.textContent = `UP NEXT • LEVEL ${nextMap.level} / ${TOTAL_LEVELS}`;
      this.el.nextLevelName.textContent = nextMap.name;
      this.el.nextLevelTag.textContent = nextMap.challenge;
    }

    // Lock Continue button until player picks their 1 of 3 Victory Loot Rewards!
    this.el.nextLevelBtn.disabled = true;
    this.el.nextLevelBtn.classList.remove('mw-next-ready');
    this.el.nextLevelBtn.textContent = '🎁 Pick a Loot Reward Above';
    this.el.lootHeading.innerHTML = '<span>🎁</span> Choose Your Victory Loot!';
    this.el.lootClaimedBanner.classList.add('mw-hidden');
    this.el.lootClaimedBanner.textContent = '';

    // Render the 3 illustrated Loot Cards!
    const grid = this.el.lootCardsGrid;
    grid.innerHTML = '';
    const choices = this.sim.pendingLootChoices || [];
    choices.forEach((choice) => {
      const lifeCost = Number(choice.lifeCost) || 0;
      const cantAffordLives = lifeCost > 0 && human.lives <= lifeCost;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `mw-loot-card${cantAffordLives ? ' mw-loot-unaffordable' : ''}`;
      card.dataset.lootId = choice.id;
      card.disabled = cantAffordLives;
      card.style.background = `linear-gradient(180deg, ${choice.bgGrad[0]} 0%, ${choice.bgGrad[1]} 100%)`;
      const costPillHtml =
        lifeCost > 0
          ? `<span class="mw-loot-cost${cantAffordLives ? ' mw-loot-cost-locked' : ''}">${
              cantAffordLives ? `Need ${lifeCost + 1}+ ❤️` : `Costs -${lifeCost} ❤️`
            }</span>`
          : '';
      card.innerHTML = `
        <span class="mw-loot-badge" style="background:${choice.accent}">${choice.badge}</span>
        <canvas class="mw-loot-art" width="136" height="136"></canvas>
        <span class="mw-loot-title">${choice.title}</span>
        <span class="mw-loot-sub">${choice.subtitle}</span>
        ${costPillHtml}
      `;
      grid.appendChild(card);
      this.renderer.renderLootArt(card.querySelector('canvas'), choice.art);

      const pickHandler = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (cantAffordLives) return;
        this._handleLootPick(choice, card);
      };
      card.addEventListener('touchend', pickHandler, { passive: false });
      card.addEventListener('click', pickHandler);
    });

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
    this.sound.unlock();
    const res = this.sim.claimLootChoice(choice.id);
    if (!res.ok) {
      this.sound.playInvalid();
      this.showToast(res.error || 'Cannot claim loot!', 'error');
      return;
    }

    this.sound.playLootClaim();

    // Permanently save Pearl Prism / Magma Drake unlocks so they carry into Online PvP!
    if (choice.kind === 'unlock_tower' || choice.kind === 'unlock_attacker') {
      this.online.savePermanentUnlocks({
        prism: this.sim.campaignPerks.unlockedTowers.prism,
        drake: this.sim.campaignPerks.unlockedAttackers.drake,
      });
    }

    // Animate picked card + stamp CLAIMED! ribbon + dim other two cards
    const allCards = this.el.lootCardsGrid.querySelectorAll('.mw-loot-card');
    allCards.forEach((el) => {
      el.disabled = true;
      if (el === cardEl) {
        el.classList.add('mw-loot-picked');
        const stamp = document.createElement('span');
        stamp.className = 'mw-loot-stamp';
        stamp.textContent = '✓ CLAIMED!';
        el.appendChild(stamp);
      } else {
        el.classList.add('mw-loot-dimmed');
      }
    });

    // Fire celebratory hearts / coins / electric stars right from the chosen card!
    const rect = cardEl.getBoundingClientRect();
    this.victoryFx.launchLootBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, choice.kind);

    // Bounce updated stat tiles live
    const human = this.sim.boards[0];
    const lifeCost = Number(choice.lifeCost) || 0;
    if (choice.kind === 'lives') {
      this.el.clearLivesVal.textContent = `❤️ ${human.lives}`;
      this.el.clearLivesTile.classList.add('mw-stat-boosted');
    } else if (choice.kind === 'gold') {
      const nextGold = START_GOLD + this.sim.campaignPerks.bonusStartGold;
      this.el.clearStartGoldVal.textContent = `💰 ${nextGold}g`;
      this.el.clearGoldTile.classList.add('mw-stat-boosted');
    }
    if (lifeCost > 0) {
      this.el.clearLivesVal.textContent = `❤️ ${human.lives}`;
      this.el.clearLivesTile.classList.add('mw-stat-cost');
    }

    // Show celebratory confirmation strip & enable Continue button!
    const costNote = lifeCost > 0 ? ` (-${lifeCost} ❤️)` : '';
    const pvpBonus =
      choice.kind === 'unlock_tower' || choice.kind === 'unlock_attacker' ? ' (Also unlocked in Online PvP!)' : '';
    this.el.lootHeading.innerHTML = '<span>✨</span> Loot Claimed!';
    this.el.lootClaimedBanner.textContent = `🎉 ${choice.title}${costNote} — ${choice.desc}${pvpBonus}`;
    this.el.lootClaimedBanner.classList.remove('mw-hidden');

    const nextMap = MAPS[this.sim.levelIndex + 1];
    this.el.nextLevelBtn.disabled = false;
    this.el.nextLevelBtn.classList.add('mw-next-ready');
    this.el.nextLevelBtn.textContent = nextMap ? `▶ Continue to Level ${nextMap.level} →` : '▶ Continue →';

    this.syncUnlockVisibility();
    this.syncHud(true);
  }

  _showVictoryOverlay() {
    const clearSec = Math.max(1, Math.round(this.sim.elapsed));
    this.el.winLivesVal.textContent = `❤️ ${this.sim.boards[0].lives}`;
    this.el.winKillsVal.textContent = `${this.sim.totalKills}`;
    this.el.winSentVal.textContent = `${this.sim.totalSent}`;
    if (this.el.campaignWinRankBadge) {
      this.el.campaignWinRankBadge.textContent = `⚡ Level 10 Cleared in ${formatTimeShort(clearSec)} • Syncing Rank...`;
      this.el.campaignWinRankBadge.classList.remove('mw-hidden');
    }
    this.online
      .recordCampaignClear(this.sim.map.level, clearSec, this.sim.boards[0].lives, {
        prism: this.sim.campaignPerks.unlockedTowers.prism,
        drake: this.sim.campaignPerks.unlockedAttackers.drake,
      })
      .then((res) => {
        if (!this.el.campaignWinRankBadge) return;
        if (res?.ok && res.profile) {
          this.el.campaignWinRankBadge.textContent = `⚡ ${formatTimeShort(clearSec)} • Campaign ${res.profile.campaign_score}/600 • ${res.profile.overall_mmr} MMR`;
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

    this.renderer.render(this.sim, this.uiState, rawDt);
    this.victoryFx.stepAndRender(rawDt);
    if (this.titleHero && !this.el.titleOverlay.classList.contains('mw-hidden')) {
      this.titleHero.stepAndRender(rawDt);
    }
    requestAnimationFrame((t) => this._frame(t));
  }
}

new MazeWarsApp();
