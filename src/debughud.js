/* Debug HUD: zone, current haptic event + intensity, per-channel meters, waveform, kills, reset. */
RW.hud = (function () {
  const $ = id => document.getElementById(id);
  const W = 260, ROW = 36, buf = { resistance: [], bump: [], impact: [] };
  const COLORS = { resistance: '#5aa8f0', bump: '#f0b45a', impact: '#ff6a5a' };
  let ctx, phase = 0, total = 0;

  function applyLang() {
    document.documentElement.lang = RW.lang === 'zh' ? 'zh-Hant' : 'en';
    document.title = RW.t('title');
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = RW.t(el.dataset.i18n); });
    if (RW.rpg) { RW.rpg.render(); RW.shop && RW.shop.render(); }
    $('btn-toggle').textContent = $('dbg').classList.contains('collapsed') ? RW.t('show') : RW.t('hide');
  }
  function toggle() {
    $('dbg').classList.toggle('collapsed'); applyLang();
  }
  function init(onReset, killTotal) {
    total = killTotal; ctx = $('wave').getContext('2d');
    $('btn-reset').onclick = e => { e.target.blur(); onReset(); };
    $('btn-lang').onclick = e => { e.target.blur(); RW.setLang(RW.lang === 'en' ? 'zh' : 'en'); applyLang(); };
    $('btn-toggle').onclick = e => { e.target.blur(); toggle(); };
    addEventListener('keydown', e => { if (e.code === 'F1') { e.preventDefault(); toggle(); } });
    applyLang();
  }
  function update(dt, zone, display, kills) {
    $('dbg-zone').textContent = RW.t('z_' + zone); $('dbg-zone').dataset.zone = zone;
    $('dbg-event').textContent = display.eventKey ? RW.t(display.eventKey) : RW.t('none');
    $('dbg-int').textContent = display.intensity.toFixed(2);
    $('dbg-int-bar').style.width = (display.intensity * 100) + '%';
    $('dbg-kills').textContent = kills + ' / ' + total;
    for (const k of ['resistance', 'bump', 'impact']) $('m-' + k).style.width = (display.levels[k] * 100) + '%';
    // waveform: one sample per frame per channel
    phase += dt;
    const L = display.levels;
    buf.resistance.push(L.resistance * Math.sin(phase * 2 * Math.PI * 1.5));
    buf.bump.push(L.bump * (Math.random() * 2 - 1));
    buf.impact.push(L.impact * Math.sin(phase * 2 * Math.PI * 9));
    ctx.clearRect(0, 0, W, ROW * 3);
    let r = 0;
    for (const k of ['resistance', 'bump', 'impact']) {
      const b = buf[k]; if (b.length > W) b.shift();
      ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.moveTo(0, r * ROW + ROW / 2); ctx.lineTo(W, r * ROW + ROW / 2); ctx.stroke();
      ctx.strokeStyle = COLORS[k]; ctx.lineWidth = 1.5; ctx.beginPath();
      b.forEach((v, i) => { const y = r * ROW + ROW / 2 - v * (ROW / 2 - 2); i ? ctx.lineTo(i, y) : ctx.moveTo(i, y); });
      ctx.stroke(); r++;
    }
  }
  return { init, update, applyLang };
})();
