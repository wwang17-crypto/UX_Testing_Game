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
    if (vertical) m.rotation.y = Math.PI / 2; else { m.rotation.x = -Math.PI / 2; m.rotation.z = Math.PI / 2; if (stage === 1) m.scale.x = -1; }
    g.add(m); g.position.set(origin.x, origin.y + 1.2, origin.z); g.rotation.y = face; scene.add(g);
    trails.push({ g, m, t: 0, life: 0.22 });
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
      t.g.scale.setScalar(0.85 + k * 0.3); t.m.material.opacity = 0.9 * (1 - k);
      if (k >= 1) { scene.remove(t.g); t.m.geometry.dispose(); t.m.material.dispose(); trails.splice(i, 1); }
    }
  }
  function clear() {
    life.fill(0); pos.fill(-1000); pts.geometry.attributes.position.needsUpdate = true;
    for (const s of shards) scene.remove(s.m); shards.length = 0;
    for (const t of trails) scene.remove(t.g); trails.length = 0;
  }
  return { init, sparks, shatter, slash, update, clear };
})();
