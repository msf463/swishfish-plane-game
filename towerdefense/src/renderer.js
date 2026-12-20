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
  lagoon: {
    waterTop: '#16c0de',
    waterBot: '#0a89ab',
    tileLight: 'rgba(255, 255, 255, 0.11)',
    tileDark: 'rgba(6, 72, 102, 0.10)',
    gridLine: 'rgba(255, 253, 245, 0.16)',
    frameBorder: '#fde68a',
    rockFill: '#f3dcb0',
    rockRim: '#785a37',
    rockTop: '#4ade80',
    currentFill: '#0284c7',
    currentSwirl: '#e0f2fe',
    pathColor: 'rgba(254, 249, 195, 0.52)',
  },
  reef: {
    waterTop: '#14b8a6',
    waterBot: '#0f766e',
    tileLight: 'rgba(240, 253, 250, 0.11)',
    tileDark: 'rgba(4, 47, 46, 0.11)',
    gridLine: 'rgba(204, 251, 241, 0.16)',
    frameBorder: '#99f6e4',
    rockFill: '#e8cfa6',
    rockRim: '#785a3c',
    rockTop: '#34d399',
    currentFill: '#0d9488',
    currentSwirl: '#ccfbf1',
    pathColor: 'rgba(254, 243, 199, 0.52)',
  },
  deep: {
    waterTop: '#0ea5e9',
    waterBot: '#075985',
    tileLight: 'rgba(224, 242, 254, 0.10)',
    tileDark: 'rgba(7, 36, 62, 0.13)',
    gridLine: 'rgba(186, 230, 253, 0.15)',
    frameBorder: '#7dd3fc',
    rockFill: '#94a3b8',
    rockRim: '#334155',
    rockTop: '#2dd4bf',
    currentFill: '#0369a1',
    currentSwirl: '#bae6fd',
    pathColor: 'rgba(165, 243, 252, 0.52)',
  },
  twilight: {
    waterTop: '#1d4ed8',
    waterBot: '#172554',
    tileLight: 'rgba(103, 232, 249, 0.09)',
    tileDark: 'rgba(2, 6, 23, 0.18)',
    gridLine: 'rgba(103, 232, 249, 0.14)',
    frameBorder: '#67e8f9',
    rockFill: '#64748b',
    rockRim: '#1e293b',
    rockTop: '#22d3ee',
    currentFill: '#1e3a8a',
    currentSwirl: '#67e8f9',
    pathColor: 'rgba(103, 232, 249, 0.55)',
  },
  volcanic: {
    waterTop: '#4c1d3d',
    waterBot: '#271324',
    tileLight: 'rgba(253, 186, 116, 0.08)',
    tileDark: 'rgba(15, 8, 18, 0.20)',
    gridLine: 'rgba(251, 146, 60, 0.16)',
    frameBorder: '#fb923c',
    rockFill: '#57534e',
    rockRim: '#1c1917',
    rockTop: '#f97316',
    currentFill: '#9a3412',
    currentSwirl: '#fde047',
    pathColor: 'rgba(253, 224, 71, 0.55)',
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

    // Ambient cartoon sparkles & bubbles
    this.ambientBubbles = Array.from({ length: 14 }, (_, i) => ({
      x: (i * 0.173) % 1,
      y: (i * 0.291) % 1,
      r: 2 + (i % 4),
      spd: 0.03 + (i % 5) * 0.012,
      wobble: i * 1.1,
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
    const palette = BIOME_PALETTES[map.biome] || BIOME_PALETTES.lagoon;

    // 1. Cheerful sunlit ocean backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, 0, this.height);
    bgGrad.addColorStop(0, palette.waterTop);
    bgGrad.addColorStop(1, palette.waterBot);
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

    this._drawOceanWavesAndBubbles(ctx);

    const ts = this.tileSize;
    const ox = this.offsetX;
    const oy = this.offsetY;
    const boardW = ts * GRID_COLS;
    const boardH = ts * GRID_ROWS;

    // Chunky cartoon shoreline board frame
    ctx.save();
    ctx.fillStyle = 'rgba(7, 25, 42, 0.32)';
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

    // 2. Grid, Spawn Gate, Goal Sanctuary, Animated Islands & Whirlpools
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
      showProjected ? 'rgba(255,255,255,0.20)' : palette.pathColor,
      false
    );

    if (showProjected) {
      this._drawPathLines(ctx, uiState.hoverPreview.previewPaths, ox, oy, ts, '#4ade80', true);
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

    // 11. Floating Comic Popups
    for (let i = 0; i < board.popups.length; i++) {
      this._drawPopup(ctx, board.popups[i], ox, oy, ts);
    }

    // 12. Leak red border pulse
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

  _drawOceanWavesAndBubbles(ctx) {
    ctx.save();
    // Playful cartoon wave ribbons
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.11)';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    const t = this.time * 1.15;
    for (let i = 0; i < 6; i++) {
      const y = ((i * 92 + t * 14) % (this.height + 60)) - 30;
      ctx.beginPath();
      for (let x = 0; x <= this.width; x += 24) {
        const wy = y + Math.sin(x * 0.03 + t + i * 1.5) * 6;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }

    // Rising translucent water bubbles & sun glints
    for (let i = 0; i < this.ambientBubbles.length; i++) {
      const b = this.ambientBubbles[i];
      const by = ((b.y - this.time * b.spd) % 1 + 1) % 1;
      const bx = b.x * this.width + Math.sin(this.time * 1.8 + b.wobble) * 8;
      const py = by * this.height;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.beginPath();
      ctx.arc(bx, py, b.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawGrid(ctx, map, palette, ox, oy, ts) {
    const islandImg = this.assets ? this.assets.get(map.islandSprite) : null;

    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const x = ox + c * ts;
        const y = oy + r * ts;
        const tile = map.grid[r][c];

        ctx.fillStyle = (r + c) % 2 === 0 ? palette.tileLight : palette.tileDark;
        ctx.fillRect(x, y, ts, ts);

        if (tile === TILE.SPAWN) {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.36)';
          ctx.fillRect(x, y, ts, ts);
          ctx.strokeStyle = 'rgba(224, 242, 254, 0.72)';
          ctx.lineWidth = 1.4;
          ctx.strokeRect(x + 1, y + 1, ts - 2, ts - 2);

          // Bouncy double cartoon entry chevron
          const bob = Math.sin(this.time * 5.2 + c * 0.8) * 3;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.6;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(x + ts * 0.28, y + ts * 0.32 + bob);
          ctx.lineTo(x + ts * 0.5, y + ts * 0.58 + bob);
          ctx.lineTo(x + ts * 0.72, y + ts * 0.32 + bob);
          ctx.stroke();
        } else if (tile === TILE.GOAL) {
          ctx.fillStyle = 'rgba(250, 204, 21, 0.34)';
          ctx.fillRect(x, y, ts, ts);
          ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x + 1, y + 1, ts - 2, ts - 2);

          // Sparkling golden star crest
          const pulse = 0.88 + Math.sin(this.time * 4.2 + c) * 0.14;
          ctx.fillStyle = `rgba(254, 240, 138, ${0.82 * pulse})`;
          ctx.beginPath();
          ctx.moveTo(x + ts * 0.5, y + ts * 0.2);
          ctx.lineTo(x + ts * 0.72, y + ts * 0.5);
          ctx.lineTo(x + ts * 0.5, y + ts * 0.8);
          ctx.lineTo(x + ts * 0.28, y + ts * 0.5);
          ctx.closePath();
          ctx.fill();
        } else if (tile === TILE.ROCK) {
          this._drawRockTile(ctx, x, y, ts, palette, islandImg, c, r, map.biome);
        } else if (tile === TILE.CURRENT) {
          this._drawCurrentTile(ctx, x, y, ts, palette, c, r);
        } else {
          ctx.strokeStyle = palette.gridLine;
          ctx.lineWidth = 0.8;
          ctx.strokeRect(x + 0.4, y + 0.4, ts - 0.8, ts - 0.8);
        }
      }
    }

    // Crisp cartoon GOAL LINE pill badge
    ctx.save();
    const labelFont = Math.max(9, Math.floor(ts * 0.30));
    ctx.font = `900 ${labelFont}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    const gx = ox + (GRID_COLS * ts) / 2;
    const gy = oy + (GRID_ROWS - 0.5) * ts;
    const gw = ctx.measureText('★ GOAL ★').width + 12;
    ctx.fillStyle = 'rgba(13, 37, 63, 0.82)';
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.4;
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

  _drawRockTile(ctx, x, y, ts, palette, islandImg, c, r, biome) {
    const cx = x + ts / 2;
    const cy = y + ts / 2;
    const foamPulse = Math.sin(this.time * 3.0 + c * 1.2 + r * 0.9) * 1.8;
    const pad = ts * 0.06;

    // Animated pulsing white cartoon sea-foam surf ring
    ctx.fillStyle = biome === 'volcanic' ? 'rgba(251, 146, 60, 0.28)' : 'rgba(224, 242, 254, 0.36)';
    ctx.beginPath();
    ctx.arc(cx, cy, ts * 0.46 + foamPulse * 0.45, 0, Math.PI * 2);
    ctx.fill();

    if (islandImg) {
      const bob = Math.sin(this.time * 2.2 + c + r) * 0.8;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x + pad, y + pad + bob, ts - pad * 2, ts - pad * 2, ts * 0.28);
      ctx.clip();
      ctx.drawImage(islandImg, x + pad - 1, y + pad - 1 + bob, ts - pad * 2 + 2, ts - pad * 2 + 2);
      ctx.restore();

      ctx.strokeStyle = 'rgba(23, 37, 51, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(x + pad, y + pad + bob, ts - pad * 2, ts - pad * 2, ts * 0.28);
      ctx.stroke();
      return;
    }

    // Fallback chunky cartoon island
    ctx.fillStyle = palette.rockFill;
    ctx.strokeStyle = '#172533';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x + pad, y + pad, ts - pad * 2, ts - pad * 2, ts * 0.3);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = palette.rockTop;
    ctx.beginPath();
    ctx.arc(cx - ts * 0.08, cy - ts * 0.06, ts * 0.23, 0, Math.PI * 2);
    ctx.arc(cx + ts * 0.12, cy + ts * 0.08, ts * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawCurrentTile(ctx, x, y, ts, palette, c, r) {
    const cx = x + ts / 2;
    const cy = y + ts / 2;
    ctx.fillStyle = palette.currentFill;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, ts - 4, ts - 4, ts * 0.28);
    ctx.fill();
    ctx.stroke();

    // Brisk spinning cartoon whirlpool
    const rot = this.time * 3.4 + (c + r) * 0.7;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.strokeStyle = palette.currentSwirl;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, ts * 0.28, 0, Math.PI * 1.35);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, ts * 0.14, Math.PI * 0.7, Math.PI * 2.0);
    ctx.stroke();
    ctx.restore();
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
    ctx.fillStyle = palette.waterBot;
    ctx.fillRect(0, 0, w, h);

    const cw = w / GRID_COLS;
    const ch = h / GRID_ROWS;

    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const t = map.grid[r][c];
        if (t === TILE.ROCK) {
          ctx.fillStyle = '#fde68a';
          ctx.fillRect(c * cw, r * ch, cw, ch);
        } else if (t === TILE.CURRENT) {
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(c * cw, r * ch, cw, ch);
        } else if (t === TILE.SPAWN) {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.6)';
          ctx.fillRect(c * cw, r * ch, cw, ch);
        } else if (t === TILE.GOAL) {
          ctx.fillStyle = 'rgba(250, 204, 21, 0.72)';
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
