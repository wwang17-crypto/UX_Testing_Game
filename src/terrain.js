/* 200x200 m terrain, zone lookup (single source of truth) and per-zone ambient light. */
(function () {
  const C = RW.C, N = 200, SIZE = 200;

  function hash(ix, iz) {
    let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function vnoise(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
    const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  const fbm = (x, z, o) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += vnoise(x, z) * a; x *= 2; z *= 2; a *= 0.5; } return s; };
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  // signed distance (negative = inside) to nearest zone of a type, with a noisy border
  function minDist(type, x, z) {
    let m = 1e9;
    for (const q of C.ZONES) {
      if (q.type !== type) continue;
      const d = Math.hypot(x - q.x, z - q.z) - (q.r + (vnoise(x * 0.06 + q.x, z * 0.06 + q.z) - 0.5) * 10);
      if (d < m) m = d;
    }
    return m;
  }
  function weights(x, z) {
    const sl = 1 - ss(-3, 3, minDist('slow', x, z));
    const bu = (1 - ss(-3, 3, minDist('bumpy', x, z))) * (1 - sl);
    const safe = 1 - ss(C.SAFE.r - 6, C.SAFE.r + 4, Math.hypot(x, z));
    return { slow: sl, bumpy: bu, safe };
  }
  RW.getZone = (x, z) => minDist('slow', x, z) < 0 ? 'slow' : minDist('bumpy', x, z) < 0 ? 'bumpy' : 'normal';

  function rawHeight(x, z) {
    const w = weights(x, z);
    let h = (fbm(x * 0.018 + 10, z * 0.018 + 3, 3) - 0.4) * 7;
    h *= 1 - w.safe * 0.9;
    h = h * (1 - w.slow) - 0.5 * w.slow;
    h += w.bumpy * ((vnoise(x * 0.45, z * 0.45) - 0.5) * 1.6 + (vnoise(x * 0.7, z * 0.7) - 0.5) * 0.7);
    h += ss(80, 98, Math.max(Math.abs(x), Math.abs(z))) * 10; // canyon rim
    return h;
  }

  // height grid (1 m spacing) so the player samples exactly what is rendered
  const H = new Float32Array((N + 1) * (N + 1));
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) H[j * (N + 1) + i] = rawHeight(i - 100, j - 100);
  RW.heightAt = (x, z) => {
    const gx = Math.min(N - 0.001, Math.max(0, x + 100)), gz = Math.min(N - 0.001, Math.max(0, z + 100));
    const i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j, W = N + 1;
    const a = H[j * W + i], b = H[j * W + i + 1], c = H[(j + 1) * W + i], d = H[(j + 1) * W + i + 1];
    return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
  };

  function pixTex(w, h, draw, rep) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.encoding = THREE.sRGBEncoding;
    if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    return t;
  }
  let sd = 5; const sr = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  const crystalTex = () => pixTex(24, 40, g => {
    for (let i = 0; i < 36; i++) { const w = Math.max(2, Math.round(16 * (1 - i / 36))); g.fillStyle = i % 3 ? '#8a6ad0' : '#c0a8f0'; g.fillRect(12 - (w >> 1), 38 - i, w, 1); }
    g.fillStyle = '#e8dcff'; g.fillRect(10, 12, 2, 20); g.fillStyle = '#4a2a9a'; g.fillRect(15, 20, 3, 18);
  });

  RW.terrain = {
    build(scene) {
      // ground: one painted pixel texture (grass, flowers, paths, plaza, ponds, sand) x gentle vertex shading
      const W1 = N + 1, WG = new Float32Array(W1 * W1 * 3);
      for (let j = 0; j < W1; j++) for (let i = 0; i < W1; i++) { const q = weights(i - 100, j - 100), o = (j * W1 + i) * 3; WG[o] = q.slow; WG[o + 1] = q.bumpy; WG[o + 2] = q.safe; }
      const weightAt = (x, z, out) => {
        const gx = Math.min(N - 0.001, Math.max(0, x + 100)), gz = Math.min(N - 0.001, Math.max(0, z + 100)), i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j;
        for (let k = 0; k < 3; k++) {
          const a = WG[(j * W1 + i) * 3 + k], b = WG[(j * W1 + i + 1) * 3 + k], c2 = WG[((j + 1) * W1 + i) * 3 + k], d = WG[((j + 1) * W1 + i + 1) * 3 + k];
          out[k] = a + (b - a) * fx + (c2 - a) * fz + (a - b - c2 + d) * fx * fz;
        }
      };
      const geo = new THREE.PlaneGeometry(SIZE, SIZE, N, N); geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position, colors = new Float32Array(pos.count * 3);
      for (let k = 0; k < pos.count; k++) {
        const x = pos.getX(k), z = pos.getZ(k), v = 0.9 + vnoise(x * 0.9, z * 0.9) * 0.2;
        pos.setY(k, H[((z + 100) | 0) * (N + 1) + ((x + 100) | 0)]);
        colors.set([v, v, v], k * 3);
      }
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.computeVertexNormals();
      scene.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, map: RW.art.ground(weightAt, vnoise) })));

      // canyon cliffs around the rim (pixel rock texture)
      const rockTex = pixTex(32, 32, (g, w, h) => { g.fillStyle = '#5a4a44'; g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { g.fillStyle = 'hsl(20,12%,' + (22 + sr() * 22) + '%)'; g.fillRect((sr() * 30) | 0, (sr() * 30) | 0, 2 + (sr() * 4) | 0, 2 + (sr() * 3) | 0); } });
      const cliffs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ map: rockTex, color: 0xcfc0b8 }), 160), m = new THREE.Matrix4();
      for (let k = 0; k < 160; k++) {
        const side = k % 4, t = (Math.floor(k / 4) / 40) * 200 - 100, off = 102 + hash(k, 7) * 6;
        const x = side === 0 ? t : side === 1 ? t : side === 2 ? -off : off, z = side === 0 ? -off : side === 1 ? off : t;
        const hh = 12 + hash(k, 3) * 24, wd = 7 + hash(k, 5) * 7;
        m.compose(new THREE.Vector3(x, hh / 2 - 2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, hash(k, 9) * 3, 0)), new THREE.Vector3(wd, hh, wd));
        cliffs.setMatrixAt(k, m);
      }
      scene.add(cliffs);

      // props: pixel sprites as upright billboards, drawn as one InstancedMesh per sprite type
      const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.3, 0, 0)), mtx = new THREE.Matrix4(), one = new THREE.Vector3();
      const scatter = (tex, w, h, list, emissive = 0) => {
        const q = new THREE.PlaneGeometry(w, h); q.translate(0, h / 2, 0);
        const im = new THREE.InstancedMesh(q, new THREE.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: 0.5, emissive }), Math.max(1, list.length));
        list.forEach(([x, z, sc, flip], i) => { mtx.compose(one.set(x, RW.heightAt(x, z), z), quat, new THREE.Vector3(sc * flip, sc, 1)); im.setMatrixAt(i, mtx); });
        im.count = list.length; im.frustumCulled = false; scene.add(im);
      };
      const onPath = (x, z) => (Math.abs(z) < 3 && Math.abs(x) < 62) || (Math.abs(x) < 3 && Math.abs(z) < 62);
      const placed = []; let seed = 100;
      const spot = (rule, spacing) => { // next free position that satisfies rule(zone, x, z)
        for (let tries = 0; tries < 400; tries++) {
          seed++; const x = (hash(seed, 11) - 0.5) * 184, z = (hash(seed, 13) - 0.5) * 184;
          if (!rule(RW.getZone(x, z), x, z) || placed.some(p => Math.hypot(x - p[0], z - p[1]) < spacing)) continue;
          placed.push([x, z]); return [x, z, 0.85 + hash(seed, 17) * 0.5, hash(seed, 23) < 0.5 ? -1 : 1];
        }
        return null;
      };
      const many = (count, rule, spacing) => { const out = []; for (let i = 0; i < count; i++) { const s = spot(rule, spacing); if (s) out.push(s); } return out; };
      const grassy = (zone, x, z) => zone === 'normal' && Math.hypot(x, z) > 22 && !onPath(x, z);
      const trees = many(150, grassy, 5), tk = { green: [], teal: [], autumn: [] };
      trees.forEach((t, i) => tk[i % 5 < 3 ? 'green' : i % 5 === 3 ? 'teal' : 'autumn'].push(t));
      for (const k in tk) scatter(RW.art.tree(k), 3.2, 4, tk[k], { green: 0x07140c, teal: 0x0a1e22, autumn: 0x2a1006 }[k]);
      const bushes = many(110, grassy, 3), bk = { plain: [], flower: [], berry: [] };
      bushes.forEach((b, i) => bk[['plain', 'flower', 'berry'][i % 3]].push(b));
      for (const k in bk) scatter(RW.art.bush(k), 1.7, 1.36, bk[k], 0x07140c);
      scatter(RW.art.tuft(), 1, 0.83, many(260, grassy, 1.5), 0x07140c);
      scatter(RW.art.rock(), 1.9, 1.33, [...many(45, (z) => z === 'bumpy', 4), ...many(16, grassy, 4), ...many(14, (z) => z === 'slow', 5)], 0x0a0c10);
      const fence = [];
      for (let a = 0; a < 6.2832; a += 0.21) { // wooden fence ring around the plaza, open where the paths leave it
        const sx = Math.sin(a), cz = Math.cos(a); if (Math.abs(sx) < 0.2 || Math.abs(cz) < 0.2) continue;
        fence.push([sx * 18, cz * 18, 1, 1]);
      }
      scatter(RW.art.fence(), 2.9, 2.07, fence, 0x1a0e06);
      const crystalMat = new THREE.MeshLambertMaterial({ map: crystalTex(), transparent: true, alphaTest: 0.5, emissive: 0x3a2a7a });
      for (let n = 0, tries = 0; n < 40 && tries++ < 800;) {
        const x = (hash(tries, 31) - 0.5) * 184, z = (hash(tries, 37) - 0.5) * 184;
        if (Math.hypot(x, z) < 22 || RW.getZone(x, z) === 'slow') continue;
        const sc = 0.8 + hash(tries, 41) * 1.2, q = new THREE.PlaneGeometry(1.2 * sc, 2 * sc); q.translate(0, sc, 0);
        const mesh = new THREE.Mesh(q, crystalMat); mesh.rotation.x = -0.3; mesh.position.set(x, RW.heightAt(x, z), z); scene.add(mesh); n++;
      }

      // dusk palette, identical to the town
      this.hemi = new THREE.HemisphereLight(0x6d79a8, 0x3a3a50, 0.95); scene.add(this.hemi);
      this.sun = new THREE.DirectionalLight(0xffb86b, 0.85); this.sun.position.set(-6, 8, 6); scene.add(this.sun);
      scene.fog = new THREE.Fog(0x2a2f4a, 60, 160); scene.background = new THREE.Color(0x1e2238);
    },
    // blend fog / light by the zone the player stands in
    applyEnv(scene, x, z, dt) {
      const w = weights(x, z), n = Math.max(0, 1 - w.slow - w.bumpy);
      const tgt = (a, b, c) => a * n + b * w.slow + c * w.bumpy;
      const k = 1 - Math.exp(-dt * 3);
      const fog = new THREE.Color(0x2a2f4a).multiplyScalar(n).add(new THREE.Color(0x1a2a1c).multiplyScalar(w.slow)).add(new THREE.Color(0x3a3848).multiplyScalar(w.bumpy));
      scene.fog.color.lerp(fog, k); scene.background.copy(scene.fog.color).multiplyScalar(0.75);
      scene.fog.near += (tgt(60, 27, 50) - scene.fog.near) * k; scene.fog.far += (tgt(160, 90, 135) - scene.fog.far) * k;
      this.hemi.intensity += (tgt(0.95, 0.55, 0.8) - this.hemi.intensity) * k;
      this.sun.intensity += (tgt(0.85, 0.35, 0.6) - this.sun.intensity) * k;
    }
  };
})();
