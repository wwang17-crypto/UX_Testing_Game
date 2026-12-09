/* Rift heartbeat stones (chapter 2 opener, quest 5): three standing stones in the Wastes wake up after the mine is cleared.
   Press E at a stone: it plays a rhythm (listen), then the player taps it back with left click or Space (answer).
   Three rounds per stone, each a little longer. Judged on the gaps between taps, so the absolute start does not matter.
   Cue modality is the same research variable as the whisper spirits (?hint=):
     both (default) = vibration + stone flash + sound · haptic = vibration only · visual = flash only · none = sound only.
   Every attempt is logged (rhythm_attempt) with the pattern, the taps and the error of each gap. */
(function () {
  const $ = id => document.getElementById(id), C = RW.C;
  const HINT = ['haptic', 'visual', 'none'].includes(new URLSearchParams(location.search).get('hint')) ? new URLSearchParams(location.search).get('hint') : 'both';
  const cueHaptic = HINT === 'both' || HINT === 'haptic', cueVisual = HINT === 'both' || HINT === 'visual', cueSound = HINT === 'both' || HINT === 'none';
  // beat onsets in ms from the first beat; each stone has its own character
  const STONES = [
    { id: 'h1', want: [-46, -98], pats: [[0, 300, 1000, 1300], [0, 300, 1000, 1300, 2000, 2300], [0, 260, 800, 1060, 1600, 1860, 2400]] },          // lub-dub
    { id: 'h2', want: [112, 42], pats: [[0, 500, 750, 1250], [0, 250, 750, 1000, 1500], [0, 250, 500, 1000, 1250, 1750, 2000]] },                  // off-beat
    { id: 'h3', want: [-118, 84], pats: [[0, 700, 1200, 1500], [0, 600, 1000, 1300, 1500, 1700], [0, 800, 1400, 1800, 2100, 2300, 2450, 2600]] }   // quickening
  ];
  const st = { solved: [] };
  let scene, promptOn = false, cur = null; // cur = the puzzle in progress
  const awake = () => RW.quests.state.stage >= 4;
  const near = () => { const p = RW.player; if (p.inside || p.dungeon || p.dead) return null; return STONES.find(s => Math.hypot(s.x - p.x, s.z - p.z) < 3.2) || null; };

  function spot(x, z) { // nearest clear patch of normal ground to the wanted place
    for (let r = 0; r < 40; r += 2) for (let a = 0; a < 6.28; a += 0.5) {
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (Math.abs(px) > C.LIMIT - 10 || Math.abs(pz) > C.LIMIT - 10 || RW.getZone(px, pz) !== 'normal') continue;
      if (RW.colliders.some(b => px > b.x0 - 3 && px < b.x1 + 3 && pz > b.z0 - 3 && pz < b.z1 + 3)) continue;
      return [px, pz];
    }
    return [x, z];
  }
  function build(s) {
    scene = s; const a = RW.asset('prop_heartstone');
    for (const o of STONES) {
      [o.x, o.z] = spot(o.want[0], o.want[1]); const y = RW.heightAt(o.x, o.z);
      o.sp = a ? RW.sprite.make(a.u, 2.8, a.w / a.h, 1, true) : RW.sprite.make(RW.art.paint(10, 16, '#2a1608', T => { T.P(1, 1, 8, 15, '#8a8a90'); T.P(3, 6, 4, 3, '#e02848'); }, 1), 2.8, 10 / 16);
      o.sp.root.position.set(o.x, y, o.z); scene.add(o.sp.root);
      o.light = new THREE.PointLight(0xff3050, 0, 9); o.light.position.set(o.x, y + 1.6, o.z + 0.6); scene.add(o.light);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.1, 40), new THREE.MeshBasicMaterial({ color: 0xff5070, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(o.x, y + 0.08, o.z); scene.add(ring); o.ring = ring; o.ringT = 9;
      RW.colliders.push({ x0: o.x - 0.6, x1: o.x + 0.6, z0: o.z - 0.35, z1: o.z + 0.35 });
    }
  }
  // one visible / audible / felt beat of the stone
  function beat(o, i, n) {
    if (cueHaptic) RW.combat.fb.OnRhythmBeat(i, n);
    if (cueSound) RW.audio.beat(i % 2 === 0);
    if (cueVisual) { o.flash = 1; o.ringT = 0; RW.sprite.flash(o.sp, 0x701828); dots(i + 1, 'cue'); }
  }
  function dots(lit, cls) {
    if (!cur) return; const n = cur.pat.length;
    $('hs-dots').innerHTML = Array.from({ length: n }, (_, i) => '<i class="' + (i < lit ? cls : '') + '"></i>').join('');
  }
  function ui(msgKey) {
    const T = RW.t, el = $('hsui'); if (!cur) { el.hidden = true; return; }
    el.hidden = false;
    $('hs-title').textContent = T('hs_title') + ' · ' + T('hs_' + cur.o.id) + ' · ' + T('hs_round').replace('{r}', cur.round + 1).replace('{n}', cur.o.pats.length);
    $('hs-msg').textContent = T(msgKey);
  }
  function start(o) {
    const p = RW.player; p.frozen = true; RW.combat.reset();
    cur = { o, round: 0, phase: 'intro', t: 0, t0: performance.now(), taps: [], tries: 0, hp: p.hp }; cur.pat = o.pats[0];
    RW.rec.log('rhythm_start', { stone: o.id, hint: HINT });
    ui('hs_listen'); dots(0);
  }
  function stop(done) {
    if (!cur) return; RW.player.frozen = false;
    if (!done) RW.rec.log('rhythm_quit', { stone: cur.o.id, round: cur.round });
    cur = null; ui();
  }
  function listen() { cur.phase = 'listen'; cur.t = 0; cur.t0 = performance.now(); cur.next = 0; cur.taps = []; ui('hs_listen'); dots(0); }
  // player input during the answer phase (left click / Space)
  function tap() {
    if (!cur) return false;
    if (cur.phase !== 'answer') return true; // swallow clicks while the stone plays
    const now = performance.now(); cur.taps.push(now); cur.last = now;
    if (cueHaptic) RW.combat.fb.OnRhythmTap(cur.taps.length);
    RW.audio.tick(); dots(cur.taps.length, 'tap'); cur.o.flash = Math.max(cur.o.flash || 0, 0.35);
    if (cur.taps.length >= cur.pat.length) judge();
    return true;
  }
  function judge() {
    const pat = cur.pat, taps = cur.taps.map(t => t - cur.taps[0]), err = [];
    let pass = taps.length === pat.length;
    for (let i = 1; i < pat.length; i++) {
      const want = pat[i] - pat[i - 1], got = i < taps.length ? taps[i] - taps[i - 1] : null;
      const e = got === null ? null : Math.round(got - want); err.push(e);
      if (e === null || Math.abs(e) > Math.max(80, 0.3 * want)) pass = false;
    }
    const valid = err.filter(e => e !== null), mean = valid.length ? Math.round(valid.reduce((a, e) => a + Math.abs(e), 0) / valid.length) : null;
    cur.tries++;
    RW.rec.log('rhythm_attempt', { stone: cur.o.id, round: cur.round, try: cur.tries, hint: HINT, pattern: pat, taps: taps.map(Math.round), ivErr: err, meanErr: mean, pass });
    cur.phase = 'result'; cur.t = 0; cur.t0 = performance.now(); cur.pass = pass;
    if (pass) { RW.audio.perfect(); dots(pat.length, 'ok'); ui(mean !== null && mean < 45 ? 'hs_perfect' : 'hs_good'); }
    else { RW.audio.buzz(); dots(cur.taps.length, 'bad'); ui(taps.length < pat.length ? 'hs_short' : 'hs_miss'); }
  }
  function solve(o) {
    st.solved.push(o.id); const R = RW.rpg;
    RW.rec.log('rhythm_solved', { stone: o.id, n: st.solved.length, hint: HINT });
    RW.combat.fb.OnReward(); RW.audio.reward(); RW.fx.sparks(new THREE.Vector3(o.x, RW.heightAt(o.x, o.z) + 1.6, o.z), { x: 0, z: 0 }, 40);
    R.gold += 60; R.addXp(60, RW.t('hs_solved').replace('{n}', st.solved.length).replace('{t}', STONES.length));
    setTimeout(() => RW.quests.say('hs_voice_' + o.id, 'mira_voice', 9), 700);
    RW.quests.onStone(); R.render(); R.save();
  }
  function update(dt) {
    const p = RW.player, T = RW.t, now = performance.now() / 1000;
    for (const o of STONES) { // idle glow: dormant = dark, awake = slow heartbeat, solved = steady
      const solved = st.solved.includes(o.id), hb = Math.pow(Math.max(0, Math.sin(now * 2.4 + o.x)), 12);
      o.flash = Math.max(0, (o.flash || 0) - dt * 4);
      o.light.intensity = !awake() ? 0 : solved ? 0.9 : 0.4 + hb * 1.2 + o.flash * 2.5;
      o.ringT += dt; const k = Math.min(1, o.ringT / 0.6); o.ring.scale.setScalar(1 + k * 2.5); o.ring.material.opacity = (1 - k) * 0.8;
    }
    // prompt
    const o = !cur && near();
    if (o) { RW.rpg.prompt(st.solved.includes(o.id) ? T('p_stone_done') : awake() ? T('p_stone') : T('p_stone_dormant')); promptOn = true; }
    else if (promptOn) { RW.rpg.prompt(null); promptOn = false; }
    if (!cur) return;
    if (p.dead) return stop(false);
    if (p.hp < cur.hp) { stop(false); RW.rpg.toast(RW.t('hs_hurt')); return; } // a monster got you: let go of the stone and fight
    cur.t = performance.now() - cur.t0; // wall-clock time: slow motion and hit-stop must not bend the rhythm
    if (cur.phase === 'intro' && cur.t > 900) listen();
    else if (cur.phase === 'listen') {
      const pat = cur.pat;
      while (cur.next < pat.length && cur.t >= pat[cur.next]) { beat(cur.o, cur.next, pat.length); cur.next++; }
      if (cur.next >= pat.length && cur.t > pat[pat.length - 1] + 700) { cur.phase = 'answer'; cur.t = 0; cur.t0 = performance.now(); cur.taps = []; cur.last = 0; ui('hs_answer'); dots(0); }
    } else if (cur.phase === 'answer') {
      const span = cur.pat[cur.pat.length - 1];
      if (!cur.taps.length && cur.t > 7000) listen(); // nothing tapped: play it again
      else if (cur.taps.length && performance.now() - cur.taps[0] > span + 1500) judge();
    } else if (cur.phase === 'result' && cur.t > 1300) {
      if (!cur.pass) return listen();
      if (cur.round + 1 < cur.o.pats.length) { cur.round++; cur.pat = cur.o.pats[cur.round]; listen(); }
      else { const done = cur.o; stop(true); solve(done); }
    }
  }
  function interact() {
    if (cur) return true;
    const o = near(); if (!o) return false;
    if (!awake()) { RW.rpg.toast(RW.t('hs_dormant')); return true; }
    if (st.solved.includes(o.id)) { RW.quests.say('hs_voice_' + o.id, 'mira_voice', 7); return true; }
    start(o); return true;
  }
  addEventListener('keydown', e => { if (!cur) return; if (e.code === 'Escape') stop(false); if (e.code === 'Space' && !e.repeat) { e.preventDefault(); tap(); } });
  RW.heartstone = {
    build, update, interact, tap, HINT,
    get active() { return !!cur; }, state: () => cur,
    stones: STONES, count: () => st.solved.length, total: () => STONES.length,
    target() { const p = RW.player; let b = null, bd = 1e9; for (const o of STONES) if (!st.solved.includes(o.id)) { const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < bd) { bd = d; b = o; } } return b && { x: b.x, z: b.z }; },
    dump: () => ({ solved: st.solved.slice() }),
    restore(d) { if (d && Array.isArray(d.solved)) st.solved = d.solved.filter(id => STONES.some(s => s.id === id)); }
  };
})();
