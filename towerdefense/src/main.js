// SwishFish Maze Wars — Main Orchestrator & 60Hz Fixed-Timestep Game Loop

import {
  FIXED_DT,
  MAX_FRAME_DT,
  INCOME_INTERVAL,
  SELL_REFUND_RATE,
  TOTAL_LEVELS,
  CMD,
  PHASE,
  TOWERS,
  TOWER_LIST,
  ATTACKERS,
  ATTACKER_LIST,
  ATTACK_TECH_LEVELS,
  getTowerLevelStats,
  getTowerUpgradeCost,
  getAttackTech,
  getNextAttackTechCost,
} from './constants.js';
import { MAPS } from './maps.js';
import { GameSimulation } from './simulation.js';
import { AIController } from './ai.js';
import { SoundEngine } from './audio.js';
import { AssetManager } from './assets.js';
import { GameRenderer } from './renderer.js';
import { InputController } from './input.js';

const RING_CIRCUMFERENCE = 2 * Math.PI * 11;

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

    this._cacheDom();
    this.renderer = new GameRenderer(this.el.canvas, this.el.miniCanvas, this.assets);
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
        upgradeAttackTech: () => this.upgradeAttackTech(),
      },
    });

    this._bindDomEvents();
    this._buildLevelPicker();
    const syncSize = () => this.renderer.resize();
    syncSize();
    window.addEventListener('resize', syncSize);
    window.addEventListener('orientationchange', () => setTimeout(syncSize, 120));
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', syncSize);
    }
    if (typeof ResizeObserver !== 'undefined' && this.el.canvas.parentElement) {
      new ResizeObserver(syncSize).observe(this.el.canvas.parentElement);
    }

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
      mapNameLabel: q('mapNameLabel'),
      pathLenLabel: q('pathLenLabel'),
      goldBox: q('goldBox'),
      goldVal: q('goldVal'),
      incomeRingFg: q('incomeRingFg'),
      incomeVal: q('incomeVal'),
      incomeSecVal: q('incomeSecVal'),
      miniMapToggleBtn: q('miniMapToggleBtn'),
      miniMapBadge: q('miniMapBadge'),
      viewToggleBtn: q('viewToggleBtn'),
      viewToggleText: q('viewToggleText'),
      aiEcoLabel: q('aiEcoLabel'),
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
      btnInfo: q('btnInfo'),
      btnMute: q('btnMute'),
      btnPause: q('btnPause'),
      attackTechBtn: q('attackTechBtn'),
      attackTechLabel: q('attackTechLabel'),
      attackTechCost: q('attackTechCost'),
      incBadges: {
        fry: q('incFryBadge'),
        brute: q('incBruteBadge'),
        rider: q('incRiderBadge'),
        boss: q('incBossBadge'),
      },
      sendButtons: {
        fry: q('sendFryBtn'),
        brute: q('sendBruteBtn'),
        rider: q('sendRiderBtn'),
        boss: q('sendBossBtn'),
      },
      buildButtons: {
        coral: q('buildCoralBtn'),
        storm: q('buildStormBtn'),
        rex: q('buildRexBtn'),
      },
      titleOverlay: q('titleOverlay'),
      startCampaignBtn: q('startCampaignBtn'),
      openGuideFromTitleBtn: q('openGuideFromTitleBtn'),
      levelPickerGrid: q('levelPickerGrid'),
      infoOverlay: q('infoOverlay'),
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
      clearTitle: q('clearTitle'),
      clearLivesVal: q('clearLivesVal'),
      clearIncomeVal: q('clearIncomeVal'),
      clearKillsVal: q('clearKillsVal'),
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
    this.el.attackTechBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.sound.unlock();
      this.upgradeAttackTech();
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

    this.el.miniMapToggleBtn.addEventListener('click', () => this.toggleEnemyView());
    this.el.viewToggleBtn.addEventListener('click', () => this.toggleEnemyView());
    this.el.enemyBannerBtn.addEventListener('click', () => {
      if (this.uiState.viewingEnemy) this.toggleEnemyView();
    });

    this.el.btnInfo.addEventListener('click', () => {
      this.sound.unlock();
      this.openInfoGuide(this.infoTab);
    });
    this.el.openGuideFromTitleBtn.addEventListener('click', () => {
      this.sound.unlock();
      this.openInfoGuide('towers');
    });
    this.el.tabTowersBtn.addEventListener('click', () => this.renderInfoTab('towers'));
    this.el.tabAttackersBtn.addEventListener('click', () => this.renderInfoTab('attackers'));
    this.el.closeInfoBtn.addEventListener('click', () => this.closeInfoGuide());
    this.el.closeInfoDoneBtn.addEventListener('click', () => this.closeInfoGuide());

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
      this.sound.unlock();
      this.uiState.viewingEnemy = false;
      this.uiState.selectedTowerId = null;
      this.uiState.hoverTile = null;
      this.uiState.hoverPreview = null;
      this.sim.advanceToNextLevel();
      this.ai.reset(this.sim.levelIndex);
      this._hideAllOverlays();
      this.syncSelectionUI();
      this.syncHud(true);
      this.showToast(`Level ${this.sim.map.level}: ${this.sim.map.name}`, 'info');
    });

    this.el.playAgainWinBtn.addEventListener('click', () => this.startNewCampaign(0));
    this.el.retryCampaignBtn.addEventListener('click', () => this.startNewCampaign(0));
    this.el.backTitleDefeatBtn.addEventListener('click', () => this.showTitle());
  }

  openInfoGuide(tab = 'towers') {
    if (this.sim.phase === PHASE.PLAYING && !this.sim.paused) {
      this.sim.paused = true;
      this.pausedByInfo = true;
    } else {
      this.pausedByInfo = false;
    }
    this.el.closeInfoDoneBtn.textContent = this.sim.phase === PHASE.PLAYING ? '▶ Back to Battle' : '← Back to Title';
    this.renderInfoTab(tab);
    this.el.infoOverlay.classList.remove('mw-hidden');
  }

  closeInfoGuide() {
    this.el.infoOverlay.classList.add('mw-hidden');
    if (this.pausedByInfo && this.sim.phase === PHASE.PLAYING) {
      this.sim.paused = false;
    }
    this.pausedByInfo = false;
  }

  renderInfoTab(tab) {
    this.infoTab = tab;
    const isTowers = tab === 'towers';
    this.el.tabTowersBtn.classList.toggle('mw-tab-active', isTowers);
    this.el.tabAttackersBtn.classList.toggle('mw-tab-active', !isTowers);
    this.el.tabTowersBtn.setAttribute('aria-selected', String(isTowers));
    this.el.tabAttackersBtn.setAttribute('aria-selected', String(!isTowers));

    const container = this.el.infoListBody;
    container.innerHTML = '';
    container.scrollTop = 0;

    const barHtml = (label, pct, rank, valText, color) => `
      <div class="mw-bar-row">
        <span class="mw-bar-label">${label}</span>
        <div class="mw-bar-track"><div class="mw-bar-fill" style="width:${pct}%;background:${color}"></div></div>
        <span class="mw-bar-rank mw-rank-${rank}">${rank}</span>
        <span class="mw-bar-val">${valText}</span>
      </div>
    `;

    if (isTowers) {
      this.el.infoSubLabel.textContent = 'Upgrade towers Lv.1 → Lv.3 • Sell anytime for 75% refund';
      const towerProfiles = {
        coral: {
          tip: 'Best cheap maze builder! High fire rate shreds Scout Frys early.',
          bars: [
            ['Strength', 44, 'B', '9 → 30 dmg', '#f59e0b'],
            ['Speed', 96, 'S', '2.2 → 3.0/s', '#22c55e'],
            ['Range', 62, 'B', '2.5 → 3.1', '#38bdf8'],
            ['Utility', 30, 'C', 'Single Hit', '#818cf8'],
          ],
          badges: ['Cheap Wall', 'Fast DPS'],
        },
        storm: {
          tip: 'Essential choke-point tower! Slows swarms & Bosses by 35% for 2s.',
          bars: [
            ['Strength', 56, 'B', '12 → 40 AoE', '#f59e0b'],
            ['Speed', 55, 'B', '1.0 → 1.3/s', '#22c55e'],
            ['Range', 54, 'B', '2.3 → 2.8', '#38bdf8'],
            ['Utility', 100, 'S', '35% Slow+AoE', '#818cf8'],
          ],
          badges: ['AoE Splash', '35% Slow (2s)'],
        },
        rex: {
          tip: 'Volcanic boss-killer! Massive range snipes Brutes & King Titans.',
          bars: [
            ['Strength', 100, 'S', '56 → 190', '#ef4444'],
            ['Speed', 34, 'C', '0.55 → 0.76/s', '#22c55e'],
            ['Range', 100, 'S', '3.8 → 4.7', '#38bdf8'],
            ['Utility', 60, 'B', 'Boss Sniper', '#818cf8'],
          ],
          badges: ['Longest Range', 'Armor Breaker'],
        },
      };

      for (const def of TOWER_LIST) {
        const p = towerProfiles[def.id];
        const lv = def.levels;
        const card = document.createElement('div');
        card.className = 'mw-unit-card';
        card.innerHTML = `
          <div class="mw-uc-head">
            <canvas class="mw-uc-portrait" width="108" height="108"></canvas>
            <div class="mw-uc-meta">
              <div class="mw-uc-name-row">
                <span class="mw-uc-name">${def.name}</span>
                <span class="mw-uc-cost-pill">💰 ${def.cost}g</span>
              </div>
              <div class="mw-uc-role">${def.subtitle}</div>
              <div class="mw-uc-badges">
                ${p.badges.map((b) => `<span class="mw-mini-tag">${b}</span>`).join('')}
                <span class="mw-mini-tag mw-mini-tag-green">Lv2: ${lv[1].upgradeCost}g • Lv3: ${lv[2].upgradeCost}g</span>
              </div>
            </div>
          </div>
          <div class="mw-bars-grid">
            ${p.bars.map((b) => barHtml(...b)).join('')}
          </div>
          <div class="mw-uc-tip">💡 ${p.tip}</div>
        `;
        container.appendChild(card);
        this.renderer.renderPortrait(card.querySelector('canvas'), 'tower', def.id);
      }
    } else {
      const curTier = this.sim.boards[0].attackTech || 1;
      const tech = getAttackTech(curTier);
      this.el.infoSubLabel.textContent = `Showing stats at your current Attack Tier ${curTier} (${tech.hpMult}× HP)`;

      const unitProfiles = {
        fry: {
          tip: 'Fastest unit & highest income-per-gold! Spam early to snowball economy.',
          bars: (hp, spd, inc) => [
            ['Health', 22, 'C', `${hp} HP`, '#ef4444'],
            ['Speed', 100, 'S', `${spd.toFixed(1)} t/s`, '#22c55e'],
            ['Breach', 34, 'C', '-1 ❤️', '#f97316'],
            ['Eco Value', 100, 'S', `+${inc}/5s`, '#eab308'],
          ],
        },
        brute: {
          tip: 'Heavy armored tank! Send ahead of Frys to soak Rex sniper shots.',
          bars: (hp, spd, inc) => [
            ['Health', 52, 'B', `${hp} HP`, '#ef4444'],
            ['Speed', 42, 'C', `${spd.toFixed(1)} t/s`, '#22c55e'],
            ['Breach', 34, 'C', '-1 ❤️', '#f97316'],
            ['Eco Value', 86, 'A', `+${inc}/5s`, '#eab308'],
          ],
        },
        rider: {
          tip: 'Fast elite breaker! Deals -2 ❤️ on breach & shreds weak single-target mazes.',
          bars: (hp, spd, inc) => [
            ['Health', 72, 'A', `${hp} HP`, '#ef4444'],
            ['Speed', 88, 'A', `${spd.toFixed(1)} t/s`, '#22c55e'],
            ['Breach', 68, 'A', '-2 ❤️', '#f97316'],
            ['Eco Value', 88, 'A', `+${inc}/5s`, '#eab308'],
          ],
        },
        boss: {
          tip: 'Crowned Mega Boss! Massive HP, deals -3 ❤️ on breach & breaks late-game stalemates!',
          bars: (hp, spd, inc) => [
            ['Health', 100, 'S', `${hp} HP`, '#ef4444'],
            ['Speed', 54, 'B', `${spd.toFixed(1)} t/s`, '#22c55e'],
            ['Breach', 100, 'S', '-3 ❤️ BOSS', '#dc2626'],
            ['Eco Value', 94, 'S', `+${inc}/5s`, '#eab308'],
          ],
        },
      };

      for (const def of ATTACKER_LIST) {
        const p = unitProfiles[def.id];
        const hp = Math.round(def.hp * tech.hpMult);
        const spd = def.speed * tech.speedMult;
        const inc = Math.round(def.incomeBonus * tech.incomeMult);
        const card = document.createElement('div');
        card.className = 'mw-unit-card';
        card.innerHTML = `
          <div class="mw-uc-head">
            <canvas class="mw-uc-portrait" width="108" height="108"></canvas>
            <div class="mw-uc-meta">
              <div class="mw-uc-name-row">
                <span class="mw-uc-name">${def.isBoss ? '👑 ' : ''}${def.name}</span>
                <span class="mw-uc-cost-pill">💰 ${def.cost}g</span>
              </div>
              <div class="mw-uc-role">${def.subtitle}</div>
              <div class="mw-uc-badges">
                <span class="mw-mini-tag mw-mini-tag-green">+${inc}g / 5s Income</span>
                <span class="mw-mini-tag ${def.lifeDamage >= 2 ? 'mw-mini-tag-red' : ''}">-${def.lifeDamage} ❤️ Breach</span>
              </div>
            </div>
          </div>
          <div class="mw-bars-grid">
            ${p.bars(hp, spd, inc).map((b) => barHtml(...b)).join('')}
          </div>
          <div class="mw-uc-tip">💡 ${p.tip}</div>
        `;
        container.appendChild(card);
        this.renderer.renderPortrait(card.querySelector('canvas'), 'attacker', def.id);
      }

      // Attack Tech Tier scaling summary card
      const techCard = document.createElement('div');
      techCard.className = 'mw-tech-card';
      techCard.innerHTML = `
        <div class="mw-tech-card-title">⬆ Attack Tech Upgrades (Button at Bottom-Left)</div>
        <div class="mw-tech-tiers">
          ${ATTACK_TECH_LEVELS.slice(1)
            .map(
              (t) =>
                `<div class="mw-tech-chip"><b>T${t.level} (${t.upgradeCost}g):</b> ${t.hpMult}× HP • +${Math.round(
                  (t.speedMult - 1) * 100
                )}% Spd • ${t.incomeMult}× Inc</div>`
            )
            .join('')}
        </div>
      `;
      container.appendChild(techCard);
    }
  }

  startNewCampaign(startLevelIndex = 0) {
    this.uiState.viewingEnemy = false;
    this.uiState.selectedBuildType = 'coral';
    this.uiState.selectedTowerId = null;
    this.uiState.hoverTile = null;
    this.uiState.hoverPreview = null;
    this.uiState.invalidFlash = null;

    this.sim.startCampaign(startLevelIndex);
    this.ai.reset(startLevelIndex);
    this._hideAllOverlays();
    this.syncSelectionUI();
    this.syncHud(true);
    this.showToast(`Level ${this.sim.map.level}: ${this.sim.map.name}`, 'info');
  }

  showTitle() {
    this.sim.phase = PHASE.TITLE;
    this.sim.paused = false;
    this._hideAllOverlays();
    this.el.titleOverlay.classList.remove('mw-hidden');
  }

  togglePause(forceState) {
    if (this.sim.phase !== PHASE.PLAYING) return;
    this.sim.paused = typeof forceState === 'boolean' ? forceState : !this.sim.paused;
    if (this.sim.paused) {
      this.el.pauseMapSummary.textContent = `Level ${this.sim.map.level}/${TOTAL_LEVELS} — ${this.sim.map.name}`;
      this.el.pauseOverlay.classList.remove('mw-hidden');
    } else {
      this.el.pauseOverlay.classList.add('mw-hidden');
    }
  }

  toggleBuildTool(towerType) {
    if (this.uiState.viewingEnemy) {
      this.uiState.viewingEnemy = false;
    }
    this.uiState.selectedTowerId = null;
    this.uiState.selectedBuildType = this.uiState.selectedBuildType === towerType ? null : towerType;
    this.uiState.hoverTile = null;
    this.uiState.hoverPreview = null;
    this.syncSelectionUI();
  }

  toggleEnemyView() {
    if (this.sim.phase !== PHASE.PLAYING) return;
    this.sound.unlock();
    this.sound.playToggleView();
    this.uiState.viewingEnemy = !this.uiState.viewingEnemy;
    this.uiState.selectedTowerId = null;
    this.uiState.hoverTile = null;
    this.uiState.hoverPreview = null;
    this.syncSelectionUI();
    this.syncHud(true);
  }

  upgradeAttackTech() {
    if (this.sim.phase !== PHASE.PLAYING || this.sim.paused) return;
    const res = this.sim.dispatchCommand(0, { type: CMD.UPGRADE_ATTACK_TECH });
    if (!res.ok) {
      this.sound.playInvalid();
      this.showToast(res.error || 'Cannot Upgrade Attackers!', 'error');
    } else {
      this.hudDirty = true;
      this.showToast(`⚔️ Attackers Upgraded to Tier ${res.tier}! (+HP, +Speed, +Income)`, 'info');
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

  showToast(message, kind = 'error') {
    const el = this.el.toastBanner;
    el.textContent = message;
    el.classList.remove('mw-hidden', 'mw-toast-info');
    if (kind === 'info') el.classList.add('mw-toast-info');
    if (this.toastTimeout) clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => {
      el.classList.add('mw-hidden');
    }, 1800);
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
    this.el.miniMapToggleBtn.classList.toggle('mw-active-enemy', enemy);
    this.el.miniMapBadge.textContent = enemy ? '🏠 ME' : '👁️ AI';
    this.el.enemyBannerBtn.classList.toggle('mw-hidden', !enemy);

    const tower = !enemy && this.uiState.selectedTowerId ? this.sim.getTowerById(0, this.uiState.selectedTowerId) : null;
    if (!tower) {
      this.el.towerContextBar.classList.add('mw-hidden');
      return;
    }

    const def = TOWERS[tower.type];
    const st = getTowerLevelStats(tower.type, tower.level);
    const upCost = getTowerUpgradeCost(tower.type, tower.level);
    const refund = Math.round(tower.investedGold * SELL_REFUND_RATE);
    const humanGold = this.sim.boards[0].gold;

    this.el.tbName.textContent = def.name;
    this.el.tbLevel.textContent = `Lv.${tower.level}/3`;

    let statStr = `DMG ${st.damage} • RNG ${st.range.toFixed(1)} • ${st.fireRate.toFixed(1)}/s`;
    if (def.slowFactor > 0) statStr += ` • 35% Slow`;
    this.el.tbStats.textContent = statStr;

    if (upCost === null) {
      this.el.tbUpgradeLabel.textContent = 'MAX';
      this.el.tbUpgradeCost.textContent = 'Lv.3';
      this.el.tbUpgradeBtn.disabled = true;
    } else {
      const nextSt = getTowerLevelStats(tower.type, tower.level + 1);
      this.el.tbUpgradeLabel.textContent = `⬆ Lv.${tower.level + 1} (${nextSt.damage})`;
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
    this.el.mapNameLabel.textContent = this.sim.map.name;

    const viewedBoard = this.uiState.viewingEnemy ? ai : human;
    this.el.pathLenLabel.textContent = `Path ${viewedBoard.pathLength}`;

    this.el.goldVal.textContent = `${Math.floor(human.gold)}`;
    this.el.incomeVal.textContent = `+${human.income}`;
    this.el.aiEcoLabel.textContent = `AI: +${ai.income} (T${ai.attackTech})`;

    // Attack Tech Tier button state + live income badges on Send buttons
    const tech = getAttackTech(human.attackTech);
    const nextTechCost = getNextAttackTechCost(human.attackTech);
    if (nextTechCost === null) {
      this.el.attackTechLabel.textContent = `★ T${human.attackTech}`;
      this.el.attackTechCost.textContent = 'MAX';
      this.el.attackTechBtn.disabled = true;
      this.el.attackTechBtn.classList.remove('mw-tech-ready', 'mw-unaffordable');
    } else {
      const canBuyTech = human.gold >= nextTechCost;
      this.el.attackTechLabel.textContent = `⬆ T${human.attackTech + 1}`;
      this.el.attackTechCost.textContent = `${nextTechCost}g`;
      this.el.attackTechBtn.disabled = false;
      this.el.attackTechBtn.classList.toggle('mw-unaffordable', !canBuyTech);
      this.el.attackTechBtn.classList.toggle('mw-tech-ready', canBuyTech);
    }

    for (const [unitType, btn] of Object.entries(this.el.sendButtons)) {
      const def = ATTACKERS[unitType];
      btn.classList.toggle('mw-unaffordable', human.gold < def.cost);
      if (this.el.incBadges[unitType]) {
        const inc = Math.round(def.incomeBonus * tech.incomeMult);
        this.el.incBadges[unitType].textContent = `+${inc}`;
      }
    }
    for (const [towerType, btn] of Object.entries(this.el.buildButtons)) {
      btn.classList.toggle('mw-unaffordable', human.gold < TOWERS[towerType].cost);
    }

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
        case 'attack_tech_upgraded':
          if (ev.playerId === 0) this.sound.playTechUpgrade();
          else this.showToast(`⚠️ AI upgraded attackers to Tier ${ev.tier}!`, 'error');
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
    const human = this.sim.boards[0];
    const nextMap = MAPS[this.sim.levelIndex + 1];
    this.el.clearTitle.textContent = `${this.sim.map.name} Cleared!`;
    this.el.clearLivesVal.textContent = `❤️ ${human.lives}`;
    this.el.clearIncomeVal.textContent = `+${human.income}/5s`;
    this.el.clearKillsVal.textContent = `${human.kills}`;

    if (nextMap) {
      this.el.nextLevelKicker.textContent = `UP NEXT • LEVEL ${nextMap.level} / ${TOTAL_LEVELS}`;
      this.el.nextLevelName.textContent = nextMap.name;
      this.el.nextLevelTag.textContent = nextMap.tagline;
      this.el.nextLevelBtn.textContent = `Continue to Level ${nextMap.level} →`;
    }
    this._hideAllOverlays();
    this.el.levelClearOverlay.classList.remove('mw-hidden');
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
    requestAnimationFrame((t) => this._frame(t));
  }
}

new MazeWarsApp();
