// Synthesized in the browser. Continuous layers share no sample files or timers.
export class SkiAudio {
  constructor() {
    this.muted = false;
    this.active = false;
    this.nextUpdate = 0;
  }
  prepare() {
    // Initialising an audio device can stall the first descent frame.
    // Keep it silent and suspended until a deliberate input resumes it.
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.ctx.suspend().catch(() => {});
    } catch (_) {}
  }
  unlock() {
    try {
      if (!this.ctx || this.ctx.state === "closed") {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        const c = new AC();
        this.master = null;
        this.ctx = c;
      }
      if (!this.master) this._build(this.ctx);
      if (this.ctx.state !== "running" && this.ctx.resume) this.ctx.resume().catch(() => {});
    } catch (_) {
      /* Skiing remains available without Web Audio. */
    }
  }
  _build(c) {
    const bus = (initial) => {
      const g = c.createGain();
      g.gain.value = initial;
      return g;
    };
    this.master = bus(this.muted ? 0 : 0.83);
    this.master.connect(c.destination);
    this.run = bus(0);
    this.run.connect(this.master);
    this.active = false;
    this.nextUpdate = 0;

    // Different loop lengths decorrelate rumble, open air and snow. Each snow
    // grain has a sharp attack and its own damping time (~0.3–2 ms).
    const texture = (seconds, snow) => {
      const hz = Math.min(c.sampleRate, 32000);
      const b = c.createBuffer(2, Math.floor(hz * seconds), hz);
      for (let k = 0; k < 2; k++) {
        const a = b.getChannelData(k);
        let amp = 0,
          decay = 0,
          n = 0;
        for (let i = 0; i < a.length; i++) {
          const x = 2 * Math.random() - 1;
          if (snow) {
            if (Math.random() < 600 / hz) {
              amp = Math.max(amp, Math.random() ** 2 * 0.83);
              decay = 0.905 + Math.random() * 0.08;
            }
            a[i] = x * (0.17 + (amp *= decay));
          } else {
            n = 0.94 * n + 0.19 * x;
            a[i] = 0.72 * n + 0.25 * x;
          }
        }
      }
      return b;
    };
    const layer = (buffer, hp, type, q, pan) => {
      const src = c.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const lowCut = c.createBiquadFilter();
      lowCut.type = "highpass";
      lowCut.frequency.value = hp;
      lowCut.Q.value = -2;
      const filter = c.createBiquadFilter();
      filter.type = type;
      filter.Q.value = q;
      const gain = bus(0);
      const panner = pan && c.createStereoPanner ? c.createStereoPanner() : null;
      src.connect(lowCut).connect(filter).connect(gain);
      if (panner) gain.connect(panner).connect(this.run);
      else gain.connect(this.run);
      src.start();
      return { volume: gain.gain, tone: filter.frequency, rate: src.playbackRate, pan: panner?.pan };
    };
    this.air = layer(texture(5.47, false), 100, "lowpass", -2, false);
    this.buffet = layer(texture(3.77, false), 48, "bandpass", 1.15, false);
    this.grains = texture(4.13, true);
    this.edge = layer(this.grains, 530, "lowpass", -1, true);
  }
  setMuted(muted) {
    this.muted = !!muted;
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.83, this.ctx.currentTime, 0.015);
  }
  update(speed, turn, rough, active, dt) {
    if (!this.master) return;
    const t = this.ctx.currentTime;
    if (active !== this.active) {
      this.active = active;
      this.run.gain.setTargetAtTime(active ? 1 : 0, t, 0.035);
      this.nextUpdate = 0;
    }
    if (!active || t < this.nextUpdate) return;
    this.nextUpdate = t + 0.024;
    const set = (p, value, lag = 0.085) => p.setTargetAtTime(value, t, lag);
    const v = Math.max(0, Math.min(1.15, speed / 32));
    const cut = Math.min(1, Math.abs(turn));
    const r = Math.min(1, Math.max(0, rough));
    const gust = 0.86 + 0.16 * Math.sin(t * 2.4 + Math.sin(t * 4.17)) + 0.09 * Math.sin(t * 8.3);
    set(this.air.volume, (0.076 * v + 0.182 * v * v) * (0.8 + 0.2 * gust));
    set(this.air.tone, 650 + 4550 * v);
    set(this.buffet.volume, 0.23 * v * v * gust);
    set(this.buffet.tone, 95 + 130 * v + 30 * cut);
    set(this.edge.rate, 0.61 + 0.55 * v + 0.05 * cut);
    set(this.edge.tone, 2000 + 2700 * v + 2100 * cut - 900 * r, 0.045);
    set(this.edge.volume, Math.sqrt(v) * (0.102 + 0.31 * cut + 0.185 * r), 0.044);
    if (this.edge.pan) set(this.edge.pan, -0.35 * turn, 0.059);
  }
  _tone(f, end, volume, delay, length) {
    const c = this.ctx,
      t = c.currentTime + delay;
    const osc = c.createOscillator();
    osc.frequency.setValueAtTime(f, t);
    osc.frequency.exponentialRampToValueAtTime(end, t + length * 0.76);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(volume, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.00001, t + length);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + length + 0.01);
  }
  hit(kind) {
    if (!this.master || this.muted) return;
    const c = this.ctx,
      t = c.currentTime,
      tree = kind === "tree";
    this._tone(tree ? 155 : 240, tree ? 48 : 86, tree ? 0.2 : 0.13, 0, tree ? 0.34 : 0.25);
    const src = c.createBufferSource(),
      g = c.createGain(),
      f = c.createBiquadFilter();
    src.buffer = this.grains;
    src.playbackRate.value = tree ? 0.49 : 0.88;
    f.frequency.setValueAtTime(tree ? 4300 : 6800, t);
    f.frequency.exponentialRampToValueAtTime(350, t + 0.39);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.67, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.57);
    src.connect(f).connect(g).connect(this.master);
    src.start(t, 2.5 * Math.random());
    src.stop(t + 0.58);
  }
  _chime(f, delay) {
    this._tone(f * 1.008, f, 0.094, delay, 0.59);
    this._tone(f * 2.01, f * 2, 0.028, delay, 0.23);
  }
  gate(combo) {
    if (!this.master || this.muted) return;
    this._chime(
      [659.26, 739.99, 880, 987.77, 1108.73, 1318.51][Math.max(0, Math.min(5, (combo | 0) - 1))],
      0,
    );
  }
  finish() {
    if (!this.master || this.muted) return;
    [554.37, 659.26, 880, 1318.51].forEach((f, i) => this._chime(f, i * 0.117));
  }
}
