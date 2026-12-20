// Lantern Drift — scenery, flight scene and HUD drawing. Split from
// render.js (sky, ridges, the balloon) only to keep each file readable;
// the two halves share the camera helpers exported from render.js.

import { VIEW_W, VIEW_H, COLOURWAYS, clamp, lerp, fmtTime, fmtScore } from './config.js';
import { BAND_H, BAND_COUNT } from './world.js';
import { SCALE, roundRect, panel, text, drawBalloon } from './render.js';

export function sx(cam, x) { return (x - cam.x) * SCALE + VIEW_W / 2; }
export function sy(cam, y) { return VIEW_H / 2 - (y - cam.y) * SCALE; }

function drawLantern(ctx, x, y, s, t, phase, colour) {
  const bob = Math.sin(t * 1.6 + phase) * 3;
  const glow = ctx.createRadialGradient(x, y + bob, 1, x, y + bob, 34 * s);
  glow.addColorStop(0, 'rgba(255,205,110,0.55)');
  glow.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 36 * s, y + bob - 36 * s, 72 * s, 72 * s);
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.ellipse(x, y + bob, 9 * s, 12 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,90,30,0.7)';
  ctx.lineWidth = 1.2 * s;
  for (const f of [-0.55, 0, 0.55]) {
    ctx.beginPath();
    ctx.ellipse(x, y + bob, Math.abs(f) * 9 * s + 0.1, 12 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#8a5a34';
  ctx.fillRect(x - 5 * s, y + bob + 11 * s, 10 * s, 3 * s);
  // Hanging tassel.
  ctx.strokeStyle = 'rgba(217,79,94,0.9)';
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.moveTo(x, y + bob + 14 * s);
  ctx.lineTo(x + Math.sin(t * 2.4 + phase) * 3 * s, y + bob + 24 * s);
  ctx.stroke();
}

function drawBird(ctx, x, y, bird, t) {
  const flap = Math.sin(t * 9 + bird.phase) * 7;
  const dir = bird.vx >= 0 ? 1 : -1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.strokeStyle = bird.kind === 'gull' ? 'rgba(245,248,252,0.95)' : 'rgba(70,72,84,0.95)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-13, -flap);
  ctx.quadraticCurveTo(-4, 2, 0, 0);
  ctx.quadraticCurveTo(5, 2, 14, -flap * 0.9);
  ctx.stroke();
  ctx.fillStyle = bird.kind === 'gull' ? '#f5f8fc' : '#565a68';
  ctx.beginPath();
  ctx.ellipse(1, 1, 8, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2a83b';
  ctx.beginPath();
  ctx.moveTo(8, 0);
  ctx.lineTo(14, 1.6);
  ctx.lineTo(8, 3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawTree(ctx, pal, x, y, s, hue, t) {
  const sway = Math.sin(t * 0.9 + x * 0.05) * 1.6 * s;
  ctx.strokeStyle = '#5a4030';
  ctx.lineWidth = 3.4 * s;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + sway * 0.4, y - 16 * s, x + sway, y - 30 * s);
  ctx.stroke();
  const greens = ['#2e6b4a', '#3f8f5a', '#5aa86b', '#7a9a52'];
  ctx.fillStyle = greens[Math.floor(hue * greens.length) % greens.length];
  if (pal.groundTop === '#ffffff') ctx.fillStyle = '#2a5a52';
  for (const [ox, oy, r] of [[0, -40, 17], [-13, -30, 12], [13, -31, 13], [0, -26, 14]]) {
    ctx.beginPath();
    ctx.arc(x + ox * s + sway, y + oy * s, r * s, 0, Math.PI * 2);
    ctx.fill();
  }
  if (pal.groundTop === '#ffffff') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(x + sway, y - 48 * s, 10 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHouse(ctx, pal, x, y, s, roofHue, lit, night) {
  const w = 40 * s, h = 28 * s;
  ctx.fillStyle = night ? '#2c3248' : '#f0e2c8';
  ctx.fillRect(x - w / 2, y - h, w, h);
  const roofs = ['#b84a3d', '#7a4a6e', '#3f6b8a', '#c9743b'];
  ctx.fillStyle = roofs[Math.floor(roofHue * roofs.length) % roofs.length];
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 5 * s, y - h);
  ctx.lineTo(x, y - h - 17 * s);
  ctx.lineTo(x + w / 2 + 5 * s, y - h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = lit ? '#ffd27a' : 'rgba(90,110,140,0.8)';
  ctx.fillRect(x - w / 4 - 4 * s, y - h + 8 * s, 9 * s, 10 * s);
  ctx.fillRect(x + w / 4 - 5 * s, y - h + 8 * s, 9 * s, 10 * s);
  ctx.fillStyle = '#6b4a34';
  ctx.fillRect(x - 4 * s, y - 15 * s, 8 * s, 15 * s);
}

function drawTent(ctx, x, y, s, hue) {
  const w = 46 * s, h = 34 * s;
  const stripes = [['#d94f5e', '#f7e3b0'], ['#2aa198', '#f7e3b0'], ['#f2a83b', '#fff3d8'], ['#8a5ac9', '#e8d8ff']];
  const pair = stripes[Math.floor(hue * stripes.length) % stripes.length];
  for (let i = 0; i < 6; i++) {
    const x0 = x - w / 2 + (w / 6) * i;
    const x1 = x - w / 2 + (w / 6) * (i + 1);
    ctx.fillStyle = pair[i % 2];
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    ctx.lineTo(x1, y - h * 0.42);
    ctx.lineTo(x0, y - h * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(x0, y - h * 0.42, w / 6, h * 0.42);
  }
  ctx.strokeStyle = 'rgba(60,40,30,0.8)';
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.lineTo(x, y - h - 12 * s);
  ctx.stroke();
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath();
  ctx.moveTo(x, y - h - 12 * s);
  ctx.lineTo(x + 13 * s, y - h - 8 * s);
  ctx.lineTo(x, y - h - 4 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(40,26,30,0.85)';
  ctx.beginPath();
  ctx.moveTo(x - 7 * s, y);
  ctx.lineTo(x, y - h * 0.4);
  ctx.lineTo(x + 7 * s, y);
  ctx.closePath();
  ctx.fill();
}

function drawBoat(ctx, pal, x, y, s, hue, t, phase) {
  const bob = Math.sin(t * 1.3 + phase) * 2.2;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(Math.sin(t * 1.1 + phase) * 0.03);
  ctx.fillStyle = ['#b84a3d', '#2a6b8a', '#3f8f7a'][Math.floor(hue * 3) % 3];
  ctx.beginPath();
  ctx.moveTo(-24 * s, 0);
  ctx.lineTo(24 * s, 0);
  ctx.lineTo(16 * s, 10 * s);
  ctx.lineTo(-16 * s, 10 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5a4030';
  ctx.lineWidth = 2.4 * s;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -34 * s);
  ctx.stroke();
  ctx.fillStyle = 'rgba(250,246,235,0.95)';
  ctx.beginPath();
  ctx.moveTo(2 * s, -33 * s);
  ctx.lineTo(2 * s, -4 * s);
  ctx.lineTo(18 * s, -4 * s);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// Wind-band ribbons: translucent stripes across the sky with drifting
// arrow streaks, so the player can SEE which way each layer pushes.
function drawWindBands(ctx, G) {
  const { world, cam, pal, t } = G;
  const topBand = Math.floor((cam.y + VIEW_H / 2 / SCALE) / BAND_H) + 1;
  const botBand = Math.max(0, Math.floor((cam.y - VIEW_H / 2 / SCALE) / BAND_H) - 1);
  for (let band = botBand; band <= topBand; band++) {
    const yTop = sy(cam, (band + 1) * BAND_H);
    const yBot = sy(cam, band * BAND_H);
    if (yBot < -40 || yTop > VIEW_H + 40) continue;
    const wind = world.bandWind(band);
    const east = wind > 0;
    ctx.fillStyle = east ? 'rgba(255,190,90,0.055)' : 'rgba(120,180,255,0.065)';
    ctx.fillRect(0, yTop, VIEW_W, yBot - yTop);
    // Boundary line with a soft dash.
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([7, 9]);
    ctx.beginPath();
    ctx.moveTo(0, yTop);
    ctx.lineTo(VIEW_W, yTop);
    ctx.stroke();
    ctx.setLineDash([]);
    // Drifting chevrons inside the band.
    const speed = wind * SCALE * 2.2;
    const spacing = 210;
    const offset = ((t * speed) % spacing + spacing) % spacing;
    const midY = (yTop + yBot) / 2;
    ctx.strokeStyle = east ? 'rgba(255,205,120,0.5)' : 'rgba(165,205,255,0.55)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let x = -spacing + offset; x < VIEW_W + spacing; x += spacing) {
      const dir = east ? 1 : -1;
      const wob = Math.sin(t * 2 + x * 0.01 + band) * 3;
      ctx.beginPath();
      ctx.moveTo(x - dir * 11, midY - 8 + wob);
      ctx.lineTo(x + dir * 4, midY + wob);
      ctx.lineTo(x - dir * 11, midY + 8 + wob);
      ctx.stroke();
    }
  }
}

function drawThermals(ctx, G) {
  const { world, cam, t } = G;
  for (const th of world.thermals) {
    const x = sx(cam, th.x);
    if (x < -260 || x > VIEW_W + 260) continue;
    const w = th.w * SCALE * 0.42;
    const groundY = sy(cam, Math.max(world.terrainH(th.x), 0));
    const topY = sy(cam, 235);
    const g = ctx.createLinearGradient(0, groundY, 0, topY);
    g.addColorStop(0, 'rgba(255,220,160,0.20)');
    g.addColorStop(1, 'rgba(255,220,160,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - w / 2, groundY);
    ctx.quadraticCurveTo(x - w * 0.32, (groundY + topY) / 2, x - w * 0.2, topY);
    ctx.lineTo(x + w * 0.2, topY);
    ctx.quadraticCurveTo(x + w * 0.32, (groundY + topY) / 2, x + w / 2, groundY);
    ctx.closePath();
    ctx.fill();
    // Rising motes.
    ctx.fillStyle = 'rgba(255,235,190,0.75)';
    for (let i = 0; i < 7; i++) {
      const frac = ((t * 0.14 + i / 7 + th.phase) % 1);
      const my = lerp(groundY, topY, frac);
      const mx = x + Math.sin(frac * 9 + th.phase + i) * w * 0.22 * (1 - frac * 0.5);
      ctx.globalAlpha = 0.75 * (1 - frac);
      ctx.beginPath();
      ctx.arc(mx, my, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

function drawTerrain(ctx, G) {
  const { world, cam, pal, t } = G;
  const night = G.route.sky === 'night' || G.route.sky === 'aurora';
  const x0 = cam.x - VIEW_W / 2 / SCALE - 30;
  const x1 = cam.x + VIEW_W / 2 / SCALE + 30;

  // Water first: a band from sea level down, with moving glints.
  const waterY = sy(cam, 0);
  if (waterY < VIEW_H) {
    const wg = ctx.createLinearGradient(0, waterY, 0, VIEW_H);
    wg.addColorStop(0, pal.waterHi);
    wg.addColorStop(0.12, pal.water);
    wg.addColorStop(1, pal.water);
    ctx.fillStyle = wg;
    ctx.fillRect(0, Math.max(waterY, 0), VIEW_W, VIEW_H - Math.max(waterY, 0));
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 26; i++) {
      const wx = ((i * 173.3 + t * 14) % (VIEW_W + 120)) - 60;
      const wy = waterY + 8 + (i % 5) * 13 + Math.sin(t * 2 + i * 2.4) * 1.6;
      if (wy > VIEW_H) continue;
      const len = 16 + (i % 4) * 9;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + len, wy);
      ctx.stroke();
    }
  }

  // Island bodies.
  ctx.beginPath();
  ctx.moveTo(-30, VIEW_H + 30);
  for (let px = -30; px <= VIEW_W + 30; px += 8) {
    const wx = cam.x + (px - VIEW_W / 2) / SCALE;
    ctx.lineTo(px, sy(cam, world.terrainH(wx)));
  }
  ctx.lineTo(VIEW_W + 30, VIEW_H + 30);
  ctx.closePath();
  const gg = ctx.createLinearGradient(0, VIEW_H * 0.35, 0, VIEW_H);
  gg.addColorStop(0, pal.groundTop);
  gg.addColorStop(0.25, pal.ground);
  gg.addColorStop(1, pal.near);
  ctx.fillStyle = gg;
  ctx.fill();
  // Bright rim along the surface.
  ctx.beginPath();
  for (let px = -30; px <= VIEW_W + 30; px += 8) {
    const wx = cam.x + (px - VIEW_W / 2) / SCALE;
    const py = sy(cam, world.terrainH(wx));
    if (px === -30) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = pal.groundTop;
  ctx.lineWidth = 5;
  ctx.stroke();

  // Dressing, back to front.
  for (const boat of world.boats) {
    const x = sx(cam, boat.x);
    if (x < -80 || x > VIEW_W + 80) continue;
    drawBoat(ctx, pal, x, sy(cam, 0) + 2, boat.s, boat.hue, t, boat.phase);
  }
  for (const house of world.houses) {
    const x = sx(cam, house.x);
    if (x < -90 || x > VIEW_W + 90) continue;
    drawHouse(ctx, pal, x, sy(cam, house.y) + 3, house.s, house.roof, house.lit, night);
  }
  for (const tent of world.tents) {
    const x = sx(cam, tent.x);
    if (x < -90 || x > VIEW_W + 90) continue;
    drawTent(ctx, x, sy(cam, tent.y) + 3, tent.s, tent.hue);
  }
  for (const tree of world.trees) {
    const x = sx(cam, tree.x);
    if (x < -70 || x > VIEW_W + 70) continue;
    drawTree(ctx, pal, x, sy(cam, tree.y) + 3, tree.s, tree.hue, t);
  }

  // String lights sagging between poles near each pad.
  for (const str of world.strings) {
    const ax = sx(cam, str.x0), ay = sy(cam, str.y0);
    const bx = sx(cam, str.x1), by = sy(cam, str.y1);
    if (bx < -60 || ax > VIEW_W + 60) continue;
    ctx.strokeStyle = 'rgba(40,32,40,0.7)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ax, sy(cam, world.terrainH(str.x0)));
    ctx.lineTo(ax, ay);
    ctx.moveTo(bx, sy(cam, world.terrainH(str.x1)));
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo((ax + bx) / 2, Math.max(ay, by) + 26, bx, by);
    ctx.stroke();
    const bulbCols = ['#ffd27a', '#ff9a7a', '#8affd8', '#c99aff', '#7ac9ff'];
    for (let i = 1; i < 9; i++) {
      const f = i / 9;
      const px = lerp(ax, bx, f);
      const py = lerp(ay, by, f) + Math.sin(f * Math.PI) * 24 + 4;
      const tw = 0.7 + 0.3 * Math.sin(t * 3 + str.phase + i * 1.3);
      ctx.globalAlpha = tw;
      ctx.fillStyle = bulbCols[i % bulbCols.length];
      ctx.beginPath();
      ctx.arc(px, py, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = tw * 0.3;
      ctx.beginPath();
      ctx.arc(px, py, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}

function drawPad(ctx, G, pad, isTarget, isLaunch) {
  const { cam, pal, t } = G;
  const x = sx(cam, pad.x);
  const y = sy(cam, pad.y);
  if (x < -220 || x > VIEW_W + 220) return;
  const r = pad.r * SCALE;
  // Flattened pad disc with painted rings.
  ctx.fillStyle = isTarget ? 'rgba(255,210,110,0.30)' : 'rgba(240,235,220,0.20)';
  ctx.beginPath();
  ctx.ellipse(x, y + 3, r, r * 0.20, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = isTarget ? pal.accent : 'rgba(255,255,255,0.55)';
  ctx.lineWidth = isTarget ? 3.4 : 2;
  ctx.beginPath();
  ctx.ellipse(x, y + 3, r * 0.72, r * 0.145, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(x, y + 3, r * 0.38, r * 0.08, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (isTarget) {
    // Pulsing beacon column so the goal reads from far away.
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.2);
    const bg = ctx.createLinearGradient(0, y, 0, y - 300);
    bg.addColorStop(0, 'rgba(255,205,110,' + (0.13 + pulse * 0.08) + ')');
    bg.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.34, y);
    ctx.lineTo(x - r * 0.16, y - 300);
    ctx.lineTo(x + r * 0.16, y - 300);
    ctx.lineTo(x + r * 0.34, y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,150,' + (0.5 + pulse * 0.5) + ')';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(x, y + 3, r * (0.85 + pulse * 0.3), r * 0.17 * (0.85 + pulse * 0.3), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Banner poles with bunting and the pad name.
  for (const side of [-1, 1]) {
    const px = x + side * r * 0.95;
    ctx.strokeStyle = '#5a4030';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px, y + 2);
    ctx.lineTo(px, y - 52);
    ctx.stroke();
  }
  const flagCols = ['#d94f5e', '#f2a83b', '#2aa198', '#8a5ac9', '#f7e3b0'];
  for (let i = 0; i < 9; i++) {
    const f = i / 8;
    const px = lerp(x - r * 0.95, x + r * 0.95, f);
    const py = y - 52 + Math.sin(f * Math.PI) * 13;
    ctx.fillStyle = flagCols[i % flagCols.length];
    ctx.beginPath();
    ctx.moveTo(px - 6, py);
    ctx.lineTo(px + 6, py);
    ctx.lineTo(px, py + 12);
    ctx.closePath();
    ctx.fill();
  }
  const label = isLaunch ? 'LAUNCH' : pad.name.toUpperCase();
  ctx.font = '700 13px system-ui, sans-serif';
  const w = ctx.measureText(label).width + 18;
  panel(ctx, pal, x - w / 2, y - 88, w, 24, 12);
  text(ctx, label, x, y - 75, 13, isTarget ? pal.accent : '#f2ecdc', 'center', 700);
}

export { drawLantern, drawBird, drawWindBands, drawThermals, drawTerrain, drawPad };
