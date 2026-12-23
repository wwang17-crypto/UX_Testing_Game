/* Sword combat: 3-hit combo, hit detection, hit-stop, knockback. Reports to the ImmersionFeedbackManager. */
(function () {
  const C = RW.C;
  RW.combat = {
    active: false, stage: -1, t: 0, hitDone: false, comboT: 0, queued: false, hitstop: 0,
    onKill: null, golems: null, fb: null,
    click() {
      if (RW.player.fishery || RW.player.range) return; // no sword in the fishing lodge or the archery range
      if (!this.active) this.start();
      else if (this.t > C.COMBO[this.stage].dur * 0.4) this.queued = true;
    },
    start() {
      const p = RW.player;
      this.stage = this.comboT > 0 ? (this.stage + 1) % C.COMBO.length : 0;
      this.active = true; this.t = 0; this.hitDone = false; this.queued = false;
      p.face = p.aimFace; p.sp.facing = Math.sin(p.face) >= 0 ? 1 : -1; // swing toward the mouse cursor
      this.trailDone = false; this.lunge = this.stage === 2 ? 0.8 : 0.45; // the hero steps into every swing
      RW.audio.whoosh(this.stage);
    },
    update(dt) {
      const p = RW.player, S = C.COMBO[Math.max(0, this.stage)];
      if (this.comboT > 0 && !this.active) this.comboT -= dt;
      if (this.active) {
        this.t += dt;
        // wind-up pose, then the blade comes through: trail a little before the hit lands, a short lunge into it
        if (!this.trailDone && this.t >= S.hitAt * 0.6) { this.trailDone = true; RW.fx.slash(new THREE.Vector3(p.x, p.y, p.z), p.face, this.stage); }
        if (this.t > S.hitAt * 0.4 && this.t < S.hitAt && p.rollT <= 0 && !p.frozen) { const k = this.lunge * dt / (S.hitAt * 0.6); p.move(Math.sin(p.face) * k, Math.cos(p.face) * k); }
        p.pose = this.t < S.hitAt * 0.7 ? 'wind' : this.t < S.dur * 0.9 ? (this.stage === 2 ? 'slam' : 'slash') : null;
        if (!this.hitDone && this.t >= S.hitAt) { this.hitDone = true; this.strike(S); }
        if (this.t >= S.dur) {
          this.active = false; this.comboT = C.COMBO_WINDOW; p.pose = null;
          if (this.queued) this.start();
        }
      }
      // the sprite leans into the swing
      if (p.rollT <= 0 && !p.dead) p.sp.tilt = this.active ? -0.12 * p.sp.facing * Math.sin(Math.min(1, this.t / S.dur) * Math.PI) : 0;
      p.showPose();
    },
    strike(S) {
      const p = RW.player, fx = Math.sin(p.face), fz = Math.cos(p.face);
      let any = false, kill = false;
      for (const g of this.extra ? this.golems.concat(this.extra) : this.golems) {
        if (g.dead) continue;
        const dx = g.x - p.x, dz = g.z - p.z, dist = Math.hypot(dx, dz);
        if (dist > C.SWORD.reach + g.radius) continue;
        if (dist > 1.8 && (dx * fx + dz * fz) / dist < C.SWORD.cos) continue;
        any = true;
        const hp0 = g.hp, crit = this.stage === 2, killed = g.hit(S.dmg * RW.rpg.dmgMul(), dx, dz, S.knock);
        const at = new THREE.Vector3(g.x - dx / (dist || 1) * 0.6, g.center().y, g.z - dz / (dist || 1) * 0.6), dir = { x: -dx / (dist || 1), z: -dz / (dist || 1) };
        RW.fx.sparks(at, dir, crit ? 44 : 28); RW.fx.impact(at, crit || killed);
        if (Number.isFinite(hp0) && Number.isFinite(g.hp)) RW.fx.num(new THREE.Vector3(g.x, g.center().y + 1.2, g.z), Math.round(hp0 - Math.max(0, g.hp)), crit);
        if (g.sp) g.sp.punch = crit ? 1.4 : 1; // squash the sprite on impact
        RW.audio.hit(this.stage, killed);
        if (killed) { kill = true; g.shatter(); RW.audio.shatter(); this.onKill && this.onKill(g); }
      }
      if (any) { this.hitstop = (S.stop || C.HITSTOP) + (kill ? 0.04 : 0); RW.hitShake = Math.max(RW.hitShake || 0, this.stage === 2 ? 0.28 : 0.14); }
      this.fb.OnSwordHit({ hit: any, stage: this.stage, kill });
    },
    reset() { RW.player.pose = null; this.active = false; this.stage = -1; this.t = 0; this.comboT = 0; this.queued = false; this.hitstop = 0; }
  };
})();
