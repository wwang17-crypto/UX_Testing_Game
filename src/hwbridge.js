/* "UX test" mode: talks to the local haptic bridge (haptic_bridge.py, ws://127.0.0.1:8787) that drives the X4 Superstrike.
   When ticked: front side button (Forward, button 4) = attack, rear side button (Back, button 3) = talk / harvest,
   left/right buttons are inert in the world, and haptic events are forwarded to the bridge. Unticked: normal mouse, nothing is sent.
   Mode (dropdown next to the tick): 'immersion' = as above; 'click' = the front button is the only combat button
   (tap = roll then attack, hold 1 s = ultimate: hits every monster around the hero) and no haptics are sent. */
(function () {
  const URL = 'ws://127.0.0.1:8787', KEY = 'rw_uxtest', MKEY = 'rw_uxmode', $ = id => document.getElementById(id);
  const HOLD_MS = 1000, DEBOUNCE_MS = 120, ULT_DMG = 60, ULT_RADIUS = 22, ULT_CD = 5; // ultimate: damage per monster, reach (world units), cooldown (s)
  let ws = null, state = 'off', retry = 0, holdT = 0, held = false, ultAt = -99, lastUp = -9e9, skipUp = false, evLog = []; // state: off | connecting | on
  const hw = RW.hw = {
    ux: false, mode: 'immersion', // mode: immersion | click
    // gameplay action for a mouse button: 0 = attack, 2 = interact, -1 = ignore (side buttons are remapped in UX test mode)
    map(b) { return hw.ux ? (b === 4 && hw.mode === 'immersion' ? 0 : b === 3 ? 2 : -1) : b; },
    send(p) { if (hw.ux && hw.mode === 'immersion' && ws && ws.readyState === 1) ws.send(JSON.stringify(Object.assign({ type: 'haptic' }, p))); },
    set(v) {
      hw.ux = !!v; try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) { }
      if (hw.ux) { history.pushState({ rw: 1 }, ''); connect(); } else { clearTimeout(retry); if (ws) { try { ws.send('{"type":"stop"}'); } catch (e) { } ws.close(); } ws = null; state = 'off'; }
      show();
    }
  };
  function connect() {
    if (!hw.ux || ws) return; state = 'connecting'; show();
    try { ws = new WebSocket(URL); } catch (e) { ws = null; return again(); }
    ws.onopen = () => { state = 'on'; show(); };
    ws.onmessage = e => { try { const m = JSON.parse(e.data); if (m.type === 'status') hw.info = m; show(); } catch (x) { } };
    ws.onclose = () => { ws = null; state = 'connecting'; show(); again(); };
    ws.onerror = () => { };
  }
  // --- click mode: the front side button is the only combat button ---
  const canFight = () => $('overlay').hidden && !RW.player.dead;
  function ultimate() {
    const now = performance.now() / 1000, C = RW.combat; if (now - ultAt < ULT_CD) return; ultAt = now;
    const p = RW.player; let kill = false;
    for (const g of C.extra ? C.golems.concat(C.extra) : C.golems) {
      if (g.dead) continue;
      const dx = g.x - p.x, dz = g.z - p.z, dist = Math.hypot(dx, dz); if (dist > ULT_RADIUS + g.radius) continue;
      const hp0 = g.hp, killed = g.hit(ULT_DMG * RW.rpg.dmgMul(), dx, dz, 9), at = new THREE.Vector3(g.x, g.center().y, g.z);
      RW.fx.sparks(at, { x: dx / (dist || 1), z: dz / (dist || 1) }, 44); RW.fx.impact(at, true);
      if (Number.isFinite(hp0) && Number.isFinite(g.hp)) RW.fx.num(new THREE.Vector3(g.x, g.center().y + 1.2, g.z), Math.round(hp0 - Math.max(0, g.hp)), true);
      if (g.sp) g.sp.punch = 1.4;
      if (killed) { kill = true; g.shatter(); RW.audio.shatter(); C.onKill && C.onKill(g); }
    }
    C.hitstop = 0.15 + (kill ? 0.04 : 0); RW.hitShake = 0.6; RW.audio.hit(2, kill); RW.rpg.toast(RW.t('hw_ult'));
  }
  // live trace of the front button (shown under the mode dropdown): lets us see chatter / auto-repeat from the hardware
  function trace(txt) {
    const now = performance.now(); evLog.push((evLog.length ? '+' + Math.round(now - evLog.t) + 'ms ' : '') + txt); evLog.t = now; if (evLog.length > 6) evLog.shift();
    const el = $('hw-btn'); if (el) el.textContent = evLog.join('  ');
  }
  function frontDown() {
    trace('↓');
    if (performance.now() - lastUp < DEBOUNCE_MS) { skipUp = true; trace('(bounce ignored)'); return; } // contact bounce: down right after an up
    if (!canFight()) return;
    if (RW.heartstone.active) { RW.heartstone.tap(); return; }
    RW.audio.init(); held = true; clearTimeout(holdT);
    holdT = setTimeout(() => { if (held) { held = false; ultimate(); } }, HOLD_MS);
  }
  function frontUp() {
    trace('↑'); lastUp = performance.now(); if (skipUp) { skipUp = false; return; }
    clearTimeout(holdT); if (!held) return; held = false; // short press: roll toward the cursor, then swing when the roll ends
    if (!canFight() || RW.heartstone.active) return;
    RW.player.dodge({}) ? setTimeout(() => canFight() && RW.combat.click(), RW.C.DODGE.dur * 1000) : RW.combat.click();
  }
  addEventListener('mousedown', e => { if (hw.ux && hw.mode === 'click' && e.button === 4 && !(e.target.closest && e.target.closest('#dbg, #stats, #rpg, #shop, #dres, #equip, #loot, #dlg'))) frontDown(); }, true);
  addEventListener('mouseup', e => { if (hw.ux && hw.mode === 'click' && e.button === 4) frontUp(); }, true);
  function again() { clearTimeout(retry); if (hw.ux) retry = setTimeout(connect, 2000); }
  function show() {
    const el = $('hw-status'); if (!el) return;
    el.textContent = state === 'off' ? '' : state === 'on' ? RW.t(hw.info && hw.info.dry ? 'hw_dry' : 'hw_on') : RW.t('hw_wait');
    el.className = state === 'on' ? 'ok' : '';
  }
  // the side buttons must not navigate the browser while the mode is on
  for (const t of ['mousedown', 'mouseup', 'auxclick']) addEventListener(t, e => { if (hw.ux && (e.button === 3 || e.button === 4)) e.preventDefault(); }, true);
  // the bridge fakes left/right presses to make the mouse vibrate: swallow every left/right click so those presses do nothing
  // (only the UX test checkbox and the "Click to start" overlay stay clickable: the side buttons can't dismiss the overlay)
  for (const t of ['mousedown', 'mouseup', 'click', 'dblclick', 'auxclick', 'contextmenu']) addEventListener(t, e => {
    if (hw.ux && (e.type === 'contextmenu' || e.button === 0 || e.button === 2) && !(e.target.closest && e.target.closest('#hw-ux, label:has(#hw-ux), #hw-mode, #overlay'))) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  addEventListener('popstate', () => { if (hw.ux) history.pushState({ rw: 1 }, ''); });
  addEventListener('beforeunload', () => { if (ws) try { ws.send('{"type":"stop"}'); } catch (e) { } });
  addEventListener('load', () => {
    const cb = $('hw-ux'); if (!cb) return;
    const sel = $('hw-mode');
    try { const m = localStorage.getItem(MKEY); if (m === 'click' || m === 'immersion') hw.mode = m; } catch (e) { }
    sel.value = hw.mode; sel.hidden = true;
    sel.onchange = () => { sel.blur(); hw.mode = sel.value; held = false; clearTimeout(holdT); try { localStorage.setItem(MKEY, hw.mode); } catch (e) { } if (ws) try { ws.send('{"type":"stop"}'); } catch (e) { } };
    cb.onchange = () => { cb.blur(); hw.set(cb.checked); sel.hidden = !cb.checked; };
    setInterval(show, 1000); // keeps the status text in step with a language switch
    let v = false; try { v = localStorage.getItem(KEY) === '1'; } catch (e) { }
    if (v) { cb.checked = true; sel.hidden = false; hw.set(true); }
  });
})();
