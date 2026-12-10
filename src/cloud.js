// SwishFish: The Plane Game — Zero-Dependency Supabase Auth & Cloud Save Client
// Supports guest-first play, optional account creation/login, automatic silent re-login
// on return visits (localStorage + persistent cookie backup), and safe cloud progress merge.

import { SUPABASE_CONFIG, isLeaderboardConfigured } from './config.js';

const SESSION_KEY = 'swishfish_auth_session_v1';
const COOKIE_NAME = 'sf_session_rt';

function setCookie(name, val, days = 365) {
  try {
    const exp = new Date(Date.now() + days * 86400000).toUTCString();
    const secure = location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${name}=${encodeURIComponent(val)}; expires=${exp}; path=/; SameSite=Lax${secure}`;
  } catch {
    // ignore cookie errors in sandboxed iframes
  }
}

function getCookie(name) {
  try {
    const prefix = `${name}=`;
    const parts = document.cookie.split(';');
    for (const raw of parts) {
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

export class CloudAccountClient {
  constructor(storage) {
    this.storage = storage;
    this.session = this._loadSession();
    this.syncTimer = null;
    this.lastSyncedAt = null;
    this.syncState = 'idle'; // 'idle' | 'syncing' | 'saved' | 'error'
    this.onChange = null;
  }

  isConfigured() {
    return isLeaderboardConfigured();
  }

  isSignedIn() {
    return Boolean(this.session && this.session.access_token && this.session.user?.id);
  }

  getUser() {
    return this.session?.user || null;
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

  _loadSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.refresh_token) return parsed;
      }
    } catch {
      // ignore
    }
    // Fallback: recover refresh token from persistent cookie if Safari cleared localStorage!
    const rt = getCookie(COOKIE_NAME);
    if (rt) {
      return { refresh_token: rt, access_token: '', expires_at: 0, user: null };
    }
    return null;
  }

  _saveSession(sess) {
    this.session = sess;
    if (!sess) {
      try {
        localStorage.removeItem(SESSION_KEY);
      } catch {
        // ignore
      }
      deleteCookie(COOKIE_NAME);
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
      localStorage.setItem(SESSION_KEY, JSON.stringify(clean));
    } catch {
      // ignore
    }
    if (clean.refresh_token) {
      setCookie(COOKIE_NAME, clean.refresh_token, 365);
    }
  }

  // Silently restore & refresh login when player returns to swishfish.com
  async initAutoLogin() {
    if (!this.isConfigured() || !this.session?.refresh_token) return false;
    const nowSec = Math.floor(Date.now() / 1000);
    const needsRefresh = !this.session.access_token || !this.session.user?.id || (this.session.expires_at || 0) < nowSec + 180;

    if (needsRefresh) {
      const ok = await this.refreshSession();
      if (!ok) return false;
    }

    await this.pullAndMergeProfile();
    this.onChange?.();
    return true;
  }

  async refreshSession() {
    if (!this.isConfigured() || !this.session?.refresh_token) return false;
    try {
      const res = await fetch(`${this._baseUrl()}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: this._authHeaders(),
        body: JSON.stringify({ refresh_token: this.session.refresh_token }),
      });
      if (!res.ok) {
        if (res.status === 400 || res.status === 401) {
          this._saveSession(null);
        }
        return false;
      }
      const data = await res.json();
      if (!data.access_token) return false;
      this._saveSession(data);
      return true;
    } catch {
      return false;
    }
  }

  async _ensureFreshToken() {
    if (!this.session?.refresh_token) return false;
    const nowSec = Math.floor(Date.now() / 1000);
    if (!this.session.access_token || (this.session.expires_at || 0) < nowSec + 60) {
      return this.refreshSession();
    }
    return true;
  }

  async signUp(email, password, callsign) {
    if (!this.isConfigured()) return { ok: false, error: 'Cloud save not configured.' };
    try {
      const res = await fetch(`${this._baseUrl()}/auth/v1/signup`, {
        method: 'POST',
        headers: this._authHeaders(),
        body: JSON.stringify({
          email: email.trim(),
          password,
          data: { callsign: callsign || '' },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { ok: false, error: data.msg || data.error_description || data.message || `Sign up failed (${res.status})` };
      }

      if (callsign && callsign.length >= 2) {
        this.storage.data.callsign = callsign;
        this.storage.save();
      }

      // If email confirmation is disabled, Supabase returns an active session right away
      if (data.access_token && data.refresh_token) {
        this._saveSession(data);
        await this.pushProfileNow();
        this.onChange?.();
        return { ok: true, needsConfirm: false };
      }

      // If email confirmation is enabled in Supabase project settings
      return {
        ok: true,
        needsConfirm: true,
        message: 'Check your email to confirm your account, then sign in! (Your guest wallet is saved locally until you sign in.)',
      };
    } catch (err) {
      return { ok: false, error: err?.message || 'Network error' };
    }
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
      this._saveSession(data);
      await this.pullAndMergeProfile();
      await this.pushProfileNow();
      this.onChange?.();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err?.message || 'Network error' };
    }
  }

  async signOut() {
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
    this._saveSession(null);
    this.lastSyncedAt = null;
    this.syncState = 'idle';
    this.onChange?.();
  }

  // Pull cloud profile & safely merge with any guest progress earned before sign-in
  async pullAndMergeProfile() {
    if (!(await this._ensureFreshToken()) || !this.session?.user?.id) return false;
    try {
      const uid = encodeURIComponent(this.session.user.id);
      const res = await fetch(`${this._baseUrl()}/rest/v1/swishfish_profiles?user_id=eq.${uid}&select=*`, {
        method: 'GET',
        headers: this._authHeaders(this.session.access_token),
      });
      if (!res.ok) return false;
      const rows = await res.json();
      if (!Array.isArray(rows) || rows.length === 0) {
        // Brand-new cloud account: upload current local guest progress immediately!
        await this.pushProfileNow();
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

  scheduleSync() {
    if (!this.isSignedIn() || !this.isConfigured()) return;
    if (this.syncTimer) clearTimeout(this.syncTimer);
    this.syncTimer = setTimeout(() => {
      this.syncTimer = null;
      this.pushProfileNow();
    }, 650);
  }

  async pushProfileNow(keepalive = false) {
    if (!this.isConfigured() || !this.session?.user?.id) return false;
    if (!keepalive && !(await this._ensureFreshToken())) return false;
    if (!this.session?.access_token) return false;

    this.syncState = 'syncing';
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
      if (res.ok) {
        this.lastSyncedAt = payload.updated_at;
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
}
