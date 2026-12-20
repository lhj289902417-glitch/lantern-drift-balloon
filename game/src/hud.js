// Lantern Drift — the flight scene composition and the instrument HUD:
// wind-band forecast column, envelope thermometer, propane gauge,
// altimeter / variometer, route strip, target pointer and messages.

import { VIEW_W, VIEW_H, clamp, lerp, fmtTime, fmtScore } from './config.js';
import { BAND_H, BAND_COUNT } from './world.js';
import { SCALE, roundRect, panel, text, drawBalloon, drawSkyLayer } from './render.js';
import {
  sx, sy, drawLantern, drawBird, drawWindBands, drawThermals,
  drawTerrain, drawPad,
} from './render2.js';

export function drawFlight(ctx, G) {
  const { world, cam, pal, t, balloon } = G;
  drawSkyLayer(ctx, G);
  drawWindBands(ctx, G);
  drawThermals(ctx, G);
  drawTerrain(ctx, G);
  drawPad(ctx, G, world.launch, false, true);
  world.pads.forEach((pad, i) => {
    drawPad(ctx, G, pad, i === G.deliveriesDone && !G.finished, false);
  });

  // Sky lanterns still waiting to be collected.
  for (const lan of world.lanterns) {
    if (lan.taken) continue;
    const x = sx(cam, lan.x);
    const y = sy(cam, lan.y);
    if (x < -70 || x > VIEW_W + 70 || y < -70 || y > VIEW_H + 70) continue;
    drawLantern(ctx, x, y, 1, t, lan.phase, pal.lantern);
  }
  for (const bird of world.birds) {
    const x = sx(cam, bird.x);
    const y = sy(cam, bird.y);
    if (x < -60 || x > VIEW_W + 60 || y < -60 || y > VIEW_H + 60) continue;
    drawBird(ctx, x, y, bird, t);
  }

  // Balloon shadow on the ground below: the landing judgement aid.
  const groundY = Math.max(world.terrainH(balloon.x), 0);
  const heightAbove = Math.max(0, balloon.y - 17 - groundY);
  const shadowScale = clamp(1 - heightAbove / 260, 0.25, 1);
  ctx.fillStyle = 'rgba(10,16,28,' + (0.34 * shadowScale) + ')';
  ctx.beginPath();
  ctx.ellipse(
    sx(cam, balloon.x) + heightAbove * 0.22,
    sy(cam, groundY) + 5,
    46 * shadowScale, 10 * shadowScale, 0, 0, Math.PI * 2,
  );
  ctx.fill();
  // Plumb line from basket to shadow when low.
  if (heightAbove < 90) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(sx(cam, balloon.x), sy(cam, balloon.y - 17));
    ctx.lineTo(sx(cam, balloon.x), sy(cam, groundY));
    ctx.stroke();
    ctx.setLineDash([]);
  }

  drawBalloon(
    ctx, sx(cam, balloon.x), sy(cam, balloon.y), 1,
    G.save.colourway, balloon.flame, balloon.venting,
    balloon.tilt, !G.finished, t,
  );

  // Particles (lantern sparks, landing dust, confetti, splash).
  for (const p of G.particles) {
    const x = sx(cam, p.x);
    const y = sy(cam, p.y);
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.colour;
    if (p.shape === 'rect') {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.rot);
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(x, y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // Floating score text.
  for (const f of G.floaters) {
    const x = sx(cam, f.x);
    const y = sy(cam, f.y) - (1 - f.life / f.maxLife) * 54;
    ctx.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
    text(ctx, f.str, x, y, f.size || 22, f.colour, 'center', 800);
    ctx.globalAlpha = 1;
  }

  drawHud(ctx, G);
}

function gaugeBar(ctx, x, y, w, h, frac, colour, dangerFrac) {
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fill();
  const fw = Math.max(h, w * clamp(frac, 0, 1));
  roundRect(ctx, x, y, fw, h, h / 2);
  ctx.fillStyle = frac <= (dangerFrac || 0) ? '#ff7a6b' : colour;
  ctx.fill();
}

function drawHud(ctx, G) {
  const { pal, balloon, world, t } = G;
  const stats = G.stats;

  // --- Top-left: route, score, lanterns, time -------------------------
  panel(ctx, pal, 18, 16, 318, 104);
  text(ctx, G.route.name.toUpperCase(), 36, 38, 15, pal.accent, 'left', 800);
  text(ctx, fmtScore(G.score), 36, 68, 30, '#ffffff', 'left', 800);
  text(ctx, 'points', 36 + ctx.measureText(fmtScore(G.score)).width + 34, 72, 14, 'rgba(255,255,255,0.65)', 'left', 600);
  // Parcel pips.
  for (let i = 0; i < world.pads.length; i++) {
    const px = 40 + i * 26;
    ctx.fillStyle = i < G.deliveriesDone ? pal.good : 'rgba(255,255,255,0.22)';
    roundRect(ctx, px, 92, 18, 14, 3);
    ctx.fill();
    if (i === G.deliveriesDone && !G.finished) {
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 2;
      roundRect(ctx, px - 2, 90, 22, 18, 4);
      ctx.stroke();
    }
  }
  text(ctx, 'parcels', 40 + world.pads.length * 26 + 8, 100, 13, 'rgba(255,255,255,0.65)', 'left', 600);
  drawLanternIcon(ctx, 252, 62, 0.8, pal.lantern);
  text(ctx, String(G.lanternsGot), 268, 64, 20, '#ffffff', 'left', 800);
  text(ctx, fmtTime(G.elapsed), 252, 98, 18, 'rgba(255,255,255,0.9)', 'left', 700);
  text(ctx, 'par ' + fmtTime(G.route.par), 252, 38, 13, 'rgba(255,255,255,0.6)', 'left', 600);
  if (G.combo >= 2) {
    text(ctx, 'lantern combo x' + G.combo, 36, 138, 15, pal.lantern, 'left', 800);
  }

  // --- Top-right: envelope thermometer + propane + integrity ----------
  panel(ctx, pal, VIEW_W - 336, 16, 318, 104);
  const gx = VIEW_W - 318;
  text(ctx, 'ENVELOPE HEAT', gx, 36, 12, 'rgba(255,255,255,0.65)', 'left', 700);
  // Temperature bar with the neutral-buoyancy notch at 0.5.
  gaugeBar(ctx, gx, 46, 178, 14, balloon.temp, balloon.temp > 0.86 ? '#ff8a5e' : '#ffb84d', 0.16);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(gx + 178 * 0.5 - 1, 43, 2.5, 20);
  text(ctx, balloon.temp < 0.42 ? 'sinking' : balloon.temp > 0.6 ? 'climbing' : 'level',
    gx + 188, 54, 14, balloon.temp < 0.42 ? '#9fd0ff' : balloon.temp > 0.6 ? '#ffc46b' : '#cfe8d8', 'left', 700);
  text(ctx, 'PROPANE', gx, 78, 12, 'rgba(255,255,255,0.65)', 'left', 700);
  gaugeBar(ctx, gx, 88, 178, 14, balloon.fuel / stats.fuelCap, '#7ac9ff', 0.18);
  text(ctx, Math.ceil(balloon.fuel) + '', gx + 188, 96, 15, '#ffffff', 'left', 800);
  // Canvas integrity pips, top-right of the panel.
  text(ctx, 'canvas', gx + 188, 36, 11, 'rgba(255,255,255,0.55)', 'left', 600);
  for (let i = 0; i < 5; i++) {
    const px = gx + 232 + i * 14;
    ctx.fillStyle = balloon.integrity > i * 20 ? pal.good : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(px, 36, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (balloon.fuel <= 0.01) {
    const blink = Math.sin(t * 6) > 0;
    if (blink) text(ctx, 'EMPTY', gx + 226, 96, 13, '#ff8a7a', 'left', 800);
  } else if (balloon.fuel / stats.fuelCap < 0.18) {
    text(ctx, 'low', gx + 226, 96, 13, '#ffb84d', 'left', 700);
  }

  // --- Left column: wind-band forecast --------------------------------
  const fx = 18, fy = 196, fw = 132, fh = BAND_COUNT * 34 + 44;
  panel(ctx, pal, fx, fy, fw, fh);
  text(ctx, 'WIND BANDS', fx + fw / 2, fy + 18, 12, 'rgba(255,255,255,0.7)', 'center', 800);
  const forecast = world.forecast(t);
  const myBand = clamp(Math.floor(balloon.y / BAND_H), 0, BAND_COUNT - 1);
  for (let i = 0; i < BAND_COUNT; i++) {
    const band = BAND_COUNT - 1 - i; // highest band at the top
    const rowY = fy + 36 + i * 34;
    const wind = forecast[band].wind;
    const east = wind > 0;
    if (band === myBand) {
      roundRect(ctx, fx + 7, rowY - 14, fw - 14, 30, 8);
      ctx.fillStyle = 'rgba(255,210,120,0.20)';
      ctx.fill();
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    // Arrow whose length shows strength, pointing the way it pushes.
    const len = 12 + Math.min(28, Math.abs(wind) * 2.9);
    const cx = fx + fw / 2 + 14;
    const dir = east ? 1 : -1;
    ctx.strokeStyle = east ? '#ffc46b' : '#9fd0ff';
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - dir * len / 2, rowY);
    ctx.lineTo(cx + dir * len / 2, rowY);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + dir * (len / 2 + 8), rowY);
    ctx.lineTo(cx + dir * (len / 2 - 2), rowY - 6);
    ctx.lineTo(cx + dir * (len / 2 - 2), rowY + 6);
    ctx.closePath();
    ctx.fill();
    text(ctx, Math.abs(wind).toFixed(0), fx + fw - 10, rowY, 12,
      'rgba(255,255,255,0.75)', 'right', 700);
    text(ctx, (band * BAND_H) + 'm', fx + 12, rowY, 10, 'rgba(255,255,255,0.45)', 'left', 600);
  }
  text(ctx, 'climb / sink to steer', fx + fw / 2, fy + fh - 13, 11, 'rgba(255,255,255,0.55)', 'center', 600);

  // --- Right column: altimeter + variometer + wind now -----------------
  const ax = VIEW_W - 150, ay = 196;
  panel(ctx, pal, ax, ay, 132, 158);
  text(ctx, 'ALTITUDE', ax + 66, ay + 20, 12, 'rgba(255,255,255,0.65)', 'center', 800);
  const agl = Math.max(0, balloon.y - 17 - Math.max(world.terrainH(balloon.x), 0));
  text(ctx, Math.round(agl) + ' m', ax + 66, ay + 48, 27, '#ffffff', 'center', 800);
  text(ctx, 'above ground', ax + 66, ay + 70, 11, 'rgba(255,255,255,0.55)', 'center', 600);
  // Variometer needle.
  const vy = clamp(balloon.vy, -8, 8);
  text(ctx, 'CLIMB', ax + 66, ay + 96, 12, 'rgba(255,255,255,0.65)', 'center', 800);
  const barX = ax + 66;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, barX - 3, ay + 108, 6, 44, 3);
  ctx.fill();
  ctx.fillStyle = vy >= 0 ? pal.good : '#9fd0ff';
  const needleY = ay + 130 - vy * 2.6;
  ctx.beginPath();
  ctx.moveTo(barX - 11, needleY);
  ctx.lineTo(barX + 11, needleY);
  ctx.lineTo(barX, needleY + (vy >= 0 ? -9 : 9));
  ctx.closePath();
  ctx.fill();
  text(ctx, (balloon.vy >= 0 ? '+' : '') + balloon.vy.toFixed(1), barX + 24, ay + 130, 14, '#ffffff', 'left', 700);
  const windNow = G.windNow;

  // Wind-now readout under the forecast column instead (roomier).
  panel(ctx, pal, fx, fy + fh + 12, fw, 58);
  text(ctx, 'WIND HERE', fx + fw / 2, fy + fh + 30, 11, 'rgba(255,255,255,0.6)', 'center', 800);
  text(ctx, (windNow >= 0 ? 'east ' : 'west ') + Math.abs(windNow).toFixed(1) + ' m/s',
    fx + fw / 2, fy + fh + 52, 16, windNow >= 0 ? '#ffc46b' : '#9fd0ff', 'center', 800);

  // --- Bottom: route strip ---------------------------------------------
  const stripW = 760, stripX = (VIEW_W - stripW) / 2, stripY = VIEW_H - 54;
  panel(ctx, pal, stripX - 16, stripY - 26, stripW + 32, 66, 16);
  // Terrain profile of the whole route.
  ctx.beginPath();
  for (let i = 0; i <= 120; i++) {
    const wx = (i / 120) * world.length;
    const px = stripX + (i / 120) * stripW;
    const py = stripY + 22 - clamp(world.terrainH(wx), 0, 60) * 0.55;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.lineTo(stripX + stripW, stripY + 24);
  ctx.lineTo(stripX, stripY + 24);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fill();
  // Pads on the strip.
  world.pads.forEach((pad, i) => {
    const px = stripX + (pad.x / world.length) * stripW;
    const py = stripY + 22 - clamp(pad.y, 0, 60) * 0.55;
    ctx.fillStyle = i < G.deliveriesDone ? pal.good : i === G.deliveriesDone ? pal.accent : 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.arc(px, py - 6, i === G.deliveriesDone ? 6 : 4.4, 0, Math.PI * 2);
    ctx.fill();
    if (i === G.deliveriesDone && !G.finished) {
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(px, py - 6, 10 + Math.sin(t * 4) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
  });
  // Lantern dots remaining.
  ctx.fillStyle = 'rgba(255,210,120,0.8)';
  for (const lan of world.lanterns) {
    if (lan.taken) continue;
    const px = stripX + (lan.x / world.length) * stripW;
    const py = stripY - 8 - clamp(lan.y, 0, 260) * 0.055;
    ctx.beginPath();
    ctx.arc(px, py, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Balloon marker.
  const bx = stripX + clamp(balloon.x / world.length, 0, 1) * stripW;
  const by = stripY - 8 - clamp(balloon.y, 0, 260) * 0.055;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bx, by, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pal.accent2;
  ctx.beginPath();
  ctx.arc(bx, by, 3.6, 0, Math.PI * 2);
  ctx.fill();

  // --- Target pointer ----------------------------------------------------
  if (!G.finished && G.deliveriesDone < world.pads.length) {
    const pad = world.pads[G.deliveriesDone];
    const dx = pad.x - balloon.x;
    const dist = Math.round(Math.abs(dx));
    const label = pad.name + '  ·  ' + dist + ' m ' + (dx >= 0 ? 'east' : 'west');
    ctx.font = '700 16px system-ui, sans-serif';
    const w = ctx.measureText(label).width + 64;
    panel(ctx, pal, (VIEW_W - w) / 2, 16, w, 40, 20);
    // Arrow pointing toward the pad.
    const dir = dx >= 0 ? 1 : -1;
    const axp = VIEW_W / 2 - w / 2 + 26;
    ctx.fillStyle = pal.accent;
    ctx.beginPath();
    ctx.moveTo(axp + dir * 11, 36);
    ctx.lineTo(axp - dir * 7, 27);
    ctx.lineTo(axp - dir * 7, 45);
    ctx.closePath();
    ctx.fill();
    text(ctx, label, VIEW_W / 2 + 14, 37, 16, '#ffffff', 'center', 700);
    // Landing-quality hint when low over the target.
    if (Math.abs(dx) < pad.r + 44 && agl < 52) {
      const gentle = Math.abs(balloon.vy) <= stats.softSink && Math.abs(balloon.vx) <= stats.softDrift;
      const hint = G.landed ? 'touchdown — parcel away shortly'
        : gentle ? 'gentle… settle onto the pad' : 'too fast — burn to soften the sink';
      ctx.font = '700 15px system-ui, sans-serif';
      const hw = ctx.measureText(hint).width + 36;
      panel(ctx, pal, (VIEW_W - hw) / 2, 64, hw, 34, 17);
      text(ctx, hint, VIEW_W / 2, 82, 15, gentle || G.landed ? pal.good : '#ffb84d', 'center', 700);
    }
  }

  // --- Centre message ----------------------------------------------------
  if (G.message && G.message.until > t) {
    const fade = clamp((G.message.until - t) / 0.5, 0, 1);
    ctx.globalAlpha = fade;
    text(ctx, G.message.title, VIEW_W / 2, 150, 40, '#ffffff', 'center', 800);
    if (G.message.sub) {
      text(ctx, G.message.sub, VIEW_W / 2, 186, 19, pal.accent, 'center', 700);
    }
    ctx.globalAlpha = 1;
  }

  // Controls reminder, bottom-left, fades after the first half minute.
  if (G.elapsed < 34 && !G.finished) {
    ctx.globalAlpha = clamp((34 - G.elapsed) / 6, 0, 1) * 0.92;
    panel(ctx, pal, 18, VIEW_H - 96, 372, 78);
    text(ctx, 'Hold W / Space — burner (climb)', 36, VIEW_H - 74, 15, '#ffffff', 'left', 600);
    text(ctx, 'Hold S — vent (sink)   ·   A/D — fan trim', 36, VIEW_H - 50, 15, '#ffffff', 'left', 600);
    text(ctx, 'Steer by choosing a wind band. P pause · M mute', 36, VIEW_H - 27, 13, 'rgba(255,255,255,0.65)', 'left', 600);
    ctx.globalAlpha = 1;
  }
  text(ctx, G.save.muted ? 'muted (M)' : '', VIEW_W - 24, VIEW_H - 24, 13,
    'rgba(255,255,255,0.6)', 'right', 600);
}

function drawLanternIcon(ctx, x, y, s, colour) {
  const glow = ctx.createRadialGradient(x, y, 1, x, y, 22 * s);
  glow.addColorStop(0, 'rgba(255,205,110,0.5)');
  glow.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 24 * s, y - 24 * s, 48 * s, 48 * s);
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.ellipse(x, y, 8 * s, 11 * s, 0, 0, Math.PI * 2);
  ctx.fill();
}

export { drawLanternIcon };
