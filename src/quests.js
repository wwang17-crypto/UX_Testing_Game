/* Main quest line (DESIGN_DUNGEON_QUEST.md section 2): Village Elder NPC, quests 1-4, tracker, off-screen arrow, short dialogue box.
   1 harvest a crop and report back · 2 defeat 5 slimes · 3 find the rift (reveals the mine portal) · 4 clear the Rubble Mine.
   After that the tracker shows the best rank per modifier as a replay goal. Saved with the rest of the game (rpg.save). */
(function () {
  const C = RW.C, E = C.ELDER, $ = id => document.getElementById(id);
  const Q = [
    { id: 'q1', type: 'harvest', n: 1, report: true },
    { id: 'q2', type: 'kill', kind: 'slime', n: 5 },
    { id: 'q3', type: 'reach', n: 1 },
    { id: 'q4', type: 'clear', n: 1 },
    { id: 'q5', type: 'stones', n: 3 }   // chapter 2 opener: the heartbeat stones (heartstone.js)
  ];
  const st = { stage: 0, accepted: false, prog: 0, ready: false, best: {}, clears: 0 }; // ready = objective met, waiting to report (q1)
  let elder, mark, markTex = {}, promptOn = false, dlgT = 0;
  const cur = () => Q[st.stage];

  function markTexture(ch, col) {
    if (markTex[ch]) return markTex[ch];
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d');
    g.font = 'bold 54px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 8; g.strokeStyle = '#2a1608'; g.strokeText(ch, 32, 34); g.fillStyle = col; g.fillText(ch, 32, 34);
    return markTex[ch] = new THREE.CanvasTexture(cv);
  }
  function build(scene) {
    const a = RW.asset('npc_elder');
    elder = a ? RW.sprite.make(a.u, 2.1 * C.HERO_SCALE, a.w / a.h, 1, true) : RW.sprite.make(RW.art.paint(16, 24, '#2a1608', T => { T.P(4, 4, 8, 8, '#f0d0a8'); T.P(3, 12, 10, 12, '#8a6a4a'); T.P(4, 9, 8, 6, '#f4f4f4'); }, 1), 2.1, 16 / 24);
    elder.root.position.set(E.x, RW.heightAt(E.x, E.z), E.z); scene.add(elder.root);
    RW.colliders.push({ x0: E.x - 0.5, x1: E.x + 0.5, z0: E.z - 0.4, z1: E.z + 0.2 });
    $('dlg').addEventListener('click', () => { $('dlg').hidden = true; dlgT = 0; }); // click to skip (never force reading)
    addEventListener('keydown', e => { if (e.code === 'Escape') $('dlg').hidden = true; });
    mark = new THREE.Sprite(new THREE.SpriteMaterial({ map: markTexture('!', '#ffd040'), transparent: true, depthTest: false })); mark.scale.set(0.9, 0.9, 1); scene.add(mark);
  }
  const portalOpen = () => st.stage >= 3;
  function say(key, who = 'elder', secs = 9) { const el = $('dlg'); el.innerHTML = '<b>' + RW.t(who) + '</b><br>' + RW.t(key) + '<small class="skip">✕</small>'; el.hidden = false; dlgT = secs; RW.rec.log('dialogue', { key }); }
  function complete() {
    const q = cur(), T = RW.t, xp = C.QUEST_XP[st.stage] || 0;
    RW.rec.log('quest_done', { id: q.id }); RW.combat.fb && RW.combat.fb.OnReward();
    const R = RW.rpg;
    if (q.id === 'q1') { R.gold += 30; R.addItem('u2', 2); }
    if (q.id === 'q2') RW.shop.grant('w2');
    if (q.id === 'q3') R.addItem('home', 1);
    if (q.id === 'q4') { R.gold += 150; R.addItem('blink', 2); }
    if (q.id === 'q5') { R.gold += 200; setTimeout(() => RW.treasure.give('t9', 'q5'), 1200); }
    st.stage++; st.prog = 0; st.ready = false; st.accepted = st.stage > 0; // later quests start right away
    R.addXp(xp, T('q_done').replace('{q}', T(q.id + '_t')));
    if (q.id === 'q1') say('dlg_q2'); if (q.id === 'q2') say('dlg_q3'); if (q.id === 'q3') say('dlg_q4'); if (q.id === 'q4') { setTimeout(() => say(st.foreman === 'spared' ? 'dlg_end_spared' : 'dlg_end_killed'), 6000); setTimeout(() => say('dlg_q5', 'elder', 11), 16000); }
    if (q.id === 'q5') setTimeout(() => say('dlg_q5_end', 'elder', 12), 10500);
    R.render();
  }
  function advance(n = 1) {
    const q = cur(); if (!q || !st.accepted || st.ready) return;
    st.prog = Math.min(q.n, st.prog + n);
    if (st.prog >= q.n) { if (q.report) { st.ready = true; RW.rpg.toast(RW.t('q_report')); } else complete(); }
    RW.rpg.render();
  }
  // hooks from the rest of the game
  function onKill(kind) { const q = cur(); if (q && q.type === 'kill' && q.kind === kind) advance(); }
  function onStone() { const q = cur(); if (q && q.type === 'stones') advance(); }
  function onHarvest() { const q = cur(); if (q && q.type === 'harvest') advance(); }
  function onDungeonClear(rank, affix, foreman) {
    st.clears++; if (foreman && !st.foreman) st.foreman = foreman; // the first choice is the one the story remembers
    const order = 'CBAS', prev = st.best[affix]; let first = false;
    if (!prev || order.indexOf(rank) > order.indexOf(prev)) st.best[affix] = rank;
    const q = cur(); if (q && q.type === 'clear') { first = true; complete(); }
    RW.rpg.render(); return first;
  }
  function interact() {
    const p = RW.player; if (p.inside || p.dungeon || Math.hypot(p.x - E.x, p.z - E.z) > 3) return false;
    const q = cur();
    if (!q) say(st.foreman === 'spared' ? 'dlg_end_spared' : st.foreman ? 'dlg_end_killed' : 'dlg_end');
    else if (!st.accepted) { st.accepted = true; say('dlg_q1'); RW.rec.log('quest_accept', { id: q.id }); RW.rpg.render(); }
    else if (st.ready) complete();
    else say('dlg_' + q.id + '_hint');
    return true;
  }
  // world-space target for the off-screen arrow
  function target() {
    const q = cur(), p = RW.player;
    if (!q) return null;
    if (!st.accepted || st.ready) return { x: E.x, z: E.z };
    if (q.type === 'harvest') return { x: C.HOUSE.x, z: C.HOUSE.z + 1.6 };
    if (q.type === 'kill') { let best = null, bd = 1e9; for (const g of RW.combat.golems) if (!g.dead && g.kind === q.kind) { const d = Math.hypot(g.x - p.x, g.z - p.z); if (d < bd) { bd = d; best = g; } } return best && { x: best.x, z: best.z }; }
    if (q.type === 'stones') return RW.heartstone.target();
    return { x: C.RIFT.x, z: C.RIFT.z };
  }
  const v = new THREE.Vector3();
  function update(dt, camera) {
    const p = RW.player, q = cur(), T = RW.t;
    // elder marker: ! = new quest, ? = ready to report
    mark.visible = !p.inside && !p.dungeon && (!st.accepted || st.ready);
    if (mark.visible) { mark.material.map = markTexture(st.ready ? '?' : '!', st.ready ? '#7ae07a' : '#ffd040'); mark.position.set(E.x, RW.heightAt(E.x, E.z) + 3.8 + Math.sin(performance.now() / 250) * 0.12, E.z); }
    if (q && q.type === 'reach' && st.accepted && Math.hypot(p.x - C.RIFT.x, p.z - C.RIFT.z) < C.RIFT.r + 6) advance();
    const near = !p.inside && !p.dungeon && !p.dead && Math.hypot(p.x - E.x, p.z - E.z) < 3;
    if (near) { RW.rpg.prompt(T('p_elder')); promptOn = true; } else if (promptOn) { RW.rpg.prompt(null); promptOn = false; }
    if (dlgT > 0 && (dlgT -= dt) <= 0) $('dlg').hidden = true;
    // tracker
    let h = '';
    if (q) {
      const obj = !st.accepted ? T('q_talk') : st.ready ? T('q_report') : T(q.id + '_o') + (q.n > 1 ? ' ' + st.prog + '/' + q.n : '') + (q.type === 'clear' && RW.rpg.lvl < 4 ? ' · ' + T('q_need_lv') : '');
      h = '<b>' + T(q.id + '_t') + '</b><br>' + obj;
    } else {
      h = '<b>' + T('q_free_t') + '</b><br>' + ['none', 'noise', 'speed', 'blind'].map(a => T('affix_' + a) + ' ' + (st.best[a] || '-')).join(' · ');
    }
    if ($('quest').innerHTML !== h) $('quest').innerHTML = h;
    // off-screen arrow (hidden indoors / in the dungeon)
    const tg = !p.inside && !p.dungeon && target(), ar = $('qarrow');
    if (!tg) { ar.hidden = true; return; }
    v.set(tg.x, RW.heightAt(tg.x, tg.z) + 1, tg.z).project(camera);
    const dist = Math.round(Math.hypot(tg.x - p.x, tg.z - p.z));
    if (dist < 4) { ar.hidden = true; return; }
    let sx = v.x, sy = v.y; const behind = v.z > 1; if (behind) { sx = -sx; sy = -sy; }
    const on = !behind && Math.abs(sx) < 0.85 && Math.abs(sy) < 0.8;
    if (on) { ar.hidden = true; return; } // target already on screen: the arrow would only cover it
    if (!on) { const k = 1 / Math.max(Math.abs(sx) / 0.85, Math.abs(sy) / 0.8, 1e-3); sx *= k; sy *= k; } // push onto the screen edge
    ar.hidden = false; ar.style.left = ((sx + 1) / 2 * innerWidth) + 'px'; ar.style.top = ((1 - sy) / 2 * innerHeight) + 'px';
    const ang = Math.atan2(sx * innerWidth, sy * innerHeight) * 180 / Math.PI; // clockwise from screen-up
    ar.innerHTML = '<i style="transform:rotate(' + (on ? 180 : ang) + 'deg)">▲</i><span>' + dist + 'm</span>';
  }
  function dump() { return { stage: st.stage, accepted: st.accepted, prog: st.prog, ready: st.ready, best: st.best, clears: st.clears, tutDodge: !!st.tutDodge, foreman: st.foreman || null, deaths: st.deaths || 0, causes: st.causes || {} }; }
  function restore(d) {
    if (!d) return; const n = v => Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;
    st.stage = Math.min(Q.length, n(d.stage)); st.accepted = !!d.accepted; st.prog = n(d.prog); st.ready = !!d.ready; st.clears = n(d.clears); st.tutDodge = !!d.tutDodge; st.foreman = ['spared', 'killed'].includes(d.foreman) ? d.foreman : null; st.deaths = n(d.deaths); st.causes = {}; if (d.causes) for (const k in d.causes) st.causes[k] = n(d.causes[k]);
    st.best = {}; if (d.best) for (const k of ['none', 'noise', 'speed', 'blind']) if ('SABC'.includes(d.best[k]) && d.best[k]) st.best[k] = d.best[k];
  }
  // death as story (Hades): when the hero falls, the elder (or the rift) speaks; the line depends on what killed them and how often
  const CAUSE = { slime: 'slime', bat: 'bat', skeleton: 'skeleton', goblin: 'goblin', golem: 'golem', boss_swing: 'boss', boss_slam: 'boss', cart: 'cart', mine: 'mine' };
  function onDeath(src) {
    st.deaths = (st.deaths || 0) + 1; st.causes = st.causes || {}; const c = CAUSE[src] || 'other'; st.causes[c] = (st.causes[c] || 0) + 1;
    const n = st.deaths, k = ({ 1: 'death_first', 5: 'death_5', 10: 'death_10', 25: 'death_25' })[n] || (st.causes[c] >= 3 && st.causes[c] % 3 === 0 ? 'death_' + c + '_again' : 'death_' + c + '_' + (n % 2));
    RW.rec.log('death_story', { n, cause: c, line: k });
    setTimeout(() => say(RW.I18N.en[k] ? k : 'death_other_' + (n % 2), RW.player.dungeon ? 'rift_voice' : 'elder', 7), 400);
    RW.rpg.save();
  }
  RW.quests = { build, update, interact, onDeath, say, onStone, onKill, onHarvest, onDungeonClear, portalOpen, dump, restore, state: st };
})();
