/* "UX test" mode: talks to the local haptic bridge (haptic_bridge.py, ws://127.0.0.1:8787) that drives the X4 Superstrike.
   When ticked: front side button (Forward, button 4) = attack, rear side button (Back, button 3) = talk / harvest,
   left/right buttons are inert in the world, and haptic events are forwarded to the bridge. Unticked: normal mouse, nothing is sent. */
(function () {
  const URL = 'ws://127.0.0.1:8787', KEY = 'rw_uxtest', $ = id => document.getElementById(id);
  let ws = null, state = 'off', retry = 0; // off | connecting | on
  const hw = RW.hw = {
    ux: false,
    // gameplay action for a mouse button: 0 = attack, 2 = interact, -1 = ignore (side buttons are remapped in UX test mode)
    map(b) { return hw.ux ? (b === 4 ? 0 : b === 3 ? 2 : -1) : b; },
    send(p) { if (hw.ux && ws && ws.readyState === 1) ws.send(JSON.stringify(Object.assign({ type: 'haptic' }, p))); },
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
    if (hw.ux && (e.type === 'contextmenu' || e.button === 0 || e.button === 2) && !(e.target.closest && e.target.closest('#hw-ux, label:has(#hw-ux), #overlay'))) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  addEventListener('popstate', () => { if (hw.ux) history.pushState({ rw: 1 }, ''); });
  addEventListener('beforeunload', () => { if (ws) try { ws.send('{"type":"stop"}'); } catch (e) { } });
  addEventListener('load', () => {
    const cb = $('hw-ux'); if (!cb) return;
    cb.onchange = () => { cb.blur(); hw.set(cb.checked); };
    setInterval(show, 1000); // keeps the status text in step with a language switch
    let v = false; try { v = localStorage.getItem(KEY) === '1'; } catch (e) { }
    if (v) { cb.checked = true; hw.set(true); }
  });
})();
