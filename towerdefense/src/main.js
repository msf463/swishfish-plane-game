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
} from './constants.js?v=9';
import { MAPS } from './maps.js';
import { GameSimulation } from './simulation.js?v=9';
import { AIController } from './ai.js?v=9';
import { SoundEngine } from './audio.js?v=9';
import { AssetManager } from './assets.js';
import { GameRenderer } from './renderer.js?v=9';
import { InputController } from './input.js';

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

    this._cacheDom();
    this.renderer = new GameRenderer(this.el.canvas, this.el.miniCanvas, this.assets);
    this.victoryFx = new VictoryFxController(this.el.victoryFxCanvas);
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
      startCampaignBtn: q('startCampaignBtn'),
      openGuideFromTitleBtn: q('openGuideFromTitleBtn'),
      levelPickerGrid: q('levelPickerGrid'),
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
      pauseMapSummary: q('pauseMapSummary'),
      resumeBtn: q('resumeBtn'),
      restartCampaignFromPauseBtn: q('restartCampaignFromPauseBtn'),
      quitToTitleBtn: q('quitToTitleBtn'),
      levelClearOverlay: q('levelClearOverlay'),
      levelClearCard: q('levelClearCard'),
      victoryFxCanvas: q('victoryFxCanvas'),
      clearTitle: q('clearTitle'),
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
      victoryOverlay: q('victoryOverlay'),
      winLivesVal: q('winLivesVal'),
      winKillsVal: q('winKillsVal'),
      winSentVal: q('winSentVal'),
      playAgainWinBtn: q('playAgainWinBtn'),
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
        this.startNewCampaign(idx);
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
      this.startNewCampaign(0);
    });
    this.el.resumeBtn.addEventListener('click', () => this.togglePause(false));
    this.el.restartCampaignFromPauseBtn.addEventListener('click', () => this.startNewCampaign(0));
    this.el.quitToTitleBtn.addEventListener('click', () => this.showTitle());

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
    this.el.retryCampaignBtn.addEventListener('click', () => this.startNewCampaign(0));
    this.el.backTitleDefeatBtn.addEventListener('click', () => this.showTitle());
  }

  openInfoGuide(tab = 'towers') {
    if (performance.now() - this.infoClosedAt < 350) return;
    this.input.resetPointerState();
    if (this.sim.phase === PHASE.PLAYING && !this.sim.paused) {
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
    this.victoryFx.clear();
    this.uiState.viewingEnemy = false;
    this.uiState.selectedBuildType = 'coral';
    this.uiState.selectedTowerId = null;
    this.uiState.hoverTile = null;
    this.uiState.hoverPreview = null;
    this.uiState.invalidFlash = null;

    this.sim.startCampaign(startLevelIndex);
    this.ai.reset(startLevelIndex);
    this._hideAllOverlays();
    this.syncUnlockVisibility();
    this.syncSelectionUI();
    this.syncHud(true);
    this.showToast(`Lv.${this.sim.map.level} ${this.sim.map.name} • ${this.sim.map.challenge}`, 'info', 2800);
  }

  showTitle() {
    this.sim.phase = PHASE.TITLE;
    this.sim.paused = false;
    this._hideAllOverlays();
    this.el.titleOverlay.classList.remove('mw-hidden');
  }

  togglePause(forceState) {
    if (this.sim.phase !== PHASE.PLAYING) return;
    this.input.resetPointerState();
    this.sim.paused = typeof forceState === 'boolean' ? forceState : !this.sim.paused;
    if (this.sim.paused) {
      this.el.pauseMapSummary.textContent = `Level ${this.sim.map.level}/${TOTAL_LEVELS} — ${this.sim.map.name}`;
      this.el.pauseOverlay.classList.remove('mw-hidden');
    } else {
      this.el.pauseOverlay.classList.add('mw-hidden');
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
    this.el.infoOverlay.classList.add('mw-hidden');
    this.el.pauseOverlay.classList.add('mw-hidden');
    this.el.levelClearOverlay.classList.add('mw-hidden');
    this.el.victoryOverlay.classList.add('mw-hidden');
    this.el.defeatOverlay.classList.add('mw-hidden');
  }

  syncSelectionUI() {
    for (const [type, btn] of Object.entries(this.el.buildButtons)) {
      btn.classList.toggle('mw-selected', !this.uiState.viewingEnemy && this.uiState.selectedBuildType === type);
    }

    const enemy = this.uiState.viewingEnemy;
    this.el.viewToggleBtn.classList.toggle('mw-viewing-enemy', enemy);
    this.el.viewToggleText.textContent = enemy ? '🏠 Return to My Base' : '👁️ View Enemy Base';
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
    this.el.levelPill.textContent = `Lv ${this.sim.map.level}/${TOTAL_LEVELS}`;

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
            this.showToast(`⚠️ AI upgraded ${def ? def.shortName : 'Unit'} to Lv.${ev.level}!`, 'error');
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
            this.showToast(`👑 King Titan Boss sent at AI! (-3 ❤️)`, 'info');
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
      }
    }
  }

  _showLevelClearOverlay() {
    this.input.resetPointerState();
    const human = this.sim.boards[0];
    const nextMap = MAPS[this.sim.levelIndex + 1];
    const startGoldNext = START_GOLD + this.sim.campaignPerks.bonusStartGold;

    this.el.clearTitle.textContent = `${this.sim.map.name} Cleared!`;
    this.el.clearLivesVal.textContent = `❤️ ${human.lives}`;
    this.el.clearStartGoldVal.textContent = `💰 ${startGoldNext}g`;
    this.el.clearKillsVal.textContent = `${human.kills}`;
    this.el.clearLivesTile.classList.remove('mw-stat-boosted');
    this.el.clearGoldTile.classList.remove('mw-stat-boosted');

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
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'mw-loot-card';
      card.dataset.lootId = choice.id;
      card.style.background = `linear-gradient(180deg, ${choice.bgGrad[0]} 0%, ${choice.bgGrad[1]} 100%)`;
      card.innerHTML = `
        <span class="mw-loot-badge" style="background:${choice.accent}">${choice.badge}</span>
        <canvas class="mw-loot-art" width="136" height="136"></canvas>
        <span class="mw-loot-title">${choice.title}</span>
        <span class="mw-loot-sub">${choice.subtitle}</span>
      `;
      grid.appendChild(card);
      this.renderer.renderLootArt(card.querySelector('canvas'), choice.art);

      const pickHandler = (e) => {
        e.preventDefault();
        e.stopPropagation();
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
    if (!res.ok) return;

    this.sound.playLootClaim();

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
    if (choice.kind === 'lives') {
      this.el.clearLivesVal.textContent = `❤️ ${human.lives}`;
      this.el.clearLivesTile.classList.add('mw-stat-boosted');
    } else if (choice.kind === 'gold') {
      const nextGold = START_GOLD + this.sim.campaignPerks.bonusStartGold;
      this.el.clearStartGoldVal.textContent = `💰 ${nextGold}g`;
      this.el.clearGoldTile.classList.add('mw-stat-boosted');
    }

    // Show celebratory confirmation strip & enable Continue button!
    this.el.lootHeading.innerHTML = '<span>✨</span> Loot Claimed!';
    this.el.lootClaimedBanner.textContent = `🎉 ${choice.title} — ${choice.desc}`;
    this.el.lootClaimedBanner.classList.remove('mw-hidden');

    const nextMap = MAPS[this.sim.levelIndex + 1];
    this.el.nextLevelBtn.disabled = false;
    this.el.nextLevelBtn.classList.add('mw-next-ready');
    this.el.nextLevelBtn.textContent = nextMap ? `▶ Continue to Level ${nextMap.level} →` : '▶ Continue →';

    this.syncUnlockVisibility();
    this.syncHud(true);
  }

  _showVictoryOverlay() {
    this.el.winLivesVal.textContent = `❤️ ${this.sim.boards[0].lives}`;
    this.el.winKillsVal.textContent = `${this.sim.totalKills}`;
    this.el.winSentVal.textContent = `${this.sim.totalSent}`;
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
      this._processEvents();
      this.syncHud(false);
    }

    this.renderer.render(this.sim, this.uiState, rawDt);
    this.victoryFx.stepAndRender(rawDt);
    requestAnimationFrame((t) => this._frame(t));
  }
}

new MazeWarsApp();
