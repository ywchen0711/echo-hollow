// All the sound is made here, from noise and oscillators: footsteps, splashes, creaking boards, claps, stones, the
// things' breathing and growls, a heartbeat that quickens as they come close, and a low drone under everything.
// Sounds are placed left or right and fade with distance from the listener.
export class Audio {
  constructor() { this.ctx = null; this.listener = { x: 0, y: 0 }; this.heart = 0; this.nextBeat = 0; }
  start() {
    if (this.ctx) { this.ctx.resume && this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const ctx = this.ctx = new C();
    this.master = ctx.createGain(); this.master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor(); this.master.connect(comp); comp.connect(ctx.destination);
    // a long dark reverb: the hollow
    this.verb = ctx.createConvolver(); this.verb.buffer = this.impulse(3.2, 2.6);
    const wet = ctx.createGain(); wet.gain.value = 0.55; this.verb.connect(wet); wet.connect(this.master);
    this.noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.drone();
  }
  impulse(sec, decay) {
    const ctx = this.ctx, n = ctx.sampleRate * sec, b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
    return b;
  }
  // an output placed at (x, y) relative to the listener
  out(x, y, vol = 1, wet = 0.6) {
    const ctx = this.ctx, dx = x - this.listener.x, dy = y - this.listener.y, dist = Math.hypot(dx, dy);
    const g = ctx.createGain(); g.gain.value = vol / (1 + dist / 120);
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (p) { p.pan.value = Math.max(-1, Math.min(1, dx / 260)); g.connect(p); p.connect(this.master); } else g.connect(this.master);
    const s = ctx.createGain(); s.gain.value = wet; g.connect(s); s.connect(this.verb);
    return g;
  }
  noise(dest, t, dur, f, q = 1, type = 'bandpass', vol = 1) {
    const ctx = this.ctx, src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const flt = ctx.createBiquadFilter(); flt.type = type; flt.frequency.value = f; flt.Q.value = q;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(flt); flt.connect(g); g.connect(dest); src.start(t, Math.random()); src.stop(t + dur + 0.05);
    return flt;
  }
  tone(dest, t, dur, f0, f1, type = 'sine', vol = 0.5) {
    const ctx = this.ctx, o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
  }
  play(kind, x, y, loud = 1) {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    if (kind === 'step') { const o = this.out(x, y, 0.5 * loud, 0.4); this.noise(o, t, 0.07, 260 + Math.random() * 80, 1.4, 'bandpass', 0.9); this.noise(o, t, 0.03, 1800, 0.8, 'highpass', 0.15); }
    else if (kind === 'splash') { const o = this.out(x, y, 0.7, 0.5); this.noise(o, t, 0.25, 900, 0.7, 'bandpass', 0.8); this.noise(o, t + 0.05, 0.3, 2400, 2, 'bandpass', 0.3); }
    else if (kind === 'creak') { const o = this.out(x, y, 0.9, 0.6); const f = 140 + Math.random() * 60; this.tone(o, t, 0.5, f, f * 0.6, 'sawtooth', 0.25); this.noise(o, t, 0.4, f * 3, 8, 'bandpass', 0.4); }
    else if (kind === 'clap') { const o = this.out(x, y, 1.2, 0.9); for (let i = 0; i < 3; i++) this.noise(o, t + i * 0.008, 0.12, 1400, 0.6, 'bandpass', 0.9); }
    else if (kind === 'stone') { const o = this.out(x, y, 1.1, 0.9); this.noise(o, t, 0.08, 2600, 3, 'bandpass', 0.9); this.noise(o, t + 0.11, 0.06, 2900, 3, 'bandpass', 0.5); this.noise(o, t + 0.19, 0.05, 3100, 3, 'bandpass', 0.25); }
    else if (kind === 'thud') { const o = this.out(x, y, 0.6, 0.6); this.tone(o, t, 0.4, 80, 40, 'sine', 0.6); this.noise(o, t, 0.15, 400, 1, 'lowpass', 0.4); }
    else if (kind === 'breath') { const o = this.out(x, y, 0.45 * loud, 0.7); this.noise(o, t, 1.2, 500, 2, 'bandpass', 0.35); }
    else if (kind === 'growl') { const o = this.out(x, y, 0.9, 0.8); this.tone(o, t, 1.1, 70 + Math.random() * 20, 45, 'sawtooth', 0.45); this.tone(o, t, 1.1, 73, 47, 'square', 0.18); this.noise(o, t, 1.0, 300, 3, 'bandpass', 0.4); }
    else if (kind === 'monsterstep') { const o = this.out(x, y, 0.55, 0.6); this.noise(o, t, 0.12, 130, 2, 'lowpass', 1); this.tone(o, t, 0.15, 60, 40, 'sine', 0.3); }
    else if (kind === 'key') { const o = this.out(x, y, 0.6, 0.8); [1320, 1760, 2210].forEach((f, i) => this.tone(o, t + i * 0.06, 0.6, f, f, 'triangle', 0.18)); }
    else if (kind === 'door') { const o = this.out(x, y, 0.9, 0.8); this.tone(o, t, 1.4, 180, 90, 'sawtooth', 0.2); this.noise(o, t + 1.2, 0.3, 200, 1, 'lowpass', 0.8); }
    else if (kind === 'exit') { const o = this.out(x, y, 0.6, 1); [220, 277, 330, 440].forEach((f, i) => this.tone(o, t + i * 0.12, 2.4, f, f, 'sine', 0.12)); }
    else if (kind === 'death') { const o = this.out(x, y, 1.4, 1); this.noise(o, t, 1.6, 1200, 0.5, 'bandpass', 1); this.tone(o, t, 1.8, 400, 50, 'sawtooth', 0.5); this.tone(o, t + 0.05, 1.6, 413, 47, 'sawtooth', 0.4); }
    else if (kind === 'drip') { const o = this.out(x, y, 0.35, 1); const f = 1400 + Math.random() * 900; this.tone(o, t, 0.25, f, f * 0.55, 'sine', 0.25); }
    else if (kind === 'scream') { const o = this.out(x, y, 1.3, 1); this.tone(o, t, 1.4, 900, 1500, 'sawtooth', 0.35); this.tone(o, t, 1.4, 940, 1380, 'sawtooth', 0.3); this.noise(o, t, 1.3, 2600, 2, 'bandpass', 0.6); }
    else if (kind === 'smash') { const o = this.out(x, y, 1.4, 1); this.noise(o, t, 0.5, 300, 0.7, 'lowpass', 1); for (let i = 0; i < 6; i++) this.noise(o, t + 0.05 + i * 0.07 + Math.random() * 0.05, 0.1, 900 + Math.random() * 1500, 2, 'bandpass', 0.5); this.tone(o, t, 0.4, 70, 35, 'sine', 0.7); }
    else if (kind === 'burn') { const o = this.out(x, y, 0.8, 0.6); this.noise(o, t, 1.4, 1800, 0.5, 'highpass', 0.35); for (let i = 0; i < 10; i++) this.noise(o, t + Math.random() * 1.2, 0.03, 3000, 4, 'bandpass', 0.4); }
    else if (kind === 'clank') { const o = this.out(x, y, 1.1, 0.9); [420, 610, 890].forEach((f, i) => this.tone(o, t + i * 0.09, 0.8, f, f * 0.97, 'square', 0.12)); this.noise(o, t, 0.2, 2200, 4, 'bandpass', 0.5); }
    else if (kind === 'chime') { const o = this.out(x, y, 0.35, 1); [880, 1320, 1760].forEach((f, i) => this.tone(o, t + i * 0.15, 1.6, f, f, 'sine', 0.1)); }
    else if (kind === 'jump') { const o = this.out(x, y, 0.5, 0.5); this.noise(o, t, 0.35, 700, 0.6, 'bandpass', 0.5); this.noise(o, t + 0.45, 0.08, 260, 1.4, 'bandpass', 0.9); }
    else if (kind === 'rumble') { const o = this.out(x, y, 0.8, 0.7); this.noise(o, t, 0.9, 120, 1, 'lowpass', 1); this.tone(o, t, 0.9, 45, 35, 'sine', 0.4); }
    else if (kind === 'skitter') { const o = this.out(x, y, 0.5, 0.5); for (let i = 0; i < 5; i++) this.noise(o, t + i * 0.04, 0.03, 3500, 5, 'bandpass', 0.5); }
    else if (kind === 'free') { const o = this.out(x, y, 0.7, 1); [392, 494, 587, 784].forEach((f, i) => this.tone(o, t + i * 0.1, 1.8, f, f, 'triangle', 0.12)); }
    else if (kind === 'jumpscare') { const o = this.out(this.listener.x, this.listener.y, 2.2, 0.35); this.noise(o, t, 1.3, 2400, 0.4, 'bandpass', 1);
      [700, 1040, 1530, 2210].forEach((f, i) => this.tone(o, t, 1.2, f, f * 1.3, 'sawtooth', 0.28 - i * 0.04)); this.tone(o, t, 0.5, 90, 30, 'sine', 1); this.noise(o, t, 0.25, 180, 1, 'lowpass', 1); }
    else if (kind === 'sting') { const o = this.out(this.listener.x, this.listener.y, 1.3, 0.6); [233, 247, 466, 494].forEach((f) => this.tone(o, t, 1.6, f, f * 0.98, 'sawtooth', 0.12)); this.noise(o, t, 0.6, 3000, 1, 'highpass', 0.5); this.tone(o, t, 0.3, 70, 40, 'sine', 0.8); }
    else if (kind === 'squish') { const o = this.out(x, y, 1, 0.5); this.noise(o, t, 0.25, 500, 1, 'lowpass', 1); this.tone(o, t, 0.2, 200, 60, 'square', 0.25); }
    else if (kind === 'pop') { const o = this.out(x, y, 0.8, 0.8); this.tone(o, t, 0.4, 1800, 300, 'sine', 0.3); this.noise(o, t, 0.15, 4000, 2, 'bandpass', 0.4); }
    else if (kind === 'whisper') { const o = this.out(x, y, 0.5, 1); for (let i = 0; i < 5; i++) this.noise(o, t + i * 0.13 + Math.random() * 0.05, 0.16, 2200 + Math.random() * 1600, 6, 'bandpass', 0.25); }
  }
  // the low hollow drone: two detuned oscillators breathing through a moving filter, plus a faint wind
  drone() {
    const ctx = this.ctx, g = ctx.createGain(); g.gain.value = 0.06; g.connect(this.master); g.connect(this.verb);
    const flt = ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 220; flt.connect(g);
    for (const f of [41.2, 41.9, 61.7]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(flt); o.start(); }
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.05; lg.gain.value = 120; lfo.connect(lg); lg.connect(flt.frequency); lfo.start();
    const w = ctx.createBufferSource(); w.buffer = this.noiseBuf; w.loop = true; const wf = ctx.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 500; wf.Q.value = 0.6;
    const wg = ctx.createGain(); wg.gain.value = 0.025; w.connect(wf); wf.connect(wg); wg.connect(this.master); w.start();
    const l2 = ctx.createOscillator(), l2g = ctx.createGain(); l2.frequency.value = 0.08; l2g.gain.value = 300; l2.connect(l2g); l2g.connect(wf.frequency); l2.start();
    this.droneGain = g;
  }
  // called every frame: the heartbeat follows fear (0..1)
  tick(fear) {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    this.heart += (fear - this.heart) * 0.05;
    if (this.heart > 0.08 && t >= this.nextBeat) {
      const rate = 1.3 - this.heart * 0.85, o = this.master, v = 0.15 + this.heart * 0.5;
      this.tone(o, t, 0.16, 62, 42, 'sine', v); this.tone(o, t + 0.17, 0.14, 58, 40, 'sine', v * 0.7);
      this.nextBeat = t + rate;
    }
    if (this.droneGain) this.droneGain.gain.value = 0.05 + this.heart * 0.05;
  }
}
