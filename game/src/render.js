// Lantern Drift — all drawing. Canvas 2D only, no assets: sky gradients,
// parallax fells, island terrain, festival dressing, the striped envelope,
// and the instrument HUD (wind-band forecast, envelope thermometer,
// propane gauge, route strip). The renderer is a pure function of the
// game state plus the clock, which is what makes screenshot staging exact.

import { VIEW_W, VIEW_H, COLOURWAYS, clamp, lerp, fmtTime, fmtScore } from './config.js';
import { BAND_H, BAND_COUNT } from './world.js';

export const SCALE = 3.0; // pixels per metre

export function makeCam() {
  return { x: 200, y: 90 };
}

function sx(cam, x) { return (x - cam.x) * SCALE + VIEW_W / 2; }
function sy(cam, y) { return VIEW_H / 2 - (y - cam.y) * SCALE; }

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function panel(ctx, pal, x, y, w, h, r) {
  roundRect(ctx, x, y, w, h, r == null ? 14 : r);
  ctx.fillStyle = pal.panel;
  ctx.fill();
  ctx.strokeStyle = pal.panelLine;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

export function text(ctx, str, x, y, size, colour, align, weight) {
  ctx.font = (weight || 600) + ' ' + size + 'px system-ui, sans-serif';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
}

function skyGradient(ctx, pal) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, pal.skyTop);
  g.addColorStop(0.45, pal.skyMid);
  g.addColorStop(0.78, pal.skyLow);
  g.addColorStop(1, pal.horizon);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function drawStars(ctx, world, pal, cam, t) {
  if (pal.stars <= 0) return;
  for (const s of world.stars) {
    const x = ((s.x * VIEW_W * 1.4 - cam.x * 0.6) % (VIEW_W + 40) + VIEW_W + 40) % (VIEW_W + 40) - 20;
    const y = s.y * VIEW_H;
    const tw = 0.55 + 0.45 * Math.sin(t * 2 + s.tw);
    ctx.globalAlpha = pal.stars * tw;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSunMoon(ctx, route, pal, cam, t) {
  const isNight = route.sky === 'night' || route.sky === 'aurora';
  const x = VIEW_W * 0.78 - (cam.x % 900) * 0.03;
  const y = route.sky === 'dusk' || route.sky === 'dawn' ? VIEW_H * 0.58 : VIEW_H * 0.20;
  const glow = ctx.createRadialGradient(x, y, 4, x, y, isNight ? 90 : 190);
  glow.addColorStop(0, pal.sunGlow);
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 200, y - 200, 400, 400);
  ctx.fillStyle = pal.sun;
  ctx.beginPath();
  ctx.arc(x, y, isNight ? 26 : 34, 0, Math.PI * 2);
  ctx.fill();
  if (isNight) {
    // Crescent shadow and a couple of maria.
    ctx.fillStyle = pal.skyMid;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(x + 13, y - 7, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawAurora(ctx, t) {
  for (let ribbon = 0; ribbon < 3; ribbon++) {
    ctx.beginPath();
    const baseY = 60 + ribbon * 46;
    for (let x = -20; x <= VIEW_W + 20; x += 16) {
      const y = baseY + Math.sin(x * 0.004 + t * 0.25 + ribbon * 1.7) * 34
        + Math.sin(x * 0.011 - t * 0.4) * 12;
      if (x === -20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    for (let x = VIEW_W + 20; x >= -20; x -= 16) {
      const y = baseY + 74 + Math.sin(x * 0.004 + t * 0.25 + ribbon * 1.7) * 34;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(0, baseY - 40, 0, baseY + 110);
    const hues = ['rgba(90,255,190,', 'rgba(120,220,255,', 'rgba(190,140,255,'];
    g.addColorStop(0, hues[ribbon] + '0)');
    g.addColorStop(0.45, hues[ribbon] + '0.30)');
    g.addColorStop(1, hues[ribbon] + '0)');
    ctx.fillStyle = g;
    ctx.fill();
  }
}

// Layered silhouette ridges with parallax; `seedOff` varies the profile.
function drawRidge(ctx, cam, colour, baseY, amp, parallax, seedOff) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(-20, VIEW_H);
  for (let px = -20; px <= VIEW_W + 20; px += 14) {
    const wx = (px + cam.x * SCALE * parallax) / SCALE;
    const y = baseY
      - Math.abs(Math.sin(wx * 0.006 + seedOff)) * amp
      - Math.sin(wx * 0.021 + seedOff * 2.3) * amp * 0.32
      - Math.sin(wx * 0.055 + seedOff * 5.1) * amp * 0.10;
    ctx.lineTo(px, y + (cam.y - 90) * SCALE * parallax * 0.55);
  }
  ctx.lineTo(VIEW_W + 20, VIEW_H);
  ctx.closePath();
  ctx.fill();
}

function drawCloud(ctx, pal, x, y, s, puffs, seed) {
  ctx.fillStyle = pal.cloudShade;
  for (let i = 0; i < puffs; i++) {
    const ox = (i - (puffs - 1) / 2) * 34 * s + Math.sin(seed + i * 2.1) * 8 * s;
    const oy = Math.cos(seed + i * 1.7) * 7 * s + 6 * s;
    const r = (24 - Math.abs(i - (puffs - 1) / 2) * 4) * s;
    ctx.beginPath();
    ctx.ellipse(x + ox, y + oy, r * 1.5, r * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = pal.cloud;
  for (let i = 0; i < puffs; i++) {
    const ox = (i - (puffs - 1) / 2) * 34 * s + Math.sin(seed + i * 2.1) * 8 * s;
    const oy = Math.cos(seed + i * 1.7) * 7 * s;
    const r = (24 - Math.abs(i - (puffs - 1) / 2) * 4) * s;
    ctx.beginPath();
    ctx.ellipse(x + ox, y + oy, r * 1.5, r * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// The balloon itself, drawn at screen position (x, y) = envelope centre.
// `s` is overall scale (1 in flight). Flame 0..1, venting puffs from the
// crown, parcel shows the festival crate in the basket.
export function drawBalloon(ctx, x, y, s, colourway, flame, venting, tilt, parcel, t) {
  const gores = COLOURWAYS[colourway % COLOURWAYS.length].gores;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt || 0);
  ctx.scale(s * 1.18, s);

  const R = 40;              // envelope radius, px at scale 1
  const basketY = R + 34;    // basket top below envelope centre

  // Rigging lines from envelope equator to basket corners.
  ctx.strokeStyle = 'rgba(40,30,25,0.75)';
  ctx.lineWidth = 1.6;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * R * 0.62, R * 0.72);
    ctx.lineTo(side * 15, basketY);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(side * R * 0.30, R * 0.92);
    ctx.lineTo(side * 15, basketY);
    ctx.stroke();
  }

  // Envelope: vertical gores clipped to a balloon silhouette (round top,
  // tapering throat). Each gore is a curved wedge from crown to throat.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, -R - 4);
  ctx.bezierCurveTo(R * 1.02, -R - 2, R * 1.06, R * 0.45, R * 0.42, R * 0.98);
  ctx.lineTo(-R * 0.42, R * 0.98);
  ctx.bezierCurveTo(-R * 1.06, R * 0.45, -R * 1.02, -R - 2, 0, -R - 4);
  ctx.closePath();
  ctx.clip();
  const goreCount = 9;
  for (let i = 0; i < goreCount; i++) {
    const u0 = i / goreCount;
    const u1 = (i + 1) / goreCount;
    // Map u across the silhouette with a sine squeeze at the edges.
    const x0 = Math.sin((u0 - 0.5) * Math.PI) * R * 1.08;
    const x1 = Math.sin((u1 - 0.5) * Math.PI) * R * 1.08;
    ctx.fillStyle = gores[i % gores.length];
    ctx.beginPath();
    ctx.moveTo(x0 * 0.25, -R - 6);
    ctx.quadraticCurveTo(x0, 0, x0 * 0.42, R + 2);
    ctx.lineTo(x1 * 0.42, R + 2);
    ctx.quadraticCurveTo(x1, 0, x1 * 0.25, -R - 6);
    ctx.closePath();
    ctx.fill();
  }
  // Horizontal festival band and shading.
  ctx.fillStyle = 'rgba(255,215,130,0.9)';
  ctx.fillRect(-R - 4, R * 0.30, (R + 4) * 2, 7);
  const shade = ctx.createLinearGradient(-R, 0, R, 0);
  shade.addColorStop(0, 'rgba(20,10,40,0.34)');
  shade.addColorStop(0.32, 'rgba(255,255,255,0.20)');
  shade.addColorStop(0.55, 'rgba(255,255,255,0)');
  shade.addColorStop(1, 'rgba(20,10,40,0.38)');
  ctx.fillStyle = shade;
  ctx.fillRect(-R - 6, -R - 8, (R + 6) * 2, R * 2 + 14);
  ctx.restore();

  // Silhouette outline and crown cap.
  ctx.beginPath();
  ctx.moveTo(0, -R - 4);
  ctx.bezierCurveTo(R * 1.02, -R - 2, R * 1.06, R * 0.45, R * 0.42, R * 0.98);
  ctx.lineTo(-R * 0.42, R * 0.98);
  ctx.bezierCurveTo(-R * 1.06, R * 0.45, -R * 1.02, -R - 2, 0, -R - 4);
  ctx.closePath();
  ctx.strokeStyle = 'rgba(30,20,30,0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = gores[1 % gores.length];
  ctx.beginPath();
  ctx.ellipse(0, -R - 3, 9, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Vent puff: a pale plume from the crown while venting.
  if (venting) {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 4; i++) {
      const py = -R - 12 - i * 11 - ((t * 40 + i * 13) % 11);
      const pr = 6 + i * 3.5;
      ctx.beginPath();
      ctx.arc(Math.sin(t * 6 + i * 2) * 4, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Burner block and flame, between throat and basket.
  ctx.fillStyle = '#3a3f4a';
  roundRect(ctx, -7, basketY - 16, 14, 10, 3);
  ctx.fill();
  if (flame > 0.02) {
    const flick = 0.85 + 0.3 * Math.sin(t * 47) * Math.sin(t * 31);
    const fh = (30 + flame * 26) * flick;
    const fg = ctx.createLinearGradient(0, basketY - 14, 0, basketY - 14 - fh);
    fg.addColorStop(0, 'rgba(255,240,190,0.98)');
    fg.addColorStop(0.4, 'rgba(255,170,60,0.92)');
    fg.addColorStop(1, 'rgba(255,90,40,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-17, basketY - 14);
    ctx.quadraticCurveTo(-4, basketY - 14 - fh * 0.6, Math.sin(t * 39) * 3, basketY - 14 - fh);
    ctx.quadraticCurveTo(9, basketY - 14 - fh * 0.6, 17, basketY - 14);
    ctx.closePath();
    ctx.fill();
    const glow = ctx.createRadialGradient(0, basketY - 30, 2, 0, basketY - 30, 70);
    glow.addColorStop(0, 'rgba(255,180,80,0.35)');
    glow.addColorStop(1, 'rgba(255,180,80,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-72, basketY - 102, 144, 144);
  }

  // Basket: woven wicker with a rim, sandbags, and the parcel crate.
  const bw = 36, bh = 28;
  ctx.fillStyle = '#8a5a34';
  ctx.beginPath();
  ctx.moveTo(-bw / 2, basketY);
  ctx.lineTo(bw / 2, basketY);
  ctx.lineTo(bw / 2 - 5, basketY + bh);
  ctx.lineTo(-bw / 2 + 5, basketY + bh);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,40,18,0.65)';
  ctx.lineWidth = 1.4;
  for (let i = 1; i < 4; i++) {
    const yy = basketY + (bh / 4) * i;
    const inset = 5 * (i / 4);
    ctx.beginPath();
    ctx.moveTo(-bw / 2 + inset, yy);
    ctx.lineTo(bw / 2 - inset, yy);
    ctx.stroke();
  }
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 7, basketY + 1);
    ctx.lineTo(i * 6, basketY + bh - 1);
    ctx.stroke();
  }
  ctx.fillStyle = '#a8743f';
  roundRect(ctx, -bw / 2 - 2, basketY - 4, bw + 4, 8, 3);
  ctx.fill();
  // Sandbags on the sides.
  ctx.fillStyle = '#c9b18a';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * (bw / 2 + 3), basketY + 14, 6, 10, side * 0.15, 0, Math.PI * 2);
    ctx.fill();
  }
  if (parcel) {
    // The festival parcel: a ribboned crate peeking over the rim.
    ctx.fillStyle = '#e8d9b8';
    roundRect(ctx, -11, basketY - 17, 22, 15, 2);
    ctx.fill();
    ctx.strokeStyle = '#b08a4a';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#d94f5e';
    ctx.fillRect(-2, basketY - 17, 4, 15);
    ctx.fillRect(-11, basketY - 11, 22, 3.5);
    ctx.beginPath();
    ctx.ellipse(-5, basketY - 19, 5, 3.4, -0.5, 0, Math.PI * 2);
    ctx.ellipse(5, basketY - 19, 5, 3.4, 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Pilot's head and scarf above the rim.
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath();
  ctx.arc(10, basketY - 9, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a3226';
  ctx.beginPath();
  ctx.arc(10, basketY - 12, 6.5, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fill();
  ctx.strokeStyle = '#d94f5e';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(7, basketY - 4);
  ctx.quadraticCurveTo(-4, basketY - 2 + Math.sin(t * 5) * 2.4, -15, basketY + 3 + Math.sin(t * 5 + 1) * 3);
  ctx.stroke();

  ctx.restore();
}

// Sky, stars, sun/moon, aurora, parallax ridges and clouds, in order.
export function drawSkyLayer(ctx, G) {
  const { world, pal, cam, t, route } = G;
  skyGradient(ctx, pal);
  drawStars(ctx, world, pal, cam, t);
  if (route.sky === 'aurora') drawAurora(ctx, t);
  drawSunMoon(ctx, route, pal, cam, t);
  const horizonY = VIEW_H * 0.86 + (cam.y - 90) * SCALE * 0.16;
  drawRidge(ctx, cam, pal.far, horizonY - 130, 120, 0.10, 1.7);
  drawRidge(ctx, cam, pal.mid, horizonY - 60, 92, 0.20, 4.2);
  // Distant festival balloons drifting between the ridges.
  for (const d of world.distant) {
    const x = sx(cam, d.x + Math.sin(t * 0.05 + d.phase) * 60);
    const y = sy(cam, d.y + Math.sin(t * 0.4 + d.phase) * 4);
    if (x < -90 || x > VIEW_W + 90 || y < -90 || y > VIEW_H + 40) continue;
    ctx.globalAlpha = 0.75;
    drawBalloon(ctx, x, y, d.s * 0.62, Math.floor(d.hue * COLOURWAYS.length), 0, false, Math.sin(t + d.phase) * 0.02, false, t);
    ctx.globalAlpha = 1;
  }
  for (const cloud of world.clouds) {
    const driftX = cloud.x + t * cloud.drift * 2.2;
    const x = (driftX - cam.x * 0.55) * SCALE * 0.62 + VIEW_W / 2;
    const wrapped = ((x % (VIEW_W + 700)) + VIEW_W + 700) % (VIEW_W + 700) - 350;
    const y = sy(cam, cloud.y) * 0.55 + VIEW_H * 0.16;
    if (y < -120 || y > VIEW_H + 60) continue;
    ctx.globalAlpha = 0.55;
    drawCloud(ctx, pal, wrapped, y, cloud.s * 0.52, cloud.puff, cloud.seed);
    ctx.globalAlpha = 1;
  }
  drawRidge(ctx, cam, pal.near, horizonY + 26, 64, 0.36, 8.9);
}
