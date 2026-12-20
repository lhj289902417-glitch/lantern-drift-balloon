// Lantern Drift — the world: island terrain, wind bands, pads, lanterns.
//
// Everything is generated from a seed so a route is the same every time
// it is flown (and so screenshot staging is deterministic). The terrain
// is a sum of smooth island bumps over water; delivery pads sit on the
// flattest spot of chosen islands. The wind is the heart of the game:
// altitude is divided into bands that push opposite ways, so the pilot
// steers by climbing and sinking, exactly like a real balloon.

import { clamp, lerp, smoothstep } from './config.js';

// mulberry32: tiny deterministic PRNG, good enough for scenery.
export function rng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const BAND_H = 42;        // metres of altitude per wind band
export const CEILING = 300;      // soft ceiling; bands keep alternating
export const WATER_Y = 0;        // sea level, metres

// How many bands the HUD forecast shows, from the ground up.
export const BAND_COUNT = 7;

export function makeWorld(route, seed) {
  const rand = rng(seed);
  const length = route.length;

  // --- Islands -----------------------------------------------------------
  // A launch meadow at the west end, a fairground shore at the east end,
  // and a scatter of islands between. Each island is a raised-cosine bump.
  const islands = [];
  islands.push({ x: 90, w: 340, h: 16, kind: 'meadow' });
  islands.push({ x: length - 90, w: 360, h: 18, kind: 'fair' });
  const midCount = Math.round(length / 330);
  for (let i = 0; i < midCount; i++) {
    const t = (i + 0.5) / midCount;
    const x = lerp(360, length - 360, t) + (rand() - 0.5) * 190;
    islands.push({
      x,
      w: 190 + rand() * 260,
      h: 12 + rand() * 34,
      kind: rand() < 0.3 ? 'rock' : 'meadow',
    });
  }
  islands.sort((a, b) => a.x - b.x);

  function terrainH(x) {
    let h = WATER_Y - 2.5; // seabed, just under the waterline
    for (const isl of islands) {
      const d = Math.abs(x - isl.x) / (isl.w * 0.5);
      if (d < 1) {
        const bump = isl.h * (0.5 + 0.5 * Math.cos(d * Math.PI));
        if (bump > h) h = bump;
      }
    }
    // Gentle shore shelves so the ends never drop straight into water.
    h = Math.max(h, 6 * smoothstep(-160, 60, x));
    h = Math.max(h, 6 * smoothstep(length + 160, length - 60, x));
    return h;
  }

  // --- Delivery pads -----------------------------------------------------
  // One pad per delivery, spread along the route, each on high flat ground.
  // The launch pad is separate: you start there with the first parcel.
  const pads = [];
  const launch = { x: 90, y: terrainH(90), r: 26, name: 'Launch Meadow' };
  const padNames = [
    'Breakfast Stalls', 'Lighthouse Steps', 'Ferris Wheel Green',
    'Night Market', 'Bandstand', 'Lantern Jetty', 'Fireworks Field',
    'Old Mill', 'Harbourmaster', 'Tea Tent Row',
  ];
  for (let i = 0; i < route.deliveries; i++) {
    const t = (i + 1) / (route.deliveries + 0.35);
    const wantX = lerp(320, length - 110, t);
    // Search nearby for the highest, flattest spot.
    let bestX = wantX;
    let bestScore = -Infinity;
    for (let dx = -260; dx <= 260; dx += 10) {
      const x = clamp(wantX + dx, 200, length - 60);
      const h = terrainH(x);
      const slope = Math.abs(terrainH(x + 18) - terrainH(x - 18));
      const score = h * 2 - slope * 6 - Math.abs(dx) * 0.012;
      if (score > bestScore) { bestScore = score; bestX = x; }
    }
    pads.push({
      x: bestX,
      y: terrainH(bestX),
      r: 24,
      name: padNames[i % padNames.length],
      index: i,
    });
  }
  pads.sort((a, b) => a.x - b.x);
  pads.forEach((p, i) => { p.index = i; });

  // --- Sky lanterns ------------------------------------------------------
  // Gold lanterns drift in loose strings between the pads, some low over
  // the water (risky), some high in the fast bands (a detour in time).
  const lanterns = [];
  for (let i = 0; i < route.lanterns; i++) {
    const t = (i + rand() * 0.8) / route.lanterns;
    const x = lerp(220, length - 160, t) + (rand() - 0.5) * 120;
    const ground = Math.max(terrainH(x), 0);
    const y = ground + 34 + rand() * 150;
    lanterns.push({
      x, y, baseY: y,
      phase: rand() * Math.PI * 2,
      taken: false,
      value: 150,
    });
  }

  // --- Thermals ----------------------------------------------------------
  // Columns of rising air over sun-warmed rock. Free lift, but they shove.
  const thermals = [];
  for (let i = 0; i < route.thermals; i++) {
    const t = (i + 0.5) / Math.max(1, route.thermals);
    const x = lerp(500, length - 500, t) + (rand() - 0.5) * 300;
    thermals.push({ x, w: 55 + rand() * 40, strength: 2.6 + rand() * 1.6, phase: rand() * 9 });
  }

  // --- Birds -------------------------------------------------------------
  // Gulls and geese commuting across the route at balloon height. A strike
  // rocks the basket and costs envelope integrity.
  const birds = [];
  for (let i = 0; i < route.birds; i++) {
    const dir = rand() < 0.5 ? 1 : -1;
    birds.push({
      x: rand() * length,
      y: 70 + rand() * 130,
      vx: dir * (7 + rand() * 5),
      phase: rand() * Math.PI * 2,
      kind: rand() < 0.5 ? 'gull' : 'goose',
      scatter: 0,
    });
  }

  // --- Scenery anchors ---------------------------------------------------
  // Trees, houses, festival tents and moored boats, placed once so the
  // renderer is a pure function of the world and the clock.
  const trees = [];
  const houses = [];
  const tents = [];
  const boats = [];
  for (let x = 30; x < length; x += 26 + rand() * 40) {
    const h = terrainH(x);
    const roll = rand();
    if (h > 7 && roll < 0.55) {
      trees.push({ x, y: h, s: 0.8 + rand() * 0.9, hue: rand() });
    } else if (h > 9 && roll < 0.68) {
      houses.push({ x, y: h, s: 0.8 + rand() * 0.6, roof: rand(), lit: rand() < 0.7 });
    } else if (h > 8 && roll < 0.78) {
      tents.push({ x, y: h, s: 0.9 + rand() * 0.7, hue: rand() });
    } else if (h < 1 && roll < 0.3) {
      boats.push({ x, y: 0, s: 0.8 + rand() * 0.8, hue: rand(), phase: rand() * 9 });
    }
  }
  // String lights between poles near the pads: the festival dressing.
  const strings = [];
  for (const pad of pads.concat([launch])) {
    for (let s = -1; s <= 1; s += 2) {
      const x0 = pad.x + s * 30;
      const x1 = pad.x + s * 86;
      strings.push({ x0, y0: terrainH(x0) + 13, x1, y1: terrainH(x1) + 13, phase: rand() * 9 });
    }
  }
  // Background crowd of tiny festival balloons, far away and harmless.
  const distant = [];
  for (let i = 0; i < 9; i++) {
    distant.push({
      x: rand() * length,
      y: 120 + rand() * 150,
      s: 0.35 + rand() * 0.5,
      hue: rand(),
      phase: rand() * 9,
    });
  }
  const clouds = [];
  for (let i = 0; i < 26; i++) {
    clouds.push({
      x: rand() * (length + 800) - 400,
      y: 150 + rand() * 190,
      s: 0.7 + rand() * 1.6,
      drift: 0.4 + rand() * 0.8,
      puff: 3 + Math.floor(rand() * 3),
      seed: rand() * 100,
    });
  }
  const stars = [];
  for (let i = 0; i < 220; i++) {
    stars.push({ x: rand(), y: rand() * 0.75, r: 0.6 + rand() * 1.5, tw: rand() * 9 });
  }

  // --- Wind --------------------------------------------------------------
  // Band k covers altitude [k*BAND_H, (k+1)*BAND_H). Even bands run east
  // (toward the fair), odd bands run west (home), and higher bands blow
  // harder. The push is smoothed across band edges so crossing one feels
  // like sliding through a shear layer, not hitting a wall.
  function bandWind(band) {
    const dir = band % 2 === 0 ? 1 : -1;
    const strength = route.wind * (0.55 + Math.min(band, 6) * 0.16);
    return dir * strength;
  }

  function windAt(x, y, t) {
    const pos = Math.max(0, y) / BAND_H;
    const band = Math.floor(pos);
    const frac = pos - band;
    // Blend across the top 30% of each band into the next one.
    const blend = smoothstep(0.85, 1.0, frac);
    let wind = lerp(bandWind(band), bandWind(band + 1), blend);
    // Gusts: slow breathing plus a travelling ripple.
    wind += Math.sin(t * 0.35 + x * 0.0016) * route.gust;
    wind += Math.sin(t * 1.7 + x * 0.012 + y * 0.02) * route.gust * 0.35;
    // Near the ground the wind dies away; landing is about sink, not drift.
    wind *= 0.35 + 0.65 * smoothstep(2, 26, y);
    return wind;
  }

  // The forecast the HUD shows: one arrow per band, sampled mid-band.
  function forecast(t) {
    const out = [];
    for (let band = 0; band < BAND_COUNT; band++) {
      const y = band * BAND_H + BAND_H * 0.5;
      out.push({ band, y, wind: bandWind(band) + Math.sin(t * 0.35) * route.gust * 0.5 });
    }
    return out;
  }

  function thermalAt(x, y) {
    let lift = 0;
    for (const th of thermals) {
      const d = Math.abs(x - th.x) / th.w;
      if (d < 1 && y < 240) {
        lift += th.strength * (1 - d * d) * smoothstep(240, 170, y);
      }
    }
    return lift;
  }

  return {
    route, seed, length, islands, launch, pads, lanterns, thermals,
    birds, trees, houses, tents, boats, strings, distant, clouds, stars,
    terrainH, windAt, bandWind, forecast, thermalAt,
  };
}

// Where the basket bottom sits relative to the balloon centre, metres.
export const BASKET_DROP = 17;
// Envelope radius in metres (the drawn balloon is a touch larger).
export const ENVELOPE_R = 11;
