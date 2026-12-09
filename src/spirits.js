/* Whisper spirits: 36 small secrets hidden across the overworld (BotW korok seeds, found by feel).
   Hot/cold cue: the nearest unfound spirit within R metres sends pulses that get faster and stronger as you close in.
   The cue channel is a research variable: ?hint=both (default) | haptic | visual | none. A spirit only becomes visible
   in the last few metres; walking into it collects it. Every find is logged with how long the search took. */
(function () {
  const $ = id => document.getElementById(id), C = RW.C;
  const N = 36, R = 22, SEE = 5, GRAB = 1.5;
  const HINT = ['haptic', 'visual', 'none'].includes(new URLSearchParams(location.search).get('hint')) ? new URLSearchParams(location.search).get('hint') : 'both';
  const MILESTONE = { 6: ['u3', 2], 12: ['blink', 2], 24: ['gold', 200], 36: ['gold', 500] };
  const st = { found: [] };
  const list = [];
  let scene, tex, pulseT = 0, cueOn = false, cur = null;

  // seeded positions: spread over the map, away from the village, not inside solid things, at least 24 m apart
  function place() {
    let s = 9173; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const L = C.LIMIT - 12;
    for (let tries = 0; list.length < N && tries < 20000; tries++) {
      const x = (rnd() * 2 - 1) * L, z = (rnd() * 2 - 1) * L;
      if (Math.hypot(x, z) < C.SAFE.r + 8 || Math.hypot(x - C.RIFT.x, z - C.RIFT.z) < 12) continue;
      if (RW.colliders.some(b => x > b.x0 - 1.2 && x < b.x1 + 1.2 && z > b.z0 - 1.2 && z < b.z1 + 1.2)) continue;
      if (list.some(o => Math.hypot(o.x - x, o.z - z) < 24)) continue;
      list.push({ id: list.length, x, z });
    }
  }
  function spriteTex() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,240,1)'); gr.addColorStop(0.35, 'rgba(170,255,220,.85)'); gr.addColorStop(1, 'rgba(120,220,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); g.fillStyle = '#20384a'; g.fillRect(25, 28, 4, 5); g.fillRect(35, 28, 4, 5); // two little eyes
    return new THREE.CanvasTexture(cv);
  }
  function build(s) {
    scene = s; place(); tex = spriteTex();
    for (const o of list) {
      o.sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }));
      o.sp.scale.set(1.1, 1.1, 1); o.y = RW.heightAt(o.x, o.z) + 1; o.sp.position.set(o.x, o.y, o.z); o.sp.visible = false; scene.add(o.sp);
    }
    RW.rec.log('spirits_mode', { hint: HINT, total: list.length });
  }
  function collect(o) {
    o.got = true; o.sp.visible = false; st.found.push(o.id);
    const n = st.found.length, R2 = RW.rpg;
    RW.rec.log('spirit_found', { id: o.id, n, searchS: o.seenAt ? +((performance.now() - o.seenAt) / 1000).toFixed(1) : null, hint: HINT });
    RW.fx.sparks(new THREE.Vector3(o.x, o.y, o.z), { x: 0, z: 0 }, 24); RW.audio.perfect(); RW.combat.fb.OnReward();
    R2.gold += 10; R2.addXp(8, RW.t('sp_found').replace('{n}', n).replace('{t}', list.length));
    const m = MILESTONE[n];
    if (m) { if (m[0] === 'gold') R2.gold += m[1]; else R2.addItem(m[0], m[1]); setTimeout(() => RW.quests.say(n === list.length ? 'sp_all' : 'sp_mile', 'elder', 7), 600); }
    R2.render(); R2.save(); RW.treasure && RW.treasure.render();
  }
  function update(dt) {
    const p = RW.player, fb = RW.combat.fb, off = p.inside || p.dungeon || p.dead;
    let best = null, bd = R;
    if (!off) for (const o of list) if (!o.got) { const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < bd) { bd = d; best = o; } }
    // the spirit itself: fades in over the last few metres, bobs, collected on touch
    const t = performance.now() / 1000;
    for (const o of list) if (!o.got && o.sp.visible) o.sp.visible = false;
    if (best && bd < SEE) {
      const o = best; o.sp.visible = true; o.sp.material.opacity = Math.min(1, (SEE - bd) / 2.5);
      o.sp.position.y = o.y + Math.sin(t * 3) * 0.15; if (bd < GRAB) return collect(o);
    }
    if (best !== cur) { if (best && !best.seenAt) { best.seenAt = performance.now(); RW.rec.log('spirit_detect', { id: best.id, hint: HINT }); } cur = best; }
    // hot / cold pulses: 1.3 s apart at the edge of range, 0.15 s when nearly there
    const el = $('spcue');
    if (!best) { if (cueOn) { el.style.opacity = 0; cueOn = false; } pulseT = 0; return; }
    const k = 1 - bd / R; pulseT -= dt;
    if (pulseT <= 0) {
      pulseT = 1.3 - 1.15 * k;
      if (HINT === 'both' || HINT === 'haptic') { fb.ch.telegraph.level = Math.max(fb.ch.telegraph.level, 0.15 + 0.5 * k); fb.ch.telegraph.ev = 'ev_spirit'; fb._send({ event: 'OnSpiritPulse', channel: 'telegraph', mode: 'pulse', intensity: +(0.15 + 0.5 * k).toFixed(2), freqHz: Math.round(160 + 120 * k), durationMs: 40, proximity: +k.toFixed(2) }); }
      if (HINT === 'both' || HINT === 'visual') { el.style.transition = 'none'; el.style.opacity = 0.3 + 0.7 * k; el.style.transform = 'translateX(-50%) scale(' + (1 + k * 0.5) + ')'; requestAnimationFrame(() => { el.style.transition = 'opacity .35s, transform .35s'; el.style.opacity = 0.15 * k; el.style.transform = 'translateX(-50%) scale(1)'; }); cueOn = true; }
    }
  }
  RW.spirits = {
    build, update, HINT, list,
    count: () => st.found.length, total: () => list.length,
    dump: () => ({ found: st.found.slice() }),
    restore(d) { if (!d || !Array.isArray(d.found)) return; st.found = d.found.filter(i => Number.isInteger(i) && i >= 0 && i < list.length); for (const i of st.found) list[i].got = true; },
    debugNearest() { const p = RW.player; return list.filter(o => !o.got).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; }
  };
})();
