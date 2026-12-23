/* Fishing lodge: a hut on the south shore of the west pond. E (rear side button in UX test) at its door enters a separate room
   built far outside the map (C.FISHERY.ix, iz): a log cabin around an indoor pond with a pier, an old angler and a catch board.
   Inside, the hero changes into a fisherman's outfit (no sword, no combat); fishing (fishing.js) only works on this pond.
   Walk out through the front door to leave. */
(function () {
  const C = RW.C, F = C.FISHERY, IX = F.ix, IZ = F.iz, $ = id => document.getElementById(id);
  const HW = 15, HD = 10;                       // room half width / depth
  const WATER = { x0: -10, x1: 10, z0: -8, z1: 0 }, PIER = { x0: -1.4, x1: 1.4, z0: -5 }; // local coords; the pier runs from the deck into the pond
  const NPC = { x: -7, z: 4 }, DOOR = { x: F.x - 1.1, z: F.z + 2.0 }, YAW = 0.5;
  let busy = false, promptKey = null, waterTex, board, boardCv, npcSp, talkN = 0;

  const artTex = name => { const a = RW.asset(name); if (!a) return null; const t = new THREE.TextureLoader().load(a.u); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t; };
  function billboard(parent, name, h, x, z, opts = {}) {
    const a = RW.asset(name); if (!a) return null;
    const w = h * a.w / a.h, q = new THREE.PlaneGeometry(w, h); q.translate(0, h / 2, 0);
    const m = new THREE.Mesh(q, new THREE.MeshLambertMaterial({ map: artTex(name), transparent: true, alphaTest: 0.5, emissive: opts.emissive || 0 }));
    m.rotation.x = opts.tilt ?? -0.3; m.position.set(x, opts.y || 0, z); if (opts.flip) m.scale.x = -1; parent.add(m); return m;
  }
  const tiled = (name, rx, ry) => { const t = artTex(name); if (t) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); } return t; };

  // local room coords: is (lx, lz) open water (not the pier)?
  const inWater = (lx, lz) => lx > WATER.x0 && lx < WATER.x1 && lz > WATER.z0 && lz < WATER.z1 && !(lx > PIER.x0 && lx < PIER.x1 && lz > PIER.z0);
  const isWater = (x, z) => inWater(x - IX, z - IZ);

  function waterTexture() { // pixel water: two blues with light ripple dashes, scrolled every frame
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64; const g = cv.getContext('2d');
    g.fillStyle = '#2a6cb8'; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 40; i++) { const x = (i * 37) % 64, y = (i * 23) % 64; g.fillStyle = i % 3 ? '#3a86d4' : '#1e5a9e'; g.fillRect(x, y, 6 + (i % 4) * 2, 2); }
    for (let i = 0; i < 10; i++) { g.fillStyle = '#a8dcff'; g.fillRect((i * 29) % 60, (i * 41) % 62, 4, 1); }
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 2); t.magFilter = THREE.NearestFilter; t.encoding = THREE.sRGBEncoding; return t;
  }
  // catch board on the back wall: one slot per fish (silhouette until caught, then the fish with its best size)
  function drawBoard() {
    const g = boardCv.getContext('2d'), W = boardCv.width, H = boardCv.height, FISH = RW.fishing.FISH, rec = RW.fishing.dump().caught;
    g.fillStyle = '#5a3418'; g.fillRect(0, 0, W, H); g.fillStyle = '#7a4a24'; g.fillRect(6, 6, W - 12, H - 12); g.strokeStyle = '#2a1608'; g.lineWidth = 4; g.strokeRect(2, 2, W - 4, H - 4);
    g.fillStyle = '#ffe8b0'; g.font = 'bold 26px sans-serif'; g.textAlign = 'center'; g.fillText(RW.t('fy_board') + '  ' + RW.fishing.kinds() + ' / ' + FISH.length, W / 2, 36);
    FISH.forEach((f, i) => {
      const cx = 64 + i * 112, cy = 104, r = rec[f[0]], a = RW.asset('icon_fish' + f[0].slice(1));
      g.fillStyle = '#4a2a12'; g.fillRect(cx - 50, cy - 46, 100, 112);
      if (a && board.imgs[i] && board.imgs[i].complete) {
        g.save(); if (!r) g.filter = 'brightness(0) opacity(0.45)'; const s = Math.min(90 / a.w, 70 / a.h); g.drawImage(board.imgs[i], cx - a.w * s / 2, cy - 2 - a.h * s / 2, a.w * s, a.h * s); g.restore();
      }
      g.fillStyle = r ? '#fff4d0' : '#b89878'; g.font = '15px sans-serif'; g.fillText(r ? RW.t('fish_' + f[0]) : '???', cx, cy + 48);
      if (r) { g.fillStyle = '#ffd860'; g.font = 'bold 14px sans-serif'; g.fillText(r.best + ' cm', cx, cy + 63); }
    });
    board.tex.needsUpdate = true;
  }

  function build(scene) {
    // ---- the hut on the overworld ----
    const hy = RW.heightAt(F.x, F.z);
    if (RW.house3d.painted(scene, 'house_v_fishing', 10, F.x, F.z + 1.0)) { const d = RW.house3d.decal(scene, { tex: 'floor_v_dirt', x: F.x, z: F.z - 1.2, rx: 7.2, rz: 4.6, tile: 4, shadow: { x: F.x, z: F.z - 1.6, rx: 5.2, rz: 2.9, a: 0.55 } }); if (d) d.renderOrder = -2; }  // painted lodge on a soft dirt patch with a contact shadow (v1.4)
    else if (RW.asset('wall_v_bluewood')) RW.house3d(scene, { yaw: YAW, x: F.x, z: F.z + 0.4, w: 7.6, d: 3.8, h: 3.5, foot: 0.5, roofH: 1.8, over: 0.35, wall: 'wall_v_bluewood', roof: 'roof_v_slate', shutter: 0x5a7a6a, sign: 'fish',
      door: { x: 0, w: 1.3, h: 2.2 }, windows: [{ x: -2.6, y: 2.0, w: 1.0, h: 1.0, side: 'front' }, { x: 2.6, y: 2.0, w: 1.0, h: 1.0, side: 'front' }, { x: 0, y: 1.8, w: 1.0, h: 0.9, side: 'left' }],
      props: [['prop_v_nets', 1.9, -5.6, -1.2], ['prop_v_barrel', 0.95, 4.5, 0.4], ['prop_v_crates', 1.3, 5.3, -0.9]] });
    else if (!billboard(scene, 'house_fishhut', 5.4, F.x, F.z, { y: hy, emissive: 0x100a04 })) { const b = new THREE.Mesh(new THREE.BoxGeometry(5, 3.5, 3), new THREE.MeshLambertMaterial({ color: 0x5a6a7a })); b.position.set(F.x, hy + 1.75, F.z - 1); scene.add(b); }
    RW.colliders.push({ x0: F.x - 4.6, x1: F.x + 4.6, z0: F.z - 5, z1: F.z + 1.2 });

    // ---- the room ----
    const room = new THREE.Group(); room.position.set(IX, 0, IZ); scene.add(room);
    const deck = tiled('floor_deck', HW * 2 / 4, HD * 2 / 4);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, HD * 2), new THREE.MeshLambertMaterial(deck ? { map: deck } : { color: 0x9a6a3a })); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.01; room.add(floor);
    const dark = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshBasicMaterial({ color: 0x0c0806 })); dark.rotation.x = -Math.PI / 2; dark.position.y = -0.05; room.add(dark);
    const ww = WATER.x1 - WATER.x0, wd = WATER.z1 - WATER.z0, wcx = (WATER.x0 + WATER.x1) / 2, wcz = (WATER.z0 + WATER.z1) / 2;
    const rim = new THREE.Mesh(new THREE.PlaneGeometry(ww + 0.7, wd + 0.7), new THREE.MeshLambertMaterial({ color: 0x5a5a66 })); rim.rotation.x = -Math.PI / 2; rim.position.set(wcx, 0.02, wcz); room.add(rim);
    waterTex = waterTexture();
    const water = new THREE.Mesh(new THREE.PlaneGeometry(ww, wd), new THREE.MeshLambertMaterial({ map: waterTex, emissive: 0x0a2040 })); water.rotation.x = -Math.PI / 2; water.position.set(wcx, 0.03, wcz); room.add(water);
    const pd = tiled('floor_deck', 0.7, (WATER.z1 - PIER.z0) / 4);
    const pier = new THREE.Mesh(new THREE.PlaneGeometry(PIER.x1 - PIER.x0, WATER.z1 - PIER.z0 + 0.35), new THREE.MeshLambertMaterial(pd ? { map: pd, emissive: 0x100804 } : { color: 0xa87440 }));
    pier.rotation.x = -Math.PI / 2; pier.position.set(0, 0.05, (PIER.z0 + WATER.z1 + 0.35) / 2); room.add(pier);
    for (const x of [PIER.x0 + 0.1, PIER.x1 - 0.1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.9, 8), new THREE.MeshLambertMaterial({ color: 0x5a3418 })); post.position.set(x, 0.45, PIER.z0 + 0.15); room.add(post); }
    // walls
    const wallMat = len => { const t = tiled('wall_lodge', len / 6, 1); return new THREE.MeshLambertMaterial(t ? { map: t } : { color: 0x7a5030 }); };
    const back = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, 6), wallMat(HW * 2)); back.position.set(0, 3, -HD); room.add(back);
    const left = new THREE.Mesh(new THREE.PlaneGeometry(HD * 2, 6), wallMat(HD * 2)); left.rotation.y = Math.PI / 2; left.position.set(-HW, 3, 0); room.add(left);
    const right = new THREE.Mesh(new THREE.PlaneGeometry(HD * 2, 6), wallMat(HD * 2)); right.rotation.y = -Math.PI / 2; right.position.set(HW, 3, 0); room.add(right);
    for (const [x, z] of [[-8, 3], [8, 3], [0, -6]]) { const l = new THREE.PointLight(0xffd090, 0.9, 26); l.position.set(x, 5, z); room.add(l); }
    // catch board on the back wall
    boardCv = document.createElement('canvas'); boardCv.width = 600; boardCv.height = 190;
    board = { tex: new THREE.CanvasTexture(boardCv), imgs: [] }; board.tex.encoding = THREE.sRGBEncoding;
    RW.fishing.FISH.forEach((f, i) => { const a = RW.asset('icon_fish' + f[0].slice(1)); if (a) { const im = new Image(); im.onload = drawBoard; im.src = a.u; board.imgs[i] = im; } });
    const bm = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 3.3), new THREE.MeshLambertMaterial({ map: board.tex, emissive: 0x201008 })); bm.position.set(0, 3.7, -HD + 0.06); room.add(bm);
    // decor
    for (const [x, z, h, fl] of [[-9.6, -8.3, 2.2, 0], [9.4, -8.2, 2.4, 1], [-10.6, -1.6, 2.0, 1], [10.6, -4, 2.1, 0], [-4.5, -8.6, 1.7, 0], [5, -8.6, 1.8, 1]]) billboard(room, 'prop_reeds', h, x, z, { flip: fl });
    billboard(room, 'prop_fishrack', 2.0, -12.2, 6.5); billboard(room, 'prop_tackle', 1.7, 12, 6.3, { flip: true }); billboard(room, 'prop_tackle', 1.5, -12.6, -6.5);
    RW.colliders.push({ x0: IX - 13.6, x1: IX - 10.8, z0: IZ + 6, z1: IZ + 7 }, { x0: IX + 10.9, x1: IX + 13.1, z0: IZ + 5.7, z1: IZ + 6.9 });
    // door mat at the front edge (walk onto it to leave)
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.1), new THREE.MeshLambertMaterial({ color: 0x8a3a24 })); mat.rotation.x = -Math.PI / 2; mat.position.set(0, 0.03, HD - 0.4); room.add(mat);
    // the old angler
    const na = RW.asset('npc_angler');
    if (na) { npcSp = RW.sprite.make(na.u, 1.95 * C.HERO_SCALE, na.w / na.h, 1, true); npcSp.root.position.set(NPC.x, 0, NPC.z); room.add(npcSp.root); }
    RW.colliders.push({ x0: IX + NPC.x - 0.5, x1: IX + NPC.x + 0.5, z0: IZ + NPC.z - 0.3, z1: IZ + NPC.z + 0.3 });
    // the pond is solid (you fish from the shore or the pier)
    RW.colliders.push({ x0: IX + WATER.x0, x1: IX + PIER.x0, z0: IZ + WATER.z0, z1: IZ + WATER.z1 }, { x0: IX + PIER.x1, x1: IX + WATER.x1, z0: IZ + WATER.z0, z1: IZ + WATER.z1 }, { x0: IX + PIER.x0, x1: IX + PIER.x1, z0: IZ + WATER.z0, z1: IZ + PIER.z0 });
    drawBoard();
  }

  function fade(fn) {
    busy = true; RW.player.frozen = true; $('fade').classList.add('on');
    setTimeout(() => { fn(); RW.player.kx = RW.player.kz = 0; RW.player.camSnap(); RW.player.sync(); $('fade').classList.remove('on'); setTimeout(() => { busy = false; RW.player.frozen = false; }, 250); }, 280);
  }
  function enter() {
    RW.combat.reset();
    fade(() => {
      const p = RW.player; p.inside = true; p.fishery = true; p.outfit = 'angler'; p.bounds = [IX - HW + 0.6, IX + HW - 0.6, IZ - HD + 0.6, IZ + HD - 0.1]; p.camFix = { x: IX, z: IZ };
      p.x = IX; p.z = IZ + HD - 2; p.face = Math.PI; p.inv = 0; drawBoard();
    });
    RW.rec.log('fishery_enter', {}); RW.rpg.prompt(null); promptKey = null;
    if (!RW.fishery.visited) { RW.fishery.visited = true; setTimeout(() => talk(true), 900); }
  }
  function leave(toHome) {
    if (RW.fishing.active) RW.fishing.quit();
    fade(() => { const p = RW.player; p.inside = false; p.fishery = false; p.outfit = null; p.bounds = null; p.camFix = null; if (toHome) { p.x = 0; p.z = 3; } else { p.x = DOOR.x; p.z = DOOR.z + 1.2; } p.inv = 1; });
    RW.rec.log('fishery_leave', {});
  }
  function talk(first) {
    const mode = RW.hw && RW.hw.ux ? RW.hw.mode : 'mouse';
    const key = first ? 'fy_hello' : ['fy_tip_' + mode, 'fy_tip_rare', 'fy_tip_board'][talkN++ % 3];
    RW.quests.say(key, 'angler', 8);
  }
  const nearDoor = () => { const p = RW.player; return !p.inside && !p.dungeon && !p.dead && Math.hypot(p.x - DOOR.x, p.z - DOOR.z) < 2.4; };
  const nearNpc = () => { const p = RW.player; return p.fishery && !p.dead && Math.hypot(p.x - IX - NPC.x, p.z - IZ - NPC.z) < 2.4; };

  function update(dt) {
    const p = RW.player;
    if (waterTex && p.fishery) { waterTex.offset.x = (waterTex.offset.x + dt * 0.02) % 1; waterTex.offset.y = Math.sin(RW.time || performance.now() / 1000) * 0.01; }
    if (npcSp) npcSp.facing = p.x > IX + NPC.x ? 1 : -1;
    // prompts (fishing.js shows its own cast prompt on the shore)
    const want = busy || RW.fishing.active ? null : nearDoor() ? 'p_fishery' : nearNpc() ? 'p_angler' : null;
    if (want !== promptKey) { if (want) RW.rpg.prompt(RW.t(want)); else if (promptKey) RW.rpg.prompt(null); promptKey = want; }
    if (busy || !p.fishery || RW.fishing.active) return;
    const lx = p.x - IX, lz = p.z - IZ;
    if (lz > HD - 0.8 && Math.abs(lx) < 1.8) leave(false);
  }
  function interact() {
    if (busy || RW.fishing.active) return false;
    if (nearDoor()) { enter(); return true; }
    if (nearNpc()) { talk(false); return true; }
    return false;
  }
  RW.fishery = { build, update, interact, isWater, enter, leave, drawBoard: () => board && drawBoard(), visited: false, get busy() { return busy; } };
})();
