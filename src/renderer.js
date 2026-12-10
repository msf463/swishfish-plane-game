// SwishFish: The Plane Game — Modernized HiDPI Vector Canvas Renderer
// Faithfully honors the original WISHE biplane, Pinkie, Hot Air Balloon, Unidentified UFO,
// all 7 cartoon cloud faces, lightning Storm Clouds, and tropical Aztec-pyramid archipelago!

import { WORLD_W, WORLD_H } from './constants.js';

// Pre-designed scenic islands inspired by FirstScroll / SecondScroll / ThirdScroll / FourthScroll
const ISLAND_TEMPLATES = [
  { type: 'pyramid', x: 255, y: 120, r: 66 },
  { type: 'palm', x: 75, y: 260, r: 26 },
  { type: 'village', x: 95, y: 460, r: 74 },
  { type: 'palm', x: 290, y: 540, r: 24 },
  { type: 'rocky', x: 230, y: 740, r: 44 },
  { type: 'palm', x: 60, y: 860, r: 28 },
  { type: 'pyramid', x: 110, y: 1050, r: 62 },
  { type: 'palm', x: 285, y: 1160, r: 26 },
  { type: 'village', x: 265, y: 1360, r: 70 },
  { type: 'rocky', x: 85, y: 1510, r: 42 },
];
const ISLAND_LOOP_H = 1660;

export class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.resize();
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(WORLD_W * this.dpr);
    this.canvas.height = Math.round(WORLD_H * this.dpr);
  }

  render(state) {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Subtle camera shake on thunder / crash / wind gust
    if (state.screenShake > 0.01) {
      const mag = state.screenShake * 7;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    // 1. Tropical Ocean + Sunlit Caustics + Archipelago Islands
    this.drawOcean(ctx, state.waterOffset, state.time, state.jetActive);
    this.drawIslands(ctx, state.islandOffset, state.time);

    // 2. Cloud Shadows cast onto the ocean below
    for (const ent of state.entities) {
      if (ent.kind === 'cloud' || ent.kind === 'storm') {
        this.drawEntityShadow(ctx, ent);
      }
    }

    // 3. Collectibles & Power-Ups (tokens, reserve, shield, shrink, wind, jet, powerpack)
    for (const ent of state.entities) {
      if (ent.kind !== 'cloud' && ent.kind !== 'storm') {
        this.drawPickup(ctx, ent, state.time);
      }
    }

    // 4. Clouds & Storm Clouds (drawn BELOW player when player is jumping / jet-jumping!)
    const playerAboveClouds = state.player.isJumping || state.jetActive;
    if (playerAboveClouds) {
      for (const ent of state.entities) {
        if (ent.kind === 'cloud') this.drawCloud(ctx, ent, state.time);
        else if (ent.kind === 'storm') this.drawStormCloud(ctx, ent, state.time);
      }
    }

    // 5. Player Craft (with dynamic altitude shadow!)
    if (!state.player.hidden) {
      this.drawPlayer(ctx, state);
    }

    // 6. Clouds drawn ABOVE normal-altitude player if crashing or at same plane
    if (!playerAboveClouds) {
      for (const ent of state.entities) {
        if (ent.kind === 'cloud') this.drawCloud(ctx, ent, state.time);
        else if (ent.kind === 'storm') this.drawStormCloud(ctx, ent, state.time);
      }
    }

    // 7. Jet Jump speed lines / Wind Gust vortex streaks
    if (state.jetActive) {
      this.drawSpeedLines(ctx, state.time);
    }
    if (state.windEffectTimer > 0) {
      this.drawWindStreaks(ctx, state.windEffectTimer, state.time);
    }

    // 8. Particles
    this.drawParticles(ctx, state.particles);

    // 9. Floating Score Popups
    this.drawPopups(ctx, state.popups);

    // 10. Crash Zooming Cloud (exact signature SwishFish crash zoom!)
    if (state.crashingCloud) {
      this.drawCloud(ctx, state.crashingCloud, state.time);
    }

    // 11. Screen Flash (Lightning jolt / crash white fade)
    if (state.flashAlpha > 0.01) {
      ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, state.flashAlpha)})`;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }

    ctx.restore();
  }

  drawOcean(ctx, waterOffset, time, jetActive) {
    const grad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
    if (jetActive) {
      grad.addColorStop(0, '#0284c7');
      grad.addColorStop(0.5, '#0ea5e9');
      grad.addColorStop(1, '#0369a1');
    } else {
      grad.addColorStop(0, '#0891b2');
      grad.addColorStop(0.48, '#06b6d4');
      grad.addColorStop(1, '#0284c7');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Soft sunlit turquoise wave ripples scrolling downward
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    const tileH = 80;
    const offsetY = waterOffset % tileH;
    for (let row = -1; row < Math.ceil(WORLD_H / tileH) + 1; row++) {
      const baseY = row * tileH + offsetY;
      for (let col = 0; col < 5; col++) {
        const x = col * 84 + ((row % 2) * 38) - 10;
        const sway = Math.sin(time * 2.2 + row * 1.3 + col) * 4;
        ctx.beginPath();
        ctx.moveTo(x + sway, baseY);
        ctx.quadraticCurveTo(x + 14 + sway, baseY - 5, x + 28 + sway, baseY);
        ctx.quadraticCurveTo(x + 42 + sway, baseY + 5, x + 56 + sway, baseY);
        ctx.stroke();
      }
    }

    // Subtle golden sun-shimmer glints on water
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    for (let i = 0; i < 14; i++) {
      const gx = ((i * 97) % (WORLD_W - 20)) + 10;
      const gy = ((i * 131 + waterOffset * 1.15) % (WORLD_H + 40)) - 20;
      const w = 10 + Math.sin(time * 3 + i) * 5;
      ctx.fillRect(gx - w / 2, gy, w, 2.2);
    }
    ctx.restore();
  }

  drawIslands(ctx, islandOffset, time) {
    const scroll = ((islandOffset % ISLAND_LOOP_H) + ISLAND_LOOP_H) % ISLAND_LOOP_H;
    for (const isl of ISLAND_TEMPLATES) {
      let y = ((isl.y + scroll) % ISLAND_LOOP_H) - 140;
      if (y < -130 || y > WORLD_H + 130) continue;
      this.drawSingleIsland(ctx, isl.x, y, isl.r, isl.type, time);
    }
  }

  drawSingleIsland(ctx, x, y, r, type, time) {
    ctx.save();
    ctx.translate(x, y);

    // Shallow turquoise reef halo
    ctx.fillStyle = 'rgba(103, 232, 249, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 3, r * 1.26, r * 1.04, 0.12, 0, Math.PI * 2);
    ctx.fill();

    // Animated white surf foam ring
    const pulse = 1 + Math.sin(time * 2.6 + x * 0.05) * 0.035;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.ellipse(0, 2, r * 1.11 * pulse, r * 0.9 * pulse, 0.1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Warm sandy beach
    ctx.fillStyle = '#f5d07a';
    ctx.strokeStyle = '#b47b34';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.96, r * 0.77, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Lush tropical grass center
    ctx.fillStyle = '#65a30d';
    ctx.beginPath();
    ctx.ellipse(-2, -2, r * 0.74, r * 0.56, 0.08, 0, Math.PI * 2);
    ctx.fill();

    if (type === 'pyramid') {
      // Iconic Golden Aztec Step-Pyramid from FirstScroll-hd.png!
      const tiers = 5;
      for (let i = 0; i < tiers; i++) {
        const s = (r * 0.95) * (1 - i * 0.17);
        const h = s * 0.72;
        const yOff = -i * 5.2;
        ctx.fillStyle = i % 2 === 0 ? '#d99b26' : '#eab308';
        ctx.strokeStyle = '#78480a';
        ctx.lineWidth = 1.1;
        ctx.fillRect(-s / 2, yOff - h / 2, s, h);
        ctx.strokeRect(-s / 2, yOff - h / 2, s, h);
      }
      // Central staircase
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-5, -24, 10, 32);
      ctx.strokeStyle = '#854d0e';
      ctx.lineWidth = 1;
      for (let st = -20; st <= 6; st += 4) {
        ctx.beginPath();
        ctx.moveTo(-5, st);
        ctx.lineTo(5, st);
        ctx.stroke();
      }
      this.drawPalmTree(ctx, -r * 0.52, -4, 0.8);
      this.drawPalmTree(ctx, r * 0.52, 6, 0.75);
      this.drawPalmTree(ctx, -r * 0.25, r * 0.4, 0.7);
    } else if (type === 'village') {
      // Tropical Island Village with red-roofed huts (SecondScroll-hd.png!)
      const huts = [
        { hx: -24, hy: -12 },
        { hx: 14, hy: -18 },
        { hx: -6, hy: 12 },
        { hx: 26, hy: 8 },
      ];
      for (const h of huts) {
        ctx.fillStyle = '#92400e';
        ctx.fillRect(h.hx - 8, h.hy - 5, 16, 12);
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(h.hx - 11, h.hy - 3);
        ctx.lineTo(h.hx, h.hy - 14);
        ctx.lineTo(h.hx + 11, h.hy - 3);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#7f1d1d';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      this.drawPalmTree(ctx, -40, 8, 0.85);
      this.drawPalmTree(ctx, 40, -14, 0.85);
      this.drawPalmTree(ctx, -8, -32, 0.8);
      this.drawPalmTree(ctx, 12, 30, 0.75);
    } else if (type === 'rocky') {
      // Rocky tropical cove
      const rocks = [[-10, -4, 11], [8, -8, 9], [4, 6, 10], [-14, 8, 7]];
      for (const [rx, ry, rr] of rocks) {
        ctx.fillStyle = '#a8a29e';
        ctx.strokeStyle = '#57534e';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(rx, ry, rr, rr * 0.72, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      this.drawPalmTree(ctx, 18, -10, 0.8);
      this.drawPalmTree(ctx, -20, -12, 0.7);
    } else {
      // Classic single/twin palm islet
      this.drawPalmTree(ctx, 0, -2, 0.9);
    }

    ctx.restore();
  }

  drawPalmTree(ctx, x, y, s = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    ctx.beginPath();
    ctx.ellipse(6, 5, 12, 7, 0.2, 0, Math.PI * 2);
    ctx.fill();
    // Trunk
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.quadraticCurveTo(3, -6, 1, -14);
    ctx.stroke();
    // 5 lush fronds
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      ctx.fillStyle = i % 2 === 0 ? '#16a34a' : '#22c55e';
      ctx.beginPath();
      ctx.moveTo(1, -14);
      ctx.quadraticCurveTo(
        1 + Math.cos(a - 0.35) * 11,
        -14 + Math.sin(a - 0.35) * 11,
        1 + Math.cos(a) * 17,
        -14 + Math.sin(a) * 17
      );
      ctx.quadraticCurveTo(
        1 + Math.cos(a + 0.35) * 11,
        -14 + Math.sin(a + 0.35) * 11,
        1,
        -14
      );
      ctx.fill();
    }
    ctx.restore();
  }

  drawEntityShadow(ctx, ent) {
    ctx.save();
    ctx.translate(ent.x + 14, ent.y + 22);
    ctx.fillStyle = 'rgba(2, 44, 72, 0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 0, ent.w * 0.48, ent.h * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawCloud(ctx, ent, time) {
    ctx.save();
    ctx.translate(ent.x, ent.y);
    const bob = Math.sin(time * 3 + ent.seed) * 0.025;
    const scale = (ent.zoomScale || 1) * (1 + bob);
    ctx.scale(scale * (ent.flipX ? -1 : 1), scale);

    const w = ent.w;
    const h = ent.h;
    const r = Math.min(w, h) * 0.34;

    // Fluffy cloud silhouette (matching the classic puffy SwishFish outlines!)
    const puffs = [
      { x: -w * 0.28, y: h * 0.04, r: r * 0.85 },
      { x: -w * 0.12, y: -h * 0.16, r: r * 1.0 },
      { x: w * 0.14, y: -h * 0.13, r: r * 0.96 },
      { x: w * 0.3, y: h * 0.05, r: r * 0.82 },
      { x: w * 0.08, y: h * 0.16, r: r * 0.86 },
      { x: -w * 0.14, y: h * 0.16, r: r * 0.84 },
    ];

    // Bold cartoon outline pass
    ctx.fillStyle = '#0f172a';
    for (const p of puffs) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r + 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft cel-shaded inner shadow pass
    ctx.fillStyle = '#e2e8f0';
    for (const p of puffs) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp bright white top-lit interior
    ctx.fillStyle = '#ffffff';
    for (const p of puffs) {
      ctx.beginPath();
      ctx.arc(p.x - 1.5, p.y - 2.2, p.r * 0.84, 0, Math.PI * 2);
      ctx.fill();
    }

    // Un-flip for expressive cartoon face (all 7 original SwishFish cloud faces!)
    ctx.scale(ent.flipX ? -1 : 1, 1);
    const fs = Math.max(0.55, w / 86);
    ctx.scale(fs, fs);
    ctx.strokeStyle = '#0f172a';
    ctx.fillStyle = '#0f172a';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    switch (ent.variant) {
      case 1: // Cloud 1: Deadpan -_-
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(-14, -5); ctx.lineTo(-5, -5);
        ctx.moveTo(5, -5); ctx.lineTo(14, -5);
        ctx.moveTo(-13, 8); ctx.lineTo(13, 8);
        ctx.stroke();
        break;
      case 2: // Cloud 2: Mischievous smirk >:]
        ctx.beginPath();
        ctx.arc(-8, -1, 4.2, 0, Math.PI * 2);
        ctx.arc(8, -1, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-14, -10); ctx.lineTo(-4, -7);
        ctx.moveTo(14, -10); ctx.lineTo(4, -7);
        ctx.stroke();
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 7, 9, 0.15, Math.PI * 0.72);
        ctx.stroke();
        break;
      case 3: // Cloud 3: Happy beaming :)
        ctx.beginPath();
        ctx.arc(-9, -6, 4.2, 0, Math.PI * 2);
        ctx.arc(9, -6, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(0, 2, 11, 0.2, Math.PI - 0.2);
        ctx.stroke();
        break;
      case 4: // Cloud 4: Sleepy whistling u_u o
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(-10, -7, 5, 0.15, Math.PI - 0.15);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(10, -7, 5, 0.15, Math.PI - 0.15);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-2, 7, 5.2, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 5: // Cloud 5: Laughing >▽<
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-14, -10); ctx.lineTo(-6, -5); ctx.lineTo(-14, 0);
        ctx.moveTo(14, -10); ctx.lineTo(6, -5); ctx.lineTo(14, 0);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 4, 10, 0.18, Math.PI - 0.18);
        ctx.stroke();
        break;
      case 6: // Cloud 6: Cute eyelashes ^^
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(-9, -4, 5, Math.PI + 0.2, -0.2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(9, -4, 5, Math.PI + 0.2, -0.2);
        ctx.stroke();
        // Tiny lashes
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-13, -7); ctx.lineTo(-15, -10);
        ctx.moveTo(-9, -9); ctx.lineTo(-9, -12);
        ctx.moveTo(9, -9); ctx.lineTo(9, -12);
        ctx.moveTo(13, -7); ctx.lineTo(15, -10);
        ctx.stroke();
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(0, 3, 10, 0.2, Math.PI - 0.2);
        ctx.stroke();
        break;
      case 7:
      default: // Cloud 7: Joyful ^◡^
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(-9, -4, 4.8, Math.PI + 0.2, -0.2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(9, -4, 4.8, Math.PI + 0.2, -0.2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 3, 11, 0.15, Math.PI - 0.15);
        ctx.stroke();
        break;
    }

    ctx.restore();
  }

  drawStormCloud(ctx, ent, time) {
    ctx.save();
    ctx.translate(ent.x, ent.y);
    const pulse = 1 + Math.sin(time * 9 + ent.seed) * 0.035;
    ctx.scale(pulse, pulse);

    const w = ent.w;
    const h = ent.h;
    const r = Math.min(w, h) * 0.34;
    const zapping = Math.floor(time * 2.5 + ent.seed) % 2 === 0;

    // Electric purple-gold danger glow
    const glow = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, w * 0.72);
    glow.addColorStop(0, zapping ? 'rgba(250, 204, 21, 0.35)' : 'rgba(148, 163, 184, 0.18)');
    glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, w * 0.72, 0, Math.PI * 2);
    ctx.fill();

    // Animated lightning bolts shooting out below during StormCloud2 phase
    if (zapping) {
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const bx of [-18, 14]) {
        ctx.beginPath();
        ctx.moveTo(bx, h * 0.22);
        ctx.lineTo(bx - 7, h * 0.48);
        ctx.lineTo(bx + 5, h * 0.52);
        ctx.lineTo(bx - 4, h * 0.84);
        ctx.stroke();
      }
    }

    const puffs = [
      { x: -w * 0.28, y: h * 0.05, r: r * 0.86 },
      { x: -w * 0.11, y: -h * 0.16, r: r * 1.0 },
      { x: w * 0.15, y: -h * 0.13, r: r * 0.96 },
      { x: w * 0.3, y: h * 0.06, r: r * 0.84 },
      { x: w * 0.08, y: h * 0.16, r: r * 0.88 },
      { x: -w * 0.14, y: h * 0.16, r: r * 0.86 },
    ];

    // Dark thunderhead body
    ctx.fillStyle = '#090d16';
    for (const p of puffs) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r + 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#334155';
    for (const p of puffs) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#64748b';
    for (const p of puffs) {
      ctx.beginPath();
      ctx.arc(p.x - 2, p.y - 2.5, p.r * 0.78, 0, Math.PI * 2);
      ctx.fill();
    }

    // Iconic lightning-bolt eyes + cheeky grin from StormCloud1-hd.png!
    ctx.strokeStyle = zapping ? '#fde047' : '#0f172a';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Left bolt eye
    ctx.beginPath();
    ctx.moveTo(-16, -12);
    ctx.lineTo(-9, -4);
    ctx.lineTo(-14, -3);
    ctx.lineTo(-8, 4);
    ctx.stroke();
    // Right bolt eye
    ctx.beginPath();
    ctx.moveTo(16, -12);
    ctx.lineTo(9, -4);
    ctx.lineTo(14, -3);
    ctx.lineTo(8, 4);
    ctx.stroke();
    // Smirk
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 7, 13, 0.25, Math.PI * 0.78);
    ctx.stroke();

    ctx.restore();
  }

  drawPickup(ctx, ent, time) {
    ctx.save();
    ctx.translate(ent.x, ent.y);

    if (ent.kind === 'token' || ent.kind === 'bigToken') {
      const r = ent.kind === 'bigToken' ? 18 : 13.5;
      const spin = Math.cos(time * 4.2 + ent.seed);
      const scaleX = Math.max(0.24, Math.abs(spin));

      // Subtle glow for big tokens
      if (ent.kind === 'bigToken') {
        const g = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 1.65);
        g.addColorStop(0, 'rgba(250, 204, 21, 0.45)');
        g.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.scale(scaleX, 1);
      // Outer dark rim
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, 0, r + 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Gold segmented coin ring
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Inner bright coin face
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
      ctx.fill();

      // Star emblem (matching FuelPower-hd.png!)
      this.drawStar(ctx, 0, 0, 5, r * 0.62, r * 0.28, '#fef9c3', '#a16207');
    } else if (ent.kind === 'reserve') {
      // Iconic Red Star Reserve Token (ReserveToken-hd.png)
      const r = 15;
      const pulse = 1 + Math.sin(time * 6) * 0.08;
      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, 0, r + 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
      ctx.fill();
      this.drawStar(ctx, 0, 0, 5, r * 0.64, r * 0.28, '#ffffff', '#7f1d1d');
    } else if (ent.kind === 'shield') {
      // Shield Armor Pickup (ShieldPower-hd.png modernized)
      const pulse = 1 + Math.sin(time * 5) * 0.06;
      ctx.scale(pulse, pulse);
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 24);
      g.addColorStop(0, 'rgba(56, 189, 248, 0.5)');
      g.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(15, -11);
      ctx.lineTo(13, 5);
      ctx.quadraticCurveTo(0, 19, 0, 19);
      ctx.quadraticCurveTo(0, 19, -13, 5);
      ctx.lineTo(-15, -11);
      ctx.closePath();
      ctx.fillStyle = '#1e293b';
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Tiny plane silhouette inside shield
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(-2.5, -9, 5, 18);
      ctx.fillRect(-10, -4, 20, 4);
      ctx.fillRect(-5, 6, 10, 3);
    } else if (ent.kind === 'jet') {
      // Jet Jump Golden Chevron Pickup (jetPower-hd.png!)
      const bob = Math.sin(time * 7) * 2.5;
      ctx.translate(0, bob);
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 25);
      g.addColorStop(0, 'rgba(250, 204, 21, 0.55)');
      g.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 25, 0, Math.PI * 2);
      ctx.fill();

      for (const yo of [-5, 6]) {
        ctx.beginPath();
        ctx.moveTo(-14, yo + 6);
        ctx.lineTo(0, yo - 8);
        ctx.lineTo(14, yo + 6);
        ctx.lineTo(14, yo + 13);
        ctx.lineTo(0, yo - 1);
        ctx.lineTo(-14, yo + 13);
        ctx.closePath();
        ctx.fillStyle = '#facc15';
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }
    } else if (ent.kind === 'shrink') {
      // Super Shrink Pickup — Mini Craft inside cyan shrink arrows
      const pulse = 0.92 + Math.sin(time * 6) * 0.08;
      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      // Inward arrows + tiny plane
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-2, -7, 4, 14);
      ctx.fillRect(-8, -3, 16, 3.5);
      ctx.strokeStyle = '#0c4a6e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-12, -12); ctx.lineTo(-6, -6);
      ctx.moveTo(12, 12); ctx.lineTo(6, 6);
      ctx.stroke();
    } else if (ent.kind === 'wind') {
      // Wind Bullet Tornado Orb (WindBulletNew-hd.png!)
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      const grad = ctx.createRadialGradient(-4, -4, 2, 0, 0, 15);
      grad.addColorStop(0, '#fb923c');
      grad.addColorStop(1, '#c2410c');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      // Swirling funnel lines
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const y = -7 + i * 4.5;
        const w = 10 - i * 2.1;
        const shift = Math.sin(time * 8 + i) * 1.5;
        ctx.beginPath();
        ctx.moveTo(-w + shift, y);
        ctx.lineTo(w + shift, y);
        ctx.stroke();
      }
    } else if (ent.kind === 'powerpack') {
      // Flashing Power Pack Pickup (PowerPackWhite/Black -> emerald flash!)
      const flash = Math.floor(time * 6) % 2 === 0;
      const r = 16;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = flash ? '#22c55e' : '#0f172a';
      ctx.fill();
      ctx.strokeStyle = flash ? '#dcfce7' : '#22c55e';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      // Checkmark / lightning power emblem inside
      ctx.strokeStyle = flash ? '#052e16' : '#4ade80';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(-1, 5);
      ctx.lineTo(7, -6);
      ctx.stroke();
    }

    ctx.restore();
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

  drawPlayer(ctx, state) {
    const p = state.player;
    const charId = state.characterId;
    const altitude = p.altitude; // 0 = normal flight, 1 = peak jump
    const visualScale = p.scale;

    // 1. Dynamic Ocean Shadow (separates & softens during jump so altitude is unmistakable!)
    ctx.save();
    const shadowOffX = 12 + altitude * 28;
    const shadowOffY = 16 + altitude * 34;
    const shadowScale = visualScale * (0.92 - altitude * 0.22);
    ctx.translate(p.x + shadowOffX, p.y + shadowOffY);
    ctx.scale(shadowScale, shadowScale);
    ctx.fillStyle = `rgba(2, 44, 72, ${0.26 - altitude * 0.1})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(p.x, p.y);
    // Subtle banking tilt when steering left/right
    ctx.rotate(p.tiltAngle || 0);
    ctx.scale(visualScale, visualScale);

    // 2. Active Power Auras (Magnet / Power Pack / Jet / Shield)
    if (state.magnetActive) {
      const pulse = 1 + Math.sin(state.time * 12) * 0.08;
      ctx.save();
      ctx.scale(pulse, pulse);
      const mg = ctx.createRadialGradient(0, 0, 12, 0, 0, 62);
      mg.addColorStop(0, 'rgba(250, 204, 21, 0.35)');
      mg.addColorStop(0.7, 'rgba(234, 179, 8, 0.22)');
      mg.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(0, 0, 62, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.75)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.arc(0, 0, 50, state.time * 4, state.time * 4 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    } else if (state.powerPackActive) {
      const pulse = 1 + Math.sin(state.time * 11) * 0.07;
      ctx.save();
      ctx.scale(pulse, pulse);
      const pg = ctx.createRadialGradient(0, 0, 10, 0, 0, 58);
      pg.addColorStop(0, 'rgba(34, 197, 94, 0.38)');
      pg.addColorStop(0.7, 'rgba(22, 163, 74, 0.18)');
      pg.addColorStop(1, 'rgba(34, 197, 94, 0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(0, 0, 58, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(134, 239, 172, 0.85)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Jet Jump Twin Afterburner Flames
    if (state.jetActive) {
      const fl = 18 + Math.sin(state.time * 45) * 9;
      for (const fx of [-11, 11]) {
        const fg = ctx.createLinearGradient(fx, 34, fx, 34 + fl + 14);
        fg.addColorStop(0, '#fef08a');
        fg.addColorStop(0.5, '#f97316');
        fg.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(fx - 6, 34);
        ctx.lineTo(fx, 34 + fl + 14);
        ctx.lineTo(fx + 6, 34);
        ctx.closePath();
        ctx.fill();
      }
    }

    // 3. Draw the Selected Character Craft
    const mode = state.magnetActive
      ? 'magnet'
      : state.powerPackActive
      ? 'powerpack'
      : state.jetActive
      ? 'jet'
      : 'normal';

    if (charId === 'Balloon') {
      this.drawBalloonCraft(ctx, mode, state.time);
    } else if (charId === 'Unidentified') {
      this.drawUfoCraft(ctx, mode, state.time);
    } else {
      this.drawBiplaneCraft(ctx, charId === 'Pinkie', mode, state.time);
    }

    // 4. Shield Translucent Protective Dome
    if (state.shieldActive) {
      const sg = ctx.createRadialGradient(-10, -14, 6, 0, 0, 48);
      sg.addColorStop(0, 'rgba(224, 242, 254, 0.38)');
      sg.addColorStop(0.75, 'rgba(56, 189, 248, 0.16)');
      sg.addColorStop(1, 'rgba(14, 165, 233, 0.45)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(0, 0, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.92)';
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }

    ctx.restore();
  }

  // Classic WISHE Biplane (Red or Pretty In Pink) — faithfully redesigned with spinning prop & SwishFish pilot!
  drawBiplaneCraft(ctx, isPink, mode, time) {
    let bodyColor = isPink ? '#f472b6' : '#ef2b1d';
    let darkColor = isPink ? '#db2777' : '#b91c1c';
    let wingTextColor = '#0f172a';
    if (mode === 'powerpack') {
      bodyColor = isPink ? '#10b981' : '#15803d';
      darkColor = isPink ? '#047857' : '#14532d';
    } else if (mode === 'magnet') {
      bodyColor = '#eab308';
      darkColor = '#a16207';
    } else if (mode === 'jet') {
      bodyColor = isPink ? '#ec4899' : '#dc2626';
      darkColor = isPink ? '#be185d' : '#991b1b';
    }

    // Spinning Nose Propeller
    const propW = 18 + Math.sin(time * 55) * 14;
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.85)';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-propW, -43);
    ctx.lineTo(propW, -43);
    ctx.stroke();

    // Small rear tail stabilizers
    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12, 18); ctx.lineTo(-22, 30); ctx.lineTo(-10, 29); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(12, 18); ctx.lineTo(22, 30); ctx.lineTo(10, 29); ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Fuselage
    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 15.5, 41, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glossy fuselage highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.beginPath();
    ctx.ellipse(-4, -8, 4.5, 24, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cute twin nose rivets (from planeImage-hd.png!)
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-4.5, -34, 2.2, 0, Math.PI * 2);
    ctx.arc(4.5, -34, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Tail fin (segmented gray dolphin/plane rudder from planeImage-hd.png!)
    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 17);
    ctx.lineTo(9, 43);
    ctx.quadraticCurveTo(0, 47, -9, 43);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gold Star Emblem on left fuselage (from planeImage-hd.png!)
    this.drawStar(ctx, -8.5, 23, 5, 5.2, 2.4, '#fde047', '#854d0e');

    // Cockpit & Cute Gray SwishFish Pilot!
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(0, -1, 8.5, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    // SwishFish gray head & little tail fin
    ctx.fillStyle = '#94a3b8';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, -2, 6, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // SwishFish eyes
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-2.6, -7, 1.3, 0, Math.PI * 2);
    ctx.arc(2.6, -7, 1.3, 0, Math.PI * 2);
    ctx.fill();

    // Iconic Curved Top Biplane Wing with "WISHE" lettering!
    ctx.fillStyle = darkColor;
    ctx.beginPath();
    ctx.moveTo(-40, -10);
    ctx.quadraticCurveTo(0, -22, 40, -10);
    ctx.lineTo(39, -3);
    ctx.quadraticCurveTo(0, -15, -39, -3);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-42, -21);
    ctx.quadraticCurveTo(0, -33, 42, -21);
    ctx.lineTo(40, -6);
    ctx.quadraticCurveTo(0, -18, -40, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crisp "WISHE" wing banner lettering
    ctx.fillStyle = wingTextColor;
    ctx.font = '800 11px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const letters = ['W', 'I', 'S', 'H', 'E'];
    const xs = [-28, -14, 0, 14, 28];
    const ys = [-14.5, -18.5, -20, -18.5, -14.5];
    const rots = [-0.22, -0.1, 0, 0.1, 0.22];
    for (let i = 0; i < 5; i++) {
      ctx.save();
      ctx.translate(xs[i], ys[i]);
      ctx.rotate(rots[i]);
      ctx.fillText(letters[i], 0, 0);
      ctx.restore();
    }
  }

  // Hot Air Balloon (Yellow/Red/Blue chevron canopy + wicker basket + SwishFish!)
  drawBalloonCraft(ctx, mode, time) {
    let topCol = '#facc15';
    let midCol = '#dc2626';
    let botCol = '#1d4ed8';
    if (mode === 'powerpack') {
      topCol = '#86efac';
      midCol = '#16a34a';
      botCol = '#14532d';
    } else if (mode === 'magnet') {
      topCol = '#fef08a';
      midCol = '#eab308';
      botCol = '#a16207';
    }

    // Ropes connecting canopy to wicker basket
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-10, 17); ctx.lineTo(-8, 30);
    ctx.moveTo(10, 17); ctx.lineTo(8, 30);
    ctx.stroke();

    // Wicker basket
    ctx.fillStyle = '#b45309';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.fillRect(-11, 29, 22, 16);
    ctx.strokeRect(-11, 29, 22, 16);
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1;
    for (let gx = -7; gx <= 7; gx += 4) {
      ctx.beginPath(); ctx.moveTo(gx, 29); ctx.lineTo(gx, 45); ctx.stroke();
    }
    for (let gy = 33; gy <= 41; gy += 4) {
      ctx.beginPath(); ctx.moveTo(-11, gy); ctx.lineTo(11, gy); ctx.stroke();
    }

    // Cute SwishFish peeking out of the basket
    ctx.fillStyle = '#94a3b8';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 27, 6.5, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-2.5, 25, 1.3, 0, Math.PI * 2);
    ctx.arc(2.5, 25, 1.3, 0, Math.PI * 2);
    ctx.fill();

    // Hot Air Balloon Canopy with clipped chevron stripes
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-13, 18);
    ctx.bezierCurveTo(-36, 4, -38, -32, 0, -44);
    ctx.bezierCurveTo(38, -32, 36, 4, 13, 18);
    ctx.closePath();
    ctx.save();
    ctx.clip();

    // Top Yellow
    ctx.fillStyle = topCol;
    ctx.fillRect(-40, -46, 80, 68);
    // Mid Red Chevron
    ctx.fillStyle = midCol;
    ctx.beginPath();
    ctx.moveTo(-40, -16);
    ctx.lineTo(-22, -26);
    ctx.lineTo(-10, -17);
    ctx.lineTo(0, -27);
    ctx.lineTo(10, -17);
    ctx.lineTo(22, -26);
    ctx.lineTo(40, -16);
    ctx.lineTo(40, 24);
    ctx.lineTo(-40, 24);
    ctx.closePath();
    ctx.fill();
    // Bottom Blue Chevron
    ctx.fillStyle = botCol;
    ctx.beginPath();
    ctx.moveTo(-40, 6);
    ctx.lineTo(0, -5);
    ctx.lineTo(40, 6);
    ctx.lineTo(40, 24);
    ctx.lineTo(-40, 24);
    ctx.closePath();
    ctx.fill();

    // Rib seams
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
    ctx.lineWidth = 1.5;
    for (const rx of [-16, 0, 16]) {
      ctx.beginPath();
      ctx.moveTo(0, -44);
      ctx.quadraticCurveTo(rx * 1.4, -12, rx * 0.6, 18);
      ctx.stroke();
    }
    // Glossy sunlight reflection
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.ellipse(-13, -24, 7, 13, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Bold canopy outline
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();

    // Gentle burner flicker
    if (Math.sin(time * 18) > 0) {
      ctx.fillStyle = 'rgba(251, 146, 60, 0.75)';
      ctx.beginPath();
      ctx.arc(0, 19, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Unidentified UFO (Metallic purple saucer + blinking rim lights + green alien in glass dome!)
  drawUfoCraft(ctx, mode, time) {
    let rimColor = '#7c3aed';
    let topColor = '#9333ea';
    if (mode === 'powerpack') {
      rimColor = '#15803d';
      topColor = '#22c55e';
    } else if (mode === 'magnet') {
      rimColor = '#ca8a04';
      topColor = '#facc15';
    }

    // Saucer base
    ctx.fillStyle = rimColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 12, 41, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Upper saucer deck
    ctx.fillStyle = topColor;
    ctx.beginPath();
    ctx.ellipse(0, 6, 40, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Panel radial lines
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.6)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 18, 6 + Math.sin(a) * 7);
      ctx.lineTo(Math.cos(a) * 38, 6 + Math.sin(a) * 15);
      ctx.stroke();
    }

    // Animated rotating glowing rim lights
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI + 0.15;
      const lx = Math.cos(a) * 35;
      const ly = 11 + Math.sin(a) * 14;
      const lit = Math.floor(time * 7 + i) % 2 === 0;
      ctx.fillStyle = lit ? '#ef4444' : '#fca5a5';
      ctx.beginPath();
      ctx.arc(lx, ly, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Inner dark cockpit ring + colorful control buttons
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(0, 4, 21, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    const btns = [[-13, 2, '#38bdf8'], [-9, 4, '#facc15'], [11, 2, '#ec4899'], [14, 5, '#4ade80']];
    for (const [bx, by, bc] of btns) {
      ctx.fillStyle = bc;
      ctx.fillRect(bx, by, 3.5, 2.5);
    }

    // Cute Green Two-Antenna Alien Pilot (from UnidentifiedCharacter-hd.png!)
    ctx.fillStyle = '#22c55e';
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, -6, 10.5, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Dorsal ridge detail
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(0, 6);
    ctx.stroke();
    // Two antennae
    ctx.strokeStyle = '#16a34a';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-5, -19); ctx.lineTo(-10, -28);
    ctx.moveTo(5, -19); ctx.lineTo(10, -28);
    ctx.stroke();
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.arc(-10, -28, 2.8, 0, Math.PI * 2);
    ctx.arc(10, -28, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Clear Glass Dome with specular highlight
    const dg = ctx.createLinearGradient(-16, -34, 18, 6);
    dg.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
    dg.addColorStop(0.5, 'rgba(224, 242, 254, 0.14)');
    dg.addColorStop(1, 'rgba(255, 255, 255, 0.08)');
    ctx.fillStyle = dg;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 2, 24, Math.PI, 0, false);
    ctx.quadraticCurveTo(24, 12, 0, 12);
    ctx.quadraticCurveTo(-24, 12, -24, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Specular arc glint
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 18, Math.PI + 0.45, Math.PI + 1.15);
    ctx.stroke();
  }

  drawSpeedLines(ctx, time) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const x = ((i * 53) % WORLD_W);
      const y = ((time * 950 + i * 110) % (WORLD_H + 120)) - 60;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 42);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawWindStreaks(ctx, timer, time) {
    ctx.save();
    const alpha = Math.min(0.85, timer * 1.1);
    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const y = 60 + i * 48;
      const x = WORLD_W - ((time * 1100 + i * 95) % (WORLD_W + 180)) + 90;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x - 36, y - 10, x - 74, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawParticles(ctx, particles) {
    ctx.save();
    for (const pt of particles) {
      const a = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (0.4 + 0.6 * a), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawPopups(ctx, popups) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const pop of popups) {
      const a = Math.max(0, Math.min(1, pop.life / pop.maxLife));
      ctx.globalAlpha = a;
      ctx.font = `900 ${pop.size || 20}px system-ui, -apple-system, sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color || '#fde047';
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.restore();
  }

  // Helper to draw a small character preview on a dedicated UI mini-canvas
  static drawCharacterPreview(canvas, charId, time = 0) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, h / 2 + 2);
    const scale = Math.min(w, h) / 108;
    ctx.scale(scale, scale);
    const dummy = GameRenderer.prototype;
    if (charId === 'Balloon') dummy.drawBalloonCraft.call(dummy, ctx, 'normal', time);
    else if (charId === 'Unidentified') dummy.drawUfoCraft.call(dummy, ctx, 'normal', time);
    else dummy.drawBiplaneCraft.call(dummy, ctx, charId === 'Pinkie', 'normal', time);
    ctx.restore();
  }
}
