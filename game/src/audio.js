// Synthesised sound only (WebAudio, no audio files): boot a context on the first user
// gesture, then kicks, whistles and a goal cheer are short oscillator/noise envelopes.

export function createAudio() {
  let ctx = null;
  let master = null;
  let noiseBuf = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.4;
      master.connect(ctx.destination);
      const len = Math.floor(ctx.sampleRate * 1.2);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freqStart, freqEnd, seconds, type, gain) {
    if (!ensure()) return;
    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t + seconds);
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
      osc.connect(g);
      g.connect(master);
      osc.start(t);
      osc.stop(t + seconds + 0.02);
    } catch {
      // Sound is garnish: a failed note never stops the match.
    }
  }

  function noise(seconds, filterFreq, gain, when = 0) {
    if (!ensure()) return;
    try {
      const t = ctx.currentTime + when;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      filter.Q.value = 0.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(gain, t + Math.min(0.3, seconds / 3));
      g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
      src.connect(filter);
      filter.connect(g);
      g.connect(master);
      src.start(t);
      src.stop(t + seconds + 0.02);
    } catch {
      // As above: never let sound break the game.
    }
  }

  return {
    /** Call from a user gesture so the browser lets the context start. */
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    kick() {
      tone(170, 55, 0.12, 'sine', 0.7);
      noise(0.06, 900, 0.25);
    },
    bounce() {
      tone(120, 90, 0.05, 'sine', 0.25);
    },
    click() {
      tone(660, 520, 0.06, 'triangle', 0.3);
    },
    whistle(blasts) {
      for (let i = 0; i < blasts; i += 1) {
        const at = i * 0.45;
        if (!ensure()) return;
        try {
          const t = ctx.currentTime + at;
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          const lfo = ctx.createOscillator();
          const lfoGain = ctx.createGain();
          osc.type = 'square';
          osc.frequency.value = 2250;
          lfo.type = 'sine';
          lfo.frequency.value = 28;
          lfoGain.gain.value = 140;
          lfo.connect(lfoGain);
          lfoGain.connect(osc.frequency);
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(0.16, t + 0.03);
          g.gain.setValueAtTime(0.16, t + 0.32);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
          osc.connect(g);
          g.connect(master);
          osc.start(t);
          osc.stop(t + 0.42);
          lfo.start(t);
          lfo.stop(t + 0.42);
        } catch {
          // Whistle failure is not a match failure.
        }
      }
    },
    cheer() {
      noise(1.4, 1100, 0.5);
      noise(1.1, 2400, 0.22, 0.1);
      tone(523, 523, 0.18, 'triangle', 0.2);
      tone(659, 659, 0.18, 'triangle', 0.2);
    },
  };
}
