/* Treasures: 8 unique pieces of gear that cannot be bought. Found in treasure chests (3 in the overworld, 2 in the Rubble Mine),
   dropped by the Goblin Foreman, or (rarely) by skeletons. Also the equipment panel (I): worn slots, weapon / armour bags, treasure book. */
(function () {
  const $ = id => document.getElementById(id);
  // [id, slot, atk, def, agi, luck, spr, perk, source]
  RW.TREASURE_DATA = [
    // about 1.3x the shop gear a player can buy when the treasure is usually found (shop tiers unlock with level)
    ['t1', 'weapon', 55, 5, 0, 0, 0, null, 'boss'],
    ['t2', 'weapon', 100, 0, 6, 6, 0, null, 'bossS'],
    ['t3', 'head', 0, 16, 0, 8, 0, null, 'mine0'],
    ['t4', 'body', 0, 30, 0, 0, 20, null, 'w2'],
    ['t5', 'cloak', 0, 18, 10, 0, 0, 'roll', 'w3'],
    ['t6', 'feet', 0, 14, 12, 0, 0, null, 'skel'],
    ['t7', 'acc', 0, 10, 0, 0, 14, 'perfectHeal', 'mine1'],
    ['t8', 'acc', 0, 0, 0, 20, 6, null, 'w1'],
    ['t9', 'acc', 0, 12, 10, 8, 16, 'rhythm', 'q5']
  ];
  Object.assign(RW.gearArt.COL, { // colour ramps for the hero preview and fallback icons
    t1: ['#3a2a20', '#8a5a30', '#ff9a40'], t2: ['#3a1a6a', '#8a5ae8', '#a8f0ff'], t3: ['#6a4a08', '#e8b820', '#fff0a0'],
    t4: ['#103a6a', '#3a9ae8', '#b8f0ff'], t5: ['#2a6a3a', '#7ad88a', '#e0ffe0'], t6: ['#3a3040', '#c8c0b0', '#e8d8ff'],
    t7: ['#6a0818', '#e02848', '#ffc0c8'], t8: ['#6a4a08', '#f0c020', '#fff8b0'], t9: ['#4a1018', '#c02840', '#ff9aa8']
  });
  // overworld chests: [key, x, z, treasure]
  const WORLD = [['w1', 16, 12, 't8'], ['w2', -66, 40, 't4'], ['w3', 70, 58, 't5']];
  const st = { opened: [] };
  const chests = [];
  let scene, promptOn = false, lootT = 0, open = false, tab = 'weapon';

  function chestArt(isOpen) {
    const a = RW.asset(isOpen ? 'prop_chest_open' : 'prop_chest');
    if (a) return { u: a.u, asp: a.w / a.h };
    const cv = RW.art.paint(20, 16, '#2a1608', T => { T.P(1, isOpen ? 2 : 5, 18, 10, '#8a5a2a'); T.P(1, isOpen ? 2 : 5, 18, 2, '#c88a3a'); T.P(8, 8, 4, 4, '#f0c020'); if (isOpen) T.P(3, 0, 14, 3, '#fff0a0'); }, 1);
    return { u: cv, asp: 20 / 16 };
  }
  function beamTex() {
    const cv = document.createElement('canvas'); cv.width = 16; cv.height = 128; const g = cv.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,220,120,0)'); gr.addColorStop(1, 'rgba(255,220,120,.7)');
    g.fillStyle = gr; g.fillRect(4, 0, 8, 128); return new THREE.CanvasTexture(cv);
  }
  let BEAM;
  function makeChest(x, z, tr, key, dungeon) {
    const y = dungeon ? 0 : RW.heightAt(x, z), a = chestArt(false), b = chestArt(true);
    const c = { x, z, tr, key, dungeon, open: false, sp: RW.sprite.make(a.u, 1.3, a.asp, 1, true), spo: RW.sprite.make(b.u, 1.5, b.asp, 1, true) };
    c.sp.root.position.set(x, y, z); c.spo.root.position.set(x, y, z); c.spo.root.visible = false; scene.add(c.sp.root, c.spo.root);
    c.beam = new THREE.Sprite(new THREE.SpriteMaterial({ map: BEAM || (BEAM = beamTex()), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    c.beam.scale.set(1.2, 9, 1); c.beam.position.set(x, y + 4.8, z); scene.add(c.beam);
    chests.push(c); return c;
  }
  function removeChest(c) { scene.remove(c.sp.root, c.spo.root, c.beam); RW.sprite.drop && (RW.sprite.drop(c.sp), RW.sprite.drop(c.spo)); chests.splice(chests.indexOf(c), 1); }

  const item = id => RW.shop.items.find(i => i.id === id);
  const statsTxt = s => ['atk', 'def', 'agi', 'luck', 'spr'].filter(k => s[k]).map(k => RW.t('s_' + k) + ' ' + (s[k] > 0 ? '+' : '') + s[k]).join(' · ');
  const isTr = id => id && id[0] === 't' && /^t\d$/.test(id);
  const nameHtml = it => (it.tr ? '<b class="tr">★ ' : '<b>') + RW.t('it_' + it.id) + '</b>';

  // ---------- getting treasure ----------
  function give(id, src) {
    const it = item(id); if (!it) return;
    if (RW.shop.owned.has(id)) { const g = 60; RW.rpg.gold += g; RW.rpg.toast(RW.t('tr_dup').replace('{n}', g)); RW.rpg.render(); return; }
    RW.shop.addOwned(id); RW.rec.log('treasure', { id, src }); render();
    RW.combat.fb && RW.combat.fb.OnReward(); RW.audio.reward(); RW.rpg.save();
    const T = RW.t, perk = it.perk ? '<br><span class="perk">' + T('perk_' + it.perk) + '</span>' : '';
    $('loot').innerHTML = '<small>' + T('tr_new') + '</small><img src="' + RW.gearArt.icon(it.id, it.slot) + '"><div>' + nameHtml(it) + '<br><small>' + T('slot_' + it.slot) + ' · ' + statsTxt(it.s) + '</small>' + perk + '</div>' +
      (RW.MODE === 'test' ? '' : '<button data-eq="' + id + '">' + T('tr_equip_now') + '</button>') + '<em>' + T('tr_lore_hint') + '</em>';
    $('loot').hidden = false; lootT = 5;
  }
  function openChest(c) {
    c.open = true; c.sp.root.visible = false; c.spo.root.visible = true; c.beam.visible = false;
    RW.fx.sparks(new THREE.Vector3(c.x, 0.8 + (c.dungeon ? 0 : RW.heightAt(c.x, c.z)), c.z), { x: 0, z: 0 }, 30);
    if (c.key) { st.opened.push(c.key); RW.rpg.save(); }
    RW.rec.log('chest', { key: c.key || 'dungeon', tr: c.tr });
    if (c.tr && !RW.shop.owned.has(c.tr)) give(c.tr, 'chest');
    else { const g = 40 + Math.floor(Math.random() * 40); RW.rpg.gold += g; RW.rpg.addItem('u2', 1); RW.rpg.toast(RW.t('chest_gold').replace('{n}', g)); RW.combat.fb && RW.combat.fb.OnReward(); RW.audio.reward(); RW.rpg.render(); }
  }
  function nearChest() {
    const p = RW.player; if (p.dead || p.inside) return null;
    let best = null, bd = 2.4;
    for (const c of chests) if (!c.open && !!c.dungeon === !!p.dungeon) { const d = Math.hypot(c.x - p.x, c.z - p.z); if (d < bd) { bd = d; best = c; } }
    return best;
  }

  // ---------- equipment panel ----------
  const SLOTS = ['weapon', 'head', 'body', 'cloak', 'feet', 'acc'];
  function toggle(v) { open = v === undefined ? !open : v; $('equip').hidden = !open; render(); }
  function render() {
    $('btn-equip').textContent = RW.t('eq_btn') + ' (I)';
    if (!open) return;
    const T = RW.t, S = RW.shop, eq = S.eq, g = RW.rpg.gear;
    const slot = sl => { const it = eq[sl] && item(eq[sl]); return '<button class="eslot' + (sl === 'weapon' ? ' big' : '') + (it && it.tr ? ' tr' : '') + '" data-un="' + sl + '" title="' + (it ? T('unequip') : '') + '">' +
      (it ? '<img src="' + RW.gearArt.icon(it.id, it.slot) + '">' : '<i>' + T('slot_' + sl) + '</i>') + '<span>' + (it ? T('it_' + it.id) : T('none_eq')) + '</span></button>'; };
    const tot = ['atk', 'def', 'agi', 'luck', 'spr'].map(k => '<span>' + T('s_' + k) + ' <b>' + g[k] + '</b></span>').join('');
    const found = RW.TREASURE_DATA.filter(r => S.owned.has(r[0])).length;
    let h = '<div class="sh-head"><b>' + T('eq_title') + '</b><span class="trc">★ ' + found + '/' + RW.TREASURE_DATA.length + ' &nbsp; ✧ ' + RW.spirits.count() + '/' + RW.spirits.total() + ' &nbsp; 🐟 ' + RW.fishing.kinds() + '/' + RW.fishing.total() + '</span><button data-close="1">✕</button></div>' +
      '<div class="eq-body"><div class="eq-left"><div class="eq-slots">' + slot('weapon') + '<img class="eq-hero" src="' + RW.hero.canvas.toDataURL() + '">' + SLOTS.slice(1).map(slot).join('') + '</div><div class="eq-tot">' + tot + '</div></div>' +
      '<div class="eq-right"><div class="sh-tabs">' + ['weapon', 'armor', 'book'].map(k => '<button data-tab="' + k + '"' + (k === tab ? ' class="on"' : '') + '>' + T('eqtab_' + k) + '</button>').join('') + '</div><div class="sh-list">';
    if (tab === 'book') {
      h += RW.TREASURE_DATA.map(r => {
        const it = item(r[0]), has = S.owned.has(r[0]);
        return '<div class="irow' + (has ? '' : ' unk') + '"><img class="ico" src="' + RW.gearArt.icon(it.id, it.slot) + '"><div class="nm">' + (has ? nameHtml(it) : '<b>???</b>') + '<br><small>' + T('slot_' + it.slot) + (has ? ' · ' + statsTxt(it.s) : '') + '</small>' +
          (has && it.perk ? '<br><small class="perk">' + T('perk_' + it.perk) + '</small>' : '') + (has ? '<small class="lore">' + T('lore_' + it.id) + '</small>' : '<br>') + '<small class="src">' + T('src_' + r[8]) + '</small></div></div>';
      }).join('');
    } else {
      const list = S.items.filter(i => S.owned.has(i.id) && (tab === 'weapon' ? i.slot === 'weapon' : i.slot !== 'weapon')).sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot) || (b.tr ? 1 : 0) - (a.tr ? 1 : 0));
      h += list.length ? list.map(i => {
        const on = eq[i.slot] === i.id, cur = eq[i.slot] && item(eq[i.slot]);
        const diff = ['atk', 'def', 'agi', 'luck', 'spr'].map(k => [k, i.s[k] - (cur && !on ? cur.s[k] : on ? i.s[k] : 0)]).filter(([, d]) => d && !on).map(([k, d]) => '<i class="' + (d > 0 ? 'up' : 'dn') + '">' + T('s_' + k) + (d > 0 ? ' ▲' : ' ▼') + Math.abs(d) + '</i>').join(' ');
        return '<div class="irow' + (on ? ' cur' : '') + '"><img class="ico" src="' + RW.gearArt.icon(i.id, i.slot) + '"><div class="nm">' + nameHtml(i) + ' <small>' + T('slot_' + i.slot) + '</small><br><small>' + statsTxt(i.s) + '</small>' +
          (i.perk ? '<br><small class="perk">' + T('perk_' + i.perk) + '</small>' : '') + (diff ? '<br><small>' + diff + '</small>' : '') + '</div>' +
          (on ? '<button data-un="' + i.slot + '">' + T('unequip') + '</button>' : '<button data-eq="' + i.id + '">' + T('equip') + '</button>') + '</div>';
      }).join('') : '<p class="empty">' + T('eq_empty') + '</p>';
    }
    const old = $('equip').querySelector('.sh-list'), sc = old ? old.scrollTop : 0;
    $('equip').innerHTML = h + '</div></div></div>'; $('equip').querySelector('.sh-list').scrollTop = sc;
  }
  function onClick(e) {
    const b = e.target.closest('button'); if (!b) return; b.blur();
    if (b.dataset.close) return toggle(false);
    if (b.dataset.tab) { tab = b.dataset.tab; return render(); }
    if (RW.MODE === 'test' && (b.dataset.eq || b.dataset.un)) return RW.rpg.toast(RW.t('test_noshop'));
    if (b.dataset.eq) { RW.shop.equip(b.dataset.eq); RW.audio.hit(); if (e.currentTarget.id === 'loot') $('loot').hidden = true; }
    if (b.dataset.un) RW.shop.unequip(b.dataset.un);
    render(); RW.rpg.save();
  }

  RW.treasure = {
    build(s) {
      scene = s;
      for (const [key, x, z, tr] of WORLD) if (!st.opened.includes(key)) makeChest(x, z, tr, key, false);
      $('equip').addEventListener('click', onClick); $('loot').addEventListener('click', onClick);
      $('btn-equip').onclick = e => { e.target.blur(); toggle(); };
      addEventListener('keydown', e => { if (e.code === 'KeyI' && !e.repeat) toggle(); if (e.code === 'Escape' && open) toggle(false); });
      render();
    },
    // dungeon room chest, gone when leaving
    dungeonChest(x, z, tr) { makeChest(x, z, tr, null, true); },
    clearDungeon() { for (const c of chests.slice()) if (c.dungeon) removeChest(c); },
    give, render, toggle, isTr,
    interact() { const c = nearChest(); if (!c) return false; openChest(c); RW.rpg.prompt(null); promptOn = false; return true; },
    update(dt) {
      const c = nearChest();
      if (c) { RW.rpg.prompt(RW.t('p_chest')); promptOn = true; } else if (promptOn) { RW.rpg.prompt(null); promptOn = false; }
      const k = 0.55 + 0.25 * Math.sin(performance.now() / 300); for (const ch of chests) if (!ch.open) ch.beam.material.opacity = k;
      if (lootT > 0 && (lootT -= dt) <= 0) $('loot').hidden = true;
    },
    dump() { return { opened: st.opened.slice() }; },
    restore(d) {
      if (!d || !Array.isArray(d.opened)) return; st.opened = d.opened.filter(k => WORLD.some(w => w[0] === k));
      for (const c of chests.slice()) if (c.key && st.opened.includes(c.key)) removeChest(c);
    },
    state: st, chests
  };
})();
