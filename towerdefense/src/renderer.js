// SwishFish Maze Wars — 60fps HiDPI HTML5 Canvas Renderer + Live Mini-Map
// Styled after Swishfish watercolor & sepia-ink character sheets + tropical archipelago palette.

import { GRID_COLS, GRID_ROWS, TILE, TOWERS, ATTACKERS, getTowerLevelStats } from './constants.js';

// Safari < 15.4 roundRect polyfill (matches existing SwishFish Plane Game compatibility)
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
    waterTop: '#0ca5c4',
    waterBot: '#08799c',
    tileLight: 'rgba(255, 253, 245, 0.085)',
    tileDark: 'rgba(6, 56, 82, 0.095)',
    gridLine: 'rgba(255, 253, 245, 0.13)',
    rockFill: '#e8d2a6',
    rockRim: '#8c6d46',
    rockTop: '#64a353',
    currentFill: '#0369a1',
    currentSwirl: '#7dd3fc',
    pathColor: 'rgba(254, 249, 195, 0.42)',
  },
  reef: {
    waterTop: '#0d9488',
    waterBot: '#115e59',
    tileLight: 'rgba(240, 253, 250, 0.08)',
    tileDark: 'rgba(4, 47, 46, 0.11)',
    gridLine: 'rgba(204, 251, 241, 0.13)',
    rockFill: '#d6bfa0',
    rockRim: '#785a3c',
    rockTop: '#4d9a6a',
    currentFill: '#0f766e',
    currentSwirl: '#5eead4',
    pathColor: 'rgba(254, 243, 199, 0.42)',
  },
  deep: {
    waterTop: '#0c6990',
    waterBot: '#0a3b5c',
    tileLight: 'rgba(186, 230, 253, 0.075)',
    tileDark: 'rgba(7, 26, 46, 0.13)',
    gridLine: 'rgba(186, 230, 253, 0.12)',
    rockFill: '#78909c',
    rockRim: '#37474f',
    rockTop: '#26a69a',
    currentFill: '#075985',
    currentSwirl: '#38bdf8',
    pathColor: 'rgba(165, 243, 252, 0.42)',
  },
  twilight: {
    waterTop: '#163b63',
    waterBot: '#0b1e3b',
    tileLight: 'rgba(103, 232, 249, 0.07)',
    tileDark: 'rgba(2, 6, 23, 0.16)',
    gridLine: 'rgba(103, 232, 249, 0.12)',
    rockFill: '#475569',
    rockRim: '#1e293b',
    rockTop: '#0891b2',
    currentFill: '#0e3a5c',
    currentSwirl: '#22d3ee',
    pathColor: 'rgba(103, 232, 249, 0.45)',
  },
  volcanic: {
    waterTop: '#2e293b',
    waterBot: '#1b1521',
    tileLight: 'rgba(253, 186, 116, 0.065)',
    tileDark: 'rgba(15, 10, 18, 0.18)',
    gridLine: 'rgba(251, 146, 60, 0.13)',
    rockFill: '#44403c',
    rockRim: '#1c1917',
    rockTop: '#ea580c',
    currentFill: '#7c2d12',
    currentSwirl: '#fb923c',
    pathColor: 'rgba(253, 224, 71, 0.45)',
  },
};

export class GameRenderer {
  constructor(mainCanvas, miniCanvas, assets) {
    this.canvas = mainCanvas;
    this.ctx = mainCanvas.getContext('2d');
    this.miniCanvas = miniCanvas;
    this.miniCtx = miniCanvas ? miniCanvas.getContext('2d') : null;
    this.assets = assets;

    // Layout metrics in CSS pixels
    this.width = 360;
    this.height = 500;
    this.tileSize = 26;
    this.offsetX = 0;
    this.offsetY = 0;
    this.dpr = 1;

    this.time = 0;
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

    // Fit 13x18 grid cleanly with crisp padding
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
      const mw = 54;
      const mh = 74;
      this.miniCanvas.width = Math.round(mw * dpr);
      this.miniCanvas.height = Math.round(mh * dpr);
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

    // 1. Background ocean around board
    const bgGrad = ctx.createLinearGradient(0, 0, 0, this.height);
    bgGrad.addColorStop(0, palette.waterTop);
    bgGrad.addColorStop(1, palette.waterBot);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle animated ocean caustics shimmer
    this._drawOceanCaustics(ctx, palette);

    const ts = this.tileSize;
    const ox = this.offsetX;
    const oy = this.offsetY;
    const boardW = ts * GRID_COLS;
    const boardH = ts * GRID_ROWS;

    // Board parchment-ink outer frame
    ctx.save();
    ctx.fillStyle = 'rgba(7, 25, 42, 0.34)';
    ctx.beginPath();
    ctx.roundRect(ox - 4, oy - 4, boardW + 8, boardH + 8, 10);
    ctx.fill();
    ctx.strokeStyle = uiState.viewingEnemy ? 'rgba(251, 146, 60, 0.85)' : 'rgba(255, 251, 235, 0.38)';
    ctx.lineWidth = uiState.viewingEnemy ? 2.5 : 1.5;
    ctx.stroke();
    ctx.restore();

    // Clip to board interior
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(ox, oy, boardW, boardH, 7);
    ctx.clip();

    // 2. Draw Grid Tiles, Spawn Zone, Goal Line, and Terrain Obstacles
    this._drawGrid(ctx, map, palette, ox, oy, ts);

    // 3. Draw Live Subtle Path Preview Line(s)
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
      showProjected ? 'rgba(255,255,255,0.16)' : palette.pathColor,
      false
    );

    if (showProjected) {
      this._drawPathLines(ctx, uiState.hoverPreview.previewPaths, ox, oy, ts, 'rgba(74, 222, 128, 0.85)', true);
    }

    // 4. Draw Selected Tower Range Ring (underneath towers)
    if (!uiState.viewingEnemy && uiState.selectedTowerId) {
      const sel = sim.getTowerById(0, uiState.selectedTowerId);
      if (sel) {
        const st = getTowerLevelStats(sel.type, sel.level);
        this._drawRangeCircle(ctx, ox + sel.x * ts, oy + sel.y * ts, st.range * ts, TOWERS[sel.type].color, true);
      }
    }

    // 5. Draw Towers
    for (let i = 0; i < board.towers.length; i++) {
      const t = board.towers[i];
      const isSelected = !uiState.viewingEnemy && uiState.selectedTowerId === t.id;
      this._drawTower(ctx, t, ox, oy, ts, isSelected);
    }

    // 6. Draw Ghost Placement Preview (only on Human base when building)
    if (!uiState.viewingEnemy && uiState.selectedBuildType && uiState.hoverTile) {
      this._drawGhostPlacement(ctx, uiState, board, ox, oy, ts);
    }

    // 7. Draw Invalid Placement Red Flash
    if (uiState.invalidFlash && uiState.invalidFlash.timer > 0 && !uiState.viewingEnemy) {
      const f = uiState.invalidFlash;
      const alpha = Math.min(1, f.timer / 0.45);
      const fx = ox + f.col * ts;
      const fy = oy + f.row * ts;
      ctx.fillStyle = `rgba(239, 68, 68, ${0.52 * alpha})`;
      ctx.fillRect(fx + 1, fy + 1, ts - 2, ts - 2);
      ctx.strokeStyle = `rgba(254, 202, 202, ${0.95 * alpha})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(fx + 5, fy + 5);
      ctx.lineTo(fx + ts - 5, fy + ts - 5);
      ctx.moveTo(fx + ts - 5, fy + 5);
      ctx.lineTo(fx + 5, fy + ts - 5);
      ctx.stroke();
    }

    // 8. Draw Attackers (sorted slightly by y for clean depth overlap)
    const sortedAttackers = board.attackers.slice().sort((a, b) => a.y - b.y);
    for (let i = 0; i < sortedAttackers.length; i++) {
      this._drawAttacker(ctx, sortedAttackers[i], ox, oy, ts);
    }

    // 9. Draw Projectiles
    for (let i = 0; i < board.projectiles.length; i++) {
      this._drawProjectile(ctx, board.projectiles[i], ox, oy, ts);
    }

    // 10. Draw Visual Effects (build ripples, storm AoE rings, Rex explosions, leaks)
    for (let i = 0; i < board.effects.length; i++) {
      this._drawEffect(ctx, board.effects[i], ox, oy, ts);
    }

    // 11. Draw Floating Popups (damage, gold bounties, income, -1 life)
    for (let i = 0; i < board.popups.length; i++) {
      this._drawPopup(ctx, board.popups[i], ox, oy, ts);
    }

    // 12. Leak red vignette pulse
    if (board.leakFlashTimer > 0) {
      const a = Math.min(0.45, board.leakFlashTimer * 0.7);
      ctx.strokeStyle = `rgba(239, 68, 68, ${a * 1.8})`;
      ctx.lineWidth = 10;
      ctx.strokeRect(ox, oy, boardW, boardH);
    }

    // 13. Enemy View subtle corner watermark tint
    if (uiState.viewingEnemy) {
      ctx.fillStyle = 'rgba(251, 146, 60, 0.06)';
      ctx.fillRect(ox, oy, boardW, boardH);
    }

    ctx.restore(); // end board clip
    ctx.restore(); // end dpr scale

    // 14. Render Live Mini-Map of the OTHER base
    if (this.miniCtx) {
      const miniPlayerId = uiState.viewingEnemy ? 0 : 1;
      this._renderMiniMap(sim.boards[miniPlayerId], map, palette, uiState.viewingEnemy);
    }
  }

  _drawOceanCaustics(ctx, palette) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1.5;
    const t = this.time * 0.8;
    for (let i = 0; i < 7; i++) {
      const y = ((i * 78 + t * 14) % (this.height + 60)) - 30;
      ctx.beginPath();
      for (let x = 0; x <= this.width; x += 28) {
        const wy = y + Math.sin(x * 0.025 + t + i * 1.4) * 7;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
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

        // Checkerboard water base
        ctx.fillStyle = (r + c) % 2 === 0 ? palette.tileLight : palette.tileDark;
        ctx.fillRect(x, y, ts, ts);

        if (tile === TILE.SPAWN) {
          // Spawn Zone portal tile
          ctx.fillStyle = 'rgba(56, 189, 248, 0.34)';
          ctx.fillRect(x, y, ts, ts);
          ctx.strokeStyle = 'rgba(186, 230, 253, 0.65)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, y + 0.5, ts - 1, ts - 1);

          // Animated downward entry chevron
          const bob = Math.sin(this.time * 4.5 + c * 0.7) * 2.2;
          ctx.strokeStyle = '#e0f2fe';
          ctx.lineWidth = 2;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(x + ts * 0.28, y + ts * 0.36 + bob);
          ctx.lineTo(x + ts * 0.5, y + ts * 0.64 + bob);
          ctx.lineTo(x + ts * 0.72, y + ts * 0.36 + bob);
          ctx.stroke();
        } else if (tile === TILE.GOAL) {
          // Goal Line golden Swishfish sanctuary
          ctx.fillStyle = 'rgba(250, 204, 21, 0.30)';
          ctx.fillRect(x, y, ts, ts);
          ctx.strokeStyle = 'rgba(254, 240, 138, 0.72)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, y + 0.5, ts - 1, ts - 1);

          // Subtle golden diamond crest
          const pulse = 0.85 + Math.sin(this.time * 3.5 + c) * 0.15;
          ctx.fillStyle = `rgba(254, 240, 138, ${0.75 * pulse})`;
          ctx.beginPath();
          ctx.moveTo(x + ts * 0.5, y + ts * 0.24);
          ctx.lineTo(x + ts * 0.72, y + ts * 0.5);
          ctx.lineTo(x + ts * 0.5, y + ts * 0.76);
          ctx.lineTo(x + ts * 0.28, y + ts * 0.5);
          ctx.closePath();
          ctx.fill();
        } else if (tile === TILE.ROCK) {
          this._drawRockTile(ctx, x, y, ts, palette, islandImg, c, r, map.biome);
        } else if (tile === TILE.CURRENT) {
          this._drawCurrentTile(ctx, x, y, ts, palette, c, r);
        } else {
          // Subtle buildable grid outline
          ctx.strokeStyle = palette.gridLine;
          ctx.lineWidth = 0.7;
          ctx.strokeRect(x + 0.35, y + 0.35, ts - 0.7, ts - 0.7);
        }
      }
    }

    // Crisp GOAL LINE pill label
    ctx.save();
    const labelFont = Math.max(8, Math.floor(ts * 0.34));
    ctx.font = `900 ${labelFont}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    const gx = ox + (GRID_COLS * ts) / 2;
    const gy = oy + (GRID_ROWS - 0.5) * ts;
    const gw = ctx.measureText('GOAL LINE').width + 10;
    ctx.fillStyle = 'rgba(13, 37, 63, 0.72)';
    ctx.beginPath();
    ctx.roundRect(gx - gw / 2, gy - labelFont * 0.68, gw, labelFont * 1.36, 5);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef08a';
    ctx.fillText('GOAL LINE', gx, gy + 0.5);
    ctx.restore();
  }

  _drawRockTile(ctx, x, y, ts, palette, islandImg, c, r, biome) {
    const cx = x + ts / 2;
    const cy = y + ts / 2;
    const pad = ts * 0.07;

    // Shallow turquoise surf foam glow
    ctx.fillStyle = biome === 'volcanic' ? 'rgba(251, 146, 60, 0.22)' : 'rgba(186, 230, 253, 0.26)';
    ctx.beginPath();
    ctx.roundRect(x + 1, y + 1, ts - 2, ts - 2, ts * 0.28);
    ctx.fill();

    if (islandImg) {
      // Reuse actual Swishfish watercolor archipelago island sprite!
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x + pad, y + pad, ts - pad * 2, ts - pad * 2, ts * 0.24);
      ctx.clip();
      ctx.drawImage(islandImg, x + pad - 1, y + pad - 1, ts - pad * 2 + 2, ts - pad * 2 + 2);
      ctx.restore();

      ctx.strokeStyle = 'rgba(28, 39, 49, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(x + pad, y + pad, ts - pad * 2, ts - pad * 2, ts * 0.24);
      ctx.stroke();
      return;
    }

    // Fallback hand-inked watercolor reef/rock obstacle
    ctx.fillStyle = palette.rockFill;
    ctx.strokeStyle = palette.rockRim;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(x + pad, y + pad, ts - pad * 2, ts - pad * 2, ts * 0.26);
    ctx.fill();
    ctx.stroke();

    // Lush coral/palm crown or molten lava crack
    ctx.fillStyle = palette.rockTop;
    ctx.beginPath();
    ctx.arc(cx - ts * 0.08, cy - ts * 0.06, ts * 0.24, 0, Math.PI * 2);
    ctx.arc(cx + ts * 0.12, cy + ts * 0.08, ts * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawCurrentTile(ctx, x, y, ts, palette, c, r) {
    const cx = x + ts / 2;
    const cy = y + ts / 2;
    ctx.fillStyle = palette.currentFill;
    ctx.beginPath();
    ctx.roundRect(x + 1.5, y + 1.5, ts - 3, ts - 3, ts * 0.24);
    ctx.fill();

    // Animated whirlpool swirl
    const rot = this.time * 2.4 + (c + r) * 0.6;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.strokeStyle = palette.currentSwirl;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, ts * 0.26, 0, Math.PI * 1.35);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, ts * 0.13, Math.PI * 0.6, Math.PI * 1.9);
    ctx.stroke();
    ctx.restore();
  }

  _drawPathLines(ctx, paths, ox, oy, ts, strokeStyle, isProjected) {
    if (!paths || paths.length === 0) return;
    ctx.save();
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = isProjected ? Math.max(2.5, ts * 0.12) : Math.max(2, ts * 0.09);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([ts * 0.24, ts * 0.24]);
    ctx.lineDashOffset = -this.time * (isProjected ? 26 : 16);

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
    ctx.fillStyle = emphasized ? 'rgba(255, 253, 240, 0.14)' : 'rgba(255, 253, 240, 0.08)';
    ctx.beginPath();
    ctx.arc(cx, cy, radiusPx, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = color;
    ctx.globalAlpha = emphasized ? 0.78 : 0.55;
    ctx.lineWidth = emphasized ? 2 : 1.5;
    ctx.setLineDash([6, 4]);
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

    // Range preview circle
    const lv1 = def.levels[0];
    this._drawRangeCircle(
      ctx,
      cx,
      cy,
      lv1.range * ts,
      valid ? '#4ade80' : '#f87171',
      false
    );

    // Tile validity highlight
    ctx.save();
    ctx.fillStyle = valid ? 'rgba(74, 222, 128, 0.36)' : 'rgba(239, 68, 68, 0.42)';
    ctx.strokeStyle = valid ? '#86efac' : '#fca5a5';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x + 1, y + 1, ts - 2, ts - 2, 5);
    ctx.fill();
    ctx.stroke();

    // Ghost tower silhouette
    ctx.globalAlpha = valid ? 0.85 : 0.45;
    this._drawTowerSprite(ctx, uiState.selectedBuildType, 1, cx, cy, ts, 0, 0);

    // Path length delta badge (e.g. "+4" if extending maze!)
    if (valid && preview.pathLength > board.pathLength) {
      const delta = preview.pathLength - board.pathLength;
      ctx.globalAlpha = 1;
      const badgeText = `+${delta} path`;
      ctx.font = '800 10px -apple-system, BlinkMacSystemFont, sans-serif';
      const bw = ctx.measureText(badgeText).width + 10;
      const bx = Math.max(ox + 2, Math.min(ox + GRID_COLS * ts - bw - 2, cx - bw / 2));
      const by = Math.max(oy + 2, y - 18);
      ctx.fillStyle = 'rgba(20, 83, 45, 0.92)';
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, 15, 7);
      ctx.fill();
      ctx.fillStyle = '#bbf7d0';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, bx + bw / 2, by + 7.8);
    } else if (pathBlocked) {
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#fee2e2';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x + 6, y + 6);
      ctx.lineTo(x + ts - 6, y + ts - 6);
      ctx.moveTo(x + ts - 6, y + 6);
      ctx.lineTo(x + 6, y + ts - 6);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawTower(ctx, tower, ox, oy, ts, isSelected) {
    const cx = ox + tower.x * ts;
    const cy = oy + tower.y * ts;
    const popScale = 1 + Math.sin(tower.buildAnim * Math.PI) * 0.2;

    ctx.save();
    if (isSelected) {
      const pulse = 1 + Math.sin(this.time * 6) * 0.06;
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(ox + tower.col * ts + 1, oy + tower.row * ts + 1, ts - 2, ts - 2, 6);
      ctx.stroke();
      ctx.fillStyle = 'rgba(254, 240, 138, 0.2)';
      ctx.fill();
      ctx.translate(cx, cy);
      ctx.scale(pulse, pulse);
      ctx.translate(-cx, -cy);
    }

    if (tower.buildAnim > 0) {
      ctx.translate(cx, cy);
      ctx.scale(popScale, popScale);
      ctx.translate(-cx, -cy);
    }

    this._drawTowerSprite(ctx, tower.type, tower.level, cx, cy, ts, tower.aimAngle, tower.recoil);

    // Level stars / pips at bottom of tower tile
    if (tower.level > 1) {
      const starY = oy + (tower.row + 0.87) * ts;
      const count = tower.level;
      const spacing = Math.min(7, ts * 0.24);
      const startX = cx - ((count - 1) * spacing) / 2;
      for (let s = 0; s < count; s++) {
        ctx.fillStyle = tower.level === 3 ? '#fde047' : '#ffffff';
        ctx.strokeStyle = '#1c2731';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(startX + s * spacing, starY, Math.max(2, ts * 0.085), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawCloudSilhouette(ctx, sx, sy, r, fill, ink) {
    // Draw outer ink halo first, then clean puff fills on top so zero internal seam lines appear!
    const puffs = [
      { x: sx, y: sy - r * 0.14, rad: r * 0.44 },
      { x: sx - r * 0.34, y: sy + r * 0.08, rad: r * 0.32 },
      { x: sx + r * 0.34, y: sy + r * 0.08, rad: r * 0.32 },
      { x: sx, y: sy + r * 0.14, rad: r * 0.34 },
    ];
    ctx.fillStyle = ink;
    for (const p of puffs) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.rad + 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = fill;
    for (const p of puffs) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /**
   * Hand-inked Swishfish watercolor-storybook style tower sprites
   */
  _drawTowerSprite(ctx, type, level, cx, cy, ts, aimAngle, recoil) {
    const r = ts * 0.42;
    const kickX = -Math.cos(aimAngle) * recoil * ts * 0.08;
    const kickY = -Math.sin(aimAngle) * recoil * ts * 0.08;

    // Pedestal base (warm cream parchment-stone with sepia ink rim, gilded on Lv3)
    ctx.fillStyle = level === 3 ? '#fef3c7' : '#f3ead8';
    ctx.strokeStyle = level === 3 ? '#b45309' : '#1c2731';
    ctx.lineWidth = level === 3 ? 2 : 1.5;
    ctx.beginPath();
    ctx.roundRect(cx - r, cy - r, r * 2, r * 2, ts * 0.2);
    ctx.fill();
    ctx.stroke();

    if (type === 'coral') {
      // SUNNY CLOUD SHOOTER (ref_03 Sunny Cloud: warm golden puffs, cheerful face, sunbeams)
      const sx = cx + kickX;
      const sy = cy + kickY;
      if (level >= 2) {
        // Golden sunbeams behind cloud
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(this.time * 0.7);
        ctx.strokeStyle = level === 3 ? '#f59e0b' : '#fbbf24';
        ctx.lineWidth = level === 3 ? 2 : 1.4;
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55);
          ctx.lineTo(Math.cos(a) * r * 0.96, Math.sin(a) * r * 0.96);
          ctx.stroke();
        }
        ctx.restore();
      }

      this._drawCloudSilhouette(ctx, sx, sy, r, level === 3 ? '#fde047' : '#fef08a', '#78350f');

      // Rosy cheeks + cute storybook eyes & smile
      ctx.fillStyle = 'rgba(251, 146, 60, 0.55)';
      ctx.beginPath();
      ctx.arc(sx - r * 0.27, sy + r * 0.06, r * 0.09, 0, Math.PI * 2);
      ctx.arc(sx + r * 0.27, sy + r * 0.06, r * 0.09, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.arc(sx - r * 0.15, sy - r * 0.05, r * 0.08, 0, Math.PI * 2);
      ctx.arc(sx + r * 0.15, sy - r * 0.05, r * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(sx, sy + r * 0.04, r * 0.14, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    } else if (type === 'storm') {
      // STORM CLOUD TOWER (ref_03 Lightning/Rain Cloud: stormy indigo-plum puffs, fierce brows, yellow lightning)
      const sx = cx + kickX;
      const sy = cy + kickY;

      // Swirling chill aura for Lv2+
      if (level >= 2) {
        ctx.strokeStyle = 'rgba(129, 140, 248, 0.65)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(sx, sy, r * 0.84, this.time * 2, this.time * 2 + Math.PI * 1.4);
        ctx.stroke();
      }

      this._drawCloudSilhouette(ctx, sx, sy, r, level === 3 ? '#818cf8' : '#a5b4fc', '#1e1b4b');

      // Tiny golden lightning bolt under cloud
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(sx + r * 0.04, sy + r * 0.16);
      ctx.lineTo(sx - r * 0.14, sy + r * 0.44);
      ctx.lineTo(sx + r * 0.02, sy + r * 0.44);
      ctx.lineTo(sx - r * 0.08, sy + r * 0.74);
      ctx.lineTo(sx + r * 0.2, sy + r * 0.36);
      ctx.lineTo(sx + r * 0.04, sy + r * 0.36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Grumpy storm eyes
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sx - r * 0.16, sy - r * 0.06, r * 0.1, 0, Math.PI * 2);
      ctx.arc(sx + r * 0.16, sy - r * 0.06, r * 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath();
      ctx.arc(sx - r * 0.15, sy - r * 0.05, r * 0.05, 0, Math.PI * 2);
      ctx.arc(sx + r * 0.15, sy - r * 0.05, r * 0.05, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 'rex') {
      // SWISHASAURUS REX SNIPER (ref_05: dark slate drake, molten orange dorsal fin & horns, glowing amber eyes)
      ctx.save();
      ctx.translate(cx + kickX, cy + kickY);
      ctx.rotate(aimAngle);

      // Fiery molten aura on Lv2+
      if (level >= 2) {
        ctx.fillStyle = level === 3 ? 'rgba(249, 115, 22, 0.35)' : 'rgba(251, 146, 60, 0.22)';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
        ctx.fill();
      }

      // Molten dorsal ridge spikes along back
      ctx.fillStyle = '#f97316';
      ctx.strokeStyle = '#431407';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, -r * 0.18);
      ctx.lineTo(-r * 0.35, -r * 0.56);
      ctx.lineTo(-r * 0.1, -r * 0.22);
      ctx.lineTo(-r * 0.35, r * 0.56);
      ctx.lineTo(-r * 0.72, r * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Drake head & snout (dark slate-blue)
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(r * 0.08, 0, r * 0.64, r * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Curved fiery-tipped horns
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.15, -r * 0.24);
      ctx.lineTo(-r * 0.56, -r * 0.54);
      ctx.moveTo(-r * 0.15, r * 0.24);
      ctx.lineTo(-r * 0.56, r * 0.54);
      ctx.stroke();

      // Molten lava stripe + glowing amber eyes
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(r * 0.2, -r * 0.17, r * 0.1, 0, Math.PI * 2);
      ctx.arc(r * 0.2, r * 0.17, r * 0.1, 0, Math.PI * 2);
      ctx.fill();

      // Snout flame spark
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.arc(r * 0.62, 0, r * (0.14 + recoil * 0.15), 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  _drawAttacker(ctx, u, ox, oy, ts) {
    const cx = ox + u.x * ts;
    const cy = oy + u.y * ts;
    const r = u.radius * ts;
    const bob = Math.sin(u.animPhase) * (ts * 0.05);
    const angle = Math.atan2(u.vy, u.vx);

    ctx.save();

    // Ground shadow
    ctx.fillStyle = 'rgba(2, 6, 23, 0.34)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.65, r * 0.85, r * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Slowed chill ring when chilled by Storm Cloud
    if (u.slowTimer > 0) {
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.9)';
      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy + bob, r * 1.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.translate(cx, cy + bob);

    if (u.type === 'fry') {
      // SCOUT FRY (ref_01 Swishfish adventurer: chunky slate-blue-grey with cream belly, pinkish snout & dorsal crest!)
      ctx.save();
      ctx.rotate(angle - Math.PI / 2);
      // Wiggling tail
      const wag = Math.sin(u.animPhase * 1.6) * r * 0.28;
      ctx.fillStyle = '#64748b';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.55);
      ctx.lineTo(-r * 0.35 + wag, -r * 1.18);
      ctx.lineTo(r * 0.35 + wag, -r * 1.18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Chunky body
      ctx.fillStyle = u.hitFlash > 0 ? '#ffffff' : '#7b8fa1';
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.78, r * 0.92, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Cream belly highlight + dorsal fin ridge
      ctx.fillStyle = '#f5ecd7';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.12, r * 0.42, r * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Pinkish-cream snout & cute eyes
      ctx.fillStyle = '#f6d5c9';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.65, r * 0.52, r * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-r * 0.24, r * 0.34, r * 0.13, 0, Math.PI * 2);
      ctx.arc(r * 0.24, r * 0.34, r * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (u.type === 'brute') {
      // ARMORED WISHE BRUTE (ref_02 Wishe Engineer in armored brass & golden crystal shell cart)
      // Armored octagon shell
      ctx.fillStyle = u.hitFlash > 0 ? '#ffffff' : '#78350f';
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-r * 0.92, -r * 0.85, r * 1.84, r * 1.7, r * 0.42);
      ctx.fill();
      ctx.stroke();

      // Brass rim & glowing amber Wishe crystal crest
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.roundRect(-r * 0.68, -r * 0.62, r * 1.36, r * 1.24, r * 0.28);
      ctx.fill();

      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.55);
      ctx.lineTo(r * 0.45, 0);
      ctx.lineTo(0, r * 0.55);
      ctx.lineTo(-r * 0.45, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Stern Wishe eyes peering out
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(-r * 0.42, -r * 0.12, r * 0.84, r * 0.28);
      ctx.fillStyle = '#1c1917';
      ctx.beginPath();
      ctx.arc(-r * 0.2, 0.02 * r, r * 0.1, 0, Math.PI * 2);
      ctx.arc(r * 0.2, 0.02 * r, r * 0.1, 0, Math.PI * 2);
      ctx.fill();
    } else if (u.type === 'rider') {
      // MOA MOA STORM DASHER (ref_04 Ancient Guardian: dark charcoal-teal leviathan with glowing cyan horns & eyes!)
      ctx.save();
      ctx.rotate(angle - Math.PI / 2);

      // Glowing cyan trail blade tail
      const swish = Math.sin(u.animPhase * 1.8) * r * 0.32;
      ctx.fillStyle = '#22d3ee';
      ctx.strokeStyle = '#083344';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.55);
      ctx.lineTo(-r * 0.34 + swish, -r * 1.32);
      ctx.lineTo(0 + swish * 0.5, -r * 1.05);
      ctx.lineTo(r * 0.34 + swish, -r * 1.32);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Leviathan dark slate-indigo body
      ctx.fillStyle = u.hitFlash > 0 ? '#ffffff' : '#1e293b';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.78, r * 0.96, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Four swept-back glowing aqua horns (signature Moa Moa silhouette!)
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.36, r * 0.15);
      ctx.lineTo(-r * 0.92, -r * 0.45);
      ctx.moveTo(r * 0.36, r * 0.15);
      ctx.lineTo(r * 0.92, -r * 0.45);
      ctx.moveTo(-r * 0.25, -r * 0.05);
      ctx.lineTo(-r * 0.72, -r * 0.65);
      ctx.moveTo(r * 0.25, -r * 0.05);
      ctx.lineTo(r * 0.72, -r * 0.65);
      ctx.stroke();

      // Bioluminescent turquoise eyes & dorsal glow
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(-r * 0.25, r * 0.42, r * 0.15, 0, Math.PI * 2);
      ctx.arc(r * 0.25, r * 0.42, r * 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();

    // Crisp Miniature Health Bar above attacker
    const hpRatio = Math.max(0, Math.min(1, u.hp / u.maxHp));
    if (hpRatio < 0.999 || u.type !== 'fry') {
      const bw = Math.max(18, r * 2.35);
      const bh = 3.8;
      const bx = cx - bw / 2;
      const by = cy - r * 1.38 + bob;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(bx - 0.8, by - 0.8, bw + 1.6, bh + 1.6);
      ctx.fillStyle = hpRatio > 0.55 ? '#4ade80' : hpRatio > 0.28 ? '#facc15' : '#ef4444';
      ctx.fillRect(bx, by, bw * hpRatio, bh);
    }
  }

  _drawProjectile(ctx, p, ox, oy, ts) {
    const px = ox + p.x * ts;
    const py = oy + p.y * ts;
    ctx.save();
    if (p.towerType === 'coral') {
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(3, ts * 0.13), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (p.towerType === 'storm') {
      ctx.fillStyle = '#c4b5fd';
      ctx.strokeStyle = '#4338ca';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(4, ts * 0.17), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(px, py, Math.max(1.8, ts * 0.07), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.towerType === 'rex') {
      // Molten volcanic fireball
      const rad = Math.max(4.8, ts * 0.21);
      const grad = ctx.createRadialGradient(px, py, 1, px, py, rad * 1.4);
      grad.addColorStop(0, '#fef08a');
      grad.addColorStop(0.55, '#f97316');
      grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, rad * 1.4, 0, Math.PI * 2);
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
      ctx.fillStyle = `rgba(129, 140, 248, ${0.28 * inv})`;
      ctx.strokeStyle = `rgba(199, 210, 254, ${0.88 * inv})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (e.kind === 'rex_hit') {
      const r = e.radius * ts * (0.35 + t * 0.8);
      ctx.fillStyle = `rgba(249, 115, 22, ${0.42 * inv})`;
      ctx.strokeStyle = `rgba(254, 240, 138, ${0.9 * inv})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (e.kind === 'leak') {
      const r = e.radius * ts * (0.3 + t * 1.1);
      ctx.strokeStyle = `rgba(248, 113, 113, ${0.95 * inv})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const r = e.radius * ts * (0.35 + t * 0.75);
      ctx.strokeStyle = e.color;
      ctx.globalAlpha = inv * 0.85;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawPopup(ctx, p, ox, oy, ts) {
    const t = Math.min(1, p.age / p.duration);
    const alpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
    const x = ox + p.x * ts;
    const y = oy + p.y * ts - t * (p.isIncome ? 24 : 18);

    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    const fontSize = Math.round((p.isIncome ? 14 : 11) * (p.scale || 1));
    ctx.font = `900 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.lineWidth = 3;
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

    // Mini ocean background
    ctx.fillStyle = palette.waterBot;
    ctx.fillRect(0, 0, w, h);

    const cw = w / GRID_COLS;
    const ch = h / GRID_ROWS;

    // Obstacles, spawn, goal
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const t = map.grid[r][c];
        if (t === TILE.ROCK) {
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(c * cw, r * ch, cw, ch);
        } else if (t === TILE.CURRENT) {
          ctx.fillStyle = '#0284c7';
          ctx.fillRect(c * cw, r * ch, cw, ch);
        } else if (t === TILE.SPAWN) {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
          ctx.fillRect(c * cw, r * ch, cw, ch);
        } else if (t === TILE.GOAL) {
          ctx.fillStyle = 'rgba(250, 204, 21, 0.65)';
          ctx.fillRect(c * cw, r * ch, cw, ch);
        }
      }
    }

    // Towers as crisp colored blocks
    for (let i = 0; i < board.towers.length; i++) {
      const tw = board.towers[i];
      ctx.fillStyle = TOWERS[tw.type].color;
      ctx.fillRect(tw.col * cw + 0.3, tw.row * ch + 0.3, Math.max(2, cw - 0.6), Math.max(2, ch - 0.6));
    }

    // Moving attackers as bright dots
    for (let i = 0; i < board.attackers.length; i++) {
      const u = board.attackers[i];
      ctx.fillStyle = u.type === 'rider' ? '#22d3ee' : u.type === 'brute' ? '#fbbf24' : '#f87171';
      ctx.beginPath();
      ctx.arc(u.x * cw, u.y * ch, u.type === 'fry' ? 1.5 : 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Alert pulse if leaking
    if (board.leakFlashTimer > 0) {
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(1, 1, w - 2, h - 2);
    } else {
      ctx.strokeStyle = viewingEnemy ? '#38bdf8' : '#fb923c';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(0.75, 0.75, w - 1.5, h - 1.5);
    }

    ctx.restore();
  }
}
