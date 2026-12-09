/* Rubble Mine dungeon (DESIGN_DUNGEON_QUEST.md sections 4-6).
   Three rooms built far outside the map: 1 goblin waves, 2 mine-cart tracks + skeletons (+ hidden mines with the blind affix), 3 Goblin Foreman.
   Each room locks until cleared, then a glowing exit at the back wall leads on. Death restarts the current room (checkpoint).
   Affixes: noise (constant 0.2 / 30 Hz haptic hum), speed (boss + carts faster, shorter wind-ups, more damage), blind (fog + hidden mines).
   Rank from clear time and hits taken. Entered through the rift portal on the overworld (quest 3 reveals it). */
(function () {
  const C = RW.C, D = C.DUNGEON, $ = id => document.getElementById(id);
  const AFFIXES = ['none', 'noise', 'speed', 'blind'];
  const ROOMS = [ // centre offsets from D (rooms 60 m apart so the fixed camera only ever sees one), half sizes
    { dz: 0, hw: 12, hd: 7, kind: 'waves' },
    { dz: -60, hw: 12, hd: 7.5, kind: 'carts' },
    { dz: -120, hw: 14, hd: 9, kind: 'boss' }
  ];
  let scene, fb, light, portal, portalGlow, promptOn = false, pendingAffix = null;
  const mobs = [], carts = [], mines = [];
  const S = { active: false, room: 0, cleared: false, t: 0, hits: 0, deaths: 0, perfects: 0, affix: null, boss: null, wave: 0, exitOpen: false, done: false };

  const roomC = i => ({ x: D.x, z: D.z + ROOMS[i].dz });
  const roomB = (i, pad = 0.8) => { const c = roomC(i), r = ROOMS[i]; return [c.x - r.hw + pad, c.x + r.hw - pad, c.z - r.hd + pad, c.z + r.hd - pad]; };
  const tex = (name, rep) => RW.artTex(name, rep);
  const lanes = i => { const c = roomC(i); return [c.z - 2.6, c.z + 2.4]; };

  // ---------- building ----------
  function billboard(parent, a, h, x, z, opts = {}) {
    if (!a) return null;
    const w = h * a.w / a.h, q = new THREE.PlaneGeometry(w, h); q.translate(0, h / 2, 0);
    const m = new THREE.Mesh(q, new THREE.MeshLambertMaterial({ map: RW.artTex(opts.name), transparent: true, alphaTest: 0.5, emissive: opts.emissive || 0 }));
    m.rotation.x = opts.tilt ?? -0.3; m.position.set(x, opts.y || 0, z); if (opts.flip) m.scale.x = -1; parent.add(m); return m;
  }
  function buildRoom(i) {
    const g = new THREE.Group(), c = roomC(i), r = ROOMS[i], W = r.hw * 2, Dp = r.hd * 2; g.position.set(0, 0, 0); scene.add(g);
    const floorT = tex('floor_mine', [W / 4, Dp / 4]), wallT = tex('wall_mine', [W / 5, 1]), sideT = tex('wall_mine', [Dp / 5, 1]);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, Dp), new THREE.MeshLambertMaterial(floorT ? { map: floorT } : { color: 0x6a4a30 }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(c.x, 0.01, c.z); g.add(floor);
    const dark = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshBasicMaterial({ color: 0x0c0806 })); dark.rotation.x = -Math.PI / 2; dark.position.set(c.x, -0.05, c.z); g.add(dark);
    const wall = (w, mat, x, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 6), new THREE.MeshLambertMaterial(mat)); m.position.set(x, 3, z); m.rotation.y = ry; g.add(m); };
    wall(W, wallT ? { map: wallT } : { color: 0x4a3a30 }, c.x, c.z - r.hd, 0);
    wall(Dp, sideT ? { map: sideT } : { color: 0x3a2c24 }, c.x - r.hw, c.z, Math.PI / 2);
    wall(Dp, sideT ? { map: sideT.clone() } : { color: 0x3a2c24 }, c.x + r.hw, c.z, -Math.PI / 2);
    // decor: supports along the back wall, ore and boulders in the corners
    for (const dx of [-r.hw + 3, -r.hw / 2, r.hw / 2, r.hw - 3]) billboard(g, RW.asset('prop_support'), 4.2, c.x + dx, c.z - r.hd + 0.4, { name: 'prop_support', tilt: 0, emissive: 0x1a1008 });
    billboard(g, RW.asset('prop_ore'), 1.6, c.x - r.hw + 1.5, c.z - r.hd + 1.6, { name: 'prop_ore', emissive: 0x102040 });
    billboard(g, RW.asset('prop_ore'), 1.3, c.x + r.hw - 1.6, c.z + r.hd - 1.8, { name: 'prop_ore', emissive: 0x102040, flip: true });
    billboard(g, RW.asset('prop_boulder'), 1.5, c.x + r.hw - 1.7, c.z - r.hd + 1.8, { name: 'prop_boulder' });
    billboard(g, RW.asset('prop_boulder'), 1.2, c.x - r.hw + 1.6, c.z + r.hd - 1.6, { name: 'prop_boulder', flip: true });
    RW.colliders.push({ x0: c.x + r.hw - 2.6, x1: c.x + r.hw - 0.8, z0: c.z - r.hd + 1.0, z1: c.z - r.hd + 2.4 }, { x0: c.x - r.hw + 0.8, x1: c.x - r.hw + 2.4, z0: c.z + r.hd - 2.2, z1: c.z + r.hd - 1.0 });
    if (r.kind === 'carts') { // two rail lanes across the room, laid flat on the floor
      const ra = RW.asset('prop_rail');
      for (const lz of lanes(i)) {
        if (ra) { const t = tex('prop_rail', [W / 3.2, 1]), m = new THREE.Mesh(new THREE.PlaneGeometry(W, 1.6), new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: 0.5 })); m.rotation.x = -Math.PI / 2; m.position.set(c.x, 0.03, lz); g.add(m); }
        else { const m = new THREE.Mesh(new THREE.PlaneGeometry(W, 1.2), new THREE.MeshLambertMaterial({ color: 0x3a3a40 })); m.rotation.x = -Math.PI / 2; m.position.set(c.x, 0.03, lz); g.add(m); }
      }
    }
    // exit: a glowing doorway in the back wall, hidden until the room is cleared
    const exit = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.6), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    exit.position.set(c.x, 1.8, c.z - r.hd + 0.08); g.add(exit); r.exit = exit;
  }
  function build(s, feedback) {
    scene = s; fb = feedback;
    ROOMS.forEach((_, i) => buildRoom(i));
    light = new THREE.PointLight(0xffc888, 0, 40); light.position.set(D.x, 7, D.z); scene.add(light);
    // overworld rift portal (revealed by quest 3)
    const R = C.RIFT, pa = RW.asset('prop_portal');
    portal = new THREE.Group(); portal.position.set(R.x, RW.heightAt(R.x, R.z), R.z); scene.add(portal);
    if (pa) { const h = 4.2, q = new THREE.PlaneGeometry(h * pa.w / pa.h, h); q.translate(0, h / 2, 0); const m = new THREE.Mesh(q, new THREE.MeshLambertMaterial({ map: RW.artTex('prop_portal'), transparent: true, alphaTest: 0.5, emissive: 0x3a1a6a })); m.rotation.x = -0.3; portal.add(m); }
    portalGlow = new THREE.Mesh(new THREE.CircleGeometry(2.4, 32), new THREE.MeshBasicMaterial({ color: 0xa070ff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
    portalGlow.rotation.x = -Math.PI / 2; portalGlow.position.y = 0.08; portal.add(portalGlow);
    RW.colliders.push({ x0: R.x - 1.2, x1: R.x + 1.2, z0: R.z - 1.2, z1: R.z - 0.2 });
    $('dres').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; b.blur(); if (b.dataset.a === 'again') { $('dres').hidden = true; enter(rollAffix()); } else { $('dres').hidden = true; leave(true); } });
  }

  // ---------- flow ----------
  const unlocked = () => RW.quests.portalOpen() && RW.rpg.lvl >= 4;
  function rollAffix() { return RW.MODE === 'test' ? (RW.AFFIX_PARAM || 'none') : (RW.AFFIX_PARAM || AFFIXES[Math.floor(Math.random() * AFFIXES.length)]); }
  function fade(fn) { const p = RW.player; p.frozen = true; $('fade').classList.add('on'); setTimeout(() => { fn(); $('fade').classList.remove('on'); setTimeout(() => { p.frozen = false; }, 250); }, 300); }
  function clearMobs() { for (const g of mobs) if (!g.dead) g.remove(); mobs.length = 0; if (S.boss && !S.boss.dead) S.boss.remove(); S.boss = null; for (const c of carts) scene.remove(c.m); carts.length = 0; for (const m of mines) scene.remove(m.m); mines.length = 0; RW.combat.extra = mobs; }
  function spawnMob(kind, x, z, room) { const g = new RW.Golem(scene, x, z, Math.floor(Math.random() * 3), kind); g.flat = true; g.dungeon = true; g.bounds = roomB(room, 1.2); g.hx = x; g.hz = z; g.sync(); mobs.push(g); return g; }
  function enter(affix) {
    RW.treasure.clearDungeon(); S.affix = affix || 'none'; S.t = 0; S.hits = 0; S.deaths = 0; S.perfects = 0; S.done = false;
    RW.rec.log('dungeon_enter', { affix: S.affix, lvl: RW.rpg.lvl, dmgMul: +RW.rpg.dmgMul().toFixed(2) });
    fade(() => { S.active = true; RW.player.dungeon = S; startRoom(0); });
  }
  function startRoom(i) {
    clearMobs(); S.room = i; S.cleared = false; S.exitOpen = false; S.wave = 0;
    const p = RW.player, c = roomC(i), r = ROOMS[i];
    p.dungeon = S; p.inside = false; p.bounds = roomB(i); p.camFix = { x: c.x, z: c.z }; p.x = c.x; p.z = c.z + r.hd - 1.6; p.kx = p.kz = 0; p.inv = 1; p.camSnap(); p.sync();
    light.position.set(c.x, 7, c.z); light.intensity = 1.1; fb.resetFloor();
    r.exit.material.opacity = 0;
    if (r.kind === 'waves') spawnWave();
    if (r.kind === 'carts') {
      const blind = S.affix === 'blind'; // blind: a pure navigation test - no carts, fewer skeletons, hidden mines
      for (const [dx, dz] of (blind ? [[-7, -5.6], [8, -5.6]] : [[-7, -5.6], [6, -5.6], [-3, 0], [8, 4.6]])) spawnMob('skeleton', c.x + dx, c.z + dz, i);
      if (!blind) lanes(i).forEach((lz, k) => carts.push(makeCart(lz, k ? -1 : 1, k * C.CART.every * 0.5 + 1.5)));
      else placeMines(i);
    }
    if (r.kind === 'boss') {
      S.boss = new RW.Foreman(scene, c.x, c.z - 3, { bounds: roomB(i, 1.5), affix: S.affix, onSummon: (x, z) => { for (let k = 0; k < 2; k++) { const a = k * Math.PI; spawnMob('goblin', x + Math.cos(a) * 3, z + Math.sin(a) * 3, i); } RW.rpg.toast(RW.t('dg_summon')); } });
      S.boss.onSlam = () => fb.OnShockwave();
      S.boss.onBark = k => RW.quests.say(k, 'boss_name', 5);
      S.boss.onYield = () => { RW.quests.say('fm_yield', 'boss_name', 12); fb.OnTelegraph(0); };
      S.boss.onWindup = () => tutorial();
      RW.combat.extra = mobs.concat(S.boss); $('bossbar').hidden = false;
    } else $('bossbar').hidden = true;
    RW.combat.extra = S.boss ? mobs.concat(S.boss) : mobs;
    RW.rpg.toast(RW.t('dg_room_' + r.kind)); RW.rec.log('room_start', { room: i, kind: r.kind });
  }
  function spawnWave() {
    const c = roomC(S.room); S.wave++;
    const pts = S.wave === 1 ? [[-6, -3], [0, -4.5], [6, -3]] : [[-8, -1], [8, -1], [-4, -5], [4, -5]];
    for (const [dx, dz] of pts.slice(0, 3)) spawnMob('goblin', c.x + dx, c.z + dz, S.room);
  }
  function makeCart(lz, dir, delay) {
    const ca = RW.asset('prop_minecart'), h = 1.6, w = ca ? h * ca.w / ca.h : 2.2;
    const q = new THREE.PlaneGeometry(w, h); q.translate(0, h / 2, 0);
    const m = new THREE.Mesh(q, new THREE.MeshLambertMaterial(ca ? { map: RW.artTex('prop_minecart'), transparent: true, alphaTest: 0.5, emissive: 0x201008 } : { color: 0x8a5a30 }));
    m.rotation.x = -0.3; m.visible = false; scene.add(m);
    return { m, lz, dir, t: delay, x: 0, run: false, hit: false };
  }
  function placeMines(i) {
    const c = roomC(i), L = lanes(i);
    for (const [dx, dz] of [[-5, -0.1], [4, -0.1], [0, 5.2]].slice(0, C.AFFIX.blind.mines)) {
      const m = new THREE.Mesh(new THREE.CircleGeometry(0.35, 12), new THREE.MeshBasicMaterial({ color: 0x3a2a20 })); m.visible = false; m.rotation.x = -Math.PI / 2; // hidden: felt, not seen m.position.set(c.x + dx, 0.04, c.z + dz); scene.add(m);
      mines.push({ m, x: c.x + dx, z: c.z + dz, live: true });
    }
  }
  function leave(toPortal) {
    clearMobs(); RW.treasure.clearDungeon(); RW.audio.rumble(0); $('tut').hidden = true; S.active = false; $('bossbar').hidden = true; $('hpulse').style.opacity = 0; fb.OnTelegraph(0);
    const p = RW.player; p.dungeon = null; p.bounds = null; p.camFix = null; light.intensity = 0;
    if (toPortal !== null) { const R = C.RIFT; p.x = R.x; p.z = R.z + 3; p.kx = p.kz = 0; p.inv = 1; p.camSnap(); p.sync(); }
    RW.rec.log('dungeon_leave', { cleared: S.done });
  }
  function roomCleared() {
    if (S.cleared) return; S.cleared = true; RW.rec.log('room_clear', { room: S.room, t: +S.t.toFixed(1) });
    if (S.room === ROOMS.length - 1) return finish();
    S.exitOpen = true; RW.rpg.toast(RW.t('dg_exit')); fb.OnReward(); RW.audio.reward();
    const c = roomC(S.room); RW.treasure.dungeonChest(c.x + 7, c.z - 3, S.room === 0 ? 't3' : 't7'); // room chest: a treasure the first time, gold after
  }
  function rank() {
    const T = D.rankTime * (S.affix === 'none' ? 1 : 1.15);
    if (S.t <= T && S.hits <= 3 && !S.deaths) return 'S';
    if (S.t <= T * 1.4 && S.hits <= 7 && S.deaths <= 1) return 'A';
    if (S.deaths <= 2) return 'B';
    return 'C';
  }
  function finish() {
    S.done = true; const rk = rank(), first = RW.quests.onDungeonClear(rk, S.affix, S.foreman);
    // boss treasure: the Rockbreaker on the first clear, the Rift Crystal Blade on an S rank (or 1 in 4 later clears)
    const own = RW.shop.owned, drop = !own.has('t1') ? 't1' : !own.has('t2') && (rk === 'S' || Math.random() < 0.25) ? 't2' : null;
    if (drop) setTimeout(() => RW.treasure.give(drop, 'boss'), 900);
    const bonus = { S: 120, A: 80, B: 50, C: 30 }[rk]; RW.rpg.gold += bonus; RW.rpg.inv.blink = (RW.rpg.inv.blink || 0) + (rk === 'S' || rk === 'A' ? 1 : 0); RW.rpg.render();
    fb.OnReward(); RW.audio.reward(); RW.audio.rumble(0); $('bossbar').hidden = true; RW.rec.log('dungeon_clear', { foreman: S.foreman, rank: rk, t: +S.t.toFixed(1), hits: S.hits, deaths: S.deaths, perfects: S.perfects, affix: S.affix });
    setTimeout(() => {
      const T = RW.t, mm = Math.floor(S.t / 60), ss = String(Math.floor(S.t % 60)).padStart(2, '0');
      $('dres').innerHTML = '<h3>' + T('dg_clear') + '</h3><div class="rank r' + rk + '">' + rk + '</div>' +
        '<div class="srow"><span>' + T('dg_time') + '</span><b>' + mm + ':' + ss + '</b></div><div class="srow"><span>' + T('dg_hits') + '</span><b>' + S.hits + '</b></div>' +
        '<div class="srow"><span>' + T('dg_perfects') + '</span><b>' + S.perfects + '</b></div><div class="srow"><span>' + T('dg_deaths') + '</span><b>' + S.deaths + '</b></div>' +
        '<div class="srow"><span>' + T('dg_affix') + '</span><b>' + T('affix_' + S.affix) + '</b></div><div class="srow"><span>' + T('dg_reward') + '</span><b>' + RW.iconHtml('coin', '💰') + ' +' + bonus + (rk === 'S' || rk === 'A' ? ' · ' + RW.iconHtml('blink', '🌀') + ' +1' : '') + '</b></div>' +
        (first ? '<p class="first">' + T('dg_first') + '</p>' : '') +
        '<div class="btns"><button data-a="again">' + T('dg_again') + '</button><button data-a="out">' + T('dg_out') + '</button></div>';
      $('dres').hidden = false;
    }, 1800);
  }

  // ---------- per frame ----------
  function update(dt, keysMoving) {
    const p = RW.player, near = !S.active && Math.hypot(p.x - C.RIFT.x, p.z - C.RIFT.z) < C.RIFT.r && !p.inside && !p.dead;
    if (portal) { portal.visible = RW.quests.portalOpen(); portalGlow.material.opacity = 0.25 + 0.15 * Math.sin(performance.now() / 300); }
    if (near && portal.visible) {
      if (!pendingAffix) pendingAffix = rollAffix();
      RW.rpg.prompt(unlocked() ? RW.t('p_portal').replace('{a}', RW.t('affix_' + pendingAffix)) : RW.t('p_portal_locked')); promptOn = true;
    } else { if (promptOn) { RW.rpg.prompt(null); promptOn = false; } if (!near) pendingAffix = null; }
    if (!S.active) return;
    if (!S.done && !p.dead) S.t += dt;
    const c = roomC(S.room), r = ROOMS[S.room];
    let tg = 0, tgSrc = null; const put = (lv, src) => { if (lv > tg) { tg = lv; tgSrc = src; } };
    for (const g of mobs) g.update(dt);
    for (let k = mobs.length - 1; k >= 0; k--) if (mobs[k].dead) mobs.splice(k, 1);
    if (S.boss) {
      S.boss.update(dt); if (S.boss.tg > 0) put(S.boss.tg, 'boss');
      const B = S.boss; $('bossfill').style.width = Math.max(0, B.hp / B.maxHp * 100) + '%'; $('bossbar').classList.toggle('stagger', B.stagger);
      if (B.yielded && !B.dead && !p.dead && Math.hypot(p.x - B.x, p.z - B.z) < 5) { RW.rpg.prompt(RW.t('p_spare')); promptOn = true; } else if (B.yielded && promptOn) { RW.rpg.prompt(null); promptOn = false; }
      if (B.dead && !S.cleared) { if (promptOn) { RW.rpg.prompt(null); promptOn = false; } S.foreman = B.spared ? 'spared' : 'killed'; roomCleared(); }
    }
    if (r.kind === 'waves' && !S.cleared && !mobs.length) { if (S.wave < 2) spawnWave(); else roomCleared(); }
    if (r.kind === 'carts') {
      const sp = S.affix === 'speed' ? C.AFFIX.speed : { mul: 1, dmg: 1 };
      for (const ct of carts) {
        if (!ct.run) { ct.t -= dt; if (ct.t <= 0 && !S.cleared) { ct.run = true; ct.hit = false; ct.x = ct.dir > 0 ? c.x - r.hw - 2 : c.x + r.hw + 2; ct.m.visible = true; ct.m.scale.x = ct.dir; RW.rec.log('cart', { lane: +ct.lz.toFixed(1) }); } continue; }
        ct.x += ct.dir * C.CART.speed * sp.mul * dt; ct.m.position.set(ct.x, 0.05, ct.lz);
        const onLane = Math.abs(p.z - ct.lz) < 1.1, ahead = (p.x - ct.x) * ct.dir;
        if (onLane && ahead > 0) put(Math.max(0, 1 - ahead / C.CART.warn), 'cart');
        if (p.dodgeFrom && !p.perfectUsed && Math.abs(p.dodgeFrom.z - ct.lz) < 1.1 && Math.abs(ct.x - p.dodgeFrom.x) < 1.3) p.checkPerfect(ct.x, ct.lz, 1.8, 'cart');
        if (!ct.hit && onLane && Math.abs(ct.x - p.x) < 1.2) { ct.hit = true; p.hurt(Math.round(C.CART.dmg * sp.dmg), 0, p.z >= ct.lz ? 1 : -1, 'cart'); }
        if ((ct.dir > 0 && ct.x > c.x + r.hw + 2) || (ct.dir < 0 && ct.x < c.x - r.hw - 2)) { ct.run = false; ct.m.visible = false; ct.t = C.CART.every / sp.mul; }
      }
      if (!S.cleared && !mobs.length) roomCleared();
    }
    // hidden mines (blind affix): proximity pulse in haptics + synced screen-edge pulse (visual alternative)
    let pulse = 0;
    for (const m of mines) {
      if (!m.live) continue; const d = Math.hypot(p.x - m.x, p.z - m.z), B = C.AFFIX.blind;
      if (d < B.mineR) { const lv = 1 - d / B.mineR; put(lv, 'trap'); pulse = Math.max(pulse, lv); }
      if (d < B.boomR) { m.live = false; scene.remove(m.m); RW.fx.sparks(new THREE.Vector3(m.x, 0.4, m.z), { x: 0, z: 0 }, 40); RW.audio.shatter(); p.hurt(B.dmg, 0, 1, 'mine'); RW.rec.log('mine', {}); }
    }
    const period = pulse > 0 ? 0.6 - 0.48 * pulse : 1; $('hpulse').style.opacity = pulse > 0 && RW.ASSIST ? (0.2 + 0.6 * pulse) * (0.5 + 0.5 * Math.cos(performance.now() / 1000 / period * Math.PI * 2)) : 0;
    fb.OnTelegraph(tg, tgSrc || 'boss'); RW.audio.rumble(tg, tgSrc === 'cart' ? 70 : tgSrc === 'trap' ? 110 : 45);
    // haptic priority: while a warning plays, the faint floor texture is muted so it cannot mask the telegraph (the noise affix stays on purpose)
    fb.TickDungeonFloor(keysMoving && tg < 0.05, dt, S.affix === 'noise' ? C.AFFIX.noise : null);
    // exit
    r.exit.material.opacity = S.exitOpen ? 0.45 + 0.25 * Math.sin(performance.now() / 200) : 0;
    if (S.exitOpen && !p.frozen && Math.abs(p.x - c.x) < 1.6 && p.z < c.z - r.hd + 1.6) { S.exitOpen = false; fade(() => startRoom(S.room + 1)); }
  }
  // fog and light for the mine (blind affix shrinks the view to a few metres)
  // blind affix: a dark mask centred on the hero leaves only a few metres visible (fog cannot do it: it counts from the camera)
  const pv = new THREE.Vector3(), pe = new THREE.Vector3();
  function applyEnv(scn, dt, camera) {
    const el = $('blind');
    if (!S.active) { el.hidden = true; return; }
    const k = 1 - Math.exp(-dt * 4);
    scn.fog.color.lerp(new THREE.Color(0x0c0806), k); scn.background.copy(scn.fog.color); scn.fog.near = 80; scn.fog.far = 160;
    if (S.affix !== 'blind') { el.hidden = true; return; }
    const p = RW.player, B = C.AFFIX.blind;
    pv.set(p.x, 1, p.z).project(camera); pe.set(p.x + B.fogNear, 1, p.z).project(camera);
    const x = (pv.x + 1) / 2 * innerWidth, y = (1 - pv.y) / 2 * innerHeight, r = Math.abs(pe.x - pv.x) / 2 * innerWidth; // pixels per fogNear metres
    el.hidden = false; el.style.background = 'radial-gradient(circle at ' + x + 'px ' + y + 'px, transparent ' + r * 1.2 + 'px, rgba(4,3,2,.97) ' + r * B.fogFar / B.fogNear + 'px)';
  }
  function interact() {
    const p = RW.player, B = S.boss;
    if (S.active && B && B.yielded && !B.dead && Math.hypot(p.x - B.x, p.z - B.z) < 5) { B.spare(); RW.rpg.onKill(B); RW.quests.say('fm_spared', 'boss_name', 8); return true; }
    if (S.active || p.inside || Math.hypot(p.x - C.RIFT.x, p.z - C.RIFT.z) >= C.RIFT.r || !portal.visible) return false;
    if (!unlocked()) { RW.rpg.toast(RW.t('p_portal_locked')); return true; }
    enter(pendingAffix || rollAffix()); pendingAffix = null; return true;
  }
  // first boss wind-up ever: freeze-frame tutorial for the dodge roll (once per save)
  function tutorial() {
    if (RW.quests.state.tutDodge) return; RW.quests.state.tutDodge = true; RW.rpg.save();
    RW.slowmo = 2.2; $('tut').innerHTML = RW.t('tut_dodge'); $('tut').hidden = false; RW.rec.log('tutorial', { id: 'dodge' });
    setTimeout(() => { $('tut').hidden = true; }, 3200);
  }
  // death inside: restart the current room (checkpoint)
  function onRespawn() { if (!S.active) return; S.deaths++; RW.rec.log('death', { room: S.room }); startRoom(S.room); }
  function onHurt() { if (S.active) S.hits++; }
  function onPerfect() { if (S.active) S.perfects++; }

  RW.dungeon = { build, update, applyEnv, interact, onRespawn, onHurt, onPerfect, leave: () => S.active && leave(null), get active() { return S.active; }, get affix() { return S.active ? S.affix : null; }, state: S, enter, debugRoom: i => { S.active = true; RW.player.dungeon = S; startRoom(i); } };
})();
