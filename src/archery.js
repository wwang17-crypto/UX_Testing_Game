/* Archery range: a hall just right of the spawn plaza (C.ARCHERY). E (rear side button in UX test) at its door enters a separate room
   built far outside the map (C.ARCHERY.ix, iz): a fenced shooting line on the left, three straw targets down the range on the right
   (near / mid / far, worth x1 / x1.5 / x2) and an archery master. Inside the hero holds a bow instead of the sword (no combat).
   Aim with the mouse cursor (the white ring on a target shows where the arrow may land: it sways, and its size is the spread).
   How you shoot depends on the input mode (RW.hw):
     mouse (UX test off): left click shoots.
     UX test · immersion: front side button shoots; when the arrow strikes a target the mouse vibrates (stronger nearer the bullseye).
     UX test · click:     no haptics. Press and hold the main buttons (ADC) to aim: the view zooms in (scope, up to ZOOM x, finer mouse),
                          the sway calms and the ring tightens (fully steady after AIM_FULL s); the front side button looses the arrow.
                          Releasing the buttons zooms back out. Shooting without aiming is wild.
   A round is ROUND arrows; its score pays gold and XP, the best round is saved.
   Logs archery_enter / archery_leave, arrow_shot {mode, aimed, aimMs, target, dist}, arrow_hit {mode, target, ring, pts, err}, arrow_round. */
(function () {
  const C = RW.C, A = C.ARCHERY, IX = A.ix, IZ = A.iz, $ = id => document.getElementById(id);
  const HW = 18, HD = 10, LINE = -8;            // room half width / depth; the rail of the shooting line (local x)
  const ROUND = 10, AIM_FULL = 1.0, SPEED = 42;  // arrows per round, seconds of ADC hold for a fully steady aim, arrow speed m/s
  // click mode scope: while the main buttons are held the view zooms in (up to ZOOM x) around the spot the cursor was on when aiming began.
  // That spot stays put on screen, and mouse movement is ZOOM x finer, so it is easier to put the ring on the gold.
  const ZOOM = 2.5, ZOOM_IN = 5, ZOOM_OUT = 9;   // max magnification, ease rates (1/s) in / out
  let zk = 1, anchor = null;
  // sway amplitude and random spread in radians: normal shot, click mode unaimed, click mode fully aimed
  const SWAY = { base: 0.016, wild: 0.032, steady: 0.002 }, SPREAD = { base: 0.010, wild: 0.026, steady: 0.003 };
  const RINGS = [10, 8, 6, 4, 2];                // points per ring, bullseye first (5 equal-width rings)
  const TARGETS = [{ id: 't1', x: -1, z: 1.5, r: 1.0, mul: 1 }, { id: 't2', x: 5, z: -5, r: 0.95, mul: 1.5 }, { id: 't3', x: 10.5, z: 3, r: 0.85, mul: 2 }];
  const NPC = { x: -15, z: -6 }, DOOR = { x: A.x + 0.4, z: A.z + 2.0 }, YAW = -0.5, MAT = { x: -13 };
  const st = { best: 0, rounds: 0 };
  let scene, room, busy = false, promptKey = null, npcSp, talkN = 0, reticle, round = null, aimT = 0, flying = [], stuck = [], last = { ok: false };
  const mode = () => RW.hw && RW.hw.ux ? RW.hw.mode : 'mouse';
  const adcHeld = () => !!(RW.hw && RW.hw.adcHeld && RW.hw.adcHeld());
  const plane = new THREE.Plane(), v3 = new THREE.Vector3(), ray = new THREE.Raycaster();

  const artTex = name => { const a = RW.asset(name); if (!a) return null; const t = new THREE.TextureLoader().load(a.u); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t; };
  const tiled = (name, rx, ry) => { const t = artTex(name); if (t) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); } return t; };
  function billboard(parent, name, h, x, z, opts = {}) {
    const a = RW.asset(name); if (!a) return null;
    const w = h * a.w / a.h, q = new THREE.PlaneGeometry(w, h); q.translate(0, h / 2, 0);
    const m = new THREE.Mesh(q, new THREE.MeshLambertMaterial({ map: artTex(name), transparent: true, alphaTest: 0.5, emissive: opts.emissive || 0 }));
    m.rotation.x = opts.tilt ?? -0.3; m.position.set(x, opts.y || 0, z); if (opts.flip) m.scale.x = -1; parent.add(m); return m;
  }
  function targetFace(r) { // straw butt with five coloured rings, drawn on a canvas
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'), c = 128, R = 120;
    g.fillStyle = '#c8a040'; g.beginPath(); g.arc(c, c, R + 6, 0, Math.PI * 2); g.fill();
    ['#f4f0e4', '#2a2a2a', '#2f7fd8', '#d83030', '#f8d030'].forEach((col, i) => { g.fillStyle = col; g.beginPath(); g.arc(c, c, R * (5 - i) / 5, 0, Math.PI * 2); g.fill(); g.strokeStyle = i === 1 ? '#888' : '#222'; g.lineWidth = 2; g.stroke(); });
    g.strokeStyle = '#222'; g.lineWidth = 1; g.beginPath(); g.moveTo(c - 6, c); g.lineTo(c + 6, c); g.moveTo(c, c - 6); g.lineTo(c, c + 6); g.stroke();
    const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    return new THREE.Mesh(new THREE.CircleGeometry(r * (R + 6) / R, 48), new THREE.MeshLambertMaterial({ map: t, emissive: 0x181008 }));
  }

  function build(s) {
    scene = s;
    // ---- the hall on the overworld ----
    const hy = RW.heightAt(A.x, A.z);
    if (RW.house3d.painted(scene, 'house_v_archery', 10, A.x, A.z + 1.0)) { const d = RW.house3d.decal(scene, { tex: 'floor_v_dirt', x: A.x, z: A.z - 1.2, rx: 7.2, rz: 4.6, tile: 4, shadow: { x: A.x, z: A.z - 1.6, rx: 5.2, rz: 2.9, a: 0.55 } }); if (d) d.renderOrder = -2; }  // painted hall on a soft dirt patch with a contact shadow (v1.4)
    else if (RW.asset('wall_v_redwood')) RW.house3d(scene, { yaw: YAW, x: A.x, z: A.z + 0.4, w: 7.6, d: 3.8, h: 3.5, foot: 0.5, roofH: 1.8, over: 0.35, wall: 'wall_v_redwood', roof: 'roof_v_shingle', shutter: 0x6a4a28, sign: 'target',
      door: { x: 0, w: 1.3, h: 2.2 }, windows: [{ x: -2.6, y: 2.0, w: 1.0, h: 1.0, side: 'front' }, { x: 2.6, y: 2.0, w: 1.0, h: 1.0, side: 'front' }, { x: 0, y: 1.8, w: 1.0, h: 0.9, side: 'right' }],
      props: [['prop_v_target', 2.0, 5.4, -0.8], ['prop_v_barrel', 0.95, -4.5, 0.4], ['prop_v_sacks', 1.1, -5.3, -0.9, true]] });
    else if (!billboard(scene, 'house_archery', 5.4, A.x, A.z, { y: hy, emissive: 0x100a04 })) { const b = new THREE.Mesh(new THREE.BoxGeometry(5, 3.5, 3), new THREE.MeshLambertMaterial({ color: 0x8a4a2a })); b.position.set(A.x, hy + 1.75, A.z - 1); scene.add(b); }
    RW.colliders.push({ x0: A.x - 4.6, x1: A.x + 4.6, z0: A.z - 5, z1: A.z + 1.2 });

    // ---- the room ----
    room = new THREE.Group(); room.position.set(IX, 0, IZ); scene.add(room);
    const grass = tiled('floor_range', HW * 2 / 6, HD * 2 / 6);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, HD * 2), new THREE.MeshLambertMaterial(grass ? { map: grass } : { color: 0x6a9a3a })); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.01; room.add(floor);
    const dark = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshBasicMaterial({ color: 0x0c0806 })); dark.rotation.x = -Math.PI / 2; dark.position.y = -0.05; room.add(dark);
    const deck = tiled('floor_deck', 2, HD * 2 / 4); // wooden shooting platform
    const plat = new THREE.Mesh(new THREE.PlaneGeometry(HW + LINE, HD * 2), new THREE.MeshLambertMaterial(deck ? { map: deck } : { color: 0x9a6a3a })); plat.rotation.x = -Math.PI / 2; plat.position.set((-HW + LINE) / 2, 0.02, 0); room.add(plat);
    // shooting rail
    const wood = new THREE.MeshLambertMaterial({ color: 0x6a4020 });
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, HD * 2 - 0.4), wood); rail.position.set(LINE, 0.9, 0); room.add(rail);
    for (let z = -HD + 0.6; z <= HD - 0.5; z += 2.4) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.95, 0.18), wood); post.position.set(LINE, 0.47, z); room.add(post); }
    RW.colliders.push({ x0: IX + LINE - 0.3, x1: IX + HW, z0: IZ - HD, z1: IZ + HD });
    // palisade walls
    const wallMat = len => { const t = tiled('wall_range', len / 6, 0.5); if (t) t.offset.y = 0.5; return new THREE.MeshLambertMaterial(t ? { map: t } : { color: 0x8a5a2a }); };
    const back = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, 5), wallMat(HW * 2)); back.position.set(0, 2.5, -HD); room.add(back);
    const left = new THREE.Mesh(new THREE.PlaneGeometry(HD * 2, 5), wallMat(HD * 2)); left.rotation.y = Math.PI / 2; left.position.set(-HW, 2.5, 0); room.add(left);
    const right = new THREE.Mesh(new THREE.PlaneGeometry(HD * 2, 5), wallMat(HD * 2)); right.rotation.y = -Math.PI / 2; right.position.set(HW, 2.5, 0); room.add(right);
    const sun = new THREE.DirectionalLight(0xfff0d0, 0.5); sun.position.set(-10, 20, 10); room.add(sun); sun.target = floor;
    for (const [x, z] of [[-12, 2], [0, -2], [12, 0]]) { const l = new THREE.PointLight(0xfff0c0, 0.7, 30); l.position.set(x, 6, z); room.add(l); }
    // targets: a straw face on a wooden easel, hay bales behind
    for (const T of TARGETS) {
      const g = new THREE.Group(); g.position.set(T.x, 0, T.z); room.add(g);
      const face = targetFace(T.r); face.position.set(0, 1.7, 0); face.rotation.x = -0.3; g.add(face); T.face = face;
      for (const sx of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.2, 0.12), wood); leg.position.set(sx * T.r * 0.55, 1.0, -0.45); leg.rotation.z = sx * 0.12; leg.rotation.x = -0.25; g.add(leg); }
      billboard(room, 'prop_haybale', 1.2, T.x + 1.6, T.z - 1.4); billboard(room, 'prop_haybale', 1.0, T.x - 1.8, T.z - 1.6, { flip: true });
      RW.colliders.push({ x0: IX + T.x - 1, x1: IX + T.x + 1, z0: IZ + T.z - 0.6, z1: IZ + T.z + 0.3 });
    }
    billboard(room, 'prop_bowrack', 2.1, -15.4, 7.2); billboard(room, 'prop_haybale', 1.1, -16.5, 3.5);
    RW.colliders.push({ x0: IX - 16.8, x1: IX - 14, z0: IZ + 6.8, z1: IZ + 7.6 }, { x0: IX - 17.2, x1: IX - 15.8, z0: IZ + 3.1, z1: IZ + 3.8 });
    // door mat at the front edge of the platform (walk onto it to leave)
    const mat = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.1), new THREE.MeshLambertMaterial({ color: 0x8a3a24 })); mat.rotation.x = -Math.PI / 2; mat.position.set(MAT.x, 0.03, HD - 0.4); room.add(mat);
    // the archery master
    const na = RW.asset('npc_archer');
    if (na) { npcSp = RW.sprite.make(na.u, 1.95 * C.HERO_SCALE, na.w / na.h, 1, true); npcSp.root.position.set(NPC.x, 0, NPC.z); room.add(npcSp.root); }
    RW.colliders.push({ x0: IX + NPC.x - 0.5, x1: IX + NPC.x + 0.5, z0: IZ + NPC.z - 0.3, z1: IZ + NPC.z + 0.3 });
    // aiming reticle (lives in the target's plane, scaled to the current spread)
    reticle = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthTest: false, side: THREE.DoubleSide }));
    reticle.renderOrder = 10; reticle.visible = false; scene.add(reticle);
  }

  // ---- aiming ----
  // how steady the aim is right now: 0 = wild, 1 = fully steady (click mode only; other modes use the base values)
  const steadiness = () => aimT / AIM_FULL >= 1 ? 1 : aimT / AIM_FULL;
  function spreadNow() {
    if (mode() !== 'click') return { sway: SWAY.base, spread: SPREAD.base };
    if (aimT <= 0) return { sway: SWAY.wild, spread: SPREAD.wild };
    const k = steadiness(); return { sway: SWAY.wild + (SWAY.steady - SWAY.wild) * k, spread: SPREAD.wild + (SPREAD.steady - SPREAD.wild) * k };
  }
  const bowPos = () => { const p = RW.player, HS = C.HERO_SCALE; return new THREE.Vector3(p.x + 0.9 * HS, p.y + 1.35 * HS, p.z - 0.3); };
  // the point on a target's face under the cursor (world), or null
  function aimAt(camera, ndc) {
    ray.setFromCamera(ndc, camera); let best = null;
    for (const T of TARGETS) {
      T.face.updateMatrixWorld(); plane.setFromNormalAndCoplanarPoint(v3.set(0, 0, 1).transformDirection(T.face.matrixWorld), T.face.getWorldPosition(new THREE.Vector3()));
      const hit = ray.ray.intersectPlane(plane, new THREE.Vector3()); if (!hit) continue;
      const loc = T.face.worldToLocal(hit.clone()), d = Math.hypot(loc.x, loc.y);
      if (d < T.r * 2.2 && (!best || d / T.r < best.d)) best = { T, hit, d: d / T.r };
    }
    return best;
  }
  // zoom the camera about the anchor (pixel where the cursor was when aiming began): render a 1/zk sub-rectangle of the full view
  function scope(dt, camera, ndc) {
    if (!camera) return;
    if (aimT > 0 && !anchor) anchor = { x: ndc.x, y: ndc.y };
    const want = aimT > 0 ? 1 + (ZOOM - 1) * Math.min(1, aimT / (AIM_FULL * 0.6)) : 1;
    zk += (want - zk) * (1 - Math.exp(-dt * (want > zk ? ZOOM_IN : ZOOM_OUT)));
    if (aimT <= 0 && zk < 1.01) { zk = 1; anchor = null; if (camera.view && camera.view.enabled) camera.clearViewOffset(); document.body.classList.remove('scope'); return; }
    const W = innerWidth, H = innerHeight, cx = (anchor.x + 1) / 2 * W, cy = (1 - anchor.y) / 2 * H;
    camera.setViewOffset(W, H, cx - cx / zk, cy - cy / zk, W / zk, H / zk);
    document.body.classList.toggle('scope', zk > 1.3);
  }
  function unscope() { zk = 1; anchor = null; aimT = 0; const cam = window.__rw && window.__rw.camera; if (cam && cam.view && cam.view.enabled) cam.clearViewOffset(); document.body.classList.remove('scope'); }
  function updateAim(dt, camera, ndc) {
    const p = RW.player;
    aimT = mode() === 'click' && adcHeld() && p.range && !busy ? aimT + dt : 0;
    scope(dt, camera, ndc);
    const a = camera && aimAt(camera, ndc);
    if (!a || busy || p.frozen) { reticle.visible = false; last = { ok: false }; return; }
    const s = spreadNow(), dist = a.hit.distanceTo(bowPos()), t = performance.now() / 1000;
    // sway: a slow figure-eight drift around the cursor, in the target's plane
    const sx = Math.sin(t * 1.7) * 0.8 + Math.sin(t * 3.1) * 0.2, sy = Math.sin(t * 2.3 + 1) * 0.6 + Math.cos(t * 1.1) * 0.4;
    const loc = a.T.face.worldToLocal(a.hit.clone()); loc.x += sx * s.sway * dist; loc.y += sy * s.sway * dist; loc.z = 0.03;
    last = { ok: true, T: a.T, loc, dist, spread: s.spread };
    reticle.visible = true; reticle.position.copy(a.T.face.localToWorld(loc.clone())); reticle.quaternion.copy(a.T.face.getWorldQuaternion(new THREE.Quaternion()));
    reticle.scale.setScalar(Math.max(0.12, s.spread * dist * 2));
    reticle.material.color.setHex(mode() === 'click' ? (aimT <= 0 ? 0xff8060 : steadiness() >= 1 ? 0x60ff80 : 0xffffa0) : 0xffffff);
  }

  // ---- shooting ----
  function shoot() {
    const p = RW.player; if (!p.range || busy || p.dead || p.frozen) return false;
    if (round && !round.done && round.left <= 0) return true; // the round's last arrows are still in the air
    if (!round || round.done) { round = { left: ROUND, score: 0, hits: 0, done: false }; for (const s of stuck) scene.remove(s); stuck.length = 0; }
    if (!last.ok) { RW.rpg.toast(RW.t('ar_aim')); return true; }
    const m = mode(), aimed = m === 'click' && aimT > 0, aimMs = Math.round(aimT * 1000), T = last.T;
    // random spread: uniform in a disc of radius spread * distance (in the target plane)
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * last.spread * last.dist, loc = last.loc.clone(); loc.x += Math.cos(a) * r; loc.y += Math.sin(a) * r;
    const err = Math.hypot(loc.x, loc.y), ring = err < T.r ? Math.min(4, Math.floor(err / T.r * 5)) : -1;
    const to = T.face.localToWorld(new THREE.Vector3(loc.x, loc.y, ring >= 0 ? 0.02 : -0.5)), from = bowPos();
    if (ring < 0) to.y = Math.max(0.15, to.y - 0.6); // a miss flies past the face into the hay / grass behind
    round.left--; p.sp.facing = 1;
    RW.rec.log('arrow_shot', { mode: m, aimed, aimMs, zoom: +zk.toFixed(2), target: T.id, dist: +last.dist.toFixed(1), arrow: ROUND - round.left });
    RW.audio.twang && RW.audio.twang();
    const mesh = arrowMesh(); scene.add(mesh);
    flying.push({ mesh, from, to, t: 0, dur: from.distanceTo(to) / SPEED, arc: from.distanceTo(to) * 0.035, T, ring, err, mode: m });
    hud(); return true;
  }
  function arrowMesh() {
    const g = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.0, 5), new THREE.MeshLambertMaterial({ color: 0xc89a5a })); shaft.rotation.x = Math.PI / 2; g.add(shaft);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 5), new THREE.MeshLambertMaterial({ color: 0x9090a0 })); tip.rotation.x = Math.PI / 2; tip.position.z = 0.55; g.add(tip);
    const fl = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.12, 0.2), new THREE.MeshLambertMaterial({ color: 0xd83030 })); fl.position.z = -0.42; g.add(fl);
    const fl2 = fl.clone(); fl2.rotation.z = Math.PI / 2; g.add(fl2);
    return g;
  }
  function land(f) {
    const pts = f.ring >= 0 ? Math.round(RINGS[f.ring] * f.T.mul) : 0;
    RW.rec.log('arrow_hit', { mode: f.mode, target: f.T.id, ring: f.ring >= 0 ? f.ring + 1 : 0, pts, err: +f.err.toFixed(2) });
    if (f.ring >= 0) {
      RW.combat.fb.OnArrowHit({ ring: f.ring, pts });
      RW.audio.thunk ? RW.audio.thunk(f.ring === 0) : RW.audio.hit(0, false);
      RW.fx.sparks(f.to.clone(), { x: -1, z: 0 }, f.ring === 0 ? 30 : 12);
      RW.fx.num(f.to.clone().add(new THREE.Vector3(0, 0.6, 0)), pts, f.ring === 0);
      if (f.ring === 0) RW.hitShake = Math.max(RW.hitShake || 0, 0.12);
    } else RW.audio.step();
    stuck.push(f.mesh);
    if (round) {
      round.score += pts; if (pts) round.hits++;
      if (round.left <= 0 && !flying.some(o => o !== f)) endRound();
    }
    hud();
  }
  function endRound() {
    const R = RW.rpg, sc = round.score, best = sc > st.best; round.done = true; st.rounds++;
    if (best) st.best = sc;
    RW.rec.log('arrow_round', { mode: mode(), score: sc, hits: round.hits, best });
    const gold = Math.round(sc / 5), xp = Math.round(sc / 3);
    R.gold += gold; R.addXp(xp, RW.t('ar_round').replace('{s}', sc).replace('{g}', gold) + (best ? ' · ' + RW.t('ar_best_new') : ''));
    if (sc > 0) { RW.combat.fb.OnReward(); RW.audio.reward(); }
    R.render(); R.save();
  }
  function hud() {
    const el = $('archui'); if (!el) return;
    if (!RW.player.range) { el.hidden = true; return; }
    el.hidden = false;
    const left = round && !round.done ? round.left : ROUND, sc = round ? round.score : 0;
    const k = mode() === 'click' ? 'ar_keys_click' : mode() === 'immersion' ? 'ar_keys_imm' : 'ar_keys_mouse';
    el.innerHTML = '🏹 ' + RW.t('ar_arrows') + ' <b>' + left + '</b>/' + ROUND + ' · ' + RW.t('ar_score') + ' <b>' + sc + '</b> · ' + RW.t('ar_best') + ' ' + st.best + '<br><small>' + RW.t(k) + '</small>';
  }

  // ---- entering / leaving ----
  function fade(fn) {
    busy = true; RW.player.frozen = true; $('fade').classList.add('on');
    setTimeout(() => { fn(); RW.player.kx = RW.player.kz = 0; RW.player.camSnap(); RW.player.sync(); $('fade').classList.remove('on'); setTimeout(() => { busy = false; RW.player.frozen = false; }, 250); }, 280);
  }
  function enter() {
    RW.combat.reset();
    fade(() => {
      const p = RW.player; p.inside = true; p.range = true; p.outfit = 'archer'; p.bounds = [IX - HW + 0.6, IX + LINE - 0.4, IZ - HD + 0.6, IZ + HD - 0.1]; p.camFix = { x: IX, z: IZ };
      p.x = IX + MAT.x; p.z = IZ + HD - 2; p.face = Math.PI / 2; p.sp.facing = 1; p.inv = 0; round = null; hud();
    });
    RW.rec.log('archery_enter', {}); RW.rpg.prompt(null); promptKey = null;
    if (!RW.archery.visited) { RW.archery.visited = true; setTimeout(() => talk(true), 900); }
  }
  function leave(toHome) {
    for (const f of flying) scene.remove(f.mesh); flying.length = 0;
    if (round && !round.done && round.left < ROUND) RW.rec.log('arrow_round', { mode: mode(), score: round.score, hits: round.hits, quit: true });
    round = null; reticle.visible = false; unscope();
    fade(() => { const p = RW.player; p.inside = false; p.range = false; p.outfit = null; p.bounds = null; p.camFix = null; if (toHome) { p.x = 0; p.z = 3; } else { p.x = DOOR.x; p.z = DOOR.z + 1.2; } p.inv = 1; hud(); });
    RW.rec.log('archery_leave', {});
  }
  function talk(first) {
    const key = first ? 'ar_hello' : ['ar_tip_' + mode(), 'ar_tip_far', 'ar_tip_round'][talkN++ % 3];
    RW.quests.say(key, 'archer', 8);
  }
  const nearDoor = () => { const p = RW.player; return !p.inside && !p.dungeon && !p.dead && Math.hypot(p.x - DOOR.x, p.z - DOOR.z) < 2.4; };
  const nearNpc = () => { const p = RW.player; return p.range && !p.dead && Math.hypot(p.x - IX - NPC.x, p.z - IZ - NPC.z) < 2.4; };

  let hudMode = '';
  function update(dt, camera, ndc) {
    const p = RW.player;
    if (npcSp) npcSp.facing = p.x > IX + NPC.x ? 1 : -1;
    const want = busy ? null : nearDoor() ? 'p_archery' : nearNpc() ? 'p_archer' : null;
    if (want !== promptKey) { if (want) RW.rpg.prompt(RW.t(want)); else if (promptKey) RW.rpg.prompt(null); promptKey = want; }
    // arrows in flight: a shallow arc, nose along the path
    for (let i = flying.length - 1; i >= 0; i--) {
      const f = flying[i]; f.t += dt; const u = Math.min(1, f.t / f.dur);
      const pos = new THREE.Vector3().lerpVectors(f.from, f.to, u); pos.y += Math.sin(u * Math.PI) * f.arc;
      const nxt = new THREE.Vector3().lerpVectors(f.from, f.to, Math.min(1, u + 0.02)); nxt.y += Math.sin(Math.min(1, u + 0.02) * Math.PI) * f.arc;
      f.mesh.position.copy(pos); if (u < 1) f.mesh.lookAt(nxt);
      if (u >= 1) { flying.splice(i, 1); land(f); }
    }
    if (!p.range) { reticle.visible = false; if (zk !== 1 || anchor) unscope(); if (!$('archui').hidden) hud(); return; }
    updateAim(dt, camera, ndc);
    if (mode() !== hudMode) { hudMode = mode(); hud(); }
    // aiming pose: face the range
    if (!p.moving) p.sp.facing = 1;
    if (busy) return;
    const lx = p.x - IX, lz = p.z - IZ;
    if (lz > HD - 0.8 && Math.abs(lx - MAT.x) < 1.8) leave(false);
  }
  function interact() {
    if (busy) return false;
    if (nearDoor()) { enter(); return true; }
    if (nearNpc()) { talk(false); return true; }
    return false;
  }
  RW.archery = {
    build, update, interact, shoot, enter, leave, visited: false, ROUND, TARGETS,
    get busy() { return busy; }, get aimT() { return aimT; }, get zoom() { return zk; }, state: () => ({ round, last, flying: flying.length }),
    dump: () => ({ best: st.best, rounds: st.rounds }),
    restore(d) { st.best = d && Number.isFinite(d.best) ? Math.max(0, Math.floor(d.best)) : 0; st.rounds = d && Number.isFinite(d.rounds) ? Math.max(0, Math.floor(d.rounds)) : 0; }
  };
})();
