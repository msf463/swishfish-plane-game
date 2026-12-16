// SwishFish: The Plane Game — Frictionless Cloud Save Client
// Features:
//  - Silent Automatic Cloud Save from Flight #1 (no signup required!)
//  - Triple-layer persistence: localStorage + IndexedDB + 365-day Secure Cookie
//  - 1-Step Unified Username + 4-Digit PIN (auto-creates or signs in & links device permanently)
//  - 1-Tap "Copy Sync Link" (?sync=...) for instant Safari -> Home Screen / cross-device transfer
//  - Full backward compatibility with legacy Email/Password accounts

import { SUPABASE_CONFIG, isLeaderboardConfigured } from './config.js';

const DEVICE_SECRET_KEY = 'swishfish_device_secret_v1';
const DEVICE_COOKIE_NAME = 'sf_dev_sec';
const ACCOUNT_META_KEY = 'swishfish_account_meta_v1';
const LEGACY_SESSION_KEY = 'swishfish_auth_session_v1';
const LEGACY_COOKIE_NAME = 'sf_session_rt';
const IDB_NAME = 'swishfish_vault_v1';
const IDB_STORE = 'kv';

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

function deleteCookie(name) {
  try {
    document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax`;
  } catch {
    // ignore
  }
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

const CACHE_ID_STORE = 'swishfish-identity-v1';
const CACHE_SECRET_URL = '/__sf_device_secret__';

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

function computeDeviceFingerprint() {
  try {
    const sw = Math.min(screen?.width || 0, screen?.height || 0);
    const sh = Math.max(screen?.width || 0, screen?.height || 0);
    const dpr = Math.round((window.devicePixelRatio || 1) * 10);
    const tz = Intl?.DateTimeFormat?.().resolvedOptions?.().timeZone || '';
    const lang = (navigator?.language || '').toLowerCase().slice(0, 5);
    const cores = navigator?.hardwareConcurrency || 0;
    const touch = navigator?.maxTouchPoints || 0;
    const ua = navigator?.userAgent || '';
    const family = /Silk|KF[A-Z]{2,}|Amazon/i.test(ua)
      ? 'fire'
      : /iPhone/i.test(ua)
      ? 'iphone'
      : /iPad/i.test(ua)
      ? 'ipad'
      : /Android/i.test(ua)
      ? 'android'
      : /Macintosh|Mac OS/i.test(ua)
      ? 'mac'
      : /Windows/i.test(ua)
      ? 'win'
      : 'other';
    const raw = `${family}|${sw}x${sh}@${dpr}|${tz}|${lang}|c${cores}|t${touch}`;
    let h1 = 2166136261;
    let h2 = 0x811c9dc5;
    for (let i = 0; i < raw.length; i++) {
      const ch = raw.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 16777619);
      h2 = Math.imul(h2 ^ (ch + i), 2246822519);
    }
    return `fp_${family}_${(h1 >>> 0).toString(36)}${(h2 >>> 0).toString(36)}`;
  } catch {
    return '';
  }
}

export class CloudAccountClient {
  constructor(storage) {
    this.storage = storage;
    this.deviceSecret = this._loadDeviceSecretSync();
    this.deviceFp = computeDeviceFingerprint();
    this.pinAccount = this._loadAccountMetaSync(); // { username, hasPin }
    this.session = this._loadLegacySessionSync(); // legacy email/password session (optional)
    this.hasCloudRow = Boolean(this.pinAccount?.hasPin);
    this.syncTimer = null;
    this.lastSyncedAt = null;
    this.syncState = 'idle'; // 'idle' | 'syncing' | 'saved' | 'error'
    this.onChange = null;
  }

  isConfigured() {
    return isLeaderboardConfigured();
  }

  // True when user has locked a Username + PIN OR signed in with legacy Email/Password
  isSignedIn() {
    return this.hasPinAccount() || this.isLegacyEmailSignedIn();
  }

  hasPinAccount() {
    return Boolean(this.pinAccount && this.pinAccount.hasPin && this.pinAccount.username);
  }

  isLegacyEmailSignedIn() {
    return Boolean(this.session && this.session.access_token && this.session.user?.id);
  }

  // True whenever silent cloud auto-save is active (always true when Supabase is configured!)
  isAutoSaveActive() {
    return this.isConfigured() && Boolean(this.deviceSecret);
  }

  getDisplayName() {
    if (this.hasPinAccount()) return this.pinAccount.username;
    if (this.isLegacyEmailSignedIn()) {
      return this.storage.data.callsign || (this.session.user?.email || '').split('@')[0] || 'Synced';
    }
    return this.storage.data.callsign || '';
  }

  getUser() {
    if (this.hasPinAccount()) {
      return { id: this.deviceSecret, username: this.pinAccount.username, email: '' };
    }
    return this.session?.user || null;
  }

  getSyncLink() {
    if (!this.deviceSecret) return '';
    const base = `${location.origin}${location.pathname}`;
    return `${base}#sync=${encodeURIComponent(this.deviceSecret)}`;
  }

  _baseUrl() {
    return SUPABASE_CONFIG.url.replace(/\/+$/, '');
  }

  _authHeaders(accessToken = null) {
    return {
      apikey: SUPABASE_CONFIG.anonKey,
      Authorization: `Bearer ${accessToken || SUPABASE_CONFIG.anonKey}`,
      'Content-Type': 'application/json',
    };
  }

  _loadDeviceSecretSync() {
    try {
      const fromLs = localStorage.getItem(DEVICE_SECRET_KEY);
      if (fromLs && fromLs.length >= 16) return fromLs;
    } catch {
      // ignore
    }
    const fromCookie = getCookie(DEVICE_COOKIE_NAME);
    if (fromCookie && fromCookie.length >= 16) return fromCookie;
    return '';
  }

  async _persistDeviceSecret(secret) {
    this.deviceSecret = secret || '';
    if (!secret) {
      try {
        localStorage.removeItem(DEVICE_SECRET_KEY);
      } catch {
        // ignore
      }
      deleteCookie(DEVICE_COOKIE_NAME);
      await idbSet(DEVICE_SECRET_KEY, null);
      await cacheSetSecret('');
      return;
    }
    try {
      localStorage.setItem(DEVICE_SECRET_KEY, secret);
    } catch {
      // ignore
    }
    setCookie(DEVICE_COOKIE_NAME, secret, 365);
    await idbSet(DEVICE_SECRET_KEY, secret);
    await cacheSetSecret(secret);
  }

  _loadAccountMetaSync() {
    try {
      const raw = localStorage.getItem(ACCOUNT_META_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return { username: '', hasPin: false };
  }

  async _persistAccountMeta(meta) {
    this.pinAccount = meta || { username: '', hasPin: false };
    try {
      localStorage.setItem(ACCOUNT_META_KEY, JSON.stringify(this.pinAccount));
    } catch {
      // ignore
    }
    await idbSet(ACCOUNT_META_KEY, this.pinAccount);
  }

  _loadLegacySessionSync() {
    try {
      const raw = localStorage.getItem(LEGACY_SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.refresh_token) return parsed;
      }
    } catch {
      // ignore
    }
    const rt = getCookie(LEGACY_COOKIE_NAME);
    if (rt) {
      return { refresh_token: rt, access_token: '', expires_at: 0, user: null };
    }
    return null;
  }

  async _saveLegacySession(sess) {
    this.session = sess;
    if (!sess) {
      try {
        localStorage.removeItem(LEGACY_SESSION_KEY);
      } catch {
        // ignore
      }
      deleteCookie(LEGACY_COOKIE_NAME);
      await idbSet(LEGACY_SESSION_KEY, null);
      return;
    }
    const clean = {
      access_token: sess.access_token,
      refresh_token: sess.refresh_token,
      expires_at: sess.expires_at || Math.floor(Date.now() / 1000) + (sess.expires_in || 3600),
      user: sess.user ? { id: sess.user.id, email: sess.user.email } : this.session?.user || null,
    };
    this.session = clean;
    try {
      localStorage.setItem(LEGACY_SESSION_KEY, JSON.stringify(clean));
    } catch {
      // ignore
    }
    if (clean.refresh_token) {
      setCookie(LEGACY_COOKIE_NAME, clean.refresh_token, 365);
    }
    await idbSet(LEGACY_SESSION_KEY, clean);
  }

  // Silently restore device secret & cloud progress on launch (ZERO login required!)
  async initAutoLogin() {
    if (!this.isConfigured()) return false;

    // 1. Check for 1-tap Sync Link (?sync=..., #sync=..., /p/..., or 404.html sessionStorage handoff)
    let importedViaLink = false;
    try {
      const url = new URL(location.href);
      let syncParam = (url.searchParams.get('sync') || '').trim();
      let cleanHash = url.hash || '';
      let cleanPath = url.pathname;

      // Also support #sync=<device_secret> (returns HTTP 200 and survives query-stripping launchers)
      if (!syncParam && cleanHash) {
        const hashParams = new URLSearchParams(cleanHash.replace(/^#/, ''));
        const fromHash = (hashParams.get('sync') || '').trim();
        if (fromHash) {
          syncParam = fromHash;
          hashParams.delete('sync');
          const rest = hashParams.toString();
          cleanHash = rest ? `#${rest}` : '';
        }
      }

      // Also support clean path /p/<device_secret>
      if (!syncParam) {
        const m = /^\/p\/([A-Za-z0-9_-]{16,128})\/?$/.exec(url.pathname);
        if (m) {
          syncParam = m[1];
          cleanPath = '/';
        }
      }

      // Also check 404.html sessionStorage handoff
      if (!syncParam) {
        try {
          const fromSs = (sessionStorage.getItem('sf_pending_sync') || '').trim();
          if (fromSs.length >= 16 && fromSs.length <= 128) {
            syncParam = fromSs;
            sessionStorage.removeItem('sf_pending_sync');
          }
        } catch {
          // ignore
        }
      }

      if (syncParam.length >= 16 && syncParam.length <= 128) {
        await this._persistDeviceSecret(syncParam);
        importedViaLink = true;
        url.searchParams.delete('sync');
        history.replaceState(null, '', cleanPath + (url.search || '') + cleanHash);
      }
    } catch {
      // ignore
    }

    // 2. Recover device_secret from IndexedDB or CacheStorage if browser cleared localStorage/cookie
    if (!this.deviceSecret) {
      const fromIdb = await idbGet(DEVICE_SECRET_KEY);
      if (typeof fromIdb === 'string' && fromIdb.length >= 16) {
        await this._persistDeviceSecret(fromIdb);
      }
    }
    if (!this.deviceSecret) {
      const fromCache = await cacheGetSecret();
      if (fromCache && fromCache.length >= 16) {
        await this._persistDeviceSecret(fromCache);
      }
    }

    // 3. Still brand new? Generate a silent persistent device_secret right now!
    if (!this.deviceSecret) {
      await this._persistDeviceSecret(generateDeviceSecret());
    } else {
      // Refresh all 4 persistence layers (localStorage + IndexedDB + CacheStorage + 365-day cookie)
      await this._persistDeviceSecret(this.deviceSecret);
    }

    // Also recover cached account meta from IndexedDB if needed
    if (!this.pinAccount?.hasPin) {
      const metaIdb = await idbGet(ACCOUNT_META_KEY);
      if (metaIdb && metaIdb.hasPin && metaIdb.username) {
        this.pinAccount = metaIdb;
        this.hasCloudRow = true;
      }
    }

    // 4. Silently pull cloud auto-save for this device_secret
    await this.pullAutoSave(importedViaLink);

    // 5. Legacy Email/Password session recovery (preserves existing email accounts!)
    if (!this.session?.refresh_token) {
      const legIdb = await idbGet(LEGACY_SESSION_KEY);
      if (legIdb && legIdb.refresh_token) {
        this.session = legIdb;
      }
    }
    if (this.session?.refresh_token) {
      const nowSec = Math.floor(Date.now() / 1000);
      const needsRefresh =
        !this.session.access_token || !this.session.user?.id || (this.session.expires_at || 0) < nowSec + 180;
      if (needsRefresh) {
        await this.refreshLegacySession();
      }
      if (this.isLegacyEmailSignedIn()) {
        await this.pullAndMergeLegacyProfile();
      }
    }

    this.onChange?.();
    return true;
  }

  _hasMeaningfulProgress(d = this.storage.data) {
    if (this.hasCloudRow || this.hasPinAccount()) return true;
    if (!d || typeof d !== 'object') return false;
    return Boolean(
      (d.gamesPlayed || 0) > 0 ||
        (d.bestScore || 0) > 0 ||
        (d.tokens || 0) > 0 ||
        (d.lifetimeTokens || 0) > 0 ||
        (d.purchasesCount || 0) > 0 ||
        (d.flightTimeSec || 0) > 0 ||
        d.tutorialCompleted ||
        (d.callsign && String(d.callsign).trim().length >= 2)
    );
  }

  async pullAutoSave(preferCloud = false) {
    if (!this.isConfigured() || !this.deviceSecret) return false;
    try {
      const res = await fetch(`${this._baseUrl()}/rest/v1/rpc/sf_auto_load`, {
        method: 'POST',
        headers: this._authHeaders(),
        body: JSON.stringify({ p_device_secret: this.deviceSecret }),
      });
      if (!res.ok) return false;
      const data = await res.json();
      if (!data || !data.found) {
        // Only back up brand-new device once it has actual flights/tokens/username (prevents 0-game bounce ghosts!)
        if (this._hasMeaningfulProgress(this.storage.data)) {
          await this.pushAutoSaveNow();
        }
        return true;
      }

      this.hasCloudRow = true;
      if (data.has_pin && data.username) {
        await this._persistAccountMeta({ username: data.username, hasPin: true });
      }
      if (data.save_data && typeof data.save_data === 'object') {
        if (preferCloud) {
          this.storage.mergeFromCloud({ ...data.save_data, updatedAt: Date.now() });
        } else {
          this.storage.mergeFromCloud(data.save_data);
        }
      }
      if (data.username && !this.storage.data.callsign) {
        this.storage.data.callsign = data.username;
        this.storage.save(false);
      }

      this.lastSyncedAt = data.updated_at || new Date().toISOString();
      this.syncState = 'saved';
      this.onChange?.();
      return true;
    } catch {
      return false;
    }
  }

  // Unified 1-Step Username + 4-Digit PIN (claims new username OR logs into existing username!)
  async claimOrLoginWithPin(rawUsername, rawPin) {
    if (!this.isConfigured()) return { ok: false, error: 'Cloud save not configured.' };
    const username = String(rawUsername || '').trim().slice(0, 16);
    const pin = String(rawPin || '').trim();

    if (username.length < 2) {
      return { ok: false, error: 'Username must be 2–16 characters.' };
    }
    if (!/^[0-9]{4,6}$/.test(pin)) {
      return { ok: false, error: 'PIN must be 4–6 digits (numbers only).' };
    }

    if (!this.deviceSecret) {
      await this._persistDeviceSecret(generateDeviceSecret());
    }

    try {
      const saveSnapshot = {
        ...this.storage.data,
        callsign: username,
        ...(this.deviceFp ? { deviceFp: this.deviceFp } : {}),
      };
      const res = await fetch(`${this._baseUrl()}/rest/v1/rpc/sf_claim_or_login`, {
        method: 'POST',
        headers: this._authHeaders(),
        body: JSON.stringify({
          p_username: username,
          p_pin: pin,
          p_device_secret: this.deviceSecret,
          p_save_data: saveSnapshot,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        return {
          ok: false,
          error: data?.error || data?.message || `Could not link account (${res.status})`,
        };
      }

      // Adopt the canonical device_secret returned by Supabase so this device stays linked forever!
      if (data.device_secret) {
        await this._persistDeviceSecret(data.device_secret);
      }
      this.hasCloudRow = true;
      await this._persistAccountMeta({ username: data.username || username, hasPin: true });

      if (data.mode === 'login' && data.save_data && typeof data.save_data === 'object') {
        this.storage.mergeFromCloud(data.save_data);
      }
      this.storage.data.callsign = data.username || username;
      this.storage.save(false);

      // Push merged progress right back up so both devices stay in sync
      await this.pushAutoSaveNow();
      this.lastSyncedAt = data.updated_at || new Date().toISOString();
      this.syncState = 'saved';
      this.onChange?.();

      return { ok: true, mode: data.mode || 'created', username: data.username || username };
    } catch (err) {
      return { ok: false, error: err?.message || 'Network error — please try again.' };
    }
  }

  // Switch account / unlink this device (creates fresh silent device_secret without deleting cloud data!)
  async switchDeviceAccount() {
    if (this.isLegacyEmailSignedIn()) {
      await this.signOutLegacy();
    }
    this.hasCloudRow = false;
    await this._persistAccountMeta({ username: '', hasPin: false });
    await this._persistDeviceSecret(generateDeviceSecret());
    this.lastSyncedAt = null;
    this.syncState = 'idle';
    this.onChange?.();
  }

  // --- Silent Background Auto-Sync (runs on EVERY save!) ---
  scheduleSync() {
    if (!this.isConfigured()) return;
    if (this.syncTimer) clearTimeout(this.syncTimer);
    this.syncTimer = setTimeout(() => {
      this.syncTimer = null;
      this.pushProfileNow(false);
    }, 600);
  }

  async pushProfileNow(keepalive = false) {
    if (!this.isConfigured()) return false;
    let ok = false;
    if (this.deviceSecret) {
      ok = await this.pushAutoSaveNow(keepalive);
    }
    if (this.isLegacyEmailSignedIn()) {
      const legOk = await this.pushLegacyProfileNow(keepalive);
      ok = ok || legOk;
    }
    return ok;
  }

  async pushAutoSaveNow(keepalive = false) {
    if (!this.isConfigured() || !this.deviceSecret) return false;
    const d = this.storage.data;
    // Skip creating brand-new empty guest rows on menu bounces / before PIN login!
    if (!this._hasMeaningfulProgress(d)) {
      return false;
    }
    this.syncState = 'syncing';
    const savePayload = this.deviceFp ? { ...d, deviceFp: this.deviceFp } : d;
    const payload = {
      p_device_secret: this.deviceSecret,
      p_username: this.pinAccount?.username || d.callsign || '',
      p_tokens: Math.max(0, Math.floor(d.tokens || 0)),
      p_best_score: Math.max(0, Math.floor(d.bestScore || 0)),
      p_best_clouds: Math.max(0, Math.floor(d.bestClouds || 0)),
      p_save_data: savePayload,
    };

    try {
      const res = await fetch(`${this._baseUrl()}/rest/v1/rpc/sf_auto_save`, {
        method: 'POST',
        keepalive,
        headers: this._authHeaders(),
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        this.hasCloudRow = true;
        this.lastSyncedAt = new Date().toISOString();
        this.syncState = 'saved';
        return true;
      }
      this.syncState = 'error';
      return false;
    } catch {
      this.syncState = 'error';
      return false;
    }
  }

  // --- Legacy Email / Password Support (for anyone who already created an email account) ---
  async refreshLegacySession() {
    if (!this.isConfigured() || !this.session?.refresh_token) return false;
    try {
      const res = await fetch(`${this._baseUrl()}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: this._authHeaders(),
        body: JSON.stringify({ refresh_token: this.session.refresh_token }),
      });
      if (!res.ok) {
        if (res.status === 400 || res.status === 401) {
          await this._saveLegacySession(null);
        }
        return false;
      }
      const data = await res.json();
      if (!data.access_token) return false;
      await this._saveLegacySession(data);
      return true;
    } catch {
      return false;
    }
  }

  async _ensureFreshLegacyToken() {
    if (!this.session?.refresh_token) return false;
    const nowSec = Math.floor(Date.now() / 1000);
    if (!this.session.access_token || (this.session.expires_at || 0) < nowSec + 60) {
      return this.refreshLegacySession();
    }
    return true;
  }

  async signIn(email, password) {
    if (!this.isConfigured()) return { ok: false, error: 'Cloud save not configured.' };
    try {
      const res = await fetch(`${this._baseUrl()}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: this._authHeaders(),
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.access_token) {
        return { ok: false, error: data.error_description || data.msg || data.message || 'Invalid email or password.' };
      }
      await this._saveLegacySession(data);
      await this.pullAndMergeLegacyProfile();
      await this.pushProfileNow();
      this.onChange?.();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err?.message || 'Network error' };
    }
  }

  async signOutLegacy() {
    if (this.session?.access_token && this.isConfigured()) {
      try {
        await fetch(`${this._baseUrl()}/auth/v1/logout`, {
          method: 'POST',
          headers: this._authHeaders(this.session.access_token),
        });
      } catch {
        // ignore
      }
    }
    await this._saveLegacySession(null);
  }

  async pullAndMergeLegacyProfile() {
    if (!(await this._ensureFreshLegacyToken()) || !this.session?.user?.id) return false;
    try {
      const uid = encodeURIComponent(this.session.user.id);
      const res = await fetch(`${this._baseUrl()}/rest/v1/swishfish_profiles?user_id=eq.${uid}&select=*`, {
        method: 'GET',
        headers: this._authHeaders(this.session.access_token),
      });
      if (!res.ok) return false;
      const rows = await res.json();
      if (!Array.isArray(rows) || rows.length === 0) {
        await this.pushLegacyProfileNow();
        return true;
      }
      const cloud = rows[0].save_data || {};
      this.storage.mergeFromCloud(cloud);
      this.lastSyncedAt = rows[0].updated_at || new Date().toISOString();
      this.syncState = 'saved';
      this.onChange?.();
      return true;
    } catch {
      return false;
    }
  }

  async pushLegacyProfileNow(keepalive = false) {
    if (!this.isConfigured() || !this.session?.user?.id) return false;
    if (!keepalive && !(await this._ensureFreshLegacyToken())) return false;
    if (!this.session?.access_token) return false;

    const d = this.storage.data;
    const payload = {
      user_id: this.session.user.id,
      callsign: d.callsign || '',
      tokens: Math.max(0, Math.floor(d.tokens || 0)),
      best_score: Math.max(0, Math.floor(d.bestScore || 0)),
      best_clouds: Math.max(0, Math.floor(d.bestClouds || 0)),
      save_data: d,
      updated_at: new Date().toISOString(),
    };

    try {
      const res = await fetch(`${this._baseUrl()}/rest/v1/swishfish_profiles?on_conflict=user_id`, {
        method: 'POST',
        keepalive,
        headers: {
          ...this._authHeaders(this.session.access_token),
          Prefer: 'resolution=merge-duplicates,return=minimal',
        },
        body: JSON.stringify(payload),
      });
      return res.ok;
    } catch {
      return false;
    }
  }
}
