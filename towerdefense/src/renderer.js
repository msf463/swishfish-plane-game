// SwishFish Maze Wars — Deluxe Hand-Inked Cartoon HiDPI Canvas Renderer
// Features:
//  - 10 distinct cave, mine, grotto, canyon, ice, ruins & volcanic biomes with 2.5D auto-tiled cliffs
//  - Illustrated Cave Portal Spawn Gate & Swishfish Golden Treasure Chest Goal Sanctuary
//  - Expressive multi-part cartoon Swishfish Towers (Cloud Shooter, Storm Cloud, Swishasaurus Rex) with Lv.1-3 evolutions
//  - Expressive cartoon Attackers (Scout Fry, Wishe Brute Cart, Moa Dasher, Crowned King Titan Boss)
//  - Reusable drawTowerPreview / drawAttackerPreview exports for the Unit & Tower Info Screen!

import {
  GRID_COLS,
  GRID_ROWS,
  TILE,
  TOWERS,
  POWER_TILE_RNG_MULT,
  getTowerLevelStats,
  getTowerDeployCost,
} from './constants.js?v=27';

// Safari < 15.4 roundRect polyfill
(function ensureRoundRect() {
  const proto = typeof CanvasRenderingContext2D !== 'undefined' ? CanvasRenderingContext2D.prototype : null;
  if (!proto || typeof proto.roundRect === 'function') return;
  proto.roundRect = function roundRect(x, y, w, h, r = 0) {
    const rad = Math.min(typeof r === 'number' ? r : r[0] || 0, Math.abs(w) / 2, Math.abs(h) / 2);
    this.moveTo(x + rad, y);
    this.lineTo(x + w - rad, y);
    this.quadraticCurveTo(x + w, y, x + w, y + rad);
    this.lineTo(x + w, y + h - rad);
    this.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    this.lineTo(x + rad, y + h);
    this.quadraticCurveTo(x, y + h, x, y + h - rad);
    this.lineTo(x, y + rad);
    this.quadraticCurveTo(x, y, x + rad, y);
    this.closePath();
    return this;
  };
})();

const BIOME_PALETTES = {
  cave: {
    // Level 1: Lush Emerald Crystal Cave (directly matches the beloved homepage arena look!)
    bgTop: '#164236',
    bgBot: '#091f1b',
    floorA: '#5db87a',
    floorB: '#4fa874',
    floorDetail: '#2e7d55',
    tileBevelHi: 'rgba(255, 255, 255, 0.16)',
    tileBevelLo: 'rgba(10, 38, 28, 0.14)',
    gridLine: 'rgba(12, 44, 32, 0.22)',
    frameBorder: '#fde047',
    cliffTop: '#33594e',
    cliffHi: '#4a7a6b',
    cliffFace: '#1e3a34',
    cliffDeep: '#122622',
    ink: '#0c1f1c',
    accent1: '#38bdf8',
    accent2: '#facc15',
    prop: 'crystal_moss',
    hazardFill: '#0ea5e9',
    hazardDeep: '#0369a1',
    hazardHi: '#e0f2fe',
    hazardType: 'pool',
    boostColor: '#38bdf8',
    moteColor: 'rgba(254, 240, 138, 0.72)',
    pathColor: 'rgba(254, 240, 138, 0.88)',
    pathInk: 'rgba(12, 34, 26, 0.42)',
  },
  jungle: {
    // Level 2: Vibrant Sunlit Tiki Palm Jungle
    bgTop: '#14532d',
    bgBot: '#082917',
    floorA: '#78d468',
    floorB: '#64c258',
    floorDetail: '#3f9938',
    tileBevelHi: 'rgba(255, 255, 255, 0.18)',
    tileBevelLo: 'rgba(14, 62, 24, 0.14)',
    gridLine: 'rgba(18, 72, 30, 0.22)',
    frameBorder: '#bef264',
    cliffTop: '#2f8242',
    cliffHi: '#4ade80',
    cliffFace: '#6e401d',
    cliffDeep: '#452610',
    ink: '#102e17',
    accent1: '#fde047',
    accent2: '#fb923c',
    prop: 'palm_jungle',
    hazardFill: '#06b6d4',
    hazardDeep: '#0e7490',
    hazardHi: '#cffafe',
    hazardType: 'river',
    boostColor: '#a3e635',
    moteColor: 'rgba(254, 240, 138, 0.76)',
    pathColor: 'rgba(254, 240, 138, 0.88)',
    pathInk: 'rgba(14, 52, 20, 0.46)',
  },
  mine: {
    // Level 3: Warm Golden Wishe Crystal Mine
    bgTop: '#452b1c',
    bgBot: '#21130b',
    floorA: '#e4be7e',
    floorB: '#d5ab69',
    floorDetail: '#a6793f',
    tileBevelHi: 'rgba(255, 252, 235, 0.22)',
    tileBevelLo: 'rgba(72, 38, 14, 0.15)',
    gridLine: 'rgba(72, 38, 14, 0.22)',
    frameBorder: '#fde047',
    cliffTop: '#7d5439',
    cliffHi: '#a67452',
    cliffFace: '#4d301e',
    cliffDeep: '#301c11',
    ink: '#1c0f08',
    accent1: '#fde047',
    accent2: '#38bdf8',
    prop: 'gold_mine',
    hazardFill: '#0284c7',
    hazardDeep: '#0c4a6e',
    hazardHi: '#bae6fd',
    hazardType: 'pool',
    boostColor: '#facc15',
    moteColor: 'rgba(253, 224, 71, 0.72)',
    pathColor: 'rgba(254, 249, 195, 0.90)',
    pathInk: 'rgba(66, 32, 8, 0.50)',
  },
  grotto: {
    // Level 6: Enchanted Toadstool Swamp Grotto
    bgTop: '#1f294a',
    bgBot: '#10152b',
    floorA: '#54ba8a',
    floorB: '#44a67a',
    floorDetail: '#287556',
    tileBevelHi: 'rgba(255, 255, 255, 0.16)',
    tileBevelLo: 'rgba(12, 42, 34, 0.16)',
    gridLine: 'rgba(14, 48, 38, 0.24)',
    frameBorder: '#f472b6',
    cliffTop: '#365950',
    cliffHi: '#528073',
    cliffFace: '#1e3630',
    cliffDeep: '#12221e',
    ink: '#0d191a',
    accent1: '#f43f5e',
    accent2: '#c084fc',
    prop: 'giant_shroom',
    hazardFill: '#14b8a6',
    hazardDeep: '#0f766e',
    hazardHi: '#99f6e4',
    hazardType: 'swamp',
    boostColor: '#34d399',
    moteColor: 'rgba(244, 114, 182, 0.78)',
    pathColor: 'rgba(254, 240, 138, 0.88)',
    pathInk: 'rgba(15, 38, 32, 0.45)',
  },
  canyon: {
    // Level 4: Vivid Sunstone Red-Rock Canyon
    bgTop: '#8c2d12',
    bgBot: '#3d1406',
    floorA: '#f5c27f',
    floorB: '#e6ae68',
    floorDetail: '#bd7c3c',
    tileBevelHi: 'rgba(255, 248, 225, 0.22)',
    tileBevelLo: 'rgba(114, 38, 12, 0.15)',
    gridLine: 'rgba(114, 38, 12, 0.22)',
    frameBorder: '#fdba74',
    cliffTop: '#d96234',
    cliffHi: '#f58c5b',
    cliffFace: '#8f3416',
    cliffDeep: '#5e200c',
    ink: '#2e1006',
    accent1: '#fde047',
    accent2: '#65a30d',
    prop: 'canyon_mesa',
    hazardFill: '#0284c7',
    hazardDeep: '#075985',
    hazardHi: '#e0f2fe',
    hazardType: 'river',
    boostColor: '#38bdf8',
    moteColor: 'rgba(254, 215, 170, 0.65)',
    pathColor: 'rgba(254, 249, 195, 0.90)',
    pathInk: 'rgba(84, 28, 10, 0.50)',
  },
  ice_cave: {
    // Level 5: Sparkling Frostbite Crystal Glacier
    bgTop: '#0c5c7a',
    bgBot: '#06263d',
    floorA: '#c4ecfd',
    floorB: '#a8dff7',
    floorDetail: '#6cb9df',
    tileBevelHi: 'rgba(255, 255, 255, 0.36)',
    tileBevelLo: 'rgba(12, 74, 110, 0.14)',
    gridLine: 'rgba(12, 74, 110, 0.22)',
    frameBorder: '#7dd3fc',
    cliffTop: '#3eb4dc',
    cliffHi: '#a5eeff',
    cliffFace: '#1c6f96',
    cliffDeep: '#104663',
    ink: '#082c42',
    accent1: '#ffffff',
    accent2: '#38bdf8',
    prop: 'ice_crystal',
    hazardFill: '#0284c7',
    hazardDeep: '#082f49',
    hazardHi: '#e0f2fe',
    hazardType: 'ice',
    boostColor: '#0ea5e9',
    moteColor: 'rgba(255, 255, 255, 0.9)',
    pathColor: 'rgba(254, 240, 138, 0.94)',
    pathInk: 'rgba(8, 52, 82, 0.58)',
  },
  ruins: {
    // Level 7: Sunlit Golden Aztec Temple Ruins
    bgTop: '#4e421c',
    bgBot: '#241e0c',
    floorA: '#ecd498',
    floorB: '#dcc07f',
    floorDetail: '#ad9053',
    tileBevelHi: 'rgba(255, 252, 230, 0.24)',
    tileBevelLo: 'rgba(66, 52, 20, 0.15)',
    gridLine: 'rgba(66, 52, 20, 0.22)',
    frameBorder: '#facc15',
    cliffTop: '#8e8a6b',
    cliffHi: '#b5b190',
    cliffFace: '#595742',
    cliffDeep: '#383628',
    ink: '#1f1d13',
    accent1: '#facc15',
    accent2: '#22c55e',
    prop: 'temple_ruins',
    hazardFill: '#0d9488',
    hazardDeep: '#115e59',
    hazardHi: '#ccfbf1',
    hazardType: 'pool',
    boostColor: '#facc15',
    moteColor: 'rgba(254, 240, 138, 0.72)',
    pathColor: 'rgba(254, 249, 195, 0.92)',
    pathInk: 'rgba(54, 42, 16, 0.52)',
  },
  moa_grotto: {
    // Level 8: Luminous Bioluminescent Moa Coral Reef
    bgTop: '#0a2a47',
    bgBot: '#041224',
    floorA: '#236e8a',
    floorB: '#1b5b75',
    floorDetail: '#103e52',
    tileBevelHi: 'rgba(165, 243, 252, 0.16)',
    tileBevelLo: 'rgba(4, 18, 36, 0.20)',
    gridLine: 'rgba(103, 232, 249, 0.20)',
    frameBorder: '#22d3ee',
    cliffTop: '#2c5385',
    cliffHi: '#4a7eb8',
    cliffFace: '#163052',
    cliffDeep: '#0c1c33',
    ink: '#051021',
    accent1: '#22d3ee',
    accent2: '#f472b6',
    prop: 'coral_reef',
    hazardFill: '#06b6d4',
    hazardDeep: '#155e75',
    hazardHi: '#cffafe',
    hazardType: 'pool',
    boostColor: '#22d3ee',
    moteColor: 'rgba(103, 232, 249, 0.84)',
    pathColor: 'rgba(165, 243, 252, 0.90)',
    pathInk: 'rgba(5, 20, 38, 0.55)',
  },
  sky_fortress: {
    // Level 9: Gleaming Cloudtop Sky Fortress
    bgTop: '#0284c7',
    bgBot: '#38bdf8',
    floorA: '#f5fbff',
    floorB: '#dfeffc',
    floorDetail: '#a6cbe6',
    tileBevelHi: 'rgba(255, 255, 255, 0.55)',
    tileBevelLo: 'rgba(14, 74, 110, 0.12)',
    gridLine: 'rgba(14, 116, 144, 0.20)',
    frameBorder: '#fef08a',
    cliffTop: '#e2ebf3',
    cliffHi: '#ffffff',
    cliffFace: '#94a8bd',
    cliffDeep: '#64798f',
    ink: '#16324f',
    accent1: '#facc15',
    accent2: '#38bdf8',
    prop: 'sky_marble',
    hazardFill: '#38bdf8',
    hazardDeep: '#0284c7',
    hazardHi: '#ffffff',
    hazardType: 'sky_cloud',
    boostColor: '#0284c7',
    moteColor: 'rgba(255, 255, 255, 0.90)',
    pathColor: 'rgba(250, 204, 21, 0.94)',
    pathInk: 'rgba(14, 58, 92, 0.52)',
  },
  caldera: {
    // Level 10: Dramatic Volcanic Obsidian Caldera
    bgTop: '#471519',
    bgBot: '#160609',
    floorA: '#63474f',
    floorB: '#523940',
    floorDetail: '#38242a',
    tileBevelHi: 'rgba(254, 215, 170, 0.14)',
    tileBevelLo: 'rgba(14, 4, 8, 0.24)',
    gridLine: 'rgba(253, 224, 71, 0.18)',
    frameBorder: '#facc15',
    cliffTop: '#3e2a34',
    cliffHi: '#5e414f',
    cliffFace: '#21141b',
    cliffDeep: '#120a0e',
    ink: '#0a0508',
    accent1: '#f97316',
    accent2: '#fde047',
    prop: 'lava_rock',
    hazardFill: '#ea580c',
    hazardDeep: '#991b1b',
    hazardHi: '#fef9c3',
    hazardType: 'lava',
    boostColor: '#fb923c',
    moteColor: 'rgba(254, 240, 138, 0.86)',
    pathColor: 'rgba(254, 240, 138, 0.92)',
    pathInk: 'rgba(24, 8, 12, 0.60)',
  },
};

export class GameRenderer {
  constructor(mainCanvas, miniCanvas, assets) {
    this.canvas = mainCanvas;
    this.ctx = mainCanvas.getContext('2d');
    this.miniCanvas = miniCanvas;
    this.miniCtx = miniCanvas ? miniCanvas.getContext('2d') : null;
    this.assets = assets;

    this.width = 360;
    this.height = 500;
    this.tileSize = 36;
    this.offsetX = 0;
    this.offsetY = 0;
    this.dpr = 1;
    this.time = 0;

    this.ambientMotes = Array.from({ length: 18 }, (_, i) => ({
      x: (i * 0.173) % 1,
      y: (i * 0.291) % 1,
      r: 1.8 + (i % 3) * 1.15,
      spd: 0.02 + (i % 5) * 0.009,
      wobble: i * 1.3,
    }));
  }

  _syncSizeIfNeeded() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const w = Math.max(80, Math.floor(rect.width));
    const h = Math.max(80, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    if (w !== this.width || h !== this.height || dpr !== this.dpr) {
      this.resize();
    }
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const w = Math.max(80, Math.floor(rect.width));
    const h = Math.max(80, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);

    this.dpr = dpr;
    this.width = w;
    this.height = h;

    // Only set backing-store pixel dimensions; CSS (position:absolute; inset:0; width:100%; height:100%)
    // keeps display size locked to parent across portrait/landscape flips without blocking flex shrink.
    const bw = Math.round(w * dpr);
    const bh = Math.round(h * dpr);
    if (this.canvas.width !== bw) this.canvas.width = bw;
    if (this.canvas.height !== bh) this.canvas.height = bh;
    this.canvas.style.width = '';
    this.canvas.style.height = '';

    const padX = 8;
    const padY = 8;
    const tileW = (w - padX * 2) / GRID_COLS;
    const tileH = (h - padY * 2) / GRID_ROWS;
    this.tileSize = Math.floor(Math.min(tileW, tileH) * 10) / 10;
    const boardW = this.tileSize * GRID_COLS;
    const boardH = this.tileSize * GRID_ROWS;
    this.offsetX = Math.floor((w - boardW) / 2);
    this.offsetY = Math.floor((h - boardH) / 2);

    if (this.miniCanvas) {
      this.miniCanvas.width = Math.round(42 * dpr);
      this.miniCanvas.height = Math.round(56 * dpr);
    }
  }

  screenToGrid(clientX, clientY) {
    this._syncSizeIfNeeded();
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const col = Math.floor((sx - this.offsetX) / this.tileSize);
    const row = Math.floor((sy - this.offsetY) / this.tileSize);
    if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) return null;
    return { col, row };
  }

  /**
   * Public helper used by the Info / Field Guide modal to render crisp live sprites onto portrait canvases!
   */
  renderPortrait(canvas, kind, id, level = 1) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Distinct level-tier portrait backdrop (Lv.1 Parchment -> Lv.2 Sky -> Lv.3 Gold -> Lv.4 Mystic Violet -> Lv.5 Apex Blaze)
    const grad = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w * 0.58);
    if (level >= 5) {
      grad.addColorStop(0, '#fef9c3');
      grad.addColorStop(0.55, '#fb923c');
      grad.addColorStop(1, '#dc2626');
    } else if (level === 4) {
      grad.addColorStop(0, '#f5f3ff');
      grad.addColorStop(0.58, '#c084fc');
      grad.addColorStop(1, '#6d28d9');
    } else if (level === 3) {
      grad.addColorStop(0, '#fef9c3');
      grad.addColorStop(0.6, '#fde047');
      grad.addColorStop(1, '#d97706');
    } else if (level === 2) {
      grad.addColorStop(0, '#f0f9ff');
      grad.addColorStop(0.62, '#bae6fd');
      grad.addColorStop(1, '#38bdf8');
    } else {
      grad.addColorStop(0, '#fffdf5');
      grad.addColorStop(1, '#e6d8be');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(1, 1, w - 2, h - 2, 12);
    ctx.fill();

    // Subtle tier aura rings / sunburst rays behind upgraded units & towers
    if (level >= 5) {
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.fillStyle = 'rgba(254, 249, 195, 0.32)';
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI * 2) / 12;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, w * 0.54, a, a + 0.14);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    } else if (level === 4) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w * 0.42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (level === 3) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w * 0.41, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (kind === 'tower') {
      this._drawTowerSprite(ctx, id, level, w / 2, h / 2 + 1, w * 0.82, -0.35, 0, 1.2);
    } else {
      const fake = {
        id: 1,
        type: id,
        tier: level,
        isBoss: id === 'boss',
        x: 0,
        y: 0,
        vx: 0,
        vy: 1,
        hp: 100,
        maxHp: 100,
        radius: id === 'boss' ? 0.35 : id === 'rider' ? 0.34 : 0.33,
        slowTimer: 0,
        hitFlash: 0,
        boosted: false,
        healing: false,
        animPhase: 0.45,
      };
      ctx.save();
      this._drawAttackerBody(ctx, fake, w / 2, h / 2 + (id === 'boss' ? 5 : 1), w * 0.9, 0, Math.PI / 2);
      ctx.restore();
    }

    // Crisp corner sparkle stars for Lv.2+ portraits
    if (level >= 2) {
      const drawSpark = (sx, sy, sr, col) => {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.fillStyle = col;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const rad = i % 2 === 0 ? sr : sr * 0.38;
          const ang = (i * Math.PI) / 4;
          if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
          else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      };
      drawSpark(w - 13, 13, level >= 4 ? 7.5 : 6.5, '#ffffff');
      if (level >= 3) drawSpark(14, h - 14, 5.5, '#fef9c3');
      if (level >= 5) drawSpark(14, 14, 6.2, '#fef08a');
    }
  }

  /**
   * Generates a crisp transparent HiDPI data-URL icon for the bottom action dock buttons!
   */
  renderDockIconDataUrl(kind, id, level = 1) {
    if (typeof document === 'undefined') return '';
    const c = document.createElement('canvas');
    c.width = 96;
    c.height = 96;
    const ctx = c.getContext('2d');
    if (kind === 'tower') {
      this._drawTowerSprite(ctx, id, level, 48, 48, 86, -0.35, 0, 1.1);
    } else {
      const fake = {
        id: 1,
        type: id,
        tier: level,
        isBoss: id === 'boss',
        x: 0,
        y: 0,
        vx: 0,
        vy: 1,
        hp: 100,
        maxHp: 100,
        radius: id === 'boss' ? 0.35 : id === 'fry' ? 0.36 : 0.34,
        slowTimer: 0,
        hitFlash: 0,
        boosted: false,
        healing: false,
        animPhase: 0.45,
      };
      ctx.save();
      this._drawAttackerBody(ctx, fake, 48, id === 'boss' ? 54 : id === 'fry' ? 51 : 48, 92, 0, Math.PI / 2);
      ctx.restore();
    }
    return c.toDataURL('image/png');
  }

  /**
   * Generates a crisp HiDPI data-URL of an actual in-game biome tile (Power Shrine, Speed Boost,
   * Healing Spring, Spawn Gate, Hazard Chasm/Lava/Clouds, or Floor) for the World Briefing cards!
   */
  renderTileIconDataUrl(tileType, biome = 'cave') {
    if (typeof document === 'undefined') return '';
    if (!this._tileIconCache) this._tileIconCache = {};
    const cacheKey = `${biome}:${tileType}`;
    if (this._tileIconCache[cacheKey]) return this._tileIconCache[cacheKey];

    const size = 76;
    const pad = 2;
    const ts = size - pad * 2;
    const x = pad;
    const y = pad;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const palette = BIOME_PALETTES[biome] || BIOME_PALETTES.cave;
    const savedTime = this.time;
    this.time = 0.65;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, ts, ts, 12);
    ctx.clip();

    // Base biome floor tile + subtle bevel
    ctx.fillStyle = palette.floorA;
    ctx.fillRect(x, y, ts, ts);
    if (palette.tileBevelHi) {
      ctx.fillStyle = palette.tileBevelHi;
      ctx.fillRect(x, y, ts, Math.max(2, ts * 0.08));
    }
    if (palette.tileBevelLo) {
      ctx.fillStyle = palette.tileBevelLo;
      ctx.fillRect(x, y + ts - Math.max(2, ts * 0.08), ts, Math.max(2, ts * 0.08));
    }

    if (tileType === TILE.POWER) {
      const pg = ctx.createRadialGradient(x + ts / 2, y + ts / 2, 3, x + ts / 2, y + ts / 2, ts * 0.62);
      pg.addColorStop(0, 'rgba(254, 249, 195, 0.92)');
      pg.addColorStop(0.65, 'rgba(250, 204, 21, 0.54)');
      pg.addColorStop(1, 'rgba(217, 119, 6, 0.28)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.roundRect(x + 3, y + 3, ts - 6, ts - 6, 9);
      ctx.fill();
      ctx.strokeStyle = 'rgba(120, 53, 15, 0.8)';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      ctx.save();
      ctx.translate(x + ts / 2, y + ts / 2);
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2.2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const rad = k % 2 === 0 ? ts * 0.30 : ts * 0.14;
        const a = (k * Math.PI) / 4;
        if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, ts * 0.075, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (tileType === TILE.BOOST) {
      ctx.fillStyle = 'rgba(14, 165, 233, 0.52)';
      ctx.beginPath();
      ctx.roundRect(x + 3, y + 3, ts - 6, ts - 6, 9);
      ctx.fill();
      ctx.strokeStyle = 'rgba(8, 47, 73, 0.72)';
      ctx.lineWidth = 3.6;
      ctx.stroke();
      ctx.strokeStyle = palette.boostColor || '#7dd3fc';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const ys = [y + ts * 0.24, y + ts * 0.52];
      for (const yy of ys) {
        ctx.strokeStyle = 'rgba(8, 47, 73, 0.62)';
        ctx.lineWidth = 6.2;
        ctx.beginPath();
        ctx.moveTo(x + ts * 0.26, yy);
        ctx.lineTo(x + ts * 0.5, yy + ts * 0.21);
        ctx.lineTo(x + ts * 0.74, yy);
        ctx.stroke();

        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.moveTo(x + ts * 0.26, yy);
        ctx.lineTo(x + ts * 0.5, yy + ts * 0.21);
        ctx.lineTo(x + ts * 0.74, yy);
        ctx.stroke();
      }
    } else if (tileType === TILE.HEAL) {
      const hg = ctx.createRadialGradient(x + ts / 2, y + ts / 2, 3, x + ts / 2, y + ts / 2, ts * 0.58);
      hg.addColorStop(0, 'rgba(134, 239, 172, 0.90)');
      hg.addColorStop(1, 'rgba(16, 185, 129, 0.42)');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.roundRect(x + 3, y + 3, ts - 6, ts - 6, 9);
      ctx.fill();
      ctx.strokeStyle = 'rgba(5, 46, 22, 0.72)';
      ctx.lineWidth = 3.6;
      ctx.stroke();
      ctx.strokeStyle = '#86efac';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(220, 252, 231, 0.65)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(x + ts / 2, y + ts / 2, ts * 0.34, 0, Math.PI * 2);
      ctx.stroke();

      const s = ts * 0.24;
      const cx = x + ts / 2;
      const cy = y + ts / 2;
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.roundRect(cx - s * 0.36, cy - s, s * 0.72, s * 2, 4);
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(cx - s, cy - s * 0.36, s * 2, s * 0.72, 4);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(cx - s * 0.36, cy - s, s * 0.72, s * 2, 4);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(cx - s, cy - s * 0.36, s * 2, s * 0.72, 4);
      ctx.fill();
    } else if (tileType === TILE.SPAWN) {
      const sg = ctx.createLinearGradient(x, y, x, y + ts);
      sg.addColorStop(0, 'rgba(14, 165, 233, 0.85)');
      sg.addColorStop(1, 'rgba(56, 189, 248, 0.45)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.roundRect(x + 3, y + 3, ts - 6, ts - 6, 9);
      ctx.fill();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.92)';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(12, 74, 110, 0.55)';
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(x + ts * 0.25, y + ts * 0.34);
      ctx.lineTo(x + ts * 0.5, y + ts * 0.64);
      ctx.lineTo(x + ts * 0.75, y + ts * 0.34);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(x + ts * 0.25, y + ts * 0.34);
      ctx.lineTo(x + ts * 0.5, y + ts * 0.64);
      ctx.lineTo(x + ts * 0.75, y + ts * 0.34);
      ctx.stroke();
    } else if (tileType === TILE.CURRENT) {
      const miniGrid = [[TILE.CURRENT]];
      this._drawHazardTile(ctx, miniGrid, x, y, ts, palette, 0, 0);
    } else if (tileType === TILE.ROCK) {
      const miniGrid = [[TILE.ROCK]];
      this._drawRockTile(ctx, miniGrid, x, y, ts, palette, 0, 0);
    } else if (tileType === TILE.GOAL) {
      const gg = ctx.createRadialGradient(x + ts / 2, y + ts / 2, 3, x + ts / 2, y + ts / 2, ts * 0.65);
      gg.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
      gg.addColorStop(1, 'rgba(217, 119, 6, 0.55)');
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.roundRect(x + 3, y + 3, ts - 6, ts - 6, 9);
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      // Cute golden treasure chest emblem
      const cx = x + ts / 2;
      const cy = y + ts / 2 + 2;
      ctx.fillStyle = '#92400e';
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(cx - 17, cy - 12, 34, 24, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(cx - 16, cy - 2, 32, 4);
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.roundRect(cx - 4, cy - 5, 8, 10, 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.strokeStyle = palette.gridLine;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 4, y + 4, ts - 8, ts - 8);
    }

    ctx.restore();

    // Crisp outer cartoon badge border so the tile icon stands out cleanly on light cards
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(x, y, ts, ts, 12);
    ctx.stroke();

    this.time = savedTime;
    const url = c.toDataURL('image/png');
    this._tileIconCache[cacheKey] = url;
    return url;
  }

  /**
   * Generates a crisp HiDPI cartoon badge data-URL for any Power-Up
   * ('freeze', 'turbo_clock', 'double_spawn', 'nuke', 'overclock', 'flawless')
   * used across HUD buttons, Pause Satchel, Rules guide, and Multiplayer Loadout!
   */
  renderPowerIconDataUrl(powerId) {
    if (typeof document === 'undefined') return '';
    if (!this._powerIconCache) this._powerIconCache = {};
    if (this._powerIconCache[powerId]) return this._powerIconCache[powerId];

    const size = 96;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    this.renderLootArt(c, { type: 'power', id: powerId });
    const ctx = c.getContext('2d');
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(2, 2, size - 4, size - 4, 16);
    ctx.stroke();

    const url = c.toDataURL('image/png');
    this._powerIconCache[powerId] = url;
    return url;
  }

  _drawPowerUpEmblem(ctx, powerId, cx, cy, w) {
    const s = w * 0.34;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (powerId === 'freeze') {
      // Crystalline cartoon Glacier Snowflake + icy frost shield
      ctx.fillStyle = 'rgba(14, 165, 233, 0.28)';
      ctx.beginPath();
      ctx.arc(0, 0, s * 1.15, 0, Math.PI * 2);
      ctx.fill();

      // 6 bold dark-outlined snowflake arms
      for (let pass = 0; pass < 2; pass++) {
        ctx.strokeStyle = pass === 0 ? '#0c4a6e' : '#f0f9ff';
        ctx.lineWidth = pass === 0 ? s * 0.34 : s * 0.17;
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3 - Math.PI / 6;
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(ca * s * 1.02, sa * s * 1.02);
          ctx.stroke();
          // Chevron twigs
          const bx = ca * s * 0.62;
          const by = sa * s * 0.62;
          for (const side of [-1, 1]) {
            const ta = a + side * 0.68;
            ctx.beginPath();
            ctx.moveTo(bx, by);
            ctx.lineTo(bx + Math.cos(ta) * s * 0.34, by + Math.sin(ta) * s * 0.34);
            ctx.stroke();
          }
        }
      }
      // Sparkling center ice gem
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#0c4a6e';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        const px = Math.cos(a) * s * 0.36;
        const py = Math.sin(a) * s * 0.36;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-s * 0.08, -s * 0.08, s * 0.11, 0, Math.PI * 2);
      ctx.fill();
    } else if (powerId === 'turbo_clock') {
      // Gleaming Golden Turbo Stopwatch with speed streaks & coin emblem
      // Speed streaks behind clock
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.2;
      for (const [yy, len] of [[-0.42, 0.92], [0.05, 1.08], [0.46, 0.85]]) {
        ctx.beginPath();
        ctx.moveTo(-s * 1.18, yy * s);
        ctx.lineTo(-s * (1.18 - len * 0.52), yy * s);
        ctx.stroke();
      }
      // Top stopwatch crown & button
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.roundRect(-s * 0.24, -s * 1.12, s * 0.48, s * 0.28, 5);
      ctx.fill();
      ctx.stroke();
      // Side tilt button
      ctx.save();
      ctx.rotate(0.65);
      ctx.beginPath();
      ctx.roundRect(-s * 0.14, -s * 1.04, s * 0.28, s * 0.22, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      // Outer golden bezel
      const cg = ctx.createRadialGradient(-s * 0.2, -s * 0.2, 2, 0, s * 0.08, s * 0.95);
      cg.addColorStop(0, '#fef08a');
      cg.addColorStop(0.65, '#facc15');
      cg.addColorStop(1, '#b45309');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(0, s * 0.08, s * 0.88, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Crisp cream clock face
      ctx.fillStyle = '#fffbeb';
      ctx.beginPath();
      ctx.arc(0, s * 0.08, s * 0.66, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Turbo green-gold 20% speed wedge
      ctx.fillStyle = 'rgba(34, 197, 94, 0.36)';
      ctx.beginPath();
      ctx.moveTo(0, s * 0.08);
      ctx.arc(0, s * 0.08, s * 0.62, -Math.PI / 2, 0.25);
      ctx.closePath();
      ctx.fill();
      // Clock hands + lightning gold center
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.08);
      ctx.lineTo(0, -s * 0.36);
      ctx.moveTo(0, s * 0.08);
      ctx.lineTo(s * 0.38, s * 0.08);
      ctx.stroke();
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.arc(0, s * 0.08, s * 0.13, 0, Math.PI * 2);
      ctx.fill();
      // Bright yellow lightning bolt accent on corner
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(s * 0.72, -s * 0.54);
      ctx.lineTo(s * 0.44, -s * 0.06);
      ctx.lineTo(s * 0.66, -s * 0.06);
      ctx.lineTo(s * 0.46, s * 0.36);
      ctx.lineTo(s * 0.96, -s * 0.2);
      ctx.lineTo(s * 0.72, -s * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (powerId === 'double_spawn') {
      // Bold Twin Magenta Battle Horn + "2×" badge!
      ctx.save();
      ctx.translate(-s * 0.06, -s * 0.04);
      ctx.rotate(-0.24);
      const hg = ctx.createLinearGradient(-s * 0.9, 0, s * 0.9, 0);
      hg.addColorStop(0, '#f472b6');
      hg.addColorStop(0.55, '#db2777');
      hg.addColorStop(1, '#9d174d');
      ctx.fillStyle = hg;
      ctx.strokeStyle = '#500724';
      ctx.lineWidth = 2.8;
      // Horn body flaring left -> right
      ctx.beginPath();
      ctx.moveTo(-s * 0.85, -s * 0.14);
      ctx.quadraticCurveTo(0, -s * 0.18, s * 0.68, -s * 0.68);
      ctx.lineTo(s * 0.68, s * 0.68);
      ctx.quadraticCurveTo(0, s * 0.18, -s * 0.85, s * 0.14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Gold bell rim & mouthpiece
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.ellipse(s * 0.68, 0, s * 0.2, s * 0.68, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(-s * 0.98, -s * 0.22, s * 0.22, s * 0.44, 5);
      ctx.fill();
      ctx.stroke();
      // Gold sound waves shooting out
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 3;
      for (const r of [0.36, 0.56]) {
        ctx.beginPath();
        ctx.arc(s * 0.74, 0, s * r, -0.65, 0.65);
        ctx.stroke();
      }
      ctx.restore();
      // Crisp floating "2×" pill at bottom-right
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#500724';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(s * 0.04, s * 0.26, s * 0.98, s * 0.64, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#831843';
      ctx.font = `900 ${Math.round(s * 0.56)}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('2×', s * 0.53, s * 0.60);
    } else if (powerId === 'nuke') {
      // Cartoon Abyssal Nuke / Solar Shockwave Bomb!
      // Glowing outer radiation blast ring
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, s * 0.05, s * 1.02, 0, Math.PI * 2);
      ctx.stroke();

      // Fuse spark at top-right
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(s * 0.26, -s * 0.72);
      ctx.quadraticCurveTo(s * 0.56, -s * 1.08, s * 0.78, -s * 0.88);
      ctx.stroke();
      // Star spark
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const rad = k % 2 === 0 ? s * 0.34 : s * 0.14;
        const a = (k * Math.PI) / 4;
        const px = s * 0.78 + Math.cos(a) * rad;
        const py = -s * 0.86 + Math.sin(a) * rad;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Chunky red/obsidian nuke orb
      const ng = ctx.createRadialGradient(-s * 0.24, -s * 0.18, 2, 0, s * 0.1, s * 0.92);
      ng.addColorStop(0, '#fb7185');
      ng.addColorStop(0.5, '#dc2626');
      ng.addColorStop(1, '#450a0a');
      ctx.fillStyle = ng;
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, s * 0.12, s * 0.84, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Classic 3-blade yellow atomic trefoil emblem!
      ctx.save();
      ctx.translate(0, s * 0.12);
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#450a0a';
      ctx.lineWidth = 2;
      for (let k = 0; k < 3; k++) {
        const startA = (k * Math.PI * 2) / 3 - Math.PI / 2 - 0.42;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, s * 0.56, startA, startA + 0.84);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (powerId === 'overclock') {
      // Purple/Gold Electric Overclock Shield + Upward Level-Up Chevrons!
      // Glowing electric ring
      ctx.fillStyle = 'rgba(139, 92, 246, 0.28)';
      ctx.beginPath();
      ctx.arc(0, 0, s * 1.06, 0, Math.PI * 2);
      ctx.fill();

      // Double upward upgrade chevrons behind lightning bolt
      for (const yy of [0.36, -0.06]) {
        ctx.strokeStyle = '#3b0764';
        ctx.lineWidth = s * 0.34;
        ctx.beginPath();
        ctx.moveTo(-s * 0.72, yy * s + s * 0.24);
        ctx.lineTo(0, yy * s - s * 0.32);
        ctx.lineTo(s * 0.72, yy * s + s * 0.24);
        ctx.stroke();

        ctx.strokeStyle = '#c4b5fd';
        ctx.lineWidth = s * 0.16;
        ctx.beginPath();
        ctx.moveTo(-s * 0.72, yy * s + s * 0.24);
        ctx.lineTo(0, yy * s - s * 0.32);
        ctx.lineTo(s * 0.72, yy * s + s * 0.24);
        ctx.stroke();
      }

      // Bold golden lightning bolt blazing down the center
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#3b0764';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(s * 0.22, -s * 1.02);
      ctx.lineTo(-s * 0.44, s * 0.06);
      ctx.lineTo(s * 0.04, s * 0.06);
      ctx.lineTo(-s * 0.22, s * 1.02);
      ctx.lineTo(s * 0.48, -s * 0.12);
      ctx.lineTo(s * 0.02, -s * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // "+1" corner star pill
      ctx.fillStyle = '#a855f7';
      ctx.strokeStyle = '#2e1065';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(s * 0.22, s * 0.32, s * 0.82, s * 0.58, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${Math.round(s * 0.48)}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+1', s * 0.63, s * 0.63);
    } else if (powerId === 'flawless') {
      // Golden Flawless Shield (+50g no lives lost bonus!)
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.96);
      ctx.lineTo(s * 0.84, -s * 0.62);
      ctx.lineTo(s * 0.72, s * 0.3);
      ctx.quadraticCurveTo(0, s * 1.02, 0, s * 1.02);
      ctx.quadraticCurveTo(0, s * 1.02, -s * 0.72, s * 0.3);
      ctx.lineTo(-s * 0.84, -s * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#16a34a';
      ctx.font = `900 ${Math.round(s * 0.62)}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✓', 0, s * 0.06);
    }
    ctx.restore();
  }

  /**
   * Renders custom hand-inked cartoon artwork onto the Post-Round Victory Loot Cards!
   * Supports: 'lives' (Ruby Heart Potion), 'gold' (Overflowing Treasure Chest), 'tower', 'attacker', and 'power'.
   */
  renderLootArt(canvas, art) {
    if (!canvas || !art) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    ctx.clearRect(0, 0, w, h);

    // Radiant sunburst cartoon backdrop
    const bg = ctx.createRadialGradient(cx, cy, 4, cx, cy, w * 0.56);
    if (art.type === 'lives') {
      bg.addColorStop(0, '#fff1f2');
      bg.addColorStop(1, '#fda4af');
    } else if (art.type === 'gold') {
      bg.addColorStop(0, '#fef9c3');
      bg.addColorStop(1, '#f59e0b');
    } else if (art.type === 'power') {
      if (art.id === 'freeze') {
        bg.addColorStop(0, '#e0f2fe');
        bg.addColorStop(1, '#0284c7');
      } else if (art.id === 'turbo_clock') {
        bg.addColorStop(0, '#fef9c3');
        bg.addColorStop(1, '#f59e0b');
      } else if (art.id === 'double_spawn') {
        bg.addColorStop(0, '#fdf2f8');
        bg.addColorStop(1, '#ec4899');
      } else if (art.id === 'nuke') {
        bg.addColorStop(0, '#fee2e2');
        bg.addColorStop(1, '#dc2626');
      } else if (art.id === 'overclock') {
        bg.addColorStop(0, '#f3e8ff');
        bg.addColorStop(1, '#7c3aed');
      } else {
        bg.addColorStop(0, '#ecfdf5');
        bg.addColorStop(1, '#10b981');
      }
    } else if (art.type === 'tower' && art.id === 'prism') {
      bg.addColorStop(0, '#f0fdfa');
      bg.addColorStop(1, '#2dd4bf');
    } else if (art.type === 'attacker' && art.id === 'drake') {
      bg.addColorStop(0, '#fff7ed');
      bg.addColorStop(1, '#fb923c');
    } else {
      bg.addColorStop(0, '#fef9c3');
      bg.addColorStop(1, '#a855f7');
    }
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(2, 2, w - 4, h - 4, 16);
    ctx.fill();

    // Subtle cartoon sunburst rays behind icon
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    for (let k = 0; k < 10; k++) {
      ctx.rotate((Math.PI * 2) / 10);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-w * 0.08, -w * 0.52);
      ctx.lineTo(w * 0.08, -w * 0.52);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    if (art.type === 'lives') {
      // DELUXE CARTOON RUBY HEART POTION FLASK (+5 LIVES!)
      ctx.save();
      ctx.translate(cx, cy + 4);
      const s = w * 0.34;

      // Ground shadow
      ctx.fillStyle = 'rgba(136, 19, 55, 0.25)';
      ctx.beginPath();
      ctx.ellipse(0, s * 0.92, s * 0.78, s * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();

      // Wooden cork stopper
      ctx.fillStyle = '#b45309';
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(-s * 0.24, -s * 1.18, s * 0.48, s * 0.34, 5);
      ctx.fill();
      ctx.stroke();

      // Glass bottle neck & rim
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.roundRect(-s * 0.34, -s * 0.92, s * 0.68, s * 0.24, 6);
      ctx.fill();
      ctx.stroke();

      // Round glass flask filled with glowing ruby potion
      const fg = ctx.createRadialGradient(-s * 0.22, -s * 0.1, 2, 0, s * 0.15, s * 0.92);
      fg.addColorStop(0, '#fb7185');
      fg.addColorStop(0.55, '#e11d48');
      fg.addColorStop(1, '#881337');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(0, s * 0.14, s * 0.78, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glossy crescent reflection on glass
      ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
      ctx.beginPath();
      ctx.ellipse(-s * 0.34, -s * 0.12, s * 0.16, s * 0.34, 0.42, 0, Math.PI * 2);
      ctx.fill();

      // Crisp golden-trimmed Heart emblem in center of flask!
      const drawHeart = (hx, hy, hr, fill, stroke) => {
        ctx.save();
        ctx.translate(hx, hy);
        ctx.fillStyle = fill;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(0, hr * 0.75);
        ctx.bezierCurveTo(-hr * 1.1, hr * 0.1, -hr * 1.05, -hr * 0.85, 0, -hr * 0.32);
        ctx.bezierCurveTo(hr * 1.05, -hr * 0.85, hr * 1.1, hr * 0.1, 0, hr * 0.75);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      };
      drawHeart(0, s * 0.18, s * 0.46, '#fef08a', '#78350f');
      // Floating sparkle hearts around flask
      drawHeart(-s * 0.86, -s * 0.56, s * 0.22, '#f43f5e', '#4c0519');
      drawHeart(s * 0.84, -s * 0.44, s * 0.19, '#fb7185', '#4c0519');
      ctx.restore();
    } else if (art.type === 'gold') {
      // DELUXE OVERFLOWING GOLDEN WAR CHEST (+200 COINS!)
      ctx.save();
      ctx.translate(cx, cy + 8);
      const s = w * 0.34;

      // Ground shadow
      ctx.fillStyle = 'rgba(120, 53, 15, 0.32)';
      ctx.beginPath();
      ctx.ellipse(0, s * 0.78, s * 0.96, s * 0.25, 0, 0, Math.PI * 2);
      ctx.fill();

      // Open arched wooden chest lid tilted behind
      ctx.fillStyle = '#78350f';
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(-s * 0.88, -s * 0.95, s * 1.76, s * 0.68, [14, 14, 4, 4]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-s * 0.86, -s * 0.72, s * 1.72, s * 0.14);

      // Overflowing heap of gleaming gold coins!
      const coins = [
        [-0.48, -0.28], [-0.18, -0.44], [0.16, -0.42], [0.46, -0.26],
        [-0.32, -0.18], [0, -0.26], [0.32, -0.18], [0, -0.58],
      ];
      for (const [ox, oy] of coins) {
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ox * s, oy * s, s * 0.24, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.arc(ox * s - s * 0.06, oy * s - s * 0.06, s * 0.08, 0, Math.PI * 2);
        ctx.fill();
      }

      // Chunky front chest base with gold straps & padlock
      const cg = ctx.createLinearGradient(0, -s * 0.15, 0, s * 0.72);
      cg.addColorStop(0, '#b45309');
      cg.addColorStop(1, '#78350f');
      ctx.fillStyle = cg;
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(-s * 0.88, -s * 0.14, s * 1.76, s * 0.86, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#facc15';
      ctx.fillRect(-s * 0.62, -s * 0.12, s * 0.2, s * 0.82);
      ctx.fillRect(s * 0.42, -s * 0.12, s * 0.2, s * 0.82);
      ctx.fillRect(-s * 0.86, -s * 0.14, s * 1.72, s * 0.16);

      // Center gleaming diamond lock
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-s * 0.18, -s * 0.08, s * 0.36, s * 0.42, 6);
      ctx.fill();
      ctx.stroke();

      // Sparkle stars above coins
      const drawStar = (sx, sy, sr) => {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const rad = k % 2 === 0 ? sr : sr * 0.35;
          const a = (k * Math.PI) / 4;
          if (k === 0) ctx.moveTo(sx + Math.cos(a) * rad, sy + Math.sin(a) * rad);
          else ctx.lineTo(sx + Math.cos(a) * rad, sy + Math.sin(a) * rad);
        }
        ctx.closePath();
        ctx.fill();
      };
      drawStar(-s * 0.78, -s * 0.68, s * 0.24);
      drawStar(s * 0.78, -s * 0.62, s * 0.22);
      drawStar(0, -s * 0.96, s * 0.18);
      ctx.restore();
    } else if (art.type === 'power') {
      this._drawPowerUpEmblem(ctx, art.id, cx, cy, w);
    } else if (art.type === 'tower') {
      this._drawTowerSprite(ctx, art.id, art.level || 2, cx, cy + 2, w * 0.76, -0.35, 0, 1.1);
    } else if (art.type === 'attacker') {
      const fake = {
        id: 1,
        type: art.id,
        tier: art.level || 2,
        isBoss: art.id === 'boss',
        x: 0,
        y: 0,
        vx: 0,
        vy: 1,
        hp: 100,
        maxHp: 100,
        radius: art.id === 'boss' ? 0.34 : 0.34,
        slowTimer: 0,
        hitFlash: 0,
        boosted: false,
        healing: false,
        animPhase: 0.5,
      };
      ctx.save();
      this._drawAttackerBody(ctx, fake, cx, cy + (art.id === 'boss' ? 5 : 2), w * 0.86, 0, Math.PI / 2);
      ctx.restore();
    }
  }

  render(sim, uiState, dt) {
    this._syncSizeIfNeeded();
    this.time += dt;
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    const viewPlayerId = uiState.viewingEnemy ? 1 : 0;
    const board = sim.boards[viewPlayerId];
    const map = sim.map;
    const palette = BIOME_PALETTES[map.biome] || BIOME_PALETTES.cave;

    // 1. Rich cave / canyon backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, 0, this.height);
    bgGrad.addColorStop(0, palette.bgTop);
    bgGrad.addColorStop(1, palette.bgBot);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    if (board.screenShake > 0) {
      const mag = Math.min(5, board.screenShake * 14);
      ctx.translate(Math.sin(this.time * 60) * mag, Math.cos(this.time * 52) * mag);
    }

    const ts = this.tileSize;
    const ox = this.offsetX;
    const oy = this.offsetY;
    const boardW = ts * GRID_COLS;
    const boardH = ts * GRID_ROWS;

    // Chunky cartoon arcade outer border frame with crisp inner highlight rim
    ctx.save();
    ctx.fillStyle = palette.ink;
    ctx.beginPath();
    ctx.roundRect(ox - 6, oy - 6, boardW + 12, boardH + 12, 15);
    ctx.fill();
    ctx.strokeStyle = uiState.viewingEnemy ? '#fb923c' : palette.frameBorder;
    ctx.lineWidth = uiState.viewingEnemy ? 3.2 : 2.6;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(ox - 3.2, oy - 3.2, boardW + 6.4, boardH + 6.4, 12.5);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(ox, oy, boardW, boardH, 10);
    ctx.clip();

    // 2. Textured Cartoon Floor, Auto-Tiled Cliffs & Chasms, Portal Gate, Treasure Goal
    this._drawGrid(ctx, map, palette, ox, oy, ts);

    // 3. Animated Luminous Path Preview Line(s)
    const showProjected =
      !uiState.viewingEnemy &&
      uiState.selectedBuildType &&
      uiState.hoverPreview &&
      uiState.hoverPreview.valid &&
      uiState.hoverPreview.previewPaths;

    this._drawPathLines(
      ctx,
      board.previewPaths,
      ox,
      oy,
      ts,
      showProjected ? 'rgba(255,255,255,0.28)' : palette.pathColor,
      false,
      showProjected ? null : palette.pathInk
    );

    if (showProjected) {
      this._drawPathLines(ctx, uiState.hoverPreview.previewPaths, ox, oy, ts, '#4ade80', true, 'rgba(5, 46, 22, 0.65)');
    }

    // 4. Selected Tower Range Ring (includes Power Shrine +20% Range!)
    if (!uiState.viewingEnemy && uiState.selectedTowerId) {
      const sel = sim.getTowerById(0, uiState.selectedTowerId);
      if (sel) {
        const st = sim.getEffectiveTowerStats(sel);
        this._drawRangeCircle(
          ctx,
          ox + sel.x * ts,
          oy + sel.y * ts,
          st.range * ts,
          sel.empowered ? '#facc15' : TOWERS[sel.type].color,
          true
        );
      }
    }

    // 5. Towers
    for (let i = 0; i < board.towers.length; i++) {
      const t = board.towers[i];
      const isSelected = !uiState.viewingEnemy && uiState.selectedTowerId === t.id;
      this._drawTower(ctx, t, ox, oy, ts, isSelected);
    }

    // 6. Ghost Placement Preview (shows upgraded blueprint level & Power Shrine boost!)
    if (!uiState.viewingEnemy && uiState.selectedBuildType && uiState.hoverTile) {
      this._drawGhostPlacement(ctx, uiState, board, map, ox, oy, ts);
    }

    // 7. Invalid Flash
    if (uiState.invalidFlash && uiState.invalidFlash.timer > 0 && !uiState.viewingEnemy) {
      const f = uiState.invalidFlash;
      const alpha = Math.min(1, f.timer / 0.45);
      const fx = ox + f.col * ts;
      const fy = oy + f.row * ts;
      ctx.fillStyle = `rgba(239, 68, 68, ${0.55 * alpha})`;
      ctx.beginPath();
      ctx.roundRect(fx + 2, fy + 2, ts - 4, ts - 4, 8);
      ctx.fill();
      ctx.strokeStyle = `rgba(254, 226, 226, ${0.95 * alpha})`;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(fx + 9, fy + 9);
      ctx.lineTo(fx + ts - 9, fy + ts - 9);
      ctx.moveTo(fx + ts - 9, fy + 9);
      ctx.lineTo(fx + 9, fy + ts - 9);
      ctx.stroke();
    }

    // 7b. Interactive Tutorial Target Tile Highlights (pulsing gold glow + TAP! pill)
    if (!uiState.viewingEnemy && Array.isArray(uiState.tutorialTargetTiles) && uiState.tutorialTargetTiles.length > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 7.5);
      for (let i = 0; i < uiState.tutorialTargetTiles.length; i++) {
        const tgt = uiState.tutorialTargetTiles[i];
        const tx = ox + tgt.col * ts;
        const ty = oy + tgt.row * ts;
        const pad = 2 - pulse * 1.5;

        ctx.save();
        ctx.fillStyle = `rgba(250, 204, 21, ${0.26 + pulse * 0.24})`;
        ctx.beginPath();
        ctx.roundRect(tx + 2, ty + 2, ts - 4, ts - 4, 8);
        ctx.fill();

        ctx.strokeStyle = `rgba(254, 240, 138, ${0.85 + pulse * 0.15})`;
        ctx.lineWidth = 3.2;
        ctx.shadowColor = '#facc15';
        ctx.shadowBlur = 10 + pulse * 8;
        ctx.beginPath();
        ctx.roundRect(tx + pad, ty + pad, ts - pad * 2, ts - pad * 2, 9);
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Floating bouncing TAP! pill centered on tile
        const bob = Math.sin(this.time * 8 + i * 0.8) * 2.5;
        const lbl = tgt.label || 'TAP!';
        ctx.font = `950 ${Math.max(10, Math.round(ts * 0.27))}px system-ui, -apple-system, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const pillW = Math.max(ts * 0.86, ctx.measureText(lbl).width + 10);
        const pillH = Math.max(15, ts * 0.42);
        const px = tx + ts / 2 - pillW / 2;
        const py = ty + ts / 2 - pillH / 2 + bob;
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.roundRect(px, py, pillW, pillH, 999);
        ctx.fill();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.fillText(lbl, tx + ts / 2, py + pillH / 2 + 0.5);
        ctx.restore();
      }
    }

    // 7c. Interactive Tutorial Step 1: Pulsing Spawn Gate (top) & Goal Chest (bottom) callouts
    if (!uiState.viewingEnemy && uiState.tutorialShowSpawnGoal) {
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 6.5);
      const drawZoneCallout = (tiles, { strokeColor, fillRgba, badgeBg, badgeBorder, badgeText, label, placeBelow }) => {
        if (!Array.isArray(tiles) || tiles.length === 0) return;
        let minC = Infinity;
        let maxC = -Infinity;
        let minR = Infinity;
        let maxR = -Infinity;
        for (let i = 0; i < tiles.length; i++) {
          minC = Math.min(minC, tiles[i].col);
          maxC = Math.max(maxC, tiles[i].col);
          minR = Math.min(minR, tiles[i].row);
          maxR = Math.max(maxR, tiles[i].row);
        }
        const zx = ox + minC * ts - 3;
        const zy = oy + minR * ts - 3;
        const zw = (maxC - minC + 1) * ts + 6;
        const zh = (maxR - minR + 1) * ts + 6;
        const cx = zx + zw / 2;

        ctx.save();
        ctx.fillStyle = fillRgba(0.18 + pulse * 0.16);
        ctx.beginPath();
        ctx.roundRect(zx, zy, zw, zh, 12);
        ctx.fill();

        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 3.5;
        ctx.shadowColor = strokeColor;
        ctx.shadowBlur = 12 + pulse * 8;
        ctx.beginPath();
        ctx.roundRect(zx, zy, zw, zh, 12);
        ctx.stroke();
        ctx.shadowBlur = 0;

        const bob = Math.sin(this.time * 6.5 + (placeBelow ? 0 : Math.PI)) * 2.5;
        const fontSize = Math.max(11, Math.min(13.5, Math.round(ts * 0.36)));
        ctx.font = `950 ${fontSize}px system-ui, -apple-system, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const pillW = Math.min(boardW - 14, ctx.measureText(label).width + 20);
        const pillH = Math.max(24, fontSize + 12);
        const pillX = Math.max(ox + 7, Math.min(ox + boardW - 7 - pillW, cx - pillW / 2));
        const pillY = placeBelow ? zy + zh + 10 + bob : zy - pillH - 10 + bob;

        // Pointer triangle connecting pill to zone box
        const tipX = Math.max(pillX + 14, Math.min(pillX + pillW - 14, cx));
        ctx.fillStyle = badgeBg;
        ctx.beginPath();
        if (placeBelow) {
          ctx.moveTo(tipX, pillY - 7);
          ctx.lineTo(tipX - 7, pillY + 1);
          ctx.lineTo(tipX + 7, pillY + 1);
        } else {
          ctx.moveTo(tipX, pillY + pillH + 7);
          ctx.lineTo(tipX - 7, pillY + pillH - 1);
          ctx.lineTo(tipX + 7, pillY + pillH - 1);
        }
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = badgeBg;
        ctx.beginPath();
        ctx.roundRect(pillX, pillY, pillW, pillH, 999);
        ctx.fill();
        ctx.strokeStyle = badgeBorder;
        ctx.lineWidth = 2.4;
        ctx.stroke();

        ctx.fillStyle = badgeText;
        ctx.fillText(label, pillX + pillW / 2, pillY + pillH / 2 + 0.5);
        ctx.restore();
      };

      drawZoneCallout(map.spawnTiles, {
        strokeColor: '#38bdf8',
        fillRgba: (a) => `rgba(56, 189, 248, ${a})`,
        badgeBg: '#0c4a6e',
        badgeBorder: '#7dd3fc',
        badgeText: '#ffffff',
        label: '▲ SPAWN — Attackers enter here!',
        placeBelow: true,
      });

      drawZoneCallout(map.goalTiles, {
        strokeColor: '#fb7185',
        fillRgba: (a) => `rgba(251, 113, 133, ${a})`,
        badgeBg: '#881337',
        badgeBorder: '#fda4af',
        badgeText: '#ffffff',
        label: '▼ GOAL — Stop them reaching here!',
        placeBelow: false,
      });
    }

    // 8. Attackers (sorted by Y for cartoon depth)
    const sortedAttackers = board.attackers.slice().sort((a, b) => a.y - b.y);
    for (let i = 0; i < sortedAttackers.length; i++) {
      this._drawAttacker(ctx, sortedAttackers[i], ox, oy, ts);
    }

    // 9. Projectiles (with glowing motion trails!)
    for (let i = 0; i < board.projectiles.length; i++) {
      this._drawProjectile(ctx, board.projectiles[i], ox, oy, ts);
    }

    // 10. Visual Effects & Bouncy Cartoon Particles
    for (let i = 0; i < board.effects.length; i++) {
      this._drawEffect(ctx, board.effects[i], ox, oy, ts);
    }
    this._drawParticles(ctx, board.particles, ox, oy, ts);

    // 11. Subtle Storybook Edge Vignette + Ambient Fireflies/Snow/Embers
    this._drawAmbientMotes(ctx, palette, ox, oy, boardW, boardH);
    this._drawBoardVignette(ctx, ox, oy, boardW, boardH);

    // 12. Floating Comic Popups
    for (let i = 0; i < board.popups.length; i++) {
      this._drawPopup(ctx, board.popups[i], ox, oy, ts);
    }

    // 13. Glacier Freeze frost frame + Nuke / Overclock / Leak screen pulses
    if (board.freezeTimer > 0) {
      const fa = Math.min(1, board.freezeTimer * 1.4);
      const fg = ctx.createRadialGradient(
        ox + boardW / 2,
        oy + boardH / 2,
        Math.min(boardW, boardH) * 0.34,
        ox + boardW / 2,
        oy + boardH / 2,
        Math.max(boardW, boardH) * 0.72
      );
      fg.addColorStop(0, 'rgba(186, 230, 253, 0)');
      fg.addColorStop(1, `rgba(56, 189, 248, ${0.34 * fa})`);
      ctx.fillStyle = fg;
      ctx.fillRect(ox, oy, boardW, boardH);
      ctx.strokeStyle = `rgba(186, 230, 253, ${0.88 * fa})`;
      ctx.lineWidth = 8;
      ctx.strokeRect(ox + 3, oy + 3, boardW - 6, boardH - 6);
    }
    if (board.nukeFlashTimer > 0) {
      const na = Math.min(0.65, board.nukeFlashTimer * 0.8);
      ctx.fillStyle = `rgba(254, 240, 138, ${na * 0.75})`;
      ctx.fillRect(ox, oy, boardW, boardH);
    }
    if (board.overclockFlashTimer > 0) {
      const oa = Math.min(0.42, board.overclockFlashTimer * 0.65);
      ctx.strokeStyle = `rgba(192, 132, 252, ${oa * 2.1})`;
      ctx.lineWidth = 10;
      ctx.strokeRect(ox + 2, oy + 2, boardW - 4, boardH - 4);
    }
    if (board.leakFlashTimer > 0) {
      const a = Math.min(0.5, board.leakFlashTimer * 0.8);
      ctx.strokeStyle = `rgba(239, 68, 68, ${a * 1.8})`;
      ctx.lineWidth = 12;
      ctx.strokeRect(ox, oy, boardW, boardH);
    }

    if (uiState.viewingEnemy) {
      ctx.fillStyle = 'rgba(251, 146, 60, 0.06)';
      ctx.fillRect(ox, oy, boardW, boardH);
    }

    ctx.restore();
    ctx.restore();

    if (this.miniCtx) {
      const miniPlayerId = uiState.viewingEnemy ? 0 : 1;
      this._renderMiniMap(sim.boards[miniPlayerId], map, palette, uiState.viewingEnemy);
    }
  }

  _drawBoardVignette(ctx, ox, oy, w, h) {
    ctx.save();
    // Subtle warm top-left studio key-light wash for rich depth without reducing clarity
    const sun = ctx.createLinearGradient(ox, oy, ox + w * 0.72, oy + h * 0.62);
    sun.addColorStop(0, 'rgba(254, 249, 195, 0.11)');
    sun.addColorStop(0.55, 'rgba(254, 249, 195, 0.03)');
    sun.addColorStop(1, 'rgba(254, 249, 195, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(ox, oy, w, h);

    const grad = ctx.createRadialGradient(
      ox + w / 2,
      oy + h / 2,
      Math.min(w, h) * 0.38,
      ox + w / 2,
      oy + h / 2,
      Math.max(w, h) * 0.74
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(6, 10, 20, 0.25)');
    ctx.fillStyle = grad;
    ctx.fillRect(ox, oy, w, h);
    ctx.restore();
  }

  _drawAmbientMotes(ctx, palette, ox, oy, boardW, boardH) {
    ctx.save();
    const isSnow = palette.prop === 'ice_crystal';
    for (let i = 0; i < this.ambientMotes.length; i++) {
      const m = this.ambientMotes[i];
      const dir = isSnow ? 1 : -1;
      const my = ((m.y + dir * this.time * m.spd) % 1 + 1) % 1;
      const mx = ox + m.x * boardW + Math.sin(this.time * 2.1 + m.wobble) * 10;
      const py = oy + my * boardH;
      const twinkle = 0.45 + Math.sin(this.time * 4.2 + m.wobble) * 0.55;
      // Soft luminous outer halo around each drifting firefly / snow / ember mote
      ctx.globalAlpha = twinkle * 0.26;
      ctx.fillStyle = palette.moteColor;
      ctx.beginPath();
      ctx.arc(mx, py, m.r * 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = twinkle;
      ctx.beginPath();
      ctx.arc(mx, py, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _tileAt(grid, c, r) {
    if (!grid || r < 0 || r >= grid.length || c < 0 || !grid[r] || c >= grid[r].length) return -1;
    return grid[r][c];
  }

  _drawGrid(ctx, map, palette, ox, oy, ts) {
    const grid = map.grid;

    // Pass 1: Crisp Homepage-Grade Beveled Checkerboard Floor, Portals, Shrines & Hazards
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const x = ox + c * ts;
        const y = oy + r * ts;
        const tile = grid[r][c];

        // Rich high-contrast checkerboard tile fill
        ctx.fillStyle = (r + c) % 2 === 0 ? palette.floorA : palette.floorB;
        ctx.fillRect(x, y, ts + 0.4, ts + 0.4);

        if (tile === TILE.EMPTY) {
          // Subtle tactile top bevel highlight & bottom lip shade (homepage tile crispness!)
          if (palette.tileBevelHi) {
            ctx.fillStyle = palette.tileBevelHi;
            ctx.fillRect(x + 1, y + 1, ts - 2, Math.max(1.5, ts * 0.065));
          }
          if (palette.tileBevelLo) {
            ctx.fillStyle = palette.tileBevelLo;
            ctx.fillRect(x + 1, y + ts - Math.max(1.5, ts * 0.06), ts - 2, Math.max(1.5, ts * 0.06));
          }

          // Clean crisp tile border grid lines
          ctx.strokeStyle = palette.gridLine;
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, y + 0.5, ts - 1, ts - 1);

          // Playful non-intrusive biome micro-details (pebbles, stone cracks, grass tufts, ice glints)
          const hash = (c * 37 + r * 19) % 17;
          if (hash === 0 || hash === 6) {
            ctx.fillStyle = palette.floorDetail;
            ctx.globalAlpha = 0.30;
            ctx.beginPath();
            ctx.ellipse(x + ts * 0.28, y + ts * 0.30, ts * 0.10, ts * 0.058, 0.3, 0, Math.PI * 2);
            ctx.ellipse(x + ts * 0.70, y + ts * 0.72, ts * 0.075, ts * 0.048, -0.25, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
          } else if (hash === 10) {
            ctx.strokeStyle = palette.floorDetail;
            ctx.globalAlpha = 0.28;
            ctx.lineWidth = 1.2;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(x + ts * 0.24, y + ts * 0.66);
            ctx.lineTo(x + ts * 0.45, y + ts * 0.57);
            ctx.lineTo(x + ts * 0.64, y + ts * 0.69);
            ctx.stroke();
            ctx.globalAlpha = 1;
          } else if (hash === 13 && (palette.prop === 'crystal_moss' || palette.prop === 'giant_shroom' || palette.prop === 'palm_jungle')) {
            // Cute stylized grass blades
            ctx.strokeStyle = '#15803d';
            ctx.globalAlpha = 0.42;
            ctx.lineWidth = 1.5;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(x + ts * 0.72, y + ts * 0.38);
            ctx.lineTo(x + ts * 0.64, y + ts * 0.24);
            ctx.moveTo(x + ts * 0.72, y + ts * 0.38);
            ctx.lineTo(x + ts * 0.79, y + ts * 0.25);
            ctx.stroke();
            ctx.globalAlpha = 1;
          } else if (hash === 15 && (palette.prop === 'ice_crystal' || palette.prop === 'sky_marble')) {
            // Subtle sparkling frost/marble glint
            ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
            ctx.beginPath();
            ctx.moveTo(x + ts * 0.74, y + ts * 0.22);
            ctx.lineTo(x + ts * 0.78, y + ts * 0.30);
            ctx.lineTo(x + ts * 0.74, y + ts * 0.38);
            ctx.lineTo(x + ts * 0.70, y + ts * 0.30);
            ctx.closePath();
            ctx.fill();
          }

          // Soft 2.5D ambient occlusion shadows cast by cliffs above AND to the left
          if (this._tileAt(grid, c, r - 1) === TILE.ROCK) {
            const sh = ctx.createLinearGradient(x, y, x, y + ts * 0.30);
            sh.addColorStop(0, 'rgba(8, 12, 20, 0.34)');
            sh.addColorStop(1, 'rgba(8, 12, 20, 0)');
            ctx.fillStyle = sh;
            ctx.fillRect(x, y, ts, ts * 0.30);
          }
          if (this._tileAt(grid, c - 1, r) === TILE.ROCK) {
            const sh = ctx.createLinearGradient(x, y, x + ts * 0.22, y);
            sh.addColorStop(0, 'rgba(8, 12, 20, 0.22)');
            sh.addColorStop(1, 'rgba(8, 12, 20, 0)');
            ctx.fillStyle = sh;
            ctx.fillRect(x, y, ts * 0.22, ts);
          }
        } else if (tile === TILE.SPAWN) {
          // Luminous Homepage-Style Sky-Blue Spawn Portal Pad with cascading chevrons!
          const sg = ctx.createLinearGradient(x, y, x, y + ts);
          sg.addColorStop(0, 'rgba(14, 165, 233, 0.72)');
          sg.addColorStop(1, 'rgba(56, 189, 248, 0.36)');
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.roundRect(x + 2, y + 2, ts - 4, ts - 4, 7);
          ctx.fill();
          ctx.strokeStyle = 'rgba(224, 242, 254, 0.88)';
          ctx.lineWidth = 1.8;
          ctx.stroke();

          // Smooth animated double downward chevrons
          const bob = Math.sin(this.time * 5.2 + c * 0.7) * (ts * 0.07);
          ctx.strokeStyle = 'rgba(12, 74, 110, 0.45)';
          ctx.lineWidth = 4.2;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(x + ts * 0.27, y + ts * 0.31 + bob);
          ctx.lineTo(x + ts * 0.5, y + ts * 0.58 + bob);
          ctx.lineTo(x + ts * 0.73, y + ts * 0.31 + bob);
          ctx.stroke();

          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(x + ts * 0.27, y + ts * 0.31 + bob);
          ctx.lineTo(x + ts * 0.5, y + ts * 0.58 + bob);
          ctx.lineTo(x + ts * 0.73, y + ts * 0.31 + bob);
          ctx.stroke();
        } else if (tile === TILE.GOAL) {
          // Radiant Golden SwishFish Treasure Sanctuary Tiles
          const pulse = 0.82 + Math.sin(this.time * 3.6 + c) * 0.18;
          const gg = ctx.createRadialGradient(x + ts / 2, y + ts / 2, 2, x + ts / 2, y + ts / 2, ts * 0.72);
          gg.addColorStop(0, `rgba(254, 240, 138, ${0.72 * pulse})`);
          gg.addColorStop(1, 'rgba(234, 179, 8, 0.30)');
          ctx.fillStyle = gg;
          ctx.beginPath();
          ctx.roundRect(x + 1.5, y + 1.5, ts - 3, ts - 3, 7);
          ctx.fill();
          ctx.strokeStyle = 'rgba(254, 240, 138, 0.92)';
          ctx.lineWidth = 1.8;
          ctx.stroke();
        } else if (tile === TILE.POWER) {
          // ✨ POWER SHRINE (Buildable! +30% DMG & +20% Range!) — Crisp Homepage Gold Pad!
          const pulse = 0.78 + Math.sin(this.time * 4.0 + c + r) * 0.22;
          const pg = ctx.createRadialGradient(x + ts / 2, y + ts / 2, 2, x + ts / 2, y + ts / 2, ts * 0.6);
          pg.addColorStop(0, `rgba(254, 249, 195, ${0.82 * pulse})`);
          pg.addColorStop(0.65, `rgba(250, 204, 21, ${0.44 * pulse})`);
          pg.addColorStop(1, 'rgba(217, 119, 6, 0.22)');
          ctx.fillStyle = pg;
          ctx.beginPath();
          ctx.roundRect(x + 2, y + 2, ts - 4, ts - 4, 8);
          ctx.fill();

          // Dark outer ink + bright golden shrine rim
          ctx.strokeStyle = 'rgba(120, 53, 15, 0.75)';
          ctx.lineWidth = 3.2;
          ctx.stroke();
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 1.8;
          ctx.stroke();

          // Rotating golden cel-shaded 8-point star rune on the shrine floor
          ctx.save();
          ctx.translate(x + ts / 2, y + ts / 2);
          ctx.rotate(this.time * 0.85);
          ctx.fillStyle = '#fef08a';
          ctx.strokeStyle = '#78350f';
          ctx.lineWidth = 1.5;
          ctx.lineJoin = 'round';
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const rad = k % 2 === 0 ? ts * 0.28 : ts * 0.13;
            const a = (k * Math.PI) / 4;
            if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
            else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(0, 0, ts * 0.065, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (tile === TILE.BOOST) {
          // ⚡ SPEED BOOST PAD (+55% enemy speed!) — Homepage Neon-Sky Rounded Pad!
          ctx.fillStyle = 'rgba(14, 165, 233, 0.42)';
          ctx.beginPath();
          ctx.roundRect(x + 2, y + 2, ts - 4, ts - 4, 8);
          ctx.fill();
          ctx.strokeStyle = 'rgba(8, 47, 73, 0.65)';
          ctx.lineWidth = 2.8;
          ctx.stroke();
          ctx.strokeStyle = palette.boostColor || '#7dd3fc';
          ctx.lineWidth = 1.6;
          ctx.stroke();

          const shift = ((this.time * 2.8) % 1) * ts * 0.34;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          for (let k = 0; k < 2; k++) {
            const yy = y + ts * 0.22 + ((k * ts * 0.36 + shift) % (ts * 0.56));
            ctx.strokeStyle = 'rgba(8, 47, 73, 0.55)';
            ctx.lineWidth = 4.2;
            ctx.beginPath();
            ctx.moveTo(x + ts * 0.28, yy);
            ctx.lineTo(x + ts * 0.5, yy + ts * 0.2);
            ctx.lineTo(x + ts * 0.72, yy);
            ctx.stroke();

            ctx.strokeStyle = '#e0f2fe';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(x + ts * 0.28, yy);
            ctx.lineTo(x + ts * 0.5, yy + ts * 0.2);
            ctx.lineTo(x + ts * 0.72, yy);
            ctx.stroke();
          }
        } else if (tile === TILE.HEAL) {
          // 💚 HEALING SPRING (+8% HP/sec regen!) — Luminous Emerald Fountain Pad!
          const pulse = 0.78 + Math.sin(this.time * 3.8 + c) * 0.22;
          const hg = ctx.createRadialGradient(x + ts / 2, y + ts / 2, 2, x + ts / 2, y + ts / 2, ts * 0.56);
          hg.addColorStop(0, `rgba(134, 239, 172, ${0.78 * pulse})`);
          hg.addColorStop(1, 'rgba(16, 185, 129, 0.28)');
          ctx.fillStyle = hg;
          ctx.beginPath();
          ctx.roundRect(x + 2, y + 2, ts - 4, ts - 4, 8);
          ctx.fill();
          ctx.strokeStyle = 'rgba(5, 46, 22, 0.65)';
          ctx.lineWidth = 2.8;
          ctx.stroke();
          ctx.strokeStyle = '#86efac';
          ctx.lineWidth = 1.6;
          ctx.stroke();

          // Expanding soft ripple ring
          const rip = (this.time * 0.9 + c * 0.3) % 1;
          ctx.strokeStyle = `rgba(220, 252, 231, ${(1 - rip) * 0.7})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(x + ts / 2, y + ts / 2, ts * (0.14 + rip * 0.28), 0, Math.PI * 2);
          ctx.stroke();

          // Crisp seamless bold-outlined cartoon healing cross
          const s = ts * (0.22 + Math.sin(this.time * 4 + r) * 0.025);
          const cx = x + ts / 2;
          const cy = y + ts / 2;
          ctx.strokeStyle = '#14532d';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.roundRect(cx - s * 0.36, cy - s, s * 0.72, s * 2, 3);
          ctx.stroke();
          ctx.beginPath();
          ctx.roundRect(cx - s, cy - s * 0.36, s * 2, s * 0.72, 3);
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.roundRect(cx - s * 0.36, cy - s, s * 0.72, s * 2, 3);
          ctx.fill();
          ctx.beginPath();
          ctx.roundRect(cx - s, cy - s * 0.36, s * 2, s * 0.72, 3);
          ctx.fill();
        } else if (tile === TILE.CURRENT) {
          this._drawHazardTile(ctx, grid, x, y, ts, palette, c, r);
        }
      }
    }

    // Pass 1.5: Soft Grounding Directional Cast Shadows under connected rock walls
    if (palette.prop !== 'palm_jungle') {
      ctx.save();
      ctx.fillStyle = 'rgba(6, 16, 22, 0.28)';
      const sRad = ts * 0.26;
      for (let r = 0; r < GRID_ROWS; r++) {
        for (let c = 0; c < GRID_COLS; c++) {
          if (grid[r][c] !== TILE.ROCK) continue;
          const up = this._tileAt(grid, c, r - 1) === TILE.ROCK;
          const down = this._tileAt(grid, c, r + 1) === TILE.ROCK;
          const left = this._tileAt(grid, c - 1, r) === TILE.ROCK;
          const right = this._tileAt(grid, c + 1, r) === TILE.ROCK;
          const padL = left ? 0 : 2;
          const padR = right ? 0 : 2;
          const padT = up ? 0 : 2;
          const padB = down ? 0 : 2;
          const rx = ox + c * ts + padL + 3.2;
          const ry = oy + r * ts + padT + 5.8;
          const rw = ts - padL - padR + (right ? 1 : 0.5);
          const rh = ts - padT - padB + (down ? 1 : 1.5);
          ctx.beginPath();
          ctx.roundRect(rx, ry, rw, rh, [
            !up && !left ? sRad : 0,
            !up && !right ? sRad : 0,
            !down && !right ? sRad : 0,
            !down && !left ? sRad : 0,
          ]);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Pass 2: Chunky Homepage-Style 2.5D Cartoon Obstacles, Palms, Toadstools, Crystals & Marble
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        if (grid[r][c] === TILE.ROCK) {
          this._drawRockTile(ctx, grid, ox + c * ts, oy + r * ts, ts, palette, c, r);
        }
      }
    }

    // Pass 3: Deluxe Illustrated Golden SwishFish Treasure Chest & GOAL Badge
    const gx = ox + (GRID_COLS * ts) / 2;
    const gy = oy + (GRID_ROWS - 0.5) * ts;
    this._drawGoalSanctuaryChest(ctx, gx, gy, ts);
  }

  _drawSparkle4(ctx, x, y, size, color = '#fef9c3') {
    if (size <= 0.6) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.quadraticCurveTo(0, 0, size, 0);
    ctx.quadraticCurveTo(0, 0, 0, size);
    ctx.quadraticCurveTo(0, 0, -size, 0);
    ctx.quadraticCurveTo(0, 0, 0, -size);
    ctx.fill();
    ctx.restore();
  }

  _drawGoalSanctuaryChest(ctx, cx, cy, ts) {
    ctx.save();
    const glowR = ts * (1.02 + Math.sin(this.time * 3.5) * 0.14);
    const aura = ctx.createRadialGradient(cx, cy, 2, cx, cy, glowR);
    aura.addColorStop(0, 'rgba(254, 240, 138, 0.78)');
    aura.addColorStop(0.58, 'rgba(250, 204, 21, 0.28)');
    aura.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
    ctx.fill();

    const cw = ts * 0.92;
    const ch = ts * 0.62;
    const bx = cx - cw / 2;
    const by = cy - ch / 2 - ts * 0.08;

    // Ground shadow beneath chest
    ctx.fillStyle = 'rgba(28, 25, 23, 0.36)';
    ctx.beginPath();
    ctx.ellipse(cx, by + ch + 1.5, cw * 0.52, ts * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rich shaded wooden chest with arched lid
    const chestGrad = ctx.createLinearGradient(bx, by, bx, by + ch);
    chestGrad.addColorStop(0, '#d97706');
    chestGrad.addColorStop(0.45, '#b45309');
    chestGrad.addColorStop(1, '#78350f');
    ctx.fillStyle = chestGrad;
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.roundRect(bx, by, cw, ch, [8, 8, 5, 5]);
    ctx.fill();
    ctx.stroke();

    // Glossy wood lid highlight
    ctx.fillStyle = 'rgba(254, 243, 199, 0.34)';
    ctx.beginPath();
    ctx.roundRect(bx + 3, by + 2.5, cw - 6, ch * 0.20, 4);
    ctx.fill();

    // Gleaming gold metal bands
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1;
    ctx.fillRect(bx + 2, by + ch * 0.38, cw - 4, ch * 0.16);
    ctx.fillRect(bx + cw * 0.18, by + 1.5, cw * 0.13, ch - 3);
    ctx.fillRect(bx + cw * 0.69, by + 1.5, cw * 0.13, ch - 3);

    // Center diamond golden padlock
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(cx - 5, by + ch * 0.25, 10, ch * 0.44, 3.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.arc(cx, by + ch * 0.46, 1.7, 0, Math.PI * 2);
    ctx.fill();

    // Twinkling 4-point star sparkles above chest
    const sp1 = 0.55 + Math.sin(this.time * 5.2) * 0.45;
    const sp2 = 0.55 + Math.cos(this.time * 4.6 + 1.2) * 0.45;
    this._drawSparkle4(ctx, bx + cw * 0.88, by + 1, 5.2 * sp1, '#ffffff');
    this._drawSparkle4(ctx, bx + cw * 0.12, by + 4, 4.0 * sp2, '#fef08a');

    // Crisp ★ GOAL ★ banner pill
    const labelFont = Math.max(8, Math.floor(ts * 0.24));
    ctx.font = `900 ${labelFont}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    const label = '★ GOAL ★';
    const gw = ctx.measureText(label).width + 12;
    const py = cy + ch * 0.49;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(cx - gw / 2, py - labelFont * 0.64, gw, labelFont * 1.28, 7);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef08a';
    ctx.fillText(label, cx, py + 0.5);
    ctx.restore();
  }

  _drawRockTile(ctx, grid, x, y, ts, palette, c, r) {
    // Dedicated Animated Tropical Palm Tree silhouette on Palm Jungle!
    if (palette.prop === 'palm_jungle') {
      const cx = x + ts / 2;
      const cy = y + ts / 2;
      const sway = Math.sin(this.time * 2.2 + c + r) * 1.9;
      // Soft ground shadow
      ctx.fillStyle = 'rgba(10, 42, 18, 0.38)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + ts * 0.30, ts * 0.40, ts * 0.20, 0, 0, Math.PI * 2);
      ctx.fill();
      // Shaded woody palm trunk
      const tg = ctx.createLinearGradient(cx - ts * 0.12, cy, cx + ts * 0.12, cy);
      tg.addColorStop(0, '#b45309');
      tg.addColorStop(1, '#78350f');
      ctx.fillStyle = tg;
      ctx.strokeStyle = '#1c1006';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(cx - ts * 0.12, cy - ts * 0.06, ts * 0.24, ts * 0.38, 5);
      ctx.fill();
      ctx.stroke();
      // 5 Lush cel-shaded tropical palm fronds radiating outward
      ctx.save();
      ctx.translate(cx + sway * 0.42, cy - ts * 0.11);
      for (let k = 0; k < 5; k++) {
        ctx.save();
        ctx.rotate((k * Math.PI * 2) / 5 + sway * 0.032);
        ctx.fillStyle = k % 2 === 0 ? '#22c55e' : '#16a34a';
        ctx.strokeStyle = '#0f3d20';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.ellipse(ts * 0.23, 0, ts * 0.27, ts * 0.13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Glossy leaf highlight streak
        ctx.fillStyle = 'rgba(187, 247, 208, 0.42)';
        ctx.beginPath();
        ctx.ellipse(ts * 0.22, -ts * 0.035, ts * 0.15, ts * 0.04, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // Cute shaded coconuts in center
      ctx.fillStyle = '#78350f';
      ctx.strokeStyle = '#1c1006';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(-2.6, 2.2, 3.5, 0, Math.PI * 2);
      ctx.arc(3.1, 1.2, 3.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    const up = this._tileAt(grid, c, r - 1) === TILE.ROCK;
    const down = this._tileAt(grid, c, r + 1) === TILE.ROCK;
    const left = this._tileAt(grid, c - 1, r) === TILE.ROCK;
    const right = this._tileAt(grid, c + 1, r) === TILE.ROCK;

    const padL = left ? 0 : 2;
    const padR = right ? 0 : 2;
    const padT = up ? 0 : 2;
    const padB = down ? 0 : 2;
    const rx = x + padL;
    const ry = y + padT;
    const rw = ts - padL - padR;
    const rh = ts - padT - padB;

    const rad = ts * 0.26;
    const radii = [
      !up && !left ? rad : 0,
      !up && !right ? rad : 0,
      !down && !right ? rad : 0,
      !down && !left ? rad : 0,
    ];

    ctx.save();
    // Base dark cliff silhouette block (gives chunky homepage wall framing!)
    ctx.fillStyle = palette.cliffFace;
    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, radii);
    ctx.fill();

    ctx.save();
    ctx.clip();

    // Raised bright inner top-cap plateau (exact tactile homepage rock look!)
    const insetL = left ? 0 : 2.2;
    const insetR = right ? 0 : 2.2;
    const insetT = up ? 0 : 1.8;
    const faceH = down ? 0 : ts * 0.28;
    const capGrad = ctx.createLinearGradient(rx, ry, rx, ry + rh - faceH);
    capGrad.addColorStop(0, palette.cliffHi);
    capGrad.addColorStop(0.32, palette.cliffTop);
    capGrad.addColorStop(1, palette.cliffTop);
    ctx.fillStyle = capGrad;
    ctx.beginPath();
    ctx.roundRect(
      rx + insetL,
      ry + insetT,
      rw - insetL - insetR,
      rh - insetT - faceH,
      [
        !up && !left ? Math.max(3, rad - 2) : 0,
        !up && !right ? Math.max(3, rad - 2) : 0,
        !down && !right ? Math.max(3, rad - 3) : 0,
        !down && !left ? Math.max(3, rad - 3) : 0,
      ]
    );
    ctx.fill();

    // Crisp glossy top-edge specular rim highlight
    if (!up) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.fillRect(rx + insetL, ry + insetT, rw - insetL - insetR, Math.max(2, ts * 0.10));
    }

    // 2.5D Textured Cliff Front Face on bottom-exposed walls
    if (!down) {
      const fGrad = ctx.createLinearGradient(rx, ry + rh - faceH, rx, ry + rh);
      fGrad.addColorStop(0, palette.cliffFace);
      fGrad.addColorStop(1, palette.cliffDeep);
      ctx.fillStyle = fGrad;
      ctx.fillRect(rx, ry + rh - faceH, rw, faceH);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.fillRect(rx, ry + rh - faceH, rw, 1.8);

      ctx.strokeStyle = 'rgba(0, 0, 0, 0.30)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(rx + rw * 0.3, ry + rh - faceH + 2);
      ctx.lineTo(rx + rw * 0.26, ry + rh - 2);
      ctx.moveTo(rx + rw * 0.7, ry + rh - faceH + 2);
      ctx.lineTo(rx + rw * 0.74, ry + rh - 2);
      ctx.stroke();

      if (palette.prop === 'ice_crystal') {
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.moveTo(rx + rw * 0.16, ry + rh - faceH);
        ctx.lineTo(rx + rw * 0.24, ry + rh - faceH + 7.5);
        ctx.lineTo(rx + rw * 0.32, ry + rh - faceH);
        ctx.moveTo(rx + rw * 0.62, ry + rh - faceH);
        ctx.lineTo(rx + rw * 0.69, ry + rh - faceH + 6.5);
        ctx.lineTo(rx + rw * 0.76, ry + rh - faceH);
        ctx.fill();
      } else if (palette.prop === 'giant_shroom' || palette.prop === 'crystal_moss' || palette.prop === 'temple_ruins') {
        if ((c + r) % 2 === 0) {
          ctx.fillStyle = '#4ade80';
          ctx.beginPath();
          ctx.arc(rx + rw * 0.26, ry + rh - faceH + 1, 3.8, 0, Math.PI);
          ctx.arc(rx + rw * 0.44, ry + rh - faceH + 1, 4.8, 0, Math.PI);
          ctx.arc(rx + rw * 0.62, ry + rh - faceH + 1, 3.4, 0, Math.PI);
          ctx.fill();
        }
      }
    }

    if (!right) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
      ctx.fillRect(rx + rw - ts * 0.11, ry, ts * 0.11, rh);
    }

    this._drawRockProp(ctx, x, y, ts, palette, c, r, down);
    ctx.restore();

    // Bold hand-inked outer silhouette contour (homepage crispness!)
    ctx.strokeStyle = palette.ink;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (!up) {
      ctx.moveTo(rx + radii[0], ry);
      ctx.lineTo(rx + rw - radii[1], ry);
    }
    if (!down) {
      ctx.moveTo(rx + radii[3], ry + rh);
      ctx.lineTo(rx + rw - radii[2], ry + rh);
    }
    if (!left) {
      ctx.moveTo(rx, ry + radii[0]);
      ctx.lineTo(rx, ry + rh - radii[3]);
    }
    if (!right) {
      ctx.moveTo(rx + rw, ry + radii[1]);
      ctx.lineTo(rx + rw, ry + rh - radii[2]);
    }
    if (!up && !left) {
      ctx.moveTo(rx, ry + rad);
      ctx.quadraticCurveTo(rx, ry, rx + rad, ry);
    }
    if (!up && !right) {
      ctx.moveTo(rx + rw - rad, ry);
      ctx.quadraticCurveTo(rx + rw, ry, rx + rw, ry + rad);
    }
    if (!down && !right) {
      ctx.moveTo(rx + rw, ry + rh - rad);
      ctx.quadraticCurveTo(rx + rw, ry + rh, rx + rw - rad, ry + rh);
    }
    if (!down && !left) {
      ctx.moveTo(rx + rad, ry + rh);
      ctx.quadraticCurveTo(rx, ry + rh, rx, ry + rh - rad);
    }
    ctx.stroke();
    ctx.restore();
  }

  _drawCartoonToadstool(ctx, cx, cy, ts, capCol, ink) {
    // Iconic Homepage-Style Glossy Spotted Cartoon Toadstool!
    const r = ts * 0.23;
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(cx - r * 0.36, cy - r * 0.05, r * 0.72, r * 0.84, 2.5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = capCol;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.02, r, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - r * 0.36, cy - r * 0.42, r * 0.22, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.34, cy - r * 0.30, r * 0.18, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.02, cy - r * 0.66, r * 0.13, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawRockProp(ctx, x, y, ts, palette, c, r, hasDown) {
    const hash = (c * 29 + r * 43) % 9;
    const cx = x + ts * 0.5;
    const cy = y + ts * (hasDown ? 0.5 : 0.37);

    if (palette.prop === 'crystal_moss') {
      if (hash === 1 || hash === 5) {
        // Glowing faceted cave crystals
        const col = hash === 5 ? palette.accent2 : palette.accent1;
        const glow = 0.78 + Math.sin(this.time * 3.8 + c + r) * 0.22;
        ctx.save();
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.28 * glow;
        ctx.beginPath();
        ctx.arc(cx + ts * 0.04, cy, ts * 0.32, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        ctx.fillStyle = col;
        ctx.strokeStyle = palette.ink;
        ctx.lineWidth = 1.6;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - ts * 0.18, cy + ts * 0.15);
        ctx.lineTo(cx - ts * 0.04, cy - ts * 0.26);
        ctx.lineTo(cx + ts * 0.12, cy + ts * 0.15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx + ts * 0.05, cy + ts * 0.16);
        ctx.lineTo(cx + ts * 0.20, cy - ts * 0.14);
        ctx.lineTo(cx + ts * 0.29, cy + ts * 0.16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx - ts * 0.04, cy - ts * 0.13, ts * 0.048, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (hash === 3 || hash === 7) {
        // Homepage-style colorful red & purple cartoon toadstools!
        this._drawCartoonToadstool(ctx, cx, cy, ts, hash === 3 ? '#ef4444' : '#a855f7', palette.ink);
      } else if (hash === 2 || hash === 6) {
        // Lush mossy bush cluster
        ctx.fillStyle = '#4ade80';
        ctx.strokeStyle = palette.ink;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(cx - ts * 0.12, cy, ts * 0.12, 0, Math.PI * 2);
        ctx.arc(cx + ts * 0.05, cy - ts * 0.04, ts * 0.14, 0, Math.PI * 2);
        ctx.arc(cx + ts * 0.18, cy + ts * 0.03, ts * 0.10, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (palette.prop === 'coral_reef') {
      if (hash === 1 || hash === 4 || hash === 7) {
        const col = hash === 4 ? palette.accent2 : palette.accent1;
        const glow = 0.78 + Math.sin(this.time * 3.8 + c + r) * 0.22;
        ctx.save();
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.26 * glow;
        ctx.beginPath();
        ctx.arc(cx, cy, ts * 0.32, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        // Bold outlined branching neon sea-coral
        ctx.strokeStyle = palette.ink;
        ctx.lineWidth = 5.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx, cy + ts * 0.18);
        ctx.lineTo(cx, cy - ts * 0.17);
        ctx.moveTo(cx, cy + ts * 0.01);
        ctx.lineTo(cx - ts * 0.19, cy - ts * 0.14);
        ctx.moveTo(cx, cy - ts * 0.04);
        ctx.lineTo(cx + ts * 0.19, cy - ts * 0.16);
        ctx.stroke();

        ctx.strokeStyle = col;
        ctx.lineWidth = 3.2;
        ctx.stroke();
        ctx.restore();
      } else if (hash === 2 || hash === 6) {
        // Glowing ocean pearl cluster
        ctx.fillStyle = '#e0f2fe';
        ctx.strokeStyle = palette.ink;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(cx - ts * 0.08, cy + ts * 0.04, ts * 0.11, 0, Math.PI * 2);
        ctx.arc(cx + ts * 0.10, cy - ts * 0.02, ts * 0.09, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (palette.prop === 'gold_mine') {
      if (hash === 1 || hash === 4 || hash === 7) {
        const isSapphire = hash === 4;
        const gemCol = isSapphire ? '#38bdf8' : '#fde047';
        ctx.fillStyle = isSapphire ? 'rgba(56, 189, 248, 0.28)' : 'rgba(253, 224, 71, 0.28)';
        ctx.beginPath();
        ctx.arc(cx, cy, ts * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = gemCol;
        ctx.strokeStyle = palette.ink;
        ctx.lineWidth = 1.6;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(cx, cy - ts * 0.22);
        ctx.lineTo(cx + ts * 0.19, cy);
        ctx.lineTo(cx, cy + ts * 0.18);
        ctx.lineTo(cx - ts * 0.19, cy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx - ts * 0.04, cy - ts * 0.06, ts * 0.045, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (palette.prop === 'giant_shroom') {
      // Big vibrant red & purple spotted cartoon toadstools!
      if (hash === 1 || hash === 3 || hash === 5 || hash === 8) {
        this._drawCartoonToadstool(ctx, cx, cy, ts, hash % 2 === 0 ? '#a855f7' : '#ef4444', palette.ink);
      }
    } else if (palette.prop === 'canyon_mesa') {
      ctx.fillStyle = 'rgba(254, 215, 170, 0.34)';
      ctx.fillRect(x + ts * 0.14, cy - ts * 0.08, ts * 0.72, ts * 0.10);
      if (hash === 2 || hash === 6) {
        ctx.fillStyle = '#4ade80';
        ctx.strokeStyle = '#14532d';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(cx, cy, ts * 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(cx, cy - ts * 0.10, ts * 0.055, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (palette.prop === 'ice_crystal') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
      ctx.beginPath();
      ctx.moveTo(x + ts * 0.16, y + ts * 0.14);
      ctx.lineTo(x + ts * 0.58, y + ts * 0.14);
      ctx.lineTo(x + ts * 0.34, y + ts * 0.48);
      ctx.lineTo(x + ts * 0.12, y + ts * 0.42);
      ctx.closePath();
      ctx.fill();
      if (hash === 2 || hash === 6) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx + ts * 0.16, cy, ts * 0.055, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (palette.prop === 'temple_ruins') {
      ctx.strokeStyle = 'rgba(38, 34, 20, 0.38)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(x + ts * 0.15, y + ts * 0.13, ts * 0.7, ts * 0.44);
      if (hash === 2 || hash === 5 || hash === 8) {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(cx, cy, ts * 0.14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(cx, cy, ts * 0.05, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (palette.prop === 'sky_marble') {
      // Gilded sky-temple marble trim & golden star emblem
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(x + ts * 0.16, y + ts * 0.14, ts * 0.68, ts * 0.42, 4);
      ctx.stroke();
      if (hash === 1 || hash === 5) {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(cx, cy, ts * 0.08, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (palette.prop === 'lava_rock') {
      const glow = 0.65 + Math.sin(this.time * 4 + c * 1.5 + r) * 0.35;
      if (hash === 1 || hash === 4 || hash === 7) {
        ctx.strokeStyle = `rgba(249, 115, 22, ${glow})`;
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        if (hash === 1) {
          ctx.moveTo(x + ts * 0.2, cy - ts * 0.14);
          ctx.lineTo(cx - ts * 0.04, cy + ts * 0.05);
          ctx.lineTo(x + ts * 0.78, cy + ts * 0.02);
        } else if (hash === 4) {
          ctx.moveTo(x + ts * 0.26, cy + ts * 0.12);
          ctx.lineTo(cx + ts * 0.06, cy - ts * 0.08);
          ctx.lineTo(x + ts * 0.74, cy + ts * 0.1);
        } else {
          ctx.moveTo(cx - ts * 0.18, cy - ts * 0.12);
          ctx.lineTo(cx + ts * 0.16, cy + ts * 0.1);
          ctx.moveTo(cx + ts * 0.02, cy);
          ctx.lineTo(cx + ts * 0.22, cy - ts * 0.14);
        }
        ctx.stroke();
        if (hash === 1 || hash === 7) {
          ctx.fillStyle = `rgba(253, 224, 71, ${glow})`;
          ctx.beginPath();
          ctx.arc(cx, cy + ts * 0.02, ts * 0.085, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (hash === 2 || hash === 6) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
        ctx.beginPath();
        ctx.ellipse(cx, cy - ts * 0.02, ts * 0.22, ts * 0.1, 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  _drawHazardTile(ctx, grid, x, y, ts, palette, c, r) {
    const cx = x + ts / 2;
    const cy = y + ts / 2;
    const up = this._tileAt(grid, c, r - 1) === TILE.CURRENT;
    const down = this._tileAt(grid, c, r + 1) === TILE.CURRENT;
    const left = this._tileAt(grid, c - 1, r) === TILE.CURRENT;
    const right = this._tileAt(grid, c + 1, r) === TILE.CURRENT;

    const padL = left ? 0 : 2;
    const padR = right ? 0 : 2;
    const padT = up ? 0 : 2;
    const padB = down ? 0 : 2;

    if (palette.hazardType === 'sky_cloud') {
      // Bright sunlit open sky chasm with fluffy cartoon drifting clouds!
      const skyG = ctx.createLinearGradient(x, y, x, y + ts);
      skyG.addColorStop(0, '#38bdf8');
      skyG.addColorStop(1, '#0ea5e9');
      ctx.fillStyle = skyG;
      ctx.fillRect(x, y, ts + 0.4, ts + 0.4);
      const drift = Math.sin(this.time * 1.4 + c + r) * 2.6;
      const puffs = [
        [cx - ts * 0.19 + drift, cy + 3.5, ts * 0.19],
        [cx + ts * 0.19 + drift, cy + 3.5, ts * 0.19],
        [cx + drift, cy - 1.5, ts * 0.25],
      ];
      ctx.fillStyle = 'rgba(14, 116, 144, 0.24)';
      for (const [px, py, pr] of puffs) {
        ctx.beginPath();
        ctx.arc(px, py + 2.5, pr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      for (const [px, py, pr] of puffs) {
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    ctx.fillStyle = palette.ink;
    ctx.beginPath();
    ctx.roundRect(x + padL * 0.5, y + padT * 0.5, ts - (padL + padR) * 0.5, ts - (padT + padB) * 0.5, 7);
    ctx.fill();

    const hg = ctx.createRadialGradient(cx, cy - ts * 0.1, 2, cx, cy, ts * 0.68);
    hg.addColorStop(0, palette.hazardFill);
    hg.addColorStop(1, palette.hazardDeep);
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.roundRect(x + padL, y + padT, ts - padL - padR, ts - padT - padB, 6);
    ctx.fill();

    if (palette.hazardType === 'lava') {
      const b1 = (this.time * 0.9 + c * 0.37 + r * 0.51) % 1;
      ctx.fillStyle = palette.hazardHi;
      ctx.globalAlpha = 1 - b1 * 0.72;
      ctx.beginPath();
      ctx.arc(cx + Math.sin(c + r) * ts * 0.14, cy + Math.cos(c * 2) * ts * 0.12, ts * (0.09 + b1 * 0.20), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (palette.hazardType === 'swamp' || (palette.hazardType === 'river' && (c + r) % 2 === 0)) {
      // Cute Homepage-Style Floating Notched Cartoon Lilypad!
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((c * 1.1 + r * 0.7) + Math.sin(this.time * 1.5 + c) * 0.1);
      ctx.fillStyle = '#14b8a6';
      ctx.strokeStyle = '#0f3f3a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, ts * 0.26, 0.35, Math.PI * 2 - 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else {
      const rot = this.time * 2.8 + (c + r) * 0.7;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.strokeStyle = palette.hazardHi;
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, ts * 0.25, 0, Math.PI * 1.3);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, ts * 0.12, Math.PI * 0.7, Math.PI * 1.9);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawPathLines(ctx, paths, ox, oy, ts, strokeStyle, isProjected, inkStyle = null) {
    if (!paths || paths.length === 0) return;
    ctx.save();
    const lw = isProjected ? Math.max(3.2, ts * 0.115) : Math.max(2.8, ts * 0.092);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([ts * 0.22, ts * 0.22]);
    ctx.lineDashOffset = -this.time * (isProjected ? 32 : 24);

    for (let p = 0; p < paths.length; p++) {
      const path = paths[p];
      if (!path || path.length < 2) continue;
      ctx.beginPath();
      for (let i = 0; i < path.length; i++) {
        const px = ox + (path[i].col + 0.5) * ts;
        const py = oy + (path[i].row + 0.5) * ts;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      // Subtle dark ink casing makes the glowing golden path pop sharply on every biome!
      if (inkStyle) {
        ctx.strokeStyle = inkStyle;
        ctx.lineWidth = lw + 2.4;
        ctx.stroke();
      }
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawRangeCircle(ctx, cx, cy, radiusPx, color, emphasized) {
    ctx.save();
    const rg = ctx.createRadialGradient(cx, cy, radiusPx * 0.15, cx, cy, radiusPx);
    rg.addColorStop(0, emphasized ? 'rgba(255, 253, 240, 0.04)' : 'rgba(255, 253, 240, 0.03)');
    rg.addColorStop(0.85, emphasized ? 'rgba(255, 253, 240, 0.14)' : 'rgba(255, 253, 240, 0.08)');
    rg.addColorStop(1, emphasized ? 'rgba(254, 240, 138, 0.24)' : 'rgba(255, 253, 240, 0.14)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(cx, cy, radiusPx, 0, Math.PI * 2);
    ctx.fill();

    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -this.time * 18;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.lineWidth = emphasized ? 4.0 : 3.0;
    ctx.beginPath();
    ctx.arc(cx, cy, radiusPx, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = color;
    ctx.globalAlpha = emphasized ? 0.94 : 0.78;
    ctx.lineWidth = emphasized ? 2.4 : 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy, radiusPx, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  _drawTileBrackets(ctx, x, y, ts, color, pad = 2) {
    const b = Math.max(5, ts * 0.22);
    const x0 = x + pad;
    const y0 = y + pad;
    const x1 = x + ts - pad;
    const y1 = y + ts - pad;
    ctx.save();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
    ctx.lineWidth = 4.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const drawCorners = () => {
      ctx.beginPath();
      ctx.moveTo(x0, y0 + b); ctx.lineTo(x0, y0); ctx.lineTo(x0 + b, y0);
      ctx.moveTo(x1 - b, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1, y0 + b);
      ctx.moveTo(x0, y1 - b); ctx.lineTo(x0, y1); ctx.lineTo(x0 + b, y1);
      ctx.moveTo(x1 - b, y1); ctx.lineTo(x1, y1); ctx.lineTo(x1, y1 - b);
      ctx.stroke();
    };
    drawCorners();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4;
    drawCorners();
    ctx.restore();
  }

  _drawMiniStar(ctx, cx, cy, outerR, fill, stroke) {
    ctx.save();
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.25;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outerR : outerR * 0.46;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      if (i === 0) ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      else ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  _drawGhostPlacement(ctx, uiState, board, map, ox, oy, ts) {
    const { col, row } = uiState.hoverTile;
    const def = TOWERS[uiState.selectedBuildType];
    if (!def) return;

    const bpLv = (board.towerBlueprints && board.towerBlueprints[uiState.selectedBuildType]) || 1;
    const deployCost = getTowerDeployCost(uiState.selectedBuildType, bpLv);
    const preview = uiState.hoverPreview;
    const affordable = board.gold >= deployCost;
    const valid = preview && preview.valid && affordable;
    const pathBlocked = preview && !preview.valid;
    const isPower = map && map.grid[row] && map.grid[row][col] === TILE.POWER;

    const x = ox + col * ts;
    const y = oy + row * ts;
    const cx = x + ts / 2;
    const cy = y + ts / 2;

    const st = getTowerLevelStats(uiState.selectedBuildType, bpLv);
    const rangeTiles = isPower ? st.range * POWER_TILE_RNG_MULT : st.range;
    this._drawRangeCircle(ctx, cx, cy, rangeTiles * ts, valid ? (isPower ? '#facc15' : '#4ade80') : '#f87171', false);

    ctx.save();
    ctx.fillStyle = valid ? (isPower ? 'rgba(250, 204, 21, 0.44)' : 'rgba(74, 222, 128, 0.36)') : 'rgba(239, 68, 68, 0.44)';
    ctx.strokeStyle = valid ? (isPower ? '#fde047' : '#86efac') : '#fca5a5';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(x + 1.5, y + 1.5, ts - 3, ts - 3, 9);
    ctx.fill();
    ctx.stroke();

    // Pulsing arcade corner highlight brackets
    const pulsePad = 1.5 + Math.sin(this.time * 8) * 1.1;
    this._drawTileBrackets(ctx, x, y, ts, valid ? (isPower ? '#fef08a' : '#86efac') : '#fecaca', pulsePad);

    ctx.globalAlpha = valid ? 0.92 : 0.46;
    this._drawTowerSprite(ctx, uiState.selectedBuildType, bpLv, cx, cy, ts, 0, 0, 0);

    if (valid && (isPower || preview.pathLength > board.pathLength)) {
      const delta = preview.pathLength - board.pathLength;
      ctx.globalAlpha = 1;
      const badgeText = isPower
        ? delta > 0
          ? `✨ +30% DMG • +${delta}`
          : '✨ +30% DMG SHRINE!'
        : `+${delta} path!`;
      ctx.font = '900 11px -apple-system, BlinkMacSystemFont, sans-serif';
      const bw = ctx.measureText(badgeText).width + 14;
      const bx = Math.max(ox + 2, Math.min(ox + GRID_COLS * ts - bw - 2, cx - bw / 2));
      const by = Math.max(oy + 2, y - 21);
      ctx.fillStyle = isPower ? '#78350f' : '#14532d';
      ctx.strokeStyle = isPower ? '#fde047' : '#86efac';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, 18, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isPower ? '#fef08a' : '#bbf7d0';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, bx + bw / 2, by + 9.2);
    } else if (pathBlocked) {
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 4.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x + 8, y + 8);
      ctx.lineTo(x + ts - 8, y + ts - 8);
      ctx.moveTo(x + ts - 8, y + 8);
      ctx.lineTo(x + 8, y + ts - 8);
      ctx.stroke();
      ctx.strokeStyle = '#fee2e2';
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawTower(ctx, tower, ox, oy, ts, isSelected) {
    const cx = ox + tower.x * ts;
    const cy = oy + tower.y * ts;
    const tx = ox + tower.col * ts;
    const ty = oy + tower.row * ts;
    const t = this.time;
    const ph = tower.idlePhase || tower.id * 1.13;
    const popScale = 1 + Math.sin(tower.buildAnim * Math.PI) * 0.26;
    const breathe = Math.sin(t * 3.8 + ph) * 0.032;
    const recoil = tower.recoil || 0;
    const squashX = 1 + breathe + recoil * 0.18;
    const squashY = 1 - breathe - recoil * 0.14;
    const lungeDist = tower.type === 'rex' ? recoil * ts * 0.14 : 0;
    const lungeX = Math.cos(tower.aimAngle || 0) * lungeDist;
    const lungeY = Math.sin(tower.aimAngle || 0) * lungeDist;

    ctx.save();
    // Subtle colored ambient floor glow grounding each tower onto the arena!
    const auraColor =
      tower.type === 'coral'
        ? 'rgba(254, 240, 138, 0.30)'
        : tower.type === 'storm'
          ? 'rgba(129, 140, 248, 0.28)'
          : tower.type === 'prism'
            ? 'rgba(45, 212, 191, 0.36)'
            : 'rgba(251, 146, 60, 0.34)';
    const auraPulse = 0.88 + Math.sin(t * 3.4 + ph) * 0.12 + recoil * 0.24;
    const ag = ctx.createRadialGradient(cx, cy, 2, cx, cy, ts * 0.72 * auraPulse);
    ag.addColorStop(0, auraColor);
    ag.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.arc(cx, cy, ts * 0.72 * auraPulse, 0, Math.PI * 2);
    ctx.fill();

    // Crisp Square Glowing Power Shrine Halo (matches homepage shrine tile highlight!)
    if (tower.empowered) {
      const pulse = 0.78 + Math.sin(t * 5 + tower.id) * 0.22;
      ctx.fillStyle = `rgba(250, 204, 21, ${0.42 * pulse})`;
      ctx.beginPath();
      ctx.roundRect(tx + 0.5, ty + 0.5, ts - 1, ts - 1, 9);
      ctx.fill();
      ctx.strokeStyle = `rgba(254, 240, 138, ${0.95 * pulse})`;
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    if (isSelected) {
      ctx.fillStyle = 'rgba(254, 240, 138, 0.24)';
      ctx.beginPath();
      ctx.roundRect(tx + 1, ty + 1, ts - 2, ts - 2, 9);
      ctx.fill();
      this._drawTileBrackets(ctx, tx, ty, ts, '#fef08a', 0.8);
    }

    ctx.translate(cx + lungeX, cy + lungeY);
    ctx.scale(popScale * squashX, popScale * squashY);
    ctx.translate(-cx, -cy);

    this._drawTowerSprite(
      ctx,
      tower.type,
      tower.level,
      cx,
      cy,
      ts,
      tower.aimAngle,
      tower.recoil,
      tower.idlePhase || 0,
      !!tower.empowered
    );

    // Live per-tower ambient & firing juice overlays!
    if (tower.type === 'coral') {
      // Orbiting twinkling golden star-sparks around Cloud Shooter
      const a = t * 2.4 + ph;
      const sx = cx + Math.cos(a) * ts * 0.44;
      const sy = cy + Math.sin(a) * ts * 0.34;
      this._drawSparkle4(ctx, sx, sy, 3.2 + Math.sin(t * 7 + ph) * 1.0, '#fef9c3');
    } else if (tower.type === 'storm') {
      // Delicate continuous falling rain streaks + intermittent electric spark
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.78)';
      ctx.lineWidth = 1.3;
      ctx.lineCap = 'round';
      for (let i = -1; i <= 1; i++) {
        const drop = (t * 44 + i * 11 + tower.id * 7) % 13;
        const rx = cx + i * ts * 0.16;
        const ry = cy + ts * 0.04 + drop * 0.7;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 1.2, ry + 3.8);
        ctx.stroke();
      }
      if (Math.sin(t * 11 + tower.id) > 0.72 || recoil > 0.35) {
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx - ts * 0.30, cy - ts * 0.14);
        ctx.lineTo(cx - ts * 0.16, cy - ts * 0.24);
        ctx.lineTo(cx - ts * 0.06, cy - ts * 0.16);
        ctx.stroke();
      }
    } else if (tower.type === 'prism') {
      // Orbiting luminous cyan energy motes + live crackling mini-arcs!
      for (let i = 0; i < 2; i++) {
        const a = t * 3.1 + ph + i * Math.PI;
        const mx = cx + Math.cos(a) * ts * 0.40;
        const my = cy + Math.sin(a) * ts * 0.28;
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(mx, my, 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
      if (Math.sin(t * 14 + tower.id) > 0.25 || recoil > 0.2) {
        const side = Math.sin(t * 9 + tower.id) >= 0 ? 1 : -1;
        ctx.strokeStyle = '#a5f3fc';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx + side * ts * 0.12, cy - ts * 0.28);
        ctx.lineTo(cx + side * ts * 0.32, cy - ts * 0.04);
        ctx.lineTo(cx + side * ts * 0.20, cy + ts * 0.18);
        ctx.stroke();
      }
    } else if (tower.type === 'rex') {
      // Pulsing warm molten ember glow on Rex's crest + fiery directional breath cone on fire!
      const fl = 0.72 + Math.sin(t * 16 + tower.id) * 0.28;
      const eg = ctx.createRadialGradient(cx, cy - ts * 0.24, 1, cx, cy - ts * 0.24, ts * 0.24 * fl);
      eg.addColorStop(0, 'rgba(254, 249, 195, 0.82)');
      eg.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(cx, cy - ts * 0.24, ts * 0.24 * fl, 0, Math.PI * 2);
      ctx.fill();

      if (recoil > 0.3) {
        const mf = (recoil - 0.3) / 0.7;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(tower.aimAngle || 0);
        const bg = ctx.createLinearGradient(ts * 0.15, 0, ts * (0.25 + 0.62 * mf), 0);
        bg.addColorStop(0, 'rgba(254, 249, 195, 0.92)');
        bg.addColorStop(0.5, 'rgba(249, 115, 22, 0.72)');
        bg.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.moveTo(ts * 0.15, 0);
        ctx.lineTo(ts * (0.25 + 0.62 * mf), -ts * 0.22 * mf);
        ctx.lineTo(ts * (0.25 + 0.62 * mf), ts * 0.22 * mf);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // Crisp directional muzzle flash star bloom when firing!
    if (recoil > 0.38 && tower.type !== 'rex') {
      const mf = (recoil - 0.38) / 0.62;
      const mx = cx + Math.cos(tower.aimAngle || 0) * ts * 0.32;
      const my = cy + Math.sin(tower.aimAngle || 0) * ts * 0.32;
      this._drawSparkle4(
        ctx,
        mx,
        my,
        ts * 0.30 * mf,
        tower.type === 'prism' ? '#a5f3fc' : tower.type === 'storm' ? '#c7d2fe' : '#fef9c3'
      );
    }

    // Crisp gleaming golden Power Shrine star badge in top-right corner
    if (tower.empowered) {
      const sx = ox + (tower.col + 0.85) * ts;
      const sy = oy + (tower.row + 0.16) * ts;
      this._drawMiniStar(ctx, sx, sy, Math.max(4.4, ts * 0.14), '#fef08a', '#78350f');
    }

    // Shining 5-point cartoon level stars along bottom edge of upgraded towers
    if (tower.level > 1) {
      const starY = oy + (tower.row + 0.88) * ts;
      const count = tower.level;
      const spacing = Math.min(10, ts * 0.26);
      const startX = cx - ((count - 1) * spacing) / 2;
      for (let s = 0; s < count; s++) {
        this._drawMiniStar(
          ctx,
          startX + s * spacing,
          starY,
          Math.max(3.8, ts * 0.125),
          tower.level === 3 ? '#fde047' : '#ffffff',
          '#0f172a'
        );
      }
    }
    ctx.restore();
  }

  _drawCloudSilhouette(ctx, sx, sy, r, topCol, botCol, ink) {
    const puffs = [
      { x: sx, y: sy - r * 0.19, rad: r * 0.46 },
      { x: sx - r * 0.37, y: sy + r * 0.08, rad: r * 0.35 },
      { x: sx + r * 0.37, y: sy + r * 0.08, rad: r * 0.35 },
      { x: sx, y: sy + r * 0.17, rad: r * 0.37 },
    ];
    ctx.fillStyle = ink;
    for (const p of puffs) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.rad + 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    const g = ctx.createLinearGradient(sx, sy - r * 0.68, sx, sy + r * 0.56);
    g.addColorStop(0, topCol);
    g.addColorStop(1, botCol);
    ctx.fillStyle = g;
    for (const p of puffs) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.rad, 0, Math.PI * 2);
      ctx.fill();
    }
    // Crisp cel-shaded glossy puff crescent highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
    ctx.beginPath();
    ctx.ellipse(sx - r * 0.11, sy - r * 0.40, r * 0.24, r * 0.11, -0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawTowerSprite(ctx, type, level, cx, cy, ts, aimAngle, recoil, idlePhase, empowered = false) {
    const r = ts * 0.44;
    const floatY = Math.sin(idlePhase) * (ts * 0.045);
    const kickX = -Math.cos(aimAngle) * recoil * ts * 0.08;
    const kickY = -Math.sin(aimAngle) * recoil * ts * 0.08;
    const blinking = Math.sin(idlePhase * 0.45) > 0.94;

    // Tactile 3D ground drop shadow under the square tile
    ctx.fillStyle = 'rgba(8, 16, 26, 0.38)';
    ctx.beginPath();
    ctx.roundRect(cx - r * 0.98, cy - r * 0.74, r * 1.96, r * 1.94, ts * 0.24);
    ctx.fill();

    // Homepage-Grade Crisp Square Rounded Arcade Tower Pedestal Tile!
    const pedGrad = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
    if (level === 3) {
      pedGrad.addColorStop(0, '#fef9c3');
      pedGrad.addColorStop(0.55, '#fde047');
      pedGrad.addColorStop(1, '#eab308');
    } else if (empowered) {
      pedGrad.addColorStop(0, '#fefce8');
      pedGrad.addColorStop(1, '#fde68a');
    } else if (level === 2) {
      pedGrad.addColorStop(0, '#ffffff');
      pedGrad.addColorStop(0.6, '#e0f2fe');
      pedGrad.addColorStop(1, '#93c5fd');
    } else {
      pedGrad.addColorStop(0, '#ffffff');
      pedGrad.addColorStop(0.65, '#f1f5f9');
      pedGrad.addColorStop(1, '#cbd5e1');
    }
    ctx.fillStyle = pedGrad;
    ctx.strokeStyle = level === 3 ? '#78350f' : '#0f2233';
    ctx.lineWidth = level === 3 ? 2.5 : 2.2;
    ctx.beginPath();
    ctx.roundRect(cx - r, cy - r, r * 2, r * 2, ts * 0.24);
    ctx.fill();
    ctx.stroke();

    // Crisp glossy top-edge bevel shine inside tile
    ctx.fillStyle = 'rgba(255, 255, 255, 0.60)';
    ctx.beginPath();
    ctx.roundRect(cx - r + 2.5, cy - r + 2, r * 2 - 5, Math.max(2.5, r * 0.26), ts * 0.12);
    ctx.fill();

    // Subtle tower-themed inner square rim frame (makes every tower pop like the homepage!)
    const trimColor =
      level === 3
        ? 'rgba(180, 83, 9, 0.45)'
        : type === 'coral'
        ? 'rgba(245, 158, 11, 0.42)'
        : type === 'storm'
        ? 'rgba(99, 102, 241, 0.44)'
        : type === 'rex'
        ? 'rgba(234, 88, 12, 0.44)'
        : 'rgba(13, 148, 136, 0.48)';
    ctx.strokeStyle = trimColor;
    ctx.lineWidth = level >= 2 ? 1.8 : 1.3;
    ctx.beginPath();
    ctx.roundRect(cx - r * 0.80, cy - r * 0.80, r * 1.60, r * 1.60, ts * 0.16);
    ctx.stroke();

    if (type === 'coral') {
      // DELUXE CARTOON SUNNY CLOUD SHOOTER
      const sx = cx + kickX;
      const sy = cy + kickY + floatY;
      // Rotating golden sunbeam halo
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(this.time * (level >= 2 ? 1.35 : 0.75));
      ctx.strokeStyle = level === 3 ? '#ea580c' : '#f59e0b';
      ctx.lineWidth = level === 3 ? 2.7 : level === 2 ? 2.1 : 1.6;
      ctx.lineCap = 'round';
      const rayCount = level === 3 ? 10 : 8;
      const rayOut = level >= 2 ? r * 0.94 : r * 0.82;
      for (let k = 0; k < rayCount; k++) {
        const a = (k * Math.PI * 2) / rayCount;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52);
        ctx.lineTo(Math.cos(a) * rayOut, Math.sin(a) * rayOut);
        ctx.stroke();
      }
      ctx.restore();

      this._drawCloudSilhouette(
        ctx,
        sx,
        sy,
        r * 0.96,
        level === 3 ? '#fef9c3' : '#fffdf0',
        level === 3 ? '#facc15' : '#fde047',
        '#6b2d0a'
      );

      // Lv.2 Sporty Sky-Blue Headband + Gem! (Distinct mid-tier evolution before Lv.3 Royal Crown!)
      if (level === 2) {
        ctx.fillStyle = '#0284c7';
        ctx.strokeStyle = '#0c4a6e';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(sx - r * 0.44, sy - r * 0.44, r * 0.88, r * 0.19, r * 0.08);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(sx, sy - r * 0.345, r * 0.095, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Cute royal sun-crown at Lv.3!
      if (level >= 3) {
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 1.4;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(sx - r * 0.28, sy - r * 0.54);
        ctx.lineTo(sx - r * 0.34, sy - r * 0.82);
        ctx.lineTo(sx - r * 0.10, sy - r * 0.66);
        ctx.lineTo(sx, sy - r * 0.88);
        ctx.lineTo(sx + r * 0.10, sy - r * 0.66);
        ctx.lineTo(sx + r * 0.34, sy - r * 0.82);
        ctx.lineTo(sx + r * 0.28, sy - r * 0.54);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Rosy cartoon cheeks
      ctx.fillStyle = 'rgba(251, 113, 133, 0.66)';
      ctx.beginPath();
      ctx.arc(sx - r * 0.29, sy + r * 0.08, r * 0.11, 0, Math.PI * 2);
      ctx.arc(sx + r * 0.29, sy + r * 0.08, r * 0.11, 0, Math.PI * 2);
      ctx.fill();

      // Big expressive blinking anime eyes
      if (blinking) {
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 1.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx - r * 0.23, sy - r * 0.05);
        ctx.lineTo(sx - r * 0.08, sy - r * 0.05);
        ctx.moveTo(sx + r * 0.08, sy - r * 0.05);
        ctx.lineTo(sx + r * 0.23, sy - r * 0.05);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#291507';
        ctx.beginPath();
        ctx.arc(sx - r * 0.16, sy - r * 0.05, r * 0.11, 0, Math.PI * 2);
        ctx.arc(sx + r * 0.16, sy - r * 0.05, r * 0.11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(sx - r * 0.19, sy - r * 0.09, r * 0.044, 0, Math.PI * 2);
        ctx.arc(sx + r * 0.13, sy - r * 0.09, r * 0.044, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(sx, sy + r * 0.04, r * 0.15, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    } else if (type === 'storm') {
      // DELUXE CRACKLING CARTOON STORM CLOUD
      const sx = cx + kickX;
      const sy = cy + kickY + floatY;

      // Swirling frost-storm wind ribbon
      ctx.strokeStyle = level >= 2 ? 'rgba(99, 102, 241, 0.90)' : 'rgba(129, 140, 248, 0.62)';
      ctx.lineWidth = level >= 2 ? 2.4 : 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(sx, sy, r * 0.84, this.time * 2.8, this.time * 2.8 + Math.PI * 1.38);
      ctx.stroke();

      this._drawCloudSilhouette(
        ctx,
        sx,
        sy,
        r * 0.96,
        level === 3 ? '#ddd6fe' : '#e0e7ff',
        level === 3 ? '#4f46e5' : '#6366f1',
        '#1e1b4b'
      );

      // Lv.3 Royal Golden Thunder-Horns on Storm Cloud!
      if (level >= 3) {
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#1e1b4b';
        ctx.lineWidth = 1.5;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(sx - r * 0.34, sy - r * 0.46);
        ctx.lineTo(sx - r * 0.56, sy - r * 0.88);
        ctx.lineTo(sx - r * 0.12, sy - r * 0.58);
        ctx.closePath();
        ctx.moveTo(sx + r * 0.34, sy - r * 0.46);
        ctx.lineTo(sx + r * 0.56, sy - r * 0.88);
        ctx.lineTo(sx + r * 0.12, sy - r * 0.58);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Crackling electric side sparks on Lv2+ (always visible on portraits & live!)
      if (level >= 2) {
        ctx.strokeStyle = level === 3 ? '#fef08a' : '#fde047';
        ctx.lineWidth = level === 3 ? 2.3 : 1.9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx - r * 0.62, sy - r * 0.25);
        ctx.lineTo(sx - r * 0.84, sy - r * 0.04);
        ctx.lineTo(sx - r * 0.68, sy + r * 0.15);
        ctx.moveTo(sx + r * 0.62, sy - r * 0.25);
        ctx.lineTo(sx + r * 0.84, sy - r * 0.04);
        ctx.lineTo(sx + r * 0.68, sy + r * 0.15);
        ctx.stroke();
      }

      // Bobbing bold-outlined lightning bolt
      const zapPop = 1 + Math.sin(this.time * 12 + idlePhase) * 0.12;
      ctx.save();
      ctx.translate(sx, sy + r * 0.37);
      ctx.scale(zapPop, zapPop);
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.6;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(r * 0.05, -r * 0.24);
      ctx.lineTo(-r * 0.20, r * 0.08);
      ctx.lineTo(r * 0.02, r * 0.08);
      ctx.lineTo(-r * 0.09, r * 0.39);
      ctx.lineTo(r * 0.24, -r * 0.02);
      ctx.lineTo(r * 0.04, -r * 0.02);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Fierce glowing storm eyes + bold furrowed brows
      ctx.fillStyle = level === 3 ? '#fef08a' : '#ffffff';
      ctx.strokeStyle = '#1e1b4b';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sx - r * 0.17, sy - r * 0.05, r * 0.13, 0, Math.PI * 2);
      ctx.arc(sx + r * 0.17, sy - r * 0.05, r * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath();
      ctx.arc(sx - r * 0.14, sy - r * 0.04, r * 0.058, 0, Math.PI * 2);
      ctx.arc(sx + r * 0.14, sy - r * 0.04, r * 0.058, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1e1b4b';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx - r * 0.31, sy - r * 0.22);
      ctx.lineTo(sx - r * 0.04, sy - r * 0.13);
      ctx.moveTo(sx + r * 0.31, sy - r * 0.22);
      ctx.lineTo(sx + r * 0.04, sy - r * 0.13);
      ctx.stroke();
    } else if (type === 'rex') {
      // DELUXE VOLCANIC CARTOON SWISHASAURUS REX
      ctx.save();
      ctx.translate(cx + kickX, cy + kickY);
      ctx.rotate(aimAngle);

      if (level >= 2) {
        const rg = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 0.94);
        rg.addColorStop(0, 'rgba(251, 146, 60, 0.56)');
        rg.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
        ctx.fill();
      }

      // Wagging fiery dorsal spine tail
      const wag = Math.sin(idlePhase * 1.6) * r * 0.18;
      ctx.fillStyle = level === 3 ? '#facc15' : '#f97316';
      ctx.strokeStyle = '#431407';
      ctx.lineWidth = 1.9;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.88, wag);
      ctx.lineTo(-r * 0.34, -r * 0.58);
      ctx.lineTo(-r * 0.02, -r * 0.22);
      ctx.lineTo(-r * 0.02, r * 0.22);
      ctx.lineTo(-r * 0.34, r * 0.58);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cel-shaded armored slate-blue drake skull & snout
      const drakeG = ctx.createLinearGradient(-r * 0.5, -r * 0.35, r * 0.7, r * 0.35);
      drakeG.addColorStop(0, '#475569');
      drakeG.addColorStop(0.55, '#334155');
      drakeG.addColorStop(1, '#1e293b');
      ctx.fillStyle = drakeG;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.ellipse(r * 0.1, 0, r * 0.66, r * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glossy top-ridge scale highlight
      ctx.fillStyle = 'rgba(226, 232, 240, 0.22)';
      ctx.beginPath();
      ctx.ellipse(r * 0.06, -r * 0.16, r * 0.38, r * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cute fierce white snout fangs!
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(r * 0.50, -r * 0.22);
      ctx.lineTo(r * 0.68, -r * 0.30);
      ctx.lineTo(r * 0.58, -r * 0.10);
      ctx.closePath();
      ctx.moveTo(r * 0.50, r * 0.22);
      ctx.lineTo(r * 0.68, r * 0.30);
      ctx.lineTo(r * 0.58, r * 0.10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing molten lava stripes across back/head
      ctx.strokeStyle = level === 3 ? '#fde047' : '#fb923c';
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.24, -r * 0.22);
      ctx.lineTo(-r * 0.06, -r * 0.08);
      ctx.moveTo(-r * 0.24, r * 0.22);
      ctx.lineTo(-r * 0.06, r * 0.08);
      ctx.stroke();

      // Dramatic curved volcanic horns with fiery gold/orange tips
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.1, -r * 0.25);
      ctx.lineTo(-r * 0.60, -r * 0.60);
      ctx.moveTo(-r * 0.1, r * 0.25);
      ctx.lineTo(-r * 0.60, r * 0.60);
      ctx.stroke();
      ctx.strokeStyle = level === 3 ? '#fde047' : '#fb923c';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-r * 0.26, -r * 0.36);
      ctx.lineTo(-r * 0.60, -r * 0.60);
      ctx.moveTo(-r * 0.26, r * 0.36);
      ctx.lineTo(-r * 0.60, r * 0.60);
      ctx.stroke();

      // Fierce glowing amber eyes
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#431407';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(r * 0.24, -r * 0.19, r * 0.145, 0, Math.PI * 2);
      ctx.arc(r * 0.24, r * 0.19, r * 0.145, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#7c2d12';
      ctx.beginPath();
      ctx.arc(r * 0.28, -r * 0.19, r * 0.055, 0, Math.PI * 2);
      ctx.arc(r * 0.28, r * 0.19, r * 0.055, 0, Math.PI * 2);
      ctx.fill();

      // Flickering snout flame breath spark
      const flameR = r * (0.18 + recoil * 0.26 + Math.sin(this.time * 15) * 0.035);
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(r * 0.70, 0, flameR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(r * 0.70, 0, flameR * 0.56, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    } else if (type === 'prism') {
      // UNLOCKABLE DELUXE CARTOON PEARL PRISM (Chain Lightning Spire!)
      const sx = cx + kickX * 0.5;
      const sy = cy + kickY * 0.5 + floatY;

      // Glowing aqua energy halo
      const haloR = r * (0.92 + Math.sin(this.time * 6 + idlePhase) * 0.08);
      const hg = ctx.createRadialGradient(sx, sy, 2, sx, sy, haloR);
      hg.addColorStop(0, 'rgba(94, 234, 212, 0.78)');
      hg.addColorStop(0.65, 'rgba(20, 184, 166, 0.28)');
      hg.addColorStop(1, 'rgba(20, 184, 166, 0)');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(sx, sy, haloR, 0, Math.PI * 2);
      ctx.fill();

      // Orbiting charged electric pearls (2 at Lv.1, 3 at Lv.2, 4 at Lv.3!)
      const orbCount = level + 1;
      for (let k = 0; k < orbCount; k++) {
        const a = this.time * 2.8 + (k * Math.PI * 2) / orbCount + idlePhase;
        const ox = sx + Math.cos(a) * r * 0.72;
        const oy = sy + Math.sin(a) * r * 0.52;
        ctx.fillStyle = level === 3 ? '#fef08a' : '#99f6e4';
        ctx.strokeStyle = '#0f3f3a';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(ox, oy, r * 0.165, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ox - r * 0.04, oy - r * 0.04, r * 0.05, 0, Math.PI * 2);
        ctx.fill();
      }

      // Golden coral cradle ring at base of crystal
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.ellipse(sx, sy + r * 0.36, r * 0.49, r * 0.21, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Tall multifaceted aquamarine-gold crystal prism obelisk
      const cg = ctx.createLinearGradient(sx - r * 0.4, sy - r * 0.86, sx + r * 0.4, sy + r * 0.44);
      cg.addColorStop(0, '#ecfeff');
      cg.addColorStop(0.42, level === 3 ? '#fde047' : '#2dd4bf');
      cg.addColorStop(1, '#0f766e');
      ctx.fillStyle = cg;
      ctx.strokeStyle = '#0f3f3a';
      ctx.lineWidth = 2.3;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy - r * 0.88);
      ctx.lineTo(sx + r * 0.46, sy - r * 0.08);
      ctx.lineTo(sx, sy + r * 0.48);
      ctx.lineTo(sx - r * 0.46, sy - r * 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Crisp inner crystal facet sheen & glowing electric core
      ctx.fillStyle = 'rgba(255, 255, 255, 0.64)';
      ctx.beginPath();
      ctx.moveTo(sx, sy - r * 0.82);
      ctx.lineTo(sx - r * 0.03, sy + r * 0.36);
      ctx.lineTo(sx - r * 0.38, sy - r * 0.08);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(sx, sy - r * 0.1, r * (0.15 + recoil * 0.14), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawAttacker(ctx, u, ox, oy, ts) {
    const t = this.time;
    const hitRatio = u.hitFlash > 0 ? Math.min(1, u.hitFlash / 0.13) : 0;
    const hitShakeX = hitRatio > 0 ? Math.sin(t * 90 + u.id) * 2.2 * hitRatio : 0;
    const hitShakeY = hitRatio > 0 ? Math.cos(t * 82 + u.id) * 1.4 * hitRatio : 0;
    const cx = ox + u.x * ts + hitShakeX;
    const cy = oy + u.y * ts + hitShakeY;
    const r = u.radius * ts;
    const isFlyer = u.type === 'rider' || u.type === 'drake';
    const hoverLift = isFlyer ? -ts * (0.20 + Math.sin(t * 5.2 + u.id) * 0.06) : 0;
    const stride = Math.abs(Math.sin(u.animPhase));
    const bob = isFlyer
      ? hoverLift
      : u.type === 'brute'
        ? -Math.abs(Math.sin(u.animPhase * 1.6)) * (ts * 0.06)
        : stride * (-ts * (u.type === 'fry' ? 0.16 : 0.13));
    const wobble = isFlyer
      ? Math.sin(t * 4.5 + u.id) * 0.07
      : Math.sin(u.animPhase) * (u.type === 'fry' ? 0.15 : u.type === 'brute' ? 0.05 : 0.09);
    const heading = Math.atan2(u.vy, u.vx);
    const rumbleX = u.type === 'brute' ? Math.sin(t * 46 + u.id) * 0.75 : 0;

    ctx.save();
    // Cartoon Speed-Boost Streak Lines when zooming across a Boost Pad!
    if (u.boosted) {
      ctx.save();
      ctx.translate(cx, cy + bob);
      ctx.rotate(heading);
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      for (let s = -1; s <= 1; s++) {
        const ly = s * r * 0.48;
        ctx.beginPath();
        ctx.moveTo(-r * 0.8, ly);
        ctx.lineTo(-r * (1.75 + Math.sin(t * 24 + s) * 0.25), ly);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Wishe Cart sweeping forward golden headlamp light cone!
    if (u.type === 'brute') {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(heading);
      const lg = ctx.createLinearGradient(r * 0.2, 0, r * 2.4, 0);
      lg.addColorStop(0, 'rgba(254, 240, 138, 0.36)');
      lg.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(r * 0.2, 0);
      ctx.lineTo(r * 2.4, -r * 0.82);
      ctx.lineTo(r * 2.4, r * 0.82);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Subtle movement dust/wake ripple (or Boss stomp ring / Copter exhaust smoke puffs!)
    if (isFlyer) {
      for (let p = 0; p < 2; p++) {
        const ph = (t * 2.6 + u.id * 0.7 + p * 0.5) % 1;
        const px = cx - Math.cos(heading) * r * (0.85 + ph * 1.15);
        const py = cy + bob - Math.sin(heading) * r * (0.85 + ph * 1.15) - ph * 4;
        ctx.fillStyle = `rgba(241, 245, 249, ${(1 - ph) * 0.58})`;
        ctx.beginPath();
        ctx.arc(px, py, Math.max(1.5, r * (0.20 + ph * 0.16)), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (u.isBoss) {
      // Rhythmic King Wishe heavy ground-stomp shockwave ring!
      const stomp = (t * 1.65 + u.id * 0.4) % 1;
      ctx.strokeStyle = `rgba(253, 224, 71, ${(1 - stomp) * 0.52})`;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(cx, cy + r * 0.55, r * (0.85 + stomp * 0.9), r * (0.38 + stomp * 0.4), 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const wakeR = r * (0.95 + ((t * 2.2 + u.id * 0.3) % 0.5));
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(cx - u.vx * r * 0.32, cy - u.vy * r * 0.32 + r * 0.35, wakeR * 0.72, wakeR * 0.36, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Ground drop shadow (softer & lower offset for flying Wishe Copter / Jet!)
    const shScale = isFlyer ? 0.86 : 1 - stride * 0.14;
    ctx.fillStyle = isFlyer ? 'rgba(10, 14, 28, 0.28)' : 'rgba(10, 12, 22, 0.42)';
    ctx.beginPath();
    ctx.ellipse(
      cx + (isFlyer ? r * 0.14 : 0),
      cy + r * (isFlyer ? 0.82 : 0.62),
      r * (isFlyer ? 0.86 : 0.94) * shScale,
      r * (isFlyer ? 0.36 : 0.42) * shScale,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // Emerald Healing Spring aura when regenerating HP!
    if (u.healing) {
      const hpPulse = 0.75 + Math.sin(t * 9 + u.id) * 0.25;
      ctx.fillStyle = `rgba(74, 222, 128, ${0.32 * hpPulse})`;
      ctx.strokeStyle = '#86efac';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy + bob, r * 1.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Individual Unit Level Aura (Lv.2-5!)
    if (u.tier >= 2) {
      const auraColor = u.tier >= 4 ? 'rgba(249, 115, 22, 0.36)' : 'rgba(250, 204, 21, 0.28)';
      const rimColor = u.tier >= 4 ? '#fb923c' : '#fde047';
      ctx.fillStyle = auraColor;
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = u.tier >= 4 ? 2.4 : 1.8;
      ctx.beginPath();
      ctx.arc(cx, cy + bob, r * 1.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Royal golden glow under King Wishe Boss
    if (u.isBoss) {
      const bp = 0.88 + Math.sin(t * 4.5 + u.id) * 0.14;
      const ba = ctx.createRadialGradient(cx, cy + bob, 2, cx, cy + bob, r * 1.55 * bp);
      ba.addColorStop(0, 'rgba(250, 204, 21, 0.36)');
      ba.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = ba;
      ctx.beginPath();
      ctx.arc(cx, cy + bob, r * 1.55 * bp, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sparkling frost ring & ice crystals when chilled by Storm Cloud
    if (u.slowTimer > 0) {
      ctx.strokeStyle = '#7dd3fc';
      ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.arc(cx, cy + bob, r * 1.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (let k = 0; k < 3; k++) {
        const a = t * 2.2 + (k * Math.PI * 2) / 3 + u.id;
        const ix = cx + Math.cos(a) * r * 1.32;
        const iy = cy + bob + Math.sin(a) * r * 1.32;
        ctx.fillStyle = '#e0f2fe';
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(ix, iy - 3.2);
        ctx.lineTo(ix + 2.4, iy);
        ctx.lineTo(ix, iy + 3.2);
        ctx.lineTo(ix - 2.4, iy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // Apply elastic landing squash-and-stretch on runners (Scout & Boss)
    ctx.save();
    if (u.type === 'fry' || u.isBoss) {
      const sq = (1 - stride) * (u.type === 'fry' ? 0.11 : 0.06);
      ctx.translate(cx + rumbleX, cy + bob + r * 0.4);
      ctx.scale(1 + sq, 1 - sq * 0.9);
      ctx.translate(-(cx + rumbleX), -(cy + bob + r * 0.4));
    }
    this._drawAttackerBody(ctx, u, cx + rumbleX, cy + bob, ts, wobble, heading);
    ctx.restore();

    // Crisp bright impact flash ring when damaged!
    if (hitRatio > 0.15) {
      ctx.strokeStyle = `rgba(255, 255, 255, ${hitRatio * 0.92})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(cx, cy + bob, r * (1.05 + (1 - hitRatio) * 0.35), 0, Math.PI * 2);
      ctx.stroke();
    }

    // Live per-attacker signature animated glints (Copter rotor motion disc, Boss crown sparkle)
    if (isFlyer) {
      const spinW = Math.max(4, Math.abs(Math.cos(t * 34 + u.id)) * r * 1.15);
      ctx.fillStyle = 'rgba(253, 224, 71, 0.22)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + bob - r * 0.65, r * 1.05, r * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(254, 249, 195, 0.85)';
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - spinW, cy + bob - r * 0.65);
      ctx.lineTo(cx + spinW, cy + bob - r * 0.65);
      ctx.stroke();
    } else if (u.isBoss) {
      this._drawSparkle4(ctx, cx + r * 0.18, cy + bob - r * 1.08, 4.4 + Math.sin(t * 8 + u.id) * 1.2, '#fef9c3');
    }

    if (u.frozen) {
      // Translucent cartoon glacier ice-block around frozen attacker!
      const ir = r * 1.12;
      ctx.fillStyle = 'rgba(186, 230, 253, 0.44)';
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(cx - ir, cy + bob - ir, ir * 2, ir * 2, 7);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - ir * 0.55, cy + bob - ir * 0.65);
      ctx.lineTo(cx - ir * 0.12, cy + bob - ir * 0.2);
      ctx.stroke();
    }
    ctx.restore();

    // Crisp Glossy Cartoon Health Bar + 5-Point Upgrade Star
    const hpRatio = Math.max(0, Math.min(1, u.hp / u.maxHp));
    if (hpRatio < 0.999 || u.type !== 'fry' || u.tier >= 2) {
      const bw = u.isBoss ? Math.max(42, r * 2.65) : Math.max(24, r * 2.35);
      const bh = u.isBoss ? 6.8 : 4.8;
      const bx = cx - bw / 2;
      const by = cy - r * (u.isBoss ? 1.66 : 1.46) + bob;
      ctx.fillStyle = '#0b1322';
      ctx.beginPath();
      ctx.roundRect(bx - 1.5, by - 1.5, bw + 3, bh + 3, 4);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 2.5);
      ctx.fill();
      const fillW = Math.max(0, bw * hpRatio);
      if (fillW > 0.5) {
        ctx.fillStyle = u.isBoss ? '#f97316' : hpRatio > 0.55 ? '#4ade80' : hpRatio > 0.28 ? '#facc15' : '#ef4444';
        ctx.beginPath();
        ctx.roundRect(bx, by, fillW, bh, 2.5);
        ctx.fill();
        // Glossy top shine strip inside HP bar
        ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
        ctx.beginPath();
        ctx.roundRect(bx + 0.5, by + 0.4, Math.max(0, fillW - 1), bh * 0.42, 1.5);
        ctx.fill();
      }

      // Crisp 5-point gold/amber star beside HP bar for Lv.2+ individual upgrades
      if (u.tier >= 2) {
        this._drawMiniStar(
          ctx,
          bx - 5.2,
          by + bh / 2,
          4.4,
          u.tier >= 4 ? '#f97316' : '#fde047',
          '#0f172a'
        );
      }
    }
  }

  _drawAttackerBody(ctx, u, cx, cy, ts, wobble, angle) {
    const r = u.radius * ts;
    const lv = u.tier || 1;
    const animPhase = u.animPhase ?? u.walkPhase ?? this.time * 5;
    const hit = u.hitFlash > 0;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(wobble);

    if (u.type === 'fry') {
      // 1. WISHE SCOUT — Adorable Slate-Blue Wishe Runner on Foot (ref_02.webp!)
      ctx.save();
      const facingLeft = Math.cos(angle) < -0.25;
      if (facingLeft) ctx.scale(-1, 1);

      const stride = Math.sin(animPhase * 2.5);
      const tailWag = Math.sin(animPhase * 3.1) * r * 0.22;

      // Lv.5 Radiant Apex Golden Ring!
      if (lv >= 5) {
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.92)';
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.18, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Cute pointed slate-blue Wishe tail wagging behind!
      ctx.fillStyle = hit ? '#ffffff' : '#334155';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.7;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.46, r * 0.26);
      ctx.quadraticCurveTo(-r * 0.96, r * 0.12 + tailWag, -r * 1.12, -r * 0.16 + tailWag);
      ctx.quadraticCurveTo(-r * 0.78, r * 0.32 + tailWag * 0.4, -r * 0.34, r * 0.50);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Lv.4+ Golden Crystal Backpack peeking behind!
      if (lv >= 4) {
        ctx.fillStyle = '#b45309';
        ctx.strokeStyle = '#1c1917';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(-r * 0.86, -r * 0.14, r * 0.36, r * 0.56, r * 0.12);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.moveTo(-r * 0.78, -r * 0.14);
        ctx.lineTo(-r * 0.68, -r * 0.42);
        ctx.lineTo(-r * 0.56, -r * 0.14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Animated sprinting feet (golden speed boots at Lv.4+!)
      const footCol = lv >= 4 ? '#f59e0b' : '#f8cfa6';
      ctx.fillStyle = hit ? '#ffffff' : footCol;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(-r * 0.30 + stride * r * 0.24, r * 0.82 - Math.max(0, stride) * r * 0.12, r * 0.26, r * 0.15, stride * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(r * 0.28 - stride * r * 0.24, r * 0.82 - Math.max(0, -stride) * r * 0.12, r * 0.26, r * 0.15, -stride * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Plump fuzzy slate-blue Wishe torso
      const bodyG = ctx.createRadialGradient(-r * 0.18, r * 0.08, 1, 0, r * 0.26, r * 0.92);
      bodyG.addColorStop(0, hit ? '#ffffff' : '#64748b');
      bodyG.addColorStop(0.6, hit ? '#ffffff' : '#475569');
      bodyG.addColorStop(1, hit ? '#ffffff' : '#1e293b');
      ctx.fillStyle = bodyG;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.ellipse(0, r * 0.28, r * 0.68, r * 0.60, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Soft cream Wishe belly patch
      ctx.fillStyle = hit ? '#ffffff' : '#fef3c7';
      ctx.beginPath();
      ctx.ellipse(r * 0.06, r * 0.34, r * 0.40, r * 0.40, 0, 0, Math.PI * 2);
      ctx.fill();

      // Lv.2+ Fluttering Red/Gold Explorer Scarf!
      if (lv >= 2) {
        const scarfFlap = Math.sin(animPhase * 3.4) * r * 0.16;
        ctx.fillStyle = lv >= 4 ? '#f59e0b' : '#ef4444';
        ctx.strokeStyle = '#450a0a';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-r * 0.48, -r * 0.02);
        ctx.quadraticCurveTo(-r * 0.92, -r * 0.04 + scarfFlap, -r * 1.15, r * 0.14 + scarfFlap);
        ctx.lineTo(-r * 0.88, r * 0.26 + scarfFlap * 0.7);
        ctx.lineTo(-r * 0.44, r * 0.12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.roundRect(-r * 0.56, -r * 0.04, r * 1.12, r * 0.20, r * 0.09);
        ctx.fill();
        ctx.stroke();
      }

      // Swinging back arm
      ctx.fillStyle = hit ? '#ffffff' : '#475569';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.ellipse(-r * 0.66, r * 0.24 - stride * r * 0.16, r * 0.20, r * 0.30, 0.35 - stride * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Front arm carrying glowing Amber Crystal Lantern!
      const armY = r * 0.22 + stride * r * 0.14;
      ctx.fillStyle = hit ? '#ffffff' : '#52657c';
      ctx.beginPath();
      ctx.ellipse(r * 0.66, armY, r * 0.20, r * 0.28, -0.45 + stride * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glowing Mini Crystal Lantern bobbing in paw!
      const lx = r * 0.90;
      const ly = armY + r * 0.22;
      const lanGlow = ctx.createRadialGradient(lx, ly, 1, lx, ly, r * 0.48);
      lanGlow.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
      lanGlow.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = lanGlow;
      ctx.beginPath();
      ctx.arc(lx, ly, r * 0.48, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(lx - r * 0.16, ly - r * 0.18, r * 0.32, r * 0.36, r * 0.08);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#92400e';
      ctx.fillRect(lx - r * 0.19, ly - r * 0.22, r * 0.38, r * 0.09);

      // Cute round peach Wishe monkey ears
      ctx.fillStyle = hit ? '#ffffff' : '#f8cfa6';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.arc(-r * 0.62, -r * 0.34, r * 0.21, 0, Math.PI * 2);
      ctx.arc(r * 0.62, -r * 0.34, r * 0.21, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(225, 145, 110, 0.55)';
      ctx.beginPath();
      ctx.arc(-r * 0.62, -r * 0.34, r * 0.10, 0, Math.PI * 2);
      ctx.arc(r * 0.62, -r * 0.34, r * 0.10, 0, Math.PI * 2);
      ctx.fill();

      // Big expressive slate-blue Wishe head + spiky hair tuft!
      const headG = ctx.createRadialGradient(-r * 0.18, -r * 0.55, 1, 0, -r * 0.34, r * 0.72);
      headG.addColorStop(0, hit ? '#ffffff' : '#64748b');
      headG.addColorStop(0.65, hit ? '#ffffff' : '#3b4c63');
      headG.addColorStop(1, hit ? '#ffffff' : '#1e293b');
      ctx.fillStyle = headG;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.arc(0, -r * 0.34, r * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Little spiky Wishe hair tuft on crown
      ctx.fillStyle = hit ? '#ffffff' : '#334155';
      ctx.beginPath();
      ctx.moveTo(-r * 0.20, -r * 0.90);
      ctx.lineTo(-r * 0.04, -r * 1.18);
      ctx.lineTo(r * 0.08, -r * 0.94);
      ctx.lineTo(r * 0.24, -r * 1.10);
      ctx.lineTo(r * 0.26, -r * 0.86);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Warm peach-cream Wishe face mask (heart-brow shape like ref_02.webp!)
      ctx.fillStyle = hit ? '#ffffff' : '#fde6c4';
      ctx.beginPath();
      ctx.arc(-r * 0.18, -r * 0.32, r * 0.31, 0, Math.PI * 2);
      ctx.arc(r * 0.18, -r * 0.32, r * 0.31, 0, Math.PI * 2);
      ctx.ellipse(0, -r * 0.16, r * 0.44, r * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rosy cheeks + determined cartoon eyes + furrowed Wishe V-brows!
      ctx.fillStyle = 'rgba(251, 113, 133, 0.48)';
      ctx.beginPath();
      ctx.arc(-r * 0.32, -r * 0.15, r * 0.10, 0, Math.PI * 2);
      ctx.arc(r * 0.32, -r * 0.15, r * 0.10, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-r * 0.19, -r * 0.28, r * 0.11, 0, Math.PI * 2);
      ctx.arc(r * 0.21, -r * 0.28, r * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-r * 0.22, -r * 0.32, r * 0.042, 0, Math.PI * 2);
      ctx.arc(r * 0.18, -r * 0.32, r * 0.042, 0, Math.PI * 2);
      ctx.fill();

      // Grumpy/determined V-brows & tiny smirk
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.34, -r * 0.46);
      ctx.lineTo(-r * 0.08, -r * 0.39);
      ctx.moveTo(r * 0.36, -r * 0.46);
      ctx.lineTo(r * 0.10, -r * 0.39);
      ctx.stroke();
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(r * 0.02, -r * 0.08, r * 0.12, 0.15, Math.PI - 0.25);
      ctx.stroke();

      // Lv.3+ Brass Miner Goggles perched on forehead!
      if (lv >= 3) {
        ctx.fillStyle = lv >= 5 ? '#fde047' : '#38bdf8';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(-r * 0.21, -r * 0.64, r * 0.16, 0, Math.PI * 2);
        ctx.arc(r * 0.21, -r * 0.64, r * 0.16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
        ctx.beginPath();
        ctx.arc(-r * 0.25, -r * 0.68, r * 0.05, 0, Math.PI * 2);
        ctx.arc(r * 0.17, -r * 0.68, r * 0.05, 0, Math.PI * 2);
        ctx.fill();
      }

      // Lv.5 Royal Mini-Crown!
      if (lv >= 5) {
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-r * 0.26, -r * 0.86);
        ctx.lineTo(-r * 0.32, -r * 1.20);
        ctx.lineTo(-r * 0.09, -r * 1.00);
        ctx.lineTo(0, -r * 1.28);
        ctx.lineTo(r * 0.09, -r * 1.00);
        ctx.lineTo(r * 0.32, -r * 1.20);
        ctx.lineTo(r * 0.26, -r * 0.86);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    } else if (u.type === 'brute') {
      // 2. WISHE CART — Armored Wishe Tribe War-Cart / Hot-Rod (ref_02.webp!)
      ctx.save();
      ctx.rotate(angle - Math.PI / 2);

      // Lv.5 Blazing Golden War-Chariot Aura Ring!
      if (lv >= 5) {
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.92)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.20, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Twin brass exhaust pipes at rear puffing lively cartoon steam clouds!
      const puff = (this.time * 4.5 + u.id * 0.7) % 1;
      ctx.fillStyle = `rgba(226, 232, 240, ${(1 - puff) * 0.65})`;
      ctx.beginPath();
      ctx.arc(-r * 0.46, -r * (0.98 + puff * 0.55), r * (0.14 + puff * 0.16), 0, Math.PI * 2);
      ctx.arc(r * 0.46, -r * (0.98 + ((puff + 0.5) % 1) * 0.55), r * (0.14 + ((puff + 0.5) % 1) * 0.16), 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = lv >= 3 ? '#f59e0b' : '#94a3b8';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-r * 0.56, -r * 1.04, r * 0.22, r * 0.28, 3);
      ctx.roundRect(r * 0.34, -r * 1.04, r * 0.22, r * 0.28, 3);
      ctx.fill();
      ctx.stroke();

      // 4 rugged iron mine-cart wheels with animated rolling bounce
      ctx.fillStyle = lv >= 4 ? '#f59e0b' : '#334155';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.7;
      const wx = r * 0.93;
      const wy = r * 0.50;
      const wheelJitter = Math.sin(animPhase * 4.2) * 1.2;
      ctx.beginPath();
      ctx.roundRect(-wx - 3.6, -wy - 4.8 + wheelJitter, 7.2, 10.5, 2.5);
      ctx.roundRect(wx - 3.6, -wy - 4.8 - wheelJitter, 7.2, 10.5, 2.5);
      ctx.roundRect(-wx - 3.6, wy - 5.5 - wheelJitter, 7.2, 10.5, 2.5);
      ctx.roundRect(wx - 3.6, wy - 5.5 + wheelJitter, 7.2, 10.5, 2.5);
      ctx.fill();
      ctx.stroke();

      // Spiked front battering ram bumper!
      ctx.fillStyle = lv >= 3 ? '#fbbf24' : '#cbd5e1';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(-r * 0.68, r * 0.80);
      ctx.lineTo(-r * 0.45, r * 1.18);
      ctx.lineTo(-r * 0.22, r * 0.86);
      ctx.lineTo(0, r * 1.24);
      ctx.lineTo(r * 0.22, r * 0.86);
      ctx.lineTo(r * 0.45, r * 1.18);
      ctx.lineTo(r * 0.68, r * 0.80);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Heavy timber & riveted bronze armored car chassis
      const hullG = ctx.createLinearGradient(-r, 0, r, 0);
      hullG.addColorStop(0, hit ? '#ffffff' : lv >= 5 ? '#b45309' : '#78350f');
      hullG.addColorStop(0.5, hit ? '#ffffff' : lv >= 5 ? '#f59e0b' : '#b45309');
      hullG.addColorStop(1, hit ? '#ffffff' : lv >= 5 ? '#b45309' : '#78350f');
      ctx.fillStyle = hullG;
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-r * 0.90, -r * 0.86, r * 1.80, r * 1.72, r * 0.34);
      ctx.fill();
      ctx.stroke();

      // Brass inner armor bed + corner rivets
      ctx.fillStyle = '#3b1506';
      ctx.strokeStyle = lv >= 4 ? '#c084fc' : '#f59e0b';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.roundRect(-r * 0.72, -r * 0.68, r * 1.44, r * 1.36, r * 0.22);
      ctx.fill();
      ctx.stroke();

      // Sparkling faceted treasure crystals heaped in rear bed!
      ctx.fillStyle = lv >= 4 ? '#d946ef' : '#38bdf8';
      ctx.strokeStyle = lv >= 4 ? '#4a044e' : '#0c4a6e';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.44, -r * 0.58);
      ctx.lineTo(-r * 0.14, -r * 0.18);
      ctx.lineTo(-r * 0.50, -r * 0.16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(r * 0.08, -r * 0.66);
      ctx.lineTo(r * 0.48, -r * 0.22);
      ctx.lineTo(r * 0.08, r * 0.02);
      ctx.lineTo(-r * 0.28, -r * 0.24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Authentic Slate-Blue Wishe Driver gripping the dashboard!
      // Little slate paws gripping the front rail
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(-r * 0.34, r * 0.64, r * 0.13, 0, Math.PI * 2);
      ctx.arc(r * 0.34, r * 0.64, r * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Round peach Wishe ears
      ctx.fillStyle = '#f8cfa6';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(-r * 0.46, r * 0.26, r * 0.15, 0, Math.PI * 2);
      ctx.arc(r * 0.46, r * 0.26, r * 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Slate-blue fuzzy Wishe driver head + peach face
      ctx.fillStyle = hit ? '#ffffff' : '#475569';
      ctx.beginPath();
      ctx.arc(0, r * 0.26, r * 0.44, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = hit ? '#ffffff' : '#fde6c4';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.36, r * 0.33, r * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();

      // Brass/Gold Miner Helmet dome on top half
      ctx.fillStyle = lv >= 2 ? '#facc15' : '#64748b';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, r * 0.16, r * 0.45, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing golden miner headlamp beam at Lv.2+!
      if (lv >= 2) {
        ctx.fillStyle = 'rgba(254, 240, 138, 0.34)';
        ctx.beginPath();
        ctx.moveTo(-r * 0.12, r * 0.14);
        ctx.lineTo(-r * 0.50, r * 0.96);
        ctx.lineTo(r * 0.50, r * 0.96);
        ctx.lineTo(r * 0.12, r * 0.14);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fef9c3';
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, r * 0.15, r * 0.13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Rosy cheeks + determined eyes + angry Wishe V-brows
      ctx.fillStyle = 'rgba(251, 113, 133, 0.52)';
      ctx.beginPath();
      ctx.arc(-r * 0.24, r * 0.44, r * 0.08, 0, Math.PI * 2);
      ctx.arc(r * 0.24, r * 0.44, r * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-r * 0.15, r * 0.38, r * 0.085, 0, Math.PI * 2);
      ctx.arc(r * 0.15, r * 0.38, r * 0.085, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-r * 0.17, r * 0.35, r * 0.032, 0, Math.PI * 2);
      ctx.arc(r * 0.13, r * 0.35, r * 0.032, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (u.type === 'rider') {
      // 3. WISHE COPTER — Steampunk Wishe Gyro-Copter Flying Vehicle (-2 ❤️!)
      ctx.save();
      ctx.rotate(angle - Math.PI / 2);
      const rotorSpin = this.time * 18 + (u.id || 1) * 1.7;
      const flameLen = r * (0.48 + Math.sin(this.time * 34 + (u.id || 1)) * 0.16);
      const scarfWave = Math.sin(this.time * 16 + (u.id || 1)) * r * 0.22;

      // Lv.5 Golden Sky-Ace Halo!
      if (lv >= 5) {
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.92)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.24, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Animated Cyan-Gold Rear Thruster Jet Flame!
      ctx.fillStyle = lv >= 4 ? '#facc15' : '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(-r * 0.22, -r * 0.88);
      ctx.lineTo(0, -r * 0.92 - flameLen);
      ctx.lineTo(r * 0.22, -r * 0.88);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-r * 0.10, -r * 0.88);
      ctx.lineTo(0, -r * 0.90 - flameLen * 0.58);
      ctx.lineTo(r * 0.10, -r * 0.88);
      ctx.closePath();
      ctx.fill();

      // Tail boom & twin steampunk stabilizer fins
      ctx.fillStyle = lv >= 4 ? '#7c3aed' : '#0284c7';
      ctx.strokeStyle = '#082f49';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(-r * 0.52, -r * 0.94);
      ctx.lineTo(r * 0.52, -r * 0.94);
      ctx.lineTo(r * 0.36, -r * 0.68);
      ctx.lineTo(-r * 0.36, -r * 0.68);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Swept Brass-Trimmed Glider Wings with glowing wingtip beacons!
      const wingG = ctx.createLinearGradient(-r * 1.3, 0, r * 1.3, 0);
      wingG.addColorStop(0, hit ? '#ffffff' : lv >= 5 ? '#facc15' : lv >= 4 ? '#8b5cf6' : '#0ea5e9');
      wingG.addColorStop(0.5, hit ? '#ffffff' : lv >= 5 ? '#f59e0b' : '#0369a1');
      wingG.addColorStop(1, hit ? '#ffffff' : lv >= 5 ? '#facc15' : lv >= 4 ? '#8b5cf6' : '#0ea5e9');
      ctx.fillStyle = wingG;
      ctx.strokeStyle = '#082f49';
      ctx.lineWidth = 2.0;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, r * 0.30);
      ctx.lineTo(-r * 1.36, -r * 0.04);
      ctx.lineTo(-r * 1.24, -r * 0.34);
      ctx.lineTo(-r * 0.48, -r * 0.16);
      ctx.closePath();
      ctx.moveTo(r * 0.55, r * 0.30);
      ctx.lineTo(r * 1.36, -r * 0.04);
      ctx.lineTo(r * 1.24, -r * 0.34);
      ctx.lineTo(r * 0.48, -r * 0.16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing wingtip lights (extra fiery at Lv.3+!)
      ctx.fillStyle = lv >= 3 ? '#fde047' : '#67e8f9';
      ctx.strokeStyle = '#082f49';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(-r * 1.28, -r * 0.14, r * 0.14, 0, Math.PI * 2);
      ctx.arc(r * 1.28, -r * 0.14, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Sleek Riveted Brass-and-Teal Flying Pod Fuselage
      const podG = ctx.createRadialGradient(-r * 0.18, r * 0.20, 2, 0, 0, r * 1.05);
      podG.addColorStop(0, hit ? '#ffffff' : lv >= 4 ? '#7c3aed' : '#38bdf8');
      podG.addColorStop(0.55, hit ? '#ffffff' : lv >= 4 ? '#4c1d95' : '#0e7490');
      podG.addColorStop(1, hit ? '#ffffff' : '#082f49');
      ctx.fillStyle = podG;
      ctx.strokeStyle = lv >= 5 ? '#fde047' : '#082f49';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, r * 0.04, r * 0.72, r * 0.96, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Brass nose bumper & cockpit rim
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, r * 0.18, r * 0.50, r * 0.52, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.18, r * 0.45, r * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();

      // Fluttering Red/Gold Ace Pilot Scarf trailing behind cockpit!
      ctx.fillStyle = lv >= 4 ? '#fde047' : '#ef4444';
      ctx.strokeStyle = '#450a0a';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-r * 0.18, -r * 0.14);
      ctx.quadraticCurveTo(-r * 0.32 + scarfWave, -r * 0.56, -r * 0.12 + scarfWave * 1.2, -r * 0.86);
      ctx.lineTo(r * 0.08 + scarfWave, -r * 0.76);
      ctx.lineTo(r * 0.04, -r * 0.16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Adorable Wishe Ace Pilot inside cockpit!
      ctx.fillStyle = '#f8cfa6';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(-r * 0.36, r * 0.22, r * 0.13, 0, Math.PI * 2);
      ctx.arc(r * 0.36, r * 0.22, r * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = hit ? '#ffffff' : '#475569';
      ctx.beginPath();
      ctx.arc(0, r * 0.20, r * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = hit ? '#ffffff' : '#fde6c4';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.30, r * 0.27, r * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();

      // Big Shiny Brass Aviator Goggles on Pilot!
      ctx.fillStyle = lv >= 4 ? '#fef08a' : '#67e8f9';
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(-r * 0.16, r * 0.24, r * 0.15, 0, Math.PI * 2);
      ctx.arc(r * 0.16, r * 0.24, r * 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.beginPath();
      ctx.arc(-r * 0.20, r * 0.20, r * 0.048, 0, Math.PI * 2);
      ctx.arc(r * 0.12, r * 0.20, r * 0.048, 0, Math.PI * 2);
      ctx.fill();

      // Spinning Overhead Rotor Motion-Blur Disc + Whirling Brass Blades!
      ctx.save();
      ctx.translate(0, -r * 0.06);
      ctx.fillStyle = 'rgba(224, 242, 254, 0.22)';
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.06, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.rotate(rotorSpin);
      const bladeCount = lv >= 3 ? 4 : 2;
      ctx.fillStyle = lv >= 3 ? 'rgba(253, 224, 71, 0.90)' : 'rgba(226, 232, 240, 0.88)';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      for (let b = 0; b < bladeCount; b++) {
        ctx.rotate((Math.PI * 2) / bladeCount);
        ctx.beginPath();
        ctx.roundRect(-r * 0.10, -r * 1.04, r * 0.20, r * 0.96, r * 0.09);
        ctx.fill();
        ctx.stroke();
      }
      // Brass center rotor cap
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.restore();
    } else if (u.type === 'drake') {
      // 4. UNLOCKABLE WISHE JET — Slow-Immune Volcanic Rocket Flyer (-2 ❤️!)
      ctx.save();
      ctx.rotate(angle - Math.PI / 2);
      const jetFlicker = r * (0.58 + Math.sin(this.time * 38 + (u.id || 1)) * 0.22);

      // Fiery slow-immunity heat shimmer ring (evolves per level!)
      ctx.strokeStyle = lv >= 4 ? 'rgba(216, 180, 254, 0.92)' : lv >= 2 ? 'rgba(253, 224, 71, 0.92)' : 'rgba(251, 146, 60, 0.72)';
      ctx.lineWidth = lv >= 4 ? 2.6 : lv >= 2 ? 2.2 : 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, r * (lv >= 5 ? 1.22 : 1.14), 0, Math.PI * 2);
      ctx.stroke();

      // Twin roaring afterburner flame cones!
      const flameOuter = lv >= 4 ? '#c084fc' : '#f97316';
      const flameInner = lv >= 4 ? '#ffffff' : '#fef08a';
      for (const side of [-1, 1]) {
        const fx = side * r * 0.34;
        ctx.fillStyle = flameOuter;
        ctx.beginPath();
        ctx.moveTo(fx - r * 0.20, -r * 0.80);
        ctx.lineTo(fx, -r * 0.84 - jetFlicker);
        ctx.lineTo(fx + r * 0.20, -r * 0.80);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = flameInner;
        ctx.beginPath();
        ctx.moveTo(fx - r * 0.10, -r * 0.80);
        ctx.lineTo(fx, -r * 0.82 - jetFlicker * 0.58);
        ctx.lineTo(fx + r * 0.10, -r * 0.80);
        ctx.closePath();
        ctx.fill();
      }

      // Swept crimson-and-brass delta rocket wings!
      ctx.fillStyle = lv >= 5 ? '#fde047' : lv >= 3 ? '#f59e0b' : '#ea580c';
      ctx.strokeStyle = '#431407';
      ctx.lineWidth = 2.0;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.36, r * 0.52);
      ctx.lineTo(-r * 1.34, -r * 0.44);
      ctx.lineTo(-r * 1.12, -r * 0.76);
      ctx.lineTo(-r * 0.34, -r * 0.54);
      ctx.closePath();
      ctx.moveTo(r * 0.36, r * 0.52);
      ctx.lineTo(r * 1.34, -r * 0.44);
      ctx.lineTo(r * 1.12, -r * 0.76);
      ctx.lineTo(r * 0.34, -r * 0.54);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Twin brass rocket pods on flanks
      ctx.fillStyle = '#78350f';
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-r * 0.54, -r * 0.86, r * 0.32, r * 0.68, r * 0.10);
      ctx.roundRect(r * 0.22, -r * 0.86, r * 0.32, r * 0.68, r * 0.10);
      ctx.fill();
      ctx.stroke();

      // Pointed Crimson-Gold Rocket Fuselage
      const dg = ctx.createRadialGradient(-r * 0.14, r * 0.22, 2, 0, 0, r * 1.1);
      dg.addColorStop(0, hit ? '#ffffff' : lv >= 5 ? '#fef08a' : lv >= 4 ? '#c084fc' : '#fb923c');
      dg.addColorStop(0.55, hit ? '#ffffff' : lv >= 5 ? '#dc2626' : lv >= 4 ? '#9333ea' : '#dc2626');
      dg.addColorStop(1, hit ? '#ffffff' : '#7f1d1d');
      ctx.fillStyle = dg;
      ctx.strokeStyle = '#431407';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(0, r * 1.12);
      ctx.quadraticCurveTo(r * 0.72, r * 0.48, r * 0.58, -r * 0.72);
      ctx.lineTo(-r * 0.58, -r * 0.72);
      ctx.quadraticCurveTo(-r * 0.72, r * 0.48, 0, r * 1.12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Gilded Rocket Nosecone stripe
      ctx.fillStyle = lv >= 3 ? '#fef08a' : '#facc15';
      ctx.beginPath();
      ctx.moveTo(0, r * 1.10);
      ctx.lineTo(r * 0.24, r * 0.66);
      ctx.lineTo(-r * 0.24, r * 0.66);
      ctx.closePath();
      ctx.fill();

      // Fearless Wishe Rocket Pilot in open cockpit with Flame Helmet & Amber Visor!
      ctx.fillStyle = '#f8cfa6';
      ctx.strokeStyle = '#431407';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(-r * 0.38, r * 0.04, r * 0.13, 0, Math.PI * 2);
      ctx.arc(r * 0.38, r * 0.04, r * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Flame-crested brass helmet
      ctx.fillStyle = hit ? '#ffffff' : '#f59e0b';
      ctx.beginPath();
      ctx.arc(0, r * 0.02, r * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glowing amber jet visor + cheeky grin peeking below
      ctx.fillStyle = '#fde6c4';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.22, r * 0.24, r * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = lv >= 4 ? '#e9d5ff' : '#fef08a';
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-r * 0.29, r * 0.02, r * 0.58, r * 0.21, r * 0.10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.fillRect(-r * 0.20, r * 0.06, r * 0.22, r * 0.06);
      ctx.restore();
    } else if (u.type === 'boss') {
      // 5. KING WISHE — Colossal Crowned Wishe Chieftain Boss (-3 ❤️, ref_02.webp!)
      const pulse = 1 + Math.sin(this.time * 7) * 0.05;
      const stomp = Math.sin(animPhase * 1.8) * r * 0.16;
      const tailSwish = Math.sin(this.time * 5.2) * r * 0.22;
      ctx.scale(pulse, pulse);

      // Pulsing royal boss ring (violet-gold shockwave at Lv.4, blazing gold sunburst at Lv.5!)
      ctx.fillStyle = lv >= 4 ? 'rgba(168, 85, 247, 0.34)' : 'rgba(239, 68, 68, 0.34)';
      ctx.strokeStyle = lv >= 5 ? '#fef08a' : lv === 4 ? '#c084fc' : lv === 3 ? '#fb923c' : '#fde047';
      ctx.lineWidth = lv >= 4 ? 3.2 : 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Blazing royal flame mane behind King Wishe at Lv.2+!
      if (lv >= 2) {
        ctx.fillStyle = lv >= 5 ? '#fde047' : lv === 4 ? '#a855f7' : '#f97316';
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI * 2) / 8 + this.time * 2.2;
          const fr = r * (0.98 + Math.sin(this.time * 12 + k) * 0.12);
          ctx.beginPath();
          ctx.arc(Math.cos(a) * fr * 0.72, Math.sin(a) * fr * 0.72, r * (lv >= 3 ? 0.28 : 0.24), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Long curling chestnut-brown King Wishe tail swishing behind!
      ctx.strokeStyle = '#1c0a0a';
      ctx.lineWidth = r * 0.28;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(r * 0.56, r * 0.44);
      ctx.quadraticCurveTo(r * 1.24, r * 0.48 + tailSwish, r * 1.18, -r * 0.08 + tailSwish);
      ctx.stroke();
      ctx.strokeStyle = '#8b5a2b';
      ctx.lineWidth = r * 0.16;
      ctx.stroke();

      // Stomping armored King Wishe boots
      ctx.fillStyle = '#451a03';
      ctx.strokeStyle = '#1c0a0a';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.ellipse(-r * 0.42, r * 0.84 + stomp, r * 0.28, r * 0.18, 0, 0, Math.PI * 2);
      ctx.ellipse(r * 0.42, r * 0.84 - stomp, r * 0.28, r * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Royal Crimson-Gold Spiked Shoulder Pauldrons!
      ctx.fillStyle = '#991b1b';
      ctx.strokeStyle = '#1c0a0a';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.arc(-r * 0.84, r * 0.12, r * 0.36, 0, Math.PI * 2);
      ctx.arc(r * 0.84, r * 0.12, r * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(-r * 1.00, -r * 0.02);
      ctx.lineTo(-r * 1.34, -r * 0.20);
      ctx.lineTo(-r * 0.94, r * 0.22);
      ctx.closePath();
      ctx.moveTo(r * 1.00, -r * 0.02);
      ctx.lineTo(r * 1.34, -r * 0.20);
      ctx.lineTo(r * 0.94, r * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Broad Chestnut-Brown Furred King Wishe Torso + Crimson Royal Tunic!
      const torsoG = ctx.createLinearGradient(0, -r * 0.2, 0, r * 0.9);
      torsoG.addColorStop(0, hit ? '#ffffff' : '#9a5b2c');
      torsoG.addColorStop(0.55, hit ? '#ffffff' : '#7c431b');
      torsoG.addColorStop(1, hit ? '#ffffff' : '#4a230b');
      ctx.fillStyle = torsoG;
      ctx.strokeStyle = '#1c0a0a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-r * 0.78, -r * 0.12, r * 1.56, r * 0.98, r * 0.40);
      ctx.fill();
      ctx.stroke();

      // Royal crimson chest plate + golden belt buckle
      ctx.fillStyle = hit ? '#ffffff' : '#b91c1c';
      ctx.strokeStyle = '#450a0a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-r * 0.56, r * 0.06, r * 1.12, r * 0.66, r * 0.24);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-r * 0.56, r * 0.54, r * 1.12, r * 0.14);
      ctx.strokeRect(-r * 0.56, r * 0.54, r * 1.12, r * 0.14);

      // Iconic Wishe Chieftain Fang/Tooth Necklace (from ref_02.webp!)
      ctx.fillStyle = '#fef9c3';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.1;
      for (const tx of [-0.32, -0.11, 0.11, 0.32]) {
        ctx.beginPath();
        ctx.moveTo(r * (tx - 0.07), r * 0.08);
        ctx.lineTo(r * tx, r * 0.29);
        ctx.lineTo(r * (tx + 0.07), r * 0.08);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Glowing Golden Crystal Royal Scepter gripped in left side!
      ctx.save();
      ctx.translate(-r * 0.98, r * 0.18 + stomp * 0.5);
      ctx.rotate(-0.18);
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.62);
      ctx.lineTo(0, -r * 0.68);
      ctx.stroke();
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.02);
      ctx.lineTo(r * 0.22, -r * 0.72);
      ctx.lineTo(0, -r * 0.48);
      ctx.lineTo(-r * 0.22, -r * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Big Round Peach King Wishe Ears!
      ctx.fillStyle = hit ? '#ffffff' : '#f8cfa6';
      ctx.strokeStyle = '#1c0a0a';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.arc(-r * 0.68, -r * 0.28, r * 0.22, 0, Math.PI * 2);
      ctx.arc(r * 0.68, -r * 0.28, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Broad Brown-Furred King Wishe Head
      const headG = ctx.createRadialGradient(-r * 0.16, -r * 0.48, 2, 0, -r * 0.26, r * 0.76);
      headG.addColorStop(0, hit ? '#ffffff' : '#b46932');
      headG.addColorStop(0.6, hit ? '#ffffff' : '#8b4e22');
      headG.addColorStop(1, hit ? '#ffffff' : '#4a230b');
      ctx.fillStyle = headG;
      ctx.strokeStyle = '#1c0a0a';
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.26, r * 0.66, r * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Broad Peach Wishe Face Mask
      ctx.fillStyle = hit ? '#ffffff' : '#fde6c4';
      ctx.beginPath();
      ctx.arc(-r * 0.20, -r * 0.26, r * 0.29, 0, Math.PI * 2);
      ctx.arc(r * 0.20, -r * 0.26, r * 0.29, 0, Math.PI * 2);
      ctx.ellipse(0, -r * 0.08, r * 0.48, r * 0.30, 0, 0, Math.PI * 2);
      ctx.fill();

      // Fierce Roaring Fang Jaw
      ctx.fillStyle = '#450a0a';
      ctx.beginPath();
      ctx.roundRect(-r * 0.32, -r * 0.04, r * 0.64, r * 0.18, 4);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-r * 0.24, r * 0.14);
      ctx.lineTo(-r * 0.18, -r * 0.04);
      ctx.lineTo(-r * 0.11, r * 0.14);
      ctx.moveTo(r * 0.24, r * 0.14);
      ctx.lineTo(r * 0.18, -r * 0.04);
      ctx.lineTo(r * 0.11, r * 0.14);
      ctx.fill();

      // Fierce Glowing Golden Boss Eyes + Heavy Angry V-Brow!
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#450a0a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(-r * 0.24, -r * 0.24, r * 0.16, 0, Math.PI * 2);
      ctx.arc(r * 0.24, -r * 0.24, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.arc(-r * 0.22, -r * 0.23, r * 0.068, 0, Math.PI * 2);
      ctx.arc(r * 0.22, -r * 0.23, r * 0.068, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1c0a0a';
      ctx.lineWidth = 2.7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.46, -r * 0.42);
      ctx.lineTo(-r * 0.06, -r * 0.29);
      ctx.moveTo(r * 0.46, -r * 0.42);
      ctx.lineTo(r * 0.06, -r * 0.29);
      ctx.stroke();

      // Gleaming Royal Golden Boss Crown with Ruby & Emerald Jewels!
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.9;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.56, -r * 0.66);
      ctx.lineTo(-r * 0.68, -r * 1.28);
      ctx.lineTo(-r * 0.22, -r * 0.94);
      ctx.lineTo(0, -r * 1.40);
      ctx.lineTo(r * 0.22, -r * 0.94);
      ctx.lineTo(r * 0.68, -r * 1.28);
      ctx.lineTo(r * 0.56, -r * 0.66);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, -r * 0.88, r * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(-r * 0.32, -r * 0.82, r * 0.08, 0, Math.PI * 2);
      ctx.arc(r * 0.32, -r * 0.82, r * 0.08, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _drawProjectile(ctx, p, ox, oy, ts) {
    const px = ox + p.x * ts;
    const py = oy + p.y * ts;
    const dx = p.targetX - p.x;
    const dy = p.targetY - p.y;
    const len = Math.hypot(dx, dy) || 1;
    const ang = Math.atan2(dy, dx);
    const tx = px - (dx / len) * ts * 0.42;
    const ty = py - (dy / len) * ts * 0.42;

    ctx.save();
    if (p.towerType === 'coral') {
      // Tapered glowing golden star-comet tail + bold outlined golden orb!
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(ang);
      const tailLen = Math.max(16, ts * 0.56);
      const tg = ctx.createLinearGradient(0, 0, -tailLen, 0);
      tg.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
      tg.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.moveTo(0, -ts * 0.11);
      ctx.lineTo(-tailLen, 0);
      ctx.lineTo(0, ts * 0.11);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      const pr = Math.max(4.4, ts * 0.15);
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      this._drawSparkle4(ctx, px, py, pr * 0.92, '#ffffff');
    } else if (p.towerType === 'storm') {
      ctx.strokeStyle = 'rgba(165, 180, 252, 0.72)';
      ctx.lineWidth = Math.max(4.6, ts * 0.17);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(px, py);
      ctx.stroke();

      const pr = Math.max(5.5, ts * 0.185);
      ctx.fillStyle = '#a5b4fc';
      ctx.strokeStyle = '#1e1b4b';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(px, py, pr * 0.48, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.towerType === 'rex') {
      // Tapered blazing volcanic fireball comet!
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(ang);
      const tailLen = Math.max(22, ts * 0.72);
      const tg = ctx.createLinearGradient(0, 0, -tailLen, 0);
      tg.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
      tg.addColorStop(0.4, 'rgba(249, 115, 22, 0.78)');
      tg.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.moveTo(0, -ts * 0.17);
      ctx.lineTo(-tailLen, 0);
      ctx.lineTo(0, ts * 0.17);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      const rad = Math.max(6.5, ts * 0.22);
      const grad = ctx.createRadialGradient(px, py, 1, px, py, rad * 1.48);
      grad.addColorStop(0, '#fef9c3');
      grad.addColorStop(0.52, '#f97316');
      grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, rad * 1.48, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fb923c';
      ctx.strokeStyle = '#431407';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.arc(px, py, rad * 0.78, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(px, py, rad * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawEffect(ctx, e, ox, oy, ts) {
    const t = Math.min(1, e.age / e.duration);
    const inv = 1 - t;
    const cx = ox + e.x * ts;
    const cy = oy + e.y * ts;

    ctx.save();
    if (e.kind === 'chain_lightning' && e.points && e.points.length >= 2) {
      // Outer glowing aqua bolt + bright white-gold electric core jumping across every target!
      const drawArc = (width, color) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        for (let k = 0; k < e.points.length - 1; k++) {
          const p0 = e.points[k];
          const p1 = e.points[k + 1];
          const x0 = ox + p0.x * ts;
          const y0 = oy + p0.y * ts;
          const x1 = ox + p1.x * ts;
          const y1 = oy + p1.y * ts;
          const mx = (x0 + x1) / 2;
          const my = (y0 + y1) / 2;
          const dx = x1 - x0;
          const dy = y1 - y0;
          const len = Math.hypot(dx, dy) || 1;
          const jitter = Math.sin(this.time * 65 + k * 7) * 7.5;
          const jx = mx - (dy / len) * jitter;
          const jy = my + (dx / len) * jitter;
          if (k === 0) ctx.moveTo(x0, y0);
          ctx.lineTo(jx, jy);
          ctx.lineTo(x1, y1);
        }
        ctx.stroke();
      };
      ctx.globalAlpha = Math.min(1, inv * 1.25);
      drawArc(7.2, 'rgba(15, 23, 42, 0.42)');
      drawArc(5.6, 'rgba(45, 212, 191, 0.88)');
      drawArc(2.4, '#ffffff');
      // Impact spark flashes on each chained enemy
      for (let k = 1; k < e.points.length; k++) {
        const px = ox + e.points[k].x * ts;
        const py = oy + e.points[k].y * ts;
        ctx.fillStyle = `rgba(153, 246, 228, ${inv})`;
        ctx.beginPath();
        ctx.arc(px, py, ts * 0.28 * (0.6 + t * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (e.kind === 'storm_splash') {
      const r = e.radius * ts * (0.4 + t * 0.65);
      ctx.fillStyle = `rgba(129, 140, 248, ${0.32 * inv})`;
      ctx.strokeStyle = `rgba(224, 231, 255, ${0.95 * inv})`;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = `rgba(125, 211, 252, ${0.8 * inv})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.68, 0, Math.PI * 2);
      ctx.stroke();
      // Sky-to-ground jagged cyan thunderbolt strike on initial impact!
      if (t < 0.55) {
        const ba = 1 - t / 0.55;
        ctx.save();
        ctx.globalAlpha = ba;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 5.2;
        ctx.beginPath();
        ctx.moveTo(cx - 5, cy - ts * 1.85);
        ctx.lineTo(cx + 7, cy - ts * 1.05);
        ctx.lineTo(cx - 4, cy - ts * 0.48);
        ctx.lineTo(cx, cy);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.1;
        ctx.stroke();
        ctx.restore();
      }
    } else if (e.kind === 'rex_hit' || e.kind === 'boss_spawn') {
      const r = e.radius * ts * (0.35 + t * 0.85);
      ctx.fillStyle = `rgba(249, 115, 22, ${0.44 * inv})`;
      ctx.strokeStyle = `rgba(254, 240, 138, ${0.98 * inv})`;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (e.kind === 'freeze_pulse') {
      const r = e.radius * ts * (0.15 + t * 1.05);
      ctx.strokeStyle = `rgba(186, 230, 253, ${0.95 * inv})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(56, 189, 248, ${0.7 * inv})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
      ctx.stroke();
    } else if (e.kind === 'nuke_wave') {
      const r = e.radius * ts * (0.12 + t * 1.15);
      ctx.fillStyle = `rgba(251, 146, 60, ${0.28 * inv})`;
      ctx.strokeStyle = `rgba(254, 240, 138, ${0.98 * inv})`;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = `rgba(239, 68, 68, ${0.9 * inv})`;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.75, 0, Math.PI * 2);
      ctx.stroke();
    } else if (e.kind === 'overclock_tower') {
      const r = e.radius * ts * (0.35 + t * 0.95);
      ctx.fillStyle = `rgba(192, 132, 252, ${0.34 * inv})`;
      ctx.strokeStyle = `rgba(254, 240, 138, ${0.95 * inv})`;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (e.kind === 'leak') {
      const r = e.radius * ts * (0.3 + t * 1.15);
      ctx.strokeStyle = `rgba(248, 113, 113, ${0.95 * inv})`;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const r = e.radius * ts * (0.35 + t * 0.78);
      ctx.strokeStyle = e.color;
      ctx.globalAlpha = inv * 0.88;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawParticles(ctx, particles, ox, oy, ts) {
    if (!particles || particles.length === 0) return;
    ctx.save();
    for (let i = 0; i < particles.length; i++) {
      const pt = particles[i];
      const inv = 1 - Math.min(1, pt.age / pt.duration);
      const px = ox + pt.x * ts;
      const py = oy + pt.y * ts;
      ctx.globalAlpha = inv;
      ctx.fillStyle = pt.color;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(2, pt.size * ts * inv), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawPopup(ctx, p, ox, oy, ts) {
    const t = Math.min(1, p.age / p.duration);
    const alpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
    // Snappy comic spring pop-in overshoot (0.65 -> 1.22 -> 1.0)
    const popScale = t < 0.16 ? 0.65 + (t / 0.16) * 0.57 : t < 0.30 ? 1.22 - ((t - 0.16) / 0.14) * 0.22 : 1.0;
    const x = ox + p.x * ts;
    const y = oy + p.y * ts - t * (p.isIncome ? 28 : 22);

    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.translate(x, y);
    ctx.scale(popScale, popScale);
    const fontSize = Math.round((p.isIncome ? 15 : 12) * (p.scale || 1));
    ctx.font = `900 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.lineWidth = 3.5;
    ctx.lineJoin = 'round';
    ctx.strokeText(p.text, 0, 0);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, 0, 0);
    ctx.restore();
  }

  _renderMiniMap(board, map, palette, viewingEnemy) {
    const ctx = this.miniCtx;
    const w = this.miniCanvas.width / this.dpr;
    const h = this.miniCanvas.height / this.dpr;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.fillStyle = palette.floorB || '#2a3b4c';
    ctx.fillRect(0, 0, w, h);

    const cw = w / GRID_COLS;
    const ch = h / GRID_ROWS;

    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const t = map.grid[r][c];
        if (t === TILE.ROCK) {
          ctx.fillStyle = palette.cliffFace || '#483a57';
          ctx.fillRect(c * cw, r * ch, cw, ch);
        } else if (t === TILE.CURRENT) {
          ctx.fillStyle = palette.hazardFill || '#0ea5e9';
          ctx.fillRect(c * cw, r * ch, cw, ch);
        } else if (t === TILE.SPAWN) {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.7)';
          ctx.fillRect(c * cw, r * ch, cw, ch);
        } else if (t === TILE.GOAL) {
          ctx.fillStyle = 'rgba(250, 204, 21, 0.8)';
          ctx.fillRect(c * cw, r * ch, cw, ch);
        }
      }
    }

    for (let i = 0; i < board.towers.length; i++) {
      const tw = board.towers[i];
      ctx.fillStyle = TOWERS[tw.type].color;
      ctx.fillRect(tw.col * cw + 0.4, tw.row * ch + 0.4, Math.max(2.5, cw - 0.8), Math.max(2.5, ch - 0.8));
    }

    for (let i = 0; i < board.attackers.length; i++) {
      const u = board.attackers[i];
      ctx.fillStyle = u.isBoss ? '#fde047' : u.type === 'rider' ? '#22d3ee' : u.type === 'brute' ? '#fb923c' : '#f87171';
      ctx.beginPath();
      ctx.arc(u.x * cw, u.y * ch, u.isBoss ? 3.2 : u.type === 'fry' ? 1.8 : 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    if (board.leakFlashTimer > 0) {
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(1, 1, w - 2, h - 2);
    } else {
      ctx.strokeStyle = viewingEnemy ? '#38bdf8' : '#fb923c';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(0.8, 0.8, w - 1.6, h - 1.6);
    }

    ctx.restore();
  }
}
