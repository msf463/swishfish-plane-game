// SwishFish: The Plane Game — Entrypoint

import { GameStorage } from './storage.js';
import { AudioManager } from './audio.js';
import { GameRenderer } from './renderer.js';
import { GameEngine } from './engine.js';
import { LeaderboardClient } from './leaderboard.js';
import { UIController } from './ui.js';

function boot() {
  const root = document.getElementById('app');
  const canvas = document.getElementById('gameCanvas');
  if (!root || !canvas) return;

  const storage = new GameStorage();
  const audio = new AudioManager(storage, { allowClassic: true });
  const renderer = new GameRenderer(canvas);
  const leaderboard = new LeaderboardClient(storage);

  let ui = null;
  const engine = new GameEngine(storage, audio, renderer, {
    onHudUpdate: (h) => ui?.onHudUpdate(h),
    onGameOver: (res) => ui?.onGameOver(res),
    onAchievement: (id) => ui?.onAchievement(id),
    onTutorialStep: (step, t) => ui?.onTutorialStep(step, t),
    onPauseChange: (paused) => ui?.onPauseChange(paused),
    onCountdown: (n) => ui?.onCountdown(n),
    onTiltUpdate: (val) => ui?.onTiltUpdate(val),
  });

  ui = new UIController(root, storage, audio, engine, leaderboard, { showClassicAudioOption: true });
  engine.startLoop();

  window.addEventListener('resize', () => renderer.resize());
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
