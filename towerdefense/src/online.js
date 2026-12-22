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

export const RANK_TIERS = [
  { id: 'bronze', name: 'Bronze', emoji: '🐚', min: 0, max: 1049, color: '#e2a36b', bg: 'rgba(180, 112, 58, 0.28)' },
  { id: 'silver', name: 'Silver', emoji: '🦈', min: 1050, max: 1249, color: '#c8dfee', bg: 'rgba(148, 184, 210, 0.28)' },
  { id: 'gold', name: 'Gold', emoji: '🌟', min: 1250, max: 1449, color: '#ffd166', bg: 'rgba(245, 190, 56, 0.28)' },
  { id: 'platinum', name: 'Platinum', emoji: '💎', min: 1450, max: 1649, color: '#6ce8ff', bg: 'rgba(64, 212, 245, 0.26)' },
  { id: 'diamond', name: 'Diamond', emoji: '🔮', min: 1650, max: 1899, color: '#c49bff', bg: 'rgba(155, 96, 255, 0.28)' },
  { id: 'legend', name: 'Legend', emoji: '👑', min: 1900, max: 99999, color: '#ff9c54', bg: 'rgba(255, 130, 52, 0.32)' },
];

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

export function getLevelMaxScore(level) {
  const lv = Math.max(1, Math.min(10, Number(level) || 1));
  return 27 + lv * 6;
}

export function getLevelParSec(level) {
  const lv = Math.max(1, Math.min(10, Number(level) || 1));
  return 65 + lv * 10;
}

export function computeLevelCampaignScore(level, timeSec, livesLeft) {
  const lv = Math.max(1, Math.min(10, Number(level) || 1));
  const t = Math.max(10, Number(timeSec) || 300);
  const lives = Math.max(1, Math.min(25, Number(livesLeft) || 1));
  const maxPts = getLevelMaxScore(lv);
  const par = getLevelParSec(lv);
  const basePts = maxPts * 0.4;
  const speedEff = Math.min(1.0, Math.max(0.15, (par * 2.2 - t) / (par * 1.2)));
  const speedPts = maxPts * 0.45 * speedEff;
  const lifePts = maxPts * 0.15 * Math.min(1.0, lives / 20.0);
  return Math.min(maxPts, Math.round(basePts + speedPts + lifePts));
}

const RANKED_AI_ROSTER = [
  { name: 'BubblesBot', minMmr: 0, maxMmr: 1099 },
  { name: 'CoralSniper', minMmr: 0, maxMmr: 1199 },
  { name: 'ReefTactician', minMmr: 1050, maxMmr: 1349 },
  { name: 'FrostfinAI', minMmr: 1150, maxMmr: 1449 },
  { name: 'VoltWhisker', minMmr: 1250, maxMmr: 1599 },
  { name: 'PrismWarden', minMmr: 1400, maxMmr: 1749 },
  { name: 'MagmaRexAI', minMmr: 1550, maxMmr: 1949 },
  { name: 'AbyssOverlord', minMmr: 1750, maxMmr: 9999 },
];

export function pickRankedAiOpponent(myMmr = 1000) {
  const base = Math.max(880, Math.min(2050, Math.round(Number(myMmr) || 1000)));
  const jitter = Math.round((Math.random() - 0.42) * 90);
  const aiMmr = Math.max(880, Math.min(2100, base + jitter));
  const pool = RANKED_AI_ROSTER.filter((r) => aiMmr >= r.minMmr && aiMmr <= r.maxMmr);
  const chosen = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : RANKED_AI_ROSTER[0];
  return {
    name: chosen.name,
    mmr: aiMmr,
    tier: getRankTier(aiMmr),
    // Higher-MMR Ranked AI may also field unlocked units & Glacier Freeze!
    unlocks: {
      prism: aiMmr >= 1280,
      drake: aiMmr >= 1420,
      freeze: aiMmr >= 1340,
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
    try {
      const val = localStorage.getItem('mw_mp_item_v1');
      if (val && ['turbo_clock', 'double_spawn', 'nuke', 'overclock'].includes(val)) {
        return val;
      }
    } catch {
      // ignore
    }
    return 'turbo_clock';
  }

  setSelectedMpItem(itemId) {
    const valid = ['turbo_clock', 'double_spawn', 'nuke', 'overclock'].includes(itemId) ? itemId : 'turbo_clock';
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

  _saveLocalLevelRecord(level, durationSec, livesLeft) {
    const key = String(Math.max(1, Math.min(10, Number(level) || 1)));
    const sec = Math.max(1, Math.round((Number(durationSec) || 60) * 10) / 10);
    const lives = Math.max(1, Math.min(25, Math.round(Number(livesLeft) || 1)));
    const prev = this.localLevelRecords[key] || {};
    const bestTime = prev.bestTime != null ? Math.min(prev.bestTime, sec) : sec;
    const bestLives = prev.bestLives != null ? Math.max(prev.bestLives, lives) : lives;
    this.localLevelRecords[key] = { bestTime, bestLives };
    try {
      localStorage.setItem(MW_LEVEL_RECORDS_KEY, JSON.stringify(this.localLevelRecords));
    } catch {
      // ignore
    }
  }

  getLevelBestRecord(level) {
    const lv = Math.max(1, Math.min(10, Number(level) || 1));
    const key = String(lv);
    const maxScore = getLevelMaxScore(lv);
    const parSec = getLevelParSec(lv);

    const pTimes = this.profile?.campaign_best_times || {};
    const pLives = this.profile?.campaign_best_lives || {};
    const localRec = this.localLevelRecords?.[key] || null;

    const remoteTime = pTimes[key] != null ? Number(pTimes[key]) : null;
    const remoteLives = pLives[key] != null ? Number(pLives[key]) : null;
    const localTime = localRec?.bestTime != null ? Number(localRec.bestTime) : null;
    const localLives = localRec?.bestLives != null ? Number(localRec.bestLives) : null;

    const times = [remoteTime, localTime].filter((v) => v != null && Number.isFinite(v));
    const livesArr = [remoteLives, localLives].filter((v) => v != null && Number.isFinite(v));

    if (times.length === 0) {
      return { cleared: false, bestScore: 0, maxScore, bestTime: null, bestLives: null, parSec };
    }
    const bestTime = Math.min(...times);
    const bestLives = livesArr.length > 0 ? Math.max(...livesArr) : 1;
    const bestScore = computeLevelCampaignScore(lv, bestTime, bestLives);
    return { cleared: true, bestScore, maxScore, bestTime, bestLives, parSec };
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
    try {
      localStorage.removeItem(MW_LEVEL_RECORDS_KEY);
    } catch {
      // ignore
    }
    this.profile = null;
    this.rank = null;
    await this.syncProfile();
    this.onChange?.();
  }

  async savePermanentUnlocks(unlocks) {
    this._saveLocalUnlocks(unlocks);
    return this.syncProfile();
  }

  async recordCampaignClear(level, durationSec, livesLeft, unlocks = null) {
    this._saveLocalLevelRecord(level, durationSec, livesLeft);
    if (unlocks) this._saveLocalUnlocks(unlocks);
    if (!this.deviceSecret) return null;
    try {
      const data = await this._rpc('mw_record_campaign_clear', {
        p_device_secret: this.deviceSecret,
        p_level: level,
        p_duration_sec: Math.round((Number(durationSec) || 60) * 10) / 10,
        p_lives_left: Math.max(1, Math.round(Number(livesLeft) || 1)),
        p_unlocked_assets: this.getUnlockedAssets(),
      });
      if (data?.ok && data.profile) {
        this.profile = data.profile;
        this.onChange?.();
      }
      return data;
    } catch {
      return null;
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
        p_step: Math.max(0, Math.min(10, Number(step) || 0)),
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

  async reportMatchResult(matchId, winnerSlot, durationSec) {
    if (!this.deviceSecret || !matchId) return { ok: false };
    try {
      const data = await this._rpc('mw_report_match_result', {
        p_device_secret: this.deviceSecret,
        p_match_id: matchId,
        p_winner_slot: winnerSlot,
        p_duration_sec: Math.round((Number(durationSec) || 30) * 10) / 10,
      });
      if (data?.ok && data.profile) {
        this.profile = data.profile;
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
