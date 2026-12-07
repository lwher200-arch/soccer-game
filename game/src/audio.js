// audio.js — synthesized WebAudio sound: whistle, kick thump, crowd cheer and groan, goal horn and interface clicks. No audio files.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  ensureStarted() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  play(name) {
    if (this.muted || !this.ctx) return;
    if (name === 'kick') this.kick();
    else if (name === 'whistle') this.whistle();
    else if (name === 'cheer') this.crowd(0.9, 1400);
    else if (name === 'groan') this.crowd(0.5, 500);
    else if (name === 'horn') this.horn();
    else if (name === 'click') this.click();
    else if (name === 'save') this.crowd(0.65, 900);
  }

  tone(freq, dur, type, gain, slideTo) {
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  noise(dur, gain, filterFreq) {
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter); filter.connect(g); g.connect(this.master);
    src.start(t);
  }

  kick() { this.tone(120, 0.12, 'sine', 0.55, 55); }
  click() { this.tone(660, 0.06, 'square', 0.12); }
  whistle() {
    this.tone(2350, 0.28, 'square', 0.1);
    this.noise(0.28, 0.05, 2600);
  }
  horn() {
    this.tone(392, 0.7, 'sawtooth', 0.22);
    this.tone(523, 0.7, 'sawtooth', 0.16);
  }
  crowd(gain, freq) { this.noise(1.4, gain * 0.5, freq); }
}
