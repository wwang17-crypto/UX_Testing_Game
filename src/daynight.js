/* Day / night cycle. One game day lasts C.DAYNIGHT.len real seconds (default 8 min, 1 game hour = 20 s); the game starts at 08:00.
   terrain.applyEnv reads RW.daynight.night (0 = day, 1 = full night) to darken the light and fog outdoors; rooms and the mine are unaffected.
   Night (19:00 - 05:00): overworld skeletons hit 1.5x harder and glow red so you can spot them in the dark (golem.js dmgMul).
   The hour is part of the save (rpg.save: dn) and is written every SAVE_EVERY s and when the page closes; ?hour=21 overrides it (for tests).
   Logs day_night { night: true|false, hour }. */
(function () {
  const D = RW.C.DAYNIGHT, $ = id => document.getElementById(id), qh = new URLSearchParams(location.search).get('hour');
  const st = { hour: qh !== null && isFinite(+qh) ? ((+qh % 24) + 24) % 24 : D.start, isNight: null };
  // darkness by hour: dusk 17:00 -> 19:30, dawn 04:30 -> 07:00
  const dark = h => h >= 19.5 || h < 4.5 ? 1 : h >= 17 ? (h - 17) / 2.5 : h >= 7 ? 0 : 1 - (h - 4.5) / 2.5;
  const nightAt = h => h >= D.nightFrom || h < D.nightTo;
  let shown = '', saveT = 0; const SAVE_EVERY = 15;
  function update(dt) {
    st.hour = (st.hour + dt * 24 / D.len) % 24;
    if ((saveT += dt) >= SAVE_EVERY) { saveT = 0; RW.rpg.save(); }
    const n = nightAt(st.hour);
    if (n !== st.isNight) {
      if (st.isNight !== null) { RW.rpg.toast(RW.t(n ? 'dn_night' : 'dn_day')); RW.rec.log('day_night', { night: n, hour: +st.hour.toFixed(2) }); }
      st.isNight = n;
    }
    const nf = RW.daynight.night, p = RW.player, out = !p.inside && !p.dungeon;
    if (p.light) { p.light.intensity = 1.3 + (out ? 0.7 * nf : 0); p.light.distance = 10 + (out ? 2 * nf : 0); } // the hero's lantern matters at night
    // night skeletons glow red (only when no hit flash is playing)
    const g = RW.combat.golems; if (g) for (const m of g) if (m.kind === 'skeleton' && !m.dead && m.sp && !(m.sp.flash > 0)) { const r = st.isNight && !m.dungeon ? nf : 0; m.sp.mat.emissive.setRGB(0.45 * r, 0.05 * r, 0.05 * r); }
    if (RW.house3d && RW.house3d.update) RW.house3d.update(dt, nf); // chimney smoke, windows glow at night
    const veil = $('nightveil'); if (veil) veil.style.opacity = (out ? nf : 0).toFixed(3); // blue multiply veil over the 3D view
    const hh = Math.floor(st.hour), mm = Math.floor((st.hour - hh) * 6) * 10, txt = (n ? '🌙 ' : '☀️ ') + String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0') + (n ? ' · ' + RW.t('dn_skel') : '');
    if (txt !== shown) { const el = $('clock'); if (el) { el.textContent = txt; el.classList.toggle('night', n); } shown = txt; }
  }
  RW.daynight = {
    update, get hour() { return st.hour; }, set hour(h) { st.hour = ((h % 24) + 24) % 24; },
    get night() { return dark(st.hour); }, get isNight() { return nightAt(st.hour); },
    dump: () => ({ hour: +st.hour.toFixed(3) }),
    restore(d) { if (qh === null && d && Number.isFinite(d.hour)) st.hour = ((d.hour % 24) + 24) % 24; }
  };
  addEventListener('pagehide', () => RW.rpg && RW.rpg.save());
})();
