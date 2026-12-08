/* Player (pixel sprite), movement with zone speed modifier, fixed tilted follow camera, mouse aim. */
(function () {
  const P = RW.C.PLAYER, CAM = RW.C.CAM, L = RW.C.LIMIT;
  const ray = new THREE.Raycaster(), look = new THREE.Vector3(), camPos = new THREE.Vector3();
  let camInit = false;

  RW.player = {
    get maxHp() { return P.hp + RW.rpg.stats.vit * RW.C.RPG.vitHp; },
    inside: false, frozen: false, hp: P.hp, dead: false, inv: 0, deadT: 0, kx: 0, kz: 0, onHurt: null, onDeath: null,
    x: 0, z: 0, y: 0, face: 0, aimFace: 0, moving: false, zone: 'normal', speedMul: 1, stepDist: 0, stepped: false,
    build(scene) {
      this.sp = RW.sprite.make(SPRITE_DATA_URLS['assets/hero_hunter.png'], 1.9, 139 / 220);
      this.group = this.sp.root; scene.add(this.group);
      this.light = new THREE.PointLight(0xffa94d, 1.3, 10); scene.add(this.light); // lantern glow, as in the town
      this.reset();
    },
    camSnap() { camInit = false; },
    // move by (dx, dz), staying inside the map (or the room), and sliding along solid boxes
    move(dx, dz) {
      const Hs = RW.C.HOUSE, b = this.inside ? [Hs.ix - 17, Hs.ix + 17, Hs.iz - 9, Hs.iz + 9.4] : [-L, L, -L, L];
      const nx = Math.max(b[0], Math.min(b[1], this.x + dx)), nz = Math.max(b[2], Math.min(b[3], this.z + dz));
      const blocked = (x, z) => RW.colliders.some(c => x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1);
      if (!blocked(nx, this.z)) this.x = nx;
      if (!blocked(this.x, nz)) this.z = nz;
    },
    reset() { this.inside = false; this.frozen = false; this.hp = this.maxHp; this.dead = false; this.inv = 0; this.deadT = 0; this.kx = 0; this.kz = 0; this.sp.mesh.visible = true; this.sp.tilt = 0; this.x = 0; this.z = 0; this.face = 0; this.aimFace = 0; this.moving = false; this.zone = 'normal'; this.speedMul = 1; this.stepDist = 0; camInit = false; this.sync(); },
    sync() { this.y = this.inside ? 0 : RW.heightAt(this.x, this.z); this.group.position.set(this.x, this.y, this.z); this.light.position.set(this.x, this.y + 2.4, this.z); },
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
      if (Math.abs(this.kx) + Math.abs(this.kz) > 0.05) { // knock-back from a hit
        this.move(this.kx * dt, this.kz * dt);
        const d = Math.exp(-8 * dt); this.kx *= d; this.kz *= d;
      }
      if (this.inv > 0) this.inv -= dt;
      this.sp.mesh.visible = this.inv <= 0 || Math.floor(this.inv * 20) % 2 === 0; // blink while invulnerable
      this.sp.state = this.moving ? 'walk' : 'idle';
      this.sync();
    },
    hurt(dmg, dx, dz) {
      if (this.dead || this.inv > 0) return false;
      dmg = Math.max(1, Math.round(dmg * RW.rpg.defMul()));
      this.hp = Math.max(0, this.hp - dmg); this.inv = P.invuln; this.kx = dx * 9; this.kz = dz * 9;
      RW.sprite.flash(this.sp, 0xff2020);
      this.onHurt && this.onHurt(dmg);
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
      const want = this.inside ? new THREE.Vector3(Hs.ix, CAM.height, Hs.iz + CAM.back) : new THREE.Vector3(this.x, this.y + CAM.height, this.z + CAM.back);
      const at = this.inside ? new THREE.Vector3(Hs.ix, 0.8, Hs.iz) : new THREE.Vector3(this.x, this.y + 0.8, this.z);
      if (!this.inside) want.z = Math.min(want.z, RW.C.HALF - 8); // never let the camera sink into the south rim cliffs
      if (!camInit) { camPos.copy(want); look.copy(at); camInit = true; }
      const k = 1 - Math.exp(-dt * 6); camPos.lerp(want, k); look.lerp(at, k);
      camera.position.copy(camPos);
      if (shakeAmp > 0) camera.position.add(new THREE.Vector3((Math.random() - 0.5) * shakeAmp, (Math.random() - 0.5) * shakeAmp, (Math.random() - 0.5) * shakeAmp));
      camera.lookAt(look);
    }
  };
})();
