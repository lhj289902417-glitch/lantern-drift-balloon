// Lantern Drift — game state, flight model, input and the main loop.
//
// The flight model is deliberately balloon-like: the burner and vent only
// change envelope temperature, temperature only changes climb and sink,
// and horizontal motion comes from whichever wind band the balloon is
// sitting in (plus a whisper of fan trim). Steering IS altitude choice.

import {
  VIEW_W, VIEW_H, ROUTES, UPGRADES, PALETTES, balloonStats,
  loadSave, storeSave, clamp, lerp,
} from './config.js';
import { makeWorld, BASKET_DROP } from './world.js';
import { Sound } from './audio.js';
import { drawFlight } from './hud.js';
import {
  drawTitle, drawGrounds, drawHelp, drawPause, drawResults,
} from './screens.js';

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const sound = new Sound();

const params = new URLSearchParams(location.search);
const FREEZE = params.get('freeze') === '1';

const G = {
  screen: 'title',          // title | grounds | flight
  overlay: null,            // help | pause | results | null
  save: loadSave(),
  route: ROUTES[0],
  routeIndex: 0,
  selectedRoute: 0,
  world: null,
  pal: PALETTES.dawn,
  cam: { x: 430, y: 96 },
  balloon: null,
  stats: balloonStats({ envelope: 0, burner: 0, basket: 0 }),
  t: 0,
  elapsed: 0,
  score: 0,
  deliveryScore: 0,
  lanternScore: 0,
  gentleScore: 0,
  deliveriesDone: 0,
  lanternsGot: 0,
  combo: 0,
  comboTimer: 0,
  windNow: 0,
  landed: false,
  finished: false,
  results: null,
  message: null,
  particles: [],
  floaters: [],
  buttons: [],
  hover: null,
  shake: 0,
  strandedTimer: 0,
  finishTimer: -1,
  finishWon: false,
  birdCooldown: 0,
  warnedFuel: false,
};
sound.setMuted(G.save.muted);

function seedFor(routeIndex) {
  return 20261220 + routeIndex * 7919;
}

function setBackdrop(routeIndex) {
  G.routeIndex = routeIndex;
  G.route = ROUTES[routeIndex];
  G.world = makeWorld(G.route, seedFor(routeIndex));
  G.pal = PALETTES[G.route.sky];
}

function freshBalloon() {
  const launch = G.world.launch;
  return {
    x: launch.x, y: launch.y + BASKET_DROP,
    vx: 0, vy: 0,
    temp: 0.54, fuel: G.stats.fuelCap, integrity: 100,
    flame: 0, venting: false, tilt: 0,
  };
}

function announce(title, sub, seconds) {
  G.message = { title, sub: sub || '', until: G.t + (seconds || 3.2) };
  if (statusEl) statusEl.textContent = title + (sub ? ' — ' + sub : '');
}

function launch(routeIndex) {
  setBackdrop(routeIndex);
  G.stats = balloonStats(G.save.levels);
  G.balloon = freshBalloon();
  G.screen = 'flight';
  G.overlay = null;
  G.elapsed = 0;
  G.score = 0;
  G.deliveryScore = 0;
  G.lanternScore = 0;
  G.gentleScore = 0;
  G.deliveriesDone = 0;
  G.lanternsGot = 0;
  G.combo = 0;
  G.comboTimer = 0;
  G.landed = true;
  G.finished = false;
  G.results = null;
  G.particles = [];
  G.floaters = [];
  G.strandedTimer = 0;
  G.finishTimer = -1;
  G.warnedFuel = false;
  G.cam.x = clamp(G.balloon.x + 60, 230, G.world.length - 230);
  G.cam.y = 92;
  G.save.flights += 1;
  storeSave(G.save);
  announce(G.route.name, 'Burn to lift off — first parcel: ' + G.world.pads[0].name, 4);
}

function burst(x, y, count, colours, speed, shape, gravity) {
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.9);
    G.particles.push({
      x, y,
      vx: Math.cos(ang) * v,
      vy: Math.abs(Math.sin(ang) * v) * 0.9 + speed * 0.35,
      life: 0.9 + Math.random() * 1.1,
      maxLife: 2,
      size: shape === 'rect' ? 7 + Math.random() * 6 : 2 + Math.random() * 3.4,
      colour: colours[i % colours.length],
      shape: shape || 'dot',
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 9,
      gravity: gravity == null ? 9 : gravity,
    });
  }
}

function floater(x, y, str, colour, size) {
  G.floaters.push({ x, y, str, colour, size: size || 22, life: 1.7, maxLife: 1.7 });
}

// ---------------------------------------------------------------- input
const keys = new Set();
let pointerHeld = null; // {x, y} in canvas coords while held during flight

function inputState() {
  const burner = keys.has('KeyW') || keys.has('ArrowUp') || keys.has('Space')
    || (pointerHeld && pointerHeld.y < VIEW_H * 0.52);
  const vent = keys.has('KeyS') || keys.has('ArrowDown')
    || (pointerHeld && pointerHeld.y >= VIEW_H * 0.52);
  let trim = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) trim -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) trim += 1;
  if (pointerHeld && Math.abs(pointerHeld.x - VIEW_W / 2) > 190) {
    trim += pointerHeld.x > VIEW_W / 2 ? 1 : -1;
  }
  return { burner: !!burner, vent: !!vent, trim: clamp(trim, -1, 1) };
}

window.addEventListener('keydown', (ev) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(ev.code)) {
    ev.preventDefault();
  }
  sound.ensure();
  if (ev.repeat) return;
  keys.add(ev.code);
  if (ev.code === 'KeyM') toggleMute();
  if (ev.code === 'KeyP' || ev.code === 'Escape') {
    if (G.screen === 'flight' && !G.overlay) G.overlay = 'pause';
    else if (G.overlay === 'pause' || G.overlay === 'help') G.overlay = null;
  }
  if (ev.code === 'Enter' || ev.code === 'Space') {
    if (G.screen === 'title' && !G.overlay) G.screen = 'grounds';
    else if (G.screen === 'grounds' && !G.overlay && ev.code === 'Enter') launch(G.selectedRoute);
  }
  if (G.screen === 'grounds' && /^Digit[1-6]$/.test(ev.code)) {
    const idx = Number(ev.code.slice(5)) - 1;
    if (idx < G.save.unlocked) G.selectedRoute = idx;
  }
});
window.addEventListener('keyup', (ev) => keys.delete(ev.code));
window.addEventListener('blur', () => keys.clear());

function canvasPos(ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (ev.clientX - rect.left) / rect.width * VIEW_W,
    y: (ev.clientY - rect.top) / rect.height * VIEW_H,
  };
}

function hitButton(pos) {
  // Last registered wins: overlays draw (and register) after the scene.
  for (let i = G.buttons.length - 1; i >= 0; i--) {
    const b = G.buttons[i];
    if (pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h) return b;
  }
  return null;
}

canvas.addEventListener('pointermove', (ev) => {
  const pos = canvasPos(ev);
  G.hover = hitButton(pos);
  canvas.style.cursor = G.hover ? 'pointer' : 'default';
  if (pointerHeld) pointerHeld = pos;
});
canvas.addEventListener('pointerdown', (ev) => {
  sound.ensure();
  const pos = canvasPos(ev);
  const btn = hitButton(pos);
  if (btn) {
    sound.click();
    doAction(btn.action, btn.arg);
    return;
  }
  if (G.screen === 'flight' && !G.overlay) pointerHeld = pos;
});
window.addEventListener('pointerup', () => { pointerHeld = null; });
canvas.addEventListener('pointerleave', () => { G.hover = null; });

function toggleMute() {
  G.save.muted = !G.save.muted;
  sound.setMuted(G.save.muted);
  storeSave(G.save);
}

function doAction(action, arg) {
  if (action === 'grounds') {
    G.screen = 'grounds';
    G.overlay = null;
    setBackdrop(G.selectedRoute);
    G.cam.x = 430; G.cam.y = 96;
  } else if (action === 'title') {
    G.screen = 'title';
    G.overlay = null;
    setBackdrop(0);
    G.cam.x = 430; G.cam.y = 96;
  } else if (action === 'help') {
    G.overlay = 'help';
  } else if (action === 'closeHelp') {
    G.overlay = null;
  } else if (action === 'selectRoute') {
    G.selectedRoute = arg;
    setBackdrop(arg);
  } else if (action === 'launch') {
    launch(arg);
  } else if (action === 'buy') {
    const up = UPGRADES.find((u) => u.id === arg);
    const level = G.save.levels[arg];
    if (up && level < 2 && G.save.coins >= up.costs[level + 1]) {
      G.save.coins -= up.costs[level + 1];
      G.save.levels[arg] = level + 1;
      storeSave(G.save);
      sound.buy();
    } else {
      sound.denied();
    }
  } else if (action === 'colourway') {
    G.save.colourway = arg;
    storeSave(G.save);
  } else if (action === 'resume') {
    G.overlay = null;
  } else if (action === 'restart') {
    launch(G.routeIndex);
  } else if (action === 'next') {
    const next = Math.min(G.routeIndex + 1, ROUTES.length - 1);
    G.selectedRoute = next;
    launch(next);
  } else if (action === 'abandon') {
    G.screen = 'grounds';
    G.overlay = null;
    setBackdrop(G.selectedRoute);
    sound.quiet();
  } else if (action === 'mute') {
    toggleMute();
  }
}

// ------------------------------------------------------------- flight
function finish(won, headline) {
  if (G.finished) return;
  G.finished = true;
  const totalPads = G.world.pads.length;
  const timeScore = won ? Math.max(0, Math.round((G.route.par - G.elapsed) * 4)) : 0;
  const fuelScore = won ? Math.round(G.balloon.fuel * 3) : 0;
  const total = G.deliveryScore + G.lanternScore + G.gentleScore + timeScore + fuelScore;
  const approxMax = totalPads * 1250 + G.route.lanterns * 175;
  const stars = !won ? 0 : total >= approxMax * 0.72 ? 3 : total >= approxMax * 0.5 ? 2 : 1;
  const coins = won
    ? G.route.reward + stars * 15 + G.lanternsGot * 2
    : G.deliveriesDone * 12 + G.lanternsGot;
  G.results = {
    won, headline, stars, coins, total,
    deliveries: G.deliveriesDone, totalPads,
    lanterns: G.lanternsGot,
    deliveryScore: G.deliveryScore, lanternScore: G.lanternScore,
    gentleScore: G.gentleScore, timeScore, fuelScore,
    elapsed: G.elapsed, par: G.route.par, fuelLeft: G.balloon.fuel,
    nextRoute: won && G.routeIndex < ROUTES.length - 1 ? G.routeIndex + 1 : null,
    newBest: false,
  };
  G.score = total;
  G.save.coins += coins;
  G.save.deliveries += G.deliveriesDone;
  G.save.lanterns += G.lanternsGot;
  if (won) {
    G.save.unlocked = Math.max(G.save.unlocked, Math.min(ROUTES.length, G.routeIndex + 2));
    G.save.stars[G.route.id] = Math.max(G.save.stars[G.route.id] || 0, stars);
    if (total > (G.save.best[G.route.id] || 0)) {
      G.save.best[G.route.id] = total;
      G.results.newBest = true;
    }
  }
  storeSave(G.save);
  G.overlay = 'results';
  sound.quiet();
  if (won) sound.fanfare(); else sound.sad();
  if (statusEl) statusEl.textContent = headline + ' Score ' + total + '.';
}

function deliver(pad, sink, drift) {
  const gentleFrac = clamp(1 - sink / G.stats.softSink, 0, 1);
  const driftFrac = clamp(1 - drift / G.stats.softDrift, 0, 1);
  const gentleBonus = Math.round(420 * (gentleFrac * 0.65 + driftFrac * 0.35));
  G.deliveryScore += 800;
  G.gentleScore += gentleBonus;
  G.deliveriesDone += 1;
  G.balloon.fuel = G.stats.fuelCap;
  burst(pad.x, pad.y + 8, 46, ['#ffd27a', '#ff9a7a', '#8affd8', '#c99aff', '#7ac9ff'], 13, 'rect', 7);
  floater(pad.x, pad.y + 34, '+800 parcel', '#ffd27a', 26);
  if (gentleBonus > 40) floater(pad.x, pad.y + 24, '+' + gentleBonus + ' gentle', '#8affd8', 20);
  sound.delivery(gentleBonus > 220);
  if (G.deliveriesDone >= G.world.pads.length) {
    announce('Final parcel delivered!', 'The festival crowd goes wild', 3.4);
    G.finishTimer = 1.6;
    G.finishWon = true;
  } else {
    const next = G.world.pads[G.deliveriesDone];
    announce('Delivered to ' + pad.name, 'Next: ' + next.name + ' · propane refilled', 3.4);
  }
}

function touchdown(surface, inWater) {
  const b = G.balloon;
  const sink = Math.max(0, -b.vy);
  const drift = Math.abs(b.vx);
  b.y = surface + BASKET_DROP;
  const target = G.world.pads[G.deliveriesDone];
  const onTarget = target && Math.abs(b.x - target.x) <= target.r && !inWater;
  const gentle = sink <= G.stats.softSink && drift <= G.stats.softDrift;

  if (!gentle && !inWater) {
    // Hard arrival: bounce, tear canvas, try again.
    const damage = Math.round(8 + (sink - G.stats.softSink) * 7 + Math.max(0, drift - G.stats.softDrift) * 3);
    b.integrity = Math.max(0, b.integrity - damage);
    b.vy = Math.min(3.2, sink * 0.38);
    b.vx *= 0.55;
    G.shake = Math.min(1, damage / 26);
    burst(b.x, surface + 2, 22, ['#c9b18a', '#8a7a5a', '#e8dcc0'], 8, 'dot', 12);
    sound.thud(true);
    announce('Hard landing!', 'Canvas torn — burn to soften the sink next time', 2.6);
    if (b.integrity <= 0) finish(false, 'The envelope gives up with a sigh of canvas.');
    return;
  }

  G.landed = true;
  b.vy = 0;
  b.vx *= 0.35;
  if (inWater) {
    sound.splash();
    burst(b.x, 1, 26, ['#bfe6f7', '#7ac9ff', '#ffffff'], 8, 'dot', 14);
    announce('Splashdown', 'Burn hard to climb out of the water', 2.6);
    b.temp = Math.max(0.3, b.temp - 0.08);
    return;
  }
  sound.thud(false);
  burst(b.x, surface + 2, 14, ['#e8dcc0', '#c9b18a'], 5, 'dot', 10);
  if (onTarget && !G.finished) {
    deliver(target, sink, drift);
  } else {
    // Any other pad (or the launch meadow) tops up propane a little.
    const nearPad = G.world.pads.concat([G.world.launch])
      .find((p) => Math.abs(b.x - p.x) <= p.r);
    if (nearPad && b.fuel < G.stats.fuelCap) {
      b.fuel = Math.min(G.stats.fuelCap, b.fuel + 40);
      floater(b.x, surface + 30, '+40 propane', '#7ac9ff', 19);
      announce('Touched down at ' + nearPad.name, 'Propane topped up — burn to lift off', 2.6);
    } else if (!G.finished) {
      announce('Down in the festival fields', 'Burn to lift off again', 2.2);
    }
  }
}

function updateFlight(dt) {
  const b = G.balloon;
  const world = G.world;
  const input = inputState();
  G.elapsed += dt;
  G.birdCooldown = Math.max(0, G.birdCooldown - dt);

  // --- Envelope temperature -------------------------------------------
  const burning = input.burner && b.fuel > 0 && !G.finished;
  b.flame = lerp(b.flame, burning ? 1 : 0, Math.min(1, dt * 7));
  if (burning) {
    b.temp += G.stats.heatRate * dt;
    b.fuel = Math.max(0, b.fuel - G.stats.fuelBurn * dt);
    if (!G.warnedFuel && b.fuel / G.stats.fuelCap < 0.18) {
      G.warnedFuel = true;
      sound.warning();
      announce('Propane low', 'Land on a pad to refill', 2.6);
    }
  }
  b.venting = input.vent && !G.finished;
  if (b.venting) {
    if (!updateFlight.wasVenting) sound.vent();
    b.temp -= G.stats.ventRate * dt;
  }
  updateFlight.wasVenting = b.venting;
  // Canvas slowly returns toward ambient temperature.
  b.temp += (0.44 - b.temp) * G.stats.coolRate * 3.2 * dt;
  b.temp = clamp(b.temp, 0.05, 1);

  // --- Motion ----------------------------------------------------------
  const thermal = world.thermalAt(b.x, b.y);
  const targetVy = (b.temp - 0.5) * 2 * G.stats.lift + thermal;
  G.windNow = world.windAt(b.x, b.y, G.t);
  const targetVx = G.windNow + input.trim * G.stats.trim;

  if (G.landed) {
    b.vx = lerp(b.vx, 0, Math.min(1, dt * 2.4));
    b.vy = 0;
    const ground = Math.max(world.terrainH(b.x), 0);
    b.y = ground + BASKET_DROP;
    b.x += b.vx * dt;
    if (targetVy > 0.9 && !G.finished) {
      G.landed = false;
      b.vy = 0.6;
      announce('Airborne', '', 1.1);
    }
    // Stranded: no propane, cold envelope, nowhere to go.
    if (b.fuel <= 0 && b.temp < 0.55 && !G.finished) {
      G.strandedTimer += dt;
      if (G.strandedTimer > 3.5) {
        finish(false, 'Out of propane in a field. The festival sends a cart.');
      }
    } else {
      G.strandedTimer = 0;
    }
  } else {
    b.vy += (targetVy - b.vy) * Math.min(1, dt * 0.55);
    b.vx += (targetVx - b.vx) * Math.min(1, dt * 0.30);
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < 26) { b.x = 26; b.vx = Math.max(0, b.vx); }
    if (b.x > world.length - 26) { b.x = world.length - 26; b.vx = Math.min(0, b.vx); }
    if (b.y > 288) { b.y = 288; b.vy = Math.min(b.vy, 0); }
    const terrain = world.terrainH(b.x);
    const surface = Math.max(terrain, 0);
    if (b.y - BASKET_DROP <= surface && b.vy <= 0.4) {
      touchdown(surface, terrain <= 0.5);
    }
  }
  b.tilt = lerp(b.tilt, clamp((b.vx - G.windNow) * 0.012 + input.trim * 0.045, -0.14, 0.14), Math.min(1, dt * 3));

  // --- Lanterns ---------------------------------------------------------
  G.comboTimer -= dt;
  if (G.comboTimer <= 0) G.combo = 0;
  for (const lan of world.lanterns) {
    lan.y = lan.baseY + Math.sin(G.t * 0.8 + lan.phase) * 3.5;
    if (lan.taken || G.finished) continue;
    const dx = lan.x - b.x;
    const dy = lan.y - b.y;
    if (dx * dx + dy * dy < 19 * 19) {
      lan.taken = true;
      G.lanternsGot += 1;
      G.combo += 1;
      G.comboTimer = 7;
      const value = 150 + Math.min(10, G.combo - 1) * 25;
      G.lanternScore += value;
      burst(lan.x, lan.y, 20, ['#ffd27a', '#fff3c4', '#ffb84d'], 7, 'dot', 2);
      floater(lan.x, lan.y + 12, '+' + value, '#ffd27a', 21);
      sound.lantern(G.combo);
    }
  }

  // --- Birds ------------------------------------------------------------
  for (const bird of world.birds) {
    bird.x += bird.vx * dt;
    bird.y += Math.sin(G.t * 2.2 + bird.phase) * dt * 2.4;
    if (bird.x < -80) { bird.x = world.length + 80; }
    if (bird.x > world.length + 80) { bird.x = -80; }
    if (G.finished || G.birdCooldown > 0) continue;
    const dx = bird.x - b.x;
    const dy = bird.y - b.y;
    if (dx * dx + dy * dy < 15 * 15) {
      G.birdCooldown = 2.5;
      b.integrity = Math.max(0, b.integrity - 13);
      b.vy -= 1.6;
      G.shake = 0.7;
      bird.vx = -bird.vx * 1.4;
      bird.y += 14;
      burst(b.x, b.y + 6, 16, ['#ffffff', '#d8e2ee'], 6, 'rect', 5);
      sound.squawk();
      announce('Bird strike!', 'Canvas torn — mind the ' + (bird.kind === 'gull' ? 'gulls' : 'geese'), 2.4);
      if (b.integrity <= 0) finish(false, 'One bird too many. The envelope sighs and settles.');
    }
  }

  G.score = G.deliveryScore + G.lanternScore + G.gentleScore;

  // Delayed finish so the confetti gets its moment.
  if (G.finishTimer > 0) {
    G.finishTimer -= dt;
    if (G.finishTimer <= 0) {
      finish(G.finishWon, 'Every stall, jetty and bandstand has its parcel.');
    }
  }

  // --- Camera -----------------------------------------------------------
  const targetCamX = clamp(b.x + b.vx * 4, 225, world.length - 225);
  const targetCamY = clamp(b.y + 6, 80, 212);
  G.cam.x = lerp(G.cam.x, targetCamX, Math.min(1, dt * 2.0));
  G.cam.y = lerp(G.cam.y, targetCamY, Math.min(1, dt * 2.2));

  sound.update(b.flame, Math.abs(b.vx - G.windNow) + Math.abs(b.vy) * 0.6, dt);
}

function updateParticles(dt) {
  for (const p of G.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy -= p.gravity * dt;
    p.vx *= (1 - dt * 0.7);
    p.rot += p.vr * dt;
  }
  G.particles = G.particles.filter((p) => p.life > 0);
  for (const f of G.floaters) f.life -= dt;
  G.floaters = G.floaters.filter((f) => f.life > 0);
  G.shake = Math.max(0, G.shake - dt * 2.2);
}

// ------------------------------------------------------------- staging
// Deterministic scenes for screenshots: ?shot=dawn|night|grounds|landing
// (plus &freeze=1 to hold the frame). The game is fully playable without
// any parameters; these only place the balloon and counters.
function stage(shot) {
  G.t = 14.25;
  if (shot === 'grounds') {
    G.save.unlocked = 6;
    G.save.coins = 465;
    G.save.stars = { 'dawn-meadow': 3, 'harbour-lights': 2, 'canyon-fair': 2, 'rain-market': 1 };
    G.save.best = { 'dawn-meadow': 6120, 'harbour-lights': 5840, 'canyon-fair': 6210, 'rain-market': 4020 };
    G.save.levels = { envelope: 1, burner: 1, basket: 0 };
    G.selectedRoute = 4;
    G.screen = 'grounds';
    setBackdrop(4);
    G.cam.x = 900; G.cam.y = 110;
    return;
  }
  if (shot === 'title') {
    G.screen = 'title';
    setBackdrop(0);
    G.cam.x = 430; G.cam.y = 96;
    return;
  }
  const routeIndex = shot === 'night' ? 4 : shot === 'landing' ? 1 : 0;
  launch(routeIndex);
  G.save.flights -= 1; // staging is not a real flight
  const b = G.balloon;
  G.landed = false;
  if (shot === 'landing') {
    const pad = G.world.pads[1];
    G.deliveriesDone = 1;
    G.deliveryScore = 800;
    G.gentleScore = 310;
    G.lanternScore = 600;
    G.lanternsGot = 4;
    G.elapsed = 148;
    b.x = pad.x - 54;
    b.y = pad.y + BASKET_DROP + 34;
    b.vx = 2.1; b.vy = -1.7;
    b.temp = 0.45; b.flame = 0.25;
    b.fuel = G.stats.fuelCap * 0.58;
    G.message = null;
    G.cam.x = clamp(b.x + 30, 225, G.world.length - 225);
    G.cam.y = clamp(b.y, 80, 212);
  } else {
    const pad = G.world.pads[1];
    G.deliveriesDone = 1;
    G.deliveryScore = 800;
    G.gentleScore = 340;
    G.lanternScore = 1050;
    G.lanternsGot = 6;
    G.combo = 3;
    G.elapsed = shot === 'night' ? 196 : 96;
    b.x = clamp(pad.x - 330, 320, G.world.length - 400);
    b.y = shot === 'night' ? 120 : 104;
    b.vx = 6.4; b.vy = 1.8;
    b.temp = 0.66; b.flame = 0.85;
    b.fuel = G.stats.fuelCap * 0.72;
    G.message = null;
    // A few lanterns already collected behind us.
    G.world.lanterns.forEach((lan, i) => { if (i % 4 === 0 && lan.x < b.x) lan.taken = true; });
    burst(b.x - 26, b.y + 10, 12, ['#ffd27a', '#fff3c4'], 5, 'dot', 1);
    G.cam.x = clamp(b.x + 40, 225, G.world.length - 225);
    G.cam.y = clamp(b.y + 4, 80, 212);
  }
  G.score = G.deliveryScore + G.lanternScore + G.gentleScore;
  G.windNow = G.world.windAt(b.x, b.y, G.t);
}

// ------------------------------------------------------------- loop
setBackdrop(0);
G.balloon = freshBalloon();
const shot = params.get('shot');
if (shot) stage(shot);
else if (params.get('route')) {
  const idx = clamp(Number(params.get('route')) - 1 || 0, 0, ROUTES.length - 1);
  G.selectedRoute = idx;
  G.screen = 'grounds';
  setBackdrop(idx);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!FREEZE) {
    G.t += dt;
    if (G.screen === 'title') {
      G.cam.x = 430 + Math.sin(G.t * 0.05) * 60;
    }
    if (G.screen === 'flight' && G.overlay !== 'pause' && G.overlay !== 'help') {
      if (G.overlay !== 'results') updateFlight(dt);
      updateParticles(dt);
    }
  }

  G.buttons = [];
  ctx.save();
  if (G.shake > 0.01) {
    ctx.translate((Math.random() - 0.5) * G.shake * 14, (Math.random() - 0.5) * G.shake * 10);
  }
  if (G.screen === 'title') drawTitle(ctx, G);
  else if (G.screen === 'grounds') drawGrounds(ctx, G);
  else drawFlight(ctx, G);
  ctx.restore();

  if (G.overlay === 'help') drawHelp(ctx, G);
  else if (G.overlay === 'pause') drawPause(ctx, G);
  else if (G.overlay === 'results' && G.results) drawResults(ctx, G);

  if (!FREEZE) requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
