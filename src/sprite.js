/* HD-2D style billboard sprites: upright 2D pixel art placed in the 3D world, animated procedurally. */
RW.sprite = (function () {
  const list = [];
  // src: image URL / data URL, or an HTMLCanvasElement. h = height in metres, aspect = width / height.
  // frames > 1: src is a horizontal atlas of equally wide frames; aspect is that of ONE frame
  // smooth: for large painted art (Gemini images) use filtered scaling instead of crisp pixels
  function make(src, h, aspect, frames = 1, smooth = false) {
    const tex = typeof src === 'string' ? new THREE.TextureLoader().load(src) : new THREE.CanvasTexture(src);
    tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.encoding = THREE.sRGBEncoding;
    if (smooth) { tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 4; }
    if (frames > 1) tex.repeat.set(1 / frames, 1);
    const w = h * aspect;
    const mat = new THREE.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: 0.5 });
    const geo = new THREE.PlaneGeometry(w, h); geo.translate(0, h / 2, 0);
    const mesh = new THREE.Mesh(geo, mat); mesh.rotation.x = -0.3;
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(w * 0.4, 16), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.35 }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.04; shadow.scale.y = 0.5;
    const root = new THREE.Group(); root.add(shadow, mesh);
    const sp = { root, mesh, mat, h, facing: 1, state: 'idle', phase: Math.random() * 6, tilt: 0, flash: 0, flashCol: new THREE.Color(1, 1, 1), frame: 0 };
    sp.setFrame = i => { if (frames > 1 && i !== sp.frame) { sp.frame = i; tex.offset.x = i / frames; } };
    list.push(sp); return sp;
  }
  function drop(sp) {
    sp.root.parent && sp.root.parent.remove(sp.root);
    const i = list.indexOf(sp); if (i >= 0) list.splice(i, 1);
  }
  function flash(sp, hex) { sp.flashCol.setHex(hex); sp.flash = 1; }
  function update(t, dt) {
    for (const s of list) {
      const k = Math.sin(t * 2.2 + s.phase);
      if (s.state === 'walk') {
        s.mesh.position.y = Math.abs(Math.sin(t * 11 + s.phase)) * 0.1 + (s.lift || 0);
        s.mesh.rotation.z = Math.sin(t * 11 + s.phase) * 0.06 + s.tilt;
        s.mesh.scale.set(s.facing, 1, 1);
      } else {
        s.mesh.position.y = s.lift || 0; s.mesh.rotation.z = s.tilt;
        s.mesh.scale.set(s.facing * (1 - 0.01 * k), 1 + 0.03 * k, 1);
      }
      if (s.punch > 0) { s.punch = Math.max(0, s.punch - dt * 7); const q = Math.sin(s.punch * Math.PI) * 0.22; s.mesh.scale.x *= 1 + q; s.mesh.scale.y *= 1 - q * 0.8; } // hit squash
      if (s.flash > 0) { s.flash = Math.max(0, s.flash - dt * 4); s.mat.emissive.copy(s.flashCol).multiplyScalar(s.flash); }
    }
  }
  return { make, drop, flash, update };
})();
// art from assets_data.js (built by tools/build_assets.py): { u: data URL, w, h } or null when that image has not been made yet
RW.asset = name => (RW.ASSET_URLS && RW.ASSET_URLS[name]) || null;
// texture for a painted asset (smooth filtering), or null when it has not been made yet
RW.artTex = (name, repeat) => {
  const a = RW.asset(name); if (!a) return null;
  const t = new THREE.TextureLoader().load(a.u); t.encoding = THREE.sRGBEncoding; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
};
// inline icon for HUD / menus: the painted icon_<key> if it exists, else the emoji
RW.iconHtml = (key, emoji) => { const a = RW.asset('icon_' + key); return a ? '<img class="emo" src="' + a.u + '" alt="' + emoji + '">' : emoji; };
