/* Visual effects: spark particles, shatter shards, sword-slash trails. */
RW.fx = (function () {
  const MAX = 400;
  let scene, pts, pos, vel, life, shards = [], trails = [];
  const geo = new THREE.TetrahedronGeometry(0.3);

  function init(s) {
    scene = s; pos = new Float32Array(MAX * 3).fill(-1000); vel = new Float32Array(MAX * 3); life = new Float32Array(MAX);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffc060, size: 0.35, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    pts.frustumCulled = false; scene.add(pts);
  }
  let cursor = 0;
  function sparks(p, dir, n) {
    for (let i = 0; i < n; i++) {
      const k = cursor++ % MAX, a = Math.random() * 6.28, s = 4 + Math.random() * 7;
      pos.set([p.x, p.y, p.z], k * 3);
      vel.set([dir.x * s * 0.6 + Math.cos(a) * s * 0.5, 2 + Math.random() * 5, dir.z * s * 0.6 + Math.sin(a) * s * 0.5], k * 3);
      life[k] = 0.25 + Math.random() * 0.3;
    }
  }
  function shatter(p, color) {
    const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.5, transparent: true, flatShading: true });
    for (let i = 0; i < 20; i++) {
      const m = new THREE.Mesh(geo, mat); m.position.set(p.x + (Math.random() - 0.5), p.y + Math.random() * 2, p.z + (Math.random() - 0.5));
      m.scale.setScalar(0.5 + Math.random() * 1.2);
      scene.add(m);
      shards.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 8, 3 + Math.random() * 6, (Math.random() - 0.5) * 8), r: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8), t: 0, life: 1.0, mat });
    }
  }
  // stage 0/1: horizontal arcs (mirrored), stage 2: vertical overhead arc
  function slash(origin, face, stage) {
    const vertical = stage === 2;
    const g = new THREE.Group(), ring = new THREE.RingGeometry(1.3, 3.1, 24, 1, vertical ? Math.PI * 0.5 : -1.1, vertical ? Math.PI : 2.2);
    const m = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: vertical ? 0xffd27a : 0xdff4ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    if (vertical) m.rotation.y = Math.PI / 2; else { m.rotation.x = -Math.PI / 2; m.rotation.z = -Math.PI / 2; if (stage === 1) m.scale.x = -1; }
    g.add(m); g.position.set(origin.x, origin.y + 1.8, origin.z); g.scale.setScalar(1.2); g.rotation.y = face; scene.add(g);
    // a thin bright edge on the outside of the arc, so the blade path reads as a cut, not a fan
    const edge = new THREE.Mesh(new THREE.RingGeometry(2.85, 3.25, 24, 1, vertical ? Math.PI * 0.5 : -1.1, vertical ? Math.PI : 2.2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    edge.rotation.copy(m.rotation); edge.scale.copy(m.scale); g.add(edge);
    m.geometry.setDrawRange(0, 0); edge.geometry.setDrawRange(0, 0);
    trails.push({ g, m, edge, n: m.geometry.index.count, t: 0, life: 0.26, sweep: vertical ? 0.07 : 0.06 });
  }
  // impact flash where the blade meets the target: a bright four-point star that pops and fades
  let starTex = null;
  function star() {
    if (starTex) return starTex;
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,240,190,.9)'); gr.addColorStop(1, 'rgba(255,180,80,0)');
    g.fillStyle = gr; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 7 : 32; g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } g.fill();
    return starTex = new THREE.CanvasTexture(cv);
  }
  const pops = [];
  function impact(p, big) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: star(), transparent: true, depthTest: false, blending: THREE.AdditiveBlending, rotation: Math.random() * 0.8 }));
    s.position.copy(p); s.renderOrder = 10; scene.add(s); pops.push({ s, t: 0, life: big ? 0.2 : 0.14, size: big ? 3.2 : 2.0 });
  }
  // floating damage number (yellow and larger on the finisher)
  function num(p, v, crit) {
    if (!(v > 0)) return;
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const g = cv.getContext('2d');
    g.font = 'bold ' + (crit ? 52 : 42) + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 7; g.strokeStyle = '#2a1006';
    g.strokeText(v, 64, 34); g.fillStyle = crit ? '#ffd040' : '#ffffff'; g.fillText(v, 64, 34);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthTest: false }));
    s.position.set(p.x + (Math.random() - 0.5) * 0.6, p.y, p.z); s.renderOrder = 11; scene.add(s);
    pops.push({ s, t: 0, life: 0.7, num: true, size: crit ? 1.9 : 1.5, vx: (Math.random() - 0.5) * 1.2 });
  }
  function update(dt) {
    for (let k = 0; k < MAX; k++) {
      if (life[k] <= 0) continue;
      life[k] -= dt; vel[k * 3 + 1] -= 14 * dt;
      pos[k * 3] += vel[k * 3] * dt; pos[k * 3 + 1] += vel[k * 3 + 1] * dt; pos[k * 3 + 2] += vel[k * 3 + 2] * dt;
      if (life[k] <= 0) pos[k * 3 + 1] = -1000;
    }
    pts.geometry.attributes.position.needsUpdate = true;
    for (let i = shards.length - 1; i >= 0; i--) {
      const s = shards[i]; s.t += dt; s.v.y -= 16 * dt;
      s.m.position.addScaledVector(s.v, dt); s.m.rotation.x += s.r.x * dt; s.m.rotation.y += s.r.y * dt;
      s.mat.opacity = Math.max(0, 1 - s.t / s.life);
      if (s.t >= s.life) { scene.remove(s.m); shards.splice(i, 1); if (!shards.some(o => o.mat === s.mat)) s.mat.dispose(); }
    }
    for (let i = trails.length - 1; i >= 0; i--) {
      const t = trails[i]; t.t += dt; const k = t.t / t.life;
      const sw = Math.min(1, t.t / t.sweep), cnt = Math.ceil(t.n / 6 * sw) * 6; // the arc is drawn out along the blade path, then fades
      t.m.geometry.setDrawRange(0, cnt); t.edge.geometry.setDrawRange(0, cnt);
      t.g.scale.setScalar(0.9 + k * 0.18); t.m.material.opacity = 0.85 * (1 - k); t.edge.material.opacity = 1 - k * k;
      if (k >= 1) { scene.remove(t.g); for (const o of [t.m, t.edge]) { o.geometry.dispose(); o.material.dispose(); } trails.splice(i, 1); }
    }
    for (let i = pops.length - 1; i >= 0; i--) {
      const o = pops[i]; o.t += dt; const k = o.t / o.life;
      if (o.num) { const sc = o.size * (k < 0.15 ? 0.6 + k / 0.15 * 0.6 : 1.2 - Math.min(0.2, (k - 0.15))); o.s.scale.set(sc, sc / 2, 1); o.s.position.y += dt * 2.2 * (1 - k); o.s.position.x += o.vx * dt; o.s.material.opacity = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4; }
      else { const sc = o.size * (0.5 + Math.sin(Math.min(1, k) * Math.PI) * 0.7); o.s.scale.set(sc, sc, 1); o.s.material.opacity = 1 - k; }
      if (k >= 1) { scene.remove(o.s); if (o.num) o.s.material.map.dispose(); o.s.material.dispose(); pops.splice(i, 1); }
    }
  }
  function clear() {
    life.fill(0); pos.fill(-1000); pts.geometry.attributes.position.needsUpdate = true;
    for (const s of shards) scene.remove(s.m); shards.length = 0;
    for (const t of trails) scene.remove(t.g); trails.length = 0;
    for (const o of pops) scene.remove(o.s); pops.length = 0;
  }
  return { init, sparks, shatter, slash, impact, num, update, clear };
})();
