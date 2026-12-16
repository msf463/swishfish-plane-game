// SwishFish Command Center — Zero-Dependency Admin Analytics Dashboard
// Authenticates strictly via Supabase SECURITY DEFINER RPCs (bcrypt + 30-day SHA-256 session token).

import { SUPABASE_CONFIG, isLeaderboardConfigured } from './config.js';

const SESSION_LS_KEY = 'swishfish_admin_session_v1';
const SESSION_SS_KEY = 'swishfish_admin_session_tmp_v1';

const AIRCRAFT_META = {
  Plane: { label: 'Wishe Plane', icon: '✈️', color: '#ef4444' },
  Balloon: { label: 'Balloon', icon: '🎈', color: '#facc15' },
  Unidentified: { label: 'Unidentified UFO', icon: '🛸', color: '#a78bfa' },
  Pinkie: { label: 'Pretty In Pink', icon: '🩷', color: '#f472b6' },
  Sleigh: { label: "Santa's Sleigh", icon: '🛷', color: '#34d399' },
  Dragon: { label: 'Pixel Dragon', icon: '🐉', color: '#22c55e' },
};

const UPGRADE_LABELS = [
  ['jetJump', 'Jet Jump'],
  ['smallPlane', 'Small Plane'],
  ['windControl', 'Wind Control'],
  ['powerPack', 'Power Pack'],
  ['coolDown', 'Cool Down'],
];

const METRIC_META = {
  games: {
    label: 'Games Played',
    unit: 'games',
    color: '#38bdf8',
    colorTop: '#7dd3fc',
    extract: (d) => Number(d.games) || 0,
    format: (v) => `${Math.round(v).toLocaleString()} games`,
  },
  play_min: {
    label: 'Active Minutes',
    unit: 'min',
    color: '#facc15',
    colorTop: '#fef08a',
    extract: (d) => Math.round(((Number(d.play_sec) || 0) / 60) * 10) / 10,
    format: (v) => `${v >= 10 ? Math.round(v) : v.toFixed(1)} min`,
  },
  active_pilots: {
    label: 'Active Pilots',
    unit: 'pilots',
    color: '#34d399',
    colorTop: '#6ee7b7',
    extract: (d) => Number(d.active_pilots) || 0,
    format: (v) => `${Math.round(v).toLocaleString()} pilots`,
  },
  lb_runs: {
    label: 'Leaderboard Runs',
    unit: 'runs',
    color: '#fb7185',
    colorTop: '#fda4af',
    extract: (d) => Number(d.lb_runs) || 0,
    format: (v) => `${Math.round(v).toLocaleString()} runs`,
  },
};

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDuration(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  if (s === 0) return '0m';
  if (s < 60) return `${s}s`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h >= 100) return `${h.toLocaleString()}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function formatRelativeTime(iso) {
  if (!iso) return '—';
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return '—';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 86400 * 7) return `${Math.floor(diffSec / 86400)}d ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function formatShortDay(ymd) {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return ymd || '';
  const [, m, d] = ymd.split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[(m || 1) - 1]} ${d}`;
}

function sumUpgrades(upg) {
  if (!upg || typeof upg !== 'object') return 0;
  return UPGRADE_LABELS.reduce((acc, [id]) => acc + Math.max(0, Math.min(5, Number(upg[id]) || 0)), 0);
}

async function callRpc(fnName, payload) {
  if (!isLeaderboardConfigured()) {
    return { ok: false, error: 'Supabase is not configured in src/config.js.' };
  }
  const base = SUPABASE_CONFIG.url.replace(/\/+$/, '');
  try {
    const res = await fetch(`${base}/rest/v1/rpc/${fnName}`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_CONFIG.anonKey,
        Authorization: `Bearer ${SUPABASE_CONFIG.anonKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload || {}),
    });

    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }

    if (res.status === 404 || data?.code === 'PGRST202') {
      return {
        ok: false,
        missingSql: true,
        error: 'Admin backend SQL has not been installed in Supabase yet.',
      };
    }

    if (!res.ok) {
      return {
        ok: false,
        error: data?.message || data?.error || `HTTP ${res.status}`,
      };
    }

    return data && typeof data === 'object' ? data : { ok: true, data };
  } catch (err) {
    return { ok: false, error: err?.message || 'Network error reaching Supabase.' };
  }
}

function isGhostPilotRow(p) {
  if (!p) return false;
  if (typeof p.is_ghost === 'boolean') return p.is_ghost;
  const hasName = Boolean(p.name && p.name !== 'Guest Pilot');
  return (
    !p.has_pin &&
    !hasName &&
    (Number(p.games_played) || 0) === 0 &&
    (Number(p.best_score) || 0) === 0 &&
    (Number(p.tokens) || 0) === 0 &&
    (Number(p.lifetime_tokens) || 0) === 0 &&
    (Number(p.purchases_count) || 0) === 0 &&
    (Number(p.flight_time_sec) || 0) === 0
  );
}

function consolidatePilots(rawPilots) {
  const list = Array.isArray(rawPilots) ? rawPilots : [];
  const ghosts = [];
  const groups = new Map();

  for (const p of list) {
    if (isGhostPilotRow(p)) {
      ghosts.push(p);
      continue;
    }
    const cleanName = String(p.name || '').trim();
    const hasRealName = cleanName.length > 0 && cleanName.toLowerCase() !== 'guest pilot';
    const key = hasRealName
      ? `name:${cleanName.toLowerCase()}`
      : p.device_fp
      ? `fp:${p.device_fp}`
      : `id:${p.id}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(p);
  }

  const merged = [];
  let duplicateRowsCount = 0;

  for (const rows of groups.values()) {
    if (rows.length === 1) {
      merged.push({ ...rows[0], _mergedCount: 1, _mergedIds: [rows[0].id] });
      continue;
    }
    duplicateRowsCount += rows.length - 1;

    // Sort primary first: PIN-claimed > highest best_score > most games > most recently updated
    const sorted = [...rows].sort((a, b) => {
      if (Boolean(b.has_pin) !== Boolean(a.has_pin)) return b.has_pin ? 1 : -1;
      const scoreDiff = (Number(b.best_score) || 0) - (Number(a.best_score) || 0);
      if (scoreDiff !== 0) return scoreDiff;
      const gDiff = (Number(b.games_played) || 0) - (Number(a.games_played) || 0);
      if (gDiff !== 0) return gDiff;
      return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    });

    const primary = sorted[0];
    const ownedCharacters = { ...(primary.owned_characters || { Plane: true }) };
    const upgrades = { ...(primary.upgrades || {}) };
    const dailyStats = {};
    let gamesPlayed = Number(primary.games_played) || 0;
    let playTimeSec = Number(primary.play_time_sec) || 0;
    let flightTimeSec = Number(primary.flight_time_sec) || 0;
    let bestScore = Number(primary.best_score) || 0;
    let bestClouds = Number(primary.best_clouds) || 0;
    let lifetimeTokens = Number(primary.lifetime_tokens) || 0;
    let purchasesCount = Number(primary.purchases_count) || 0;
    let trophiesCount = Number(primary.trophies_count) || 0;
    let christmasOwned = Boolean(primary.christmas_owned);
    let christmasEnabled = Boolean(primary.christmas_enabled);
    let retroOwned = Boolean(primary.retro_owned);
    let retroEnabled = Boolean(primary.retro_enabled);
    let spaceUnlocked = Boolean(primary.space_unlocked);
    let tutorialCompleted = Boolean(primary.tutorial_completed);
    let createdAt = primary.created_at;
    let updatedAt = primary.updated_at;

    const addDaily = (ds, mode = 'sum') => {
      if (!ds || typeof ds !== 'object') return;
      for (const [day, val] of Object.entries(ds)) {
        if (!val || typeof val !== 'object') continue;
        const cur = dailyStats[day] || { g: 0, p: 0, f: 0 };
        const g = Number(val.g) || 0;
        const pSec = Number(val.p) || 0;
        const fSec = Number(val.f) || 0;
        dailyStats[day] =
          mode === 'max'
            ? { g: Math.max(cur.g, g), p: Math.max(cur.p, pSec), f: Math.max(cur.f, fSec) }
            : { g: cur.g + g, p: cur.p + pSec, f: cur.f + fSec };
      }
    };
    addDaily(primary.daily_stats, 'sum');

    for (let i = 1; i < sorted.length; i++) {
      const r = sorted[i];
      const rGames = Number(r.games_played) || 0;
      const rScore = Number(r.best_score) || 0;
      const rPlay = Number(r.play_time_sec) || 0;
      const rFlight = Number(r.flight_time_sec) || 0;

      // Avoid double-summing if a secondary row is an exact snapshot clone of the primary row
      const looksLikeClone =
        rGames > 0 &&
        rScore > 0 &&
        rGames === (Number(primary.games_played) || 0) &&
        rScore === (Number(primary.best_score) || 0);

      if (!looksLikeClone) {
        gamesPlayed += rGames;
        playTimeSec += rPlay;
        flightTimeSec += rFlight;
        purchasesCount += Number(r.purchases_count) || 0;
        addDaily(r.daily_stats, 'sum');
      } else {
        playTimeSec = Math.max(playTimeSec, rPlay);
        flightTimeSec = Math.max(flightTimeSec, rFlight);
        addDaily(r.daily_stats, 'max');
      }

      bestScore = Math.max(bestScore, rScore);
      bestClouds = Math.max(bestClouds, Number(r.best_clouds) || 0);
      lifetimeTokens = Math.max(lifetimeTokens, Number(r.lifetime_tokens) || 0);
      trophiesCount = Math.max(trophiesCount, Number(r.trophies_count) || 0);
      christmasOwned = christmasOwned || Boolean(r.christmas_owned);
      christmasEnabled = christmasEnabled || Boolean(r.christmas_enabled);
      retroOwned = retroOwned || Boolean(r.retro_owned);
      retroEnabled = retroEnabled || Boolean(r.retro_enabled);
      spaceUnlocked = spaceUnlocked || Boolean(r.space_unlocked);
      tutorialCompleted = tutorialCompleted || Boolean(r.tutorial_completed);

      for (const [ch, owned] of Object.entries(r.owned_characters || {})) {
        if (owned) ownedCharacters[ch] = true;
      }
      for (const [u, lvl] of Object.entries(r.upgrades || {})) {
        upgrades[u] = Math.max(Number(upgrades[u]) || 0, Number(lvl) || 0);
      }
      if (r.created_at && (!createdAt || new Date(r.created_at) < new Date(createdAt))) {
        createdAt = r.created_at;
      }
      if (r.updated_at && (!updatedAt || new Date(r.updated_at) > new Date(updatedAt))) {
        updatedAt = r.updated_at;
      }
    }

    merged.push({
      ...primary,
      games_played: gamesPlayed,
      play_time_sec: playTimeSec,
      flight_time_sec: flightTimeSec,
      best_score: bestScore,
      best_clouds: bestClouds,
      lifetime_tokens: lifetimeTokens,
      purchases_count: purchasesCount,
      trophies_count: trophiesCount,
      owned_characters: ownedCharacters,
      upgrades,
      daily_stats: dailyStats,
      christmas_owned: christmasOwned,
      christmas_enabled: christmasEnabled,
      retro_owned: retroOwned,
      retro_enabled: retroEnabled,
      space_unlocked: spaceUnlocked,
      tutorial_completed: tutorialCompleted,
      created_at: createdAt,
      updated_at: updatedAt,
      _mergedCount: sorted.length,
      _mergedIds: sorted.map((r) => r.id),
    });
  }

  return { merged, ghosts, duplicateRowsCount };
}

class AdminPortal {
  constructor() {
    this.token = this._loadToken();
    this.days = 30;
    this.metric = 'games';
    this.pilotFilter = 'all';
    this.pilotSort = 'updated';
    this.pilotSearch = '';
    this.showGhosts = false;
    this.data = null;
    this._consolidated = { merged: [], ghosts: [], duplicateRowsCount: 0 };
    this._renderedPilots = [];
    this.confirmDeleteId = null;
    this.confirmDeletePilotId = null;
    this.activeModalPilot = null;
    this.toastTimer = null;
    this.resizeTimer = null;

    this.el = {
      viewAuth: document.getElementById('viewAuth'),
      viewDashboard: document.getElementById('viewDashboard'),
      loginForm: document.getElementById('loginForm'),
      adminPasswordInput: document.getElementById('adminPasswordInput'),
      togglePwVis: document.getElementById('togglePwVis'),
      rememberCheck: document.getElementById('rememberCheck'),
      authError: document.getElementById('authError'),
      loginSubmitBtn: document.getElementById('loginSubmitBtn'),
      setupBox: document.getElementById('setupBox'),
      copySqlBtn: document.getElementById('copySqlBtn'),

      livePill: document.getElementById('livePill'),
      lastUpdatedLabel: document.getElementById('lastUpdatedLabel'),
      refreshBtn: document.getElementById('refreshBtn'),
      exportCsvBtn: document.getElementById('exportCsvBtn'),
      openPwModalBtn: document.getElementById('openPwModalBtn'),
      logoutBtn: document.getElementById('logoutBtn'),

      kpiGames: document.getElementById('kpiGames'),
      kpiGamesSub: document.getElementById('kpiGamesSub'),
      kpiTime: document.getElementById('kpiTime'),
      kpiTimeSub: document.getElementById('kpiTimeSub'),
      kpiPilots: document.getElementById('kpiPilots'),
      kpiPilotsSub: document.getElementById('kpiPilotsSub'),
      kpiHighScore: document.getElementById('kpiHighScore'),
      kpiHighScoreSub: document.getElementById('kpiHighScoreSub'),

      chartSubtitle: document.getElementById('chartSubtitle'),
      chartTotalChip: document.getElementById('chartTotalChip'),
      chartPeakChip: document.getElementById('chartPeakChip'),
      chartAvgChip: document.getElementById('chartAvgChip'),
      chartContainer: document.getElementById('chartContainer'),
      chartHoverBar: document.getElementById('chartHoverBar'),

      fleetBars: document.getElementById('fleetBars'),
      featurePills: document.getElementById('featurePills'),

      pilotsCountBadge: document.getElementById('pilotsCountBadge'),
      pilotSearch: document.getElementById('pilotSearch'),
      pilotSort: document.getElementById('pilotSort'),
      pilotFilterRow: document.getElementById('pilotFilterRow'),
      ghostBanner: document.getElementById('ghostBanner'),
      ghostBannerText: document.getElementById('ghostBannerText'),
      toggleGhostsBtn: document.getElementById('toggleGhostsBtn'),
      cleanupGuestsBtn: document.getElementById('cleanupGuestsBtn'),
      pilotsTableBody: document.getElementById('pilotsTableBody'),
      pilotsCardList: document.getElementById('pilotsCardList'),

      runsCountBadge: document.getElementById('runsCountBadge'),
      runsTableBody: document.getElementById('runsTableBody'),
      runsCardList: document.getElementById('runsCardList'),

      pilotModal: document.getElementById('pilotModal'),
      pilotModalTitle: document.getElementById('pilotModalTitle'),
      pilotModalBadges: document.getElementById('pilotModalBadges'),
      pilotModalBody: document.getElementById('pilotModalBody'),
      closePilotModal: document.getElementById('closePilotModal'),

      passwordModal: document.getElementById('passwordModal'),
      closePwModal: document.getElementById('closePwModal'),
      changePwForm: document.getElementById('changePwForm'),
      curPwInput: document.getElementById('curPwInput'),
      newPwInput: document.getElementById('newPwInput'),
      confirmPwInput: document.getElementById('confirmPwInput'),
      changePwMsg: document.getElementById('changePwMsg'),
      changePwSubmit: document.getElementById('changePwSubmit'),

      toast: document.getElementById('admToast'),
    };

    this._bindEvents();
    this._boot();
  }

  _loadToken() {
    try {
      return localStorage.getItem(SESSION_LS_KEY) || sessionStorage.getItem(SESSION_SS_KEY) || '';
    } catch {
      return '';
    }
  }

  _saveToken(token, remember) {
    this.token = token || '';
    try {
      localStorage.removeItem(SESSION_LS_KEY);
      sessionStorage.removeItem(SESSION_SS_KEY);
      if (token) {
        if (remember) localStorage.setItem(SESSION_LS_KEY, token);
        else sessionStorage.setItem(SESSION_SS_KEY, token);
      }
    } catch {
      // ignore
    }
  }

  _bindEvents() {
    this.el.togglePwVis.addEventListener('click', () => {
      const isPw = this.el.adminPasswordInput.type === 'password';
      this.el.adminPasswordInput.type = isPw ? 'text' : 'password';
      this.el.togglePwVis.textContent = isPw ? 'Hide' : 'Show';
    });

    this.el.loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      this._handleLogin();
    });

    this.el.copySqlBtn.addEventListener('click', () => this._copyAdminSql());

    document.querySelectorAll('[data-days]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = Number(btn.dataset.days) || 30;
        if (next === this.days) return;
        this.days = next;
        document.querySelectorAll('[data-days]').forEach((b) => b.classList.toggle('active', b === btn));
        this.loadDashboard();
      });
    });

    document.querySelectorAll('[data-metric]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.metric = btn.dataset.metric || 'games';
        document.querySelectorAll('[data-metric]').forEach((b) => b.classList.toggle('active', b === btn));
        this._renderDailyChart();
      });
    });

    this.el.refreshBtn.addEventListener('click', () => this.loadDashboard(true));
    this.el.exportCsvBtn.addEventListener('click', () => this._exportPilotsCsv());
    this.el.openPwModalBtn.addEventListener('click', () => this._openPasswordModal());
    this.el.logoutBtn.addEventListener('click', () => this._handleLogout());

    this.el.toggleGhostsBtn?.addEventListener('click', () => {
      this.showGhosts = !this.showGhosts;
      this._renderPilotsTable();
    });

    this.el.cleanupGuestsBtn?.addEventListener('click', () => this._handleCleanupGuests());

    this.el.pilotSearch.addEventListener('input', () => {
      this.pilotSearch = this.el.pilotSearch.value.trim().toLowerCase();
      this._renderPilotsTable();
    });

    this.el.pilotSort.addEventListener('change', () => {
      this.pilotSort = this.el.pilotSort.value;
      this._renderPilotsTable();
    });

    this.el.pilotFilterRow.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-filter]');
      if (!btn) return;
      this.pilotFilter = btn.dataset.filter;
      this.el.pilotFilterRow.querySelectorAll('[data-filter]').forEach((b) => b.classList.toggle('active', b === btn));
      this._renderPilotsTable();
    });

    const onPilotPick = (e) => {
      const row = e.target.closest('[data-pilot-id]');
      if (!row || !this.data) return;
      const pilot =
        (this._renderedPilots || []).find((p) => String(p.id) === row.dataset.pilotId) ||
        (this.data.pilots || []).find((p) => String(p.id) === row.dataset.pilotId);
      if (pilot) this._openPilotModal(pilot);
    };
    this.el.pilotsTableBody.addEventListener('click', onPilotPick);
    this.el.pilotsCardList?.addEventListener('click', onPilotPick);

    const onRunAction = (e) => {
      const btn = e.target.closest('[data-del-run]');
      if (!btn) return;
      this._handleDeleteRun(btn.dataset.delRun);
    };
    this.el.runsTableBody.addEventListener('click', onRunAction);
    this.el.runsCardList?.addEventListener('click', onRunAction);

    this.el.pilotModalBody.addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-del-pilot]');
      if (!delBtn) return;
      this._handleDeletePilot(delBtn.dataset.delPilot);
    });

    this.el.closePilotModal.addEventListener('click', () => this.el.pilotModal.classList.add('adm-hidden'));
    this.el.pilotModal.addEventListener('click', (e) => {
      if (e.target === this.el.pilotModal) this.el.pilotModal.classList.add('adm-hidden');
    });

    this.el.closePwModal.addEventListener('click', () => this.el.passwordModal.classList.add('adm-hidden'));
    this.el.passwordModal.addEventListener('click', (e) => {
      if (e.target === this.el.passwordModal) this.el.passwordModal.classList.add('adm-hidden');
    });

    this.el.changePwForm.addEventListener('submit', (e) => {
      e.preventDefault();
      this._handleChangePassword();
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.el.pilotModal.classList.add('adm-hidden');
        this.el.passwordModal.classList.add('adm-hidden');
      }
    });

    window.addEventListener('resize', () => {
      if (!this.data) return;
      clearTimeout(this.resizeTimer);
      this.resizeTimer = setTimeout(() => this._renderDailyChart(), 150);
    });
  }

  async _boot() {
    if (this.token) {
      this._showDashboard();
      const ok = await this.loadDashboard();
      if (!ok && !this.token) {
        this._showAuth();
      }
    } else {
      this._showAuth();
    }
  }

  _showAuth(errorMsg = '', showSetup = false) {
    this.el.viewDashboard.classList.add('adm-hidden');
    this.el.viewAuth.classList.remove('adm-hidden');
    if (errorMsg) {
      this.el.authError.textContent = errorMsg;
      this.el.authError.classList.remove('adm-hidden');
    } else {
      this.el.authError.classList.add('adm-hidden');
    }
    this.el.setupBox.classList.toggle('adm-hidden', !showSetup);
    setTimeout(() => this.el.adminPasswordInput?.focus(), 40);
  }

  _showDashboard() {
    this.el.viewAuth.classList.add('adm-hidden');
    this.el.viewDashboard.classList.remove('adm-hidden');
  }

  _showToast(msg) {
    this.el.toast.textContent = msg;
    this.el.toast.classList.remove('adm-hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.el.toast.classList.add('adm-hidden'), 3200);
  }

  async _handleLogin() {
    const pw = this.el.adminPasswordInput.value;
    if (!pw) return;
    this.el.loginSubmitBtn.disabled = true;
    this.el.loginSubmitBtn.textContent = 'Signing in...';
    this.el.authError.classList.add('adm-hidden');

    const res = await callRpc('sf_admin_login', { p_password: pw });
    this.el.loginSubmitBtn.disabled = false;
    this.el.loginSubmitBtn.textContent = 'Sign In to Dashboard';

    if (res.missingSql) {
      this._showAuth(res.error, true);
      return;
    }
    if (!res.ok || !res.session_token) {
      this._showAuth(res.error || 'Could not sign in.', false);
      return;
    }

    this.el.adminPasswordInput.value = '';
    this._saveToken(res.session_token, this.el.rememberCheck.checked);
    this._showDashboard();
    await this.loadDashboard();
  }

  async _handleLogout() {
    const tok = this.token;
    this._saveToken('', false);
    this.data = null;
    this._showAuth();
    if (tok) {
      callRpc('sf_admin_logout', { p_session_token: tok }).catch(() => {});
    }
  }

  async _copyAdminSql() {
    try {
      const res = await fetch('./supabase/admin.sql', { cache: 'no-store' });
      if (!res.ok) throw new Error('Could not load supabase/admin.sql');
      const sql = await res.text();
      await navigator.clipboard.writeText(sql);
      this.el.copySqlBtn.textContent = 'Copied ✓';
      this._showToast('Copied supabase/admin.sql to clipboard!');
      setTimeout(() => {
        this.el.copySqlBtn.textContent = 'Copy admin.sql';
      }, 2500);
    } catch {
      this._showToast('Open supabase/admin.sql in your repository to copy.');
    }
  }

  async loadDashboard(isManualRefresh = false) {
    if (!this.token) return false;
    this.el.refreshBtn.disabled = true;
    this.el.refreshBtn.textContent = 'Syncing...';

    const res = await callRpc('sf_admin_dashboard', {
      p_session_token: this.token,
      p_days: this.days,
    });

    this.el.refreshBtn.disabled = false;
    this.el.refreshBtn.textContent = 'Refresh';

    if (res.missingSql) {
      this._saveToken('', false);
      this._showAuth(res.error, true);
      return false;
    }

    if (!res.ok) {
      if (res.unauthorized) {
        this._saveToken('', false);
        this._showAuth(res.error || 'Session expired. Please sign in again.', false);
        return false;
      }
      this._showToast(res.error || 'Failed to refresh dashboard.');
      return false;
    }

    this.data = res;
    this._renderAll();
    if (isManualRefresh) this._showToast('Dashboard refreshed!');
    return true;
  }

  _renderAll() {
    if (!this.data) return;
    this._consolidated = consolidatePilots(this.data.pilots || []);
    const updatedAt = this.data.generated_at ? new Date(this.data.generated_at) : new Date();
    this.el.lastUpdatedLabel.textContent = `Updated ${updatedAt.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })} • Window: Last ${this.data.days || this.days} days`;

    this._renderKpis();
    this._renderDailyChart();
    this._renderFleetAndFeatures();
    this._renderPilotsTable();
    this._renderRecentRuns();
  }

  _renderKpis() {
    const s = this.data.summary || {};
    const merged = this._consolidated?.merged || [];
    const now = Date.now();
    const cut24h = now - 86400000;
    const cut7d = now - 7 * 86400000;

    // Use consolidated unique pilots so duplicate same-name sessions (e.g. repeat "Harrison" rows) never double-count!
    const totalPilots = merged.length > 0 ? merged.length : Number(s.total_pilots) || 0;
    const active24h = merged.length > 0
      ? merged.filter((p) => new Date(p.updated_at).getTime() >= cut24h).length
      : Number(s.active_24h) || 0;
    const active7d = merged.length > 0
      ? merged.filter((p) => new Date(p.updated_at).getTime() >= cut7d).length
      : Number(s.active_7d) || 0;
    const pinPilots = merged.length > 0
      ? merged.filter((p) => p.has_pin).length
      : Number(s.pin_pilots) || 0;

    const totalGames = Number(s.total_games) || 0;
    const totalPlaySec = Number(s.total_play_sec) || 0;
    const totalFlightSec = Number(s.total_flight_sec) || 0;
    const avgPlaySec = totalPilots > 0 ? Math.round(totalPlaySec / totalPilots) : 0;
    const spacePct = totalPilots > 0 ? Math.round(((Number(s.space_unlocked_count) || 0) / totalPilots) * 100) : 0;

    this.el.kpiGames.textContent = totalGames.toLocaleString();
    this.el.kpiGamesSub.textContent = `Today: ${(Number(s.games_today) || 0).toLocaleString()} · 7d: ${(
      Number(s.games_7d) || 0
    ).toLocaleString()} · LB: ${(Number(s.total_leaderboard_runs) || 0).toLocaleString()}`;

    this.el.kpiTime.textContent = formatDuration(totalPlaySec);
    this.el.kpiTimeSub.textContent = `Flight: ${formatDuration(totalFlightSec)} · Today: ${formatDuration(
      s.play_sec_today
    )} · Avg: ${formatDuration(avgPlaySec)}`;

    this.el.kpiPilots.textContent = totalPilots.toLocaleString();
    this.el.kpiPilotsSub.textContent = `24h: ${active24h} · 7d: ${active7d} · PIN: ${pinPilots}`;

    this.el.kpiHighScore.textContent = (Number(s.top_score) || 0).toLocaleString();
    this.el.kpiHighScoreSub.textContent = `${s.top_pilot || '—'} · Avg: ${(
      Number(s.avg_best_score) || 0
    ).toLocaleString()} · Space: ${spacePct}%`;
  }

  _renderDailyChart() {
    const series = Array.isArray(this.data?.daily_series) ? this.data.daily_series : [];
    const cfg = METRIC_META[this.metric] || METRIC_META.games;
    this.el.chartSubtitle.textContent = `${cfg.label} · Last ${series.length || this.days} days (UTC)`;

    if (!series.length) {
      this.el.chartContainer.innerHTML = `<div class="adm-empty-cell">No daily activity recorded yet.</div>`;
      return;
    }

    const vals = series.map((d) => cfg.extract(d));
    const maxVal = Math.max(1, ...vals);
    const totalVal = vals.reduce((a, b) => a + b, 0);
    const avgVal = totalVal / series.length;
    let peakIdx = 0;
    for (let i = 1; i < vals.length; i++) {
      if (vals[i] >= vals[peakIdx]) peakIdx = i;
    }

    this.el.chartTotalChip.textContent = `Total: ${cfg.format(totalVal)}`;
    this.el.chartPeakChip.textContent = `Peak: ${cfg.format(vals[peakIdx])} (${formatShortDay(series[peakIdx].day)})`;
    this.el.chartAvgChip.textContent = `Avg: ${cfg.format(avgVal)}/day`;

    // Use actual container dimensions so SVG text & rounded bars stay razor-sharp on mobile (zero stretching!)
    const rectW = Math.round(this.el.chartContainer.clientWidth || window.innerWidth - 52 || 340);
    const isNarrow = rectW < 520;
    const W = Math.max(280, Math.min(820, rectW));
    const H = isNarrow ? 196 : 224;
    const padL = isNarrow ? 34 : 42;
    const padR = 10;
    const padT = 14;
    const padB = 28;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const step = plotW / series.length;
    const barW = Math.max(isNarrow ? 3.5 : 4, Math.min(28, step * 0.72));
    const maxLabels = isNarrow ? 5 : 8;
    const labelEvery = Math.max(1, Math.ceil(series.length / maxLabels));
    const fontSize = isNarrow ? 10 : 10.5;

    const gridLines = [0, 0.25, 0.5, 0.75, 1]
      .map((frac) => {
        const y = padT + plotH * (1 - frac);
        const tickVal = Math.round(maxVal * frac);
        return `
          <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="rgba(148,195,240,0.12)" stroke-dasharray="${frac === 0 ? '' : '3 4'}" />
          <text x="${padL - 6}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" fill="#64748b" font-size="${fontSize}" font-weight="600">${tickVal}</text>
        `;
      })
      .join('');

    const bars = series
      .map((d, i) => {
        const v = vals[i];
        const h = v > 0 ? Math.max(4, (v / maxVal) * plotH) : 2;
        const x = padL + i * step + (step - barW) / 2;
        const y = padT + plotH - h;
        const isLast = i === series.length - 1;
        const tooCloseToLast = !isLast && series.length - 1 - i < Math.ceil(labelEvery * 0.55);
        const showLabel = isLast || (i % labelEvery === 0 && !tooCloseToLast);
        const xCenter = padL + i * step + step / 2;
        return `
          <g class="adm-chart-bar${isLast ? ' active' : ''}" data-day-idx="${i}">
            <rect x="${(padL + i * step).toFixed(1)}" y="${padT}" width="${step.toFixed(1)}" height="${plotH}" fill="transparent" />
            <rect
              x="${x.toFixed(1)}"
              y="${y.toFixed(1)}"
              width="${barW.toFixed(1)}"
              height="${h.toFixed(1)}"
              rx="${Math.min(5, barW / 2).toFixed(1)}"
              fill="${v > 0 ? 'url(#admBarGrad)' : 'rgba(148,163,184,0.18)'}"
            />
            ${
              showLabel
                ? `<text x="${xCenter.toFixed(1)}" y="${H - 7}" text-anchor="middle" fill="#94a3b8" font-size="${fontSize}" font-weight="600">${escapeHtml(
                    formatShortDay(d.day)
                  )}</text>`
                : ''
            }
          </g>
        `;
      })
      .join('');

    this.el.chartContainer.innerHTML = `
      <svg class="adm-chart-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient id="admBarGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${cfg.colorTop}" />
            <stop offset="100%" stop-color="${cfg.color}" />
          </linearGradient>
        </defs>
        ${gridLines}
        ${bars}
      </svg>
    `;

    const barNodes = Array.from(this.el.chartContainer.querySelectorAll('[data-day-idx]'));
    const showDayInfo = (idx) => {
      const d = series[idx];
      if (!d) return;
      barNodes.forEach((n) => n.classList.toggle('active', Number(n.dataset.dayIdx) === idx));
      this.el.chartHoverBar.innerHTML = `
        <strong>${escapeHtml(formatShortDay(d.day))} (${escapeHtml(d.day)})</strong>
        <div class="adm-hover-stats">
          <span>Games: <b>${Number(d.games) || 0}</b></span>
          <span>Play: <b>${formatDuration(d.play_sec)}</b></span>
          <span>Flight: <b>${formatDuration(d.flight_sec)}</b></span>
          <span>Pilots: <b>${Number(d.active_pilots) || 0}</b></span>
          <span>New: <b>+${Number(d.new_pilots) || 0}</b></span>
        </div>
      `;
    };

    showDayInfo(series.length - 1);

    barNodes.forEach((node) => {
      const idx = Number(node.dataset.dayIdx);
      node.addEventListener('mouseenter', () => showDayInfo(idx));
      node.addEventListener('click', () => showDayInfo(idx));
    });
  }

  _renderFleetAndFeatures() {
    const fleet = Array.isArray(this.data?.fleet_breakdown) ? this.data.fleet_breakdown : [];
    const s = this.data?.summary || {};
    const totalPilots = Math.max(1, Number(s.total_pilots) || 0);

    this.el.fleetBars.innerHTML = fleet
      .map((item) => {
        const meta = AIRCRAFT_META[item.id] || { label: item.label || item.id, icon: '✈️', color: '#38bdf8' };
        const selected = Number(item.selected_count) || 0;
        const owned = Number(item.owned_count) || 0;
        const pct = Math.min(100, Math.round((selected / totalPilots) * 100));
        return `
          <div class="adm-fleet-row">
            <div class="adm-fleet-top">
              <span class="adm-fleet-name"><span>${meta.icon}</span><span>${escapeHtml(meta.label)}</span></span>
              <span class="adm-fleet-meta"><b>${selected}</b> active (${pct}%) · ${owned} owned</span>
            </div>
            <div class="adm-bar-track">
              <div class="adm-bar-fill" style="width:${Math.max(selected > 0 ? 4 : 0, pct)}%;background:${meta.color}"></div>
            </div>
          </div>
        `;
      })
      .join('');

    const manual = Number(s.manual_mode_count) || 0;
    const auto = Number(s.auto_mode_count) || 0;
    const autoPct = manual + auto > 0 ? Math.round((auto / (manual + auto)) * 100) : 0;
    const fast = Number(s.fast_count) || 0;
    const superFast = Number(s.super_fast_count) || 0;
    const sfPct = fast + superFast > 0 ? Math.round((superFast / (fast + superFast)) * 100) : 0;

    const tiles = [
      {
        label: 'Christmas Theme',
        val: `${Number(s.christmas_owned_count) || 0} owned`,
        sub: `${Number(s.christmas_active_count) || 0} active now`,
      },
      {
        label: '8-Bit Retro Theme',
        val: `${Number(s.retro_owned_count) || 0} owned`,
        sub: `${Number(s.retro_active_count) || 0} active now`,
      },
      {
        label: 'Outer Space (15k+)',
        val: `${Number(s.space_unlocked_count) || 0} pilots`,
        sub: `${Math.round(((Number(s.space_unlocked_count) || 0) / totalPilots) * 100)}% unlocked`,
      },
      {
        label: 'Controls Split',
        val: `${100 - autoPct}% Manual`,
        sub: `${autoPct}% Auto Tilt`,
      },
      {
        label: 'Flight Speed',
        val: `${100 - sfPct}% Fast`,
        sub: `${sfPct}% Super Fast`,
      },
      {
        label: 'Store Purchases',
        val: (Number(s.total_purchases) || 0).toLocaleString(),
        sub: `${(Number(s.total_tokens_held) || 0).toLocaleString()} ★ in wallets`,
      },
    ];

    this.el.featurePills.innerHTML = tiles
      .map(
        (t) => `
      <div class="adm-feature-tile">
        <div class="adm-feature-label">${escapeHtml(t.label)}</div>
        <div class="adm-feature-val">${escapeHtml(t.val)}</div>
        <div class="adm-feature-sub">${escapeHtml(t.sub)}</div>
      </div>
    `
      )
      .join('');
  }

  _getFilteredPilots() {
    const raw = Array.isArray(this.data?.pilots) ? this.data.pilots : [];
    const base = this.showGhosts ? raw : this._consolidated?.merged || [];
    const cutoff7d = Date.now() - 7 * 86400000;

    const filtered = base.filter((p) => {
      if (this.pilotSearch && !String(p.name || '').toLowerCase().includes(this.pilotSearch)) return false;
      if (this.pilotFilter === 'active7d') {
        const ts = new Date(p.updated_at).getTime();
        if (!Number.isFinite(ts) || ts < cutoff7d) return false;
      } else if (this.pilotFilter === 'pin' && !p.has_pin) {
        return false;
      } else if (this.pilotFilter === 'xmas' && !p.christmas_owned) {
        return false;
      } else if (this.pilotFilter === 'retro' && !p.retro_owned) {
        return false;
      } else if (this.pilotFilter === 'space' && !p.space_unlocked) {
        return false;
      }
      return true;
    });

    const sorters = {
      updated: (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime(),
      games: (a, b) => (b.games_played || 0) - (a.games_played || 0),
      play_time: (a, b) => (b.play_time_sec || 0) - (a.play_time_sec || 0),
      flight_time: (a, b) => (b.flight_time_sec || 0) - (a.flight_time_sec || 0),
      best_score: (a, b) => (b.best_score || 0) - (a.best_score || 0),
      tokens: (a, b) => (b.tokens || 0) - (a.tokens || 0),
      trophies: (a, b) => (b.trophies_count || 0) - (a.trophies_count || 0),
    };

    return filtered.sort(sorters[this.pilotSort] || sorters.updated);
  }

  _updateGhostBanner() {
    if (!this.el.ghostBanner) return;
    const s = this.data?.summary || {};
    const ghosts = Math.max(Number(s.ghost_guest_count) || 0, this._consolidated?.ghosts?.length || 0);
    const dupes = Math.max(Number(s.duplicate_guest_count) || 0, this._consolidated?.duplicateRowsCount || 0);
    const totalNoise = ghosts + dupes;

    if (totalNoise <= 0) {
      this.el.ghostBanner.classList.add('adm-hidden');
      return;
    }

    const parts = [];
    if (ghosts > 0) parts.push(`${ghosts} empty 0-game ${ghosts === 1 ? 'visit' : 'visits'}`);
    if (dupes > 0) parts.push(`${dupes} duplicate repeat ${dupes === 1 ? 'session' : 'sessions'}`);
    this.el.ghostBannerText.innerHTML = `<strong>Auto-Dedupe Active:</strong> Combined ${parts.join(' &amp; ')} so each player counts once.`;
    this.el.toggleGhostsBtn.textContent = this.showGhosts ? 'Combined View' : `Raw Rows (+${totalNoise})`;
    this.el.ghostBanner.classList.remove('adm-hidden');
  }

  _pilotBadgesHtml(p) {
    const ghost = isGhostPilotRow(p);
    return [
      p.has_pin
        ? `<span class="adm-badge adm-badge-pin">PIN</span>`
        : ghost
        ? `<span class="adm-badge adm-badge-warn">0-Game Ghost</span>`
        : `<span class="adm-badge adm-badge-guest">Guest</span>`,
      p._mergedCount > 1
        ? `<span class="adm-badge adm-badge-guest" title="Combined from ${p._mergedCount} repeat device sessions">×${p._mergedCount}</span>`
        : '',
      p.christmas_owned ? `<span class="adm-badge adm-badge-xmas">${p.christmas_enabled ? '🎄 ON' : '🎄'}</span>` : '',
      p.retro_owned ? `<span class="adm-badge adm-badge-retro">${p.retro_enabled ? '🕹️ ON' : '🕹️'}</span>` : '',
      p.space_unlocked ? `<span class="adm-badge adm-badge-space">🚀</span>` : '',
    ].join('');
  }

  _renderPilotsTable() {
    this._updateGhostBanner();
    const list = this._getFilteredPilots();
    this._renderedPilots = list;
    this.el.pilotsCountBadge.textContent = list.length.toLocaleString();

    if (!list.length) {
      this.el.pilotsTableBody.innerHTML = `<tr><td colspan="8" class="adm-empty-cell">No pilots match this filter.</td></tr>`;
      if (this.el.pilotsCardList) {
        this.el.pilotsCardList.innerHTML = `<div class="adm-empty-cell">No pilots match this filter.</div>`;
      }
      return;
    }

    this.el.pilotsTableBody.innerHTML = list
      .map((p) => {
        const craft = AIRCRAFT_META[p.selected_character] || AIRCRAFT_META.Plane;
        const upgTotal = sumUpgrades(p.upgrades);
        const badges = this._pilotBadgesHtml(p);

        return `
          <tr class="adm-pilot-row" data-pilot-id="${escapeHtml(p.id)}">
            <td>
              <div class="adm-pilot-name">
                <span>${escapeHtml(p.name || 'Guest Pilot')}</span>
                ${badges}
              </div>
            </td>
            <td class="num"><b>${(Number(p.games_played) || 0).toLocaleString()}</b></td>
            <td class="num">
              <b>${formatDuration(p.play_time_sec)}</b>
              <span class="adm-sub-val">Flight: ${formatDuration(p.flight_time_sec)}</span>
            </td>
            <td class="num">
              <b>${(Number(p.best_score) || 0).toLocaleString()}</b>
              <span class="adm-sub-val">${Number(p.best_clouds) || 0} clouds</span>
            </td>
            <td class="num">
              <b>${(Number(p.tokens) || 0).toLocaleString()}</b>
              <span class="adm-sub-val">Life: ${(Number(p.lifetime_tokens) || 0).toLocaleString()}</span>
            </td>
            <td>${craft.icon} ${escapeHtml(craft.label)}</td>
            <td class="num">
              <b>${Number(p.trophies_count) || 0}</b> 🏆
              <span class="adm-sub-val">${upgTotal}/25 upg</span>
            </td>
            <td class="num">
              <b>${escapeHtml(formatRelativeTime(p.updated_at))}</b>
              <span class="adm-sub-val">Joined ${escapeHtml(formatShortDay(String(p.created_at || '').slice(0, 10)))}</span>
            </td>
          </tr>
        `;
      })
      .join('');

    if (this.el.pilotsCardList) {
      this.el.pilotsCardList.innerHTML = list
        .map((p) => {
          const craft = AIRCRAFT_META[p.selected_character] || AIRCRAFT_META.Plane;
          const badges = this._pilotBadgesHtml(p);
          const ghost = isGhostPilotRow(p);
          return `
            <article class="adm-pilot-card${ghost ? ' is-ghost' : ''}" data-pilot-id="${escapeHtml(p.id)}">
              <div class="adm-pilot-card-head">
                <div class="adm-pilot-name">
                  <span>${escapeHtml(p.name || 'Guest Pilot')}</span>
                  ${badges}
                </div>
                <div class="adm-pilot-card-time">
                  <b>${escapeHtml(formatRelativeTime(p.updated_at))}</b>
                </div>
              </div>
              <div class="adm-pilot-card-grid">
                <div class="adm-pc-stat">
                  <span>Games</span>
                  <strong>${(Number(p.games_played) || 0).toLocaleString()}</strong>
                </div>
                <div class="adm-pc-stat">
                  <span>Time</span>
                  <strong>${formatDuration(p.play_time_sec)}</strong>
                </div>
                <div class="adm-pc-stat">
                  <span>Best</span>
                  <strong>${(Number(p.best_score) || 0).toLocaleString()}</strong>
                </div>
                <div class="adm-pc-stat">
                  <span>Craft</span>
                  <strong>${craft.icon} ${(Number(p.tokens) || 0).toLocaleString()}★</strong>
                </div>
              </div>
            </article>
          `;
        })
        .join('');
    }
  }

  _renderRecentRuns() {
    const runs = Array.isArray(this.data?.recent_runs) ? this.data.recent_runs : [];
    this.el.runsCountBadge.textContent = runs.length.toLocaleString();

    if (!runs.length) {
      this.el.runsTableBody.innerHTML = `<tr><td colspan="7" class="adm-empty-cell">No leaderboard flights submitted yet.</td></tr>`;
      if (this.el.runsCardList) {
        this.el.runsCardList.innerHTML = `<div class="adm-empty-cell">No leaderboard flights submitted yet.</div>`;
      }
      return;
    }

    this.el.runsTableBody.innerHTML = runs
      .map((r) => {
        const craft = AIRCRAFT_META[r.aircraft] || { label: r.aircraft || 'Plane', icon: '✈️' };
        const isArmed = this.confirmDeleteId === r.id;
        return `
          <tr>
            <td><b>${escapeHtml(r.callsign)}</b></td>
            <td class="num"><b>${(Number(r.score) || 0).toLocaleString()}</b></td>
            <td class="num">${(Number(r.clouds) || 0).toLocaleString()}</td>
            <td>${craft.icon} ${escapeHtml(craft.label)}</td>
            <td>${r.speed_mode === 1 ? 'Super Fast' : 'Fast'} · ${r.control_mode === 0 ? 'Auto' : 'Manual'}</td>
            <td class="num">${escapeHtml(formatRelativeTime(r.created_at))}</td>
            <td class="num">
              <button type="button" class="adm-btn adm-btn-xs ${isArmed ? 'adm-btn-danger' : 'adm-btn-ghost'}" data-del-run="${escapeHtml(r.id)}">
                ${isArmed ? 'Confirm Delete' : 'Delete'}
              </button>
            </td>
          </tr>
        `;
      })
      .join('');

    if (this.el.runsCardList) {
      this.el.runsCardList.innerHTML = runs
        .map((r) => {
          const craft = AIRCRAFT_META[r.aircraft] || { label: r.aircraft || 'Plane', icon: '✈️' };
          const isArmed = this.confirmDeleteId === r.id;
          return `
            <article class="adm-run-card">
              <div class="adm-run-card-top">
                <div>
                  <b>${escapeHtml(r.callsign)}</b>
                  <span class="adm-sub-val" style="display:inline;margin-left:6px">${craft.icon} ${escapeHtml(craft.label)}</span>
                </div>
                <div class="adm-run-card-score">${(Number(r.score) || 0).toLocaleString()}</div>
              </div>
              <div class="adm-run-card-meta">
                <span>☁️ ${(Number(r.clouds) || 0).toLocaleString()} · ${r.speed_mode === 1 ? 'Super Fast' : 'Fast'} · ${r.control_mode === 0 ? 'Auto' : 'Manual'} · ${escapeHtml(formatRelativeTime(r.created_at))}</span>
                <button type="button" class="adm-btn adm-btn-xs ${isArmed ? 'adm-btn-danger' : 'adm-btn-ghost'}" data-del-run="${escapeHtml(r.id)}">
                  ${isArmed ? 'Confirm' : 'Delete'}
                </button>
              </div>
            </article>
          `;
        })
        .join('');
    }
  }

  async _handleCleanupGuests() {
    if (!this.el.cleanupGuestsBtn) return;
    this.el.cleanupGuestsBtn.disabled = true;
    this.el.cleanupGuestsBtn.textContent = 'Cleaning...';
    const res = await callRpc('sf_admin_cleanup_guests', { p_session_token: this.token });
    this.el.cleanupGuestsBtn.disabled = false;
    this.el.cleanupGuestsBtn.textContent = 'Clean Up DB';

    if (res.missingSql) {
      this._showToast('Run the updated supabase/admin.sql in Supabase SQL Editor first to enable 1-tap DB cleanup.');
      return;
    }
    if (!res.ok) {
      this._showToast(res.error || 'Could not clean guest rows.');
      return;
    }
    const n = Number(res.total_deleted) || 0;
    this._showToast(n > 0 ? `Cleaned up ${n} ghost/duplicate guest ${n === 1 ? 'row' : 'rows'}!` : 'Database is already clean!');
    await this.loadDashboard();
  }

  async _handleDeletePilot(pilotId) {
    if (this.confirmDeletePilotId !== pilotId) {
      this.confirmDeletePilotId = pilotId;
      if (this.activeModalPilot) this._openPilotModal(this.activeModalPilot, true);
      return;
    }
    this.confirmDeletePilotId = null;
    const res = await callRpc('sf_admin_delete_pilot', {
      p_session_token: this.token,
      p_pilot_id: pilotId,
    });
    if (res.missingSql) {
      this._showToast('Run the updated supabase/admin.sql in Supabase SQL Editor to enable deleting pilot rows.');
      return;
    }
    if (!res.ok) {
      this._showToast(res.error || 'Could not delete pilot row.');
      return;
    }
    this.el.pilotModal.classList.add('adm-hidden');
    this._showToast('Pilot row removed.');
    await this.loadDashboard();
  }

  async _handleDeleteRun(scoreId) {
    if (this.confirmDeleteId !== scoreId) {
      this.confirmDeleteId = scoreId;
      this._renderRecentRuns();
      return;
    }
    this.confirmDeleteId = null;
    const res = await callRpc('sf_admin_delete_score', {
      p_session_token: this.token,
      p_score_id: scoreId,
    });
    if (!res.ok) {
      this._showToast(res.error || 'Could not delete score.');
      return;
    }
    this._showToast('Leaderboard flight removed.');
    await this.loadDashboard();
  }

  _openPilotModal(p, keepConfirm = false) {
    this.activeModalPilot = p;
    if (!keepConfirm) this.confirmDeletePilotId = null;
    this.el.pilotModalTitle.textContent = p.name || 'Guest Pilot';
    this.el.pilotModalBadges.innerHTML = [
      p.has_pin ? `<span class="adm-badge adm-badge-pin">PIN Account</span>` : `<span class="adm-badge adm-badge-guest">Device Guest</span>`,
      p.christmas_owned ? `<span class="adm-badge adm-badge-xmas">🎄 Christmas ${p.christmas_enabled ? 'ON' : 'OFF'}</span>` : '',
      p.retro_owned ? `<span class="adm-badge adm-badge-retro">🕹️ 8-Bit ${p.retro_enabled ? 'ON' : 'OFF'}</span>` : '',
      p.space_unlocked ? `<span class="adm-badge adm-badge-space">🚀 Outer Space</span>` : '',
      p.tutorial_completed ? `<span class="adm-badge adm-badge-pin">✓ Tutorial</span>` : '',
    ].join('');

    // Build 14-day personal sparkline
    const last14 = [];
    const now = new Date();
    for (let i = 13; i >= 0; i--) {
      const dt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
      const key = dt.toISOString().slice(0, 10);
      const entry = p.daily_stats?.[key] || { g: 0, p: 0, f: 0 };
      last14.push({ key, g: Number(entry.g) || 0, p: Number(entry.p) || 0, f: Number(entry.f) || 0 });
    }
    const maxSpark = Math.max(1, ...last14.map((d) => d.g || Math.ceil(d.p / 60)));
    const sparkHtml = last14
      .map((d) => {
        const val = d.g || Math.ceil(d.p / 60);
        const hPct = val > 0 ? Math.max(12, Math.round((val / maxSpark) * 100)) : 6;
        const tip = `${formatShortDay(d.key)}: ${d.g} games, ${formatDuration(d.p)} play`;
        return `
          <div class="adm-spark-col" title="${escapeHtml(tip)}">
            <div class="adm-spark-bar ${val === 0 ? 'zero' : ''}" style="height:${hPct}%"></div>
            <span class="adm-spark-day">${d.key.slice(8)}</span>
          </div>
        `;
      })
      .join('');

    const ownedFleetHtml = Object.entries(AIRCRAFT_META)
      .map(([id, meta]) => {
        const owned =
          id === 'Plane' ||
          Boolean(p.owned_characters?.[id]) ||
          (id === 'Sleigh' && p.christmas_owned) ||
          (id === 'Dragon' && p.retro_owned);
        const active = p.selected_character === id;
        return `<span class="adm-badge ${active ? 'adm-badge-pin' : owned ? 'adm-badge-space' : 'adm-badge-guest'}">${meta.icon} ${escapeHtml(meta.label)}${
          active ? ' (Active)' : owned ? '' : ' (Locked)'
        }</span>`;
      })
      .join('');

    const upgHtml = UPGRADE_LABELS.map(([id, label]) => {
      const lvl = Math.max(0, Math.min(5, Number(p.upgrades?.[id]) || 0));
      const pips = Array.from({ length: 5 }, (_, i) => `<span class="adm-pip ${i < lvl ? 'on' : ''}"></span>`).join('');
      return `
        <div class="adm-upg-item">
          <span>${escapeHtml(label)}</span>
          <span class="adm-pips" aria-label="Level ${lvl} of 5">${pips}</span>
        </div>
      `;
    }).join('');

    const isDelArmed = this.confirmDeletePilotId === p.id;
    const fpLabel = p.device_fp ? ` · Device: <b>${escapeHtml(p.device_fp)}</b>` : '';

    this.el.pilotModalBody.innerHTML = `
      <div class="adm-detail-grid">
        <div class="adm-detail-stat"><span>Games Played</span><strong>${(Number(p.games_played) || 0).toLocaleString()}</strong></div>
        <div class="adm-detail-stat"><span>Active Play</span><strong>${formatDuration(p.play_time_sec)}</strong></div>
        <div class="adm-detail-stat"><span>In-Flight</span><strong>${formatDuration(p.flight_time_sec)}</strong></div>
        <div class="adm-detail-stat"><span>Best Score</span><strong>${(Number(p.best_score) || 0).toLocaleString()}</strong></div>
        <div class="adm-detail-stat"><span>Wallet</span><strong>${(Number(p.tokens) || 0).toLocaleString()} ★</strong></div>
        <div class="adm-detail-stat"><span>Trophies / Buys</span><strong>${Number(p.trophies_count) || 0} 🏆 · ${Number(p.purchases_count) || 0}</strong></div>
      </div>

      <div class="adm-detail-section">
        <h3>Last 14 Days Activity (Games / Play Time)</h3>
        <div class="adm-spark-wrap">
          <div class="adm-spark-bars">${sparkHtml}</div>
        </div>
      </div>

      <div class="adm-detail-section">
        <h3>Fleet Aircraft</h3>
        <div class="adm-badge-row">${ownedFleetHtml}</div>
      </div>

      <div class="adm-detail-section">
        <h3>Power-Up Upgrades (${sumUpgrades(p.upgrades)}/25)</h3>
        <div class="adm-upg-list">${upgHtml}</div>
      </div>

      <div class="adm-detail-section">
        <h3>Profile Metadata</h3>
        <div class="adm-card-sub">
          Controls: <b>${p.control_mode === 0 ? 'Auto Tilt' : 'Manual Drag'}</b> ·
          Speed: <b>${p.speed_mode === 1 ? 'Super Fast' : 'Fast'}</b>${fpLabel} ·
          Joined: <b>${escapeHtml(p.created_at ? new Date(p.created_at).toLocaleString() : '—')}</b> ·
          Last Synced: <b>${escapeHtml(p.updated_at ? new Date(p.updated_at).toLocaleString() : '—')}</b>
        </div>
      </div>

      <div class="adm-modal-danger-row">
        <span class="adm-card-sub" style="margin:0">Remove duplicate or test save record</span>
        <button type="button" class="adm-btn adm-btn-xs ${isDelArmed ? 'adm-btn-danger' : 'adm-btn-ghost'}" data-del-pilot="${escapeHtml(p.id)}">
          ${isDelArmed ? 'Tap Again to Delete' : 'Delete Record'}
        </button>
      </div>
    `;

    this.el.pilotModal.classList.remove('adm-hidden');
  }

  _openPasswordModal() {
    this.el.changePwForm.reset();
    this.el.changePwMsg.classList.add('adm-hidden');
    this.el.passwordModal.classList.remove('adm-hidden');
    setTimeout(() => this.el.curPwInput?.focus(), 40);
  }

  async _handleChangePassword() {
    const cur = this.el.curPwInput.value;
    const next = this.el.newPwInput.value;
    const conf = this.el.confirmPwInput.value;

    const showMsg = (text, isOk = false) => {
      this.el.changePwMsg.textContent = text;
      this.el.changePwMsg.className = `adm-alert ${isOk ? 'adm-alert-ok' : 'adm-alert-error'}`;
    };

    if (next.length < 8) {
      showMsg('New password must be at least 8 characters.');
      return;
    }
    if (next !== conf) {
      showMsg('New passwords do not match.');
      return;
    }

    this.el.changePwSubmit.disabled = true;
    this.el.changePwSubmit.textContent = 'Updating...';

    const res = await callRpc('sf_admin_change_password', {
      p_session_token: this.token,
      p_current_password: cur,
      p_new_password: next,
    });

    this.el.changePwSubmit.disabled = false;
    this.el.changePwSubmit.textContent = 'Update Password';

    if (!res.ok) {
      showMsg(res.error || 'Could not update password.');
      return;
    }

    showMsg('Admin password updated! All other sessions were signed out.', true);
    this.el.changePwForm.reset();
    setTimeout(() => this.el.passwordModal.classList.add('adm-hidden'), 1400);
  }

  _exportPilotsCsv() {
    const list = this._getFilteredPilots();
    if (!list.length) {
      this._showToast('No pilots to export.');
      return;
    }
    const headers = [
      'Pilot',
      'PIN Account',
      'Games Played',
      'Play Time (min)',
      'Flight Time (min)',
      'Best Score',
      'Best Clouds',
      'Wallet Tokens',
      'Lifetime Tokens',
      'Selected Aircraft',
      'Trophies',
      'Upgrades (/25)',
      'Christmas Owned',
      'Outer Space',
      'Created At',
      'Last Active',
    ];

    const csvCell = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = [
      headers.map(csvCell).join(','),
      ...list.map((p) =>
        [
          p.name || 'Guest Pilot',
          p.has_pin ? 'Yes' : 'No',
          Number(p.games_played) || 0,
          Math.round(((Number(p.play_time_sec) || 0) / 60) * 10) / 10,
          Math.round(((Number(p.flight_time_sec) || 0) / 60) * 10) / 10,
          Number(p.best_score) || 0,
          Number(p.best_clouds) || 0,
          Number(p.tokens) || 0,
          Number(p.lifetime_tokens) || 0,
          p.selected_character || 'Plane',
          Number(p.trophies_count) || 0,
          sumUpgrades(p.upgrades),
          p.christmas_owned ? 'Yes' : 'No',
          p.space_unlocked ? 'Yes' : 'No',
          p.created_at || '',
          p.updated_at || '',
        ]
          .map(csvCell)
          .join(',')
      ),
    ];

    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `swishfish-pilots-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    this._showToast(`Exported ${list.length} pilots to CSV!`);
  }
}

new AdminPortal();
