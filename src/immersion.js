/*
 * ImmersionFeedbackManager - the ONLY place gameplay talks to haptic hardware.
 * Gameplay calls the On* hooks. Each hook builds a payload and forwards it to every registered backend:
 *   payload = { event, channel, mode: start|update|pulse|stop, intensity 0..1, freqHz, durationMs, t }
 * To connect real hardware later: implement { send(payload) } and call manager.registerBackend(yourBackend).
 */
(function () {
  const H = RW.C.HAPTIC, rnd = (a, b) => a + Math.random() * (b - a);

  // Prints haptic events to the console (author-facing, English only). Streaming events are throttled.
  class ConsoleBackend {
    constructor() { this.last = {}; }
    send(p) {
      const stream = p.mode === 'update' || (p.channel === 'bump' && p.mode === 'pulse');
      const now = performance.now();
      if (stream && now - (this.last[p.channel] || 0) < 500) return;
      this.last[p.channel] = now;
      console.log(`[Haptic] ${p.event} | ${p.channel} | ${p.mode} | ${p.intensity.toFixed(2)} | ${Math.round(p.freqHz)}Hz | ${Math.round(p.durationMs)}ms`);
    }
  }
  // Forwards payloads to the local haptic bridge (src/hwbridge.js); does nothing unless "UX test" is ticked.
  class ExternalBackend {
    send(p) { if (RW.hw) RW.hw.send(p); }
  }

  class ImmersionFeedbackManager {
    constructor() {
      this.backends = [];
      this.ch = { resistance: { level: 0, target: 0, ev: 'ev_resistance' }, bump: { level: 0, ev: 'ev_bump' }, impact: { level: 0, ev: 'ev_hit' }, telegraph: { level: 0, ev: 'ev_telegraph' } };
      this.tgSrc = null; this.tgSent = 0; this.lowT = 0; this.floorT = 0; this.floorAge = 0; this.noiseT = 0;
      this.slowActive = false; this.bumpActive = false; this.bumpTimer = 0; this.hbTimer = 0;
    }
    registerBackend(b) { this.backends.push(b); }
    _send(p) {
      p.t = performance.now(); RW.rec && RW.rec.log('haptic', p);
      for (const b of this.backends) { try { b.send(p); } catch (e) { console.error('[Haptic] backend error', e); } }
    }

    // --- hooks called by gameplay ---
    OnEnterSlowZone() {
      if (this.slowActive) return;
      this.slowActive = true; this.ch.resistance.target = H.resistance.intensity; this.hbTimer = H.resistance.heartbeatMs / 1000;
      this._send({ event: 'OnEnterSlowZone', channel: 'resistance', mode: 'start', intensity: H.resistance.intensity, freqHz: H.resistance.freqHz, durationMs: 0 });
    }
    OnExitSlowZone() {
      if (!this.slowActive) return;
      this.slowActive = false; this.ch.resistance.target = 0;
      this._send({ event: 'OnExitSlowZone', channel: 'resistance', mode: 'stop', intensity: 0, freqHz: 0, durationMs: 0 });
    }
    // call every frame; only emits while moving on bumpy ground. Returns the current bump level (used for camera shake).
    OnMoveBumpyTerrain(moving, dt) {
      const B = H.bump;
      if (!moving) {
        if (this.bumpActive) { this.bumpActive = false; this._send({ event: 'OnMoveBumpyTerrain', channel: 'bump', mode: 'stop', intensity: 0, freqHz: 0, durationMs: 0 }); }
        return 0;
      }
      if (!this.bumpActive) { this.bumpActive = true; this.bumpTimer = 0; }
      this.bumpTimer -= dt;
      if (this.bumpTimer <= 0) {
        this.bumpTimer = rnd(B.gapMin, B.gapMax);
        const intensity = rnd(B.min, B.max), freqHz = rnd(B.freqMin, B.freqMax);
        this.ch.bump.level = intensity;
        this._send({ event: 'OnMoveBumpyTerrain', channel: 'bump', mode: 'pulse', intensity, freqHz, durationMs: this.bumpTimer * 1000 });
      }
      return this.ch.bump.level;
    }
    // stage 0/1 = normal hit (unchanged since v0.1), stage 2 = finisher: lower, longer thud; kill adds a second beat
    OnSwordHit({ hit, stage = 0, kill = false }) {
      const d = !hit ? H.whiff : stage === 2 ? H.hitHeavy : H.hit;
      this.ch.impact.level = d.intensity; this.ch.impact.ev = !hit ? 'ev_whiff' : kill ? 'ev_kill' : stage === 2 ? 'ev_hit_heavy' : 'ev_hit';
      const p = { event: 'OnSwordHit', channel: 'impact', mode: 'pulse', intensity: d.intensity, freqHz: d.freqHz, durationMs: d.durationMs, hit, stage, kill };
      if (hit && kill) p.pattern = [d.durationMs, 30, 60];
      this._send(p);
    }
    // heartbeat stones: one beat of the stone's rhythm (cue) / the player's own tap (confirmation)
    OnRhythmBeat(i, n) { this.ch.impact.level = 0.85; this.ch.impact.ev = 'ev_rhythm'; this._send({ event: 'OnRhythmBeat', channel: 'impact', mode: 'pulse', intensity: 0.85, freqHz: 60, durationMs: 90, beat: i, of: n }); }
    // fishing: a nibble (weak, hooking now scares the fish), the real bite (strong, hook now), tugs while reeling
    OnFishNibble() { this.ch.telegraph.level = Math.max(this.ch.telegraph.level, 0.5); this.ch.telegraph.ev = 'ev_fish_nibble'; this._send({ event: 'OnFishNibble', channel: 'telegraph', mode: 'pulse', intensity: 0.5, freqHz: 120, durationMs: 80 }); }
    OnFishBite() { this.ch.telegraph.level = 1; this.ch.telegraph.ev = 'ev_fish_bite'; this._send({ event: 'OnFishBite', channel: 'telegraph', mode: 'pulse', intensity: 1, freqHz: 60, durationMs: 300, pattern: [100, 50, 150] }); }
    // archery: the arrow strikes a target (ring 0 = bullseye ... 4 = outer ring): a sharp thunk, then the shaft quivering in the straw
    OnArrowHit({ ring, pts }) {
      const k = 1 - ring * 0.12, i = +(0.55 + 0.45 * k).toFixed(2);
      this.ch.impact.level = i; this.ch.impact.ev = ring === 0 ? 'ev_arrow_bull' : 'ev_arrow_hit';
      this._send({ event: 'OnArrowHit', channel: 'impact', mode: 'pulse', intensity: i, freqHz: ring === 0 ? 70 : 110 - ring * 5, durationMs: ring === 0 ? 220 : 120, pattern: ring === 0 ? [70, 30, 120] : [60, 25, 35], ring: ring + 1, pts });
    }
    OnFishTug(i) { this.ch.impact.level = Math.max(this.ch.impact.level, i); this.ch.impact.ev = 'ev_fish_tug'; this._send({ event: 'OnFishTug', channel: 'impact', mode: 'pulse', intensity: +i.toFixed(2), freqHz: 90, durationMs: 80 }); }
    OnRhythmTap(i) { this.ch.impact.level = Math.max(this.ch.impact.level, 0.3); this._send({ event: 'OnRhythmTap', channel: 'impact', mode: 'pulse', intensity: 0.3, freqHz: 200, durationMs: 25, tap: i }); }

    // the player took a hit. dir = where the blow came from, relative to the hero's facing: front | side | back.
    // pattern = single-motor fallback as [on ms, off ms, on ms, ...] (direction told apart by rhythm, not by side)
    OnPlayerHurt({ dmg, dir = 'front' }) {
      const D = { front: { f: 80, i: 0.8, ms: 100, pattern: [100] }, side: { f: 100, i: 0.6, ms: 120, pattern: [50, 20, 50] }, back: { f: 40, i: 0.9, ms: 200, pattern: [200] } }[dir] || { f: 70, i: 0.8, ms: 150, pattern: [150] };
      const intensity = Math.min(1, Math.max(D.i, 0.4 + dmg / 20));
      this.ch.impact.level = intensity; this.ch.impact.ev = 'ev_hurt_' + dir;
      this._send({ event: 'OnPlayerHurt', channel: 'impact', mode: 'pulse', intensity, freqHz: D.f, durationMs: D.ms, dmg, dir, pattern: D.pattern });
    }
    // boss / mine-cart / trap wind-up: level 0..1 rises toward the blow. Call every frame while it lasts, 0 to end.
    OnTelegraph(level, src = 'boss') {
      const c = this.ch.telegraph, now = performance.now();
      if (level > 0.01) {
        const intensity = 0.2 + 0.6 * Math.min(1, level), mode = this.tgSrc ? 'update' : 'start';
        c.level = intensity; c.ev = 'ev_tg_' + src;
        if (mode === 'start' || now - this.tgSent > 100) { this.tgSent = now; this._send({ event: 'OnTelegraph', channel: 'telegraph', mode, intensity, freqHz: 40, durationMs: 100, src }); }
        this.tgSrc = src;
      } else if (this.tgSrc) { this._send({ event: 'OnTelegraph', channel: 'telegraph', mode: 'stop', intensity: 0, freqHz: 0, durationMs: 0, src: this.tgSrc }); this.tgSrc = null; }
    }
    OnShockwave() {
      this.ch.impact.level = 1; this.ch.impact.ev = 'ev_shockwave';
      this._send({ event: 'OnShockwave', channel: 'impact', mode: 'pulse', intensity: 1, freqHz: 150, durationMs: 120, pattern: [120, 30, 80] });
    }
    OnPerfectDodge() {
      this.ch.impact.level = 1; this.ch.impact.ev = 'ev_perfect';
      this._send({ event: 'OnPerfectDodge', channel: 'impact', mode: 'pulse', intensity: 1, freqHz: 180, durationMs: 80, pattern: [30, 20, 30] });
    }
    OnDodge() { this._send({ event: 'OnDodge', channel: 'impact', mode: 'pulse', intensity: 0.15, freqHz: 60, durationMs: 60 }); }
    OnReward() {
      this.ch.impact.level = 0.7; this.ch.impact.ev = 'ev_reward';
      this._send({ event: 'OnReward', channel: 'impact', mode: 'pulse', intensity: 0.7, freqHz: 120, durationMs: 260, pattern: [40, 40, 60, 40, 90] });
    }
    // HP below 25%: a heartbeat (two beats every 0.8 s)
    TickLowHp(ratio, dt) {
      if (ratio <= 0 || ratio >= 0.25) { this.lowT = 0; return; }
      this.lowT -= dt;
      if (this.lowT <= 0) { this.lowT = 0.8; this._send({ event: 'OnLowHp', channel: 'resistance', mode: 'pulse', intensity: 0.5, freqHz: 30, durationMs: 220, pattern: [70, 80, 70] }); }
    }
    // dungeon floor: 2 s of normal bumps on entering, then a faint 0.05 floor so warnings stay readable.
    // affix "noise": a steady 0.2 / 30 Hz hum on top, all the time (masking test)
    TickDungeonFloor(moving, dt, noise) {
      this.floorAge += dt;
      if (noise) {
        this.noiseT -= dt; this.ch.bump.level = Math.max(this.ch.bump.level, noise.level); this.ch.bump.ev = 'ev_noise';
        if (this.noiseT <= 0) { this.noiseT = 0.25; this._send({ event: 'OnAffixNoise', channel: 'bump', mode: 'pulse', intensity: noise.level, freqHz: noise.freq, durationMs: 250 }); }
      }
      if (!moving) return;
      this.floorT -= dt;
      if (this.floorT > 0) return;
      const intro = this.floorAge < 2, B = H.bump;
      this.floorT = intro ? rnd(B.gapMin, B.gapMax) : 0.3;
      const intensity = intro ? rnd(B.min, B.max) : 0.05;
      this.ch.bump.level = Math.max(this.ch.bump.level, intensity); if (!noise) this.ch.bump.ev = 'ev_bump';
      this._send({ event: intro ? 'OnEnvEnter' : 'OnDungeonFloor', channel: 'bump', mode: 'pulse', intensity, freqHz: rnd(B.freqMin, B.freqMax), durationMs: this.floorT * 1000 });
    }
    resetFloor() { this.floorAge = 0; this.floorT = 0; }

    update(dt) {
      const r = this.ch.resistance;
      r.level += (r.target - r.level) * Math.min(1, dt * 8);
      this.ch.bump.level *= Math.exp(-dt / 0.08);
      this.ch.impact.level *= Math.exp(-dt / (this.ch.impact.ev === 'ev_whiff' ? 0.12 : 0.18));
      if (!this.tgSrc) this.ch.telegraph.level *= Math.exp(-dt / 0.1);
      if (this.slowActive) {
        this.hbTimer -= dt;
        if (this.hbTimer <= 0) {
          this.hbTimer = H.resistance.heartbeatMs / 1000;
          this._send({ event: 'OnEnterSlowZone', channel: 'resistance', mode: 'update', intensity: H.resistance.intensity, freqHz: H.resistance.freqHz, durationMs: H.resistance.heartbeatMs });
        }
      }
    }
    // strongest active channel, for the debug HUD
    getDisplay() {
      let best = null, lv = 0.02;
      for (const k in this.ch) if (this.ch[k].level > lv) { lv = this.ch[k].level; best = k; }
      return { channel: best, eventKey: best ? this.ch[best].ev : null, intensity: best ? lv : 0, levels: { resistance: this.ch.resistance.level, bump: this.ch.bump.level, impact: this.ch.impact.level, telegraph: this.ch.telegraph.level } };
    }
    reset() {
      this.OnExitSlowZone(); this.OnMoveBumpyTerrain(false, 0); this.OnTelegraph(0);
      for (const k in this.ch) this.ch[k].level = 0; this.ch.resistance.target = 0;
    }
  }

  // session recorder for research: every haptic payload plus gameplay events (dodges, hits, boss attacks, rooms), exportable as JSON
  RW.rec = {
    t0: performance.now(), events: [], max: 50000,
    log(type, data) { if (this.events.length < this.max) this.events.push({ ...data, type, t: Math.round(performance.now() - this.t0) }); },
    export() {
      const meta = { mode: RW.MODE, affixParam: RW.AFFIX_PARAM, url: location.href, started: new Date(Date.now() - (performance.now() - this.t0)).toISOString(), ua: navigator.userAgent, events: this.events.length };
      const blob = new Blob([JSON.stringify({ meta, events: this.events })], { type: 'application/json' }), a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'riftwastes_session_' + new Date().toISOString().replace(/[:.]/g, '-') + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
  };
  RW.ConsoleBackend = ConsoleBackend; RW.ExternalBackend = ExternalBackend;
  RW.ImmersionFeedbackManager = ImmersionFeedbackManager;
})();
