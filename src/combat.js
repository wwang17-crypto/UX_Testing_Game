/* Sword combat: 3-hit combo, hit detection, hit-stop, knockback. Reports to the ImmersionFeedbackManager. */
(function () {
  const C = RW.C;
  RW.combat = {
    active: false, stage: -1, t: 0, hitDone: false, comboT: 0, queued: false, hitstop: 0,
    onKill: null, golems: null, fb: null,
    click() {
      if (!this.active) this.start();
      else if (this.t > C.COMBO[this.stage].dur * 0.4) this.queued = true;
    },
    start() {
      const p = RW.player;
      this.stage = this.comboT > 0 ? (this.stage + 1) % C.COMBO.length : 0;
      this.active = true; this.t = 0; this.hitDone = false; this.queued = false;
      p.face = p.aimFace; p.sp.facing = Math.sin(p.face) >= 0 ? 1 : -1; // swing toward the mouse cursor
      RW.fx.slash(new THREE.Vector3(p.x, p.y, p.z), p.face, this.stage);
      RW.audio.whoosh(this.stage);
    },
    update(dt) {
      const p = RW.player, S = C.COMBO[Math.max(0, this.stage)];
      if (this.comboT > 0 && !this.active) this.comboT -= dt;
      if (this.active) {
        this.t += dt;
        if (!this.hitDone && this.t >= S.hitAt) { this.hitDone = true; this.strike(S); }
        if (this.t >= S.dur) {
          this.active = false; this.comboT = C.COMBO_WINDOW;
          if (this.queued) this.start();
        }
      }
      // the sprite leans into the swing
      if (p.rollT <= 0 && !p.dead) p.sp.tilt = this.active ? -0.3 * p.sp.facing * Math.sin(Math.min(1, this.t / S.dur) * Math.PI) : 0;
    },
    strike(S) {
      const p = RW.player, fx = Math.sin(p.face), fz = Math.cos(p.face);
      let any = false;
      for (const g of this.extra ? this.golems.concat(this.extra) : this.golems) {
        if (g.dead) continue;
        const dx = g.x - p.x, dz = g.z - p.z, dist = Math.hypot(dx, dz);
        if (dist > C.SWORD.reach + g.radius) continue;
        if (dist > 1.8 && (dx * fx + dz * fz) / dist < C.SWORD.cos) continue;
        any = true;
        const killed = g.hit(S.dmg * RW.rpg.dmgMul(), dx, dz, S.knock);
        RW.fx.sparks(new THREE.Vector3(g.x - dx / (dist || 1) * 1.0, g.center().y, g.z - dz / (dist || 1) * 1.0), { x: -dx / (dist || 1), z: -dz / (dist || 1) }, 28);
        RW.audio.hit();
        if (killed) { g.shatter(); RW.audio.shatter(); this.onKill && this.onKill(g); }
      }
      if (any) this.hitstop = C.HITSTOP;
      this.fb.OnSwordHit({ hit: any });
    },
    reset() { this.active = false; this.stage = -1; this.t = 0; this.comboT = 0; this.queued = false; this.hitstop = 0; }
  };
})();
