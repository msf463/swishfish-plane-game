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
} from './constants.js';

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
    bgTop: '#3e334d',
    bgBot: '#21192c',
    floorA: '#e4c799',
    floorB: '#d5b482',
    floorDetail: '#b38d59',
    gridLine: 'rgba(62, 42, 24, 0.13)',
    frameBorder: '#fbbf24',
    cliffTop: '#7b6791',
    cliffHi: '#9e88b5',
    cliffFace: '#483a59',
    cliffDeep: '#332740',
    ink: '#1d1527',
    accent1: '#38bdf8',
    accent2: '#fbbf24',
    prop: 'crystal_moss',
    hazardFill: '#0ea5e9',
    hazardDeep: '#0369a1',
    hazardHi: '#e0f2fe',
    hazardType: 'pool',
    boostColor: '#38bdf8',
    moteColor: 'rgba(254, 240, 138, 0.65)',
    pathColor: 'rgba(48, 30, 14, 0.44)',
  },
  jungle: {
    bgTop: '#166534',
    bgBot: '#0a361d',
    floorA: '#86d46c',
    floorB: '#73c45a',
    floorDetail: '#4ea339',
    gridLine: 'rgba(20, 83, 45, 0.15)',
    frameBorder: '#bef264',
    cliffTop: '#2e8540',
    cliffHi: '#4ade80',
    cliffFace: '#7c4a21',
    cliffDeep: '#4e2c11',
    ink: '#14331a',
    accent1: '#fde047',
    accent2: '#fb923c',
    prop: 'palm_jungle',
    hazardFill: '#06b6d4',
    hazardDeep: '#0e7490',
    hazardHi: '#cffafe',
    hazardType: 'river',
    boostColor: '#a3e635',
    moteColor: 'rgba(254, 240, 138, 0.72)',
    pathColor: 'rgba(20, 62, 24, 0.44)',
  },
  mine: {
    bgTop: '#4a3121',
    bgBot: '#26170e',
    floorA: '#deb47c',
    floorB: '#ce9f65',
    floorDetail: '#9e703c',
    gridLine: 'rgba(72, 40, 16, 0.15)',
    frameBorder: '#fde047',
    cliffTop: '#8c5e40',
    cliffHi: '#b07b58',
    cliffFace: '#543421',
    cliffDeep: '#3a2214',
    ink: '#24140b',
    accent1: '#fde047',
    accent2: '#f59e0b',
    prop: 'gold_mine',
    hazardFill: '#1e4b75',
    hazardDeep: '#0f2c4a',
    hazardHi: '#7dd3fc',
    hazardType: 'pool',
    boostColor: '#fbbf24',
    moteColor: 'rgba(253, 224, 71, 0.65)',
    pathColor: 'rgba(62, 32, 12, 0.46)',
  },
  grotto: {
    bgTop: '#2e1f47',
    bgBot: '#18102b',
    floorA: '#94c48a',
    floorB: '#80b376',
    floorDetail: '#5c8f54',
    gridLine: 'rgba(24, 58, 38, 0.16)',
    frameBorder: '#f472b6',
    cliffTop: '#4d6b56',
    cliffHi: '#6b9475',
    cliffFace: '#2c4234',
    cliffDeep: '#1a2920',
    ink: '#171124',
    accent1: '#f43f5e',
    accent2: '#c084fc',
    prop: 'giant_shroom',
    hazardFill: '#14b8a6',
    hazardDeep: '#0f766e',
    hazardHi: '#99f6e4',
    hazardType: 'swamp',
    boostColor: '#34d399',
    moteColor: 'rgba(244, 114, 182, 0.72)',
    pathColor: 'rgba(24, 48, 32, 0.45)',
  },
  canyon: {
    bgTop: '#9a3412',
    bgBot: '#451a03',
    floorA: '#f5cd95',
    floorB: '#e8b97d',
    floorDetail: '#c78c4e',
    gridLine: 'rgba(124, 45, 18, 0.14)',
    frameBorder: '#fdba74',
    cliffTop: '#df6f3a',
    cliffHi: '#f5925d',
    cliffFace: '#963b1a',
    cliffDeep: '#6b2710',
    ink: '#381508',
    accent1: '#f59e0b',
    accent2: '#65a30d',
    prop: 'canyon_mesa',
    hazardFill: '#0284c7',
    hazardDeep: '#075985',
    hazardHi: '#e0f2fe',
    hazardType: 'river',
    boostColor: '#38bdf8',
    moteColor: 'rgba(254, 215, 170, 0.55)',
    pathColor: 'rgba(92, 34, 12, 0.46)',
  },
  ice_cave: {
    bgTop: '#0e7490',
    bgBot: '#082f49',
    floorA: '#e0f5fe',
    floorB: '#c8eaf9',
    floorDetail: '#87c5e3',
    gridLine: 'rgba(14, 116, 144, 0.16)',
    frameBorder: '#7dd3fc',
    cliffTop: '#56c4e6',
    cliffHi: '#bdf2ff',
    cliffFace: '#227ba3',
    cliffDeep: '#155070',
    ink: '#0c354f',
    accent1: '#ffffff',
    accent2: '#38bdf8',
    prop: 'ice_crystal',
    hazardFill: '#0369a1',
    hazardDeep: '#082f49',
    hazardHi: '#e0f2fe',
    hazardType: 'ice',
    boostColor: '#22d3ee',
    moteColor: 'rgba(255, 255, 255, 0.85)',
    pathColor: 'rgba(12, 74, 110, 0.46)',
  },
  ruins: {
    bgTop: '#5c4b23',
    bgBot: '#2b2310',
    floorA: '#eddcb4',
    floorB: '#dec99b',
    floorDetail: '#b59d6e',
    gridLine: 'rgba(68, 60, 40, 0.16)',
    frameBorder: '#facc15',
    cliffTop: '#a39977',
    cliffHi: '#c9bf9d',
    cliffFace: '#6b634a',
    cliffDeep: '#45402e',
    ink: '#262115',
    accent1: '#facc15',
    accent2: '#22c55e',
    prop: 'temple_ruins',
    hazardFill: '#0d9488',
    hazardDeep: '#115e59',
    hazardHi: '#ccfbf1',
    hazardType: 'pool',
    boostColor: '#facc15',
    moteColor: 'rgba(254, 240, 138, 0.62)',
    pathColor: 'rgba(54, 46, 26, 0.45)',
  },
  moa_grotto: {
    bgTop: '#0e2a47',
    bgBot: '#051224',
    floorA: '#285e7a',
    floorB: '#1f4d66',
    floorDetail: '#14364a',
    gridLine: 'rgba(103, 232, 249, 0.15)',
    frameBorder: '#22d3ee',
    cliffTop: '#314f78',
    cliffHi: '#4a75ab',
    cliffFace: '#162b45',
    cliffDeep: '#0d1b2e',
    ink: '#071324',
    accent1: '#22d3ee',
    accent2: '#f472b6',
    prop: 'coral_reef',
    hazardFill: '#0891b2',
    hazardDeep: '#164e63',
    hazardHi: '#a5f3fc',
    hazardType: 'pool',
    boostColor: '#22d3ee',
    moteColor: 'rgba(103, 232, 249, 0.78)',
    pathColor: 'rgba(165, 243, 252, 0.56)',
  },
  sky_fortress: {
    bgTop: '#0284c7',
    bgBot: '#38bdf8',
    floorA: '#fffdf7',
    floorB: '#eef2f6',
    floorDetail: '#cbd5e1',
    gridLine: 'rgba(14, 116, 144, 0.16)',
    frameBorder: '#fef08a',
    cliffTop: '#f1f5f9',
    cliffHi: '#ffffff',
    cliffFace: '#94a3b8',
    cliffDeep: '#64748b',
    ink: '#1e3a5f',
    accent1: '#facc15',
    accent2: '#38bdf8',
    prop: 'sky_marble',
    hazardFill: '#38bdf8',
    hazardDeep: '#0284c7',
    hazardHi: '#ffffff',
    hazardType: 'sky_cloud',
    boostColor: '#38bdf8',
    moteColor: 'rgba(255, 255, 255, 0.85)',
    pathColor: 'rgba(14, 74, 110, 0.42)',
  },
  caldera: {
    bgTop: '#4a1818',
    bgBot: '#18080b',
    floorA: '#5f464c',
    floorB: '#4f393f',
    floorDetail: '#362428',
    gridLine: 'rgba(253, 224, 71, 0.15)',
    frameBorder: '#facc15',
    cliffTop: '#422f37',
    cliffHi: '#634652',
    cliffFace: '#21161b',
    cliffDeep: '#140c10',
    ink: '#0d070a',
    accent1: '#ef4444',
    accent2: '#fde047',
    prop: 'lava_rock',
    hazardFill: '#dc2626',
    hazardDeep: '#7f1d1d',
    hazardHi: '#fef9c3',
    hazardType: 'lava',
    boostColor: '#fb923c',
    moteColor: 'rgba(254, 240, 138, 0.82)',
    pathColor: 'rgba(254, 240, 138, 0.58)',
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

    // Warm parchment radial backdrop (with golden glow for upgraded units/towers!)
    const grad = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w * 0.56);
    if (level >= 3) {
      grad.addColorStop(0, '#fef9c3');
      grad.addColorStop(1, '#f59e0b');
    } else if (level === 2) {
      grad.addColorStop(0, '#fffdf5');
      grad.addColorStop(1, '#fde68a');
    } else {
      grad.addColorStop(0, '#fffdf5');
      grad.addColorStop(1, '#e6d8be');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(1, 1, w - 2, h - 2, 12);
    ctx.fill();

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
  }

  /**
   * Renders custom hand-inked cartoon artwork onto the Post-Round Victory Loot Cards!
   * Supports: 'lives' (Ruby Heart Potion), 'gold' (Overflowing Treasure Chest), 'tower', and 'attacker'.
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
      // DELUXE OVERFLOWING GOLDEN WAR CHEST (+100 COINS!)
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

    // Chunky cartoon stone outer border frame
    ctx.save();
    ctx.fillStyle = palette.ink;
    ctx.beginPath();
    ctx.roundRect(ox - 5, oy - 5, boardW + 10, boardH + 10, 14);
    ctx.fill();
    ctx.strokeStyle = uiState.viewingEnemy ? '#fb923c' : palette.frameBorder;
    ctx.lineWidth = uiState.viewingEnemy ? 3 : 2.2;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(ox, oy, boardW, boardH, 10);
    ctx.clip();

    // 2. Textured Cartoon Floor, Auto-Tiled Cliffs & Chasms, Portal Gate, Treasure Goal
    this._drawGrid(ctx, map, palette, ox, oy, ts);

    // 3. Animated Path Preview Line(s)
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
      showProjected ? 'rgba(255,255,255,0.22)' : palette.pathColor,
      false
    );

    if (showProjected) {
      this._drawPathLines(ctx, uiState.hoverPreview.previewPaths, ox, oy, ts, '#22c55e', true);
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

    // 13. Leak red border pulse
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
    const grad = ctx.createRadialGradient(
      ox + w / 2,
      oy + h / 2,
      Math.min(w, h) * 0.38,
      ox + w / 2,
      oy + h / 2,
      Math.max(w, h) * 0.72
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(8, 10, 20, 0.24)');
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
      const twinkle = 0.5 + Math.sin(this.time * 4.2 + m.wobble) * 0.5;
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = palette.moteColor;
      ctx.beginPath();
      ctx.arc(mx, py, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _tileAt(grid, c, r) {
    if (r < 0 || r >= GRID_ROWS || c < 0 || c >= GRID_COLS) return -1;
    return grid[r][c];
  }

  _drawGrid(ctx, map, palette, ox, oy, ts) {
    const grid = map.grid;

    // Pass 1: Textured Cartoon Floor, Cave Portal Spawn, Treasure Sanctuary Goal, Hazards
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const x = ox + c * ts;
        const y = oy + r * ts;
        const tile = grid[r][c];

        // Warm textured ground tile with subtle watercolor bevel
        ctx.fillStyle = (r + c) % 2 === 0 ? palette.floorA : palette.floorB;
        ctx.fillRect(x, y, ts, ts);

        if (tile === TILE.EMPTY) {
          ctx.strokeStyle = palette.gridLine;
          ctx.lineWidth = 0.85;
          ctx.strokeRect(x + 0.45, y + 0.45, ts - 0.9, ts - 0.9);

          // Rich organic ground storytelling details (pebbles, stone cracks, grass blades, ice glints)
          const hash = (c * 37 + r * 19) % 13;
          if (hash === 0 || hash === 5) {
            ctx.fillStyle = palette.floorDetail;
            ctx.globalAlpha = 0.36;
            ctx.beginPath();
            ctx.ellipse(x + ts * 0.27, y + ts * 0.31, ts * 0.11, ts * 0.065, 0.3, 0, Math.PI * 2);
            ctx.ellipse(x + ts * 0.69, y + ts * 0.72, ts * 0.085, ts * 0.055, -0.25, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
          } else if (hash === 8) {
            ctx.strokeStyle = palette.floorDetail;
            ctx.globalAlpha = 0.32;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(x + ts * 0.22, y + ts * 0.66);
            ctx.lineTo(x + ts * 0.44, y + ts * 0.56);
            ctx.lineTo(x + ts * 0.62, y + ts * 0.7);
            ctx.stroke();
            ctx.globalAlpha = 1;
          } else if (hash === 11 && (palette.prop === 'moss_shroom' || palette.prop === 'crystal_moss')) {
            // Tiny cute floor grass tuft
            ctx.strokeStyle = '#3f8f4e';
            ctx.globalAlpha = 0.45;
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.moveTo(x + ts * 0.72, y + ts * 0.34);
            ctx.lineTo(x + ts * 0.66, y + ts * 0.22);
            ctx.moveTo(x + ts * 0.72, y + ts * 0.34);
            ctx.lineTo(x + ts * 0.78, y + ts * 0.23);
            ctx.stroke();
            ctx.globalAlpha = 1;
          }

          // Soft 2.5D ambient occlusion shadows cast by cliffs above AND to the left!
          if (this._tileAt(grid, c, r - 1) === TILE.ROCK) {
            const sh = ctx.createLinearGradient(x, y, x, y + ts * 0.28);
            sh.addColorStop(0, 'rgba(10, 8, 18, 0.30)');
            sh.addColorStop(1, 'rgba(10, 8, 18, 0)');
            ctx.fillStyle = sh;
            ctx.fillRect(x, y, ts, ts * 0.28);
          }
          if (this._tileAt(grid, c - 1, r) === TILE.ROCK) {
            const sh = ctx.createLinearGradient(x, y, x + ts * 0.2, y);
            sh.addColorStop(0, 'rgba(10, 8, 18, 0.20)');
            sh.addColorStop(1, 'rgba(10, 8, 18, 0)');
            ctx.fillStyle = sh;
            ctx.fillRect(x, y, ts * 0.2, ts);
          }
        } else if (tile === TILE.SPAWN) {
          // Glowing cartoon cave portal floor
          const sg = ctx.createLinearGradient(x, y, x, y + ts);
          sg.addColorStop(0, 'rgba(14, 165, 233, 0.62)');
          sg.addColorStop(1, 'rgba(56, 189, 248, 0.22)');
          ctx.fillStyle = sg;
          ctx.fillRect(x, y, ts, ts);
          ctx.strokeStyle = 'rgba(224, 242, 254, 0.78)';
          ctx.lineWidth = 1.4;
          ctx.strokeRect(x + 1, y + 1, ts - 2, ts - 2);

          // Animated double bounce chevron
          const bob = Math.sin(this.time * 5.2 + c * 0.7) * 3;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.8;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(x + ts * 0.26, y + ts * 0.28 + bob);
          ctx.lineTo(x + ts * 0.5, y + ts * 0.56 + bob);
          ctx.lineTo(x + ts * 0.74, y + ts * 0.28 + bob);
          ctx.stroke();
        } else if (tile === TILE.GOAL) {
          // Radiant golden Swishfish treasure cove
          const gg = ctx.createRadialGradient(x + ts / 2, y + ts / 2, 2, x + ts / 2, y + ts / 2, ts * 0.7);
          gg.addColorStop(0, 'rgba(254, 240, 138, 0.65)');
          gg.addColorStop(1, 'rgba(234, 179, 8, 0.25)');
          ctx.fillStyle = gg;
          ctx.fillRect(x, y, ts, ts);
          ctx.strokeStyle = 'rgba(254, 240, 138, 0.9)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x + 1, y + 1, ts - 2, ts - 2);
        } else if (tile === TILE.POWER) {
          // ✨ POWER SHRINE (Buildable! +30% DMG & +20% Range!)
          const pulse = 0.78 + Math.sin(this.time * 4.0 + c + r) * 0.22;
          const pg = ctx.createRadialGradient(x + ts / 2, y + ts / 2, 2, x + ts / 2, y + ts / 2, ts * 0.56);
          pg.addColorStop(0, `rgba(254, 240, 138, ${0.72 * pulse})`);
          pg.addColorStop(1, 'rgba(245, 158, 11, 0.16)');
          ctx.fillStyle = pg;
          ctx.fillRect(x, y, ts, ts);
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.roundRect(x + 2, y + 2, ts - 4, ts - 4, 7);
          ctx.stroke();

          // Rotating golden star rune on the shrine floor
          ctx.save();
          ctx.translate(x + ts / 2, y + ts / 2);
          ctx.rotate(this.time * 0.8);
          ctx.fillStyle = '#fef08a';
          ctx.strokeStyle = '#92400e';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const rad = k % 2 === 0 ? ts * 0.27 : ts * 0.12;
            const a = (k * Math.PI) / 4;
            if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
            else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        } else if (tile === TILE.BOOST) {
          // ⚡ SPEED BOOST PAD (+55% enemy movement speed!)
          ctx.fillStyle = 'rgba(14, 165, 233, 0.24)';
          ctx.fillRect(x, y, ts, ts);
          ctx.strokeStyle = palette.boostColor || '#38bdf8';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x + 1.5, y + 1.5, ts - 3, ts - 3);

          const shift = ((this.time * 2.6) % 1) * ts * 0.34;
          ctx.strokeStyle = palette.boostColor || '#7dd3fc';
          ctx.lineWidth = 2.6;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          for (let k = 0; k < 2; k++) {
            const yy = y + ts * 0.24 + ((k * ts * 0.36 + shift) % (ts * 0.56));
            ctx.beginPath();
            ctx.moveTo(x + ts * 0.28, yy);
            ctx.lineTo(x + ts * 0.5, yy + ts * 0.2);
            ctx.lineTo(x + ts * 0.72, yy);
            ctx.stroke();
          }
        } else if (tile === TILE.HEAL) {
          // 💚 HEALING SPRING (+8% HP/sec regen for attackers!)
          const pulse = 0.78 + Math.sin(this.time * 3.8 + c) * 0.22;
          const hg = ctx.createRadialGradient(x + ts / 2, y + ts / 2, 2, x + ts / 2, y + ts / 2, ts * 0.54);
          hg.addColorStop(0, `rgba(74, 222, 128, ${0.65 * pulse})`);
          hg.addColorStop(1, 'rgba(16, 185, 129, 0.16)');
          ctx.fillStyle = hg;
          ctx.fillRect(x, y, ts, ts);
          ctx.strokeStyle = '#4ade80';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.roundRect(x + 2, y + 2, ts - 4, ts - 4, 8);
          ctx.stroke();

          // Pulsing cartoon green healing cross
          const s = ts * (0.21 + Math.sin(this.time * 4 + r) * 0.03);
          const cx = x + ts / 2;
          const cy = y + ts / 2;
          ctx.fillStyle = '#dcfce7';
          ctx.strokeStyle = '#166534';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.roundRect(cx - s * 0.35, cy - s, s * 0.7, s * 2, 2.5);
          ctx.roundRect(cx - s, cy - s * 0.35, s * 2, s * 0.7, 2.5);
          ctx.fill();
          ctx.stroke();
        } else if (tile === TILE.CURRENT) {
          this._drawHazardTile(ctx, grid, x, y, ts, palette, c, r);
        }
      }
    }

    // Pass 2: Auto-Tiled 2.5D Cartoon Cave Walls, Jungle Palms, Giant Shrooms, Coral & Marble
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        if (grid[r][c] === TILE.ROCK) {
          this._drawRockTile(ctx, grid, ox + c * ts, oy + r * ts, ts, palette, c, r);
        }
      }
    }

    // Pass 3: Illustrated Golden Swishfish Treasure Chest & GOAL badge on Goal Line!
    const gx = ox + (GRID_COLS * ts) / 2;
    const gy = oy + (GRID_ROWS - 0.5) * ts;
    this._drawGoalSanctuaryChest(ctx, gx, gy, ts);
  }

  _drawGoalSanctuaryChest(ctx, cx, cy, ts) {
    ctx.save();
    const glowR = ts * (0.9 + Math.sin(this.time * 3.5) * 0.12);
    const aura = ctx.createRadialGradient(cx, cy, 2, cx, cy, glowR);
    aura.addColorStop(0, 'rgba(254, 240, 138, 0.65)');
    aura.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
    ctx.fill();

    const cw = ts * 0.88;
    const ch = ts * 0.58;
    const bx = cx - cw / 2;
    const by = cy - ch / 2 - ts * 0.06;

    ctx.fillStyle = '#92400e';
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx, by, cw, ch, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#facc15';
    ctx.fillRect(bx + 2, by + ch * 0.36, cw - 4, ch * 0.16);
    ctx.fillRect(bx + cw * 0.22, by + 1, cw * 0.12, ch - 2);
    ctx.fillRect(bx + cw * 0.66, by + 1, cw * 0.12, ch - 2);
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(cx - 4.5, by + ch * 0.26, 9, ch * 0.42, 3);
    ctx.fill();
    ctx.stroke();

    const labelFont = Math.max(8, Math.floor(ts * 0.24));
    ctx.font = `900 ${labelFont}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    const label = '★ GOAL ★';
    const gw = ctx.measureText(label).width + 10;
    const py = cy + ch * 0.48;
    ctx.fillStyle = 'rgba(23, 20, 32, 0.88)';
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(cx - gw / 2, py - labelFont * 0.62, gw, labelFont * 1.24, 6);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef08a';
    ctx.fillText(label, cx, py + 0.5);
    ctx.restore();
  }

  _drawRockTile(ctx, grid, x, y, ts, palette, c, r) {
    // Dedicated Palm Tree / Giant Mushroom organic silhouette obstacles on Jungle & Swamp!
    if (palette.prop === 'palm_jungle') {
      const cx = x + ts / 2;
      const cy = y + ts / 2;
      const sway = Math.sin(this.time * 2.2 + c + r) * 1.8;
      // Soft ground shadow
      ctx.fillStyle = 'rgba(10, 42, 18, 0.34)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + ts * 0.28, ts * 0.38, ts * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      // Woody palm trunk
      ctx.fillStyle = '#92400e';
      ctx.strokeStyle = '#291507';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(cx - ts * 0.12, cy - ts * 0.05, ts * 0.24, ts * 0.38, 4);
      ctx.fill();
      ctx.stroke();
      // 5 Lush tropical palm fronds radiating outward!
      ctx.save();
      ctx.translate(cx + sway * 0.4, cy - ts * 0.1);
      for (let k = 0; k < 5; k++) {
        ctx.save();
        ctx.rotate((k * Math.PI * 2) / 5 + sway * 0.03);
        ctx.fillStyle = k % 2 === 0 ? '#22c55e' : '#16a34a';
        ctx.strokeStyle = '#14532d';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(ts * 0.22, 0, ts * 0.26, ts * 0.12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      // Two cute coconuts in center
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.arc(-2.5, 2, 3.2, 0, Math.PI * 2);
      ctx.arc(3, 1, 3.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    const up = this._tileAt(grid, c, r - 1) === TILE.ROCK;
    const down = this._tileAt(grid, c, r + 1) === TILE.ROCK;
    const left = this._tileAt(grid, c - 1, r) === TILE.ROCK;
    const right = this._tileAt(grid, c + 1, r) === TILE.ROCK;

    const padL = left ? 0 : 1.5;
    const padR = right ? 0 : 1.5;
    const padT = up ? 0 : 1.5;
    const padB = down ? 0 : 1.5;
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
    const capGrad = ctx.createLinearGradient(rx, ry, rx, ry + rh);
    capGrad.addColorStop(0, palette.cliffHi);
    capGrad.addColorStop(0.28, palette.cliffTop);
    capGrad.addColorStop(1, palette.cliffTop);
    ctx.fillStyle = capGrad;
    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, radii);
    ctx.fill();

    ctx.save();
    ctx.clip();

    if (!up) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.20)';
      ctx.fillRect(rx, ry, rw, ts * 0.14);
    }

    if (!down) {
      const faceH = ts * 0.34;
      const fGrad = ctx.createLinearGradient(rx, ry + rh - faceH, rx, ry + rh);
      fGrad.addColorStop(0, palette.cliffFace);
      fGrad.addColorStop(1, palette.cliffDeep);
      ctx.fillStyle = fGrad;
      ctx.fillRect(rx, ry + rh - faceH, rw, faceH);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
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
        ctx.moveTo(rx + rw * 0.18, ry + rh - faceH);
        ctx.lineTo(rx + rw * 0.25, ry + rh - faceH + 7);
        ctx.lineTo(rx + rw * 0.32, ry + rh - faceH);
        ctx.moveTo(rx + rw * 0.62, ry + rh - faceH);
        ctx.lineTo(rx + rw * 0.68, ry + rh - faceH + 6);
        ctx.lineTo(rx + rw * 0.74, ry + rh - faceH);
        ctx.fill();
      } else if (palette.prop === 'giant_shroom' || palette.prop === 'crystal_moss') {
        if ((c + r) % 2 === 0) {
          ctx.fillStyle = '#4ade80';
          ctx.beginPath();
          ctx.arc(rx + rw * 0.28, ry + rh - faceH + 1, 4, 0, Math.PI);
          ctx.arc(rx + rw * 0.44, ry + rh - faceH + 1, 5, 0, Math.PI);
          ctx.arc(rx + rw * 0.6, ry + rh - faceH + 1, 3.5, 0, Math.PI);
          ctx.fill();
        }
      }
    }

    if (!right) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
      ctx.fillRect(rx + rw - ts * 0.12, ry, ts * 0.12, rh);
    }

    this._drawRockProp(ctx, x, y, ts, palette, c, r, down);
    ctx.restore();

    ctx.strokeStyle = palette.ink;
    ctx.lineWidth = 2.3;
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

  _drawRockProp(ctx, x, y, ts, palette, c, r, hasDown) {
    const hash = (c * 29 + r * 43) % 9;
    const cx = x + ts * 0.5;
    const cy = y + ts * (hasDown ? 0.5 : 0.34);

    if (palette.prop === 'crystal_moss' || palette.prop === 'coral_reef') {
      if (hash === 1 || hash === 5 || hash === 7) {
        const col = hash === 5 ? palette.accent2 : palette.accent1;
        const glow = 0.78 + Math.sin(this.time * 3.8 + c + r) * 0.22;
        ctx.save();
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.25 * glow;
        ctx.beginPath();
        ctx.arc(cx + ts * 0.04, cy, ts * 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        if (palette.prop === 'coral_reef') {
          // Branching neon sea-coral!
          ctx.strokeStyle = col;
          ctx.lineWidth = 3.2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(cx, cy + ts * 0.18);
          ctx.lineTo(cx, cy - ts * 0.16);
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx - ts * 0.18, cy - ts * 0.14);
          ctx.moveTo(cx, cy - ts * 0.04);
          ctx.lineTo(cx + ts * 0.18, cy - ts * 0.16);
          ctx.stroke();
        } else {
          ctx.fillStyle = col;
          ctx.strokeStyle = palette.ink;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(cx - ts * 0.17, cy + ts * 0.14);
          ctx.lineTo(cx - ts * 0.04, cy - ts * 0.25);
          ctx.lineTo(cx + ts * 0.11, cy + ts * 0.14);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(cx + ts * 0.05, cy + ts * 0.15);
          ctx.lineTo(cx + ts * 0.19, cy - ts * 0.14);
          ctx.lineTo(cx + ts * 0.28, cy + ts * 0.15);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(cx - ts * 0.04, cy - ts * 0.12, ts * 0.045, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (hash === 2 || hash === 6) {
        ctx.fillStyle = palette.prop === 'coral_reef' ? '#0891b2' : '#4ade80';
        ctx.beginPath();
        ctx.arc(cx - ts * 0.12, cy, ts * 0.12, 0, Math.PI * 2);
        ctx.arc(cx + ts * 0.05, cy - ts * 0.04, ts * 0.14, 0, Math.PI * 2);
        ctx.arc(cx + ts * 0.18, cy + ts * 0.03, ts * 0.1, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (palette.prop === 'gold_mine') {
      if (hash === 1 || hash === 4 || hash === 7) {
        ctx.fillStyle = 'rgba(253, 224, 71, 0.25)';
        ctx.beginPath();
        ctx.arc(cx, cy, ts * 0.26, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx, cy - ts * 0.22);
        ctx.lineTo(cx + ts * 0.18, cy);
        ctx.lineTo(cx, cy + ts * 0.17);
        ctx.lineTo(cx - ts * 0.18, cy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (palette.prop === 'giant_shroom') {
      // Big vibrant red & purple spotted cartoon toadstools!
      if (hash === 1 || hash === 3 || hash === 5 || hash === 8) {
        const capCol = hash % 2 === 0 ? '#a855f7' : '#f43f5e';
        ctx.fillStyle = '#fef3c7';
        ctx.strokeStyle = palette.ink;
        ctx.lineWidth = 1.2;
        ctx.fillRect(cx - ts * 0.08, cy - ts * 0.02, ts * 0.16, ts * 0.18);
        ctx.fillStyle = capCol;
        ctx.beginPath();
        ctx.arc(cx, cy - ts * 0.02, ts * 0.24, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx - ts * 0.08, cy - ts * 0.12, ts * 0.045, 0, Math.PI * 2);
        ctx.arc(cx + ts * 0.08, cy - ts * 0.09, ts * 0.038, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (palette.prop === 'canyon_mesa') {
      ctx.fillStyle = 'rgba(254, 215, 170, 0.30)';
      ctx.fillRect(x + ts * 0.14, cy - ts * 0.07, ts * 0.72, ts * 0.10);
      if (hash === 2 || hash === 6) {
        ctx.fillStyle = '#65a30d';
        ctx.strokeStyle = '#1a2e05';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(cx, cy, ts * 0.13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(cx, cy - ts * 0.08, ts * 0.04, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (palette.prop === 'ice_crystal') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
      ctx.beginPath();
      ctx.moveTo(x + ts * 0.16, y + ts * 0.14);
      ctx.lineTo(x + ts * 0.56, y + ts * 0.14);
      ctx.lineTo(x + ts * 0.34, y + ts * 0.46);
      ctx.lineTo(x + ts * 0.12, y + ts * 0.40);
      ctx.closePath();
      ctx.fill();
    } else if (palette.prop === 'temple_ruins') {
      ctx.strokeStyle = 'rgba(38, 37, 29, 0.35)';
      ctx.lineWidth = 1.3;
      ctx.strokeRect(x + ts * 0.15, y + ts * 0.12, ts * 0.7, ts * 0.44);
      if (hash === 2 || hash === 5) {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(cx, cy, ts * 0.13, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (palette.prop === 'sky_marble') {
      // Gilded sky-temple marble trim & golden star emblem!
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(x + ts * 0.16, y + ts * 0.14, ts * 0.68, ts * 0.42);
    } else if (palette.prop === 'lava_rock') {
      const glow = 0.65 + Math.sin(this.time * 4 + c * 1.5 + r) * 0.35;
      if (hash === 1 || hash === 4 || hash === 7) {
        ctx.strokeStyle = `rgba(249, 115, 22, ${glow})`;
        ctx.lineWidth = 2.1;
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
          ctx.arc(cx, cy + ts * 0.02, ts * 0.075, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (hash === 2 || hash === 6) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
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
      // Bright sunlit open sky chasm with drifting fluffy white clouds!
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(x, y, ts, ts);
      const drift = Math.sin(this.time * 1.4 + c + r) * 3;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.beginPath();
      ctx.arc(cx + drift, cy, ts * 0.28, 0, Math.PI * 2);
      ctx.arc(cx - ts * 0.2 + drift, cy + 3, ts * 0.2, 0, Math.PI * 2);
      ctx.arc(cx + ts * 0.2 + drift, cy + 3, ts * 0.2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    ctx.fillStyle = palette.ink;
    ctx.beginPath();
    ctx.roundRect(x + padL * 0.5, y + padT * 0.5, ts - (padL + padR) * 0.5, ts - (padT + padB) * 0.5, 6);
    ctx.fill();

    const hg = ctx.createRadialGradient(cx, cy, 2, cx, cy, ts * 0.65);
    hg.addColorStop(0, palette.hazardFill);
    hg.addColorStop(1, palette.hazardDeep);
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.roundRect(x + padL, y + padT, ts - padL - padR, ts - padT - padB, 5);
    ctx.fill();

    if (palette.hazardType === 'lava') {
      const b1 = (this.time * 0.9 + c * 0.37 + r * 0.51) % 1;
      ctx.fillStyle = palette.hazardHi;
      ctx.globalAlpha = 1 - b1 * 0.72;
      ctx.beginPath();
      ctx.arc(cx + Math.sin(c + r) * ts * 0.14, cy + Math.cos(c * 2) * ts * 0.12, ts * (0.08 + b1 * 0.19), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (palette.hazardType === 'swamp') {
      // Cute floating lily-pad!
      ctx.fillStyle = '#22c55e';
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, ts * 0.22, 0.25, Math.PI * 2 - 0.25);
      ctx.lineTo(cx, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      const rot = this.time * 2.8 + (c + r) * 0.7;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.strokeStyle = palette.hazardHi;
      ctx.lineWidth = 2.1;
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

  _drawPathLines(ctx, paths, ox, oy, ts, strokeStyle, isProjected) {
    if (!paths || paths.length === 0) return;
    ctx.save();
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = isProjected ? Math.max(3, ts * 0.11) : Math.max(2.4, ts * 0.085);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([ts * 0.22, ts * 0.22]);
    ctx.lineDashOffset = -this.time * (isProjected ? 32 : 20);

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
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawRangeCircle(ctx, cx, cy, radiusPx, color, emphasized) {
    ctx.save();
    ctx.fillStyle = emphasized ? 'rgba(255, 253, 240, 0.16)' : 'rgba(255, 253, 240, 0.09)';
    ctx.beginPath();
    ctx.arc(cx, cy, radiusPx, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = color;
    ctx.globalAlpha = emphasized ? 0.85 : 0.6;
    ctx.lineWidth = emphasized ? 2.2 : 1.6;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(cx, cy, radiusPx, 0, Math.PI * 2);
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
    ctx.fillStyle = valid ? (isPower ? 'rgba(250, 204, 21, 0.42)' : 'rgba(74, 222, 128, 0.36)') : 'rgba(239, 68, 68, 0.44)';
    ctx.strokeStyle = valid ? (isPower ? '#fde047' : '#86efac') : '#fca5a5';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(x + 1.5, y + 1.5, ts - 3, ts - 3, 8);
    ctx.fill();
    ctx.stroke();

    ctx.globalAlpha = valid ? 0.9 : 0.45;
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
      const bw = ctx.measureText(badgeText).width + 12;
      const bx = Math.max(ox + 2, Math.min(ox + GRID_COLS * ts - bw - 2, cx - bw / 2));
      const by = Math.max(oy + 2, y - 20);
      ctx.fillStyle = isPower ? '#78350f' : '#14532d';
      ctx.strokeStyle = isPower ? '#fde047' : '#86efac';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, 17, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isPower ? '#fef08a' : '#bbf7d0';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, bx + bw / 2, by + 8.8);
    } else if (pathBlocked) {
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#fee2e2';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x + 8, y + 8);
      ctx.lineTo(x + ts - 8, y + ts - 8);
      ctx.moveTo(x + ts - 8, y + 8);
      ctx.lineTo(x + 8, y + ts - 8);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawTower(ctx, tower, ox, oy, ts, isSelected) {
    const cx = ox + tower.x * ts;
    const cy = oy + tower.y * ts;
    const popScale = 1 + Math.sin(tower.buildAnim * Math.PI) * 0.24;
    const squashX = 1 + tower.recoil * 0.14;
    const squashY = 1 - tower.recoil * 0.12;

    ctx.save();
    // Shimmering Power Shrine aura underneath empowered towers!
    if (tower.empowered) {
      const pulse = 0.78 + Math.sin(this.time * 5 + tower.id) * 0.22;
      const ag = ctx.createRadialGradient(cx, cy, ts * 0.18, cx, cy, ts * 0.66);
      ag.addColorStop(0, `rgba(254, 240, 138, ${0.7 * pulse})`);
      ag.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.arc(cx, cy, ts * 0.66, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(250, 204, 21, ${0.88 * pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, ts * 0.49, this.time * 1.4, this.time * 1.4 + Math.PI * 1.45);
      ctx.stroke();
    }

    if (isSelected) {
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 3;
      ctx.fillStyle = 'rgba(254, 240, 138, 0.22)';
      ctx.beginPath();
      ctx.roundRect(ox + tower.col * ts + 1.5, oy + tower.row * ts + 1.5, ts - 3, ts - 3, 9);
      ctx.fill();
      ctx.stroke();
    }

    ctx.translate(cx, cy);
    ctx.scale(popScale * squashX, popScale * squashY);
    ctx.translate(-cx, -cy);

    this._drawTowerSprite(ctx, tower.type, tower.level, cx, cy, ts, tower.aimAngle, tower.recoil, tower.idlePhase || 0);

    // Tiny golden sparkle star in top-right corner for empowered shrine towers
    if (tower.empowered) {
      const sx = ox + (tower.col + 0.84) * ts;
      const sy = oy + (tower.row + 0.16) * ts;
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(3.2, ts * 0.11), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Shining cartoon level stars on tower base
    if (tower.level > 1) {
      const starY = oy + (tower.row + 0.87) * ts;
      const count = tower.level;
      const spacing = Math.min(9, ts * 0.24);
      const startX = cx - ((count - 1) * spacing) / 2;
      for (let s = 0; s < count; s++) {
        ctx.fillStyle = tower.level === 3 ? '#fde047' : '#ffffff';
        ctx.strokeStyle = '#172533';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(startX + s * spacing, starY, Math.max(2.6, ts * 0.09), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawCloudSilhouette(ctx, sx, sy, r, topCol, botCol, ink) {
    const puffs = [
      { x: sx, y: sy - r * 0.18, rad: r * 0.45 },
      { x: sx - r * 0.36, y: sy + r * 0.08, rad: r * 0.34 },
      { x: sx + r * 0.36, y: sy + r * 0.08, rad: r * 0.34 },
      { x: sx, y: sy + r * 0.16, rad: r * 0.36 },
    ];
    ctx.fillStyle = ink;
    for (const p of puffs) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.rad + 2.0, 0, Math.PI * 2);
      ctx.fill();
    }
    const g = ctx.createLinearGradient(sx, sy - r * 0.65, sx, sy + r * 0.55);
    g.addColorStop(0, topCol);
    g.addColorStop(1, botCol);
    ctx.fillStyle = g;
    for (const p of puffs) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.rad, 0, Math.PI * 2);
      ctx.fill();
    }
    // Glossy cartoon puff highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.beginPath();
    ctx.ellipse(sx - r * 0.1, sy - r * 0.38, r * 0.22, r * 0.11, -0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawTowerSprite(ctx, type, level, cx, cy, ts, aimAngle, recoil, idlePhase) {
    const r = ts * 0.43;
    const floatY = Math.sin(idlePhase) * (ts * 0.045);
    const kickX = -Math.cos(aimAngle) * recoil * ts * 0.08;
    const kickY = -Math.sin(aimAngle) * recoil * ts * 0.08;
    const blinking = Math.sin(idlePhase * 0.45) > 0.94;

    // Ground drop shadow
    ctx.fillStyle = 'rgba(10, 14, 26, 0.34)';
    ctx.beginPath();
    ctx.roundRect(cx - r * 0.96, cy - r * 0.74, r * 1.92, r * 1.92, ts * 0.26);
    ctx.fill();

    // Tiered 3D cartoon stone/gold pedestal
    const pedGrad = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
    if (level === 3) {
      pedGrad.addColorStop(0, '#fef9c3');
      pedGrad.addColorStop(1, '#f59e0b');
    } else if (level === 2) {
      pedGrad.addColorStop(0, '#f8fafc');
      pedGrad.addColorStop(1, '#cbd5e1');
    } else {
      pedGrad.addColorStop(0, '#fffaf0');
      pedGrad.addColorStop(1, '#e2d4b7');
    }
    ctx.fillStyle = pedGrad;
    ctx.strokeStyle = level === 3 ? '#78350f' : '#172533';
    ctx.lineWidth = level === 3 ? 2.4 : 2.0;
    ctx.beginPath();
    ctx.roundRect(cx - r, cy - r, r * 2, r * 2, ts * 0.26);
    ctx.fill();
    ctx.stroke();

    // Inner stone trim ring + corner rivets on Lv2+
    if (level >= 2) {
      ctx.strokeStyle = level === 3 ? 'rgba(180, 83, 9, 0.45)' : 'rgba(51, 65, 85, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(cx - r * 0.82, cy - r * 0.82, r * 1.64, r * 1.64, ts * 0.18);
      ctx.stroke();
    }

    if (type === 'coral') {
      // DELUXE CARTOON SUNNY CLOUD SHOOTER
      const sx = cx + kickX;
      const sy = cy + kickY + floatY;
      // Rotating sunbeams (bigger on Lv2-3)
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(this.time * (level >= 2 ? 1.3 : 0.7));
      ctx.strokeStyle = level === 3 ? '#f59e0b' : '#fbbf24';
      ctx.lineWidth = level === 3 ? 2.5 : level === 2 ? 2.0 : 1.4;
      ctx.lineCap = 'round';
      const rayCount = level === 3 ? 10 : 8;
      const rayOut = level >= 2 ? r * 0.96 : r * 0.82;
      for (let k = 0; k < rayCount; k++) {
        const a = (k * Math.PI * 2) / rayCount;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.54, Math.sin(a) * r * 0.54);
        ctx.lineTo(Math.cos(a) * rayOut, Math.sin(a) * rayOut);
        ctx.stroke();
      }
      ctx.restore();

      this._drawCloudSilhouette(
        ctx,
        sx,
        sy,
        r,
        level === 3 ? '#fef9c3' : '#fffbeb',
        level === 3 ? '#facc15' : '#fde047',
        '#78350f'
      );

      // Rosy cartoon cheeks
      ctx.fillStyle = 'rgba(251, 113, 133, 0.60)';
      ctx.beginPath();
      ctx.arc(sx - r * 0.28, sy + r * 0.08, r * 0.105, 0, Math.PI * 2);
      ctx.arc(sx + r * 0.28, sy + r * 0.08, r * 0.105, 0, Math.PI * 2);
      ctx.fill();

      // Expressive blinking eyes
      if (blinking) {
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.moveTo(sx - r * 0.22, sy - r * 0.05);
        ctx.lineTo(sx - r * 0.08, sy - r * 0.05);
        ctx.moveTo(sx + r * 0.08, sy - r * 0.05);
        ctx.lineTo(sx + r * 0.22, sy - r * 0.05);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#291507';
        ctx.beginPath();
        ctx.arc(sx - r * 0.15, sy - r * 0.05, r * 0.1, 0, Math.PI * 2);
        ctx.arc(sx + r * 0.15, sy - r * 0.05, r * 0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(sx - r * 0.18, sy - r * 0.09, r * 0.038, 0, Math.PI * 2);
        ctx.arc(sx + r * 0.12, sy - r * 0.09, r * 0.038, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(sx, sy + r * 0.04, r * 0.15, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    } else if (type === 'storm') {
      // DELUXE CRACKLING CARTOON STORM CLOUD
      const sx = cx + kickX;
      const sy = cy + kickY + floatY;

      // Swirling frost-storm wind ring
      ctx.strokeStyle = level >= 2 ? 'rgba(99, 102, 241, 0.85)' : 'rgba(129, 140, 248, 0.55)';
      ctx.lineWidth = level >= 2 ? 2.2 : 1.5;
      ctx.beginPath();
      ctx.arc(sx, sy, r * 0.86, this.time * 2.8, this.time * 2.8 + Math.PI * 1.4);
      ctx.stroke();

      this._drawCloudSilhouette(
        ctx,
        sx,
        sy,
        r,
        level === 3 ? '#c4b5fd' : '#e0e7ff',
        level === 3 ? '#6366f1' : '#818cf8',
        '#1e1b4b'
      );

      // Animated crackling side sparks on Lv2+
      if (level >= 2 && Math.sin(this.time * 16 + idlePhase) > 0) {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sx - r * 0.64, sy - r * 0.25);
        ctx.lineTo(sx - r * 0.82, sy - r * 0.05);
        ctx.lineTo(sx - r * 0.72, sy + r * 0.12);
        ctx.moveTo(sx + r * 0.64, sy - r * 0.25);
        ctx.lineTo(sx + r * 0.82, sy - r * 0.05);
        ctx.stroke();
      }

      // Bobbing lightning bolt
      const zapPop = 1 + Math.sin(this.time * 12 + idlePhase) * 0.12;
      ctx.save();
      ctx.translate(sx, sy + r * 0.38);
      ctx.scale(zapPop, zapPop);
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(r * 0.04, -r * 0.24);
      ctx.lineTo(-r * 0.19, r * 0.08);
      ctx.lineTo(r * 0.02, r * 0.08);
      ctx.lineTo(-r * 0.09, r * 0.38);
      ctx.lineTo(r * 0.23, -r * 0.02);
      ctx.lineTo(r * 0.04, -r * 0.02);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Fierce storm eyes + furrowed brows
      ctx.fillStyle = level === 3 ? '#fef08a' : '#ffffff';
      ctx.strokeStyle = '#1e1b4b';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(sx - r * 0.17, sy - r * 0.05, r * 0.125, 0, Math.PI * 2);
      ctx.arc(sx + r * 0.17, sy - r * 0.05, r * 0.125, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath();
      ctx.arc(sx - r * 0.14, sy - r * 0.04, r * 0.055, 0, Math.PI * 2);
      ctx.arc(sx + r * 0.14, sy - r * 0.04, r * 0.055, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1e1b4b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx - r * 0.3, sy - r * 0.22);
      ctx.lineTo(sx - r * 0.04, sy - r * 0.13);
      ctx.moveTo(sx + r * 0.3, sy - r * 0.22);
      ctx.lineTo(sx + r * 0.04, sy - r * 0.13);
      ctx.stroke();
    } else if (type === 'rex') {
      // DELUXE VOLCANIC CARTOON SWISHASAURUS REX (ref_05.webp)
      ctx.save();
      ctx.translate(cx + kickX, cy + kickY);
      ctx.rotate(aimAngle);

      if (level >= 2) {
        const rg = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 0.96);
        rg.addColorStop(0, 'rgba(251, 146, 60, 0.5)');
        rg.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2);
        ctx.fill();
      }

      // Wagging fiery dorsal spine tail
      const wag = Math.sin(idlePhase * 1.6) * r * 0.18;
      ctx.fillStyle = '#f97316';
      ctx.strokeStyle = '#431407';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(-r * 0.88, wag);
      ctx.lineTo(-r * 0.34, -r * 0.58);
      ctx.lineTo(-r * 0.02, -r * 0.22);
      ctx.lineTo(-r * 0.02, r * 0.22);
      ctx.lineTo(-r * 0.34, r * 0.58);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Armored slate-blue drake skull & snout
      const drakeG = ctx.createLinearGradient(-r * 0.5, 0, r * 0.7, 0);
      drakeG.addColorStop(0, '#334155');
      drakeG.addColorStop(1, '#475569');
      ctx.fillStyle = drakeG;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.ellipse(r * 0.1, 0, r * 0.66, r * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Molten lava stripes across back/head
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-r * 0.22, -r * 0.22);
      ctx.lineTo(-r * 0.08, -r * 0.08);
      ctx.moveTo(-r * 0.22, r * 0.22);
      ctx.lineTo(-r * 0.08, r * 0.08);
      ctx.stroke();

      // Curved volcanic horns with fiery orange tips
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.1, -r * 0.25);
      ctx.lineTo(-r * 0.58, -r * 0.58);
      ctx.moveTo(-r * 0.1, r * 0.25);
      ctx.lineTo(-r * 0.58, r * 0.58);
      ctx.stroke();
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.28, -r * 0.37);
      ctx.lineTo(-r * 0.58, -r * 0.58);
      ctx.moveTo(-r * 0.28, r * 0.37);
      ctx.lineTo(-r * 0.58, r * 0.58);
      ctx.stroke();

      // Fierce glowing amber eyes
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#431407';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(r * 0.24, -r * 0.19, r * 0.135, 0, Math.PI * 2);
      ctx.arc(r * 0.24, r * 0.19, r * 0.135, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#7c2d12';
      ctx.beginPath();
      ctx.arc(r * 0.28, -r * 0.19, r * 0.05, 0, Math.PI * 2);
      ctx.arc(r * 0.28, r * 0.19, r * 0.05, 0, Math.PI * 2);
      ctx.fill();

      // Snout flame breath spark
      const flameR = r * (0.17 + recoil * 0.24 + Math.sin(this.time * 15) * 0.035);
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.arc(r * 0.68, 0, flameR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(r * 0.68, 0, flameR * 0.55, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    } else if (type === 'prism') {
      // UNLOCKABLE DELUXE CARTOON PEARL PRISM (Chain Lightning Spire!)
      const sx = cx + kickX * 0.5;
      const sy = cy + kickY * 0.5 + floatY;

      // Glowing aqua energy halo
      const haloR = r * (0.94 + Math.sin(this.time * 6 + idlePhase) * 0.08);
      const hg = ctx.createRadialGradient(sx, sy, 2, sx, sy, haloR);
      hg.addColorStop(0, 'rgba(94, 234, 212, 0.72)');
      hg.addColorStop(0.65, 'rgba(20, 184, 166, 0.25)');
      hg.addColorStop(1, 'rgba(20, 184, 166, 0)');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(sx, sy, haloR, 0, Math.PI * 2);
      ctx.fill();

      // Orbiting electric pearls (2 at Lv.1, 3 at Lv.2, 4 at Lv.3!)
      const orbCount = level + 1;
      for (let k = 0; k < orbCount; k++) {
        const a = this.time * 2.8 + (k * Math.PI * 2) / orbCount + idlePhase;
        const ox = sx + Math.cos(a) * r * 0.74;
        const oy = sy + Math.sin(a) * r * 0.54;
        ctx.fillStyle = level === 3 ? '#fef08a' : '#99f6e4';
        ctx.strokeStyle = '#134e4a';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(ox, oy, r * 0.16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Golden coral cradle ring at base of crystal
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.ellipse(sx, sy + r * 0.36, r * 0.48, r * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Tall faceted aquamarine-gold crystal prism diamond!
      const cg = ctx.createLinearGradient(sx - r * 0.4, sy - r * 0.85, sx + r * 0.4, sy + r * 0.4);
      cg.addColorStop(0, '#ecfeff');
      cg.addColorStop(0.42, level === 3 ? '#fde047' : '#2dd4bf');
      cg.addColorStop(1, '#0f766e');
      ctx.fillStyle = cg;
      ctx.strokeStyle = '#134e4a';
      ctx.lineWidth = 2.1;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy - r * 0.88);
      ctx.lineTo(sx + r * 0.46, sy - r * 0.08);
      ctx.lineTo(sx, sy + r * 0.48);
      ctx.lineTo(sx - r * 0.46, sy - r * 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner crystal facet sheen & glowing electric core
      ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
      ctx.beginPath();
      ctx.moveTo(sx, sy - r * 0.82);
      ctx.lineTo(sx - r * 0.04, sy + r * 0.36);
      ctx.lineTo(sx - r * 0.38, sy - r * 0.08);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(sx, sy - r * 0.1, r * (0.14 + recoil * 0.14), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawAttacker(ctx, u, ox, oy, ts) {
    const cx = ox + u.x * ts;
    const cy = oy + u.y * ts;
    const r = u.radius * ts;
    const bob = Math.abs(Math.sin(u.animPhase)) * (-ts * 0.12);
    const wobble = Math.sin(u.animPhase) * 0.1;
    const heading = Math.atan2(u.vy, u.vx);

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
        ctx.lineTo(-r * (1.75 + Math.sin(this.time * 24 + s) * 0.25), ly);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Subtle movement dust/wake ripple
    const wakeR = r * (0.95 + ((this.time * 2.2 + u.id * 0.3) % 0.5));
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(cx - u.vx * r * 0.32, cy - u.vy * r * 0.32 + r * 0.35, wakeR * 0.72, wakeR * 0.36, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Ground drop shadow
    ctx.fillStyle = 'rgba(10, 12, 22, 0.38)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.6, r * 0.92, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    // Emerald Healing Spring aura when regenerating HP!
    if (u.healing) {
      const hpPulse = 0.75 + Math.sin(this.time * 9 + u.id) * 0.25;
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

    // Slowed frost ring when chilled by Storm Cloud
    if (u.slowTimer > 0) {
      ctx.strokeStyle = '#7dd3fc';
      ctx.fillStyle = 'rgba(56, 189, 248, 0.26)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy + bob, r * 1.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    this._drawAttackerBody(ctx, u, cx, cy + bob, ts, wobble, heading);
    ctx.restore();

    // Crisp Cartoon Health Bar + Lv / Boss Badges
    const hpRatio = Math.max(0, Math.min(1, u.hp / u.maxHp));
    if (hpRatio < 0.999 || u.type !== 'fry' || u.tier >= 2) {
      const bw = u.isBoss ? Math.max(40, r * 2.6) : Math.max(23, r * 2.3);
      const bh = u.isBoss ? 6.4 : 4.4;
      const bx = cx - bw / 2;
      const by = cy - r * (u.isBoss ? 1.62 : 1.42) + bob;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(bx - 1.4, by - 1.4, bw + 2.8, bh + 2.8, 3.5);
      ctx.fill();
      ctx.fillStyle = u.isBoss ? '#f97316' : hpRatio > 0.55 ? '#4ade80' : hpRatio > 0.28 ? '#facc15' : '#ef4444';
      ctx.beginPath();
      ctx.roundRect(bx, by, bw * hpRatio, bh, 2);
      ctx.fill();

      // Tiny gold level star dot beside HP bar for Lv.2+ individual upgrades
      if (u.tier >= 2) {
        ctx.fillStyle = u.tier >= 4 ? '#f97316' : '#fde047';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(bx - 4.2, by + bh / 2, 3.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  _drawAttackerBody(ctx, u, cx, cy, ts, wobble, angle) {
    const r = u.radius * ts;
    const lv = u.tier || 1;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(wobble);

    if (u.type === 'fry') {
      // DELUXE HAND-INKED CARTOON SWISHFISH ADVENTURER (ref_01.webp!)
      ctx.save();
      ctx.rotate(angle - Math.PI / 2);
      const wag = Math.sin(u.animPhase * 2.1) * r * 0.4;
      const flip = Math.sin(u.animPhase * 2.4) * r * 0.16;

      // Expressive forked tail fin with inner fin rays
      ctx.fillStyle = lv >= 4 ? '#f59e0b' : '#53687e';
      ctx.strokeStyle = '#172533';
      ctx.lineWidth = 1.9;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.52);
      ctx.quadraticCurveTo(-r * 0.34 + wag * 0.5, -r * 0.95, -r * 0.54 + wag, -r * 1.26);
      ctx.lineTo(wag * 0.45, -r * 0.98);
      ctx.lineTo(r * 0.54 + wag, -r * 1.26);
      ctx.quadraticCurveTo(r * 0.34 + wag * 0.5, -r * 0.95, 0, -r * 0.52);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Little kicking hind feet
      ctx.fillStyle = '#6c849c';
      ctx.beginPath();
      ctx.ellipse(-r * 0.48, -r * 0.54 - flip * 0.6, r * 0.2, r * 0.14, -0.5, 0, Math.PI * 2);
      ctx.ellipse(r * 0.48, -r * 0.54 + flip * 0.6, r * 0.2, r * 0.14, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Paddling front webbed flippers
      ctx.fillStyle = '#7e97b0';
      ctx.beginPath();
      ctx.ellipse(-r * 0.84, r * 0.08 + flip, r * 0.28, r * 0.17, -0.45, 0, Math.PI * 2);
      ctx.ellipse(r * 0.84, r * 0.08 - flip, r * 0.28, r * 0.17, 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Plump slate-blue Swishfish body with cel-shaded gradient
      const bg = ctx.createRadialGradient(-r * 0.24, -r * 0.2, 1, 0, 0, r * 1.05);
      bg.addColorStop(0, u.hitFlash > 0 ? '#ffffff' : '#adc3d8');
      bg.addColorStop(0.65, u.hitFlash > 0 ? '#ffffff' : '#6c859e');
      bg.addColorStop(1, u.hitFlash > 0 ? '#ffffff' : '#4a6075');
      ctx.fillStyle = bg;
      ctx.strokeStyle = '#172533';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.84, r * 0.96, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Cute mottled slate spots along back
      ctx.fillStyle = 'rgba(30, 41, 59, 0.28)';
      ctx.beginPath();
      ctx.arc(-r * 0.34, -r * 0.26, r * 0.13, 0, Math.PI * 2);
      ctx.arc(r * 0.36, -r * 0.18, r * 0.11, 0, Math.PI * 2);
      ctx.arc(-r * 0.18, -r * 0.52, r * 0.09, 0, Math.PI * 2);
      ctx.fill();

      // Serrated dorsal fin ridge (turns golden at Lv.4+!)
      ctx.fillStyle = lv >= 4 ? '#fde047' : '#475569';
      ctx.strokeStyle = '#172533';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.78);
      ctx.lineTo(-r * 0.13, -r * 0.46);
      ctx.lineTo(r * 0.13, -r * 0.46);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Lv.2+ Red/Gold Adventurer Bandana Scarf!
      if (lv >= 2) {
        ctx.fillStyle = lv >= 4 ? '#f59e0b' : '#ef4444';
        ctx.strokeStyle = '#450a0a';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(-r * 0.74, -r * 0.12, r * 1.48, r * 0.26, r * 0.1);
        ctx.fill();
        ctx.stroke();
      }

      // Soft cream belly shine
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.18, r * 0.46, r * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();

      // Broad pinkish-cream Swishfish hippo snout with nostrils & cheeky smile!
      ctx.fillStyle = '#fbd5c8';
      ctx.strokeStyle = '#172533';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.ellipse(0, r * 0.67, r * 0.62, r * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Snout highlight
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.16, r * 0.56, r * 0.2, r * 0.09, -0.2, 0, Math.PI * 2);
      ctx.fill();

      // Two cute nostrils
      ctx.fillStyle = '#5c3c34';
      ctx.beginPath();
      ctx.arc(-r * 0.18, r * 0.71, r * 0.072, 0, Math.PI * 2);
      ctx.arc(r * 0.18, r * 0.71, r * 0.072, 0, Math.PI * 2);
      ctx.fill();

      // Big expressive glossy cartoon eyes with catchlights
      const eyeR = u.hitFlash > 0 ? r * 0.23 : r * 0.19;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#172533';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(-r * 0.29, r * 0.24, eyeR, 0, Math.PI * 2);
      ctx.arc(r * 0.29, r * 0.24, eyeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-r * 0.29, r * 0.28, r * 0.095, 0, Math.PI * 2);
      ctx.arc(r * 0.29, r * 0.28, r * 0.095, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-r * 0.33, r * 0.23, r * 0.04, 0, Math.PI * 2);
      ctx.arc(r * 0.25, r * 0.23, r * 0.04, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (u.type === 'brute') {
      // DELUXE ARMORED WISHE TRIBE WAR CART (ref_02.webp!)
      ctx.save();
      ctx.rotate(angle - Math.PI / 2);

      // 4 rugged iron mine-cart wheels with spinning hub dots
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      const wx = r * 0.92;
      const wy = r * 0.52;
      const wheelJitter = Math.sin(u.animPhase * 4) * 1.1;
      ctx.beginPath();
      ctx.roundRect(-wx - 3.5, -wy - 4.5 + wheelJitter, 7, 10, 2.5);
      ctx.roundRect(wx - 3.5, -wy - 4.5 - wheelJitter, 7, 10, 2.5);
      ctx.roundRect(-wx - 3.5, wy - 5.5 - wheelJitter, 7, 10, 2.5);
      ctx.roundRect(wx - 3.5, wy - 5.5 + wheelJitter, 7, 10, 2.5);
      ctx.fill();
      ctx.stroke();

      // Spiked iron front battering ram!
      ctx.fillStyle = lv >= 3 ? '#f59e0b' : '#94a3b8';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-r * 0.65, r * 0.82);
      ctx.lineTo(-r * 0.44, r * 1.15);
      ctx.lineTo(-r * 0.22, r * 0.86);
      ctx.lineTo(0, r * 1.2);
      ctx.lineTo(r * 0.22, r * 0.86);
      ctx.lineTo(r * 0.44, r * 1.15);
      ctx.lineTo(r * 0.65, r * 0.82);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Heavy timber & riveted bronze armored hull
      const hullG = ctx.createLinearGradient(-r, 0, r, 0);
      hullG.addColorStop(0, u.hitFlash > 0 ? '#ffffff' : '#78350f');
      hullG.addColorStop(0.5, u.hitFlash > 0 ? '#ffffff' : '#b45309');
      hullG.addColorStop(1, u.hitFlash > 0 ? '#ffffff' : '#78350f');
      ctx.fillStyle = hullG;
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-r * 0.9, -r * 0.86, r * 1.8, r * 1.72, r * 0.34);
      ctx.fill();
      ctx.stroke();

      // Brass inner armor bed + corner rivets
      ctx.fillStyle = '#451a03';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.roundRect(-r * 0.72, -r * 0.68, r * 1.44, r * 1.36, r * 0.22);
      ctx.fill();
      ctx.stroke();

      // Sparkling faceted golden & aqua treasure crystals heaped in rear!
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#0c4a6e';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.42, -r * 0.58);
      ctx.lineTo(-r * 0.14, -r * 0.16);
      ctx.lineTo(-r * 0.48, -r * 0.14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(r * 0.06, -r * 0.68);
      ctx.lineTo(r * 0.46, -r * 0.22);
      ctx.lineTo(r * 0.06, r * 0.06);
      ctx.lineTo(-r * 0.3, -r * 0.24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Expressive Wishe Tribe Engineer Driver peeking over the front!
      // Round little ears
      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(-r * 0.42, r * 0.22, r * 0.14, 0, Math.PI * 2);
      ctx.arc(r * 0.42, r * 0.22, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Round head & brass miner helmet!
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(0, r * 0.28, r * 0.39, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Miner Helmet dome on top half
      ctx.fillStyle = lv >= 2 ? '#facc15' : '#64748b';
      ctx.beginPath();
      ctx.arc(0, r * 0.16, r * 0.41, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing golden miner headlamp at Lv.2+!
      if (lv >= 2) {
        ctx.fillStyle = 'rgba(254, 240, 138, 0.35)';
        ctx.beginPath();
        ctx.moveTo(-r * 0.12, r * 0.14);
        ctx.lineTo(-r * 0.46, r * 0.86);
        ctx.lineTo(r * 0.46, r * 0.86);
        ctx.lineTo(r * 0.12, r * 0.14);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fef9c3';
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, r * 0.14, r * 0.13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Rosy cheeks + determined cartoon eyes!
      ctx.fillStyle = 'rgba(251, 113, 133, 0.55)';
      ctx.beginPath();
      ctx.arc(-r * 0.24, r * 0.4, r * 0.085, 0, Math.PI * 2);
      ctx.arc(r * 0.24, r * 0.4, r * 0.085, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-r * 0.15, r * 0.34, r * 0.085, 0, Math.PI * 2);
      ctx.arc(r * 0.15, r * 0.34, r * 0.085, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (u.type === 'rider') {
      // DELUXE BIOLUMINESCENT MOA MOA SEA-DRAGON (ref_04.webp!)
      ctx.save();
      ctx.rotate(angle - Math.PI / 2);
      const swish = Math.sin(u.animPhase * 2.2) * r * 0.42;
      const wingFlap = Math.sin(u.animPhase * 2.6) * r * 0.18;

      // Sinuous glowing cyan forked dragon tail
      ctx.fillStyle = lv >= 4 ? '#fde047' : '#22d3ee';
      ctx.strokeStyle = '#083344';
      ctx.lineWidth = 1.8;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.5);
      ctx.quadraticCurveTo(swish * 0.35, -r * 1.0, -r * 0.48 + swish, -r * 1.45);
      ctx.lineTo(swish * 0.55, -r * 1.12);
      ctx.lineTo(r * 0.48 + swish, -r * 1.45);
      ctx.quadraticCurveTo(swish * 0.35, -r * 1.0, 0, -r * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Sweeping translucent pectoral sea-wings!
      ctx.fillStyle = 'rgba(34, 211, 238, 0.72)';
      ctx.strokeStyle = '#083344';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-r * 0.52, r * 0.15);
      ctx.quadraticCurveTo(-r * 1.25, -r * 0.1 + wingFlap, -r * 0.96, -r * 0.55 + wingFlap);
      ctx.lineTo(-r * 0.55, -r * 0.25);
      ctx.closePath();
      ctx.moveTo(r * 0.52, r * 0.15);
      ctx.quadraticCurveTo(r * 1.25, -r * 0.1 - wingFlap, r * 0.96, -r * 0.55 - wingFlap);
      ctx.lineTo(r * 0.55, -r * 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Iridescent deep-sea indigo dragon body
      const mg = ctx.createRadialGradient(-r * 0.16, r * 0.18, 2, 0, 0, r * 1.08);
      mg.addColorStop(0, u.hitFlash > 0 ? '#ffffff' : '#3b5170');
      mg.addColorStop(0.55, u.hitFlash > 0 ? '#ffffff' : '#1e293b');
      mg.addColorStop(1, u.hitFlash > 0 ? '#ffffff' : '#090f1d');
      ctx.fillStyle = mg;
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.8, r * 1.02, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Bioluminescent aqua dorsal spine & flank spots
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.24, r * 0.15, r * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a5f3fc';
      ctx.beginPath();
      ctx.arc(-r * 0.42, -r * 0.16, r * 0.08, 0, Math.PI * 2);
      ctx.arc(r * 0.42, -r * 0.16, r * 0.08, 0, Math.PI * 2);
      ctx.arc(-r * 0.34, -r * 0.45, r * 0.065, 0, Math.PI * 2);
      ctx.arc(r * 0.34, -r * 0.45, r * 0.065, 0, Math.PI * 2);
      ctx.fill();

      // 4 Dramatic swept-back glowing bioluminescent aqua horns!
      ctx.strokeStyle = '#083344';
      ctx.lineWidth = 4.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.34, r * 0.28);
      ctx.quadraticCurveTo(-r * 0.85, r * 0.02, -r * 1.05, -r * 0.48);
      ctx.moveTo(r * 0.34, r * 0.28);
      ctx.quadraticCurveTo(r * 0.85, r * 0.02, r * 1.05, -r * 0.48);
      ctx.stroke();

      ctx.strokeStyle = lv >= 4 ? '#fef08a' : '#67e8f9';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-r * 0.34, r * 0.28);
      ctx.quadraticCurveTo(-r * 0.85, r * 0.02, -r * 1.05, -r * 0.48);
      ctx.moveTo(r * 0.34, r * 0.28);
      ctx.quadraticCurveTo(r * 0.85, r * 0.02, r * 1.05, -r * 0.48);
      ctx.moveTo(-r * 0.24, r * 0.05);
      ctx.lineTo(-r * 0.72, -r * 0.62);
      ctx.moveTo(r * 0.24, r * 0.05);
      ctx.lineTo(r * 0.72, -r * 0.62);
      ctx.stroke();

      // Fierce glowing cyan dragon eyes + bright pupils
      ctx.fillStyle = '#a5f3fc';
      ctx.strokeStyle = '#083344';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(-r * 0.28, r * 0.46, r * 0.19, r * 0.15, 0.25, 0, Math.PI * 2);
      ctx.ellipse(r * 0.28, r * 0.46, r * 0.19, r * 0.15, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-r * 0.26, r * 0.48, r * 0.07, 0, Math.PI * 2);
      ctx.arc(r * 0.26, r * 0.48, r * 0.07, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (u.type === 'drake') {
      // UNLOCKABLE WINGED MAGMA DRAKE (Slow-Immune Fire Flyer, -2 ❤️!)
      ctx.save();
      ctx.rotate(angle - Math.PI / 2);
      const flap = Math.sin(u.animPhase * 2.8) * r * 0.34;
      const tailWag = Math.sin(u.animPhase * 2.2) * r * 0.36;

      // Fiery slow-immunity heat shimmer ring
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.12, 0, Math.PI * 2);
      ctx.stroke();

      // Blazing flame-tipped drake tail
      ctx.fillStyle = '#f97316';
      ctx.strokeStyle = '#431407';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.55);
      ctx.quadraticCurveTo(tailWag * 0.5, -r * 1.0, tailWag, -r * 1.48);
      ctx.quadraticCurveTo(tailWag * 0.3 + r * 0.24, -r * 1.0, 0, -r * 0.55);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(tailWag, -r * 1.46, r * 0.22, 0, Math.PI * 2);
      ctx.fill();

      // Wide flapping cartoon ember bat-wings!
      ctx.fillStyle = lv >= 3 ? '#facc15' : '#fb923c';
      ctx.strokeStyle = '#431407';
      ctx.lineWidth = 1.9;
      ctx.lineJoin = 'round';
      // Left wing
      ctx.beginPath();
      ctx.moveTo(-r * 0.42, r * 0.14);
      ctx.lineTo(-r * 1.38, -r * 0.12 + flap);
      ctx.quadraticCurveTo(-r * 1.08, -r * 0.58 + flap, -r * 0.78, -r * 0.48 + flap * 0.6);
      ctx.lineTo(-r * 0.45, -r * 0.28);
      ctx.closePath();
      // Right wing
      ctx.moveTo(r * 0.42, r * 0.14);
      ctx.lineTo(r * 1.38, -r * 0.12 + flap);
      ctx.quadraticCurveTo(r * 1.08, -r * 0.58 + flap, r * 0.78, -r * 0.48 + flap * 0.6);
      ctx.lineTo(r * 0.45, -r * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Armored crimson-orange drake torso
      const dg = ctx.createRadialGradient(-r * 0.16, r * 0.15, 2, 0, 0, r);
      dg.addColorStop(0, u.hitFlash > 0 ? '#ffffff' : '#fb923c');
      dg.addColorStop(0.6, u.hitFlash > 0 ? '#ffffff' : '#ea580c');
      dg.addColorStop(1, u.hitFlash > 0 ? '#ffffff' : '#9a3412');
      ctx.fillStyle = dg;
      ctx.strokeStyle = '#431407';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.72, r * 0.96, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Golden armored belly plates & curved horns
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.16, r * 0.36, r * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.28, r * 0.38);
      ctx.lineTo(-r * 0.72, -r * 0.22);
      ctx.moveTo(r * 0.28, r * 0.38);
      ctx.lineTo(r * 0.72, -r * 0.22);
      ctx.stroke();

      // Fierce glowing amber eyes
      ctx.fillStyle = '#fef9c3';
      ctx.strokeStyle = '#431407';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(-r * 0.24, r * 0.46, r * 0.16, 0, Math.PI * 2);
      ctx.arc(r * 0.24, r * 0.46, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#7c2d12';
      ctx.beginPath();
      ctx.arc(-r * 0.24, r * 0.49, r * 0.065, 0, Math.PI * 2);
      ctx.arc(r * 0.24, r * 0.49, r * 0.065, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (u.type === 'boss') {
      // COLOSSAL CROWNED KING TITAN BOSS (-3 LIVES!)
      const pulse = 1 + Math.sin(this.time * 7) * 0.055;
      const stomp = Math.sin(u.animPhase * 1.8) * r * 0.16;
      ctx.scale(pulse, pulse);

      // Pulsing magma boss ring
      ctx.fillStyle = 'rgba(239, 68, 68, 0.34)';
      ctx.strokeStyle = lv >= 3 ? '#fb923c' : '#fde047';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Blazing flame mane behind boss at Lv.2+!
      if (lv >= 2) {
        ctx.fillStyle = '#f97316';
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI * 2) / 8 + this.time * 2.2;
          const fr = r * (0.98 + Math.sin(this.time * 12 + k) * 0.12);
          ctx.beginPath();
          ctx.arc(Math.cos(a) * fr * 0.72, Math.sin(a) * fr * 0.72, r * 0.24, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Stomping clawed obsidian feet
      ctx.fillStyle = '#450a0a';
      ctx.strokeStyle = '#1c0a0a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(-r * 0.45, r * 0.8 + stomp, r * 0.26, r * 0.18, 0, 0, Math.PI * 2);
      ctx.ellipse(r * 0.45, r * 0.8 - stomp, r * 0.26, r * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Spiked obsidian shoulder pauldrons with steel horns
      ctx.fillStyle = '#450a0a';
      ctx.strokeStyle = '#1c0a0a';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.arc(-r * 0.86, 0, r * 0.39, 0, Math.PI * 2);
      ctx.arc(r * 0.86, 0, r * 0.39, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Shoulder spikes
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(-r * 1.04, -r * 0.16);
      ctx.lineTo(-r * 1.38, -r * 0.34);
      ctx.lineTo(-r * 0.96, r * 0.12);
      ctx.closePath();
      ctx.moveTo(r * 1.04, -r * 0.16);
      ctx.lineTo(r * 1.38, -r * 0.34);
      ctx.lineTo(r * 0.96, r * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Armored crimson-volcanic Titan hull
      const bg = ctx.createLinearGradient(0, -r, 0, r);
      bg.addColorStop(0, u.hitFlash > 0 ? '#ffffff' : '#ef4444');
      bg.addColorStop(0.55, u.hitFlash > 0 ? '#ffffff' : '#b91c1c');
      bg.addColorStop(1, u.hitFlash > 0 ? '#ffffff' : '#7f1d1d');
      ctx.fillStyle = bg;
      ctx.strokeStyle = '#1c0a0a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-r * 0.88, -r * 0.84, r * 1.76, r * 1.66, r * 0.44);
      ctx.fill();
      ctx.stroke();

      // Glowing molten core furnace chest plate
      const cg = ctx.createRadialGradient(0, r * 0.28, 2, 0, r * 0.28, r * 0.54);
      cg.addColorStop(0, '#fef9c3');
      cg.addColorStop(0.5, '#f97316');
      cg.addColorStop(1, '#991b1b');
      ctx.fillStyle = cg;
      ctx.strokeStyle = '#450a0a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, r * 0.3, r * 0.52, r * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Tusked dragon grin jaw
      ctx.fillStyle = '#450a0a';
      ctx.beginPath();
      ctx.roundRect(-r * 0.42, r * 0.04, r * 0.84, r * 0.2, 4);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-r * 0.32, r * 0.24);
      ctx.lineTo(-r * 0.24, r * 0.02);
      ctx.lineTo(-r * 0.16, r * 0.24);
      ctx.moveTo(r * 0.32, r * 0.24);
      ctx.lineTo(r * 0.24, r * 0.02);
      ctx.lineTo(r * 0.16, r * 0.24);
      ctx.fill();

      // Fierce glowing boss eyes + angry V brow
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#450a0a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(-r * 0.31, -r * 0.16, r * 0.2, 0, Math.PI * 2);
      ctx.arc(r * 0.31, -r * 0.16, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.arc(-r * 0.28, -r * 0.14, r * 0.075, 0, Math.PI * 2);
      ctx.arc(r * 0.28, -r * 0.14, r * 0.075, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1c0a0a';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-r * 0.54, -r * 0.36);
      ctx.lineTo(-r * 0.08, -r * 0.22);
      ctx.moveTo(r * 0.54, -r * 0.36);
      ctx.lineTo(r * 0.08, -r * 0.22);
      ctx.stroke();

      // Gleaming Royal Golden Boss Crown with Ruby & Emerald Jewels!
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.9;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.58, -r * 0.6);
      ctx.lineTo(-r * 0.7, -r * 1.24);
      ctx.lineTo(-r * 0.24, -r * 0.9);
      ctx.lineTo(0, -r * 1.38);
      ctx.lineTo(r * 0.24, -r * 0.9);
      ctx.lineTo(r * 0.7, -r * 1.24);
      ctx.lineTo(r * 0.58, -r * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, -r * 0.84, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(-r * 0.34, -r * 0.78, r * 0.085, 0, Math.PI * 2);
      ctx.arc(r * 0.34, -r * 0.78, r * 0.085, 0, Math.PI * 2);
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
    const tx = px - (dx / len) * ts * 0.34;
    const ty = py - (dy / len) * ts * 0.34;

    ctx.save();
    if (p.towerType === 'coral') {
      // Glowing sun-pearl comet tail
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
      ctx.lineWidth = Math.max(3, ts * 0.12);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(px, py);
      ctx.stroke();

      ctx.fillStyle = '#fef9c3';
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(4, ts * 0.14), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (p.towerType === 'storm') {
      ctx.strokeStyle = 'rgba(165, 180, 252, 0.6)';
      ctx.lineWidth = Math.max(4, ts * 0.16);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(px, py);
      ctx.stroke();

      ctx.fillStyle = '#c4b5fd';
      ctx.strokeStyle = '#312e81';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(5.2, ts * 0.18), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(px, py, Math.max(2.4, ts * 0.085), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.towerType === 'rex') {
      // Blazing volcanic fireball comet!
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.65)';
      ctx.lineWidth = Math.max(6, ts * 0.24);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(px, py);
      ctx.stroke();

      const rad = Math.max(6.5, ts * 0.23);
      const grad = ctx.createRadialGradient(px, py, 1, px, py, rad * 1.45);
      grad.addColorStop(0, '#fef9c3');
      grad.addColorStop(0.5, '#f97316');
      grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, rad * 1.45, 0, Math.PI * 2);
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
          const jitter = Math.sin(this.time * 65 + k * 7) * 7;
          const jx = mx - (dy / len) * jitter;
          const jy = my + (dx / len) * jitter;
          if (k === 0) ctx.moveTo(x0, y0);
          ctx.lineTo(jx, jy);
          ctx.lineTo(x1, y1);
        }
        ctx.stroke();
      };
      ctx.globalAlpha = Math.min(1, inv * 1.25);
      drawArc(6.2, 'rgba(45, 212, 191, 0.72)');
      drawArc(2.6, '#fef9c3');
      // Impact spark flashes on each chained enemy
      for (let k = 1; k < e.points.length; k++) {
        const px = ox + e.points[k].x * ts;
        const py = oy + e.points[k].y * ts;
        ctx.fillStyle = `rgba(153, 246, 228, ${inv})`;
        ctx.beginPath();
        ctx.arc(px, py, ts * 0.26 * (0.6 + t * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (e.kind === 'storm_splash') {
      const r = e.radius * ts * (0.4 + t * 0.65);
      ctx.fillStyle = `rgba(129, 140, 248, ${0.30 * inv})`;
      ctx.strokeStyle = `rgba(224, 231, 255, ${0.92 * inv})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (e.kind === 'rex_hit' || e.kind === 'boss_spawn') {
      const r = e.radius * ts * (0.35 + t * 0.85);
      ctx.fillStyle = `rgba(249, 115, 22, ${0.42 * inv})`;
      ctx.strokeStyle = `rgba(254, 240, 138, ${0.95 * inv})`;
      ctx.lineWidth = 2.6;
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
    const x = ox + p.x * ts;
    const y = oy + p.y * ts - t * (p.isIncome ? 28 : 22);

    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    const fontSize = Math.round((p.isIncome ? 15 : 12) * (p.scale || 1));
    ctx.font = `900 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.lineWidth = 3.5;
    ctx.lineJoin = 'round';
    ctx.strokeText(p.text, x, y);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, x, y);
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
