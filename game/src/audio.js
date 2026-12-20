// Lantern Drift — synthesized sound. No audio files: the burner is
// filtered noise, the wind is slower filtered noise, and every chime,
// thud and fanfare is a few oscillators with envelopes. The context is
// created lazily on the first user gesture, as browsers require.

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.burnerGain = null;
    this.windGain = null;
    this.master = null;
    this.padTimer = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(ctx.destination);

    // Shared noise buffer, two seconds of white noise.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;

    // Burner: bright noise through a bandpass, gain follows the flame.
    const burnerSrc = ctx.createBufferSource();
    burnerSrc.buffer = buffer; burnerSrc.loop = true;
    const burnerFilter = ctx.createBiquadFilter();
    burnerFilter.type = 'bandpass'; burnerFilter.frequency.value = 900; burnerFilter.Q.value = 0.6;
    this.burnerGain = ctx.createGain(); this.burnerGain.gain.value = 0;
    burnerSrc.connect(burnerFilter).connect(this.burnerGain).connect(this.master);
    burnerSrc.start();

    // Wind: dark noise through a lowpass, gain follows airspeed.
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = buffer; windSrc.loop = true; windSrc.playbackRate.value = 0.5;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass'; windFilter.frequency.value = 420;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    windSrc.connect(windFilter).connect(this.windGain).connect(this.master);
    windSrc.start();
    return true;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.9;
  }

  // Called every frame while flying. `flame` is 0..1 burner intensity,
  // `airspeed` is m/s of apparent wind over the basket.
  update(flame, airspeed, dt) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const burnerTarget = flame * 0.34;
    this.burnerGain.gain.setTargetAtTime(burnerTarget, t, 0.06);
    const windTarget = Math.min(0.22, Math.abs(airspeed) * 0.012);
    this.windGain.gain.setTargetAtTime(windTarget, t, 0.25);
    // A soft festival pad chord every few seconds, very quiet.
    this.padTimer -= dt;
    if (this.padTimer <= 0) {
      this.padTimer = 7 + Math.random() * 5;
      this.padChord();
    }
  }

  quiet() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.burnerGain.gain.setTargetAtTime(0, t, 0.1);
    this.windGain.gain.setTargetAtTime(0, t, 0.3);
  }

  tone(freq, dur, type, gain, when, slideTo) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + (when || 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain || 0.15, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  padChord() {
    // Slow major-seventh wash under the flight, root wandering gently.
    const roots = [196, 220, 174.6, 261.6];
    const root = roots[Math.floor(Math.random() * roots.length)];
    for (const mult of [1, 1.25, 1.5, 1.875]) {
      this.tone(root * mult, 6.5, 'triangle', 0.016, 0);
    }
  }

  click() { this.tone(660, 0.08, 'triangle', 0.08); }
  hover() { this.tone(880, 0.05, 'sine', 0.03); }

  lantern(combo) {
    const base = 880 * Math.pow(1.059, Math.min(combo || 0, 12));
    this.tone(base, 0.5, 'sine', 0.16);
    this.tone(base * 1.5, 0.4, 'sine', 0.08, 0.04);
    this.tone(base * 2, 0.3, 'triangle', 0.05, 0.08);
  }

  vent() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass'; filter.frequency.value = 2400;
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0.10, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    src.connect(filter).connect(g).connect(this.master);
    src.start(t); src.stop(t + 0.4);
  }

  thud(hard) {
    this.tone(hard ? 70 : 95, 0.35, 'sine', hard ? 0.4 : 0.22, 0, 45);
    if (hard) this.tone(180, 0.2, 'square', 0.06, 0, 90);
  }

  splash() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 900;
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    src.connect(filter).connect(g).connect(this.master);
    src.start(t); src.stop(t + 0.75);
  }

  squawk() {
    this.tone(1400, 0.16, 'sawtooth', 0.05, 0, 900);
    this.tone(1600, 0.14, 'sawtooth', 0.04, 0.12, 1000);
  }

  delivery(gentle) {
    const notes = gentle ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 659.25, 783.99];
    notes.forEach((f, i) => this.tone(f, 0.55, 'triangle', 0.16, i * 0.11));
    this.tone(261.6, 0.9, 'sine', 0.10, 0);
  }

  fanfare() {
    const notes = [392, 523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, i) => this.tone(f, 0.7, 'triangle', 0.17, i * 0.13));
    this.tone(196, 1.6, 'sine', 0.12, 0);
    this.tone(261.6, 1.6, 'sine', 0.08, 0.4);
  }

  sad() {
    [392, 370, 349.2, 311.1].forEach((f, i) => this.tone(f, 0.6, 'triangle', 0.13, i * 0.22));
  }

  buy() {
    this.tone(988, 0.12, 'square', 0.06);
    this.tone(1319, 0.25, 'square', 0.06, 0.09);
  }

  denied() {
    this.tone(220, 0.18, 'square', 0.07);
    this.tone(185, 0.25, 'square', 0.07, 0.13);
  }

  warning() {
    this.tone(1175, 0.12, 'sine', 0.10);
    this.tone(1175, 0.12, 'sine', 0.10, 0.18);
  }
}
