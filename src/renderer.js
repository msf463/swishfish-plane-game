// SwishFish: The Plane Game — Modernized HiDPI Vector Canvas Renderer (v2 Visual Overhaul)
// Features:
//  - Dynamic Time-of-Day Ocean & Sky Biomes (Tropical Lagoon -> Golden Sunset -> Twilight -> Dawn)
//  - Organic multi-lobe Tropical Islands (Aztec Step-Pyramids, Tiki Villages w/ docks, Coral Reef Atolls, Crater Lagoon, Palm Islets)
//  - Tiny animated sailboats & leaping dolphins in the turquoise ocean + misty parallax low clouds
//  - Volumetric cel-shaded cartoon clouds with blinking & surprised jump-over reactions + dramatic lightning Storm Clouds
//  - Glossy 3D-lit WISHE Plane, Pretty In Pink, Hot Air Balloon, and Unidentified UFO w/ wingtip contrails, shockwaves & Magnet arcs!

import { WORLD_W, WORLD_H, SPACE_WORLD_SCORE } from './constants.js?v=10';

// Polyfill CanvasRenderingContext2D.prototype.roundRect for Safari / iPadOS < 15.4
// Without this, older iPads crash mid-frame inside drawBiplane() and freeze the canvas!
(function ensureCanvasRoundRectPolyfill() {
  const proto =
    typeof CanvasRenderingContext2D !== 'undefined' ? CanvasRenderingContext2D.prototype : null;
  if (!proto || typeof proto.roundRect === 'function') return;
  const parseCorner = (r) => {
    if (typeof r === 'number') {
      const v = Number.isFinite(r) && r > 0 ? r : 0;
      return { x: v, y: v };
    }
    if (r && typeof r === 'object') {
      const rx = Number.isFinite(r.x) && r.x > 0 ? r.x : 0;
      const ry = Number.isFinite(r.y) && r.y > 0 ? r.y : 0;
      return { x: rx, y: ry };
    }
    return { x: 0, y: 0 };
  };
  proto.roundRect = function roundRect(x, y, w, h, radii = 0) {
    if (w < 0) {
      x += w;
      w = -w;
    }
    if (h < 0) {
      y += h;
      h = -h;
    }
    let list;
    if (Array.isArray(radii)) {
      if (radii.length === 0) list = [0, 0, 0, 0];
      else if (radii.length === 1) list = [radii[0], radii[0], radii[0], radii[0]];
      else if (radii.length === 2) list = [radii[0], radii[1], radii[0], radii[1]];
      else if (radii.length === 3) list = [radii[0], radii[1], radii[2], radii[1]];
      else list = [radii[0], radii[1], radii[2], radii[3]];
    } else {
      list = [radii, radii, radii, radii];
    }
    const c = list.map(parseCorner);
    const scaleX = Math.min(
      1,
      w / Math.max(1e-6, c[0].x + c[1].x),
      w / Math.max(1e-6, c[3].x + c[2].x)
    );
    const scaleY = Math.min(
      1,
      h / Math.max(1e-6, c[0].y + c[3].y),
      h / Math.max(1e-6, c[1].y + c[2].y)
    );
    const s = Math.min(scaleX, scaleY);
    const tl = { x: c[0].x * s, y: c[0].y * s };
    const tr = { x: c[1].x * s, y: c[1].y * s };
    const br = { x: c[2].x * s, y: c[2].y * s };
    const bl = { x: c[3].x * s, y: c[3].y * s };

    this.moveTo(x + tl.x, y);
    this.lineTo(x + w - tr.x, y);
    if (tr.x > 0 || tr.y > 0) this.quadraticCurveTo(x + w, y, x + w, y + tr.y);
    this.lineTo(x + w, y + h - br.y);
    if (br.x > 0 || br.y > 0) this.quadraticCurveTo(x + w, y + h, x + w - br.x, y + h);
    this.lineTo(x + bl.x, y + h);
    if (bl.x > 0 || bl.y > 0) this.quadraticCurveTo(x, y + h, x, y + h - bl.y);
    this.lineTo(x, y + tl.y);
    if (tl.x > 0 || tl.y > 0) this.quadraticCurveTo(x, y, x + tl.x, y);
    this.closePath();
    return this;
  };
})();

const ISLAND_TEMPLATES = [
  { type: 'lighthouse', x: 266, y: 125, r: 74, rot: 0.08, seed: 1.1, lobes: 6, flipX: false },
  { type: 'atoll',      x: 88,  y: 355, r: 68, rot: -0.14, seed: 2.4, lobes: 5, flipX: false },
  { type: 'village',    x: 268, y: 590, r: 80, rot: 0.06, seed: 3.7, lobes: 5, flipX: false },
  { type: 'cove',       x: 96,  y: 830, r: 78, rot: -0.09, seed: 4.9, lobes: 6, flipX: false },
  { type: 'volcano',    x: 264, y: 1075, r: 82, rot: 0.1, seed: 6.2, lobes: 5, flipX: false },
  { type: 'pyramid',    x: 96,  y: 1320, r: 80, rot: -0.08, seed: 7.5, lobes: 5, flipX: false },
  { type: 'atoll',      x: 274, y: 1555, r: 66, rot: 0.18, seed: 8.8, lobes: 5, flipX: true },
  { type: 'lighthouse', x: 92,  y: 1785, r: 72, rot: -0.1, seed: 10.1, lobes: 6, flipX: true },
  { type: 'cove',       x: 264, y: 2020, r: 76, rot: 0.11, seed: 11.4, lobes: 6, flipX: true },
  { type: 'village',    x: 94,  y: 2255, r: 78, rot: -0.07, seed: 12.7, lobes: 5, flipX: true },
];
const ISLAND_LOOP_H = 2480;

// Official SwishFish emblem silhouette (normalized [-1, 1], traced from IMG_3694.jpeg) for coin back indentation
const SWISHFISH_COIN_EMBLEM = [
  [0.243, -1.0], [0.382, -0.824], [0.559, -0.5], [0.669, -0.213], [0.676, 0.037],
  [0.772, 0.007], [0.809, 0.213], [0.647, 0.257], [0.581, 0.485], [0.456, 0.713],
  [0.324, 0.853], [0.132, 0.956], [-0.14, 1.0], [-0.294, 0.971], [-0.426, 0.897],
  [-0.596, 0.728], [-0.625, 0.61], [-0.603, 0.456], [-0.596, 0.434], [-0.338, 0.632],
  [-0.235, 0.684], [-0.103, 0.699], [-0.029, 0.676], [0.037, 0.618], [0.088, 0.434],
  [-0.11, 0.412], [-0.132, 0.39], [-0.132, 0.25], [-0.088, 0.206], [0.037, 0.191],
  [0.103, 0.103], [0.103, 0.029], [0.022, -0.103], [-0.081, -0.162], [-0.551, 0.029],
  [-0.699, 0.0], [-0.772, -0.199], [-0.809, -0.434], [-0.493, -0.493], [-0.213, -0.603],
  [0.022, -0.779],
];

const SEA_LIFE = [
  { kind: 'dolphins', x: 215, y: 690, dir: -1, speed: 14 },
  { kind: 'manta', x: 125, y: 920, dir: 1, speed: 7 },
  { kind: 'dolphins', x: 205, y: 1500, dir: 1, speed: 13 },
  { kind: 'manta', x: 240, y: 1840, dir: -1, speed: 6.5 },
];

const SEAGULL_FLOCKS = [
  { x: 110, y: 220, vx: 14, count: 3, seed: 0.4 },
  { x: 245, y: 890, vx: -13, count: 4, seed: 2.1 },
  { x: 160, y: 1590, vx: 12, count: 3, seed: 4.5 },
];

const MIST_CLOUDS = [
  { x: 60, y: 140, r: 44 },
  { x: 290, y: 360, r: 52 },
  { x: 120, y: 560, r: 38 },
  { x: 260, y: 780, r: 48 },
];

const SPACE_LOOP_H = 2640;
const SPACE_STARS = Array.from({ length: 78 }, (_, i) => ({
  x: ((i * 73 + 19) % 346) + 7,
  y: ((i * 139 + 41) % 640),
  r: i % 11 === 0 ? 2.5 : i % 4 === 0 ? 1.65 : i % 2 === 0 ? 1.15 : 0.8,
  depth: i % 5 === 0 ? 0.62 : i % 2 === 0 ? 0.34 : 0.16,
  sparkle: i % 10 === 0,
  color: i % 8 === 0 ? '#fef08a' : i % 6 === 0 ? '#bae6fd' : i % 13 === 0 ? '#f9a8d4' : i % 17 === 0 ? '#a7f3d0' : '#ffffff',
  seed: i * 1.37,
}));

const SPACE_OBJECTS = [
  { kind: 'saturn',    x: 268, y: 170,  size: 148, rot: -0.05, flipX: false, seed: 1.1 },
  { kind: 'astronaut', x: 76,  y: 385,  size: 74,  rot: 0.08,  flipX: false, seed: 2.3 },
  { kind: 'mars',      x: 94,  y: 665,  size: 112, rot: 0.06,  flipX: false, seed: 3.5 },
  { kind: 'satellite', x: 276, y: 900,  size: 86,  rot: -0.10, flipX: false, seed: 4.7 },
  { kind: 'icegiant',  x: 262, y: 1185, size: 136, rot: 0.05,  flipX: false, seed: 5.9 },
  { kind: 'rocket',    x: 84,  y: 1425, size: 78,  rot: 0.0,   flipX: false, seed: 6.4 },
  { kind: 'moon',      x: 272, y: 1685, size: 96,  rot: -0.08, flipX: false, seed: 7.1 },
  { kind: 'astronaut', x: 84,  y: 1935, size: 72,  rot: -0.10, flipX: true,  seed: 8.3 },
  { kind: 'saturn',    x: 96,  y: 2215, size: 134, rot: 0.10,  flipX: true,  seed: 9.5 },
  { kind: 'satellite', x: 266, y: 2450, size: 80,  rot: 0.12,  flipX: true,  seed: 10.7 },
];

const SPACE_COMETS = [
  { seed: 0.5, period: 6.0, speed: 300, angle: 0.62, yStart: 75,  color: '#67e8f9', inner: '#e0f2fe' },
  { seed: 3.1, period: 7.8, speed: 265, angle: 2.48, yStart: 235, color: '#fde047', inner: '#fef9c3' },
  { seed: 5.8, period: 9.2, speed: 315, angle: 0.52, yStart: 415, color: '#c4b5fd', inner: '#f3e8ff' },
];

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpRgb(c1, c2, t) {
  const r = Math.round(lerp(c1[0], c2[0], t));
  const g = Math.round(lerp(c1[1], c2[1], t));
  const b = Math.round(lerp(c1[2], c2[2], t));
  return `rgb(${r},${g},${b})`;
}

// Base Tropical Archipelago stays vibrant & sunny up to 20,000 pts!
// At 20,000+ pts, smoothly transitions to higher-tier worlds (ready for Space & Store backgrounds).
function getBiomePalette(score, jetActive) {
  if (jetActive) {
    return {
      top: [2, 132, 199],
      mid: [14, 165, 233],
      bot: [3, 105, 161],
      sunTint: 'rgba(254, 240, 138, 0.16)',
      warmth: 0.15,
      twilight: 0,
    };
  }
  const s = Math.max(0, score || 0);
  const tropical = { top: [6, 152, 184], mid: [12, 190, 218], bot: [3, 126, 180], warmth: 0, twilight: 0 };
  const sunset = { top: [194, 88, 92], mid: [16, 136, 168], bot: [234, 142, 92], warmth: 1, twilight: 0.15 };
  const twilight = { top: [24, 46, 102], mid: [15, 78, 132], bot: [34, 62, 124], warmth: 0.1, twilight: 1 };
  const dawn = { top: [20, 118, 152], mid: [52, 168, 182], bot: [242, 164, 118], warmth: 0.65, twilight: 0.25 };

  let a = tropical, b = tropical, t = 0;
  if (s < 20000) {
    a = tropical; b = tropical; t = 0;
  } else if (s < 28000) {
    a = tropical; b = sunset; t = (s - 20000) / 8000;
  } else if (s < 38000) {
    a = sunset; b = twilight; t = (s - 28000) / 10000;
  } else if (s < 48000) {
    a = twilight; b = dawn; t = (s - 38000) / 10000;
  } else {
    const cyc = ((s - 48000) / 12000) % 4;
    const arr = [dawn, tropical, sunset, twilight, dawn];
    const idx = Math.floor(cyc);
    a = arr[idx]; b = arr[idx + 1]; t = cyc - idx;
  }

  return {
    top: [lerp(a.top[0], b.top[0], t), lerp(a.top[1], b.top[1], t), lerp(a.top[2], b.top[2], t)],
    mid: [lerp(a.mid[0], b.mid[0], t), lerp(a.mid[1], b.mid[1], t), lerp(a.mid[2], b.mid[2], t)],
    bot: [lerp(a.bot[0], b.bot[0], t), lerp(a.bot[1], b.bot[1], t), lerp(a.bot[2], b.bot[2], t)],
    warmth: lerp(a.warmth, b.warmth, t),
    twilight: lerp(a.twilight, b.twilight, t),
  };
}

export class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false }) || canvas.getContext('2d');
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
    const devMem = typeof navigator !== 'undefined' ? navigator.deviceMemory : undefined;
    const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency : undefined;
    const isLowSpec =
      (typeof devMem === 'number' && devMem <= 2) ||
      /Silk|KF[A-Z0-9]{2,5}|Kindle/i.test(ua) ||
      (/Android/i.test(ua) && typeof cores === 'number' && cores <= 4);
    this._maxDpr = isLowSpec ? 1.0 : 2;
    this.dpr = Math.min(window.devicePixelRatio || 1, this._maxDpr);
    this.islandSprites = {};
    this.boatSprites = {};
    this.spaceSprites = {};
    this.xmasIslandSprites = {};
    this.xmasSpaceSprites = {};
    this.retroIslandSprites = {};
    this.retroSpaceSprites = {};
    this._loadedIslands = false;
    this._loadedXmasIslands = false;
    this._loadedRetroIslands = false;
    this._loadedSpace = false;
    this._loadedXmasSpace = false;
    this._loadedRetroSpace = false;
    this._retroSpriteCanvas = null;
    this._gradCache = null;
    this._coinCache = null;
    this._cloudSpriteCache = null;
    this._sunGlowCache = null;
    this._bonusRoadCache = null;
    this._bonusBorderCache = null;
    this._oceanGradKey = '';
    this._oceanGrad = null;
    this._lowSpecSprites = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
    this._lastBoatTime = 0;
    // Boats are small & shared across Earth; islands & space textures load lazily per active theme/zone
    this._loadBoatSprites();
    this._initBoats();
    this.resize();
  }

  _ensureIslandSprites() {
    if (this._loadedIslands || typeof Image === 'undefined') return;
    this._loadedIslands = true;
    const types = ['pyramid', 'village', 'lighthouse', 'cove', 'volcano', 'atoll'];
    for (const type of types) {
      const img = new Image();
      img.decoding = 'async';
      img.onerror = () => {
        if (!img._triedPng) {
          img._triedPng = true;
          img.src = `assets/art/islands/island-${type}.png`;
        }
      };
      img.src = `assets/art/islands/island-${type}.webp`;
      this.islandSprites[type] = img;
    }
  }

  _ensureXmasIslandSprites() {
    if (this._loadedXmasIslands || typeof Image === 'undefined') return;
    this._loadedXmasIslands = true;
    const map = {
      pyramid: 'castle',
      village: 'village',
      lighthouse: 'lighthouse',
      cove: 'gingerbread',
      volcano: 'workshop',
      atoll: 'snowman',
    };
    for (const [slot, file] of Object.entries(map)) {
      const img = new Image();
      img.decoding = 'async';
      img.onerror = () => {
        if (!img._triedPng) {
          img._triedPng = true;
          img.src = `assets/art/xmas/xmas-${file}.png`;
        }
      };
      img.src = `assets/art/xmas/xmas-${file}.webp`;
      this.xmasIslandSprites[slot] = img;
    }
  }

  _ensureRetroIslandSprites() {
    if (this._loadedRetroIslands || typeof Image === 'undefined') return;
    this._loadedRetroIslands = true;
    const map = {
      pyramid: 'pyramid',
      village: 'village',
      lighthouse: 'lighthouse',
      cove: 'castle',
      volcano: 'volcano',
      atoll: 'palm',
    };
    for (const [slot, file] of Object.entries(map)) {
      const img = new Image();
      img.decoding = 'async';
      img.src = `assets/art/retro/retro-${file}.webp?v=3`;
      this.retroIslandSprites[slot] = img;
    }
  }

  _loadBoatSprites() {
    if (typeof Image === 'undefined') return;
    const types = ['sailboat', 'cruiser', 'pirate'];
    for (const type of types) {
      const img = new Image();
      img.decoding = 'async';
      img.onerror = () => {
        if (!img._triedPng) {
          img._triedPng = true;
          img.src = `assets/art/boats/boat-${type}.png`;
        }
      };
      img.src = `assets/art/boats/boat-${type}.webp`;
      this.boatSprites[type] = img;
    }
  }

  _ensureSpaceSprites() {
    if (this._loadedSpace || typeof Image === 'undefined') return;
    this._loadedSpace = true;
    const types = ['saturn', 'mars', 'icegiant', 'moon', 'astronaut', 'satellite', 'rocket'];
    for (const type of types) {
      const img = new Image();
      img.decoding = 'async';
      img.onerror = () => {
        if (!img._triedPng) {
          img._triedPng = true;
          img.src = `assets/art/space/space-${type}.png`;
        }
      };
      img.src = `assets/art/space/space-${type}.webp`;
      this.spaceSprites[type] = img;
    }
  }

  _ensureXmasSpaceSprites() {
    if (this._loadedXmasSpace || typeof Image === 'undefined') return;
    this._loadedXmasSpace = true;
    const types = ['saturn', 'mars', 'icegiant', 'moon', 'astronaut', 'satellite', 'rocket'];
    for (const type of types) {
      const img = new Image();
      img.decoding = 'async';
      img.onerror = () => {
        if (!img._triedPng) {
          img._triedPng = true;
          img.src = `assets/art/xmas/space-xmas-${type}.png`;
        }
      };
      img.src = `assets/art/xmas/space-xmas-${type}.webp`;
      this.xmasSpaceSprites[type] = img;
    }
  }

  _ensureRetroSpaceSprites() {
    if (this._loadedRetroSpace || typeof Image === 'undefined') return;
    this._loadedRetroSpace = true;
    const types = ['saturn', 'mars', 'icegiant', 'moon', 'astronaut', 'satellite', 'rocket'];
    for (const type of types) {
      const img = new Image();
      img.decoding = 'async';
      img.src = `assets/art/retro/space-retro-${type}.webp`;
      this.retroSpaceSprites[type] = img;
    }
  }

  _initBoats() {
    // 6 miniature to-scale boats spread across the 2480px archipelago loop
    const defs = [
      { type: 'sailboat', x: 182, y: 240,  size: 30, baseSpeed: 13.5, heading: 0.7 },
      { type: 'cruiser',  x: 175, y: 690,  size: 27, baseSpeed: 17.0, heading: -0.9 },
      { type: 'pirate',   x: 206, y: 920,  size: 33, baseSpeed: 12.0, heading: 2.2 },
      { type: 'sailboat', x: 192, y: 1420, size: 29, baseSpeed: 14.0, heading: -1.4 },
      { type: 'cruiser',  x: 165, y: 1875, size: 27, baseSpeed: 16.5, heading: 1.1 },
      { type: 'pirate',   x: 195, y: 2150, size: 32, baseSpeed: 12.5, heading: -2.1 },
    ];
    this.boats = defs.map((d, idx) => {
      const startApproach = idx % 3 === 1;
      const islIdx = idx % ISLAND_TEMPLATES.length;
      const dock = startApproach ? this._getIslandDockSpot(ISLAND_TEMPLATES[islIdx]) : null;
      return {
        ...d,
        seed: idx * 2.31 + 0.7,
        speed: d.baseSpeed,
        state: startApproach ? 'approach' : 'roam',
        targetX: dock ? dock.x : Math.max(36, Math.min(WORLD_W - 36, d.x + (idx % 2 === 0 ? 75 : -75))),
        targetY: dock ? dock.y : (d.y + 120) % ISLAND_LOOP_H,
        targetIslandIdx: islIdx,
        lastDockedIdx: -1,
        stateTimer: 5 + idx * 1.6,
        wake: [],
        wakeAccum: 0,
      };
    });
  }

  resize() {
    const nextDpr = Math.min(window.devicePixelRatio || 1, this._maxDpr);
    const nextW = Math.round(WORLD_W * nextDpr);
    const nextH = Math.round(WORLD_H * nextDpr);
    if (this.dpr === nextDpr && this.canvas.width === nextW && this.canvas.height === nextH) return;
    this.dpr = nextDpr;
    this.canvas.width = nextW;
    this.canvas.height = nextH;
    this._gradCache = null;
    this._oceanGradKey = '';
    this._oceanGrad = null;
    if (this.ctx && 'imageSmoothingQuality' in this.ctx) {
      this.ctx.imageSmoothingQuality = this.dpr <= 1.05 ? 'low' : 'medium';
    }
  }

  setDprCap(cap) {
    const clamped = Math.max(0.85, Math.min(2, cap));
    if (clamped >= this._maxDpr) return false;
    this._maxDpr = clamped;
    this.resize();
    return true;
  }

  // On low-DPR tablets, pre-downscale 420-512px sprites once onto crisp 240px offscreen canvases (4x less texture cache thrash)
  _getDrawSprite(sprite, maxPx = 240) {
    if (this.dpr > 1.05 || !this._lowSpecSprites || typeof document === 'undefined') return sprite;
    if (sprite.naturalWidth <= maxPx + 40) return sprite;
    let cached = this._lowSpecSprites.get(sprite);
    if (cached) return cached;
    const c = document.createElement('canvas');
    c.width = maxPx;
    c.height = maxPx;
    const sctx = c.getContext('2d');
    sctx.imageSmoothingEnabled = true;
    sctx.drawImage(sprite, 0, 0, maxPx, maxPx);
    this._lowSpecSprites.set(sprite, c);
    return c;
  }

  _getCloudSpriteCache() {
    if (this._cloudSpriteCache) return this._cloudSpriteCache;
    if (typeof document === 'undefined') return null;

    const scale = 2;
    const baseW = 84;
    const baseH = 58;
    const baseR = Math.min(baseW, baseH) * 0.34;
    const padX = 62;
    const padY = 44;

    const makeCloud = (mode) => {
      const c = document.createElement('canvas');
      c.width = padX * 2 * scale;
      c.height = padY * 2 * scale;
      const g = c.getContext('2d');
      g.scale(scale, scale);
      g.translate(padX, padY);

      const isStorm = mode === 'stormIdle' || mode === 'stormCharge' || mode === 'stormStrike';
      const puffs = isStorm
        ? [
            { x: -baseW * 0.29, y: baseH * 0.05, r: baseR * 0.88 },
            { x: -baseW * 0.12, y: -baseH * 0.17, r: baseR * 1.04 },
            { x: baseW * 0.15, y: -baseH * 0.14, r: baseR * 0.98 },
            { x: baseW * 0.31, y: baseH * 0.06, r: baseR * 0.86 },
            { x: baseW * 0.1, y: baseH * 0.17, r: baseR * 0.88 },
            { x: -baseW * 0.14, y: baseH * 0.17, r: baseR * 0.87 },
          ]
        : [
            { x: -baseW * 0.29, y: baseH * 0.05, r: baseR * 0.86 },
            { x: -baseW * 0.13, y: -baseH * 0.17, r: baseR * 1.04 },
            { x: baseW * 0.15, y: -baseH * 0.14, r: baseR * 0.98 },
            { x: baseW * 0.31, y: baseH * 0.06, r: baseR * 0.84 },
            { x: baseW * 0.11, y: baseH * 0.17, r: baseR * 0.88 },
            { x: -baseW * 0.13, y: baseH * 0.17, r: baseR * 0.86 },
          ];

      if (isStorm) {
        const striking = mode === 'stormStrike';
        const charging = mode === 'stormCharge';
        g.fillStyle = '#070b14';
        for (const p of puffs) { g.beginPath(); g.arc(p.x, p.y, p.r + 3.2, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = striking ? '#312e81' : '#1e293b';
        for (const p of puffs) { g.beginPath(); g.arc(p.x, p.y + 1.2, p.r, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = striking ? '#475569' : '#334155';
        for (const p of puffs) { g.beginPath(); g.arc(p.x - 1.4, p.y - 1.4, p.r * 0.88, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = striking ? '#cbd5e1' : charging ? '#94a3b8' : '#64748b';
        for (const p of puffs) { g.beginPath(); g.arc(p.x - 2.4, p.y - 3.4, p.r * 0.68, 0, Math.PI * 2); g.fill(); }
        g.strokeStyle = striking ? 'rgba(254, 240, 138, 0.78)' : 'rgba(203, 213, 225, 0.45)';
        g.lineWidth = 2.4;
        g.lineCap = 'round';
        g.beginPath();
        g.arc(puffs[1].x, puffs[1].y, puffs[1].r * 0.68, Math.PI * 1.12, Math.PI * 1.54);
        g.stroke();
      } else {
        const warm = mode === 'warm';
        g.fillStyle = '#0d253f';
        for (const p of puffs) { g.beginPath(); g.arc(p.x, p.y, p.r + 3.0, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = warm ? '#fdba74' : '#b7d8ee';
        for (const p of puffs) { g.beginPath(); g.arc(p.x, p.y + 1.2, p.r, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = warm ? '#ffedd5' : '#e2f2fc';
        for (const p of puffs) { g.beginPath(); g.arc(p.x - 0.8, p.y - 1.4, p.r * 0.92, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = '#ffffff';
        for (const p of puffs) { g.beginPath(); g.arc(p.x - 1.8, p.y - 3.6, p.r * 0.78, 0, Math.PI * 2); g.fill(); }
        g.strokeStyle = 'rgba(255, 255, 255, 0.92)';
        g.lineWidth = Math.max(2.2, baseR * 0.15);
        g.lineCap = 'round';
        g.beginPath();
        g.arc(puffs[1].x, puffs[1].y, puffs[1].r * 0.72, Math.PI * 1.12, Math.PI * 1.56);
        g.stroke();
        g.lineWidth = Math.max(1.8, baseR * 0.11);
        g.beginPath();
        g.arc(puffs[2].x, puffs[2].y, puffs[2].r * 0.68, Math.PI * 1.18, Math.PI * 1.52);
        g.stroke();
      }
      return c;
    };

    const haloPad = 70;
    const haloC = document.createElement('canvas');
    haloC.width = haloPad * 2;
    haloC.height = haloPad * 2;
    const hctx = haloC.getContext('2d');
    const hg = hctx.createRadialGradient(haloPad, haloPad, 10, haloPad, haloPad, 66);
    hg.addColorStop(0, 'rgba(254, 240, 138, 0.52)');
    hg.addColorStop(0.65, 'rgba(250, 204, 21, 0.2)');
    hg.addColorStop(1, 'rgba(254, 240, 138, 0)');
    hctx.fillStyle = hg;
    hctx.beginPath();
    hctx.arc(haloPad, haloPad, 66, 0, Math.PI * 2);
    hctx.fill();

    this._cloudSpriteCache = {
      baseW,
      baseH,
      padX,
      padY,
      cool: makeCloud('cool'),
      warm: makeCloud('warm'),
      stormIdle: makeCloud('stormIdle'),
      stormCharge: makeCloud('stormCharge'),
      stormStrike: makeCloud('stormStrike'),
      jumpHalo: haloC,
    };
    return this._cloudSpriteCache;
  }

  _getSunGlowCache() {
    if (this._sunGlowCache) return this._sunGlowCache;
    if (typeof document === 'undefined') return null;
    const size = 128;
    const makeGlow = (color) => {
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const g = c.getContext('2d');
      const rad = g.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
      rad.addColorStop(0, color);
      rad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      g.fillStyle = rad;
      g.fillRect(0, 0, size, size);
      return c;
    };
    this._sunGlowCache = {
      day: makeGlow('rgba(254, 249, 195, 0.12)'),
      warm: makeGlow('rgba(253, 186, 116, 0.22)'),
      twilight: makeGlow('rgba(125, 211, 252, 0.08)'),
    };
    return this._sunGlowCache;
  }

  _getGradCache(ctx) {
    if (this._gradCache && this._gradCache.ctx === ctx) return this._gradCache;
    const snowyOcean = ctx.createLinearGradient(0, 0, 0, WORLD_H);
    snowyOcean.addColorStop(0, '#1e5b8c');
    snowyOcean.addColorStop(0.5, '#2b7db8');
    snowyOcean.addColorStop(1, '#164672');

    const snowyAurora = ctx.createLinearGradient(0, 40, WORLD_W, WORLD_H * 0.65);
    snowyAurora.addColorStop(0, 'rgba(52, 211, 153, 0.0)');
    snowyAurora.addColorStop(0.32, 'rgba(52, 211, 153, 0.085)');
    snowyAurora.addColorStop(0.58, 'rgba(125, 211, 252, 0.11)');
    snowyAurora.addColorStop(0.82, 'rgba(167, 139, 250, 0.075)');
    snowyAurora.addColorStop(1, 'rgba(52, 211, 153, 0.0)');

    const spaceNormal = ctx.createLinearGradient(0, 0, 0, WORLD_H);
    spaceNormal.addColorStop(0, '#05081d');
    spaceNormal.addColorStop(0.32, '#101442');
    spaceNormal.addColorStop(0.68, '#1b144f');
    spaceNormal.addColorStop(1, '#091638');

    const spaceXmas = ctx.createLinearGradient(0, 0, 0, WORLD_H);
    spaceXmas.addColorStop(0, '#040a1f');
    spaceXmas.addColorStop(0.32, '#0a1c3a');
    spaceXmas.addColorStop(0.68, '#131845');
    spaceXmas.addColorStop(1, '#071b30');

    const mwNormal = ctx.createLinearGradient(0, -155, 0, 155);
    mwNormal.addColorStop(0, 'rgba(99, 102, 241, 0)');
    mwNormal.addColorStop(0.35, 'rgba(99, 102, 241, 0.14)');
    mwNormal.addColorStop(0.5, 'rgba(56, 189, 248, 0.18)');
    mwNormal.addColorStop(0.68, 'rgba(192, 132, 252, 0.14)');
    mwNormal.addColorStop(1, 'rgba(192, 132, 252, 0)');

    const mwXmas = ctx.createLinearGradient(0, -155, 0, 155);
    mwXmas.addColorStop(0, 'rgba(52, 211, 153, 0)');
    mwXmas.addColorStop(0.28, 'rgba(52, 211, 153, 0.22)');
    mwXmas.addColorStop(0.5, 'rgba(250, 204, 21, 0.14)');
    mwXmas.addColorStop(0.72, 'rgba(244, 63, 94, 0.18)');
    mwXmas.addColorStop(1, 'rgba(56, 189, 248, 0)');

    const bonusSkyNormal = ctx.createLinearGradient(0, 0, 0, WORLD_H);
    bonusSkyNormal.addColorStop(0, '#070a26');
    bonusSkyNormal.addColorStop(0.32, '#141148');
    bonusSkyNormal.addColorStop(0.68, '#291566');
    bonusSkyNormal.addColorStop(1, '#152554');

    const bonusSkyXmas = ctx.createLinearGradient(0, 0, 0, WORLD_H);
    bonusSkyXmas.addColorStop(0, '#040c24');
    bonusSkyXmas.addColorStop(0.35, '#0b254a');
    bonusSkyXmas.addColorStop(0.7, '#114b52');
    bonusSkyXmas.addColorStop(1, '#1e1b4b');

    const bonusBarRainbow = ctx.createLinearGradient(-86, 0, 86, 0);
    bonusBarRainbow.addColorStop(0, '#ff3b6b');
    bonusBarRainbow.addColorStop(0.22, '#fb923c');
    bonusBarRainbow.addColorStop(0.45, '#fde047');
    bonusBarRainbow.addColorStop(0.68, '#4ade80');
    bonusBarRainbow.addColorStop(0.86, '#38bdf8');
    bonusBarRainbow.addColorStop(1, '#c084fc');

    const makeCoinEdge = (r) => {
      const g = ctx.createLinearGradient(0, -r, 0, r);
      g.addColorStop(0, '#fef08a');
      g.addColorStop(0.25, '#f59e0b');
      g.addColorStop(0.65, '#b45309');
      g.addColorStop(1, '#78350f');
      return g;
    };

    this._gradCache = {
      ctx,
      snowyOcean,
      snowyAurora,
      spaceNormal,
      spaceXmas,
      mwNormal,
      mwXmas,
      bonusSkyNormal,
      bonusSkyXmas,
      bonusBarRainbow,
      smallCoinEdge: makeCoinEdge(14.8),
      bigCoinEdge: makeCoinEdge(19.5),
      portalCoinEdge: makeCoinEdge(23.5),
    };
    return this._gradCache;
  }

  render(state) {
    const ctx = this.ctx;
    ctx.save();
    try {
    ctx.scale(this.dpr, this.dpr);

    if (state.screenShake > 0.01) {
      const mag = state.screenShake * 7.5;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    const biome = getBiomePalette(state.score, state.jetActive);
    const spaceFactor = Math.max(0, Math.min(1, state.spaceFactor || 0));
    const bonusFactor = Math.max(0, Math.min(1, state.bonusFactor || 0));
    const earthAlpha = 1 - spaceFactor;
    const isXmas = Boolean(state.isChristmas);
    const isRetro = Boolean(state.isRetro);

    // Lazy-load only the textures needed for the active theme & zone (saves ~65% GPU RAM on low-memory tablets)
    if (
      bonusFactor < 0.99 &&
      (earthAlpha > 0.01 || (state.ufoReverseWorld && (state.score || 0) >= SPACE_WORLD_SCORE - 2500))
    ) {
      if (isRetro) this._ensureRetroIslandSprites();
      else if (isXmas) this._ensureXmasIslandSprites();
      else this._ensureIslandSprites();
    }
    if (bonusFactor < 0.99 && (spaceFactor > 0 || (!state.ufoReverseWorld && (state.score || 0) >= SPACE_WORLD_SCORE - 2500))) {
      if (isRetro) this._ensureRetroSpaceSprites();
      else if (isXmas) this._ensureXmasSpaceSprites();
      else this._ensureSpaceSprites();
    }

    // 1. Dynamic Ocean + Islands (skip completely while fully inside Cloud Bonus World for max FPS!)
    if (bonusFactor < 0.99 && earthAlpha > 0.01) {
      if (isRetro) {
        this.drawRetroOcean(ctx, state.waterOffset, state.time);
      } else if (isXmas) {
        this.drawSnowyOcean(ctx, state.waterOffset, state.islandOffset, state.time);
      } else {
        this.drawOcean(ctx, state.waterOffset, state.time, biome);
      }
      ctx.save();
      ctx.globalAlpha = earthAlpha;
      if (!isXmas && !isRetro) this.drawSeaLife(ctx, state.islandOffset, state.time);
      this.drawIslands(ctx, state.islandOffset, state.time, biome, isXmas, isRetro);
      this.drawBoats(ctx, state.islandOffset, state.time, isXmas, isRetro);
      if (!isRetro) {
        this.drawSeagulls(ctx, state.islandOffset, state.time, isXmas);
        this.drawMistClouds(ctx, state.islandOffset * 1.45, biome);
      }
      ctx.restore();
    }

    // 1b. Outer Space Deep Cosmos (twinkling stars, nebulae, comic planets, comets, astronauts, satellites!)
    if (bonusFactor < 0.99 && spaceFactor > 0.01) {
      this.drawSpaceWorld(ctx, state.islandOffset, state.time, spaceFactor, state.spaceWarpTimer || 0, isXmas, isRetro);
    }

    // 1c. Dreamy Golden Cloud Bonus World Backdrop (when inside Portal World!)
    if (bonusFactor > 0.01) {
      this.drawBonusWorld(ctx, state, bonusFactor, isXmas);
    }

    // 3. Cloud Shadows cast onto the ocean below (fades out cleanly in Outer Space or Bonus World!)
    if (bonusFactor < 0.5 && earthAlpha > 0.05) {
      ctx.save();
      ctx.globalAlpha = earthAlpha * (1 - bonusFactor * 2);
      for (const ent of state.entities) {
        if (ent.kind === 'cloud' || ent.kind === 'storm' || ent.kind === 'alien') {
          this.drawEntityShadow(ctx, ent);
        }
      }
      ctx.restore();
    }

    // 4. Magnetic Golden Energy Ribbons (when Coin Magnet is pulling tokens!)
    if (state.magnetActive) {
      this.drawMagnetBeams(ctx, state);
    }

    // 5. Collectibles & Power-Ups + Active Alien Laser Bolts (cull offscreen pickups for 60fps on tablets)
    for (const ent of state.entities) {
      if (ent.y < -80 || ent.y > WORLD_H + 80) continue;
      if (ent.kind === 'laser') {
        this.drawAlienLaser(ctx, ent, state.time, isXmas, isRetro);
      } else if (ent.kind !== 'cloud' && ent.kind !== 'storm' && ent.kind !== 'alien') {
        this.drawPickup(ctx, ent, state.time, isXmas, isRetro);
      }
    }

    // 6. Clouds / Storm (Blizzard) Clouds / Falling Alien Clouds below player when jumping / jet-jumping
    const playerAboveClouds = state.player.isJumping || state.jetActive;
    if (playerAboveClouds) {
      for (const ent of state.entities) {
        if (ent.kind === 'cloud') this.drawCloud(ctx, ent, state.time, biome, spaceFactor, state.player, isXmas, isRetro);
        else if (ent.kind === 'storm') this.drawStormCloud(ctx, ent, state.time, spaceFactor, isXmas, isRetro);
        else if (ent.kind === 'alien') this.drawAlienCloud(ctx, ent, state.time, isXmas, isRetro);
      }
    }

    // 7. Wingtip Contrails / Sleigh Stardust / Pixel Embers & Expanding Shockwave Rings
    this.drawTrails(ctx, state.trails || [], isRetro || state.characterId === 'Dragon');
    this.drawShockwaves(ctx, state.shockwaves || [], isRetro);

    // 8. Player Craft
    if (!state.player.hidden) {
      this.drawPlayer(ctx, state);
    }

    // 9. Clouds / Storm (Blizzard) Clouds / Falling Alien Clouds above normal-altitude player
    if (!playerAboveClouds) {
      for (const ent of state.entities) {
        if (ent.kind === 'cloud') this.drawCloud(ctx, ent, state.time, biome, spaceFactor, state.player, isXmas, isRetro);
        else if (ent.kind === 'storm') this.drawStormCloud(ctx, ent, state.time, spaceFactor, isXmas, isRetro);
        else if (ent.kind === 'alien') this.drawAlienCloud(ctx, ent, state.time, isXmas, isRetro);
      }
    }

    // 9b. Gentle Animated Falling Snowflakes in Christmas Theme (drifting softly as starlight snow in space too!)
    if (isXmas) {
      this.drawSnowfall(ctx, state.time, Math.max(earthAlpha, spaceFactor * 0.48, bonusFactor * 0.65));
    }

    // 10. Jet Jump / Space Warp speed lines, Wind Gust vortex streaks, Subtle Sun Glare
    if (state.jetActive || (state.spaceWarpTimer || 0) > 0.25) {
      this.drawSpeedLines(ctx, state.time);
    }
    if (state.windEffectTimer > 0) this.drawWindStreaks(ctx, state.windEffectTimer, state.time);
    if (!isRetro && bonusFactor < 0.8 && earthAlpha > 0.05) {
      ctx.save();
      ctx.globalAlpha = earthAlpha * (1 - bonusFactor);
      this.drawAtmosphericGlow(ctx, biome, state.time);
      ctx.restore();
    }

    // 10b. Dramatic Outer Space Launch / UFO Planet Arrival Banner (non-blocking)
    if (!state.bonusActive && (state.spaceWarpTimer || 0) > 0) {
      this.drawSpaceBanner(ctx, state.spaceWarpTimer, state.time, isXmas, isRetro, state.spaceBannerMode || 'space');
    }

    // 10c. Cloud Bonus World Timer Pill & Exit Summary Banner!
    if (state.bonusActive) {
      this.drawBonusHudOverlay(ctx, state, isXmas);
    } else if (state.bonusSummary && state.bonusSummary.timer > 0) {
      this.drawBonusSummaryBanner(ctx, state.bonusSummary, state.time);
    }

    // 11. Particles & Floating Score Popups
    this.drawParticles(ctx, state.particles, isRetro);
    this.drawPopups(ctx, state.popups, isRetro);

    // 12. Crash Zooming Cloud (handles normal, festive holiday, retro pixel, or alien cloud!)
    if (state.crashingCloud) {
      if (state.crashingCloud.kind === 'alien') {
        this.drawAlienCloud(ctx, state.crashingCloud, state.time, isXmas, isRetro);
      } else {
        this.drawCloud(ctx, state.crashingCloud, state.time, biome, spaceFactor, null, isXmas, isRetro);
      }
    }

    // 13. Screen Flash (Lightning jolt / crash white fade)
    if (state.flashAlpha > 0.01) {
      ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, state.flashAlpha)})`;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }

    } finally {
      ctx.restore();
    }
  }

  drawSpaceWorld(ctx, islandOffset, time, spaceFactor, spaceWarpTimer, isXmas = false, isRetro = false) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, spaceFactor);
    const gc = this._getGradCache(ctx);

    if (isRetro) {
      // Pure 1980s NES Arcade Deep-Space Black-Indigo + Crisp Pixel Starfield!
      ctx.fillStyle = '#050819';
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      // Subtle stepped 8-bit nebula scan bands
      const bandScroll = Math.floor((islandOffset * 0.16) % 240);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.05)';
      for (let by = -240 + bandScroll; by < WORLD_H + 80; by += 120) {
        ctx.fillRect(0, by, WORLD_W, 28);
      }
      const retroCols = ['#ffffff', '#38bdf8', '#fde047', '#f472b6', '#4ade80'];
      for (let si = 0; si < SPACE_STARS.length; si++) {
        const st = SPACE_STARS[si];
        const sy = Math.floor((((st.y + islandOffset * st.depth) % (WORLD_H + 20)) - 10) / 2) * 2;
        const sx = Math.floor(st.x / 2) * 2;
        const blink = Math.sin(time * 4.2 + st.seed) > -0.35;
        if (!blink) continue;
        const sz = st.sparkle ? 4 : st.r > 1.3 ? 3 : 2;
        ctx.fillStyle = retroCols[si % retroCols.length];
        ctx.globalAlpha = spaceFactor * (st.sparkle ? 0.95 : 0.78);
        ctx.fillRect(sx, sy, sz, sz);
        if (st.sparkle) {
          ctx.fillRect(sx - 2, sy + 1, 8, 2);
          ctx.fillRect(sx + 1, sy - 2, 2, 8);
        }
      }
      ctx.globalAlpha = Math.min(1, spaceFactor);
      const objScroll = ((islandOffset * 0.72) % SPACE_LOOP_H + SPACE_LOOP_H) % SPACE_LOOP_H;
      for (const obj of SPACE_OBJECTS) {
        const oy = ((obj.y + objScroll) % SPACE_LOOP_H) - 120;
        if (oy < -120 || oy > WORLD_H + 120) continue;
        this._drawSpaceObject(ctx, obj, obj.x, oy, time, false, true);
      }
      ctx.restore();
      return;
    }

    // 1. Rich Comic-Book Deep Cosmos Gradient (Midnight Northern-Lights Indigo-Pine in Christmas Theme!)
    ctx.fillStyle = isXmas ? gc.spaceXmas : gc.spaceNormal;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // 2. Swirling Comic Milky Way Galactic Dust Band (or Shimmering Cosmic Aurora Borealis in Christmas Theme!)
    ctx.save();
    const mwScroll = (islandOffset * 0.14) % 880;
    ctx.translate(WORLD_W * 0.5, ((mwScroll) % 880) - 180);
    ctx.rotate(-0.42);
    ctx.fillStyle = isXmas ? gc.mwXmas : gc.mwNormal;
    ctx.fillRect(-320, -155, 640, 310);
    ctx.restore();

    const nebScroll = (islandOffset * 0.22) % 920;
    const nebulae = isXmas
      ? [
          { x: 68,  y: ((140 + nebScroll) % 920) - 140, r: 175, col: 'rgba(16, 185, 129, 0.24)' },
          { x: 300, y: ((465 + nebScroll) % 920) - 140, r: 180, col: 'rgba(239, 68, 68, 0.20)' },
          { x: 155, y: ((775 + nebScroll) % 920) - 140, r: 165, col: 'rgba(250, 204, 21, 0.16)' },
        ]
      : [
          { x: 68,  y: ((140 + nebScroll) % 920) - 140, r: 165, col: 'rgba(139, 92, 246, 0.24)' },
          { x: 300, y: ((465 + nebScroll) % 920) - 140, r: 175, col: 'rgba(6, 182, 212, 0.21)' },
          { x: 155, y: ((775 + nebScroll) % 920) - 140, r: 155, col: 'rgba(236, 72, 153, 0.17)' },
        ];
    for (const nb of nebulae) {
      const ng = ctx.createRadialGradient(nb.x, nb.y, 10, nb.x, nb.y, nb.r);
      ng.addColorStop(0, nb.col);
      ng.addColorStop(0.55, nb.col.replace(/0\.\d+\)/, '0.07)'));
      ng.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = ng;
      ctx.beginPath();
      ctx.arc(nb.x, nb.y, nb.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Multi-layer Twinkling Parallax Starfield (3 depth tiers + 4-point comic holiday sparkles!)
    const xmasStarColors = ['#fde047', '#ffffff', '#86efac', '#fca5a5', '#bae6fd'];
    for (let si = 0; si < SPACE_STARS.length; si++) {
      const st = SPACE_STARS[si];
      const sy = ((st.y + islandOffset * st.depth) % (WORLD_H + 20)) - 10;
      const tw = 0.42 + 0.58 * Math.sin(time * 3.6 + st.seed);
      const col = isXmas ? xmasStarColors[si % xmasStarColors.length] : st.color;
      ctx.globalAlpha = spaceFactor * tw;
      if (st.sparkle) {
        const sr = st.r * (1.75 + tw * 0.8);
        this._drawSparkleTwinkle(ctx, st.x, sy, sr, col);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(st.x, sy, st.r * 0.55, 0, Math.PI * 2);
        ctx.fill();
      } else {
        if (st.r > 1.5) {
          ctx.fillStyle = col;
          ctx.globalAlpha = spaceFactor * tw * 0.28;
          ctx.beginPath();
          ctx.arc(st.x, sy, st.r * 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = spaceFactor * tw;
        }
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(st.x, sy, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = Math.min(1, spaceFactor);

    // 4. Upgraded Cel-Shaded Comic Comets (Star-of-Wonder Gold, Candy Red & Aurora Mint in Christmas Theme!)
    const xmasCometColors = ['#fde047', '#fb7185', '#4ade80'];
    for (let ci = 0; ci < SPACE_COMETS.length; ci++) {
      const cm = SPACE_COMETS[ci];
      const cyc = (time + cm.seed) % cm.period;
      if (cyc < 1.95) {
        const cmColor = isXmas ? xmasCometColors[ci % xmasCometColors.length] : cm.color;
        const dist = cyc * cm.speed;
        const fromLeft = Math.cos(cm.angle) >= 0;
        const startX = fromLeft ? -55 : WORLD_W + 55;
        const cx = startX + Math.cos(cm.angle) * dist;
        const cy = cm.yStart + Math.sin(cm.angle) * dist;
        const tailLen = 96;
        const dx = Math.cos(cm.angle);
        const dy = Math.sin(cm.angle);
        const px = -dy;
        const py = dx;
        const tx = cx - dx * tailLen;
        const ty = cy - dy * tailLen;

        // Soft glowing tapered comet tail cone
        const cg = ctx.createLinearGradient(cx, cy, tx, ty);
        cg.addColorStop(0, '#ffffff');
        cg.addColorStop(0.22, cmColor);
        cg.addColorStop(0.65, cmColor + '55');
        cg.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.moveTo(cx + px * 5.2, cy + py * 5.2);
        ctx.lineTo(tx, ty);
        ctx.lineTo(cx - px * 5.2, cy - py * 5.2);
        ctx.closePath();
        ctx.fill();

        // Crisp inner bright streak
        ctx.strokeStyle = isXmas ? '#fef9c3' : (cm.inner || '#ffffff');
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx - dx * tailLen * 0.55, cy - dy * tailLen * 0.55);
        ctx.stroke();

        // Trailing tiny stardust sparkles along the tail
        for (let s = 1; s <= 3; s++) {
          const frac = s * 0.24;
          const jitter = Math.sin(time * 18 + cm.seed + s * 2.1) * 4.2;
          const sx = cx - dx * tailLen * frac + px * jitter;
          const sy = cy - dy * tailLen * frac + py * jitter;
          this._drawSparkleTwinkle(ctx, sx, sy, 3.6 - s * 0.6, cmColor);
        }

        // Bold comic-outlined glowing icy comet head
        const hg = ctx.createRadialGradient(cx, cy, 1, cx, cy, 13);
        hg.addColorStop(0, '#ffffff');
        hg.addColorStop(0.45, cmColor);
        hg.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = hg;
        ctx.beginPath(); ctx.arc(cx, cy, 13, 0, Math.PI * 2); ctx.fill();

        ctx.fillStyle = '#0b1536';
        ctx.beginPath(); ctx.arc(cx, cy, 6.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = cmColor;
        ctx.beginPath(); ctx.arc(cx, cy, 4.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(cx - 1.0, cy - 1.0, 2.3, 0, Math.PI * 2); ctx.fill();
      }
    }

    // 5. Scrolling Studio Comic-Book Planets, Moons, Astronauts, Satellites & Rockets (Holiday Editions in Christmas Mode!)
    const objScroll = ((islandOffset * 0.72) % SPACE_LOOP_H + SPACE_LOOP_H) % SPACE_LOOP_H;
    for (const obj of SPACE_OBJECTS) {
      const oy = ((obj.y + objScroll) % SPACE_LOOP_H) - 120;
      if (oy < -120 || oy > WORLD_H + 120) continue;
      this._drawSpaceObject(ctx, obj, obj.x, oy, time, isXmas);
    }

    // 6. Detailed Receding Comic Earth Globe Horizon during Blast-Off Transition (Snow-Capped Polar Earth in Christmas Mode!)
    if (spaceWarpTimer > 0) {
      const prog = 1 - Math.min(1, spaceWarpTimer / 2.8);
      const earthY = WORLD_H + 145 + prog * 345;
      const earthR = 395;
      ctx.save();
      // Luminous turquoise-cyan atmospheric outer glow
      const atmo = ctx.createRadialGradient(WORLD_W / 2, earthY, earthR * 0.88, WORLD_W / 2, earthY, earthR * 1.16);
      atmo.addColorStop(0, isXmas ? 'rgba(52, 211, 153, 0.88)' : 'rgba(14, 165, 233, 0.94)');
      atmo.addColorStop(0.55, 'rgba(56, 189, 248, 0.48)');
      atmo.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = atmo;
      ctx.beginPath();
      ctx.arc(WORLD_W / 2, earthY, earthR * 1.16, 0, Math.PI * 2);
      ctx.fill();

      // Clipped vibrant ocean + stylized comic continents + swirling white cloud wisps!
      ctx.save();
      ctx.beginPath();
      ctx.arc(WORLD_W / 2, earthY, earthR * 0.94, 0, Math.PI * 2);
      ctx.clip();

      const og = ctx.createRadialGradient(WORLD_W * 0.42, earthY - earthR * 0.85, 20, WORLD_W / 2, earthY, earthR);
      og.addColorStop(0, isXmas ? '#2b7db8' : '#38bdf8');
      og.addColorStop(0.55, isXmas ? '#1e5b8c' : '#0284c7');
      og.addColorStop(1, isXmas ? '#0f2d4d' : '#0369a1');
      ctx.fillStyle = og;
      ctx.fillRect(0, earthY - earthR, WORLD_W, earthR * 1.2);

      // Organic comic-book continents (snowy white North Pole landmasses in Christmas Theme!)
      const topY = earthY - earthR * 0.94;
      const landmasses = [
        { x: 54,  y: topY + 66, r: 44, lobes: 6, seed: 1.4, rot: -0.25 },
        { x: 186, y: topY + 46, r: 34, lobes: 5, seed: 3.1, rot: 0.12 },
        { x: 306, y: topY + 68, r: 48, lobes: 6, seed: 5.2, rot: 0.22 },
        { x: 132, y: topY + 86, r: 22, lobes: 5, seed: 7.4, rot: -0.1 },
      ];
      for (const lm of landmasses) {
        ctx.save();
        ctx.translate(lm.x, lm.y);
        ctx.rotate(lm.rot);
        ctx.scale(1.38, 0.72);
        // Shallow coastal shelf
        ctx.fillStyle = isXmas ? 'rgba(186, 230, 253, 0.55)' : 'rgba(56, 189, 248, 0.55)';
        this._organicCoastPath(ctx, lm.r * 1.18, lm.lobes, lm.seed);
        ctx.fill();
        // Frosted ice rim (or sandy beach) + crisp comic dark outline
        ctx.fillStyle = isXmas ? '#e0f2fe' : '#fde68a';
        ctx.strokeStyle = '#0d253f';
        ctx.lineWidth = 2.6;
        this._organicCoastPath(ctx, lm.r, lm.lobes, lm.seed);
        ctx.fill();
        ctx.stroke();
        // Snow-blanketed polar continent (or emerald tropical interior)
        ctx.fillStyle = isXmas ? '#ffffff' : '#16a34a';
        this._organicCoastPath(ctx, lm.r * 0.88, lm.lobes, lm.seed + 0.2);
        ctx.fill();
        // Evergreen pine crest (or sunlit lime highlands)
        ctx.fillStyle = isXmas ? '#16a34a' : '#4ade80';
        ctx.translate(-lm.r * 0.12, -lm.r * 0.14);
        this._organicCoastPath(ctx, lm.r * 0.52, lm.lobes, lm.seed + 0.5);
        ctx.fill();
        ctx.restore();
      }

      // Sculpted swirling white planetary weather bands
      ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
      for (const [cx, cy, rx, ry, rot] of [
        [98,  topY + 34, 46, 7.5, -0.16],
        [130, topY + 39, 26, 5.5, -0.10],
        [246, topY + 46, 54, 8.2, 0.18],
        [218, topY + 52, 28, 5.2, 0.12],
        [176, topY + 82, 62, 8.8, -0.04],
      ]) {
        ctx.save();
        ctx.translate(cx + Math.sin(time * 0.4 + cx) * 6, cy);
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore(); // end Earth globe clip

      // Crisp bright comic atmosphere rim + ink contour
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(WORLD_W / 2, earthY, earthR * 0.94, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#0d253f';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(WORLD_W / 2, earthY, earthR * 0.94 + 2.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  _drawSpaceObject(ctx, obj, x, y, time, isXmas = false, isRetro = false) {
    const retroSpr = isRetro ? this.retroSpaceSprites?.[obj.kind] : null;
    const xmasSpr = isXmas ? this.xmasSpaceSprites?.[obj.kind] : null;
    const sprite =
      retroSpr && retroSpr.complete && retroSpr.naturalWidth > 0
        ? retroSpr
        : xmasSpr && xmasSpr.complete && xmasSpr.naturalWidth > 0
        ? xmasSpr
        : this.spaceSprites?.[obj.kind];
    const sz = obj.size || (obj.r ? obj.r * 2.4 : 96);

    if (sprite && sprite.complete && sprite.naturalWidth > 0) {
      ctx.save();
      let dx = 0;
      let dy = 0;
      let angle = isRetro ? 0 : obj.rot || 0;

      if (obj.kind === 'astronaut') {
        dx = Math.sin(time * 0.95 + obj.seed) * 11;
        dy = Math.cos(time * 1.15 + obj.seed) * 5.5;
        if (!isRetro) angle += Math.sin(time * 0.8 + obj.seed) * 0.22;
      } else if (obj.kind === 'satellite') {
        dy = Math.sin(time * 0.9 + obj.seed) * 4;
        if (!isRetro) angle += Math.sin(time * 0.65 + obj.seed) * 0.16;
      } else if (obj.kind === 'rocket') {
        const dir = obj.flipX ? -1 : 1;
        dx = Math.sin(time * 0.75 + obj.seed) * 14 * dir;
        dy = Math.sin(time * 2.4 + obj.seed) * 4.5;
        if (!isRetro) angle += Math.sin(time * 1.8 + obj.seed) * 0.06;
      } else if (isXmas && (obj.kind === 'mars' || obj.kind === 'moon')) {
        // Keep the Crystal Snowglobe & Snowman Moon gracefully upright with a gentle holiday sway!
        angle = Math.sin(time * 0.7 + obj.seed) * 0.06;
      }

      ctx.translate(isRetro ? Math.round(x + dx) : x + dx, isRetro ? Math.round(y + dy) : y + dy);

      if (isRetro) {
        ctx.imageSmoothingEnabled = false;
        if (obj.flipX) ctx.scale(-1, 1);
        ctx.drawImage(sprite, -sz / 2, -sz / 2, sz, sz);
        ctx.restore();
        return;
      }

      // Subtle atmospheric / cosmic holiday glow behind planets
      if (obj.kind === 'saturn' || obj.kind === 'mars' || obj.kind === 'icegiant' || obj.kind === 'moon') {
        const glowColor = isXmas
          ? (
              obj.kind === 'saturn' ? 'rgba(239, 68, 68, 0.28)' :
              obj.kind === 'mars' ? 'rgba(253, 224, 71, 0.26)' :
              obj.kind === 'icegiant' ? 'rgba(103, 232, 249, 0.28)' :
              'rgba(224, 242, 254, 0.24)'
            )
          : (
              obj.kind === 'saturn' ? 'rgba(251, 191, 36, 0.22)' :
              obj.kind === 'mars' ? 'rgba(249, 115, 22, 0.22)' :
              obj.kind === 'icegiant' ? 'rgba(56, 189, 248, 0.24)' :
              'rgba(226, 232, 240, 0.18)'
            );
        const glowR = sz * 0.58;
        const gg = ctx.createRadialGradient(0, 0, glowR * 0.32, 0, 0, glowR);
        gg.addColorStop(0, glowColor);
        gg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = gg;
        ctx.beginPath();
        ctx.arc(0, 0, glowR, 0, Math.PI * 2);
        ctx.fill();
      }

      // Animated zero-G tether ribbon gently floating behind the astronaut (candy-cane striped for Gingerbread Astronaut!)
      if (obj.kind === 'astronaut') {
        ctx.save();
        ctx.rotate(angle * 0.5);
        ctx.lineCap = 'round';
        const sway = Math.sin(time * 2.4 + obj.seed) * 7;
        const traceTether = () => {
          ctx.beginPath();
          ctx.moveTo(obj.flipX ? -sz * 0.16 : sz * 0.16, sz * 0.14);
          ctx.bezierCurveTo(
            (obj.flipX ? -sz * 0.38 : sz * 0.38) + sway, sz * 0.36,
            (obj.flipX ? -sz * 0.08 : sz * 0.08) - sway, sz * 0.54,
            (obj.flipX ? -sz * 0.24 : sz * 0.24) + sway * 0.5, sz * 0.72
          );
        };
        if (isXmas) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
          ctx.lineWidth = 2.4;
          traceTether();
          ctx.stroke();
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.9)';
          ctx.lineWidth = 2.2;
          ctx.setLineDash([4, 4]);
          traceTether();
          ctx.stroke();
          ctx.setLineDash([]);
        } else {
          ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
          ctx.lineWidth = 1.8;
          traceTether();
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.rotate(angle);
      if (obj.flipX) ctx.scale(-1, 1);

      // Draw crisp studio comic-book sprite!
      ctx.drawImage(sprite, -sz / 2, -sz / 2, sz, sz);

      // Live animated flourishes layered cleanly over each studio sprite!
      if (obj.kind === 'saturn') {
        // Twinkling starlight glint along the sweeping ring (and golden ornament sparkle in Christmas mode!)
        const tw = Math.sin(time * 3.6 + obj.seed);
        if (tw > 0.15) {
          this._drawSparkleTwinkle(ctx, sz * 0.32, -sz * 0.14, 5.4 * ((tw - 0.15) / 0.85), '#fef9c3');
        }
        if (isXmas) {
          const tw2 = Math.sin(time * 4.4 + obj.seed + 2.1);
          if (tw2 > 0.2) {
            this._drawSparkleTwinkle(ctx, -sz * 0.18, -sz * 0.26, 4.8 * ((tw2 - 0.2) / 0.8), '#fde047');
          }
        }
      } else if (obj.kind === 'mars' && isXmas) {
        // Twinkling golden tree-topper star glow & gently sparkling snow inside the Crystal Snowglobe!
        const tw = 0.55 + 0.45 * Math.sin(time * 5.2 + obj.seed);
        this._drawSparkleTwinkle(ctx, sz * 0.08, -sz * 0.11, 5.2 * tw, '#fef08a');
        const tw2 = 0.45 + 0.55 * Math.cos(time * 3.8 + obj.seed);
        this._drawSparkleTwinkle(ctx, -sz * 0.14, -sz * 0.22, 3.6 * tw2, '#ffffff');
      } else if (obj.kind === 'icegiant') {
        // Orbiting tiny comic mini-moon (candy peppermint mini-moon in Christmas mode!)
        const ma = time * 1.15 + obj.seed;
        const mx = Math.cos(ma) * (sz * 0.44);
        const my = Math.sin(ma) * (sz * 0.22);
        ctx.fillStyle = '#0d1b3e';
        ctx.beginPath(); ctx.arc(mx, my, 6.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = isXmas ? '#ffffff' : '#e0f2fe';
        ctx.beginPath(); ctx.arc(mx, my, 4.6, 0, Math.PI * 2); ctx.fill();
        if (isXmas) {
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(mx, my, 2.5, ma, ma + Math.PI * 1.2);
          ctx.stroke();
        } else {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(mx - 1.2, my - 1.2, 1.5, 0, Math.PI * 2); ctx.fill();
        }
      } else if (obj.kind === 'satellite') {
        // Blinking beacon (glowing golden Christmas star topper + festive green/gold waves in Christmas mode!)
        const blink = Math.sin(time * 6.5 + obj.seed) > 0;
        const bx = isXmas ? -sz * 0.06 : sz * 0.055;
        const by = isXmas ? -sz * 0.26 : -sz * 0.305;
        const bg = ctx.createRadialGradient(bx, by, 0.5, bx, by, isXmas ? 11 : 7.5);
        bg.addColorStop(0, isXmas ? (blink ? 'rgba(254, 240, 138, 0.98)' : 'rgba(250, 204, 21, 0.6)') : (blink ? 'rgba(254, 240, 138, 0.95)' : 'rgba(56, 189, 248, 0.85)'));
        bg.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = bg;
        ctx.beginPath(); ctx.arc(bx, by, isXmas ? 11 : 7.5, 0, Math.PI * 2); ctx.fill();

        const pulse = (time * 1.3 + obj.seed) % 1;
        ctx.strokeStyle = isXmas
          ? `rgba(134, 239, 172, ${((1 - pulse) * 0.6).toFixed(2)})`
          : `rgba(125, 211, 252, ${((1 - pulse) * 0.55).toFixed(2)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(isXmas ? sz * 0.1 : -sz * 0.25, isXmas ? -sz * 0.2 : sz * 0.14, 6 + pulse * 16, Math.PI * 0.55, Math.PI * 1.12);
        ctx.stroke();
      } else if (obj.kind === 'rocket') {
        // Pulsing rocket thruster glow + sparkling golden comic exhaust stardust
        const fl = 0.8 + Math.sin(time * 24 + obj.seed) * 0.22;
        const rg = ctx.createRadialGradient(-sz * 0.28, sz * 0.28, 2, -sz * 0.28, sz * 0.28, sz * 0.24 * fl);
        rg.addColorStop(0, 'rgba(254, 240, 138, 0.78)');
        rg.addColorStop(0.55, isXmas ? 'rgba(239, 68, 68, 0.30)' : 'rgba(249, 115, 22, 0.28)');
        rg.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(-sz * 0.28, sz * 0.28, sz * 0.24 * fl, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
      return;
    }

    // Lightweight vector fallback while space sprites finish decoding on first frame
    ctx.save();
    ctx.translate(x, y);
    const r = sz * 0.34;
    ctx.fillStyle = '#0d1b3e';
    ctx.beginPath(); ctx.arc(0, 0, r + 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = obj.kind === 'mars' ? '#ea580c' : obj.kind === 'icegiant' ? '#06b6d4' : '#f59e0b';
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  drawSpaceBanner(ctx, warpTimer, time, isXmas = false, isRetro = false, bannerMode = 'space') {
    const dur = 2.8;
    const elapsed = dur - warpTimer;
    let alpha = 1;
    if (elapsed < 0.32) alpha = elapsed / 0.32;
    else if (warpTimer < 0.55) alpha = warpTimer / 0.55;
    const scale = elapsed < 0.35 ? 0.8 + (elapsed / 0.35) * 0.24 : 1 + Math.sin(time * 8) * 0.018;
    const isPlanet = bannerMode === 'planet';

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.translate(WORLD_W / 2, 152);
    ctx.scale(scale, scale);

    // Comic / retro badge pill tailored to Outer Space Blast-Off OR UFO Planet Arrival!
    const bw = 244;
    const bh = 52;
    if (isPlanet) {
      ctx.fillStyle = isRetro
        ? 'rgba(13, 32, 74, 0.94)'
        : isXmas
        ? 'rgba(18, 66, 94, 0.92)'
        : 'rgba(6, 78, 92, 0.92)';
      ctx.strokeStyle = isRetro ? '#4ade80' : isXmas ? '#bae6fd' : '#4ade80';
    } else {
      ctx.fillStyle = isXmas ? 'rgba(127, 29, 29, 0.92)' : 'rgba(13, 21, 56, 0.88)';
      ctx.strokeStyle = isXmas ? '#fde047' : '#38bdf8';
    }
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-bw / 2, -bh / 2, bw, bh, isRetro ? 5 : 16);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const titleFont = isRetro
      ? '900 15.5px "Courier New", monospace'
      : '900 17px "Fredoka", "Nunito", system-ui, sans-serif';
    const subFont = isRetro
      ? '800 10px "Courier New", monospace'
      : '800 10.5px "Nunito", system-ui, sans-serif';

    ctx.font = titleFont;
    if (isPlanet) {
      ctx.fillStyle = '#fde047';
      const title = isRetro
        ? '8-BIT WORLD ARRIVAL!'
        : isXmas
        ? 'NORTH POLE LANDING!'
        : 'PLANET ARRIVAL!';
      const sub = isRetro
        ? 'UFO Descending Over Pixel Islands!'
        : isXmas
        ? 'UFO Descending Over Snowy Islands!'
        : 'UFO Entering Planet Atmosphere!';
      ctx.fillText(title, 0, -7);
      ctx.font = subFont;
      ctx.fillStyle = isXmas ? '#e0f2fe' : '#bbf7d0';
      ctx.fillText(sub, 0, 12);
    } else {
      ctx.fillStyle = '#fde047';
      ctx.fillText(isXmas ? 'NORTH POLE ORBIT!' : '🚀 OUTER SPACE!', 0, -7);
      ctx.font = subFont;
      ctx.fillStyle = isXmas ? '#fef9c3' : '#bae6fd';
      ctx.fillText(isXmas ? 'Dodge Santa-Hat Alien Clouds!' : 'Watch out for Alien Laser Clouds!', 0, 12);
    }

    ctx.restore();
  }

  _getBonusRoadCache(isXmas = false) {
    const key = isXmas ? 'xmas' : 'normal';
    if (this._bonusRoadCache && this._bonusRoadCache.key === key) return this._bonusRoadCache;
    if (typeof document === 'undefined') return null;

    const scale = 2;
    const roadW = 252; // sits centered at x = 54..306, leaving starry cosmic canyon strips on both sides!
    const tileH = 256;
    const c = document.createElement('canvas');
    c.width = roadW * scale;
    c.height = tileH * scale;
    const g = c.getContext('2d');
    g.scale(scale, scale);

    const railW = 9;
    const innerX = railW;
    const innerW = roadW - railW * 2; // 234px

    // 1. Deep translucent cosmic glass base beneath the Rainbow Road so gold coins pop vividly
    g.fillStyle = isXmas ? '#0c1d38' : '#130f36';
    g.fillRect(innerX, 0, innerW, tileH);

    // 2. Seven luminous Mario-Rainbow-Road prismatic lanes!
    const lanes = isXmas
      ? ['#ef4444', '#f97316', '#facc15', '#22c55e', '#14b8a6', '#38bdf8', '#a855f7']
      : ['#ff3366', '#ff851b', '#facc15', '#22c55e', '#06b6d4', '#3b82f6', '#a855f7'];
    const laneW = innerW / lanes.length;
    for (let i = 0; i < lanes.length; i++) {
      const lx = innerX + i * laneW;
      g.fillStyle = lanes[i];
      g.globalAlpha = 0.8;
      g.fillRect(lx, 0, laneW + 0.5, tileH);

      // Glossy glass sheen strip down each lane
      g.fillStyle = 'rgba(255, 255, 255, 0.16)';
      g.fillRect(lx + 2, 0, laneW * 0.28, tileH);

      // Subtle deeper edge bevel between lanes
      g.fillStyle = 'rgba(13, 27, 62, 0.24)';
      g.fillRect(lx + laneW - 1.5, 0, 1.5, tileH);
    }
    g.globalAlpha = 1;

    // 3. Iconic Rainbow Road Frosted Crystal Checkerboard Tile Grid (seamless 32px rows)
    const rowH = 32;
    const rows = tileH / rowH;
    for (let r = 0; r < rows; r++) {
      const ry = r * rowH;
      for (let i = 0; i < lanes.length; i++) {
        const lx = innerX + i * laneW;
        const alt = (r + i) % 2 === 0;
        g.fillStyle = alt ? 'rgba(255, 255, 255, 0.15)' : 'rgba(10, 14, 42, 0.18)';
        g.fillRect(lx, ry, laneW, rowH);
        // Subtle diagonal glass prism facet glint
        if (alt) {
          g.fillStyle = 'rgba(255, 255, 255, 0.11)';
          g.beginPath();
          g.moveTo(lx + 3, ry + 3);
          g.lineTo(lx + laneW * 0.58, ry + 3);
          g.lineTo(lx + 3, ry + rowH * 0.68);
          g.closePath();
          g.fill();
        }
      }
      // Crisp horizontal glowing glass seam line
      g.fillStyle = 'rgba(255, 255, 255, 0.30)';
      g.fillRect(innerX, ry, innerW, 1.3);
    }

    // 4. Center Inlaid Mario-Kart Star-Boost Chevrons (pointing UPWARD in direction of flight!)
    const midX = roadW / 2;
    for (let k = 0; k < 3; k++) {
      const cy = 96 + k * 28;
      const cw = 36 - k * 3.5;
      g.save();
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.strokeStyle = 'rgba(13, 27, 62, 0.44)';
      g.lineWidth = 8.4;
      g.beginPath();
      g.moveTo(midX - cw, cy + 13);
      g.lineTo(midX, cy - 6);
      g.lineTo(midX + cw, cy + 13);
      g.stroke();
      g.strokeStyle = k === 0 ? 'rgba(254, 249, 195, 0.68)' : k === 1 ? 'rgba(186, 230, 253, 0.56)' : 'rgba(245, 208, 254, 0.48)';
      g.lineWidth = 4.2;
      g.stroke();
      g.restore();
    }

    // 5. Crisp 100% Visible Comic-Book Glowing Guardrails along BOTH left & right track edges
    const drawRail = (rx) => {
      g.fillStyle = '#0d253f';
      g.fillRect(rx, 0, railW, tileH);

      if (isXmas) {
        // Festive red-and-white candy-cane striped guardrails!
        g.fillStyle = '#ffffff';
        g.fillRect(rx + 1.8, 0, railW - 3.6, tileH);
        g.fillStyle = '#ef4444';
        for (let sy = -16; sy < tileH + 16; sy += 22) {
          g.beginPath();
          g.moveTo(rx + 1.8, sy);
          g.lineTo(rx + railW - 1.8, sy + 7);
          g.lineTo(rx + railW - 1.8, sy + 16);
          g.lineTo(rx + 1.8, sy + 9);
          g.closePath();
          g.fill();
        }
      } else {
        // Luminous golden-starlight track rail
        const rg = g.createLinearGradient(rx + 1.8, 0, rx + railW - 1.8, 0);
        rg.addColorStop(0, '#fef9c3');
        rg.addColorStop(0.5, '#facc15');
        rg.addColorStop(1, '#d97706');
        g.fillStyle = rg;
        g.fillRect(rx + 1.8, 0, railW - 3.6, tileH);
      }

      // Studded comic star-post mounts every 64px
      for (let py = 32; py < tileH; py += 64) {
        g.fillStyle = '#0d253f';
        g.beginPath();
        g.arc(rx + railW / 2, py, 5.8, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = isXmas ? (py % 128 === 32 ? '#4ade80' : '#facc15') : '#fef08a';
        g.beginPath();
        g.arc(rx + railW / 2, py, 3.8, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(rx + railW / 2 - 1.1, py - 1.1, 1.35, 0, Math.PI * 2);
        g.fill();
      }
    };
    drawRail(0);
    drawRail(roadW - railW);

    this._bonusRoadCache = { key, canvas: c, roadW, tileH };
    return this._bonusRoadCache;
  }

  _getBonusBorderCache(isXmas = false) {
    const key = isXmas ? 'xmas' : 'normal';
    if (this._bonusBorderCache && this._bonusBorderCache.key === key) return this._bonusBorderCache;
    if (typeof document === 'undefined') return null;

    const scale = 2;
    const borderW = 54;
    const tileH = 320;

    // Seamless vertical puff helper (draws at y, y - tileH, y + tileH so loop seam is 100% invisible!)
    const drawWrappedPuffs = (g, puffs, drawFn) => {
      for (const dy of [-tileH, 0, tileH]) {
        for (const p of puffs) {
          drawFn(p.x, p.y + dy, p.r, p);
        }
      }
    };

    const makeSide = (isRight) => {
      const c = document.createElement('canvas');
      c.width = borderW * scale;
      c.height = tileH * scale;
      const g = c.getContext('2d');
      g.scale(scale, scale);

      if (isRight) {
        g.translate(borderW, 0);
        g.scale(-1, 1);
      }

      // Lush varied overlapping comic cloud billows framing the starry canyon outside Rainbow Road!
      const puffs = isRight
        ? [
            { x: 7, y: 18, r: 24 },
            { x: 20, y: 44, r: 17 },
            { x: 8, y: 74, r: 22 },
            { x: 22, y: 106, r: 16 },
            { x: 7, y: 138, r: 24 },
            { x: 21, y: 168, r: 16 },
            { x: 8, y: 196, r: 22 },
            { x: 20, y: 228, r: 18 },
            { x: 7, y: 260, r: 24 },
            { x: 19, y: 292, r: 16 },
          ]
        : [
            { x: 8, y: 24, r: 23 },
            { x: 22, y: 56, r: 16 },
            { x: 7, y: 86, r: 24 },
            { x: 20, y: 120, r: 17 },
            { x: 8, y: 152, r: 22 },
            { x: 22, y: 184, r: 16 },
            { x: 7, y: 214, r: 24 },
            { x: 20, y: 246, r: 18 },
            { x: 8, y: 278, r: 22 },
            { x: 19, y: 306, r: 16 },
          ];

      // 1. Unified bold comic-book ink silhouette (#0d253f)
      g.fillStyle = '#0d253f';
      g.fillRect(0, 0, 10, tileH);
      drawWrappedPuffs(g, puffs, (x, y, r) => {
        g.beginPath();
        g.arc(x, y, r + 2.8, 0, Math.PI * 2);
        g.fill();
      });

      // 2. Vibrant Rainbow-Road Rim-Light Reflection along the inner cloud edge!
      g.fillStyle = isXmas
        ? (isRight ? '#99f6e4' : '#fecaca')
        : (isRight ? '#a5f3fc' : '#fed7aa');
      g.fillRect(0, 0, 10, tileH);
      drawWrappedPuffs(g, puffs, (x, y, r) => {
        g.beginPath();
        g.arc(x + 1.0, y + 1.0, r, 0, Math.PI * 2);
        g.fill();
      });

      // 3. Soft cosmic-lavender / icy-blue cloud midtone body
      g.fillStyle = isXmas ? '#dbeafe' : '#e0e7ff';
      g.fillRect(0, 0, 9, tileH);
      drawWrappedPuffs(g, puffs, (x, y, r) => {
        g.beginPath();
        g.arc(x - 1.1, y - 0.8, r * 0.9, 0, Math.PI * 2);
        g.fill();
      });

      // 4. Pure bright white comic cloud highlights
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, 8, tileH);
      drawWrappedPuffs(g, puffs, (x, y, r) => {
        g.beginPath();
        g.arc(x - 2.6, y - 2.8, r * 0.72, 0, Math.PI * 2);
        g.fill();
      });

      // 5. Crisp curved comic-book specular strokes on prominent billows
      g.strokeStyle = 'rgba(255, 255, 255, 0.95)';
      g.lineWidth = 1.9;
      g.lineCap = 'round';
      drawWrappedPuffs(g, puffs, (x, y, r) => {
        if (x > 16) {
          g.beginPath();
          g.arc(x - 1.8, y - 1.8, r * 0.56, Math.PI * 1.15, Math.PI * 1.62);
          g.stroke();
        }
      });

      // 6. Whimsical Comic Accents nestled into the cloud pockets (golden Mario stars + mini rainbows / holiday bulbs!)
      const starSpots = isRight
        ? [{ x: 13, y: 68, r: 6.4 }, { x: 14, y: 204, r: 5.8 }]
        : [{ x: 14, y: 112, r: 6.4 }, { x: 13, y: 256, r: 5.8 }];
      for (const st of starSpots) {
        this.drawStar(g, st.x, st.y, 5, st.r, st.r * 0.46, '#fde047', '#0d253f');
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(st.x - 1.2, st.y - 1.4, 1.3, 0, Math.PI * 2);
        g.fill();
      }

      if (isXmas) {
        const bulbCols = ['#ef4444', '#22c55e', '#facc15', '#38bdf8'];
        for (let b = 0; b < 4; b++) {
          const bx = 11 + (b % 2) * 7;
          const by = 32 + b * 78;
          g.fillStyle = '#0d253f';
          g.beginPath(); g.arc(bx, by, 4.2, 0, Math.PI * 2); g.fill();
          g.fillStyle = bulbCols[b];
          g.beginPath(); g.arc(bx, by, 2.7, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#ffffff';
          g.beginPath(); g.arc(bx - 0.7, by - 0.8, 0.95, 0, Math.PI * 2); g.fill();
        }
      } else {
        const archY = isRight ? 138 : 178;
        const archCols = ['#ff3b6b', '#fde047', '#38bdf8'];
        g.save();
        g.lineCap = 'round';
        for (let a = 0; a < archCols.length; a++) {
          g.strokeStyle = archCols[a];
          g.lineWidth = 2.4;
          g.beginPath();
          g.arc(6, archY, 13 - a * 2.8, -Math.PI * 0.45, Math.PI * 0.45);
          g.stroke();
        }
        g.restore();
      }

      return c;
    };

    // Dreamy slower parallax twilight cloud ridge tucked behind the foreground cloud border
    const makeBackRidge = (isRight) => {
      const c = document.createElement('canvas');
      c.width = borderW * scale;
      c.height = tileH * scale;
      const g = c.getContext('2d');
      g.scale(scale, scale);
      if (isRight) {
        g.translate(borderW, 0);
        g.scale(-1, 1);
      }
      const backPuffs = [
        { x: 22, y: 36, r: 24 },
        { x: 30, y: 98, r: 20 },
        { x: 20, y: 162, r: 26 },
        { x: 31, y: 226, r: 19 },
        { x: 22, y: 286, r: 23 },
      ];
      g.fillStyle = isXmas ? 'rgba(56, 189, 248, 0.28)' : 'rgba(129, 140, 248, 0.34)';
      drawWrappedPuffs(g, backPuffs, (x, y, r) => {
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
      });
      g.fillStyle = isXmas ? 'rgba(186, 230, 253, 0.24)' : 'rgba(224, 231, 255, 0.26)';
      drawWrappedPuffs(g, backPuffs, (x, y, r) => {
        g.beginPath();
        g.arc(x - 2.5, y - 2.5, r * 0.72, 0, Math.PI * 2);
        g.fill();
      });
      return c;
    };

    this._bonusBorderCache = {
      key,
      borderW,
      tileH,
      left: makeSide(false),
      right: makeSide(true),
      backLeft: makeBackRidge(false),
      backRight: makeBackRidge(true),
    };
    return this._bonusBorderCache;
  }

  drawBonusWorld(ctx, state, bonusFactor, isXmas = false) {
    const gc = this._getGradCache(ctx);
    const road = this._getBonusRoadCache(isXmas);
    const border = this._getBonusBorderCache(isXmas);
    const time = state.time || 0;
    const scroll = state.bonusScroll || 0;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, bonusFactor));

    // 1. Deep Starry Cosmic Rainbow Road Sky Void (visible in the canyon strips flanking Rainbow Road!)
    ctx.fillStyle = isXmas ? gc.bonusSkyXmas : gc.bonusSkyNormal;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // 2. Twinkling Multi-Color Cosmic Stars in the Starry Void Strips Flanking Rainbow Road
    const starCols = ['#ffffff', '#fef08a', '#7dd3fc', '#f5d0fe'];
    for (let cIdx = 0; cIdx < starCols.length; cIdx++) {
      ctx.fillStyle = starCols[cIdx];
      ctx.beginPath();
      for (let i = cIdx; i < 36; i += starCols.length) {
        const isRightStrip = i % 2 === 1;
        const sx = isRightStrip
          ? WORLD_W - 58 + ((i * 19) % 34)
          : 24 + ((i * 19) % 34);
        const sy = ((i * 97 + scroll * (0.22 + (i % 3) * 0.08)) % (WORLD_H + 30)) - 15;
        const sr = 1.0 + (i % 3) * 0.55 + Math.sin(time * 4.6 + i) * 0.35;
        ctx.moveTo(sx + sr, sy);
        ctx.arc(sx, sy, Math.max(0.5, sr), 0, Math.PI * 2);
      }
      ctx.fill();
    }

    // 3. Far Parallax Twilight Cloud Canyon Ridge (drifting behind Rainbow Road for 3D canyon depth!)
    if (border) {
      const bh = border.tileH;
      const bw = border.borderW;
      const backOff = (scroll * 0.45) % bh;
      for (let y = -bh + backOff; y < WORLD_H + bh; y += bh) {
        ctx.drawImage(border.backLeft, 6, y, bw, bh);
        ctx.drawImage(border.backRight, WORLD_W - bw - 6, y, bw, bh);
      }
    }

    // 4. THE MARIO-STYLE PRISMATIC RAINBOW ROAD HIGHWAY (floating cleanly over the starry cloud canyon!)
    if (road) {
      const roadX = (WORLD_W - road.roadW) / 2; // x = 54..306
      const th = road.tileH;
      const off = scroll % th;

      // Soft neon halo aura glowing under both edges of Rainbow Road against the starry void!
      ctx.fillStyle = isXmas ? 'rgba(56, 189, 248, 0.22)' : 'rgba(250, 204, 21, 0.20)';
      ctx.fillRect(roadX - 5, 0, road.roadW + 10, WORLD_H);

      for (let y = -th + off; y < WORLD_H + th; y += th) {
        ctx.drawImage(road.canvas, roadX, y, road.roadW, th);
      }

      // Animated diagonal holographic prism wave gliding across the Rainbow Road crystal tiles
      ctx.save();
      ctx.beginPath();
      ctx.rect(roadX + 9, 0, road.roadW - 18, WORLD_H);
      ctx.clip();
      const waveY = ((time * 220) % (WORLD_H + 280)) - 140;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.13)';
      ctx.beginPath();
      ctx.moveTo(roadX, waveY);
      ctx.lineTo(roadX + road.roadW, waveY - 70);
      ctx.lineTo(roadX + road.roadW, waveY - 18);
      ctx.lineTo(roadX, waveY + 52);
      ctx.closePath();
      ctx.fill();

      // Exhilarating Star-Power speed streaks rushing down the outer rainbow lanes
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const lx = i % 2 === 0 ? roadX + 18 + (i * 9) % 28 : roadX + road.roadW - 18 - (i * 11) % 28;
        const ly = ((i * 137 + scroll * 1.45) % (WORLD_H + 90)) - 45;
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx, ly + 36);
      }
      ctx.stroke();
      ctx.restore();

      // Pulsing star twinkles along the 100% visible Rainbow Road guardrail posts!
      const postSpacing = 64;
      const postOff = (scroll + 32) % postSpacing;
      for (let py = postOff; py < WORLD_H; py += postSpacing) {
        const tw = 0.45 + 0.55 * Math.sin(time * 7 + py * 0.05);
        if (tw > 0.62) {
          this._drawSparkleTwinkle(ctx, roadX + 4.5, py, 5.4 * tw, '#fef08a');
          this._drawSparkleTwinkle(ctx, roadX + road.roadW - 4.5, py, 5.4 * tw, '#bae6fd');
        }
      }
    }

    // 5. Lush Multi-Layered Sculpted Rainbow-Lit Comic Cloud Canyon Borders framing both outer edges!
    if (border) {
      const bh = border.tileH;
      const bw = border.borderW;
      const fgOff = (scroll * 0.88) % bh;
      for (let y = -bh + fgOff; y < WORLD_H + bh; y += bh) {
        ctx.drawImage(border.left, 0, y, bw, bh);
        ctx.drawImage(border.right, WORLD_W - bw, y, bw, bh);
      }
    }

    ctx.restore();
  }

  drawBonusHudOverlay(ctx, state, isXmas = false) {
    const gc = this._getGradCache(ctx);
    const time = state.time || 0;
    const rem = Math.max(0, state.bonusTimer || 0);
    const dur = Math.max(1, state.bonusDuration || 14.5);
    const pct = Math.max(0, Math.min(1, rem / dur));
    const coins = state.bonusCoinsCollected || 0;
    const pts = state.bonusPointsEarned || 0;
    const isFinale = rem <= 4.6 && rem > 0.1;

    ctx.save();
    ctx.translate(WORLD_W / 2, 104);

    const bw = 190;
    const bh = 46;

    // Outer dark comic ink shadow
    ctx.fillStyle = 'rgba(13, 37, 63, 0.52)';
    ctx.beginPath();
    ctx.roundRect(-bw / 2 + 2, -bh / 2 + 3, bw, bh, 14);
    ctx.fill();

    // Main comic pill card
    ctx.fillStyle = isXmas ? 'rgba(127, 29, 29, 0.92)' : 'rgba(15, 18, 56, 0.92)';
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 14);
    ctx.fill();
    ctx.stroke();

    // Top row: Title & Countdown Timer
    ctx.textBaseline = 'middle';
    ctx.font = '900 11.5px "Fredoka", "Nunito", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fde047';
    ctx.fillText(isXmas ? 'NORTH POLE ROAD' : 'RAINBOW ROAD', -bw / 2 + 11, -11);

    ctx.textAlign = 'right';
    ctx.fillStyle = rem <= 3.5 ? '#fca5a5' : '#ffffff';
    ctx.fillText(`${rem.toFixed(1)}s`, bw / 2 - 11, -11);

    // Middle: Prismatic Rainbow progress bar!
    const barW = bw - 22;
    const barH = 6;
    const barX = -barW / 2;
    const barY = -1;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, barH, 3);
    ctx.fill();

    if (pct > 0.01) {
      ctx.fillStyle = gc.bonusBarRainbow || '#facc15';
      ctx.beginPath();
      ctx.roundRect(barX, barY, Math.max(4, barW * pct), barH, 3);
      ctx.fill();
    }

    // Bottom row: Live collected tally
    ctx.textAlign = 'center';
    ctx.font = '800 10px "Nunito", system-ui, sans-serif';
    ctx.fillStyle = '#fef9c3';
    ctx.fillText(`+${coins} COINS  •  +${pts.toLocaleString()} PTS`, 0, 13.5);

    // Grand Finale solid coin block callout pill!
    if (isFinale) {
      const pulse = 1 + Math.sin(time * 13) * 0.055;
      ctx.save();
      ctx.translate(0, 36);
      ctx.scale(pulse, pulse);
      const fw = 166;
      const fh = 22;
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#0d253f';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-fw / 2, -fh / 2, fw, fh, 11);
      ctx.fill();
      ctx.stroke();

      ctx.font = '900 11px "Fredoka", "Nunito", system-ui, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('★ COIN BLOCK FINALE! ★', 0, 0.5);
      ctx.restore();
    }

    ctx.restore();
  }

  drawBonusSummaryBanner(ctx, summary, time) {
    if (!summary || summary.timer <= 0) return;
    const total = 2.3;
    const elapsed = total - summary.timer;
    let alpha = 1;
    if (elapsed < 0.22) alpha = elapsed / 0.22;
    else if (summary.timer < 0.45) alpha = summary.timer / 0.45;
    const scale = elapsed < 0.28
      ? 0.82 + (elapsed / 0.28) * 0.20
      : 1 + Math.sin(time * 7.5) * 0.015;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.translate(WORLD_W / 2, 178);
    ctx.scale(scale, scale);

    const bw = 264;
    const bh = summary.jackpot ? 90 : 72;

    // Comic drop shadow
    ctx.fillStyle = 'rgba(13, 37, 63, 0.52)';
    ctx.beginPath();
    ctx.roundRect(-bw / 2 + 3, -bh / 2 + 4, bw, bh, 16);
    ctx.fill();

    // Comic panel fill + thick gold border
    ctx.fillStyle = 'rgba(13, 37, 63, 0.94)';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 16);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = '900 15.5px "Fredoka", "Nunito", system-ui, sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.fillText('CLOUD BONUS COMPLETE!', 0, summary.jackpot ? -27 : -18);

    ctx.font = '800 12.5px "Nunito", system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(
      `+${summary.coins} COINS   •   +${summary.points.toLocaleString()} PTS`,
      0,
      summary.jackpot ? -6 : 2
    );

    if (summary.jackpot) {
      ctx.font = '900 11.5px "Fredoka", "Nunito", system-ui, sans-serif';
      ctx.fillStyle = '#86efac';
      ctx.fillText('★ VAULT JACKPOT +500 PTS! ★', 0, 13);
    }

    ctx.font = '900 11px "Fredoka", "Nunito", system-ui, sans-serif';
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText('SHIELD ACTIVATED FOR RE-ENTRY!', 0, summary.jackpot ? 30 : 21);

    ctx.restore();
  }

  drawSnowyOcean(ctx, waterOffset, islandOffset, time) {
    // Rich Arctic Winter Glacial Sea gradient (crisp wintry cobalt -> glacier blue -> deep polar indigo)
    const gc = this._getGradCache(ctx);
    ctx.fillStyle = gc.snowyOcean;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Subtle shimmering Aurora Borealis emerald-cyan reflections rippling across the arctic water
    ctx.save();
    const auroraShift = Math.sin(time * 0.45) * 28;
    ctx.save();
    ctx.translate(0, auroraShift);
    ctx.fillStyle = gc.snowyAurora;
    ctx.fillRect(0, -auroraShift, WORLD_W, WORLD_H);
    ctx.restore();

    // Gentle wintry wave crests (batched into 1 single GPU path stroke!)
    const waveStep = 86;
    const wyStart = ((waterOffset * 0.95) % waveStep) - waveStep;
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.19)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let y = wyStart; y < WORLD_H + waveStep; y += waveStep) {
      const rowOff = (Math.floor((y - wyStart) / waveStep) % 2) * 58;
      for (let col = 0; col < 3; col++) {
        const x = col * 130 + rowOff + Math.sin(time * 1.1 + col) * 6;
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 22, y - 5, x + 44, y);
        ctx.quadraticCurveTo(x + 66, y + 5, x + 88, y);
      }
    }
    ctx.stroke();

    // Drifting comic-book Frosted Ice Floes gliding past between the winter islands!
    const floeLoop = 1120;
    const fScroll = ((islandOffset * 0.85) % floeLoop + floeLoop) % floeLoop;
    const floes = [
      { x: 52,  y: 90,   rx: 24, ry: 15, rot: 0.2 },
      { x: 308, y: 230,  rx: 28, ry: 17, rot: -0.3 },
      { x: 176, y: 390,  rx: 20, ry: 13, rot: 0.45 },
      { x: 64,  y: 560,  rx: 26, ry: 16, rot: -0.18 },
      { x: 292, y: 740,  rx: 22, ry: 14, rot: 0.35 },
      { x: 145, y: 920,  rx: 29, ry: 18, rot: -0.25 },
      { x: 318, y: 1040, rx: 19, ry: 12, rot: 0.15 },
    ];
    for (const fl of floes) {
      const fy = ((fl.y + fScroll) % floeLoop) - 60;
      if (fy < -50 || fy > WORLD_H + 50) continue;
      ctx.save();
      ctx.translate(fl.x + Math.sin(time * 0.7 + fl.y) * 3, fy);
      ctx.rotate(fl.rot + Math.sin(time * 0.5 + fl.x) * 0.04);
      // Underwater glacial ice shelf glow
      ctx.fillStyle = 'rgba(125, 211, 252, 0.28)';
      ctx.beginPath();
      ctx.ellipse(2, 4, fl.rx * 1.12, fl.ry * 1.12, 0, 0, Math.PI * 2);
      ctx.fill();
      // Crisp dark-navy comic outline + beveled ice ledge
      ctx.fillStyle = '#7dd3fc';
      ctx.strokeStyle = '#0d253f';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-fl.rx, -fl.ry * 0.15);
      ctx.lineTo(-fl.rx * 0.45, -fl.ry);
      ctx.lineTo(fl.rx * 0.52, -fl.ry * 0.85);
      ctx.lineTo(fl.rx, fl.ry * 0.08);
      ctx.lineTo(fl.rx * 0.48, fl.ry);
      ctx.lineTo(-fl.rx * 0.55, fl.ry * 0.88);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Bright powdery snow cap on top of ice floe
      ctx.fillStyle = '#f0f9ff';
      ctx.beginPath();
      ctx.moveTo(-fl.rx * 0.82, -fl.ry * 0.18);
      ctx.lineTo(-fl.rx * 0.38, -fl.ry * 0.82);
      ctx.lineTo(fl.rx * 0.45, -fl.ry * 0.7);
      ctx.lineTo(fl.rx * 0.82, -fl.ry * 0.02);
      ctx.lineTo(fl.rx * 0.36, fl.ry * 0.62);
      ctx.lineTo(-fl.rx * 0.44, fl.ry * 0.56);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  drawSnowfall(ctx, time, earthAlpha = 1) {
    ctx.save();
    const baseAlpha = Math.min(1, earthAlpha);
    ctx.fillStyle = '#ffffff';
    // Batch soft far/mid snowflakes and crisp near snowflakes (36 individual fills -> 3 batched draw calls!)
    for (let pass = 0; pass < 2; pass++) {
      ctx.globalAlpha = baseAlpha * (pass === 0 ? 0.68 : 0.90);
      ctx.beginPath();
      for (let i = 0; i < 36; i++) {
        const mod = i % 3;
        const isNear = mod === 0;
        if ((pass === 1) !== isNear) continue;
        if (isNear && i % 6 === 0) continue; // drawn as crystal star below
        const seed = i * 37.13 + 5.7;
        const depth = isNear ? 1.35 : mod === 1 ? 0.95 : 0.65;
        const speedY = 38 + depth * 34;
        const sy = ((time * speedY + (seed * 29) % WORLD_H) % (WORLD_H + 24)) - 12;
        const baseX = (seed * 61) % WORLD_W;
        const sx = ((baseX + Math.sin(time * (1.2 + depth * 0.4) + seed) * (12 + depth * 8) - time * 8 * depth) % (WORLD_W + 20) + (WORLD_W + 20)) % (WORLD_W + 20) - 10;
        const r = 1.4 + depth * 1.5;
        ctx.moveTo(sx + r, sy);
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
      }
      ctx.fill();
    }
    // Batch the 6 sparkling 6-spoke crystal snowflake stars into 1 stroke
    ctx.globalAlpha = baseAlpha * 0.85;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 36; i += 6) {
      const seed = i * 37.13 + 5.7;
      const depth = 1.35;
      const speedY = 38 + depth * 34;
      const sy = ((time * speedY + (seed * 29) % WORLD_H) % (WORLD_H + 24)) - 12;
      const baseX = (seed * 61) % WORLD_W;
      const sx = ((baseX + Math.sin(time * (1.2 + depth * 0.4) + seed) * (12 + depth * 8) - time * 8 * depth) % (WORLD_W + 20) + (WORLD_W + 20)) % (WORLD_W + 20) - 10;
      const spoke = 1.4 + depth * 1.5 + 1.4;
      const rot = time * 0.9 + seed;
      for (let a = 0; a < 3; a++) {
        const ang = rot + (a / 3) * Math.PI;
        const dx = Math.cos(ang) * spoke;
        const dy = Math.sin(ang) * spoke;
        ctx.moveTo(sx - dx, sy - dy);
        ctx.lineTo(sx + dx, sy + dy);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  drawRetroOcean(ctx, waterOffset, time) {
    // Classic 8-Bit NES Royal-Blue Ocean (#1d75c2 matches retro pixel island edges seamlessly!)
    ctx.fillStyle = '#1d75c2';
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Subtle stepped horizontal pixel tile depth bands
    const bandShift = Math.floor((waterOffset * 0.55) % 64);
    ctx.fillStyle = '#1867b0';
    for (let y = -64 + bandShift; y < WORLD_H + 64; y += 64) {
      ctx.fillRect(0, Math.floor(y / 2) * 2, WORLD_W, 24);
    }

    // Crisp animated 8-bit pixel wave caps & foam dashes (pure integer pixel blocks!)
    const rowGap = 48;
    const scroll = Math.floor((waterOffset % rowGap + rowGap) % rowGap);
    const frame = Math.floor(time * 3.5) % 2;
    for (let row = -1; row < Math.ceil(WORLD_H / rowGap) + 1; row++) {
      const ry = Math.floor((row * rowGap + scroll) / 2) * 2;
      const offsetX = ((row & 1) * 44) + frame * 4;
      for (let x = -40 + offsetX; x < WORLD_W + 40; x += 88) {
        const px = Math.floor(x / 2) * 2;
        // 3-pixel-stepped classic NES wave crest ("_--_")
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(px, ry + 2, 16, 4);
        ctx.fillRect(px + 4, ry, 8, 2);
        ctx.fillStyle = '#bae6fd';
        ctx.fillRect(px + 4, ry, 8, 2);
        ctx.fillRect(px + 18, ry + 4, 4, 2);
      }
    }
  }

  drawOcean(ctx, waterOffset, time, biome) {
    const tCol = lerpRgb(biome.top, biome.top, 0);
    const mCol = lerpRgb(biome.mid, biome.mid, 0);
    const bCol = lerpRgb(biome.bot, biome.bot, 0);
    const gradKey = `${tCol}|${mCol}|${bCol}`;
    if (this._oceanGradKey !== gradKey || !this._oceanGrad) {
      const grad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
      grad.addColorStop(0, tCol);
      grad.addColorStop(0.52, mCol);
      grad.addColorStop(1, bCol);
      this._oceanGradKey = gradKey;
      this._oceanGrad = grad;
    }
    ctx.fillStyle = this._oceanGrad;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Subtle deep-water ocean current bands (batched into 1 single fill!)
    ctx.save();
    const bandY = (waterOffset * 0.45) % 240;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
    ctx.beginPath();
    for (let i = -1; i < 4; i++) {
      const ex = WORLD_W * 0.35 + Math.sin(time * 0.4 + i) * 35;
      const ey = i * 240 + bandY;
      ctx.moveTo(ex + 190, ey);
      ctx.ellipse(ex, ey, 190, 48, -0.18, 0, Math.PI * 2);
    }
    ctx.fill();

    // Layered sunlight water caustics & gentle animated wave crests (all 35 waves batched into 1 stroke!)
    ctx.strokeStyle = biome.warmth > 0.4 ? 'rgba(254, 240, 138, 0.2)' : 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    const tileH = 76;
    const offsetY = waterOffset % tileH;
    const maxRow = Math.ceil(WORLD_H / tileH) + 1;
    ctx.beginPath();
    for (let row = -1; row < maxRow; row++) {
      const baseY = row * tileH + offsetY;
      const rowShift = (row % 2) * 38 - 10;
      for (let col = 0; col < 5; col++) {
        const x = col * 84 + rowShift;
        const sway = Math.sin(time * 2.1 + row * 1.2 + col) * 4.5;
        const sx = x + sway;
        ctx.moveTo(sx, baseY);
        ctx.quadraticCurveTo(sx + 14, baseY - 4.5, sx + 28, baseY);
        ctx.quadraticCurveTo(sx + 42, baseY + 4.5, sx + 56, baseY);
      }
    }
    ctx.stroke();

    // Sparkling sunlit water glints (bucketed into 2 alpha passes instead of 18 state flushes!)
    ctx.fillStyle = biome.twilight > 0.45 ? 'rgba(224, 242, 254, 0.34)' : 'rgba(255, 255, 255, 0.22)';
    for (let pass = 0; pass < 2; pass++) {
      ctx.globalAlpha = pass === 0 ? 0.38 : 0.72;
      for (let i = 0; i < 18; i++) {
        const sparkle = Math.max(0.2, Math.sin(time * 3.8 + i * 1.7));
        if ((sparkle > 0.55) !== (pass === 1)) continue;
        const gx = ((i * 89 + 23) % (WORLD_W - 24)) + 12;
        const gy = ((i * 127 + waterOffset * 1.12) % (WORLD_H + 40)) - 20;
        const w = 6 + sparkle * 9;
        ctx.fillRect(gx - w / 2, gy, w, 2);
      }
    }
    ctx.restore();
  }

  drawSeaLife(ctx, islandOffset, time) {
    const scroll = ((islandOffset % ISLAND_LOOP_H) + ISLAND_LOOP_H) % ISLAND_LOOP_H;
    ctx.save();
    for (const s of SEA_LIFE) {
      const y = ((s.y + scroll) % ISLAND_LOOP_H) - 120;
      if (y < -60 || y > WORLD_H + 60) continue;
      const x = ((s.x + time * s.speed * s.dir) % (WORLD_W + 48) + WORLD_W + 48) % (WORLD_W + 48) - 24;
      ctx.save();
      ctx.translate(x, y);
      if (s.kind === 'boat') {
        // Peaceful cartoon sailboat with crisp hull, colored sail & animated V-wake
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-s.dir * 3, 0);
        ctx.lineTo(-s.dir * 20, -6.5);
        ctx.moveTo(-s.dir * 3, 0);
        ctx.lineTo(-s.dir * 20, 6.5);
        ctx.stroke();

        // Hull shadow + wooden boat hull
        ctx.fillStyle = 'rgba(2, 44, 72, 0.25)';
        ctx.beginPath();
        ctx.ellipse(2, 2.5, 8, 3.6, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#92400e';
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(0, 0, 7.6, 3.3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Crisp triangular sail + mini jib
        ctx.fillStyle = s.sail || '#ffffff';
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, -1);
        ctx.lineTo(s.dir * 6.5, -10.5);
        ctx.lineTo(-s.dir * 4.5, -7.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (s.kind === 'manta') {
        // Graceful cartoon manta ray gliding slowly through deep turquoise water
        const wingFlap = Math.sin(time * 2.6 + s.y) * 2.2;
        ctx.rotate(s.dir > 0 ? 0.12 : Math.PI - 0.12);
        ctx.fillStyle = 'rgba(7, 52, 82, 0.28)';
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.quadraticCurveTo(3, -11 - wingFlap, -6, -13 - wingFlap);
        ctx.quadraticCurveTo(-4, -3, -9, 0);
        ctx.quadraticCurveTo(-4, 3, -6, 13 + wingFlap);
        ctx.quadraticCurveTo(3, 11 + wingFlap, 12, 0);
        ctx.closePath();
        ctx.fill();
        // Slender tail
        ctx.strokeStyle = 'rgba(7, 52, 82, 0.25)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-8, 0);
        ctx.quadraticCurveTo(-15, Math.sin(time * 3) * 2.5, -20, 0);
        ctx.stroke();
      } else {
        // Pair of playful dolphins gliding & hopping with splash ripples
        for (const off of [0, 13]) {
          const hop = Math.sin(time * 4.2 + off) * 3.2;
          ctx.fillStyle = 'rgba(2, 44, 72, 0.28)';
          ctx.beginPath();
          ctx.ellipse(off * 0.75, off * 0.55 + hop, 7.5, 2.7, 0.24 * s.dir, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.arc(off * 0.75, off * 0.55 + hop, 6 + Math.abs(hop), 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    ctx.restore();
  }

  _wrapLoopDelta(dy) {
    let d = dy % ISLAND_LOOP_H;
    if (d > ISLAND_LOOP_H * 0.5) d -= ISLAND_LOOP_H;
    if (d < -ISLAND_LOOP_H * 0.5) d += ISLAND_LOOP_H;
    return d;
  }

  _getIslandDockSpot(isl) {
    // Natural coastal anchorage right off the island's open-channel side (beside pier/cove, never over land!)
    const channelSide = isl.x > WORLD_W * 0.5 ? -1 : 1;
    const dockDist = isl.r * 1.18;
    const angleOff = isl.type === 'cove' || isl.type === 'atoll' ? 0.42 : 0.25;
    const dx = channelSide * Math.cos(angleOff) * dockDist;
    const dy = Math.sin(angleOff) * dockDist * (isl.flipX ? -1 : 1);
    return {
      x: Math.max(24, Math.min(WORLD_W - 24, isl.x + dx)),
      y: ((isl.y + dy) % ISLAND_LOOP_H + ISLAND_LOOP_H) % ISLAND_LOOP_H,
    };
  }

  _pickBoatDestination(boat) {
    // ~55% chance to stop by a nearby island cove/dock; otherwise sail freely across open ocean!
    let bestIdx = -1;
    let bestDist = 440;
    for (let i = 0; i < ISLAND_TEMPLATES.length; i++) {
      if (i === boat.lastDockedIdx) continue;
      const isl = ISLAND_TEMPLATES[i];
      const d = Math.hypot(isl.x - boat.x, this._wrapLoopDelta(isl.y - boat.y));
      if (d < bestDist && d > 90) {
        bestDist = d;
        bestIdx = i;
      }
    }
    if (bestIdx >= 0 && Math.random() < 0.55) {
      const dock = this._getIslandDockSpot(ISLAND_TEMPLATES[bestIdx]);
      boat.state = 'approach';
      boat.targetIslandIdx = bestIdx;
      boat.targetX = dock.x;
      boat.targetY = dock.y;
      boat.stateTimer = 14;
      return;
    }

    // Open-water random waypoint avoiding island interiors
    boat.state = 'roam';
    for (let tries = 0; tries < 6; tries++) {
      const wx = 34 + Math.random() * (WORLD_W - 68);
      const wy = ((boat.y + (Math.random() - 0.5) * 420) % ISLAND_LOOP_H + ISLAND_LOOP_H) % ISLAND_LOOP_H;
      let clear = true;
      for (const isl of ISLAND_TEMPLATES) {
        if (Math.hypot(wx - isl.x, this._wrapLoopDelta(wy - isl.y)) < isl.r * 1.16) {
          clear = false;
          break;
        }
      }
      if (clear || tries === 5) {
        boat.targetX = wx;
        boat.targetY = wy;
        break;
      }
    }
    boat.stateTimer = 7 + Math.random() * 6;
  }

  _updateBoats(time) {
    if (!this.boats) return;
    const dt = this._lastBoatTime > 0 ? Math.min(0.05, Math.max(0, time - this._lastBoatTime)) : 0.016;
    this._lastBoatTime = time;
    if (dt <= 0) return;

    for (const b of this.boats) {
      b.stateTimer -= dt;

      if (b.state === 'docked') {
        // Resting peacefully beside the island shore, decelerating smoothly to 0
        b.speed += (0 - b.speed) * Math.min(1, 4 * dt);
        if (b.stateTimer <= 0) {
          b.lastDockedIdx = b.targetIslandIdx;
          this._pickBoatDestination(b);
        }
      } else {
        const dx = b.targetX - b.x;
        const dy = this._wrapLoopDelta(b.targetY - b.y);
        const dist = Math.hypot(dx, dy);

        // Compute desired heading (0 = straight UP, matching sprite orientation)
        let desiredHeading = Math.atan2(dx, -dy);

        // Gentle island coastline avoidance so boats gracefully curve around land!
        for (let i = 0; i < ISLAND_TEMPLATES.length; i++) {
          const isl = ISLAND_TEMPLATES[i];
          const ix = b.x - isl.x;
          const iy = this._wrapLoopDelta(b.y - isl.y);
          const idist = Math.hypot(ix, iy);
          const safeR = isl.r * (b.state === 'approach' && i === b.targetIslandIdx ? 1.04 : 1.24);
          if (idist < safeR && idist > 0.1) {
            const awayHeading = Math.atan2(ix, -iy);
            const blend = Math.min(1, (safeR - idist) / (isl.r * 0.35));
            let diff = awayHeading - desiredHeading;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            desiredHeading += diff * blend * 0.85;
          }
        }

        // Smooth shortest-arc rudder turn
        let hDiff = desiredHeading - b.heading;
        while (hDiff > Math.PI) hDiff -= Math.PI * 2;
        while (hDiff < -Math.PI) hDiff += Math.PI * 2;
        const maxTurn = 1.45 * dt;
        b.heading += Math.max(-maxTurn, Math.min(maxTurn, hDiff));

        // Target speed (gently slows as it pulls into an island dock!)
        let targetSpeed = b.baseSpeed;
        if (b.state === 'approach' && dist < 44) {
          targetSpeed = b.baseSpeed * Math.max(0.24, dist / 44);
        }
        b.speed += (targetSpeed - b.speed) * Math.min(1, 2.8 * dt);

        b.x += Math.sin(b.heading) * b.speed * dt;
        b.y = ((b.y - Math.cos(b.heading) * b.speed * dt) % ISLAND_LOOP_H + ISLAND_LOOP_H) % ISLAND_LOOP_H;

        // Keep gently inside navigable ocean margins
        if (b.x < 18) { b.x = 18; b.heading = Math.abs(b.heading); }
        if (b.x > WORLD_W - 18) { b.x = WORLD_W - 18; b.heading = -Math.abs(b.heading); }

        // Arrive at island anchorage -> stop & bob peacefully for 4.5-8.5s!
        if (b.state === 'approach' && dist < 12) {
          b.state = 'docked';
          b.stateTimer = 4.5 + Math.random() * 4.0;
        } else if (dist < 18 || b.stateTimer <= 0) {
          this._pickBoatDestination(b);
        }
      }

      // Record soft stern wake foam points while moving
      b.wakeAccum += dt;
      if (b.speed > 3.5 && b.wakeAccum >= 0.14) {
        b.wakeAccum = 0;
        const sternX = b.x - Math.sin(b.heading) * (b.size * 0.42);
        const sternY = ((b.y + Math.cos(b.heading) * (b.size * 0.42)) % ISLAND_LOOP_H + ISLAND_LOOP_H) % ISLAND_LOOP_H;
        b.wake.push({ x: sternX, y: sternY, heading: b.heading, life: 1.5, maxLife: 1.5 });
        if (b.wake.length > 14) b.wake.shift();
      }
      for (let i = b.wake.length - 1; i >= 0; i--) {
        b.wake[i].life -= dt;
        if (b.wake[i].life <= 0) b.wake.splice(i, 1);
      }
    }
  }

  drawBoats(ctx, islandOffset, time, isXmas = false, isRetro = false) {
    this._updateBoats(time);
    if (!this.boats) return;

    const scroll = ((islandOffset % ISLAND_LOOP_H) + ISLAND_LOOP_H) % ISLAND_LOOP_H;
    ctx.save();

    for (const b of this.boats) {
      const sy = ((b.y + scroll) % ISLAND_LOOP_H) - 170;
      if (sy < -60 || sy > WORLD_H + 60) continue;

      if (isRetro) {
        // Chunky 8-bit pixel sailboat / pixel pirate ship with crisp pixel wake squares!
        const bx = Math.round(b.x / 2) * 2;
        const by = Math.round(sy / 2) * 2;
        const bob = Math.floor(Math.sin(time * 4 + b.seed) * 1.5) * 2;
        // Trailing square pixel wake dots
        ctx.fillStyle = '#bae6fd';
        for (let i = 0; i < b.wake.length; i += 2) {
          const wp = b.wake[i];
          const wy = ((wp.y + scroll) % ISLAND_LOOP_H) - 170;
          if (Math.abs(wy - sy) > 90) continue;
          ctx.fillRect(Math.round(wp.x / 2) * 2 - 2, Math.round(wy / 2) * 2, 3, 3);
        }
        ctx.save();
        ctx.translate(bx, by + bob);
        // Dark pixel outline hull
        ctx.fillStyle = '#0d253f';
        ctx.fillRect(-10, -2, 20, 8);
        ctx.fillRect(-8, 6, 16, 2);
        // Wooden hull pixels
        ctx.fillStyle = b.type === 'pirate' ? '#7c2d12' : '#d97706';
        ctx.fillRect(-8, 0, 16, 4);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(-6, 0, 12, 2);
        // Mast + Pixel Sail
        ctx.fillStyle = '#0d253f';
        ctx.fillRect(-2, -14, 4, 14);
        ctx.fillStyle = b.type === 'pirate' ? '#1e293b' : '#ffffff';
        ctx.fillRect(-8, -12, 12, 8);
        ctx.fillStyle = b.type === 'pirate' ? '#ef4444' : '#ef4444';
        ctx.fillRect(-2, -16, 6, 3);
        ctx.restore();
        continue;
      }

      // 1. Curved soft white foam wake trailing behind the moving boat
      if (b.wake.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 0; i < b.wake.length; i++) {
          const wp = b.wake[i];
          const wy = ((wp.y + scroll) % ISLAND_LOOP_H) - 170;
          if (Math.abs(wy - sy) > 120) continue;
          const prog = 1 - wp.life / wp.maxLife;
          const alpha = (1 - prog) * 0.42;
          const spread = 2.2 + prog * 6.5;
          const px = Math.cos(wp.heading) * spread;
          const py = Math.sin(wp.heading) * spread;
          ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
          const dotR = 1.1 + prog * 1.4;
          ctx.beginPath();
          ctx.arc(wp.x + px, wy + py, dotR, 0, Math.PI * 2);
          ctx.arc(wp.x - px, wy - py, dotR, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      ctx.save();
      const bob = Math.sin(time * 2.6 + b.seed) * 1.0;
      const roll = Math.sin(time * 2.1 + b.seed) * 0.045;
      ctx.translate(b.x, sy + bob);

      // 2. Gentle concentric anchor ripples when stopped beside an island!
      if (b.state === 'docked' || b.speed < 3.5) {
        const rp = (time * 0.55 + b.seed) % 1;
        ctx.strokeStyle = `rgba(224, 242, 254, ${((1 - rp) * 0.45).toFixed(2)})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(0, 0, b.size * (0.34 + rp * 0.34), b.size * (0.28 + rp * 0.28), b.heading, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 3. Soft drop shadow on the ocean surface
      ctx.save();
      ctx.translate(2.2, 3.0);
      ctx.rotate(b.heading + roll);
      ctx.fillStyle = 'rgba(2, 44, 72, 0.24)';
      ctx.beginPath();
      ctx.ellipse(0, 0, b.size * 0.22, b.size * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 4. Crisp miniature studio comic-book boat sprite!
      ctx.rotate(b.heading + roll);
      const sprite = this.boatSprites?.[b.type];
      if (sprite && sprite.complete && sprite.naturalWidth > 0) {
        ctx.drawImage(sprite, -b.size / 2, -b.size / 2, b.size, b.size);
      }
      if (isXmas) {
        const bulbs = ['#ef4444', '#fde047', '#22c55e', '#38bdf8'];
        for (let k = 0; k < 4; k++) {
          const ly = -b.size * 0.24 + k * (b.size * 0.16);
          const lx = (k % 2 === 0 ? -1 : 1) * b.size * 0.14;
          const tw = 0.55 + 0.45 * Math.sin(time * 6 + b.seed + k * 1.7);
          ctx.fillStyle = bulbs[k];
          ctx.globalAlpha = tw;
          ctx.beginPath();
          ctx.arc(lx, ly, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }

    ctx.restore();
  }

  drawSeagulls(ctx, islandOffset, time) {
    const scroll = ((islandOffset * 1.18 % ISLAND_LOOP_H) + ISLAND_LOOP_H) % ISLAND_LOOP_H;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Pass 1: all seagull ocean shadows in 1 batched stroke
    ctx.strokeStyle = 'rgba(2, 44, 72, 0.14)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (const f of SEAGULL_FLOCKS) {
      const baseY = ((f.y + scroll) % ISLAND_LOOP_H) - 100;
      if (baseY < -60 || baseY > WORLD_H + 60) continue;
      const baseX = ((f.x + time * f.vx) % (WORLD_W + 80) + WORLD_W + 80) % (WORLD_W + 80) - 40;
      for (let i = 0; i < f.count; i++) {
        const gx = baseX + (i === 0 ? 0 : (i % 2 === 1 ? -1 : 1) * (10 + i * 5));
        const gy = baseY + i * 9;
        const flap = Math.sin(time * 7.5 + f.seed + i * 1.3) * 3.2;
        ctx.moveTo(gx + 5, gy + 18 - flap * 0.6);
        ctx.quadraticCurveTo(gx + 8, gy + 15, gx + 10, gy + 18);
        ctx.quadraticCurveTo(gx + 12, gy + 15, gx + 15, gy + 18 - flap * 0.6);
      }
    }
    ctx.stroke();
    // Pass 2: all crisp white cartoon gull wings in 1 batched stroke
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const f of SEAGULL_FLOCKS) {
      const baseY = ((f.y + scroll) % ISLAND_LOOP_H) - 100;
      if (baseY < -60 || baseY > WORLD_H + 60) continue;
      const baseX = ((f.x + time * f.vx) % (WORLD_W + 80) + WORLD_W + 80) % (WORLD_W + 80) - 40;
      for (let i = 0; i < f.count; i++) {
        const gx = baseX + (i === 0 ? 0 : (i % 2 === 1 ? -1 : 1) * (10 + i * 5));
        const gy = baseY + i * 9;
        const flap = Math.sin(time * 7.5 + f.seed + i * 1.3) * 3.2;
        ctx.moveTo(gx - 6, gy - flap);
        ctx.quadraticCurveTo(gx - 2.5, gy - 3, gx, gy);
        ctx.quadraticCurveTo(gx + 2.5, gy - 3, gx + 6, gy - flap);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  drawMistClouds(ctx, offset, biome) {
    ctx.save();
    ctx.fillStyle = biome.warmth > 0.45 ? 'rgba(254, 215, 170, 0.1)' : 'rgba(255, 255, 255, 0.1)';
    ctx.beginPath();
    for (const m of MIST_CLOUDS) {
      const y = ((m.y + offset) % (WORLD_H + 260)) - 130;
      ctx.moveTo(m.x + m.r, y);
      ctx.arc(m.x, y, m.r, 0, Math.PI * 2);
      const r2 = m.r * 0.75;
      ctx.moveTo(m.x + m.r * 0.65 + r2, y + 6);
      ctx.arc(m.x + m.r * 0.65, y + 6, r2, 0, Math.PI * 2);
      const r3 = m.r * 0.7;
      ctx.moveTo(m.x - m.r * 0.6 + r3, y + 8);
      ctx.arc(m.x - m.r * 0.6, y + 8, r3, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.restore();
  }

  drawIslands(ctx, islandOffset, time, biome, isXmas = false, isRetro = false) {
    const scroll = ((islandOffset % ISLAND_LOOP_H) + ISLAND_LOOP_H) % ISLAND_LOOP_H;
    for (const isl of ISLAND_TEMPLATES) {
      const y = ((isl.y + scroll) % ISLAND_LOOP_H) - 170;
      if (y < -180 || y > WORLD_H + 180) continue;
      this.drawSingleIsland(
        ctx,
        isl.x,
        y,
        isl.r,
        isl.type,
        isl.rot || 0,
        time,
        biome,
        isl.seed || 1,
        isl.lobes || 5,
        !!isl.flipX,
        isXmas,
        isRetro
      );
    }
  }

  _organicCoastPath(ctx, r, lobes = 5, seed = 1, aspectY = 0.84) {
    ctx.beginPath();
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const wobble =
        1 +
        0.095 * Math.sin(a * lobes + seed) +
        0.055 * Math.cos(a * 3 - seed * 1.3) +
        0.03 * Math.sin(a * 2 + seed * 2.1);
      const px = Math.cos(a) * r * wobble;
      const py = Math.sin(a) * r * aspectY * wobble;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  _drawCanopyClusters(ctx, r, seed, count = 8) {
    // Rich cartoon foliage puffs around the island interior + colorful tropical flower accents
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + seed * 0.6;
      const dist = r * (0.34 + (i % 3) * 0.11);
      const bx = Math.cos(a) * dist;
      const by = Math.sin(a) * dist * 0.8;
      const br = r * (0.17 + (i % 2) * 0.05);
      // Leafy drop shadow
      ctx.fillStyle = 'rgba(20, 45, 10, 0.25)';
      ctx.beginPath();
      ctx.arc(bx + 2, by + 2.5, br, 0, Math.PI * 2);
      ctx.fill();
      // Main emerald bush puff
      ctx.fillStyle = i % 2 === 0 ? '#4d7c0f' : '#65a30d';
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      // Sunlit lime top highlight
      ctx.fillStyle = '#a3e635';
      ctx.globalAlpha = 0.42;
      ctx.beginPath();
      ctx.arc(bx - br * 0.26, by - br * 0.26, br * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    // Tiny hibiscus tropical blossoms
    const flowers = ['#f472b6', '#facc15', '#fb7185'];
    for (let i = 0; i < 4; i++) {
      const a = i * 1.65 + seed;
      const fx = Math.cos(a) * r * 0.48;
      const fy = Math.sin(a) * r * 0.36;
      ctx.fillStyle = flowers[i % flowers.length];
      ctx.beginPath();
      ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawBeachUmbrella(ctx, x, y, colorA = '#ef4444', colorB = '#ffffff', scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.beginPath();
    ctx.ellipse(2.5, 2.5, 7, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 6; i++) {
      const a0 = (i / 6) * Math.PI * 2;
      const a1 = ((i + 1) / 6) * Math.PI * 2;
      ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 6.8, a0, a1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, 0, 6.8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, 0, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawRockCluster(ctx, x, y, s = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.beginPath();
    ctx.ellipse(2, 2.5, 8.5, 5.5, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#78716c';
    ctx.strokeStyle = '#292524';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(-2, 0, 6.5, 4.8, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#a8a29e';
    ctx.beginPath();
    ctx.ellipse(3.5, 1.5, 4.8, 3.6, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  drawSingleIsland(ctx, x, y, r, type, rot, time, biome, seed = 1, lobes = 5, flipX = false, isXmas = false, isRetro = false) {
    const sprite = isRetro
      ? this.retroIslandSprites?.[type]
      : isXmas
      ? this.xmasIslandSprites?.[type]
      : this.islandSprites?.[type];
    if (sprite && sprite.complete && sprite.naturalWidth > 0) {
      ctx.save();
      ctx.translate(isRetro ? Math.round(x) : x, isRetro ? Math.round(y) : y);
      // Keep cozy winter & 8-bit retro pixel islands crisp and upright
      ctx.rotate(isRetro ? 0 : isXmas ? rot * 0.12 : rot);
      if (flipX && !isXmas && !isRetro) ctx.scale(-1, 1);

      const drawSize = Math.round(r * (isRetro ? 2.68 : isXmas ? 2.65 : 2.55));
      if (isRetro) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
        ctx.restore();
        return;
      }

      // 1. Crisp Studio Comic-Book Island Sprite
      const drawImg = this._getDrawSprite(sprite, 240);
      ctx.drawImage(drawImg, -drawSize / 2, -drawSize / 2, drawSize, drawSize);

      // 2. Live Animated Landmark Details!
      if (isXmas) {
        if (type === 'lighthouse') {
          // Rotating warm golden winter lighthouse beacon!
          const lx = drawSize * 0.11;
          const ly = -drawSize * 0.31;
          const beamA = time * 1.45 + seed;
          ctx.save();
          ctx.translate(lx, ly);
          ctx.rotate(beamA);
          const bg = ctx.createLinearGradient(0, 0, drawSize * 0.44, 0);
          bg.addColorStop(0, 'rgba(254, 240, 138, 0.58)');
          bg.addColorStop(1, 'rgba(254, 240, 138, 0)');
          ctx.fillStyle = bg;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(drawSize * 0.44, -drawSize * 0.12);
          ctx.lineTo(drawSize * 0.44, drawSize * 0.12);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else if (type === 'village') {
          // Twinkling colorful Christmas tree lights & star glow in the center plaza!
          const tw = 0.65 + 0.35 * Math.sin(time * 5.2 + seed);
          this._drawSparkleTwinkle(ctx, 0, -drawSize * 0.16, 6.2 * tw, '#fef08a');
          const lightCols = ['#ef4444', '#fde047', '#38bdf8', '#22c55e'];
          for (let k = 0; k < 4; k++) {
            const p = 0.45 + 0.55 * Math.sin(time * 6.5 + seed + k * 1.6);
            ctx.fillStyle = lightCols[k];
            ctx.globalAlpha = p;
            ctx.beginPath();
            ctx.arc((k - 1.5) * drawSize * 0.04, -drawSize * 0.06 + (k % 2) * drawSize * 0.05, 2.3, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        } else if (type === 'volcano') {
          // Cozy rising white chimney smoke puffs from Santa's North Pole Workshop!
          for (let k = 0; k < 3; k++) {
            const prog = (time * 0.48 + k / 3 + seed * 0.1) % 1;
            const sx = -drawSize * 0.07 + Math.sin(prog * 5 + k) * 5;
            const sy = -drawSize * 0.18 - prog * drawSize * 0.18;
            ctx.fillStyle = `rgba(255, 255, 255, ${((1 - prog) * 0.55).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(sx, sy, 3.2 + prog * 5.5, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (type === 'pyramid') {
          // Sparkling ice crystal diamond twinkles across the Polar Ice Castle spires!
          const tw1 = Math.sin(time * 4.6 + seed);
          const tw2 = Math.cos(time * 3.9 + seed * 1.4);
          if (tw1 > 0.15) this._drawSparkleTwinkle(ctx, 0, -drawSize * 0.28, 5.5 * tw1, '#e0f2fe');
          if (tw2 > 0.15) this._drawSparkleTwinkle(ctx, drawSize * 0.12, -drawSize * 0.1, 4.6 * tw2, '#fef08a');
        } else if (type === 'cove' || type === 'atoll') {
          // Frosty snow & candy crystal glint
          const tw = Math.sin(time * 4.2 + seed);
          if (tw > 0.2) this._drawSparkleTwinkle(ctx, drawSize * 0.06, -drawSize * 0.04, 5.0 * tw, '#ffffff');
        }
        ctx.restore();
        return;
      }

      if (type === 'lighthouse') {
        // Rotating golden lighthouse beacon sweeping gently across the coastal waters!
        const lx = -drawSize * 0.13;
        const ly = -drawSize * 0.16;
        const beamA = time * 1.45 + seed;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(beamA);
        const bg = ctx.createLinearGradient(0, 0, drawSize * 0.44, 0);
        bg.addColorStop(0, 'rgba(254, 240, 138, 0.52)');
        bg.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(drawSize * 0.44, -drawSize * 0.12);
        ctx.lineTo(drawSize * 0.44, drawSize * 0.12);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (type === 'village') {
        // Warm flickering beach campfire glow
        const fx = -drawSize * 0.24;
        const fy = drawSize * 0.13;
        const fl = 0.85 + Math.sin(time * 13 + seed) * 0.15;
        const fg = ctx.createRadialGradient(fx, fy, 1, fx, fy, drawSize * 0.1 * fl);
        fg.addColorStop(0, 'rgba(254, 240, 138, 0.65)');
        fg.addColorStop(0.5, 'rgba(251, 146, 60, 0.28)');
        fg.addColorStop(1, 'rgba(251, 146, 60, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(fx, fy, drawSize * 0.1 * fl, 0, Math.PI * 2);
        ctx.fill();
      } else if (type === 'cove') {
        // Glinting cartoon gold sparkle over the open pirate treasure chest!
        const tw = Math.sin(time * 4.5 + seed);
        if (tw > 0.2) {
          this._drawSparkleTwinkle(ctx, drawSize * 0.14, drawSize * 0.05, 5.5 * ((tw - 0.2) / 0.8), '#fef08a');
        }
      } else if (type === 'volcano') {
        // Sparkling frothy waterfall mist shimmer in the turquoise crater lagoon
        const mistA = 0.35 + Math.sin(time * 7 + seed) * 0.2;
        ctx.fillStyle = `rgba(255, 255, 255, ${mistA.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(drawSize * 0.06, -drawSize * 0.09, drawSize * 0.045, 0, Math.PI * 2);
        ctx.fill();
      } else if (type === 'pyramid') {
        // Subtle glowing golden temple braziers at the pyramid crown
        const bp = 0.45 + Math.sin(time * 11 + seed) * 0.2;
        ctx.fillStyle = `rgba(254, 240, 138, ${bp.toFixed(2)})`;
        for (const [bx, by] of [[-0.042, -0.042], [0.042, -0.042], [-0.042, 0.036], [0.042, 0.036]]) {
          ctx.beginPath();
          ctx.arc(drawSize * bx, drawSize * by, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
      return;
    }

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);

    // 1. Deep sapphire shelf shadow + crystal turquoise coral shelf
    ctx.fillStyle = 'rgba(2, 52, 84, 0.22)';
    this._organicCoastPath(ctx, r * 1.4, lobes, seed);
    ctx.fill();

    ctx.fillStyle = 'rgba(103, 232, 249, 0.34)';
    this._organicCoastPath(ctx, r * 1.3, lobes, seed);
    ctx.fill();

    ctx.fillStyle = 'rgba(45, 212, 191, 0.38)';
    this._organicCoastPath(ctx, r * 1.15, lobes, seed);
    ctx.fill();

    // Subtle submerged colorful coral patches in the shallow reef
    const coralColors = ['rgba(244, 114, 182, 0.32)', 'rgba(251, 146, 60, 0.3)', 'rgba(167, 139, 250, 0.28)'];
    for (let i = 0; i < 4; i++) {
      const ca = seed * 1.4 + i * 1.55;
      const cx = Math.cos(ca) * r * 1.18;
      const cy = Math.sin(ca) * r * 0.96;
      ctx.fillStyle = coralColors[i % coralColors.length];
      ctx.beginPath();
      ctx.arc(cx, cy, 4.5 + (i % 2) * 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Smooth animated double-ripple rolling white shoreline surf!
    const wavePhase = (time * 0.65 + seed * 0.4) % 1;
    const outerScale = 1.04 + wavePhase * 0.14;
    ctx.save();
    ctx.scale(outerScale, outerScale);
    ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - wavePhase) * 0.52})`;
    ctx.lineWidth = 2.2;
    this._organicCoastPath(ctx, r * 1.01, lobes, seed);
    ctx.stroke();
    ctx.restore();

    const innerPulse = 1 + Math.sin(time * 2.5 + seed) * 0.025;
    ctx.save();
    ctx.scale(innerPulse, innerPulse);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.setLineDash([12, 7]);
    this._organicCoastPath(ctx, r * 1.04, lobes, seed);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // --- Type A: Crystal Coral Atoll ---
    if (type === 'atoll') {
      const sandGrad = ctx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.15, 0, 0, r);
      sandGrad.addColorStop(0, '#fef3c7');
      sandGrad.addColorStop(0.7, '#f6d580');
      sandGrad.addColorStop(1, '#d99e3e');
      ctx.fillStyle = sandGrad;
      ctx.strokeStyle = '#9a6523';
      ctx.lineWidth = 1.8;
      this._organicCoastPath(ctx, r * 0.96, lobes, seed);
      ctx.fill();
      ctx.stroke();

      // Crystal emerald-turquoise inner lagoon with shimmering ripple
      const lagGrad = ctx.createRadialGradient(-4, -4, 3, 0, 0, r * 0.62);
      lagGrad.addColorStop(0, '#67e8f9');
      lagGrad.addColorStop(0.55, '#06b6d4');
      lagGrad.addColorStop(1, '#0284c7');
      ctx.fillStyle = lagGrad;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1.6;
      this._organicCoastPath(ctx, r * 0.58, 4, seed + 1);
      ctx.fill();
      ctx.stroke();

      // Tiny wooden sandbar jetty + colorful striped umbrella + palms
      ctx.fillStyle = '#92400e';
      ctx.fillRect(r * 0.26, -3, 16, 6);
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 0.9;
      ctx.strokeRect(r * 0.26, -3, 16, 6);

      this._drawBeachUmbrella(ctx, -r * 0.62, 14, '#f43f5e', '#ffffff', 0.92);
      this.drawPalmTree(ctx, -r * 0.64, -10, 0.78, time);
      this.drawPalmTree(ctx, r * 0.6, 12, 0.72, time + 0.8);
      ctx.restore();
      return;
    }

    // 3. Sunlit Golden Sandy Beach (with warm wet-sand rim & cartoon outline)
    const sandGrad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r);
    sandGrad.addColorStop(0, '#fef3c7');
    sandGrad.addColorStop(0.62, '#f6d071');
    sandGrad.addColorStop(0.88, '#e3ad4b');
    sandGrad.addColorStop(1, '#c98e32');
    ctx.fillStyle = sandGrad;
    ctx.strokeStyle = '#854d0e';
    ctx.lineWidth = 1.8;
    this._organicCoastPath(ctx, r * 0.97, lobes, seed);
    ctx.fill();
    ctx.stroke();

    // Cute tiny starfish / beach pebble dots on sand
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.arc(r * 0.76, -r * 0.14, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.arc(-r * 0.72, r * 0.22, 1.8, 0, Math.PI * 2);
    ctx.arc(-r * 0.65, r * 0.28, 1.4, 0, Math.PI * 2);
    ctx.fill();

    // 4. Lush Layered Jungle Interior
    const grassGrad = ctx.createRadialGradient(-r * 0.22, -r * 0.22, r * 0.08, 0, 0, r * 0.82);
    grassGrad.addColorStop(0, '#a3e635');
    grassGrad.addColorStop(0.52, '#65a30d');
    grassGrad.addColorStop(1, '#365314');
    ctx.fillStyle = grassGrad;
    ctx.strokeStyle = '#365314';
    ctx.lineWidth = 1.4;
    this._organicCoastPath(ctx, r * 0.77, lobes, seed + 0.5);
    ctx.fill();
    ctx.stroke();

    if (type !== 'palm') {
      this._drawCanopyClusters(ctx, r * 0.74, seed, 8);
    }

    // --- Type B: Golden Aztec Step-Pyramid ---
    if (type === 'pyramid') {
      // Diagonal drop shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
      ctx.fillRect(-r * 0.44 + 8, -r * 0.34 + 8, r * 0.9, r * 0.7);

      for (let i = 0; i < 5; i++) {
        const s = r * 0.92 * (1 - i * 0.17);
        const h = s * 0.72;
        const yOff = -i * 5.0;
        const g = ctx.createLinearGradient(-s / 2, yOff - h / 2, s / 2, yOff + h / 2);
        g.addColorStop(0, i % 2 === 0 ? '#fde047' : '#fef08a');
        g.addColorStop(0.6, i % 2 === 0 ? '#eab308' : '#ca8a04');
        g.addColorStop(1, '#92400e');
        ctx.fillStyle = g;
        ctx.strokeStyle = '#713f12';
        ctx.lineWidth = 1.2;
        ctx.fillRect(-s / 2, yOff - h / 2, s, h);
        ctx.strokeRect(-s / 2, yOff - h / 2, s, h);
      }

      // Grand central limestone staircase
      ctx.fillStyle = '#fef9c3';
      ctx.strokeStyle = '#854d0e';
      ctx.lineWidth = 1.1;
      ctx.fillRect(-5.5, -26, 11, 35);
      ctx.strokeRect(-5.5, -26, 11, 35);
      for (let st = -22; st <= 6; st += 3.8) {
        ctx.beginPath(); ctx.moveTo(-5.5, st); ctx.lineTo(5.5, st); ctx.stroke();
      }

      // Twin flickering temple braziers on top altar!
      const flicker = 2.4 + Math.sin(time * 16 + seed) * 0.7;
      for (const tx of [-7, 7]) {
        ctx.fillStyle = 'rgba(251, 146, 60, 0.45)';
        ctx.beginPath(); ctx.arc(tx, -25, flicker * 1.9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(tx, -25, flicker * 0.8, 0, Math.PI * 2); ctx.fill();
      }

      // Mossy vine accents at base corners
      ctx.fillStyle = '#4d7c0f';
      ctx.beginPath();
      ctx.arc(-r * 0.36, r * 0.2, 5.5, 0, Math.PI * 2);
      ctx.arc(r * 0.36, -r * 0.16, 4.8, 0, Math.PI * 2);
      ctx.fill();

      this.drawPalmTree(ctx, -r * 0.56, -4, 0.85, time);
      this.drawPalmTree(ctx, r * 0.56, 8, 0.8, time + 0.7);
      this.drawPalmTree(ctx, -r * 0.22, r * 0.44, 0.74, time + 1.4);
    } else if (type === 'village') {
      // --- Type C: Tiki Harbor Village with Plank Pier, Moored Boat & Plaza Campfire ---
      // Wooden plank pier extending into the turquoise cove
      ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
      ctx.fillRect(r * 0.62, 15, 28, 8);
      ctx.fillStyle = '#a16207';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.1;
      ctx.fillRect(r * 0.6, 11, 28, 8);
      ctx.strokeRect(r * 0.6, 11, 28, 8);
      for (let px = r * 0.64; px < r * 0.6 + 26; px += 4.5) {
        ctx.beginPath(); ctx.moveTo(px, 11); ctx.lineTo(px, 19); ctx.stroke();
      }
      // Tiny moored rowboat bobbing beside the pier
      const boatBob = Math.sin(time * 3 + seed) * 1.5;
      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(r * 0.82, 26 + boatBob, 7, 3.2, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Sandy village plaza & footpaths
      ctx.fillStyle = 'rgba(254, 240, 138, 0.55)';
      ctx.beginPath();
      ctx.ellipse(2, 1, 22, 16, 0, 0, Math.PI * 2);
      ctx.fill();

      // Flickering beach campfire in the village center!
      const cf = 3.2 + Math.sin(time * 14 + seed) * 0.9;
      ctx.fillStyle = 'rgba(251, 146, 60, 0.42)';
      ctx.beginPath(); ctx.arc(2, 1, cf * 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.arc(2, 1, cf, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.arc(2, 0.5, cf * 0.52, 0, Math.PI * 2); ctx.fill();

      // Tiki Huts (conical thatched & terracotta roofs!)
      const huts = [
        { x: -24, y: -14, roof: '#dc2626', stroke: '#7f1d1d' },
        { x: 16, y: -20, roof: '#ea580c', stroke: '#7c2d12' },
        { x: -16, y: 16, roof: '#d97706', stroke: '#78350f' },
        { x: 25, y: 8, roof: '#dc2626', stroke: '#7f1d1d' },
      ];
      for (const h of huts) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
        ctx.beginPath(); ctx.ellipse(h.x + 3, h.y + 4, 11.5, 9.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#92400e';
        ctx.beginPath(); ctx.arc(h.x, h.y + 1, 8.2, 0, Math.PI * 2); ctx.fill();
        if (biome.twilight > 0.2 || biome.warmth > 0.35) {
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(h.x - 2, h.y + 4, 4, 3);
        }
        // Conical cartoon thatched roof
        const rg = ctx.createRadialGradient(h.x - 3, h.y - 4, 1.5, h.x, h.y, 12);
        rg.addColorStop(0, '#fde047');
        rg.addColorStop(0.25, h.roof);
        rg.addColorStop(1, h.stroke);
        ctx.fillStyle = rg;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(h.x, h.y, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Top thatch peak
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.arc(h.x, h.y, 2.2, 0, Math.PI * 2); ctx.fill();
      }
      this._drawBeachUmbrella(ctx, 42, 24, '#0ea5e9', '#ffffff', 0.85);
      this.drawPalmTree(ctx, -44, 6, 0.86, time);
      this.drawPalmTree(ctx, 42, -16, 0.86, time + 0.6);
      this.drawPalmTree(ctx, -6, -36, 0.8, time + 1.1);
      this.drawPalmTree(ctx, 10, 34, 0.76, time + 1.7);
    } else if (type === 'volcano') {
      // --- Type D: Emerald Crater Lagoon with Cascading Waterfall! ---
      const hill = ctx.createRadialGradient(-9, -9, 5, 0, 0, r * 0.66);
      hill.addColorStop(0, '#84cc16');
      hill.addColorStop(0.55, '#4d7c0f');
      hill.addColorStop(1, '#365314');
      ctx.fillStyle = hill;
      ctx.strokeStyle = '#1a2e05';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, -3, r * 0.58, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Rocky crater ridge
      ctx.fillStyle = '#78716c';
      ctx.strokeStyle = '#292524';
      ctx.lineWidth = 1.3;
      this._organicCoastPath(ctx, r * 0.36, 7, seed + 2, 0.94);
      ctx.fill();
      ctx.stroke();

      // Glowing turquoise crater lake with animated concentric ripple!
      const lakeG = ctx.createRadialGradient(-3, -5, 2, 0, -2, r * 0.25);
      lakeG.addColorStop(0, '#a5f3fc');
      lakeG.addColorStop(0.65, '#06b6d4');
      lakeG.addColorStop(1, '#0284c7');
      ctx.fillStyle = lakeG;
      ctx.beginPath();
      ctx.arc(0, -2, r * 0.24, 0, Math.PI * 2);
      ctx.fill();

      const ripR = ((time * 10 + seed * 4) % (r * 0.2));
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.7 * (1 - ripR / (r * 0.2))})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, -2, ripR, 0, Math.PI * 2);
      ctx.stroke();

      // Animated cascading white waterfall spilling down to a foaming cove pool!
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(4, r * 0.16);
      ctx.quadraticCurveTo(10, r * 0.44, 14, r * 0.72);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([5, 5]);
      ctx.lineDashOffset = -time * 24;
      ctx.beginPath();
      ctx.moveTo(4, r * 0.16);
      ctx.quadraticCurveTo(10, r * 0.44, 14, r * 0.72);
      ctx.stroke();
      ctx.setLineDash([]);

      // Foam splash at bottom of waterfall
      const splash = 4.5 + Math.sin(time * 9 + seed) * 1.4;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.beginPath();
      ctx.arc(14, r * 0.74, splash, 0, Math.PI * 2);
      ctx.fill();

      this._drawRockCluster(ctx, -r * 0.42, -r * 0.28, 0.85);
      this.drawPalmTree(ctx, -r * 0.56, 12, 0.82, time);
      this.drawPalmTree(ctx, r * 0.54, -12, 0.78, time + 0.9);
      this.drawPalmTree(ctx, -r * 0.2, r * 0.46, 0.7, time + 1.5);
    } else if (type === 'lighthouse') {
      // --- Type E (NEW!): Coastal Lighthouse Bluff with Rotating Golden Beacon! ---
      this._drawRockCluster(ctx, -r * 0.44, -r * 0.22, 1.0);
      this._drawRockCluster(ctx, r * 0.42, r * 0.26, 0.85);

      // Cute white-walled keeper's cottage with red roof
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(-28, 4, 19, 14);
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.fillRect(-30, 1, 18, 13);
      ctx.strokeRect(-30, 1, 18, 13);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-31, 0, 20, 7);
      ctx.strokeRect(-31, 0, 20, 7);

      // Rotating golden lighthouse light beam sweeping over the ocean!
      const beamAngle = time * 1.15 + seed;
      ctx.save();
      ctx.translate(10, -8);
      ctx.rotate(beamAngle);
      const beamG = ctx.createRadialGradient(0, 0, 4, 0, 0, r * 1.55);
      beamG.addColorStop(0, 'rgba(254, 240, 138, 0.62)');
      beamG.addColorStop(0.5, 'rgba(254, 240, 138, 0.22)');
      beamG.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = beamG;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r * 1.55, -0.26, 0.26);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Red & white striped cartoon lighthouse tower (top-down 3D perspective)
      ctx.fillStyle = 'rgba(0,0,0,0.26)';
      ctx.beginPath(); ctx.ellipse(16, -2, 13, 10, 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(10, -8, 11.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(10, -8, 8.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(10, -8, 5.2, 0, Math.PI * 2); ctx.fill();
      // Glowing lantern cupola dome
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(10, -8, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      this.drawPalmTree(ctx, -r * 0.5, 22, 0.78, time);
      this.drawPalmTree(ctx, r * 0.48, -22, 0.75, time + 0.8);
    } else if (type === 'cove') {
      // --- Type F (NEW!): Treasure Cove / Shipwreck Bay! ---
      this._drawRockCluster(ctx, -r * 0.48, -r * 0.22, 1.0);
      this._drawRockCluster(ctx, r * 0.36, -r * 0.32, 0.8);

      // Sandy treasure clearing
      ctx.fillStyle = '#f6d071';
      ctx.beginPath();
      ctx.ellipse(4, 6, r * 0.44, r * 0.3, 0.1, 0, Math.PI * 2);
      ctx.fill();

      // Iconic Red "X" Marks the Spot on the beach!
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-12, 0); ctx.lineTo(0, 12);
      ctx.moveTo(0, 0); ctx.lineTo(-12, 12);
      ctx.stroke();

      // Half-buried gleaming wooden treasure chest next to the X!
      ctx.fillStyle = '#92400e';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.3;
      ctx.fillRect(8, -2, 14, 10);
      ctx.strokeRect(8, -2, 14, 10);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(8, 2, 14, 2.5);
      // Glinting sparkle on the treasure chest
      const glint = 0.5 + 0.5 * Math.sin(time * 6 + seed);
      ctx.fillStyle = `rgba(254, 249, 195, ${0.4 + glint * 0.6})`;
      ctx.beginPath();
      ctx.arc(15, 3, 2.2 + glint * 1.4, 0, Math.PI * 2);
      ctx.fill();

      // Weathered wooden rowboat pulled up on the southern shore
      ctx.save();
      ctx.translate(-16, r * 0.52);
      ctx.rotate(-0.45);
      ctx.fillStyle = '#78350f';
      ctx.strokeStyle = '#292524';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 11, 4.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#b45309';
      ctx.fillRect(-5, -3.5, 2.5, 7);
      ctx.fillRect(2, -3.5, 2.5, 7);
      ctx.restore();

      this.drawPalmTree(ctx, -r * 0.45, 16, 0.84, time);
      this.drawPalmTree(ctx, r * 0.48, 8, 0.82, time + 0.9);
      this.drawPalmTree(ctx, -6, -r * 0.44, 0.76, time + 1.4);
    } else {
      // --- Type G: Charming Twin-Palm Sandbar Islet w/ Beach Umbrella ---
      this._drawBeachUmbrella(ctx, -10, 8, '#f59e0b', '#ffffff', 0.82);
      this.drawPalmTree(ctx, -2, -5, 0.92, time);
      this.drawPalmTree(ctx, 11, 5, 0.7, time + 1.2);
    }

    ctx.restore();
  }

  drawPalmTree(ctx, x, y, s = 1, time = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    const sway = Math.sin(time * 2.2 + x * 0.1) * 0.08;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.beginPath();
    ctx.ellipse(6, 5, 13, 7.5, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Segmented curved palm trunk
    ctx.strokeStyle = '#5c2d0c';
    ctx.lineWidth = 4.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.quadraticCurveTo(3, -6, 1 + sway * 10, -14);
    ctx.stroke();

    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.quadraticCurveTo(3, -6, 1 + sway * 10, -14);
    ctx.stroke();

    const cx = 1 + sway * 10;
    const cy = -14;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.3 + sway;
      ctx.fillStyle = i % 2 === 0 ? '#15803d' : '#22c55e';
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.quadraticCurveTo(
        cx + Math.cos(a - 0.3) * 11.5,
        cy + Math.sin(a - 0.3) * 11.5,
        cx + Math.cos(a) * 18,
        cy + Math.sin(a) * 18
      );
      ctx.quadraticCurveTo(
        cx + Math.cos(a + 0.3) * 11.5,
        cy + Math.sin(a + 0.3) * 11.5,
        cx,
        cy
      );
      ctx.fill();
      ctx.stroke();
    }
    // Tiny coconuts cluster
    ctx.fillStyle = '#713f12';
    ctx.beginPath();
    ctx.arc(cx - 1.8, cy + 1.5, 2.1, 0, Math.PI * 2);
    ctx.arc(cx + 2.1, cy + 1, 1.9, 0, Math.PI * 2);
    ctx.arc(cx, cy - 1.6, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawEntityShadow(ctx, ent) {
    ctx.save();
    ctx.translate(ent.x + 15, ent.y + 24);
    ctx.fillStyle = 'rgba(2, 44, 72, 0.2)';
    ctx.beginPath();
    ctx.ellipse(0, 0, ent.w * 0.49, ent.h * 0.39, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawRetroCloud(ctx, ent, time, spaceFactor = 0) {
    ctx.save();
    ctx.translate(Math.round(ent.x), Math.round(ent.y));
    const zoom = ent.zoomScale || 1;
    const p = Math.max(3, Math.round((ent.w / 22) * zoom));
    const bounce = ent.jumpedOver ? Math.floor(Math.sin(time * 14 + ent.seed) * 1.5) * 2 : 0;
    ctx.translate(0, bounce);

    // Classic chunky 8-bit cloud bitmap (14x9 logical pixels centered at 0,0)
    const rows = [
      '....OOOOOO....',
      '...OLLLLLLO...',
      '.OOLLWWWWLLOO.',
      'OLWWWWWWWWWWLO',
      'OWWWWWWWWWWWWO',
      'OWWWWWWWWWWWWO',
      'OSWWWWWWWWWWWO',
      '.OSSSSSSSSSSO.',
      '..OOOOOOOOOO..',
    ];
    const ox = -7 * p;
    const oy = -4.5 * p;

    // Golden pixel victory sparkles when vaulted over!
    if (ent.jumpedOver) {
      ctx.fillStyle = '#fde047';
      const f = Math.floor(time * 8 + ent.seed) % 2;
      ctx.fillRect(ox - p * 2, oy + (f ? p : 0), p, p);
      ctx.fillRect(-ox + p, oy + (f ? 0 : p), p, p);
      ctx.fillRect(-p * 0.5, oy - p * 2, p, p);
    }

    // Retro cyan pixel space helmet frame in Outer Space
    if (spaceFactor > 0.35) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.fillRect(ox - p, oy - p * 1.5, 16 * p, 11 * p);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ox - p, oy - p * 1.5, 16 * p, p * 0.6);
      ctx.fillRect(ox - p, oy + 9 * p, 16 * p, p * 0.6);
      ctx.fillRect(ox - p, oy - p * 1.5, p * 0.6, 11 * p);
      ctx.fillRect(ox + 14.4 * p, oy - p * 1.5, p * 0.6, 11 * p);
    }

    const pal = {
      O: '#0d253f',
      W: '#ffffff',
      L: '#f0f9ff',
      S: '#bae6fd',
    };
    for (let r = 0; r < rows.length; r++) {
      const line = rows[r];
      for (let c = 0; c < line.length; c++) {
        const ch = line[c];
        if (ch === '.') continue;
        ctx.fillStyle = pal[ch];
        ctx.fillRect(ox + c * p, oy + r * p, p + 0.4, p + 0.4);
      }
    }

    // Expressive 8-bit pixel face (blinks, cheeks, and cute surprised 'O' face when jumped over!)
    const blink = !ent.jumpedOver && ((time + (ent.seed || 0)) % 3.6 > 3.45);
    const lookX = Math.round(Math.sin(time * 2.1 + (ent.seed || 0))) * (p * 0.35);
    ctx.fillStyle = '#0d253f';
    if (blink) {
      ctx.fillRect(-3.2 * p, -0.5 * p, 2 * p, p * 0.6);
      ctx.fillRect(1.2 * p, -0.5 * p, 2 * p, p * 0.6);
    } else {
      ctx.fillRect(-3 * p + lookX, -1.2 * p, p * 1.3, p * 1.6);
      ctx.fillRect(1.7 * p + lookX, -1.2 * p, p * 1.3, p * 1.6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-3 * p + lookX, -1.2 * p, p * 0.55, p * 0.55);
      ctx.fillRect(1.7 * p + lookX, -1.2 * p, p * 0.55, p * 0.55);
    }
    // Rosy pixel cheeks
    ctx.fillStyle = '#fda4af';
    ctx.fillRect(-4.6 * p, 0.5 * p, p * 1.2, p * 0.8);
    ctx.fillRect(3.4 * p, 0.5 * p, p * 1.2, p * 0.8);
    // Mouth
    ctx.fillStyle = '#0d253f';
    if (ent.jumpedOver) {
      ctx.fillRect(-1 * p, 0.9 * p, 2 * p, 1.8 * p);
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(-0.5 * p, 1.4 * p, 1 * p, 0.9 * p);
    } else {
      ctx.fillRect(-1.5 * p, 1.2 * p, 3 * p, p * 0.7);
      ctx.fillRect(-2.1 * p, 0.6 * p, p * 0.7, p * 0.7);
      ctx.fillRect(1.4 * p, 0.6 * p, p * 0.7, p * 0.7);
    }
    ctx.restore();
  }

  drawCloud(ctx, ent, time, biome, spaceFactor = 0, player = null, isXmas = false, isRetro = false) {
    if (isRetro) {
      this.drawRetroCloud(ctx, ent, time, spaceFactor);
      return;
    }
    ctx.save();
    ctx.translate(ent.x, ent.y);

    // Organic cartoon squash-and-stretch breathing + subtle wind-drift lean
    const phase = time * 3.4 + ent.seed;
    const stretch = Math.sin(phase) * 0.032;
    const zoom = ent.zoomScale || 1;
    const jumpPop = ent.jumpedOver ? 1 + Math.abs(Math.sin(time * 12 + ent.seed)) * 0.045 : 1;
    const lean = (ent.moveDir || 0) * 0.065 + Math.sin(time * 2.2 + ent.seed) * 0.035;
    ctx.rotate(lean);
    ctx.scale(zoom * jumpPop * (1 + stretch) * (ent.flipX ? -1 : 1), zoom * jumpPop * (1 - stretch * 0.85));

    const w = ent.w;
    const h = ent.h;
    const warm = biome && biome.warmth > 0.5;
    const cs = this._getCloudSpriteCache();

    // Golden victory halo if player just vaulted over this cloud!
    if (ent.jumpedOver && cs) {
      const hr = w * 0.78;
      ctx.drawImage(cs.jumpHalo, -hr, -hr, hr * 2, hr * 2);
    }

    // 1-5. Crisp 2x pre-rendered comic-book sculpted cloud body (replaces 26 per-cloud circle fills with 1 fast GPU blit!)
    if (cs) {
      const sx = w / cs.baseW;
      const sy = h / cs.baseH;
      const dw = cs.padX * 2 * sx;
      const dh = cs.padY * 2 * sy;
      ctx.drawImage(warm ? cs.warm : cs.cool, -dw / 2, -dh / 2, dw, dh);
    }

    // Un-flip for expressive cartoon face (all 7 original SwishFish personalities + lively gameplay animations!)
    ctx.save();
    ctx.scale(ent.flipX ? -1 : 1, 1);
    const fs = Math.max(0.56, w / 84);
    ctx.scale(fs, fs);

    // Subtle cartoon follow-through float on the whole face so every descending cloud feels alive!
    if (!ent.jumpedOver) {
      const faceFloatX = Math.sin(time * 2.4 + (ent.seed || 0) * 1.7) * 1.3;
      const faceFloatY = Math.cos(time * 3.6 + (ent.seed || 0) * 1.3) * 1.4;
      ctx.translate(faceFloatX, faceFloatY);
    }

    ctx.strokeStyle = '#0d253f';
    ctx.fillStyle = '#0d253f';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Pulsing cute rosy cheeks on happy/cute/jumped clouds (skip on angry/cool reactions)
    const jumpReact = ent.jumpedOver
      ? (typeof ent.jumpReaction === 'number' ? ent.jumpReaction : Math.floor((ent.seed || 0) * 10) % 6)
      : -1;
    const showCheeks = ent.jumpedOver
      ? (jumpReact === 0 || jumpReact === 1 || jumpReact === 5)
      : (ent.variant === 3 || ent.variant === 5 || ent.variant === 6 || ent.variant === 7);
    if (showCheeks) {
      const cheekPulse = 1 + Math.sin(time * 5.8 + (ent.seed || 0)) * 0.14;
      ctx.fillStyle = jumpReact === 5 ? 'rgba(244, 63, 94, 0.48)' : 'rgba(251, 113, 133, 0.42)';
      ctx.beginPath();
      ctx.ellipse(-16.5, 4.5, 4.8 * cheekPulse, 3.0 * cheekPulse, -0.1, 0, Math.PI * 2);
      ctx.ellipse(16.5, 4.5, 4.8 * cheekPulse, 3.0 * cheekPulse, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0d253f';
    }

    // 6 Varied Animated Cartoon Reactions when the plane jumps over this cloud!
    if (ent.jumpedOver) {
      this._drawCloudJumpReaction(ctx, jumpReact, time, ent.seed || 0, ent.jumpedTime || 0);
    } else {
      const seed = ent.seed || 0;
      // Crisp, frequent natural blink cycle (~1.6s) so descending gameplay clouds clearly blink on screen!
      const blinkCycle = (time * 0.64 + seed * 0.37) % 1;
      const blinking = blinkCycle > 0.885;
      const winking = !blinking && blinkCycle > 0.42 && blinkCycle < 0.56;

      // Subtle live eye tracking toward the approaching player plane below + natural side glance!
      let lookX = Math.sin(time * 2.5 + seed * 2.1) * 1.8;
      let lookY = Math.sin(time * 1.9 + seed) * 0.65;
      if (player && typeof player.x === 'number' && typeof player.y === 'number') {
        const dx = player.x - ent.x;
        const dy = player.y - ent.y;
        const dist = Math.hypot(dx, dy) || 1;
        const proximity = Math.max(0, Math.min(1, 1 - dist / 460));
        lookX = lookX * (1 - proximity * 0.65) + Math.max(-2.4, Math.min(2.4, (dx / dist) * 2.5)) * proximity;
        lookY = lookY * (1 - proximity * 0.65) + Math.max(-1.2, Math.min(2.1, (dy / dist) * 2.2)) * proximity;
      }

      switch (ent.variant) {
        case 1: { // Deadpan -_- with animated side-eye peek, raised brow & subtle sigh
          const peek = Math.sin(time * 2.9 + seed);
          const raiseLeft = peek > 0.35 ? -2.2 * ((peek - 0.35) / 0.65) : 0;
          const mouthWiggle = Math.sin(time * 3.8 + seed) * 1.3;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(-14.5, -5.2 + raiseLeft); ctx.lineTo(-4.5, -4.8 + raiseLeft * 0.5);
          ctx.moveTo(4.5, -5.0); ctx.lineTo(14.5, -5.0);
          ctx.stroke();
          // Tiny cheeky pupil peeking under the raised deadpan lid!
          if (raiseLeft < -0.7) {
            ctx.fillStyle = '#0d253f';
            ctx.beginPath();
            ctx.arc(-9.2 + lookX * 0.5, -3.2, 2.0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.lineWidth = 3.0;
          ctx.beginPath();
          ctx.moveTo(-11.5, 8.2);
          ctx.quadraticCurveTo(0, 8.2 + mouthWiggle, 11.5, 7.6);
          ctx.stroke();
          break;
        }
        case 2: { // Mischievous smirk >:] with plane-tracking pupils, bobbing brows & pulsing grin
          const browDip = Math.sin(time * 5.2 + seed) * 1.8;
          const grinPulse = Math.sin(time * 4.4 + seed) * 0.1;
          if (blinking) {
            ctx.lineWidth = 3.0;
            ctx.beginPath(); ctx.moveTo(-12.5, -1); ctx.lineTo(-4, -1); ctx.moveTo(4, -1); ctx.lineTo(12.5, -1); ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.arc(-8.5 + lookX, -1 + lookY, 4.5, 0, Math.PI * 2);
            ctx.arc(8.5 + lookX, -1 + lookY, 4.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(-9.8 + lookX, -2.5 + lookY, 1.55, 0, Math.PI * 2);
            ctx.arc(7.2 + lookX, -2.5 + lookY, 1.55, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.lineWidth = 2.9;
          ctx.beginPath();
          ctx.moveTo(-15.0, -10.5 - browDip); ctx.lineTo(-3.5, -6.2 + browDip);
          ctx.moveTo(15.0, -10.5 - browDip); ctx.lineTo(3.5, -6.2 + browDip);
          ctx.stroke();
          ctx.lineWidth = 3.1;
          ctx.beginPath();
          ctx.arc(0.5, 6.2, 9.8, 0.12 - grinPulse, Math.PI * 0.78 + grinPulse);
          ctx.stroke();
          break;
        }
        case 3: { // Happy beaming :D with plane-tracking sparkly eyes, lively blink & breathing cheer grin
          const cheerOpen = 1 + Math.sin(time * 5.5 + seed) * 0.14;
          if (blinking) {
            ctx.lineWidth = 2.9;
            ctx.beginPath(); ctx.arc(-9, -4.5, 4.4, Math.PI + 0.2, -0.2); ctx.stroke();
            ctx.beginPath(); ctx.arc(9, -4.5, 4.4, Math.PI + 0.2, -0.2); ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.arc(-9 + lookX * 0.85, -5.5 + lookY * 0.8, 4.5, 0, Math.PI * 2);
            ctx.arc(9 + lookX * 0.85, -5.5 + lookY * 0.8, 4.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(-10.3 + lookX * 0.85, -7.0 + lookY * 0.8, 1.65, 0, Math.PI * 2);
            ctx.arc(7.7 + lookX * 0.85, -7.0 + lookY * 0.8, 1.65, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(-7.6 + lookX * 0.85, -4.2 + lookY * 0.8, 0.85, 0, Math.PI * 2);
            ctx.arc(10.4 + lookX * 0.85, -4.2 + lookY * 0.8, 0.85, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.save();
          ctx.translate(0, 2.5);
          ctx.scale(1, cheerOpen);
          ctx.fillStyle = '#0d253f';
          ctx.beginPath();
          ctx.arc(0, 0, 10.6, 0.12, Math.PI - 0.12);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#fb7185';
          ctx.beginPath();
          ctx.ellipse(0, 6.7, 5.2, 3.0, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          break;
        }
        case 4: { // Sleepy whistling u_u o with pulsing snooze bubble & gently rising tiny "z"
          const puff = Math.sin(time * 3.8 + seed);
          const mouthR = 4.2 + puff * 1.4;
          const lidBob = puff * 0.7;
          ctx.lineWidth = 3.0;
          ctx.beginPath(); ctx.arc(-10, -6.5 + lidBob, 5.2, 0.15, Math.PI - 0.15); ctx.stroke();
          ctx.beginPath(); ctx.arc(10, -6.5 + lidBob, 5.2, 0.15, Math.PI - 0.15); ctx.stroke();
          ctx.fillStyle = '#0d253f';
          ctx.beginPath(); ctx.arc(-1.5, 7, mouthR, 0, Math.PI * 2); ctx.fill();
          // Big noticeable translucent cartoon snooze bubble inflating & wobbling!
          const bubR = 3.8 + (puff + 1) * 3.1;
          const bubX = 3.5 + bubR * 0.65;
          const bubY = 6.2 - bubR * 0.38;
          ctx.fillStyle = 'rgba(186, 230, 253, 0.62)';
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
          ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(bubX, bubY, bubR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
          ctx.beginPath(); ctx.arc(bubX - bubR * 0.3, bubY - bubR * 0.3, Math.max(1.0, bubR * 0.22), 0, Math.PI * 2); ctx.fill();
          // Tiny floating sleepy "z" drifting softly up on the right
          const zProg = (time * 0.75 + seed) % 1;
          ctx.save();
          ctx.globalAlpha = Math.sin(zProg * Math.PI) * 0.85;
          ctx.strokeStyle = '#0d253f';
          ctx.lineWidth = 1.9;
          const zx = 16 + Math.sin(zProg * Math.PI * 2) * 2.5;
          const zy = -8 - zProg * 14;
          const zs = 3.0 + zProg * 2.0;
          ctx.beginPath();
          ctx.moveTo(zx - zs, zy - zs); ctx.lineTo(zx + zs, zy - zs);
          ctx.lineTo(zx - zs, zy + zs); ctx.lineTo(zx + zs, zy + zs);
          ctx.stroke();
          ctx.restore();
          break;
        }
        case 5: { // Laughing >▽< with rhythmic cartoon giggle bounce, head rock & chuckling mouth!
          const gigWave = Math.abs(Math.sin(time * 9.5 + seed));
          const gigY = -gigWave * 2.4;
          const gigRot = Math.sin(time * 4.8 + seed) * 0.065;
          ctx.translate(0, gigY);
          ctx.rotate(gigRot);
          ctx.lineWidth = 3.1;
          ctx.beginPath();
          ctx.moveTo(-14.5, -10); ctx.lineTo(-6, -5); ctx.lineTo(-14.5, 0);
          ctx.moveTo(14.5, -10); ctx.lineTo(6, -5); ctx.lineTo(14.5, 0);
          ctx.stroke();
          ctx.save();
          ctx.translate(0, 3.2);
          ctx.scale(1, 0.86 + gigWave * 0.28);
          ctx.fillStyle = '#0d253f';
          ctx.beginPath();
          ctx.arc(0, 0, 10.0, 0.14, Math.PI - 0.14);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#fb7185';
          ctx.beginPath();
          ctx.ellipse(0, 6.4, 4.8, 2.8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          break;
        }
        case 6: { // Cute fluttering eyelashes ^^ with expressive lash flutter & playful occasional wink!
          const flutter = Math.sin(time * 6.5 + seed) * 1.9;
          const smileRock = Math.sin(time * 3.8 + seed) * 0.06;
          ctx.rotate(smileRock);
          ctx.lineWidth = 2.7;
          ctx.beginPath(); ctx.arc(-9.2, -3.5, 5.2, Math.PI + 0.2, -0.2); ctx.stroke();
          if (winking) {
            // Cheeky flat cute wink on right eye!
            ctx.beginPath(); ctx.moveTo(5.2, -5.2); ctx.lineTo(13.4, -3.8); ctx.stroke();
          } else {
            ctx.beginPath(); ctx.arc(9.2, -3.5, 5.2, Math.PI + 0.2, -0.2); ctx.stroke();
          }
          ctx.lineWidth = 1.9;
          ctx.beginPath();
          ctx.moveTo(-13.5, -6.5); ctx.lineTo(-16.5, -10.2 + flutter);
          ctx.moveTo(-9.2, -8.5); ctx.lineTo(-9.2, -12.6 + flutter * 0.8);
          if (!winking) {
            ctx.moveTo(9.2, -8.5); ctx.lineTo(9.2, -12.6 + flutter * 0.8);
            ctx.moveTo(13.5, -6.5); ctx.lineTo(16.5, -10.2 + flutter);
          }
          ctx.stroke();
          ctx.lineWidth = 3.2;
          ctx.beginPath(); ctx.arc(0, 3.2, 10.2, 0.18, Math.PI - 0.18); ctx.stroke();
          break;
        }
        case 7:
        default: { // Joyful ^◡^ with happy bouncy head sway & pulsing joyful eye arches!
          const hop = Math.sin(time * 5.8 + seed);
          const hopY = hop * 2.2;
          const sway = Math.cos(time * 3.4 + seed) * 0.065;
          ctx.translate(0, hopY);
          ctx.rotate(sway);
          ctx.lineWidth = 3.1;
          const eyeLift = hop * 0.7;
          ctx.beginPath(); ctx.arc(-9.2, -4 - eyeLift, 5.2, Math.PI + 0.18, -0.18); ctx.stroke();
          ctx.beginPath(); ctx.arc(9.2, -4 - eyeLift, 5.2, Math.PI + 0.18, -0.18); ctx.stroke();
          ctx.beginPath(); ctx.arc(0, 3, 11.2, 0.14 - hop * 0.05, Math.PI - 0.14 + hop * 0.05); ctx.stroke();
          break;
        }
      }
    }
    ctx.restore(); // end face transform

    // Christmas Theme: Festive Animated Holiday Hats, Glowing Christmas Lights & Reindeer Antlers!
    if (isXmas) {
      ctx.save();
      ctx.scale(ent.flipX ? -1 : 1, 1);
      this._drawCloudHolidayDecor(ctx, w, h, time, ent);
      ctx.restore();
    }

    // Outer Space Mode: Glossy Comic Fishbowl / Astronaut Space Helmet right over the cloud!
    if (spaceFactor > 0.25) {
      ctx.save();
      ctx.scale(ent.flipX ? -1 : 1, 1);
      ctx.globalAlpha = Math.min(1, (spaceFactor - 0.25) / 0.5);
      this._drawCloudSpaceHelmet(ctx, w, h, time, ent.seed || 0);
      ctx.restore();
    }

    ctx.restore();
  }

  _drawCloudHolidayDecor(ctx, w, h, time, ent) {
    const seed = ent.seed || 0;
    const style = Math.abs(Math.round(seed * 13.7)) % 4;
    const sway = Math.sin(time * 4.8 + seed) * 0.055;

    if (style === 0) {
      // Style 0: Plush Comic Santa Hat snugged naturally onto the cloud's top crown!
      ctx.save();
      ctx.translate(-w * 0.03, -h * 0.43);
      ctx.rotate(-0.08 + sway * 0.55);
      const s = Math.min(1.22, Math.max(0.74, w / 86));
      ctx.scale(s, s);
      const tipSwing = Math.sin(time * 5.8 + seed) * 3.2;

      // 1. Plump drooping red Santa cone (wide snug base rising high then curling over right)
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#0d253f';
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(-23, 5);
      ctx.bezierCurveTo(-22, -20, -4, -34, 15 + tipSwing * 0.4, -27);
      ctx.bezierCurveTo(28 + tipSwing * 0.85, -22, 31 + tipSwing, -9, 26 + tipSwing, -4);
      ctx.bezierCurveTo(20 + tipSwing * 0.5, -12, 16, -9, 21, 5);
      ctx.closePath();
      ctx.stroke();

      const hg = ctx.createLinearGradient(-20, -32, 24, 6);
      hg.addColorStop(0, '#ff7a7a');
      hg.addColorStop(0.45, '#ef4444');
      hg.addColorStop(1, '#b91c1c');
      ctx.fillStyle = hg;
      ctx.fill();

      // Comic sheen crescent on upper-left dome of hat + subtle fold crease
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-14, -7);
      ctx.quadraticCurveTo(-11, -21, 1, -24);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(127, 29, 29, 0.55)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(11, -13);
      ctx.quadraticCurveTo(18 + tipSwing * 0.4, -15, 22 + tipSwing * 0.7, -9);
      ctx.stroke();

      // 2. Curved scalloped fluffy white fur brim that hugs the cloud's rounded crown!
      const brimPuffs = [
        { x: -19, y: 6.2, r: 6.2 },
        { x: -10, y: 3.4, r: 7.0 },
        { x: 0,   y: 2.3, r: 7.4 },
        { x: 10,  y: 3.4, r: 7.0 },
        { x: 19,  y: 6.2, r: 6.2 },
      ];
      // Outer dark-navy comic outline pass
      ctx.fillStyle = '#0d253f';
      for (const bp of brimPuffs) {
        ctx.beginPath();
        ctx.arc(bp.x, bp.y, bp.r + 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      // Soft cool underside shading
      ctx.fillStyle = '#dbeafe';
      for (const bp of brimPuffs) {
        ctx.beginPath();
        ctx.arc(bp.x, bp.y + 0.8, bp.r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Bright snowy white fur highlight
      ctx.fillStyle = '#ffffff';
      for (const bp of brimPuffs) {
        ctx.beginPath();
        ctx.arc(bp.x - 0.6, bp.y - 1.1, bp.r * 0.86, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Fluffy bouncy white pom-pom at hat tip
      const px = 27 + tipSwing;
      const py = -2.5;
      ctx.fillStyle = '#0d253f';
      ctx.beginPath(); ctx.arc(px, py, 8.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#dbeafe';
      ctx.beginPath(); ctx.arc(px, py + 0.7, 5.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(px - 0.8, py - 1.0, 5.0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (style === 1) {
      // Style 1: Glowing Twinkling Christmas Lights Garland Draped Across the Cloud Crown!
      ctx.save();
      const yTop = -h * 0.41;
      // Dark evergreen wire draped gracefully across upper puffs (clear of eyes!)
      ctx.strokeStyle = '#0d253f';
      ctx.lineWidth = 3.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-w * 0.37, yTop + 6);
      ctx.quadraticCurveTo(-w * 0.14, yTop - 5, 0, yTop + 1);
      ctx.quadraticCurveTo(w * 0.15, yTop + 7, w * 0.37, yTop + 1);
      ctx.stroke();
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // 5 Alternating Glowing Holiday Bulbs!
      const bulbs = [
        { x: -w * 0.30, y: yTop + 3,  col: '#ef4444', glow: 'rgba(239, 68, 68, 0.72)' },
        { x: -w * 0.15, y: yTop - 1,  col: '#fde047', glow: 'rgba(253, 224, 71, 0.78)' },
        { x: 0,         y: yTop + 2,  col: '#22c55e', glow: 'rgba(34, 197, 94, 0.72)' },
        { x: w * 0.16,  y: yTop + 5,  col: '#38bdf8', glow: 'rgba(56, 189, 248, 0.75)' },
        { x: w * 0.30,  y: yTop + 2,  col: '#f472b6', glow: 'rgba(244, 114, 182, 0.72)' },
      ];
      for (let i = 0; i < bulbs.length; i++) {
        const b = bulbs[i];
        const phase = 0.52 + 0.48 * Math.sin(time * 6.2 + seed + i * 1.45);
        // Soft luminous bulb halo
        const bg = ctx.createRadialGradient(b.x, b.y + 4, 1, b.x, b.y + 4, 11 * phase);
        bg.addColorStop(0, b.glow);
        bg.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = bg;
        ctx.beginPath(); ctx.arc(b.x, b.y + 4, 11 * phase, 0, Math.PI * 2); ctx.fill();

        // Socket cap + teardrop comic bulb
        ctx.fillStyle = '#0d253f';
        ctx.fillRect(b.x - 2.2, b.y - 1, 4.4, 3);
        ctx.fillStyle = b.col;
        ctx.strokeStyle = '#0d253f';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(b.x, b.y + 4.8, 3.6, 4.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Tiny bright bulb highlight dot
        ctx.fillStyle = `rgba(255, 255, 255, ${(0.55 + phase * 0.4).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(b.x - 1.1, b.y + 3.2, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (style === 2) {
      // Style 2: Bouncy Comic Reindeer Antlers + Glowing Shiny Red Rudolph Nose!
      ctx.save();
      const s = Math.min(1.18, Math.max(0.75, w / 84));
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(side * w * 0.24, -h * 0.36);
        ctx.scale(side * s, s);
        ctx.rotate(sway * 0.8);

        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        // Thick comic dark-navy outline pass
        const traceAntler = () => {
          ctx.beginPath();
          ctx.moveTo(0, 4);
          ctx.quadraticCurveTo(6, -10, 14, -22);
          ctx.moveTo(6, -8);
          ctx.lineTo(18, -12);
          ctx.moveTo(9, -14);
          ctx.lineTo(6, -24);
        };
        ctx.strokeStyle = '#0d253f';
        ctx.lineWidth = 7.4;
        traceAntler();
        ctx.stroke();
        ctx.strokeStyle = '#a16207';
        ctx.lineWidth = 3.8;
        traceAntler();
        ctx.stroke();
        ctx.strokeStyle = '#eab308';
        ctx.lineWidth = 1.4;
        traceAntler();
        ctx.stroke();
        ctx.restore();
      }

      // Glowing Shiny Red Rudolph Nose right on the cloud's face!
      const np = 0.72 + 0.28 * Math.sin(time * 7 + seed);
      const ng = ctx.createRadialGradient(0, 2, 1, 0, 2, 12 * np);
      ng.addColorStop(0, 'rgba(239, 68, 68, 0.72)');
      ng.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = ng;
      ctx.beginPath(); ctx.arc(0, 2, 12 * np, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#0d253f';
      ctx.lineWidth = 1.9;
      ctx.beginPath(); ctx.arc(0, 2, 4.8 * s, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath(); ctx.arc(-1.5 * s, 0.6, 1.5 * s, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else {
      // Style 3: Plump Festive Comic Green & Red Elf Hat snugged cleanly on the cloud's crown!
      ctx.save();
      ctx.translate(w * 0.02, -h * 0.43);
      ctx.rotate(0.06 + sway * 0.6);
      const s = Math.min(1.2, Math.max(0.74, w / 86));
      ctx.scale(s, s);
      const bellSwing = Math.sin(time * 6.5 + seed) * 3.0;

      // 1. Tall plump curved emerald elf cone leaning playfully to the right (no pinched paths!)
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#0d253f';
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(-22, 5);
      ctx.bezierCurveTo(-19, -18, 0, -34, 24 + bellSwing, -26);
      ctx.bezierCurveTo(16 + bellSwing * 0.5, -17, 17, -6, 22, 5);
      ctx.closePath();
      ctx.stroke();

      const eg = ctx.createLinearGradient(-20, -30, 22, 5);
      eg.addColorStop(0, '#86efac');
      eg.addColorStop(0.45, '#22c55e');
      eg.addColorStop(1, '#15803d');
      ctx.fillStyle = eg;
      ctx.fill();

      // Bright mint comic highlight along left slope
      ctx.strokeStyle = 'rgba(220, 252, 231, 0.55)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-13, -3);
      ctx.quadraticCurveTo(-7, -18, 8 + bellSwing * 0.3, -24);
      ctx.stroke();

      // 2. Curved crimson scalloped zig-zag cuff hugging the cloud's rounded crown!
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#0d253f';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-24, 5.5);
      ctx.quadraticCurveTo(0, -2.5, 24, 5.5);
      ctx.lineTo(18.5, 13.5);
      ctx.lineTo(10, 6.2);
      ctx.lineTo(0, 12.8);
      ctx.lineTo(-10, 6.2);
      ctx.lineTo(-18.5, 13.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Tiny bright gold dots at the 3 lower zig-zag tips
      ctx.fillStyle = '#fde047';
      for (const [gx, gy] of [[-18.2, 12.4], [0, 11.8], [18.2, 12.4]]) {
        ctx.beginPath();
        ctx.arc(gx, gy, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Cute holly berries tucked onto the cuff center
      ctx.fillStyle = '#15803d';
      ctx.strokeStyle = '#0d253f';
      ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.ellipse(-4.5, 2.2, 4.2, 2.1, -0.35, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(4.5, 2.2, 4.2, 2.1, 0.35, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(0, 2.6, 2.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      // 3. Gleaming 3D golden jingle bell hanging from the elf hat tip
      const bx = 25 + bellSwing;
      const by = -23.5;
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#0d253f';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(bx, by, 5.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Jingle bell slit + glossy glint
      ctx.strokeStyle = '#0d253f';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(bx - 2.4, by + 1.4);
      ctx.lineTo(bx + 2.4, by + 1.4);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(bx - 1.6, by - 1.7, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawCloudSpaceHelmet(ctx, w, h, time, seed) {
    const rx = w * 0.62;
    const ry = h * 0.68;

    // Cute springy bobbing space antenna on top of the fishbowl helmet!
    const sway = Math.sin(time * 5 + seed) * 3.2;
    ctx.strokeStyle = '#0d253f';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -ry + 2);
    ctx.quadraticCurveTo(sway * 0.5, -ry - 7, sway, -ry - 13);
    ctx.stroke();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2.0;
    ctx.stroke();
    // Glowing antenna bulb
    ctx.fillStyle = '#0d253f';
    ctx.beginPath(); ctx.arc(sway, -ry - 14, 4.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = Math.sin(time * 7 + seed) > 0 ? '#fde047' : '#38bdf8';
    ctx.beginPath(); ctx.arc(sway, -ry - 14, 2.8, 0, Math.PI * 2); ctx.fill();

    // Translucent glass fishbowl dome with subtle aqua inner edge glow
    const glassG = ctx.createRadialGradient(-rx * 0.28, -ry * 0.32, rx * 0.1, 0, 0, rx);
    glassG.addColorStop(0, 'rgba(224, 242, 254, 0.28)');
    glassG.addColorStop(0.68, 'rgba(125, 211, 252, 0.10)');
    glassG.addColorStop(0.92, 'rgba(56, 189, 248, 0.32)');
    glassG.addColorStop(1, 'rgba(186, 230, 253, 0.45)');
    ctx.fillStyle = glassG;
    ctx.beginPath();
    ctx.ellipse(0, -1, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crisp comic glass rim (bold dark-navy outer + bright cyan glass inner line)
    ctx.strokeStyle = '#0d253f';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(0, -1, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, -1, rx - 2.0, ry - 2.0, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Glossy comic window reflection crescent on upper-left glass
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.lineWidth = Math.max(2.6, rx * 0.08);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(0, -1, rx * 0.82, ry * 0.80, 0, Math.PI * 1.12, Math.PI * 1.44);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.arc(-rx * 0.56, -ry * 0.52, Math.max(1.8, rx * 0.045), 0, Math.PI * 2);
    ctx.fill();

    // Metallic astronaut helmet collar ring at the bottom of the fishbowl!
    const collarY = ry * 0.82;
    const collarW = rx * 1.16;
    const collarH = Math.max(7.5, ry * 0.22);
    const cg = ctx.createLinearGradient(-collarW / 2, collarY, collarW / 2, collarY);
    cg.addColorStop(0, '#94a3b8');
    cg.addColorStop(0.25, '#f8fafc');
    cg.addColorStop(0.5, '#facc15');
    cg.addColorStop(0.75, '#f8fafc');
    cg.addColorStop(1, '#64748b');
    ctx.fillStyle = cg;
    ctx.strokeStyle = '#0d253f';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-collarW / 2, collarY - collarH / 2, collarW, collarH, collarH / 2);
    ctx.fill();
    ctx.stroke();
  }

  _drawCloudJumpReaction(ctx, reaction, time, seed, jumpedTime) {
    // Crisp bouncy spring pop-in when freshly vaulted over
    const age = jumpedTime > 0 ? Math.max(0, time - jumpedTime) : 1;
    const pop = age < 0.28 ? 1 + Math.sin((age / 0.28) * Math.PI) * 0.22 : 1;
    ctx.scale(pop, pop);

    switch (reaction) {
      case 0: {
        // 0. Classic Shocked Gasp + Bobbing Sweat Drop (O_O)
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#0d253f';
        ctx.lineWidth = 2.0;
        ctx.beginPath(); ctx.arc(-9.5, -5.5, 5.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(9.5, -5.5, 5.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#0d253f';
        ctx.beginPath(); ctx.arc(-9.5, -6.6, 2.8, 0, Math.PI * 2); ctx.arc(9.5, -6.6, 2.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(-10.5, -7.8, 1.2, 0, Math.PI * 2); ctx.arc(8.5, -7.8, 1.2, 0, Math.PI * 2); ctx.fill();
        // Shocked "O" mouth with pink inner tongue
        ctx.fillStyle = '#0d253f';
        ctx.beginPath(); ctx.ellipse(0, 7.5, 5.4, 6.8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fb7185';
        ctx.beginPath(); ctx.ellipse(0, 10.2, 3.2, 2.6, 0, 0, Math.PI * 2); ctx.fill();
        // Bobbing cartoon sweat drop
        const dropY = -14 + Math.sin(time * 10 + seed) * 2.2;
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#0d253f';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(21, dropY - 5.5);
        ctx.quadraticCurveTo(25, dropY + 1, 21, dropY + 4.5);
        ctx.quadraticCurveTo(17, dropY + 1, 21, dropY - 5.5);
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 1: {
        // 1. Star-Struck Amazed Fan (★_★) with pulsing golden star eyes & big cheering grin!
        const starPulse = 1 + Math.sin(time * 11 + seed) * 0.14;
        for (const ex of [-9.5, 9.5]) {
          ctx.save();
          ctx.translate(ex, -5.2);
          ctx.rotate(Math.sin(time * 6 + seed + ex) * 0.18);
          ctx.scale(starPulse, starPulse);
          this.drawStar(ctx, 0, 0, 5, 6.6, 3.1, '#fde047', '#0d253f');
          ctx.restore();
        }
        // Joyful wide-open amazed grin
        ctx.fillStyle = '#0d253f';
        ctx.beginPath();
        ctx.arc(0, 3.0, 10.8, 0.1, Math.PI - 0.1);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.ellipse(0, 9.5, 5.5, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
        // Twinkling fanboy sparkles on cheeks
        this._drawSparkleTwinkle(ctx, -21, -13, 3.6 + Math.sin(time * 9) * 1.0, '#fde047');
        this._drawSparkleTwinkle(ctx, 21, -11, 3.2 + Math.cos(time * 9) * 1.0, '#ffffff');
        break;
      }

      case 2: {
        // 2. Dizzy Whooshed Swirl Eyes (@_@) + wavy stunned mouth + orbiting tiny stars!
        const spin = time * 8.5;
        ctx.strokeStyle = '#0d253f';
        ctx.lineWidth = 2.0;
        for (const [ex, dir] of [[-9.5, 1], [9.5, -1]]) {
          ctx.save();
          ctx.translate(ex, -5.0);
          ctx.rotate(spin * dir);
          ctx.beginPath();
          for (let t = 0; t <= 22; t++) {
            const a = (t / 22) * Math.PI * 3.4;
            const sr = (t / 22) * 5.6;
            const sx = Math.cos(a) * sr;
            const sy = Math.sin(a) * sr;
            if (t === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }
          ctx.stroke();
          ctx.restore();
        }
        // Wavy dizzy "~" mouth
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(-9, 8.5);
        ctx.quadraticCurveTo(-4.5, 4.5, 0, 8.5);
        ctx.quadraticCurveTo(4.5, 12.5, 9, 8.5);
        ctx.stroke();
        // Tiny orbiting stars above head
        for (let i = 0; i < 2; i++) {
          const oa = time * 5.5 + i * Math.PI;
          const ox = Math.cos(oa) * 14;
          const oy = -18 + Math.sin(oa) * 3.2;
          this.drawStar(ctx, ox, oy, 5, 3.8, 1.8, '#fde047', '#0d253f');
        }
        break;
      }

      case 3: {
        // 3. Comically Grumpy / Shaken Fist (>Д<) with pulsing red comic anger-vein pop!
        const shakeX = Math.sin(time * 34 + seed) * 1.2;
        ctx.translate(shakeX, 0);
        // Tight annoyed > < eyes
        ctx.strokeStyle = '#0d253f';
        ctx.lineWidth = 3.1;
        ctx.beginPath();
        ctx.moveTo(-14.5, -10); ctx.lineTo(-5.5, -4.5); ctx.lineTo(-14, -0.5);
        ctx.moveTo(14.5, -10); ctx.lineTo(5.5, -4.5); ctx.lineTo(14, -0.5);
        ctx.stroke();
        // Comic shouting "hey!" mouth
        ctx.fillStyle = '#0d253f';
        ctx.beginPath();
        ctx.moveTo(-9.5, 10.5);
        ctx.quadraticCurveTo(0, 1.5, 9.5, 10.5);
        ctx.quadraticCurveTo(0, 12.8, -9.5, 10.5);
        ctx.fill();
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.ellipse(0, 9.5, 4.4, 2.0, 0, 0, Math.PI * 2);
        ctx.fill();
        // Pulsing red comic cross-vein pop (💢) on upper-right temple
        const vp = 1 + Math.sin(time * 14) * 0.16;
        ctx.save();
        ctx.translate(18.5, -13.5);
        ctx.scale(vp, vp);
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2.3;
        ctx.beginPath();
        ctx.moveTo(-4, -1.5); ctx.quadraticCurveTo(-1.2, -1.2, -1.5, -4);
        ctx.moveTo(4, -1.5); ctx.quadraticCurveTo(1.2, -1.2, 1.5, -4);
        ctx.moveTo(-4, 1.5); ctx.quadraticCurveTo(-1.2, 1.2, -1.5, 4);
        ctx.moveTo(4, 1.5); ctx.quadraticCurveTo(1.2, 1.2, 1.5, 4);
        ctx.stroke();
        ctx.restore();
        break;
      }

      case 4: {
        // 4. Cool Impressed Sunglasses (😎) sliding onto face + confident smirk!
        const dropIn = age < 0.24 ? (1 - age / 0.24) * -12 : 0;
        ctx.save();
        ctx.translate(0, dropIn);
        // Thick glossy cartoon shades
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#0d253f';
        ctx.lineWidth = 2.0;
        // Left & right lenses
        for (const lx of [-10, 10]) {
          ctx.beginPath();
          ctx.moveTo(lx - 7.5, -9.5);
          ctx.lineTo(lx + 7.5, -9.5);
          ctx.lineTo(lx + 6.2, -1.2);
          ctx.quadraticCurveTo(lx, 1.8, lx - 6.2, -1.2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        // Bridge + side arms
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(-3.2, -7.2); ctx.lineTo(3.2, -7.2);
        ctx.moveTo(-17.5, -8.5); ctx.lineTo(-21, -7.0);
        ctx.moveTo(17.5, -8.5); ctx.lineTo(21, -7.0);
        ctx.stroke();
        // Animated white diagonal lens glint
        const gl = Math.sin(time * 5 + seed) * 1.5;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(-13.5 + gl, -7.8); ctx.lineTo(-9.5 + gl, -2.5);
        ctx.moveTo(6.5 + gl, -7.8); ctx.lineTo(10.5 + gl, -2.5);
        ctx.stroke();
        ctx.restore();
        // Smooth impressed side-smirk
        ctx.strokeStyle = '#0d253f';
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        ctx.arc(1.5, 5.2, 8.8, 0.12, Math.PI * 0.72);
        ctx.stroke();
        break;
      }

      case 5:
      default: {
        // 5. Heart-Eyes Adoring Fan (😍) with pulsing pink cartoon hearts + joyful cheering grin!
        const hp = 1 + Math.sin(time * 10 + seed) * 0.14;
        for (const hx of [-9.5, 9.5]) {
          ctx.save();
          ctx.translate(hx, -4.8);
          ctx.scale(hp, hp);
          ctx.fillStyle = '#fb7185';
          ctx.strokeStyle = '#0d253f';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(0, 5.0);
          ctx.bezierCurveTo(-7.2, 0.6, -7.2, -5.6, -3.2, -5.6);
          ctx.bezierCurveTo(-1.0, -5.6, 0, -3.4, 0, -2.4);
          ctx.bezierCurveTo(0, -3.4, 1.0, -5.6, 3.2, -5.6);
          ctx.bezierCurveTo(7.2, -5.6, 7.2, 0.6, 0, 5.0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Tiny glossy highlight dot on heart
          ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
          ctx.beginPath(); ctx.arc(-2.4, -2.8, 1.2, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
        // Happy cheering cat/smile grin
        ctx.fillStyle = '#0d253f';
        ctx.beginPath();
        ctx.arc(0, 3.2, 9.8, 0.14, Math.PI - 0.14);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.ellipse(0, 9.2, 4.8, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
    }
  }

  _drawRadialLightningBolt(ctx, angle, startR, endR, seed, flickFrame) {
    // Deterministic high-energy jagged comic bolt radiating outward at `angle`
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const px = -sin;
    const py = cos;
    const len = endR - startR;
    const j1 = Math.sin(seed * 13.7 + flickFrame * 4.3 + angle * 5.1) * 9.5;
    const j2 = Math.cos(seed * 19.3 + flickFrame * 5.7 + angle * 7.3) * 10.5;
    const j3 = Math.sin(seed * 7.9 + flickFrame * 3.1 + angle * 9.7) * 6.5;

    const p0x = cos * startR, p0y = sin * startR;
    const p1x = cos * (startR + len * 0.34) + px * j1;
    const p1y = sin * (startR + len * 0.34) + py * j1;
    const p2x = cos * (startR + len * 0.68) + px * j2;
    const p2y = sin * (startR + len * 0.68) + py * j2;
    const p3x = cos * endR + px * j3;
    const p3y = sin * endR + py * j3;

    // Optional short forked branch halfway out
    const branchSide = (j1 >= 0 ? 1 : -1);
    const bEndX = cos * (startR + len * 0.82) + px * (j1 + branchSide * 13);
    const bEndY = sin * (startR + len * 0.82) + py * (j1 + branchSide * 13);

    // 1. Thick comic dark-navy silhouette glow behind bolt for contrast over blue sky
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.moveTo(p0x, p0y); ctx.lineTo(p1x, p1y); ctx.lineTo(p2x, p2y); ctx.lineTo(p3x, p3y);
    ctx.stroke();

    // 2. Electric golden-amber outer bolt
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(p0x, p0y); ctx.lineTo(p1x, p1y); ctx.lineTo(p2x, p2y); ctx.lineTo(p3x, p3y);
    ctx.moveTo(p1x, p1y); ctx.lineTo(bEndX, bEndY);
    ctx.stroke();

    // 3. White-hot crackling inner core
    ctx.strokeStyle = '#fefce8';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(p0x, p0y); ctx.lineTo(p1x, p1y); ctx.lineTo(p2x, p2y); ctx.lineTo(p3x, p3y);
    ctx.stroke();
  }

  drawBlizzardCloud(ctx, ent, time, spaceFactor = 0) {
    ctx.save();
    ctx.translate(ent.x, ent.y);

    let zapState = ent.zapState;
    let zapProgress = ent.zapProgress || 0;
    if (!zapState) {
      const cycle = (time + (ent.seed || 0) * 0.37) % 2.2;
      if (cycle < 1.05) { zapState = 'idle'; zapProgress = cycle / 1.05; }
      else if (cycle < 1.48) { zapState = 'charge'; zapProgress = (cycle - 1.05) / 0.43; }
      else { zapState = 'strike'; zapProgress = (cycle - 1.48) / 0.72; }
    }
    const charging = zapState === 'charge';
    const striking = zapState === 'strike';

    if (charging || striking) {
      const vib = striking ? 2.4 : 1.1 * zapProgress;
      ctx.translate(Math.sin(time * 54 + ent.seed) * vib, Math.cos(time * 48 + ent.seed) * vib);
    }
    const pulse = 1 + Math.sin(time * (striking ? 16 : 6.5) + ent.seed) * (striking ? 0.05 : 0.025);
    ctx.scale(pulse, pulse);

    const w = ent.w;
    const h = ent.h;
    const r = Math.min(w, h) * 0.34;
    const strikeReach = w * 0.75;

    // 1. Swirling icy blizzard snow flurries blowing diagonally underneath
    ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
    for (let i = 0; i < 6; i++) {
      const p = (time * 2.2 + i * 0.17 + ent.seed) % 1;
      const fx = -w * 0.34 + i * (w * 0.14) - p * 14;
      const fy = h * 0.22 + p * 30;
      ctx.beginPath();
      ctx.arc(fx, fy, 1.8 + (i % 2) * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. 360° Freezing Blizzard Danger Aura (charge frost ring -> blazing 360° snow-squall!)
    const auraR = striking ? strikeReach * 1.14 : charging ? w * (0.62 + zapProgress * 0.16) : w * 0.68;
    const glow = ctx.createRadialGradient(0, 0, r * 0.35, 0, 0, auraR);
    if (striking) {
      glow.addColorStop(0, 'rgba(224, 242, 254, 0.68)');
      glow.addColorStop(0.55, 'rgba(56, 189, 248, 0.38)');
      glow.addColorStop(0.85, 'rgba(14, 165, 233, 0.2)');
      glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    } else if (charging) {
      glow.addColorStop(0, `rgba(186, 230, 253, ${0.24 + zapProgress * 0.36})`);
      glow.addColorStop(0.7, `rgba(56, 189, 248, ${0.18 + zapProgress * 0.18})`);
      glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    } else {
      glow.addColorStop(0, 'rgba(125, 211, 252, 0.3)');
      glow.addColorStop(1, 'rgba(125, 211, 252, 0)');
    }
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, auraR, 0, Math.PI * 2);
    ctx.fill();

    // Charge telegraph rotating frost warning ring
    if (charging) {
      ctx.save();
      ctx.strokeStyle = `rgba(224, 242, 254, ${0.4 + zapProgress * 0.55})`;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, w * (0.52 + zapProgress * 0.22), time * 5.5, time * 5.5 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 3. Hanging Crystalline Comic Icicles along the bottom rim!
    const icicles = [
      { x: -w * 0.26, len: 14 },
      { x: -w * 0.11, len: 18 },
      { x:  w * 0.05, len: 15 },
      { x:  w * 0.22, len: 17 },
    ];
    for (const ic of icicles) {
      ctx.fillStyle = '#bae6fd';
      ctx.strokeStyle = '#0d253f';
      ctx.lineWidth = 2.2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(ic.x - 5, h * 0.16);
      ctx.lineTo(ic.x, h * 0.16 + ic.len);
      ctx.lineTo(ic.x + 5, h * 0.16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // White specular ice glint on left edge of icicle
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(ic.x - 2.6, h * 0.18);
      ctx.lineTo(ic.x - 0.6, h * 0.16 + ic.len * 0.72);
      ctx.lineTo(ic.x + 0.5, h * 0.18);
      ctx.closePath();
      ctx.fill();
    }

    // 4. Frosted Glacial-Blue Comic Cloud Silhouette (bold dark-navy ink outline!)
    const puffs = [
      { x: -w * 0.30, y:  h * 0.04, rad: r * 0.90 },
      { x: -w * 0.12, y: -h * 0.16, rad: r * 1.04 },
      { x:  w * 0.12, y: -h * 0.14, rad: r * 1.00 },
      { x:  w * 0.30, y:  h * 0.05, rad: r * 0.88 },
      { x:  0,        y:  h * 0.12, rad: r * 0.94 },
    ];
    ctx.fillStyle = '#0d253f';
    for (const p of puffs) {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.rad + 3.4, 0, Math.PI * 2); ctx.fill();
    }
    const bodyG = ctx.createLinearGradient(0, -h * 0.55, 0, h * 0.45);
    bodyG.addColorStop(0, '#f0f9ff');
    bodyG.addColorStop(0.45, '#7dd3fc');
    bodyG.addColorStop(1, '#0284c7');
    ctx.fillStyle = bodyG;
    for (const p of puffs) {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.rad, 0, Math.PI * 2); ctx.fill();
    }
    // Crisp frosty white top crest highlights
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    for (const p of puffs.slice(1, 3)) {
      ctx.beginPath(); ctx.arc(p.x - 2, p.y - p.rad * 0.25, p.rad * 0.58, 0, Math.PI * 2); ctx.fill();
    }

    // 5. Grumpy Freezing Blizzard Face (icy furrowed brows, glowing frost eyes & puffing wind mouth!)
    ctx.save();
    const eyeCol = striking ? '#ffffff' : '#e0f2fe';
    // Glowing frost eyes
    ctx.fillStyle = '#0d253f';
    ctx.beginPath(); ctx.ellipse(-10.5, -2, 5.2, 4.4, 0.15, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(10.5, -2, 5.2, 4.4, -0.15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = eyeCol;
    ctx.beginPath(); ctx.arc(-10.5, -2, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(10.5, -2, 2.6, 0, Math.PI * 2); ctx.fill();
    // Frosted thick angry brows
    ctx.strokeStyle = '#0d253f';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-17, -9); ctx.lineTo(-5, -5.2);
    ctx.moveTo(17, -9);  ctx.lineTo(5, -5.2);
    ctx.stroke();
    // Puffed cheeks blowing an icy O-mouth gale!
    ctx.fillStyle = 'rgba(186, 230, 253, 0.72)';
    ctx.beginPath(); ctx.arc(-14, 6.5, 4.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(14, 6.5, 4.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0d253f';
    const mouthR = striking ? 5.6 : charging ? 4.4 : 3.4;
    ctx.beginPath(); ctx.arc(0, 8.2, mouthR, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#bae6fd';
    ctx.beginPath(); ctx.arc(0, 8.2, mouthR * 0.45, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // 6. 360° BLIZZARD FREEZE BLAST! Swirling ice-crystal wind gusts + sharp frost spikes all around!
    if (striking) {
      const spin = time * 6.5 + (ent.seed || 0);
      // Swirling concentric icy gale arcs
      ctx.save();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.88)';
      ctx.lineWidth = 3.0;
      ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const a0 = spin + (i / 6) * Math.PI * 2;
        const rad = strikeReach * (0.72 + (i % 2) * 0.2);
        ctx.beginPath();
        ctx.arc(0, 0, rad, a0, a0 + 0.62);
        ctx.stroke();
      }
      // 8 radiating crystalline frost shards + spinning snowflake bursts around the full 360° perimeter!
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + spin * 0.35;
        const r0 = w * 0.36;
        const r1 = strikeReach * (0.94 + Math.sin(time * 24 + i) * 0.08);
        const mx = Math.cos(ang) * ((r0 + r1) * 0.5);
        const my = Math.sin(ang) * ((r0 + r1) * 0.5);
        const px = -Math.sin(ang) * 4.2;
        const py = Math.cos(ang) * 4.2;

        ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#7dd3fc';
        ctx.strokeStyle = '#0d253f';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * r0, Math.sin(ang) * r0);
        ctx.lineTo(mx + px, my + py);
        ctx.lineTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
        ctx.lineTo(mx - px, my - py);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Tiny glowing snowflake tip star
        this._drawSparkleTwinkle(ctx, Math.cos(ang) * r1, Math.sin(ang) * r1, 4.5, '#ffffff');
      }
      ctx.restore();
    }

    if (spaceFactor > 0.25) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (spaceFactor - 0.25) / 0.5);
      this._drawCloudSpaceHelmet(ctx, w, h, time, (ent.seed || 0) + 7);
      ctx.restore();
    }

    ctx.restore();
  }

  drawStormCloud(ctx, ent, time, spaceFactor = 0, isXmas = false, isRetro = false) {
    if (isRetro) {
      ctx.save();
      ctx.translate(Math.round(ent.x), Math.round(ent.y));
      let zapState = ent.zapState || 'idle';
      let zapProgress = ent.zapProgress || 0;
      if (!ent.zapState) {
        const cycle = (time + (ent.seed || 0) * 0.37) % 2.2;
        if (cycle < 1.05) { zapState = 'idle'; zapProgress = cycle / 1.05; }
        else if (cycle < 1.48) { zapState = 'charge'; zapProgress = (cycle - 1.05) / 0.43; }
        else { zapState = 'strike'; zapProgress = (cycle - 1.48) / 0.72; }
      }
      const charging = zapState === 'charge';
      const striking = zapState === 'strike';
      if (charging || striking) {
        const vib = striking ? 3 : 2;
        ctx.translate(Math.round(Math.sin(time * 55) * vib), Math.round(Math.cos(time * 49) * vib));
      }

      // 360-degree jagged 8-bit pixel lightning bolts!
      if (striking) {
        const boltCount = 8;
        const reach = Math.max(ent.w, ent.h) * 0.85;
        for (let bi = 0; bi < boltCount; bi++) {
          const ang = (bi / boltCount) * Math.PI * 2 + (Math.floor(time * 16) % 2) * 0.22;
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          for (let seg = 1; seg <= 6; seg++) {
            const dist = 20 + (seg / 6) * reach;
            const zig = ((seg + bi) % 2 === 0 ? 1 : -1) * 5;
            const bx = Math.round((ca * dist - sa * zig) / 3) * 3;
            const by = Math.round((sa * dist + ca * zig) / 3) * 3;
            ctx.fillStyle = '#0d253f';
            ctx.fillRect(bx - 4, by - 4, 10, 10);
            ctx.fillStyle = seg % 2 === 0 ? '#ffffff' : '#fde047';
            ctx.fillRect(bx - 2, by - 2, 6, 6);
          }
        }
      } else if (charging && Math.floor(time * 14) % 2 === 0) {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
        ctx.fillRect(-ent.w * 0.64, -ent.h * 0.64, ent.w * 1.28, ent.h * 1.28);
      }

      // Chunky dark pixel storm cloud silhouette
      const p = Math.max(3.5, Math.round(ent.w / 20));
      const rows = [
        '....OOOOOO....',
        '...ODDDDDDO...',
        '.OODDMDDDMMOO.',
        'ODMMMMMMMDDMMO',
        'OMMMMMMMMMMMMO',
        'ODMMMMMMMMMMDO',
        'ODDDDDDDDDDDDO',
        '.OODDDDDDDDOO.',
        '..OOOOOOOOOO..',
      ];
      const ox = -7 * p;
      const oy = -4.5 * p;
      const flash = striking && Math.floor(time * 24) % 2 === 0;
      const pal = {
        O: '#090d1f',
        M: flash ? '#94a3b8' : '#475569',
        D: flash ? '#64748b' : '#1e293b',
      };
      for (let r = 0; r < rows.length; r++) {
        for (let c = 0; c < rows[r].length; c++) {
          const ch = rows[r][c];
          if (ch === '.') continue;
          ctx.fillStyle = pal[ch];
          ctx.fillRect(ox + c * p, oy + r * p, p + 0.4, p + 0.4);
        }
      }
      // Glowing angry pixel eyes & jagged lightning frown
      ctx.fillStyle = charging || striking ? '#fde047' : '#f97316';
      ctx.fillRect(-3.4 * p, -1.2 * p, 2.2 * p, 1.4 * p);
      ctx.fillRect(1.2 * p, -1.2 * p, 2.2 * p, 1.4 * p);
      ctx.fillStyle = '#090d1f';
      ctx.fillRect(-3.6 * p, -1.8 * p, 2.6 * p, 0.7 * p);
      ctx.fillRect(1.0 * p, -1.8 * p, 2.6 * p, 0.7 * p);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-2 * p, 1.2 * p, 4 * p, 0.9 * p);
      ctx.restore();
      return;
    }
    if (isXmas) {
      this.drawBlizzardCloud(ctx, ent, time, spaceFactor);
      return;
    }
    ctx.save();
    ctx.translate(ent.x, ent.y);

    // Use synchronized zapState from engine (with clean time fallback for standalone rendering)
    let zapState = ent.zapState;
    let zapProgress = ent.zapProgress || 0;
    if (!zapState) {
      const cycle = (time + (ent.seed || 0) * 0.37) % 2.2;
      if (cycle < 1.05) { zapState = 'idle'; zapProgress = cycle / 1.05; }
      else if (cycle < 1.48) { zapState = 'charge'; zapProgress = (cycle - 1.05) / 0.43; }
      else { zapState = 'strike'; zapProgress = (cycle - 1.48) / 0.72; }
    }
    const charging = zapState === 'charge';
    const striking = zapState === 'strike';

    // Electric rumble vibration during charge & 360° strike
    if (charging || striking) {
      const vib = striking ? 2.2 : 1.1 * zapProgress;
      ctx.translate(Math.sin(time * 58 + ent.seed) * vib, Math.cos(time * 52 + ent.seed) * vib);
    }
    const pulse = 1 + Math.sin(time * (striking ? 18 : 7) + ent.seed) * (striking ? 0.045 : 0.028);
    ctx.scale(pulse, pulse);

    const w = ent.w;
    const h = ent.h;
    const r = Math.min(w, h) * 0.34;
    const strikeReach = w * 0.75; // Matches exact 360° damage hitbox radius!

    // 1. Subtle diagonal storm rain streaks falling underneath
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      const rx = i * 15;
      const ry = ((time * 105 + i * 19) % 28) + h * 0.24;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 3.5, ry + 11);
      ctx.stroke();
    }

    // 2. Electric 360° danger field aura (charge telegraph -> full blazing 360° strike ring!)
    const auraR = striking ? strikeReach * 1.12 : charging ? w * (0.62 + zapProgress * 0.16) : w * 0.68;
    const glow = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, auraR);
    if (striking) {
      glow.addColorStop(0, 'rgba(254, 240, 138, 0.62)');
      glow.addColorStop(0.55, 'rgba(250, 204, 21, 0.34)');
      glow.addColorStop(0.85, 'rgba(56, 189, 248, 0.18)');
      glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
    } else if (charging) {
      glow.addColorStop(0, `rgba(250, 204, 21, ${0.22 + zapProgress * 0.32})`);
      glow.addColorStop(0.7, `rgba(99, 102, 241, ${0.18 + zapProgress * 0.14})`);
      glow.addColorStop(1, 'rgba(99, 102, 241, 0)');
    } else {
      glow.addColorStop(0, 'rgba(71, 85, 105, 0.28)');
      glow.addColorStop(1, 'rgba(71, 85, 105, 0)');
    }
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, auraR, 0, Math.PI * 2);
    ctx.fill();

    // Charge-up telegraph dashed electric warning ring so players see the 360° blast coming!
    if (charging) {
      ctx.save();
      ctx.strokeStyle = `rgba(254, 240, 138, ${0.35 + zapProgress * 0.55})`;
      ctx.lineWidth = 2.0;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      const ringR = w * (0.52 + zapProgress * 0.22);
      ctx.arc(0, 0, ringR, time * 5, time * 5 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 3. 360° RADIAL FORKED LIGHTNING BOLTS ON ALL SIDES DURING STRIKE!
    if (striking) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const flickFrame = Math.floor(time * 18);

      // Pulsing 360° electric shock perimeter ring marking the exact all-sides danger zone
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.72)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let s = 0; s <= 24; s++) {
        const a = (s / 24) * Math.PI * 2;
        const jitter = Math.sin(a * 9 + flickFrame * 2.7 + ent.seed) * 4.5;
        const rr = strikeReach * 0.94 + jitter;
        const sx = Math.cos(a) * rr;
        const sy = Math.sin(a) * rr;
        if (s === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.closePath();
      ctx.stroke();

      // 8 dramatic jagged lightning bolts blasting out 360° around EVERY side of the cloud!
      const boltCount = 8;
      const rotShift = Math.sin(flickFrame * 1.9 + ent.seed) * 0.14;
      for (let i = 0; i < boltCount; i++) {
        const angle = (i / boltCount) * Math.PI * 2 + rotShift;
        const startR = r * 0.72;
        const endR = strikeReach * (0.94 + (i % 2 === 0 ? 0.12 : 0.02));
        this._drawRadialLightningBolt(ctx, angle, startR, endR, ent.seed + i * 1.7, flickFrame);
      }
      ctx.restore();
    }

    // 4. Sculpted Comic-Book Storm Cloud Body (pre-rendered 2x sprite — 1 fast blit instead of 25 circle fills!)
    const cs = this._getCloudSpriteCache();
    if (cs) {
      const sx = w / cs.baseW;
      const sy = h / cs.baseH;
      const dw = cs.padX * 2 * sx;
      const dh = cs.padY * 2 * sy;
      const stormImg = striking ? cs.stormStrike : charging ? cs.stormCharge : cs.stormIdle;
      ctx.drawImage(stormImg, -dw / 2, -dh / 2, dw, dh);
    }

    // 5. Iconic glowing lightning-bolt eyes + wicked electric grin!
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (striking || charging) {
      ctx.strokeStyle = striking ? 'rgba(250, 204, 21, 0.52)' : 'rgba(250, 204, 21, 0.34)';
      ctx.lineWidth = striking ? 7.8 : 6.0;
      ctx.beginPath(); ctx.moveTo(-16, -12); ctx.lineTo(-9, -4); ctx.lineTo(-14, -3); ctx.lineTo(-8, 4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(16, -12); ctx.lineTo(9, -4); ctx.lineTo(14, -3); ctx.lineTo(8, 4); ctx.stroke();
    }
    ctx.strokeStyle = striking ? '#fefce8' : charging ? '#fde047' : '#0b1120';
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(-16, -12); ctx.lineTo(-9, -4); ctx.lineTo(-14, -3); ctx.lineTo(-8, 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(16, -12); ctx.lineTo(9, -4); ctx.lineTo(14, -3); ctx.lineTo(8, 4); ctx.stroke();
    ctx.restore();

    // Mischievous storm grin (lights up electric yellow during 360° strike!)
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    if (striking) {
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 6.5, 11.5, 0.15, Math.PI - 0.15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(0, 7, 13, 0.25, Math.PI * 0.78); ctx.stroke();
    }

    if (spaceFactor > 0.25) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (spaceFactor - 0.25) / 0.5);
      this._drawCloudSpaceHelmet(ctx, w, h, time, ent.seed || 0);
      ctx.restore();
    }

    ctx.restore();
  }

  drawAlienCloud(ctx, ent, time, isXmas = false, isRetro = false) {
    if (isRetro) {
      ctx.save();
      ctx.translate(Math.round(ent.x), Math.round(ent.y));
      const zoom = ent.zoomScale || 1;
      const p = Math.max(4, Math.round((ent.w / 14) * zoom));
      const frame = Math.floor(time * 4.5 + (ent.seed || 0)) % 2;
      const charging = ent.laserState === 'charge';

      // Dotted retro pixel laser sight while charging!
      if (charging && !ent.jumpedOver) {
        const aimAngle = ent.aimAngle ?? Math.PI / 2;
        const ca = Math.cos(aimAngle);
        const sa = Math.sin(aimAngle);
        ctx.fillStyle = Math.floor(time * 20) % 2 === 0 ? '#f43f5e' : '#fde047';
        for (let d = 24; d < 260; d += 14) {
          ctx.fillRect(Math.round(ca * d) - 2, Math.round(sa * d) - 2, 4, 4);
        }
      }

      // Iconic 11x8 Classic 8-Bit Space Invader Pixel Sprite (2-frame animated!)
      const spriteA = [
        '..G.....G..',
        '...G...G...',
        '..GGGGGGG..',
        '.GGRGGGRGG.',
        'GGGGGGGGGGG',
        'G.GGGGGGG.G',
        'G.G.....G.G',
        '...GG.GG...',
      ];
      const spriteB = [
        '..G.....G..',
        'G..G...G..G',
        'G.GGGGGGG.G',
        'GGGRGGGRGGG',
        'GGGGGGGGGGG',
        '.GGGGGGGGG.',
        '..G.....G..',
        '.G.......G.',
      ];
      const rows = frame === 0 ? spriteA : spriteB;
      const ox = -5.5 * p;
      const oy = -4 * p;
      // Bold dark outline pass
      ctx.fillStyle = '#090d1f';
      for (let r = 0; r < rows.length; r++) {
        for (let c = 0; c < rows[r].length; c++) {
          if (rows[r][c] !== '.') {
            ctx.fillRect(ox + c * p - 2, oy + r * p - 2, p + 4, p + 4);
          }
        }
      }
      // Neon lime / magenta invader pixels + blazing red eyes
      const bodyCol = charging ? '#f472b6' : '#4ade80';
      for (let r = 0; r < rows.length; r++) {
        for (let c = 0; c < rows[r].length; c++) {
          const ch = rows[r][c];
          if (ch === '.') continue;
          ctx.fillStyle = ch === 'R' ? (charging ? '#fde047' : '#ef4444') : bodyCol;
          ctx.fillRect(ox + c * p, oy + r * p, p + 0.4, p + 0.4);
        }
      }
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.translate(ent.x, ent.y);

    const w = ent.w;
    const h = ent.h;
    const r = Math.min(w, h) * 0.34;
    const charging = ent.laserState === 'charge';
    const charge = ent.laserCharge || 0;
    const zoom = ent.zoomScale || 1;
    const wobble = Math.sin(time * 5.2 + ent.seed) * 0.05;
    ctx.rotate(wobble);
    ctx.scale(zoom, zoom);

    // 1. Laser Targeting Telegraph Line & Glowing Plasma Emitter Orb!
    if (charging && !ent.jumpedOver) {
      const aimAngle = ent.aimAngle ?? Math.PI / 2;
      const sx = Math.cos(aimAngle) * 26;
      const sy = Math.sin(aimAngle) * 26;
      const beamLen = 280;
      const ex = sx + Math.cos(aimAngle) * beamLen;
      const ey = sy + Math.sin(aimAngle) * beamLen;

      ctx.save();
      ctx.strokeStyle = isXmas
        ? `rgba(248, 113, 113, ${(0.34 + charge * 0.62).toFixed(2)})`
        : `rgba(163, 230, 53, ${(0.28 + charge * 0.62).toFixed(2)})`;
      ctx.lineWidth = 1.8 + charge * 2.2;
      ctx.setLineDash([10, 8]);
      ctx.lineDashOffset = -time * 120;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.setLineDash([]);

      // Charging plasma orb at emitter tip
      const orbR = 5 + charge * 7 + Math.sin(time * 36) * 1.4;
      const og = ctx.createRadialGradient(sx, sy, 1, sx, sy, orbR * 2);
      og.addColorStop(0, '#ffffff');
      og.addColorStop(0.45, isXmas ? '#ef4444' : '#a3e635');
      og.addColorStop(1, isXmas ? 'rgba(239, 68, 68, 0)' : 'rgba(163, 230, 53, 0)');
      ctx.fillStyle = og;
      ctx.beginPath(); ctx.arc(sx, sy, orbR * 2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // 2. Cosmic Alien Glow Aura
    const ag = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, w * 0.78);
    ag.addColorStop(0, charging ? (isXmas ? 'rgba(239, 68, 68, 0.48)' : 'rgba(163, 230, 53, 0.52)') : 'rgba(74, 222, 128, 0.28)');
    ag.addColorStop(0.7, isXmas ? 'rgba(239, 68, 68, 0.16)' : 'rgba(139, 92, 246, 0.16)');
    ag.addColorStop(1, 'rgba(74, 222, 128, 0)');
    ctx.fillStyle = ag;
    ctx.beginPath(); ctx.arc(0, 0, w * 0.78, 0, Math.PI * 2); ctx.fill();

    // 3. Twin Bobbing Comic Alien Antennae behind the top puffs
    const antSway = Math.sin(time * 7 + ent.seed) * 3.5;
    for (const side of [-1, 1]) {
      const ax = side * 18;
      const ay = -h * 0.42;
      const tipX = side * 26 + antSway * side;
      const tipY = -h * 0.72;
      ctx.strokeStyle = '#072219';
      ctx.lineWidth = 4.6;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(ax + side * 4, ay - 12, tipX, tipY); ctx.stroke();
      ctx.strokeStyle = '#84cc16';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = '#072219';
      ctx.beginPath(); ctx.arc(tipX, tipY, 5.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = isXmas ? (side < 0 ? '#ef4444' : '#fde047') : (charging ? '#fef08a' : '#bef264');
      ctx.beginPath(); ctx.arc(tipX, tipY, 3.4, 0, Math.PI * 2); ctx.fill();
    }

    // 4. Sculpted Toxic-Lime Comic Alien Cloud Body
    const puffs = [
      { x: -w * 0.29, y: h * 0.05, r: r * 0.86 },
      { x: -w * 0.12, y: -h * 0.16, r: r * 1.02 },
      { x: w * 0.14,  y: -h * 0.14, r: r * 0.98 },
      { x: w * 0.30,  y: h * 0.06, r: r * 0.84 },
      { x: w * 0.10,  y: h * 0.17, r: r * 0.87 },
      { x: -w * 0.14, y: h * 0.17, r: r * 0.86 },
    ];
    // Thick dark-emerald comic ink outline
    ctx.fillStyle = '#062018';
    for (const p of puffs) { ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 3.2, 0, Math.PI * 2); ctx.fill(); }
    // Deep cosmic-violet/green underside shadow
    ctx.fillStyle = '#15803d';
    for (const p of puffs) { ctx.beginPath(); ctx.arc(p.x, p.y + 1.3, p.r, 0, Math.PI * 2); ctx.fill(); }
    // Vibrant alien-lime body
    ctx.fillStyle = '#4ade80';
    for (const p of puffs) { ctx.beginPath(); ctx.arc(p.x - 1.2, p.y - 1.4, p.r * 0.90, 0, Math.PI * 2); ctx.fill(); }
    // Bright neon-chartreuse top highlight puffs
    ctx.fillStyle = charging ? '#d9f99d' : '#bef264';
    for (const p of puffs) { ctx.beginPath(); ctx.arc(p.x - 2.2, p.y - 3.6, p.r * 0.68, 0, Math.PI * 2); ctx.fill(); }

    // 5. Sleek Mini UFO Saucer Crown perched on top of the alien cloud!
    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = '#062018';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.38, 22, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Glowing UFO rim lights (alternating festive Red / Gold / Green Christmas lights in Christmas Theme!)
    const xmasUfoCols = ['#ef4444', '#fde047', '#22c55e'];
    for (let i = -2; i <= 2; i++) {
      if (isXmas) {
        const idx = (Math.floor(time * 6) + i + 6) % 3;
        ctx.fillStyle = xmasUfoCols[idx];
      } else {
        const lit = Math.floor(time * 8 + i) % 3 === 0;
        ctx.fillStyle = lit ? '#fef08a' : '#38bdf8';
      }
      ctx.beginPath(); ctx.arc(i * 7.5, -h * 0.38, 2.2, 0, Math.PI * 2); ctx.fill();
    }

    // 5b. Christmas Theme: Jaunty Crooked Comic Santa Hat perched right on top of the Alien UFO Crown!
    if (isXmas) {
      ctx.save();
      ctx.translate(0, -h * 0.47);
      ctx.rotate(-0.08 + Math.sin(time * 5.2 + ent.seed) * 0.06);
      const tipSwing = Math.sin(time * 6.4 + ent.seed) * 2.8;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#062018';
      ctx.lineWidth = 4.0;
      ctx.beginPath();
      ctx.moveTo(-17, 3);
      ctx.bezierCurveTo(-15, -16, -2, -26, 13 + tipSwing * 0.4, -20);
      ctx.bezierCurveTo(22 + tipSwing * 0.8, -16, 24 + tipSwing, -6, 20 + tipSwing, -2);
      ctx.bezierCurveTo(15 + tipSwing * 0.5, -9, 12, -7, 16, 3);
      ctx.closePath();
      ctx.stroke();
      const hg = ctx.createLinearGradient(-15, -24, 18, 4);
      hg.addColorStop(0, '#ff7a7a');
      hg.addColorStop(0.5, '#ef4444');
      hg.addColorStop(1, '#b91c1c');
      ctx.fillStyle = hg;
      ctx.fill();
      // Fluffy white fur brim
      for (const [bx, by, br] of [[-13, 3.6, 4.6], [-4.5, 1.8, 5.2], [4.5, 1.8, 5.2], [13, 3.6, 4.6]]) {
        ctx.fillStyle = '#062018';
        ctx.beginPath(); ctx.arc(bx, by, br + 2.0, 0, Math.PI * 2); ctx.fill();
      }
      for (const [bx, by, br] of [[-13, 3.6, 4.6], [-4.5, 1.8, 5.2], [4.5, 1.8, 5.2], [13, 3.6, 4.6]]) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(bx, by - 0.5, br, 0, Math.PI * 2); ctx.fill();
      }
      // Pom-pom
      ctx.fillStyle = '#062018';
      ctx.beginPath(); ctx.arc(21 + tipSwing, -1, 6.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(20.6 + tipSwing, -1.5, 4.3, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // 6. Expressive 3-Eyed Comic Alien Face (switches to hilarious shocked face if jumped over!)
    const eyes = [[-13, -3, 4.6], [0, -11, 5.2], [13, -3, 4.6]];
    for (const [ex, ey, er] of eyes) {
      ctx.fillStyle = charging ? '#fef08a' : '#0f172a';
      ctx.strokeStyle = '#062018';
      ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.ellipse(ex, ey, er, er * (ent.jumpedOver ? 1.2 : 1.05), 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = charging ? '#062018' : '#a3e635';
      ctx.beginPath(); ctx.arc(ex, ey + (ent.jumpedOver ? -1 : 0.4), er * 0.46, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(ex - 1.3, ey - 1.5, 1.3, 0, Math.PI * 2); ctx.fill();
    }

    // Alien mouth (shocked O if jumped over, wicked toothy grin while hunting/firing!)
    ctx.strokeStyle = '#062018';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    if (ent.jumpedOver) {
      ctx.fillStyle = '#062018';
      ctx.beginPath(); ctx.ellipse(0, 11, 5.5, 6.5, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#062018';
      ctx.beginPath();
      ctx.arc(0, 7, 11, 0.14, Math.PI - 0.14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Cute jagged comic alien fang teeth
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-6, 8.5); ctx.lineTo(-3.5, 13); ctx.lineTo(-1, 8.5);
      ctx.moveTo(1, 8.5);  ctx.lineTo(3.5, 13);  ctx.lineTo(6, 8.5);
      ctx.fill();
    }

    ctx.restore();
  }

  drawAlienLaser(ctx, ent, time, isXmas = false, isRetro = false) {
    if (isRetro) {
      ctx.save();
      ctx.translate(Math.round(ent.x), Math.round(ent.y));
      ctx.rotate(ent.angle ?? Math.PI / 2);
      const flash = Math.floor(time * 24) % 2 === 0;
      ctx.fillStyle = '#090d1f';
      ctx.fillRect(-16, -6, 32, 12);
      ctx.fillStyle = flash ? '#f43f5e' : '#38bdf8';
      ctx.fillRect(-14, -4, 28, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-10, -2, 20, 4);
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.translate(ent.x, ent.y);
    const angle = ent.angle ?? Math.PI / 2;
    ctx.rotate(angle);

    const len = 34;
    const thick = 7.5 + Math.sin(time * 42 + ent.seed) * 1.1;

    // 1. Glowing outer plasma halo (Candy Crimson-Gold in Christmas Theme!)
    const lg = ctx.createRadialGradient(0, 0, 2, 0, 0, len * 0.72);
    if (isXmas) {
      lg.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
      lg.addColorStop(0.55, 'rgba(239, 68, 68, 0.35)');
      lg.addColorStop(1, 'rgba(239, 68, 68, 0)');
    } else {
      lg.addColorStop(0, 'rgba(163, 230, 53, 0.65)');
      lg.addColorStop(0.6, 'rgba(74, 222, 128, 0.25)');
      lg.addColorStop(1, 'rgba(74, 222, 128, 0)');
    }
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.ellipse(0, 0, len * 0.78, thick * 1.9, 0, 0, Math.PI * 2); ctx.fill();

    // 2. Bold comic-book dark outline around plasma bolt
    ctx.fillStyle = isXmas ? '#450a0a' : '#052e16';
    ctx.beginPath();
    ctx.roundRect(-len * 0.55, -(thick * 0.5 + 2.2), len * 1.1, thick + 4.4, (thick + 4.4) / 2);
    ctx.fill();

    // 3. Bright plasma capsule (Candy-cane crimson/gold/white in Christmas Theme!)
    const bg = ctx.createLinearGradient(-len * 0.5, 0, len * 0.5, 0);
    if (isXmas) {
      bg.addColorStop(0, '#dc2626');
      bg.addColorStop(0.5, '#f87171');
      bg.addColorStop(1, '#fef08a');
    } else {
      bg.addColorStop(0, '#4ade80');
      bg.addColorStop(0.55, '#bef264');
      bg.addColorStop(1, '#ffffff');
    }
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(-len * 0.5, -thick * 0.5, len, thick, thick / 2);
    ctx.fill();

    // 4. Crisp white-hot core streak (or candy-cane stripes in Christmas Theme!)
    ctx.fillStyle = '#ffffff';
    if (isXmas) {
      for (const sx of [-10, -2, 6]) {
        ctx.beginPath();
        ctx.roundRect(sx, -thick * 0.36, 4.2, thick * 0.72, 2);
        ctx.fill();
      }
    } else {
      ctx.beginPath();
      ctx.roundRect(-len * 0.32, -thick * 0.22, len * 0.72, thick * 0.44, thick * 0.22);
      ctx.fill();
    }

    ctx.restore();
  }

  drawMagnetBeams(ctx, state) {
    const p = state.player;
    let maxDy = 0;
    const outerPull = [];

    for (const ent of state.entities) {
      if ((ent.kind === 'token' || ent.kind === 'bigToken') && ent.y > -20 && ent.y < p.y + 30) {
        const dy = p.y - ent.y;
        if (dy > maxDy) maxDy = dy;
        if (Math.abs(ent.x - p.x) > 46 && dy < 320 && outerPull.length < 8) {
          outerPull.push(ent);
        }
      }
    }

    const span = Math.min(310, Math.max(150, maxDy + 24));
    const time = state.time || 0;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 1. Twin intertwined rotating golden double-helix magnetic vortex ribbons leading straight into the plane!
    const steps = 26;
    for (let strandIdx = 0; strandIdx < 2; strandIdx++) {
      const strandOffset = strandIdx * Math.PI;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const frac = i / steps;
        const dy = 14 + frac * (span - 14);
        const t = Math.min(1, Math.max(0, (dy - 22) / 260));
        const helixR = Math.pow(t, 0.78) * 38;
        const phase = dy * 0.032 - time * 3.2 + strandOffset;
        const hx = p.x + Math.sin(phase) * helixR;
        const hy = p.y - dy;
        if (i === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      // Soft golden outer halo
      ctx.strokeStyle = strandIdx === 0 ? 'rgba(250, 204, 21, 0.30)' : 'rgba(56, 189, 248, 0.24)';
      ctx.lineWidth = 5.4;
      ctx.stroke();
      // Crisp luminous inner energy filament
      ctx.strokeStyle = strandIdx === 0 ? 'rgba(254, 249, 195, 0.72)' : 'rgba(253, 224, 71, 0.56)';
      ctx.lineWidth = 1.9;
      ctx.stroke();
    }

    // 2. Subtle curved grab-arcs for faraway coins still sweeping into the spinning helix funnel
    if (outerPull.length) {
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.38)';
      ctx.lineWidth = 1.8;
      for (const ent of outerPull) {
        const dy = Math.max(22, p.y - ent.y);
        const t = Math.min(1, Math.max(0, (dy - 22) / 260));
        const phase = dy * 0.032 - time * 3.2 + (ent.magnetStrand || 0);
        const tx = p.x + Math.sin(phase) * Math.pow(t, 0.78) * 38;
        ctx.beginPath();
        ctx.moveTo(ent.x, ent.y);
        ctx.quadraticCurveTo((ent.x + tx) * 0.5, ent.y + 18, tx, ent.y + 24);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  _traceSwishFishEmblem(ctx, radius) {
    ctx.beginPath();
    for (let i = 0; i < SWISHFISH_COIN_EMBLEM.length; i++) {
      const [nx, ny] = SWISHFISH_COIN_EMBLEM[i];
      const x = nx * radius;
      const y = ny * radius;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  _drawSparkleTwinkle(ctx, x, y, r, color = '#ffffff') {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(r * 0.16, -r * 0.16, r, 0);
    ctx.quadraticCurveTo(r * 0.16, r * 0.16, 0, r);
    ctx.quadraticCurveTo(-r * 0.16, r * 0.16, -r, 0);
    ctx.quadraticCurveTo(-r * 0.16, -r * 0.16, 0, -r);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _getCoinCache() {
    if (this._coinCache) return this._coinCache;
    if (typeof document === 'undefined') return null;

    const scale = 2;
    const makeHalo = (r, isBig) => {
      const haloR = isBig ? r * 1.9 : r * 1.5;
      const pad = Math.ceil(haloR) + 1;
      const c = document.createElement('canvas');
      c.width = pad * 2 * scale;
      c.height = pad * 2 * scale;
      const gctx = c.getContext('2d');
      gctx.scale(scale, scale);
      gctx.translate(pad, pad);
      const g = gctx.createRadialGradient(0, 0, r * 0.25, 0, 0, haloR);
      g.addColorStop(0, isBig ? 'rgba(250, 204, 21, 0.58)' : 'rgba(254, 240, 138, 0.34)');
      g.addColorStop(0.65, isBig ? 'rgba(245, 158, 11, 0.18)' : 'rgba(250, 204, 21, 0.08)');
      g.addColorStop(1, 'rgba(250, 204, 21, 0)');
      gctx.fillStyle = g;
      gctx.beginPath();
      gctx.arc(0, 0, haloR, 0, Math.PI * 2);
      gctx.fill();
      return { canvas: c, pad };
    };

    const makeFace = (r, isBig, isFrontStar) => {
      const pad = Math.ceil(r) + 2;
      const c = document.createElement('canvas');
      c.width = pad * 2 * scale;
      c.height = pad * 2 * scale;
      const fctx = c.getContext('2d');
      fctx.scale(scale, scale);
      fctx.translate(pad, pad);

      // Outer beveled gold rim
      const rimG = fctx.createLinearGradient(-r, -r, r, r);
      rimG.addColorStop(0, '#fef9c3');
      rimG.addColorStop(0.32, '#facc15');
      rimG.addColorStop(0.75, '#eab308');
      rimG.addColorStop(1, '#b45309');
      fctx.fillStyle = rimG;
      fctx.beginPath();
      fctx.arc(0, 0, r, 0, Math.PI * 2);
      fctx.fill();

      // Recessed inner coin face bevel
      const innerR = r * 0.79;
      fctx.strokeStyle = '#92400e';
      fctx.lineWidth = 1.6;
      fctx.beginPath();
      fctx.arc(0, 0, innerR + 0.6, Math.PI * 0.72, Math.PI * 1.78);
      fctx.stroke();
      fctx.strokeStyle = '#fef9c3';
      fctx.lineWidth = 1.4;
      fctx.beginPath();
      fctx.arc(0, 0, innerR + 0.6, -Math.PI * 0.22, Math.PI * 0.72);
      fctx.stroke();

      // Inner coin field fill
      const faceG = fctx.createLinearGradient(-innerR, -innerR, innerR, innerR);
      faceG.addColorStop(0, '#fde047');
      faceG.addColorStop(0.5, '#facc15');
      faceG.addColorStop(1, '#d97706');
      fctx.fillStyle = faceG;
      fctx.beginPath();
      fctx.arc(0, 0, innerR, 0, Math.PI * 2);
      fctx.fill();

      // Cartoon mint dots around the outer bevel ring
      const dotRing = r * 0.895;
      fctx.fillStyle = 'rgba(146, 64, 14, 0.55)';
      for (let i = 0; i < 8; i++) {
        const da = (i / 8) * Math.PI * 2 + Math.PI / 8;
        fctx.beginPath();
        fctx.arc(Math.cos(da) * dotRing, Math.sin(da) * dotRing, isBig ? 1.15 : 0.9, 0, Math.PI * 2);
        fctx.fill();
      }

      if (isFrontStar) {
        // --- SIDE A: Raised Sculpted Cartoon Star ---
        fctx.save();
        fctx.translate(1.2, 1.5);
        this.drawStar(fctx, 0, 0, 5, r * 0.58, r * 0.27, 'rgba(120, 53, 15, 0.45)', null);
        fctx.restore();

        const starG = fctx.createLinearGradient(-r * 0.5, -r * 0.5, r * 0.5, r * 0.5);
        starG.addColorStop(0, '#ffffff');
        starG.addColorStop(0.45, '#fef08a');
        starG.addColorStop(1, '#eab308');
        this.drawStar(fctx, 0, 0, 5, r * 0.58, r * 0.27, starG, '#92400e');

        fctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        fctx.beginPath();
        fctx.ellipse(-r * 0.1, -r * 0.14, r * 0.14, r * 0.08, -0.5, 0, Math.PI * 2);
        fctx.fill();
      } else {
        // --- SIDE B: Indented / Debossed Official SwishFish Emblem ---
        const embR = r * 0.58;

        fctx.save();
        fctx.translate(1.15, 1.35);
        this._traceSwishFishEmblem(fctx, embR);
        fctx.fillStyle = 'rgba(254, 249, 195, 0.92)';
        fctx.fill();
        fctx.restore();

        fctx.save();
        this._traceSwishFishEmblem(fctx, embR);
        const debossG = fctx.createLinearGradient(-embR, -embR, embR, embR);
        debossG.addColorStop(0, '#92400e');
        debossG.addColorStop(0.55, '#b45309');
        debossG.addColorStop(1, '#d97706');
        fctx.fillStyle = debossG;
        fctx.fill();

        fctx.clip();
        fctx.translate(1.5, 1.7);
        this._traceSwishFishEmblem(fctx, embR);
        fctx.fillStyle = '#ca8a04';
        fctx.fill();
        fctx.restore();

        fctx.save();
        this._traceSwishFishEmblem(fctx, embR);
        fctx.strokeStyle = 'rgba(120, 53, 15, 0.8)';
        fctx.lineWidth = 1.05;
        fctx.lineJoin = 'round';
        fctx.stroke();
        fctx.restore();
      }
      return { canvas: c, pad };
    };

    const makePortalHalo = () => {
      const haloR = 54;
      const pad = haloR + 2;
      const c = document.createElement('canvas');
      c.width = pad * 2 * scale;
      c.height = pad * 2 * scale;
      const gctx = c.getContext('2d');
      gctx.scale(scale, scale);
      gctx.translate(pad, pad);
      const g = gctx.createRadialGradient(0, 0, 8, 0, 0, haloR);
      g.addColorStop(0, 'rgba(254, 249, 195, 0.82)');
      g.addColorStop(0.36, 'rgba(250, 204, 21, 0.48)');
      g.addColorStop(0.68, 'rgba(56, 189, 248, 0.22)');
      g.addColorStop(1, 'rgba(250, 204, 21, 0)');
      gctx.fillStyle = g;
      gctx.beginPath();
      gctx.arc(0, 0, haloR, 0, Math.PI * 2);
      gctx.fill();
      return { canvas: c, pad };
    };

    this._coinCache = {
      smallHalo: makeHalo(14.8, false),
      bigHalo: makeHalo(19.5, true),
      portalHalo: makePortalHalo(),
      smallStar: makeFace(14.8, false, true),
      smallFish: makeFace(14.8, false, false),
      bigStar: makeFace(19.5, true, true),
      bigFish: makeFace(19.5, true, false),
    };
    return this._coinCache;
  }

  _drawPixelizedPickup(ctx, ent, time, isXmas = false) {
    // Renders the normal game's exact coins (Star + SwishFish sides!) and iconic comic power-ups
    // onto a crisp low-res pixel sprite buffer and blits nearest-neighbor so everything looks like
    // the normal game, authentically transformed into chunky 8-bit pixel art!
    if (typeof document === 'undefined') {
      this.drawPickup(ctx, ent, time, isXmas, false);
      return;
    }

    const isPortal = ent.kind === 'coinPortal';
    const isCoin = ent.kind === 'token' || ent.kind === 'bigToken';
    const isBigCoin = ent.kind === 'bigToken';

    let bufW, bufH, worldW, worldH, cacheKey;
    if (isPortal) {
      bufW = 52;
      bufH = 38;
      worldW = 128;
      worldH = 94;
      cacheKey = '_retroPortalCanvas';
    } else if (isCoin) {
      bufW = isBigCoin ? 34 : 30;
      bufH = isBigCoin ? 34 : 30;
      worldW = isBigCoin ? 80 : 68;
      worldH = isBigCoin ? 80 : 68;
      cacheKey = isBigCoin ? '_retroBigCoinCanvas' : '_retroCoinCanvas';
    } else {
      bufW = 34;
      bufH = 34;
      worldW = 80;
      worldH = 80;
      cacheKey = '_retroPickupCanvas';
    }

    if (!this[cacheKey]) {
      const cv = document.createElement('canvas');
      cv.width = bufW;
      cv.height = bufH;
      this[cacheKey] = cv;
    }
    const sc = this[cacheKey];
    const sctx = sc.getContext('2d');
    sctx.clearRect(0, 0, bufW, bufH);
    sctx.save();
    sctx.translate(bufW * 0.5, bufH * 0.5);
    sctx.scale(bufW / worldW, bufH / worldH);
    // Reuse a lightweight scratch object at origin so zero allocations per frame
    const scratch = this._retroPickupScratch || (this._retroPickupScratch = {});
    scratch.kind = ent.kind;
    scratch.x = 0;
    scratch.y = 0;
    scratch.seed = ent.seed || 0;
    scratch.magnetDepth = ent.magnetDepth || 0;
    this.drawPickup(sctx, scratch, time, isXmas, false);
    sctx.restore();

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      sc,
      Math.round(ent.x - worldW * 0.5),
      Math.round(ent.y - worldH * 0.5),
      worldW,
      worldH
    );
    ctx.restore();
  }

  drawPickup(ctx, ent, time, isXmas = false, isRetro = false) {
    if (isRetro) {
      this._drawPixelizedPickup(ctx, ent, time, isXmas);
      return;
    }

    ctx.save();
    ctx.translate(ent.x, ent.y);

    if (ent.kind === 'token' || ent.kind === 'bigToken') {
      const isBig = ent.kind === 'bigToken';
      const r = isBig ? 19.5 : 14.8;
      const angle = time * 3.8 + ent.seed;
      const c = Math.cos(angle); // +1 front Star, 0 edge-on, -1 back SwishFish
      const s = Math.sin(angle); // smooth continuous rim projection [-1, +1]
      const isFrontStar = c >= 0;
      const faceScale = Math.abs(c); // goes smoothly all the way to 0 at edge-on!
      const halfT = isBig ? 3.1 : 2.5; // half of 3D coin thickness
      // True 3D cylinder: front face sits at -halfT*s, back face at +halfT*s (ZERO jump when c crosses 0!)
      const visibleFaceX = isFrontStar ? -halfT * s : halfT * s;
      const farFaceX = -visibleFaceX;
      const minX = Math.min(visibleFaceX, farFaceX);
      const spanW = Math.abs(farFaceX - visibleFaceX);
      const outR = r + 2.2;
      const cache = this._getCoinCache();
      const gc = this._getGradCache(ctx);

      // Gentle joyful vertical float bob + subtle 3D depth pulse while spiraling in the Magnet Helix
      ctx.translate(0, Math.sin(time * 4.2 + ent.seed) * 1.6);
      if (ent.magnetDepth) {
        const depthScale = 1 + ent.magnetDepth * 0.11;
        ctx.scale(depthScale, depthScale);
      }

      // 1. Radiant warm cartoon golden aura (pre-rendered offscreen sprite — zero per-frame gradient!)
      if (cache) {
        const halo = isBig ? cache.bigHalo : cache.smallHalo;
        ctx.drawImage(halo.canvas, -halo.pad, -halo.pad, halo.pad * 2, halo.pad * 2);
      }

      // 2. Unified thick comic-book dark-navy outline (100% continuous ellipse geometry at every angle 0°..360°!)
      ctx.fillStyle = '#0d253f';
      const outRx = r * faceScale + 2.2;
      ctx.beginPath();
      ctx.ellipse(farFaceX, 0, outRx, outR, 0, 0, Math.PI * 2);
      ctx.ellipse(visibleFaceX, 0, outRx, outR, 0, 0, Math.PI * 2);
      ctx.fill();
      if (spanW > 0.01) {
        ctx.fillRect(minX, -outR, spanW, outR * 2);
      }

      // 3. Continuous 3D Milled Gold Rim (far disc + connecting metallic cylinder band + reeded ridges!)
      ctx.fillStyle = isBig ? gc.bigCoinEdge : gc.smallCoinEdge;
      if (faceScale > 0.005) {
        ctx.beginPath();
        ctx.ellipse(farFaceX, 0, r * faceScale, r, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      if (spanW > 0.01) {
        ctx.fillRect(minX, -r, spanW, r * 2);
      }

      // Smoothly fading milled coin ridges along the visible edge band
      const edgeAlpha = Math.min(1, Math.max(0, (spanW - 1.2) / 3.0)) * 0.62;
      if (edgeAlpha > 0.04) {
        ctx.strokeStyle = `rgba(254, 249, 195, ${edgeAlpha.toFixed(2)})`;
        ctx.lineWidth = 1.1;
        const x0 = minX + 0.5;
        const x1 = minX + spanW - 0.5;
        ctx.beginPath();
        for (let k = -3; k <= 3; k++) {
          const ry = k * (r * 0.25);
          ctx.moveTo(x0, ry);
          ctx.lineTo(x1, ry);
        }
        ctx.stroke();
      }

      // 4. Visible Coin Face (blits crisp 2x pre-rendered Star or SwishFish coin face — zero per-frame gradients or clip!)
      if (faceScale > 0.025 && cache) {
        const face = isBig
          ? (isFrontStar ? cache.bigStar : cache.bigFish)
          : (isFrontStar ? cache.smallStar : cache.smallFish);
        ctx.save();
        ctx.translate(visibleFaceX, 0);
        ctx.scale(faceScale, 1);
        ctx.drawImage(face.canvas, -face.pad, -face.pad, face.pad * 2, face.pad * 2);

        // Smooth continuous glossy sheen band tied cleanly to face tilt (analytically bounded inside coin disc — no ctx.clip!)
        const sweep = s * r * 0.85;
        const maxR = r * 0.88;
        if (Math.abs(sweep) < maxR) {
          const halfH = Math.sqrt(Math.max(0, maxR * maxR - sweep * sweep)) * 0.92;
          if (halfH > 2) {
            ctx.fillStyle = `rgba(255, 255, 255, ${(0.30 * faceScale).toFixed(2)})`;
            ctx.beginPath();
            ctx.ellipse(sweep, 0, r * 0.16, halfH, 0.22, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore(); // end visible face
      }

      // 5. Crisp 4-point cartoon twinkle sparkle glinting smoothly off the coin rim
      const tw = Math.sin(time * 4.8 + ent.seed * 2.1);
      if (tw > 0.35 || isBig) {
        const twScale = isBig ? (0.55 + (tw + 1) * 0.3) : (tw - 0.35) / 0.65;
        this._drawSparkleTwinkle(ctx, -(r * 0.6 * faceScale + halfT + 1.5), -r * 0.68, (isBig ? 6.0 : 4.5) * twScale, '#ffffff');
      }
      if (isBig) {
        const tw2 = Math.cos(time * 4.4 + ent.seed);
        if (tw2 > 0.1) {
          this._drawSparkleTwinkle(ctx, r * 0.65 * faceScale + halfT + 1.5, r * 0.56, 4.6 * tw2, '#fef08a');
        }
      }

      // 6. Christmas Mode: Fluffy Comic Snow Cap draped on top of the spinning coin + glittering snowflakes!
      if (isXmas) {
        ctx.save();
        const capW = Math.max(5.5, r * 0.88 * Math.max(0.32, faceScale) + halfT * 0.85);
        const capY = -r * 0.78;
        // Fluffy comic white snow drift resting on the top rim of the coin
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#0d253f';
        ctx.lineWidth = 1.75;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-capW, capY + 2.5);
        ctx.quadraticCurveTo(-capW * 0.72, capY - 5.2, -capW * 0.22, capY - 4.4);
        ctx.quadraticCurveTo(capW * 0.12, capY - 6.2, capW * 0.58, capY - 4.0);
        ctx.quadraticCurveTo(capW * 0.92, capY - 2.6, capW, capY + 2.4);
        ctx.quadraticCurveTo(capW * 0.58, capY + 5.2, capW * 0.28, capY + 2.4);
        ctx.quadraticCurveTo(0, capY + 5.8, -capW * 0.34, capY + 2.6);
        ctx.quadraticCurveTo(-capW * 0.68, capY + 5.0, -capW, capY + 2.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Soft icy-cyan snow underside shading
        ctx.fillStyle = 'rgba(125, 211, 252, 0.55)';
        ctx.beginPath();
        ctx.ellipse(0, capY + 1.8, capW * 0.62, 1.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Orbiting tiny sparkling snowflakes drifting gently around the coin
        for (let k = 0; k < 2; k++) {
          const fa = time * 2.4 + ent.seed * 1.7 + k * Math.PI;
          const fx = Math.cos(fa) * (r * 0.95 + 3.5);
          const fy = Math.sin(fa) * (r * 0.72 + 2.5);
          this._drawSparkleTwinkle(ctx, fx, fy, isBig ? 4.2 : 3.2, k === 0 ? '#ffffff' : '#bae6fd');
        }
        ctx.restore();
      }
    } else if (ent.kind === 'reserve') {
      // 3D Spinning Ruby-Red Reserve Fuel Medallion (slow readable spin!)
      this._drawSpinningMedallion(ctx, 16.5, time, ent.seed || 0, {
        haloInner: 'rgba(248, 113, 113, 0.56)',
        haloMid: 'rgba(220, 38, 38, 0.20)',
        edgeStops: ['#fecaca', '#ef4444', '#b91c1c', '#7f1d1d'],
        rimStops: ['#fee2e2', '#f87171', '#dc2626', '#991b1b'],
        faceStops: ['#ef4444', '#dc2626', '#991b1b'],
        bevelDark: '#7f1d1d',
        bevelLight: '#fecaca',
        ridgeColor: '254, 226, 226',
        sparkleColor: '#fef08a',
      }, (r) => {
        // Raised sculpted comic white-and-gold fuel star with crisp drop shadow!
        ctx.save();
        ctx.translate(1.2, 1.5);
        this.drawStar(ctx, 0, 0, 5, r * 0.62, r * 0.29, 'rgba(69, 10, 10, 0.52)', null);
        ctx.restore();
        const sg = ctx.createLinearGradient(-r * 0.5, -r * 0.5, r * 0.5, r * 0.5);
        sg.addColorStop(0, '#ffffff');
        sg.addColorStop(0.55, '#fef9c3');
        sg.addColorStop(1, '#fde047');
        this.drawStar(ctx, 0, 0, 5, r * 0.62, r * 0.29, sg, '#7f1d1d');
        // Glossy specular dot on upper star arm
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.beginPath(); ctx.ellipse(-1.4, -3.2, 2.2, 1.3, -0.4, 0, Math.PI * 2); ctx.fill();
      });
    } else if (ent.kind === 'shield') {
      // 3D Spinning Heraldic Comic Armor Shield Badge (slow readable spin!)
      const traceShield = (c, sx) => {
        c.beginPath();
        c.moveTo(0, -19.5);
        c.lineTo(16.2 * sx, -12.5);
        c.lineTo(14.6 * sx, 3.8);
        c.quadraticCurveTo(10.5 * sx, 14.5, 0, 20.5);
        c.quadraticCurveTo(-10.5 * sx, 14.5, -14.6 * sx, 3.8);
        c.lineTo(-16.2 * sx, -12.5);
        c.closePath();
      };
      this._drawSpinningExtrudedBadge(ctx, time, ent.seed || 0, 3.1, {
        haloInner: 'rgba(56, 189, 248, 0.58)',
        haloMid: 'rgba(14, 165, 233, 0.22)',
        haloR: 31,
        edgeStops: ['#e0f2fe', '#7dd3fc', '#0284c7', '#0c4a6e'],
        sparkleColor: '#e0f2fe',
      }, traceShield, () => {
        // Metallic silver-ice outer shield border
        const rimG = ctx.createLinearGradient(-16, -20, 16, 20);
        rimG.addColorStop(0, '#f0f9ff');
        rimG.addColorStop(0.4, '#bae6fd');
        rimG.addColorStop(0.75, '#38bdf8');
        rimG.addColorStop(1, '#0369a1');
        traceShield(ctx, 1);
        ctx.fillStyle = rimG;
        ctx.fill();

        // Recessed royal-sapphire inner shield field
        ctx.save();
        ctx.scale(0.81, 0.83);
        traceShield(ctx, 1);
        const fg = ctx.createLinearGradient(-14, -18, 14, 18);
        fg.addColorStop(0, '#38bdf8');
        fg.addColorStop(0.45, '#0284c7');
        fg.addColorStop(1, '#1e3a8a');
        ctx.fillStyle = fg;
        ctx.fill();
        ctx.strokeStyle = '#0d253f';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        // Subtle left/right comic armor facet shading
        ctx.clip();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.fillRect(-18, -22, 18, 44);
        ctx.restore();

        // Bold sculpted comic shield emblem cross + rivets
        ctx.save();
        ctx.fillStyle = 'rgba(13, 37, 63, 0.45)';
        ctx.beginPath();
        ctx.roundRect(-2.0, -9.8, 6.2, 20.5, 2.2);
        ctx.roundRect(-9.2, -3.6, 20.5, 5.4, 2.2);
        ctx.fill();

        const cg = ctx.createLinearGradient(-8, -10, 8, 12);
        cg.addColorStop(0, '#ffffff');
        cg.addColorStop(0.6, '#e0f2fe');
        cg.addColorStop(1, '#7dd3fc');
        ctx.fillStyle = cg;
        ctx.strokeStyle = '#0d253f';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-2.6, -11); ctx.lineTo(2.6, -11); ctx.lineTo(2.6, -4.5);
        ctx.lineTo(9.5, -4.5); ctx.lineTo(9.5, 0.5); ctx.lineTo(2.6, 0.5);
        ctx.lineTo(2.6, 9.8); ctx.lineTo(0, 12.2); ctx.lineTo(-2.6, 9.8);
        ctx.lineTo(-2.6, 0.5); ctx.lineTo(-9.5, 0.5); ctx.lineTo(-9.5, -4.5);
        ctx.lineTo(-2.6, -4.5); ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });
    } else if (ent.kind === 'jet') {
      // FLAT (non-spinning!) Studio Comic-Book Double Turbo Jet Jump Chevrons!
      const bob = Math.sin(time * 6.5 + (ent.seed || 0)) * 2.6;
      const pulse = 1 + Math.sin(time * 8 + (ent.seed || 0)) * 0.045;
      ctx.translate(0, bob);
      ctx.scale(pulse, pulse);

      // 1. Radiant warm golden-amber thruster aura
      const g = ctx.createRadialGradient(0, 2, 3, 0, 2, 32);
      g.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
      g.addColorStop(0.52, 'rgba(249, 115, 22, 0.30)');
      g.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 2, 32, 0, Math.PI * 2); ctx.fill();

      // 2. Subtle comic motion speed-streaks beneath the booster arrows
      ctx.strokeStyle = 'rgba(254, 249, 195, 0.78)';
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      for (const [sx, sy, len] of [[-11, 17, 6], [0, 14, 9], [11, 17, 6]]) {
        const flicker = Math.sin(time * 22 + sx) * 2;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx, sy + len + flicker);
        ctx.stroke();
      }

      // 3. Sculpted Double Turbo Chevrons (flat front-facing w/ chunky beveled comic lip & glossy highlight!)
      const drawChevronPath = (yo) => {
        ctx.beginPath();
        ctx.moveTo(0, yo - 11.5);
        ctx.lineTo(16.5, yo + 3.2);
        ctx.lineTo(13.8, yo + 10.2);
        ctx.lineTo(0, yo - 2.0);
        ctx.lineTo(-13.8, yo + 10.2);
        ctx.lineTo(-16.5, yo + 3.2);
        ctx.closePath();
      };

      const chevrons = [
        { yo: 7.5,  hi: '#fef08a', mid: '#f59e0b', shade: '#ea580c', lip: '#9a3412', phase: 0 },
        { yo: -5.5, hi: '#ffffff', mid: '#fde047', shade: '#f59e0b', lip: '#b45309', phase: 1.5 },
      ];

      for (const ch of chevrons) {
        // Chunky comic dark-navy drop shadow / bottom lip extrusion (stays flat, adds crisp studio depth!)
        ctx.save();
        ctx.translate(0, 2.8);
        drawChevronPath(ch.yo);
        ctx.fillStyle = '#0d253f';
        ctx.fill();
        ctx.strokeStyle = '#0d253f';
        ctx.lineWidth = 4.4;
        ctx.lineJoin = 'round';
        ctx.stroke();
        ctx.restore();

        // Colored lower bevel rim
        ctx.save();
        ctx.translate(0, 2.0);
        drawChevronPath(ch.yo);
        ctx.fillStyle = ch.lip;
        ctx.fill();
        ctx.restore();

        // Main thick dark-navy comic contour
        drawChevronPath(ch.yo);
        ctx.strokeStyle = '#0d253f';
        ctx.lineWidth = 4.6;
        ctx.lineJoin = 'round';
        ctx.stroke();

        // Vibrant cel-shaded golden-orange gradient body
        const cg = ctx.createLinearGradient(0, ch.yo - 12, 0, ch.yo + 11);
        cg.addColorStop(0, ch.hi);
        cg.addColorStop(0.45, ch.mid);
        cg.addColorStop(1, ch.shade);
        ctx.fillStyle = cg;
        ctx.fill();

        // Crisp left-wing cel highlight & glowing energy wave pulse!
        ctx.save();
        drawChevronPath(ch.yo);
        ctx.clip();
        const waveA = 0.25 + 0.35 * Math.max(0, Math.sin(time * 9 - ch.phase));
        ctx.fillStyle = `rgba(255, 255, 255, ${waveA.toFixed(2)})`;
        ctx.beginPath();
        ctx.moveTo(0, ch.yo - 12);
        ctx.lineTo(-16.5, ch.yo + 3.2);
        ctx.lineTo(-15.0, ch.yo + 7.2);
        ctx.lineTo(0, ch.yo - 5.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Thin bright cream inner highlight crest along upper chevron tip
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-11.5, ch.yo + 1.5);
        ctx.lineTo(0, ch.yo - 8.6);
        ctx.lineTo(11.5, ch.yo + 1.5);
        ctx.stroke();
      }

      // 4. Crisp 4-point comic sparkle glint off the upper chevron apex
      const tw = 0.65 + 0.35 * Math.sin(time * 7 + (ent.seed || 0));
      this._drawSparkleTwinkle(ctx, 0, -17.5, 4.8 * tw, '#ffffff');
    } else if (ent.kind === 'shrink') {
      // 3D Spinning Sky-Blue Small Plane Medallion (slow readable spin!)
      this._drawSpinningMedallion(ctx, 16.8, time, ent.seed || 0, {
        haloInner: 'rgba(56, 189, 248, 0.56)',
        haloMid: 'rgba(2, 132, 199, 0.20)',
        edgeStops: ['#e0f2fe', '#38bdf8', '#0284c7', '#0c4a6e'],
        rimStops: ['#f0f9ff', '#7dd3fc', '#0ea5e9', '#0369a1'],
        faceStops: ['#38bdf8', '#0284c7', '#1e40af'],
        bevelDark: '#0c4a6e',
        bevelLight: '#bae6fd',
        ridgeColor: '224, 242, 254',
        sparkleColor: '#bae6fd',
      }, (r) => {
        // 4 tiny inward-pointing yellow comic shrink arrows around the rim!
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.8;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          ctx.beginPath();
          ctx.moveTo(sx * 9.8, sy * 9.8);
          ctx.lineTo(sx * 6.4, sy * 6.4);
          ctx.stroke();
        }
        // Crisp sculpted mini-airplane silhouette with comic drop shadow!
        const traceMiniPlane = () => {
          ctx.beginPath();
          ctx.moveTo(0, -10.2);
          ctx.lineTo(2.4, -3.2);
          ctx.lineTo(10.2, 0.6);
          ctx.lineTo(10.2, 3.2);
          ctx.lineTo(2.2, 1.6);
          ctx.lineTo(1.8, 6.4);
          ctx.lineTo(5.0, 8.6);
          ctx.lineTo(5.0, 10.3);
          ctx.lineTo(0, 9.0);
          ctx.lineTo(-5.0, 10.3);
          ctx.lineTo(-5.0, 8.6);
          ctx.lineTo(-1.8, 6.4);
          ctx.lineTo(-2.2, 1.6);
          ctx.lineTo(-10.2, 3.2);
          ctx.lineTo(-10.2, 0.6);
          ctx.lineTo(-2.4, -3.2);
          ctx.closePath();
        };
        ctx.save();
        ctx.translate(1.2, 1.5);
        traceMiniPlane();
        ctx.fillStyle = 'rgba(13, 37, 63, 0.52)';
        ctx.fill();
        ctx.restore();
        traceMiniPlane();
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = '#0d253f';
        ctx.lineWidth = 1.3;
        ctx.lineJoin = 'round';
        ctx.stroke();
      });
    } else if (ent.kind === 'wind') {
      // 3D Spinning Fiery-Orange Wind Control Medallion (slow readable spin!)
      this._drawSpinningMedallion(ctx, 16.8, time, ent.seed || 0, {
        haloInner: 'rgba(251, 146, 60, 0.58)',
        haloMid: 'rgba(234, 88, 12, 0.22)',
        edgeStops: ['#ffedd5', '#fb923c', '#c2410c', '#7c2d12'],
        rimStops: ['#fff7ed', '#fdba74', '#f97316', '#9a3412'],
        faceStops: ['#fb923c', '#ea580c', '#9a3412'],
        bevelDark: '#7c2d12',
        bevelLight: '#fed7aa',
        ridgeColor: '255, 237, 213',
        sparkleColor: '#fef08a',
      }, () => {
        // Classic bold curled comic wind-gust swirls with crisp dark shadow!
        const drawSwirls = (offX, offY, color, lw) => {
          ctx.strokeStyle = color;
          ctx.lineWidth = lw;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          // Top big gust curling upward at tip
          ctx.beginPath();
          ctx.moveTo(-9.5 + offX, -4.5 + offY);
          ctx.lineTo(4.2 + offX, -4.5 + offY);
          ctx.arc(4.2 + offX, -7.2 + offY, 2.7, Math.PI * 0.5, -Math.PI * 0.9, true);
          ctx.stroke();
          // Middle bold sweeping gust curling downward
          ctx.beginPath();
          ctx.moveTo(-10.5 + offX, 1.2 + offY);
          ctx.lineTo(6.5 + offX, 1.2 + offY);
          ctx.arc(6.5 + offX, 3.8 + offY, 2.6, -Math.PI * 0.5, Math.PI * 0.95, false);
          ctx.stroke();
          // Lower compact gust streak
          ctx.beginPath();
          ctx.moveTo(-7.5 + offX, 6.8 + offY);
          ctx.lineTo(1.2 + offX, 6.8 + offY);
          ctx.stroke();
        };
        const sway = Math.sin(time * 5.5 + (ent.seed || 0)) * 0.9;
        drawSwirls(1.1 + sway, 1.3, 'rgba(67, 20, 7, 0.52)', 3.1);
        drawSwirls(sway, 0, '#ffffff', 2.6);
      });
    } else if (ent.kind === 'powerpack') {
      // 3D Spinning Emerald Hexagonal Power Pack Core Badge (slow readable spin!)
      const traceHex = (c, sx, rad = 18.2) => {
        c.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
          const hx = Math.cos(a) * rad * sx;
          const hy = Math.sin(a) * rad;
          if (i === 0) c.moveTo(hx, hy);
          else c.lineTo(hx, hy);
        }
        c.closePath();
      };
      this._drawSpinningExtrudedBadge(ctx, time, ent.seed || 0, 3.3, {
        haloInner: 'rgba(74, 222, 128, 0.62)',
        haloMid: 'rgba(22, 163, 74, 0.22)',
        haloR: 32,
        edgeStops: ['#dcfce7', '#4ade80', '#16a34a', '#14532d'],
        sparkleColor: '#dcfce7',
      }, (c, sx) => traceHex(c, sx, 18.2), () => {
        const pulse = 0.5 + 0.5 * Math.sin(time * 7 + (ent.seed || 0));
        // Outer metallic emerald-lime hexagonal bezel
        const rimG = ctx.createLinearGradient(-18, -18, 18, 18);
        rimG.addColorStop(0, '#dcfce7');
        rimG.addColorStop(0.35, '#4ade80');
        rimG.addColorStop(0.75, '#16a34a');
        rimG.addColorStop(1, '#14532d');
        traceHex(ctx, 1, 18.2);
        ctx.fillStyle = rimG;
        ctx.fill();

        // Recessed glowing power reactor interior hexagon
        traceHex(ctx, 1, 14.2);
        const coreG = ctx.createRadialGradient(-3, -3, 1.5, 0, 0, 15);
        coreG.addColorStop(0, pulse > 0.5 ? '#bbf7d0' : '#86efac');
        coreG.addColorStop(0.52, '#22c55e');
        coreG.addColorStop(1, '#052e16');
        ctx.fillStyle = coreG;
        ctx.fill();
        ctx.strokeStyle = '#0d253f';
        ctx.lineWidth = 1.7;
        ctx.stroke();

        // Bold sculpted white-and-lime comic Power Pack checkmark + drop shadow
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(5, 46, 22, 0.65)';
        ctx.lineWidth = 5.4;
        ctx.beginPath(); ctx.moveTo(-6.2, 1.6); ctx.lineTo(-1.0, 6.8); ctx.lineTo(7.4, -5.2); ctx.stroke();

        ctx.strokeStyle = '#0d253f';
        ctx.lineWidth = 5.6;
        ctx.beginPath(); ctx.moveTo(-6.8, 0.4); ctx.lineTo(-1.6, 5.6); ctx.lineTo(6.8, -6.4); ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.moveTo(-6.8, 0.4); ctx.lineTo(-1.6, 5.6); ctx.lineTo(6.8, -6.4); ctx.stroke();
      });
    } else if (ent.kind === 'coinPortal') {
      const r = 23.5; // noticeably larger than normal (14.8) & big (19.5) coins!
      const angle = time * 3.4 + ent.seed;
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      const isFrontStar = c >= 0;
      const faceScale = Math.abs(c);
      const halfT = 3.6;
      const visibleFaceX = isFrontStar ? -halfT * s : halfT * s;
      const farFaceX = -visibleFaceX;
      const minX = Math.min(visibleFaceX, farFaceX);
      const spanW = Math.abs(farFaceX - visibleFaceX);
      const outR = r + 2.5;
      const cache = this._getCoinCache();
      const cs = this._getCloudSpriteCache();
      const gc = this._getGradCache(ctx);

      // Gentle joyful vertical float bob
      ctx.translate(0, Math.sin(time * 4.4 + ent.seed) * 2.2);

      // 1. Pulsing Radiant Golden Portal Glow + Shimmer Ring
      const glowPulse = 1 + Math.sin(time * 5.8 + ent.seed) * 0.08;
      if (cache && cache.portalHalo) {
        ctx.save();
        ctx.scale(glowPulse, glowPulse);
        const h = cache.portalHalo;
        ctx.drawImage(h.canvas, -h.pad, -h.pad, h.pad * 2, h.pad * 2);
        ctx.restore();
      }

      ctx.save();
      ctx.strokeStyle = `rgba(254, 240, 138, ${(0.46 + 0.24 * Math.sin(time * 7 + ent.seed)).toFixed(2)})`;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(0, 0, r + 6.5 + Math.sin(time * 5.8 + ent.seed) * 2.0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // 2. Puffy Comic Cloud Flanking BOTH Left & Right Sides (gently fluttering like cloud wings!)
      if (cs) {
        const wingBob = Math.sin(time * 6.2 + ent.seed) * 1.9;
        const sc = 0.45;
        const dw = cs.padX * 2 * sc;
        const dh = cs.padY * 2 * sc;
        const cloudSprite = isXmas ? cs.cool : cs.cool;

        // Left comic cloud
        ctx.save();
        ctx.translate(-27, 2.5 + wingBob);
        ctx.rotate(-0.07 + Math.sin(time * 6.2 + ent.seed) * 0.045);
        ctx.drawImage(cloudSprite, -dw / 2, -dh / 2, dw, dh);
        ctx.restore();

        // Right comic cloud (mirrored horizontally for crisp symmetry!)
        ctx.save();
        ctx.translate(27, 2.5 + wingBob);
        ctx.rotate(0.07 - Math.sin(time * 6.2 + ent.seed) * 0.045);
        ctx.scale(-1, 1);
        ctx.drawImage(cloudSprite, -dw / 2, -dh / 2, dw, dh);
        ctx.restore();
      }

      // 3. Oversized 3D Spinning Gold Coin (unified comic outline + milled rim + Star/SwishFish faces)
      ctx.fillStyle = '#0d253f';
      const outRx = r * faceScale + 2.5;
      ctx.beginPath();
      ctx.ellipse(farFaceX, 0, outRx, outR, 0, 0, Math.PI * 2);
      ctx.ellipse(visibleFaceX, 0, outRx, outR, 0, 0, Math.PI * 2);
      ctx.fill();
      if (spanW > 0.01) {
        ctx.fillRect(minX, -outR, spanW, outR * 2);
      }

      ctx.fillStyle = gc.portalCoinEdge;
      if (faceScale > 0.005) {
        ctx.beginPath();
        ctx.ellipse(farFaceX, 0, r * faceScale, r, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      if (spanW > 0.01) {
        ctx.fillRect(minX, -r, spanW, r * 2);
      }

      const edgeAlpha = Math.min(1, Math.max(0, (spanW - 1.2) / 3.0)) * 0.65;
      if (edgeAlpha > 0.04) {
        ctx.strokeStyle = `rgba(254, 249, 195, ${edgeAlpha.toFixed(2)})`;
        ctx.lineWidth = 1.2;
        const x0 = minX + 0.5;
        const x1 = minX + spanW - 0.5;
        ctx.beginPath();
        for (let k = -3; k <= 3; k++) {
          const ry = k * (r * 0.25);
          ctx.moveTo(x0, ry);
          ctx.lineTo(x1, ry);
        }
        ctx.stroke();
      }

      if (faceScale > 0.025 && cache) {
        const face = isFrontStar ? cache.bigStar : cache.bigFish;
        const faceRatio = r / 19.5;
        const scaledPad = face.pad * faceRatio;
        ctx.save();
        ctx.translate(visibleFaceX, 0);
        ctx.scale(faceScale, 1);
        ctx.drawImage(face.canvas, -scaledPad, -scaledPad, scaledPad * 2, scaledPad * 2);

        const sweep = s * r * 0.85;
        const maxR = r * 0.88;
        if (Math.abs(sweep) < maxR) {
          const halfH = Math.sqrt(Math.max(0, maxR * maxR - sweep * sweep)) * 0.92;
          if (halfH > 2) {
            ctx.fillStyle = `rgba(255, 255, 255, ${(0.34 * faceScale).toFixed(2)})`;
            ctx.beginPath();
            ctx.ellipse(sweep, 0, r * 0.16, halfH, 0.22, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // 4. Orbiting & Twinkling Cartoon Star Sparkles
      const tw1 = 0.65 + 0.35 * Math.sin(time * 6.0 + ent.seed);
      const tw2 = 0.55 + 0.45 * Math.cos(time * 5.2 + ent.seed * 1.7);
      this._drawSparkleTwinkle(ctx, -r * 0.72, -r * 0.82, 7.2 * tw1, '#ffffff');
      this._drawSparkleTwinkle(ctx, r * 0.82, -r * 0.65, 5.8 * tw2, '#fef08a');
      this._drawSparkleTwinkle(ctx, 0, r * 0.96, 5.0 * tw1, '#e0f2fe');
    }

    ctx.restore();
  }

  // Reusable smooth C-infinity 3D spinning circular comic-book power-up medallion (half coin speed for easy reading!)
  _drawSpinningMedallion(ctx, r, time, seed, pal, drawEmblem) {
    const angle = time * 1.9 + seed;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const faceScale = Math.abs(c);
    const halfT = 3.0;
    const visibleFaceX = c >= 0 ? -halfT * s : halfT * s;
    const farFaceX = -visibleFaceX;
    const minX = Math.min(visibleFaceX, farFaceX);
    const spanW = Math.abs(farFaceX - visibleFaceX);
    const outR = r + 2.3;

    // Gentle floating vertical bob
    ctx.translate(0, Math.sin(time * 3.8 + seed) * 1.8);

    // 1. Radiant color-matched cartoon power aura
    const haloR = r * 1.82;
    const g = ctx.createRadialGradient(0, 0, r * 0.25, 0, 0, haloR);
    g.addColorStop(0, pal.haloInner);
    g.addColorStop(0.58, pal.haloMid);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, haloR, 0, Math.PI * 2); ctx.fill();

    // 2. Continuous thick comic-book dark-navy outer silhouette
    ctx.fillStyle = '#0d253f';
    const outRx = r * faceScale + 2.3;
    ctx.beginPath();
    ctx.ellipse(farFaceX, 0, outRx, outR, 0, 0, Math.PI * 2);
    ctx.ellipse(visibleFaceX, 0, outRx, outR, 0, 0, Math.PI * 2);
    ctx.fill();
    if (spanW > 0.01) {
      ctx.fillRect(minX, -outR, spanW, outR * 2);
    }

    // 3. Continuous 3D extruded metallic edge cylinder + fine milled ridges
    const edgeG = ctx.createLinearGradient(0, -r, 0, r);
    edgeG.addColorStop(0, pal.edgeStops[0]);
    edgeG.addColorStop(0.28, pal.edgeStops[1]);
    edgeG.addColorStop(0.68, pal.edgeStops[2]);
    edgeG.addColorStop(1, pal.edgeStops[3]);
    ctx.fillStyle = edgeG;
    if (faceScale > 0.005) {
      ctx.beginPath();
      ctx.ellipse(farFaceX, 0, r * faceScale, r, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (spanW > 0.01) {
      ctx.fillRect(minX, -r, spanW, r * 2);
    }
    const edgeAlpha = Math.min(1, Math.max(0, (spanW - 1.1) / 3.0)) * 0.58;
    if (edgeAlpha > 0.04) {
      ctx.strokeStyle = `rgba(${pal.ridgeColor}, ${edgeAlpha.toFixed(2)})`;
      ctx.lineWidth = 1.1;
      for (let k = -3; k <= 3; k++) {
        const ry = k * (r * 0.25);
        ctx.beginPath();
        ctx.moveTo(minX + 0.5, ry);
        ctx.lineTo(minX + spanW - 0.5, ry);
        ctx.stroke();
      }
    }

    // 4. Visible Front/Back Medallion Face (same unmistakable icon on both sides so always readable!)
    if (faceScale > 0.025) {
      ctx.save();
      ctx.translate(visibleFaceX, 0);
      ctx.scale(faceScale, 1);

      // Outer metallic beveled rim
      const rimG = ctx.createLinearGradient(-r, -r, r, r);
      rimG.addColorStop(0, pal.rimStops[0]);
      rimG.addColorStop(0.32, pal.rimStops[1]);
      rimG.addColorStop(0.75, pal.rimStops[2]);
      rimG.addColorStop(1, pal.rimStops[3]);
      ctx.fillStyle = rimG;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();

      // Recessed inner comic bevel ring
      const innerR = r * 0.79;
      ctx.strokeStyle = pal.bevelDark;
      ctx.lineWidth = 1.7;
      ctx.beginPath(); ctx.arc(0, 0, innerR + 0.6, Math.PI * 0.72, Math.PI * 1.78); ctx.stroke();
      ctx.strokeStyle = pal.bevelLight;
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(0, 0, innerR + 0.6, -Math.PI * 0.22, Math.PI * 0.72); ctx.stroke();

      // Rich cel-shaded inner face fill
      const faceG = ctx.createLinearGradient(-innerR, -innerR, innerR, innerR);
      faceG.addColorStop(0, pal.faceStops[0]);
      faceG.addColorStop(0.55, pal.faceStops[1]);
      faceG.addColorStop(1, pal.faceStops[2]);
      ctx.fillStyle = faceG;
      ctx.beginPath(); ctx.arc(0, 0, innerR, 0, Math.PI * 2); ctx.fill();

      // Custom sculpted power-up icon centered inside
      drawEmblem(r);

      // Smooth glossy comic sheen sweeping across the face with spin tilt
      ctx.save();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2); ctx.clip();
      const sweep = s * r * 1.15;
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.32 * faceScale).toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(sweep - r * 0.34, -r);
      ctx.lineTo(sweep + r * 0.08, -r);
      ctx.lineTo(sweep - r * 0.28, r);
      ctx.lineTo(sweep - r * 0.70, r);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.restore();
    }

    // 5. Crisp 4-point comic sparkle glint off the upper-left rim
    const tw = Math.sin(time * 4.2 + seed * 2.1);
    if (tw > 0.2) {
      const twScale = (tw - 0.2) / 0.8;
      this._drawSparkleTwinkle(ctx, -(r * 0.58 * faceScale + halfT + 1.5), -r * 0.68, 4.8 * twScale, pal.sparkleColor || '#ffffff');
    }
  }

  // Reusable smooth C-infinity 3D extruded spinning shaped comic badge (Shield crest, Power Pack hex!)
  _drawSpinningExtrudedBadge(ctx, time, seed, halfT, pal, tracePath, drawFace) {
    const angle = time * 1.9 + seed;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const faceScale = Math.abs(c);
    const visibleFaceX = c >= 0 ? -halfT * s : halfT * s;
    const farFaceX = -visibleFaceX;

    // Gentle floating vertical bob
    ctx.translate(0, Math.sin(time * 3.8 + seed) * 1.8);

    // 1. Radiant glow aura
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, pal.haloR || 30);
    g.addColorStop(0, pal.haloInner);
    g.addColorStop(0.55, pal.haloMid);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, pal.haloR || 30, 0, Math.PI * 2); ctx.fill();

    // 2. Continuous thick dark-navy comic outer contour extruded across slices (0% pop at edge-on!)
    const slices = 6;
    ctx.fillStyle = '#0d253f';
    ctx.strokeStyle = '#0d253f';
    ctx.lineWidth = 4.8;
    ctx.lineJoin = 'round';
    for (let i = 0; i <= slices; i++) {
      const t = i / slices;
      const sxPos = farFaceX + (visibleFaceX - farFaceX) * t;
      ctx.save();
      ctx.translate(sxPos, 0);
      tracePath(ctx, Math.max(0.01, faceScale));
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 3. Gleaming 3D metallic extruded side wall
    const edgeG = ctx.createLinearGradient(0, -20, 0, 20);
    edgeG.addColorStop(0, pal.edgeStops[0]);
    edgeG.addColorStop(0.28, pal.edgeStops[1]);
    edgeG.addColorStop(0.68, pal.edgeStops[2]);
    edgeG.addColorStop(1, pal.edgeStops[3]);
    ctx.fillStyle = edgeG;
    for (let i = 0; i < slices; i++) {
      const t = i / slices;
      const sxPos = farFaceX + (visibleFaceX - farFaceX) * t;
      ctx.save();
      ctx.translate(sxPos, 0);
      tracePath(ctx, Math.max(0.01, faceScale));
      ctx.fill();
      ctx.restore();
    }

    // 4. Visible sculpted face (both sides display the full iconic comic emblem!)
    if (faceScale > 0.03) {
      ctx.save();
      ctx.translate(visibleFaceX, 0);
      ctx.scale(faceScale, 1);
      drawFace();

      // Diagonal glossy comic sheen clipped cleanly to the badge silhouette
      ctx.save();
      tracePath(ctx, 1);
      ctx.clip();
      const sweep = s * 22;
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.30 * faceScale).toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(sweep - 7, -24);
      ctx.lineTo(sweep + 1.5, -24);
      ctx.lineTo(sweep - 6, 24);
      ctx.lineTo(sweep - 14.5, 24);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.restore();
    }

    // 5. Crisp 4-point comic sparkle glint
    const tw = Math.sin(time * 4.2 + seed * 2.1);
    if (tw > 0.2) {
      const twScale = (tw - 0.2) / 0.8;
      this._drawSparkleTwinkle(ctx, -(12 * faceScale + halfT + 1.5), -14, 4.8 * twScale, pal.sparkleColor || '#ffffff');
    }
  }

  drawStar(ctx, cx, cy, spikes, outerR, innerR, fill, stroke) {
    let rot = (Math.PI / 2) * 3;
    const step = Math.PI / spikes;
    ctx.beginPath();
    ctx.moveTo(cx, cy - outerR);
    for (let i = 0; i < spikes; i++) {
      ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
      rot += step;
      ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
      rot += step;
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }

  drawTrails(ctx, trails, pixelated = false) {
    if (trails.length < 2) return;
    ctx.save();
    if (pixelated) {
      for (let i = 1; i < trails.length; i += 2) {
        const b = trails[i];
        const alpha = Math.max(0, b.life / b.maxLife);
        const sz = alpha > 0.55 ? 5 : 3;
        ctx.globalAlpha = alpha * 0.85;
        ctx.fillStyle = b.color;
        ctx.fillRect(Math.round((b.x - b.spread) / 2) * 2 - sz / 2, Math.round(b.y / 2) * 2 - sz / 2, sz, sz);
        ctx.fillRect(Math.round((b.x + b.spread) / 2) * 2 - sz / 2, Math.round(b.y / 2) * 2 - sz / 2, sz, sz);
      }
      ctx.restore();
      return;
    }
    ctx.lineCap = 'round';
    for (let i = 1; i < trails.length; i++) {
      const a = trails[i - 1];
      const b = trails[i];
      const alpha = Math.max(0, b.life / b.maxLife);
      ctx.globalAlpha = alpha * 0.65;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 1.6 + alpha * 2.4;
      // Left & right wingtip ribbons
      ctx.beginPath();
      ctx.moveTo(a.x - a.spread, a.y);
      ctx.lineTo(b.x - b.spread, b.y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(a.x + a.spread, a.y);
      ctx.lineTo(b.x + b.spread, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawShockwaves(ctx, shockwaves, isRetro = false) {
    if (!shockwaves.length) return;
    ctx.save();
    for (const sw of shockwaves) {
      const alpha = Math.max(0, sw.life / sw.maxLife);
      ctx.globalAlpha = alpha * 0.7;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = isRetro ? 4 : 3 * alpha + 0.8;
      if (isRetro) {
        const r = Math.round(sw.r / 2) * 2;
        ctx.strokeRect(Math.round(sw.x - r), Math.round(sw.y - r), r * 2, r * 2);
      } else {
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawPixelizedCraft(ctx, drawFn) {
    // Renders any non-Dragon vehicle onto a tiny 52x52 sprite buffer and blits back nearest-neighbor
    // so every Fleet aircraft transforms into crisp chunky 8-bit pixel art when 8-Bit Retro Theme is ON!
    if (typeof document === 'undefined') {
      drawFn(ctx);
      return;
    }
    if (!this._retroSpriteCanvas) {
      const cv = document.createElement('canvas');
      cv.width = 52;
      cv.height = 52;
      this._retroSpriteCanvas = cv;
    }
    const sc = this._retroSpriteCanvas;
    const sctx = sc.getContext('2d');
    sctx.clearRect(0, 0, 52, 52);
    sctx.save();
    sctx.translate(26, 26);
    sctx.scale(52 / 112, 52 / 112);
    drawFn(sctx);
    sctx.restore();

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sc, -56, -56, 112, 112);
    ctx.restore();
  }

  drawDragonCraft(ctx, mode, time, isXmas = false) {
    // Authentic Hand-Crafted 8-Bit Pixel Flying Dinosaur / Dragon! (Facing UPWARD -y)
    const flapFrame = Math.floor(time * 9.5) % 4; // 0: up, 1: mid, 2: down, 3: mid
    const wingState = flapFrame === 0 ? 0 : flapFrame === 2 ? 2 : 1;
    const tailWag = Math.floor(time * 6.5) % 2;
    const fireTick = Math.floor(time * 16) % 2;

    // Mode-reactive 8-bit NES palettes
    let body = '#22c55e', hi = '#4ade80', dark = '#15803d', wing = '#fb923c', wingDk = '#ea580c', horn = '#fde047';
    if (mode === 'powerpack') {
      const cycle = Math.floor(time * 12) % 3;
      body = cycle === 0 ? '#22d3ee' : cycle === 1 ? '#4ade80' : '#facc15';
      hi = '#ffffff';
      dark = '#0284c7';
      wing = '#a855f7';
      wingDk = '#7e22ce';
      horn = '#fef08a';
    } else if (mode === 'magnet') {
      body = '#facc15'; hi = '#fef9c3'; dark = '#ca8a04'; wing = '#fb923c'; wingDk = '#c2410c'; horn = '#ffffff';
    } else if (mode === 'jet') {
      body = '#ef4444'; hi = '#fca5a5'; dark = '#991b1b'; wing = '#facc15'; wingDk = '#ea580c'; horn = '#fef9c3';
    }

    const pal = {
      O: '#0d253f',
      G: body,
      L: hi,
      D: dark,
      W: wing,
      V: wingDk,
      H: horn,
      E: '#ffffff',
      K: '#090d1f',
      R: '#ef4444',
      F: '#facc15',
      S: '#cbd5e1',
      B: '#38bdf8',
    };

    // 26x26 top-down pixel dragon sprite (3 wing flap postures!)
    const wingRows =
      wingState === 0
        ? [
            '....OOO..OOGGGGOO..OOO....',
            '...OHWWOOOGGGGGGOOOWWHO...',
            '..OOWWWWWOGGSHGGOOWWWWOO..',
            '.OOGWWWWWWGGSHGGWWWWWWGOO.',
            '.OOGDWWVVWGGSHGGWVVWWDGOO.',
            '..OODDVVVVOGGHGGOVVVVDDO..',
            '...OODVVVVOGGDGGOVVVVDO...',
            '....OOODVVOGGGGGOVVDOOO...',
            '.......OO.OGGGGG.OO.......',
          ]
        : wingState === 2
        ? [
            '.........OOGGGGOO.........',
            '........OOGGGGGGOO........',
            '....OOOOOGGGSHGGGGOOOO....',
            '..OOGGGGOGGGSHGGGOGGGGOO..',
            '.OHGWWWWGGGGSHGGGGWWWWGHO.',
            'OOWWWWWWWGGGSHGGGWWWWWWWOO',
            'OOVVVWWWWOGGGHGGOWWWWVVVOO',
            '.OODVVVVVOGGGDGGOVVVVVDDO.',
            '..OOODDDV.OGGGGG.VDDDOOO..',
          ]
        : [
            '.........OOGGGGOO.........',
            '...OOOO.OOGGGGGGOO.OOOO...',
            '.OOHWWWOOGGGSHGGGOOWWWHOO.',
            'OOGWWWWWWGGGSHGGGWWWWWWGOO',
            'OOGDWWWWWWGGSHGGWWWWWWGDGO',
            '.OODVVVVVWGGGHGGWVVVVVDDO.',
            '..OODVVVVOGGGDGGOVVVVDDO..',
            '....OOODD.OGGGGG.DDOOO....',
            '..........OGGGGG..........',
          ];

    const headRows = [
      '...........OOOO...........',
      '..........OLGGLO..........',
      '.........ORLGGRO..........',
      '.........OGGGGGGO.........',
      '........OEKOLLOKEO........',
      '........OEEGGGEEO.........',
      '.......OHOGGGGGGOHO.......',
      '........OODGGGGDOO........',
    ];

    const tailRows =
      tailWag === 0
        ? [
            '..........OGGHGO..........',
            '...........OGGO...........',
            '...........OGHO...........',
            '............OGGO..........',
            '............OGHO..........',
            '.............OGFO.........',
            '.............OOO..........',
          ]
        : [
            '..........OGGHGO..........',
            '...........OGGO...........',
            '..........OHGO............',
            '.........OGGO.............',
            '.........OHGO.............',
            '........OFGO..............',
            '.........OOO..............',
          ];

    const rows = [...headRows, ...wingRows, ...tailRows];
    const p = 3.45;
    const ox = -13 * p;
    const oy = -12 * p;

    // Flickering 8-bit pixel nostril fire puffs in front of snout!
    ctx.save();
    if (mode === 'jet' || fireTick === 0) {
      const fl = mode === 'jet' ? 5 : 2;
      for (const fx of [-2.2 * p, 1.4 * p]) {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(fx, oy - fl * p, p * 1.1, fl * p);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(fx + 0.2 * p, oy - (fl - 1) * p, p * 0.7, Math.max(p, (fl - 1) * p));
      }
    }

    for (let r = 0; r < rows.length; r++) {
      const line = rows[r];
      for (let c = 0; c < line.length; c++) {
        const ch = line[c];
        if (ch === '.') continue;
        ctx.fillStyle = pal[ch] || body;
        ctx.fillRect(ox + c * p, oy + r * p, p + 0.35, p + 0.35);
      }
    }

    // Tiny cute 8-bit SwishFish pilot goggles peeking on dragon's back!
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-1.5 * p, -1.2 * p, 1.2 * p, 1.0 * p);
    ctx.fillRect(0.3 * p, -1.2 * p, 1.2 * p, 1.0 * p);

    // Tiny festive pixel Santa hat if flying the Pixel Dragon in Christmas Theme!
    if (isXmas) {
      ctx.fillStyle = '#0d253f';
      ctx.fillRect(-3 * p, oy + 5 * p, 6 * p, 2 * p);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-2.5 * p, oy + 5.2 * p, 5 * p, 1.4 * p);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-2 * p, oy + 6.6 * p, 4 * p, 2.2 * p);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-0.8 * p, oy + 8.6 * p, 1.6 * p, 1.5 * p);
    }
    ctx.restore();
  }

  drawPlayer(ctx, state) {
    const p = state.player;
    const charId = state.characterId;
    const altitude = p.altitude || 0;
    const visualScale = p.scale || 1;
    const earthAlpha = 1 - Math.max(0, Math.min(1, state.spaceFactor || 0));
    const isRetro = Boolean(state.isRetro);

    // 1. Dynamic Ocean Shadow (separates & softens during jump; fades cleanly away in zero-G Outer Space!)
    if (earthAlpha > 0.05) {
      ctx.save();
      const shadowOffX = 12 + altitude * 30;
      const shadowOffY = 16 + altitude * 36;
      const shadowScale = visualScale * (0.92 - altitude * 0.24);
      ctx.translate(p.x + shadowOffX, p.y + shadowOffY);
      ctx.scale(shadowScale, shadowScale);
      ctx.fillStyle = `rgba(2, 44, 72, ${((0.28 - altitude * 0.12) * earthAlpha).toFixed(3)})`;
      if (isRetro) {
        ctx.fillRect(-30, -18, 60, 36);
      } else {
        ctx.beginPath();
        ctx.ellipse(0, 0, 34, 24, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.save();
    ctx.translate(isRetro ? Math.round(p.x) : p.x, isRetro ? Math.round(p.y) : p.y);
    ctx.rotate(isRetro ? Math.round((p.tiltAngle || 0) * 8) / 8 : p.tiltAngle || 0);
    ctx.scale(visualScale, visualScale);

    const isXmas = Boolean(state.isChristmas);
    const isSleigh = charId === 'Sleigh';
    const isDragon = charId === 'Dragon';

    // 2. Active Power Auras (Magnet / Power Pack / Jet)
    if (state.magnetActive) {
      const pulse = 1 + Math.sin(state.time * 12) * 0.08;
      ctx.save();
      if (isRetro) {
        const s = Math.round(52 * pulse);
        ctx.strokeStyle = '#0d253f';
        ctx.lineWidth = 6;
        ctx.strokeRect(-s, -s, s * 2, s * 2);
        ctx.strokeStyle = Math.floor(state.time * 10) % 2 ? '#fde047' : '#facc15';
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 6]);
        ctx.strokeRect(-s, -s, s * 2, s * 2);
        ctx.setLineDash([]);
      } else if (isXmas) {
        // Christmas Magnet Aura: Blazing Golden Ring + Orbiting Twinkling Christmas Lights!
        const cy = isSleigh ? -5 : 0;
        const ringR = 57;
        ctx.translate(0, cy);
        ctx.scale(pulse, pulse);
        const mg = ctx.createRadialGradient(0, 0, 14, 0, 0, ringR + 18);
        mg.addColorStop(0, 'rgba(254, 240, 138, 0.70)');
        mg.addColorStop(0.62, 'rgba(250, 204, 21, 0.36)');
        mg.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = mg;
        ctx.beginPath(); ctx.arc(0, 0, ringR + 18, 0, Math.PI * 2); ctx.fill();

        // Crisp glowing comic gold ring
        ctx.strokeStyle = '#0d253f';
        ctx.lineWidth = 6.2;
        ctx.beginPath(); ctx.arc(0, 0, ringR, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 3.8;
        ctx.beginPath(); ctx.arc(0, 0, ringR, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#fefce8';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([10, 8]);
        ctx.beginPath(); ctx.arc(0, 0, ringR, state.time * 4.2, state.time * 4.2 + Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);

        this._drawOrbitingChristmasLights(ctx, ringR, state.time, 10, true);
      } else {
        ctx.scale(pulse, pulse);
        const mg = ctx.createRadialGradient(0, 0, 12, 0, 0, 64);
        mg.addColorStop(0, 'rgba(250, 204, 21, 0.42)');
        mg.addColorStop(0.7, 'rgba(234, 179, 8, 0.22)');
        mg.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = mg;
        ctx.beginPath(); ctx.arc(0, 0, 64, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.arc(0, 0, 50, state.time * 4.5, state.time * 4.5 + Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    } else if (state.powerPackActive) {
      const pulse = 1 + Math.sin(state.time * 11) * 0.065;
      ctx.save();
      if (isRetro) {
        const s = Math.round(52 * pulse);
        ctx.fillStyle = 'rgba(34, 197, 94, 0.24)';
        ctx.fillRect(-s, -s, s * 2, s * 2);
        ctx.strokeStyle = '#0d253f';
        ctx.lineWidth = 6;
        ctx.strokeRect(-s, -s, s * 2, s * 2);
        ctx.strokeStyle = Math.floor(state.time * 12) % 2 ? '#4ade80' : '#fde047';
        ctx.lineWidth = 3.5;
        ctx.strokeRect(-s, -s, s * 2, s * 2);
      } else if (isXmas) {
        // Christmas Power Pack Aura: Ultra-Bright Neon Emerald Shield Ring + Orbiting Twinkling Christmas Lights!
        const cy = isSleigh ? -5 : 0;
        const ringR = 57;
        ctx.translate(0, cy);
        ctx.scale(pulse, pulse);

        // Bright luminous emerald glow fill so powered-up craft pops unmistakably against snowy blue water!
        const pg = ctx.createRadialGradient(0, 0, 12, 0, 0, ringR + 20);
        pg.addColorStop(0, 'rgba(134, 239, 172, 0.72)');
        pg.addColorStop(0.52, 'rgba(34, 197, 94, 0.46)');
        pg.addColorStop(0.84, 'rgba(74, 222, 128, 0.24)');
        pg.addColorStop(1, 'rgba(34, 197, 94, 0)');
        ctx.fillStyle = pg;
        ctx.beginPath(); ctx.arc(0, 0, ringR + 20, 0, Math.PI * 2); ctx.fill();

        // Subtle inner bright lime energy halo
        ctx.strokeStyle = 'rgba(220, 252, 231, 0.55)';
        ctx.lineWidth = 2.0;
        ctx.setLineDash([7, 7]);
        ctx.beginPath(); ctx.arc(0, 0, ringR - 8, -state.time * 3.2, -state.time * 3.2 + Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);

        // Bold comic-outlined bright neon-green wreath ring!
        ctx.strokeStyle = '#0d253f';
        ctx.lineWidth = 7.0;
        ctx.beginPath(); ctx.arc(0, 0, ringR, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#22c55e';
        ctx.lineWidth = 4.6;
        ctx.beginPath(); ctx.arc(0, 0, ringR, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#bbf7d0';
        ctx.lineWidth = 2.0;
        ctx.beginPath(); ctx.arc(0, 0, ringR, 0, Math.PI * 2); ctx.stroke();

        // 10 Twinkling Multicolor Comic Christmas Light Bulbs orbiting the glowing green ring!
        this._drawOrbitingChristmasLights(ctx, ringR, state.time, 10, false);
      } else {
        ctx.scale(pulse, pulse);
        const pg = ctx.createRadialGradient(0, 0, 10, 0, 0, 60);
        pg.addColorStop(0, 'rgba(34, 197, 94, 0.44)');
        pg.addColorStop(0.7, 'rgba(22, 163, 74, 0.2)');
        pg.addColorStop(1, 'rgba(34, 197, 94, 0)');
        ctx.fillStyle = pg;
        ctx.beginPath(); ctx.arc(0, 0, 60, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(134, 239, 172, 0.9)';
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(0, 0, 48, 0, Math.PI * 2); ctx.stroke();
        // Orbiting emerald energy motes
        for (let i = 0; i < 4; i++) {
          const a = state.time * 5 + (i / 4) * Math.PI * 2;
          ctx.fillStyle = '#dcfce7';
          ctx.beginPath();
          ctx.arc(Math.cos(a) * 48, Math.sin(a) * 48, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Jet Jump Twin Mach-Diamond Afterburners
    if (state.jetActive) {
      const fl = 20 + Math.sin(state.time * 52) * 10;
      for (const fx of [-11, 11]) {
        if (isRetro) {
          ctx.fillStyle = '#f97316';
          ctx.fillRect(fx - 6, 32, 12, fl + 10);
          ctx.fillStyle = '#fde047';
          ctx.fillRect(fx - 3, 32, 6, fl);
        } else {
          const fg = ctx.createLinearGradient(fx, 32, fx, 36 + fl + 18);
          fg.addColorStop(0, '#ffffff');
          fg.addColorStop(0.28, '#38bdf8');
          fg.addColorStop(0.6, '#f97316');
          fg.addColorStop(1, 'rgba(239, 68, 68, 0)');
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.moveTo(fx - 7, 32);
          ctx.lineTo(fx, 36 + fl + 18);
          ctx.lineTo(fx + 7, 32);
          ctx.closePath();
          ctx.fill();
        }
      }
      if (!isRetro) {
        // Translucent Mach cone over nose
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-42, -8);
        ctx.quadraticCurveTo(0, -56, 42, -8);
        ctx.stroke();
      }
    }

    const mode = state.magnetActive
      ? 'magnet'
      : state.powerPackActive
      ? 'powerpack'
      : state.jetActive
      ? 'jet'
      : 'normal';

    if (isDragon) {
      this.drawDragonCraft(ctx, mode, state.time, isXmas);
    } else if (isRetro) {
      // Crisp 8-Bit pixelated version of any Fleet vehicle when 8-Bit Retro Theme is ON!
      this._drawPixelizedCraft(ctx, (c2) => {
        if (isSleigh) this.drawSleighCraft(c2, mode, state.time);
        else if (charId === 'Balloon') this.drawBalloonCraft(c2, mode, state.time, false);
        else if (charId === 'Unidentified') this.drawUfoCraft(c2, mode, state.time, false);
        else this.drawBiplaneCraft(c2, charId === 'Pinkie', mode, state.time, false);
      });
    } else {
      if (isSleigh) this.drawSleighCraft(ctx, mode, state.time);
      else if (charId === 'Balloon') this.drawBalloonCraft(ctx, mode, state.time, isXmas);
      else if (charId === 'Unidentified') this.drawUfoCraft(ctx, mode, state.time, isXmas);
      else this.drawBiplaneCraft(ctx, charId === 'Pinkie', mode, state.time, isXmas);
    }

    // Cute Glass Fishbowl Space Helmet over SwishFish's head while flying in Outer Space!
    const sf = state.spaceFactor || 0;
    if (sf > 0.35 && charId !== 'Unidentified' && !isDragon) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (sf - 0.35) / 0.45);
      const hy = isSleigh ? 11 : charId === 'Balloon' ? 22 : 3;
      const hr = charId === 'Balloon' ? 11.5 : 13.5;
      if (isRetro) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.30)';
        ctx.fillRect(-hr, hy - hr, hr * 2, hr * 2);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(-hr, hy - hr, hr * 2, hr * 2);
      } else {
        const hg = ctx.createRadialGradient(-3.5, hy - 4, 1.5, 0, hy, hr);
        hg.addColorStop(0, 'rgba(224, 242, 254, 0.34)');
        hg.addColorStop(0.7, 'rgba(125, 211, 252, 0.12)');
        hg.addColorStop(1, 'rgba(56, 189, 248, 0.46)');
        ctx.fillStyle = hg;
        ctx.strokeStyle = '#0d253f';
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(0, hy, hr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.88)';
        ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.arc(0, hy, hr - 1.5, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.90)';
        ctx.lineWidth = 2.0;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, hy, hr - 3.4, Math.PI * 1.12, Math.PI * 1.48); ctx.stroke();
      }
      ctx.restore();
    }

    // Shield Translucent Shimmering Dome with rotating light glint
    if (state.shieldActive) {
      const sg = ctx.createRadialGradient(-12, -16, 6, 0, 0, 49);
      sg.addColorStop(0, 'rgba(224, 242, 254, 0.44)');
      sg.addColorStop(0.75, 'rgba(56, 189, 248, 0.16)');
      sg.addColorStop(1, 'rgba(14, 165, 233, 0.5)');
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.arc(0, 0, 49, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.95)';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      // Rotating specular arc glint
      const sa = state.time * 2.2;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 43, sa, sa + 0.9);
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawOrbitingChristmasLights(ctx, ringR, time, count = 10, isGold = false) {
    const palette = isGold
      ? [
          { fill: '#fde047', glow: 'rgba(253, 224, 71, 0.92)' },
          { fill: '#ef4444', glow: 'rgba(239, 68, 68, 0.85)' },
          { fill: '#ffffff', glow: 'rgba(255, 255, 255, 0.92)' },
          { fill: '#4ade80', glow: 'rgba(74, 222, 128, 0.88)' },
          { fill: '#38bdf8', glow: 'rgba(56, 189, 248, 0.85)' },
        ]
      : [
          { fill: '#ff4d4d', glow: 'rgba(255, 77, 77, 0.92)' },
          { fill: '#fde047', glow: 'rgba(253, 224, 71, 0.92)' },
          { fill: '#38bdf8', glow: 'rgba(56, 189, 248, 0.90)' },
          { fill: '#f472b6', glow: 'rgba(244, 114, 182, 0.88)' },
          { fill: '#4ade80', glow: 'rgba(74, 222, 128, 0.95)' },
        ];
    const baseAngle = time * 1.9;
    for (let i = 0; i < count; i++) {
      const a = baseAngle + (i / count) * Math.PI * 2;
      const bx = Math.cos(a) * ringR;
      const by = Math.sin(a) * ringR;
      const p = palette[i % palette.length];
      const twinkle = 0.62 + 0.38 * Math.sin(time * 9.5 + i * 1.35);

      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(a + Math.PI * 0.5);

      // Luminous radial bulb glow
      const haloR = 12 * twinkle;
      const bg = ctx.createRadialGradient(0, -3.2, 1, 0, -3.2, haloR);
      bg.addColorStop(0, p.glow);
      bg.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.arc(0, -3.2, haloR, 0, Math.PI * 2); ctx.fill();

      // Dark comic bulb socket anchored on the ring wire
      ctx.fillStyle = '#0d253f';
      ctx.fillRect(-2.5, -1.6, 5.0, 3.2);

      // Plump comic-outlined teardrop Christmas bulb pointing outward
      ctx.fillStyle = p.fill;
      ctx.strokeStyle = '#0d253f';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.ellipse(0, -5.2, 3.7, 5.0, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Crisp white specular highlight dot
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.65 + twinkle * 0.35).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(-1.1, -6.5, 1.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawSleighCraft(ctx, mode, time) {
    // Festive Power-Mode Sleigh Paint Overrides (Classic Candy Red / Bright Neon Emerald PowerPack / Gold Magnet / Ice-Gold Jet)
    let hi = '#ff8577';
    let main = '#dc2626';
    let shade = '#991b1b';
    let trim = '#facc15';
    if (mode === 'powerpack') {
      hi = '#bbf7d0'; main = '#22c55e'; shade = '#15803d'; trim = '#fef08a';
    } else if (mode === 'magnet') {
      hi = '#fef9c3'; main = '#f59e0b'; shade = '#b45309'; trim = '#ffffff';
    } else if (mode === 'jet') {
      hi = '#bae6fd'; main = '#0ea5e9'; shade = '#0369a1'; trim = '#fef08a';
    }

    const strokeDark = '#0d253f';

    // 1. TWO ANIMATED GALLOPING REINDEER IN FRONT (Rudolph on right-front, Dasher on left-front!)
    const drawReindeer = (rx, baseY, phaseOffset, isRudolph) => {
      const gallop = Math.sin(time * 15 + phaseOffset);
      const gallop2 = Math.cos(time * 15 + phaseOffset);
      const yBob = gallop * 2.3;
      const bodyPitch = gallop2 * 0.045;

      ctx.save();
      ctx.translate(rx, baseY + yBob);
      ctx.rotate(bodyPitch);

      // Animated kicking hooves / legs extending cleanly from shoulders & haunches
      const fLeg = gallop * 4.5;
      const bLeg = -gallop * 4.5;
      ctx.lineCap = 'round';
      for (const [lx, ly, dy] of [
        [-4.5, -5, -4 + fLeg],
        [ 4.5, -5, -4 - fLeg * 0.6],
        [-4.5,  8,  5 + bLeg],
        [ 4.5,  8,  5 - bLeg * 0.6],
      ]) {
        ctx.strokeStyle = strokeDark;
        ctx.lineWidth = 4.6;
        ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx, ly + dy); ctx.stroke();
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        // Little black hoof tip
        ctx.fillStyle = '#0f172a';
        ctx.beginPath(); ctx.arc(lx, ly + dy, 1.8, 0, Math.PI * 2); ctx.fill();
      }

      // Fluffy wagging cream tail
      const tailWag = Math.sin(time * 18 + phaseOffset) * 2.0;
      ctx.fillStyle = '#fef3c7';
      ctx.strokeStyle = strokeDark;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(tailWag * 0.4, 12.2, 2.8, 3.6, tailWag * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Reindeer torso (warm chestnut-brown cel-shaded oval with dark-navy comic outline)
      ctx.fillStyle = strokeDark;
      ctx.beginPath(); ctx.ellipse(0, 1.5, 7.6, 12.2, 0, 0, Math.PI * 2); ctx.fill();
      const rg = ctx.createLinearGradient(-6, -10, 6, 12);
      rg.addColorStop(0, '#d97706');
      rg.addColorStop(0.55, '#b45309');
      rg.addColorStop(1, '#78350f');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.ellipse(0, 1.5, 5.8, 10.4, 0, 0, Math.PI * 2); ctx.fill();
      // Cream back highlight stripe
      ctx.fillStyle = 'rgba(254, 243, 199, 0.48)';
      ctx.beginPath(); ctx.ellipse(-1.2, 0.5, 2.4, 6.2, 0, 0, Math.PI * 2); ctx.fill();

      // Festive Red & Gold Jingle Collar!
      ctx.strokeStyle = strokeDark;
      ctx.lineWidth = 4.4;
      ctx.beginPath(); ctx.moveTo(-5.2, -5.5); ctx.quadraticCurveTo(0, -3.2, 5.2, -5.5); ctx.stroke();
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(0, -4.2, 1.7, 0, Math.PI * 2); ctx.fill();

      // Reindeer head & expressive ears
      ctx.fillStyle = strokeDark;
      ctx.beginPath(); ctx.ellipse(-5.8, -9.5, 3.8, 2.1, -0.45, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse( 5.8, -9.5, 3.8, 2.1,  0.45, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#b45309';
      ctx.beginPath(); ctx.ellipse(-5.6, -9.5, 2.4, 1.1, -0.45, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse( 5.6, -9.5, 2.4, 1.1,  0.45, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = strokeDark;
      ctx.beginPath(); ctx.ellipse(0, -11.5, 5.6, 6.8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c26d18';
      ctx.beginPath(); ctx.ellipse(0, -11.5, 4.1, 5.3, 0, 0, Math.PI * 2); ctx.fill();

      // Bouncy branching comic Antlers!
      const antSway = Math.sin(time * 15 + phaseOffset) * 0.08;
      for (const s of [-1, 1]) {
        ctx.save();
        ctx.translate(s * 3.2, -9.2);
        ctx.scale(s, 1);
        ctx.rotate(antSway);
        const traceAnt = () => {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(5.5, -2.5, 9.2, -7.2);
          ctx.moveTo(4.2, -2.6);
          ctx.lineTo(8.8, -1.8);
          ctx.moveTo(6.2, -4.6);
          ctx.lineTo(5.4, -8.5);
        };
        ctx.strokeStyle = strokeDark;
        ctx.lineWidth = 3.8;
        ctx.lineCap = 'round';
        traceAnt(); ctx.stroke();
        ctx.strokeStyle = mode === 'powerpack' ? '#86efac' : mode === 'magnet' ? '#fef08a' : '#fde68a';
        ctx.lineWidth = mode === 'powerpack' || mode === 'magnet' ? 2.1 : 1.7;
        traceAnt(); ctx.stroke();
        ctx.restore();
      }

      // Snout nose — GLOWING SHINY RED RUDOLPH NOSE on lead reindeer!
      if (isRudolph) {
        const glowR = 9.5 + Math.sin(time * 10) * 2.2;
        const ng = ctx.createRadialGradient(0, -17.5, 1, 0, -17.5, glowR);
        ng.addColorStop(0, 'rgba(239, 68, 68, 0.88)');
        ng.addColorStop(0.55, 'rgba(248, 113, 113, 0.38)');
        ng.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = ng;
        ctx.beginPath(); ctx.arc(0, -17.5, glowR, 0, Math.PI * 2); ctx.fill();

        ctx.fillStyle = '#ef4444';
        ctx.strokeStyle = strokeDark;
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(0, -17.2, 3.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(-0.9, -18.0, 1.0, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#1e293b';
        ctx.beginPath(); ctx.arc(0, -16.8, 2.2, 0, Math.PI * 2); ctx.fill();
      }

      ctx.restore();
    };

    // 2. TAUT ANIMATED GOLDEN LEATHER REINS connecting Reindeer back to SwishFish!
    const rWaveL = Math.sin(time * 15) * 2.3;
    const rWaveR = Math.sin(time * 15 + Math.PI) * 2.3;
    ctx.save();
    ctx.lineCap = 'round';
    const traceReins = () => {
      ctx.beginPath();
      ctx.moveTo(-13.5, -24 + rWaveL);
      ctx.quadraticCurveTo(-12, -8, -7, 8);
      ctx.moveTo( 13.5, -24 + rWaveR);
      ctx.quadraticCurveTo( 12, -8,  7, 8);
      // Cross-harness bar between reindeer
      ctx.moveTo(-11, -24 + rWaveL);
      ctx.lineTo( 11, -24 + rWaveR);
    };
    ctx.strokeStyle = strokeDark;
    ctx.lineWidth = 3.4;
    traceReins(); ctx.stroke();
    ctx.strokeStyle = mode === 'powerpack' ? '#86efac' : '#fde047';
    ctx.lineWidth = 1.6;
    traceReins(); ctx.stroke();
    ctx.restore();

    // Draw Dasher (left) and Rudolph (right, slightly ahead!)
    drawReindeer(-13.5, -27, 0, false);
    drawReindeer( 13.5, -30, Math.PI, true);

    // 3. GLEAMING CURVED GOLDEN SLEIGH RUNNERS (glowing neon emerald-gold during Power Pack!)
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const traceRunner = () => {
        ctx.beginPath();
        ctx.moveTo(18.5, 35);
        ctx.lineTo(18.5, -4);
        ctx.quadraticCurveTo(18.5, -13, 12.5, -12.5);
        // Cross struts tying runner into sleigh hull
        ctx.moveTo(18.5, 24); ctx.lineTo(13, 24);
        ctx.moveTo(18.5,  6); ctx.lineTo(13,  6);
      };
      ctx.strokeStyle = strokeDark;
      ctx.lineWidth = 6.2;
      traceRunner(); ctx.stroke();
      ctx.strokeStyle = mode === 'powerpack' ? '#22c55e' : '#f59e0b';
      ctx.lineWidth = 3.4;
      traceRunner(); ctx.stroke();
      ctx.strokeStyle = mode === 'powerpack' ? '#dcfce7' : '#fef9c3';
      ctx.lineWidth = 1.4;
      traceRunner(); ctx.stroke();
      ctx.restore();
    }

    // 4. CLASSIC COMIC-BOOK CRIMSON & GOLD SANTA SLEIGH BODY!
    // Outer thick dark-navy comic contour
    ctx.fillStyle = strokeDark;
    ctx.beginPath();
    ctx.roundRect(-16.5, -6.5, 33, 41.5, [13, 13, 11, 11]);
    ctx.fill();

    // Cel-shaded candy-red wooden hull
    const hullG = ctx.createLinearGradient(-15, -4, 15, 32);
    hullG.addColorStop(0, hi);
    hullG.addColorStop(0.5, main);
    hullG.addColorStop(1, shade);
    ctx.fillStyle = hullG;
    ctx.beginPath();
    ctx.roundRect(-13.8, -3.8, 27.6, 36.2, [10.5, 10.5, 8.5, 8.5]);
    ctx.fill();

    // Glossy golden side trim rails & scrolled nose accent
    ctx.strokeStyle = trim;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-12.2, -2.2, 24.4, 33, [9, 9, 7, 7]);
    ctx.stroke();

    // Cozy dark velvet interior cabin recess
    ctx.fillStyle = '#1e1b4b';
    ctx.strokeStyle = strokeDark;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-10.2, 2.5, 20.4, 26, 6);
    ctx.fill();
    ctx.stroke();

    // Plush white snowy-fur dashboard trim along the front prow
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = strokeDark;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-12.2, -3.2, 24.4, 6.2, 3.1);
    ctx.fill();
    ctx.stroke();

    // 5. OVERFLOWING TOY SACK & WRAPPED COMIC PRESENTS in the back of the sleigh!
    // Brown burlap gift sack
    ctx.fillStyle = '#92400e';
    ctx.strokeStyle = strokeDark;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.ellipse(0, 24.5, 11.2, 7.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 3 Tiny Colorful Wrapped Presents peeking out of Santa's sack!
    const gifts = [
      { x: -6.2, y: 21.5, w: 7.4, h: 6.4, col: '#22c55e', rib: '#fde047', rot: -0.18 },
      { x:  5.8, y: 21.8, w: 7.2, h: 6.4, col: '#38bdf8', rib: '#ef4444', rot:  0.22 },
      { x:  0.0, y: 25.0, w: 7.6, h: 6.2, col: '#fde047', rib: '#ef4444', rot:  0.04 },
    ];
    for (const g of gifts) {
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.rotate(g.rot);
      ctx.fillStyle = g.col;
      ctx.strokeStyle = strokeDark;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-g.w / 2, -g.h / 2, g.w, g.h, 1.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = g.rib;
      ctx.fillRect(-1.0, -g.h / 2 + 0.6, 2.0, g.h - 1.2);
      ctx.fillRect(-g.w / 2 + 0.6, -1.0, g.w - 1.2, 2.0);
      ctx.restore();
    }

    // 6. SWISHFISH PILOT IN SLEIGH WEARING A JAUNTY RED & WHITE SANTA HAT + FLUTTERING SCARF!
    // Fluttering white scarf ribbon trailing playfully behind
    const scarfW1 = Math.sin(time * 16) * 3.2;
    const scarfW2 = Math.cos(time * 14) * 3.8;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = strokeDark;
    ctx.lineWidth = 5.4;
    ctx.beginPath();
    ctx.moveTo(4, 14);
    ctx.quadraticCurveTo(9 + scarfW1, 21, 5 + scarfW2, 28);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.0;
    ctx.stroke();
    ctx.restore();

    // SwishFish cartoon head (faithful silver-blue rounded comic fish head peeking up!)
    ctx.fillStyle = '#94a3b8';
    ctx.strokeStyle = strokeDark;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.ellipse(0, 11.2, 7.2, 8.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Cute aviator goggles resting just under the Santa hat brim
    ctx.fillStyle = '#bae6fd';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(-3.2, 8.0, 2.5, 1.9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse( 3.2, 8.0, 2.5, 1.9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Jaunty Red Comic Santa Hat perched on SwishFish's head with swinging pom-pom!
    const pomSwing = Math.sin(time * 11) * 2.8;
    ctx.fillStyle = '#ef4444';
    ctx.strokeStyle = strokeDark;
    ctx.lineWidth = 1.9;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-7.2, 11.5);
    ctx.quadraticCurveTo(0, 6.5, 7.2, 11.5);
    ctx.quadraticCurveTo(6.0, 18.5, -2.5 + pomSwing, 20.5);
    ctx.quadraticCurveTo(-7.5, 17.5, -7.2, 11.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Fluffy white Santa hat fur brim
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(-8.2, 9.2, 16.4, 4.2, 2.1);
    ctx.fill();
    ctx.stroke();

    // Swinging fluffy white Santa hat pom-pom!
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-2.5 + pomSwing, 20.8, 2.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Subtle magical golden stardust glint off the sleigh runners
    const gl = Math.sin(time * 8);
    if (gl > 0.1) {
      this._drawSparkleTwinkle(ctx, -18.5, 34, 4.4 * gl, '#fef08a');
    }
    if (-gl > 0.1) {
      this._drawSparkleTwinkle(ctx, 18.5, 34, 4.4 * (-gl), '#ffffff');
    }
  }

  // --- Comic-Book Holiday Vehicle Accents (shown on non-Sleigh Fleet craft when Christmas Theme is ON) ---
  _drawMiniSantaHat(ctx, x, y, scale = 1, rot = 0, sway = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(scale, scale);

    // Drooping crimson comic Santa hat cone
    const hatG = ctx.createLinearGradient(-10, -16, 12, 2);
    hatG.addColorStop(0, '#ff6b6b');
    hatG.addColorStop(0.45, '#dc2626');
    hatG.addColorStop(1, '#991b1b');
    ctx.fillStyle = hatG;
    ctx.strokeStyle = '#0d253f';
    ctx.lineWidth = 2.1;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-10.5, 0);
    ctx.quadraticCurveTo(-7.5, -14.5, 3.5 + sway * 0.35, -14.8);
    ctx.quadraticCurveTo(11.2 + sway * 0.7, -14.5, 13.8 + sway, -5.8);
    ctx.quadraticCurveTo(9.0 + sway * 0.45, -7.8, 5.2, -3.5);
    ctx.quadraticCurveTo(8.5, -1.5, 10.5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crisp comic specular gleam along upper hat fold
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.46)';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6.2, -5.2);
    ctx.quadraticCurveTo(-2.4, -12.0, 4.2 + sway * 0.3, -12.0);
    ctx.stroke();

    // Fluffy scalloped white fur trim band
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0d253f';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.roundRect(-12.2, -2.4, 24.4, 6.2, 3.1);
    ctx.fill();
    ctx.stroke();
    // Subtle cool-ice cel shade along underside of fur brim
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.roundRect(-10.6, 0.9, 21.2, 2.0, 1.0);
    ctx.fill();

    // Bouncy white pom-pom at drooping tip
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0d253f';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.arc(14.4 + sway, -4.6, 3.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  _drawMiniHollySprig(ctx, x, y, scale = 1, rot = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(scale, scale);

    // Twin jagged comic evergreen holly leaves
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.fillStyle = '#16a34a';
      ctx.strokeStyle = '#0d253f';
      ctx.lineWidth = 1.6;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(4.5, -5.4, 10.2, -2.6);
      ctx.quadraticCurveTo(7.4, 0.2, 9.6, 3.0);
      ctx.quadraticCurveTo(4.2, 4.4, 0, 1.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Bright leaf center vein
      ctx.strokeStyle = '#86efac';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(1.8, 0.3);
      ctx.lineTo(7.6, -0.5);
      ctx.stroke();
      ctx.restore();
    }

    // Trio of glossy crimson holly berries
    for (const [bx, by] of [[-2.3, 1.2], [2.3, 1.2], [0, -1.6]]) {
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#0d253f';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(bx, by, 2.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fecaca';
      ctx.beginPath();
      ctx.arc(bx - 0.65, by - 0.65, 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawMiniXmasWreath(ctx, x, y, r = 5.6) {
    ctx.save();
    ctx.translate(x, y);
    // Bold evergreen comic wreath ring
    ctx.strokeStyle = '#0d253f';
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#16a34a';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([2.8, 2.8]);
    ctx.beginPath();
    ctx.arc(0, 0, r - 0.3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 3 tiny golden/red ornaments
    const orns = [
      [-r * 0.88, -r * 0.45, '#fde047'],
      [r * 0.88, -r * 0.45, '#fde047'],
      [0, -r, '#ef4444'],
    ];
    for (const [ox, oy, oc] of orns) {
      ctx.fillStyle = oc;
      ctx.strokeStyle = '#0d253f';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(ox, oy, 1.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Bright red comic bow at bottom of wreath
    ctx.fillStyle = '#ef4444';
    ctx.strokeStyle = '#0d253f';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(0, r);
    ctx.lineTo(-4.8, r - 2.3);
    ctx.lineTo(-4.2, r + 2.4);
    ctx.closePath();
    ctx.moveTo(0, r);
    ctx.lineTo(4.8, r - 2.3);
    ctx.lineTo(4.2, r + 2.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, r, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  drawBiplaneCraft(ctx, isPink, mode, time, isXmas = false) {
    // Vibrant, clean cartoon cel-shaded palette (no muddy gradients!)
    let hi = isPink ? '#fbcfe8' : '#ff6b5b';
    let main = isPink ? '#f472b6' : '#ff3b30';
    let shade = isPink ? '#db2777' : '#d6221c';
    let deep = isPink ? '#9d174d' : '#991b1b';
    let stripe = isPink ? '#fff1f2' : '#fef08a';
    if (mode === 'powerpack') {
      hi = '#86efac'; main = isPink ? '#10b981' : '#22c55e'; shade = '#15803d'; deep = '#14532d'; stripe = '#dcfce7';
    } else if (mode === 'magnet') {
      hi = '#fef9c3'; main = '#facc15'; shade = '#ca8a04'; deep = '#854d0e'; stripe = '#ffffff';
    }

    // 1. Motion-blurred Spinning Propeller Disc + Glossy Brass Spinner Cone (kept & polished!)
    const propW = 20 + Math.sin(time * 62) * 14;
    ctx.fillStyle = 'rgba(226, 232, 240, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, -45, 25, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-propW, -45);
    ctx.lineTo(propW, -45);
    ctx.stroke();
    // Brass spinner cone
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, -42.5, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(-1.2, -43.5, 1.4, 0, Math.PI * 2);
    ctx.fill();

    // 2. Playful Swept Rear Tail Stabilizers (matching plane color w/ crisp stripe tips!)
    ctx.fillStyle = main;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.2;
    ctx.lineJoin = 'round';
    // Left stabilizer
    ctx.beginPath();
    ctx.moveTo(-9, 21);
    ctx.quadraticCurveTo(-22, 23, -24, 30);
    ctx.quadraticCurveTo(-24, 34, -18, 34);
    ctx.lineTo(-8, 31);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Right stabilizer
    ctx.beginPath();
    ctx.moveTo(9, 21);
    ctx.quadraticCurveTo(22, 23, 24, 30);
    ctx.quadraticCurveTo(24, 34, 18, 34);
    ctx.lineTo(8, 31);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Cute stripe accents on tail tips
    ctx.fillStyle = stripe;
    ctx.beginPath();
    ctx.ellipse(-18, 29.5, 3, 2, -0.35, 0, Math.PI * 2);
    ctx.ellipse(18, 29.5, 3, 2, 0.35, 0, Math.PI * 2);
    ctx.fill();

    // 3. Lower Biplane Wing peeking behind fuselage (clean rounded tips + dark outline)
    ctx.fillStyle = shade;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-36, -12);
    ctx.quadraticCurveTo(0, -22, 36, -12);
    ctx.quadraticCurveTo(40, -10, 39, -5.5);
    ctx.quadraticCurveTo(38, -2.5, 34, -3);
    ctx.quadraticCurveTo(0, -12.5, -34, -3);
    ctx.quadraticCurveTo(-38, -2.5, -39, -5.5);
    ctx.quadraticCurveTo(-40, -10, -36, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 4. Tapered Vintage-Racer Cartoon Fuselage (chunky round nose tapering cleanly to tail)
    ctx.fillStyle = main;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -41.5);
    ctx.bezierCurveTo(13, -41.5, 17, -28, 16.5, -6);
    ctx.bezierCurveTo(16, 16, 11.5, 34, 0, 41);
    ctx.bezierCurveTo(-11.5, 34, -16, 16, -16.5, -6);
    ctx.bezierCurveTo(-17, -28, -13, -41.5, 0, -41.5);
    ctx.closePath();
    ctx.fill();

    // Clean cartoon cel-shading (crisp shadow on right side, bright glossy highlight on left!)
    ctx.save();
    ctx.clip();
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.ellipse(11, 2, 10, 44, 0, 0, Math.PI * 2);
    ctx.fill();
    // Bright candy gloss highlight along left fuselage curve
    ctx.fillStyle = hi;
    ctx.beginPath();
    ctx.ellipse(-6.5, -4, 5.2, 30, 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.beginPath();
    ctx.ellipse(-7.5, -12, 2.2, 16, 0.05, 0, Math.PI * 2);
    ctx.fill();
    // Vintage racing nose cowling band (cream/gold trim ring!)
    ctx.fillStyle = stripe;
    ctx.fillRect(-18, -36.5, 36, 4.2);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-18, -36.5); ctx.lineTo(18, -36.5);
    ctx.moveTo(-18, -32.3); ctx.lineTo(18, -32.3);
    ctx.stroke();
    ctx.restore();

    // Re-stroke crisp outer fuselage outline
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -41.5);
    ctx.bezierCurveTo(13, -41.5, 17, -28, 16.5, -6);
    ctx.bezierCurveTo(16, 16, 11.5, 34, 0, 41);
    ctx.bezierCurveTo(-11.5, 34, -16, 16, -16.5, -6);
    ctx.bezierCurveTo(-17, -28, -13, -41.5, 0, -41.5);
    ctx.closePath();
    ctx.stroke();

    // Cute nose air-intake rivets
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-4.6, -38.8, 1.8, 0, Math.PI * 2);
    ctx.arc(4.6, -38.8, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // 5. Ribbed Vintage Vertical Tail Fin + Gold Star Emblem
    ctx.fillStyle = '#94a3b8';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(0, 17);
    ctx.lineTo(8.5, 42);
    ctx.quadraticCurveTo(0, 46.5, -8.5, 42);
    ctx.closePath();
    ctx.fill();
    // Clean two-tone cel shade on right half of rudder
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#64748b';
    ctx.fillRect(0, 16, 10, 32);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.lineWidth = 1.2;
    for (const ry of [26, 32, 38]) {
      ctx.beginPath(); ctx.moveTo(-9, ry); ctx.lineTo(9, ry); ctx.stroke();
    }
    ctx.restore();
    ctx.stroke();

    // Gold Star Decal on fuselage
    this.drawStar(ctx, -8.2, 22, 5, 5.4, 2.4, '#fde047', '#854d0e');

    // Holiday Holly & Berries Sprig tucked on the vertical tail fin!
    if (isXmas) {
      this._drawMiniHollySprig(ctx, 0, 32.5, 0.88, 0);
    }

    // 6. Cockpit + Animated Fluttering Aviator Scarf + True SwishFish Pilot!
    const bob = Math.sin(time * 16) * 0.5;
    const scarfWave = Math.sin(time * 22) * 3.5;

    // Padded leather-gold cockpit rim
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 1, 10.6, 12.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(0, 1, 8.6, 10.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Fluttering aviator scarf (festive candy-striped crimson & white in Christmas Theme!)
    ctx.fillStyle = isXmas ? '#dc2626' : '#ffffff';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.4;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(3, 6 + bob);
    ctx.quadraticCurveTo(9 + scarfWave * 0.5, 12, 6 + scarfWave, 19);
    ctx.lineTo(1.5 + scarfWave * 0.8, 18);
    ctx.quadraticCurveTo(4 + scarfWave * 0.4, 12, -1, 7 + bob);
    ctx.closePath();
    ctx.fill();
    if (isXmas) {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-3, 9.5 + bob, 16, 2.5);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(-3, 14.2 + bob, 16, 2.4);
      ctx.restore();
    }
    ctx.stroke();

    // Little smooth grey flippers gripping cockpit rim
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(-7.8, 1 + bob, 3.3, 2.1, -0.35, 0, Math.PI * 2);
    ctx.ellipse(7.8, 1 + bob, 3.3, 2.1, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Smooth soft-grey SwishFish head + bulbous rounded snout
    const sfGrad = ctx.createRadialGradient(-2, -4 + bob, 1.5, 0, 0 + bob, 10);
    sfGrad.addColorStop(0, '#e2e8f0');
    sfGrad.addColorStop(0.55, '#94a3b8');
    sfGrad.addColorStop(1, '#64748b');
    ctx.fillStyle = sfGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -8.8 + bob);
    ctx.bezierCurveTo(6.8, -8.8 + bob, 7.6, -3.8 + bob, 5.4, -0.5 + bob);
    ctx.bezierCurveTo(6.4, 4.2 + bob, 4.6, 9.6 + bob, 0, 10.0 + bob);
    ctx.bezierCurveTo(-4.6, 9.6 + bob, -6.4, 4.2 + bob, -5.4, -0.5 + bob);
    ctx.bezierCurveTo(-7.6, -3.8 + bob, -6.8, -8.8 + bob, 0, -8.8 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Segmented blocky dorsal ridge along the back of SwishFish
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(-1.5, 3.2 + bob, 3.0, 5.8, 1.2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-1.4, 5.1 + bob); ctx.lineTo(1.4, 5.1 + bob);
    ctx.moveTo(-1.4, 7.0 + bob); ctx.lineTo(1.4, 7.0 + bob);
    ctx.stroke();

    // Two cute nostrils on the rounded bulbous snout
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-2.4, -5.8 + bob, 1.15, 0, Math.PI * 2);
    ctx.arc(2.4, -5.8 + bob, 1.15, 0, Math.PI * 2);
    ctx.fill();

    // Cute aviator goggles resting on SwishFish's brow
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-5.2, -2.5 + bob, 10.4, 2.2);
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(-2.4, -1.6 + bob, 2.0, 0, Math.PI * 2);
    ctx.arc(2.4, -1.6 + bob, 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(-3.0, -2.1 + bob, 0.7, 0, Math.PI * 2);
    ctx.arc(1.8, -2.1 + bob, 0.7, 0, Math.PI * 2);
    ctx.fill();

    // Wind-swept Top-Down Comic Santa Hat on SwishFish's head when Christmas Theme is ON!
    if (isXmas) {
      const tipX = -3.8 + scarfWave * 0.45;
      const tipY = 14.5 + bob;
      ctx.save();
      // Crimson felt hat streaming backward behind goggles in the wind
      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = '#0d253f';
      ctx.lineWidth = 1.7;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-6.2, 0.8 + bob);
      ctx.quadraticCurveTo(-7.2, 9.2 + bob, tipX, tipY);
      ctx.quadraticCurveTo(3.5, 11.4 + bob, 6.2, 0.8 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Fluffy white fur headband across SwishFish's crown
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#0d253f';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-7.2, -0.4 + bob, 14.4, 4.0, 2.0);
      ctx.fill();
      ctx.stroke();
      // Bouncy white pom-pom trailing in the slipstream
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#0d253f';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(tipX, tipY + 0.8, 2.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 7. Fun, Glossy Swept Upper Biplane Wing (clean cartoon cel-shading + rounded wingtips + racing stripes!)
    const drawUpperWingPath = () => {
      ctx.beginPath();
      ctx.moveTo(-40, -23.5);
      ctx.quadraticCurveTo(0, -35.5, 40, -23.5);
      ctx.quadraticCurveTo(46.5, -21, 45.5, -13.5);
      ctx.quadraticCurveTo(44.5, -7.5, 38.5, -8.5);
      ctx.quadraticCurveTo(0, -19.5, -38.5, -8.5);
      ctx.quadraticCurveTo(-44.5, -7.5, -45.5, -13.5);
      ctx.quadraticCurveTo(-46.5, -21, -40, -23.5);
      ctx.closePath();
    };

    // Base vibrant bright candy color
    ctx.fillStyle = main;
    drawUpperWingPath();
    ctx.fill();

    // Crisp cartoon cel-shaded bands clipped cleanly inside the wing!
    ctx.save();
    drawUpperWingPath();
    ctx.clip();

    // Bright sunny leading-edge highlight band
    ctx.fillStyle = hi;
    ctx.beginPath();
    ctx.moveTo(-48, -26);
    ctx.quadraticCurveTo(0, -37, 48, -26);
    ctx.lineTo(48, -19);
    ctx.quadraticCurveTo(0, -30, -48, -19);
    ctx.closePath();
    ctx.fill();

    // Subtle crisp glossy white specular gleam along front edge
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-36, -23);
    ctx.quadraticCurveTo(0, -33.2, 36, -23);
    ctx.stroke();

    // Crisp thin cel-shadow ONLY along bottom trailing lip (zero muddy wash across the whole wing!)
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.moveTo(-48, -10.5);
    ctx.quadraticCurveTo(0, -21.5, 48, -10.5);
    ctx.lineTo(48, -4);
    ctx.quadraticCurveTo(0, -15, -48, -4);
    ctx.closePath();
    ctx.fill();

    // Fun vintage racing stripes on both wingtips!
    ctx.fillStyle = stripe;
    ctx.fillRect(-43, -34, 5.2, 28);
    ctx.fillRect(37.8, -34, 5.2, 28);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-37.8, -34); ctx.lineTo(-37.8, -6);
    ctx.moveTo(37.8, -34); ctx.lineTo(37.8, -6);
    ctx.stroke();

    // Cute tiny silver wing-strut caps
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1;
    for (const sx of [-23, 23]) {
      ctx.beginPath();
      ctx.arc(sx, -23.5, 1.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // Crisp bold cartoon outline around the upper wing
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    drawUpperWingPath();
    ctx.stroke();

    // 8. Bold, Playful Arcade "WISHE" Wing Lettering (crisp creamy-white w/ thick dark outline & curved arc!)
    ctx.font = '900 13.5px "SF Pro Rounded", "Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const letters = ['W', 'I', 'S', 'H', 'E'];
    const xs = [-26.5, -13.2, 0, 13.2, 26.5];
    const ys = [-16.6, -20.2, -21.6, -20.2, -16.6];
    const rots = [-0.23, -0.11, 0, 0.11, 0.23];
    for (let i = 0; i < 5; i++) {
      ctx.save();
      ctx.translate(xs[i], ys[i]);
      ctx.rotate(rots[i]);
      // Subtle arcade drop shadow
      ctx.fillStyle = deep;
      ctx.fillText(letters[i], 0, 1.5);
      // Thick crisp cartoon outline + creamy-white fill so it pops joyfully!
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3.6;
      ctx.strokeText(letters[i], 0, 0);
      ctx.fillStyle = '#fffbeb';
      ctx.fillText(letters[i], 0, 0);
      ctx.restore();
    }

    // 9. Twinkling Multicolor Christmas Fairy Lights strung along the leading wing rim!
    if (isXmas) {
      const bulbCols = ['#22c55e', '#fde047', '#38bdf8', '#ef4444', '#22c55e', '#fde047', '#38bdf8'];
      ctx.save();
      ctx.strokeStyle = '#0d253f';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-38, -24.5);
      ctx.quadraticCurveTo(0, -35.8, 38, -24.5);
      ctx.stroke();

      for (let i = 0; i < bulbCols.length; i++) {
        const t = 0.08 + (i / (bulbCols.length - 1)) * 0.84;
        const mt = 1 - t;
        const bx = mt * mt * -38 + 2 * mt * t * 0 + t * t * 38;
        const by = mt * mt * -24.5 + 2 * mt * t * -35.8 + t * t * -24.5;
        const tw = 0.65 + 0.35 * Math.sin(time * 7.5 + i * 1.35);
        ctx.fillStyle = bulbCols[i];
        ctx.globalAlpha = 0.32 * tw;
        ctx.beginPath();
        ctx.arc(bx, by, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#0d253f';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(bx, by, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(bx - 0.7, by - 0.8, 0.85, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawBalloonCraft(ctx, mode, time, isXmas = false) {
    let topCol = '#facc15', midCol = '#dc2626', botCol = '#1d4ed8';
    if (mode === 'powerpack') { topCol = '#86efac'; midCol = '#16a34a'; botCol = '#14532d'; }
    else if (mode === 'magnet') { topCol = '#fef08a'; midCol = '#eab308'; botCol = '#a16207'; }

    // Braided suspension cables
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-10, 17); ctx.lineTo(-8, 30);
    ctx.moveTo(10, 17); ctx.lineTo(8, 30);
    ctx.stroke();

    // Detailed woven wicker basket
    const bg = ctx.createLinearGradient(-11, 29, 11, 45);
    bg.addColorStop(0, '#d97706');
    bg.addColorStop(1, '#78350f');
    ctx.fillStyle = bg;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.fillRect(-11, 29, 22, 16);
    ctx.strokeRect(-11, 29, 22, 16);
    ctx.strokeStyle = 'rgba(69, 26, 3, 0.55)';
    ctx.lineWidth = 1;
    for (let gx = -7; gx <= 7; gx += 4) { ctx.beginPath(); ctx.moveTo(gx, 29); ctx.lineTo(gx, 45); ctx.stroke(); }
    for (let gy = 33; gy <= 41; gy += 4) { ctx.beginPath(); ctx.moveTo(-11, gy); ctx.lineTo(11, gy); ctx.stroke(); }

    // Festive Holly Sprig pinned to wicker basket when Christmas Theme is ON!
    if (isXmas) {
      this._drawMiniHollySprig(ctx, 0, 38.5, 0.92, 0);
    }

    // SwishFish peeking out of basket
    ctx.fillStyle = '#94a3b8';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(0, 27, 6.5, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.arc(-2.5, 25, 1.3, 0, Math.PI * 2); ctx.arc(2.5, 25, 1.3, 0, Math.PI * 2); ctx.fill();

    // Warm pulsing burner glow under canopy
    const flame = 0.65 + Math.sin(time * 20) * 0.35;
    const fg = ctx.createRadialGradient(0, 19, 1, 0, 19, 11 * flame);
    fg.addColorStop(0, '#fef08a');
    fg.addColorStop(0.6, 'rgba(249, 115, 22, 0.85)');
    fg.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.arc(0, 19, 11 * flame, 0, Math.PI * 2); ctx.fill();

    // 3D Lit Balloon Envelope
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-13, 18);
    ctx.bezierCurveTo(-36, 4, -38, -32, 0, -44);
    ctx.bezierCurveTo(38, -32, 36, 4, 13, 18);
    ctx.closePath();
    ctx.save();
    ctx.clip();

    ctx.fillStyle = topCol; ctx.fillRect(-40, -46, 80, 68);
    ctx.fillStyle = midCol;
    ctx.beginPath();
    ctx.moveTo(-40, -16); ctx.lineTo(-22, -26); ctx.lineTo(-10, -17); ctx.lineTo(0, -27);
    ctx.lineTo(10, -17); ctx.lineTo(22, -26); ctx.lineTo(40, -16); ctx.lineTo(40, 24); ctx.lineTo(-40, 24);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = botCol;
    ctx.beginPath(); ctx.moveTo(-40, 6); ctx.lineTo(0, -5); ctx.lineTo(40, 6); ctx.lineTo(40, 24); ctx.lineTo(-40, 24); ctx.closePath(); ctx.fill();

    // 3D Spherical shading overlay across canopy
    const sh = ctx.createRadialGradient(-14, -22, 5, 2, -10, 44);
    sh.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
    sh.addColorStop(0.55, 'rgba(255, 255, 255, 0)');
    sh.addColorStop(1, 'rgba(15, 23, 42, 0.36)');
    ctx.fillStyle = sh;
    ctx.fillRect(-40, -46, 80, 68);

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.lineWidth = 1.5;
    for (const rx of [-16, 0, 16]) { ctx.beginPath(); ctx.moveTo(0, -44); ctx.quadraticCurveTo(rx * 1.4, -12, rx * 0.6, 18); ctx.stroke(); }
    ctx.restore();

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();

    // Holiday Garland of Twinkling Fairy Lights + Jaunty Santa Hat atop Balloon Crown!
    if (isXmas) {
      const garlandCols = ['#ef4444', '#22c55e', '#fde047', '#38bdf8', '#ef4444', '#22c55e', '#fde047'];
      ctx.save();
      ctx.strokeStyle = '#0d253f';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-27.5, -5.5);
      ctx.quadraticCurveTo(0, 6.5, 27.5, -5.5);
      ctx.stroke();
      for (let i = 0; i < garlandCols.length; i++) {
        const t = 0.08 + (i / (garlandCols.length - 1)) * 0.84;
        const mt = 1 - t;
        const gx = mt * mt * -27.5 + 2 * mt * t * 0 + t * t * 27.5;
        const gy = mt * mt * -5.5 + 2 * mt * t * 6.5 + t * t * -5.5;
        const tw = 0.65 + 0.35 * Math.sin(time * 7.2 + i * 1.4);
        ctx.fillStyle = garlandCols[i];
        ctx.globalAlpha = 0.35 * tw;
        ctx.beginPath();
        ctx.arc(gx, gy + 1.5, 5.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#0d253f';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(gx, gy + 1.5, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(gx - 0.8, gy + 0.6, 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      const hatSway = Math.sin(time * 5.2) * 1.4;
      this._drawMiniSantaHat(ctx, 2.5, -42.5, 1.02, 0.2, hatSway);
    }
  }

  drawUfoCraft(ctx, mode, time, isXmas = false) {
    const strokeDark = '#0d253f';
    // Mode-reactive saucer hull palette (Cosmic Violet / Emerald Power Pack / Sunburst Magnet / Blazing Jet)
    let hi = '#e9d5ff', mid = '#a855f7', deep = '#581c87', rimMetal = '#cbd5e1', glowCol = '#38bdf8';
    if (mode === 'powerpack') {
      hi = '#bbf7d0'; mid = '#22c55e'; deep = '#14532d'; rimMetal = '#dcfce7'; glowCol = '#4ade80';
    } else if (mode === 'magnet') {
      hi = '#fef9c3'; mid = '#facc15'; deep = '#854d0e'; rimMetal = '#fef08a'; glowCol = '#fde047';
    } else if (mode === 'jet') {
      hi = '#fed7aa'; mid = '#f97316'; deep = '#7c2d12'; rimMetal = '#fde68a'; glowCol = '#fb923c';
    }

    const hoverPulse = 1 + Math.sin(time * 9.5) * 0.07;

    // 1. PULSING ANTIGRAVITY PLASMA HOVER FIELD & TWIN REAR ION THRUSTER PLUMES
    ctx.save();
    const hg = ctx.createRadialGradient(0, 17, 4, 0, 17, 40 * hoverPulse);
    hg.addColorStop(0, mode === 'powerpack' ? 'rgba(74, 222, 128, 0.62)' : mode === 'magnet' ? 'rgba(250, 204, 21, 0.62)' : 'rgba(56, 189, 248, 0.62)');
    hg.addColorStop(0.58, mode === 'jet' ? 'rgba(249, 115, 22, 0.28)' : 'rgba(168, 85, 247, 0.22)');
    hg.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.ellipse(0, 17, 40 * hoverPulse, 17 * hoverPulse, 0, 0, Math.PI * 2);
    ctx.fill();

    // Shimmering elliptical antigravity warp ring beneath saucer
    ctx.strokeStyle = glowCol;
    ctx.globalAlpha = 0.45 + 0.22 * Math.sin(time * 11);
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.ellipse(0, 21, 25 * hoverPulse, 7.5 * hoverPulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 3 Rear Ion Plasma Thruster Flames (flickering neon jets roaring out the trailing underside!)
    const jetLen = mode === 'jet' ? 22 : 12.5;
    for (const [tx, ty, scaleT] of [[-15.5, 26.2, 0.88], [0, 28.4, 1.08], [15.5, 26.2, 0.88]]) {
      const fl = (jetLen + Math.sin(time * 28 + tx) * 3.2) * scaleT;
      ctx.save();
      ctx.translate(tx, ty);
      // Outer neon plasma cone
      ctx.fillStyle = mode === 'jet' ? '#f97316' : glowCol;
      ctx.beginPath();
      ctx.moveTo(-4.8 * scaleT, 0);
      ctx.quadraticCurveTo(0, fl * 1.15, 4.8 * scaleT, 0);
      ctx.closePath();
      ctx.fill();
      // White-hot inner core
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-2.4 * scaleT, 0);
      ctx.quadraticCurveTo(0, fl * 0.68, 2.4 * scaleT, 0);
      ctx.closePath();
      ctx.fill();
      // Sleek metallic thruster nozzle cup
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = strokeDark;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-4.6 * scaleT, -3.5, 9.2 * scaleT, 4.8, 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 2. SCULPTED 3D COMIC-BOOK METALLIC SAUCER LOWER HULL & LANDING PODS
    // Outer unified dark comic ink silhouette
    ctx.fillStyle = strokeDark;
    ctx.beginPath();
    ctx.ellipse(0, 11.5, 43.5, 19.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rich cel-shaded metallic lower belly
    const bellyG = ctx.createLinearGradient(-40, 2, 40, 24);
    bellyG.addColorStop(0, deep);
    bellyG.addColorStop(0.32, mid);
    bellyG.addColorStop(0.68, deep);
    bellyG.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = bellyG;
    ctx.beginPath();
    ctx.ellipse(0, 11.5, 40.6, 16.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft cyan antigravity bounce-light along the lower under-curve
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.52)';
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(0, 12.2, 34.5, 13.0, 0, Math.PI * 0.16, Math.PI * 0.84);
    ctx.stroke();

    // 3. SLEEK CHROME BUMPER FLANGE RING
    const flangeG = ctx.createLinearGradient(-42, 4, 42, 12);
    flangeG.addColorStop(0, '#64748b');
    flangeG.addColorStop(0.28, '#ffffff');
    flangeG.addColorStop(0.55, rimMetal);
    flangeG.addColorStop(0.85, '#94a3b8');
    flangeG.addColorStop(1, '#475569');
    ctx.fillStyle = flangeG;
    ctx.strokeStyle = strokeDark;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 8.0, 41.8, 16.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 4. SCULPTED UPPER METALLIC DECK WITH SCI-FI PANEL LINES & SIDE ENERGY VENTS
    const deckG = ctx.createLinearGradient(-34, -8, 34, 18);
    deckG.addColorStop(0, hi);
    deckG.addColorStop(0.36, mid);
    deckG.addColorStop(0.82, deep);
    deckG.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = deckG;
    ctx.strokeStyle = strokeDark;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 5.2, 36.2, 13.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Subtle sci-fi radial hull panel seams
    ctx.strokeStyle = 'rgba(13, 37, 63, 0.35)';
    ctx.lineWidth = 1.4;
    for (const ang of [-2.45, -0.69, 0.52, 2.62]) {
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * 21, 5.2 + Math.sin(ang) * 8);
      ctx.lineTo(Math.cos(ang) * 35.5, 5.2 + Math.sin(ang) * 13.2);
      ctx.stroke();
    }

    // Twin recessed glowing plasma side-vents on port & starboard hull
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 28.5, 5.4);
      ctx.rotate(side * 0.24);
      ctx.fillStyle = strokeDark;
      ctx.beginPath();
      ctx.roundRect(-5.0, -2.5, 10.0, 5.0, 2.5);
      ctx.fill();
      ctx.fillStyle = glowCol;
      ctx.beginPath();
      ctx.roundRect(-3.5, -1.3, 7.0, 2.6, 1.3);
      ctx.fill();
      ctx.restore();
    }

    // Crisp glossy comic-book highlight sweep on upper-left saucer bevel
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 2.3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(0, 5.0, 32.0, 11.2, 0, Math.PI * 1.12, Math.PI * 1.46);
    ctx.stroke();

    // 5. 8 CHASING BEVELED NEON ENERGY RIM LIGHTS AROUND THE PERIMETER!
    const rimColors = isXmas
      ? ['#ef4444', '#22c55e', '#fde047', '#38bdf8']
      : ['#38bdf8', '#a3e635', '#f472b6', '#fde047'];
    const chaseHead = Math.floor(time * 11) % 8;
    for (let i = 0; i < 8; i++) {
      const a = 0.08 * Math.PI + (i / 7) * 0.84 * Math.PI;
      const lx = Math.cos(a) * 36.8;
      const ly = 9.2 + Math.sin(a) * 13.6;
      const isLit = i === chaseHead || i === (chaseHead + 4) % 8;
      const orbCol = isLit ? '#ffffff' : rimColors[i % rimColors.length];
      const rOrb = isLit ? 3.8 : 2.9;

      // Dark metallic bezel socket
      ctx.fillStyle = strokeDark;
      ctx.beginPath();
      ctx.arc(lx, ly, rOrb + 1.5, 0, Math.PI * 2);
      ctx.fill();

      // Colored neon emitter bulb
      ctx.fillStyle = orbCol;
      ctx.beginPath();
      ctx.arc(lx, ly, rOrb, 0, Math.PI * 2);
      ctx.fill();

      // Crisp specular highlight pinpoint
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(lx - 0.9, ly - 1.0, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. HIGH-TECH ILLUMINATED COCKPIT COLLAR & HOLOGRAPHIC CONSOLE
    // Metallic cockpit mounting ring
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = strokeDark;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 3.8, 24.4, 10.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Deep cockpit cabin interior
    ctx.fillStyle = '#09132a';
    ctx.beginPath();
    ctx.ellipse(0, 3.6, 21.4, 8.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Mini glowing green holographic radar screen (left console) + blinking buttons (right console)
    ctx.fillStyle = '#064e3b';
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.arc(-13.2, 4.4, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    const sweepAng = time * 4.5;
    ctx.strokeStyle = '#86efac';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-13.2, 4.4);
    ctx.lineTo(-13.2 + Math.cos(sweepAng) * 3.0, 4.4 + Math.sin(sweepAng) * 3.0);
    ctx.stroke();

    const consoleBtns = [
      [10.5, 3.2, '#38bdf8'],
      [14.2, 4.6, '#f472b6'],
      [12.0, 6.4, '#fde047'],
    ];
    for (let bi = 0; bi < consoleBtns.length; bi++) {
      const [bx, by, bc] = consoleBtns[bi];
      ctx.fillStyle = Math.floor(time * 6 + bi) % 3 === 0 ? '#ffffff' : bc;
      ctx.beginPath();
      ctx.arc(bx, by, 1.55, 0, Math.PI * 2);
      ctx.fill();
    }

    // 7. EXPRESSIVE COMIC GREEN ALIEN PILOT INSIDE THE DOME!
    const sway = Math.sin(time * 5.8) * 1.8;
    const isBlinking = (time + 0.9) % 3.7 > 3.55;

    // Sleek silver & cyan cosmic space-suit shoulders/collar
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = strokeDark;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.ellipse(0, 4.2, 11.4, 6.2, 0, Math.PI, Math.PI * 2);
    ctx.lineTo(11.4, 7.6);
    ctx.quadraticCurveTo(0, 10.6, -11.4, 7.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing cyan collar ring + tiny golden chest badge
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.ellipse(0, 2.2, 7.6, 2.4, 0, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, 6.2, 2.0, 0, Math.PI * 2);
    ctx.fill();

    // Springy curved comic alien antennae (thick dark ink outline + neon-lime stem + glowing orbs!)
    for (const side of [-1, 1]) {
      const tipX = side * 11.2 + sway * (side === -1 ? 0.9 : 1.1);
      const tipY = -24.5 + Math.cos(time * 5.8 + side) * 1.1;
      const traceAnt = () => {
        ctx.beginPath();
        ctx.moveTo(side * 4.8, -14.8);
        ctx.quadraticCurveTo(side * 8.2 + sway * 0.4, -20.8, tipX, tipY);
      };
      ctx.lineCap = 'round';
      ctx.strokeStyle = strokeDark;
      ctx.lineWidth = 4.6;
      traceAnt();
      ctx.stroke();
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 2.2;
      traceAnt();
      ctx.stroke();

      // Glowing pulsing antenna orb
      ctx.fillStyle = strokeDark;
      ctx.beginPath();
      ctx.arc(tipX, tipY, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#bef264';
      ctx.beginPath();
      ctx.arc(tipX, tipY, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(tipX - 0.7, tipY - 0.8, 0.95, 0, Math.PI * 2);
      ctx.fill();
    }

    // Stylized Comic Pear-Shaped Alien Head (crisp cel-shaded lime-green + bold comic outline!)
    const headG = ctx.createRadialGradient(-3.6, -12.5, 1.8, 0, -7.5, 15);
    headG.addColorStop(0, '#d9f99d');
    headG.addColorStop(0.45, '#4ade80');
    headG.addColorStop(0.85, '#16a34a');
    headG.addColorStop(1, '#15803d');
    ctx.fillStyle = headG;
    ctx.strokeStyle = strokeDark;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -18.5);
    ctx.bezierCurveTo(11.8, -18.5, 12.2, -7.2, 8.2, -1.5);
    ctx.quadraticCurveTo(4.2, 3.2, 0, 3.2);
    ctx.quadraticCurveTo(-4.2, 3.2, -8.2, -1.5);
    ctx.bezierCurveTo(-12.2, -7.2, -11.8, -18.5, 0, -18.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle soft head specular gleam
    ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.beginPath();
    ctx.ellipse(-3.6, -13.6, 3.6, 1.9, -0.38, 0, Math.PI * 2);
    ctx.fill();

    // Expressive Big Glossy Almond Alien Eyes (with animated comic blink + twin catchlights!)
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 4.5, -7.6);
      ctx.rotate(side * -0.26);
      if (isBlinking) {
        ctx.strokeStyle = strokeDark;
        ctx.lineWidth = 2.0;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-3.2, 0.4);
        ctx.quadraticCurveTo(0, 2.2, 3.2, 0.4);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#090d1f';
        ctx.strokeStyle = '#14532d';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.ellipse(0, 0, 3.4, 4.7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Big glossy upper catchlight + tiny secondary sparkle
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(-0.9, -1.6, 1.35, 1.75, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#bae6fd';
        ctx.beginPath();
        ctx.arc(1.1, 1.4, 0.75, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Confident playful comic smirk!
    ctx.strokeStyle = strokeDark;
    ctx.lineWidth = 1.75;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-3.0, -0.6);
    ctx.quadraticCurveTo(0.4, 1.4, 3.8, -1.2);
    ctx.stroke();

    // Cute Comic Santa Hat worn by the green alien pilot inside the dome when Christmas Theme is ON!
    if (isXmas) {
      this._drawMiniSantaHat(ctx, 0.2, -16.8, 0.78, 0.16, sway * 0.45);
    }

    // Tiny alien hands & comic control joystick right at the front of the cockpit!
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, 8.5);
    ctx.lineTo(1.2, 3.8);
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.strokeStyle = strokeDark;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(1.2, 3.4, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    for (const [hx, hy] of [[-7.8, 6.2], [6.6, 6.0]]) {
      ctx.fillStyle = '#4ade80';
      ctx.strokeStyle = strokeDark;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(hx, hy, 2.7, 2.0, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 8. CRYSTAL-CLEAR SCULPTED COMIC GLASS CANOPY DOME
    const dg = ctx.createLinearGradient(-20, -26, 20, 12);
    dg.addColorStop(0, 'rgba(255, 255, 255, 0.44)');
    dg.addColorStop(0.32, 'rgba(186, 230, 253, 0.16)');
    dg.addColorStop(0.72, 'rgba(56, 189, 248, 0.08)');
    dg.addColorStop(1, 'rgba(125, 211, 252, 0.30)');
    ctx.fillStyle = dg;
    ctx.strokeStyle = strokeDark;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 1.5, 23.6, Math.PI, 0, false);
    ctx.quadraticCurveTo(23.6, 11.4, 0, 11.4);
    ctx.quadraticCurveTo(-23.6, 11.4, -23.6, 1.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner cyan glass refraction rim along lower dome curve
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.58)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-20.4, 4.8);
    ctx.quadraticCurveTo(0, 10.6, 20.4, 4.8);
    ctx.stroke();

    // Bold dual curved comic-book glass specular reflections on upper-left dome!
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 1.2, 18.8, Math.PI * 1.12, Math.PI * 1.38);
    ctx.stroke();

    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(0, 1.2, 18.8, Math.PI * 1.44, Math.PI * 1.50);
    ctx.stroke();

    // Miniature Festive Evergreen Wreath with Red Bow mounted on the front saucer rim!
    if (isXmas) {
      this._drawMiniXmasWreath(ctx, 0, 16.2, 5.2);
    }
  }

  drawSpeedLines(ctx, time) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 18; i++) {
      const x = (i * 47) % WORLD_W;
      const y = ((time * 1050 + i * 110) % (WORLD_H + 140)) - 70;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 48); ctx.stroke();
    }
    ctx.restore();
  }

  drawWindStreaks(ctx, timer, time) {
    ctx.save();
    const alpha = Math.min(0.88, timer * 1.15);
    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const y = 50 + i * 44;
      const x = WORLD_W - ((time * 1150 + i * 95) % (WORLD_W + 180)) + 90;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x - 36, y - 12, x - 78, y); ctx.stroke();
    }
    ctx.restore();
  }

  drawAtmosphericGlow(ctx, biome, time) {
    const cache = this._getSunGlowCache();
    if (!cache) return;
    // Soft upper-left tropical sunbeam glow blitted only over the corner (zero full-screen radial gradient!)
    const img = biome.warmth > 0.35 ? cache.warm : biome.twilight > 0.4 ? cache.twilight : cache.day;
    const rad = 220 + Math.sin(time * 0.8) * 14;
    ctx.drawImage(img, 36 - rad, 48 - rad, rad * 2, rad * 2);
  }

  drawParticles(ctx, particles, isRetro = false) {
    ctx.save();
    for (const pt of particles) {
      const a = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = pt.color;
      if (isRetro) {
        const s = Math.max(3, Math.round(pt.size * (0.6 + 0.6 * a) * 1.6));
        ctx.fillRect(Math.round(pt.x - s / 2), Math.round(pt.y - s / 2), s, s);
      } else {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * (0.4 + 0.6 * a), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  drawPopups(ctx, popups, isRetro = false) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const pop of popups) {
      const a = Math.max(0, Math.min(1, pop.life / pop.maxLife));
      ctx.globalAlpha = a;
      ctx.font = isRetro
        ? `900 ${pop.size || 20}px "Courier New", ui-monospace, monospace`
        : `900 ${pop.size || 20}px system-ui, -apple-system, sans-serif`;
      ctx.lineWidth = 4.2;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color || '#fde047';
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.restore();
  }

  static drawCharacterPreview(canvas, charId, time = 0, isXmas = false, isRetro = false) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, h / 2 + (charId === 'Sleigh' ? 4 : isXmas && charId === 'Balloon' ? 6 : 2));
    const scale = Math.min(w, h) / (charId === 'Sleigh' ? 116 : charId === 'Dragon' ? 106 : isXmas && charId === 'Balloon' ? 118 : 108);
    ctx.scale(scale, scale);
    const dummy = GameRenderer.prototype;
    if (charId === 'Dragon') {
      dummy.drawDragonCraft.call(dummy, ctx, 'normal', time, isXmas);
    } else if (isRetro) {
      dummy._drawPixelizedCraft.call(dummy, ctx, (c2) => {
        if (charId === 'Sleigh') dummy.drawSleighCraft.call(dummy, c2, 'normal', time);
        else if (charId === 'Balloon') dummy.drawBalloonCraft.call(dummy, c2, 'normal', time, false);
        else if (charId === 'Unidentified') dummy.drawUfoCraft.call(dummy, c2, 'normal', time, false);
        else dummy.drawBiplaneCraft.call(dummy, c2, charId === 'Pinkie', 'normal', time, false);
      });
    } else {
      if (charId === 'Sleigh') dummy.drawSleighCraft.call(dummy, ctx, 'normal', time);
      else if (charId === 'Balloon') dummy.drawBalloonCraft.call(dummy, ctx, 'normal', time, isXmas);
      else if (charId === 'Unidentified') dummy.drawUfoCraft.call(dummy, ctx, 'normal', time, isXmas);
      else dummy.drawBiplaneCraft.call(dummy, ctx, charId === 'Pinkie', 'normal', time, isXmas);
    }
    ctx.restore();
  }

  static drawPowerUpPreview(canvas, powerupId) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.save();

    const scale = Math.min(w, h) / 56;
    const dummy = GameRenderer.prototype;

    const kindMap = {
      jetJump: 'jet',
      smallPlane: 'shrink',
      windControl: 'wind',
      powerPack: 'powerpack',
    };

    const pickupKind = kindMap[powerupId];
    if (pickupKind) {
      const yOffset = pickupKind === 'jet' ? -1 : 0;
      const previewTime = pickupKind === 'jet' ? 0 : 0.26;
      ctx.translate(w / 2, h / 2 + yOffset * scale);
      ctx.scale(scale, scale);
      dummy.drawPickup.call(dummy, ctx, { kind: pickupKind, x: 0, y: 0, seed: 0 }, previewTime);
    } else if (powerupId === 'coolDown') {
      // Studio Comic-Book Chronograph Stopwatch + Golden Lightning Recharge Icon
      ctx.translate(w / 2, h / 2 + 2.2 * scale);
      ctx.scale(scale, scale);

      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 28);
      g.addColorStop(0, 'rgba(56, 189, 248, 0.52)');
      g.addColorStop(0.6, 'rgba(74, 222, 128, 0.16)');
      g.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();

      // Side angled chrono pusher button
      ctx.save();
      ctx.rotate(0.68);
      ctx.fillStyle = '#0d253f';
      ctx.beginPath(); ctx.roundRect(-3.6, -21.8, 7.2, 6, 2); ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.roundRect(-2.0, -20.2, 4.0, 3.2, 1.2); ctx.fill();
      ctx.restore();

      // Top metallic crown stem & button
      ctx.fillStyle = '#0d253f';
      ctx.beginPath(); ctx.roundRect(-5.8, -22.5, 11.6, 7.2, 2.6); ctx.fill();
      const crownG = ctx.createLinearGradient(-4, -21, 4, -17);
      crownG.addColorStop(0, '#f0f9ff');
      crownG.addColorStop(0.5, '#7dd3fc');
      crownG.addColorStop(1, '#0284c7');
      ctx.fillStyle = crownG;
      ctx.beginPath(); ctx.roundRect(-4.0, -20.8, 8.0, 3.8, 1.6); ctx.fill();

      // Outer thick dark-navy comic contour
      ctx.fillStyle = '#0d253f';
      ctx.beginPath(); ctx.arc(0, 0, 18.2, 0, Math.PI * 2); ctx.fill();

      // Metallic silver-cyan beveled bezel
      const rimG = ctx.createLinearGradient(-16, -16, 16, 16);
      rimG.addColorStop(0, '#f0f9ff');
      rimG.addColorStop(0.35, '#bae6fd');
      rimG.addColorStop(0.75, '#38bdf8');
      rimG.addColorStop(1, '#0369a1');
      ctx.fillStyle = rimG;
      ctx.beginPath(); ctx.arc(0, 0, 16.0, 0, Math.PI * 2); ctx.fill();

      // Recessed dark sapphire watch dial
      const dialG = ctx.createRadialGradient(-4, -4, 1.5, 0, 0, 13.5);
      dialG.addColorStop(0, '#1e3a8a');
      dialG.addColorStop(0.65, '#0f172a');
      dialG.addColorStop(1, '#020617');
      ctx.fillStyle = dialG;
      ctx.beginPath(); ctx.arc(0, 0, 13.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0d253f';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Glowing emerald-lime recharge arc
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 10.6, -Math.PI / 2, Math.PI * 0.85);
      ctx.stroke();

      // Sculpted golden comic lightning bolt inside with dark drop shadow
      const traceBolt = () => {
        ctx.beginPath();
        ctx.moveTo(2.2, -8.5);
        ctx.lineTo(-5.6, 1.2);
        ctx.lineTo(-0.2, 1.2);
        ctx.lineTo(-2.2, 8.5);
        ctx.lineTo(5.6, -1.2);
        ctx.lineTo(0.2, -1.2);
        ctx.closePath();
      };
      ctx.save();
      ctx.translate(1.1, 1.3);
      traceBolt();
      ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
      ctx.fill();
      ctx.restore();

      const boltG = ctx.createLinearGradient(-4, -8, 4, 8);
      boltG.addColorStop(0, '#ffffff');
      boltG.addColorStop(0.45, '#fde047');
      boltG.addColorStop(1, '#f59e0b');
      traceBolt();
      ctx.fillStyle = boltG;
      ctx.fill();
      ctx.strokeStyle = '#0d253f';
      ctx.lineWidth = 1.5;
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Crisp glossy glass crystal reflection crescent
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 11.4, Math.PI * 1.08, Math.PI * 1.42);
      ctx.stroke();
    }

    ctx.restore();
  }

  static drawUtilityPreview(canvas, utilityId) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.save();

    const scale = Math.min(w, h) / 56;
    ctx.translate(w / 2, h / 2);
    ctx.scale(scale, scale);

    if (utilityId === 'fastForward') {
      // Studio Comic-Book Small Ringed Planet (Fast Forward -> Outer Space)
      const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 27);
      aura.addColorStop(0, 'rgba(56, 189, 248, 0.52)');
      aura.addColorStop(0.55, 'rgba(139, 92, 246, 0.24)');
      aura.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, 27, 0, Math.PI * 2);
      ctx.fill();

      // Tiny comic stars around the planet
      const stars = [
        [-19, -15, 2.2, '#fef08a'],
        [18, -14, 1.7, '#bae6fd'],
        [17, 15, 2.0, '#fef08a'],
        [-17, 14, 1.5, '#e9d5ff'],
      ];
      for (const [sx, sy, sr, col] of stars) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(sx, sy - sr * 1.6);
        ctx.lineTo(sx + sr * 0.55, sy - sr * 0.55);
        ctx.lineTo(sx + sr * 1.6, sy);
        ctx.lineTo(sx + sr * 0.55, sy + sr * 0.55);
        ctx.lineTo(sx, sy + sr * 1.6);
        ctx.lineTo(sx - sr * 0.55, sy + sr * 0.55);
        ctx.lineTo(sx - sr * 1.6, sy);
        ctx.lineTo(sx - sr * 0.55, sy - sr * 0.55);
        ctx.closePath();
        ctx.fill();
      }

      // Back half of the tilted planetary ring (behind the planet sphere)
      ctx.save();
      ctx.rotate(-0.42);
      ctx.strokeStyle = '#0d253f';
      ctx.lineWidth = 7.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 22.2, 6.8, 0, Math.PI, Math.PI * 2);
      ctx.stroke();

      const backRingG = ctx.createLinearGradient(-22, 0, 22, 0);
      backRingG.addColorStop(0, '#f59e0b');
      backRingG.addColorStop(0.5, '#fef08a');
      backRingG.addColorStop(1, '#fb923c');
      ctx.strokeStyle = backRingG;
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, 22.2, 6.8, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Planet outer thick dark-navy comic contour
      ctx.fillStyle = '#0d253f';
      ctx.beginPath();
      ctx.arc(0, 0, 14.4, 0, Math.PI * 2);
      ctx.fill();

      // Planet cel-shaded sphere body (vibrant cyan-to-cosmic-violet)
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, 12.1, 0, Math.PI * 2);
      ctx.clip();

      const pGrad = ctx.createRadialGradient(-4.5, -5, 1.5, 1, 2, 16);
      pGrad.addColorStop(0, '#a5f3fc');
      pGrad.addColorStop(0.35, '#38bdf8');
      pGrad.addColorStop(0.72, '#3b82f6');
      pGrad.addColorStop(1, '#4c1d95');
      ctx.fillStyle = pGrad;
      ctx.fillRect(-14, -14, 28, 28);

      // Stylized comic atmospheric cloud bands across the planet
      ctx.save();
      ctx.rotate(-0.22);
      ctx.fillStyle = 'rgba(224, 242, 254, 0.45)';
      ctx.beginPath(); ctx.roundRect(-14, -7.2, 28, 3.2, 2); ctx.fill();
      ctx.fillStyle = 'rgba(196, 181, 253, 0.42)';
      ctx.beginPath(); ctx.roundRect(-14, 1.2, 28, 3.6, 2); ctx.fill();
      ctx.fillStyle = 'rgba(14, 165, 233, 0.35)';
      ctx.beginPath(); ctx.roundRect(-14, 6.4, 28, 2.8, 2); ctx.fill();
      ctx.restore();

      // Subtle shaded terminator crescent on lower-right
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.beginPath();
      ctx.arc(4.8, 4.4, 12.6, 0, Math.PI * 2);
      ctx.fill();

      // Glossy top-left comic highlight dot & crescent
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.beginPath();
      ctx.ellipse(-4.8, -5.4, 3.4, 2.0, -0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Front half of the tilted planetary ring (sweeping cleanly across the front!)
      ctx.save();
      ctx.rotate(-0.42);
      ctx.strokeStyle = '#0d253f';
      ctx.lineWidth = 7.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.ellipse(0, 0, 22.2, 6.8, 0, 0.04, Math.PI - 0.04);
      ctx.stroke();

      const frontRingG = ctx.createLinearGradient(-22, 0, 22, 0);
      frontRingG.addColorStop(0, '#fb923c');
      frontRingG.addColorStop(0.35, '#fde047');
      frontRingG.addColorStop(0.65, '#fef9c3');
      frontRingG.addColorStop(1, '#f97316');
      ctx.strokeStyle = frontRingG;
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, 22.2, 6.8, 0, 0.02, Math.PI - 0.02);
      ctx.stroke();

      // Thin white gleam line on front ring
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(0, 0.2, 20.5, 5.5, 0, 0.35, Math.PI - 0.75);
      ctx.stroke();
      ctx.restore();
    } else if (utilityId === 'largerTank') {
      // Comic Red Fuel Canister (+2)
      const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 26);
      aura.addColorStop(0, 'rgba(248, 113, 113, 0.45)');
      aura.addColorStop(1, 'rgba(248, 113, 113, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();

      // Spout & handle
      ctx.fillStyle = '#0d253f';
      ctx.beginPath(); ctx.roundRect(-9, -19, 14, 7, 3); ctx.fill();
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath(); ctx.roundRect(-7, -17.2, 9, 3.6, 1.5); ctx.fill();

      // Main canister body
      ctx.fillStyle = '#0d253f';
      ctx.beginPath(); ctx.roundRect(-14.5, -13.5, 29, 31, 6.5); ctx.fill();
      const fg = ctx.createLinearGradient(-12, -11, 12, 15);
      fg.addColorStop(0, '#ff8577');
      fg.addColorStop(0.5, '#ef4444');
      fg.addColorStop(1, '#991b1b');
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.roundRect(-12, -11, 24, 26, 4.5); ctx.fill();

      // Inner X emboss + bright gold +2
      ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
      ctx.beginPath(); ctx.roundRect(-9, -8.5, 5, 19, 2.5); ctx.fill();
      ctx.font = '900 13px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = '#0d253f';
      ctx.strokeText('+2', 0.5, 2.5);
      ctx.fillStyle = '#fef08a';
      ctx.fillText('+2', 0.5, 2.5);
    } else if (utilityId === 'longerJump') {
      // Comic Double Sky-Gold Hangtime Chevrons
      const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 26);
      aura.addColorStop(0, 'rgba(56, 189, 248, 0.48)');
      aura.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();

      const drawChevron = (yOff, c1, c2) => {
        ctx.beginPath();
        ctx.moveTo(0, yOff - 11);
        ctx.lineTo(15, yOff + 2);
        ctx.lineTo(10.5, yOff + 6.5);
        ctx.lineTo(0, yOff - 2.6);
        ctx.lineTo(-10.5, yOff + 6.5);
        ctx.lineTo(-15, yOff + 2);
        ctx.closePath();
        ctx.fillStyle = '#0d253f';
        ctx.lineWidth = 4.4;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#0d253f';
        ctx.stroke();
        const cg = ctx.createLinearGradient(0, yOff - 10, 0, yOff + 6);
        cg.addColorStop(0, c1);
        cg.addColorStop(1, c2);
        ctx.fillStyle = cg;
        ctx.fill();
      };
      drawChevron(9, '#7dd3fc', '#0284c7');
      drawChevron(-5, '#fef08a', '#f59e0b');
    } else if (utilityId === 'doubleTokens') {
      // Comic Twin Gold Star Coins (2x)
      const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 26);
      aura.addColorStop(0, 'rgba(250, 204, 21, 0.5)');
      aura.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();

      const drawMiniCoin = (cx, cy, r) => {
        ctx.fillStyle = '#0d253f';
        ctx.beginPath(); ctx.arc(cx, cy, r + 2.2, 0, Math.PI * 2); ctx.fill();
        const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
        g.addColorStop(0, '#fef9c3');
        g.addColorStop(0.5, '#facc15');
        g.addColorStop(1, '#d97706');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(cx, cy, r * 0.76, 0, Math.PI * 2); ctx.stroke();
      };
      drawMiniCoin(-6.5, -4, 11.5);
      drawMiniCoin(6.5, 4.5, 11.5);

      ctx.font = '900 12px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = '#0d253f';
      ctx.strokeText('2×', 6.5, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillText('2×', 6.5, 5);
    }

    ctx.restore();
  }
}
