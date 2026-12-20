// SwishFish Maze Wars — Deluxe Hand-Inked Cartoon HiDPI Canvas Renderer
// Features:
//  - 10 distinct cave, mine, grotto, canyon, ice, ruins & volcanic biomes with 2.5D auto-tiled cliffs
//  - Illustrated Cave Portal Spawn Gate & Swishfish Golden Treasure Chest Goal Sanctuary
//  - Expressive multi-part cartoon Swishfish Towers (Cloud Shooter, Storm Cloud, Swishasaurus Rex) with Lv.1-3 evolutions
//  - Expressive cartoon Attackers (Scout Fry, Wishe Brute Cart, Moa Dasher, Crowned King Titan Boss)
//  - Reusable drawTowerPreview / drawAttackerPreview exports for the Unit & Tower Info Screen!

import { GRID_COLS, GRID_ROWS, TILE, TOWERS, getTowerLevelStats } from './constants.js';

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
    moteColor: 'rgba(254, 240, 138, 0.65)',
    pathColor: 'rgba(48, 30, 14, 0.44)',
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
    moteColor: 'rgba(253, 224, 71, 0.65)',
    pathColor: 'rgba(62, 32, 12, 0.46)',
  },
  grotto: {
    bgTop: '#23473c',
    bgBot: '#112620',
    floorA: '#a9cf9f',
    floorB: '#95be8c',
    floorDetail: '#689162',
    gridLine: 'rgba(24, 58, 38, 0.15)',
    frameBorder: '#6ee7b7',
    cliffTop: '#5b7d65',
    cliffHi: '#7fa889',
    cliffFace: '#324d3d',
    cliffDeep: '#1f3327',
    ink: '#13221a',
    accent1: '#4ade80',
    accent2: '#f43f5e',
    prop: 'moss_shroom',
    hazardFill: '#06b6d4',
    hazardDeep: '#0e7490',
    hazardHi: '#cffafe',
    hazardType: 'pool',
    moteColor: 'rgba(167, 243, 208, 0.68)',
    pathColor: 'rgba(20, 48, 32, 0.45)',
  },
  canyon: {
    bgTop: '#7c2d12',
    bgBot: '#421704',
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
    moteColor: 'rgba(254, 215, 170, 0.55)',
    pathColor: 'rgba(92, 34, 12, 0.46)',
  },
  ice_cave: {
    bgTop: '#164e63',
    bgBot: '#072a42',
    floorA: '#dbf3fc',
    floorB: '#c2e7f7',
    floorDetail: '#87c5e3',
    gridLine: 'rgba(14, 116, 144, 0.16)',
    frameBorder: '#7dd3fc',
    cliffTop: '#60cae8',
    cliffHi: '#b5f0ff',
    cliffFace: '#247da3',
    cliffDeep: '#165373',
    ink: '#0c354f',
    accent1: '#ffffff',
    accent2: '#38bdf8',
    prop: 'ice_crystal',
    hazardFill: '#0369a1',
    hazardDeep: '#082f49',
    hazardHi: '#e0f2fe',
    hazardType: 'ice',
    moteColor: 'rgba(255, 255, 255, 0.78)',
    pathColor: 'rgba(12, 74, 110, 0.45)',
  },
  ruins: {
    bgTop: '#4a4738',
    bgBot: '#26241c',
    floorA: '#eadbb5',
    floorB: '#dac79c',
    floorDetail: '#b59d6e',
    gridLine: 'rgba(68, 60, 40, 0.16)',
    frameBorder: '#fcd34d',
    cliffTop: '#96937c',
    cliffHi: '#b8b59c',
    cliffFace: '#5e5c4b',
    cliffDeep: '#403e32',
    ink: '#26251d',
    accent1: '#facc15',
    accent2: '#22c55e',
    prop: 'temple_ruins',
    hazardFill: '#0d9488',
    hazardDeep: '#115e59',
    hazardHi: '#ccfbf1',
    hazardType: 'pool',
    moteColor: 'rgba(254, 240, 138, 0.52)',
    pathColor: 'rgba(54, 46, 26, 0.45)',
  },
  moa_grotto: {
    bgTop: '#0e2a47',
    bgBot: '#051224',
    floorA: '#2d617d',
    floorB: '#23506b',
    floorDetail: '#16384d',
    gridLine: 'rgba(103, 232, 249, 0.15)',
    frameBorder: '#22d3ee',
    cliffTop: '#31527a',
    cliffHi: '#4a75ab',
    cliffFace: '#162b45',
    cliffDeep: '#0d1b2e',
    ink: '#071324',
    accent1: '#22d3ee',
    accent2: '#a855f7',
    prop: 'bio_crystal',
    hazardFill: '#0891b2',
    hazardDeep: '#164e63',
    hazardHi: '#a5f3fc',
    hazardType: 'pool',
    moteColor: 'rgba(103, 232, 249, 0.72)',
    pathColor: 'rgba(165, 243, 252, 0.56)',
  },
  storm_crags: {
    bgTop: '#334155',
    bgBot: '#1a2436',
    floorA: '#a5b7cf',
    floorB: '#93a6bf',
    floorDetail: '#6c8099',
    gridLine: 'rgba(30, 41, 59, 0.16)',
    frameBorder: '#e2e8f0',
    cliffTop: '#606f8a',
    cliffHi: '#8596b3',
    cliffFace: '#374257',
    cliffDeep: '#232b3b',
    ink: '#131926',
    accent1: '#f8fafc',
    accent2: '#fde047',
    prop: 'alpine_crag',
    hazardFill: '#2563eb',
    hazardDeep: '#1e3a8a',
    hazardHi: '#dbeafe',
    hazardType: 'vortex',
    moteColor: 'rgba(241, 245, 249, 0.68)',
    pathColor: 'rgba(15, 23, 42, 0.46)',
  },
  magma_cave: {
    bgTop: '#3b1c20',
    bgBot: '#180a0e',
    floorA: '#705a5b',
    floorB: '#604b4c',
    floorDetail: '#453335',
    gridLine: 'rgba(251, 146, 60, 0.15)',
    frameBorder: '#fb923c',
    cliffTop: '#4d3d42',
    cliffHi: '#6b565c',
    cliffFace: '#271e21',
    cliffDeep: '#171113',
    ink: '#120b0d',
    accent1: '#f97316',
    accent2: '#fde047',
    prop: 'lava_rock',
    hazardFill: '#ea580c',
    hazardDeep: '#9a3412',
    hazardHi: '#fef08a',
    hazardType: 'lava',
    moteColor: 'rgba(251, 146, 60, 0.78)',
    pathColor: 'rgba(253, 224, 71, 0.56)',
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
    moteColor: 'rgba(254, 240, 138, 0.80)',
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

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const w = Math.max(200, Math.floor(rect.width));
    const h = Math.max(200, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);

    this.dpr = dpr;
    this.width = w;
    this.height = h;

    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;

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
  renderPortrait(canvas, kind, id) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Warm parchment radial backdrop
    const grad = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w * 0.55);
    grad.addColorStop(0, '#fffdf5');
    grad.addColorStop(1, '#e6d8be');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(1, 1, w - 2, h - 2, 12);
    ctx.fill();

    if (kind === 'tower') {
      this._drawTowerSprite(ctx, id, 2, w / 2, h / 2 + 1, w * 0.82, -0.35, 0, 1.2);
    } else {
      const fake = {
        id: 1,
        type: id,
        tier: id === 'boss' ? 2 : 1,
        isBoss: id === 'boss',
        x: 0,
        y: 0,
        vx: 0,
        vy: 1,
        hp: 100,
        maxHp: 100,
        radius: id === 'boss' ? 0.36 : id === 'rider' ? 0.34 : 0.33,
        slowTimer: 0,
        hitFlash: 0,
        animPhase: 0.4,
      };
      ctx.save();
      this._drawAttackerBody(ctx, fake, w / 2, h / 2 + (id === 'boss' ? 5 : 1), w * 0.9, 0, 0);
      ctx.restore();
    }
  }

  render(sim, uiState, dt) {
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

    // 4. Selected Tower Range Ring
    if (!uiState.viewingEnemy && uiState.selectedTowerId) {
      const sel = sim.getTowerById(0, uiState.selectedTowerId);
      if (sel) {
        const st = getTowerLevelStats(sel.type, sel.level);
        this._drawRangeCircle(ctx, ox + sel.x * ts, oy + sel.y * ts, st.range * ts, TOWERS[sel.type].color, true);
      }
    }

    // 5. Towers
    for (let i = 0; i < board.towers.length; i++) {
      const t = board.towers[i];
      const isSelected = !uiState.viewingEnemy && uiState.selectedTowerId === t.id;
      this._drawTower(ctx, t, ox, oy, ts, isSelected);
    }

    // 6. Ghost Placement Preview
    if (!uiState.viewingEnemy && uiState.selectedBuildType && uiState.hoverTile) {
      this._drawGhostPlacement(ctx, uiState, board, ox, oy, ts);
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
        } else if (tile === TILE.CURRENT) {
          this._drawHazardTile(ctx, grid, x, y, ts, palette, c, r);
        }
      }
    }

    // Pass 2: Auto-Tiled 2.5D Cartoon Cave Walls & Cliffs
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
    // Pulsing golden treasure aura behind chest
    const glowR = ts * (0.9 + Math.sin(this.time * 3.5) * 0.12);
    const aura = ctx.createRadialGradient(cx, cy, 2, cx, cy, glowR);
    aura.addColorStop(0, 'rgba(254, 240, 138, 0.65)');
    aura.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
    ctx.fill();

    // Cute cartoon Swishfish Treasure Chest (matches ref_01.webp!)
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

    // Golden lid trim & bands
    ctx.fillStyle = '#facc15';
    ctx.fillRect(bx + 2, by + ch * 0.36, cw - 4, ch * 0.16);
    ctx.fillRect(bx + cw * 0.22, by + 1, cw * 0.12, ch - 2);
    ctx.fillRect(bx + cw * 0.66, by + 1, cw * 0.12, ch - 2);
    // Gleaming center keyhole clasp
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(cx - 4.5, by + ch * 0.26, 9, ch * 0.42, 3);
    ctx.fill();
    ctx.stroke();

    // Crisp GOAL micro-pill beneath chest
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
    // Soft gradient cliff cap for volumetric cartoon rock shading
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

    // Sunlit inner lip on top exposed edges
    if (!up) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.20)';
      ctx.fillRect(rx, ry, rw, ts * 0.14);
    }

    // Deep 2.5D cliff front face with layered rock strata on exposed bottom edges!
    if (!down) {
      const faceH = ts * 0.34;
      const fGrad = ctx.createLinearGradient(rx, ry + rh - faceH, rx, ry + rh);
      fGrad.addColorStop(0, palette.cliffFace);
      fGrad.addColorStop(1, palette.cliffDeep);
      ctx.fillStyle = fGrad;
      ctx.fillRect(rx, ry + rh - faceH, rw, faceH);

      // Horizontal lip crease separating top cap from vertical cliff front
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.fillRect(rx, ry + rh - faceH, rw, 1.8);

      // Vertical cartoon rock facets
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.30)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(rx + rw * 0.3, ry + rh - faceH + 2);
      ctx.lineTo(rx + rw * 0.26, ry + rh - 2);
      ctx.moveTo(rx + rw * 0.7, ry + rh - faceH + 2);
      ctx.lineTo(rx + rw * 0.74, ry + rh - 2);
      ctx.stroke();

      // Cute hanging icicles on Frostbite Cave or moss overhang on Mossy Grotto!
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
      } else if (palette.prop === 'moss_shroom' || palette.prop === 'crystal_moss') {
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

    // Biome props on rock top
    this._drawRockProp(ctx, x, y, ts, palette, c, r, down);
    ctx.restore();

    // Bold comic-ink outline strictly along exposed edges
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

    if (palette.prop === 'crystal_moss' || palette.prop === 'bio_crystal') {
      if (hash === 1 || hash === 5 || hash === 7) {
        const col = hash === 5 ? palette.accent2 : palette.accent1;
        const glow = 0.78 + Math.sin(this.time * 3.8 + c + r) * 0.22;
        ctx.save();
        ctx.globalAlpha = glow;
        // Soft crystal glow halo
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.24 * glow;
        ctx.beginPath();
        ctx.arc(cx + ts * 0.04, cy, ts * 0.3, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 1;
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
        // Secondary shard
        ctx.beginPath();
        ctx.moveTo(cx + ts * 0.05, cy + ts * 0.15);
        ctx.lineTo(cx + ts * 0.19, cy - ts * 0.14);
        ctx.lineTo(cx + ts * 0.28, cy + ts * 0.15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Sparkling white crystal glint!
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx - ts * 0.04, cy - ts * 0.12, ts * 0.045, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (hash === 2 || hash === 6) {
        ctx.fillStyle = palette.prop === 'bio_crystal' ? '#0891b2' : '#4ade80';
        ctx.strokeStyle = palette.ink;
        ctx.lineWidth = 1.1;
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
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx - ts * 0.04, cy - ts * 0.06, ts * 0.045, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (palette.prop === 'moss_shroom') {
      if (hash === 1 || hash === 4 || hash === 8) {
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.arc(cx - ts * 0.1, cy + ts * 0.02, ts * 0.15, 0, Math.PI * 2);
        ctx.arc(cx + ts * 0.12, cy, ts * 0.13, 0, Math.PI * 2);
        ctx.fill();
        if (hash === 4 || hash === 8) {
          ctx.fillStyle = '#fef3c7';
          ctx.fillRect(cx - ts * 0.045, cy - ts * 0.04, ts * 0.09, ts * 0.13);
          ctx.fillStyle = '#f43f5e';
          ctx.strokeStyle = palette.ink;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(cx, cy - ts * 0.04, ts * 0.13, Math.PI, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Cute white mushroom dots
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(cx - ts * 0.04, cy - ts * 0.1, ts * 0.028, 0, Math.PI * 2);
          ctx.arc(cx + ts * 0.05, cy - ts * 0.08, ts * 0.025, 0, Math.PI * 2);
          ctx.fill();
        }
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
      ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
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
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.arc(cx, cy, ts * 0.12, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (palette.prop === 'alpine_crag') {
      ctx.fillStyle = 'rgba(248, 250, 252, 0.80)';
      ctx.beginPath();
      ctx.ellipse(cx, cy - ts * 0.04, ts * 0.3, ts * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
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

  _drawGhostPlacement(ctx, uiState, board, ox, oy, ts) {
    const { col, row } = uiState.hoverTile;
    const def = TOWERS[uiState.selectedBuildType];
    if (!def) return;

    const preview = uiState.hoverPreview;
    const affordable = board.gold >= def.cost;
    const valid = preview && preview.valid && affordable;
    const pathBlocked = preview && !preview.valid;

    const x = ox + col * ts;
    const y = oy + row * ts;
    const cx = x + ts / 2;
    const cy = y + ts / 2;

    const lv1 = def.levels[0];
    this._drawRangeCircle(ctx, cx, cy, lv1.range * ts, valid ? '#4ade80' : '#f87171', false);

    ctx.save();
    ctx.fillStyle = valid ? 'rgba(74, 222, 128, 0.36)' : 'rgba(239, 68, 68, 0.44)';
    ctx.strokeStyle = valid ? '#86efac' : '#fca5a5';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(x + 1.5, y + 1.5, ts - 3, ts - 3, 8);
    ctx.fill();
    ctx.stroke();

    ctx.globalAlpha = valid ? 0.88 : 0.45;
    this._drawTowerSprite(ctx, uiState.selectedBuildType, 1, cx, cy, ts, 0, 0, 0);

    if (valid && preview.pathLength > board.pathLength) {
      const delta = preview.pathLength - board.pathLength;
      ctx.globalAlpha = 1;
      const badgeText = `+${delta} path!`;
      ctx.font = '900 11px -apple-system, BlinkMacSystemFont, sans-serif';
      const bw = ctx.measureText(badgeText).width + 12;
      const bx = Math.max(ox + 2, Math.min(ox + GRID_COLS * ts - bw - 2, cx - bw / 2));
      const by = Math.max(oy + 2, y - 20);
      ctx.fillStyle = '#14532d';
      ctx.strokeStyle = '#86efac';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, 17, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#bbf7d0';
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
    }
  }

  _drawAttacker(ctx, u, ox, oy, ts) {
    const cx = ox + u.x * ts;
    const cy = oy + u.y * ts;
    const r = u.radius * ts;
    const bob = Math.abs(Math.sin(u.animPhase)) * (-ts * 0.11);
    const wobble = Math.sin(u.animPhase) * 0.1;

    ctx.save();
    // Subtle movement dust/wake ripple
    const wakeR = r * (0.95 + ((this.time * 2 + u.id * 0.3) % 0.5));
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(cx - u.vx * r * 0.35, cy - u.vy * r * 0.35 + r * 0.32, wakeR * 0.72, wakeR * 0.38, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Ground drop shadow
    ctx.fillStyle = 'rgba(10, 12, 22, 0.36)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.58, r * 0.88, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    // Upgraded Attack Tech Aura (Tier 2-5!)
    if (u.tier >= 2) {
      const auraColor = u.tier >= 4 ? 'rgba(249, 115, 22, 0.42)' : 'rgba(250, 204, 21, 0.34)';
      const rimColor = u.tier >= 4 ? '#fb923c' : '#fde047';
      ctx.fillStyle = auraColor;
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy + bob, r * 1.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Slowed frost ring when chilled by Storm Cloud
    if (u.slowTimer > 0) {
      ctx.strokeStyle = '#7dd3fc';
      ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy + bob, r * 1.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    this._drawAttackerBody(ctx, u, cx, cy + bob, ts, wobble, Math.atan2(u.vy, u.vx));
    ctx.restore();

    // Crisp Cartoon Health Bar
    const hpRatio = Math.max(0, Math.min(1, u.hp / u.maxHp));
    if (hpRatio < 0.999 || u.type !== 'fry') {
      const bw = u.isBoss ? Math.max(38, r * 2.55) : Math.max(22, r * 2.25);
      const bh = u.isBoss ? 6.2 : 4.4;
      const bx = cx - bw / 2;
      const by = cy - r * (u.isBoss ? 1.56 : 1.38) + bob;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(bx - 1.3, by - 1.3, bw + 2.6, bh + 2.6, 3.5);
      ctx.fill();
      ctx.fillStyle = u.isBoss ? '#f97316' : hpRatio > 0.55 ? '#4ade80' : hpRatio > 0.28 ? '#facc15' : '#ef4444';
      ctx.beginPath();
      ctx.roundRect(bx, by, bw * hpRatio, bh, 2);
      ctx.fill();
    }
  }

  _drawAttackerBody(ctx, u, cx, cy, ts, wobble, angle) {
    const r = u.radius * ts;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(wobble);

    if (u.type === 'fry') {
      // DELUXE CARTOON SWISHFISH RUNNER (matches ref_01.webp!)
      ctx.save();
      ctx.rotate(angle - Math.PI / 2);
      const wag = Math.sin(u.animPhase * 1.8) * r * 0.36;

      // Tapered tail fin
      ctx.fillStyle = '#64748b';
      ctx.strokeStyle = '#172533';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.5);
      ctx.lineTo(-r * 0.44 + wag, -r * 1.22);
      ctx.lineTo(r * 0.44 + wag, -r * 1.22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Little paddling webbed flippers
      const flip = Math.sin(u.animPhase * 2) * r * 0.12;
      ctx.fillStyle = '#7b92a8';
      ctx.beginPath();
      ctx.ellipse(-r * 0.78, r * 0.08 + flip, r * 0.26, r * 0.16, -0.4, 0, Math.PI * 2);
      ctx.ellipse(r * 0.78, r * 0.08 - flip, r * 0.26, r * 0.16, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Chunky slate-blue-grey body with gradient
      const bg = ctx.createRadialGradient(-r * 0.2, -r * 0.2, 1, 0, 0, r);
      bg.addColorStop(0, u.hitFlash > 0 ? '#ffffff' : '#9eb3c7');
      bg.addColorStop(1, u.hitFlash > 0 ? '#ffffff' : '#64798f');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.82, r * 0.94, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Ribbed dorsal crest ridge down back
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.72);
      ctx.lineTo(0, -r * 0.12);
      ctx.stroke();

      // Cream belly patch
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.14, r * 0.45, r * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();

      // Broad pinkish-cream hippo snout with two nostrils!
      ctx.fillStyle = '#fbd5c8';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.65, r * 0.58, r * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#5c3c34';
      ctx.beginPath();
      ctx.arc(-r * 0.16, r * 0.68, r * 0.065, 0, Math.PI * 2);
      ctx.arc(r * 0.16, r * 0.68, r * 0.065, 0, Math.PI * 2);
      ctx.fill();

      // Expressive glossy cartoon eyes
      const eyeR = u.hitFlash > 0 ? r * 0.22 : r * 0.18;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#172533';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(-r * 0.27, r * 0.26, eyeR, 0, Math.PI * 2);
      ctx.arc(r * 0.27, r * 0.26, eyeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-r * 0.27, r * 0.29, r * 0.085, 0, Math.PI * 2);
      ctx.arc(r * 0.27, r * 0.29, r * 0.085, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (u.type === 'brute') {
      // DELUXE ARMORED WISHE CRYSTAL CART (matches ref_02.webp!)
      // 4 iron mine-cart wheels
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      const wx = r * 0.88;
      const wy = r * 0.55;
      ctx.beginPath();
      ctx.roundRect(-wx - 3, -wy - 4, 6, 9, 2);
      ctx.roundRect(wx - 3, -wy - 4, 6, 9, 2);
      ctx.roundRect(-wx - 3, wy - 5, 6, 9, 2);
      ctx.roundRect(wx - 3, wy - 5, 6, 9, 2);
      ctx.fill();
      ctx.stroke();

      // Heavy timber & brass armored cart hull
      const hullG = ctx.createLinearGradient(0, -r, 0, r);
      hullG.addColorStop(0, u.hitFlash > 0 ? '#ffffff' : '#b45309');
      hullG.addColorStop(1, u.hitFlash > 0 ? '#ffffff' : '#78350f');
      ctx.fillStyle = hullG;
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-r * 0.9, -r * 0.85, r * 1.8, r * 1.7, r * 0.36);
      ctx.fill();
      ctx.stroke();

      // Brass reinforcement rim
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.roundRect(-r * 0.72, -r * 0.66, r * 1.44, r * 1.32, r * 0.26);
      ctx.fill();

      // Glowing golden amber crystals piled in back of cart
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.68);
      ctx.lineTo(r * 0.44, -r * 0.14);
      ctx.lineTo(0, r * 0.25);
      ctx.lineTo(-r * 0.44, -r * 0.14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Expressive Wishe engineer peeking over front armor!
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, r * 0.22, r * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.28, r * 0.32, r * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-r * 0.14, r * 0.26, r * 0.08, 0, Math.PI * 2);
      ctx.arc(r * 0.14, r * 0.26, r * 0.08, 0, Math.PI * 2);
      ctx.fill();
    } else if (u.type === 'rider') {
      // DELUXE BIOLUMINESCENT MOA MOA LEVIATHAN (matches ref_04.webp!)
      ctx.save();
      ctx.rotate(angle - Math.PI / 2);
      const swish = Math.sin(u.animPhase * 1.9) * r * 0.4;

      // Glowing cyan blade tail
      ctx.fillStyle = '#22d3ee';
      ctx.strokeStyle = '#083344';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.52);
      ctx.lineTo(-r * 0.42 + swish, -r * 1.4);
      ctx.lineTo(swish * 0.5, -r * 1.08);
      ctx.lineTo(r * 0.42 + swish, -r * 1.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Scaled deep-sea indigo body
      const mg = ctx.createRadialGradient(0, r * 0.15, 2, 0, 0, r * 1.05);
      mg.addColorStop(0, u.hitFlash > 0 ? '#ffffff' : '#334155');
      mg.addColorStop(1, u.hitFlash > 0 ? '#ffffff' : '#0f172a');
      ctx.fillStyle = mg;
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.82, r * 0.98, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glowing cyan dorsal spine & flank speckles
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.18, r * 0.14, r * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();

      // Four swept-back glowing bioluminescent aqua horns!
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.36, r * 0.22);
      ctx.lineTo(-r * 1.0, -r * 0.44);
      ctx.moveTo(r * 0.36, r * 0.22);
      ctx.lineTo(r * 1.0, -r * 0.44);
      ctx.moveTo(-r * 0.26, 0);
      ctx.lineTo(-r * 0.76, -r * 0.65);
      ctx.moveTo(r * 0.26, 0);
      ctx.lineTo(r * 0.76, -r * 0.65);
      ctx.stroke();

      // Glowing cyan eyes
      ctx.fillStyle = '#a5f3fc';
      ctx.beginPath();
      ctx.arc(-r * 0.28, r * 0.44, r * 0.18, 0, Math.PI * 2);
      ctx.arc(r * 0.28, r * 0.44, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (u.type === 'boss') {
      // COLOSSAL CROWNED KING TITAN BOSS (-3 LIVES!)
      const pulse = 1 + Math.sin(this.time * 7) * 0.06;
      ctx.scale(pulse, pulse);

      // Pulsing magma shockwave aura
      ctx.fillStyle = 'rgba(239, 68, 68, 0.36)';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Spiked obsidian shoulder pauldrons
      ctx.fillStyle = '#450a0a';
      ctx.strokeStyle = '#1c0a0a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-r * 0.85, 0, r * 0.38, 0, Math.PI * 2);
      ctx.arc(r * 0.85, 0, r * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Armored crimson-volcanic Titan hull
      const bg = ctx.createLinearGradient(0, -r, 0, r);
      bg.addColorStop(0, u.hitFlash > 0 ? '#ffffff' : '#dc2626');
      bg.addColorStop(1, u.hitFlash > 0 ? '#ffffff' : '#7f1d1d');
      ctx.fillStyle = bg;
      ctx.strokeStyle = '#1c0a0a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-r * 0.88, -r * 0.84, r * 1.76, r * 1.68, r * 0.46);
      ctx.fill();
      ctx.stroke();

      // Glowing molten core chest plate
      const cg = ctx.createRadialGradient(0, r * 0.2, 2, 0, r * 0.2, r * 0.52);
      cg.addColorStop(0, '#fef08a');
      cg.addColorStop(0.6, '#f97316');
      cg.addColorStop(1, '#b91c1c');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(0, r * 0.22, r * 0.54, r * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();

      // Fierce glowing boss eyes + furrowed brow
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#450a0a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(-r * 0.31, -r * 0.1, r * 0.19, 0, Math.PI * 2);
      ctx.arc(r * 0.31, -r * 0.1, r * 0.19, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.arc(-r * 0.28, -r * 0.08, r * 0.075, 0, Math.PI * 2);
      ctx.arc(r * 0.28, -r * 0.08, r * 0.075, 0, Math.PI * 2);
      ctx.fill();

      // Gleaming Royal Golden Boss Crown with Ruby Gem!
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-r * 0.56, -r * 0.62);
      ctx.lineTo(-r * 0.66, -r * 1.22);
      ctx.lineTo(-r * 0.22, -r * 0.92);
      ctx.lineTo(0, -r * 1.34);
      ctx.lineTo(r * 0.22, -r * 0.92);
      ctx.lineTo(r * 0.66, -r * 1.22);
      ctx.lineTo(r * 0.56, -r * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Ruby crown jewel
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, -r * 0.84, r * 0.13, 0, Math.PI * 2);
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
    if (e.kind === 'storm_splash') {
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
