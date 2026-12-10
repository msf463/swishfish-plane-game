// SwishFish: The Plane Game — LocalStorage Persistence Layer

import { POWERUP_UPGRADES, SPEED_MODES, CONTROL_MODES } from './constants.js';

const STORAGE_KEY = 'swishfish_plane_game_v4';

function generatePlayerId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'sf_' + Math.random().toString(36).slice(2) + '_' + Date.now().toString(36);
}

export function createDefaultState() {
  return {
    playerId: generatePlayerId(),
    callsign: '',
    tokens: 0,
    lifetimeTokens: 0,
    bestScore: 0,
    bestClouds: 0,
    gamesPlayed: 0,
    purchasesCount: 0,
    tutorialCompleted: false,

    // Hangar settings
    speedMode: SPEED_MODES.FAST,
    controlMode: CONTROL_MODES.MANUAL,
    tiltSensitivity: 1.0, // 0.7 (Low) | 1.0 (Normal) | 1.45 (High)
    autoUnlocked: false,
    playedManual: false,
    playedAuto: false,
    musicEnabled: true,
    sfxEnabled: true,
    audioMode: 'classic', // 'classic' (original audio files) or 'synth' (Web Audio)

    // Selected & owned characters
    selectedCharacter: 'Plane',
    ownedCharacters: {
      Plane: true,
      Balloon: false,
      Unidentified: false,
      Pinkie: false,
    },

    // Power-up upgrade levels (0..5)
    upgrades: {
      jetJump: 0,
      smallPlane: 0,
      windControl: 0,
      powerPack: 0,
      coolDown: 0,
    },

    // Single-use utility inventory counts
    utilities: {
      largerTank: 0,
      longerJump: 0,
      doubleTokens: 0,
    },

    // Claimed bonus offers
    claimedOffers: {},

    // Unlocked achievements { [id]: timestamp }
    achievements: {},
  };
}

export class GameStorage {
  constructor() {
    this.data = this.load();
    if (!this.data.playerId) {
      this.data.playerId = generatePlayerId();
      this.save();
    }
  }

  load() {
    const def = createDefaultState();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw);
      return {
        ...def,
        ...parsed,
        playerId: parsed.playerId || def.playerId,
        ownedCharacters: { ...def.ownedCharacters, ...(parsed.ownedCharacters || {}) },
        upgrades: { ...def.upgrades, ...(parsed.upgrades || {}) },
        utilities: { ...def.utilities, ...(parsed.utilities || {}) },
        claimedOffers: { ...(parsed.claimedOffers || {}) },
        achievements: { ...(parsed.achievements || {}) },
      };
    } catch {
      return def;
    }
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore storage quota errors in private contexts
    }
  }

  getPlayerId() {
    if (!this.data.playerId) {
      this.data.playerId = generatePlayerId();
      this.save();
    }
    return this.data.playerId;
  }

  reset() {
    const keepId = this.data.playerId;
    const keepCallsign = this.data.callsign;
    this.data = createDefaultState();
    this.data.playerId = keepId || generatePlayerId();
    this.data.callsign = keepCallsign || '';
    this.save();
  }

  getUpgradeValue(id) {
    const def = POWERUP_UPGRADES.find((u) => u.id === id);
    if (!def) return 0;
    const lvl = this.data.upgrades[id] || 0;
    if (lvl <= 0) return def.baseValue;
    const tier = def.levels[Math.min(lvl, def.levels.length) - 1];
    return tier ? tier.value : def.baseValue;
  }

  getUpgradeLevel(id) {
    return this.data.upgrades[id] || 0;
  }

  unlockAchievement(id) {
    if (this.data.achievements[id]) return false;
    this.data.achievements[id] = Date.now();
    this.save();
    return true;
  }

  hasAll25Upgrades() {
    return POWERUP_UPGRADES.every((u) => (this.data.upgrades[u.id] || 0) >= 5);
  }

  hasAllCharacters() {
    const o = this.data.ownedCharacters;
    return !!(o.Plane && o.Balloon && o.Unidentified && o.Pinkie);
  }
}
