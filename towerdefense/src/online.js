// SwishFish Maze Wars — Online Multiplayer, Matchmaking, Friend Rooms & Unified Ranking Client
// Shares player identity (device_secret & Username/4-Digit PIN) with SwishFish: The Plane Game!

import { SUPABASE_CONFIG } from '../../src/config.js';

const DEVICE_SECRET_KEY = 'swishfish_device_secret_v1';
const DEVICE_COOKIE_NAME = 'sf_dev_sec';
const ACCOUNT_META_KEY = 'swishfish_account_meta_v1';
const IDB_NAME = 'swishfish_vault_v1';
const IDB_STORE = 'kv';
const CACHE_ID_STORE = 'swishfish-identity-v1';
const CACHE_SECRET_URL = '/__sf_device_secret__';
const MW_UNLOCKS_KEY = 'swishfish_mw_unlocks_v1';
const MW_LEVEL_RECORDS_KEY = 'swishfish_mw_level_records_v1';
const MW_H2H_LOCAL_KEY = 'swishfish_mw_h2h_v1';

export const RANK_TIERS = [
  { id: 'bronze', name: 'Bronze', emoji: '🐚', min: 0, max: 1199, color: '#e2a36b', bg: 'rgba(180, 112, 58, 0.28)' },
  { id: 'silver', name: 'Silver', emoji: '🦈', min: 1200, max: 1499, color: '#c8dfee', bg: 'rgba(148, 184, 210, 0.28)' },
  { id: 'gold', name: 'Gold', emoji: '🌟', min: 1500, max: 1849, color: '#ffd166', bg: 'rgba(245, 190, 56, 0.28)' },
  { id: 'platinum', name: 'Platinum', emoji: '💎', min: 1850, max: 2249, color: '#6ce8ff', bg: 'rgba(64, 212, 245, 0.26)' },
  { id: 'diamond', name: 'Diamond', emoji: '🔮', min: 2250, max: 2699, color: '#c49bff', bg: 'rgba(155, 96, 255, 0.28)' },
  { id: 'legend', name: 'Legend', emoji: '👑', min: 2700, max: 99999, color: '#ff9c54', bg: 'rgba(255, 130, 52, 0.32)' },
];

export const MAX_CAMPAIGN_MEDAL_MMR = 500;

export const LEVEL_MEDAL_TIERS = [
  { id: 'bronze', name: 'Bronze', emoji: '🥉', minRating: 0, mmr: 10, color: '#b45309', accent: '#f59e0b' },
  { id: 'silver', name: 'Silver', emoji: '🥈', minRating: 65, mmr: 20, color: '#475569', accent: '#94a3b8' },
  { id: 'gold', name: 'Gold', emoji: '🥇', minRating: 80, mmr: 35, color: '#b45309', accent: '#facc15' },
  { id: 'platinum', name: 'Platinum', emoji: '💎', minRating: 94, mmr: 50, color: '#0369a1', accent: '#38bdf8' },
];

export function getLevelMedalMeta(tierId = 'bronze') {
  const id = String(tierId || 'bronze').toLowerCase();
  return LEVEL_MEDAL_TIERS.find((m) => m.id === id) || LEVEL_MEDAL_TIERS[0];
}

export function getNextLevelMedal(tierId = 'bronze') {
  const cur = getLevelMedalMeta(tierId);
  const idx = LEVEL_MEDAL_TIERS.findIndex((m) => m.id === cur.id);
  return idx >= 0 && idx < LEVEL_MEDAL_TIERS.length - 1 ? LEVEL_MEDAL_TIERS[idx + 1] : null;
}

export function getRankTier(mmr = 1000) {
  const val = Number(mmr) || 1000;
  for (let i = RANK_TIERS.length - 1; i >= 0; i--) {
    if (val >= RANK_TIERS[i].min) return RANK_TIERS[i];
  }
  return RANK_TIERS[0];
}

export function getNextRankTier(mmr = 1000) {
  const cur = getRankTier(mmr);
  const idx = RANK_TIERS.findIndex((t) => t.id === cur.id);
  return idx >= 0 && idx < RANK_TIERS.length - 1 ? RANK_TIERS[idx + 1] : null;
}

export function formatTimeShort(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function getLevelParSec(level) {
  const lv = Math.max(1, Math.min(10, Number(level) || 1));
  return 65 + lv * 10;
}

// Discrete quantitative 0-100 Level Mastery Rating -> Bronze (+10) / Silver (+20) / Gold (+35) / Platinum (+50 MMR)
// Matches server-side public.mw_grade_level_clear() identically!
export function gradeLevelClear(level, timeSec, livesLost = null, livesLeft = 20) {
  const lv = Math.max(1, Math.min(10, Number(level) || 1));
  const t = Math.max(8, Math.min(1800, Number(timeSec) || 120));
  const parSec = getLevelParSec(lv);
  const speedEff = Math.min(1.0, Math.max(0.22, (parSec * 2.2 - t) / (parSec * 1.2)));
  const speedPts = Math.round(70 * speedEff);

  let defensePts;
  if (livesLost !== null && livesLost !== undefined && Number.isFinite(Number(livesLost))) {
    const lost = Math.max(0, Math.min(30, Math.round(Number(livesLost))));
    if (lost === 0) defensePts = 30;
    else if (lost <= 2) defensePts = 24;
    else if (lost <= 5) defensePts = 18;
    else if (lost <= 9) defensePts = 12;
    else defensePts = 6;
  } else {
    const lives = Math.max(1, Math.min(30, Number(livesLeft) || 1));
    defensePts = Math.round(30 * Math.min(1.0, Math.max(0.2, lives / 20.0)));
  }

  const rating = Math.max(20, Math.min(100, speedPts + defensePts));
  let medal = LEVEL_MEDAL_TIERS[0];
  for (let i = LEVEL_MEDAL_TIERS.length - 1; i >= 0; i--) {
    if (rating >= LEVEL_MEDAL_TIERS[i].minRating) {
      medal = LEVEL_MEDAL_TIERS[i];
      break;
    }
  }

  return {
    tier: medal.id,
    medal,
    rating,
    mmr: medal.mmr,
    speedPts,
    defensePts,
    parSec,
    livesLost: livesLost !== null && livesLost !== undefined ? Math.max(0, Math.round(Number(livesLost))) : null,
  };
}

const RANKED_AI_ROSTER = [
  { name: 'BubblesBot', minMmr: 0, maxMmr: 1249 },
  { name: 'CoralSniper', minMmr: 1050, maxMmr: 1449 },
  { name: 'ReefTactician', minMmr: 1200, maxMmr: 1649 },
  { name: 'FrostfinAI', minMmr: 1400, maxMmr: 1899 },
  { name: 'VoltWhisker', minMmr: 1650, maxMmr: 2149 },
  { name: 'PrismWarden', minMmr: 1900, maxMmr: 2399 },
  { name: 'MagmaRexAI', minMmr: 2200, maxMmr: 2649 },
  { name: 'AbyssOverlord', minMmr: 2500, maxMmr: 9999 },
];

export function pickRankedAiOpponent(myMmr = 1000) {
  const base = Math.max(880, Math.min(2850, Math.round(Number(myMmr) || 1000)));
  const jitter = Math.round((Math.random() - 0.42) * 110);
  const aiMmr = Math.max(880, Math.min(2900, base + jitter));
  const pool = RANKED_AI_ROSTER.filter((r) => aiMmr >= r.minMmr && aiMmr <= r.maxMmr);
  const chosen = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : RANKED_AI_ROSTER[0];
  return {
    name: chosen.name,
    mmr: aiMmr,
    tier: getRankTier(aiMmr),
    // Higher-MMR Ranked AI may also field unlocked units & Glacier Freeze!
    unlocks: {
      prism: aiMmr >= 1450,
      freeze: aiMmr >= 1600,
      drake: aiMmr >= 1750,
    },
  };
}

function generateDeviceSecret() {
  const bytes = new Uint8Array(24);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return 'sf_' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function setCookie(name, val, days = 365) {
  try {
    const exp = new Date(Date.now() + days * 86400000).toUTCString();
    const secure = location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${name}=${encodeURIComponent(val)}; expires=${exp}; path=/; SameSite=Lax${secure}`;
  } catch {
    // ignore
  }
}

function getCookie(name) {
  try {
    const prefix = `${name}=`;
    for (const raw of document.cookie.split(';')) {
      const s = raw.trim();
      if (s.startsWith(prefix)) return decodeURIComponent(s.slice(prefix.length));
    }
  } catch {
    // ignore
  }
  return '';
}

function openVaultDb() {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet(key) {
  const db = await openVaultDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet(key, val) {
  const db = await openVaultDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      if (val === null || val === undefined) {
        tx.objectStore(IDB_STORE).delete(key);
      } else {
        tx.objectStore(IDB_STORE).put(val, key);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function cacheGetSecret() {
  try {
    if (typeof caches === 'undefined') return '';
    const cache = await caches.open(CACHE_ID_STORE);
    const res = await cache.match(CACHE_SECRET_URL);
    if (!res) return '';
    const txt = (await res.text()).trim();
    return txt.length >= 16 ? txt : '';
  } catch {
    return '';
  }
}

async function cacheSetSecret(secret) {
  try {
    if (typeof caches === 'undefined') return;
    const cache = await caches.open(CACHE_ID_STORE);
    if (!secret) {
      await cache.delete(CACHE_SECRET_URL);
    } else {
      await cache.put(CACHE_SECRET_URL, new Response(secret, { headers: { 'Content-Type': 'text/plain' } }));
    }
  } catch {
    // ignore
  }
}

export class RealtimeMatchChannel {
  constructor(matchId, mySlot, handlers = {}) {
    this.matchId = matchId;
    this.mySlot = mySlot;
    this.handlers = handlers;
    this.topic = `realtime:mw_match:${matchId}`;
    this.ws = null;
    this.ref = 1;
    this.joined = false;
    this.closed = false;
    this.heartbeatTimer = null;
    this.reconnectTimer = null;
    this.outboundQueue = [];
    this.lastRemoteAt = Date.now();
  }

  connect() {
    if (this.closed) return;
    const base = SUPABASE_CONFIG.url.replace(/\/+$/, '').replace(/^http/, 'ws');
    const url = `${base}/realtime/v1/websocket?apikey=${encodeURIComponent(SUPABASE_CONFIG.anonKey)}&vsn=1.0.0`;
    try {
      this.ws = new WebSocket(url);
    } catch {
      this._scheduleReconnect();
      return;
    }

    this.ws.onopen = () => {
      if (this.closed) {
        this.ws?.close();
        return;
      }
      this.joined = false;
      this._sendRaw({
        topic: this.topic,
        event: 'phx_join',
        payload: {
          config: {
            broadcast: { self: false, ack: false },
          },
        },
        ref: String(this.ref++),
      });
      this._startHeartbeat();
    };

    this.ws.onmessage = (ev) => {
      if (this.closed) return;
      let msg = null;
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }
      if (!msg) return;
      if (msg.event === 'phx_reply' && msg.topic === this.topic && msg.payload?.status === 'ok') {
        this.joined = true;
        this.handlers.onStatusChange?.('connected');
        while (this.outboundQueue.length > 0) {
          const pending = this.outboundQueue.shift();
          this._broadcast(pending);
        }
        // Say hello immediately so peer knows we're live
        this._broadcast({ kind: 'hello', slot: this.mySlot, ts: Date.now() });
      } else if (msg.event === 'broadcast' && msg.topic === this.topic) {
        const data = msg.payload?.payload;
        if (!data || data.slot === this.mySlot) return;
        this.lastRemoteAt = Date.now();
        if (data.kind === 'cmd' && data.cmd) {
          this.handlers.onCommand?.(data.cmd);
        } else if (data.kind === 'sync' && data.snapshot) {
          this.handlers.onSync?.(data.snapshot);
        } else if (data.kind === 'defeated') {
          this.handlers.onDefeated?.(data);
        } else if (data.kind === 'forfeit') {
          this.handlers.onForfeit?.(data);
        } else if (data.kind === 'hello') {
          this.handlers.onPeerHello?.(data);
        }
      }
    };

    this.ws.onclose = () => {
      this.joined = false;
      this._stopHeartbeat();
      if (!this.closed) {
        this.handlers.onStatusChange?.('reconnecting');
        this._scheduleReconnect();
      }
    };

    this.ws.onerror = () => {
      // onclose will handle reconnect
    };
  }

  _startHeartbeat() {
    this._stopHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this._sendRaw({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(this.ref++) });
      }
    }, 24000);
  }

  _stopHeartbeat() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  _scheduleReconnect() {
    if (this.closed || this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.closed) this.connect();
    }, 1800);
  }

  _sendRaw(obj) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify(obj));
      } catch {
        // ignore
      }
    }
  }

  _broadcast(payload) {
    const wrapped = { ...payload, slot: this.mySlot };
    if (!this.joined || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
      if (this.outboundQueue.length < 40) this.outboundQueue.push(wrapped);
      return;
    }
    this._sendRaw({
      topic: this.topic,
      event: 'broadcast',
      payload: {
        type: 'broadcast',
        event: 'mw',
        payload: wrapped,
      },
      ref: String(this.ref++),
    });
  }

  sendCommand(cmd) {
    this._broadcast({ kind: 'cmd', cmd });
  }

  sendSync(snapshot) {
    this._broadcast({ kind: 'sync', snapshot });
  }

  sendDefeated(durationSec) {
    this._broadcast({ kind: 'defeated', durationSec });
  }

  sendForfeit(durationSec) {
    this._broadcast({ kind: 'forfeit', durationSec });
  }

  msSinceLastRemote() {
    return Date.now() - this.lastRemoteAt;
  }

  close() {
    this.closed = true;
    this.joined = false;
    this._stopHeartbeat();
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    try {
      if (this.ws) {
        this.ws.onclose = null;
        this.ws.onmessage = null;
        this.ws.onerror = null;
        this.ws.close();
      }
    } catch {
      // ignore
    }
    this.ws = null;
  }
}

export class MazeOnlineClient {
  constructor() {
    this.deviceSecret = this._loadDeviceSecretSync();
    this.accountMeta = this._loadAccountMetaSync();
    this.localUnlocks = this._loadLocalUnlocks();
    this.localLevelRecords = this._loadLocalLevelRecords();
    this.localH2h = this._loadLocalH2h();
    this.profile = null;
    this.hasPin = Boolean(this.accountMeta?.hasPin);
    this.rank = null;
    this.queueCount = 0;
    this.ready = false;
    this.onChange = null;
  }

  _baseUrl() {
    return SUPABASE_CONFIG.url.replace(/\/+$/, '');
  }

  _headers() {
    return {
      apikey: SUPABASE_CONFIG.anonKey,
      Authorization: `Bearer ${SUPABASE_CONFIG.anonKey}`,
      'Content-Type': 'application/json',
    };
  }

  async _rpc(name, body = {}) {
    const res = await fetch(`${this._baseUrl()}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: this._headers(),
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: data?.message || data?.error || `Request failed (${res.status})` };
    }
    return data;
  }

  _loadDeviceSecretSync() {
    try {
      const fromLs = localStorage.getItem(DEVICE_SECRET_KEY) || '';
      if (fromLs.length >= 16) return fromLs;
    } catch {
      // ignore
    }
    const fromCookie = getCookie(DEVICE_COOKIE_NAME);
    if (fromCookie.length >= 16) return fromCookie;
    return '';
  }

  _loadAccountMetaSync() {
    try {
      const raw = localStorage.getItem(ACCOUNT_META_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return null;
  }

  _loadLocalUnlocks() {
    try {
      const raw = localStorage.getItem(MW_UNLOCKS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          prism: Boolean(parsed?.prism),
          drake: Boolean(parsed?.drake),
          freeze: Boolean(parsed?.freeze),
        };
      }
    } catch {
      // ignore
    }
    return { prism: false, drake: false, freeze: false };
  }

  _saveLocalUnlocks(unlocks) {
    this.localUnlocks = {
      prism: Boolean(this.localUnlocks.prism || unlocks?.prism),
      drake: Boolean(this.localUnlocks.drake || unlocks?.drake),
      freeze: Boolean(this.localUnlocks.freeze || unlocks?.freeze),
    };
    try {
      localStorage.setItem(MW_UNLOCKS_KEY, JSON.stringify(this.localUnlocks));
    } catch {
      // ignore
    }
  }

  getSelectedMpItem() {
    const allowed = [
      'extra_lives',
      'extra_gold',
      'bonus_income',
      'freeze_dur',
      'freeze_cd',
      'turbo_clock',
      'double_spawn',
      'nuke',
      'overclock',
    ];
    try {
      const val = localStorage.getItem('mw_mp_item_v1');
      if (val && allowed.includes(val)) {
        if ((val === 'freeze_dur' || val === 'freeze_cd') && !this.getUnlockedAssets()?.freeze) {
          return 'turbo_clock';
        }
        return val;
      }
    } catch {
      // ignore
    }
    return 'turbo_clock';
  }

  setSelectedMpItem(itemId) {
    const allowed = [
      'extra_lives',
      'extra_gold',
      'bonus_income',
      'freeze_dur',
      'freeze_cd',
      'turbo_clock',
      'double_spawn',
      'nuke',
      'overclock',
    ];
    let valid = allowed.includes(itemId) ? itemId : 'turbo_clock';
    if ((valid === 'freeze_dur' || valid === 'freeze_cd') && !this.getUnlockedAssets()?.freeze) {
      valid = 'turbo_clock';
    }
    try {
      localStorage.setItem('mw_mp_item_v1', valid);
    } catch {
      // ignore
    }
    return valid;
  }

  _loadLocalLevelRecords() {
    try {
      const raw = localStorage.getItem(MW_LEVEL_RECORDS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      // ignore
    }
    return {};
  }

  _saveLocalLevelRecord(level, durationSec, livesLeft, livesLost = null) {
    const lv = Math.max(1, Math.min(10, Number(level) || 1));
    const key = String(lv);
    const sec = Math.max(1, Math.round((Number(durationSec) || 60) * 10) / 10);
    const lives = Math.max(1, Math.min(30, Math.round(Number(livesLeft) || 1)));
    const runGrade = gradeLevelClear(lv, sec, livesLost, lives);

    const prev = this.localLevelRecords[key] || {};
    const prevBest = this.getLevelBestRecord(lv);
    const prevMedal = prevBest.cleared ? prevBest.bestMedal : null;
    const prevMmr = prevMedal ? Number(prevMedal.mmr) || 0 : 0;
    const prevRating = prevMedal ? Number(prevMedal.rating) || 0 : 0;

    const bestTime = prev.bestTime != null ? Math.min(prev.bestTime, sec) : sec;
    const bestLives = prev.bestLives != null ? Math.max(prev.bestLives, lives) : lives;

    let bestMedal = prev.bestMedal || null;
    const prevLocalMmr = bestMedal ? Number(bestMedal.mmr) || 0 : 0;
    const prevLocalRating = bestMedal ? Number(bestMedal.rating) || 0 : 0;
    if (!bestMedal || runGrade.mmr > prevLocalMmr || (runGrade.mmr === prevLocalMmr && runGrade.rating > prevLocalRating)) {
      bestMedal = {
        tier: runGrade.tier,
        rating: runGrade.rating,
        mmr: runGrade.mmr,
        speed_pts: runGrade.speedPts,
        defense_pts: runGrade.defensePts,
        par_sec: runGrade.parSec,
        best_time: sec,
        lives_lost: runGrade.livesLost,
      };
    }

    this.localLevelRecords[key] = { bestTime, bestLives, bestMedal };
    try {
      localStorage.setItem(MW_LEVEL_RECORDS_KEY, JSON.stringify(this.localLevelRecords));
    } catch {
      // ignore
    }

    const medalUpgraded = runGrade.mmr > prevMmr;
    const localMmrDelta = Math.max(0, runGrade.mmr - prevMmr);
    return {
      runGrade,
      prevTier: prevMedal ? prevMedal.tier : null,
      prevMmr,
      prevRating,
      bestMedal: runGrade.mmr > prevMmr || (runGrade.mmr === prevMmr && runGrade.rating > prevRating) ? bestMedal : prevMedal || bestMedal,
      medalUpgraded,
      localMmrDelta,
    };
  }

  getLevelBestRecord(level) {
    const lv = Math.max(1, Math.min(10, Number(level) || 1));
    const key = String(lv);
    const parSec = getLevelParSec(lv);

    const pTimes = this.profile?.campaign_best_times || {};
    const pLives = this.profile?.campaign_best_lives || {};
    const pMedals = this.profile?.campaign_best_medals || {};
    const localRec = this.localLevelRecords?.[key] || null;

    const remoteTime = pTimes[key] != null ? Number(pTimes[key]) : null;
    const remoteLives = pLives[key] != null ? Number(pLives[key]) : null;
    const localTime = localRec?.bestTime != null ? Number(localRec.bestTime) : null;
    const localLives = localRec?.bestLives != null ? Number(localRec.bestLives) : null;

    const times = [remoteTime, localTime].filter((v) => v != null && Number.isFinite(v));
    const livesArr = [remoteLives, localLives].filter((v) => v != null && Number.isFinite(v));

    const remoteMedal = pMedals[key] || null;
    const localMedal = localRec?.bestMedal || null;

    if (times.length === 0 && !remoteMedal && !localMedal) {
      return {
        cleared: false,
        tier: null,
        medal: null,
        rating: 0,
        mmr: 0,
        maxMmr: 50,
        bestMedal: null,
        bestTime: null,
        bestLives: null,
        parSec,
      };
    }

    const bestTime = times.length > 0 ? Math.min(...times) : Number(remoteMedal?.best_time || localMedal?.best_time || parSec);
    const bestLives = livesArr.length > 0 ? Math.max(...livesArr) : 20;

    // Pick strictly highest medal MMR (tie-break by rating) across remote + local
    const candidates = [remoteMedal, localMedal].filter(Boolean);
    let chosen = null;
    for (const c of candidates) {
      const cMmr = Number(c.mmr) || getLevelMedalMeta(c.tier).mmr;
      const cRating = Number(c.rating) || 0;
      if (
        !chosen ||
        cMmr > (Number(chosen.mmr) || 0) ||
        (cMmr === (Number(chosen.mmr) || 0) && cRating > (Number(chosen.rating) || 0))
      ) {
        chosen = { ...c, mmr: cMmr, rating: cRating };
      }
    }

    if (!chosen) {
      const graded = gradeLevelClear(lv, bestTime, null, bestLives);
      chosen = {
        tier: graded.tier,
        rating: graded.rating,
        mmr: graded.mmr,
        speed_pts: graded.speedPts,
        defense_pts: graded.defensePts,
        par_sec: parSec,
        best_time: bestTime,
      };
    }

    const medalMeta = getLevelMedalMeta(chosen.tier);
    return {
      cleared: true,
      tier: medalMeta.id,
      medal: medalMeta,
      rating: Number(chosen.rating) || 0,
      mmr: Number(chosen.mmr) || medalMeta.mmr,
      maxMmr: 50,
      bestMedal: chosen,
      bestTime,
      bestLives,
      parSec,
    };
  }

  async _persistDeviceSecret(secret) {
    this.deviceSecret = secret;
    try {
      localStorage.setItem(DEVICE_SECRET_KEY, secret);
    } catch {
      // ignore
    }
    setCookie(DEVICE_COOKIE_NAME, secret, 365);
    await idbSet(DEVICE_SECRET_KEY, secret);
    await cacheSetSecret(secret);
  }

  async _persistAccountMeta(meta) {
    this.accountMeta = meta;
    this.hasPin = Boolean(meta?.hasPin);
    try {
      localStorage.setItem(ACCOUNT_META_KEY, JSON.stringify(meta));
    } catch {
      // ignore
    }
    await idbSet(ACCOUNT_META_KEY, meta);
  }

  getUnlockedAssets() {
    const p = this.profile?.unlocked_assets;
    return {
      prism: Boolean(this.localUnlocks.prism || p?.prism),
      drake: Boolean(this.localUnlocks.drake || p?.drake),
      freeze: Boolean(this.localUnlocks.freeze || p?.freeze),
    };
  }

  isSignedIn() {
    return Boolean(this.hasPin && (this.profile?.username || this.accountMeta?.username));
  }

  getDisplayName() {
    if (this.hasPin && (this.profile?.username || this.accountMeta?.username)) {
      return this.profile?.username || this.accountMeta?.username;
    }
    return 'New Player';
  }

  getOverallMmr() {
    return Number(this.profile?.overall_mmr) || 1000;
  }

  hasExistingGameHistory() {
    if (Object.keys(this.localLevelRecords || {}).length > 0) return true;
    const p = this.profile;
    if (!p) return false;
    if (Object.keys(p.campaign_best_times || {}).length > 0) return true;
    if ((Number(p.campaign_score) || 0) > 0) return true;
    if ((Number(p.pvp_wins) || 0) + (Number(p.pvp_losses) || 0) > 0) return true;
    if ((Number(p.ranked_wins) || 0) + (Number(p.ranked_losses) || 0) > 0) return true;
    if ((Number(p.mp_wins) || 0) + (Number(p.mp_losses) || 0) > 0) return true;
    return false;
  }

  async init() {
    // Recover device_secret across localStorage, cookie, IndexedDB, CacheStorage (shared with Plane Game!)
    if (!this.deviceSecret) {
      const fromIdb = await idbGet(DEVICE_SECRET_KEY);
      if (typeof fromIdb === 'string' && fromIdb.length >= 16) {
        this.deviceSecret = fromIdb;
      }
    }
    if (!this.deviceSecret) {
      const fromCache = await cacheGetSecret();
      if (fromCache) this.deviceSecret = fromCache;
    }
    if (!this.deviceSecret) {
      this.deviceSecret = generateDeviceSecret();
    }
    await this._persistDeviceSecret(this.deviceSecret);

    if (!this.accountMeta) {
      const fromIdbMeta = await idbGet(ACCOUNT_META_KEY);
      if (fromIdbMeta && typeof fromIdbMeta === 'object') {
        this.accountMeta = fromIdbMeta;
        this.hasPin = Boolean(fromIdbMeta.hasPin);
      }
    }

    await this.syncProfile();
    this.ready = true;
    this.onChange?.();
    return this.profile;
  }

  async syncProfile(usernameOverride = '') {
    if (!this.deviceSecret) return null;
    try {
      const data = await this._rpc('mw_sync_profile', {
        p_device_secret: this.deviceSecret,
        p_username: usernameOverride || this.accountMeta?.username || '',
        p_unlocked_assets: this.localUnlocks,
      });
      if (data?.ok) {
        this.queueCount = Number(data.queue_count) || 0;
        if (data.has_pin && data.profile) {
          this.profile = data.profile;
          this.hasPin = true;
          this.rank = data.rank || null;
          if (data.profile.unlocked_assets) {
            this._saveLocalUnlocks(data.profile.unlocked_assets);
          }
          if (data.profile.username) {
            await this._persistAccountMeta({ username: data.profile.username, hasPin: true });
          }
        } else {
          // Anonymous guest: never placed on leaderboard until they claim a SwishFish Username + PIN!
          this.profile = null;
          this.hasPin = false;
          this.rank = null;
        }
        this.onChange?.();
        return data;
      }
    } catch {
      // offline fallback
    }
    return null;
  }

  // Shared 1-Step SwishFish Username + 4-Digit PIN (uses the exact same account as Plane Game!)
  async claimOrLoginWithPin(rawUsername, rawPin) {
    const username = String(rawUsername || '').trim().slice(0, 16);
    const pin = String(rawPin || '').trim();
    if (username.length < 2) return { ok: false, error: 'Username must be 2–16 characters.' };
    if (!/^[0-9]{4,6}$/.test(pin)) return { ok: false, error: 'PIN must be 4–6 digits (numbers only).' };

    if (!this.deviceSecret) {
      await this._persistDeviceSecret(generateDeviceSecret());
    }

    try {
      // Load any existing Plane Game save_data first so we NEVER overwrite their Plane Game wallet/progress!
      let existingSave = { callsign: username };
      try {
        const auto = await this._rpc('sf_auto_load', { p_device_secret: this.deviceSecret });
        if (auto?.found && auto.save_data && typeof auto.save_data === 'object') {
          existingSave = { ...auto.save_data, callsign: username };
        }
      } catch {
        // proceed with minimal callsign save
      }

      const data = await this._rpc('sf_claim_or_login', {
        p_username: username,
        p_pin: pin,
        p_device_secret: this.deviceSecret,
        p_save_data: existingSave,
      });

      if (!data?.ok) {
        return { ok: false, error: data?.error || 'Could not sign in with that username and PIN.' };
      }

      if (data.device_secret) {
        await this._persistDeviceSecret(data.device_secret);
      }
      const finalName = data.username || username;
      await this._persistAccountMeta({ username: finalName, hasPin: true });
      await this.syncProfile(finalName);

      return { ok: true, mode: data.mode || 'created', username: finalName };
    } catch (err) {
      return { ok: false, error: err?.message || 'Network error — please try again.' };
    }
  }

  async switchAccount() {
    await this._persistAccountMeta({ username: '', hasPin: false });
    await this._persistDeviceSecret(generateDeviceSecret());
    this.localLevelRecords = {};
    this.localH2h = {};
    try {
      localStorage.removeItem(MW_LEVEL_RECORDS_KEY);
      localStorage.removeItem(MW_H2H_LOCAL_KEY);
    } catch {
      // ignore
    }
    this.profile = null;
    this.rank = null;
    await this.syncProfile();
    this.onChange?.();
  }

  _loadLocalH2h() {
    try {
      const raw = localStorage.getItem(MW_H2H_LOCAL_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      // ignore
    }
    return {};
  }

  _saveLocalH2h() {
    try {
      localStorage.setItem(MW_H2H_LOCAL_KEY, JSON.stringify(this.localH2h || {}));
    } catch {
      // ignore
    }
  }

  recordLocalH2h(opponentName, didWin, opponentMmr = 1000, isAi = false) {
    const cleanName = String(opponentName || '').trim();
    const key = cleanName.toLowerCase();
    if (!key) return null;
    const prev = this.localH2h[key] || {
      opponent_name: cleanName,
      opponent_mmr: Math.round(Number(opponentMmr) || 1000),
      wins: 0,
      losses: 0,
      total: 0,
      last_played: null,
      is_ai: Boolean(isAi),
    };
    const wins = (Number(prev.wins) || 0) + (didWin ? 1 : 0);
    const losses = (Number(prev.losses) || 0) + (didWin ? 0 : 1);
    const next = {
      opponent_name: cleanName,
      opponent_mmr: Math.round(Number(opponentMmr) || Number(prev.opponent_mmr) || 1000),
      wins,
      losses,
      total: wins + losses,
      last_played: new Date().toISOString(),
      is_ai: Boolean(isAi && prev.is_ai !== false),
    };
    this.localH2h[key] = next;
    this._saveLocalH2h();
    return next;
  }

  cacheCloudH2hRecord(rec) {
    if (!rec || !rec.opponent_name) return;
    const cleanName = String(rec.opponent_name).trim();
    const key = cleanName.toLowerCase();
    if (!key) return;
    this.localH2h[key] = {
      opponent_name: cleanName,
      opponent_mmr: Math.round(Number(rec.opponent_mmr) || 1000),
      wins: Number(rec.wins) || 0,
      losses: Number(rec.losses) || 0,
      total: Number(rec.total) || (Number(rec.wins) || 0) + (Number(rec.losses) || 0),
      last_played: rec.last_played || new Date().toISOString(),
      is_ai: false,
    };
    this._saveLocalH2h();
  }

  getLocalH2hVs(opponentName) {
    const cleanName = String(opponentName || '').trim();
    const key = cleanName.toLowerCase();
    if (key && this.localH2h[key]) {
      return { ...this.localH2h[key] };
    }
    return {
      opponent_name: cleanName,
      opponent_mmr: 1000,
      wins: 0,
      losses: 0,
      total: 0,
      last_played: null,
      is_ai: false,
    };
  }

  getLocalH2hList() {
    return Object.values(this.localH2h || {})
      .filter((r) => r && r.opponent_name && (Number(r.total) || 0) > 0)
      .sort((a, b) => {
        const dt = (Number(b.total) || 0) - (Number(a.total) || 0);
        if (dt !== 0) return dt;
        return String(b.last_played || '').localeCompare(String(a.last_played || ''));
      });
  }

  async savePermanentUnlocks(unlocks) {
    this._saveLocalUnlocks(unlocks);
    return this.syncProfile();
  }

  async recordCampaignClear(level, durationSec, livesLeft, unlocks = null, livesLost = null) {
    const localSummary = this._saveLocalLevelRecord(level, durationSec, livesLeft, livesLost);
    if (unlocks) this._saveLocalUnlocks(unlocks);
    if (!this.deviceSecret) return { ok: false, offline: true, local: localSummary };
    try {
      const payload = {
        p_device_secret: this.deviceSecret,
        p_level: level,
        p_duration_sec: Math.round((Number(durationSec) || 60) * 10) / 10,
        p_lives_left: Math.max(1, Math.round(Number(livesLeft) || 1)),
        p_unlocked_assets: this.getUnlockedAssets(),
      };
      if (livesLost !== null && livesLost !== undefined && Number.isFinite(Number(livesLost))) {
        payload.p_lives_lost = Math.max(0, Math.round(Number(livesLost)));
      }
      const data = await this._rpc('mw_record_campaign_clear', payload);
      if (data?.ok && data.profile) {
        this.profile = data.profile;
        this.onChange?.();
      }
      return data ? { ...data, local: localSummary } : { ok: false, offline: true, local: localSummary };
    } catch {
      return { ok: false, offline: true, local: localSummary };
    }
  }

  async getLeaderboard(tab = 'overall') {
    try {
      const data = await this._rpc('mw_get_leaderboard', {
        p_device_secret: this.deviceSecret || '',
        p_tab: tab,
      });
      if (data?.ok) {
        if (data.me) this.profile = data.me;
        if (data.my_rank) this.rank = data.my_rank;
        this.queueCount = Number(data.queue_count) || 0;
        this.onChange?.();
      }
      return data;
    } catch (err) {
      return { ok: false, error: err?.message || 'Could not load rankings.' };
    }
  }

  async getH2hRecords(opponentName = null) {
    const oppClean = opponentName ? String(opponentName).trim() : null;
    const localList = this.getLocalH2hList();
    const localVs = oppClean ? this.getLocalH2hVs(oppClean) : null;
    if (!this.deviceSecret) {
      return { ok: true, rivals: localList, vs_opponent: localVs };
    }
    try {
      const data = await this._rpc('mw_get_h2h_records', {
        p_device_secret: this.deviceSecret,
        p_opponent_name: oppClean || null,
      });
      if (!data?.ok) {
        return { ok: true, rivals: localList, vs_opponent: localVs };
      }
      const byKey = new Map();
      // Start with local entries (includes Ranked AI rivals and offline fallback)
      for (const r of localList) {
        byKey.set(String(r.opponent_name).trim().toLowerCase(), { ...r });
      }
      // Overlay authoritative cloud human PvP records
      for (const r of data.rivals || []) {
        if (!r?.opponent_name) continue;
        const key = String(r.opponent_name).trim().toLowerCase();
        const cloudRec = {
          opponent_name: String(r.opponent_name).trim(),
          opponent_mmr: Math.round(Number(r.opponent_mmr) || 1000),
          wins: Number(r.wins) || 0,
          losses: Number(r.losses) || 0,
          total: Number(r.total) || (Number(r.wins) || 0) + (Number(r.losses) || 0),
          last_played: r.last_played || null,
          is_ai: false,
        };
        this.cacheCloudH2hRecord(cloudRec);
        byKey.set(key, cloudRec);
      }
      const merged = Array.from(byKey.values()).sort((a, b) => {
        // Prioritize human rivals first if tied on matches, otherwise sort by total matches then recency
        const dt = (Number(b.total) || 0) - (Number(a.total) || 0);
        if (dt !== 0) return dt;
        return String(b.last_played || '').localeCompare(String(a.last_played || ''));
      });
      let vsRec = data.vs_opponent || null;
      if (vsRec && (Number(vsRec.total) || 0) > 0) {
        this.cacheCloudH2hRecord(vsRec);
      } else if (localVs && localVs.total > 0) {
        vsRec = localVs;
      }
      return { ok: true, rivals: merged, vs_opponent: vsRec || localVs };
    } catch {
      return { ok: true, rivals: localList, vs_opponent: localVs };
    }
  }

  async queuePoll() {
    if (!this.deviceSecret) return { ok: false, error: 'Profile not ready.' };
    return this._rpc('mw_queue_poll', { p_device_secret: this.deviceSecret });
  }

  async queueLeave() {
    if (!this.deviceSecret) return { ok: true };
    try {
      return await this._rpc('mw_queue_leave', { p_device_secret: this.deviceSecret });
    } catch {
      return { ok: true };
    }
  }

  async createFriendRoom() {
    if (!this.deviceSecret) return { ok: false, error: 'Profile not ready.' };
    return this._rpc('mw_create_friend_room', { p_device_secret: this.deviceSecret });
  }

  async joinFriendRoom(roomCode) {
    if (!this.deviceSecret) return { ok: false, error: 'Profile not ready.' };
    return this._rpc('mw_join_friend_room', {
      p_device_secret: this.deviceSecret,
      p_room_code: String(roomCode || '').trim().toUpperCase(),
    });
  }

  async pollFriendRoom(matchId, cancel = false) {
    if (!this.deviceSecret || !matchId) return { ok: false };
    return this._rpc('mw_poll_friend_room', {
      p_device_secret: this.deviceSecret,
      p_match_id: matchId,
      p_cancel: Boolean(cancel),
    });
  }

  async pingFriendInvite(roomCode, status = 'setting_up', guestName = '', step = 0) {
    const code = String(roomCode || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 4) return { ok: false, found: false };
    try {
      return await this._rpc('mw_ping_friend_invite', {
        p_room_code: code,
        p_status: status,
        p_guest_name: String(guestName || '').trim().slice(0, 24),
        p_step: Math.max(0, Math.min(11, Number(step) || 0)),
      });
    } catch {
      return { ok: false, found: false };
    }
  }

  async setFriendReady(matchId, ready = true, item = null) {
    if (!this.deviceSecret || !matchId) return { ok: false, error: 'Room not active.' };
    return this._rpc('mw_set_friend_ready', {
      p_device_secret: this.deviceSecret,
      p_match_id: matchId,
      p_ready: Boolean(ready),
      p_item: item || null,
    });
  }

  async requestRematch(matchId, request = true) {
    if (!this.deviceSecret || !matchId) return { ok: false, error: 'Match not available for rematch.' };
    try {
      return await this._rpc('mw_request_rematch', {
        p_device_secret: this.deviceSecret,
        p_match_id: matchId,
        p_request: Boolean(request),
      });
    } catch (err) {
      return { ok: false, error: err?.message || 'Could not request rematch.' };
    }
  }

  async pollRematch(matchId) {
    if (!this.deviceSecret || !matchId) return { ok: false };
    try {
      return await this._rpc('mw_poll_rematch', {
        p_device_secret: this.deviceSecret,
        p_match_id: matchId,
      });
    } catch {
      return { ok: false };
    }
  }

  async reportMatchResult(matchId, winnerSlot, durationSec) {
    if (!this.deviceSecret || !matchId) return { ok: false };
    try {
      const data = await this._rpc('mw_report_match_result', {
        p_device_secret: this.deviceSecret,
        p_match_id: matchId,
        p_winner_slot: winnerSlot,
        p_duration_sec: Math.round((Number(durationSec) || 30) * 10) / 10,
      });
      if (data?.ok) {
        if (data.profile) this.profile = data.profile;
        if (data.h2h) this.cacheCloudH2hRecord(data.h2h);
        this.onChange?.();
      }
      return data;
    } catch (err) {
      return { ok: false, error: err?.message || 'Failed to report match.' };
    }
  }

  async recordRankedAiResult(won, aiMmr, mapIndex, durationSec) {
    if (!this.deviceSecret) return { ok: false };
    try {
      const data = await this._rpc('mw_record_ranked_ai_result', {
        p_device_secret: this.deviceSecret,
        p_won: Boolean(won),
        p_ai_mmr: Math.round(Number(aiMmr) || 1000),
        p_map_index: Number(mapIndex) || 0,
        p_duration_sec: Math.round((Number(durationSec) || 30) * 10) / 10,
      });
      if (data?.ok && data.profile) {
        this.profile = data.profile;
        this.onChange?.();
      }
      return data;
    } catch (err) {
      return { ok: false, error: err?.message || 'Failed to report ranked AI match.' };
    }
  }
}
