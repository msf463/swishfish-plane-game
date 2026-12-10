// SwishFish: The Plane Game — Zero-Dependency Supabase Global Leaderboard Client

import { SUPABASE_CONFIG, isLeaderboardConfigured } from './config.js';

export class LeaderboardClient {
  constructor(storage) {
    this.storage = storage;
    this.cache = {
      all_time: null,
      weekly: null,
      clouds: null,
    };
  }

  isConfigured() {
    return isLeaderboardConfigured();
  }

  _headers() {
    return {
      apikey: SUPABASE_CONFIG.anonKey,
      Authorization: `Bearer ${SUPABASE_CONFIG.anonKey}`,
      'Content-Type': 'application/json',
    };
  }

  _rpcUrl(fnName) {
    const base = SUPABASE_CONFIG.url.replace(/\/+$/, '');
    return `${base}/rest/v1/rpc/${fnName}`;
  }

  sanitizeCallsign(raw) {
    return String(raw || '')
      .trim()
      .replace(/[^a-zA-Z0-9 _-]/g, '')
      .replace(/\s+/g, ' ')
      .slice(0, 16);
  }

  async fetchBoard(scope = 'all_time', limit = 50) {
    if (!this.isConfigured()) {
      return { ok: false, unconfigured: true, rows: [] };
    }
    try {
      const res = await fetch(this._rpcUrl('get_swishfish_leaderboard'), {
        method: 'POST',
        headers: this._headers(),
        body: JSON.stringify({ p_scope: scope, p_limit: limit }),
      });
      if (!res.ok) {
        const msg = await res.text();
        return { ok: false, error: msg || `HTTP ${res.status}`, rows: [] };
      }
      const rows = await res.json();
      this.cache[scope] = rows;
      return { ok: true, rows: Array.isArray(rows) ? rows : [] };
    } catch (err) {
      return { ok: false, error: err?.message || 'Network error', rows: [] };
    }
  }

  async submitScore({ score, clouds, character, speedMode, controlMode }) {
    if (!this.isConfigured()) {
      return { ok: false, unconfigured: true };
    }
    const callsign = this.sanitizeCallsign(this.storage.data.callsign);
    if (!callsign || callsign.length < 2) {
      return { ok: false, needsCallsign: true };
    }
    if (!score || score <= 0) {
      return { ok: false, error: 'Score must be greater than 0' };
    }
    try {
      const res = await fetch(this._rpcUrl('submit_swishfish_score'), {
        method: 'POST',
        headers: this._headers(),
        body: JSON.stringify({
          p_player_id: this.storage.getPlayerId(),
          p_callsign: callsign,
          p_score: Math.floor(score),
          p_clouds: Math.max(0, Math.floor(clouds || 0)),
          p_character: character || 'Plane',
          p_speed_mode: speedMode ? 1 : 0,
          p_control_mode: controlMode ? 1 : 0,
        }),
      });
      if (!res.ok) {
        const msg = await res.text();
        return { ok: false, error: msg || `HTTP ${res.status}` };
      }
      const data = await res.json();
      const row = Array.isArray(data) ? data[0] : data;
      return {
        ok: true,
        rank: row?.all_time_rank || null,
        bestScore: row?.best_score || score,
      };
    } catch (err) {
      return { ok: false, error: err?.message || 'Network error' };
    }
  }
}
