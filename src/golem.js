/* Crystal golem: pixel-art drawn in code (no image asset). 64x80 per frame, 4-frame atlas, 3 colour variants.
   Patrols, knockback, shatters at 0 HP. */
(function () {
  const G = RW.C.GOLEM, rnd = (a, b) => a + Math.random() * (b - a);
  const FW = 64, FH = 80, NF = 4;
  // ramps: [deep, dark, mid, light, highlight]. glow = eyes / core ramp [dark, mid, light]
  const VARIANTS = [
    { body: ['#1c222c', '#3a4452', '#6a788a', '#9aa8b8', '#d0dce8'], cry: ['#0e4a5c', '#1a8aa8', '#3cc8e0', '#8cf0fc', '#e0ffff'], glow: ['#1a6ac8', '#3c9cff', '#b0e0ff'], hex: 0x6a788a, cryHex: 0x3cc8e0, sc: 1 },
    { body: ['#2a1c18', '#503a30', '#85624c', '#b48c6c', '#e0c0a0'], cry: ['#5a1030', '#a02050', '#e04878', '#ff90b0', '#ffe0ea'], glow: ['#c85a10', '#ff9a30', '#ffe090'], hex: 0x85624c, cryHex: 0xe04878, sc: 0.92 },
    { body: ['#1a2a20', '#2e4a3a', '#4e7a58', '#7aa87c', '#b8dcb0'], cry: ['#3a1a6a', '#6a3cc0', '#9a6cf0', '#c8a8ff', '#f0e4ff'], glow: ['#2ca040', '#5cdc70', '#d0ffd0'], hex: 0x4e7a58, cryHex: 0x9a6cf0, sc: 1.12 }
  ];
  const OUT = '#0a0e14';
  const cache = [];

  function drawFrame(g, ox, V, fr) {
    const P = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(ox + x, y, w, h); };
    const walk = fr === 1 || fr === 3, alt = fr >= 2, step = fr === 1 ? 1 : fr === 3 ? -1 : 0;
    const bob = walk ? 1 : (alt ? -1 : 0);
    const B = V.body, C = V.cry, GL = V.glow;
    const hash = (x, y) => { const h = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return h - Math.floor(h); };
    // shaded pixel ellipse, light from top-left, with rocky noise
    const blob = (cx, cy, rx, ry, r, grit = 0.22) => {
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry, d = nx * nx + ny * ny;
        if (d > 1) continue;
        const s = (-nx * 0.5 - ny * 0.7) - d * 0.7 + (hash(x, y) - 0.5) * grit;
        P(x, y, 1, 1, r[s > 0.35 ? 4 : s > 0.05 ? 3 : s > -0.3 ? 2 : s > -0.65 ? 1 : 0]);
      }
    };
    const line = (x, y, w, h, col) => P(x, y, w, h, col);
    // two-tone crystal spike
    const spike = (cx, by, h, hw, r, lean = 0) => {
      for (let i = 0; i < h; i++) {
        const w = Math.max(1, Math.round(hw * 2 * (1 - i / h))), x = Math.round(cx - w / 2 + lean * i / h), half = w >> 1;
        P(x, by - i, Math.max(1, half), 1, r[3]); P(x + half, by - i, w - half, 1, r[1]);
        if (w > 2) P(x + half, by - i, 1, 1, i % 3 ? r[2] : r[4]);
      }
    };
    // back crystals
    spike(16, 44 + bob, 24, 4, C, -4); spike(48, 42 + bob, 28, 5, C, 4); spike(32, 32 + bob, 20, 4, C, 0);
    // legs + feet
    const lyA = step > 0 ? -3 : 0, lyB = step < 0 ? -3 : 0;
    blob(23, 65 + lyA, 8, 11, B); blob(41, 65 + lyB, 8, 11, B);
    blob(22, 74 + lyA * 0, 10, 5, B); blob(42, 74, 10, 5, B);
    // belly + torso
    blob(32, 54 + bob, 13, 9, B);
    blob(32, 41 + bob, 19, 16, B);
    // rock plate seams
    line(20, 36 + bob, 8, 1, B[0]); line(37, 34 + bob, 9, 1, B[0]); line(27, 47 + bob, 12, 1, B[0]); line(31, 47 + bob, 1, 5, B[0]);
    // chest core in a socket
    blob(32, 41 + bob, 8, 8, ['#06080c', '#0a0e14', '#10161e', '#1a222e', '#2a3444'], 0);
    const cp = alt ? 1 : 0;
    blob(32, 41 + bob, 5 + cp, 5 + cp, GL, 0.1); P(31, 39 + bob, 3, 3, GL[2]); P(32, 40 + bob, 1, 1, '#ffffff');
    // arms
    const aL = -step * 2, aR = step * 2;
    blob(8, 47 + bob + aL, 7, 12, B); blob(56, 47 + bob + aR, 7, 12, B);
    line(3, 50 + bob + aL, 10, 1, B[0]); line(51, 50 + bob + aR, 10, 1, B[0]);
    blob(8, 60 + bob + aL, 9, 8, B); blob(56, 60 + bob + aR, 9, 8, B);
    for (const [fx, fy] of [[4, 64], [8, 66], [12, 64]]) P(fx, fy + bob + aL, 1, 2, B[0]);
    for (const [fx, fy] of [[52, 64], [56, 66], [60, 64]]) P(fx, fy + bob + aR, 1, 2, B[0]);
    // shoulders + spikes
    blob(11, 31 + bob, 10, 8, B); blob(53, 31 + bob, 10, 8, B);
    spike(8, 26 + bob, 11, 3, C, -2); spike(14, 25 + bob, 8, 2, C, -1); spike(56, 26 + bob, 11, 3, C, 2); spike(50, 25 + bob, 8, 2, C, 1);
    // head: heavy brow, glowing eyes, jaw
    blob(32, 18 + bob, 11, 10, B);
    blob(32, 26 + bob, 8, 4, B, 0.3);
    P(23, 15 + bob, 18, 2, B[0]);
    P(25, 17 + bob, 5, 3, GL[0]); P(34, 17 + bob, 5, 3, GL[0]); P(26, 17 + bob, 3, 2, GL[1]); P(35, 17 + bob, 3, 2, GL[1]); P(27, 17 + bob, 1, 1, GL[2]); P(36, 17 + bob, 1, 1, GL[2]);
    P(28, 24 + bob, 8, 1, B[0]); for (let i = 0; i < 4; i++) P(28 + i * 2, 25 + bob, 1, 1, B[3]);
    // crown spikes
    spike(26, 10 + bob, 11, 3, C, -2); spike(32, 9 + bob, 15, 3, C, 0); spike(38, 10 + bob, 11, 3, C, 2);
    // cracks that glow
    P(18, 40 + bob, 1, 3, GL[1]); P(19, 43 + bob, 1, 2, GL[1]); P(46, 46 + bob, 1, 3, GL[1]); P(45, 49 + bob, 1, 2, GL[1]); P(26, 55 + bob, 2, 1, GL[1]);
    // floating shards
    const fy = alt ? 2 : 0, dia = (cx, cy, s) => { for (let i = 0; i < s; i++) { const w = (i + 1) * 2 - 1; P(cx - (w >> 1), cy - s + i, w, 1, C[3 - (i & 1)]); } for (let i = s - 2; i >= 0; i--) { const w = (i + 1) * 2 - 1; P(cx - (w >> 1), cy + (s - 2 - i), w, 1, C[1]); } };
    dia(4, 14 + fy, 4); dia(60, 20 - fy, 3); dia(3, 38 - fy, 3); dia(58, 8 + fy, 3);
  }

  function golemAtlas(v) {
    if (cache[v]) return cache[v];
    const c = document.createElement('canvas'); c.width = FW * NF; c.height = FH;
    const g = c.getContext('2d');
    for (let f = 0; f < NF; f++) drawFrame(g, f * FW, VARIANTS[v], f);
    // 1px dark outline around each frame's silhouette
    const img = g.getImageData(0, 0, c.width, FH), d = img.data, W = c.width;
    const a = (x, y) => (x < 0 || y < 0 || x >= W || y >= FH) ? 0 : d[(y * W + x) * 4 + 3];
    const out = [];
    for (let y = 0; y < FH; y++) for (let x = 0; x < W; x++) if (!a(x, y) && (a(x - 1, y) || a(x + 1, y) || a(x, y - 1) || a(x, y + 1))) out.push([x, y]);
    g.fillStyle = OUT; for (const [x, y] of out) g.fillRect(x, y, 1, 1);
    return cache[v] = c;
  }

  class Golem {
    constructor(scene, x, z, variant = 0, kind) {
      this.scene = scene; this.kind = kind || 'golem'; this.hx = x; this.hz = z; this.x = x; this.z = z;
      const K = kind && RW.mobKinds[kind]; this.k = K || null; // other monster kinds are defined in monsters.js
      let atlas, aspect, sc = 1;
      if (K) {
        const p = K.pals[variant % K.pals.length];
        this.v = { hex: p.hex, cryHex: p.hex2 || p.hex }; this.hp = K.hp; this.radius = K.radius; this.hgt = K.hgt; this.speed = K.speed;
        atlas = K.atlas(variant % K.pals.length); aspect = K.W / K.H;
      } else {
        this.v = VARIANTS[variant % VARIANTS.length]; sc = this.v.sc;
        this.hp = G.hp; this.radius = G.radius * sc; this.hgt = 3.8 * sc; this.speed = G.speed;
        atlas = golemAtlas(variant % VARIANTS.length); aspect = FW / FH;
      }
      const S = RW.C.MOB_SCALE; this.S = S; this.hgt *= S; this.radius *= S; this.aggro = false; this.windup = 0; this.cool = 0;
      this.dead = false;
      this.kx = 0; this.kz = 0; this.stun = 0; this.wait = rnd(0.5, 2); this.tx = x; this.tz = z; this.t = Math.random() * 6;
      const art = RW.asset('mobs_' + this.kind + '_' + (variant % 3)); // painted art if it has been made, else the pixel art drawn in code
      this.sp = art ? RW.sprite.make(art.u, this.hgt, art.w / art.h, 1, true) : RW.sprite.make(atlas, this.hgt, aspect, NF); this.group = this.sp.root;
      scene.add(this.group); this.sync();
    }
    // flat: monster lives in a dungeon room (y = 0); bounds: [x0, x1, z0, z1] it may not leave
    gy() { return this.flat ? 0 : RW.heightAt(this.x, this.z); }
    sync() { this.group.position.set(this.x, this.gy(), this.z); }
    clampPos() { const L = RW.C.LIMIT - 1, b = this.bounds || [-L, L, -L, L]; this.x = Math.max(b[0], Math.min(b[1], this.x)); this.z = Math.max(b[2], Math.min(b[3], this.z)); }
    pickTarget() {
      for (let i = 0; i < 12; i++) {
        const a = rnd(0, 6.28), r = rnd(4, G.patrolR), x = this.hx + Math.cos(a) * r, z = this.hz + Math.sin(a) * r;
        if ((this.k && this.k.fly || RW.getZone(x, z) === 'normal') && Math.abs(x) < RW.C.LIMIT - 3 && Math.abs(z) < RW.C.LIMIT - 3) { this.tx = x; this.tz = z; return; }
      }
      this.tx = this.hx; this.tz = this.hz;
    }
    frame() { // 0/2 idle (core pulse), 1/3 walk
      const s = this.sp.state === 'walk';
      if (this.k && this.k.frameFn) return this.sp.setFrame(this.k.frameFn(this.t, s));
      this.sp.setFrame(s ? (Math.floor(this.t * 5) % 2 ? 3 : 1) : (Math.floor(this.t * 2) % 2 ? 2 : 0));
    }
    update(dt) {
      if (this.dead) return;
      this.t += dt;
      if (this.k && this.k.lift) this.sp.lift = (this.k.lift + Math.sin(this.t * 3 + this.hx) * 0.15) * this.S; // flyers hover; shadow stays on the ground
      if (Math.abs(this.kx) + Math.abs(this.kz) > 0.05) {
        this.x += this.kx * dt; this.z += this.kz * dt; this.clampPos();
        const d = Math.exp(-6 * dt); this.kx *= d; this.kz *= d;
      }
      this.sp.state = 'idle';
      if (this.stun > 0) { this.stun -= dt; this.frame(); this.sync(); return; }
      if (this.k && this.k.chase && this.chase(dt, this.k.chase)) { this.frame(); this.sync(); return; }
      const dx = this.tx - this.x, dz = this.tz - this.z, dist = Math.hypot(dx, dz);
      if (dist < 0.5) { this.wait -= dt; if (this.wait <= 0) { this.wait = rnd(1, 2.5); this.pickTarget(); } }
      else {
        const s = this.speed * dt; this.x += dx / dist * s; this.z += dz / dist * s;
        this.sp.state = 'walk'; if (Math.abs(dx) > 0.05) this.sp.facing = dx > 0 ? 1 : -1;
      }
      this.frame(); this.sync();
    }
    // bats / goblins: hunt the player when close (not while the player stands in the safe zone) and strike after a short wind-up
    chase(dt, ch) {
      const R = ch.reach * this.S * 2; // reach was tuned at MOB_SCALE 0.5: bigger bodies reach further
      const p = RW.player, S = RW.C.SAFE, pdx = p.x - this.x, pdz = p.z - this.z, pd = Math.hypot(pdx, pdz) || 1;
      const safe = Math.hypot(p.x - S.x, p.z - S.z) < S.r;
      this.aggro = !p.dead && !safe && pd < ch.aggro * (this.aggro ? 1.6 : 1);
      if (!this.aggro) { this.windup = 0; return false; }
      if (this.cool > 0) this.cool -= dt;
      if (Math.abs(pdx) > 0.05) this.sp.facing = pdx > 0 ? 1 : -1;
      if (this.windup > 0) {
        this.windup -= dt;
        if (this.windup <= 0) { this.cool = ch.cd; if (!p.checkPerfect(this.x, this.z, R + 0.7, this.kind) && pd <= R + 0.7) p.hurt(Math.round(ch.dmg * this.dmgMul()), pdx / pd, pdz / pd, this.kind); }
        return true;
      }
      if (pd <= R && this.cool <= 0) { this.windup = ch.windup; RW.sprite.flash(this.sp, 0xff5020); return true; }
      const s = this.speed * (ch.mul || 1) * dt;
      if (this.cool > 0 && ch.retreat && pd < 4) { this.x -= pdx / pd * s * 0.7; this.z -= pdz / pd * s * 0.7; this.sp.state = 'walk'; }
      else if (pd > R * 0.7) { this.x += pdx / pd * s; this.z += pdz / pd * s; this.sp.state = 'walk'; }
      this.clampPos();
      return true;
    }
    hit(dmg, dx, dz, knock) {
      this.hp -= dmg; this.stun = 0.4; this.windup = 0; RW.sprite.flash(this.sp, 0xffffff);
      const l = Math.hypot(dx, dz) || 1, kr = this.kind === 'golem' ? 0.25 : 1; // golems barely budge (super armour)
      this.kx = dx / l * knock * 2.2 * kr; this.kz = dz / l * knock * 2.2 * kr;
      return this.hp <= 0;
    }
    // skeletons hit harder at night on the overworld (daynight.js)
    dmgMul() { return this.kind === 'skeleton' && !this.dungeon && RW.daynight && RW.daynight.isNight ? RW.C.DAYNIGHT.skelDmg : 1; }
    center() { return new THREE.Vector3(this.x, this.gy() + this.hgt * 0.5 + (this.sp.lift || 0), this.z); }
    shatter() { this.dead = true; const c = this.center(); RW.fx.shatter(c, this.v.hex); RW.fx.shatter(c, this.v.cryHex); this.remove(); }
    remove() { RW.sprite.drop(this.sp); }
  }
  RW.Golem = Golem;
})();
