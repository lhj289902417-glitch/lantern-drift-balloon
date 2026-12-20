// Lantern Drift — menu screens: title, the festival grounds (route cards,
// upgrade stalls, envelope colourways), how-to-play, pause and results.
// Buttons are registered into G.buttons each frame as {x,y,w,h,action,arg}
// so mouse and touch share one hit-test in game.js.

import {
  VIEW_W, VIEW_H, ROUTES, UPGRADES, COLOURWAYS, PALETTES,
  clamp, fmtTime, fmtScore,
} from './config.js';
import { roundRect, panel, text, drawBalloon, drawSkyLayer } from './render.js';
import { drawTerrain, drawPad, drawLantern } from './render2.js';
import { drawLanternIcon } from './hud.js';

function button(ctx, G, x, y, w, h, label, action, arg, opts) {
  const o = opts || {};
  const hovered = G.hover && G.hover.action === action && G.hover.arg === arg;
  const pal = G.pal;
  roundRect(ctx, x, y, w, h, o.r || 14);
  ctx.fillStyle = o.disabled ? 'rgba(90,100,120,0.45)'
    : o.primary ? (hovered ? '#ffc46b' : pal.accent)
    : hovered ? 'rgba(255,255,255,0.22)' : 'rgba(20,28,44,0.66)';
  ctx.fill();
  ctx.strokeStyle = o.primary ? 'rgba(255,240,200,0.8)' : pal.panelLine;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, o.size || 19,
    o.disabled ? 'rgba(255,255,255,0.45)' : o.primary ? '#3a2410' : '#ffffff',
    'center', 800);
  if (!o.disabled) G.buttons.push({ x, y, w, h, action, arg });
}

function starRow(ctx, x, y, stars, s) {
  for (let i = 0; i < 3; i++) {
    const cx = x + i * 26 * s;
    ctx.fillStyle = i < stars ? '#ffd27a' : 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    for (let p = 0; p < 10; p++) {
      const ang = -Math.PI / 2 + p * Math.PI / 5;
      const r = (p % 2 === 0 ? 11 : 4.8) * s;
      const px = cx + Math.cos(ang) * r;
      const py = y + Math.sin(ang) * r;
      if (p === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
}

export function drawTitle(ctx, G) {
  // A living backdrop: the dawn route world, camera drifting slowly,
  // the player's balloon floating over the launch meadow.
  drawSkyLayer(ctx, G);
  drawTerrain(ctx, G);
  drawPad(ctx, G, G.world.launch, false, true);
  for (const lan of G.world.lanterns.slice(0, 10)) {
    const x = (lan.x - G.cam.x) * 3 + VIEW_W / 2;
    const y = VIEW_H / 2 - (lan.y - G.cam.y) * 3;
    if (x > -60 && x < VIEW_W + 60 && y > -60 && y < VIEW_H) {
      drawLantern(ctx, x, y, 1, G.t, lan.phase, G.pal.lantern);
    }
  }
  const bobY = 300 + Math.sin(G.t * 0.7) * 12;
  drawBalloon(ctx, 330, bobY, 1.55, G.save.colourway,
    Math.max(0, Math.sin(G.t * 0.9)) * 0.8, false, Math.sin(G.t * 0.6) * 0.03, true, G.t);

  // Title block on the right.
  const tx = 880;
  text(ctx, 'LANTERN', tx, 168, 84, '#ffffff', 'center', 800);
  text(ctx, 'DRIFT', tx, 248, 84, G.pal.accent, 'center', 800);
  text(ctx, 'a hot-air balloon festival courier game', tx, 302, 19, 'rgba(255,255,255,0.88)', 'center', 600);
  text(ctx, 'You cannot steer a balloon. You can only climb and sink', tx, 340, 16, 'rgba(255,255,255,0.72)', 'center', 600);
  text(ctx, 'into wind layers that push the way you want to go.', tx, 364, 16, 'rgba(255,255,255,0.72)', 'center', 600);

  button(ctx, G, tx - 150, 404, 300, 60, 'To the festival grounds', 'grounds', null, { primary: true, size: 20 });
  button(ctx, G, tx - 150, 480, 300, 52, 'How to fly', 'help', null, {});
  const save = G.save;
  const totalStars = Object.values(save.stars).reduce((a, b) => a + b, 0);
  text(ctx,
    save.flights + ' flights · ' + save.deliveries + ' parcels delivered · '
    + totalStars + ' stars · ' + save.coins + ' coins',
    tx, 572, 15, 'rgba(255,255,255,0.75)', 'center', 600);
  text(ctx, 'W / Space burner · S vent · A/D trim · P pause · M mute',
    VIEW_W / 2, VIEW_H - 30, 15, 'rgba(255,255,255,0.65)', 'center', 600);
}

export function drawGrounds(ctx, G) {
  drawSkyLayer(ctx, G);
  // Dim the scenery so the cards read clearly.
  ctx.fillStyle = 'rgba(8,14,28,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  text(ctx, 'THE FESTIVAL GROUNDS', 44, 48, 34, '#ffffff', 'left', 800);
  text(ctx, 'Pick a route, mind the wind bands, land the parcels gently.',
    44, 82, 16, 'rgba(255,255,255,0.75)', 'left', 600);
  // Coin purse.
  panel(ctx, G.pal, VIEW_W - 236, 24, 192, 52, 26);
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath();
  ctx.arc(VIEW_W - 204, 50, 13, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, 'c', VIEW_W - 204, 51, 15, '#8a5a10', 'center', 800);
  text(ctx, fmtScore(G.save.coins) + ' coins', VIEW_W - 182, 51, 20, '#ffffff', 'left', 800);

  // Route cards, 3 across x 2 down on the left two-thirds.
  const cardW = 262, cardH = 212, gapX = 18, gapY = 18;
  const originX = 44, originY = 112;
  ROUTES.forEach((route, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = originX + col * (cardW + gapX);
    const y = originY + row * (cardH + gapY);
    const locked = i >= G.save.unlocked;
    const selected = G.selectedRoute === i;
    const pal = PALETTES[route.sky];
    // Card sky strip.
    roundRect(ctx, x, y, cardW, cardH, 16);
    ctx.save();
    ctx.clip();
    const g = ctx.createLinearGradient(0, y, 0, y + 92);
    g.addColorStop(0, pal.skyTop);
    g.addColorStop(0.7, pal.skyLow);
    g.addColorStop(1, pal.horizon);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, cardW, 92);
    // Mini balloon + lanterns in the strip.
    drawBalloon(ctx, x + cardW - 52, y + 44, 0.42, G.save.colourway, 0.5, false, 0.03, true, G.t + i);
    drawLanternIcon(ctx, x + 34, y + 34, 0.9, pal.lantern);
    drawLanternIcon(ctx, x + 66, y + 58, 0.65, pal.lantern);
    ctx.fillStyle = 'rgba(12,18,34,0.92)';
    ctx.fillRect(x, y + 92, cardW, cardH - 92);
    ctx.restore();
    roundRect(ctx, x, y, cardW, cardH, 16);
    ctx.strokeStyle = selected ? G.pal.accent : 'rgba(255,255,255,0.18)';
    ctx.lineWidth = selected ? 3 : 1.5;
    ctx.stroke();

    text(ctx, (i + 1) + ' · ' + route.place.toUpperCase(), x + 16, y + 112, 12, pal.accent, 'left', 800);
    text(ctx, route.name, x + 16, y + 136, 19, '#ffffff', 'left', 800);
    text(ctx, route.deliveries + ' parcels · ' + route.lanterns + ' lanterns · par ' + fmtTime(route.par),
      x + 16, y + 160, 13, 'rgba(255,255,255,0.65)', 'left', 600);
    if (locked) {
      text(ctx, 'Finish the route before to unlock', x + 16, y + 188, 13, 'rgba(255,255,255,0.5)', 'left', 600);
      text(ctx, 'LOCKED', x + cardW - 16, y + 112, 12, 'rgba(255,255,255,0.55)', 'right', 800);
    } else {
      starRow(ctx, x + 26, y + 188, G.save.stars[route.id] || 0, 0.85);
      const best = G.save.best[route.id];
      text(ctx, best ? 'best ' + fmtScore(best) : 'not flown yet',
        x + cardW - 16, y + 188, 13, 'rgba(255,255,255,0.7)', 'right', 700);
      G.buttons.push({ x, y, w: cardW, h: cardH, action: 'selectRoute', arg: i });
    }
  });

  // Selected route briefing + launch, under the cards.
  const route = ROUTES[G.selectedRoute];
  const by = originY + 2 * cardH + gapY + 16;
  panel(ctx, G.pal, originX, by, cardW * 3 + gapX * 2, 96);
  text(ctx, route.blurb, originX + 20, by + 26, 16, '#ffffff', 'left', 600);
  text(ctx, route.blurb2, originX + 20, by + 50, 16, '#ffffff', 'left', 600);
  text(ctx, route.catchLine, originX + 20, by + 76, 15, G.pal.accent, 'left', 700);
  button(ctx, G, originX + cardW * 3 + gapX * 2 - 216, by + 18, 196, 60,
    'Launch balloon', 'launch', G.selectedRoute, { primary: true, size: 20 });

  // Right column: upgrade stalls and colourways.
  const rx = originX + cardW * 3 + gapX * 2 + 24;
  const rw = VIEW_W - rx - 44;
  panel(ctx, G.pal, rx, originY, rw, 300);
  text(ctx, 'BALLOON STALLS', rx + 18, originY + 26, 15, G.pal.accent, 'left', 800);
  UPGRADES.forEach((up, i) => {
    const y = originY + 52 + i * 82;
    const level = G.save.levels[up.id];
    text(ctx, up.name, rx + 18, y + 8, 17, '#ffffff', 'left', 800);
    // Level pips.
    for (let p = 0; p < 3; p++) {
      ctx.fillStyle = p <= level ? G.pal.good : 'rgba(255,255,255,0.2)';
      roundRect(ctx, rx + 118 + p * 20, y, 15, 10, 3);
      ctx.fill();
    }
    text(ctx, up.lines[level], rx + 18, y + 32, 13, 'rgba(255,255,255,0.72)', 'left', 600);
    text(ctx, up.blurb, rx + 18, y + 52, 12, 'rgba(255,255,255,0.5)', 'left', 600);
    if (level < 2) {
      const cost = up.costs[level + 1];
      button(ctx, G, rx + rw - 118, y + 26, 100, 38, cost + ' coins', 'buy', up.id,
        { size: 15, disabled: G.save.coins < cost });
    } else {
      text(ctx, 'finest', rx + rw - 68, y + 45, 14, G.pal.good, 'center', 800);
    }
  });

  panel(ctx, G.pal, rx, originY + 316, rw, 140);
  text(ctx, 'ENVELOPE COLOURS', rx + 18, originY + 342, 15, G.pal.accent, 'left', 800);
  COLOURWAYS.forEach((cw, i) => {
    const cx = rx + 44 + i * 62;
    const cy = originY + 392;
    // Mini envelope swatch.
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.clip();
    cw.gores.forEach((colour, gi) => {
      ctx.fillStyle = colour;
      ctx.fillRect(cx - 24 + gi * 12, cy - 24, 12, 48);
    });
    ctx.restore();
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.strokeStyle = G.save.colourway === i ? G.pal.accent : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = G.save.colourway === i ? 3.4 : 1.6;
    ctx.stroke();
    G.buttons.push({ x: cx - 28, y: cy - 28, w: 56, h: 56, action: 'colourway', arg: i });
  });
  text(ctx, COLOURWAYS[G.save.colourway].name, rx + rw / 2, originY + 436, 15, '#ffffff', 'center', 700);

  button(ctx, G, rx, by, rw, 44, 'How to fly', 'help', null, { size: 16 });
  button(ctx, G, rx, by + 54, rw, 42, 'Back to title', 'title', null, { size: 16 });
}

export function drawHelp(ctx, G) {
  ctx.fillStyle = 'rgba(6,10,22,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 820, h = 600, x = (VIEW_W - w) / 2, y = (VIEW_H - h) / 2;
  panel(ctx, G.pal, x, y, w, h, 20);
  text(ctx, 'HOW TO FLY A BALLOON', VIEW_W / 2, y + 46, 30, '#ffffff', 'center', 800);
  const lines = [
    ['The one rule', 'A balloon has no engine and no rudder. The wind carries you,'],
    ['', 'and the wind blows different ways at different heights.'],
    ['', 'Climb or sink into the layer that pushes where you want to go.'],
    ['Burner', 'Hold W, Space or press-and-hold: heats the envelope, you climb.'],
    ['Vent', 'Hold S or Down: dumps hot air from the crown, you sink fast.'],
    ['Fan trim', 'A / D nudges you sideways a little. The wind does the real work.'],
    ['Wind bands', 'Gold chevrons push east, blue push west. The forecast column'],
    ['', 'on the left shows every layer; your layer is outlined.'],
    ['Parcels', 'Land gently on the glowing pad: slow sink, slow drift,'],
    ['', 'inside the rings. The softer the touchdown, the bigger the bonus.'],
    ['Lanterns', 'Gold sky lanterns are worth 150, more in a quick combo.'],
    ['Propane', 'Burning costs propane. Pads refill you; empty tanks end the run.'],
    ['Hazards', 'Birds rock the basket and tear canvas. Thermals lift for free.'],
    ['', 'Water is a slow, wet embarrassment, not the end.'],
  ];
  let ly = y + 96;
  for (const [head, body] of lines) {
    if (head) text(ctx, head, x + 44, ly, 17, G.pal.accent, 'left', 800);
    text(ctx, body, x + 196, ly, 16, 'rgba(255,255,255,0.92)', 'left', 600);
    ly += 29;
  }
  button(ctx, G, VIEW_W / 2 - 110, y + h - 72, 220, 50, 'Got it', 'closeHelp', null, { primary: true });
}

export function drawPause(ctx, G) {
  ctx.fillStyle = 'rgba(6,10,22,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 440, h = 400, x = (VIEW_W - w) / 2, y = (VIEW_H - h) / 2;
  panel(ctx, G.pal, x, y, w, h, 20);
  text(ctx, 'DRIFTING… PAUSED', VIEW_W / 2, y + 52, 30, '#ffffff', 'center', 800);
  text(ctx, G.route.name + ' · ' + G.deliveriesDone + ' of ' + G.world.pads.length + ' parcels',
    VIEW_W / 2, y + 92, 16, 'rgba(255,255,255,0.75)', 'center', 600);
  button(ctx, G, VIEW_W / 2 - 140, y + 126, 280, 54, 'Keep flying', 'resume', null, { primary: true });
  button(ctx, G, VIEW_W / 2 - 140, y + 194, 280, 50, 'Restart route', 'restart', null, {});
  button(ctx, G, VIEW_W / 2 - 140, y + 258, 280, 50,
    G.save.muted ? 'Unmute sound' : 'Mute sound', 'mute', null, {});
  button(ctx, G, VIEW_W / 2 - 140, y + 322, 280, 50, 'Abandon flight', 'abandon', null, {});
}

export function drawResults(ctx, G) {
  ctx.fillStyle = 'rgba(6,10,22,0.58)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const r = G.results;
  const w = 620, h = 560, x = (VIEW_W - w) / 2, y = (VIEW_H - h) / 2;
  panel(ctx, G.pal, x, y, w, h, 22);
  text(ctx, r.won ? 'ALL PARCELS DELIVERED' : 'THE FLIGHT ENDS',
    VIEW_W / 2, y + 52, 32, r.won ? G.pal.accent : '#ffffff', 'center', 800);
  text(ctx, r.headline, VIEW_W / 2, y + 90, 17, 'rgba(255,255,255,0.8)', 'center', 600);
  if (r.won) starRow(ctx, VIEW_W / 2 - 40, y + 132, r.stars, 1.5);

  const rows = [
    ['Parcels landed', r.deliveries + ' / ' + r.totalPads, fmtScore(r.deliveryScore)],
    ['Sky lanterns', String(r.lanterns), fmtScore(r.lanternScore)],
    ['Gentle-touchdown bonuses', '', fmtScore(r.gentleScore)],
    ['Time ' + fmtTime(r.elapsed) + ' (par ' + fmtTime(r.par) + ')', '', fmtScore(r.timeScore)],
    ['Propane to spare', Math.round(r.fuelLeft) + '', fmtScore(r.fuelScore)],
  ];
  let ry = y + (r.won ? 176 : 140);
  for (const [label, mid, value] of rows) {
    text(ctx, label, x + 56, ry, 17, 'rgba(255,255,255,0.88)', 'left', 600);
    if (mid) text(ctx, mid, x + w - 170, ry, 17, 'rgba(255,255,255,0.65)', 'right', 600);
    text(ctx, value, x + w - 56, ry, 17, '#ffffff', 'right', 800);
    ry += 36;
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x + 56, ry - 8);
  ctx.lineTo(x + w - 56, ry - 8);
  ctx.stroke();
  text(ctx, 'TOTAL', x + 56, ry + 22, 20, G.pal.accent, 'left', 800);
  text(ctx, fmtScore(r.total), x + w - 56, ry + 22, 30, '#ffffff', 'right', 800);
  text(ctx, '+' + r.coins + ' festival coins' + (r.newBest ? ' · new best for this route!' : ''),
    VIEW_W / 2, ry + 62, 16, G.pal.good, 'center', 700);

  const by = y + h - 78;
  if (r.won && r.nextRoute != null) {
    button(ctx, G, x + 44, by, 250, 54, 'Next route', 'next', null, { primary: true });
    button(ctx, G, x + w - 294, by, 250, 54, 'Festival grounds', 'grounds', null, {});
  } else {
    button(ctx, G, x + 44, by, 250, 54, 'Fly it again', 'restart', null, { primary: true });
    button(ctx, G, x + w - 294, by, 250, 54, 'Festival grounds', 'grounds', null, {});
  }
}

export { button, starRow };
