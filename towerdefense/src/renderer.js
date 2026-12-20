// SwishFish Maze Wars — Vibrant Animated Cartoon HiDPI Canvas Renderer
// Chunky 9x13 cartoon tiles, blinking & squash-and-stretch Swishfish towers, waking/bouncing attackers,
// crowned King Titan Bosses, animated surf foam, sparkles, particles, and screen shake!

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
    bgBot: '#251d30',
    floorA: '#dfc092',
    floorB: '#d1b07f',
    floorDetail: '#b89462',
    gridLine: 'rgba(62, 42, 24, 0.14)',
    frameBorder: '#fbbf24',
    cliffTop: '#746187',
    cliffHi: '#937ea8',
    cliffFace: '#483a57',
    ink: '#1e1628',
    accent1: '#38bdf8', // glowing cyan crystal
    accent2: '#fbbf24', // amber crystal
    prop: 'crystal_moss',
    hazardFill: '#0ea5e9',
    hazardHi: '#bae6fd',
    hazardType: 'pool',
    moteColor: 'rgba(254, 240, 138, 0.55)',
    pathColor: 'rgba(42, 28, 16, 0.42)',
  },
  mine: {
    bgTop: '#4a3121',
    bgBot: '#2c1b12',
    floorA: '#d9ae77',
    floorB: '#c99b62',
    floorDetail: '#a67944',
    gridLine: 'rgba(72, 40, 16, 0.16)',
    frameBorder: '#fde047',
    cliffTop: '#85583c',
    cliffHi: '#a67252',
    cliffFace: '#523320',
    ink: '#24140b',
    accent1: '#fde047', // gold ore crystal
    accent2: '#f59e0b',
    prop: 'gold_mine',
    hazardFill: '#1e3a5f',
    hazardHi: '#7dd3fc',
    hazardType: 'pool',
    moteColor: 'rgba(253, 224, 71, 0.55)',
    pathColor: 'rgba(58, 30, 10, 0.45)',
  },
  grotto: {
    bgTop: '#23473c',
    bgBot: '#132a24',
    floorA: '#a3c99b',
    floorB: '#91b889',
    floorDetail: '#6f9668',
    gridLine: 'rgba(24, 58, 38, 0.16)',
    frameBorder: '#6ee7b7',
    cliffTop: '#567560',
    cliffHi: '#769c7e',
    cliffFace: '#314a3b',
    ink: '#14241c',
    accent1: '#4ade80', // lush moss
    accent2: '#f43f5e', // cute red mushroom caps
    prop: 'moss_shroom',
    hazardFill: '#06b6d4',
    hazardHi: '#a5f3fc',
    hazardType: 'pool',
    moteColor: 'rgba(167, 243, 208, 0.6)',
    pathColor: 'rgba(20, 48, 32, 0.44)',
  },
  canyon: {
    bgTop: '#7c2d12',
    bgBot: '#451a03',
    floorA: '#f2c78f',
    floorB: '#e5b57a',
    floorDetail: '#cc9457',
    gridLine: 'rgba(124, 45, 18, 0.15)',
    frameBorder: '#fdba74',
    cliffTop: '#d96b38',
    cliffHi: '#f08a56',
    cliffFace: '#943a1a',
    ink: '#381508',
    accent1: '#f59e0b', // canyon rock stripes
    accent2: '#65a30d', // tiny cactus/shrub
    prop: 'canyon_mesa',
    hazardFill: '#0284c7',
    hazardHi: '#e0f2fe',
    hazardType: 'river',
    moteColor: 'rgba(254, 215, 170, 0.5)',
    pathColor: 'rgba(92, 34, 12, 0.45)',
  },
  ice_cave: {
    bgTop: '#164e63',
    bgBot: '#082f49',
    floorA: '#d4effa',
    floorB: '#bee4f5',
    floorDetail: '#8ecae6',
    gridLine: 'rgba(14, 116, 144, 0.18)',
    frameBorder: '#7dd3fc',
    cliffTop: '#5ac4e3',
    cliffHi: '#a5ecff',
    cliffFace: '#247ba0',
    ink: '#0c354f',
    accent1: '#ffffff', // ice shimmer
    accent2: '#38bdf8',
    prop: 'ice_crystal',
    hazardFill: '#0369a1',
    hazardHi: '#bae6fd',
    hazardType: 'ice',
    moteColor: 'rgba(255, 255, 255, 0.72)',
    pathColor: 'rgba(12, 74, 110, 0.44)',
  },
  ruins: {
    bgTop: '#4a4738',
    bgBot: '#29271e',
    floorA: '#e5d5b0',
    floorB: '#d6c39a',
    floorDetail: '#b8a276',
    gridLine: 'rgba(68, 60, 40, 0.18)',
    frameBorder: '#fcd34d',
    cliffTop: '#8f8c76',
    cliffHi: '#b0ad96',
    cliffFace: '#5c5a4a',
    ink: '#26251d',
    accent1: '#facc15', // gold temple glyph
    accent2: '#22c55e', // creeping vine
    prop: 'temple_ruins',
    hazardFill: '#0d9488',
    hazardHi: '#99f6e4',
    hazardType: 'pool',
    moteColor: 'rgba(254, 240, 138, 0.45)',
    pathColor: 'rgba(54, 46, 26, 0.44)',
  },
  moa_grotto: {
    bgTop: '#0e2a47',
    bgBot: '#061529',
    floorA: '#2a5a75',
    floorB: '#214c66',
    floorDetail: '#16384d',
    gridLine: 'rgba(103, 232, 249, 0.16)',
    frameBorder: '#22d3ee',
    cliffTop: '#2c4a70',
    cliffHi: '#426b9c',
    cliffFace: '#162942',
    ink: '#071324',
    accent1: '#22d3ee', // bioluminescent cyan
    accent2: '#a855f7', // deep sea crystal
    prop: 'bio_crystal',
    hazardFill: '#0891b2',
    hazardHi: '#67e8f9',
    hazardType: 'pool',
    moteColor: 'rgba(103, 232, 249, 0.65)',
    pathColor: 'rgba(165, 243, 252, 0.56)',
  },
  storm_crags: {
    bgTop: '#334155',
    bgBot: '#1e293b',
    floorA: '#9eb0c7',
    floorB: '#8da0b8',
    floorDetail: '#6e8199',
    gridLine: 'rgba(30, 41, 59, 0.18)',
    frameBorder: '#cbd5e1',
    cliffTop: '#5b6982',
    cliffHi: '#7e8fa8',
    cliffFace: '#364054',
    ink: '#131926',
    accent1: '#f8fafc', // snow cap
    accent2: '#fde047', // storm spark
    prop: 'alpine_crag',
    hazardFill: '#3b82f6',
    hazardHi: '#dbeafe',
    hazardType: 'vortex',
    moteColor: 'rgba(226, 232, 240, 0.6)',
    pathColor: 'rgba(15, 23, 42, 0.45)',
  },
  magma_cave: {
    bgTop: '#3b1c20',
    bgBot: '#1c0c10',
    floorA: '#6b5656',
    floorB: '#5c4849',
    floorDetail: '#453436',
    gridLine: 'rgba(251, 146, 60, 0.16)',
    frameBorder: '#fb923c',
    cliffTop: '#47393d',
    cliffHi: '#635055',
    cliffFace: '#261d20',
    ink: '#120b0d',
    accent1: '#f97316', // magma crack
    accent2: '#fde047',
    prop: 'lava_rock',
    hazardFill: '#ea580c',
    hazardHi: '#fde047',
    hazardType: 'lava',
    moteColor: 'rgba(251, 146, 60, 0.72)',
    pathColor: 'rgba(253, 224, 71, 0.55)',
  },
  caldera: {
    bgTop: '#4a1818',
    bgBot: '#1c090d',
    floorA: '#594247',
    floorB: '#4a363b',
    floorDetail: '#332327',
    gridLine: 'rgba(253, 224, 71, 0.16)',
    frameBorder: '#facc15',
    cliffTop: '#3d2c33',
    cliffHi: '#5c414b',
    cliffFace: '#1f1519',
    ink: '#0d070a',
    accent1: '#ef4444', // fiery crystal spire
    accent2: '#fde047',
    prop: 'lava_rock',
    hazardFill: '#dc2626',
    hazardHi: '#fef08a',
    hazardType: 'lava',
    moteColor: 'rgba(254, 240, 138, 0.75)',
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

    // Ambient floating cave fireflies / embers / snowflakes
    this.ambientMotes = Array.from({ length: 16 }, (_, i) => ({
      x: (i * 0.173) % 1,
      y: (i * 0.291) % 1,
      r: 1.8 + (i % 3) * 1.1,
      spd: 0.022 + (i % 5) * 0.009,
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

  render(sim, uiState, dt) {
    this.time += dt;
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    const viewPlayerId = uiState.viewingEnemy ? 1 : 0;
    const board = sim.boards[viewPlayerId];
    const map = sim.map;
    const palette = BIOME_PALETTES[map.biome] || BIOME_PALETTES.cave;

    // 1. Rich cave / canyon outer backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, 0, this.height);
    bgGrad.addColorStop(0, palette.bgTop);
    bgGrad.addColorStop(1, palette.bgBot);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle cartoon screen shake on Boss stomp / Leak
    if (board.screenShake > 0) {
      const mag = Math.min(5, board.screenShake * 14);
      ctx.translate(
        Math.sin(this.time * 60) * mag,
        Math.cos(this.time * 52) * mag
      );
    }

    const ts = this.tileSize;
    const ox = this.offsetX;
    const oy = this.offsetY;
    const boardW = ts * GRID_COLS;
    const boardH = ts * GRID_ROWS;

    // Chunky cartoon stone/cliff outer border frame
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

    // 2. Textured Cartoon Floor, Auto-Tiled Cliffs & Chasms, Spawn Gate, Goal Chest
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

    // 8. Attackers (sorted by Y for cute cartoon depth)
    const sortedAttackers = board.attackers.slice().sort((a, b) => a.y - b.y);
    for (let i = 0; i < sortedAttackers.length; i++) {
      this._drawAttacker(ctx, sortedAttackers[i], ox, oy, ts);
    }

    // 9. Projectiles
    for (let i = 0; i < board.projectiles.length; i++) {
      this._drawProjectile(ctx, board.projectiles[i], ox, oy, ts);
    }

    // 10. Visual Effects & Bouncy Cartoon Particles
    for (let i = 0; i < board.effects.length; i++) {
      this._drawEffect(ctx, board.effects[i], ox, oy, ts);
    }
    this._drawParticles(ctx, board.particles, ox, oy, ts);

    // 11. Floating Ambient Cave Fireflies / Snow / Embers
    this._drawAmbientMotes(ctx, palette, ox, oy, boardW, boardH);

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

  _drawAmbientMotes(ctx, palette, ox, oy, boardW, boardH) {
    ctx.save();
    const isSnow = palette.prop === 'ice_crystal';
    for (let i = 0; i < this.ambientMotes.length; i++) {
      const m = this.ambientMotes[i];
      const dir = isSnow ? 1 : -1;
      const my = ((m.y + dir * this.time * m.spd) % 1 + 1) % 1;
      const mx = ox + m.x * boardW + Math.sin(this.time * 2.1 + m.wobble) * 10;
      const py = oy + my * boardH;
      const twinkle = 0.55 + Math.sin(this.time * 4 + m.wobble) * 0.45;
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

    // Pass 1: Walkable cave/canyon floor, Spawn Gate, Goal Sanctuary, and subtle pebbles
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const x = ox + c * ts;
        const y = oy + r * ts;
        const tile = grid[r][c];

        // Warm textured cartoon ground tile
        ctx.fillStyle = (r + c) % 2 === 0 ? palette.floorA : palette.floorB;
        ctx.fillRect(x, y, ts, ts);

        if (tile === TILE.EMPTY) {
          // Subtle buildable grid border + cute deterministic pebbles / flagstones
          ctx.strokeStyle = palette.gridLine;
          ctx.lineWidth = 0.9;
          ctx.strokeRect(x + 0.45, y + 0.45, ts - 0.9, ts - 0.9);

          const hash = (c * 37 + r * 19) % 11;
          if (hash === 0 || hash === 4) {
            ctx.fillStyle = palette.floorDetail;
            ctx.globalAlpha = 0.35;
            ctx.beginPath();
            ctx.ellipse(x + ts * 0.28, y + ts * 0.32, ts * 0.11, ts * 0.07, 0.3, 0, Math.PI * 2);
            ctx.ellipse(x + ts * 0.68, y + ts * 0.72, ts * 0.08, ts * 0.055, -0.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
          } else if (hash === 7) {
            ctx.fillStyle = palette.floorDetail;
            ctx.globalAlpha = 0.28;
            ctx.beginPath();
            ctx.arc(x + ts * 0.74, y + ts * 0.28, ts * 0.06, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
          }

          // Cast soft shadow from cliff directly above this floor tile for 2.5D depth!
          if (this._tileAt(grid, c, r - 1) === TILE.ROCK) {
            ctx.fillStyle = 'rgba(12, 10, 20, 0.22)';
            ctx.fillRect(x, y, ts, ts * 0.22);
          }
        } else if (tile === TILE.SPAWN) {
          // Glowing cartoon cave tunnel entrance
          ctx.fillStyle = 'rgba(14, 165, 233, 0.32)';
          ctx.fillRect(x, y, ts, ts);
          ctx.strokeStyle = 'rgba(186, 230, 253, 0.85)';
          ctx.lineWidth = 1.6;
          ctx.strokeRect(x + 1, y + 1, ts - 2, ts - 2);

          const bob = Math.sin(this.time * 5.2 + c * 0.8) * 3;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.8;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(x + ts * 0.27, y + ts * 0.3 + bob);
          ctx.lineTo(x + ts * 0.5, y + ts * 0.58 + bob);
          ctx.lineTo(x + ts * 0.73, y + ts * 0.3 + bob);
          ctx.stroke();
        } else if (tile === TILE.GOAL) {
          // Glowing golden treasure sanctuary
          ctx.fillStyle = 'rgba(250, 204, 21, 0.36)';
          ctx.fillRect(x, y, ts, ts);
          ctx.strokeStyle = 'rgba(254, 240, 138, 0.9)';
          ctx.lineWidth = 1.6;
          ctx.strokeRect(x + 1, y + 1, ts - 2, ts - 2);

          const pulse = 0.88 + Math.sin(this.time * 4.2 + c) * 0.14;
          ctx.fillStyle = `rgba(254, 240, 138, ${0.86 * pulse})`;
          ctx.beginPath();
          ctx.moveTo(x + ts * 0.5, y + ts * 0.2);
          ctx.lineTo(x + ts * 0.72, y + ts * 0.5);
          ctx.lineTo(x + ts * 0.5, y + ts * 0.8);
          ctx.lineTo(x + ts * 0.28, y + ts * 0.5);
          ctx.closePath();
          ctx.fill();
        } else if (tile === TILE.CURRENT) {
          this._drawHazardTile(ctx, grid, x, y, ts, palette, c, r);
        }
      }
    }

    // Pass 2: Auto-Tiled 3D Cartoon Cave Walls & Rocky Cliffs (drawn cleanly over floor edges)
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        if (grid[r][c] === TILE.ROCK) {
          this._drawRockTile(ctx, grid, ox + c * ts, oy + r * ts, ts, palette, c, r);
        }
      }
    }

    // Crisp cartoon GOAL LINE pill badge
    ctx.save();
    const labelFont = Math.max(9, Math.floor(ts * 0.29));
    ctx.font = `900 ${labelFont}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    const gx = ox + (GRID_COLS * ts) / 2;
    const gy = oy + (GRID_ROWS - 0.5) * ts;
    const gw = ctx.measureText('★ GOAL ★').width + 12;
    ctx.fillStyle = 'rgba(23, 20, 32, 0.86)';
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(gx - gw / 2, gy - labelFont * 0.72, gw, labelFont * 1.44, 7);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef08a';
    ctx.fillText('★ GOAL ★', gx, gy + 0.5);
    ctx.restore();
  }

  _drawRockTile(ctx, grid, x, y, ts, palette, c, r) {
    const up = this._tileAt(grid, c, r - 1) === TILE.ROCK;
    const down = this._tileAt(grid, c, r + 1) === TILE.ROCK;
    const left = this._tileAt(grid, c - 1, r) === TILE.ROCK;
    const right = this._tileAt(grid, c + 1, r) === TILE.ROCK;

    // Slight overlap for connected edges so tiles fuse seamlessly into real cave cliffs!
    const padL = left ? 0 : 1.5;
    const padR = right ? 0 : 1.5;
    const padT = up ? 0 : 1.5;
    const padB = down ? 0 : 1.5;
    const rx = x + padL;
    const ry = y + padT;
    const rw = ts - padL - padR;
    const rh = ts - padT - padB;

    const rad = ts * 0.24;
    const radii = [
      !up && !left ? rad : 0,
      !up && !right ? rad : 0,
      !down && !right ? rad : 0,
      !down && !left ? rad : 0,
    ];

    // 1. Base rocky cliff body
    ctx.save();
    ctx.fillStyle = palette.cliffTop;
    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, radii);
    ctx.fill();

    // Clip decorative shading & strata cleanly inside the connected rock silhouette
    ctx.save();
    ctx.clip();

    // Top sunlit bevel highlight on exposed top edges
    if (!up) {
      ctx.fillStyle = palette.cliffHi;
      ctx.fillRect(rx, ry, rw, ts * 0.2);
    }

    // 2.5D darker cliff front face on exposed bottom edges!
    if (!down) {
      const faceH = ts * 0.30;
      ctx.fillStyle = palette.cliffFace;
      ctx.fillRect(rx, ry + rh - faceH, rw, faceH);

      // Cartoon vertical rock facet cracks on cliff front
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.26)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(rx + rw * 0.32, ry + rh - faceH + 2);
      ctx.lineTo(rx + rw * 0.28, ry + rh - 2);
      ctx.moveTo(rx + rw * 0.68, ry + rh - faceH + 2);
      ctx.lineTo(rx + rw * 0.72, ry + rh - 2);
      ctx.stroke();
    }

    // Side shadow bevel on exposed right edge
    if (!right) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
      ctx.fillRect(rx + rw - ts * 0.12, ry, ts * 0.12, rh);
    }

    // Deterministic cartoon biome props on rock top!
    this._drawRockProp(ctx, x, y, ts, palette, c, r, down);
    ctx.restore();

    // 2. Bold comic-ink outline ONLY on exposed rock boundaries
    ctx.strokeStyle = palette.ink;
    ctx.lineWidth = 2.2;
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
    // Rounded exposed corner arcs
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
    const cy = y + ts * (hasDown ? 0.5 : 0.36);

    if (palette.prop === 'crystal_moss' || palette.prop === 'bio_crystal') {
      if (hash === 1 || hash === 5 || hash === 7) {
        // Sparkling glowing cartoon crystal cluster!
        const col = hash === 5 ? palette.accent2 : palette.accent1;
        const glow = 0.75 + Math.sin(this.time * 3.5 + c + r) * 0.25;
        ctx.save();
        ctx.globalAlpha = glow;
        ctx.fillStyle = col;
        ctx.strokeStyle = palette.ink;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(cx - ts * 0.16, cy + ts * 0.12);
        ctx.lineTo(cx - ts * 0.04, cy - ts * 0.22);
        ctx.lineTo(cx + ts * 0.10, cy + ts * 0.12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx + ts * 0.04, cy + ts * 0.14);
        ctx.lineTo(cx + ts * 0.18, cy - ts * 0.12);
        ctx.lineTo(cx + ts * 0.26, cy + ts * 0.14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (hash === 2 || hash === 6) {
        // Soft mossy tuft
        ctx.fillStyle = palette.prop === 'bio_crystal' ? '#0891b2' : '#4ade80';
        ctx.beginPath();
        ctx.arc(cx - ts * 0.12, cy, ts * 0.12, 0, Math.PI * 2);
        ctx.arc(cx + ts * 0.05, cy - ts * 0.04, ts * 0.14, 0, Math.PI * 2);
        ctx.arc(cx + ts * 0.18, cy + ts * 0.03, ts * 0.1, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (palette.prop === 'gold_mine') {
      if (hash === 1 || hash === 4 || hash === 7) {
        // Gleaming golden Wishe crystal ore nugget!
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(cx, cy - ts * 0.2);
        ctx.lineTo(cx + ts * 0.17, cy);
        ctx.lineTo(cx, cy + ts * 0.16);
        ctx.lineTo(cx - ts * 0.17, cy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (palette.prop === 'moss_shroom') {
      if (hash === 1 || hash === 4 || hash === 8) {
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.arc(cx - ts * 0.1, cy + ts * 0.02, ts * 0.15, 0, Math.PI * 2);
        ctx.arc(cx + ts * 0.12, cy, ts * 0.13, 0, Math.PI * 2);
        ctx.fill();
        if (hash === 4) {
          // Cute cartoon red toadstool mushroom!
          ctx.fillStyle = '#fef3c7';
          ctx.fillRect(cx - ts * 0.04, cy - ts * 0.04, ts * 0.08, ts * 0.12);
          ctx.fillStyle = '#f43f5e';
          ctx.strokeStyle = palette.ink;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.arc(cx, cy - ts * 0.04, ts * 0.12, Math.PI, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
    } else if (palette.prop === 'canyon_mesa') {
      // Layered red-rock horizontal mesa ridge stripe
      ctx.fillStyle = 'rgba(254, 215, 170, 0.28)';
      ctx.fillRect(x + ts * 0.14, cy - ts * 0.06, ts * 0.72, ts * 0.1);
      if (hash === 2 || hash === 6) {
        ctx.fillStyle = '#65a30d';
        ctx.strokeStyle = '#1a2e05';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(cx, cy, ts * 0.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (palette.prop === 'ice_crystal') {
      // Glossy diagonal glacial ice facet glint
      ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
      ctx.beginPath();
      ctx.moveTo(x + ts * 0.18, y + ts * 0.16);
      ctx.lineTo(x + ts * 0.56, y + ts * 0.16);
      ctx.lineTo(x + ts * 0.34, y + ts * 0.48);
      ctx.lineTo(x + ts * 0.14, y + ts * 0.42);
      ctx.closePath();
      ctx.fill();
    } else if (palette.prop === 'temple_ruins') {
      // Carved stone block bevel + gold Swishfish glyph
      ctx.strokeStyle = 'rgba(38, 37, 29, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x + ts * 0.16, y + ts * 0.14, ts * 0.68, ts * 0.46);
      if (hash === 2 || hash === 5) {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, ts * 0.12, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (palette.prop === 'alpine_crag') {
      // Snow-dusted mountain peak cap
      ctx.fillStyle = 'rgba(248, 250, 252, 0.75)';
      ctx.beginPath();
      ctx.ellipse(cx, cy - ts * 0.04, ts * 0.28, ts * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (palette.prop === 'lava_rock') {
      // Organic varied volcanic cracks & glowing magma fissures!
      const glow = 0.65 + Math.sin(this.time * 4 + c * 1.5 + r) * 0.35;
      if (hash === 1 || hash === 4 || hash === 7) {
        ctx.strokeStyle = `rgba(249, 115, 22, ${glow})`;
        ctx.lineWidth = 2;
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
        // Subtle basalt rock facet chip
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

    // Deep bank rim
    ctx.fillStyle = palette.ink;
    ctx.beginPath();
    ctx.roundRect(x + padL * 0.5, y + padT * 0.5, ts - (padL + padR) * 0.5, ts - (padT + padB) * 0.5, 6);
    ctx.fill();

    // Animated lava / glowing cave pool / canyon rapids fill
    ctx.fillStyle = palette.hazardFill;
    ctx.beginPath();
    ctx.roundRect(x + padL, y + padT, ts - padL - padR, ts - padT - padB, 5);
    ctx.fill();

    if (palette.hazardType === 'lava') {
      // Bubbling cartoon lava!
      const b1 = ((this.time * 0.9 + c * 0.37 + r * 0.51) % 1);
      ctx.fillStyle = palette.hazardHi;
      ctx.globalAlpha = 1 - b1 * 0.75;
      ctx.beginPath();
      ctx.arc(cx + Math.sin(c + r) * ts * 0.14, cy + Math.cos(c * 2) * ts * 0.12, ts * (0.08 + b1 * 0.18), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else {
      // Animated swirling water / icy vortex ripple
      const rot = this.time * 2.8 + (c + r) * 0.7;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.strokeStyle = palette.hazardHi;
      ctx.lineWidth = 2;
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
    // Cartoon squash & stretch when firing!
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

    // Bright cartoon gold level stars at bottom of pedestal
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

  _drawCloudSilhouette(ctx, sx, sy, r, fill, ink) {
    const puffs = [
      { x: sx, y: sy - r * 0.16, rad: r * 0.45 },
      { x: sx - r * 0.35, y: sy + r * 0.08, rad: r * 0.33 },
      { x: sx + r * 0.35, y: sy + r * 0.08, rad: r * 0.33 },
      { x: sx, y: sy + r * 0.15, rad: r * 0.35 },
    ];
    ctx.fillStyle = ink;
    for (const p of puffs) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.rad + 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = fill;
    for (const p of puffs) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.rad, 0, Math.PI * 2);
      ctx.fill();
    }
    // Glossy cartoon top puff highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    ctx.ellipse(sx - r * 0.08, sy - r * 0.34, r * 0.2, r * 0.11, -0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawTowerSprite(ctx, type, level, cx, cy, ts, aimAngle, recoil, idlePhase) {
    const r = ts * 0.43;
    const floatY = Math.sin(idlePhase) * (ts * 0.045);
    const kickX = -Math.cos(aimAngle) * recoil * ts * 0.08;
    const kickY = -Math.sin(aimAngle) * recoil * ts * 0.08;
    const blinking = Math.sin(idlePhase * 0.45) > 0.94;

    // Ground drop shadow
    ctx.fillStyle = 'rgba(7, 25, 42, 0.30)';
    ctx.beginPath();
    ctx.roundRect(cx - r * 0.95, cy - r * 0.78, r * 1.9, r * 1.9, ts * 0.26);
    ctx.fill();

    // Chunky storybook pedestal with glossy highlight
    ctx.fillStyle = level === 3 ? '#fef08a' : '#fff7e6';
    ctx.strokeStyle = level === 3 ? '#b45309' : '#172533';
    ctx.lineWidth = level === 3 ? 2.4 : 2.0;
    ctx.beginPath();
    ctx.roundRect(cx - r, cy - r, r * 2, r * 2, ts * 0.25);
    ctx.fill();
    ctx.stroke();

    if (type === 'coral') {
      // BOUNCY CARTOON SUNNY CLOUD SHOOTER
      const sx = cx + kickX;
      const sy = cy + kickY + floatY;
      if (level >= 2) {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(this.time * 1.1);
        ctx.strokeStyle = level === 3 ? '#f59e0b' : '#fbbf24';
        ctx.lineWidth = level === 3 ? 2.4 : 1.8;
        ctx.lineCap = 'round';
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55);
          ctx.lineTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95);
          ctx.stroke();
        }
        ctx.restore();
      }

      this._drawCloudSilhouette(ctx, sx, sy, r, level === 3 ? '#fde047' : '#fef08a', '#78350f');

      // Rosy cartoon cheeks
      ctx.fillStyle = 'rgba(251, 113, 133, 0.55)';
      ctx.beginPath();
      ctx.arc(sx - r * 0.28, sy + r * 0.08, r * 0.1, 0, Math.PI * 2);
      ctx.arc(sx + r * 0.28, sy + r * 0.08, r * 0.1, 0, Math.PI * 2);
      ctx.fill();

      // Blinking happy cartoon eyes
      if (blinking) {
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sx - r * 0.22, sy - r * 0.05);
        ctx.lineTo(sx - r * 0.08, sy - r * 0.05);
        ctx.moveTo(sx + r * 0.08, sy - r * 0.05);
        ctx.lineTo(sx + r * 0.22, sy - r * 0.05);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#291507';
        ctx.beginPath();
        ctx.arc(sx - r * 0.15, sy - r * 0.05, r * 0.095, 0, Math.PI * 2);
        ctx.arc(sx + r * 0.15, sy - r * 0.05, r * 0.095, 0, Math.PI * 2);
        ctx.fill();
        // Cute eye shine
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(sx - r * 0.18, sy - r * 0.08, r * 0.035, 0, Math.PI * 2);
        ctx.arc(sx + r * 0.12, sy - r * 0.08, r * 0.035, 0, Math.PI * 2);
        ctx.fill();
      }
      // Big joyful smile
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(sx, sy + r * 0.04, r * 0.15, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    } else if (type === 'storm') {
      // ANIMATED CRACKLING CARTOON STORM CLOUD
      const sx = cx + kickX;
      const sy = cy + kickY + floatY;

      // Animated crackling aura ring
      if (level >= 2) {
        ctx.strokeStyle = 'rgba(129, 140, 248, 0.8)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, sy, r * 0.86, this.time * 2.8, this.time * 2.8 + Math.PI * 1.4);
        ctx.stroke();
      }

      this._drawCloudSilhouette(ctx, sx, sy, r, level === 3 ? '#818cf8' : '#a5b4fc', '#1e1b4b');

      // Animated bobbing cartoon lightning bolt
      const zapPop = 1 + Math.sin(this.time * 12 + idlePhase) * 0.12;
      ctx.save();
      ctx.translate(sx, sy + r * 0.38);
      ctx.scale(zapPop, zapPop);
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(r * 0.04, -r * 0.22);
      ctx.lineTo(-r * 0.18, r * 0.08);
      ctx.lineTo(r * 0.02, r * 0.08);
      ctx.lineTo(-r * 0.08, r * 0.36);
      ctx.lineTo(r * 0.22, -r * 0.02);
      ctx.lineTo(r * 0.04, -r * 0.02);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Fierce grumpy cartoon eyes + angled brows
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#1e1b4b';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(sx - r * 0.16, sy - r * 0.05, r * 0.12, 0, Math.PI * 2);
      ctx.arc(sx + r * 0.16, sy - r * 0.05, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath();
      ctx.arc(sx - r * 0.14, sy - r * 0.04, r * 0.055, 0, Math.PI * 2);
      ctx.arc(sx + r * 0.14, sy - r * 0.04, r * 0.055, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1e1b4b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(sx - r * 0.28, sy - r * 0.2);
      ctx.lineTo(sx - r * 0.05, sy - r * 0.12);
      ctx.moveTo(sx + r * 0.28, sy - r * 0.2);
      ctx.lineTo(sx + r * 0.05, sy - r * 0.12);
      ctx.stroke();
    } else if (type === 'rex') {
      // ANIMATED CARTOON SWISHASAURUS REX VOLCANIC DRAKE
      ctx.save();
      ctx.translate(cx + kickX, cy + kickY);
      ctx.rotate(aimAngle);

      if (level >= 2) {
        ctx.fillStyle = level === 3 ? 'rgba(249, 115, 22, 0.38)' : 'rgba(251, 146, 60, 0.26)';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }

      // Wagging volcanic dorsal fin tail
      const wag = Math.sin(idlePhase * 1.5) * r * 0.16;
      ctx.fillStyle = '#f97316';
      ctx.strokeStyle = '#431407';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-r * 0.82, wag);
      ctx.lineTo(-r * 0.35, -r * 0.56);
      ctx.lineTo(-r * 0.05, -r * 0.2);
      ctx.lineTo(-r * 0.05, r * 0.2);
      ctx.lineTo(-r * 0.35, r * 0.56);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Chunky slate-blue drake head
      ctx.fillStyle = '#3b4d63';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(r * 0.1, 0, r * 0.65, r * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glowing molten lava horns
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.12, -r * 0.24);
      ctx.lineTo(-r * 0.55, -r * 0.56);
      ctx.moveTo(-r * 0.12, r * 0.24);
      ctx.lineTo(-r * 0.55, r * 0.56);
      ctx.stroke();

      // Fierce glowing yellow cartoon eyes
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#431407';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(r * 0.22, -r * 0.18, r * 0.13, 0, Math.PI * 2);
      ctx.arc(r * 0.22, r * 0.18, r * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Fire breath glow at snout
      const flameR = r * (0.16 + recoil * 0.22 + Math.sin(this.time * 14) * 0.03);
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.arc(r * 0.66, 0, flameR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(r * 0.66, 0, flameR * 0.55, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  _drawAttacker(ctx, u, ox, oy, ts) {
    const cx = ox + u.x * ts;
    const cy = oy + u.y * ts;
    const r = u.radius * ts;
    const bob = Math.abs(Math.sin(u.animPhase)) * (-ts * 0.11); // bouncy cartoon hop!
    const wobble = Math.sin(u.animPhase) * 0.1;
    const angle = Math.atan2(u.vy, u.vx);

    ctx.save();

    // Animated water wake ripple beneath swimmer
    const wakeR = r * (0.95 + ((this.time * 2 + u.id * 0.3) % 0.5));
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(cx - u.vx * r * 0.35, cy - u.vy * r * 0.35 + r * 0.3, wakeR * 0.75, wakeR * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Soft cartoon ground shadow
    ctx.fillStyle = 'rgba(7, 25, 42, 0.34)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.58, r * 0.88, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    // Upgraded Tier Aura (Tier 2+ glows golden/fiery!)
    if (u.tier >= 2) {
      const auraColor = u.tier >= 4 ? 'rgba(249, 115, 22, 0.42)' : 'rgba(250, 204, 21, 0.34)';
      const rimColor = u.tier >= 4 ? '#fb923c' : '#fde047';
      ctx.fillStyle = auraColor;
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(cx, cy + bob, r * 1.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Slowed chill aura
    if (u.slowTimer > 0) {
      ctx.strokeStyle = '#7dd3fc';
      ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy + bob, r * 1.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.translate(cx, cy + bob);
    ctx.rotate(wobble);

    if (u.type === 'fry') {
      // ADORABLE BOUNCY CARTOON SWISHFISH SCOUT FRY
      ctx.save();
      ctx.rotate(angle - Math.PI / 2);
      const wag = Math.sin(u.animPhase * 1.8) * r * 0.35;

      // Tail fin
      ctx.fillStyle = '#64748b';
      ctx.strokeStyle = '#172533';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.5);
      ctx.lineTo(-r * 0.42 + wag, -r * 1.2);
      ctx.lineTo(r * 0.42 + wag, -r * 1.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Chunky body
      ctx.fillStyle = u.hitFlash > 0 ? '#ffffff' : '#809bb2';
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.82, r * 0.94, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Soft cream belly
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.1, r * 0.46, r * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();

      // Pinkish hippo snout (classic Swish!)
      ctx.fillStyle = '#fbd5c8';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.64, r * 0.56, r * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Big expressive cartoon eyes (wide O_O when hit!)
      const eyeR = u.hitFlash > 0 ? r * 0.22 : r * 0.17;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#172533';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(-r * 0.26, r * 0.28, eyeR, 0, Math.PI * 2);
      ctx.arc(r * 0.26, r * 0.28, eyeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-r * 0.26, r * 0.31, r * 0.08, 0, Math.PI * 2);
      ctx.arc(r * 0.26, r * 0.31, r * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (u.type === 'brute') {
      // CHUNKY CARTOON WISHE BRUTE CRYSTAL CART
      ctx.fillStyle = u.hitFlash > 0 ? '#ffffff' : '#92400e';
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.roundRect(-r * 0.94, -r * 0.85, r * 1.88, r * 1.7, r * 0.42);
      ctx.fill();
      ctx.stroke();

      // Golden rim + sparkling Wishe crystal
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.roundRect(-r * 0.72, -r * 0.64, r * 1.44, r * 1.28, r * 0.3);
      ctx.fill();

      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.62);
      ctx.lineTo(r * 0.48, 0);
      ctx.lineTo(0, r * 0.62);
      ctx.lineTo(-r * 0.48, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cute stern Wishe eyes
      ctx.fillStyle = '#fffbeb';
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(-r * 0.48, -r * 0.16, r * 0.96, r * 0.36, r * 0.14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1c1917';
      ctx.beginPath();
      ctx.arc(-r * 0.22, 0.02 * r, r * 0.11, 0, Math.PI * 2);
      ctx.arc(r * 0.22, 0.02 * r, r * 0.11, 0, Math.PI * 2);
      ctx.fill();
    } else if (u.type === 'rider') {
      // SLEEK BIOLUMINESCENT MOA MOA DASHER
      ctx.save();
      ctx.rotate(angle - Math.PI / 2);
      const swish = Math.sin(u.animPhase * 1.9) * r * 0.38;

      ctx.fillStyle = '#22d3ee';
      ctx.strokeStyle = '#083344';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.55);
      ctx.lineTo(-r * 0.38 + swish, -r * 1.38);
      ctx.lineTo(swish * 0.5, -r * 1.08);
      ctx.lineTo(r * 0.38 + swish, -r * 1.38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = u.hitFlash > 0 ? '#ffffff' : '#1e293b';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.82, r * 0.98, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glowing swept-back aqua horns
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.36, r * 0.18);
      ctx.lineTo(-r * 0.98, -r * 0.45);
      ctx.moveTo(r * 0.36, r * 0.18);
      ctx.lineTo(r * 0.98, -r * 0.45);
      ctx.stroke();

      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(-r * 0.26, r * 0.42, r * 0.17, 0, Math.PI * 2);
      ctx.arc(r * 0.26, r * 0.42, r * 0.17, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (u.type === 'boss') {
      // COLOSSAL CROWNED KING TITAN BOSS (-3 LIVES!)
      const pulse = 1 + Math.sin(this.time * 7) * 0.06;
      ctx.scale(pulse, pulse);

      // Fiery boss power ring
      ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Crimson-volcanic armored Titan body
      ctx.fillStyle = u.hitFlash > 0 ? '#ffffff' : '#b91c1c';
      ctx.strokeStyle = '#1c0a0a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-r * 0.92, -r * 0.86, r * 1.84, r * 1.72, r * 0.48);
      ctx.fill();
      ctx.stroke();

      // Molten gold chest plate
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.12, r * 0.56, r * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();

      // Fierce glowing boss eyes
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#450a0a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(-r * 0.3, -r * 0.08, r * 0.18, 0, Math.PI * 2);
      ctx.arc(r * 0.3, -r * 0.08, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.arc(-r * 0.28, -r * 0.06, r * 0.07, 0, Math.PI * 2);
      ctx.arc(r * 0.28, -r * 0.06, r * 0.07, 0, Math.PI * 2);
      ctx.fill();

      // Shiny Golden Boss Crown on top!
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-r * 0.52, -r * 0.65);
      ctx.lineTo(-r * 0.62, -r * 1.18);
      ctx.lineTo(-r * 0.2, -r * 0.92);
      ctx.lineTo(0, -r * 1.28);
      ctx.lineTo(r * 0.2, -r * 0.92);
      ctx.lineTo(r * 0.62, -r * 1.18);
      ctx.lineTo(r * 0.52, -r * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();

    // Crisp Cartoon Health Bar above attacker (extra big for Boss!)
    const hpRatio = Math.max(0, Math.min(1, u.hp / u.maxHp));
    if (hpRatio < 0.999 || u.type !== 'fry') {
      const bw = u.isBoss ? Math.max(36, r * 2.5) : Math.max(22, r * 2.25);
      const bh = u.isBoss ? 6 : 4.2;
      const bx = cx - bw / 2;
      const by = cy - r * (u.isBoss ? 1.55 : 1.38) + bob;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(bx - 1.2, by - 1.2, bw + 2.4, bh + 2.4, 3);
      ctx.fill();
      ctx.fillStyle = u.isBoss ? '#f97316' : hpRatio > 0.55 ? '#4ade80' : hpRatio > 0.28 ? '#facc15' : '#ef4444';
      ctx.beginPath();
      ctx.roundRect(bx, by, bw * hpRatio, bh, 2);
      ctx.fill();
    }
  }

  _drawProjectile(ctx, p, ox, oy, ts) {
    const px = ox + p.x * ts;
    const py = oy + p.y * ts;
    ctx.save();
    if (p.towerType === 'coral') {
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(4, ts * 0.14), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (p.towerType === 'storm') {
      ctx.fillStyle = '#c4b5fd';
      ctx.strokeStyle = '#312e81';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(5, ts * 0.18), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(px, py, Math.max(2.2, ts * 0.08), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.towerType === 'rex') {
      const rad = Math.max(6, ts * 0.22);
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
