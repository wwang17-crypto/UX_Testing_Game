/* Synthesised sound effects (WebAudio, no asset files). Starts on first user gesture. */
RW.audio = (function () {
  let ctx = null, master = null, buf = null;
  function init() {
    if (ctx) { ctx.resume && ctx.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ctx = new A(); master = ctx.createGain(); master.gain.value = 0.6; master.connect(ctx.destination);
    buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function noise({ dur = 0.1, type = 'bandpass', f = 1000, f2 = 0, q = 1, gain = 0.3 }) {
    if (!ctx) return;
    const t = ctx.currentTime, src = ctx.createBufferSource(), flt = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = buf; flt.type = type; flt.Q.value = q; flt.frequency.setValueAtTime(f, t);
    if (f2) flt.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt); flt.connect(g); g.connect(master); src.start(t, Math.random() * 0.5, dur + 0.05);
  }
  function tone({ f, f2, dur = 0.1, gain = 0.2, type = 'sine' }) {
    if (!ctx) return;
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  return {
    init,
    whoosh(stage) { noise({ dur: 0.22, f: 500 + stage * 150, f2: 2600, q: 0.8, gain: 0.25 }); },
    hurt() { tone({ f: 220, f2: 80, dur: 0.2, gain: 0.35, type: 'sawtooth' }); noise({ dur: 0.1, f: 700, f2: 200, q: 1, gain: 0.2 }); },
    // crisp blade crack + a low body thump (heavier on the finisher and on a kill)
    hit(stage = 0, kill = false) {
      const big = stage === 2 || kill;
      noise({ dur: 0.12, type: 'highpass', f: 3000, gain: 0.5 }); tone({ f: 2400, f2: 900, dur: 0.09, gain: 0.25, type: 'triangle' });
      tone({ f: big ? 150 : 190, f2: big ? 42 : 70, dur: big ? 0.22 : 0.13, gain: big ? 0.55 : 0.4, type: 'sine' }); noise({ dur: big ? 0.16 : 0.08, type: 'lowpass', f: 900, f2: 150, gain: big ? 0.45 : 0.3 });
    },
    beat(strong = true) { tone({ f: strong ? 75 : 62, f2: 38, dur: 0.16, gain: 0.6, type: 'sine' }); noise({ dur: 0.07, type: 'lowpass', f: 260, gain: 0.35 }); },
    splash() { noise({ dur: 0.35, type: 'bandpass', f: 1400, f2: 400, q: 0.6, gain: 0.5 }); tone({ f: 300, f2: 120, dur: 0.15, gain: 0.2 }); },
    twang() { tone({ f: 190, f2: 120, dur: 0.18, gain: 0.22, type: 'triangle' }); noise({ dur: 0.12, f: 1800, f2: 600, q: 0.8, gain: 0.12 }); },
    thunk(bull) { noise({ dur: 0.09, type: 'lowpass', f: 900, gain: 0.5 }); tone({ f: bull ? 140 : 110, f2: 60, dur: 0.12, gain: 0.35, type: 'sine' }); if (bull) setTimeout(() => tone({ f: 1320, dur: 0.15, gain: 0.14, type: 'triangle' }), 60); },
    tick() { tone({ f: 1600, dur: 0.04, gain: 0.12, type: 'triangle' }); },
    buzz() { tone({ f: 140, f2: 90, dur: 0.25, gain: 0.25, type: 'square' }); },
    shatter() { for (let i = 0; i < 6; i++) setTimeout(() => { noise({ dur: 0.1, type: 'highpass', f: 2500 + Math.random() * 3000, gain: 0.35 }); tone({ f: 1800 + Math.random() * 2500, f2: 600, dur: 0.08, gain: 0.12, type: 'triangle' }); }, i * 35); },
    squelch() { noise({ dur: 0.28, type: 'lowpass', f: 420, f2: 120, q: 3, gain: 0.55 }); },
    gravel() { for (let i = 0; i < 3; i++) setTimeout(() => noise({ dur: 0.05, type: 'highpass', f: 1800 + Math.random() * 2500, gain: 0.22 }), i * 28); },
    step() { noise({ dur: 0.07, type: 'lowpass', f: 700, gain: 0.12 }); },
    dodge() { noise({ dur: 0.18, f: 900, f2: 300, q: 0.7, gain: 0.22 }); },
    perfect() { tone({ f: 1320, dur: 0.12, gain: 0.18, type: 'triangle' }); setTimeout(() => tone({ f: 1980, dur: 0.22, gain: 0.18, type: 'triangle' }), 70); },
    slam() { tone({ f: 90, f2: 30, dur: 0.6, gain: 0.55, type: 'sawtooth' }); noise({ dur: 0.5, type: 'lowpass', f: 600, f2: 80, q: 1, gain: 0.6 }); },
    reward() { [660, 880, 1100].forEach((f, i) => setTimeout(() => tone({ f, dur: 0.18, gain: 0.16, type: 'triangle' }), i * 90)); },
    // looping low rumble that follows the haptic telegraph level (0 = silent): boss wind-up, cart approaching, mine nearby
    rumble(level, pitch = 55) {
      if (!ctx) return;
      if (!this._rb) { const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(); o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 220; g.gain.value = 0; o.connect(f); f.connect(g); g.connect(master); o.start(); this._rb = { o, g }; }
      const t = ctx.currentTime; this._rb.g.gain.setTargetAtTime(Math.min(1, level) * 0.22, t, 0.04); this._rb.o.frequency.setTargetAtTime(pitch * (1 + level * 0.6), t, 0.05);
    }
  };
})();
