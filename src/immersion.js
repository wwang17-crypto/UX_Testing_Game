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
  // Placeholder for the real device (WebSocket / WebHID / ...). Fill in send() when the protocol is known.
  class ExternalBackend {
    send(p) { /* TODO: forward payload to the physical mouse */ }
  }

  class ImmersionFeedbackManager {
    constructor() {
      this.backends = [];
      this.ch = { resistance: { level: 0, target: 0, ev: 'ev_resistance' }, bump: { level: 0, ev: 'ev_bump' }, impact: { level: 0, ev: 'ev_hit' } };
      this.slowActive = false; this.bumpActive = false; this.bumpTimer = 0; this.hbTimer = 0;
    }
    registerBackend(b) { this.backends.push(b); }
    _send(p) {
      p.t = performance.now();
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
    OnSwordHit({ hit }) {
      const d = hit ? H.hit : H.whiff;
      this.ch.impact.level = d.intensity; this.ch.impact.ev = hit ? 'ev_hit' : 'ev_whiff';
      this._send({ event: 'OnSwordHit', channel: 'impact', mode: 'pulse', intensity: d.intensity, freqHz: d.freqHz, durationMs: d.durationMs, hit });
    }

    // the player took a hit from a monster: short, strong impact pulse that scales with the damage
    OnPlayerHurt({ dmg }) {
      const intensity = Math.min(1, 0.4 + dmg / 20);
      this.ch.impact.level = intensity; this.ch.impact.ev = 'ev_hurt';
      this._send({ event: 'OnPlayerHurt', channel: 'impact', mode: 'pulse', intensity, freqHz: 70, durationMs: 150, dmg });
    }

    update(dt) {
      const r = this.ch.resistance;
      r.level += (r.target - r.level) * Math.min(1, dt * 8);
      this.ch.bump.level *= Math.exp(-dt / 0.08);
      this.ch.impact.level *= Math.exp(-dt / (this.ch.impact.ev === 'ev_whiff' ? 0.12 : 0.18));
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
      return { channel: best, eventKey: best ? this.ch[best].ev : null, intensity: best ? lv : 0, levels: { resistance: this.ch.resistance.level, bump: this.ch.bump.level, impact: this.ch.impact.level } };
    }
    reset() {
      this.OnExitSlowZone(); this.OnMoveBumpyTerrain(false, 0);
      for (const k in this.ch) this.ch[k].level = 0; this.ch.resistance.target = 0;
    }
  }

  RW.ConsoleBackend = ConsoleBackend; RW.ExternalBackend = ExternalBackend;
  RW.ImmersionFeedbackManager = ImmersionFeedbackManager;
})();
