// SwishFish: The Plane Game — Complete Modern Arcade UI & Screen Controller

import {
  WORLD_W,
  WORLD_H,
  SPEED_MODES,
  CONTROL_MODES,
  CHARACTERS,
  POWERUP_UPGRADES,
  UTILITIES,
  BONUS_OFFERS,
  ACHIEVEMENTS,
  TROPHY_REWARD_TOKENS,
  SPACE_WORLD_SCORE,
  THEMES,
} from './constants.js?v=10';
import { GameRenderer } from './renderer.js?v=22';

const svgIco = (name, cls = 'sm') =>
  `<svg class="sf-ico ${cls}" aria-hidden="true"><use href="#ico-${name}"/></svg>`;

export class UIController {
  constructor(root, storage, audio, engine, leaderboard, cloud, { showClassicAudioOption = true } = {}) {
    this.root = root;
    this.storage = storage;
    this.audio = audio;
    this.engine = engine;
    this.leaderboard = leaderboard;
    this.cloud = cloud;
    this.showClassicAudioOption = showClassicAudioOption;

    this.currentScreen = 'splash';
    this.storeTab = 'powerups';
    this.lbTab = 'all_time';
    this.accountMode = 'signup'; // 'signup' | 'signin'
    this.authMessage = null;
    this.authBusy = false;
    this.instructionPage = 0;
    this.toastQueue = [];
    this.toastActive = false;
    this.preflightTimer = null;
    this.lastGameOver = null;
    this._xmasArtPreloaded = false;
    this._retroArtPreloaded = false;
    this._hudCache = {};
    this.gyroStatus =
      typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function'
        ? 'needsTap'
        : 'ready';

    this._bindDomRefs();
    this._bindEvents();
    this.engine.syncThemeFromStorage?.();
    if (this.storage.isChristmasActive()) this._preloadXmasLoseScreens();
    if (this.storage.isRetroActive()) this._preloadRetroLoseScreens();
    this.showSplash();
  }

  _preloadXmasLoseScreens() {
    if (this._xmasArtPreloaded || typeof Image === 'undefined') return;
    this._xmasArtPreloaded = true;
    for (const src of ['assets/art/lose-xmas-clouds.jpg?v=1', 'assets/art/lose-xmas-fuel.jpg?v=1']) {
      const img = new Image();
      img.src = src;
    }
  }

  _preloadRetroLoseScreens() {
    if (this._retroArtPreloaded || typeof Image === 'undefined') return;
    this._retroArtPreloaded = true;
    for (const src of ['assets/art/lose-retro-clouds.jpg?v=2', 'assets/art/lose-retro-fuel.jpg?v=2']) {
      const img = new Image();
      img.src = src;
    }
  }

  _isMobileDevice() {
    if (typeof window === 'undefined') return false;
    const ua = navigator.userAgent || '';
    const isMobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
    const isIPadOS = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
    const isStandalone = Boolean(
      window.navigator.standalone === true ||
      window.matchMedia?.('(display-mode: standalone)')?.matches ||
      window.matchMedia?.('(display-mode: fullscreen)')?.matches
    );
    const isCoarsePointer = Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);
    const hasTouchSmallScreen = (navigator.maxTouchPoints > 0 || 'ontouchstart' in window) && window.innerWidth <= 900;
    return isMobileUA || isIPadOS || isStandalone || isCoarsePointer || hasTouchSmallScreen;
  }

  _bindDomRefs() {
    const q = (id) => this.root.querySelector(`#${id}`);
    this.el = {
      canvas: q('gameCanvas'),
      stage: q('arcadeStage'),
      // Screens
      splash: q('screenSplash'),
      menu: q('screenMenu'),
      hud: q('screenHud'),
      tutorialOverlay: q('screenTutorial'),
      preflight: q('screenPreflight'),
      pause: q('screenPause'),
      countdown: q('screenCountdown'),
      gameover: q('screenGameover'),
      store: q('screenStore'),
      hangar: q('screenHangar'),
      account: q('screenAccount'),
      leaderboard: q('screenLeaderboard'),
      instructions: q('screenInstructions'),
      trophies: q('screenTrophies'),
      toast: q('trophyToast'),
      toastTitle: q('toastTitle'),
      toastDesc: q('toastDesc'),

      // Menu dynamic labels
      menuBestScore: q('menuBestScore'),
      menuTokens: q('menuTokens'),
      menuTrophyCount: q('menuTrophyCount'),
      menuAccountBtn: q('btnMenuAccount'),
      menuAudioBtn: q('btnMenuAudio'),

      // HUD dynamic elements
      hudScore: q('hudScore'),
      hudCloudMult: q('hudCloudMult'),
      hudPps: q('hudPps'),
      hudFuelBar: q('hudFuelBar'),
      hudFuelText: q('hudFuelText'),
      hudReserveWrap: q('hudReserveWrap'),
      hudReserveBar: q('hudReserveBar'),
      hudRunTokens: q('hudRunTokens'),
      hudActiveTimer: q('hudActiveTimer'),
      hudJumpTimer: q('hudJumpTimer'),
      hudJumpTimeText: q('hudJumpTimeText'),
      hudJumpBar: q('hudJumpBar'),
      hudWindBtn: q('hudWindBtn'),
      hudWindCount: q('hudWindCount'),
      hudPowerBtn: q('hudPowerBtn'),
      hudPowerLabel: q('hudPowerLabel'),
      hudControlHint: q('hudControlHint'),
      countdownNum: q('countdownNum'),

      // Tutorial
      tutTitle: q('tutTitle'),
      tutBody: q('tutBody'),
      tutActions: q('tutActions'),

      // Game Over
      goBadge: q('goBadge'),
      goTitle: q('goTitle'),
      goScore: q('goScore'),
      goNewBest: q('goNewBest'),
      goBonusPill: q('goBonusPill'),
      goRankPill: q('goRankPill'),
      goCallsignBox: q('goCallsignBox'),
      goCallsignInput: q('goCallsignInput'),
      goCloudCta: q('goCloudCta'),
      goClouds: q('goClouds'),
      goTokens: q('goTokens'),
      goBestScore: q('goBestScore'),
      goBestClouds: q('goBestClouds'),
      goWallet: q('goWallet'),

      // Store
      storeTokens: q('storeTokens'),
      storeContent: q('storeContent'),

      // Hangar
      hangarContent: q('hangarContent'),

      // Cloud Account
      accountContent: q('accountContent'),

      // Leaderboard
      lbCallsignInput: q('lbCallsignInput'),
      lbContent: q('lbContent'),

      // Instructions
      instBody: q('instBody'),
      instDots: q('instDots'),

      // Trophies
      trophiesSummary: q('trophiesSummary'),
      trophiesList: q('trophiesList'),

      // Pre-flight
      preflightBody: q('preflightBody'),
      preflightBar: q('preflightBar'),
    };
  }

  _bindEvents() {
    // Pointer controls on canvas
    const canvas = this.el.canvas;
    const toWorldXY = (clientX, clientY) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      const x = ((clientX - rect.left) / rect.width) * WORLD_W;
      const y = ((clientY - rect.top) / rect.height) * WORLD_H;
      return [x, y];
    };

    if ('PointerEvent' in window) {
      let activePointerId = null;
      canvas.addEventListener('pointerdown', (e) => {
        if (e.isPrimary === false) return;
        activePointerId = e.pointerId;
        try {
          canvas.setPointerCapture?.(e.pointerId);
        } catch (_) {}
        const pt = toWorldXY(e.clientX, e.clientY);
        if (pt) this.engine.onPointerDown(pt[0], pt[1]);
      });
      canvas.addEventListener('pointermove', (e) => {
        if (activePointerId !== null && e.pointerId !== activePointerId) return;
        const pt = toWorldXY(e.clientX, e.clientY);
        if (pt) this.engine.onPointerMove(pt[0], pt[1]);
      });
      const endPointer = (e) => {
        if (activePointerId !== null && e.pointerId !== activePointerId) return;
        activePointerId = null;
        this.engine.onPointerUp();
      };
      canvas.addEventListener('pointerup', endPointer);
      canvas.addEventListener('pointercancel', endPointer);
      // Prevent iPadOS Safari scroll/bounce/selection gestures on canvas touch
      canvas.addEventListener(
        'touchmove',
        (e) => {
          e.preventDefault();
        },
        { passive: false }
      );
    } else {
      // Fallback for older iPadOS / iOS 12 Safari without PointerEvent
      let activeTouchId = null;
      canvas.addEventListener(
        'touchstart',
        (e) => {
          e.preventDefault();
          const t = e.changedTouches[0];
          if (!t || activeTouchId !== null) return;
          activeTouchId = t.identifier;
          const pt = toWorldXY(t.clientX, t.clientY);
          if (pt) this.engine.onPointerDown(pt[0], pt[1]);
        },
        { passive: false }
      );
      canvas.addEventListener(
        'touchmove',
        (e) => {
          e.preventDefault();
          for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (t.identifier === activeTouchId) {
              const pt = toWorldXY(t.clientX, t.clientY);
              if (pt) this.engine.onPointerMove(pt[0], pt[1]);
              break;
            }
          }
        },
        { passive: false }
      );
      const endTouch = (e) => {
        for (let i = 0; i < e.changedTouches.length; i++) {
          if (e.changedTouches[i].identifier === activeTouchId) {
            activeTouchId = null;
            this.engine.onPointerUp();
            break;
          }
        }
      };
      canvas.addEventListener('touchend', endTouch, { passive: true });
      canvas.addEventListener('touchcancel', endTouch, { passive: true });
    }

    // Keyboard controls
    window.addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        if (this.currentScreen === 'playing' || this.currentScreen === 'tutorial') {
          e.preventDefault();
        }
      }
      this.audio.unlock();
      this.engine.setKey(e.code, true);
    });
    window.addEventListener('keyup', (e) => {
      this.engine.setKey(e.code, false);
    });

    // Mobile Gyroscope (Tilt) & Accelerometer (Shake) listeners
    window.addEventListener('deviceorientation', (e) => {
      this.engine.onDeviceOrientation(e);
    });
    window.addEventListener('devicemotion', (e) => {
      this.engine.onDeviceMotion(e.accelerationIncludingGravity || e.acceleration);
    });

    // Delegated button clicks inside root
    this.root.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      this.audio.unlock();
      const action = btn.dataset.action;
      const param = btn.dataset.param;
      this._handleAction(action, param, btn);
    });

    // Press Enter inside any callsign or auth input to submit immediately
    this.root.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      const id = e.target?.id;
      if (id === 'lbCallsignInput') this._saveCallsignFrom(e.target, true);
      else if (id === 'goCallsignInput') this._saveCallsignFrom(e.target, false);
      else if (id === 'hangarCallsignInput') this._saveCallsignFrom(e.target, true);
      else if (id === 'authEmail' || id === 'authPassword' || id === 'authCallsign') {
        this._submitAuthForm();
      }
    });
  }

  requestMotionPermissions() {
    const reqOri =
      typeof DeviceOrientationEvent !== 'undefined' &&
      typeof DeviceOrientationEvent.requestPermission === 'function';
    const reqMot =
      typeof DeviceMotionEvent !== 'undefined' &&
      typeof DeviceMotionEvent.requestPermission === 'function';

    if (reqOri) {
      DeviceOrientationEvent.requestPermission()
        .then((res) => {
          this.gyroStatus = res === 'granted' ? 'granted' : 'denied';
          if (this.currentScreen === 'hangar') this._renderHangar();
        })
        .catch(() => {});
    }
    if (reqMot) {
      DeviceMotionEvent.requestPermission().catch(() => {});
    }
  }

  _handleAction(action, param) {
    switch (action) {
      case 'skipSplash':
        this.showMenu();
        break;
      case 'tapTitleLogo': {
        if (this._logoAnimBusy) break;
        const logoEl = this.root.querySelector('#menuTitleClouds');
        let worldX = WORLD_W / 2;
        let worldY = WORLD_H * 0.23;
        if (logoEl && this.el.canvas) {
          const lr = logoEl.getBoundingClientRect();
          const cr = this.el.canvas.getBoundingClientRect();
          if (cr.width > 0 && cr.height > 0) {
            worldX = ((lr.left + lr.width * 0.5 - cr.left) / cr.width) * WORLD_W;
            worldY = ((lr.top + lr.height * 0.5 - cr.top) / cr.height) * WORLD_H;
          }
        }
        const effect = this.engine.triggerMenuLogoFun(worldX, worldY);
        if (effect) {
          this._playLogoCloudAnim(effect);
        }
        break;
      }
      case 'play':
        this.audio.playSfx('click');
        if (this.storage.data.controlMode === CONTROL_MODES.AUTO || (this.storage.data.upgrades.windControl || 0) > 0) {
          this.requestMotionPermissions();
        }
        if (!this.storage.data.tutorialCompleted) {
          this.launchTutorial(false);
        } else {
          this.showPreflight();
        }
        break;
      case 'launchNow':
        this.audio.playSfx('click');
        if (this.storage.data.controlMode === CONTROL_MODES.AUTO || (this.storage.data.upgrades.windControl || 0) > 0) {
          this.requestMotionPermissions();
        }
        this._clearPreflightTimer();
        this.launchPlay();
        break;
      case 'menu':
        this.audio.playSfx('click');
        this._clearPreflightTimer();
        this.showMenu();
        break;
      case 'store':
        this.audio.playSfx('click');
        this.showStore(param || 'powerups');
        break;
      case 'storeTab':
        this.audio.playSfx('click');
        this.storeTab = param;
        this._renderStore();
        break;
      case 'hangar':
        this.audio.playSfx('click');
        this._clearPreflightTimer();
        this.showHangar();
        break;
      case 'account':
        this.audio.playSfx('click');
        this._clearPreflightTimer();
        this.showAccount();
        break;
      case 'accountMode':
        this.audio.playSfx('click');
        this.accountMode = param || 'pin';
        this.authMessage = null;
        this._renderAccount();
        break;
      case 'accountSubmit':
        this._submitAuthForm();
        break;
      case 'accountSync':
        this._manualCloudSync();
        break;
      case 'copySyncLink':
        this._copySyncLink();
        break;
      case 'accountSignOut':
        this._signOutAccount();
        break;
      case 'leaderboard':
        this.audio.playSfx('click');
        this._clearPreflightTimer();
        this.showLeaderboard(this.lbTab || 'all_time');
        break;
      case 'lbTab':
        this.audio.playSfx('click');
        this.lbTab = param || 'all_time';
        this._loadLeaderboard();
        break;
      case 'refreshLeaderboard':
        this.audio.playSfx('click');
        this._loadLeaderboard();
        break;
      case 'saveLbCallsign':
        this._saveCallsignFrom(this.el.lbCallsignInput, true);
        break;
      case 'saveGoCallsign':
        this._saveCallsignFrom(this.el.goCallsignInput, false);
        break;
      case 'saveHangarCallsign':
        this._saveCallsignFrom(this.root.querySelector('#hangarCallsignInput'), true);
        break;
      case 'instructions':
        this.audio.playSfx('click');
        this.showInstructions(0);
        break;
      case 'instPage':
        this.audio.playSfx('click');
        this.instructionPage = Number(param) || 0;
        this._renderInstructions();
        break;
      case 'replayTutorial':
        this.audio.playSfx('click');
        this.launchTutorial(true);
        break;
      case 'trophies':
        this.audio.playSfx('click');
        this.showTrophies();
        break;
      case 'pause':
        this.engine.pauseGame();
        break;
      case 'resume':
        this.engine.resumeGame();
        break;
      case 'restart':
        this.audio.playSfx('click');
        if (this.storage.data.controlMode === CONTROL_MODES.AUTO || (this.storage.data.upgrades.windControl || 0) > 0) {
          this.requestMotionPermissions();
        }
        this.showPreflight();
        break;
      case 'quitToMenu':
        this.audio.playSfx('click');
        this.showMenu();
        break;
      case 'hudPower':
        this.engine.triggerPowerPack();
        break;
      case 'hudWind':
        this.engine.triggerWindGust();
        break;
      case 'hudJump':
        this.engine.triggerJump();
        break;
      case 'toggleAudioQuick': {
        const d = this.storage.data;
        const next = !(d.musicEnabled || d.sfxEnabled);
        d.musicEnabled = next;
        d.sfxEnabled = next;
        this.storage.save();
        this.audio.syncMusicState();
        this._updateMenuStats();
        break;
      }
      case 'tutStart':
        this.engine.advanceTutorial('start');
        break;
      case 'tutSkip':
        this.engine.advanceTutorial('skip');
        break;
      case 'tutToJump':
        this.engine.advanceTutorial('toJumpPractice');
        break;
      case 'tutToPower':
        this.engine.advanceTutorial('toPowerPack');
        break;
      case 'tutFinish':
        this.engine.advanceTutorial('finish');
        break;
      case 'buyUpgrade':
        this._buyUpgrade(param);
        break;
      case 'buyUtility':
        this._buyUtility(param);
        break;
      case 'buyOrEquipChar':
        this._buyOrEquipCharacter(param);
        break;
      case 'buyTheme':
        this._buyTheme(param);
        break;
      case 'toggleChristmas':
        this._toggleChristmasTheme(param);
        break;
      case 'selectTheme':
        this._selectTheme(param);
        break;
      case 'claimOffer':
        this._claimOffer(param);
        break;
      case 'setSpeed':
        this.audio.playSfx('click');
        this.storage.data.speedMode = Number(param);
        this.storage.save();
        this._renderHangar();
        break;
      case 'setControl':
        this._setControlMode(Number(param));
        break;
      case 'setTiltSensitivity':
        this.audio.playSfx('click');
        this.storage.data.tiltSensitivity = Number(param) || 1.0;
        this.storage.save();
        this._renderHangar();
        break;
      case 'calibrateTilt':
        this.requestMotionPermissions();
        this.engine.calibrateTilt();
        this.audio.playSfx('click');
        this.showToast('🎯 Tilt Centered!', 'Neutral gyroscope angle calibrated.');
        break;
      case 'toggleMusic':
        this.storage.data.musicEnabled = !this.storage.data.musicEnabled;
        this.storage.save();
        this.audio.syncMusicState();
        this.audio.playSfx('click');
        this._renderHangar();
        this._syncPauseSwitches();
        break;
      case 'toggleSfx':
        this.storage.data.sfxEnabled = !this.storage.data.sfxEnabled;
        this.storage.save();
        if (this.storage.data.sfxEnabled) this.audio.playSfx('click');
        this._renderHangar();
        this._syncPauseSwitches();
        break;
      case 'setAudioMode':
        this.storage.data.audioMode = param;
        this.storage.save();
        this.audio.syncMusicState();
        this.audio.playSfx('click');
        this._renderHangar();
        break;
      case 'selectChar':
        this._selectCharacterInHangar(param);
        break;
      case 'pauseControlToggle': {
        const d = this.storage.data;
        d.controlMode = d.controlMode === CONTROL_MODES.MANUAL ? CONTROL_MODES.AUTO : CONTROL_MODES.MANUAL;
        if (d.controlMode === CONTROL_MODES.AUTO) {
          d.autoUnlocked = true;
          this.requestMotionPermissions();
          this.engine.calibrateTilt();
        }
        this.storage.save();
        this.audio.playSfx('click');
        this._syncPauseSwitches();
        break;
      }
      case 'resetProgress':
        if (window.confirm('Reset all tokens, upgrades, high scores, and unlocked characters?')) {
          this.storage.reset();
          this.engine.syncCharacterFromStorage();
          this.showHangar();
        }
        break;
      default:
        break;
    }
  }

  _hideAllScreens(pauseCanvas = false) {
    this.engine.setRenderPaused?.(pauseCanvas);
    const panels = [
      this.el.splash,
      this.el.menu,
      this.el.hud,
      this.el.tutorialOverlay,
      this.el.preflight,
      this.el.pause,
      this.el.countdown,
      this.el.gameover,
      this.el.store,
      this.el.hangar,
      this.el.account,
      this.el.leaderboard,
      this.el.instructions,
      this.el.trophies,
    ];
    for (const p of panels) {
      if (p) p.classList.add('sf-hidden');
    }
  }

  onCloudAccountChange() {
    this._updateMenuStats();
    if (this.currentScreen === 'account') this._renderAccount();
    else if (this.currentScreen === 'hangar') this._renderHangar();
    else if (this.currentScreen === 'store') this._renderStore();
  }

  showSplash() {
    this._hideAllScreens(true);
    if (this._splashTimers) {
      for (const tid of this._splashTimers) clearTimeout(tid);
    }
    this._splashTimers = [];
    this.currentScreen = 'splash';
    this.el.splash.classList.remove('sf-hidden', 'sf-splash-shake');
    const stamp = this.root.querySelector('#splashStamp');
    if (stamp) stamp.classList.remove('sf-stamped');
    this.engine.enterMenu();
    // Show the clean SwishFish logo for 1 full second, then slam the red ADVENTURES stamp!
    this._splashTimers.push(
      setTimeout(() => {
        if (this.currentScreen === 'splash') {
          if (stamp) stamp.classList.add('sf-stamped');
          this.el.splash.classList.add('sf-splash-shake');
          this.audio.playSfx('stamp');
        }
      }, 1000)
    );
    // Hold briefly so players see the stamped logo, then enter the Main Menu!
    this._splashTimers.push(
      setTimeout(() => {
        if (this.currentScreen === 'splash') {
          this.showMenu();
        }
      }, 2400)
    );
  }

  showMenu() {
    this._hideAllScreens();
    this.currentScreen = 'menu';
    this.el.menu.classList.remove('sf-hidden');
    this._playLogoCloudEntrance();
    this.engine.enterMenu();
    this._updateMenuStats();
  }

  _cancelLogoAnims() {
    if (this._logoAnims) {
      for (const anim of this._logoAnims) {
        try { anim.cancel(); } catch (_) {}
      }
    }
    this._logoAnims = [];
    this._logoAnimBusy = false;
  }

  _playLogoCloudEntrance() {
    this._cancelLogoAnims();
    const planeEl = this.root.querySelector('#logoCloudPlane');
    const gameEl = this.root.querySelector('#logoCloudGame');
    if (!planeEl?.animate || !gameEl?.animate) return;

    const a1 = planeEl.animate(
      [
        { transform: 'translate3d(-18px, -12px, 0) scale(0.88) rotate(-5deg)', opacity: 0 },
        { transform: 'translate3d(0, 0, 0) scale(1) rotate(0deg)', opacity: 1 },
      ],
      { duration: 560, easing: 'cubic-bezier(0.22, 1.24, 0.36, 1)' }
    );
    const a2 = gameEl.animate(
      [
        { transform: 'translate3d(18px, 12px, 0) scale(0.88) rotate(5deg)', opacity: 0 },
        { transform: 'translate3d(0, 0, 0) scale(1) rotate(0deg)', opacity: 1 },
      ],
      { duration: 600, easing: 'cubic-bezier(0.22, 1.24, 0.36, 1)' }
    );
    this._logoAnims = [a1, a2];
  }

  _playLogoCloudAnim(effect) {
    const planeEl = this.root.querySelector('#logoCloudPlane');
    const gameEl = this.root.querySelector('#logoCloudGame');
    if (!planeEl?.animate || !gameEl?.animate) return;

    this._cancelLogoAnims();
    this._logoAnimBusy = true;

    const kind = ((effect - 1) % 4) + 1;
    let planeFrames;
    let gameFrames;
    let duration = 820;

    if (kind === 1) {
      // 1. Clean Split Apart & Bouncy Bumper Clap Back Together (viewport-safe bounds)
      duration = 800;
      planeFrames = [
        { transform: 'translate3d(0, 0, 0) rotate(0deg) scale(1, 1)', offset: 0 },
        { transform: 'translate3d(-15px, -10px, 0) rotate(-7deg) scale(1.03, 0.97)', offset: 0.30 },
        { transform: 'translate3d(-17px, -11px, 0) rotate(-8deg) scale(1.01, 0.99)', offset: 0.50 },
        { transform: 'translate3d(3px, 2px, 0) rotate(2deg) scale(0.95, 1.05)', offset: 0.74 },
        { transform: 'translate3d(-2px, -1px, 0) rotate(-1deg) scale(1.02, 0.98)', offset: 0.88 },
        { transform: 'translate3d(0, 0, 0) rotate(0deg) scale(1, 1)', offset: 1 },
      ];
      gameFrames = [
        { transform: 'translate3d(0, 0, 0) rotate(0deg) scale(1, 1)', offset: 0 },
        { transform: 'translate3d(15px, 10px, 0) rotate(7deg) scale(1.03, 0.97)', offset: 0.30 },
        { transform: 'translate3d(17px, 11px, 0) rotate(8deg) scale(1.01, 0.99)', offset: 0.50 },
        { transform: 'translate3d(-3px, -2px, 0) rotate(-2deg) scale(0.95, 1.05)', offset: 0.74 },
        { transform: 'translate3d(2px, 1px, 0) rotate(1deg) scale(1.02, 0.98)', offset: 0.88 },
        { transform: 'translate3d(0, 0, 0) rotate(0deg) scale(1, 1)', offset: 1 },
      ];
    } else if (kind === 2) {
      // 2. Split Apart + Twin 3D Horizontal Coin Flip (isolated stacking, zero z-fighting!)
      duration = 860;
      planeFrames = [
        { transform: 'perspective(850px) translate3d(0, 0, 0) rotateY(0deg) scale(1)', offset: 0 },
        { transform: 'perspective(850px) translate3d(-13px, -8px, 0) rotateY(90deg) scale(0.94)', offset: 0.28 },
        { transform: 'perspective(850px) translate3d(-14px, -9px, 0) rotateY(220deg) scale(0.96)', offset: 0.56 },
        { transform: 'perspective(850px) translate3d(2px, 1px, 0) rotateY(360deg) scale(1.03, 0.97)', offset: 0.84 },
        { transform: 'perspective(850px) translate3d(0, 0, 0) rotateY(360deg) scale(1)', offset: 1 },
      ];
      gameFrames = [
        { transform: 'perspective(850px) translate3d(0, 0, 0) rotateY(0deg) scale(1)', offset: 0 },
        { transform: 'perspective(850px) translate3d(13px, 8px, 0) rotateY(-90deg) scale(0.94)', offset: 0.28 },
        { transform: 'perspective(850px) translate3d(14px, 9px, 0) rotateY(-220deg) scale(0.96)', offset: 0.56 },
        { transform: 'perspective(850px) translate3d(-2px, -1px, 0) rotateY(-360deg) scale(1.03, 0.97)', offset: 0.84 },
        { transform: 'perspective(850px) translate3d(0, 0, 0) rotateY(-360deg) scale(1)', offset: 1 },
      ];
    } else if (kind === 3) {
      // 3. Split Apart + Smooth Opposite 360° Cartwheel Spin (tucked scale so corners stay in-bounds)
      duration = 880;
      planeFrames = [
        { transform: 'translate3d(0, 0, 0) rotate(0deg) scale(1)', offset: 0 },
        { transform: 'translate3d(-12px, -8px, 0) rotate(-110deg) scale(0.88)', offset: 0.28 },
        { transform: 'translate3d(-11px, -9px, 0) rotate(-250deg) scale(0.88)', offset: 0.58 },
        { transform: 'translate3d(2px, 1px, 0) rotate(-366deg) scale(0.97, 1.03)', offset: 0.85 },
        { transform: 'translate3d(0, 0, 0) rotate(-360deg) scale(1)', offset: 1 },
      ];
      gameFrames = [
        { transform: 'translate3d(0, 0, 0) rotate(0deg) scale(1)', offset: 0 },
        { transform: 'translate3d(12px, 8px, 0) rotate(110deg) scale(0.88)', offset: 0.28 },
        { transform: 'translate3d(11px, 9px, 0) rotate(250deg) scale(0.88)', offset: 0.58 },
        { transform: 'translate3d(-2px, -1px, 0) rotate(366deg) scale(0.97, 1.03)', offset: 0.85 },
        { transform: 'translate3d(0, 0, 0) rotate(360deg) scale(1)', offset: 1 },
      ];
    } else {
      // 4. Split Apart + Crisp 3D Backflip Tumble & Rejoin Clap
      duration = 840;
      planeFrames = [
        { transform: 'perspective(850px) translate3d(0, 0, 0) rotateX(0deg) scale(1)', offset: 0 },
        { transform: 'perspective(850px) translate3d(-12px, -9px, 0) rotateX(120deg) scale(0.94)', offset: 0.30 },
        { transform: 'perspective(850px) translate3d(-13px, -10px, 0) rotateX(265deg) scale(0.96)', offset: 0.60 },
        { transform: 'perspective(850px) translate3d(2px, 2px, 0) rotateX(368deg) scale(1.04, 0.96)', offset: 0.84 },
        { transform: 'perspective(850px) translate3d(0, 0, 0) rotateX(360deg) scale(1)', offset: 1 },
      ];
      gameFrames = [
        { transform: 'perspective(850px) translate3d(0, 0, 0) rotateX(0deg) scale(1)', offset: 0 },
        { transform: 'perspective(850px) translate3d(12px, 9px, 0) rotateX(-120deg) scale(0.94)', offset: 0.30 },
        { transform: 'perspective(850px) translate3d(13px, 10px, 0) rotateX(-265deg) scale(0.96)', offset: 0.60 },
        { transform: 'perspective(850px) translate3d(-2px, -2px, 0) rotateX(-368deg) scale(1.04, 0.96)', offset: 0.84 },
        { transform: 'perspective(850px) translate3d(0, 0, 0) rotateX(-360deg) scale(1)', offset: 1 },
      ];
    }

    const opts = { duration, easing: 'ease-in-out' };
    const a1 = planeEl.animate(planeFrames, opts);
    const a2 = gameEl.animate(gameFrames, opts);
    this._logoAnims = [a1, a2];
    const done = () => {
      this._logoAnimBusy = false;
    };
    a1.onfinish = done;
    a1.oncancel = done;
  }

  _updateMenuStats() {
    const d = this.storage.data;
    this.el.menuBestScore.textContent = d.bestScore.toLocaleString();
    this.el.menuTokens.textContent = d.tokens.toLocaleString();
    const unlockedCount = Object.keys(d.achievements).length;
    this.el.menuTrophyCount.textContent = `${unlockedCount}/${ACHIEVEMENTS.length}`;
    if (this.el.menuAudioBtn) {
      const on = d.musicEnabled || d.sfxEnabled;
      this.el.menuAudioBtn.innerHTML = svgIco(on ? 'sound-on' : 'sound-off', 'sm');
    }
    if (this.el.menuAccountBtn) {
      const signedIn = this.cloud?.isSignedIn();
      const autoActive = this.cloud?.isAutoSaveActive();
      this.el.menuAccountBtn.classList.toggle('signed-in', !!(signedIn || autoActive));
      let labelText = 'Save';
      if (signedIn) {
        labelText = (this.cloud.getDisplayName() || 'Synced').slice(0, 10);
      } else if (autoActive) {
        labelText = d.callsign ? d.callsign.slice(0, 10) : 'Auto';
      }
      this.el.menuAccountBtn.innerHTML = `${svgIco('cloud', 'sm')}<span>${this._escapeHtml(labelText)}</span>`;
    }
  }

  showPreflight() {
    this._hideAllScreens();
    this.currentScreen = 'preflight';
    this.el.preflight.classList.remove('sf-hidden');

    const d = this.storage.data;
    const spaceUnlocked = this.storage.isSpaceUnlocked();
    const utilHtml = UTILITIES.filter((u) => !u.requiresSpace || spaceUnlocked || (d.utilities[u.id] || 0) > 0)
      .map((u) => {
        const cnt = d.utilities[u.id] || 0;
        const iconPrefix = u.id === 'fastForward' ? `${svgIco('planet', 'xs')} ` : '';
        return `<div class="sf-pill-row ${cnt > 0 ? 'sf-active-row' : ''}">
        <span style="display:inline-flex;align-items:center;gap:4px">${iconPrefix}${u.name}</span>
        <strong>${cnt > 0 ? `×${cnt} READY` : '0'}</strong>
      </div>`;
      })
      .join('');

    const upgHtml = POWERUP_UPGRADES.map((u) => {
      const lvl = d.upgrades[u.id] || 0;
      const pips = Array.from({ length: 5 }, (_, i) => `<span class="sf-pip ${i < lvl ? 'on' : ''}"></span>`).join('');
      return `<div class="sf-pill-row">
        <span>${u.name}</span>
        <span class="sf-pips">${pips}</span>
      </div>`;
    }).join('');

    const isXmas = this.storage.isChristmasActive();
    const isRetro = this.storage.isRetroActive();
    const charDef = CHARACTERS.find((c) => c.id === d.selectedCharacter) || CHARACTERS[0];
    this.el.preflightBody.innerHTML = `
      <div class="sf-preflight-pilot">
        <canvas id="preflightCharCanvas" width="68" height="68"></canvas>
        <div>
          <div class="sf-label-xs">${isRetro ? '8-BIT FLIGHT' : isXmas ? 'HOLIDAY FLIGHT' : 'ACTIVE CRAFT'}</div>
          <div class="sf-pilot-name">${charDef.name}</div>
          <div class="sf-pilot-sub">${d.speedMode === SPEED_MODES.SUPER_FAST ? 'Super Fast' : 'Fast'} • ${d.controlMode === CONTROL_MODES.AUTO ? 'Auto Tilt' : 'Manual Drag'}</div>
        </div>
      </div>
      <div class="sf-section-label">Single-Run Utilities</div>
      <div class="sf-grid-list">${utilHtml}</div>
      <div class="sf-section-label">Power-Up Levels</div>
      <div class="sf-grid-list">${upgHtml}</div>
    `;
    const pc = this.root.querySelector('#preflightCharCanvas');
    if (pc) GameRenderer.drawCharacterPreview(pc, charDef.id, 0.4, isXmas, isRetro);

    // Smooth auto-launch bar (1.4s — snappier than 2011's 3s, plus instant Launch Now button!)
    this._clearPreflightTimer();
    let pct = 0;
    this.el.preflightBar.style.width = '0%';
    this.preflightTimer = setInterval(() => {
      pct += 5;
      this.el.preflightBar.style.width = `${Math.min(100, pct)}%`;
      if (pct >= 100) {
        this._clearPreflightTimer();
        this.launchPlay();
      }
    }, 65);
  }

  _clearPreflightTimer() {
    if (this.preflightTimer) {
      clearInterval(this.preflightTimer);
      this.preflightTimer = null;
    }
  }

  launchPlay() {
    this._hideAllScreens();
    this._hudCache = {};
    this.currentScreen = 'playing';
    this.el.hud.classList.remove('sf-hidden');
    this.engine.startNewRun();
    this._updateControlHint();
  }

  launchTutorial(fromInstructions) {
    this._hideAllScreens();
    this._hudCache = {};
    this.currentScreen = 'tutorial';
    this.el.hud.classList.remove('sf-hidden');
    this.el.tutorialOverlay.classList.remove('sf-hidden');
    this.engine.startTutorial(fromInstructions);
  }

  _updateControlHint() {
    const isAuto = this.storage.data.controlMode === CONTROL_MODES.AUTO;
    const isMobile = this._isMobileDevice();
    if (isMobile) {
      this.el.hudControlHint.textContent = isAuto
        ? 'Tilt to Steer • Tap: Jump • Swipe Up: Power Pack • Shake: Wind'
        : 'Slide to Steer • Lift Finger: Jump • Swipe Up: Power Pack • Shake: Wind';
    } else {
      this.el.hudControlHint.textContent = isAuto
        ? 'Move Cursor to Steer • Click / Space: Jump • E: Power Pack • Q: Wind'
        : 'Drag or A/D: Steer • Release / Space: Jump • E: Power Pack • Q: Wind';
    }
    this.el.hudControlHint.style.opacity = '1';
    setTimeout(() => {
      if (this.currentScreen === 'playing') {
        this.el.hudControlHint.style.opacity = '0';
      }
    }, 5200);
  }

  // --- Engine Callbacks ---
  onHudUpdate(h) {
    const c = this._hudCache;

    if (c.score !== h.score) {
      c.score = h.score;
      this.el.hudScore.textContent = h.score.toLocaleString();
    }
    if (c.cloudMultiplier !== h.cloudMultiplier) {
      c.cloudMultiplier = h.cloudMultiplier;
      this.el.hudCloudMult.textContent = `×${String(h.cloudMultiplier).padStart(2, '0')}`;
      this.el.hudPps.textContent = `+${h.cloudMultiplier * 3}/s`;
    }

    const fuelPctStr = `${Math.max(0, Math.min(100, (h.fuel / h.maxFuel) * 100)).toFixed(1)}%`;
    if (c.fuelPctStr !== fuelPctStr) {
      c.fuelPctStr = fuelPctStr;
      this.el.hudFuelBar.style.width = fuelPctStr;
    }
    const fuelLow = h.fuel <= 1 && !h.reserveActive;
    if (c.fuelLow !== fuelLow) {
      c.fuelLow = fuelLow;
      this.el.hudFuelBar.classList.toggle('low', fuelLow);
    }
    const fuelText = `${h.fuel}/${h.maxFuel}`;
    if (c.fuelText !== fuelText) {
      c.fuelText = fuelText;
      this.el.hudFuelText.textContent = fuelText;
    }

    if (c.reserveActive !== h.reserveActive) {
      c.reserveActive = h.reserveActive;
      this.el.hudReserveWrap.classList.toggle('sf-hidden', !h.reserveActive);
    }
    if (h.reserveActive) {
      const resPctStr = `${Math.max(0, Math.min(100, h.reservePercent)).toFixed(1)}%`;
      if (c.resPctStr !== resPctStr) {
        c.resPctStr = resPctStr;
        this.el.hudReserveBar.style.width = resPctStr;
      }
    }

    if (c.runTokens !== h.runTokens) {
      c.runTokens = h.runTokens;
      this.el.hudRunTokens.textContent = h.runTokens;
    }

    // Active center-top timer (Jet Jump / Super Shrink / Magnet / Shield)
    let pillClass = 'sf-active-pill sf-hidden';
    let pillText = '';
    if (h.jetActive) {
      pillClass = 'sf-active-pill jet';
      pillText = `⚡ JET ${h.jetTimer.toFixed(1)}s`;
    } else if (h.magnetActive) {
      pillClass = 'sf-active-pill magnet';
      pillText = `🧲 MAGNET ${h.powerPackTimer.toFixed(1)}s`;
    } else if (h.shrinkActive) {
      pillClass = 'sf-active-pill shrink';
      pillText = `🔹 SHRINK ${h.shrinkTimer.toFixed(1)}s`;
    } else if (h.shieldActive) {
      pillClass = 'sf-active-pill shield';
      pillText = '🛡 SHIELD READY';
    }
    if (c.pillClass !== pillClass) {
      c.pillClass = pillClass;
      this.el.hudActiveTimer.className = pillClass;
    }
    if (pillText && c.pillText !== pillText) {
      c.pillText = pillText;
      this.el.hudActiveTimer.textContent = pillText;
    }

    // Top-center compact Jump Air-Time Countdown Timer
    if (this.el.hudJumpTimer) {
      const showJump = Boolean(h.isJumping && h.jumpTimer > 0);
      if (c.showJump !== showJump) {
        c.showJump = showJump;
        this.el.hudJumpTimer.classList.toggle('sf-hidden', !showJump);
      }
      if (showJump) {
        const jumpWarn = h.jumpTimer <= 0.7 && h.jumpTimer > 0.35;
        const jumpDanger = h.jumpTimer <= 0.35;
        if (c.jumpWarn !== jumpWarn) {
          c.jumpWarn = jumpWarn;
          this.el.hudJumpTimer.classList.toggle('warn', jumpWarn);
        }
        if (c.jumpDanger !== jumpDanger) {
          c.jumpDanger = jumpDanger;
          this.el.hudJumpTimer.classList.toggle('danger', jumpDanger);
        }
        const jumpText = `${h.jumpTimer.toFixed(1)}s`;
        if (c.jumpText !== jumpText) {
          c.jumpText = jumpText;
          this.el.hudJumpTimeText.textContent = jumpText;
        }
        const pctStr = `${Math.max(0, Math.min(100, (h.jumpTimer / (h.jumpDuration || 2.0)) * 100)).toFixed(1)}%`;
        if (c.jumpPctStr !== pctStr) {
          c.jumpPctStr = pctStr;
          this.el.hudJumpBar.style.width = pctStr;
        }
      }
    }

    // Left Wind Gust button
    const showWind = h.windMax > 0;
    if (c.showWind !== showWind) {
      c.showWind = showWind;
      this.el.hudWindBtn.classList.toggle('sf-hidden', !showWind);
    }
    if (showWind) {
      if (c.windBullets !== h.windBullets) {
        c.windBullets = h.windBullets;
        this.el.hudWindCount.textContent = h.windBullets;
        this.el.hudWindBtn.disabled = h.windBullets <= 0;
      }
    }

    // Right Power Pack button / Cooldown indicator
    let powerClass;
    let powerLabel;
    let powerDisabled;
    if (h.powerPackActive) {
      powerClass = 'sf-side-btn power active';
      powerLabel = `${h.powerPackTimer.toFixed(1)}s`;
      powerDisabled = true;
    } else if (h.powerPackCooldown <= 0) {
      powerClass = 'sf-side-btn power ready';
      powerLabel = 'READY';
      powerDisabled = false;
    } else {
      powerClass = 'sf-side-btn power cooling';
      powerLabel = `${Math.ceil(h.powerPackCooldown)}s`;
      powerDisabled = true;
    }
    if (c.powerClass !== powerClass) {
      c.powerClass = powerClass;
      this.el.hudPowerBtn.className = powerClass;
    }
    if (c.powerLabel !== powerLabel) {
      c.powerLabel = powerLabel;
      this.el.hudPowerLabel.textContent = powerLabel;
    }
    if (c.powerDisabled !== powerDisabled) {
      c.powerDisabled = powerDisabled;
      this.el.hudPowerBtn.disabled = powerDisabled;
    }
  }

  onTutorialStep(step) {
    const ov = this.el.tutorialOverlay;
    if (step === 'doneToInstructions') {
      this.showInstructions(0);
      return;
    }
    if (step === 'doneToPlay') {
      this.launchPlay();
      return;
    }
    ov.classList.remove('sf-hidden');
    ov.classList.remove('compact');

    const isMobile = this._isMobileDevice();
    const map = {
      intro: {
        title: 'Flight School (4 Quick Tasks)',
        body: 'Before you take off, learn the ropes of SwishFish! Complete all 4 tasks to earn your first Trophy.',
        actions: `
          <button class="sf-btn primary" data-action="tutStart">Start Training</button>
          <button class="sf-btn ghost" data-action="tutSkip">Skip</button>
        `,
      },
      steer: {
        compact: true,
        title: 'Task 1: Steer Your Craft',
        body: isMobile
          ? 'Touch and slide your finger left & right to weave between clouds and collect yellow tokens.'
          : 'Drag left & right (or use Arrow / A-D keys) to weave between clouds and collect yellow tokens.',
        actions: '',
      },
      jumpIntro: {
        title: 'Task 2: Jump Over Clouds',
        body: isMobile
          ? 'Lift your finger (or tap the screen) to climb above clouds safely! Careful: jumping costs 1 fuel unit, and regular jumps fly over tokens.'
          : 'Click / release (or press Space) to climb above clouds safely! Careful: jumping costs 1 fuel unit, and regular jumps fly over tokens.',
        actions: `<button class="sf-btn primary" data-action="tutToJump">Try Jumping</button>`,
      },
      jumpPractice: {
        compact: true,
        title: 'Jump This Cloud!',
        body: isMobile
          ? 'Lift your finger or tap the screen right before you reach the cloud to soar over it!'
          : 'Click the screen or press Space right before you reach the cloud to soar over it!',
        actions: '',
      },
      scoringIntro: {
        title: 'Task 3: Score Multiplier',
        body: 'Nice jump! Every cloud jumped awards +75 to +300 points AND adds +3 points/sec to your flight score. Watch out for Storm Clouds — lightning resets your multiplier to 0!',
        actions: `<button class="sf-btn primary" data-action="tutToPower">Next: Power Pack</button>`,
      },
      powerPackPractice: {
        compact: true,
        title: 'Task 4: Power Pack Smash!',
        body: isMobile
          ? 'Swipe UP (or tap the glowing green READY button on the right) to activate Power Pack, then smash right through a cloud for +300!'
          : 'Swipe UP (or press E / click the glowing green READY button on the right) to activate Power Pack, then smash right through a cloud for +300!',
        actions: '',
      },
      wrapUp: {
        title: 'Cleared For Takeoff!',
        body: 'Collect yellow tokens to upgrade Power-Ups, buy single-run Utilities, and unlock Balloon, Unidentified UFO, and Pretty In Pink in the Store!',
        actions: `<button class="sf-btn primary" data-action="tutFinish">Launch Flight!</button>`,
      },
    };

    const cfg = map[step];
    if (!cfg) return;
    if (cfg.compact) ov.classList.add('compact');
    this.el.tutTitle.textContent = cfg.title;
    this.el.tutBody.textContent = cfg.body;
    this.el.tutActions.innerHTML = cfg.actions;
  }

  onPauseChange(paused) {
    if (paused) {
      this.el.pause.classList.remove('sf-hidden');
      this._syncPauseSwitches();
    } else {
      this.el.pause.classList.add('sf-hidden');
    }
  }

  _syncPauseSwitches() {
    const d = this.storage.data;
    const ctrlBtn = this.root.querySelector('#pauseCtrlBtn');
    const calBtn = this.root.querySelector('#pauseCalibrateBtn');
    const musBtn = this.root.querySelector('#pauseMusicBtn');
    const sfxBtn = this.root.querySelector('#pauseSfxBtn');
    if (ctrlBtn) ctrlBtn.textContent = d.controlMode === CONTROL_MODES.AUTO ? 'Auto (Tilt)' : 'Manual (Drag)';
    if (calBtn) calBtn.classList.toggle('sf-hidden', d.controlMode !== CONTROL_MODES.AUTO);
    if (musBtn) musBtn.textContent = d.musicEnabled ? 'Music: ON' : 'Music: OFF';
    if (sfxBtn) sfxBtn.textContent = d.sfxEnabled ? 'SFX: ON' : 'SFX: OFF';
  }

  onTiltUpdate(norm) {
    if (this.currentScreen !== 'hangar') return;
    const dot = this.root.querySelector('#gyroDot');
    if (dot) {
      const pct = 50 + Math.max(-1, Math.min(1, norm)) * 44;
      dot.style.left = `${pct}%`;
    }
  }

  onCountdown(num) {
    if (num > 0) {
      this.el.countdown.classList.remove('sf-hidden');
      this.el.countdownNum.textContent = num;
    } else {
      this.el.countdown.classList.add('sf-hidden');
    }
  }

  onGameOver(res) {
    this._hideAllScreens();
    this.currentScreen = 'gameover';
    this.lastGameOver = res;
    const isCloud = res.reason === 'cloud';
    const inSpace = typeof res.inSpace === 'boolean' ? res.inSpace : (res.score || 0) >= SPACE_WORLD_SCORE;
    const isXmas = this.storage.isChristmasActive();
    const isRetro = this.storage.isRetroActive();
    const cause = res.cause || res.reason;

    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('sf-in-space', inSpace);
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', inSpace ? '#05081d' : isRetro ? '#1565c0' : isXmas ? '#1e5b8c' : '#119dbb');
    }

    this.el.gameover.classList.remove(
      'sf-hidden',
      'cloud',
      'fuel',
      'in-space',
      'space-cloud',
      'space-fuel',
      'space-alien',
      'xmas-go',
      'xmas-cloud',
      'xmas-fuel',
      'retro-go'
    );

    if (inSpace) {
      this.el.gameover.classList.add('in-space');
      let spaceBg = "url('assets/art/lose-space-clouds.jpg?v=2')";
      if (cause === 'alien') {
        this.el.gameover.classList.add('space-alien');
        spaceBg = "url('assets/art/lose-space-alien.jpg?v=2')";
        this.el.goBadge.innerHTML = `${svgIco('alien', 'xs')}<span>ALIEN AMBUSH</span>`;
        this.el.goBadge.className = 'sf-go-badge space-alien';
        this.el.goTitle.textContent = 'Watch out for Alien Clouds!';
      } else if (cause === 'laser') {
        this.el.gameover.classList.add('space-alien');
        spaceBg = "url('assets/art/lose-space-alien.jpg?v=2')";
        this.el.goBadge.innerHTML = `${svgIco('bolt', 'xs')}<span>LASER ZAPPED</span>`;
        this.el.goBadge.className = 'sf-go-badge space-alien';
        this.el.goTitle.textContent = 'Dodge those alien lasers!';
      } else if (isCloud) {
        this.el.gameover.classList.add('space-cloud');
        spaceBg = "url('assets/art/lose-space-clouds.jpg?v=2')";
        this.el.goBadge.innerHTML = `${svgIco('planet', 'xs')}<span>SPACE CRASH</span>`;
        this.el.goBadge.className = 'sf-go-badge space-cloud';
        this.el.goTitle.textContent = "Don't hit the clouds!";
      } else {
        this.el.gameover.classList.add('space-fuel');
        spaceBg = "url('assets/art/lose-space-fuel.jpg?v=2')";
        this.el.goBadge.innerHTML = `${svgIco('planet', 'xs')}<span>LOST IN SPACE</span>`;
        this.el.goBadge.className = 'sf-go-badge space-fuel';
        this.el.goTitle.textContent = 'Collect tokens for space fuel!';
      }
      this.el.gameover.style.backgroundColor = '#05081d';
      this.el.gameover.style.backgroundPosition = 'center bottom';
      this.el.gameover.style.backgroundImage = spaceBg;
    } else if (isRetro) {
      const retroBg = isCloud
        ? "url('assets/art/lose-retro-clouds.jpg?v=2')"
        : "url('assets/art/lose-retro-fuel.jpg?v=2')";
      this.el.gameover.classList.add('retro-go', isCloud ? 'cloud' : 'fuel');
      this.el.gameover.style.backgroundColor = '#1d75c2';
      this.el.gameover.style.backgroundPosition = 'center top';
      this.el.gameover.style.backgroundImage = retroBg;
      this.el.goBadge.innerHTML = isCloud
        ? `${svgIco('cloud', 'xs')}<span>8-BIT CRASH</span>`
        : `${svgIco('bolt', 'xs')}<span>OUT OF FUEL</span>`;
      this.el.goBadge.className = `sf-go-badge ${isCloud ? 'cloud' : 'fuel'}`;
      this.el.goTitle.textContent = isCloud ? "Don't hit the clouds!" : 'Collect tokens for more fuel!';
    } else if (isXmas) {
      const xmasBg = isCloud
        ? "url('assets/art/lose-xmas-clouds.jpg?v=1')"
        : "url('assets/art/lose-xmas-fuel.jpg?v=1')";
      this.el.gameover.classList.add('xmas-go', isCloud ? 'xmas-cloud' : 'xmas-fuel');
      this.el.gameover.style.backgroundColor = '#7fc5ef';
      this.el.gameover.style.backgroundPosition = 'center center';
      this.el.gameover.style.backgroundImage = xmasBg;
      this.el.goBadge.innerHTML = isCloud
        ? `${svgIco('snowflake', 'xs')}<span>SNOWY CRASH</span>`
        : `${svgIco('snowflake', 'xs')}<span>OUT OF FUEL</span>`;
      this.el.goBadge.className = `sf-go-badge ${isCloud ? 'cloud' : 'fuel'}`;
      this.el.goTitle.textContent = isCloud ? "Don't hit the clouds!" : 'Collect tokens for more fuel!';
    } else {
      this.el.gameover.style.backgroundColor = '';
      this.el.gameover.style.backgroundPosition = '';
      this.el.gameover.style.backgroundImage = '';
      this.el.gameover.classList.add(isCloud ? 'cloud' : 'fuel');
      this.el.goBadge.innerHTML = isCloud
        ? `${svgIco('cloud', 'xs')}<span>CLOUD CRASH</span>`
        : `${svgIco('bolt', 'xs')}<span>OUT OF FUEL</span>`;
      this.el.goBadge.className = `sf-go-badge ${isCloud ? 'cloud' : 'fuel'}`;
      this.el.goTitle.textContent = isCloud ? "Don't hit the clouds!" : 'Collect tokens for more fuel!';
    }

    this.el.goScore.textContent = res.score.toLocaleString();
    this.el.goNewBest.classList.toggle('sf-hidden', !res.isNewBestScore);
    this.el.goClouds.textContent = res.clouds;
    this.el.goTokens.textContent = `+${res.tokens}`;
    this.el.goBestScore.textContent = res.bestScore.toLocaleString();
    this.el.goBestClouds.textContent = res.bestClouds;
    this.el.goWallet.textContent = res.totalTokens.toLocaleString();

    if (this.el.goBonusPill) {
      if (res.bonusTokens > 0) {
        this.el.goBonusPill.textContent = `★ 10,000+ PT BONUS: +${res.bonusTokens} TOKENS! ★`;
        this.el.goBonusPill.classList.remove('sf-hidden');
      } else {
        this.el.goBonusPill.classList.add('sf-hidden');
      }
    }
    this.el.goRankPill.classList.add('sf-hidden');
    this.el.goCallsignBox.classList.add('sf-hidden');
    if (this.el.goCloudCta) {
      const showGuestCta = this.cloud?.isConfigured() && !this.cloud.isSignedIn();
      this.el.goCloudCta.classList.toggle('sf-hidden', !showGuestCta);
    }

    if (this.leaderboard?.isConfigured() && res.score > 0) {
      if (this.storage.data.callsign && this.storage.data.callsign.length >= 2) {
        this._submitLastScore();
      } else {
        this.el.goCallsignInput.value = '';
        this.el.goCallsignBox.classList.remove('sf-hidden');
      }
    }
  }

  async _submitLastScore() {
    if (!this.lastGameOver || !this.leaderboard?.isConfigured()) return;
    this.el.goRankPill.textContent = '🌎 Submitting to Global Ranks...';
    this.el.goRankPill.classList.remove('sf-hidden');
    const out = await this.leaderboard.submitScore(this.lastGameOver);
    if (out.ok) {
      this.el.goCallsignBox.classList.add('sf-hidden');
      this.el.goRankPill.textContent = out.rank
        ? `🌎 Global Rank #${out.rank} (${this.storage.data.callsign})`
        : `🌎 Submitted as ${this.storage.data.callsign}`;
    } else {
      this.el.goRankPill.textContent = '🌎 Offline — saved locally';
    }
  }

  onAchievement(id) {
    const ach = ACHIEVEMENTS.find((a) => a.id === id);
    if (!ach) return;
    this._updateMenuStats();
    if (this.el.storeTokens) {
      this.el.storeTokens.textContent = this.storage.data.tokens.toLocaleString();
    }
    if (this.el.goWallet) {
      this.el.goWallet.textContent = this.storage.data.tokens.toLocaleString();
    }
    this.showToast(`🏆 ${ach.title} (+${TROPHY_REWARD_TOKENS} ★)`, ach.desc);
  }

  showToast(title, desc) {
    this.toastQueue.push({ title, desc });
    this._drainToasts();
  }

  _drainToasts() {
    if (this.toastActive || this.toastQueue.length === 0) return;
    const item = this.toastQueue.shift();
    this.toastActive = true;
    this.el.toastTitle.textContent = item.title;
    this.el.toastDesc.textContent = item.desc;
    this.el.toast.classList.add('show');
    setTimeout(() => {
      this.el.toast.classList.remove('show');
      setTimeout(() => {
        this.toastActive = false;
        this._drainToasts();
      }, 320);
    }, 3100);
  }

  // --- Store Screen ---
  showStore(tab = 'powerups') {
    this._hideAllScreens(true);
    this.currentScreen = 'store';
    this.storeTab = tab;
    this.el.store.classList.remove('sf-hidden');
    this.audio.playMusic('store');
    this._renderStore();
  }

  _renderStore() {
    const d = this.storage.data;
    const prevScroll = this.el.storeContent ? this.el.storeContent.scrollTop : 0;
    if (!this._walletAnimRaf) {
      this.el.storeTokens.textContent = d.tokens.toLocaleString();
    }

    for (const tabBtn of this.root.querySelectorAll('[data-action="storeTab"]')) {
      tabBtn.classList.toggle('active', tabBtn.dataset.param === this.storeTab);
    }

    if (this.storeTab === 'powerups') {
      this.el.storeContent.innerHTML = POWERUP_UPGRADES.map((u) => {
        const lvl = d.upgrades[u.id] || 0;
        const curVal = this.storage.getUpgradeValue(u.id);
        const nextTier = lvl < 5 ? u.levels[lvl] : null;
        const canAfford = nextTier ? d.tokens >= nextTier.cost : false;
        const pips = Array.from({ length: 5 }, (_, i) => `<span class="sf-pip ${i < lvl ? 'on' : ''}"></span>`).join('');
        return `
          <div class="sf-card" data-store-item="upgrade:${u.id}">
            <div class="sf-card-top">
              <div class="sf-card-head">
                <div class="sf-powerup-icon">
                  <canvas class="sf-powerup-preview" data-powerup="${u.id}" width="88" height="88"></canvas>
                </div>
                <div class="sf-card-head-text">
                  <div class="sf-card-title">${u.name} <span class="sf-lvl-tag">Lv ${lvl}/5</span></div>
                  <div class="sf-card-sub">${u.shortDesc}</div>
                </div>
              </div>
              <div class="sf-stat-pill">${curVal}${u.unit}${nextTier ? ` → <b>${nextTier.value}${u.unit}</b>` : ' MAX'}</div>
            </div>
            <div class="sf-card-bot">
              <div class="sf-pips">${pips}</div>
              ${
                nextTier
                  ? `<button class="sf-btn sm ${canAfford ? 'primary' : 'disabled'}" data-action="buyUpgrade" data-param="${u.id}">${svgIco('coin', 'coin-btn')}<span>${nextTier.cost.toLocaleString()}</span></button>`
                  : `<span class="sf-max-badge">MAXED</span>`
              }
            </div>
          </div>
        `;
      }).join('');
      for (const cv of this.el.storeContent.querySelectorAll('.sf-powerup-preview')) {
        GameRenderer.drawPowerUpPreview(cv, cv.dataset.powerup);
      }
    } else if (this.storeTab === 'utilities') {
      const spaceUnlocked = this.storage.isSpaceUnlocked();
      this.el.storeContent.innerHTML = UTILITIES.map((u) => {
        const owned = d.utilities[u.id] || 0;
        const locked = Boolean(u.requiresSpace && !spaceUnlocked);
        const canAfford = !locked && d.tokens >= u.price;
        const rightPill = locked
          ? `<div class="sf-stat-pill sf-locked-pill">${svgIco('lock', 'xs')}<span>Locked</span></div>`
          : `<div class="sf-stat-pill">Owned: <b>${owned}</b></div>`;
        const footerLeft = locked
          ? `<span class="sf-card-sub sf-lock-hint">Reach Outer Space (${SPACE_WORLD_SCORE.toLocaleString()} pts) to unlock</span>`
          : `<span class="sf-card-sub">Auto-activates on next flight</span>`;
        const buyBtn = locked
          ? `<button class="sf-btn sm disabled" disabled>${svgIco('lock', 'xs')}<span>Locked</span></button>`
          : `<button class="sf-btn sm ${canAfford ? 'primary' : 'disabled'}" data-action="buyUtility" data-param="${u.id}"><span>Buy</span>${svgIco('coin', 'coin-btn')}<span>${u.price}</span></button>`;
        return `
          <div class="sf-card ${locked ? 'locked' : ''}" data-store-item="utility:${u.id}">
            <div class="sf-card-top">
              <div class="sf-card-head">
                <div class="sf-powerup-icon">
                  <canvas class="sf-utility-preview" data-utility="${u.id}" width="88" height="88"></canvas>
                </div>
                <div class="sf-card-head-text">
                  <div class="sf-card-title">${u.name}</div>
                  <div class="sf-card-sub">${u.tagline}</div>
                </div>
              </div>
              ${rightPill}
            </div>
            <p class="sf-card-desc">${u.description}</p>
            <div class="sf-card-bot">
              ${footerLeft}
              ${buyBtn}
            </div>
          </div>
        `;
      }).join('');
      for (const cv of this.el.storeContent.querySelectorAll('.sf-utility-preview')) {
        GameRenderer.drawUtilityPreview(cv, cv.dataset.utility);
      }
    } else if (this.storeTab === 'characters') {
      const isXmas = this.storage.isChristmasActive();
      const isRetro = this.storage.isRetroActive();
      const visibleChars = CHARACTERS.filter(
        (c) =>
          !c.themeUnlock ||
          (c.themeUnlock === 'christmas' && d.christmasOwned) ||
          (c.themeUnlock === 'retro' && d.retroOwned)
      );
      this.el.storeContent.innerHTML = visibleChars
        .map((c) => {
          const owned = !!d.ownedCharacters[c.id];
          const equipped = d.selectedCharacter === c.id;
          const canAfford = d.tokens >= c.price;
          const btnText = equipped
            ? 'Equipped'
            : owned
            ? 'Equip'
            : `<span>Unlock</span>${svgIco('coin', 'coin-btn')}<span>${c.price.toLocaleString()}</span>`;
          const btnCls = equipped ? 'success' : owned || canAfford ? 'primary' : 'disabled';
          return `
          <div class="sf-card sf-char-card ${equipped ? 'equipped' : ''}" data-store-item="char:${c.id}">
            <canvas class="sf-char-preview" data-char="${c.id}" width="72" height="72"></canvas>
            <div class="sf-char-info">
              <div class="sf-card-title">${c.name}</div>
              <div class="sf-card-sub">${c.subtitle}</div>
              <p class="sf-card-desc">${c.description}</p>
              <button class="sf-btn sm ${btnCls}" data-action="buyOrEquipChar" data-param="${c.id}" ${equipped ? 'disabled' : ''}>${btnText}</button>
            </div>
          </div>
        `;
        })
        .join('');
      for (const cv of this.el.storeContent.querySelectorAll('.sf-char-preview')) {
        GameRenderer.drawCharacterPreview(cv, cv.dataset.char, 0.25, isXmas, isRetro);
      }
    } else if (this.storeTab === 'themes') {
      const activeTheme = this.storage.getActiveTheme();
      this.el.storeContent.innerHTML = THEMES.map((t) => {
        const isRetroCard = t.id === 'retro';
        const owned = isRetroCard ? Boolean(d.retroOwned) : Boolean(d.christmasOwned);
        const active = activeTheme === t.id;
        const canAfford = d.tokens >= t.price;
        const previewChar = t.previewChar || (isRetroCard ? 'Dragon' : 'Sleigh');
        const headIcon = isRetroCard ? svgIco('bolt', 'sm') : svgIco('tree', 'sm');
        const pillIcon = isRetroCard ? svgIco('bolt', 'xs') : svgIco('snowflake', 'xs');
        const statusPill = active
          ? `<div class="sf-stat-pill ${isRetroCard ? 'sf-retro-active-pill' : 'sf-xmas-active-pill'}">${pillIcon}<span>ACTIVE</span></div>`
          : owned
          ? `<div class="sf-stat-pill">Owned • OFF</div>`
          : `<div class="sf-stat-pill">Full Game Theme</div>`;
        const actionBtn = !owned
          ? `<button class="sf-btn sm ${canAfford ? 'primary' : 'disabled'}" data-action="buyTheme" data-param="${t.id}"><span>Unlock</span>${svgIco('coin', 'coin-btn')}<span>${t.price.toLocaleString()}</span></button>`
          : active
          ? `<button class="sf-btn sm ghost" data-action="selectTheme" data-param="classic"><span>Turn Off</span></button>`
          : `<button class="sf-btn sm success" data-action="selectTheme" data-param="${t.id}">${pillIcon}<span>Turn On</span></button>`;
        const tagsHtml = (t.tags || [])
          .map((tag) => `<span class="sf-theme-tag">${tag}</span>`)
          .join('');
        return `
          <div class="sf-card sf-theme-card ${isRetroCard ? 'sf-theme-retro' : ''} ${active ? 'active' : ''}" data-store-item="theme:${t.id}">
            <div class="sf-theme-hero">
              <div class="sf-theme-preview-wrap">
                <canvas class="sf-theme-preview" data-char="${previewChar}" width="124" height="124"></canvas>
              </div>
              <div class="sf-theme-head">
                <div class="sf-card-title">${headIcon}<span>${t.name}</span></div>
                <div class="sf-card-sub">${t.tagline}</div>
                <div style="margin-top:6px">${statusPill}</div>
              </div>
            </div>
            <p class="sf-card-desc">${t.description}</p>
            <div class="sf-theme-tags">${tagsHtml}</div>
            <div class="sf-card-bot">
              <span class="sf-card-sub">${owned ? 'Switch themes anytime in Hangar' : 'Permanent • Switch in Hangar'}</span>
              ${actionBtn}
            </div>
          </div>
        `;
      }).join('');
      for (const cv of this.el.storeContent.querySelectorAll('.sf-theme-preview')) {
        const ch = cv.dataset.char || 'Sleigh';
        GameRenderer.drawCharacterPreview(cv, ch, 0.4, false, ch === 'Dragon');
      }
    } else if (this.storeTab === 'bonuses') {
      const readyCount = BONUS_OFFERS.filter((o) => !d.claimedOffers[o.id] && this._isOfferUnlocked(o)).length;
      this.el.storeContent.innerHTML = `
        <div class="sf-info-banner">
          Complete easy pilot tasks to earn free tokens! Your Welcome Flight Pack is free right away.${readyCount > 0 ? ` <b>(${readyCount} ready to claim!)</b>` : ''}
        </div>
        ${BONUS_OFFERS.map((o) => {
          const claimed = !!d.claimedOffers[o.id];
          const unlocked = this._isOfferUnlocked(o);
          let rightControl = '';
          if (claimed) {
            rightControl = `<span class="sf-max-badge">Claimed ✓</span>`;
          } else if (unlocked) {
            rightControl = `<button class="sf-btn sm primary" data-action="claimOffer" data-param="${o.id}"><span>Claim +${o.tokens}</span>${svgIco('coin', 'coin-btn')}</button>`;
          } else {
            const paramAttr = o.actionParam ? ` data-param="${o.actionParam}"` : '';
            rightControl = `<button class="sf-btn sm secondary" data-action="${o.action || 'menu'}"${paramAttr}>${o.actionLabel || 'Go'}</button>`;
          }
          const statusTag = claimed
            ? ''
            : unlocked
            ? `<span class="sf-lvl-tag" style="background:rgba(74,222,128,0.22);color:#86efac">Ready!</span>`
            : `<span class="sf-stat-pill" style="font-size:10px;padding:2px 7px">+${o.tokens} ★</span>`;
          return `
            <div class="sf-card">
              <div class="sf-card-top" style="align-items:center">
                <div style="min-width:0;flex:1">
                  <div class="sf-card-title">${o.icon || '★'} ${o.name} ${statusTag}</div>
                  <div class="sf-card-sub">${o.desc}</div>
                </div>
                <div style="flex-shrink:0">${rightControl}</div>
              </div>
            </div>
          `;
        }).join('')}
      `;
    }

    if (this.el.storeContent && prevScroll > 0) {
      this.el.storeContent.scrollTop = prevScroll;
    }
  }

  _playStorePurchaseFx({ itemKey, cost, oldTokens, newTokens, badgeText = 'UPGRADED!', pipIndex = -1, festive = false }) {
    const storeEl = this.el.store;
    if (!storeEl) return;
    const storeRect = storeEl.getBoundingClientRect();

    // 1. Animate Wallet Counter smoothly rolling down from oldTokens -> newTokens + recoil bump
    const walletChip = this.el.storeTokens?.closest('.sf-stat-chip');
    if (this._walletAnimRaf) {
      cancelAnimationFrame(this._walletAnimRaf);
      this._walletAnimRaf = null;
    }
    if (this.el.storeTokens && oldTokens !== newTokens) {
      const startTs = performance.now();
      const dur = 440;
      const step = (now) => {
        const t = Math.min(1, (now - startTs) / dur);
        const eased = 1 - Math.pow(1 - t, 3);
        const val = Math.round(oldTokens + (newTokens - oldTokens) * eased);
        this.el.storeTokens.textContent = val.toLocaleString();
        if (t < 1) {
          this._walletAnimRaf = requestAnimationFrame(step);
        } else {
          this._walletAnimRaf = null;
          this.el.storeTokens.textContent = this.storage.data.tokens.toLocaleString();
        }
      };
      this._walletAnimRaf = requestAnimationFrame(step);
    }

    let walletX = storeRect.width * 0.5;
    let walletY = 34;
    if (walletChip) {
      walletChip.classList.remove('sf-wallet-spend');
      void walletChip.offsetWidth;
      walletChip.classList.add('sf-wallet-spend');
      setTimeout(() => walletChip.classList.remove('sf-wallet-spend'), 520);

      const wr = walletChip.getBoundingClientRect();
      walletX = wr.left - storeRect.left + wr.width * 0.5;
      walletY = wr.top - storeRect.top + wr.height * 0.5;

      // Crisp floating "-cost" pill dropping cleanly out of the wallet chip
      if (cost > 0) {
        const spendEl = document.createElement('div');
        spendEl.className = 'sf-fx-spend';
        spendEl.textContent = `-${cost.toLocaleString()}`;
        spendEl.style.left = `${walletX}px`;
        spendEl.style.top = `${wr.bottom - storeRect.top + 2}px`;
        storeEl.appendChild(spendEl);
        setTimeout(() => spendEl.remove(), 1200);
      }
    }

    // 2. Highlight & bounce the purchased card + newly lit pip/stat pill
    const card = this.el.storeContent?.querySelector(`[data-store-item="${itemKey}"]`);
    if (!card) return;

    card.classList.remove('sf-just-bought');
    void card.offsetWidth;
    card.classList.add('sf-just-bought');
    setTimeout(() => card.classList.remove('sf-just-bought'), 950);

    const iconEl = card.querySelector('.sf-powerup-icon, .sf-char-preview, .sf-theme-preview-wrap');
    if (iconEl) {
      iconEl.classList.add('sf-fx-icon-pop');
      setTimeout(() => iconEl.classList.remove('sf-fx-icon-pop'), 680);
    }
    const statEl = card.querySelector('.sf-stat-pill, .sf-lvl-tag, .sf-max-badge');
    if (statEl) {
      statEl.classList.add('sf-fx-stat-pop');
      setTimeout(() => statEl.classList.remove('sf-fx-stat-pop'), 680);
    }
    if (pipIndex >= 0) {
      const pips = card.querySelectorAll('.sf-pip');
      const targetPip = pips[pipIndex];
      if (targetPip) {
        targetPip.classList.add('sf-fx-pip-pop');
        setTimeout(() => targetPip.classList.remove('sf-fx-pip-pop'), 760);
      }
    }

    const cr = card.getBoundingClientRect();
    const cx = cr.left - storeRect.left + cr.width * 0.72;
    const cy = cr.top - storeRect.top + cr.height * 0.55;

    // 3. 3 tiny gold coins zipping from the wallet chip right into the purchased card!
    if (cost > 0) {
      for (let i = 0; i < 3; i++) {
        const coin = document.createElement('div');
        coin.className = 'sf-fx-fly-coin';
        coin.innerHTML = svgIco('coin', 'xs');
        coin.style.left = `${walletX}px`;
        coin.style.top = `${walletY}px`;
        const dx = cx - walletX + (i - 1) * 14;
        const dy = cy - walletY + (i - 1) * 6;
        coin.style.setProperty('--dx', `${dx.toFixed(1)}px`);
        coin.style.setProperty('--dy', `${dy.toFixed(1)}px`);
        coin.style.animationDelay = `${i * 55}ms`;
        storeEl.appendChild(coin);
        setTimeout(() => coin.remove(), 580 + i * 60);
      }
    }

    // 4. Radial burst of comic sparkles / stars erupting from the bought item
    const colors = festive
      ? ['#fde047', '#ef4444', '#4ade80', '#ffffff', '#38bdf8']
      : ['#fde047', '#4ade80', '#ffffff', '#fbbf24', '#38bdf8'];
    const burstCount = festive ? 14 : 10;
    for (let i = 0; i < burstCount; i++) {
      const sp = document.createElement('span');
      sp.className = 'sf-fx-spark';
      const angle = (i / burstCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const dist = 34 + Math.random() * 38;
      const size = 6 + Math.random() * 5;
      sp.style.left = `${cx}px`;
      sp.style.top = `${cy}px`;
      sp.style.width = `${size.toFixed(1)}px`;
      sp.style.height = `${size.toFixed(1)}px`;
      sp.style.background = colors[i % colors.length];
      sp.style.setProperty('--sx', `${(Math.cos(angle) * dist).toFixed(1)}px`);
      sp.style.setProperty('--sy', `${(Math.sin(angle) * dist).toFixed(1)}px`);
      sp.style.animationDelay = `${(i % 3) * 28}ms`;
      storeEl.appendChild(sp);
      setTimeout(() => sp.remove(), 920);
    }

    // 5. Crisp floating comic badge rising off the purchased card ("LV 2!", "+1 READY!", "UNLOCKED!")
    if (badgeText) {
      const tag = document.createElement('div');
      tag.className = `sf-fx-badge${festive ? ' festive' : ''}`;
      tag.textContent = badgeText;
      tag.style.left = `${cx}px`;
      tag.style.top = `${cr.top - storeRect.top + cr.height * 0.32}px`;
      storeEl.appendChild(tag);
      setTimeout(() => tag.remove(), 1200);
    }
  }

  _recordPurchase() {
    const d = this.storage.data;
    d.purchasesCount = (d.purchasesCount || 0) + 1;
    this.storage.save();
    if (d.purchasesCount >= 1) this._unlockStoreAchievement('buy1');
    if (d.purchasesCount >= 5) this._unlockStoreAchievement('buy5');
    if (d.purchasesCount >= 15) this._unlockStoreAchievement('buy15');
    if (this.storage.hasAll25Upgrades()) this._unlockStoreAchievement('max25');
    if (this.storage.hasAllCharacters()) this._unlockStoreAchievement('allChars');
  }

  _unlockStoreAchievement(id) {
    if (this.storage.unlockAchievement(id)) {
      this.audio.playSfx('trophy');
      this.onAchievement(id);
    }
  }

  _buyUpgrade(id) {
    const u = POWERUP_UPGRADES.find((p) => p.id === id);
    if (!u) return;
    const d = this.storage.data;
    const lvl = d.upgrades[id] || 0;
    if (lvl >= 5) return;
    const tier = u.levels[lvl];
    if (d.tokens < tier.cost) return;
    const oldTokens = d.tokens;
    d.tokens -= tier.cost;
    const nextLvl = lvl + 1;
    d.upgrades[id] = nextLvl;
    this.audio.playSfx('buy');
    this._recordPurchase();
    const newTokens = d.tokens;
    this._renderStore();
    this._playStorePurchaseFx({
      itemKey: `upgrade:${id}`,
      cost: tier.cost,
      oldTokens,
      newTokens,
      badgeText: nextLvl >= 5 ? 'MAXED!' : `LV ${nextLvl}!`,
      pipIndex: nextLvl - 1,
    });
  }

  _buyUtility(id) {
    const u = UTILITIES.find((p) => p.id === id);
    if (!u) return;
    if (u.requiresSpace && !this.storage.isSpaceUnlocked()) return;
    const d = this.storage.data;
    if (d.tokens < u.price) return;
    const oldTokens = d.tokens;
    d.tokens -= u.price;
    d.utilities[id] = (d.utilities[id] || 0) + 1;
    this.audio.playSfx('buy');
    this._recordPurchase();
    const newTokens = d.tokens;
    this._renderStore();
    this._playStorePurchaseFx({
      itemKey: `utility:${id}`,
      cost: u.price,
      oldTokens,
      newTokens,
      badgeText: '+1 READY!',
    });
  }

  _buyOrEquipCharacter(id) {
    const c = CHARACTERS.find((x) => x.id === id);
    if (!c) return;
    const d = this.storage.data;
    if (d.ownedCharacters[id]) {
      d.selectedCharacter = id;
      this.storage.save();
      this.engine.syncCharacterFromStorage();
      this.audio.playSfx('click');
      this._renderStore();
      return;
    }
    if (d.tokens < c.price) return;
    const oldTokens = d.tokens;
    d.tokens -= c.price;
    d.ownedCharacters[id] = true;
    d.selectedCharacter = id;
    this.engine.syncCharacterFromStorage();
    this.audio.playSfx('buy');
    this._recordPurchase();
    const newTokens = d.tokens;
    this._renderStore();
    this._playStorePurchaseFx({
      itemKey: `char:${id}`,
      cost: c.price,
      oldTokens,
      newTokens,
      badgeText: 'UNLOCKED!',
    });
  }

  _buyTheme(id) {
    const theme = THEMES.find((t) => t.id === id);
    if (!theme) return;
    const d = this.storage.data;
    const isRetro = theme.id === 'retro';
    const alreadyOwned = isRetro ? d.retroOwned : d.christmasOwned;
    if (alreadyOwned) {
      this._selectTheme(theme.id);
      return;
    }
    if (d.tokens < theme.price) return;
    const oldTokens = d.tokens;
    d.tokens -= theme.price;
    if (isRetro) {
      d.retroOwned = true;
      d.ownedCharacters.Dragon = true;
      d.selectedCharacter = 'Dragon';
      this.storage.setActiveTheme('retro');
      this._preloadRetroLoseScreens();
      this.audio.playSfx('powerup');
    } else {
      d.christmasOwned = true;
      d.ownedCharacters.Sleigh = true;
      d.selectedCharacter = 'Sleigh';
      this.storage.setActiveTheme('christmas');
      this._preloadXmasLoseScreens();
      this.audio.playSfx('sleighBell');
    }
    this.audio.playSfx('buy');
    this._recordPurchase();
    const newTokens = d.tokens;
    this.engine.syncCharacterFromStorage();
    this._updateMenuStats();
    this._renderStore();
    this._playStorePurchaseFx({
      itemKey: `theme:${id}`,
      cost: theme.price,
      oldTokens,
      newTokens,
      badgeText: 'UNLOCKED!',
      festive: !isRetro,
    });
  }

  _selectTheme(themeId) {
    const d = this.storage.data;
    if (themeId === 'christmas' && !d.christmasOwned) {
      this.audio.playSfx('click');
      this.showStore('themes');
      return;
    }
    if (themeId === 'retro' && !d.retroOwned) {
      this.audio.playSfx('click');
      this.showStore('themes');
      return;
    }
    const target = themeId === 'christmas' || themeId === 'retro' ? themeId : 'classic';
    if (this.storage.getActiveTheme() === target) return;
    this.storage.setActiveTheme(target);
    this.storage.save();
    this.engine.syncThemeFromStorage?.();
    if (target === 'christmas') {
      this._preloadXmasLoseScreens();
      this.audio.playSfx('sleighBell');
      this.showToast('Christmas Theme ON', 'Winter Wonderland, Holiday Space & festive craft trim ON!');
    } else if (target === 'retro') {
      this._preloadRetroLoseScreens();
      this.audio.playSfx('powerup');
      this.showToast('8-Bit Retro Mode ON', 'Pixel World, Arcade Space & 8-Bit Chiptune Music activated!');
    } else {
      this.audio.playSfx('click');
      this.showToast('Classic Theme ON', 'Switched back to classic tropical islands & soundtrack.');
    }
    if (this.currentScreen === 'hangar') this._renderHangar();
    else if (this.currentScreen === 'store') this._renderStore();
  }

  _toggleChristmasTheme(forceVal) {
    const wantOn =
      forceVal === '1' || forceVal === true
        ? true
        : forceVal === '0' || forceVal === false
        ? false
        : !this.storage.isChristmasActive();
    this._selectTheme(wantOn ? 'christmas' : 'classic');
  }

  _isOfferUnlocked(offer) {
    const d = this.storage.data;
    switch (offer.id) {
      case 'welcomeBonus':
        return true;
      case 'tutorialBonus':
        return Boolean(d.tutorialCompleted || d.achievements?.finishTutorial);
      case 'hangarAutoBonus':
        return Boolean(d.autoUnlocked || d.controlMode === CONTROL_MODES.AUTO || d.playedAuto);
      case 'firstUpgradeBonus':
        return Object.values(d.upgrades || {}).some((lvl) => lvl >= 1);
      case 'cloudPinBonus':
        return Boolean(this.cloud?.isSignedIn());
      case 'skyRegularBonus':
        return (d.bestScore || 0) >= 2500 || (d.gamesPlayed || 0) >= 5;
      default:
        return true;
    }
  }

  _claimOffer(id) {
    const o = BONUS_OFFERS.find((x) => x.id === id);
    if (!o) return;
    const d = this.storage.data;
    if (d.claimedOffers[id] || !this._isOfferUnlocked(o)) return;
    d.claimedOffers[id] = true;
    d.tokens += o.tokens;
    d.lifetimeTokens = (d.lifetimeTokens || 0) + o.tokens;
    this.storage.save();
    this.audio.playSfx('buy');
    this._updateMenuStats();
    this.showToast(`${o.icon || '★'} ${o.name} Claimed!`, `+${o.tokens} ★ added to your wallet!`);

    if (BONUS_OFFERS.every((x) => d.claimedOffers[x.id])) {
      this._unlockStoreAchievement('allOffers');
    }
    this._renderStore();
  }

  // --- The Hangar (Options + Character Select) ---
  showHangar() {
    this._hideAllScreens(true);
    this.currentScreen = 'hangar';
    this.el.hangar.classList.remove('sf-hidden');
    this.audio.playMusic('store');
    this._renderHangar();
  }

  _setControlMode(mode) {
    const d = this.storage.data;
    if (mode === CONTROL_MODES.AUTO) {
      this.requestMotionPermissions();
      this.engine.calibrateTilt();
      if (!d.autoUnlocked) {
        d.autoUnlocked = true;
        if (!d.claimedOffers.hangarAutoBonus) {
          this.showToast('📱 Tilt Pilot License Ready!', 'Claim +300 ★ in Store → Free ★!');
        }
      }
    }
    d.controlMode = mode;
    this.storage.save();
    this.audio.playSfx('click');
    this._renderHangar();
  }

  _selectCharacterInHangar(id) {
    const d = this.storage.data;
    if (!d.ownedCharacters[id]) {
      this.audio.playSfx('click');
      this.showStore('characters');
      return;
    }
    d.selectedCharacter = id;
    this.storage.save();
    this.engine.syncCharacterFromStorage();
    this.audio.playSfx('click');
    this._renderHangar();
  }

  _renderHangar() {
    const d = this.storage.data;
    const sens = d.tiltSensitivity || 1.0;
    const isAuto = d.controlMode === CONTROL_MODES.AUTO;
    const gyroHint =
      this.gyroStatus === 'denied'
        ? 'Safari blocked motion — allow in iOS Settings'
        : this.engine.hasGyroData
        ? 'Live Gyroscope Active'
        : this._isMobileDevice()
        ? 'Tilt your phone left & right to steer'
        : 'Move your cursor across the screen to steer';

    const xmasOwned = Boolean(d.christmasOwned);
    const retroOwned = Boolean(d.retroOwned);
    const activeTheme = this.storage.getActiveTheme();
    const xmasActive = activeTheme === 'christmas';
    const retroActive = activeTheme === 'retro';
    const visibleChars = CHARACTERS.filter(
      (c) =>
        !c.themeUnlock ||
        (c.themeUnlock === 'christmas' && xmasOwned) ||
        (c.themeUnlock === 'retro' && retroOwned)
    );

    const charSlots = visibleChars
      .map((c, idx) => {
        const owned = !!d.ownedCharacters[c.id];
        const active = d.selectedCharacter === c.id;
        const isOddLast = visibleChars.length % 2 === 1 && idx === visibleChars.length - 1;
        const badgeLabel = active
          ? 'ACTIVE'
          : owned
          ? 'READY'
          : `${svgIco('lock', 'xs')}<span>${c.price.toLocaleString()}</span>`;
        return `
        <button class="sf-hangar-char ${active ? 'selected' : ''} ${owned ? '' : 'locked'} ${isOddLast ? 'sf-hangar-char-wide' : ''}" data-action="selectChar" data-param="${c.id}">
          <canvas class="sf-char-preview" data-char="${c.id}" width="64" height="64"></canvas>
          <span class="sf-hc-meta">
            <span class="sf-hc-name">${c.name}</span>
            <span class="sf-hc-badge">${badgeLabel}</span>
          </span>
        </button>
      `;
      })
      .join('');

    const cloudSignedIn = this.cloud?.isSignedIn();
    const cloudName = this.cloud?.getDisplayName() || '';
    const cloudSub = cloudSignedIn
      ? `Synced everywhere as ${this._escapeHtml(cloudName || 'Pilot')}`
      : 'Auto-saving on this device — set a 4-digit PIN to sync anywhere';

    const themesCardHtml = `
      <div class="sf-card sf-themes-hangar-card">
        <div class="sf-section-label" style="margin-top:0">World Theme</div>
        <div class="sf-setting-row">
          <div style="display:flex;align-items:center;gap:10px;min-width:0">
            <canvas class="sf-theme-row-preview" data-char="Sleigh" width="50" height="50"></canvas>
            <div style="min-width:0">
              <div class="sf-card-title">${svgIco('tree', 'sm')}<span>Christmas Theme</span></div>
              <div class="sf-card-sub">${xmasActive ? 'Snowy World, Holiday Space & Trim ON' : xmasOwned ? 'Owned — tap ON anytime' : "Unlocks Santa's Sleigh & Snowy World"}</div>
            </div>
          </div>
          ${
            xmasOwned
              ? `<div class="sf-seg">
                  <button class="${!xmasActive ? 'on' : ''}" data-action="selectTheme" data-param="classic">OFF</button>
                  <button class="${xmasActive ? 'on' : ''}" data-action="selectTheme" data-param="christmas">ON</button>
                </div>`
              : `<button class="sf-btn primary sm" data-action="store" data-param="themes">${svgIco('coin', 'coin-btn')}<span>1,000</span></button>`
          }
        </div>
        <div class="sf-setting-row" style="padding-bottom:2px;border-bottom:none">
          <div style="display:flex;align-items:center;gap:10px;min-width:0">
            <canvas class="sf-theme-row-preview" data-char="Dragon" width="50" height="50"></canvas>
            <div style="min-width:0">
              <div class="sf-card-title">${svgIco('bolt', 'sm')}<span>8-Bit Retro Theme</span></div>
              <div class="sf-card-sub">${retroActive ? 'Pixel World, Space Invaders & Chiptune ON' : retroOwned ? 'Owned — tap ON anytime' : 'Unlocks Pixel Dragon & 8-Bit Arcade World'}</div>
            </div>
          </div>
          ${
            retroOwned
              ? `<div class="sf-seg">
                  <button class="${!retroActive ? 'on' : ''}" data-action="selectTheme" data-param="classic">OFF</button>
                  <button class="${retroActive ? 'on' : ''}" data-action="selectTheme" data-param="retro">ON</button>
                </div>`
              : `<button class="sf-btn primary sm" data-action="store" data-param="themes">${svgIco('coin', 'coin-btn')}<span>1,000</span></button>`
          }
        </div>
      </div>`;

    this.el.hangarContent.innerHTML = `
      <div class="sf-card">
        <div class="sf-card-top" style="align-items:center">
          <div>
            <div class="sf-section-label" style="margin-top:0">Cloud Save &amp; Pilot Profile</div>
            <div class="sf-card-sub">${cloudSub}</div>
          </div>
          <button class="sf-btn sm ${cloudSignedIn ? 'secondary' : 'primary'}" data-action="account">${cloudSignedIn ? 'Manage' : 'Set PIN'}</button>
        </div>
        <div class="sf-callsign-bar" style="margin-top:8px">
          <input id="hangarCallsignInput" class="sf-input" type="text" maxlength="16" value="${this._escapeHtml(d.callsign || '')}" placeholder="Enter username (2-16 chars)" />
          <button class="sf-btn primary sm" data-action="saveHangarCallsign">Save</button>
        </div>
      </div>

      ${themesCardHtml}

      <div class="sf-card">
        <div class="sf-section-label">Select Aircraft</div>
        <div class="sf-hangar-grid">${charSlots}</div>
      </div>

      <div class="sf-card">
        <div class="sf-setting-row">
          <div>
            <div class="sf-card-title">Flight Speed</div>
            <div class="sf-card-sub">Classic Fast or intense Super Fast</div>
          </div>
          <div class="sf-seg">
            <button class="${d.speedMode === SPEED_MODES.FAST ? 'on' : ''}" data-action="setSpeed" data-param="0">Fast</button>
            <button class="${d.speedMode === SPEED_MODES.SUPER_FAST ? 'on' : ''}" data-action="setSpeed" data-param="1">Super Fast</button>
          </div>
        </div>

        <div class="sf-setting-row">
          <div>
            <div class="sf-card-title">Controls</div>
            <div class="sf-card-sub">${d.autoUnlocked ? 'Manual Drag or Auto Gyroscope Tilt' : 'Tap Auto to unlock +500 free tokens!'}</div>
          </div>
          <div class="sf-seg">
            <button class="${!isAuto ? 'on' : ''}" data-action="setControl" data-param="1">Manual</button>
            <button class="${isAuto ? 'on' : ''}" data-action="setControl" data-param="0">${d.autoUnlocked ? 'Auto' : `${svgIco('lock', 'xs')}<span>Auto</span>`}</button>
          </div>
        </div>

        ${
          isAuto
            ? `
        <div class="sf-setting-row">
          <div>
            <div class="sf-card-title">Tilt Sensitivity</div>
            <div class="sf-card-sub">Fine-tune iPhone gyroscope responsiveness</div>
          </div>
          <div class="sf-seg">
            <button class="${sens <= 0.8 ? 'on' : ''}" data-action="setTiltSensitivity" data-param="0.7">Low</button>
            <button class="${sens > 0.8 && sens < 1.2 ? 'on' : ''}" data-action="setTiltSensitivity" data-param="1">Normal</button>
            <button class="${sens >= 1.2 ? 'on' : ''}" data-action="setTiltSensitivity" data-param="1.45">High</button>
          </div>
        </div>
        <div class="sf-gyro-box">
          <div class="sf-gyro-head">
            <span>${gyroHint}</span>
            <button class="sf-btn secondary sm" style="padding:5px 9px;font-size:11px" data-action="calibrateTilt">${svgIco('target', 'xs')}<span>Re-Center</span></button>
          </div>
          <div class="sf-gyro-track">
            <div class="sf-gyro-center"></div>
            <div id="gyroDot" class="sf-gyro-dot"></div>
          </div>
        </div>`
            : ''
        }

        <div class="sf-setting-row">
          <div>
            <div class="sf-card-title">Music & Sound FX</div>
            <div class="sf-card-sub">Toggle soundtrack and arcade SFX</div>
          </div>
          <div class="sf-seg">
            <button class="${d.musicEnabled ? 'on' : ''}" data-action="toggleMusic">Music ${d.musicEnabled ? 'ON' : 'OFF'}</button>
            <button class="${d.sfxEnabled ? 'on' : ''}" data-action="toggleSfx">SFX ${d.sfxEnabled ? 'ON' : 'OFF'}</button>
          </div>
        </div>

        ${
          this.showClassicAudioOption
            ? `
        <div class="sf-setting-row">
          <div>
            <div class="sf-card-title">Audio Style</div>
            <div class="sf-card-sub">Original 2011 iPhone audio or Modern Synth</div>
          </div>
          <div class="sf-seg">
            <button class="${d.audioMode === 'classic' ? 'on' : ''}" data-action="setAudioMode" data-param="classic">Classic</button>
            <button class="${d.audioMode === 'synth' ? 'on' : ''}" data-action="setAudioMode" data-param="synth">Synth</button>
          </div>
        </div>`
            : ''
        }
      </div>

      <div class="sf-hangar-footer">
        <button class="sf-btn ghost sm" data-action="resetProgress">Reset Save Data</button>
      </div>
    `;

    for (const cv of this.el.hangarContent.querySelectorAll('.sf-char-preview')) {
      GameRenderer.drawCharacterPreview(cv, cv.dataset.char, 0.25, xmasActive, retroActive);
    }
    for (const cv of this.el.hangarContent.querySelectorAll('.sf-theme-row-preview')) {
      const ch = cv.dataset.char || 'Sleigh';
      GameRenderer.drawCharacterPreview(cv, ch, 0.25, false, ch === 'Dragon');
    }
    this.onTiltUpdate(this.engine.getTiltNormalized());
  }

  // --- Frictionless Cloud Save (Silent Auto-Save + 1-Step Username & 4-Digit PIN) ---
  showAccount() {
    this._hideAllScreens(true);
    this.currentScreen = 'account';
    this.authMessage = null;
    this.accountMode = 'pin';
    this.el.account.classList.remove('sf-hidden');
    this.audio.playMusic('store');
    this._renderAccount();
  }

  _renderAccount() {
    const d = this.storage.data;
    const hasPin = this.cloud?.hasPinAccount();
    const isLegacyEmail = this.cloud?.isLegacyEmailSignedIn();
    const displayName = this.cloud?.getDisplayName() || d.callsign || 'SwishFish Pilot';
    const syncedLabel = this.cloud?.lastSyncedAt
      ? new Date(this.cloud.lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : 'Auto-saving live';
    const msgHtml = this.authMessage
      ? `<div class="sf-auth-msg ${this.authMessage.type}">${this._escapeHtml(this.authMessage.text)}</div>`
      : '';

    if (hasPin || isLegacyEmail) {
      const badgeNote = hasPin
        ? 'Linked permanently on this device — zero logins needed when you come back!'
        : `Signed in via email (${this._escapeHtml(this.cloud.getUser()?.email || '')}). Auto-login active.`;
      this.el.accountContent.innerHTML = `
        <div class="sf-card">
          <div class="sf-section-label" style="margin-top:0">☁️ Cloud Save Active</div>
          <div class="sf-card-title" style="margin-top:4px;font-size:18px">${this._escapeHtml(displayName)}</div>
          <div class="sf-card-sub">${badgeNote} Last synced: ${this._escapeHtml(syncedLabel)}</div>
          <div class="sf-go-stats" style="margin-top:10px;grid-template-columns:repeat(2,1fr)">
            <div class="sf-go-stat"><span>Cloud Wallet</span><strong>★ ${d.tokens.toLocaleString()}</strong></div>
            <div class="sf-go-stat"><span>Best Score</span><strong>${d.bestScore.toLocaleString()}</strong></div>
          </div>
          ${msgHtml ? `<div style="margin-top:10px">${msgHtml}</div>` : ''}
          <div class="sf-menu-row" style="margin-top:12px">
            <button class="sf-btn secondary sm" data-action="accountSync">${svgIco('cloud', 'sm')}<span>Sync Now</span></button>
            <button class="sf-btn primary sm" data-action="copySyncLink">${svgIco('link', 'sm')}<span>Copy Sync Link</span></button>
          </div>
          <button class="sf-btn ghost sm" style="width:100%;margin-top:8px" data-action="accountSignOut">Switch Account</button>
        </div>

        <div class="sf-info-banner">
          <b>Moving to Home Screen or another phone?</b> Just open SwishFish there and enter your Username + 4-digit PIN once (or paste your Sync Link) — your entire wallet, upgrades, fleet, and high scores appear instantly.
        </div>
      `;
      return;
    }

    const showLegacy = this.accountMode === 'legacyEmail';

    if (showLegacy) {
      this.el.accountContent.innerHTML = `
        <div class="sf-info-banner">
          Sign in with your existing Email &amp; Password account to restore your wallet.
        </div>
        <div class="sf-card">
          ${msgHtml}
          <form id="sfCloudForm" class="sf-form-stack" autocomplete="on">
            <div>
              <label class="sf-field-label" for="authEmail">Email</label>
              <input id="authEmail" name="username" class="sf-input" style="width:100%" type="email" placeholder="you@example.com" autocomplete="username" required />
            </div>
            <div>
              <label class="sf-field-label" for="authPassword">Password</label>
              <input id="authPassword" name="password" class="sf-input" style="width:100%" type="password" placeholder="••••••••" autocomplete="current-password" required />
            </div>
            <button type="submit" class="sf-btn play-big" style="margin-top:4px;font-size:15px;padding:12px" ${this.authBusy ? 'disabled' : ''}>
              ${this.authBusy ? 'Signing In...' : `${svgIco('cloud', 'sm')}<span>Sign In with Email</span>`}
            </button>
          </form>
          <button class="sf-btn ghost sm" style="width:100%;margin-top:10px" data-action="accountMode" data-param="pin">Back to Username &amp; 4-Digit PIN</button>
        </div>
      `;
    } else {
      this.el.accountContent.innerHTML = `
        <div class="sf-info-banner">
          <b>Silent Auto-Save is ON!</b> Your wallet (<b>${d.tokens.toLocaleString()} coins</b>) and progress already save automatically on this device.<br/>
          Pick a <b>Username + 4-Digit PIN</b> once to lock your name and carry your wallet to your Home Screen app or any other device.
        </div>

        <div class="sf-card">
          ${msgHtml}
          <form id="sfCloudForm" class="sf-form-stack" autocomplete="on">
            <div>
              <label class="sf-field-label" for="pinUsername">Pilot Username (2–16 chars)</label>
              <input id="pinUsername" name="username" class="sf-input" style="width:100%" type="text" maxlength="16" value="${this._escapeHtml(d.callsign || '')}" placeholder="e.g. Swishfish" autocomplete="username" autocapitalize="none" autocorrect="off" required />
            </div>
            <div>
              <label class="sf-field-label" for="pinCode">4-Digit PIN (numbers only)</label>
              <input id="pinCode" name="password" class="sf-input" style="width:100%" type="password" inputmode="numeric" pattern="[0-9]{4,6}" maxlength="6" placeholder="e.g. 1234" autocomplete="current-password" required />
            </div>
            <button type="submit" class="sf-btn play-big" style="margin-top:4px;font-size:15px;padding:12px" ${this.authBusy ? 'disabled' : ''}>
              ${this.authBusy ? 'Saving...' : `${svgIco('cloud', 'sm')}<span>Save / Sign In with PIN</span>`}
            </button>
          </form>
          <div class="sf-card-sub" style="margin-top:8px;text-align:center">
            New username? Locks it instantly. Already have one? Restores your cloud wallet! Face ID / iCloud Passwords remembers it automatically.
          </div>
        </div>

        <div class="sf-card">
          <div class="sf-card-top" style="align-items:center">
            <div>
              <div class="sf-card-title" style="font-size:13px">Instant Transfer Link</div>
              <div class="sf-card-sub">Copy a 1-tap link to move this wallet to Home Screen or desktop</div>
            </div>
            <button class="sf-btn secondary sm" data-action="copySyncLink">${svgIco('link', 'sm')}<span>Copy</span></button>
          </div>
        </div>

        <button class="sf-btn ghost sm" style="width:100%" data-action="accountMode" data-param="legacyEmail">Have an older Email/Password login?</button>
      `;
    }

    const form = this.el.accountContent.querySelector('#sfCloudForm');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        this._submitAuthForm();
      });
    }
  }

  async _submitAuthForm() {
    if (this.authBusy || !this.cloud) return;

    if (this.accountMode === 'legacyEmail') {
      const email = (this.root.querySelector('#authEmail')?.value || '').trim();
      const password = this.root.querySelector('#authPassword')?.value || '';
      if (!email || !email.includes('@')) {
        this.authMessage = { type: 'err', text: 'Please enter a valid email address.' };
        this._renderAccount();
        return;
      }
      if (password.length < 6) {
        this.authMessage = { type: 'err', text: 'Password must be at least 6 characters.' };
        this._renderAccount();
        return;
      }
      this.authBusy = true;
      this.authMessage = null;
      this._renderAccount();
      const res = await this.cloud.signIn(email, password);
      this.authBusy = false;
      if (!res.ok) {
        this.authMessage = { type: 'err', text: res.error || 'Could not sign in.' };
        this._renderAccount();
        return;
      }
      this.audio.playSfx('buy');
      this.engine.syncCharacterFromStorage();
      this._updateMenuStats();
      this.showToast('☁️ Welcome Back!', `Wallet (★ ${this.storage.data.tokens.toLocaleString()}) restored!`);
      this.authMessage = { type: 'ok', text: 'Wallet and progress restored!' };
      this._renderAccount();
      return;
    }

    // Unified 1-Step Username + 4-Digit PIN flow
    const rawUser = this.root.querySelector('#pinUsername')?.value || '';
    const username = this.leaderboard ? this.leaderboard.sanitizeCallsign(rawUser) : rawUser.trim();
    const pin = (this.root.querySelector('#pinCode')?.value || '').trim();

    if (username.length < 2) {
      this.authMessage = { type: 'err', text: 'Username must be 2–16 characters.' };
      this._renderAccount();
      return;
    }
    if (!/^[0-9]{4,6}$/.test(pin)) {
      this.authMessage = { type: 'err', text: 'PIN must be 4–6 digits (numbers only).' };
      this._renderAccount();
      return;
    }

    this.authBusy = true;
    this.authMessage = null;
    this._renderAccount();

    const res = await this.cloud.claimOrLoginWithPin(username, pin);
    this.authBusy = false;

    if (!res.ok) {
      this.authMessage = { type: 'err', text: res.error || 'Could not link username.' };
      this._renderAccount();
      return;
    }

    this.audio.playSfx('buy');
    this.engine.syncCharacterFromStorage();
    this._updateMenuStats();

    // Also sync best score to Global Leaderboard automatically!
    if (this.leaderboard?.isConfigured() && this.storage.data.bestScore > 0) {
      this.leaderboard.syncBestScore().catch(() => {});
    }

    const isRestore = res.mode === 'login';
    this.showToast(
      isRestore ? `☁️ Welcome back, ${res.username}!` : `☁️ Locked in as ${res.username}!`,
      `Wallet (★ ${this.storage.data.tokens.toLocaleString()}) synced & remembered!`
    );
    this.authMessage = {
      type: 'ok',
      text: isRestore
        ? `Restored ${res.username}'s cloud wallet & progress! This device will auto-login from now on.`
        : `Saved as ${res.username}! Auto-saving is now locked to your Username + PIN.`,
    };
    this._renderAccount();
  }

  async _manualCloudSync() {
    if (!this.cloud) return;
    this.audio.playSfx('click');
    await this.cloud.pullAutoSave();
    const ok = await this.cloud.pushProfileNow();
    this.engine.syncCharacterFromStorage();
    this._updateMenuStats();
    this.authMessage = ok
      ? { type: 'ok', text: 'Cloud wallet, upgrades & high scores synced!' }
      : { type: 'err', text: 'Offline — progress is still safely saved on this device.' };
    this._renderAccount();
  }

  async _copySyncLink() {
    if (!this.cloud) return;
    this.audio.playSfx('click');
    await this.cloud.pushProfileNow();
    const link = this.cloud.getSyncLink();
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      this.showToast('🔗 Sync Link Copied!', 'Open it in Safari or on another device to load your wallet instantly.');
      this.authMessage = { type: 'ok', text: 'Sync Link copied! Open it on any browser/device to transfer your wallet in 1 tap.' };
    } catch {
      window.prompt('Copy your personal SwishFish Sync Link:', link);
    }
    this._renderAccount();
  }

  async _signOutAccount() {
    await this.cloud?.switchDeviceAccount();
    this.audio.playSfx('click');
    this.authMessage = { type: 'ok', text: 'Unlinked from this device. Enter any Username + PIN to sign into another pilot.' };
    this._renderAccount();
  }

  // --- Global Leaderboard Screen ---
  showLeaderboard(tab = 'all_time') {
    this._hideAllScreens(true);
    this.currentScreen = 'leaderboard';
    this.lbTab = tab;
    this.el.leaderboard.classList.remove('sf-hidden');
    this.el.lbCallsignInput.value = this.storage.data.callsign || '';
    this.audio.playMusic('store');
    this._autoSyncBestThenLoad();
  }

  async _autoSyncBestThenLoad() {
    const d = this.storage.data;
    if (this.leaderboard?.isConfigured() && d.callsign && d.callsign.length >= 2 && d.bestScore > 0) {
      await this.leaderboard.submitScore({
        score: d.bestScore,
        clouds: d.bestClouds,
        character: d.selectedCharacter,
        speedMode: d.speedMode,
        controlMode: d.controlMode,
      });
    }
    this._loadLeaderboard();
  }

  async _saveCallsignFrom(inputEl, fromBoardScreen) {
    const clean = this.leaderboard.sanitizeCallsign(inputEl?.value || '');
    if (clean.length < 2) {
      this.showToast('✈️ Callsign Too Short', 'Enter 2–16 letters or numbers.');
      return;
    }
    this.storage.data.callsign = clean;
    this.storage.save();
    if (this.el.lbCallsignInput) this.el.lbCallsignInput.value = clean;
    this.audio.playSfx('buy');
    this.showToast('✈️ Username Saved!', `New best scores auto-sync as ${clean}`);

    if (!fromBoardScreen && this.lastGameOver) {
      await this._submitLastScore();
    } else if (fromBoardScreen && this.storage.data.bestScore > 0 && this.leaderboard.isConfigured()) {
      await this.leaderboard.submitScore({
        score: this.storage.data.bestScore,
        clouds: this.storage.data.bestClouds,
        character: this.storage.data.selectedCharacter,
        speedMode: this.storage.data.speedMode,
        controlMode: this.storage.data.controlMode,
      });
      if (this.currentScreen === 'leaderboard') this._loadLeaderboard();
    }
  }

  async _loadLeaderboard() {
    for (const tabBtn of this.root.querySelectorAll('[data-action="lbTab"]')) {
      tabBtn.classList.toggle('active', tabBtn.dataset.param === this.lbTab);
    }

    if (!this.leaderboard?.isConfigured()) {
      this.el.lbContent.innerHTML = `
        <div class="sf-info-banner">
          <b>Global Leaderboard Ready!</b><br/>
          Waiting for your Supabase Project URL &amp; Publishable Key in <code>src/config.js</code>.<br/><br/>
          Your personal Best Score (<b>${this.storage.data.bestScore.toLocaleString()}</b>) and Best Clouds (<b>${this.storage.data.bestClouds}</b>) are safely saved locally and will sync as soon as Supabase is connected!
        </div>
      `;
      return;
    }

    this.el.lbContent.innerHTML = `<div class="sf-info-banner">Loading global pilots...</div>`;
    const res = await this.leaderboard.fetchBoard(this.lbTab, 50);
    if (!res.ok) {
      this.el.lbContent.innerHTML = `<div class="sf-info-banner">Could not reach leaderboard (${this._escapeHtml(res.error || 'offline')}). Try refreshing!</div>`;
      return;
    }
    if (res.rows.length === 0) {
      this.el.lbContent.innerHTML = `<div class="sf-info-banner">No flights posted yet for this board — finish a flight to claim <b>#1</b>!</div>`;
      return;
    }

    const myId = this.storage.getPlayerId();
    const myName = (this.storage.data.callsign || '').toLowerCase();
    const charIcons = { Plane: '✈️', Balloon: '🎈', Unidentified: '🛸', Pinkie: '🩷', Sleigh: '🛷', Dragon: '🐉' };
    const medals = { 1: '🥇', 2: '🥈', 3: '🥉' };

    const statusBanner = myName
      ? `<div class="sf-info-banner" style="padding:7px 10px">✓ Auto-updating your best score as <b>${this._escapeHtml(this.storage.data.callsign)}</b> after every flight.</div>`
      : `<div class="sf-info-banner" style="padding:7px 10px">Enter your username above once — all future best scores will update automatically!</div>`;

    this.el.lbContent.innerHTML =
      statusBanner +
      res.rows
        .map((r) => {
          const isMe = r.player_id === myId || (myName && String(r.callsign || '').toLowerCase() === myName);
          const icon = charIcons[r.aircraft || r.character] || '✈️';
          const rankLabel = medals[r.rank] || `#${r.rank}`;
          const speedTag = r.speed_mode === 1 ? 'Super Fast' : 'Fast';
          const primaryVal = this.lbTab === 'clouds' ? `☁️ ${r.clouds}` : Number(r.score).toLocaleString();
          const secondaryVal = this.lbTab === 'clouds' ? `${Number(r.score).toLocaleString()} pts` : `☁️ ${r.clouds} clouds`;
          return `
          <div class="sf-lb-row ${isMe ? 'me' : ''}">
            <div class="sf-lb-rank">${rankLabel}</div>
            <div class="sf-lb-main">
              <div class="sf-lb-name">${icon} ${this._escapeHtml(r.callsign)}${isMe ? ' <span class="sf-lvl-tag">YOU</span>' : ''}</div>
              <div class="sf-lb-meta">${speedTag}</div>
            </div>
            <div class="sf-lb-score">
              <div>${primaryVal}</div>
              <div class="sf-lb-clouds">${secondaryVal}</div>
            </div>
          </div>
        `;
        })
        .join('');
  }

  _escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // --- 3-Page Instructions Screen ---
  showInstructions(page = 0) {
    this._hideAllScreens(true);
    this.currentScreen = 'instructions';
    this.instructionPage = page;
    this.el.instructions.classList.remove('sf-hidden');
    this.audio.playMusic('store');
    this._renderInstructions();
  }

  _renderInstructions() {
    const isMobile = this._isMobileDevice();
    const controlsListHtml = isMobile
      ? `
              <li><b>Steer (Manual):</b> Touch &amp; slide your finger left or right across the screen to weave between clouds.</li>
              <li><b>Steer (Auto Tilt):</b> Switch to <b>Auto</b> in Hangar or Pause to steer hands-free by tilting your phone!</li>
              <li><b>Jump Over Clouds:</b> <b>Lift your finger</b> (Manual) or <b>tap the screen</b> (Auto) to soar above clouds. Jumping costs <b>1 fuel</b> and flies over tokens.</li>
              <li><b>Power Pack:</b> <b>Swipe UP</b> anywhere on screen — or tap the green <b>READY</b> button on the right — when charged!</li>
              <li><b>Wind Gust:</b> <b>Shake your phone</b> — or tap the orange <b>Wind</b> button on the right — to blow every cloud away!</li>
        `
      : `
              <li><b>Steer:</b> Drag left/right on screen, or press <code>A</code>/<code>D</code> or <code>←</code>/<code>→</code>. In <b>Auto</b> mode, move your cursor across the screen.</li>
              <li><b>Jump Over Clouds:</b> Release/click or press <code>Space</code> (or <code>W</code>/<code>↑</code>) to soar above clouds. Jumping costs <b>1 fuel</b> and flies over tokens.</li>
              <li><b>Power Pack:</b> Swipe <b>UP</b>, press <code>E</code>/<code>Shift</code>, or click the green <b>READY</b> button on the right when charged!</li>
              <li><b>Wind Gust:</b> Press <code>Q</code>/<code>F</code> or click the orange <b>Wind</b> button on the right to blow all clouds away!</li>
        `;

    const pages = [
      {
        title: isMobile ? '1. Flying & Touch Controls' : '1. Flying & Controls',
        html: `
          <div class="sf-card">
            <p class="sf-card-desc"><b>Goal:</b> Achieve the highest score by jumping clouds and collecting fuel tokens across the tropical archipelago!</p>
            <ul class="sf-guide-list">
              ${controlsListHtml}
            </ul>
            <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">
              <button class="sf-btn primary sm" data-action="replayTutorial">${svgIco('cap', 'sm')}<span>Replay Interactive Tutorial</span></button>
              <button class="sf-btn secondary sm" data-action="trophies">${svgIco('trophy', 'sm')}<span>View Trophies</span></button>
            </div>
          </div>
        `,
      },
      {
        title: '2. Power-Ups & Secrets',
        html: `
          <div class="sf-card">
            <ul class="sf-guide-list">
              <li><b>⚡ Jet Jump:</b> Blasts you at <b>3.5× speed</b> in invulnerable altitude mode — scoring clouds and collecting tokens!</li>
              <li><b>🔹 Super Shrink:</b> Shrinks your craft to half-size for effortless weaving (+100 pts).</li>
              <li><b>🛡 Shield:</b> Absorbs 1 normal cloud crash (does not block lightning or lasers).</li>
              <li><b>🔴 Reserve Token:</b> Adds a red emergency backup fuel tank (+50 pts).</li>
              <li><b>🌪 Wind Control:</b> Unlock in Store to blast every cloud offscreen for <b>+500 pts each</b>!</li>
              <li><b>✅ Power Pack + ⛈ Storm Cloud Secret:</b> Smash a Storm Cloud while Power Pack is active to gain <b>+2.0s</b> AND activate <b>🧲 Coin Magnet</b>!</li>
            </ul>
          </div>
        `,
      },
      {
        title: '3. Scoring & Fuel Guide',
        html: `
          <div class="sf-card">
            <ul class="sf-guide-list">
              <li><b>Cloud Jump Bonus:</b> Small <b>+75</b> • Big <b>+150</b> • Biggest <b>+300</b></li>
              <li><b>Cloud Multiplier:</b> Every cloud jumped adds <b>+3 points/sec</b> continuously!</li>
              <li><b>Storm Cloud Lightning:</b> Doesn't crash you, but zaps your multiplier back to <b>×00</b>.</li>
              <li><b>Power Pack Smash:</b> <b>+300</b> per cloud smashed.</li>
              <li><b>Wind Gust Clear:</b> <b>+500</b> per cloud blown away.</li>
              <li><b>Yellow Tokens:</b> Small <b>+10 pts / +2 fuel</b> • Big <b>+20 pts / +4 fuel</b> (doubled with Double Tokens!).</li>
              <li><b>Fuel Drain:</b> 1 unit every <b>20 seconds</b> + 1 unit per jump. Don't run dry!</li>
              <li><b>Outer Space (15,000+ pts):</b> Reach <b>15,000 points</b> to blast off into space — watch out for laser-firing Alien Clouds!</li>
            </ul>
          </div>
        `,
      },
    ];

    const p = pages[this.instructionPage] || pages[0];
    this.el.instBody.innerHTML = `<h3 class="sf-inst-title">${p.title}</h3>${p.html}`;
    this.el.instDots.innerHTML = pages
      .map(
        (_, i) =>
          `<button class="sf-tab-pill ${i === this.instructionPage ? 'active' : ''}" data-action="instPage" data-param="${i}">Page ${i + 1}</button>`
      )
      .join('');
  }

  // --- Trophies / Achievements Screen ---
  showTrophies() {
    this._hideAllScreens(true);
    this.currentScreen = 'trophies';
    this.el.trophies.classList.remove('sf-hidden');
    const unlocked = this.storage.data.achievements;
    const count = Object.keys(unlocked).length;
    this.el.trophiesSummary.textContent = `${count} of ${ACHIEVEMENTS.length} Trophies Unlocked • +${TROPHY_REWARD_TOKENS} ★ per trophy`;
    this.el.trophiesList.innerHTML = ACHIEVEMENTS.map((a) => {
      const done = !!unlocked[a.id];
      return `
        <div class="sf-trophy-row ${done ? 'unlocked' : ''}">
          <div class="sf-trophy-icon">${done ? '🏆' : '🔒'}</div>
          <div>
            <div class="sf-card-title">${a.title} <span class="sf-lvl-tag">${a.category}</span> <span class="sf-stat-pill" style="font-size:10px;padding:2px 7px">${done ? `✓ +${TROPHY_REWARD_TOKENS} ★` : `+${TROPHY_REWARD_TOKENS} ★`}</span></div>
            <div class="sf-card-sub">${a.desc}</div>
          </div>
        </div>
      `;
    }).join('');
  }
}
