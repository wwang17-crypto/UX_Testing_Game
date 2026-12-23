/* Fishing: inside the fishing lodge (fishery.js), stand on the pond's shore or the pier and press E (rear side button in UX test) to cast.
   Wait -> a few nibbles (weak cue, hooking now scares the fish) -> the bite (strong cue) -> hook inside the bite window -> reel -> catch.
   How you hook and reel depends on the input mode (RW.hw):
     mouse (UX test off): left click / Space hooks, reeling is automatic.
     UX test · immersion: front side button hooks; the bite and every tug of the reel are felt through the mouse (haptic bridge).
     UX test · click:     no haptics. Hold the main buttons (ADC press depth) and press the front side button to hook,
                          and keep them held while reeling: let go and the line snaps.
   Cue modality follows ?hint= like the spirits and heartbeat stones: both (default) | haptic | visual | none (= sound only).
   Every cast is logged: fish_cast, fish_nibble, fish_bite, fish_hook (reaction time and result), fish_caught. */
(function () {
  const $ = id => document.getElementById(id), C = RW.C;
  const HINT = ['haptic', 'visual', 'none'].includes(new URLSearchParams(location.search).get('hint')) ? new URLSearchParams(location.search).get('hint') : 'both';
  const cueHaptic = HINT === 'both' || HINT === 'haptic', cueVisual = HINT === 'both' || HINT === 'visual', cueSound = HINT === 'both' || HINT === 'none';
  // Click mode needs ADC held + side button, so its bite window is wider.
  const CLICK_WIN = 1.5;
  // [id, chance, size cm min-max, gold, xp, bite window s, reel s]
  const FISH = [
    ['f1', 0.50, [8, 15], 6, 4, 1.0, 0.7],
    ['f2', 0.30, [25, 45], 14, 10, 0.9, 1.1],
    ['f3', 0.13, [30, 55], 30, 20, 0.8, 1.5],
    ['f4', 0.06, [60, 110], 60, 40, 0.7, 2.0],
    ['f5', 0.01, [70, 90], 200, 100, 0.6, 2.6]
  ];
  const st = { caught: {} }; // id -> { n, best }
  let scene, bob, line, ring, jump = null, promptOn = false, cur = null;
  const mode = () => RW.hw && RW.hw.ux ? RW.hw.mode : 'mouse';
  const adcHeld = () => !!(RW.hw && RW.hw.adcHeld && RW.hw.adcHeld());

  // nearest pond water within reach of the hero (water = the slow zones), preferring the cursor direction
  function waterSpot() {
    const p = RW.player; if (!p.fishery || p.dead || RW.fishery.busy) return null;
    const dirs = [p.aimFace]; for (let k = 0; k < 16; k++) dirs.push(k / 16 * Math.PI * 2);
    for (const a of dirs) for (const r of [2.5, 3.5, 4.5]) {
      const x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r;
      if (RW.fishery.isWater(x, z)) { // cast a little further in, if that is still water
        const x2 = p.x + Math.sin(a) * (r + 2), z2 = p.z + Math.cos(a) * (r + 2);
        return RW.fishery.isWater(x2, z2) ? { x: x2, z: z2, a } : { x, z, a };
      }
    }
    return null;
  }
  function build(s) {
    scene = s;
    bob = new THREE.Group();
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshLambertMaterial({ color: 0xe02020, emissive: 0x400000 }));
    const bot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xffffff }));
    top.scale.y = 0.8; bob.add(top, bot); bob.visible = false; scene.add(bob);
    line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xf0f0f0, transparent: true, opacity: 0.8 }));
    line.frustumCulled = false; line.visible = false; scene.add(line);
    ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.45, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; scene.add(ring); ring.t = 9;
  }
  function splash(big) { ring.position.set(bob.position.x, cur.wy + 0.05, bob.position.z); ring.t = 0; ring.big = big; }
  function msg(key) { const el = $('fishui'); if (!key) { el.hidden = true; return; } el.hidden = false; el.textContent = RW.t(key); }
  function pick() { let r = Math.random(); for (const f of FISH) { if ((r -= f[1]) <= 0) return f; } return FISH[0]; }

  function cast(w) {
    const p = RW.player; p.frozen = true; RW.combat.reset(); p.pose = 'fish';
    p.face = w.a; p.sp.facing = Math.sin(w.a) >= 0 ? 1 : -1;
    const f = pick();
    cur = { phase: 'wait', t: 0, x: w.x, z: w.z, wy: 0.18, fish: f, nibbles: Math.floor(Math.random() * 4), biteAt: 0, mode: mode() };
    cur.wait = 2 + Math.random() * 4; // seconds until the first nibble (or the bite)
    bob.position.set(w.x, cur.wy, w.z); bob.visible = true; line.visible = true;
    RW.audio.dodge(); splash(false);
    RW.rec.log('fish_cast', { mode: cur.mode, hint: HINT, x: +w.x.toFixed(1), z: +w.z.toFixed(1) });
    msg(cur.mode === 'click' ? 'fi_wait_click' : 'fi_wait');
  }
  function end(key, toastKey) {
    const p = RW.player; p.frozen = false; p.pose = null; bob.visible = false; line.visible = false; cur = null; msg(null);
    if (toastKey) RW.rpg.toast(RW.t(toastKey));
  }
  function nibble() {
    RW.rec.log('fish_nibble', { mode: cur.mode, left: cur.nibbles });
    if (cueHaptic) RW.combat.fb.OnFishNibble();
    if (cueVisual) cur.twitch = 0.25;
    if (cueSound) RW.audio.tick();
  }
  function bite() {
    cur.phase = 'bite'; cur.t = 0; cur.biteAt = performance.now();
    cur.win = cur.fish[5] * (cur.mode === 'click' ? CLICK_WIN : 1);
    RW.rec.log('fish_bite', { mode: cur.mode, hint: HINT, fish: cur.fish[0], window: +cur.win.toFixed(2) });
    if (cueHaptic) RW.combat.fb.OnFishBite();
    if (cueVisual) { cur.dunk = cur.win; splash(true); msg('fi_bite'); }
    if (cueSound) RW.audio.splash();
  }
  // hook / reel input. opts.adc: the click-mode modifier is held
  function action(opts = {}) {
    if (!cur) return false;
    const needAdc = cur.mode === 'click';
    if (cur.phase === 'reel') return true;
    if (needAdc && !opts.adc) { RW.rec.log('fish_hook', { mode: cur.mode, result: 'no_adc', phase: cur.phase }); msg('fi_need_adc'); return true; }
    if (cur.phase === 'wait') { RW.rec.log('fish_hook', { mode: cur.mode, result: 'early', fish: cur.fish[0] }); RW.audio.buzz(); end(null, 'fi_early'); return true; }
    if (cur.phase === 'bite') {
      const rt = Math.round(performance.now() - cur.biteAt);
      RW.rec.log('fish_hook', { mode: cur.mode, hint: HINT, result: 'hooked', rt, fish: cur.fish[0] });
      cur.phase = 'reel'; cur.t = 0; cur.tug = 0; cur.dunk = 0; RW.audio.whoosh(2); msg(needAdc ? 'fi_reel_click' : 'fi_reel');
    }
    return true;
  }
  function catchIt() {
    const f = cur.fish, size = Math.round(f[2][0] + Math.random() * (f[2][1] - f[2][0])), R = RW.rpg;
    const rec = st.caught[f[0]] || (st.caught[f[0]] = { n: 0, best: 0 }), first = !rec.n, best = size > rec.best;
    rec.n++; if (best) rec.best = size;
    RW.rec.log('fish_caught', { mode: cur.mode, fish: f[0], size, first });
    RW.combat.fb.OnReward(); RW.audio.reward(); RW.fx.sparks(new THREE.Vector3(bob.position.x, cur.wy + 0.3, bob.position.z), { x: 0, z: 0 }, 20);
    // the fish leaps out of the water to the hero
    const a = RW.asset('icon_fish' + f[0].slice(1));
    if (a) { const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.TextureLoader().load(a.u), transparent: true, depthWrite: false })); spr.scale.set(1.2 * a.w / a.h, 1.2, 1); scene.add(spr); jump = { spr, t: 0, from: bob.position.clone(), to: new THREE.Vector3(RW.player.x, RW.player.y + 1.6 * C.HERO_SCALE, RW.player.z) }; }
    R.gold += f[3]; R.addXp(f[4], RW.t('fi_caught').replace('{f}', RW.t('fish_' + f[0])).replace('{s}', size) + (best && !first ? ' · ' + RW.t('fi_best') : ''));
    if (f[0] === 'f5' && first) setTimeout(() => RW.quests.say('fi_koi', 'elder', 9), 1500);
    end(); R.render(); R.save(); RW.treasure && RW.treasure.render(); RW.fishery.drawBoard();
  }
  function update(dt) {
    const p = RW.player, now = performance.now() / 1000;
    // splash ring and the leaping fish run even after the cast is over
    ring.t += dt; const k = Math.min(1, ring.t / 0.6); ring.scale.setScalar(1 + k * (ring.big ? 4 : 2)); ring.material.opacity = (1 - k) * 0.8;
    if (jump) { jump.t += dt; const u = Math.min(1, jump.t / 0.7); jump.spr.position.lerpVectors(jump.from, jump.to, u); jump.spr.position.y += Math.sin(u * Math.PI) * 2.5; if (u >= 1) { scene.remove(jump.spr); jump.spr.material.map.dispose(); jump.spr.material.dispose(); jump = null; } }
    if (!cur) {
      const w = !p.frozen && waterSpot();
      if (w) { RW.rpg.prompt(RW.t(mode() === 'mouse' ? 'p_fish' : 'p_fish_ux')); promptOn = true; } else if (promptOn) { RW.rpg.prompt(null); promptOn = false; }
      return;
    }
    if (promptOn) { RW.rpg.prompt(null); promptOn = false; }
    if (p.dead) return end();
    if (p.hp < (cur.hp ?? (cur.hp = p.hp))) { RW.rec.log('fish_hook', { mode: cur.mode, result: 'hurt' }); return end(null, 'fi_hurt'); }
    cur.t += dt;
    // bobber: gentle bob, twitch on a nibble, pulled under on the bite, thrashing while reeling
    let y = cur.wy + Math.sin(now * 2.5) * 0.04;
    if (cur.twitch > 0) { cur.twitch -= dt; y -= Math.sin(cur.twitch / 0.25 * Math.PI) * 0.12; }
    if (cur.dunk > 0) y -= 0.3;
    if (cur.phase === 'reel') y -= 0.15 + Math.random() * 0.1;
    bob.position.y = y;
    const HS = C.HERO_SCALE, tipX = p.x + p.sp.facing * 1.04 * HS, tipY = p.y + 1.61 * HS, pos = line.geometry.attributes.position; // rod tip of the hero_fish art (sprite leans back 0.3 rad)
    pos.setXYZ(0, tipX, tipY, p.z - 0.5 * HS); pos.setXYZ(1, bob.position.x, y + 0.1, bob.position.z); pos.needsUpdate = true;
    if (cur.phase === 'wait' && cur.t >= cur.wait) {
      if (cur.nibbles > 0) { cur.nibbles--; nibble(); cur.t = 0; cur.wait = 0.6 + Math.random() * 1.2; }
      else bite();
    } else if (cur.phase === 'bite' && cur.t >= cur.win) {
      RW.rec.log('fish_hook', { mode: cur.mode, hint: HINT, result: 'late', fish: cur.fish[0] }); end(null, 'fi_late');
    } else if (cur.phase === 'reel') {
      if (cur.mode === 'click' && !adcHeld() && cur.t > 0.15) { RW.rec.log('fish_hook', { mode: cur.mode, result: 'snap', fish: cur.fish[0], at: +cur.t.toFixed(2) }); RW.audio.buzz(); return end(null, 'fi_snap'); }
      cur.tug -= dt;
      if (cur.tug <= 0) { cur.tug = 0.18 + Math.random() * 0.2; if (cueHaptic) RW.combat.fb.OnFishTug(0.35 + Math.random() * 0.4); splash(false); }
      if (cur.t >= cur.fish[6]) catchIt();
    }
  }
  function interact() {
    if (cur) { if (cur.phase === 'wait') { RW.rec.log('fish_hook', { mode: cur.mode, result: 'reel_in' }); end(); } return true; } // E while waiting: reel the line back in
    const w = waterSpot(); if (!w) return false;
    cast(w); return true;
  }
  addEventListener('keydown', e => { if (!cur) return; if (e.code === 'Escape') { RW.rec.log('fish_hook', { mode: cur.mode, result: 'quit' }); end(); } if (e.code === 'Space' && !e.repeat && cur.mode !== 'click') { e.preventDefault(); action(); } });
  RW.fishing = {
    build, update, interact, action, HINT, FISH, quit: () => { if (cur) { RW.rec.log('fish_hook', { mode: cur.mode, result: 'quit' }); end(); } },
    get active() { return !!cur; }, state: () => cur,
    kinds: () => Object.keys(st.caught).length, total: () => FISH.length,
    dump: () => ({ caught: st.caught }),
    restore(d) { st.caught = {}; if (d && d.caught) for (const f of FISH) { const r = d.caught[f[0]]; if (r && r.n > 0) st.caught[f[0]] = { n: Math.floor(r.n) || 1, best: Math.floor(r.best) || 0 }; } }
  };
})();
