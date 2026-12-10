/* 3D village buildings (HD-2D): a box body with a painted facade on the front, tiled side walls with gable ends, and a two-slope roof
   whose ridge runs left-right, so the fixed camera sees the facade and the front roof slope. Used by the cottage, the fishing hut
   and the archery hall. RW.house3d(scene, opts) -> THREE.Group
   opts: x, z = middle of the front wall on the ground; w, d, h = width, depth, wall height; roofH = ridge height above the walls;
         over = roof overhang; facade / side / roof = asset names; chimney = { x, h } (optional, x from the centre). */
(function () {
  const texCache = {};
  function tex(name, rx = 1, ry = 1) {
    const a = RW.asset(name); if (!a) return null;
    const t = new THREE.TextureLoader().load(a.u); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    if (rx !== 1 || ry !== 1) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); }
    return t;
  }
  const mat = (map, col, emissive = 0x140c06, side = THREE.FrontSide) => new THREE.MeshLambertMaterial(map ? { map, emissive, side } : { color: col, emissive, side });
  // a triangle (gable end) in the XY plane: base from -b/2..b/2 at y=0, apex at (0, hgt); UVs in metres / tile size
  // gable end: a pentagon (wall strip of height lift, then the triangle up to the ridge) so it meets the raised roof with no gap
  function gable(b, hgt, lift, tile) {
    const g = new THREE.BufferGeometry(), h = b / 2, top = lift + hgt;
    const P = [[-h, 0], [h, 0], [h, lift], [0, top], [-h, lift]], tri = [0, 1, 2, 0, 2, 4, 4, 2, 3], pos = [], uv = [];
    for (const i of tri) { pos.push(P[i][0], P[i][1], 0); uv.push((P[i][0] + h) / tile, P[i][1] / tile); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals(); return g;
  }
  RW.house3d = function (scene, o) {
    const T = 2.6; // metres per side-wall / roof tile
    const grp = new THREE.Group(), y0 = RW.heightAt(o.x, o.z), over = o.over ?? 0.45, lift = over * o.roofH / (o.d / 2); // roof raised so the eave sits at the wall top and never hides the facade
    const RT = o.h + o.roofH + lift; // ridge height
    grp.position.set(o.x, y0, o.z - o.d / 2); scene.add(grp);
    const sideM = mat(tex(o.side, o.d / T, o.h / T), 0x8a6a4a, 0x0a0604), backM = mat(tex(o.side, o.w / T, o.h / T), 0x8a6a4a, 0x0a0604);
    // body
    const front = new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.h), mat(tex(o.facade), 0xd8c8a8, 0x1a1008)); front.position.set(0, o.h / 2, o.d / 2); grp.add(front);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.h), backM); back.rotation.y = Math.PI; back.position.set(0, o.h / 2, -o.d / 2); grp.add(back);
    const gt = tex(o.side); if (gt) gt.wrapS = gt.wrapT = THREE.RepeatWrapping; const gableM = mat(gt, 0x8a6a4a, 0x0a0604);
    for (const s of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(o.d, o.h), sideM); wall.rotation.y = s * Math.PI / 2; wall.position.set(s * o.w / 2, o.h / 2, 0); grp.add(wall);
      const gm = new THREE.Mesh(gable(o.d, o.roofH, lift, T), gableM);
      gm.rotation.y = s * Math.PI / 2; gm.position.set(s * o.w / 2, o.h, 0); grp.add(gm);
    }
    // a dark stone footing so the walls sit on the ground
    const foot = new THREE.Mesh(new THREE.BoxGeometry(o.w + 0.2, 0.3, o.d + 0.2), new THREE.MeshLambertMaterial({ color: 0x5a5048 })); foot.position.y = 0.12; grp.add(foot);
    // roof: two slopes meeting at the ridge (z = 0), overhanging the walls
    const half = o.d / 2, ang = Math.atan2(o.roofH, half), run = half + over, len = run / Math.cos(ang), rw = o.w + over * 2;
    const roofM = mat(tex(o.roof, rw / T, len / T), 0x9a4a30, 0x140806, THREE.DoubleSide);
    for (const s of [1, -1]) {
      const pg = new THREE.PlaneGeometry(rw, len); pg.translate(0, -len / 2, 0); // top edge on the ridge
      const m = new THREE.Mesh(pg, roofM); m.position.set(0, RT, 0);
      m.rotation.order = 'YXZ'; m.rotation.y = s > 0 ? 0 : Math.PI; m.rotation.x = -(Math.PI / 2 - ang); grp.add(m);
    }
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(rw + 0.1, 0.22, 0.32), new THREE.MeshLambertMaterial({ color: o.ridgeCol || 0x4a2a18 })); ridge.position.set(0, RT + 0.05, 0); grp.add(ridge);
    // dark fascia boards along the eaves and the gable edges
    const trim = new THREE.MeshLambertMaterial({ color: 0x3a2414 });
    for (const s of [-1, 1]) {
      const eave = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.14, 0.14), trim); eave.position.set(0, RT - Math.sin(ang) * len, s * Math.cos(ang) * len); grp.add(eave);
      for (const e of [-1, 1]) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, len), trim); b.position.set(e * rw / 2, RT - Math.sin(ang) * len / 2, s * Math.cos(ang) * len / 2); b.rotation.x = s * ang; grp.add(b);
      }
    }
    if (o.chimney) {
      const c = o.chimney, ch = new THREE.Mesh(new THREE.BoxGeometry(0.8, c.h, 0.8), new THREE.MeshLambertMaterial({ color: 0x8a5a44 })); ch.position.set(c.x, o.h + lift + o.roofH * 0.55 + c.h / 2 - 0.4, -half * 0.35); grp.add(ch);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.18, 1.0), new THREE.MeshLambertMaterial({ color: 0x4a3028 })); cap.position.set(c.x, ch.position.y + c.h / 2 + 0.09, -half * 0.35); grp.add(cap);
    }
    return grp;
  };
})();
