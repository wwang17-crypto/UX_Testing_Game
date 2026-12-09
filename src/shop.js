/* Merchant stall on the plaza: buy equipment with gold (items adapted from the Chinese Paladin equipment lists), sell harvested crops.
   Equipment feeds RW.rpg.gear: ATK -> sword damage, DEF -> damage taken, SPD -> move speed, LUCK -> gold drops, SPR -> HP regen. */
(function () {
  const C = RW.C, $ = id => document.getElementById(id);
  const SLOTS = ['weapon', 'head', 'body', 'cloak', 'feet', 'acc'], STATS = ['atk', 'def', 'agi', 'luck', 'spr'];
  // [id, slot, price, atk, def, agi, luck, spr] -- names live in i18n.js as it_<id>
  const ITEMS = RW.SHOP_DATA.map(r => ({ id: r[0], slot: r[1], price: r[2], s: { atk: r[3], def: r[4], agi: r[5], luck: r[6], spr: r[7] } }))
    .concat(RW.TREASURE_DATA.map(r => ({ id: r[0], slot: r[1], price: 0, tr: true, perk: r[7], s: { atk: r[2], def: r[3], agi: r[4], luck: r[5], spr: r[6] } }))); // treasures: never sold, only found
  // higher tiers unlock with level: the first 3 of each slot at once, then Lv 5, 7, 9 ... (owned gear always stays usable)
  { const n = {}; for (const i of ITEMS) if (!i.tr) { const k = n[i.slot] = (n[i.slot] || 0) + 1; i.lv = k <= 3 ? 1 : 2 * (k - 1) - 1; } }
  const SELL = { wheat: 4, carrot: 5, corn: 6, cabbage: 6, tomato: 7, strawberry: 9, melon: 12, apple: 10 };
  const MX = -6, MZ = 4, REACH = 3.6;
  const owned = new Set(), eq = {};
  let open = false, tab = 'weapon', lastTab = '', promptOn = false;

  const merchantDraw = T => {
    const { P, blob } = T, WD = ['#3a2010', '#6a3c18', '#a05e28', '#c88038', '#e8a858'], SK = ['#8a5a3a', '#c8906a', '#e8b890', '#f4d0a8', '#fff0d0'], GR = ['#1c3a20', '#2e6a34', '#44a050', '#6ac878', '#a0e8a8'];
    for (let x = 0; x < 64; x += 8) { P(x, 0, 8, 9, (x / 8) % 2 ? '#fff4e0' : '#d84a30'); P(x, 9, 8, 2, (x / 8) % 2 ? '#e8d8b8' : '#a82e1c'); P(x + 2, 11, 4, 1, (x / 8) % 2 ? '#e8d8b8' : '#a82e1c'); }
    P(2, 12, 3, 40, WD[2]); P(2, 12, 1, 40, WD[3]); P(59, 12, 3, 40, WD[2]); P(59, 12, 1, 40, WD[3]);
    blob(32, 36, 10, 11, GR, 0.1); P(22, 44, 20, 8, GR[1]); blob(32, 24, 7, 7, SK, 0); P(28, 22, 2, 2, '#2a1608'); P(34, 22, 2, 2, '#2a1608'); P(30, 27, 4, 1, '#8a3a1c'); P(26, 28, 12, 3, '#d8d0c0');
    P(21, 15, 22, 3, '#c89838'); P(24, 9, 16, 7, '#e0b850'); P(24, 9, 16, 2, '#f4d878'); P(24, 15, 16, 1, '#a07820'); // straw hat
    P(0, 44, 64, 14, WD[2]); P(0, 44, 64, 3, WD[4]); P(0, 47, 64, 1, WD[1]); P(0, 57, 64, 1, WD[0]); for (const x of [10, 26, 42, 56]) P(x, 48, 1, 9, WD[1]);
    P(8, 39, 2, 5, '#c0c0d0'); P(8, 32, 2, 8, '#e8e8f4'); P(5, 38, 8, 2, '#a05e28'); P(7, 31, 4, 1, '#ffffff'); // sword
    blob(18, 41, 3.2, 3.2, ['#6a0c0c', '#a81818', '#e03030', '#ff6a5a', '#ffc0b8'], 0); P(17, 36, 2, 2, '#e8d0a0'); // potion
    blob(44, 41, 3.2, 3.2, ['#6a0c0c', '#a81818', '#d83030', '#ff6a58', '#ffc8c0'], 0); P(44, 36, 1, 2, '#6a3c18'); blob(51, 41, 3, 3, ['#8a5a10', '#c8901c', '#f08a20', '#ffb050', '#ffd488'], 0); P(51, 36, 1, 2, '#3a9a30');
    P(54, 24, 6, 6, '#f0b820'); P(55, 25, 4, 4, '#ffe870'); P(56, 26, 2, 2, '#c88810'); // coin sign
  };

  const name = i => RW.t('it_' + i.id);
  const statsTxt = s => STATS.filter(k => s[k]).map(k => RW.t('s_' + k) + ' ' + (s[k] > 0 ? '+' : '') + s[k]).join(' · ');
  function recompute() {
    const g = { atk: 0, def: 0, agi: 0, luck: 0, spr: 0 };
    for (const sl of SLOTS) if (eq[sl]) { const it = ITEMS.find(i => i.id === eq[sl]); for (const k of STATS) g[k] += it.s[k]; }
    Object.assign(RW.rpg.gear, g); RW.hero.apply(eq); RW.rpg.render(); RW.treasure && RW.treasure.render();
  }

  RW.shop = {
    build(scene) {
      const art = RW.asset('npc_merchant'), sp = art ? RW.sprite.make(art.u, 3.1, art.w / art.h, 1, true) : RW.sprite.make(RW.art.paint(64, 58, '#2a1608', merchantDraw, 1), 3.1, 64 / 58, 1); scene.add(sp.root); sp.root.position.set(MX, RW.heightAt(MX, MZ), MZ);
      RW.hero.init(RW.player.sp);
      RW.colliders.push({ x0: MX - 1.7, x1: MX + 1.7, z0: MZ - 0.6, z1: MZ + 0.4 });
      $('shop').addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return; b.blur();
        if (b.dataset.tab) { tab = b.dataset.tab; return this.render(); }
        if (b.dataset.close) return this.toggle(false);
        this[b.dataset.a](b.dataset.id, b.dataset.n);
      });
      addEventListener('keydown', e => { if (e.code === 'Escape' && open) this.toggle(false); });
    },
    items: ITEMS, owned, eq,
    perk(k) { return SLOTS.some(sl => eq[sl] && ITEMS.find(i => i.id === eq[sl]).perk === k); },
    addOwned(id) { owned.add(id); this.render(); },
    unequip(sl) { delete eq[sl]; recompute(); this.render(); },
    dump() { return { owned: [...owned], eq }; },
    restore(d) {
      if (!d || !Array.isArray(d.owned)) return;
      for (const id of d.owned) if (ITEMS.some(i => i.id === id)) owned.add(id);
      for (const sl of SLOTS) if (d.eq && owned.has(d.eq[sl]) && ITEMS.find(i => i.id === d.eq[sl]).slot === sl) eq[sl] = d.eq[sl];
      recompute();
    },
    near() { const p = RW.player; return !p.inside && !p.dead && Math.hypot(p.x - MX, p.z - MZ) < REACH; },
    interact() { if (!this.near() && !open) return false; this.toggle(); return true; },
    toggle(v) { open = v === undefined ? !open : v; $('shop').hidden = !open; if (open) { RW.rpg.prompt(null); promptOn = false; } this.render(); },
    update() {
      const near = this.near();
      if (open && !near) this.toggle(false);
      if (near && !open) { RW.rpg.prompt(RW.t('p_shop')); promptOn = true; } else if (promptOn) { RW.rpg.prompt(null); promptOn = false; }
    },
    // quest reward: own and wear an item for free
    grant(id) { const it = ITEMS.find(i => i.id === id); if (!it) return; owned.add(id); eq[it.slot] = id; recompute(); this.render(); },
    buy(id) {
      const it = ITEMS.find(i => i.id === id), R = RW.rpg; if (!it || it.tr || owned.has(id)) return;
      if (RW.MODE === 'test') return R.toast(RW.t('test_noshop'));
      if (R.lvl < it.lv) return R.toast(RW.t('shop_lv').replace('{n}', it.lv));
      if (R.gold < it.price) return R.toast(RW.t('nogold'));
      R.gold -= it.price; owned.add(id); eq[it.slot] = id; R.toast(RW.t('bought').replace('{n}', name(it))); recompute(); this.render();
    },
    buyuse(id) {
      const u = RW.USE_DATA.find(x => x[0] === id), R = RW.rpg; if (!u) return;
      if (R.gold < u[2]) return R.toast(RW.t('nogold'));
      R.gold -= u[2]; R.addItem(id); R.toast(RW.t('bought').replace('{n}', RW.t('it_' + id))); this.render();
    },
    equip(id) { const it = ITEMS.find(i => i.id === id); if (it && owned.has(id)) { eq[it.slot] = id; recompute(); this.render(); } },
    sell(k, n) {
      const R = RW.rpg, c = n === 'all' ? R.count(k) : Math.min(1, R.count(k)); if (!c) return;
      for (let i = 0; i < c; i++) R.take(k);
      R.gold += c * SELL[k]; R.toast(RW.t('sold').replace('{n}', c * SELL[k])); this.render(); R.render();
    },
    render() {
      if (!open) return; const R = RW.rpg, T = RW.t;
      let h = '<div class="sh-head"><b>' + T('shop') + '</b><span>' + RW.iconHtml('coin', '💰') + ' ' + R.gold + '</span><button data-close="1">✕</button></div><div class="sh-tabs">' +
        SLOTS.concat('items', 'sell').map(s => '<button data-tab="' + s + '"' + (s === tab ? ' class="on"' : '') + '>' + T(s === 'sell' ? 'sell' : s === 'items' ? 'tab_items' : 'slot_' + s) + '</button>').join('') + '</div><div class="sh-list">';
      if (tab === 'items') {
        h += RW.USE_DATA.map((u, i) => '<div class="irow"><div><b>' + RW.iconHtml(u[0], RW.USE_ICON[u[0]]) + ' ' + T('it_' + u[0]) + ' ×' + R.count(u[0]) + '</b><br><small>F' + (i + 4) + ' · ' + T('hp') + ' +' + (u[1] > 5000 ? 'MAX' : u[1]) + '</small></div><button data-a="buyuse" data-id="' + u[0] + '"' + (R.gold < u[2] ? ' class="poor"' : '') + '>💰 ' + u[2] + '</button></div>').join('');
      } else if (tab === 'sell') {
        const ks = Object.keys(SELL).filter(k => R.count(k) > 0);
        h += ks.length ? ks.map(k => '<div class="irow"><div><b>' + RW.iconHtml(k, R.FOOD[k]) + ' ' + T('crop_' + k) + ' ×' + R.count(k) + '</b><br><small>💰 ' + SELL[k] + ' ' + T('each') + '</small></div><span><button data-a="sell" data-id="' + k + '" data-n="1">' + T('sell1') + '</button> <button data-a="sell" data-id="' + k + '" data-n="all">' + T('sellall') + '</button></span></div>').join('') : '<div class="irow"><small>' + T('nothing') + '</small></div>';
      } else {
        const cur = eq[tab] && ITEMS.find(i => i.id === eq[tab]);
        h += '<div class="irow cur"><img class="hero" src="' + RW.hero.canvas.toDataURL() + '"><small>' + T('equipped') + ': <b>' + (cur ? name(cur) : T('none_eq')) + '</b></small></div>';
        h += ITEMS.filter(i => i.slot === tab && (!i.tr || owned.has(i.id))).map(i => {
          const on = eq[i.slot] === i.id, has = owned.has(i.id);
          const btn = on ? '<button disabled>' + T('equipped') + '</button>' : has ? '<button data-a="equip" data-id="' + i.id + '">' + T('equip') + '</button>' : (R.lvl < i.lv ? '<button disabled>🔒 Lv ' + i.lv + '</button>' : '<button data-a="buy" data-id="' + i.id + '"' + (R.gold < i.price ? ' class="poor"' : '') + '>💰 ' + i.price + '</button>');
          return '<div class="irow' + (on ? ' cur' : '') + '"><img class="ico" src="' + RW.gearArt.icon(i.id, i.slot) + '"><div class="nm"><b' + (i.tr ? ' class="tr">★ ' : '>') + name(i) + '</b><br><small>' + statsTxt(i.s) + '</small></div>' + btn + '</div>';
        }).join('');
      }
      const old = $('shop').querySelector('.sh-list'), sc = old && lastTab === tab ? old.scrollTop : 0; lastTab = tab;
      $('shop').innerHTML = h + '</div>'; $('shop').querySelector('.sh-list').scrollTop = sc;
    }
  };
})();
