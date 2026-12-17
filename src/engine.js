// SwishFish: The Plane Game — Complete 60 FPS Gameplay & Tutorial Engine

import {
  WORLD_W,
  WORLD_H,
  SCALE_Y,
  SPACE_WORLD_SCORE,
  PORTAL_FIRST_SCORE,
  PORTAL_REPEAT_STEP,
  PORTAL_DURATION,
  SPEED_MODES,
  CONTROL_MODES,
  CHARACTERS,
  getCoinPatternCoords,
} from './constants.js?v=10';

const SPEED_SCALE = SCALE_Y * 0.92; // Calibrated to match original 320x480 crossing times on 360x640

export class GameEngine {
  constructor(storage, audio, renderer, callbacks) {
    this.storage = storage;
    this.audio = audio;
    this.renderer = renderer;
    this.cb = callbacks; // { onHudUpdate, onGameOver, onAchievement, onTutorialStep, onPauseChange, onCountdown }

    this.mode = 'menu'; // 'menu' | 'tutorial' | 'playing' | 'paused' | 'countdown' | 'dying' | 'gameover'
    this.rafId = null;
    this.lastTime = 0;
    this._renderPaused = false;
    this._staticRenderedMode = null;
    this._perfAvgDt = 1 / 60;
    this._perfSlowFrames = 0;
    this._perfChecked = false;

    // Input state
    this.keys = { left: false, right: false };
    this.pointer = {
      active: false,
      startX: 0,
      startY: 0,
      lastX: 0,
      lastY: 0,
      movedDist: 0,
      swipedUp: false,
      downTime: 0,
    };
    this.rawTiltGamma = 0;
    this.tiltZero = 0;
    this.smoothTilt = 0;
    this.hasGyroData = false;
    this.lastShakeTime = 0;

    // Persistent visual world state
    this.state = this._createBaseState();
    this._resetRunState();
    this._resetMenuPlay();
    this._initMenuClouds();
  }

  _createBaseState() {
    return {
      time: 0,
      score: 0,
      waterOffset: 0,
      islandOffset: 0,
      screenShake: 0,
      flashAlpha: 0,
      windEffectTimer: 0,
      characterId: this.storage.data.selectedCharacter || 'Plane',
      player: {
        x: WORLD_W / 2,
        y: WORLD_H * 0.78,
        prevX: WORLD_W / 2,
        tiltAngle: 0,
        scale: 1,
        altitude: 0,
        isJumping: false,
        jumpTimer: 0,
        jumpDuration: 2.0,
        hidden: false,
        blinkTimer: 0,
      },
      entities: [],
      particles: [],
      popups: [],
      trails: [],
      shockwaves: [],
      crashingCloud: null,
      shieldActive: false,
      jetActive: false,
      shrinkActive: false,
      powerPackActive: false,
      magnetActive: false,
      spaceFactor: 0,
      spaceWarpTimer: 0,
      spaceEntered: false,
      ufoReverseWorld: false,
      planetArrived: false,
      spaceBannerMode: 'space',
      isChristmas: false,
      isRetro: false,
      bonusActive: false,
      bonusFactor: 0,
      bonusTimer: 0,
      bonusDuration: PORTAL_DURATION,
      bonusScroll: 0,
      bonusCoinsCollected: 0,
      bonusPointsEarned: 0,
      bonusTotalSpawned: 0,
      bonusSummary: null,
    };
  }

  _resetRunState() {
    const d = this.storage.data;
    const isXmas = Boolean(this.storage.isChristmasActive?.());
    const isRetro = Boolean(this.storage.isRetroActive?.());
    const charDef = CHARACTERS.find((c) => c.id === d.selectedCharacter) || CHARACTERS[0];
    this.state.characterId = charDef.id;
    this.state.isChristmas = isXmas;
    this.state.isRetro = isRetro;
    this.state.score = 0;
    this.state.entities = [];
    this.state.particles = [];
    this.state.popups = [];
    this.state.trails = [];
    this.state.shockwaves = [];
    this.state.crashingCloud = null;
    this.state.screenShake = 0;
    this.state.flashAlpha = 0;
    this.state.windEffectTimer = 0;
    this.state.shieldActive = false;
    this.state.jetActive = false;
    this.state.shrinkActive = false;
    this.state.powerPackActive = false;
    this.state.magnetActive = false;
    this.state.spaceFactor = 0;
    this.state.spaceWarpTimer = 0;
    this.state.spaceEntered = false;
    this.state.ufoReverseWorld = false;
    this.state.planetArrived = false;
    this.state.spaceBannerMode = 'space';
    this.state.bonusActive = false;
    this.state.bonusFactor = 0;
    this.state.bonusTimer = 0;
    this.state.bonusDuration = PORTAL_DURATION;
    this.state.bonusScroll = 0;
    this.state.bonusCoinsCollected = 0;
    this.state.bonusPointsEarned = 0;
    this.state.bonusTotalSpawned = 0;
    this.state.bonusSummary = null;
    this._savedMainEntities = null;
    if (typeof document !== 'undefined') {
      document.documentElement.classList.remove('sf-in-space');
      document.documentElement.classList.toggle('sf-xmas', isXmas);
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isXmas ? '#1e5b8c' : '#119dbb');
    }

    this.state.player = {
      x: WORLD_W / 2,
      y: WORLD_H * charDef.yRatio,
      prevX: WORLD_W / 2,
      tiltAngle: 0,
      scale: 1,
      altitude: 0,
      isJumping: false,
      jumpTimer: 0,
      jumpDuration: 2.0,
      hidden: false,
      blinkTimer: 0,
    };

    // Active run stats & timers
    this.score = 0;
    this.cloudMultiplier = 0; // totalCloudJump (resets on lightning)
    this.highestCloudsJumped = 0; // cumulative in round (never resets)
    this.singleJumpClouds = 0;
    this.hasJumpedAtAll = false;
    this.runTokens = 0;
    this.runFlightSec = 0;
    this.passiveScoreAccum = 0;

    // Utilities consumed for this run
    this.activeUtils = {
      largerTank: false,
      longerJump: false,
      doubleTokens: false,
      fastForward: false,
    };

    // Fuel
    this.maxFuel = 6;
    this.fuel = 6;
    this.fuelDrainAccum = 0;
    this.reserveActive = false;
    this.reservePercent = 0;
    this.reserveDrainAccum = 0;
    this.lowFuelBeepAccum = 0;

    // Speed & Spawning
    this.baseSpeed = d.speedMode === SPEED_MODES.SUPER_FAST ? 230 : 210;
    this.gameSpeed = this.baseSpeed;
    this.islandSpeed = 48;
    this.spawnTimer = 1.6;
    this.patternCount = 0;
    this.shieldSpawnCount = 0;
    this.shrinkSpawnCount = 0;
    this.windSpawnCount = 0;
    this.reserveSpawnCount = 0;
    this.jetSpawnCount = 0;
    this.powerPackSpawnCount = 0;
    this.nextPortalScore = PORTAL_FIRST_SCORE;
    this.bonusScoreTotal = 0;

    // Power-up timers
    this.jetTimer = 0;
    this.shrinkTimer = 0;
    this.powerPackTimer = 0;
    this.powerPackCooldownMax = this.storage.getUpgradeValue('coolDown') || 45;
    this.powerPackCooldown = this.powerPackCooldownMax;
    this.windMax = this.storage.getUpgradeValue('windControl') || 0;
    this.windBullets = this.windMax;
    this.windLockTimer = 0;

    // Round achievement counters
    this.roundStats = {
      windUses: 0,
      powerPackHits: 0,
      lightningHits: 0,
      shieldUses: 0,
      jetUses: 0,
      shrinkUses: 0,
      usedWind: false,
      usedPowerPack: false,
      usedJet: false,
      usedShrink: false,
      usedShield: false,
    };

    // Death / transition timers
    this.deathReason = null; // 'cloud' | 'fuel'
    this.deathTimer = 0;
    this.countdownTimer = 0;
    this.countdownStep = 0;
    this.hudSyncAccum = 0;

    // Tutorial state
    this.tutorial = {
      active: false,
      fromInstructions: false,
      skipped: false,
      step: 'intro', // intro | steer | jumpIntro | jumpPractice | scoringIntro | powerPackPractice | wrapUp | ready
      steerTimer: 0,
      steered: false,
      cloudSpawned: false,
      powerCloudHit: false,
      stepDelay: 0,
    };
  }

  _initMenuClouds() {
    this.state.entities = [];
    for (let i = 0; i < 6; i++) {
      this.state.entities.push({
        id: Math.random(),
        kind: 'cloud',
        sizeTier: i % 2 === 0 ? 1 : 2,
        variant: (i % 7) + 1,
        x: 40 + ((i * 63) % (WORLD_W - 80)),
        y: (i / 6) * WORLD_H,
        w: i % 2 === 0 ? 56 : 80,
        h: i % 2 === 0 ? 40 : 56,
        flipX: i % 2 === 0,
        moveDir: 0,
        moveTimer: 0,
        seed: i * 1.7,
        jumpedOver: false,
      });
    }
  }

  setRenderPaused(paused) {
    this._renderPaused = Boolean(paused);
    if (!this._renderPaused) {
      this._staticRenderedMode = null;
      this.lastTime = performance.now();
    }
  }

  startLoop() {
    if (this.rafId) return;
    this.lastTime = performance.now();
    const tick = (now) => {
      this.rafId = requestAnimationFrame(tick);
      const ts = typeof now === 'number' && !Number.isNaN(now) ? now : performance.now();
      const rawDt = Math.max(0.001, (ts - this.lastTime) / 1000);
      const dt = Math.min(0.05, rawDt);
      this.lastTime = ts;

      if (typeof document !== 'undefined' && document.hidden) {
        return;
      }

      if (this._renderPaused) {
        return;
      }

      try {
        // Skip redundant 60fps canvas redraws while frozen on Pause or Game Over
        const isStaticMode = this.mode === 'paused' || this.mode === 'gameover';
        if (isStaticMode) {
          if (this._staticRenderedMode !== this.mode) {
            this.renderer.render(this.state);
            this._staticRenderedMode = this.mode;
          }
          return;
        }
        this._staticRenderedMode = null;

        // 2-stage adaptive DPR step-down: reacts quickly on older Fire / low-end tablets even if UA wasn't flagged
        if (this.mode === 'playing' && !this._perfChecked && rawDt <= 0.12) {
          this._perfAvgDt = this._perfAvgDt * 0.9 + rawDt * 0.1;
          if (this.renderer.dpr > 1.02) {
            if (this._perfAvgDt > 1 / 44) {
              this._perfSlowFrames++;
              if (this._perfSlowFrames >= 45) {
                this.renderer.setDprCap(1.0);
                this._perfSlowFrames = 0;
                this._perfAvgDt = 1 / 55;
              }
            } else if (this._perfSlowFrames > 0) {
              this._perfSlowFrames--;
            }
          } else if (this.renderer.dpr > 0.86) {
            if (this._perfAvgDt > 1 / 38) {
              this._perfSlowFrames++;
              if (this._perfSlowFrames >= 60) {
                this.renderer.setDprCap(0.85);
                this._perfChecked = true;
              }
            } else if (this._perfSlowFrames > 0) {
              this._perfSlowFrames--;
            }
          } else {
            this._perfChecked = true;
          }
        }

        this.update(dt);
        this.renderer.render(this.state);
      } catch (err) {
        if (!this._loggedLoopErr) {
          this._loggedLoopErr = true;
          console.error('[SwishFish] Frame error:', err);
        }
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  _resetMenuPlay() {
    this.menuPlay = {
      targetX: WORLD_W / 2,
      targetY: WORLD_H * 0.49,
      vx: 0,
      vy: 0,
      holdTimer: 0,
      dragging: false,
      hopTimer: 0,
      hopDuration: 0.72,
      spinTimer: 0,
      spinDuration: 0.82,
      spinDir: 1,
      wagTimer: 0,
      jetFxTimer: 0,
      shieldFxTimer: 0,
      miniFxTimer: 0,
      baseTilt: 0,
      logoTaps: 0,
      planeTaps: 0,
    };
  }

  enterMenu() {
    this.mode = 'menu';
    this._resetRunState();
    this._resetMenuPlay();
    this.state.player.y = WORLD_H * 0.49;
    this._initMenuClouds();
    this.audio.playMusic('menu');
  }

  syncCharacterFromStorage() {
    const d = this.storage.data;
    const charDef = CHARACTERS.find((c) => c.id === d.selectedCharacter) || CHARACTERS[0];
    this.state.characterId = charDef.id;
    this.syncThemeFromStorage();
    if (this.mode === 'menu') {
      this.state.player.y = WORLD_H * 0.49;
    }
  }

  syncThemeFromStorage() {
    const isXmas = Boolean(this.storage.isChristmasActive?.());
    const isRetro = Boolean(this.storage.isRetroActive?.());
    this.state.isChristmas = isXmas;
    this.state.isRetro = isRetro;
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('sf-xmas', isXmas);
      document.documentElement.classList.toggle('sf-retro', isRetro);
      if (!document.documentElement.classList.contains('sf-in-space')) {
        document
          .querySelector('meta[name="theme-color"]')
          ?.setAttribute('content', isRetro ? '#1565c0' : isXmas ? '#1e5b8c' : '#119dbb');
      }
    }
    this.audio.syncThemeMusic?.();
  }

  startTutorial(fromInstructions = false) {
    this._resetRunState();
    this.mode = 'tutorial';
    this.tutorial.active = true;
    this.tutorial.fromInstructions = fromInstructions;
    this.tutorial.step = 'intro';
    this.powerPackCooldown = 0;
    this.audio.playMusic('menu');
    this.cb.onTutorialStep?.('intro', this.tutorial);
    this._emitHud();
  }

  advanceTutorial(action) {
    if (this.mode !== 'tutorial') return;
    const t = this.tutorial;
    this.audio.playSfx('click');
    if (action === 'start') {
      t.step = 'steer';
      t.steered = false;
      t.steerTimer = 0;
      this.cb.onTutorialStep?.('steer', t);
    } else if (action === 'skip') {
      t.skipped = true;
      t.step = 'wrapUp';
      this.cb.onTutorialStep?.('wrapUp', t);
    } else if (action === 'toJumpPractice') {
      t.step = 'jumpPractice';
      t.cloudSpawned = false;
      this._spawnTutorialCloud();
      this.cb.onTutorialStep?.('jumpPractice', t);
    } else if (action === 'toPowerPack') {
      t.step = 'powerPackPractice';
      this.powerPackCooldown = 0;
      t.powerCloudHit = false;
      this.cb.onTutorialStep?.('powerPackPractice', t);
      this._emitHud();
    } else if (action === 'finish') {
      if (!t.skipped) {
        this._checkAchievement('finishTutorial');
      }
      if (t.fromInstructions) {
        this.enterMenu();
        this.cb.onTutorialStep?.('doneToInstructions', t);
      } else {
        this.storage.data.tutorialCompleted = true;
        this.storage.save();
        this.cb.onTutorialStep?.('doneToPlay', t);
      }
    }
  }

  _spawnTutorialCloud() {
    this.state.entities = [];
    this.state.entities.push({
      id: Math.random(),
      kind: 'cloud',
      sizeTier: 2,
      variant: 2,
      x: WORLD_W / 2,
      y: -50,
      w: 88,
      h: 62,
      flipX: false,
      moveDir: 0,
      moveTimer: 0,
      seed: 1,
      jumpedOver: false,
    });
    this.tutorial.cloudSpawned = true;
  }

  startNewRun() {
    this._resetRunState();
    const d = this.storage.data;

    // Consume 1 of each owned utility for this flight (faithful to PlayScene.m:179-236!)
    if (d.utilities.largerTank > 0) {
      d.utilities.largerTank--;
      this.activeUtils.largerTank = true;
      this.maxFuel = 8;
      this.fuel = 8;
    }
    if (d.utilities.longerJump > 0) {
      d.utilities.longerJump--;
      this.activeUtils.longerJump = true;
    }
    if (d.utilities.doubleTokens > 0) {
      d.utilities.doubleTokens--;
      this.activeUtils.doubleTokens = true;
    }
    const isUfoSpaceLaunch = d.selectedCharacter === 'Unidentified';
    if (!isUfoSpaceLaunch && d.utilities.fastForward > 0) {
      d.utilities.fastForward--;
      this.activeUtils.fastForward = true;
    }
    if (isUfoSpaceLaunch || this.activeUtils.fastForward) {
      this.state.ufoReverseWorld = isUfoSpaceLaunch;
      this.state.planetArrived = false;
      this.state.spaceBannerMode = 'space';
      this.state.spaceEntered = true;
      this.state.spaceFactor = 1;
      this.state.spaceWarpTimer = 1.6;
      if (typeof document !== 'undefined') {
        document.documentElement.classList.add('sf-in-space');
        document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#05081d');
      }
      if (!this._spaceLoseArtPreloaded && typeof Image !== 'undefined') {
        this._spaceLoseArtPreloaded = true;
        ['assets/art/lose-space-clouds.jpg?v=2', 'assets/art/lose-space-fuel.jpg?v=2', 'assets/art/lose-space-alien.jpg?v=2'].forEach((src) => {
          const img = new Image();
          img.src = src;
        });
      }
    }

    if (this.activeUtils.largerTank && this.activeUtils.longerJump && this.activeUtils.doubleTokens) {
      this._checkAchievement('allUtils');
    }

    // Track control mode played for Ambidextrous Pilot achievement
    if (d.controlMode === CONTROL_MODES.AUTO) d.playedAuto = true;
    else d.playedManual = true;
    if (d.playedAuto && d.playedManual) {
      this._checkAchievement('bothModes');
    }

    d.gamesPlayed = (d.gamesPlayed || 0) + 1;
    this.storage.recordDailyActivity?.({ games: 1 });
    this.storage.save();

    // Auto-calibrate gyroscope neutral holding angle on takeoff
    if (this.hasGyroData) {
      this.calibrateTilt();
    }

    this.mode = 'playing';
    this.audio.playMusic('gameplay', true);
    if (isUfoSpaceLaunch) {
      this.audio.playSfx('spaceWarp');
      this._spawnShockwave(this.state.player.x, this.state.player.y, '#c084fc', 118);
      this._spawnParticles(this.state.player.x, this.state.player.y, '#38bdf8', 16, 155);
      this._addPopup(this.state.player.x, this.state.player.y - 44, 'UFO ORBIT LAUNCH!', '#c084fc', 19);
    } else if (this.activeUtils.fastForward) {
      this.audio.playSfx('spaceWarp');
      this._spawnShockwave(this.state.player.x, this.state.player.y, '#38bdf8', 110);
      this._addPopup(this.state.player.x, this.state.player.y - 44, 'FAST FORWARD!', '#38bdf8', 20);
    }
    this._emitHud();
  }

  pauseGame() {
    if (this.mode !== 'playing') return;
    this.mode = 'paused';
    this.audio.playSfx('click');
    this.cb.onPauseChange?.(true);
  }

  resumeGame() {
    if (this.mode !== 'paused') return;
    this.audio.playSfx('click');
    this.cb.onPauseChange?.(false);
    this.mode = 'countdown';
    this._countdownRate = 2;
    this.countdownTimer = 1.5;
    this.countdownStep = 3;
    this.cb.onCountdown?.(3);
  }

  // --- Controls ---
  setKey(code, pressed) {
    if (code === 'ArrowLeft' || code === 'KeyA') this.keys.left = pressed;
    if (code === 'ArrowRight' || code === 'KeyD') this.keys.right = pressed;
    if (!pressed) return;

    if (code === 'Escape' || code === 'KeyP') {
      if (this.mode === 'playing') this.pauseGame();
      else if (this.mode === 'paused') this.resumeGame();
      return;
    }
    if (this.mode !== 'playing' && this.mode !== 'tutorial') return;

    if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
      this.triggerJump();
    } else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyE') {
      this.triggerPowerPack();
    } else if (code === 'KeyQ' || code === 'KeyF') {
      this.triggerWindGust();
    }
  }

  onPointerDown(worldX, worldY) {
    this.audio.unlock();
    if (this.mode === 'menu') {
      this._handleMenuTap(worldX, worldY);
      return;
    }
    if (this.mode !== 'playing' && this.mode !== 'tutorial') return;

    this.pointer.active = true;
    this.pointer.startX = worldX;
    this.pointer.startY = worldY;
    this.pointer.lastX = worldX;
    this.pointer.lastY = worldY;
    this.pointer.movedDist = 0;
    this.pointer.swipedUp = false;
    this.pointer.downTime = performance.now();

    // In Auto mode, tapping immediately jumps (matching original PlayScene ccTouchBegan!)
    if (this.storage.data.controlMode === CONTROL_MODES.AUTO && this.mode === 'playing') {
      this.triggerJump();
    }
  }

  onPointerMove(worldX, worldY) {
    if (this.mode === 'menu') {
      if (this.menuPlay?.dragging) {
        this.menuPlay.targetX = Math.max(40, Math.min(WORLD_W - 40, worldX));
        this.menuPlay.targetY = Math.max(WORLD_H * 0.34, Math.min(WORLD_H * 0.68, worldY));
        this.menuPlay.holdTimer = 2.8;
      }
      return;
    }
    if (this.mode !== 'playing' && this.mode !== 'tutorial') return;

    // Desktop Auto mode lets mouse hover smoothly steer
    if (!this.pointer.active) {
      if (this.storage.data.controlMode === CONTROL_MODES.AUTO && this.mode === 'playing') {
        const clamped = this._clampPlayerX(worldX);
        this.state.player.x += (clamped - this.state.player.x) * 0.22;
      }
      return;
    }

    const dx = worldX - this.pointer.lastX;
    const dy = worldY - this.pointer.lastY;
    this.pointer.movedDist += Math.hypot(dx, dy);
    this.pointer.lastX = worldX;
    this.pointer.lastY = worldY;

    // Swipe UP gesture -> Activate Power Pack! (matching deltaY > 50 in PlayScene.m)
    if (!this.pointer.swipedUp && this.pointer.startY - worldY > 48) {
      this.pointer.swipedUp = true;
      this.triggerPowerPack();
      return;
    }

    // Manual drag horizontal steering (plus seamless fallback in Auto mode if iPad gyro permission is unavailable)
    if (
      this.storage.data.controlMode === CONTROL_MODES.MANUAL ||
      this.mode === 'tutorial' ||
      (!this.hasGyroData && this.pointer.movedDist > 6)
    ) {
      const targetX = this._clampPlayerX(worldX);
      this.state.player.x = targetX;
      if (this.mode === 'tutorial' && this.tutorial.step === 'steer' && Math.abs(worldX - this.pointer.startX) > 25) {
        this.tutorial.steered = true;
      }
    }
  }

  onPointerUp() {
    if (this.menuPlay) {
      this.menuPlay.dragging = false;
    }
    if (!this.pointer.active) return;
    const swiped = this.pointer.swipedUp;
    this.pointer.active = false;

    if (swiped) return;
    if (this.mode !== 'playing' && this.mode !== 'tutorial') return;

    // During tutorial steer or powerPack steps, don't jump prematurely
    if (this.mode === 'tutorial' && this.tutorial.step === 'steer') return;
    if (this.mode === 'tutorial' && this.tutorial.step === 'powerPackPractice') return;

    // Faithful to original SwishFish Manual mode: every release off the plane jumps immediately!
    if (this.storage.data.controlMode === CONTROL_MODES.MANUAL || this.mode === 'tutorial') {
      this.triggerJump();
    }
  }

  _handleMenuTap(worldX, worldY) {
    const mp = this.menuPlay;
    const p = this.state.player;
    mp.dragging = true;

    const tx = Math.max(40, Math.min(WORLD_W - 40, worldX));
    const ty = Math.max(WORLD_H * 0.34, Math.min(WORLD_H * 0.68, worldY));

    // 1. Direct tap on the plane -> cycles through all playful plane trick animations!
    if (Math.hypot(worldX - p.x, worldY - p.y) < 52) {
      this._triggerMenuPlaneTrick();
      return;
    }

    // 2. Direct tap on a floating menu cloud -> boop the cloud away & bank gently toward it!
    for (const c of this.state.entities) {
      if (c.kind === 'cloud' && Math.hypot(worldX - c.x, worldY - c.y) < Math.max(c.w, c.h) * 0.62) {
        const pushX = c.x >= p.x ? 1 : -1;
        c.boopVx = pushX * (95 + Math.random() * 55);
        c.boopVy = -65 - Math.random() * 35;
        this._spawnShockwave(c.x, c.y, '#e0f2fe', 48);
        this._spawnParticles(c.x, c.y, '#ffffff', 11, 110);
        this.audio.playSfx('token');
        mp.targetX = tx;
        mp.targetY = ty;
        mp.holdTimer = 3.0;
        return;
      }
    }

    // 3. Tap anywhere else in open sky -> expanding sky ripple & smooth gradual glide over!
    mp.targetX = tx;
    mp.targetY = ty;
    mp.holdTimer = 3.2;
    this._spawnShockwave(worldX, worldY, 'rgba(224, 242, 254, 0.9)', 38);
    this._spawnParticles(worldX, worldY, '#bae6fd', 7, 72);
    this.audio.playSfx('click');
  }

  _triggerMenuPlaneTrick() {
    const mp = this.menuPlay;
    const p = this.state.player;
    mp.planeTaps = (mp.planeTaps || 0) + 1;
    const trick = ((mp.planeTaps - 1) % 5) + 1;

    mp.targetX = p.x;
    mp.targetY = p.y;
    mp.holdTimer = 1.8;
    if (this.state.isChristmas) {
      this.audio.playSfx('sleighBell');
      this._spawnParticles(p.x, p.y, '#fef08a', 8, 105);
      this._spawnParticles(p.x, p.y, '#ffffff', 6, 85);
    }

    if (trick === 1) {
      // Trick 1: Joyful Hop & Happy Wing-Wag!
      mp.hopDuration = 0.78;
      mp.hopTimer = mp.hopDuration;
      mp.wagTimer = 0.72;
      this._spawnShockwave(p.x, p.y, '#fef08a', 58);
      this._spawnParticles(p.x, p.y, '#fde047', 14, 135);
      this._addPopup(p.x, p.y - 36, 'SWISH!', '#fde047', 20);
      this.audio.playSfx('jump');
    } else if (trick === 2) {
      // Trick 2: Afterburner 360° Barrel-Roll Stunt!
      mp.jetFxTimer = 1.2;
      mp.hopDuration = 0.88;
      mp.hopTimer = mp.hopDuration;
      mp.spinDuration = 0.86;
      mp.spinTimer = mp.spinDuration;
      mp.spinDir = mp.spinDir * -1;
      this._spawnShockwave(p.x, p.y, '#fb923c', 74);
      this._spawnParticles(p.x, p.y, '#f97316', 14, 150);
      this._spawnParticles(p.x, p.y, '#fde047', 12, 130);
      this._addPopup(p.x, p.y - 38, 'BARREL ROLL!', '#fb923c', 19);
      this.audio.playSfx('jetStart');
    } else if (trick === 3) {
      // Trick 3: Shimmering Aqua Shield Bubble + Hop!
      mp.shieldFxTimer = 2.2;
      mp.hopDuration = 0.68;
      mp.hopTimer = mp.hopDuration;
      mp.wagTimer = 0.6;
      this._spawnShockwave(p.x, p.y, '#38bdf8', 68);
      this._spawnParticles(p.x, p.y, '#67e8f9', 14, 130);
      this._addPopup(p.x, p.y - 38, 'SKY ACE!', '#67e8f9', 20);
      this.audio.playSfx('shield');
    } else if (trick === 4) {
      // Trick 4: Cute Mini-Plane Zoomies!
      mp.miniFxTimer = 2.4;
      mp.hopDuration = 0.62;
      mp.hopTimer = mp.hopDuration;
      mp.wagTimer = 0.9;
      mp.targetX = p.x < WORLD_W / 2 ? WORLD_W * 0.72 : WORLD_W * 0.28;
      mp.targetY = WORLD_H * 0.48;
      mp.holdTimer = 2.4;
      this._spawnShockwave(p.x, p.y, '#c4b5fd', 64);
      this._spawnParticles(p.x, p.y, '#a78bfa', 14, 130);
      this._addPopup(p.x, p.y - 34, 'MINI MODE!', '#e9d5ff', 19);
      this.audio.playSfx('shrink');
    } else {
      // Trick 5: Celebratory Turbo Spin + Rainbow Sparks!
      mp.jetFxTimer = 1.05;
      mp.hopDuration = 0.84;
      mp.hopTimer = mp.hopDuration;
      mp.spinDuration = 0.78;
      mp.spinTimer = mp.spinDuration;
      mp.spinDir = mp.spinDir * -1;
      const colors = ['#fde047', '#38bdf8', '#fb7185', '#4ade80'];
      for (const col of colors) {
        this._spawnParticles(p.x, p.y, col, 5, 145);
      }
      this._spawnShockwave(p.x, p.y, '#fde047', 72);
      this._addPopup(p.x, p.y - 38, 'WHEEE!', '#fde047', 20);
      this.audio.playSfx('bigToken');
    }
  }

  triggerMenuLogoFun(logoWorldX = WORLD_W / 2, logoWorldY = WORLD_H * 0.23) {
    if (this.mode !== 'menu') return 0;
    this.audio.unlock();
    const mp = this.menuPlay;
    mp.logoTaps = (mp.logoTaps || 0) + 1;
    const effect = ((mp.logoTaps - 1) % 4) + 1;

    if (effect === 1) {
      // Effect 1: Split & Bumper Clap — golden cloud puffs on split + bright spark burst when they clap back together!
      this._spawnShockwave(logoWorldX, logoWorldY, '#fef08a', 82);
      this._spawnParticles(logoWorldX - 48, logoWorldY - 12, '#fde047', 10, 140);
      this._spawnParticles(logoWorldX + 48, logoWorldY + 14, '#ffffff', 10, 130);
      this.audio.playSfx('token');
      setTimeout(() => {
        if (this.mode === 'menu') {
          this._spawnShockwave(logoWorldX, logoWorldY + 4, '#ffffff', 62);
          this._spawnParticles(logoWorldX, logoWorldY + 4, '#fde047', 10, 120);
        }
      }, 610);
    } else if (effect === 2) {
      // Effect 2: Split & Twin 3D Coin Flip — breezy cloud scatter + sky shimmer
      this.state.windEffectTimer = 0.6;
      this._spawnShockwave(logoWorldX, logoWorldY, '#bae6fd', 96);
      this._spawnParticles(logoWorldX - 44, logoWorldY - 8, '#e0f2fe', 12, 160);
      this._spawnParticles(logoWorldX + 44, logoWorldY + 12, '#bae6fd', 12, 160);
      for (const c of this.state.entities) {
        const dir = c.x < WORLD_W / 2 ? -1 : 1;
        c.boopVx = dir * (160 + Math.random() * 80);
        c.boopVy = -85 - Math.random() * 55;
        this._spawnParticles(c.x, c.y, '#ffffff', 6, 95);
      }
      this.audio.playSfx('windGust');
    } else if (effect === 3) {
      // Effect 3: Split & Opposite 360° Cartwheel — rainbow comic star shower from both clouds
      const colors = ['#fde047', '#38bdf8', '#fb7185', '#4ade80', '#c084fc'];
      for (let i = 0; i < colors.length; i++) {
        this._spawnParticles(
          logoWorldX - 72 + i * 36,
          logoWorldY + 10 + (i % 2) * 14,
          colors[i],
          7,
          150
        );
      }
      this._spawnShockwave(logoWorldX - 40, logoWorldY - 10, '#fde047', 74);
      this._spawnShockwave(logoWorldX + 44, logoWorldY + 18, '#38bdf8', 74);
      this.audio.playSfx('bigToken');
    } else {
      // Effect 4: Split & 3D Backflip Tumble — twin starburst rings + confetti pop on rejoin
      this._spawnShockwave(logoWorldX - 42, logoWorldY - 12, '#fef08a', 76);
      this._spawnShockwave(logoWorldX + 44, logoWorldY + 16, '#fb7185', 76);
      this._spawnParticles(logoWorldX - 42, logoWorldY - 12, '#fde047', 11, 145);
      this._spawnParticles(logoWorldX + 44, logoWorldY + 16, '#fb7185', 11, 145);
      this.audio.playSfx('powerPack');
      setTimeout(() => {
        if (this.mode === 'menu') {
          this._spawnShockwave(logoWorldX, logoWorldY + 4, '#fef08a', 70);
          this._spawnParticles(logoWorldX, logoWorldY + 4, '#ffffff', 12, 130);
        }
      }, 720);
    }
    return effect;
  }

  onDeviceOrientation(eventOrGamma) {
    let gamma = null;
    if (typeof eventOrGamma === 'number') {
      gamma = eventOrGamma;
    } else if (eventOrGamma && typeof eventOrGamma.gamma === 'number') {
      const angle = (window.screen?.orientation?.angle ?? window.orientation ?? 0);
      if (angle === 90) gamma = eventOrGamma.beta;
      else if (angle === -90 || angle === 270) gamma = -eventOrGamma.beta;
      else if (angle === 180) gamma = -eventOrGamma.gamma;
      else gamma = eventOrGamma.gamma;
    }
    if (typeof gamma === 'number' && !Number.isNaN(gamma)) {
      const clamped = Math.max(-55, Math.min(55, gamma));
      if (!this.hasGyroData) {
        this.hasGyroData = true;
        this.rawTiltGamma = clamped;
        // Clamp initial zero within reasonable neutral range (-20..20 deg)
        this.tiltZero = Math.max(-20, Math.min(20, clamped));
        this.smoothTilt = 0;
      } else {
        this.rawTiltGamma = clamped;
        const relative = Math.max(-45, Math.min(45, clamped - this.tiltZero));
        // Smooth low-pass filter eliminates raw MEMS jitter while remaining crisp
        this.smoothTilt += (relative - this.smoothTilt) * 0.35;
      }
      this.cb.onTiltUpdate?.(this.getTiltNormalized());
    }
  }

  calibrateTilt() {
    this.tiltZero = Math.max(-25, Math.min(25, this.rawTiltGamma || 0));
    this.smoothTilt = 0;
    this.cb.onTiltUpdate?.(0);
  }

  getTiltNormalized() {
    const sens = this.storage.data.tiltSensitivity || 1.0;
    const deadzone = 2.6;
    const rel = this.smoothTilt;
    if (Math.abs(rel) <= deadzone) return 0;
    const adj = (Math.abs(rel) - deadzone) / (26 / sens);
    const curved = Math.pow(Math.min(1, adj), 1.15);
    return Math.sign(rel) * curved;
  }

  onDeviceMotion(acc) {
    if (!acc || this.mode !== 'playing') return;
    const ax = Math.abs(acc.x || 0);
    const ay = Math.abs(acc.y || 0);
    const az = Math.abs(acc.z || 0);
    const now = performance.now();
    // Matches PlayScene accelerometer shake thresholds with 2.0s debounce
    if ((ax > 15 || ay > 18 || az > 22) && now - this.lastShakeTime > 2000) {
      this.lastShakeTime = now;
      this.triggerWindGust();
    }
  }

  _clampPlayerX(x) {
    const margin = this.state.shrinkActive ? 14 : 28;
    return Math.max(margin, Math.min(WORLD_W - margin, x));
  }

  triggerJump() {
    if (this.mode !== 'playing' && this.mode !== 'tutorial') return;
    if (this.state.bonusActive) return;
    if (this.mode === 'tutorial' && this.tutorial.step !== 'jumpPractice') return;

    const p = this.state.player;
    if (p.isJumping) return;
    if (this.state.jetActive) return;
    if (this.state.powerPackActive && this.powerPackTimer >= 1.0) return;
    if (this.fuel <= 0 && (!this.reserveActive || this.reservePercent <= 0)) return;

    p.isJumping = true;
    p.jumpDuration = this.activeUtils.longerJump ? 4.0 : 2.0;
    p.jumpTimer = p.jumpDuration;
    p.altitude = 0.3; // Immediate visual liftoff pop on the very first frame
    this.singleJumpClouds = 0;
    this.hasJumpedAtAll = true;
    this.audio.playSfx('jump');
    if (this.state.isChristmas) {
      this.audio.playSfx('sleighBell');
      this._spawnParticles(p.x, p.y + 18, '#fef08a', 8, 95);
      this._spawnParticles(p.x, p.y + 18, '#ffffff', 8, 82);
      this._spawnShockwave(p.x, p.y + 4, '#fde047', 60);
    } else {
      // Subtle lift burst particles & shockwave ring
      this._spawnParticles(p.x, p.y + 18, '#e0f2fe', 10, 88);
      this._spawnShockwave(p.x, p.y + 4, '#bae6fd', 56);
    }
    this._emitHud();
  }

  triggerPowerPack() {
    if (this.mode !== 'playing' && this.mode !== 'tutorial') return;
    if (this.state.bonusActive) return;
    if (this.mode === 'tutorial' && this.tutorial.step !== 'powerPackPractice') return;
    if (this.powerPackCooldown > 0 || this.state.powerPackActive) return;

    // Cancel active Jet or Shrink (exact original behavior)
    if (this.state.jetActive) this._endJetJump(false);
    if (this.state.shrinkActive) this._endShrink(false);

    this.state.powerPackActive = true;
    this.state.magnetActive = false;
    this.powerPackTimer =
      this.mode === 'tutorial' ? 12.0 : this.storage.getUpgradeValue('powerPack') || 2.5;

    this.roundStats.usedPowerPack = true;
    this._checkAllPowerUpsAchievement();

    this.audio.playSfx('powerPack');
    if (this.mode === 'playing') this.audio.playMusic('powerpack', true);
    this._spawnParticles(this.state.player.x, this.state.player.y, '#4ade80', 18, 150);
    this._addPopup(this.state.player.x, this.state.player.y - 44, 'POWER PACK!', '#4ade80', 18);

    // During tutorial step 5, immediately drop 2 clouds to smash!
    if (this.mode === 'tutorial' && this.tutorial.step === 'powerPackPractice') {
      this.state.entities = [
        {
          id: Math.random(),
          kind: 'cloud',
          sizeTier: 2,
          variant: 1,
          x: this.state.player.x,
          y: -40,
          w: 86,
          h: 60,
          flipX: false,
          moveDir: 0,
          moveTimer: 0,
          seed: 2,
          jumpedOver: false,
        },
        {
          id: Math.random(),
          kind: 'cloud',
          sizeTier: 2,
          variant: 3,
          x: WORLD_W / 2,
          y: -155,
          w: 86,
          h: 60,
          flipX: true,
          moveDir: 0,
          moveTimer: 0,
          seed: 3,
          jumpedOver: false,
        },
      ];
    }

    this._emitHud();
  }

  triggerWindGust() {
    if (this.mode !== 'playing' || this.state.bonusActive) return;
    if (this.windBullets <= 0 || this.windLockTimer > 0) return;

    this.windBullets--;
    this.windLockTimer = 1.0;
    this.state.windEffectTimer = 0.85;
    this.state.screenShake = 0.65;
    this.audio.playSfx('windGust');

    let blownCount = 0;
    for (let i = this.state.entities.length - 1; i >= 0; i--) {
      const ent = this.state.entities[i];
      if (ent.kind === 'laser') {
        this._spawnParticles(ent.x, ent.y, '#a3e635', 5, 110);
        this.state.entities.splice(i, 1);
      } else if ((ent.kind === 'cloud' || ent.kind === 'storm' || ent.kind === 'alien') && !ent.blownAway && ent.y > -60 && ent.y < WORLD_H + 30) {
        ent.blownAway = true;
        blownCount++;
        this.score += 500;
        this._addPopup(ent.x, ent.y, '+500', '#38bdf8', 22);
        this._spawnParticles(ent.x, ent.y, ent.kind === 'alien' ? '#a3e635' : '#ffffff', 8, 120);
      }
    }
    if (blownCount === 0) {
      this._addPopup(this.state.player.x, this.state.player.y - 45, 'WIND GUST!', '#fb923c', 18);
    }

    this.roundStats.windUses++;
    this.roundStats.usedWind = true;
    if (this.roundStats.windUses >= 10) this._checkAchievement('wind10');
    this._checkAllPowerUpsAchievement();
    this._emitHud();
  }

  // --- Main Frame Update ---
  update(dt) {
    this.state.time += dt;
    this.state.screenShake = Math.max(0, this.state.screenShake - dt * 2.2);
    if (this.state.windEffectTimer > 0) {
      this.state.windEffectTimer = Math.max(0, this.state.windEffectTimer - dt);
    }

    // Update particles, popups, trails & shockwaves
    this.state.score = this.score;
    this._updateParticles(dt);
    this._updatePopups(dt);
    this._updateTrailsAndShockwaves(dt);

    if (this.mode === 'menu') {
      this._updateMenu(dt);
      return;
    }
    if (this.mode === 'paused' || this.mode === 'gameover') {
      return;
    }
    if (this.mode === 'countdown') {
      if (this.state.flashAlpha > 0) {
        this.state.flashAlpha = Math.max(0, this.state.flashAlpha - dt * 4.5);
      }
      if (!this.state.bonusActive && this.state.bonusFactor > 0) {
        this.state.bonusFactor = Math.max(0, this.state.bonusFactor - dt * 2.8);
      }
      if (this.state.bonusSummary) {
        this.state.bonusSummary.timer -= dt;
        if (this.state.bonusSummary.timer <= 0) this.state.bonusSummary = null;
      }
      this.countdownTimer -= dt;
      const step = Math.ceil(this.countdownTimer * (this._countdownRate || 2));
      if (step !== this.countdownStep && step > 0) {
        this.countdownStep = step;
        this.cb.onCountdown?.(step);
      }
      if (this.countdownTimer <= 0) {
        this._countdownRate = 2;
        this.mode = 'playing';
        this.cb.onCountdown?.(0);
      }
      return;
    }
    if (this.mode === 'dying') {
      this._updateDying(dt);
      return;
    }
    if (this.mode === 'tutorial') {
      this._updateTutorial(dt);
      return;
    }

    // Live Playing Mode (or Cloud Bonus Portal World!)
    this.runFlightSec += dt;
    if (this.state.bonusActive) {
      this._updateBonusWorld(dt);
    } else {
      this._updatePlaying(dt);
    }
  }

  _updateMenu(dt) {
    const mp = this.menuPlay;
    const p = this.state.player;
    const boostScroll = mp.jetFxTimer > 0 ? 1.85 : 1;
    this.state.waterOffset += 38 * boostScroll * dt;
    this.state.islandOffset += 48 * boostScroll * dt;

    if (this.state.windEffectTimer > 0) {
      this.state.windEffectTimer = Math.max(0, this.state.windEffectTimer - dt);
    }

    // Smooth destination: user tap/drag target while active, else gentle autonomous figure-8
    const cruiseX = WORLD_W / 2 + Math.sin(this.state.time * 0.85) * 72;
    const cruiseY = WORLD_H * 0.49 + Math.sin(this.state.time * 1.7) * 14;
    if (!mp.dragging && mp.holdTimer > 0) {
      mp.holdTimer = Math.max(0, mp.holdTimer - dt);
    }
    const aimX = mp.holdTimer > 0 || mp.dragging ? mp.targetX : cruiseX;
    const aimY = mp.holdTimer > 0 || mp.dragging ? mp.targetY : cruiseY;

    // Gentle, gradual velocity-damped flight (never snaps or teleports!)
    const dx = aimX - p.x;
    const dy = aimY - p.y;
    const maxVx = mp.miniFxTimer > 0 ? 195 : 160;
    const maxVy = 115;
    const desiredVx = Math.max(-maxVx, Math.min(maxVx, dx * 2.5));
    const desiredVy = Math.max(-maxVy, Math.min(maxVy, dy * 2.4));
    const accel = Math.min(1, 5.2 * dt);
    mp.vx += (desiredVx - mp.vx) * accel;
    mp.vy += (desiredVy - mp.vy) * accel;

    p.x = Math.max(36, Math.min(WORLD_W - 36, p.x + mp.vx * dt));
    p.y = Math.max(WORLD_H * 0.32, Math.min(WORLD_H * 0.70, p.y + mp.vy * dt));
    p.prevX = p.x;

    // Playful hop arc (altitude + shadow separation)
    if (mp.hopTimer > 0) {
      mp.hopTimer = Math.max(0, mp.hopTimer - dt);
      const prog = 1 - mp.hopTimer / Math.max(0.01, mp.hopDuration);
      p.altitude = Math.sin(prog * Math.PI);
      p.isJumping = mp.hopTimer > 0;
    } else {
      p.altitude += (0 - p.altitude) * Math.min(1, 10 * dt);
      p.isJumping = false;
    }

    // Playful visual FX timers (afterburner, bubble shield, mini-plane)
    if (mp.jetFxTimer > 0) mp.jetFxTimer = Math.max(0, mp.jetFxTimer - dt);
    if (mp.shieldFxTimer > 0) mp.shieldFxTimer = Math.max(0, mp.shieldFxTimer - dt);
    if (mp.miniFxTimer > 0) mp.miniFxTimer = Math.max(0, mp.miniFxTimer - dt);
    this.state.jetActive = mp.jetFxTimer > 0;
    this.state.shieldActive = mp.shieldFxTimer > 0;

    const baseScale = mp.miniFxTimer > 0 ? 0.66 : 1.0;
    const targetScale = baseScale * (1 + p.altitude * 0.42);
    p.scale += (targetScale - p.scale) * Math.min(1, 9.5 * dt);

    // Graceful banking + subtle wing-wag + optional smooth 360° barrel-roll twirl
    const targetBank = Math.max(-0.3, Math.min(0.3, mp.vx * 0.002));
    mp.baseTilt += (targetBank - mp.baseTilt) * Math.min(1, 7.5 * dt);
    let wagOffset = 0;
    if (mp.wagTimer > 0) {
      mp.wagTimer = Math.max(0, mp.wagTimer - dt);
      wagOffset = Math.sin(mp.wagTimer * 24) * 0.14 * Math.min(1, mp.wagTimer / 0.45);
    }
    let spinAngle = 0;
    if (mp.spinTimer > 0) {
      mp.spinTimer = Math.max(0, mp.spinTimer - dt);
      const prog = 1 - mp.spinTimer / Math.max(0.01, mp.spinDuration);
      const eased = prog < 0.5 ? 4 * prog * prog * prog : 1 - Math.pow(-2 * prog + 2, 3) / 2;
      spinAngle = eased * Math.PI * 2 * mp.spinDir;
    }
    p.tiltAngle = mp.baseTilt + wagOffset + spinAngle;

    // Background menu clouds (supporting gentle boop / breeze impulses)
    const damp = Math.pow(0.08, dt);
    for (const c of this.state.entities) {
      if (c.boopVx) {
        c.x += c.boopVx * dt;
        c.boopVx *= damp;
        if (Math.abs(c.boopVx) < 1) c.boopVx = 0;
      }
      if (c.boopVy) {
        c.y += c.boopVy * dt;
        c.boopVy *= damp;
        if (Math.abs(c.boopVy) < 1) c.boopVy = 0;
      }
      c.y += 95 * boostScroll * dt;
      if (c.y > WORLD_H + 60 || c.x < -90 || c.x > WORLD_W + 90) {
        c.y = -60 - Math.random() * 40;
        c.x = 36 + Math.random() * (WORLD_W - 72);
        c.boopVx = 0;
        c.boopVy = 0;
        c.variant = Math.floor(Math.random() * 7) + 1;
      }
    }
  }

  _updateTutorial(dt) {
    this.state.waterOffset += 42 * dt;
    this.state.islandOffset += 55 * dt;
    this._updatePlayerSteering(dt);
    this._updatePlayerJump(dt);
    this._updatePlayerVisualScale(dt);

    const t = this.tutorial;
    if (t.step === 'steer') {
      if (t.steered) {
        t.steerTimer += dt;
        if (t.steerTimer >= 1.4) {
          t.step = 'jumpIntro';
          this.cb.onTutorialStep?.('jumpIntro', t);
        }
      }
      return;
    }

    if (t.step === 'jumpPractice' || t.step === 'powerPackPractice') {
      const speed = 195 * SPEED_SCALE;
      for (let i = this.state.entities.length - 1; i >= 0; i--) {
        const ent = this.state.entities[i];
        ent.y += speed * dt;

        // Check collision with tutorial cloud
        const dist = Math.hypot(this.state.player.x - ent.x, this.state.player.y - ent.y);
        const hitR = 48;
        if (dist < hitR && ent.y <= this.state.player.y + 18) {
          if (t.step === 'jumpPractice') {
            if (this.state.player.isJumping && !ent.jumpedOver) {
              ent.jumpedOver = true;
              ent.jumpReaction = this._pickJumpReaction();
              ent.jumpedTime = this.state.time;
              this.singleJumpClouds++;
              this.cloudMultiplier++;
              this.score += 150;
              this._addPopup(ent.x, ent.y - 20, '+150', '#fde047', 22);
              this._spawnParticles(ent.x, ent.y, '#fde047', 10, 90);
            } else if (!this.state.player.isJumping && !ent.jumpedOver) {
              // Gentle tutorial retry instead of game over!
              this.audio.playSfx('crash');
              this.state.screenShake = 0.5;
              this._addPopup(WORLD_W / 2, WORLD_H / 2, 'Try Jumping!', '#fca5a5', 22);
              this._spawnTutorialCloud();
              return;
            }
          } else if (t.step === 'powerPackPractice' && this.state.powerPackActive) {
            this.state.entities.splice(i, 1);
            this.score += 300;
            this.audio.playSfx('smash');
            this._spawnParticles(ent.x, ent.y, '#4ade80', 18, 160);
            this._addPopup(ent.x, ent.y, '+300', '#4ade80', 24);
            t.powerCloudHit = true;
            t.stepDelay = 0.65;
            continue;
          }
        }

        if (ent.y > WORLD_H + 60) {
          this.state.entities.splice(i, 1);
          if (t.step === 'jumpPractice' && !ent.jumpedOver) {
            this._spawnTutorialCloud();
          }
        }
      }

      if (t.step === 'jumpPractice' && this.cloudMultiplier >= 1 && !this.state.player.isJumping) {
        t.step = 'scoringIntro';
        this.cb.onTutorialStep?.('scoringIntro', t);
      }

      if (t.step === 'powerPackPractice' && t.powerCloudHit) {
        t.stepDelay -= dt;
        if (t.stepDelay <= 0) {
          this.state.powerPackActive = false;
          t.step = 'wrapUp';
          this.cb.onTutorialStep?.('wrapUp', t);
        }
      }
    }

    this._emitHud();
  }

  _updatePlaying(dt) {
    // 1. Speed progression (UIPlayScene.m:471-495) — exclude Cloud Bonus points so exiting bonus world keeps exact pre-entry speed!
    const speedScore = Math.max(0, this.score - (this.bonusScoreTotal || 0));
    const speedDiv = Math.min(37, Math.floor(speedScore / 800));
    const currentNormalSpeed = this.baseSpeed + speedDiv * 20;
    this.gameSpeed = this.state.jetActive ? currentNormalSpeed * 3.5 : currentNormalSpeed;
    const pixelSpeed = this.gameSpeed * SPEED_SCALE;

    const islandVel = (48 + Math.floor(speedDiv / 6) * 14) * (this.state.jetActive ? 2.4 : 1);
    this.state.waterOffset += (38 * (this.state.jetActive ? 2.2 : 1)) * dt;
    this.state.islandOffset += islandVel * dt;

    // 2. Passive score every 1.0s: totalScore += 3 * totalCloudJump
    this.passiveScoreAccum += dt;
    if (this.passiveScoreAccum >= 1.0) {
      this.passiveScoreAccum -= 1.0;
      if (this.cloudMultiplier > 0) {
        this.score += 3 * this.cloudMultiplier;
      }
      this._checkScoreAchievements();
    }

    // 3. Fuel & Reserve Fuel drain (every 20.0s)
    this._updateFuel(dt);
    if (this.mode !== 'playing') return;

    // 4. Active Power-up Timers & Cooldowns
    this._updatePowerTimers(dt);

    // 5. Player Steering, Jump, Scale & Blink
    this._updatePlayerSteering(dt);
    this._updatePlayerJump(dt);
    this._updatePlayerVisualScale(dt);

    // 6. Flash fade
    if (this.state.flashAlpha > 0) {
      this.state.flashAlpha = Math.max(0, this.state.flashAlpha - dt * 5.5);
    }

    // 7. Spawning Clouds, Storm Clouds, Coin Patterns, Pickups
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this._spawnWave();
      this.spawnTimer = this._nextSpawnDelay();
    }

    // 7a. Cloud Bonus Portal drop around 10,000 pts (and every 15,000 pts after on marathon runs!)
    if (this.score >= this.nextPortalScore && !this.state.jetActive) {
      this.nextPortalScore += PORTAL_REPEAT_STEP;
      this._spawnCoinPortal();
    }

    // Smoothly fade residual bonus backdrop/summary if returning from Cloud Bonus World
    if (this.state.bonusFactor > 0) {
      this.state.bonusFactor = Math.max(0, this.state.bonusFactor - dt * 3.0);
    }
    if (this.state.bonusSummary) {
      this.state.bonusSummary.timer -= dt;
      if (this.state.bonusSummary.timer <= 0) this.state.bonusSummary = null;
    }

    // 7b. World Transition at 15,000 pts:
    //     - Normal aircraft: Blast off from Planet → Outer Space!
    //     - Unidentified UFO (reverse map): Descend from Outer Space → Planet!
    if (this.state.ufoReverseWorld && !this.state.planetArrived && this.score >= SPACE_WORLD_SCORE) {
      this.state.planetArrived = true;
      this.state.spaceBannerMode = 'planet';
      if (!this.storage.data.spaceUnlocked) {
        this.storage.data.spaceUnlocked = true;
        this.storage.save();
      }
      if (typeof document !== 'undefined') {
        document.documentElement.classList.remove('sf-in-space');
        const oceanTint = this.state.isRetro ? '#1565c0' : this.state.isChristmas ? '#1e5b8c' : '#119dbb';
        document.querySelector('meta[name="theme-color"]')?.setAttribute('content', oceanTint);
      }
      this.state.spaceWarpTimer = 2.8;
      this.state.flashAlpha = 0.65;
      this.state.screenShake = 0.52;
      this.audio.playSfx('spaceWarp');
      this._spawnShockwave(this.state.player.x, this.state.player.y, '#4ade80', 124);
      this._spawnParticles(this.state.player.x, this.state.player.y, '#fde047', 18, 185);
      this._spawnParticles(this.state.player.x, this.state.player.y, '#38bdf8', 16, 175);
      this._addPopup(this.state.player.x, this.state.player.y - 44, 'PLANET ARRIVAL!', '#4ade80', 21);
    } else if (!this.state.ufoReverseWorld && !this.state.spaceEntered && this.score >= SPACE_WORLD_SCORE) {
      this.state.spaceEntered = true;
      this.state.spaceBannerMode = 'space';
      if (!this.storage.data.spaceUnlocked) {
        this.storage.data.spaceUnlocked = true;
        this.storage.save();
      }
      if (typeof document !== 'undefined') {
        document.documentElement.classList.add('sf-in-space');
        document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#05081d');
      }
      if (!this._spaceLoseArtPreloaded && typeof Image !== 'undefined') {
        this._spaceLoseArtPreloaded = true;
        ['assets/art/lose-space-clouds.jpg?v=2', 'assets/art/lose-space-fuel.jpg?v=2', 'assets/art/lose-space-alien.jpg?v=2'].forEach((src) => {
          const img = new Image();
          img.src = src;
        });
      }
      this.state.spaceWarpTimer = 2.8;
      this.state.flashAlpha = 0.65;
      this.state.screenShake = 0.52;
      this.audio.playSfx('spaceWarp');
      this._spawnShockwave(this.state.player.x, this.state.player.y, '#38bdf8', 120);
      this._spawnParticles(this.state.player.x, this.state.player.y, '#fde047', 18, 185);
      this._spawnParticles(this.state.player.x, this.state.player.y, '#38bdf8', 16, 175);
      this._addPopup(this.state.player.x, this.state.player.y - 44, 'BLAST OFF! ✨', '#fde047', 21);
    }
    if (this.state.ufoReverseWorld && this.state.planetArrived) {
      if (this.state.spaceFactor > 0) {
        this.state.spaceFactor = Math.max(0, this.state.spaceFactor - dt * 0.44);
      }
    } else if (this.state.spaceEntered && this.state.spaceFactor < 1) {
      this.state.spaceFactor = Math.min(1, this.state.spaceFactor + dt * 0.44);
    }
    if (this.state.spaceWarpTimer > 0) {
      this.state.spaceWarpTimer = Math.max(0, this.state.spaceWarpTimer - dt);
    }

    // 8. Move Entities & Collisions
    this._updateEntities(dt, pixelSpeed);

    // 9. Throttled HUD sync (~20 Hz)
    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= 0.05) {
      this.hudSyncAccum = 0;
      this._emitHud();
    }
  }

  _spawnCoinPortal() {
    const px = 76 + Math.random() * (WORLD_W - 152);
    this.state.entities.push({
      id: Math.random(),
      kind: 'coinPortal',
      x: px,
      y: -52,
      w: 76,
      h: 52,
      seed: Math.random() * 10,
    });
    this.audio.playSfx('portalSpawn');
    this._spawnParticles(px, 16, '#fef08a', 14, 120);
    this._addPopup(WORLD_W / 2, 128, 'CLOUD PORTAL!', '#fde047', 20);
  }

  _enterBonusWorld() {
    if (this.state.bonusActive) return;

    // Save main-world entities (excluding the portal pickup itself) so we restore cleanly on exit
    this._savedMainEntities = this.state.entities.filter((e) => e.kind !== 'coinPortal');
    this.state.entities = [];

    const p = this.state.player;
    p.isJumping = false;
    p.jumpTimer = 0;
    p.altitude = 0;

    this.state.bonusActive = true;
    this.state.bonusFactor = 0.25;
    this.state.bonusDuration = PORTAL_DURATION;
    this.state.bonusTimer = PORTAL_DURATION;
    this.state.bonusScroll = 0;
    this.state.bonusCoinsCollected = 0;
    this.state.bonusPointsEarned = 0;
    this.state.bonusTotalSpawned = 0;
    this.state.bonusSummary = null;
    this.bonusCoinStreak = 0;

    this.state.flashAlpha = 0.78;
    this.state.screenShake = 0.42;
    this.audio.playSfx('portalEnter');
    this.audio.playMusic('bonus', true);
    this._spawnShockwave(p.x, p.y, '#38bdf8', 145);
    this._spawnShockwave(p.x, p.y, '#fde047', 110);
    for (const col of ['#ff3b5c', '#fb923c', '#fde047', '#4ade80', '#38bdf8', '#c084fc']) {
      this._spawnParticles(p.x, p.y, col, 6, 185);
    }
    this._addPopup(WORLD_W / 2, p.y - 60, 'RAINBOW CLOUD ROAD!', '#fde047', 20);

    this._spawnBonusCoinChoreography();
    this._emitHud();
  }

  _spawnBonusCoinChoreography() {
    const coins = [];
    // Use exact standard gameplay coin size (token, w=28, h=28) so coins stay crisp & proportional!
    const addCoin = (x, y, isFinale = false) => {
      coins.push({
        id: Math.random(),
        kind: 'token',
        x: Math.max(66, Math.min(WORLD_W - 66, x)),
        y,
        w: 28,
        h: 28,
        seed: (coins.length * 0.38) % 6.28,
        bonusCoin: true,
        bonusFinale: isFinale,
      });
    };

    // Wave 1: Intertwining Rainbow Double-Helix DNA Spiral (single crisp node at crossings!)
    for (let i = 0; i < 12; i++) {
      const y = 135 - i * 48;
      const offset = Math.sin(i * 0.62) * 92;
      if (Math.abs(offset) < 20) {
        addCoin(WORLD_W / 2, y, false);
      } else {
        addCoin(WORLD_W / 2 + offset, y, false);
        addCoin(WORLD_W / 2 - offset, y, false);
      }
    }

    // Wave 2: Razor-Sharp 5-Point Mario Star Emblem (11 zero-overlap coins!)
    const starCx = WORLD_W / 2;
    const starCy = -645;
    const outerR = 90;
    const innerR = 45;
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? outerR : innerR;
      addCoin(starCx + Math.cos(ang) * rad, starCy + Math.sin(ang) * rad, false);
    }
    addCoin(starCx, starCy, false);

    // Wave 3: Twin Sweeping Rainbow Slalom Arcs (graceful left & right speed curves, 20 coins!)
    for (let i = 0; i < 10; i++) {
      const t = i / 9;
      const ang = -Math.PI * 0.5 + t * Math.PI;
      const x = WORLD_W / 2 - Math.cos(ang) * 94;
      const y = -860 - i * 36;
      addCoin(x, y, false);
    }
    for (let i = 0; i < 10; i++) {
      const t = i / 9;
      const ang = -Math.PI * 0.5 + t * Math.PI;
      const x = WORLD_W / 2 + Math.cos(ang) * 94;
      const y = -1240 - i * 36;
      addCoin(x, y, false);
    }

    // Wave 4: Sparkling Comic Heart Emblem (12 crisp, zero-overlap coins!)
    const heartCx = WORLD_W / 2;
    const heartCy = -1755;
    const heartPts = [
      [0, 68],
      [-32, 38], [32, 38],
      [-62, 6], [62, 6],
      [-78, -28], [78, -28],
      [-64, -60], [64, -60],
      [-30, -64], [30, -64],
      [0, -34],
    ];
    for (const [hx, hy] of heartPts) {
      addCoin(heartCx + hx, heartCy + hy, false);
    }

    // Wave 5: Triple Turbo Rainbow Boost Chevrons (3 V-arrow waves, 21 coins!)
    for (let w = 0; w < 3; w++) {
      const baseY = -1990 - w * 185;
      addCoin(WORLD_W / 2, baseY, false);
      for (let k = 1; k <= 3; k++) {
        addCoin(WORLD_W / 2 - k * 33, baseY - k * 30, false);
        addCoin(WORLD_W / 2 + k * 33, baseY - k * 30, false);
      }
    }

    // Wave 6 (Grand Finale): ONE HUGE SOLID 7x7 BLOCK OF COINS (49 crisp coins neatly inside guardrails!)
    const cols = 7;
    const rows = 7;
    const startX = 69;
    const stepX = (WORLD_W - 138) / (cols - 1); // 37px
    const startY = -2690;
    const stepY = 42;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        addCoin(startX + c * stepX, startY - r * stepY, true);
      }
    }

    this.state.entities = coins;
    this.state.bonusTotalSpawned = coins.length;
  }

  _updateBonusWorld(dt) {
    // Smooth dreamy entry blend + exhilarating Rainbow Road scroll speed
    this.state.bonusFactor = Math.min(1, (this.state.bonusFactor || 0) + dt * 3.4);
    this.state.bonusScroll += 310 * dt;
    this.state.bonusTimer = Math.max(0, this.state.bonusTimer - dt);

    if (this.state.flashAlpha > 0) {
      this.state.flashAlpha = Math.max(0, this.state.flashAlpha - dt * 4.5);
    }

    // Steering & visual scale remain 100% responsive (fuel & power-up timers stay frozen!)
    this._updatePlayerSteering(dt);
    this._updatePlayerVisualScale(dt);

    const p = this.state.player;
    const bonusScrollSpeed = 285;
    const grabRadius = (this.state.shrinkActive ? 26 : 38) + 20;
    const mult = this.activeUtils.doubleTokens ? 2 : 1;
    const rainbowPalette = ['#ff3b5c', '#fb923c', '#fde047', '#4ade80', '#38bdf8', '#c084fc'];

    let remainingCoins = 0;
    for (let i = this.state.entities.length - 1; i >= 0; i--) {
      const ent = this.state.entities[i];
      ent.y += bonusScrollSpeed * dt;

      // Gentle magnetic tug when Magnet is active or plane is very close
      const dx = p.x - ent.x;
      const dy = p.y - ent.y;
      const dist = Math.hypot(dx, dy);
      if (this.state.magnetActive && ent.y > -20) {
        this._applyMagnetHelix(ent, p, dt);
      } else {
        if (ent.magnetDepth) ent.magnetDepth = 0;
        if (dist < grabRadius + 22 && ent.y < p.y + 30) {
          ent.x += dx * Math.min(1, dt * 8);
        }
      }

      if (dist < grabRadius) {
        const tokenGain = 1 * mult;
        const ptsGain = 25 * mult;

        this.runTokens += tokenGain;
        this.score += ptsGain;
        this.bonusScoreTotal += ptsGain;
        this.state.bonusCoinsCollected += tokenGain;
        this.state.bonusPointsEarned += ptsGain;
        this.audio.playBonusCoin(this.bonusCoinStreak++);
        const sparkCol = rainbowPalette[this.bonusCoinStreak % rainbowPalette.length];
        this._spawnParticles(ent.x, ent.y, '#fde047', 5, 110);
        this._spawnParticles(ent.x, ent.y, sparkCol, 4, 130);
        this._addPopup(ent.x, ent.y - 10, `+${ptsGain}`, '#fde047', 16);

        const lifeTotal = this.storage.data.lifetimeTokens + this.runTokens;
        if (lifeTotal >= 100) this._checkAchievement('lifeTokens100');
        if (lifeTotal >= 500) this._checkAchievement('lifeTokens500');
        if (lifeTotal >= 2000) this._checkAchievement('lifeTokens2000');
        if (lifeTotal >= 5000) this._checkAchievement('lifeTokens5000');
        if (lifeTotal >= 10000) this._checkAchievement('lifeTokens10000');
        if (lifeTotal >= 15000) this._checkAchievement('lifeTokens15000');
        this._checkScoreAchievements();

        this.state.entities.splice(i, 1);
        continue;
      }

      if (ent.y > WORLD_H + 60) {
        this.state.entities.splice(i, 1);
        continue;
      }
      remainingCoins++;
    }

    // Throttled HUD sync
    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= 0.05) {
      this.hudSyncAccum = 0;
      this._emitHud();
    }

    // End the Cloud Bonus World once the timer finishes OR all bonus coins have finished passing!
    if (this.state.bonusTimer <= 0 || (remainingCoins === 0 && this.state.bonusTimer < PORTAL_DURATION - 1.5)) {
      this._exitBonusWorld();
    }
  }

  _exitBonusWorld() {
    if (!this.state.bonusActive) return;

    // Award a celebratory Vault Jackpot if player caught >= 55% of the portal coins!
    const caughtRatio = this.state.bonusTotalSpawned > 0
      ? this.state.bonusCoinsCollected / (this.state.bonusTotalSpawned * (this.activeUtils.doubleTokens ? 2 : 1))
      : 0;
    const gotJackpot = caughtRatio >= 0.55;
    if (gotJackpot) {
      this.score += 500;
      this.bonusScoreTotal += 500;
      this.state.bonusPointsEarned += 500;
      this._checkScoreAchievements();
    }

    this.state.bonusSummary = {
      coins: this.state.bonusCoinsCollected,
      points: this.state.bonusPointsEarned,
      jackpot: gotJackpot,
      timer: 2.3,
    };

    // Restore main-world entities while clearing any clouds/hazards near the player for 100% fair re-entry!
    const p = this.state.player;
    const saved = Array.isArray(this._savedMainEntities) ? this._savedMainEntities : [];
    this.state.entities = saved.filter((ent) => {
      const isHazard = ent.kind === 'cloud' || ent.kind === 'storm' || ent.kind === 'alien' || ent.kind === 'laser';
      if (isHazard && ent.y > p.y - 280) return false;
      return true;
    });
    this._savedMainEntities = null;
    this.spawnTimer = Math.max(this.spawnTimer, 1.4);

    // Grant a protective transition Shield so the player safely re-enters main flight!
    this.state.shieldActive = true;
    this.state.bonusActive = false;
    this.state.bonusTimer = 0;
    this.state.flashAlpha = 0.72;
    this.audio.playSfx('portalExit');
    this.audio.playMusic(this.state.powerPackActive ? 'powerpack' : 'gameplay', true);
    this._spawnShockwave(p.x, p.y, '#38bdf8', 130);
    this._spawnShockwave(p.x, p.y, '#fde047', 100);
    this._spawnParticles(p.x, p.y, '#38bdf8', 14, 160);
    this._spawnParticles(p.x, p.y, '#fde047', 16, 170);
    this._emitHud();

    // Run crisp 3... 2... 1... countdown before resuming main flight!
    this.mode = 'countdown';
    this._countdownRate = 1 / 0.6; // 0.6s per beat (1.8s total) so player sees bonus summary + prepares to fly
    this.countdownTimer = 1.8;
    this.countdownStep = 3;
    this.cb.onCountdown?.(3);
  }

  _updatePlayerSteering(dt) {
    const p = this.state.player;
    const keySpeed = 330;
    if (this.keys.left) p.x -= keySpeed * dt;
    if (this.keys.right) p.x += keySpeed * dt;

    // Calibrated Gyroscope / Tilt steering in Auto mode
    if (this.storage.data.controlMode === CONTROL_MODES.AUTO) {
      const tiltNorm = this.getTiltNormalized();
      if (tiltNorm !== 0) {
        p.x += tiltNorm * 420 * dt;
      }
    }

    p.x = this._clampPlayerX(p.x);
    const vx = (p.x - p.prevX) / Math.max(0.001, dt);
    const targetTilt = Math.max(-0.24, Math.min(0.24, vx * 0.00055));
    p.tiltAngle += (targetTilt - p.tiltAngle) * Math.min(1, dt * 14);
    p.prevX = p.x;

    if (p.blinkTimer > 0) {
      p.blinkTimer -= dt;
      p.hidden = Math.floor(p.blinkTimer * 20) % 2 === 0;
      if (p.blinkTimer <= 0) p.hidden = false;
    }
  }

  _updatePlayerJump(dt) {
    const p = this.state.player;
    if (!p.isJumping) {
      p.altitude = Math.max(0, p.altitude - dt * 6);
      return;
    }

    p.jumpTimer -= dt;
    const progress = 1 - Math.max(0, p.jumpTimer) / p.jumpDuration;
    // Snappy lift-off and clear descent curve
    p.altitude = Math.pow(Math.max(0, Math.sin(progress * Math.PI)), 0.68);

    if (p.jumpTimer <= 0) {
      p.isJumping = false;
      p.altitude = 0;

      // Landing: check multi-cloud jump achievements & consume 1 fuel!
      if (this.mode === 'playing') {
        if (this.singleJumpClouds >= 3) this._checkAchievement('tripleJump');
        if (this.singleJumpClouds >= 4) this._checkAchievement('quadJump');
        if (this.singleJumpClouds >= 5) this._checkAchievement('jump5Once');
        if (this.singleJumpClouds >= 10) this._checkAchievement('jump10Once');

        if (this.highestCloudsJumped >= 25) this._checkAchievement('jump25Round');
        if (this.highestCloudsJumped >= 50) this._checkAchievement('jump50Round');
        if (this.highestCloudsJumped >= 75) this._checkAchievement('jump75Round');

        this.singleJumpClouds = 0;
        this._consumeFuelUnit();
      } else {
        this.singleJumpClouds = 0;
        this._emitHud();
      }
    }
  }

  _updatePlayerVisualScale(dt) {
    const p = this.state.player;
    const baseScale = this.state.shrinkActive ? 0.52 : 1.0;
    const jumpBoost = p.altitude * (this.state.shrinkActive ? 0.25 : 0.28);
    const targetScale = baseScale + jumpBoost;
    p.scale += (targetScale - p.scale) * Math.min(1, dt * 20);
  }

  _updateFuel(dt) {
    if (this.fuel > 0) {
      this.fuelDrainAccum += dt;
      if (this.fuelDrainAccum >= 20.0) {
        this.fuelDrainAccum -= 20.0;
        this._consumeFuelUnit();
      }
      if (this.fuel === 1 && !this.reserveActive) {
        this.lowFuelBeepAccum += dt;
        if (this.lowFuelBeepAccum >= 2.6) {
          this.lowFuelBeepAccum = 0;
          this.audio.playSfx('lowFuel');
        }
      }
    } else if (this.reserveActive && this.reservePercent > 0) {
      this.reserveDrainAccum += dt;
      if (this.reserveDrainAccum >= 20.0) {
        this.reserveDrainAccum -= 20.0;
        this._consumeFuelUnit();
      }
      if (this.reservePercent <= 50) {
        this.lowFuelBeepAccum += dt;
        if (this.lowFuelBeepAccum >= 2.6) {
          this.lowFuelBeepAccum = 0;
          this.audio.playSfx('lowFuel');
        }
      }
    }
  }

  _consumeFuelUnit() {
    if (this.fuel > 0) {
      this.fuel--;
      if (this.fuel === 1 && !this.reserveActive) {
        this.audio.playSfx('lowFuel');
      }
      if (this.fuel === 0 && !this.reserveActive) {
        this._triggerOutOfFuel();
      }
    } else if (this.reserveActive) {
      this.reservePercent -= 50;
      if (this.reservePercent === 50) {
        this.audio.playSfx('lowFuel');
      } else if (this.reservePercent <= 0) {
        this.reservePercent = 0;
        this.reserveActive = false;
        this._triggerOutOfFuel();
      }
    } else {
      this._triggerOutOfFuel();
    }
    this._emitHud();
  }

  _updatePowerTimers(dt) {
    if (this.windLockTimer > 0) {
      this.windLockTimer = Math.max(0, this.windLockTimer - dt);
    }

    // Jet Jump countdown
    if (this.state.jetActive) {
      this.jetTimer -= dt;
      if (this.jetTimer <= 0) {
        this._endJetJump(true);
      }
    }

    // Super Shrink countdown
    if (this.state.shrinkActive) {
      this.shrinkTimer -= dt;
      if (this.shrinkTimer <= 0) {
        this._endShrink(true);
      }
    }

    // Power Pack active vs Cooldown (pauses cooldown during Jet Jump, per original!)
    if (this.state.powerPackActive) {
      this.powerPackTimer -= dt;
      if (this.powerPackTimer <= 0) {
        this.state.powerPackActive = false;
        this.state.magnetActive = false;
        this.powerPackCooldown = this.powerPackCooldownMax;
        this.audio.playMusic('gameplay', true);
      }
    } else if (!this.state.jetActive && this.powerPackCooldown > 0) {
      this.powerPackCooldown = Math.max(0, this.powerPackCooldown - dt);
    }
  }

  _endJetJump(restoreMusic) {
    this.state.jetActive = false;
    this.jetTimer = 0;
    if (restoreMusic && this.mode === 'playing' && !this.state.powerPackActive) {
      this.audio.playMusic('gameplay', true);
    }
  }

  _endShrink(playGrowSound) {
    this.state.shrinkActive = false;
    this.shrinkTimer = 0;
    if (playGrowSound && this.mode === 'playing') {
      this.audio.playSfx('grow');
    }
  }

  _nextSpawnDelay() {
    const score = Math.max(0, this.score - (this.bonusScoreTotal || 0));
    const isSuper = this.storage.data.speedMode === SPEED_MODES.SUPER_FAST;
    let m = 22 - Math.min(12, Math.floor(score / 1000));
    m = Math.max(10, m);

    let diff;
    if (!isSuper) {
      if (score < 2000) diff = 5;
      else if (score < 3000) diff = 4;
      else if (score < 4000) diff = 3;
      else if (score < 5000) diff = 2;
      else diff = 1;
    } else {
      if (score < 1000) diff = 8;
      else if (score < 2000) diff = 6;
      else if (score < 3000) diff = 5;
      else if (score < 4000) diff = 4;
      else if (score < 5000) diff = 3;
      else if (score < 6000) diff = 2;
      else diff = 1;
    }

    const raw = (Math.floor(Math.random() * m) + diff) / 10;
    // Slight adjustment when Jet Jump is active so clouds stream excitingly
    return Math.max(0.18, this.state.jetActive ? raw * 0.55 : raw);
  }

  _spawnWave() {
    // Exact PlayScene.m:4569 randomPattern (1..8)
    const roll = Math.floor(Math.random() * 8) + 1;
    if (roll >= 4 && this.score >= (this.patternCount + 1) * 1500) {
      this.patternCount++;
      const patternId = roll - 3; // 1..5
      const baseX = 70 + Math.random() * (WORLD_W - 140);
      const coords = getCoinPatternCoords(patternId, baseX);
      for (const pt of coords) {
        this.state.entities.push({
          id: Math.random(),
          kind: 'token',
          x: pt.x,
          y: pt.y,
          w: 28,
          h: 28,
          seed: Math.random() * 6,
        });
      }
      return;
    }

    // CloudPower.m spawn logic (randomNo 0..13)
    const r = Math.floor(Math.random() * 14);
    const x = 28 + Math.random() * (WORLD_W - 56);

    if (r <= 3) {
      this._spawnNormalCloud(x);
    } else if (r <= 10) {
      const rp = Math.floor(Math.random() * 9) + 1;
      const activeAliens = this.state.spaceFactor > 0.65
        ? this.state.entities.filter((e) => e.kind === 'alien' && !e.blownAway).length
        : 99;
      if (this.state.spaceFactor > 0.65 && (rp === 2 || rp === 3) && activeAliens < 2) {
        this._spawnAlienCloud(Math.max(54, Math.min(WORLD_W - 54, x)));
      } else if (rp === 1 && this.score > 3500) {
        this._spawnStormCloud(x);
      } else if (rp === 4 && !this.state.shieldActive && !this.state.jetActive && this.score >= (this.shieldSpawnCount + 1) * 6000) {
        this.shieldSpawnCount++;
        this._spawnPickup('shield', x);
      } else if (rp === 5 && !this.state.shrinkActive && !this.state.jetActive && this.score >= (this.shrinkSpawnCount + 1) * 5000) {
        this.shrinkSpawnCount++;
        this._spawnPickup('shrink', x);
      } else if (rp === 6 && this.windMax > 0 && this.score >= (this.windSpawnCount + 1) * 4000) {
        this.windSpawnCount++;
        this._spawnPickup('wind', x);
      } else if (rp === 7 && this.score >= (this.reserveSpawnCount + 1) * 2000) {
        this.reserveSpawnCount++;
        this._spawnPickup('reserve', x);
      } else if (rp === 8 && !this.state.jetActive && !this.state.shrinkActive && this.score >= (this.jetSpawnCount + 1) * 4000) {
        this.jetSpawnCount++;
        this._spawnPickup('jet', x);
      } else if (rp === 9 && !this.state.powerPackActive && this.score >= (this.powerPackSpawnCount + 1) * 4000) {
        this.powerPackSpawnCount++;
        this._spawnPickup('powerpack', x);
      } else {
        // Fallback to normal cloud
        this._spawnNormalCloud(x, rp >= 4 ? 2 : 1);
      }
    } else if (r === 11) {
      this._spawnPickup('bigToken', x);
    } else {
      this._spawnPickup('token', x);
    }
  }

  _spawnNormalCloud(x, forceTier = null) {
    let sizeTier = forceTier;
    if (!sizeTier) {
      if (this.score < 2000) sizeTier = 1;
      else if (this.score < 5000) sizeTier = 2;
      else sizeTier = Math.random() < 0.5 ? 2 : 3;
    }
    const dims = sizeTier === 1 ? [56, 40] : sizeTier === 2 ? [84, 58] : [118, 82];

    let moveDir = 0;
    if (this.score > 1000) {
      const rm = Math.floor(Math.random() * 10);
      if (rm <= 4) moveDir = 1;
      else if (rm <= 8) moveDir = -1;
    }

    this.state.entities.push({
      id: Math.random(),
      kind: 'cloud',
      sizeTier,
      variant: Math.floor(Math.random() * 7) + 1,
      x,
      y: -60,
      w: dims[0],
      h: dims[1],
      flipX: moveDir > 0,
      moveDir,
      moveTimer: 0,
      seed: Math.random() * 10,
      jumpedOver: false,
      blownAway: false,
    });
  }

  _spawnStormCloud(x) {
    let moveDir = 0;
    if (this.score > 1000) {
      const rm = Math.floor(Math.random() * 10);
      if (rm <= 4) moveDir = 1;
      else if (rm <= 8) moveDir = -1;
    }
    this.state.entities.push({
      id: Math.random(),
      kind: 'storm',
      sizeTier: 2,
      x,
      y: -70,
      w: 98,
      h: 72,
      flipX: false,
      moveDir,
      moveTimer: 0,
      seed: Math.random() * 10,
      hitPlayer: false,
      blownAway: false,
    });
  }

  _spawnPickup(kind, x) {
    const size = kind === 'bigToken' ? 36 : 30;
    this.state.entities.push({
      id: Math.random(),
      kind,
      x,
      y: -36,
      w: size,
      h: size,
      seed: Math.random() * 10,
    });
  }

  _spawnAlienCloud(x) {
    const moveDir = Math.random() < 0.5 ? 1 : -1;
    this.state.entities.push({
      id: Math.random(),
      kind: 'alien',
      sizeTier: 2,
      x,
      y: -76,
      w: 94,
      h: 72,
      flipX: false,
      moveDir,
      moveTimer: 0,
      seed: Math.random() * 10,
      jumpedOver: false,
      blownAway: false,
      laserState: 'idle',
      laserTimer: 0.45 + Math.random() * 0.35,
      laserCharge: 0,
      aimX: x,
      aimAngle: Math.PI / 2,
      shotsFired: 0,
    });
  }

  _spawnAlienLaser(alien) {
    const speed = 365 * SPEED_SCALE;
    const angle = alien.aimAngle ?? Math.PI / 2;
    const vx = Math.cos(angle) * speed;
    const vy = Math.sin(angle) * speed;
    const sx = alien.x + Math.cos(angle) * 28;
    const sy = alien.y + Math.sin(angle) * 28;
    this.state.entities.push({
      id: Math.random(),
      kind: 'laser',
      x: sx,
      y: sy,
      vx,
      vy,
      angle,
      w: 18,
      h: 36,
      seed: Math.random() * 10,
    });
    this._spawnParticles(sx, sy, '#a3e635', 7, 115);
    this.audio.playSfx('laser');
  }

  _applyMagnetHelix(ent, p, dt) {
    if (ent.magnetStrand === undefined) {
      this._magnetStrandCount = (this._magnetStrandCount || 0) + 1;
      ent.magnetStrand = (this._magnetStrandCount % 2) * Math.PI;
    }
    const dy = p.y - ent.y;
    if (dy <= 14) {
      // Right beside or slightly past nose -> zip directly into the plane so zero coins are missed!
      ent.x += (p.x - ent.x) * Math.min(1, dt * 18);
      if (dy < 0 && dy > -65) {
        ent.y += (p.y - ent.y) * Math.min(1, dt * 14);
      }
      ent.magnetDepth = 0;
      return;
    }
    // Compact tapering 3D double-helix funnel (~38px radius aloft, funneling cleanly to 0px at plane nose!)
    const t = Math.min(1, Math.max(0, (dy - 22) / 260));
    const helixRadius = Math.pow(t, 0.78) * 38;
    const phase = dy * 0.032 - this.state.time * 3.2 + ent.magnetStrand;
    const targetX = p.x + Math.sin(phase) * helixRadius;
    ent.x += (targetX - ent.x) * Math.min(1, dt * 11.5);
    ent.magnetDepth = Math.cos(phase) * t;
  }

  _updateEntities(dt, pixelSpeed) {
    const p = this.state.player;
    const planeRadius = (this.state.shrinkActive ? 22 : 34);

    for (let i = this.state.entities.length - 1; i >= 0; i--) {
      const ent = this.state.entities[i];

      if (ent.blownAway) {
        ent.x -= 520 * dt;
        ent.y -= 40 * dt;
        if (ent.x < -120) this.state.entities.splice(i, 1);
        continue;
      }

      // Alien laser projectiles fly along their aimed velocity vector
      if (ent.kind === 'laser') {
        ent.x += ent.vx * dt;
        ent.y += ent.vy * dt;
        if (ent.y > WORLD_H + 60 || ent.y < -80 || ent.x < -60 || ent.x > WORLD_W + 60) {
          this.state.entities.splice(i, 1);
          continue;
        }
        const dist = Math.hypot(p.x - ent.x, p.y - ent.y);
        if (dist < planeRadius * 0.72 + 11) {
          const remove = this._handleCollision(ent);
          if (remove) this.state.entities.splice(i, 1);
          if (this.mode !== 'playing') return;
        }
        continue;
      }

      // Vertical scroll (Alien Clouds & Cloud Bonus Portal descend slightly slower so players can spot & react at 10k+ pts!)
      const speedMult = ent.kind === 'alien' ? 0.78 : ent.kind === 'coinPortal' ? 0.78 : 1.0;
      ent.y += pixelSpeed * speedMult * dt;

      if (ent.kind === 'coinPortal') {
        ent.x = Math.max(52, Math.min(WORLD_W - 52, ent.x + Math.sin(this.state.time * 2.6 + ent.seed) * 18 * dt));
      }

      // Horizontal cloud drift (reverses every 1.0s, matching PlayScene movementCloud = 1.0s)
      if ((ent.kind === 'cloud' || ent.kind === 'storm' || ent.kind === 'alien') && ent.moveDir !== 0) {
        const hSpd = ent.kind === 'alien' ? (ent.laserState === 'charge' ? 32 : 88) : 105;
        ent.x += ent.moveDir * hSpd * dt;
        ent.moveTimer += dt;
        if (ent.moveTimer >= 1.0 || ent.x < 34 || ent.x > WORLD_W - 34) {
          ent.moveTimer = 0;
          ent.moveDir *= -1;
          ent.flipX = ent.moveDir > 0;
        }
      }

      // Falling Alien Cloud targeting telegraph -> fires dodgeable plasma laser beam!
      if (ent.kind === 'alien' && !ent.jumpedOver && ent.y > 22 && ent.y < p.y - 105 && ent.shotsFired < 2) {
        ent.laserTimer -= dt;
        if (ent.laserState === 'idle' && ent.laserTimer <= 0) {
          ent.laserState = 'charge';
          ent.laserTimer = 0.62;
          ent.laserCharge = 0;
          // Lock fair downward trajectory toward player's current lane (clamped to +-26° cone)
          const dx = p.x - ent.x;
          const dy = Math.max(120, p.y - ent.y);
          const rawAngle = Math.atan2(dy, dx);
          ent.aimAngle = Math.max(Math.PI / 2 - 0.45, Math.min(Math.PI / 2 + 0.45, rawAngle));
        } else if (ent.laserState === 'charge') {
          ent.laserCharge = Math.min(1, 1 - ent.laserTimer / 0.62);
          if (ent.laserTimer <= 0) {
            this._spawnAlienLaser(ent);
            ent.shotsFired++;
            ent.laserState = 'cooldown';
            ent.laserCharge = 0;
            ent.laserTimer = 1.35;
          }
        } else if (ent.laserState === 'cooldown' && ent.laserTimer <= 0) {
          ent.laserState = 'idle';
          ent.laserTimer = 0.25;
        }
      } else if (ent.kind === 'alien') {
        ent.laserState = 'idle';
        ent.laserCharge = 0;
      }

      // Coin Magnet pulls yellow tokens along a compact rotating double-helix funnel toward the plane!
      if (this.state.magnetActive && (ent.kind === 'token' || ent.kind === 'bigToken') && ent.y > -20) {
        this._applyMagnetHelix(ent, p, dt);
        if (Math.random() < 0.25) {
          this._spawnParticles(ent.x, ent.y, '#fde047', 1, 30);
        }
      } else if (ent.magnetDepth) {
        ent.magnetDepth = 0;
      }

      // Storm Cloud 3-phase synchronized lightning cycle (idle -> charge telegraph -> 360° strike!)
      if (ent.kind === 'storm') {
        const cycle = (this.state.time + ent.seed * 0.37) % 2.2;
        if (cycle < 1.05) {
          ent.zapState = 'idle';
          ent.zapProgress = cycle / 1.05;
        } else if (cycle < 1.48) {
          ent.zapState = 'charge';
          ent.zapProgress = (cycle - 1.05) / 0.43;
        } else {
          ent.zapState = 'strike';
          ent.zapProgress = (cycle - 1.48) / 0.72;
        }
      }

      // Despawn off bottom
      if (ent.y > WORLD_H + 90) {
        this.state.entities.splice(i, 1);
        continue;
      }

      // Collision Check:
      // - During an active 360° storm lightning strike, lightning bolts deal damage on ALL 360° sides!
      // - Otherwise check while entity center is at or above plane center (matching PlayScene.m).
      const isStorm360Strike = ent.kind === 'storm' && ent.zapState === 'strike';
      if (isStorm360Strike || ent.kind === 'coinPortal' || ent.y <= p.y + 18) {
        const entRadius = isStorm360Strike
          ? ent.w * 0.72
          : ent.kind === 'coinPortal'
          ? 34
          : ent.w * (ent.kind === 'reserve' ? 0.45 : 0.4);
        const effPlaneR = isStorm360Strike ? planeRadius * 0.72 : planeRadius;
        const dist = Math.hypot(p.x - ent.x, p.y - ent.y);
        if (dist < effPlaneR + entRadius) {
          const remove = this._handleCollision(ent);
          if (this.state.bonusActive || this.mode !== 'playing') return;
          if (remove) {
            this.state.entities.splice(i, 1);
          }
        }
      }
    }
  }

  _pickJumpReaction() {
    let pick = Math.floor(Math.random() * 6);
    if (pick === this._lastJumpReaction) {
      pick = (pick + 1 + Math.floor(Math.random() * 5)) % 6;
    }
    this._lastJumpReaction = pick;
    return pick;
  }

  _handleCollision(ent) {
    const p = this.state.player;

    if (ent.kind === 'cloud') {
      // Jumping or Jet Jump -> fly safely OVER cloud and score!
      if (p.isJumping || this.state.jetActive) {
        if (!ent.jumpedOver) {
          ent.jumpedOver = true;
          ent.jumpReaction = this._pickJumpReaction();
          ent.jumpedTime = this.state.time;
          const pts = ent.sizeTier === 1 ? 75 : ent.sizeTier === 2 ? 150 : 300;
          this.score += pts;
          this.singleJumpClouds++;
          this.cloudMultiplier++;
          this.highestCloudsJumped++;
          this._addPopup(ent.x, ent.y - 16, `+${pts}`, '#fde047', 21);
          this._spawnParticles(ent.x, ent.y, '#ffffff', 6, 70);
          if (this.highestCloudsJumped >= 25) this._checkAchievement('jump25Round');
          if (this.highestCloudsJumped >= 50) this._checkAchievement('jump50Round');
          if (this.highestCloudsJumped >= 75) this._checkAchievement('jump75Round');
          this._checkScoreAchievements();
        }
        return false;
      }

      // Power Pack -> SMASH cloud for +300!
      if (this.state.powerPackActive) {
        this.score += 300;
        this.roundStats.powerPackHits++;
        this.audio.playSfx('smash');
        this.state.screenShake = 0.25;
        this._spawnShockwave(ent.x, ent.y, '#4ade80', 14, 72);
        this._spawnParticles(ent.x, ent.y, '#ffffff', 16, 150);
        this._spawnParticles(ent.x, ent.y, '#4ade80', 8, 120);
        this._addPopup(ent.x, ent.y, '+300', '#4ade80', 23);
        if (this.roundStats.powerPackHits >= 5) this._checkAchievement('powerPack5');
        if (this.roundStats.powerPackHits >= 10) this._checkAchievement('powerPack10');
        if (this.roundStats.powerPackHits >= 20) this._checkAchievement('powerPack20');
        this._checkScoreAchievements();
        return true;
      }

      // Shield -> absorbs 1 normal cloud hit!
      if (this.state.shieldActive) {
        this.state.shieldActive = false;
        p.blinkTimer = 0.35;
        this.state.screenShake = 0.5;
        this.audio.playSfx('shieldBreak');
        this._spawnShockwave(p.x, p.y, '#38bdf8', 22, 90);
        this._spawnParticles(ent.x, ent.y, '#38bdf8', 18, 160);
        this._addPopup(p.x, p.y - 42, 'SHIELD SAVED!', '#38bdf8', 17);
        return true;
      }

      // Unprotected Crash! -> Iconic SwishFish Cloud Zoom Game Over!
      this._triggerCloudCrash(ent);
      return true;
    }

    if (ent.kind === 'storm') {
      // Jumping or Jet Jump passes safely over storm cloud
      if (p.isJumping || this.state.jetActive) return false;

      // SECRET COMBO: Power Pack + Storm Cloud -> +2.0s & COIN MAGNET!!
      if (this.state.powerPackActive) {
        this.powerPackTimer += 2.0;
        this.state.magnetActive = true;
        this.audio.playSfx('magnet');
        this.state.screenShake = 0.4;
        this._spawnShockwave(ent.x, ent.y, '#fde047', 18, 110);
        this._spawnParticles(ent.x, ent.y, '#facc15', 22, 180);
        this._addPopup(ent.x, ent.y, 'COIN MAGNET +2s!', '#fde047', 19);
        this._checkAchievement('magnetCombo');
        return true;
      }

      // Normal flight hit by Storm / Blizzard Cloud -> resets cloud multiplier to 0 & strips Shield!
      if (!ent.hitPlayer) {
        ent.hitPlayer = true;
        this.cloudMultiplier = 0;
        if (this.state.shieldActive) this.state.shieldActive = false;
        p.blinkTimer = 0.4;
        this.state.flashAlpha = 0.9;
        this.state.screenShake = 0.85;
        if (this.state.isChristmas) {
          this.audio.playSfx('blizzard');
          this._spawnShockwave(p.x, p.y, '#7dd3fc', 92);
          this._spawnParticles(p.x, p.y, '#ffffff', 20, 185);
          this._spawnParticles((p.x + ent.x) * 0.5, (p.y + ent.y) * 0.5, '#38bdf8', 16, 155);
          this._addPopup(p.x, p.y - 40, 'FROSTED! x0', '#bae6fd', 20);
        } else {
          this.audio.playSfx('thunder');
          this._spawnShockwave(p.x, p.y, '#fde047', 86);
          this._spawnParticles(p.x, p.y, '#fde047', 18, 175);
          this._spawnParticles((p.x + ent.x) * 0.5, (p.y + ent.y) * 0.5, '#7dd3fc', 12, 140);
          this._addPopup(p.x, p.y - 40, 'ZAPPED! x0', '#fde047', 20);
        }
        this.roundStats.lightningHits++;
        if (this.roundStats.lightningHits >= 5) this._checkAchievement('lightning5');
        this._emitHud();
      }
      return false;
    }

    if (ent.kind === 'alien') {
      // Jumping or Jet Jump vaults safely over the Alien Cloud for bonus points!
      if (p.isJumping || this.state.jetActive) {
        if (!ent.jumpedOver) {
          ent.jumpedOver = true;
          this.score += 350;
          this.singleJumpClouds++;
          this.cloudMultiplier++;
          this.highestCloudsJumped++;
          this._addPopup(ent.x, ent.y - 16, '+350', '#a3e635', 22);
          this._spawnParticles(ent.x, ent.y, '#a3e635', 8, 95);
          this._checkScoreAchievements();
        }
        return false;
      }

      // Power Pack -> SMASH Alien Cloud for +400!
      if (this.state.powerPackActive) {
        this.score += 400;
        this.roundStats.powerPackHits++;
        this.audio.playSfx('smash');
        this.state.screenShake = 0.3;
        this._spawnShockwave(ent.x, ent.y, '#a3e635', 84);
        this._spawnParticles(ent.x, ent.y, '#a3e635', 18, 165);
        this._spawnParticles(ent.x, ent.y, '#fde047', 10, 140);
        this._addPopup(ent.x, ent.y, '+400', '#a3e635', 23);
        this._checkScoreAchievements();
        return true;
      }

      // Shield absorbs an Alien Cloud hit!
      if (this.state.shieldActive) {
        this.state.shieldActive = false;
        p.blinkTimer = 0.35;
        this.state.screenShake = 0.5;
        this.audio.playSfx('shieldBreak');
        this._spawnShockwave(p.x, p.y, '#38bdf8', 90);
        this._spawnParticles(ent.x, ent.y, '#38bdf8', 18, 160);
        this._addPopup(p.x, p.y - 42, 'SHIELD SAVED!', '#38bdf8', 17);
        return true;
      }

      // Unprotected crash -> Game Over!
      this._triggerCloudCrash(ent);
      return true;
    }

    if (ent.kind === 'laser') {
      // Jumping or Jet Jump cleanly dodges above the laser bolt!
      if (p.isJumping || this.state.jetActive) return false;

      // Power Pack vaporizes lasers cleanly!
      if (this.state.powerPackActive) {
        this.score += 50;
        this._spawnParticles(ent.x, ent.y, '#a3e635', 10, 130);
        this._addPopup(ent.x, ent.y - 10, '+50', '#a3e635', 17);
        return true;
      }

      // Shield blocks the laser bolt!
      if (this.state.shieldActive) {
        this.state.shieldActive = false;
        p.blinkTimer = 0.35;
        this.state.screenShake = 0.45;
        this.audio.playSfx('shieldBreak');
        this._spawnShockwave(p.x, p.y, '#38bdf8', 78);
        this._spawnParticles(ent.x, ent.y, '#38bdf8', 14, 150);
        this._addPopup(p.x, p.y - 40, 'SHIELD BLOCKED!', '#38bdf8', 17);
        return true;
      }

      // Unprotected Laser Hit -> zaps fuel & resets multiplier!
      this.cloudMultiplier = 0;
      p.blinkTimer = 0.45;
      this.state.flashAlpha = 0.72;
      this.state.screenShake = 0.75;
      this.audio.playSfx('laserHit');
      this._spawnShockwave(p.x, p.y, '#a3e635', 74);
      this._spawnParticles(p.x, p.y, '#a3e635', 16, 165);
      this._addPopup(p.x, p.y - 40, 'LASER HIT!', '#a3e635', 20);
      if (this.fuel > 0) {
        this.fuel = Math.max(0, this.fuel - 1.5);
        if (this.fuel <= 0 && !this.reserveActive) {
          this._triggerOutOfFuel('laser');
        }
      } else if (this.reserveActive) {
        this.reservePercent = Math.max(0, this.reservePercent - 28);
        if (this.reservePercent <= 0) {
          this.reserveActive = false;
          this._triggerOutOfFuel('laser');
        }
      }
      this._emitHud();
      return true;
    }

    // Cloud Bonus Portal — collectible at any altitude so you never miss it mid-jump!
    if (ent.kind === 'coinPortal') {
      this._enterBonusWorld();
      return true;
    }

    // Tokens (only collectible when NOT regular-jumping, or during Jet/PowerPack!)
    if (ent.kind === 'token' || ent.kind === 'bigToken') {
      if (p.isJumping && !this.state.jetActive && !this.state.powerPackActive) return false;

      const isBig = ent.kind === 'bigToken';
      const mult = this.activeUtils.doubleTokens ? 2 : 1;
      const tokenGain = (isBig ? 2 : 1) * mult;
      const ptsGain = (isBig ? 20 : 10) * mult;
      const fuelGain = isBig ? 4 : 2;

      this.runTokens += tokenGain;
      this.score += ptsGain;
      this.fuel = Math.min(this.maxFuel, this.fuel + fuelGain);
      this.audio.playSfx(isBig ? 'bigToken' : 'token');
      this._spawnParticles(ent.x, ent.y, '#fde047', isBig ? 14 : 8, 110);
      if (this.state.isChristmas) {
        this._spawnParticles(ent.x, ent.y, '#e0f2fe', isBig ? 10 : 6, 92);
      }
      this._addPopup(ent.x, ent.y - 12, `+${ptsGain}`, '#fde047', isBig ? 22 : 18);

      // Lifetime token achievements checked live
      const lifeTotal = this.storage.data.lifetimeTokens + this.runTokens;
      if (lifeTotal >= 100) this._checkAchievement('lifeTokens100');
      if (lifeTotal >= 500) this._checkAchievement('lifeTokens500');
      if (lifeTotal >= 2000) this._checkAchievement('lifeTokens2000');
      if (lifeTotal >= 5000) this._checkAchievement('lifeTokens5000');
      if (lifeTotal >= 10000) this._checkAchievement('lifeTokens10000');
      if (lifeTotal >= 15000) this._checkAchievement('lifeTokens15000');
      this._checkScoreAchievements();
      return true;
    }

    if (ent.kind === 'reserve') {
      if (p.isJumping && !this.state.jetActive && !this.state.powerPackActive) return false;
      this.reserveActive = true;
      this.reservePercent = 100;
      this.reserveDrainAccum = 0;
      this.score += 50;
      this.audio.playSfx('reserve');
      this._spawnParticles(ent.x, ent.y, '#ef4444', 14, 120);
      this._addPopup(ent.x, ent.y - 14, 'RESERVE +50', '#fca5a5', 18);
      return true;
    }

    if (ent.kind === 'shield') {
      if (p.isJumping || this.state.shieldActive) return false;
      this.state.shieldActive = true;
      this.audio.playSfx('shield');
      this._spawnParticles(p.x, p.y, '#38bdf8', 16, 130);
      this._addPopup(p.x, p.y - 40, 'SHIELD ON!', '#7dd3fc', 19);
      this.roundStats.shieldUses++;
      this.roundStats.usedShield = true;
      if (this.roundStats.shieldUses >= 3) this._checkAchievement('shield3');
      this._checkAllPowerUpsAchievement();
      return true;
    }

    if (ent.kind === 'shrink') {
      if (p.isJumping || this.state.shrinkActive || this.state.jetActive || this.state.powerPackActive) return false;
      this.state.shrinkActive = true;
      this.shrinkTimer = this.storage.getUpgradeValue('smallPlane') || 5;
      this.score += 100;
      this.audio.playSfx('shrink');
      this._spawnParticles(p.x, p.y, '#38bdf8', 14, 120);
      this._addPopup(p.x, p.y - 36, 'SHRINK +100', '#7dd3fc', 19);
      this.roundStats.shrinkUses++;
      this.roundStats.usedShrink = true;
      if (this.roundStats.shrinkUses >= 5) this._checkAchievement('shrink5');
      this._checkAllPowerUpsAchievement();
      return true;
    }

    if (ent.kind === 'wind') {
      if (p.isJumping) return false;
      this.windBullets = Math.min(this.windMax, this.windBullets + 1);
      this.score += 100;
      this.audio.playSfx('windPickup');
      this._spawnParticles(ent.x, ent.y, '#fb923c', 12, 110);
      this._addPopup(ent.x, ent.y - 14, 'WIND +100', '#fdba74', 18);
      return true;
    }

    if (ent.kind === 'jet') {
      if (p.isJumping || this.state.shrinkActive || this.state.powerPackActive || this.state.jetActive) return false;
      this.state.jetActive = true;
      this.jetTimer = this.storage.getUpgradeValue('jetJump') || 2;
      this.audio.playSfx('jetStart');
      this.audio.playMusic('jet', true);
      this._spawnParticles(p.x, p.y + 20, '#f97316', 20, 170);
      this._addPopup(p.x, p.y - 44, 'JET JUMP!', '#fde047', 22);
      this.roundStats.jetUses++;
      this.roundStats.usedJet = true;
      if (this.roundStats.jetUses >= 5) this._checkAchievement('jet5');
      this._checkAllPowerUpsAchievement();
      return true;
    }

    if (ent.kind === 'powerpack') {
      if (p.isJumping || this.state.shrinkActive || this.state.powerPackActive) return false;
      this.powerPackCooldown = 0;
      this.audio.playSfx('windPickup');
      this._spawnParticles(ent.x, ent.y, '#4ade80', 16, 130);
      this._addPopup(p.x, p.y - 40, 'POWER READY!', '#4ade80', 19);
      this._emitHud();
      return true;
    }

    return false;
  }

  _triggerCloudCrash(cloudEnt) {
    this.mode = 'dying';
    this.deathReason = 'cloud';
    this.deathCause = cloudEnt?.kind === 'alien' ? 'alien' : 'cloud';
    this.deathTimer = 1.35;
    this.state.crashingCloud = { ...cloudEnt, zoomScale: 1 };
    this.state.screenShake = 1.0;
    this.audio.stopMusic(true);
    this.audio.playSfx('crash');
    this._spawnParticles(this.state.player.x, this.state.player.y, cloudEnt?.kind === 'alien' ? '#a3e635' : '#ffffff', 24, 200);
  }

  _triggerOutOfFuel(cause = 'fuel') {
    if (this.mode === 'dying' || this.mode === 'gameover') return;
    this.mode = 'dying';
    this.deathReason = 'fuel';
    this.deathCause = cause;
    this.deathTimer = 1.85;
    this.audio.stopMusic(true);
    this.audio.playSfx('outOfFuel');
    this._addPopup(
      this.state.player.x,
      this.state.player.y - 40,
      cause === 'laser' ? 'ZAPPED OUT!' : 'OUT OF FUEL!',
      cause === 'laser' ? '#a3e635' : '#f87171',
      22
    );
  }

  _updateDying(dt) {
    this.deathTimer -= dt;
    if (this.deathReason === 'cloud' && this.state.crashingCloud) {
      // Iconic SwishFish zooming cloud right into the camera!
      this.state.crashingCloud.zoomScale += dt * 11;
      this.state.crashingCloud.x += (WORLD_W / 2 - this.state.crashingCloud.x) * dt * 3;
      this.state.crashingCloud.y += (WORLD_H / 2 - this.state.crashingCloud.y) * dt * 3;
      if (this.deathTimer < 0.45) {
        this.state.flashAlpha = Math.min(0.95, this.state.flashAlpha + dt * 2.5);
      }
    } else if (this.deathReason === 'fuel') {
      // Spiral down into the ocean & splash!
      this.state.player.scale = Math.max(0, this.state.player.scale - dt * 0.56);
      this.state.player.tiltAngle += dt * 6.5;
      this.state.waterOffset += 18 * dt;
      if (this.deathTimer < 0.35 && this.deathTimer + dt >= 0.35) {
        this._spawnParticles(this.state.player.x, this.state.player.y, this.state.spaceFactor >= 0.45 ? '#38bdf8' : '#e0f2fe', 24, 140);
      }
    }

    if (this.deathTimer <= 0) {
      this._finalizeGameOver();
    }
  }

  _finalizeGameOver() {
    this.mode = 'gameover';
    const d = this.storage.data;
    const isNewBestScore = this.score > d.bestScore;
    const isNewBestClouds = this.highestCloudsJumped > d.bestClouds;
    const highScoreBonusTokens = this.score > 10000 ? 200 : 0;
    const totalRunTokens = this.runTokens + highScoreBonusTokens;

    if (isNewBestScore) d.bestScore = this.score;
    if (isNewBestClouds) d.bestClouds = this.highestCloudsJumped;
    d.tokens += totalRunTokens;
    d.lifetimeTokens += totalRunTokens;
    const flightSec = Math.round(this.runFlightSec || 0);
    d.flightTimeSec = Math.round((d.flightTimeSec || 0) + flightSec);
    this.storage.recordDailyActivity?.({ flightSec });
    this.storage.save();

    // Check single-round token achievements
    if (totalRunTokens >= 75) this._checkAchievement('roundTokens75');
    if (totalRunTokens >= 150) this._checkAchievement('roundTokens150');
    if (totalRunTokens >= 300) this._checkAchievement('roundTokens300');

    const isCurrentlyInSpace = this.state.ufoReverseWorld
      ? !this.state.planetArrived
      : Boolean(this.state.spaceEntered || this.state.spaceFactor >= 0.45);

    this.cb.onGameOver?.({
      reason: this.deathReason,
      cause: this.deathCause || this.deathReason,
      inSpace: isCurrentlyInSpace,
      score: this.score,
      clouds: this.highestCloudsJumped,
      tokens: totalRunTokens,
      bonusTokens: highScoreBonusTokens,
      flightSec: Math.round(this.runFlightSec || 0),
      bestScore: d.bestScore,
      bestClouds: d.bestClouds,
      totalTokens: d.tokens,
      isNewBestScore,
      isNewBestClouds,
      character: this.state.characterId,
      speedMode: d.speedMode,
      controlMode: d.controlMode,
    });
  }

  _checkScoreAchievements() {
    if (!this.hasJumpedAtAll && this.score >= 2500) this._checkAchievement('noJump2500');
    if (this.score >= 5000) this._checkAchievement('score5k');
    if (this.score >= 10000) this._checkAchievement('score10k');
    if (this.score >= 20000) this._checkAchievement('score20k');
    if (this.score >= 35000) this._checkAchievement('score35k');
  }

  _checkAllPowerUpsAchievement() {
    const r = this.roundStats;
    if (r.usedWind && r.usedPowerPack && r.usedJet && r.usedShrink && r.usedShield) {
      this._checkAchievement('allPowerUps');
    }
  }

  _checkAchievement(id) {
    if (this.storage.unlockAchievement(id)) {
      this.audio.playSfx('trophy');
      this.cb.onAchievement?.(id);
    }
  }

  _spawnParticles(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.75);
      const life = 0.35 + Math.random() * 0.4;
      this.state.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        color,
        size: 3 + Math.random() * 4.5,
        life,
        maxLife: life,
      });
    }
  }

  _updateParticles(dt) {
    for (let i = this.state.particles.length - 1; i >= 0; i--) {
      const pt = this.state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) this.state.particles.splice(i, 1);
    }
  }

  _addPopup(x, y, text, color = '#fde047', size = 20) {
    this.state.popups.push({
      x: Math.max(48, Math.min(WORLD_W - 48, x)),
      y,
      text,
      color,
      size,
      life: 0.95,
      maxLife: 0.95,
    });
  }

  _updatePopups(dt) {
    for (let i = this.state.popups.length - 1; i >= 0; i--) {
      const pop = this.state.popups[i];
      pop.y -= 72 * dt;
      pop.life -= dt;
      if (pop.life <= 0) this.state.popups.splice(i, 1);
    }
  }

  _spawnShockwave(x, y, color = '#ffffff', maxR = 64) {
    this.state.shockwaves.push({ x, y, color, r: 10, maxR, life: 0.36, maxLife: 0.36 });
  }

  _updateTrailsAndShockwaves(dt) {
    const p = this.state.player;
    const activeFlight = this.mode === 'playing' || this.mode === 'tutorial' || this.mode === 'menu';
    if (activeFlight && !p.hidden) {
      const speedMult = this.state.jetActive ? 2.8 : this.state.bonusActive ? 1.75 : 1;
      // Record wingtip / craft trail point
      const isSleigh = this.state.characterId === 'Sleigh';
      const isDragon = this.state.characterId === 'Dragon';
      const trailColor = this.state.bonusActive
        ? `hsla(${Math.floor((this.state.time * 360) % 360)}, 96%, 64%, 0.88)`
        : this.state.magnetActive
        ? 'rgba(250, 204, 21, 0.7)'
        : this.state.powerPackActive
        ? 'rgba(74, 222, 128, 0.7)'
        : this.state.jetActive
        ? 'rgba(251, 146, 60, 0.78)'
        : isDragon
        ? p.isJumping
          ? 'rgba(253, 224, 71, 0.86)'
          : 'rgba(251, 146, 60, 0.65)'
        : this.state.isChristmas
        ? p.isJumping
          ? 'rgba(254, 240, 138, 0.82)'
          : 'rgba(253, 224, 71, 0.56)'
        : this.state.isRetro
        ? p.isJumping
          ? 'rgba(125, 211, 252, 0.84)'
          : 'rgba(255, 255, 255, 0.55)'
        : p.isJumping
        ? 'rgba(224, 242, 254, 0.65)'
        : 'rgba(255, 255, 255, 0.32)';
      this.state.trails.push({
        x: p.x,
        y: p.y + (isSleigh ? 34 : isDragon ? 32 : this.state.characterId === 'Balloon' ? 32 : 20) * p.scale,
        spread: (isSleigh ? 15 : isDragon ? 22 : this.state.characterId === 'Plane' || this.state.characterId === 'Pinkie' ? 32 : 18) * p.scale,
        color: trailColor,
        life: this.state.bonusActive ? 0.44 : this.state.isChristmas || isDragon ? 0.42 : 0.34,
        maxLife: this.state.bonusActive ? 0.44 : this.state.isChristmas || isDragon ? 0.42 : 0.34,
        vy: 150 * speedMult,
      });
    }
    for (let i = this.state.trails.length - 1; i >= 0; i--) {
      const tr = this.state.trails[i];
      tr.y += tr.vy * dt;
      tr.life -= dt;
      if (tr.life <= 0) this.state.trails.splice(i, 1);
    }
    for (let i = this.state.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.state.shockwaves[i];
      sw.life -= dt;
      const prog = 1 - Math.max(0, sw.life) / sw.maxLife;
      sw.r = 10 + (sw.maxR - 10) * prog;
      if (sw.life <= 0) this.state.shockwaves.splice(i, 1);
    }
  }

  _emitHud() {
    this.cb.onHudUpdate?.({
      score: this.score,
      cloudMultiplier: this.cloudMultiplier,
      fuel: this.fuel,
      maxFuel: this.maxFuel,
      reserveActive: this.reserveActive,
      reservePercent: this.reservePercent,
      runTokens: this.runTokens,
      windBullets: this.windBullets,
      windMax: this.windMax,
      powerPackCooldown: this.powerPackCooldown,
      powerPackCooldownMax: this.powerPackCooldownMax,
      powerPackActive: this.state.powerPackActive,
      powerPackTimer: this.powerPackTimer,
      magnetActive: this.state.magnetActive,
      jetActive: this.state.jetActive,
      jetTimer: this.jetTimer,
      shrinkActive: this.state.shrinkActive,
      shrinkTimer: this.shrinkTimer,
      shieldActive: this.state.shieldActive,
      isJumping: this.state.player.isJumping,
      jumpTimer: Math.max(0, this.state.player.jumpTimer),
      jumpDuration: this.state.player.jumpDuration || 2.0,
      activeUtils: this.activeUtils,
    });
  }
}
