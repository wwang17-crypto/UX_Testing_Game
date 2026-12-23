/* 3D village buildings in the cozy-medieval diorama style (v1.2): stone footing, plank or plaster walls with timber framing,
   real 3D windows (frames, mullions, open shutters, glass that glows at night), a door with a little awning, a thick roof built from
   overlapping rows of tiles, a stone chimney with smoke, and painted props (barrels, crates, lantern post...) around the house.
   The ridge runs left-right so the fixed camera sees the front wall and the front roof slope.
   RW.house3d(scene, opts) -> THREE.Group;  RW.house3d.update(dt, night) animates smoke and the night glow (called from daynight.js).
   opts: x, z     middle of the front wall on the ground
         w, d, h  width, depth, wall height above the footing;  foot = footing height;  roofH = ridge height above the eaves;  over = overhang
         wall, roof, gableWall  texture asset names;  timber = true for half-timbering;  shutter = shutter colour
         door = { x, w, h };  windows = [{ x, y, w, h, side: 'front' | 'left' | 'right', planter }]
         chimney = { x, h };  sign = 'fish' | 'target';  props = [[asset, height, x, z, flip]] (relative to the front-wall middle) */
(function () {
  const T = 2.4, glass = [], smoke = [], painted = [];
  let smokeTex = null;
  function tex(name, rx, ry) {
    const a = RW.asset(name); if (!a) return null;
    const t = new THREE.TextureLoader().load(a.u); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    if (rx) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); }
    return t;
  }
  const lam = (map, col, em = 0x120a04, side) => new THREE.MeshLambertMaterial(Object.assign(map ? { map } : { color: col }, { emissive: em }, side ? { side } : {}));
  const WOOD = () => new THREE.MeshLambertMaterial({ color: 0x4a2c16, emissive: 0x0a0402 });
  function box(parent, w, h, d, m, x, y, z) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); parent.add(b); return b; }
  // box whose texture repeats by size (metres / T) on its big faces
  function tbox(parent, name, col, w, h, d, x, y, z, em) { return box(parent, w, h, d, lam(tex(name, Math.max(w, d) / T, h / T), col, em), x, y, z); }
  function gable(b, hgt, lift) { // pentagon: a strip of height lift, then the triangle to the ridge
    const g = new THREE.BufferGeometry(), h = b / 2, P = [[-h, 0], [h, 0], [h, lift], [0, lift + hgt], [-h, lift]], pos = [], uv = [];
    for (const i of [0, 1, 2, 0, 2, 4, 4, 2, 3]) { pos.push(P[i][0], P[i][1], 0); uv.push((P[i][0] + h) / T, P[i][1] / T); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
  }
  function sprite(parent, name, h, x, y, z, flip) {
    const a = RW.asset(name); if (!a) return null;
    const w = h * a.w / a.h, q = new THREE.PlaneGeometry(w, h); q.translate(0, h / 2, 0);
    const m = new THREE.Mesh(q, new THREE.MeshLambertMaterial({ map: tex(name), transparent: true, alphaTest: 0.5, emissive: 0x140c06 }));
    m.rotation.x = -0.3; m.position.set(x, y, z); if (flip) m.scale.x = -1; parent.add(m); return m;
  }
  function signTex(kind) { // round painted sign: a fish or an archery target
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
    g.fillStyle = '#6a4020'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill(); g.fillStyle = '#a8703c'; g.beginPath(); g.arc(64, 64, 54, 0, 7); g.fill();
    if (kind === 'target') ['#f4eee0', '#2f7fd8', '#d83030', '#f8d030'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(64, 64, 46 - i * 11, 0, 7); g.fill(); });
    else { g.fillStyle = '#e8d8b0'; g.beginPath(); g.ellipse(58, 64, 32, 16, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(86, 64); g.lineTo(108, 46); g.lineTo(108, 82); g.fill(); g.fillStyle = '#3a2410'; g.beginPath(); g.arc(40, 60, 4, 0, 7); g.fill(); }
    const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; return t;
  }

  function window3d(g, o, W, sideSign) {
    const grp = new THREE.Group(), wood = WOOD();
    // placed on the front wall (z = d/2) or a side wall (x = +-w/2), facing outwards
    if (W.side === 'front') grp.position.set(W.x, o.foot + W.y, o.d / 2);
    else { grp.position.set(sideSign * o.w / 2, o.foot + W.y, W.x); grp.rotation.y = sideSign * Math.PI / 2; }
    g.add(grp);
    const gm = new THREE.MeshLambertMaterial({ color: 0x2a3848, emissive: 0xff8020, emissiveIntensity: 0.15 }); glass.push(gm);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(W.w, W.h), gm); pane.position.z = 0.02; grp.add(pane);
    const f = 0.12; box(grp, W.w + f * 2, f, 0.16, wood, 0, W.h / 2 + f / 2, 0.06); box(grp, W.w + f * 2.6, f * 1.2, 0.3, wood, 0, -W.h / 2 - f / 2, 0.12);
    box(grp, f, W.h, 0.16, wood, -W.w / 2 - f / 2, 0, 0.06); box(grp, f, W.h, 0.16, wood, W.w / 2 + f / 2, 0, 0.06);
    box(grp, 0.06, W.h, 0.06, wood, 0, 0, 0.05); box(grp, W.w, 0.06, 0.06, wood, 0, 0, 0.05); // mullions
    if (o.shutter) for (const s of [-1, 1]) { // open shutters, hinged at the frame and swung out a little
      const sh = new THREE.Mesh(new THREE.BoxGeometry(W.w / 2, W.h + 0.1, 0.05), new THREE.MeshLambertMaterial({ color: o.shutter, emissive: 0x0a0806 }));
      const piv = new THREE.Group(); piv.position.set(s * (W.w / 2 + f), 0, 0.1); piv.rotation.y = s * 0.35; sh.position.x = s * W.w / 4; piv.add(sh); grp.add(piv);
      for (const yy of [-0.25, 0.25]) box(sh, W.w / 2 - 0.06, 0.04, 0.02, new THREE.MeshLambertMaterial({ color: 0x000000, transparent: true, opacity: 0.25 }), 0, yy * W.h, 0.035);
    }
    if (W.planter && RW.asset('prop_v_planter')) { const a = RW.asset('prop_v_planter'), pw = W.w + 0.5, ph = pw * a.h / a.w, m = sprite(grp, 'prop_v_planter', ph, 0, -W.h / 2 - f - ph * 0.55, 0.3); if (m) m.rotation.x = 0; }
  }

  RW.house3d = function (scene, o) {
    o = Object.assign({ foot: 0.6, over: 0.5, gableWall: o.wall }, o);
    const grp = new THREE.Group(), y0 = RW.heightAt(o.x, o.z), half = o.d / 2, H = o.foot + o.h;
    grp.position.set(o.x, y0, o.z - half); grp.rotation.y = o.yaw || 0; scene.add(grp);  // yaw turns the house about its centre so a side wall shows, like an isometric diorama
    // footing and walls
    tbox(grp, 'wall_v_stone', 0x707070, o.w + 0.3, o.foot, o.d + 0.3, 0, o.foot / 2, 0, 0x100c0a);
    const wallM = (len) => lam(tex(o.wall, len / T, o.h / T), 0xc8b090);
    const fw = new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.h), wallM(o.w)); fw.position.set(0, o.foot + o.h / 2, half); grp.add(fw);
    const bw = new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.h), wallM(o.w)); bw.rotation.y = Math.PI; bw.position.set(0, o.foot + o.h / 2, -half); grp.add(bw);
    const over = o.over, lift = over * o.roofH / half, RT = H + o.roofH + lift;
    const gm = lam(tex(o.gableWall, 1, 1), 0xc8b090);
    for (const s of [-1, 1]) {
      const sw = new THREE.Mesh(new THREE.PlaneGeometry(o.d, o.h), wallM(o.d)); sw.rotation.y = s * Math.PI / 2; sw.position.set(s * o.w / 2, o.foot + o.h / 2, 0); grp.add(sw);
      const gb = new THREE.Mesh(gable(o.d, o.roofH, lift), gm); gb.rotation.y = s * Math.PI / 2; gb.position.set(s * o.w / 2, H, 0); grp.add(gb);
    }
    // timber: corner posts and a top beam always; half-timbering (mid beam, braces) when o.timber
    const wood = WOOD(), tw = 0.24;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(grp, tw, o.h + 0.1, tw, wood, sx * o.w / 2, o.foot + o.h / 2, sz * half);
    box(grp, o.w + tw, tw, tw, wood, 0, H - tw / 2, half + 0.02); box(grp, tw, tw, o.d, wood, -o.w / 2 - 0.02, H - tw / 2, 0); box(grp, tw, tw, o.d, wood, o.w / 2 + 0.02, H - tw / 2, 0);
    // a front beam from x0 to x1, broken where the door is
    const beam = (y, hh, dz) => { const D = o.door, segs = D && y < o.foot + D.h + 0.3 ? [[-o.w / 2, D.x - D.w / 2 - 0.18], [D.x + D.w / 2 + 0.18, o.w / 2]] : [[-o.w / 2, o.w / 2]]; for (const [a, b] of segs) if (b > a) box(grp, b - a, hh, 0.12, wood, (a + b) / 2, y, half + dz); };
    beam(o.foot + 0.1, tw * 0.8, 0.04);
    if (o.timber) {
      const my = o.foot + o.h * 0.48; beam(my, tw * 0.8, 0.04);
      for (const s of [-1, 1]) { box(grp, 0.12, tw * 0.8, o.d, wood, s * (o.w / 2 + 0.04), my, 0); }
      for (const bx of o.braces || [-o.w * 0.36, o.w * 0.36]) for (const s of [-1, 1]) { const len = Math.hypot(0.9, o.h * 0.44), b = box(grp, 0.14, len, 0.1, wood, bx + s * 0.45, o.foot + o.h * 0.74, half + 0.05); b.rotation.z = s * Math.atan2(0.9, o.h * 0.44); }
      for (const bx of [-o.w / 4, o.w / 4]) box(grp, 0.14, o.h * 0.48, 0.1, wood, bx, o.foot + o.h * 0.24, half + 0.05);
    }
    // door: planks in a frame, a step, and a small tiled awning on brackets
    if (o.door) {
      const D = o.door, dm = lam(tex('wall_v_door'), 0x5a3a1c, 0x140a04);
      const door = new THREE.Mesh(new THREE.PlaneGeometry(D.w, D.h), dm); door.position.set(D.x, o.foot + D.h / 2, half + 0.03); grp.add(door);
      box(grp, D.w + 0.36, 0.18, 0.2, wood, D.x, o.foot + D.h + 0.09, half + 0.08); for (const s of [-1, 1]) box(grp, 0.18, D.h, 0.2, wood, D.x + s * (D.w / 2 + 0.09), o.foot + D.h / 2, half + 0.08);
      tbox(grp, 'wall_v_stone', 0x808080, D.w + 0.8, 0.22, 0.8, D.x, o.foot - 0.11, half + 0.4, 0x100c0a);
      const aw = new THREE.Mesh(new THREE.BoxGeometry(D.w + 0.9, 0.1, 0.9), lam(tex(o.roof, (D.w + 0.9) / T, 0.9 / T), 0x9a4a30)); aw.position.set(D.x, o.foot + D.h + 0.55, half + 0.42); aw.rotation.x = 0.45; grp.add(aw);
      for (const s of [-1, 1]) { const br = box(grp, 0.1, 0.1, 0.75, wood, D.x + s * (D.w / 2 + 0.3), o.foot + D.h + 0.32, half + 0.32); br.rotation.x = -0.6; }
    }
    for (const W of o.windows || []) window3d(grp, o, W, W.side === 'left' ? -1 : 1);
    // roof: an underlay per slope, then rows of tile slabs, each tipped a little more than the slope so its lower edge stands proud
    const ang = Math.atan2(o.roofH, half), run = half + over, len = run / Math.cos(ang), rw = o.w + over * 2 + 0.2, rows = Math.max(4, Math.round(len / 0.62)), rl = len / rows;
    const under = new THREE.MeshLambertMaterial({ color: 0x3a2418, side: THREE.DoubleSide });
    for (const s of [1, -1]) {
      const slope = new THREE.Group(); slope.position.set(0, RT, 0); slope.rotation.order = 'YXZ'; slope.rotation.y = s > 0 ? 0 : Math.PI; slope.rotation.x = -(Math.PI / 2 - ang); grp.add(slope);
      const pg = new THREE.PlaneGeometry(rw, len); pg.translate(0, -len / 2, 0); slope.add(new THREE.Mesh(pg, under));
      for (let i = 0; i < rows; i++) {
        const RTL = T * 1.5, t = tex(o.roof, rw / RTL, rl * 1.35 / RTL); // chunkier tiles on the roof if (t) t.offset.set((i % 2) * 0.13, 0);
        const slab = new THREE.Mesh(new THREE.BoxGeometry(rw, rl * 1.35, 0.11), lam(t, 0xa84a2c, 0x140806));
        const piv = new THREE.Group(); piv.position.set(0, -i * rl, 0.06); piv.rotation.x = -0.07; slab.position.set(0, -rl * 0.67, 0); piv.add(slab); slope.add(piv);
      }
      for (const e of [-1, 1]) { const bb = new THREE.Mesh(new THREE.BoxGeometry(0.18, len + 0.1, 0.34), wood); bb.position.set(e * rw / 2, -len / 2, 0.1); slope.add(bb); } // thick barge boards
      const fas = new THREE.Mesh(new THREE.BoxGeometry(rw + 0.2, 0.2, 0.3), wood); fas.position.set(0, -len - 0.02, 0.05); slope.add(fas); // eave fascia: shows the roof's thickness
    }
    const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, rw + 0.1, 8), lam(tex(o.roof, 2, 0.3), 0x8a3a24, 0x140806)); ridge.rotation.z = Math.PI / 2; ridge.position.set(0, RT + 0.08, 0); grp.add(ridge);
    if (o.chimney) {
      const c = o.chimney, cz = -half * 0.45, base = H + lift + o.roofH * 0.45, ch = c.h + o.roofH * 0.5;
      tbox(grp, 'wall_v_stone', 0x707070, 0.95, ch, 0.95, c.x, base - o.roofH * 0.5 + ch / 2, cz, 0x100c0a);
      const top = base + c.h; box(grp, 1.15, 0.2, 1.15, new THREE.MeshLambertMaterial({ color: 0x4a4440 }), c.x, top + 0.1, cz);
      smokeTex = smokeTex || (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(90,90,90,0.9)'); gr.addColorStop(1, 'rgba(90,90,90,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv); })();
      for (let i = 0; i < 7; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false })); scene.add(sp); smoke.push({ sp, x: o.x + c.x, y: y0 + top + 0.2, z: o.z - half + cz, t: i / 7 }); }
    }
    if (o.sign) {
      const sx = o.door ? o.door.x : 0, sg = new THREE.Mesh(new THREE.CircleGeometry(0.55, 28), new THREE.MeshLambertMaterial({ map: signTex(o.sign), emissive: 0x181008 }));
      sg.position.set(sx + (o.door ? o.door.w / 2 + 0.75 : 0), o.foot + (o.door ? o.door.h : 2) - 0.2, half + 0.75); sg.rotation.x = -0.25; grp.add(sg);
      box(grp, 0.08, 0.08, 0.75, wood, sg.position.x, sg.position.y + 0.62, half + 0.38); box(grp, 0.04, 0.55, 0.04, wood, sg.position.x, sg.position.y + 0.33, half + 0.75);
    }
    for (const [name, ph, px, pz, flip] of o.props || []) { const m = sprite(grp, name, ph, px, 0, half + pz, flip); if (m && o.yaw) { m.rotation.order = 'YXZ'; m.rotation.y = -o.yaw; } }  // props keep facing the camera
    return grp;
  };
  // v1.3: a whole building painted in the reference style (house_v_*), stood up as one big billboard leaning back like the other sprites.
  // w = width in world units; the bottom edge (the front corner of its little ground patch) sits at (x, z). Returns the mesh or null.
  RW.house3d.painted = function (scene, name, w, x, z) {
    const a = RW.asset(name); if (!a) return null;
    const h = w * a.h / a.w, g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2, 0);
    const glowName = name.replace('house_v_', 'house_glow_'), mat = new THREE.MeshLambertMaterial({ map: tex(name), transparent: true, alphaTest: 0.5, emissive: 0x140c06 });
    if (RW.asset(glowName)) { mat.emissive.set(0xffffff); mat.emissiveMap = tex(glowName); mat.emissiveIntensity = 0; painted.push(mat); }  // windows light up at night
    const m = new THREE.Mesh(g, mat);
    m.rotation.x = -0.3; m.position.set(x, RW.heightAt(x, z) - 0.05, z); scene.add(m); return m;
  };
  // v1.4 ground decal: a painted tileable texture (floor_v_*) laid on the terrain with a soft, ragged edge, optionally with a dark contact
  // shadow ellipse (where a building stands). o = { tex, x, z, rx, rz, tile (metres per texture repeat), shadow: { x, z, rx, rz, a }, edge (0..1 feather) }
  RW.house3d.decal = function (scene, o) {
    const a = RW.asset(o.tex); if (!a) return null;
    const PX = 48, W = Math.round(o.rx * 2 * PX), H = Math.round(o.rz * 2 * PX), c = document.createElement('canvas'); c.width = W; c.height = H;
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    const img = new Image(); img.onload = () => {
      const g = c.getContext('2d'), ts = (o.tile || 3) * PX;
      for (let y = 0; y < H; y += ts) for (let x = 0; x < W; x += ts) g.drawImage(img, x, y, ts, ts);
      // ragged soft edge: alpha falls off over the outer part of the ellipse, wobbling with angle
      const id = g.getImageData(0, 0, W, H), d = id.data, ed = o.edge || 0.35, seed = (o.x * 13.1 + o.z * 7.7) % 6.28;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const u = (x + 0.5) / W * 2 - 1, v = (y + 0.5) / H * 2 - 1, r = Math.hypot(u, v), ang = Math.atan2(v, u);
        const wob = 1 - 0.07 * (Math.sin(ang * 5 + seed) + Math.sin(ang * 11 + seed * 2) * 0.6) - 0.03 * Math.sin(x * 0.9 + y * 1.3);
        const k = Math.max(0, Math.min(1, (wob - r) / ed)); d[(y * W + x) * 4 + 3] = 255 * k * k * (3 - 2 * k);
      }
      g.putImageData(id, 0, 0);
      if (o.shadow) { const S = o.shadow, sx = (S.x - o.x + o.rx) * PX, sz = (S.z - o.z + o.rz) * PX;
        g.save(); g.translate(sx, sz); g.scale(1, S.rz / S.rx); g.globalCompositeOperation = 'source-atop';
        const gr = g.createRadialGradient(0, 0, 0, 0, 0, S.rx * PX); gr.addColorStop(0, `rgba(20,12,6,${S.a || 0.6})`); gr.addColorStop(0.7, `rgba(20,12,6,${(S.a || 0.6) * 0.75})`); gr.addColorStop(1, 'rgba(20,12,6,0)');
        g.fillStyle = gr; g.fillRect(-S.rx * PX, -S.rx * PX, S.rx * 2 * PX, S.rx * 2 * PX); g.restore(); }
      t.needsUpdate = true;
    };
    img.src = a.u;
    const geo = new THREE.PlaneGeometry(o.rx * 2, o.rz * 2, Math.ceil(o.rx), Math.ceil(o.rz)); geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position; for (let i = 0; i < pos.count; i++) pos.setY(i, RW.heightAt(o.x + pos.getX(i), o.z + pos.getZ(i)) + 0.03);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.position.set(o.x, 0, o.z); m.renderOrder = -1; scene.add(m); return m;
  };
  // smoke drifts up and fades; window glass glows warmer as night falls
  RW.house3d.update = function (dt, night) {
    for (const s of smoke) {
      s.t = (s.t + dt * 0.22) % 1; const k = s.t;
      s.sp.position.set(s.x + Math.sin(k * 5 + s.y) * 0.3 + k * 0.8, s.y + k * 3.2, s.z); s.sp.scale.setScalar(0.6 + k * 1.8); s.sp.material.opacity = (1 - k) * 0.55 * Math.min(1, k * 6);
    }
    const gi = 0.15 + (night || 0) * 1.4; for (const g of glass) g.emissiveIntensity = gi;
    for (const m of painted) m.emissiveIntensity = (night || 0) * 2.2;  // painted buildings: only the window pixels of the glow map light up
  };
})();
