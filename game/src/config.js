// Lantern Drift — route catalogue, palettes, upgrades and saved progress.
//
// The whole game is drawn with Canvas 2D at run time. There are no image
// files, no fonts and no network requests anywhere in the bundle; every
// colour, stripe and lantern glow below is just numbers the renderer
// turns into shapes.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// One festival route. `length` is the span of the world in metres from the
// launch meadow to the far shore. `wind` scales how hard the altitude
// bands push; `gust` is how much that push breathes over time. Deliveries
// is the number of festival parcels to land on glowing pads, in order.
export const ROUTES = [
  {
    id: 'dawn-meadow',
    name: 'Dawn Meadow Post',
    place: 'Willowmere',
    sky: 'dawn',
    length: 2400,
    deliveries: 3,
    lanterns: 14,
    wind: 5.2,
    gust: 0.6,
    birds: 2,
    thermals: 2,
    par: 210,
    reward: 60,
    blurb: 'First light over the meadow. Gentle bands, kind thermals,',
    blurb2: 'three parcels for the breakfast stalls.',
    catchLine: 'Learn the burner. The wind does the steering.',
  },
  {
    id: 'harbour-lights',
    name: 'Harbour Lights Run',
    place: 'Saltwick Harbour',
    sky: 'noon',
    length: 3000,
    deliveries: 4,
    lanterns: 18,
    wind: 6.4,
    gust: 0.9,
    birds: 4,
    thermals: 2,
    par: 270,
    reward: 85,
    blurb: 'Sea air stacks up in contrary layers over the bay.',
    blurb2: 'Mind the gulls around the lighthouse island.',
    catchLine: 'Low band runs home, high band runs out to sea.',
  },
  {
    id: 'canyon-fair',
    name: 'Canyon Fair Courier',
    place: 'Ember Canyon',
    sky: 'dusk',
    length: 3300,
    deliveries: 4,
    lanterns: 20,
    wind: 7.4,
    gust: 1.3,
    birds: 3,
    thermals: 4,
    par: 300,
    reward: 110,
    blurb: 'The fair sits in a slot canyon at golden hour.',
    blurb2: 'Thermals boil off the rock — free lift, rough edges.',
    catchLine: 'Ride a thermal up, vent hard to drop into the slot.',
  },
  {
    id: 'rain-market',
    name: 'Rain Market Relay',
    place: 'Greywater',
    sky: 'overcast',
    length: 3600,
    deliveries: 5,
    lanterns: 20,
    wind: 8.2,
    gust: 1.9,
    birds: 5,
    thermals: 1,
    par: 340,
    reward: 140,
    blurb: 'A squall line is walking across the market roofs.',
    blurb2: 'Gusts shove the envelope; keep propane in reserve.',
    catchLine: 'Wet canvas cools fast. Short, frequent burns.',
  },
  {
    id: 'midnight-post',
    name: 'Midnight Lantern Post',
    place: 'Lumen Vale',
    sky: 'night',
    length: 3900,
    deliveries: 5,
    lanterns: 26,
    wind: 7.0,
    gust: 1.1,
    birds: 2,
    thermals: 2,
    par: 360,
    reward: 175,
    blurb: 'The vale releases ten thousand lanterns at midnight.',
    blurb2: 'Yours are the gold ones. The pads glow violet.',
    catchLine: 'Fly by the lanterns and the wind ribbons.',
  },
  {
    id: 'aurora-finale',
    name: 'Aurora Finale',
    place: 'Northlight Fells',
    sky: 'aurora',
    length: 4300,
    deliveries: 6,
    lanterns: 30,
    wind: 9.0,
    gust: 1.6,
    birds: 6,
    thermals: 5,
    par: 430,
    reward: 240,
    blurb: 'Snowfields, a frozen lake, and the sky on fire.',
    blurb2: 'Six parcels before the finale fireworks.',
    catchLine: 'Every band is honest, none of them is gentle.',
  },
];

// Sky palettes. `bands` tints the wind-layer ribbons; `hill` layers are
// painted far to near. Everything is [top, horizon] gradient pairs plus
// flat colours for terrain, water and ink.
export const PALETTES = {
  dawn: {
    skyTop: '#2e4470', skyMid: '#7d7fb0', skyLow: '#f2b880', horizon: '#ffd9a0',
    sun: '#fff3c4', sunGlow: 'rgba(255,214,140,0.55)',
    far: '#6d6fa3', mid: '#4c5a7d', near: '#2f4a44', ground: '#27473c',
    groundTop: '#3f7a55', water: '#7fa8c9', waterHi: '#cfe6f2',
    cloud: 'rgba(255,230,205,0.85)', cloudShade: 'rgba(190,160,190,0.55)',
    ink: '#1d2738', panel: 'rgba(20,28,44,0.72)', panelLine: 'rgba(255,220,170,0.35)',
    accent: '#ffb84d', accent2: '#ff7e67', good: '#7fe0a8', bad: '#ff7a6b',
    stars: 0.25, lantern: '#ffd27a',
  },
  noon: {
    skyTop: '#2f7fc4', skyMid: '#6db7e8', skyLow: '#bfe6f7', horizon: '#eaf7ff',
    sun: '#fffbe8', sunGlow: 'rgba(255,250,200,0.5)',
    far: '#7ba7c9', mid: '#4e7d9b', near: '#2e6b5e', ground: '#27604f',
    groundTop: '#46a06b', water: '#2e7fb8', waterHi: '#a8dcf5',
    cloud: 'rgba(255,255,255,0.95)', cloudShade: 'rgba(170,200,225,0.6)',
    ink: '#14304a', panel: 'rgba(14,38,58,0.70)', panelLine: 'rgba(190,230,255,0.4)',
    accent: '#ffb84d', accent2: '#ff6b5e', good: '#5fe39a', bad: '#ff6b5e',
    stars: 0, lantern: '#ffe08a',
  },
  dusk: {
    skyTop: '#33254f', skyMid: '#7a4470', skyLow: '#e0705a', horizon: '#ffb37a',
    sun: '#ffd9a0', sunGlow: 'rgba(255,150,90,0.55)',
    far: '#6b4a6e', mid: '#4c3358', near: '#38263f', ground: '#33253a',
    groundTop: '#7a4a4a', water: '#5a5f9e', waterHi: '#e8a37a',
    cloud: 'rgba(255,190,160,0.8)', cloudShade: 'rgba(120,80,130,0.55)',
    ink: '#241a30', panel: 'rgba(30,20,44,0.74)', panelLine: 'rgba(255,190,150,0.35)',
    accent: '#ffc46b', accent2: '#ff8a5e', good: '#8fe8b0', bad: '#ff7a6b',
    stars: 0.4, lantern: '#ffcf7a',
  },
  overcast: {
    skyTop: '#46586b', skyMid: '#6d8296', skyLow: '#a8bcc4', horizon: '#d3dde0',
    sun: '#e8ecec', sunGlow: 'rgba(220,230,230,0.35)',
    far: '#5f7484', mid: '#44586a', near: '#2f4a4c', ground: '#2a4540',
    groundTop: '#477a63', water: '#54788c', waterHi: '#b8ccd4',
    cloud: 'rgba(210,220,226,0.92)', cloudShade: 'rgba(120,140,155,0.65)',
    ink: '#1c2a34', panel: 'rgba(22,34,44,0.74)', panelLine: 'rgba(200,220,230,0.35)',
    accent: '#ffc46b', accent2: '#ff8a6b', good: '#7fe0a8', bad: '#ff7a6b',
    stars: 0, lantern: '#ffd27a',
  },
  night: {
    skyTop: '#070d24', skyMid: '#14204a', skyLow: '#2c3a6e', horizon: '#4a5a94',
    sun: '#f4f0dc', sunGlow: 'rgba(220,225,255,0.4)',
    far: '#1e2c52', mid: '#16223f', near: '#101c30', ground: '#0e1a28',
    groundTop: '#1e3a44', water: '#16294e', waterHi: '#7a94c9',
    cloud: 'rgba(60,75,120,0.75)', cloudShade: 'rgba(30,40,75,0.7)',
    ink: '#e8ecff', panel: 'rgba(10,16,36,0.78)', panelLine: 'rgba(170,190,255,0.35)',
    accent: '#ffd27a', accent2: '#c99aff', good: '#7fe0c0', bad: '#ff8a7a',
    stars: 1, lantern: '#ffcf7a',
  },
  aurora: {
    skyTop: '#04101e', skyMid: '#0c2a3a', skyLow: '#1a4a4e', horizon: '#3a7a72',
    sun: '#eaf6ff', sunGlow: 'rgba(160,255,220,0.35)',
    far: '#16384a', mid: '#102c3c', near: '#0c2430', ground: '#dfe9ee',
    groundTop: '#ffffff', water: '#123a52', waterHi: '#9ad8e8',
    cloud: 'rgba(80,120,140,0.6)', cloudShade: 'rgba(40,70,90,0.65)',
    ink: '#eaf6ff', panel: 'rgba(8,24,34,0.78)', panelLine: 'rgba(150,255,220,0.35)',
    accent: '#8affd8', accent2: '#c99aff', good: '#8affd8', bad: '#ff8a7a',
    stars: 1, lantern: '#ffe08a',
  },
};

// Balloon upgrades, three levels each, bought with festival coins.
// envelope: how much lift a given envelope temperature buys, and how
// slowly the canvas cools. burner: heat rate and propane economy.
// basket: landing tolerance and tank size.
export const UPGRADES = [
  {
    id: 'envelope', name: 'Envelope', icon: 'envelope',
    lines: ['Patchwork canvas, honest seams', 'Ripstop nylon, taped gores', 'Insulated double-wall silk'],
    costs: [0, 120, 300],
    blurb: 'More lift, slower cooling.',
  },
  {
    id: 'burner', name: 'Burner', icon: 'burner',
    lines: ['Single jet, cheerful roar', 'Twin jet, finer metering', 'Whisper burner, miserly sip'],
    costs: [0, 140, 340],
    blurb: 'Heats faster on less propane.',
  },
  {
    id: 'basket', name: 'Basket', icon: 'basket',
    lines: ['Wicker and hope', 'Sprung floor, bigger tanks', 'Carbon weave, expedition tanks'],
    costs: [0, 110, 280],
    blurb: 'Softer landings, bigger tanks.',
  },
];

// Derived flight numbers for a set of upgrade levels (each 0..2).
export function balloonStats(levels) {
  const e = levels.envelope | 0;
  const b = levels.burner | 0;
  const k = levels.basket | 0;
  return {
    lift: 8.6 + e * 1.5,            // m/s of climb at full heat, before drag
    coolRate: 0.020 - e * 0.005,    // temperature drift toward ambient /s
    heatRate: 0.20 + b * 0.055,     // temperature gained per second of burn
    ventRate: 0.34 + e * 0.03,      // temperature lost per second venting
    fuelBurn: 1.55 - b * 0.28,      // propane units per second of burn
    fuelCap: 100 + k * 35,          // propane units aboard at launch
    softSink: 2.6 + k * 0.9,        // m/s sink that still counts as gentle
    softDrift: 3.4 + k * 1.1,       // m/s sideways that still counts as gentle
    trim: 1.1 + k * 0.25,           // m/s of fan-trim authority either way
  };
}

// Envelope colourways the player can pick on the festival grounds.
// Each is a list of gore colours painted around the balloon.
export const COLOURWAYS = [
  { name: 'Festival Gold', gores: ['#e2483d', '#f6a83b', '#f7e3b0', '#3f8f7a'] },
  { name: 'Harbour Teal', gores: ['#146b7a', '#2aa198', '#e8f3e8', '#f2b84b'] },
  { name: 'Violet Dusk', gores: ['#4a2c7a', '#8a5ac9', '#e8d8ff', '#ff9a7a'] },
  { name: 'Meadow Cream', gores: ['#f3e5c3', '#c96f4a', '#7a9a52', '#f3e5c3'] },
  { name: 'Midnight Post', gores: ['#1c2c5e', '#3a5a9e', '#ffd27a', '#1c2c5e'] },
];

const SAVE_KEY = 'lantern-drift-save-v1';

export function defaultSave() {
  return {
    coins: 40,
    unlocked: 1,               // routes [0, unlocked) are open
    stars: {},                 // route id -> 0..3
    best: {},                  // route id -> best score
    levels: { envelope: 0, burner: 0, basket: 0 },
    colourway: 0,
    muted: false,
    flights: 0,
    deliveries: 0,
    lanterns: 0,
  };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    const parsed = JSON.parse(raw);
    const save = Object.assign(defaultSave(), parsed);
    save.levels = Object.assign({ envelope: 0, burner: 0, basket: 0 }, parsed.levels || {});
    return save;
  } catch (err) {
    return defaultSave();
  }
}

export function storeSave(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch (err) {
    // Private-mode storage failures just mean progress is session-only.
  }
}

// Small formatting helpers shared by the HUD and the results card.
export function fmtTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m + ':' + (r < 10 ? '0' : '') + r;
}

export function fmtScore(n) {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
