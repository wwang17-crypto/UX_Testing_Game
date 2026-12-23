/* Wires everything together: scene, input, main loop, reset. */
(function () {
  const C = RW.C, $ = id => document.getElementById(id);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputEncoding = THREE.sRGBEncoding;
  $('stage').appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(C.CAM.fov, innerWidth / innerHeight, 0.1, 400);
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });

  RW.terrain.build(scene); RW.fx.init(scene); RW.player.build(scene); RW.house.build(scene); RW.rpg.init(scene); RW.shop.build(scene); RW.quests.build(scene); RW.treasure.build(scene); RW.spirits.build(scene); RW.heartstone.build(scene); RW.fishing.build(scene); RW.fishery.build(scene); RW.archery.build(scene); RW.rpg.load();
  const fb = new RW.ImmersionFeedbackManager();
  fb.registerBackend(new RW.ConsoleBackend());
  fb.registerBackend(new RW.ExternalBackend()); // placeholder for the real mouse device
  RW.dungeon.build(scene, fb);
  const golems = [], respawnQ = []; let kills = 0, shakeAmp = 0, lastZone = 'normal';
  RW.combat.fb = fb; RW.combat.golems = golems; RW.combat.onKill = g => { kills++; RW.rpg.onKill(g); if (!g.dungeon) respawnQ.push({ t: C.RESPAWN, kind: g.kind }); };
  let hurtShake = 0;
  RW.player.onHurt = (dmg, dir) => { fb.OnPlayerHurt({ dmg, dir }); RW.audio.hurt(); hurtShake = 0.25; RW.dungeon.onHurt(); };
  RW.player.onDodge = () => { fb.OnDodge(); RW.audio.dodge(); };
  RW.player.onPerfect = src => { fb.OnPerfectDodge(); RW.audio.perfect(); if (RW.shop.perk('perfectHeal')) RW.player.hp = Math.min(RW.player.maxHp, RW.player.hp + 15); RW.slowmo = C.DODGE.slowmo; RW.rpg.toast(RW.t('perfect')); RW.dungeon.onPerfect(src); RW.fx.sparks(new THREE.Vector3(RW.player.x, RW.player.y + 1, RW.player.z), { x: 0, z: 0 }, 30); };
  RW.slowmo = 0; RW.slamShake = 0;

  // falling leaves around the player (same ambience as the town)
  const LEAVES = 120, leafPos = new Float32Array(LEAVES * 3), leafGeo = new THREE.BufferGeometry();
  for (let i = 0; i < LEAVES; i++) { leafPos[i * 3] = (Math.random() - 0.5) * 30; leafPos[i * 3 + 1] = Math.random() * 8; leafPos[i * 3 + 2] = (Math.random() - 0.5) * 24; }
  leafGeo.setAttribute('position', new THREE.BufferAttribute(leafPos, 3));
  const leaves = new THREE.Points(leafGeo, new THREE.PointsMaterial({ color: 0xe8803a, size: 0.14 })); leaves.frustumCulled = false; scene.add(leaves);

  const spawnList = RW.terrain.spawns();
  function spawnGolems() { for (const [x, z, k, v] of spawnList) golems.push(new RW.Golem(scene, x, z, v, k)); }
  // slain monsters come back after C.RESPAWN seconds at a random spot: normal ground, outside the safe zone, away from the player and other monsters
  function tickRespawn(dt) {
    for (let i = respawnQ.length - 1; i >= 0; i--) {
      const q = respawnQ[i]; if ((q.t -= dt) > 0) continue;
      const p = RW.player, range = (C.HALF - 25) * 2;
      for (let tries = 0; tries < 40; tries++) {
        const x = (Math.random() - 0.5) * range, z = (Math.random() - 0.5) * range;
        if (Math.hypot(x, z) < C.SAFE.r + 10 || RW.getZone(x, z) !== 'normal' || Math.hypot(x - p.x, z - p.z) < 30 || golems.some(g => !g.dead && Math.hypot(x - g.x, z - g.z) < 8)) continue;
        for (let k = golems.length - 1; k >= 0; k--) if (golems[k].dead) golems.splice(k, 1);
        golems.push(new RW.Golem(scene, x, z, Math.floor(Math.random() * 3), q.kind)); respawnQ.splice(i, 1); break;
      }
      if (respawnQ[i] === q) q.t = 1; // no valid spot this time: try again in a second
    }
  }
  function reset() {
    RW.dungeon.leave(); $('dres').hidden = true;
    for (const g of golems) if (!g.dead) g.remove();
    golems.length = 0; respawnQ.length = 0; kills = 0; shakeAmp = 0; lastZone = 'normal';
    RW.fx.clear(); RW.combat.reset(); fb.reset(); RW.player.reset(); spawnGolems();
  }
  spawnGolems();
  RW.hud.init(reset);

  // --- input: WASD to move, mouse cursor aims the sword, left click swings ---
  const keys = {}, ndc = new THREE.Vector2(0, 0);
  const ALIAS = { ArrowLeft: 'KeyA', ArrowRight: 'KeyD', ArrowUp: 'KeyW', ArrowDown: 'KeyS' }; // arrow keys work like WASD
  addEventListener('keydown', e => { if (ALIAS[e.code]) e.preventDefault(); keys[ALIAS[e.code] || e.code] = true; if (e.code === 'KeyR' && !e.repeat) reset(); if (!e.repeat && !RW.player.dead) { if (e.code === 'KeyE') interact(); if (e.code === 'Space' && $('overlay').hidden) { e.preventDefault(); RW.player.dodge(keys); } if (e.code === 'KeyC') RW.rpg.toggleStats(); } });
  addEventListener('keyup', e => { keys[ALIAS[e.code] || e.code] = false; });
  function interact() { if (!RW.treasure.interact() && !RW.heartstone.interact() && !RW.shop.interact() && !RW.quests.interact() && !RW.dungeon.interact() && !RW.fishery.interact() && !RW.archery.interact() && !RW.fishing.interact()) RW.house.interact(); }
  addEventListener('keydown', e => { if (e.code === 'Space') e.preventDefault(); }, { passive: false });
  // a right-click menu (or alt-tab) swallows key-up events and leaves the hero running: block the menu and release keys on focus loss
  addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  $('overlay').addEventListener('click', () => { RW.audio.init(); $('overlay').hidden = true; });
  addEventListener('mousemove', e => { ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); });
  const FKEY = { F4: 0, F5: 1, F6: 2, F7: 3, F8: 4, F9: 'home', F10: 'blink' }; // quick-use: healing items, Home Scroll, Blink Scroll
  addEventListener('keydown', e => { if (e.code in FKEY) { e.preventDefault(); if (!e.repeat && !RW.player.dead && $('overlay').hidden) { const k = FKEY[e.code]; typeof k === 'number' ? RW.rpg.use(k) : RW.rpg[k](); } } });
  addEventListener('mousedown', e => {
    const btn = RW.hw.map(e.button); // UX test (immersion): front side (e.button 3, G HUB closed) = attack (0), rear side (4) = interact (2)
    if (btn === 2 && $('overlay').hidden && !e.target.closest('#dbg, #stats, #rpg, #shop, #dres, #equip, #loot, #dlg') && !RW.player.dead) { if (RW.heartstone.active) RW.heartstone.tap(); else interact(); return; } // right click = harvest / feed / talk
    if (btn !== 0 || !$('overlay').hidden || e.target.closest('#dbg, #stats, #rpg, #shop, #dres, #equip, #loot, #dlg') || RW.player.dead) return;
    RW.audio.init(); if (RW.heartstone.active) { RW.heartstone.tap(); return; } if (RW.fishing.active) { RW.fishing.action(); return; } if (RW.player.range) { RW.archery.shoot(); return; } RW.combat.click();
  });

  // --- loop ---
  const clock = new THREE.Clock();
  function loop() {
    requestAnimationFrame(loop);
    const rdt = Math.min(0.05, clock.getDelta()), t = clock.elapsedTime;
    if (RW.slowmo > 0) RW.slowmo -= rdt; const dt = RW.slowmo > 0 ? rdt * (RW.slowmo > 1 ? 0.08 : 0.35) : rdt; // perfect dodge: brief slow motion; tutorial: near freeze
    const stopped = RW.combat.hitstop > 0; // hit-stop freezes the world, not the renderer
    if (stopped) RW.combat.hitstop -= dt;
    const wdt = stopped ? 0 : dt, p = RW.player;
    p.updateAim(camera, ndc);
    if (wdt > 0) {
      p.update(wdt, keys); RW.combat.update(wdt); RW.house.update(wdt); RW.rpg.update(wdt); RW.shop.update(); RW.dungeon.update(wdt, p.moving); fb.TickLowHp(p.dead ? 0 : p.hp / p.maxHp, wdt);
      if (p.dead) { p.sp.tilt = Math.PI / 2 * p.sp.facing; p.deadT -= wdt; if (p.deadT <= 0) { const src = p.lastSrc; p.reset(); lastZone = 'normal'; fb.reset(); RW.dungeon.onRespawn(); RW.quests.onDeath(src); } }
      for (const g of golems) g.update(wdt);
      tickRespawn(wdt);
      RW.sprite.update(t, wdt); RW.fx.update(wdt);
      // zone hooks
      if (p.zone !== lastZone) { if (p.zone === 'slow') fb.OnEnterSlowZone(); if (lastZone === 'slow') fb.OnExitSlowZone(); lastZone = p.zone; }
      const bump = fb.OnMoveBumpyTerrain(p.zone === 'bumpy' && p.moving, wdt);
      hurtShake = Math.max(0, hurtShake - wdt);
      RW.slamShake = Math.max(0, RW.slamShake - wdt);
      RW.hitShake = Math.max(0, (RW.hitShake || 0) - wdt);
      shakeAmp = Math.max(bump > 0.02 ? 0.02 + bump * 0.12 : 0, hurtShake * 1.2, RW.slamShake * 1.6, RW.hitShake * 0.9);
      if (p.stepped) { if (p.zone === 'slow') RW.audio.squelch(); else if (p.zone === 'bumpy') RW.audio.gravel(); else RW.audio.step(); }
      fb.update(wdt);
      for (let i = 0; i < LEAVES; i++) {
        leafPos[i * 3 + 1] -= wdt * 0.5; leafPos[i * 3] += Math.sin(t + i) * wdt * 0.3;
        if (leafPos[i * 3 + 1] < 0) leafPos[i * 3 + 1] = 8;
      }
      leafGeo.attributes.position.needsUpdate = true;
    }
    leaves.position.set(Math.round(p.x), p.y, Math.round(p.z));
    leaves.visible = !p.inside && !p.dungeon; // no falling leaves indoors
    RW.terrain.applyEnv(scene, p.x, p.z, dt); RW.dungeon.applyEnv(scene, dt, camera);
    RW.quests.update(dt, camera); RW.treasure.update(dt); RW.spirits.update(dt); RW.heartstone.update(dt); RW.fishing.update(dt); RW.fishery.update(dt); RW.archery.update(dt, camera, ndc); RW.daynight.update(dt);
    p.updateCamera(camera, dt, shakeAmp);
    RW.hud.update(dt, p.zone, fb.getDisplay(), kills);
    $('hp-fill').style.width = (p.hp / p.maxHp * 100) + '%'; $('hp-num').textContent = Math.ceil(p.hp);
    renderer.render(scene, camera);
  }
  loop();
  RW.hud.applyLang();
  // test / research hook
  window.__rw = { renderer, camera, scene, player: RW.player, golems, respawnQ, tickRespawn, fb, combat: RW.combat, reset, get kills() { return kills; } };
})();
