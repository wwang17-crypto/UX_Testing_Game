/* Goblin Foreman: boss of the Rubble Mine (DESIGN_DUNGEON_QUEST.md section 5).
   Pickaxe swing (short wind-up) and ground slam (long wind-up, low-frequency telegraph, expanding shockwave, then 3 s stagger).
   A perfect dodge breaks his guard for 2 s. Summons goblins once at 50% HP. Same interface as RW.Golem for combat.js. */
(function () {
  const F = RW.C.FOREMAN;

  class Foreman {
    constructor(scene, x, z, opts) {
      this.scene = scene; this.kind = 'foreman'; this.x = x; this.z = z; this.flat = true; this.dungeon = true; this.boss = true;
      this.bounds = opts.bounds; this.onSummon = opts.onSummon; this.affix = opts.affix;
      const sp = this.affix === 'speed' ? RW.C.AFFIX.speed : { mul: 1, windup: 1, dmg: 1 };
      this.mul = sp; this.speed = F.speed * sp.mul;
      this.maxHp = Math.round(F.hp * (RW.MODE === 'test' ? Math.max(1, RW.rpg.dmgMul()) : 1)); // test mode: same fight length whatever the build
      this.hp = this.maxHp; this.radius = F.radius; this.hgt = F.height; this.dead = false; this.v = { hex: 0x5a8a3a, cryHex: 0xc8a040 };
      this.state = 'chase'; this.t = 0; this.cd = 1.5; this.slamIn = 5; this.stun = 0; this.breakT = 0; this.staggerT = 0; this.summoned = false; this.tg = 0;
      this.wave = null; this.hitThisWave = false; this.said = {}; this.yielded = false;
      // two painted poses; fall back to a big tinted goblin if the art is missing
      const idle = RW.asset('mobs_foreman_0') || RW.asset('mobs_goblin_0'), atk = RW.asset('mobs_foreman_0_atk') || idle;
      this.root = new THREE.Group(); scene.add(this.root);
      this.spIdle = RW.sprite.make(idle.u, F.height, idle.w / idle.h, 1, true);
      this.spAtk = RW.sprite.make(atk.u, F.height * 1.08, atk.w / atk.h, 1, true);
      this.root.add(this.spIdle.root, this.spAtk.root); this.spAtk.root.visible = false; this.sp = this.spIdle;
      // ground telegraph disc and shockwave ring
      this.disc = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: 0, depthWrite: false }));
      this.disc.rotation.x = -Math.PI / 2; this.disc.position.y = 0.05; scene.add(this.disc);
      this.ring = new THREE.Mesh(new THREE.RingGeometry(0.88, 1, 64), new THREE.MeshBasicMaterial({ color: 0xffb050, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      this.ring.rotation.x = -Math.PI / 2; this.ring.position.y = 0.08; scene.add(this.ring);
      // visual warning while winding up (stand-in for the haptic telegraph): a red "!" overhead
      const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d');
      g.font = 'bold 56px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 8; g.strokeStyle = '#2a0808'; g.strokeText('!', 32, 34); g.fillStyle = '#ff3a2a'; g.fillText('!', 32, 34);
      this.warn = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthTest: false })); this.warn.scale.set(1.2, 1.2, 1); this.warn.visible = false; scene.add(this.warn);
      this.sync();
    }
    get stagger() { return this.staggerT > 0 || this.breakT > 0; }
    pose(atk) { this.spAtk.root.visible = atk; this.spIdle.root.visible = !atk; this.sp = atk ? this.spAtk : this.spIdle; }
    face(dx) { if (Math.abs(dx) > 0.05) this.spIdle.facing = this.spAtk.facing = dx > 0 ? 1 : -1; }
    sync() {
      this.root.position.set(this.x, 0, this.z); this.disc.position.x = this.x; this.disc.position.z = this.z;
      this.warn.visible = this.tg > 0; if (this.warn.visible) { const s = 1 + this.tg * 0.6; this.warn.scale.set(s, s, 1); this.warn.position.set(this.x, this.hgt + 0.9, this.z); this.spAtk.mat.emissive.setRGB(0.55 * this.tg * (0.6 + 0.4 * Math.sin(performance.now() / 45)), 0, 0); } else if (this.spAtk.flash <= 0) this.spAtk.mat.emissive.setRGB(0, 0, 0);
    }
    clampPos() { const b = this.bounds; this.x = Math.max(b[0], Math.min(b[1], this.x)); this.z = Math.max(b[2], Math.min(b[3], this.z)); }
    log(ev, extra) { RW.rec && RW.rec.log('boss', { ev, hp: Math.round(this.hp), ...extra }); }

    update(dt) {
      if (this.dead) return;
      const p = RW.player, dx = p.x - this.x, dz = p.z - this.z, d = Math.hypot(dx, dz) || 1;
      this.tg = 0; this.disc.material.opacity *= Math.exp(-dt * 8);
      this.updateWave(dt, p);
      if (this.breakT > 0) this.breakT -= dt;
      if (this.staggerT > 0) { this.staggerT -= dt; this.spIdle.tilt = Math.sin(this.staggerT * 9) * 0.12; if (this.staggerT <= 0) { this.spIdle.tilt = 0; this.state = 'chase'; this.cd = 0.8; } this.sync(); return; }
      if (this.breakT > 0 && this.state === 'chase') { this.spIdle.tilt = Math.sin(this.breakT * 12) * 0.1; this.sync(); return; }
      this.spIdle.tilt = 0;
      const hr = this.hp / this.maxHp;
      if (hr <= 0.75 && !this.said.a) { this.said.a = true; this.onBark && this.onBark('fm_bark1'); }
      if (hr <= 0.3 && !this.said.b) { this.said.b = true; this.onBark && this.onBark('fm_bark3'); }
      if (this.yielded) { this.tg = 0; this.wave = null; this.pose(false); this.spIdle.state = 'idle'; this.spIdle.tilt = 0.25 * this.spIdle.facing; this.sync(); return; }
      if (hr <= 0.1) { this.yielded = true; this.state = 'yield'; this.breakT = 0; this.staggerT = 0; this.log('yield'); this.onYield && this.onYield(); this.sync(); return; }
      if (!this.summoned && this.hp <= this.maxHp * F.summonAt) { this.summoned = true; this.onSummon && this.onSummon(this.x, this.z); this.log('summon'); this.onBark && this.onBark('fm_bark2'); }
      if (p.dead) { this.state = 'chase'; this.pose(false); this.sync(); return; }
      if (this.state === 'swing' || this.state === 'slam') this.onWindup && this.onWindup(this.state);
      this.cd -= dt; this.slamIn -= dt;
      const S = F.swing, SL = F.slam;
      if (this.state === 'chase') {
        this.face(dx); this.pose(false);
        if (this.slamIn <= 0 && d < SL.radius * 0.8) { this.state = 'slam'; this.t = 0; this.log('slam_windup'); }
        else if (d <= S.reach && this.cd <= 0) { this.state = 'swing'; this.t = 0; this.log('swing_windup'); }
        else if (this.stun > 0) this.stun -= dt;
        else if (d > S.reach * 0.7) { const s = this.speed * dt; this.x += dx / d * s; this.z += dz / d * s; this.spIdle.state = 'walk'; this.clampPos(); }
        else this.spIdle.state = 'idle';
      } else if (this.state === 'swing') {
        const W = S.windup * this.mul.windup; this.t += dt; this.pose(true); this.face(dx);
        this.tg = this.t / W; this.disc.scale.setScalar(S.reach + 0.4); this.disc.material.opacity = 0.12 + 0.25 * this.tg;
        if (this.t >= W) {
          this.state = 'recover'; this.t = 0; this.cd = S.cd; RW.audio.whoosh(2); RW.fx.slash(new THREE.Vector3(this.x, 0, this.z), Math.atan2(dx, dz), 2);
          if (p.checkPerfect(this.x, this.z, S.reach + 0.4, 'swing')) this.guardBreak();
          else if (d <= S.reach + 0.4) p.hurt(Math.round(S.dmg * this.mul.dmg), dx / d, dz / d, 'boss_swing');
        }
      } else if (this.state === 'slam') {
        const W = SL.windup * this.mul.windup; this.t += dt; this.pose(true);
        this.tg = this.t / W; this.disc.scale.setScalar(SL.radius); this.disc.material.opacity = 0.08 + 0.3 * this.tg * this.tg;
        this.spAtk.lift = Math.sin(Math.min(1, this.t / W) * Math.PI * 0.5) * 0.6;
        if (this.t >= W) {
          this.spAtk.lift = 0; this.wave = { r: 0, speed: SL.radius / (SL.waveT / this.mul.mul) }; this.hitThisWave = false;
          RW.fx.sparks(new THREE.Vector3(this.x, 0.3, this.z), { x: 0, z: 0 }, 40); RW.audio.slam(); RW.slamShake = 0.45;
          this.onSlam && this.onSlam(); this.log('slam_land');
          this.state = 'stagger'; this.staggerT = SL.stagger; this.slamIn = SL.every; this.pose(false);
        }
      } else if (this.state === 'recover') { this.t += dt; if (this.t > 0.45) { this.state = 'chase'; this.pose(false); } }
      this.sync();
    }
    // expanding shockwave band: hits the player once when it sweeps past (dodge through it for a perfect)
    updateWave(dt, p) {
      if (!this.wave) { this.ring.material.opacity = 0; return; }
      const w = this.wave, SL = RW.C.FOREMAN.slam; w.r += w.speed * dt;
      this.ring.scale.setScalar(Math.max(0.1, w.r)); this.ring.position.x = this.x; this.ring.position.z = this.z; this.ring.material.opacity = 0.9 * (1 - w.r / SL.radius);
      const pd = Math.hypot(p.x - this.x, p.z - this.z);
      if (!this.hitThisWave && Math.abs(pd - w.r) < 0.7) {
        this.hitThisWave = true;
        if (p.checkPerfect(this.x, this.z, 0, 'shockwave', [w.r - 1.2, w.r + 1.2])) this.guardBreak();
        else if (p.hurt(Math.round(SL.dmg * this.mul.dmg), (p.x - this.x) / (pd || 1), (p.z - this.z) / (pd || 1), 'boss_slam')) {}
      }
      if (w.r >= SL.radius) { this.wave = null; this.ring.material.opacity = 0; }
    }
    guardBreak() { this.breakT = RW.C.DODGE.breakT; this.state = 'chase'; this.pose(false); RW.sprite.flash(this.spIdle, 0x80c0ff); this.log('guard_break'); }
    hit(dmg, dx, dz, knock) {
      if (this.yielded) { this.hp = 0; this.log('finished'); return true; } // he has given up: one more blow ends it
      const m = this.stagger ? F.staggerMul : 1; this.hp -= dmg * m; this.stun = 0.12;
      RW.sprite.flash(this.sp, this.stagger ? 0xffe060 : 0xffffff);
      this.lastHitMul = m; return this.hp <= 0;
    }
    center() { return new THREE.Vector3(this.x, this.hgt * 0.5, this.z); }
    shatter() { this.dead = true; const c = this.center(); for (let i = 0; i < 3; i++) { RW.fx.shatter(c, this.v.hex); RW.fx.shatter(c, this.v.cryHex); } RW.fx.sparks(c, { x: 0, z: 0 }, 60); this.log('dead'); this.remove(); }
    // spared: he walks away into the dark (no shatter)
    spare() { this.dead = true; this.spared = true; this.log('spared'); RW.fx.sparks(this.center(), { x: 0, z: 0 }, 20); this.remove(); }
    remove() { RW.sprite.drop(this.spIdle); RW.sprite.drop(this.spAtk); this.scene.remove(this.root, this.disc, this.ring, this.warn); }
  }
  RW.Foreman = Foreman;
})();
