// SwishFish: The Plane Game — Entrypoint

import { GameStorage } from './storage.js?v=11';
import { AudioManager } from './audio.js?v=7';
import { GameRenderer } from './renderer.js?v=17';
import { GameEngine } from './engine.js?v=19';
import { LeaderboardClient } from './leaderboard.js';
import { CloudAccountClient } from './cloud.js?v=2';
import { UIController } from './ui.js?v=24';

function boot() {
  const isStandalone =
    window.navigator.standalone === true ||
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.matchMedia?.('(display-mode: fullscreen)').matches;
  if (isStandalone) {
    document.documentElement.classList.add('sf-standalone');
  }
  const iosStrip = document.querySelector('.sf-ios-status-strip');
  if (iosStrip) {
    iosStrip.style.top = '4px';
    requestAnimationFrame(() => {
      iosStrip.style.top = '0px';
    });
  }

  const root = document.getElementById('app');
  const canvas = document.getElementById('gameCanvas');
  if (!root || !canvas) return;

  const storage = new GameStorage();
  const audio = new AudioManager(storage, { allowClassic: true });
  const renderer = new GameRenderer(canvas);
  const leaderboard = new LeaderboardClient(storage);
  const cloud = new CloudAccountClient(storage);

  // Auto-save wallet, upgrades, fleet, and progress to cloud whenever local state changes
  storage.onSave = () => cloud.scheduleSync();

  // Track active foreground play time (paused whenever minimized/hidden so background tabs never count)
  let activeSessionStart = document.hidden ? 0 : Date.now();
  const commitPlayTime = (triggerCloud = false) => {
    if (!activeSessionStart) return;
    const now = Date.now();
    const deltaSec = Math.floor((now - activeSessionStart) / 1000);
    if (deltaSec > 0) {
      const clamped = Math.min(deltaSec, 300);
      storage.data.playTimeSec = (storage.data.playTimeSec || 0) + clamped;
      storage.recordDailyActivity({ playSec: clamped });
      activeSessionStart = now;
      storage.save(triggerCloud);
    }
  };

  let ui = null;
  const engine = new GameEngine(storage, audio, renderer, {
    onHudUpdate: (h) => ui?.onHudUpdate(h),
    onGameOver: (res) => {
      commitPlayTime(false);
      ui?.onGameOver(res);
    },
    onAchievement: (id) => ui?.onAchievement(id),
    onTutorialStep: (step, t) => ui?.onTutorialStep(step, t),
    onPauseChange: (paused) => ui?.onPauseChange(paused),
    onCountdown: (n) => ui?.onCountdown(n),
    onTiltUpdate: (val) => ui?.onTiltUpdate(val),
  });

  ui = new UIController(root, storage, audio, engine, leaderboard, cloud, { showClassicAudioOption: true });
  engine.startLoop();

  // Silently restore login & sync wallet/upgrades when returning to swishfish.com
  cloud.onChange = () => {
    engine.syncCharacterFromStorage();
    ui?.onCloudAccountChange();
  };
  cloud.initAutoLogin();

  // Register Offline PWA Service Worker so SwishFish launches & plays 100% offline (including Airplane Mode)
  let swReg = null;
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker
      .register('./sw.js', { scope: './' })
      .then((reg) => {
        swReg = reg;
      })
      .catch(() => {});
  }

  // Periodic 30s heartbeat while visible so playTimeSec stays accurate even without Game Over
  setInterval(() => {
    if (!document.hidden && activeSessionStart) {
      commitPlayTime(false);
    }
  }, 30000);

  // Flush cloud save, silence all audio, and auto-pause flight when minimized / switching apps
  const flushCloud = () => {
    if (cloud.isAutoSaveActive() || cloud.isSignedIn()) cloud.pushProfileNow(true);
  };
  const onEnterBackground = () => {
    commitPlayTime(false);
    activeSessionStart = 0;
    audio.suspendForBackground();
    if (engine.mode === 'playing') engine.pauseGame();
    flushCloud();
  };
  const onReturnForeground = () => {
    if (!document.hidden) {
      if (!activeSessionStart) activeSessionStart = Date.now();
      audio.resumeFromBackground();
      swReg?.update?.().catch(() => {});
    }
  };
  const onBackOnline = () => {
    // Re-sync offline wallet, upgrades, trophies, and best score as soon as connection returns!
    if (cloud.isAutoSaveActive() || cloud.isSignedIn()) {
      cloud.pushProfileNow(false).catch(() => {});
    }
    const d = storage.data;
    if (leaderboard.isConfigured() && d.callsign && d.callsign.length >= 2 && d.bestScore > 0) {
      leaderboard
        .submitScore({
          score: d.bestScore,
          clouds: d.bestClouds,
          character: d.selectedCharacter,
          speedMode: d.speedMode,
          controlMode: d.controlMode,
        })
        .catch(() => {});
    }
    swReg?.update?.().catch(() => {});
  };

  window.addEventListener('online', onBackOnline);
  window.addEventListener('pagehide', onEnterBackground);
  window.addEventListener('blur', onEnterBackground);
  window.addEventListener('focus', onReturnForeground);
  window.addEventListener('pageshow', onReturnForeground);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || document.visibilityState !== 'visible') {
      onEnterBackground();
    } else {
      onReturnForeground();
    }
  });

  window.addEventListener('resize', () => renderer.resize());
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
