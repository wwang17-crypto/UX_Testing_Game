/* Player (pixel sprite), movement with zone speed modifier, fixed tilted follow camera, mouse aim. */
(function () {
  const P = RW.C.PLAYER, CAM = RW.C.CAM, L = RW.C.LIMIT;
  const ray = new THREE.Raycaster(), look = new THREE.Vector3(), camPos = new THREE.Vector3();
  let camInit = false;

  RW.player = {
    get maxHp() { return P.hp + RW.rpg.stats.vit * RW.C.RPG.vitHp; },
    inside: false, dungeon: null, bounds: null, camFix: null, rollT: 0, rollCd: 0, iframe: 0, rollDx: 0, rollDz: 0, dodgeAt: -9, dodgeFrom: null, perfectUsed: true, frozen: false, hp: P.hp, dead: false, inv: 0, deadT: 0, kx: 0, kz: 0, onHurt: null, onDeath: null,
    x: 0, z: 0, y: 0, face: 0, aimFace: 0, moving: false, zone: 'normal', speedMul: 1, stepDist: 0, stepped: false,
    build(scene) {
      const HS = RW.C.HERO_SCALE;
      this.sp = RW.sprite.make(SPRITE_DATA_URLS['assets/hero_hunter.png'], 1.9 * HS, 139 / 220);
      this.group = this.sp.root; scene.add(this.group);
      // sword swing poses (Gemini art): wind-up, horizontal slash, overhead chop. pxm = pixels per metre of the trimmed art, ox = shift so the feet stay under the hero
      this.poses = {}; this.pose = null;
      // angler / angler_fish: the fisherman's outfit worn inside the fishing lodge (pxm null = fixed height in metres)
      for (const [k, pxm, ox, h] of [['wind', 169, -0.11], ['slash', 165, 0.02], ['slam', 140, 0], ['fish', 169, 0.19], ['angler', null, 0, 1.98], ['angler_fish', 169, 0.19], ['bow', 169, 0.12]]) {
        const a = RW.asset(k === 'fish' || k === 'bow' || k.startsWith('angler') ? 'hero_' + k : 'hero_swing_' + k); if (!a) continue;
        const ps = RW.sprite.make(a.u, (pxm ? a.h / pxm : h) * HS, a.w / a.h, 1, true); ps.root.children[0].visible = false; ps.mesh.geometry.translate(ox * HS, 0, 0); ps.mesh.visible = false;
        this.group.add(ps.root); this.poses[k] = ps;
      }
      this.light = new THREE.PointLight(0xffa94d, 1.3, 10); scene.add(this.light); // lantern glow, as in the town
      this.reset();
    },
    camSnap() { camInit = false; },
    // move by (dx, dz), staying inside the map (or the room), and sliding along solid boxes
    move(dx, dz) {
      const Hs = RW.C.HOUSE, b = this.bounds || (this.inside ? [Hs.ix - 17, Hs.ix + 17, Hs.iz - 9, Hs.iz + 9.4] : [-L, L, -L, L]);
      const nx = Math.max(b[0], Math.min(b[1], this.x + dx)), nz = Math.max(b[2], Math.min(b[3], this.z + dz));
      const blocked = (x, z) => RW.colliders.some(c => x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1);
      if (!blocked(nx, this.z)) this.x = nx;
      if (!blocked(this.x, nz)) this.z = nz;
    },
    reset() { this.fishery = false; this.range = false; this.outfit = null; this.inside = false; this.dungeon = null; this.bounds = null; this.camFix = null; this.rollT = 0; this.rollCd = 0; this.iframe = 0; this.frozen = false; this.hp = this.maxHp; this.dead = false; this.inv = 0; this.deadT = 0; this.kx = 0; this.kz = 0; this.sp.mesh.visible = true; this.sp.tilt = 0; this.x = 0; this.z = 0; this.face = 0; this.aimFace = 0; this.moving = false; this.zone = 'normal'; this.speedMul = 1; this.stepDist = 0; camInit = false; this.sync(); },
    sync() { this.y = this.inside || this.dungeon ? 0 : RW.heightAt(this.x, this.z); this.group.position.set(this.x, this.y, this.z); this.light.position.set(this.x, this.y + 3.4, this.z); },
    update(dt, keys) {
      // fixed camera: W = away from camera (-Z), D = screen right (+X)
      if (this.dead || this.frozen) keys = {};
      let mx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), mz = (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0);
      const l = Math.hypot(mx, mz);
      this.zone = RW.getZone(this.x, this.z);
      this.speedMul = this.zone === 'slow' ? P.slowMul : 1;
      this.moving = l > 0; this.stepped = false;
      if (this.moving) {
        mx /= l; mz /= l; const s = P.speed * this.speedMul * RW.rpg.spdMul() * dt;
        this.move(mx * s, mz * s);
        if (!RW.combat.active) { this.face = Math.atan2(mx, mz); if (Math.abs(mx) > 0.1) this.sp.facing = mx > 0 ? 1 : -1; }
        this.stepDist += s;
        const stride = this.zone === 'slow' ? 1.0 : 1.7;
        if (this.stepDist >= stride) { this.stepDist = 0; this.stepped = true; }
      }
      if (this.rollCd > 0) this.rollCd -= dt;
      if (this.iframe > 0) this.iframe -= dt;
      if (this.rollT > 0) { // dodge roll: fast dash, spins the sprite
        const D = RW.C.DODGE, s = D.dist / D.dur * Math.min(dt, this.rollT); this.rollT -= dt;
        this.move(this.rollDx * s, this.rollDz * s);
        this.sp.tilt = -this.sp.facing * (1 - this.rollT / D.dur) * Math.PI * 2;
        if (this.rollT <= 0) this.sp.tilt = 0;
      }
      if (Math.abs(this.kx) + Math.abs(this.kz) > 0.05) { // knock-back from a hit
        this.move(this.kx * dt, this.kz * dt);
        const d = Math.exp(-8 * dt); this.kx *= d; this.kz *= d;
      }
      if (this.inv > 0) this.inv -= dt;
      this.showPose();
      this.sp.state = this.moving && !this.poses[this.pose] ? 'walk' : 'idle';
      this.sync();
    },
    // which sprite is drawn: the idle / walk art, or one of the sword swing poses (called again by combat after it picks the pose)
    showPose() {
      const vis = this.inv <= 0 || Math.floor(this.inv * 20) % 2 === 0; // blink while invulnerable
      const key = this.outfit === 'archer' ? 'bow' : this.outfit ? (this.pose === 'fish' ? 'angler_fish' : 'angler') : this.pose; // in the lodge / range the outfit replaces the idle / walk art
      const ps = !this.dead && (this.outfit || this.rollT <= 0) && this.poses[key];
      this.sp.mesh.visible = vis && !ps;
      for (const k in this.poses) { const o = this.poses[k]; o.mesh.visible = vis && o === ps; if (o === ps) { o.state = this.moving && key === 'angler' ? 'walk' : 'idle'; o.facing = this.sp.facing; o.tilt = this.sp.tilt; o.flash = this.sp.flash; o.flashCol.copy(this.sp.flashCol); } }
    },
    // Space: dodge roll toward the move direction (or the cursor when standing still). Short i-frames.
    dodge(keys) {
      const D = RW.C.DODGE;
      if (this.dead || this.frozen || this.rollCd > 0 || this.rollT > 0) return false;
      let mx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), mz = (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0); const l = Math.hypot(mx, mz);
      if (l) { mx /= l; mz /= l; } else { mx = Math.sin(this.aimFace); mz = Math.cos(this.aimFace); }
      this.rollDx = mx; this.rollDz = mz; this.rollT = D.dur; this.rollCd = D.cd * (RW.shop.perk('roll') ? 0.7 : 1); this.iframe = D.iframe;
      if (Math.abs(mx) > 0.1) this.sp.facing = mx > 0 ? 1 : -1;
      this.dodgeAt = performance.now() / 1000; this.dodgeFrom = { x: this.x, z: this.z }; this.perfectUsed = false;
      RW.fx.sparks(new THREE.Vector3(this.x, this.y + 0.3, this.z), { x: -mx, z: -mz }, 10);
      RW.rec && RW.rec.log('dodge', { x: +this.x.toFixed(2), z: +this.z.toFixed(2) }); this.onDodge && this.onDodge();
      return true;
    },
    // called at the moment a telegraphed blow lands: was it dodged inside the perfect window, from a spot the blow would have hit?
    // reach = blow radius around (ax, az); ring = [r0, r1] for a shockwave band instead of a disc
    checkPerfect(ax, az, reach, src, ring) {
      const D = RW.C.DODGE, since = performance.now() / 1000 - this.dodgeAt;
      if (this.perfectUsed || !this.dodgeFrom || since > D.perfect * (RW.shop.perk('rhythm') ? 1.4 : 1) + D.grace || since < 0) return false;
      const d = Math.hypot(this.dodgeFrom.x - ax, this.dodgeFrom.z - az);
      if (ring ? (d < ring[0] || d > ring[1]) : d > reach) return false;
      this.perfectUsed = true; RW.rec && RW.rec.log('perfect_dodge', { src, since: +since.toFixed(3) });
      this.onPerfect && this.onPerfect(src); return true;
    },
    hurt(dmg, dx, dz, src) {
      if (this.dead || this.inv > 0 || this.iframe > 0) return false;
      dmg = Math.max(1, Math.round(dmg * RW.rpg.defMul()));
      this.hp = Math.max(0, this.hp - dmg); this.inv = P.invuln; this.kx = dx * 9; this.kz = dz * 9;
      RW.sprite.flash(this.sp, 0xff2020);
      // where did the blow come from, relative to the way the hero faces? (dx, dz) points from the attacker to the hero
      const fx = Math.sin(this.face), fz = Math.cos(this.face), l = Math.hypot(dx, dz) || 1, dot = -(dx * fx + dz * fz) / l;
      const dir = dot > 0.5 ? 'front' : dot < -0.5 ? 'back' : 'side';
      RW.rec && RW.rec.log('hurt', { dmg, dir, src: src || 'mob', hp: this.hp }); this.lastSrc = src || 'mob';
      this.onHurt && this.onHurt(dmg, dir);
      if (this.hp <= 0) { this.dead = true; this.deadT = P.respawn; this.onDeath && this.onDeath(); }
      return true;
    },
    // aim = direction from the player to the mouse cursor projected on the ground
    updateAim(camera, ndc) {
      ray.setFromCamera(ndc, camera);
      const o = ray.ray.origin, d = ray.ray.direction;
      if (d.y > -0.01) return;
      const t = (this.y - o.y) / d.y, hx = o.x + d.x * t, hz = o.z + d.z * t;
      if (Math.hypot(hx - this.x, hz - this.z) > 0.2) this.aimFace = Math.atan2(hx - this.x, hz - this.z);
    },
    updateCamera(camera, dt, shakeAmp) {
      const Hs = RW.C.HOUSE; // inside the cottage the camera is fixed on the middle of the room
      const fix = this.camFix || (this.inside ? { x: Hs.ix, z: Hs.iz } : null);
      const want = fix ? new THREE.Vector3(fix.x, CAM.height, fix.z + CAM.back) : new THREE.Vector3(this.x, this.y + CAM.height, this.z + CAM.back);
      const at = fix ? new THREE.Vector3(fix.x, 0.8, fix.z) : new THREE.Vector3(this.x, this.y + 0.8, this.z);
      if (!fix && !this.dungeon) want.z = Math.min(want.z, RW.C.HALF - 8); // never let the camera sink into the south rim cliffs
      if (!camInit) { camPos.copy(want); look.copy(at); camInit = true; }
      const k = 1 - Math.exp(-dt * 6); camPos.lerp(want, k); look.lerp(at, k);
      camera.position.copy(camPos);
      if (shakeAmp > 0) camera.position.add(new THREE.Vector3((Math.random() - 0.5) * shakeAmp, (Math.random() - 0.5) * shakeAmp, (Math.random() - 0.5) * shakeAmp));
      camera.lookAt(look);
    }
  };
})();
