// SwishFish Maze Wars — Mobile-First Visual Level Editor & Live Cloud Publisher (v31)
import { GRID_COLS, GRID_ROWS, TILE, POWERUPS } from './constants.js?v=27';
import {
  RAW_MAPS,
  CUSTOM_MAPS_STORAGE_KEY,
  PUBLISHED_MAPS_CACHE_KEY,
  buildMapFromRaw,
  loadPublishedMapsFromCloud,
} from './maps.js?v=31';
import { SUPABASE_CONFIG } from '../../src/config.js';
import { computeFlowField, extractSpawnPreviewPaths, getAveragePathLength } from './pathfinding.js';
import { AssetManager } from './assets.js';
import { GameRenderer } from './renderer.js?v=29';

const ADMIN_SESSION_LS_KEY = 'swishfish_admin_session_v1';
const ADMIN_SESSION_SS_KEY = 'swishfish_admin_session_tmp_v1';

const BIOME_OPTIONS = [
  { id: 'cave', label: '💎 Crystal Cave' },
  { id: 'jungle', label: '🌴 Palm Jungle' },
  { id: 'mine', label: '⛏️ Gold Mine' },
  { id: 'canyon', label: '🏜️ Sand Canyon' },
  { id: 'ice_cave', label: '❄️ Frost Glacier' },
  { id: 'grotto', label: '🍄 Toadstool Swamp' },
  { id: 'ruins', label: '🏛️ Wishe Ruins' },
  { id: 'moa_grotto', label: '🪸 Moa Grotto' },
  { id: 'sky_fortress', label: '☁️ Cloud Fortress' },
  { id: 'caldera', label: '🌋 Rex Caldera' },
];

const BRUSHES = [
  {
    ch: '*',
    tileType: TILE.POWER,
    group: 'power',
    short: 'Shrine',
    tag: '+30% DMG',
    name: 'Gold Power Shrine (*)',
    desc: 'Buildable golden star pad! Towers placed here gain +30% Damage & +20% Range.',
    swappable: true,
  },
  {
    ch: '>',
    tileType: TILE.BOOST,
    group: 'power',
    short: 'Speed Pad',
    tag: '+55% Spd',
    name: 'Speed Boost Pad (>)',
    desc: 'Walkable, unbuildable chevron tile! Attackers sprint +55% faster across it — force them around or slow them.',
    swappable: true,
  },
  {
    ch: '+',
    tileType: TILE.HEAL,
    group: 'power',
    short: 'Heal Spring',
    tag: '+8% HP/s',
    name: 'Healing Spring (+)',
    desc: 'Walkable, unbuildable emerald cross tile! Passing enemies regenerate +8% max HP per second.',
    swappable: true,
  },
  {
    ch: '~',
    tileType: TILE.CURRENT,
    group: 'power',
    short: 'Hazard',
    tag: 'Gap',
    name: 'Hazard Pool / Chasm (~)',
    desc: 'Unwalkable & unbuildable gap (water, swamp, sky clouds, or lava). Towers shoot right over it while enemies detour!',
    swappable: true,
  },
  {
    ch: '.',
    tileType: TILE.EMPTY,
    group: 'terrain',
    short: 'Floor',
    tag: 'Open',
    name: 'Open Buildable Floor (.)',
    desc: 'Standard open tile where players and AI can build towers to shape their maze.',
    swappable: false,
  },
  {
    ch: '#',
    tileType: TILE.ROCK,
    group: 'terrain',
    short: 'Wall',
    tag: 'Solid',
    name: 'Solid Obstacle (#)',
    desc: 'Unwalkable biome terrain (crystal rocks, palm trees, giant mushrooms, marble walls, or lava spires).',
    swappable: false,
  },
  {
    ch: 'S',
    tileType: TILE.SPAWN,
    group: 'terrain',
    short: 'Spawn',
    tag: 'Entry',
    name: 'Spawn Gate (S)',
    desc: 'Upper portal where incoming attackers enter. Splitting S tiles into 2 separated groups creates Dual Spawn Gates!',
    swappable: false,
  },
  {
    ch: 'G',
    tileType: TILE.GOAL,
    group: 'terrain',
    short: 'Goal',
    tag: 'Base',
    name: 'Goal Sanctuary (G)',
    desc: 'Golden treasure sanctuary at the bottom edge. Any attacker reaching G costs 1–3 lives!',
    swappable: false,
  },
];

const BRUSH_BY_CHAR = Object.fromEntries(BRUSHES.map((b) => [b.ch, b]));

function cloneRaw(raw) {
  return {
    ...raw,
    ai: {
      ...raw.ai,
      blueprint: (raw.ai?.blueprint || []).map((bp) => ({ ...bp })),
    },
    layout: [...raw.layout],
  };
}

function mergeRawOverride(def, ov) {
  if (!ov || !Array.isArray(ov.layout) || ov.layout.length !== GRID_ROWS) {
    return cloneRaw(def);
  }
  return {
    ...cloneRaw(def),
    name: ov.name || def.name,
    biome: ov.biome || def.biome,
    challenge: ov.challenge || def.challenge,
    tagline: ov.tagline || def.tagline,
    tip: ov.tip || def.tip,
    ai: ov.ai ? { ...cloneRaw(def).ai, ...ov.ai } : cloneRaw(def).ai,
    layout: [...ov.layout],
  };
}

function mapsDiffer(a, b) {
  return (
    a.name !== b.name ||
    a.biome !== b.biome ||
    (a.tagline || '') !== (b.tagline || '') ||
    (a.tip || '') !== (b.tip || '') ||
    Number(a.ai?.maxUnitLevel || 1) !== Number(b.ai?.maxUnitLevel || 1) ||
    Number(a.ai?.maxTowerLevel || 1) !== Number(b.ai?.maxTowerLevel || 1) ||
    Boolean(a.ai?.allowBoss) !== Boolean(b.ai?.allowBoss) ||
    Number(a.ai?.goldMult || 1) !== Number(b.ai?.goldMult || 1) ||
    a.layout.join('|') !== b.layout.join('|')
  );
}

function serializeMapPayload(m) {
  return {
    level: m.level,
    name: m.name,
    biome: m.biome,
    challenge: m.challenge || '',
    tagline: m.tagline || '',
    tip: m.tip || '',
    ai: {
      maxUnitLevel: m.ai.maxUnitLevel,
      maxTowerLevel: m.ai.maxTowerLevel,
      allowBoss: Boolean(m.ai.allowBoss),
      goldMult: m.ai.goldMult,
      incomeMult: m.ai.incomeMult,
    },
    layout: [...m.layout],
  };
}

function countChars(layout) {
  const counts = { '*': 0, '>': 0, '+': 0, '~': 0, '#': 0, '.': 0, S: 0, G: 0 };
  for (const row of layout) {
    for (let c = 0; c < row.length; c++) {
      const ch = row[c];
      if (ch in counts) counts[ch] += 1;
    }
  }
  return counts;
}

function loadJsonKey(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveJsonKey(key, obj) {
  try {
    if (!obj || Object.keys(obj).length === 0) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, JSON.stringify(obj));
    }
  } catch {
    // ignore storage quota issues
  }
}

function getStoredAdminToken() {
  try {
    return localStorage.getItem(ADMIN_SESSION_LS_KEY) || sessionStorage.getItem(ADMIN_SESSION_SS_KEY) || '';
  } catch {
    return '';
  }
}

function storeAdminToken(token) {
  try {
    if (token) {
      localStorage.setItem(ADMIN_SESSION_LS_KEY, token);
      sessionStorage.removeItem(ADMIN_SESSION_SS_KEY);
    } else {
      localStorage.removeItem(ADMIN_SESSION_LS_KEY);
      sessionStorage.removeItem(ADMIN_SESSION_SS_KEY);
    }
  } catch {
    // ignore
  }
}

async function callSupabaseRpc(fnName, body = {}) {
  if (!SUPABASE_CONFIG?.url || !SUPABASE_CONFIG?.anonKey) {
    return { ok: false, error: 'Supabase is not configured.' };
  }
  try {
    const res = await fetch(`${SUPABASE_CONFIG.url}/rest/v1/rpc/${fnName}`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_CONFIG.anonKey,
        Authorization: `Bearer ${SUPABASE_CONFIG.anonKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      return { ok: false, error: data?.message || data?.error || `Request failed (${res.status})` };
    }
    return data && typeof data === 'object' ? data : { ok: false, error: 'Unexpected server response.' };
  } catch (err) {
    return { ok: false, error: err?.message || 'Network error while contacting Supabase.' };
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

class MobileLevelEditor {
  constructor() {
    this.defaults = RAW_MAPS.map(cloneRaw);
    this.publishedMaps = loadJsonKey(PUBLISHED_MAPS_CACHE_KEY);
    this.savedOverrides = loadJsonKey(CUSTOM_MAPS_STORAGE_KEY);
    this.adminToken = getStoredAdminToken();
    this.publishScope = 'current';
    this.isPublishing = false;

    this.maps = this.defaults.map((def) => {
      const key = String(def.level);
      const draftOv = this.savedOverrides[key];
      const pubOv = this.publishedMaps[key];
      if (draftOv && Array.isArray(draftOv.layout) && draftOv.layout.length === GRID_ROWS) {
        return mergeRawOverride(def, draftOv);
      }
      if (pubOv && Array.isArray(pubOv.layout) && pubOv.layout.length === GRID_ROWS) {
        return mergeRawOverride(def, pubOv);
      }
      return cloneRaw(def);
    });

    this.activeView = 'gallery';
    this.currentIndex = 0;
    this.activeBrush = '*';
    this.mirrorMode = true;
    this.showAiBlueprint = false;
    this.undoStacks = Array.from({ length: this.maps.length }, () => []);
    this.exportMode = 'current';
    this.isPainting = false;
    this.lastPaintedKey = null;
    this.strokePushedUndo = false;
    this.toastTimer = null;

    this.assets = new AssetManager();
    this.el = this._cacheDom();
    this.renderer = new GameRenderer(this.el.editorCanvas, null, this.assets);

    this._initSelects();
    this._bindEvents();
    this._renderCampaignPowerRef();
    this.renderGallery();
    this.selectWorld(0, false);

    // Refresh live published maps from Supabase in background without clobbering unsaved drafts
    this._syncPublishedFromCloud();

    // Subtle 30fps preview animation loop while editor is visible
    this._lastFrame = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0, (now - this._lastFrame) / 1000));
      this._lastFrame = now;
      if (this.activeView === 'editor') {
        this.renderEditorCanvas(dt);
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  async _syncPublishedFromCloud() {
    const res = await loadPublishedMapsFromCloud({ applyToLiveMaps: false });
    if (!res.ok) return;
    this.publishedMaps = res.byLevel || {};
    let anyChanged = false;
    let currentChanged = false;
    this.defaults.forEach((def, idx) => {
      const key = String(def.level);
      if (this.savedOverrides[key]) return; // preserve unsaved local draft
      const pubOv = this.publishedMaps[key];
      const next = pubOv ? mergeRawOverride(def, pubOv) : cloneRaw(def);
      if (mapsDiffer(this.maps[idx], next)) {
        this.maps[idx] = next;
        anyChanged = true;
        if (idx === this.currentIndex) currentChanged = true;
      }
    });
    this._refreshWorldSelect();
    if (currentChanged) {
      this._syncEditorForm();
      this._renderBrushes();
      this._rebuildAndSyncState();
    }
    if (anyChanged || this.activeView === 'gallery') {
      this.renderGallery();
    }
    if (!this.el.publishOverlay.classList.contains('ed-hidden')) {
      this._refreshPublishModal();
    }
  }

  _cacheDom() {
    const q = (id) => document.getElementById(id);
    return {
      tabGalleryBtn: q('tabGalleryBtn'),
      tabEditorBtn: q('tabEditorBtn'),
      playtestBtn: q('playtestBtn'),
      openPublishBtn: q('openPublishBtn'),
      openExportBtn: q('openExportBtn'),
      galleryView: q('galleryView'),
      editorView: q('editorView'),
      galleryGrid: q('galleryGrid'),
      saveAllPngBtn: q('saveAllPngBtn'),
      resetAllBtn: q('resetAllBtn'),
      prevWorldBtn: q('prevWorldBtn'),
      nextWorldBtn: q('nextWorldBtn'),
      worldSelect: q('worldSelect'),
      pathStatusPill: q('pathStatusPill'),
      toggleMirrorBtn: q('toggleMirrorBtn'),
      toggleAiBtn: q('toggleAiBtn'),
      undoBtn: q('undoBtn'),
      resetWorldBtn: q('resetWorldBtn'),
      editorCanvas: q('editorCanvas'),
      brushExplainerImg: q('brushExplainerImg'),
      brushExplainerName: q('brushExplainerName'),
      brushExplainerCount: q('brushExplainerCount'),
      brushExplainerDesc: q('brushExplainerDesc'),
      powerBrushGrid: q('powerBrushGrid'),
      terrainBrushGrid: q('terrainBrushGrid'),
      levelPowersList: q('levelPowersList'),
      editNameInput: q('editNameInput'),
      editBiomeSelect: q('editBiomeSelect'),
      editTaglineInput: q('editTaglineInput'),
      editTipInput: q('editTipInput'),
      editAiUnitLv: q('editAiUnitLv'),
      editAiTowerLv: q('editAiTowerLv'),
      editAiBoss: q('editAiBoss'),
      editAiEco: q('editAiEco'),
      campaignPowersRef: q('campaignPowersRef'),
      edToast: q('edToast'),
      publishOverlay: q('publishOverlay'),
      closePublishBtn: q('closePublishBtn'),
      pubAuthView: q('pubAuthView'),
      pubLoginForm: q('pubLoginForm'),
      pubPasswordInput: q('pubPasswordInput'),
      pubLoginSubmitBtn: q('pubLoginSubmitBtn'),
      pubAuthMsg: q('pubAuthMsg'),
      pubReadyView: q('pubReadyView'),
      pubScopeCurrentBtn: q('pubScopeCurrentBtn'),
      pubCurrentWorldLbl: q('pubCurrentWorldLbl'),
      pubScopeAllBtn: q('pubScopeAllBtn'),
      pubDraftCountLbl: q('pubDraftCountLbl'),
      pubSummaryBox: q('pubSummaryBox'),
      pubActionMsg: q('pubActionMsg'),
      confirmPublishBtn: q('confirmPublishBtn'),
      unpublishCurrentBtn: q('unpublishCurrentBtn'),
      pubSignOutBtn: q('pubSignOutBtn'),
      exportOverlay: q('exportOverlay'),
      closeExportBtn: q('closeExportBtn'),
      expCurrentBtn: q('expCurrentBtn'),
      expChangedBtn: q('expChangedBtn'),
      expChangedCount: q('expChangedCount'),
      exportTextarea: q('exportTextarea'),
      copyExportBtn: q('copyExportBtn'),
      downloadPngBtn: q('downloadPngBtn'),
    };
  }

  _initSelects() {
    this.el.editBiomeSelect.innerHTML = BIOME_OPTIONS.map(
      (b) => `<option value="${b.id}">${b.label}</option>`
    ).join('');
    this._refreshWorldSelect();
  }

  _baselineFor(idx) {
    const def = this.defaults[idx];
    const pub = this.publishedMaps[String(def.level)];
    return pub ? mergeRawOverride(def, pub) : def;
  }

  isWorldLive(idx) {
    return Boolean(this.publishedMaps[String(this.maps[idx].level)]);
  }

  isWorldDraft(idx) {
    return mapsDiffer(this.maps[idx], this._baselineFor(idx));
  }

  _getDraftIndices() {
    const out = [];
    for (let i = 0; i < this.maps.length; i++) {
      if (this.isWorldDraft(i)) out.push(i);
    }
    return out;
  }

  _refreshWorldSelect() {
    this.el.worldSelect.innerHTML = this.maps
      .map((m, idx) => {
        const suffix = this.isWorldDraft(idx) ? ' ★' : this.isWorldLive(idx) ? ' ●' : '';
        return `<option value="${idx}">World ${m.level}: ${m.name}${suffix}</option>`;
      })
      .join('');
    this.el.worldSelect.value = String(this.currentIndex);
  }

  isMapEdited(idx) {
    return mapsDiffer(this.maps[idx], this.defaults[idx]);
  }

  _persistCurrent(idx = this.currentIndex) {
    const cur = this.maps[idx];
    const key = String(cur.level);
    if (this.isWorldDraft(idx)) {
      this.savedOverrides[key] = serializeMapPayload(cur);
    } else {
      delete this.savedOverrides[key];
    }
    saveJsonKey(CUSTOM_MAPS_STORAGE_KEY, this.savedOverrides);
    this._refreshWorldSelect();
  }

  _buildPreviewState(rawMap) {
    const map = buildMapFromRaw(rawMap);
    const occupancy = new Uint8Array(GRID_COLS * GRID_ROWS);
    const flowField = computeFlowField(map.grid, occupancy);
    const previewPaths = extractSpawnPreviewPaths(map.grid, flowField, map.spawnGroups);
    const pathLen = getAveragePathLength(flowField, map.spawnTiles);
    const hasSpawns = map.spawnTiles.length > 0;
    const hasGoals = map.goalTiles.length > 0;
    const allSpawnsReach =
      hasSpawns &&
      hasGoals &&
      map.spawnTiles.every((sp) => flowField.dist[sp.row * GRID_COLS + sp.col] >= 0);

    const towers = [];
    if (this.showAiBlueprint && Array.isArray(rawMap.ai?.blueprint)) {
      rawMap.ai.blueprint.forEach((bp, idx) => {
        if (
          bp.row >= 0 &&
          bp.row < GRID_ROWS &&
          bp.col >= 0 &&
          bp.col < GRID_COLS &&
          (map.grid[bp.row][bp.col] === TILE.EMPTY || map.grid[bp.row][bp.col] === TILE.POWER)
        ) {
          towers.push({
            id: idx + 1,
            type: bp.type || 'coral',
            col: bp.col,
            row: bp.row,
            x: bp.col + 0.5,
            y: bp.row + 0.5,
            level: Math.min(3, rawMap.ai.maxTowerLevel || 1),
            empowered: map.grid[bp.row][bp.col] === TILE.POWER,
            aimAngle: Math.PI / 2,
            recoil: 0,
            buildAnim: 0,
            idlePhase: idx * 0.7,
          });
        }
      });
    }

    const board = {
      id: 0,
      lives: 20,
      gold: 150,
      income: 20,
      towers,
      attackers: [],
      projectiles: [],
      effects: [],
      particles: [],
      popups: [],
      occupancy,
      flowField,
      previewPaths,
      pathLength: pathLen,
      leakFlashTimer: 0,
      incomeFlashTimer: 0,
      screenShake: 0,
      freezeTimer: 0,
      nukeFlashTimer: 0,
      overclockFlashTimer: 0,
    };

    return {
      map,
      board,
      valid: allSpawnsReach,
      pathLen,
      dualSpawns: map.spawnGroups.length > 1,
      counts: countChars(rawMap.layout),
    };
  }

  switchView(view) {
    this.activeView = view;
    const isGal = view === 'gallery';
    this.el.galleryView.classList.toggle('ed-hidden', !isGal);
    this.el.editorView.classList.toggle('ed-hidden', isGal);
    this.el.tabGalleryBtn.classList.toggle('ed-tab-active', isGal);
    this.el.tabEditorBtn.classList.toggle('ed-tab-active', !isGal);
    if (isGal) {
      this.renderGallery();
    } else {
      requestAnimationFrame(() => {
        this.renderer.resize();
        this.renderEditorCanvas(0);
      });
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  renderGallery() {
    this.el.galleryGrid.innerHTML = '';
    const offCanvas = document.createElement('canvas');
    offCanvas.width = 270;
    offCanvas.height = 390;
    const thumbRenderer = new GameRenderer(offCanvas, null, this.assets);
    thumbRenderer.dpr = 1;
    thumbRenderer.width = 270;
    thumbRenderer.height = 390;
    thumbRenderer.tileSize = Math.floor(Math.min((270 - 16) / GRID_COLS, (390 - 16) / GRID_ROWS));
    thumbRenderer.offsetX = Math.floor((270 - thumbRenderer.tileSize * GRID_COLS) / 2);
    thumbRenderer.offsetY = Math.floor((390 - thumbRenderer.tileSize * GRID_ROWS) / 2);

    this.maps.forEach((rawMap, idx) => {
      const prevShowAi = this.showAiBlueprint;
      this.showAiBlueprint = false;
      const st = this._buildPreviewState(rawMap);
      this.showAiBlueprint = prevShowAi;

      thumbRenderer.render({ map: st.map, boards: [st.board] }, { viewingEnemy: false }, 0);
      const imgUrl = offCanvas.toDataURL('image/png');
      const isDraft = this.isWorldDraft(idx);
      const isLive = this.isWorldLive(idx);

      const pills = [];
      if (st.counts['*'] > 0) {
        pills.push(
          `<span class="ed-tile-stat ed-tile-stat-shrine"><img src="${this.renderer.renderTileIconDataUrl(TILE.POWER, rawMap.biome)}" alt="" />${st.counts['*']}</span>`
        );
      }
      if (st.counts['>'] > 0) {
        pills.push(
          `<span class="ed-tile-stat ed-tile-stat-boost"><img src="${this.renderer.renderTileIconDataUrl(TILE.BOOST, rawMap.biome)}" alt="" />${st.counts['>']}</span>`
        );
      }
      if (st.counts['+'] > 0) {
        pills.push(
          `<span class="ed-tile-stat ed-tile-stat-heal"><img src="${this.renderer.renderTileIconDataUrl(TILE.HEAL, rawMap.biome)}" alt="" />${st.counts['+']}</span>`
        );
      }
      if (st.counts['~'] > 0) {
        pills.push(
          `<span class="ed-tile-stat"><img src="${this.renderer.renderTileIconDataUrl(TILE.CURRENT, rawMap.biome)}" alt="" />${st.counts['~']}</span>`
        );
      }
      if (st.dualSpawns) {
        pills.push(`<span class="ed-tile-stat">2× Gates</span>`);
      }
      pills.push(`<span class="ed-tile-stat">${st.valid ? `Path ${st.pathLen.toFixed(0)}` : '⚠️ Blocked'}</span>`);

      const statusBadge = isDraft
        ? '<span class="ed-edited-dot">DRAFT</span>'
        : isLive
          ? '<span class="ed-live-dot">LIVE</span>'
          : '';

      const card = document.createElement('button');
      card.type = 'button';
      card.className = `ed-world-card${isDraft ? ' ed-world-edited' : ''}`;
      card.dataset.worldIdx = String(idx);
      card.innerHTML = `
        <div class="ed-card-head">
          <span class="ed-card-lv">World ${rawMap.level}</span>
          ${statusBadge}
        </div>
        <div class="ed-card-name">${rawMap.name}</div>
        <img class="ed-card-thumb" src="${imgUrl}" alt="World ${rawMap.level} ${rawMap.name}" />
        <div class="ed-card-pills">${pills.join('')}</div>
      `;
      card.addEventListener('click', () => {
        this.selectWorld(idx, true);
      });
      this.el.galleryGrid.appendChild(card);
    });
  }

  selectWorld(idx, openEditor = true) {
    this.currentIndex = Math.max(0, Math.min(this.maps.length - 1, idx));
    this.el.worldSelect.value = String(this.currentIndex);
    this._syncEditorForm();
    this._renderBrushes();
    this._rebuildAndSyncState();
    if (openEditor) {
      this.switchView('editor');
    }
  }

  _syncEditorForm() {
    const m = this.maps[this.currentIndex];
    this.el.editNameInput.value = m.name;
    this.el.editBiomeSelect.value = m.biome;
    this.el.editTaglineInput.value = m.tagline || '';
    this.el.editTipInput.value = m.tip || '';
    this.el.editAiUnitLv.value = String(m.ai?.maxUnitLevel || 1);
    this.el.editAiTowerLv.value = String(m.ai?.maxTowerLevel || 1);
    this.el.editAiBoss.value = String(Boolean(m.ai?.allowBoss));
    const ecoStr = Number(m.ai?.goldMult || 1).toFixed(2);
    const hasOpt = Array.from(this.el.editAiEco.options).some((o) => o.value === ecoStr);
    this.el.editAiEco.value = hasOpt ? ecoStr : '1.00';
  }

  _renderBrushes() {
    const biome = this.maps[this.currentIndex].biome;
    const renderGroup = (container, group) => {
      container.innerHTML = '';
      for (const b of BRUSHES.filter((x) => x.group === group)) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `ed-brush-btn${this.activeBrush === b.ch ? ' ed-brush-active' : ''}`;
        btn.dataset.brush = b.ch;
        const iconUrl = this.renderer.renderTileIconDataUrl(b.tileType, biome);
        btn.innerHTML = `
          <img src="${iconUrl}" alt="" aria-hidden="true" />
          <span class="ed-brush-name">${b.short}</span>
          <span class="ed-brush-tag">${b.tag}</span>
        `;
        btn.addEventListener('click', () => {
          this.activeBrush = b.ch;
          this._renderBrushes();
          this._syncBrushExplainer();
        });
        container.appendChild(btn);
      }
    };
    renderGroup(this.el.powerBrushGrid, 'power');
    renderGroup(this.el.terrainBrushGrid, 'terrain');
    this._syncBrushExplainer();
  }

  _syncBrushExplainer() {
    const m = this.maps[this.currentIndex];
    const b = BRUSH_BY_CHAR[this.activeBrush] || BRUSHES[0];
    const counts = countChars(m.layout);
    const n = counts[b.ch] || 0;
    this.el.brushExplainerImg.src = this.renderer.renderTileIconDataUrl(b.tileType, m.biome);
    this.el.brushExplainerName.textContent = b.name;
    this.el.brushExplainerCount.textContent = `${n} on map`;
    this.el.brushExplainerDesc.textContent = b.desc;
  }

  _rebuildAndSyncState() {
    const m = this.maps[this.currentIndex];
    this.previewState = this._buildPreviewState(m);

    // Path status pill
    if (this.previewState.valid) {
      this.el.pathStatusPill.className = 'ed-path-pill ed-path-ok';
      this.el.pathStatusPill.textContent = `✓ Valid • Path ${this.previewState.pathLen.toFixed(1)}`;
    } else {
      this.el.pathStatusPill.className = 'ed-path-pill ed-path-bad';
      this.el.pathStatusPill.textContent = '⚠️ PATH BLOCKED! Open Spawn → Goal';
    }

    this.el.undoBtn.disabled = this.undoStacks[this.currentIndex].length === 0;
    this._syncBrushExplainer();
    this._renderLevelPowersPanel();
    this.renderEditorCanvas(0);
  }

  _renderLevelPowersPanel() {
    const m = this.maps[this.currentIndex];
    const st = this.previewState;
    const biome = m.biome;
    const items = [
      {
        ch: '*',
        tileType: TILE.POWER,
        title: 'Gold Power Shrines',
        count: st.counts['*'],
        desc: 'Towers built on glowing gold star tiles gain +30% Damage & +20% Range.',
        swappable: true,
      },
      {
        ch: '>',
        tileType: TILE.BOOST,
        title: 'Speed Boost Pads',
        count: st.counts['>'],
        desc: 'Enemies sprint +55% faster across chevron tiles — wall around or slow them!',
        swappable: true,
      },
      {
        ch: '+',
        tileType: TILE.HEAL,
        title: 'Healing Springs',
        count: st.counts['+'],
        desc: 'Enemies regenerate +8% max HP/sec while crossing emerald cross tiles.',
        swappable: true,
      },
      {
        ch: '~',
        tileType: TILE.CURRENT,
        title: 'Hazard Pools / Chasms',
        count: st.counts['~'],
        desc: 'Unwalkable terrain gaps (river, swamp, sky clouds, lava). Towers shoot right over them!',
        swappable: true,
      },
      {
        ch: 'S',
        tileType: TILE.SPAWN,
        title: st.dualSpawns ? 'Dual Spawn Gates (Active!)' : 'Spawn Gates',
        count: st.counts.S,
        desc: st.dualSpawns
          ? '2 separate entry portals active — attackers split across both lanes!'
          : 'Single spawn zone. Paint a wall/gap between S tiles to create Dual Spawn Gates.',
        swappable: false,
      },
    ];

    this.el.levelPowersList.innerHTML = '';
    for (const item of items) {
      const iconUrl = this.renderer.renderTileIconDataUrl(item.tileType, biome);
      const row = document.createElement('div');
      row.className = `ed-power-row${item.count > 0 ? ' ed-power-present' : ''}`;

      let swapHtml = '';
      if (item.swappable) {
        const targets = [
          { ch: '*', label: '→ Swap all to Gold Shrines (*)' },
          { ch: '>', label: '→ Swap all to Speed Pads (>)' },
          { ch: '+', label: '→ Swap all to Heal Springs (+)' },
          { ch: '~', label: '→ Swap all to Hazard Pools (~)' },
          { ch: '#', label: '→ Swap all to Solid Walls (#)' },
          { ch: '.', label: '→ Clear all to Open Floor (.)' },
        ].filter((t) => t.ch !== item.ch);
        swapHtml = `
          <select class="ed-pwr-swap-select" data-swap-from="${item.ch}" ${item.count === 0 ? 'disabled' : ''}>
            <option value="">🔄 Swap / Clear all ${item.count}...</option>
            ${targets.map((t) => `<option value="${t.ch}">${t.label}</option>`).join('')}
          </select>
        `;
      }

      row.innerHTML = `
        <div class="ed-power-row-top">
          <img class="ed-power-ico" src="${iconUrl}" alt="" aria-hidden="true" />
          <div class="ed-power-copy">
            <div class="ed-power-title-line">
              <strong>${item.title}</strong>
              <span class="ed-power-badge${item.count > 0 ? ' ed-power-badge-on' : ''}">${item.count} on map</span>
            </div>
            <p>${item.desc}</p>
          </div>
        </div>
        <div class="ed-power-actions">
          <button class="ed-pwr-paint-btn" type="button" data-paint-ch="${item.ch}">🎨 Paint ${BRUSH_BY_CHAR[item.ch].short}</button>
          ${swapHtml}
        </div>
      `;

      row.querySelector('.ed-pwr-paint-btn').addEventListener('click', () => {
        this.activeBrush = item.ch;
        this._renderBrushes();
        this.el.editorCanvas.scrollIntoView({ behavior: 'smooth', block: 'center' });
        this.showToast(`🎨 Brush: ${BRUSH_BY_CHAR[item.ch].name}`);
      });

      const swapSel = row.querySelector('.ed-pwr-swap-select');
      if (swapSel) {
        swapSel.addEventListener('change', () => {
          const toCh = swapSel.value;
          if (!toCh) return;
          this.swapAllTiles(item.ch, toCh);
          swapSel.value = '';
        });
      }

      this.el.levelPowersList.appendChild(row);
    }
  }

  _renderCampaignPowerRef() {
    const list = [
      POWERUPS.freeze,
      POWERUPS.turbo_clock,
      POWERUPS.double_spawn,
      POWERUPS.nuke,
      POWERUPS.overclock,
    ];
    this.el.campaignPowersRef.innerHTML = list
      .map((p) => {
        const iconUrl = this.renderer.renderPowerIconDataUrl(p.id);
        return `
          <div class="ed-ref-row">
            <img src="${iconUrl}" alt="" aria-hidden="true" />
            <div class="ed-ref-copy">
              <strong>${p.name} (${p.badge})</strong>
              <span>${p.rulesDesc}</span>
            </div>
          </div>
        `;
      })
      .join('');
  }

  renderEditorCanvas(dt = 0) {
    if (!this.previewState) return;
    this.renderer.render(
      { map: this.previewState.map, boards: [this.previewState.board] },
      { viewingEnemy: false },
      dt
    );
  }

  _pushUndo() {
    const m = this.maps[this.currentIndex];
    const stack = this.undoStacks[this.currentIndex];
    stack.push([...m.layout]);
    if (stack.length > 40) stack.shift();
  }

  paintAtClientPoint(clientX, clientY) {
    const tile = this.renderer.screenToGrid(clientX, clientY);
    if (!tile) return;
    const key = `${tile.col},${tile.row}:${this.activeBrush}`;
    if (key === this.lastPaintedKey) return;
    this.lastPaintedKey = key;

    const m = this.maps[this.currentIndex];
    const colsToPaint = [tile.col];
    if (this.mirrorMode) {
      const mirrorCol = GRID_COLS - 1 - tile.col;
      if (mirrorCol !== tile.col) colsToPaint.push(mirrorCol);
    }

    let changed = false;
    const rowStr = m.layout[tile.row];
    const chars = rowStr.split('');
    for (const c of colsToPaint) {
      if (chars[c] !== this.activeBrush) {
        if (!this.strokePushedUndo) {
          this._pushUndo();
          this.strokePushedUndo = true;
        }
        chars[c] = this.activeBrush;
        changed = true;
      }
    }

    if (changed) {
      m.layout[tile.row] = chars.join('');
      this._persistCurrent();
      this._rebuildAndSyncState();
    }
  }

  swapAllTiles(fromCh, toCh) {
    const m = this.maps[this.currentIndex];
    this._pushUndo();
    let swapped = 0;
    m.layout = m.layout.map((row) =>
      row
        .split('')
        .map((ch) => {
          if (ch === fromCh) {
            swapped += 1;
            return toCh;
          }
          return ch;
        })
        .join('')
    );
    if (swapped > 0) {
      this._persistCurrent();
      this._rebuildAndSyncState();
      this.showToast(`🔄 Swapped ${swapped} ${BRUSH_BY_CHAR[fromCh].short} → ${BRUSH_BY_CHAR[toCh].short}!`);
    }
  }

  undo() {
    const stack = this.undoStacks[this.currentIndex];
    if (stack.length === 0) return;
    this.maps[this.currentIndex].layout = stack.pop();
    this._persistCurrent();
    this._rebuildAndSyncState();
    this.showToast('↩ Undid last edit');
  }

  resetCurrentWorld() {
    const def = this.defaults[this.currentIndex];
    this._pushUndo();
    this.maps[this.currentIndex] = cloneRaw(def);
    this._persistCurrent();
    this._syncEditorForm();
    this._renderBrushes();
    this._rebuildAndSyncState();
    this.showToast(`↺ Reset World ${def.level} to default`);
  }

  resetAllWorlds() {
    this.maps = this.defaults.map((def, idx) => cloneRaw(this._baselineFor(idx)));
    this.undoStacks = Array.from({ length: this.maps.length }, () => []);
    this.savedOverrides = {};
    saveJsonKey(CUSTOM_MAPS_STORAGE_KEY, {});
    this._refreshWorldSelect();
    this._syncEditorForm();
    this._renderBrushes();
    this._rebuildAndSyncState();
    this.renderGallery();
    const hasLive = Object.keys(this.publishedMaps).length > 0;
    this.showToast(
      hasLive
        ? '↺ Cleared local drafts (live published worlds kept)'
        : '↺ All 10 worlds restored to defaults'
    );
  }

  _showPubMsg(el, text, isErr = false) {
    if (!text) {
      el.classList.add('ed-hidden');
      el.textContent = '';
      el.className = 'ed-pub-msg ed-hidden';
      return;
    }
    el.textContent = text;
    el.className = `ed-pub-msg ${isErr ? 'ed-pub-msg-err' : 'ed-pub-msg-ok'}`;
  }

  openPublishModal() {
    this.adminToken = getStoredAdminToken();
    const drafts = this._getDraftIndices();
    this.publishScope = drafts.length > 1 ? 'all' : 'current';
    this._showPubMsg(this.el.pubAuthMsg, '');
    this._showPubMsg(this.el.pubActionMsg, '');
    this._syncPublishAuthView();
    this._refreshPublishModal();
    this.el.publishOverlay.classList.remove('ed-hidden');
    if (!this.adminToken) {
      setTimeout(() => this.el.pubPasswordInput?.focus(), 60);
    }
  }

  _syncPublishAuthView() {
    const authed = Boolean(this.adminToken);
    this.el.pubAuthView.classList.toggle('ed-hidden', authed);
    this.el.pubReadyView.classList.toggle('ed-hidden', !authed);
  }

  _getPublishTargetIndices() {
    if (this.publishScope === 'all') {
      return this._getDraftIndices();
    }
    return [this.currentIndex];
  }

  _refreshPublishModal() {
    const cur = this.maps[this.currentIndex];
    const drafts = this._getDraftIndices();
    this.el.pubCurrentWorldLbl.textContent = `W${cur.level}`;
    this.el.pubDraftCountLbl.textContent = String(drafts.length);
    this.el.pubScopeCurrentBtn.classList.toggle('ed-exp-active', this.publishScope === 'current');
    this.el.pubScopeAllBtn.classList.toggle('ed-exp-active', this.publishScope === 'all');

    const targets = this._getPublishTargetIndices();
    const isCurLive = this.isWorldLive(this.currentIndex);
    this.el.unpublishCurrentBtn.classList.toggle('ed-hidden', !isCurLive);
    this.el.unpublishCurrentBtn.textContent = `↺ Revert W${cur.level} to Built-In Default`;

    if (targets.length === 0) {
      this.el.pubSummaryBox.innerHTML =
        'No unpublished drafts right now. Edit any world or tap <b>This World</b> to republish the current map.';
      this.el.confirmPublishBtn.disabled = true;
      this.el.confirmPublishBtn.textContent = '🚀 Publish Live Now';
      return;
    }

    const checks = targets.map((idx) => {
      const m = this.maps[idx];
      const st = this._buildPreviewState(m);
      return { idx, m, st };
    });
    const blocked = checks.filter((c) => !c.st.valid);

    if (targets.length === 1) {
      const { idx, m, st } = checks[0];
      const statusText = this.isWorldDraft(idx)
        ? '🟡 Local draft ready to go live'
        : this.isWorldLive(idx)
          ? '🟢 Already live (will re-save)'
          : '⚪ Matches built-in default';
      const pathLine = st.valid
        ? `✅ Path valid (${st.pathLen.toFixed(1)} tiles)`
        : '⚠️ BLOCKED PATH! Open a path from Spawn → Goal first.';
      this.el.pubSummaryBox.innerHTML = `
        <div><strong>World ${m.level}: ${escapeHtml(m.name)}</strong> (${escapeHtml(m.biome)})</div>
        <div>${statusText}</div>
        <div>${pathLine}</div>
        <div>Tiles: ★${st.counts['*']} &bull; &gt;${st.counts['>']} &bull; +${st.counts['+']} &bull; ~${st.counts['~']}</div>
      `;
      this.el.confirmPublishBtn.textContent = `🚀 Publish World ${m.level} Live`;
    } else {
      const rows = checks
        .map(
          ({ m, st }) =>
            `<li><strong>W${m.level}: ${escapeHtml(m.name)}</strong> — ${
              st.valid ? `✓ Path ${st.pathLen.toFixed(0)}` : '⚠️ BLOCKED'
            }</li>`
        )
        .join('');
      this.el.pubSummaryBox.innerHTML = `
        <div><strong>${targets.length} Draft Worlds Ready to Publish Live:</strong></div>
        <ul>${rows}</ul>
      `;
      this.el.confirmPublishBtn.textContent = `🚀 Publish All ${targets.length} Worlds Live`;
    }

    this.el.confirmPublishBtn.disabled = this.isPublishing || blocked.length > 0;
  }

  async _handleAdminLogin(e) {
    e.preventDefault();
    const pw = this.el.pubPasswordInput.value;
    if (!pw) return;
    this.el.pubLoginSubmitBtn.disabled = true;
    this.el.pubLoginSubmitBtn.textContent = 'Unlocking...';
    this._showPubMsg(this.el.pubAuthMsg, '');

    const res = await callSupabaseRpc('sf_admin_login', { p_password: pw });
    this.el.pubLoginSubmitBtn.disabled = false;
    this.el.pubLoginSubmitBtn.textContent = '🔓 Unlock Live Publishing';

    if (!res.ok || !res.session_token) {
      this._showPubMsg(this.el.pubAuthMsg, res.error || 'Incorrect admin password.', true);
      return;
    }

    this.el.pubPasswordInput.value = '';
    this.adminToken = res.session_token;
    storeAdminToken(res.session_token);
    this._syncPublishAuthView();
    this._refreshPublishModal();
    this.showToast('🔓 Live publishing unlocked!');
  }

  async _handlePublishLive() {
    if (this.isPublishing || !this.adminToken) return;
    const targets = this._getPublishTargetIndices();
    if (targets.length === 0) return;

    const payloads = [];
    for (const idx of targets) {
      const m = this.maps[idx];
      const st = this._buildPreviewState(m);
      if (!st.valid) {
        this._showPubMsg(
          this.el.pubActionMsg,
          `⚠️ World ${m.level} has a blocked Spawn → Goal path! Fix it before publishing.`,
          true
        );
        return;
      }
      payloads.push(serializeMapPayload(m));
    }

    this.isPublishing = true;
    this.el.confirmPublishBtn.disabled = true;
    this.el.confirmPublishBtn.textContent = 'Publishing Live...';
    this._showPubMsg(this.el.pubActionMsg, '');

    const res = await callSupabaseRpc('mw_publish_maps', {
      p_session_token: this.adminToken,
      p_maps: payloads,
    });

    this.isPublishing = false;

    if (!res.ok) {
      const errMsg = res.error || 'Could not publish maps.';
      if (/session|sign in|expired|unauthorized/i.test(errMsg)) {
        this.adminToken = '';
        storeAdminToken('');
        this._syncPublishAuthView();
        this._showPubMsg(this.el.pubAuthMsg, errMsg, true);
      } else {
        this._showPubMsg(this.el.pubActionMsg, errMsg, true);
      }
      this._refreshPublishModal();
      return;
    }

    const updatedAt = res.updated_at || new Date().toISOString();
    for (const p of payloads) {
      const key = String(p.level);
      this.publishedMaps[key] = { ...p, updated_at: updatedAt };
      delete this.savedOverrides[key];
    }
    saveJsonKey(PUBLISHED_MAPS_CACHE_KEY, this.publishedMaps);
    saveJsonKey(CUSTOM_MAPS_STORAGE_KEY, this.savedOverrides);

    this._refreshWorldSelect();
    this.renderGallery();
    this._refreshPublishModal();

    const label =
      payloads.length === 1
        ? `World ${payloads[0].level} (${payloads[0].name})`
        : `${payloads.length} worlds`;
    this._showPubMsg(
      this.el.pubActionMsg,
      `✅ Published ${label} live! Every player on swishfish.com/towerdefense now loads your updated map.`
    );
    this.showToast(`🚀 ${label} published live!`, 2800);
  }

  async _handleUnpublishCurrent() {
    if (this.isPublishing || !this.adminToken) return;
    const m = this.maps[this.currentIndex];
    const key = String(m.level);

    this.isPublishing = true;
    this.el.unpublishCurrentBtn.disabled = true;
    this._showPubMsg(this.el.pubActionMsg, '');

    const res = await callSupabaseRpc('mw_unpublish_map', {
      p_session_token: this.adminToken,
      p_level: m.level,
    });

    this.isPublishing = false;
    this.el.unpublishCurrentBtn.disabled = false;

    if (!res.ok) {
      const errMsg = res.error || 'Could not revert world.';
      if (/session|sign in|expired|unauthorized/i.test(errMsg)) {
        this.adminToken = '';
        storeAdminToken('');
        this._syncPublishAuthView();
        this._showPubMsg(this.el.pubAuthMsg, errMsg, true);
      } else {
        this._showPubMsg(this.el.pubActionMsg, errMsg, true);
      }
      this._refreshPublishModal();
      return;
    }

    delete this.publishedMaps[key];
    delete this.savedOverrides[key];
    saveJsonKey(PUBLISHED_MAPS_CACHE_KEY, this.publishedMaps);
    saveJsonKey(CUSTOM_MAPS_STORAGE_KEY, this.savedOverrides);

    this.maps[this.currentIndex] = cloneRaw(this.defaults[this.currentIndex]);
    this.undoStacks[this.currentIndex] = [];
    this._refreshWorldSelect();
    this._syncEditorForm();
    this._renderBrushes();
    this._rebuildAndSyncState();
    this.renderGallery();
    this._refreshPublishModal();

    this._showPubMsg(this.el.pubActionMsg, `↺ World ${m.level} reverted to built-in default live!`);
    this.showToast(`↺ World ${m.level} reverted to default`, 2600);
  }

  _handleAdminSignOut() {
    const tok = this.adminToken;
    this.adminToken = '';
    storeAdminToken('');
    this._showPubMsg(this.el.pubActionMsg, '');
    this._showPubMsg(this.el.pubAuthMsg, '');
    this._syncPublishAuthView();
    if (tok) {
      callSupabaseRpc('sf_admin_logout', { p_session_token: tok }).catch(() => {});
    }
    this.showToast('🔒 Signed out of live publishing');
  }

  _buildExportPayload(mode) {
    const formatOne = (m) => serializeMapPayload(m);

    if (mode === 'changed') {
      const changed = this.maps.filter((_, i) => this.isMapEdited(i)).map(formatOne);
      const list = changed.length > 0 ? changed : this.maps.map(formatOne);
      return JSON.stringify(list, null, 2);
    }
    return JSON.stringify(formatOne(this.maps[this.currentIndex]), null, 2);
  }

  openExportModal() {
    const changedCount = this.maps.filter((_, i) => this.isMapEdited(i)).length;
    this.el.expChangedCount.textContent = String(changedCount);
    this.exportMode = changedCount > 1 ? 'changed' : 'current';
    this._refreshExportModal();
    this.el.exportOverlay.classList.remove('ed-hidden');
  }

  _refreshExportModal() {
    this.el.expCurrentBtn.classList.toggle('ed-exp-active', this.exportMode === 'current');
    this.el.expChangedBtn.classList.toggle('ed-exp-active', this.exportMode === 'changed');
    this.el.exportTextarea.value = this._buildExportPayload(this.exportMode);
  }

  downloadCurrentWorldPng() {
    const m = this.maps[this.currentIndex];
    const st = this.previewState || this._buildPreviewState(m);
    const out = document.createElement('canvas');
    out.width = 540;
    out.height = 840;
    const ctx = out.getContext('2d');
    ctx.fillStyle = '#0c2436';
    ctx.fillRect(0, 0, out.width, out.height);

    // Header banner
    ctx.fillStyle = '#fde047';
    ctx.font = '900 26px system-ui, -apple-system, sans-serif';
    ctx.fillText(`World ${m.level}: ${m.name}`, 24, 42);
    ctx.fillStyle = '#bae6fd';
    ctx.font = '700 16px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      `Biome: ${m.biome} • Path: ${st.valid ? st.pathLen.toFixed(1) : 'BLOCKED'} • ★${st.counts['*']} >${st.counts['>']} +${st.counts['+']} ~${st.counts['~']}`,
      24,
      68
    );

    // Render live board snapshot
    const boardCanvas = document.createElement('canvas');
    boardCanvas.width = 492;
    boardCanvas.height = 710;
    const r = new GameRenderer(boardCanvas, null, this.assets);
    r.dpr = 1;
    r.width = 492;
    r.height = 710;
    r.tileSize = Math.floor(Math.min((492 - 20) / GRID_COLS, (710 - 20) / GRID_ROWS));
    r.offsetX = Math.floor((492 - r.tileSize * GRID_COLS) / 2);
    r.offsetY = Math.floor((710 - r.tileSize * GRID_ROWS) / 2);
    r.render({ map: st.map, boards: [st.board] }, { viewingEnemy: false }, 0);
    ctx.drawImage(boardCanvas, 24, 84);

    // Footer legend
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 13px system-ui, -apple-system, sans-serif';
    ctx.fillText('★ Shrine (+30% DMG/+20% RNG) • > Speed (+55%) • + Heal (+8%/s) • ~ Hazard', 24, 822);

    const a = document.createElement('a');
    a.href = out.toDataURL('image/png');
    a.download = `mazewars-world-${m.level}-${m.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    a.click();
    this.showToast(`📸 Saved World ${m.level} PNG!`);
  }

  downloadAll10SheetPng() {
    const out = document.createElement('canvas');
    const cols = 5;
    const rows = 2;
    const cellW = 280;
    const cellH = 440;
    out.width = cols * cellW + 40;
    out.height = rows * cellH + 80;
    const ctx = out.getContext('2d');
    ctx.fillStyle = '#0b2030';
    ctx.fillRect(0, 0, out.width, out.height);

    ctx.fillStyle = '#fde047';
    ctx.font = '900 28px system-ui, -apple-system, sans-serif';
    ctx.fillText('SwishFish Maze Wars — All 10 Worlds Map Sheet', 24, 44);

    const off = document.createElement('canvas');
    off.width = 250;
    off.height = 360;
    const r = new GameRenderer(off, null, this.assets);
    r.dpr = 1;
    r.width = 250;
    r.height = 360;
    r.tileSize = Math.floor(Math.min((250 - 12) / GRID_COLS, (360 - 12) / GRID_ROWS));
    r.offsetX = Math.floor((250 - r.tileSize * GRID_COLS) / 2);
    r.offsetY = Math.floor((360 - r.tileSize * GRID_ROWS) / 2);

    this.maps.forEach((m, idx) => {
      const c = idx % cols;
      const rw = Math.floor(idx / cols);
      const bx = 20 + c * cellW;
      const by = 66 + rw * cellH;
      const st = this._buildPreviewState(m);
      r.render({ map: st.map, boards: [st.board] }, { viewingEnemy: false }, 0);

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 16px system-ui, -apple-system, sans-serif';
      ctx.fillText(`W${m.level}: ${m.name}`, bx + 12, by + 22);
      ctx.fillStyle = '#7dd3fc';
      ctx.font = '700 12px system-ui, -apple-system, sans-serif';
      ctx.fillText(
        `★${st.counts['*']}  >${st.counts['>']}  +${st.counts['+']}  ~${st.counts['~']}  Path:${st.valid ? st.pathLen.toFixed(0) : 'BLK'}`,
        bx + 12,
        by + 40
      );
      ctx.drawImage(off, bx + 12, by + 48);
    });

    const a = document.createElement('a');
    a.href = out.toDataURL('image/png');
    a.download = 'mazewars-all-10-worlds.png';
    a.click();
    this.showToast('📸 Saved All-10-Worlds Map Sheet PNG!');
  }

  showToast(msg, ms = 2200) {
    this.el.edToast.textContent = msg;
    this.el.edToast.classList.remove('ed-hidden');
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.el.edToast.classList.add('ed-hidden');
    }, ms);
  }

  _bindEvents() {
    this.el.tabGalleryBtn.addEventListener('click', () => this.switchView('gallery'));
    this.el.tabEditorBtn.addEventListener('click', () => this.switchView('editor'));

    this.el.playtestBtn.addEventListener('click', () => {
      const m = this.maps[this.currentIndex];
      const st = this._buildPreviewState(m);
      if (!st.valid) {
        this.showToast('⚠️ Fix blocked Spawn → Goal path before playtesting!', 2800);
        return;
      }
      this._persistCurrent();
      window.location.href = `index.html?testMap=${m.level}`;
    });

    this.el.openPublishBtn.addEventListener('click', () => this.openPublishModal());
    this.el.closePublishBtn.addEventListener('click', () => this.el.publishOverlay.classList.add('ed-hidden'));
    this.el.publishOverlay.addEventListener('click', (e) => {
      if (e.target === this.el.publishOverlay) this.el.publishOverlay.classList.add('ed-hidden');
    });
    this.el.pubLoginForm.addEventListener('submit', (e) => this._handleAdminLogin(e));
    this.el.pubScopeCurrentBtn.addEventListener('click', () => {
      this.publishScope = 'current';
      this._showPubMsg(this.el.pubActionMsg, '');
      this._refreshPublishModal();
    });
    this.el.pubScopeAllBtn.addEventListener('click', () => {
      this.publishScope = 'all';
      this._showPubMsg(this.el.pubActionMsg, '');
      this._refreshPublishModal();
    });
    this.el.confirmPublishBtn.addEventListener('click', () => this._handlePublishLive());
    this.el.unpublishCurrentBtn.addEventListener('click', () => this._handleUnpublishCurrent());
    this.el.pubSignOutBtn.addEventListener('click', () => this._handleAdminSignOut());

    this.el.openExportBtn.addEventListener('click', () => this.openExportModal());
    this.el.closeExportBtn.addEventListener('click', () => this.el.exportOverlay.classList.add('ed-hidden'));
    this.el.exportOverlay.addEventListener('click', (e) => {
      if (e.target === this.el.exportOverlay) this.el.exportOverlay.classList.add('ed-hidden');
    });
    this.el.expCurrentBtn.addEventListener('click', () => {
      this.exportMode = 'current';
      this._refreshExportModal();
    });
    this.el.expChangedBtn.addEventListener('click', () => {
      this.exportMode = 'changed';
      this._refreshExportModal();
    });
    this.el.copyExportBtn.addEventListener('click', async () => {
      const txt = this.el.exportTextarea.value;
      try {
        await navigator.clipboard.writeText(txt);
        this.showToast('✅ Copied! Paste in chat to publish live!');
      } catch {
        this.el.exportTextarea.select();
        document.execCommand('copy');
        this.showToast('✅ Copied to clipboard!');
      }
    });
    this.el.downloadPngBtn.addEventListener('click', () => this.downloadCurrentWorldPng());
    this.el.saveAllPngBtn.addEventListener('click', () => this.downloadAll10SheetPng());
    this.el.resetAllBtn.addEventListener('click', () => this.resetAllWorlds());

    // World switcher
    this.el.prevWorldBtn.addEventListener('click', () => {
      this.selectWorld((this.currentIndex + this.maps.length - 1) % this.maps.length, false);
    });
    this.el.nextWorldBtn.addEventListener('click', () => {
      this.selectWorld((this.currentIndex + 1) % this.maps.length, false);
    });
    this.el.worldSelect.addEventListener('change', () => {
      this.selectWorld(Number(this.el.worldSelect.value) || 0, false);
    });

    // Quick tools
    this.el.toggleMirrorBtn.addEventListener('click', () => {
      this.mirrorMode = !this.mirrorMode;
      this.el.toggleMirrorBtn.classList.toggle('ed-chip-on', this.mirrorMode);
      this.showToast(this.mirrorMode ? '🪞 Mirror Symmetry ON' : '🪞 Mirror Symmetry OFF');
    });
    this.el.toggleAiBtn.addEventListener('click', () => {
      this.showAiBlueprint = !this.showAiBlueprint;
      this.el.toggleAiBtn.classList.toggle('ed-chip-on', this.showAiBlueprint);
      this._rebuildAndSyncState();
      this.showToast(this.showAiBlueprint ? '🤖 Showing AI Tower Blueprint' : '🤖 Hid AI Blueprint');
    });
    this.el.undoBtn.addEventListener('click', () => this.undo());
    this.el.resetWorldBtn.addEventListener('click', () => this.resetCurrentWorld());

    // Touch & pointer drag-to-paint on the live board canvas (iOS Safari hardened!)
    const cv = this.el.editorCanvas;
    cv.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try {
        cv.setPointerCapture(e.pointerId);
      } catch {
        // ignore if unsupported
      }
      this.isPainting = true;
      this.lastPaintedKey = null;
      this.strokePushedUndo = false;
      this.paintAtClientPoint(e.clientX, e.clientY);
    });
    cv.addEventListener('pointermove', (e) => {
      if (!this.isPainting) return;
      e.preventDefault();
      this.paintAtClientPoint(e.clientX, e.clientY);
    });
    // Explicitly prevent iOS Safari rubber-band scroll while dragging across the canvas
    cv.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) e.preventDefault();
    }, { passive: false });
    cv.addEventListener('touchmove', (e) => {
      if (e.touches.length === 1) e.preventDefault();
    }, { passive: false });
    const endPaint = () => {
      this.isPainting = false;
      this.lastPaintedKey = null;
      this.strokePushedUndo = false;
    };
    cv.addEventListener('pointerup', endPaint);
    cv.addEventListener('pointercancel', endPaint);

    // Metadata & AI form listeners
    this.el.editNameInput.addEventListener('input', () => {
      this.maps[this.currentIndex].name = this.el.editNameInput.value.trim() || this.defaults[this.currentIndex].name;
      this._persistCurrent();
    });
    this.el.editBiomeSelect.addEventListener('change', () => {
      this.maps[this.currentIndex].biome = this.el.editBiomeSelect.value;
      this._persistCurrent();
      this._renderBrushes();
      this._rebuildAndSyncState();
    });
    this.el.editTaglineInput.addEventListener('input', () => {
      this.maps[this.currentIndex].tagline = this.el.editTaglineInput.value;
      this._persistCurrent();
    });
    this.el.editTipInput.addEventListener('input', () => {
      this.maps[this.currentIndex].tip = this.el.editTipInput.value;
      this._persistCurrent();
    });
    this.el.editAiUnitLv.addEventListener('change', () => {
      this.maps[this.currentIndex].ai.maxUnitLevel = Number(this.el.editAiUnitLv.value) || 1;
      this._persistCurrent();
    });
    this.el.editAiTowerLv.addEventListener('change', () => {
      this.maps[this.currentIndex].ai.maxTowerLevel = Number(this.el.editAiTowerLv.value) || 1;
      this._persistCurrent();
      this._rebuildAndSyncState();
    });
    this.el.editAiBoss.addEventListener('change', () => {
      this.maps[this.currentIndex].ai.allowBoss = this.el.editAiBoss.value === 'true';
      this._persistCurrent();
    });
    this.el.editAiEco.addEventListener('change', () => {
      const mult = Number(this.el.editAiEco.value) || 1;
      this.maps[this.currentIndex].ai.goldMult = mult;
      this.maps[this.currentIndex].ai.incomeMult = mult;
      this._persistCurrent();
    });

    window.addEventListener('resize', () => {
      if (this.activeView === 'editor') {
        this.renderer.resize();
        this.renderEditorCanvas(0);
      }
    });

    window.__MAZE_EDITOR__ = this;
  }
}

new MobileLevelEditor();
