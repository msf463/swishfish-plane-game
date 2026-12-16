// SwishFish: The Plane Game — LocalStorage + Cookie Backup + Cloud Merge Persistence Layer

import { POWERUP_UPGRADES, SPEED_MODES, CONTROL_MODES, TROPHY_REWARD_TOKENS, SPACE_WORLD_SCORE } from './constants.js?v=10';

const STORAGE_KEY = 'swishfish_plane_game_v4';
const GUEST_COOKIE_KEY = 'sf_save_bak';

function generatePlayerId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'sf_' + Math.random().toString(36).slice(2) + '_' + Date.now().toString(36);
}

function readBackupCookie() {
  try {
    const prefix = `${GUEST_COOKIE_KEY}=`;
    for (const part of document.cookie.split(';')) {
      const s = part.trim();
      if (s.startsWith(prefix)) return decodeURIComponent(s.slice(prefix.length));
    }
  } catch {
    // ignore
  }
  return '';
}

function writeBackupCookie(jsonStr) {
  try {
    if (jsonStr.length > 3500) return;
    const exp = new Date(Date.now() + 365 * 86400000).toUTCString();
    const secure = location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${GUEST_COOKIE_KEY}=${encodeURIComponent(jsonStr)}; expires=${exp}; path=/; SameSite=Lax${secure}`;
  } catch {
    // ignore
  }
}

export function createDefaultState() {
  return {
    playerId: generatePlayerId(),
    callsign: '',
    updatedAt: 0,
    tokens: 0,
    lifetimeTokens: 0,
    bestScore: 0,
    bestClouds: 0,
    gamesPlayed: 0,
    playTimeSec: 0,
    flightTimeSec: 0,
    purchasesCount: 0,
    tutorialCompleted: false,
    spaceUnlocked: false,
    christmasOwned: false,
    christmasEnabled: false,
    retroOwned: false,
    activeTheme: 'classic', // 'classic' | 'christmas' | 'retro'

    // Hangar settings
    speedMode: SPEED_MODES.FAST,
    controlMode: CONTROL_MODES.MANUAL,
    tiltSensitivity: 1.0, // 0.7 (Low) | 1.0 (Normal) | 1.45 (High)
    autoUnlocked: false,
    playedManual: false,
    playedAuto: false,
    musicEnabled: true,
    sfxEnabled: true,
    audioMode: 'classic',

    // Selected & owned characters
    selectedCharacter: 'Plane',
    ownedCharacters: {
      Plane: true,
      Balloon: false,
      Unidentified: false,
      Pinkie: false,
      Sleigh: false,
      Dragon: false,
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
      fastForward: 0,
    },

    // Claimed bonus offers
    claimedOffers: {},

    // Unlocked achievements { [id]: timestamp }
    achievements: {},

    // Compact rolling 45-day activity log { 'YYYY-MM-DD': { g: games, p: playSec, f: flightSec } }
    dailyStats: {},
  };
}

export class GameStorage {
  constructor() {
    this.onSave = null;
    this.data = this.load();
    if (!this.data.playerId) {
      this.data.playerId = generatePlayerId();
      this.save(false);
    }
  }

  _hydrate(parsed) {
    const def = createDefaultState();
    const bestScore = parsed.bestScore || 0;
    const christmasOwned = Boolean(parsed.christmasOwned);
    const retroOwned = Boolean(parsed.retroOwned);
    const ownedCharacters = { ...def.ownedCharacters, ...(parsed.ownedCharacters || {}) };
    if (christmasOwned) ownedCharacters.Sleigh = true;
    if (retroOwned) ownedCharacters.Dragon = true;
    const selectedCharacter =
      parsed.selectedCharacter && ownedCharacters[parsed.selectedCharacter]
        ? parsed.selectedCharacter
        : 'Plane';

    let activeTheme = 'classic';
    if (parsed.activeTheme === 'retro' && retroOwned) activeTheme = 'retro';
    else if (parsed.activeTheme === 'christmas' && christmasOwned) activeTheme = 'christmas';
    else if (!parsed.activeTheme && christmasOwned && parsed.christmasEnabled) activeTheme = 'christmas';

    return {
      ...def,
      ...parsed,
      playerId: parsed.playerId || def.playerId,
      spaceUnlocked: Boolean(parsed.spaceUnlocked || bestScore >= SPACE_WORLD_SCORE),
      christmasOwned,
      retroOwned,
      activeTheme,
      christmasEnabled: activeTheme === 'christmas',
      selectedCharacter,
      ownedCharacters,
      upgrades: { ...def.upgrades, ...(parsed.upgrades || {}) },
      utilities: { ...def.utilities, ...(parsed.utilities || {}) },
      claimedOffers: { ...(parsed.claimedOffers || {}) },
      achievements: { ...(parsed.achievements || {}) },
      dailyStats: this._sanitizeDailyStats(parsed.dailyStats),
    };
  }

  _sanitizeDailyStats(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object') return out;
    const keys = Object.keys(raw)
      .filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k))
      .sort()
      .slice(-45);
    for (const k of keys) {
      const entry = raw[k];
      if (!entry || typeof entry !== 'object') continue;
      out[k] = {
        g: Math.max(0, Math.floor(Number(entry.g) || 0)),
        p: Math.max(0, Math.floor(Number(entry.p) || 0)),
        f: Math.max(0, Math.floor(Number(entry.f) || 0)),
      };
    }
    return out;
  }

  recordDailyActivity({ games = 0, playSec = 0, flightSec = 0 } = {}) {
    if (!games && !playSec && !flightSec) return;
    const day = new Date().toISOString().slice(0, 10);
    if (!this.data.dailyStats || typeof this.data.dailyStats !== 'object') {
      this.data.dailyStats = {};
    }
    const cur = this.data.dailyStats[day] || { g: 0, p: 0, f: 0 };
    cur.g = Math.max(0, (cur.g || 0) + Math.max(0, Math.floor(games)));
    cur.p = Math.max(0, (cur.p || 0) + Math.max(0, Math.floor(playSec)));
    cur.f = Math.max(0, (cur.f || 0) + Math.max(0, Math.floor(flightSec)));
    this.data.dailyStats[day] = cur;
    const keys = Object.keys(this.data.dailyStats).sort();
    while (keys.length > 45) {
      delete this.data.dailyStats[keys.shift()];
    }
  }

  load() {
    const def = createDefaultState();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return this._hydrate(JSON.parse(raw));
    } catch {
      // fall through to backup cookie
    }
    try {
      const bak = readBackupCookie();
      if (bak) return this._hydrate(JSON.parse(bak));
    } catch {
      // ignore
    }
    return def;
  }

  save(triggerCloud = true) {
    this.data.updatedAt = Date.now();
    const json = JSON.stringify(this.data);
    try {
      localStorage.setItem(STORAGE_KEY, json);
    } catch {
      // Ignore storage quota errors in private contexts
    }
    // Keep backup cookie compact by omitting dailyStats log
    try {
      const { dailyStats: _omit, ...cookiePayload } = this.data;
      writeBackupCookie(JSON.stringify(cookiePayload));
    } catch {
      writeBackupCookie(json);
    }
    if (triggerCloud && this.onSave) {
      this.onSave(this.data);
    }
  }

  // Safely merge cloud profile with local data so neither device wipes the other's wallet/progress
  mergeFromCloud(cloudRaw) {
    if (!cloudRaw || typeof cloudRaw !== 'object') return;
    const loc = this.data;
    const cld = this._hydrate(cloudRaw);
    const localIsBlank =
      loc.gamesPlayed === 0 &&
      (loc.playTimeSec || 0) === 0 &&
      loc.tokens === 0 &&
      loc.bestScore === 0 &&
      loc.purchasesCount === 0 &&
      Object.keys(loc.claimedOffers).length === 0 &&
      Object.keys(loc.dailyStats || {}).length === 0;

    if (localIsBlank) {
      this.data = { ...cld };
      this.save(false);
      return;
    }

    const cloudNewer = (cld.updatedAt || 0) >= (loc.updatedAt || 0);
    const mergedUpgrades = {};
    for (const u of POWERUP_UPGRADES) {
      mergedUpgrades[u.id] = Math.max(loc.upgrades[u.id] || 0, cld.upgrades[u.id] || 0);
    }

    const mergedChristmasOwned = !!(loc.christmasOwned || cld.christmasOwned);
    const mergedRetroOwned = !!(loc.retroOwned || cld.retroOwned);

    const mergedOwned = {
      Plane: true,
      Balloon: !!(loc.ownedCharacters.Balloon || cld.ownedCharacters.Balloon),
      Unidentified: !!(loc.ownedCharacters.Unidentified || cld.ownedCharacters.Unidentified),
      Pinkie: !!(loc.ownedCharacters.Pinkie || cld.ownedCharacters.Pinkie),
      Sleigh: !!(loc.ownedCharacters.Sleigh || cld.ownedCharacters.Sleigh || mergedChristmasOwned),
      Dragon: !!(loc.ownedCharacters.Dragon || cld.ownedCharacters.Dragon || mergedRetroOwned),
    };

    const mergedUtils = {
      largerTank: cloudNewer ? cld.utilities.largerTank : Math.max(loc.utilities.largerTank, cld.utilities.largerTank),
      longerJump: cloudNewer ? cld.utilities.longerJump : Math.max(loc.utilities.longerJump, cld.utilities.longerJump),
      doubleTokens: cloudNewer ? cld.utilities.doubleTokens : Math.max(loc.utilities.doubleTokens, cld.utilities.doubleTokens),
      fastForward: cloudNewer ? cld.utilities.fastForward : Math.max(loc.utilities.fastForward, cld.utilities.fastForward),
    };

    // If cloud is newer (e.g., played & spent/earned tokens on another device), trust cloud wallet;
    // otherwise keep the higher wallet balance so guest earnings are never lost on login!
    const mergedTokens = cloudNewer
      ? Math.max(cld.tokens, loc.tokens === 0 ? cld.tokens : cld.tokens)
      : Math.max(loc.tokens, cld.tokens);

    const mergedBestScore = Math.max(loc.bestScore || 0, cld.bestScore || 0);
    const chosenChar = cloudNewer ? cld.selectedCharacter : loc.selectedCharacter;
    const mergedSelectedChar = chosenChar && mergedOwned[chosenChar] ? chosenChar : 'Plane';

    const preferredTheme = cloudNewer ? cld.activeTheme : loc.activeTheme;
    const mergedTheme =
      preferredTheme === 'retro' && mergedRetroOwned
        ? 'retro'
        : preferredTheme === 'christmas' && mergedChristmasOwned
        ? 'christmas'
        : 'classic';

    const mergedDaily = {};
    const allDays = new Set([
      ...Object.keys(loc.dailyStats || {}),
      ...Object.keys(cld.dailyStats || {}),
    ]);
    for (const day of Array.from(allDays).sort().slice(-45)) {
      const a = loc.dailyStats?.[day] || { g: 0, p: 0, f: 0 };
      const b = cld.dailyStats?.[day] || { g: 0, p: 0, f: 0 };
      mergedDaily[day] = {
        g: Math.max(a.g || 0, b.g || 0),
        p: Math.max(a.p || 0, b.p || 0),
        f: Math.max(a.f || 0, b.f || 0),
      };
    }

    this.data = {
      ...(cloudNewer ? cld : loc),
      playerId: cld.playerId || loc.playerId,
      callsign: (cloudNewer ? cld.callsign : loc.callsign) || cld.callsign || loc.callsign || '',
      tokens: mergedTokens,
      lifetimeTokens: Math.max(loc.lifetimeTokens || 0, cld.lifetimeTokens || 0),
      bestScore: mergedBestScore,
      bestClouds: Math.max(loc.bestClouds || 0, cld.bestClouds || 0),
      gamesPlayed: Math.max(loc.gamesPlayed || 0, cld.gamesPlayed || 0),
      playTimeSec: Math.max(loc.playTimeSec || 0, cld.playTimeSec || 0),
      flightTimeSec: Math.max(loc.flightTimeSec || 0, cld.flightTimeSec || 0),
      purchasesCount: Math.max(loc.purchasesCount || 0, cld.purchasesCount || 0),
      tutorialCompleted: !!(loc.tutorialCompleted || cld.tutorialCompleted),
      spaceUnlocked: !!(loc.spaceUnlocked || cld.spaceUnlocked || mergedBestScore >= SPACE_WORLD_SCORE),
      christmasOwned: mergedChristmasOwned,
      retroOwned: mergedRetroOwned,
      activeTheme: mergedTheme,
      christmasEnabled: mergedTheme === 'christmas',
      autoUnlocked: !!(loc.autoUnlocked || cld.autoUnlocked),
      playedManual: !!(loc.playedManual || cld.playedManual),
      playedAuto: !!(loc.playedAuto || cld.playedAuto),
      selectedCharacter: mergedSelectedChar,
      ownedCharacters: mergedOwned,
      upgrades: mergedUpgrades,
      utilities: mergedUtils,
      claimedOffers: { ...cld.claimedOffers, ...loc.claimedOffers },
      achievements: { ...cld.achievements, ...loc.achievements },
      dailyStats: mergedDaily,
      updatedAt: Math.max(loc.updatedAt || 0, cld.updatedAt || 0, Date.now()),
    };

    this.save(false);
  }

  isSpaceUnlocked() {
    return Boolean(this.data.spaceUnlocked || (this.data.bestScore || 0) >= SPACE_WORLD_SCORE);
  }

  getActiveTheme() {
    if (this.data.activeTheme === 'retro' && this.data.retroOwned) return 'retro';
    if (this.data.activeTheme === 'christmas' && this.data.christmasOwned) return 'christmas';
    if (!this.data.activeTheme && this.data.christmasOwned && this.data.christmasEnabled) return 'christmas';
    return 'classic';
  }

  isChristmasActive() {
    return this.getActiveTheme() === 'christmas';
  }

  isRetroActive() {
    return this.getActiveTheme() === 'retro';
  }

  setActiveTheme(themeId) {
    if (themeId === 'retro' && this.data.retroOwned) {
      this.data.activeTheme = 'retro';
      this.data.christmasEnabled = false;
    } else if (themeId === 'christmas' && this.data.christmasOwned) {
      this.data.activeTheme = 'christmas';
      this.data.christmasEnabled = true;
    } else {
      this.data.activeTheme = 'classic';
      this.data.christmasEnabled = false;
    }
  }

  getPlayerId() {
    if (!this.data.playerId) {
      this.data.playerId = generatePlayerId();
      this.save(false);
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
    this.data.tokens += TROPHY_REWARD_TOKENS;
    this.data.lifetimeTokens += TROPHY_REWARD_TOKENS;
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
