/* Progression: gold coins + XP from kills, levels, stat points (STR / VIT / AGI), harvested-food inventory, HUD and stats panel. */
(function () {
  const C = RW.C, K = C.RPG, $ = id => document.getElementById(id);
  const FOOD = { wheat: '🌾', carrot: '🥕', corn: '🌽', cabbage: '🥬', tomato: '🍅', strawberry: '🍓', melon: '🍈', apple: '🍎' };
  const SCROLLS = [['home', '📜', 'F9'], ['blink', '🌀', 'F10']]; // dropped by monsters, used with F9 / F10
  const need = l => 40 * l + 10 * l * l;
  let scene, coinTex, toastT = 0, statsOpen = false;
  const coins = [], KEY = RW.MODE === 'test' ? 'rw_save_test' : 'rw_save_v1'; // test mode keeps its own save slot
  let ready = false; // nothing is written until the saved game has been read

  const R = RW.rpg = {
    lvl: 1, xp: 0, gold: 0, pts: 0, stats: { str: 0, vit: 0, agi: 0 }, inv: {}, FOOD, blinkT: 0, gear: { atk: 0, def: 0, agi: 0, luck: 0, spr: 0 },
    dmgMul() { return 1 + K.strDmg * this.stats.str + this.gear.atk * K.atkDmg; },
    spdMul() { return Math.max(0.5, 1 + K.agiSpeed * this.stats.agi + this.gear.agi * K.gearSpeed); },
    defMul() { return 100 / (100 + this.gear.def * K.defK); },
    init(sc) {
      scene = sc;
      const cv = document.createElement('canvas'); cv.width = cv.height = 8; const g = cv.getContext('2d');
      g.fillStyle = '#7a4a08'; g.fillRect(1, 0, 6, 8); g.fillRect(0, 1, 8, 6);
      g.fillStyle = '#f0b820'; g.fillRect(1, 1, 6, 6); g.fillStyle = '#ffe870'; g.fillRect(2, 1, 3, 1); g.fillRect(1, 2, 1, 3); g.fillStyle = '#c88810'; g.fillRect(3, 3, 2, 3);
      coinTex = RW.artTex('icon_coin'); if (!coinTex) { coinTex = new THREE.CanvasTexture(cv); coinTex.magFilter = coinTex.minFilter = THREE.NearestFilter; coinTex.encoding = THREE.sRGBEncoding; }
      $('btn-stats').onclick = e => { e.target.blur(); R.toggleStats(); };
      this.render();
    },
    toast(txt) { $('toast').textContent = txt; $('toast').style.opacity = 1; toastT = 2; },
    prompt(txt) { const el = $('prompt'); el.hidden = !txt; if (txt) el.textContent = txt; },
    onKill(g) {
      const r = C.REWARD[g.kind] || C.REWARD.golem, y = (g.center ? g.center().y : 0.5);
      const gold = Math.round(r.gold * (1 + this.gear.luck * K.luckGold));
      const drops = SCROLLS.filter(([k]) => Math.random() < C.DROP[k] * (g.kind === 'golem' ? C.DROP.golemMul : 1) * (1 + this.gear.luck * K.luckGold));
      for (const [k] of drops) this.inv[k] = (this.inv[k] || 0) + 1;
      RW.quests && RW.quests.onKill(g.kind);
      if (g.kind === 'skeleton' && Math.random() < 0.05 * (1 + this.gear.luck * K.luckGold)) setTimeout(() => RW.treasure.give('t6', 'skeleton'), 300); // rare treasure drop
      this.spawnCoins(g.x, y, g.z, gold); this.addXp(r.xp, '+' + gold + ' 💰' + drops.map(([k, ic]) => '  ' + ic + ' ' + RW.t('it_' + k)).join(''));
    },
    addXp(n, extra) {
      this.xp += n; let up = false;
      while (this.xp >= need(this.lvl)) { this.xp -= need(this.lvl); this.lvl++; up = true; if (RW.MODE === 'test') { this.stats.str++; this.stats.vit++; this.stats.agi++; } else this.pts += K.ptsPerLevel; } // test mode: locked, identical build for everyone
      if (up) { RW.player.hp = RW.player.maxHp; this.toast(RW.t('levelup').replace('{n}', this.lvl)); }
      else this.toast('+' + n + ' XP' + (extra ? '  ' + extra : ''));
      this.render();
    },
    // F4-F8: drink / eat one healing item
    use(i) {
      const u = RW.USE_DATA[i], p = RW.player; if (!u || p.dead) return;
      if (this.count(u[0]) <= 0) return this.toast(RW.t('no_item').replace('{n}', RW.t('it_' + u[0])));
      if (p.hp >= p.maxHp) return this.toast(RW.t('hp_full'));
      this.take(u[0]); const h = Math.min(p.maxHp - p.hp, u[1]); p.hp += h; this.toast('+' + Math.round(h) + ' ' + RW.t('hp'));
    },
    // F9: Home Scroll - fade out and reappear on the plaza next to the cottage
    home() {
      const p = RW.player; if (p.dead || p.frozen) return;
      if (this.count('home') <= 0) return this.toast(RW.t('no_item').replace('{n}', RW.t('it_home')));
      if (p.fishery) { this.take('home'); return RW.fishery.leave(true); }
      if (p.range) { this.take('home'); return RW.archery.leave(true); }
      if (!p.dungeon && (p.inside || Math.hypot(p.x, p.z) < 6)) return this.toast(RW.t('home_already'));
      if (p.dungeon) RW.dungeon.leave();
      this.take('home'); p.frozen = true; $('fade').classList.add('on');
      setTimeout(() => { p.x = 0; p.z = 3; p.kx = p.kz = 0; p.inv = 1; p.camSnap(); p.sync(); $('fade').classList.remove('on'); setTimeout(() => { p.frozen = false; }, 250); }, 280);
    },
    // F10: Blink Scroll - instantly jump up to blinkDist metres toward the mouse cursor, stopping at obstacles
    blink() {
      const p = RW.player; if (p.dead || p.frozen || this.blinkT > 0) return;
      if (this.count('blink') <= 0) return this.toast(RW.t('no_item').replace('{n}', RW.t('it_blink')));
      const x0 = p.x, z0 = p.z, fx = Math.sin(p.aimFace) * 0.5, fz = Math.cos(p.aimFace) * 0.5;
      for (let d = 0; d < K.blinkDist; d += 0.5) { const bx = p.x, bz = p.z; p.move(fx, fz); if (Math.hypot(p.x - bx, p.z - bz) < 0.4) break; }
      if (Math.hypot(p.x - x0, p.z - z0) < 1.5) { p.x = x0; p.z = z0; return this.toast(RW.t('blink_blocked')); }
      this.take('blink'); this.blinkT = K.blinkCd; p.inv = Math.max(p.inv, 0.5); p.sync();
      RW.fx.sparks(new THREE.Vector3(x0, p.y + 1, z0), { x: 0, z: 0 }, 26); RW.fx.sparks(new THREE.Vector3(p.x, p.y + 1, p.z), { x: 0, z: 0 }, 26);
    },
    addItem(k, n = 1) { this.inv[k] = (this.inv[k] || 0) + n; this.render(); },
    count(k) { return this.inv[k] || 0; },
    take(k) { if (this.count(k) > 0) { this.inv[k]--; this.render(); return true; } return false; },
    spend(k) {
      if (this.pts <= 0) return;
      this.pts--; this.stats[k]++;
      if (k === 'vit') RW.player.hp = Math.min(RW.player.maxHp, RW.player.hp + K.vitHp);
      this.render();
    },
    // progress (level, gold, stats, food, gear) survives a page refresh via localStorage
    save() {
      if (!ready) return;
      try { localStorage.setItem(KEY, JSON.stringify({ lvl: this.lvl, xp: this.xp, gold: this.gold, pts: this.pts, stats: this.stats, inv: this.inv, shop: RW.shop.dump(), q: RW.quests && RW.quests.dump(), tr: RW.treasure && RW.treasure.dump(), sp: RW.spirits && RW.spirits.dump(), hs: RW.heartstone && RW.heartstone.dump(), fi: RW.fishing && RW.fishing.dump(), ar: RW.archery && RW.archery.dump(), dn: RW.daynight && RW.daynight.dump() })); } catch (e) {}
    },
    load() {
      try {
        const d = JSON.parse(localStorage.getItem(KEY) || 'null'), n = (v, def) => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : def);
        if (d) {
          this.lvl = Math.max(1, n(d.lvl, 1)); this.xp = n(d.xp, 0); this.gold = n(d.gold, 0); this.pts = n(d.pts, 0);
          for (const k in this.stats) this.stats[k] = n(d.stats && d.stats[k], 0);
          for (const k of Object.keys(FOOD).concat(RW.USE_DATA.map(u => u[0]), SCROLLS.map(s => s[0]))) if (d.inv && n(d.inv[k], 0)) this.inv[k] = n(d.inv[k], 0);
          RW.shop.restore(d.shop); RW.quests && RW.quests.restore(d.q); RW.treasure && RW.treasure.restore(d.tr); RW.spirits && RW.spirits.restore(d.sp); RW.heartstone && RW.heartstone.restore(d.hs); RW.fishing && RW.fishing.restore(d.fi); RW.archery && RW.archery.restore(d.ar); RW.daynight && RW.daynight.restore(d.dn);
        }
      } catch (e) {}
      ready = true; RW.player.hp = RW.player.maxHp; this.render();
    },
    wipe() { ready = false; try { localStorage.removeItem(KEY); } catch (e) {} location.reload(); },
    toggleStats() { statsOpen = !statsOpen; $('stats').hidden = !statsOpen; this.render(); },
    // gold drops as little coins that pop out, then fly to the player
    spawnCoins(x, y, z, gold) {
      const n = Math.min(6, Math.max(1, Math.ceil(gold / 3)));
      for (let i = 0; i < n; i++) {
        const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: coinTex })); m.scale.set(0.42, 0.42, 1); m.position.set(x, y, z); scene.add(m);
        const a = Math.random() * 6.283, s = 1.5 + Math.random() * 2;
        coins.push({ m, v: Math.floor(gold / n) + (i < gold % n ? 1 : 0), vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: 4 + Math.random() * 2, t: 0 });
      }
    },
    update(dt) {
      const p = RW.player; if (this.blinkT > 0) this.blinkT -= dt;
      if (this.gear.spr && !p.dead && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + this.gear.spr * K.sprRegen * dt);
      for (let i = coins.length - 1; i >= 0; i--) {
        const c = coins[i], m = c.m; c.t += dt;
        const gy = (p.inside ? 0 : RW.heightAt(m.position.x, m.position.z)) + 0.3, dx = p.x - m.position.x, dz = p.z - m.position.z, d = Math.hypot(dx, dz);
        if (c.t > 0.6 && d < 6 && !p.dead) { const s = Math.min(d, (6 + (6 - d) * 3) * dt); m.position.x += dx / d * s; m.position.z += dz / d * s; m.position.y += (p.y + 1 - m.position.y) * Math.min(1, dt * 8); }
        else {
          m.position.x += c.vx * dt; m.position.z += c.vz * dt; c.vy -= 16 * dt; m.position.y += c.vy * dt;
          if (m.position.y < gy) { m.position.y = gy; c.vy = c.vy < -2 ? -c.vy * 0.4 : 0; c.vx *= 0.7; c.vz *= 0.7; }
        }
        if ((c.t > 0.6 && d < 0.9 && !p.dead) || c.t > 40) {
          if (c.t <= 40) { this.gold += c.v; this.render(); }
          scene.remove(m); m.material.dispose(); coins.splice(i, 1);
        }
      }
      if (toastT > 0) { toastT -= dt; if (toastT < 0.5) $('toast').style.opacity = Math.max(0, toastT / 0.5); }
    },
    render() {
      this.save();
      const t = RW.t, n = need(this.lvl);
      $('rpg-lv').textContent = t('lv') + ' ' + this.lvl;
      $('rpg-xp').style.width = (this.xp / n * 100) + '%'; $('rpg-xpn').textContent = this.xp + '/' + n;
      $('rpg-gold').innerHTML = RW.iconHtml('coin', '💰') + ' ' + this.gold;
      $('btn-stats').textContent = t('stats') + ' (C)' + (this.pts ? '  ● ' + this.pts : '');
      $('hotbar').innerHTML = RW.USE_DATA.map((u, i) => '<span class="' + (this.count(u[0]) ? '' : 'empty') + '" title="' + t('it_' + u[0]) + ' (+' + (u[1] > 5000 ? 'MAX' : u[1]) + ')"><kbd>F' + (i + 4) + '</kbd>' + RW.iconHtml(u[0], RW.USE_ICON[u[0]]) + ' ' + this.count(u[0]) + '</span>').join('') + SCROLLS.map(([k, ic, key]) => '<span class="' + (this.count(k) ? '' : 'empty') + '" title="' + t('it_' + k) + '"><kbd>' + key + '</kbd>' + RW.iconHtml(k, ic) + ' ' + this.count(k) + '</span>').join('');
      $('inv').innerHTML = Object.keys(FOOD).filter(k => this.count(k) > 0).map(k => '<span title="' + t('crop_' + k) + '">' + RW.iconHtml(k, FOOD[k]) + ' ' + this.count(k) + '</span>').join('');
      if (!statsOpen) return;
      const rows = [['str', Math.round(this.stats.str * K.strDmg * 100)], ['vit', this.stats.vit * K.vitHp], ['agi', Math.round(this.stats.agi * K.agiSpeed * 100)]];
      $('stats-body').innerHTML = '<div class="srow"><b>' + t('lv') + ' ' + this.lvl + '</b><span>' + t('points') + ': <b>' + this.pts + '</b></span></div>' +
        rows.map(([k, bonus]) => '<div class="srow"><span><b>' + t('st_' + k) + '</b> ' + this.stats[k] + '<br><small>' + t('st_' + k + '_d').replace('{n}', bonus) + '</small></span><button data-k="' + k + '"' + (this.pts ? '' : ' disabled') + '>+</button></div>').join('') +
        (Object.values(this.gear).some(v => v) ? '<div class="srow"><small>' + t('gear') + ': ' + ['atk', 'def', 'agi', 'luck', 'spr'].filter(k => this.gear[k]).map(k => t('s_' + k) + ' ' + (this.gear[k] > 0 ? '+' : '') + this.gear[k]).join(' · ') + '</small></div>' : '') +
        '<div class="srow"><span>' + t('gold') + '</span><b>💰 ' + this.gold + '</b></div><div class="srow"><small>' + t('saved') + '</small><button class="wipe" id="btn-wipe">' + t('wipe') + '</button></div>';
      $('btn-wipe').onclick = e => { e.target.blur(); if (confirm(t('wipe_ask'))) R.wipe(); };
      $('stats-body').querySelectorAll('button[data-k]').forEach(b => { b.onclick = e => { e.target.blur(); R.spend(b.dataset.k); }; });
      $('stats-title').textContent = t('stats');
    }
  };
})();
