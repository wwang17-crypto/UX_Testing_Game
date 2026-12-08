/* Equipment art, all drawn in code: (1) a pixel icon for every shop item, (2) the hero sprite re-composed with the worn gear
   (armor / cloak / boots are re-coloured, weapon blade, headgear and charm are drawn on top). Colours per item: [dark, mid, light]. */
(function () {
  const COL = {
    w1: ['#6a4018', '#a8742e', '#d8a860'], w2: ['#505868', '#9098a8', '#d0d8e4'], w3: ['#58607a', '#a8b4cc', '#eaf0fa'], w4: ['#1c4a78', '#3c88c8', '#a8dcff'], w5: ['#14141c', '#383848', '#6c6c84'],
    w6: ['#1c5a48', '#38b090', '#b0ffe0'], w7: ['#6a5a18', '#d8b838', '#fff0a0'], w8: ['#6a1818', '#c83838', '#ffa090'], w9: ['#303048', '#e8e8f0', '#ffffff'], w10: ['#40208a', '#9060f0', '#e0d0ff'],
    h1: ['#807048', '#d8c898', '#fff4d0'], h2: ['#4a2c14', '#8a5a2c', '#c08850'], h3: ['#606878', '#b8c0d0', '#f0f4ff'], h4: ['#101018', '#303048', '#585878'], h5: ['#a81818', '#ff6a28', '#ffd060'],
    h6: ['#4a1878', '#8a38c8', '#e8c040'], h7: ['#a0a8b8', '#e8f0f8', '#ffffff'], h8: ['#8a5a08', '#e8b020', '#fff080'],
    b1: ['#6a5a3c', '#b8a478', '#f0e4c0'], b2: ['#3a4a1c', '#6a8a34', '#b0c870'], b3: ['#40444c', '#8a9098', '#d8dce4'], b4: ['#0c0c18', '#282848', '#50508a'], b5: ['#5a2a10', '#b8682c', '#f0b070'],
    b6: ['#3a2068', '#7a58c0', '#d8c8ff'], b7: ['#20283a', '#5a6a88', '#b8c8e8'], b8: ['#6a4a08', '#d8a820', '#fff0a0'], b9: ['#8a98a8', '#e0e8f0', '#ffffff'], b10: ['#0c3a48', '#1890a8', '#80f0e8'],
    c1: ['#3a3028', '#6a5a48', '#a8987c'], c2: ['#5a3a18', '#a8722c', '#e0b060'], c3: ['#2a1c14', '#5a3c24', '#8a6038'], c4: ['#a82870', '#e870c0', '#80e8d8'], c5: ['#4a1018', '#a02028', '#e05050'],
    c6: ['#8a3c08', '#e0801c', '#ffd070'], c7: ['#7a3008', '#e07018', '#ffc060'], c8: ['#0c4a2c', '#1c9a58', '#f0c840'], c9: ['#6a7aa8', '#c8d8f8', '#ffffff'],
    f1: ['#5a4418', '#b89848', '#e8d890'], f2: ['#2a3048', '#586890', '#98a8d0'], f3: ['#383c48', '#787e90', '#c0c8d8'], f4: ['#6a4a28', '#c09058', '#f0d0a0'], f5: ['#285a88', '#58a8e0', '#e0f4ff'],
    f6: ['#7a3008', '#e07018', '#ffc060'], f7: ['#0c4a2c', '#1c9a58', '#90f0b0'], f8: ['#8a98a8', '#f0f4fa', '#ffffff'], f9: ['#2a1050', '#6a30c0', '#d0a0ff'],
    a1: ['#6a1c48', '#d84890', '#ffb0d8'], a2: ['#3a5a18', '#78a838', '#d0f080'], a3: ['#4a3018', '#8a6034', '#c8a070'], a4: ['#4a2a10', '#8a5428', '#c8a060'], a5: ['#0c5a40', '#28c090', '#b0ffe8'],
    a6: ['#6a4a08', '#d8b030', '#fff0a0'], a7: ['#184a8a', '#4890e8', '#c0e0ff'], a8: ['#6a5a30', '#e8d8a0', '#ffffff'], a9: ['#6a3a08', '#c87820', '#ffd080'], a10: ['#6a4a08', '#f0c030', '#fff8c0']
  };
  const STRIPED = { c7: 1, f6: 1 }, GLOW = { w6: 1, w7: 1, w8: 1, w9: 1, w10: 1, b10: 1, c9: 1, f9: 1, a10: 1 };
  const GOLD = '#d8a830', SKIN = '#e0b890', OUT = '#2a1608';
  const rp = p => [p[0], p[0], p[1], p[2], p[2]];

  // ---------- shop icons (24 x 24) ----------
  const iconDraw = {
    weapon: (T, id, p) => {
      const { P } = T, [d, m, l] = p;
      for (let k = 2; k < 16; k++) { const x = 6 + k, y = 17 - k; P(x, y, 3, 3, m); P(x, y, 1, 2, l); P(x + 2, y + 1, 1, 2, d); }
      P(20, 1, 2, 2, l);
      for (let k = 0; k < 7; k++) P(4 + k, 13 + k, 2, 2, GOLD);
      P(3, 19, 2, 2, '#6a3c18'); P(2, 21, 2, 2, '#6a3c18'); P(1, 22, 3, 2, GOLD);
      if (id === 'w7') for (const [x, y] of [[12, 9], [15, 6], [18, 4]]) P(x, y, 1, 1, '#ffffff');
      if (id === 'w10' || id === 'w9') { P(18, 8, 1, 1, '#ffffff'); P(17, 7, 3, 1, l); P(18, 6, 1, 3, l); }
    },
    head: (T, id, p) => {
      const { P, blob } = T, [d, m, l] = p;
      if (id === 'h1') { P(3, 10, 18, 5, m); P(3, 10, 18, 1, l); P(3, 14, 18, 1, d); P(19, 9, 4, 4, m); P(20, 13, 2, 8, m); P(18, 14, 2, 6, d); }
      else if (id === 'h2') { blob(12, 13, 10, 8, rp(p), 0.2); P(2, 15, 20, 3, d); P(2, 15, 20, 1, m); }
      else if (id === 'h3') { for (let k = 0; k < 15; k++) P(4 + k, 18 - k, 2, 2, l); blob(5, 18, 3, 3, rp(p), 0); P(17, 4, 4, 2, m); }
      else if (id === 'h4') { P(7, 3, 10, 14, m); P(7, 3, 2, 14, l); P(15, 3, 2, 14, d); P(2, 16, 20, 3, d); P(2, 16, 20, 1, m); P(10, 9, 4, 3, GOLD); }
      else if (id === 'h5') { for (let k = 0; k < 17; k++) { P(5 + k, 18 - k, 3, 3, m); P(4 + k, 19 - k, 1, 3, d); P(6 + k, 17 - k, 1, 2, l); } P(19, 2, 3, 3, l); P(3, 20, 3, 3, m); }
      else if (id === 'h6') { blob(12, 12, 9, 8, [p[0], p[0], p[1], p[1], p[1]], 0.1); P(3, 14, 18, 4, GOLD); P(3, 14, 18, 1, '#fff0a0'); P(11, 15, 2, 2, '#e03030'); }
      else if (id === 'h7') { P(2, 10, 8, 6, m); P(14, 10, 8, 6, m); P(2, 10, 8, 1, l); P(14, 10, 8, 1, l); P(10, 11, 4, 4, l); P(9, 15, 3, 7, d); P(12, 15, 3, 7, m); }
      else { P(3, 15, 18, 5, m); P(3, 15, 18, 1, l); P(3, 19, 18, 1, d); P(3, 8, 4, 7, m); P(10, 4, 4, 11, m); P(17, 8, 4, 7, m); P(4, 8, 1, 7, l); P(11, 4, 1, 11, l); P(11, 16, 2, 2, '#e03030'); P(1, 5, 2, 8, '#e03030'); P(21, 5, 2, 8, '#e03030'); }
    },
    body: (T, id, p) => {
      const { P } = T, [d, m, l] = p, armor = /^b(3|5|7|8|9|10)$/.test(id);
      P(1, 5, 5, 10, m); P(18, 5, 5, 10, m); P(5, 4, 14, 17, m); P(5, 4, 3, 17, l); P(17, 4, 2, 17, d); P(10, 4, 4, 2, SKIN); P(1, 5, 1, 10, l); P(22, 5, 1, 10, d);
      P(5, 14, 14, 2, d);
      if (armor) { P(0, 3, 7, 4, l); P(17, 3, 7, 4, l); P(8, 6, 8, 7, l); P(8, 6, 8, 1, '#ffffff'); P(11, 15, 2, 2, GOLD); }
      if (id === 'b3') for (let y = 6; y < 20; y += 2) for (let x = 6; x < 18; x += 2) P(x + (y & 2 ? 1 : 0), y, 1, 1, d);
      if (id === 'b4') P(7, 7, 10, 1, l);
      if (id === 'b6') { P(11, 6, 2, 10, l); P(7, 9, 10, 1, l); }
      if (id === 'b8') for (let y = 8; y < 14; y += 2) P(8, y, 8, 1, GOLD);
    },
    cloak: (T, id, p) => {
      const { P, blob } = T, [d, m, l] = p;
      for (let y = 5; y < 22; y++) { const w = 9 + (y - 5) * 0.55 | 0; P(12 - w, y, w * 2, 1, y % 5 === 0 ? d : m); P(12 - w, y, 2, 1, l); }
      P(3, 3, 18, 3, d); P(3, 3, 18, 1, l); P(11, 4, 2, 3, GOLD);
      if (id === 'c2') { blob(5, 7, 5, 4, rp(p), 0); blob(19, 7, 5, 4, rp(p), 0); P(2, 10, 20, 2, d); }
      if (id === 'c5') { blob(12, 14, 6, 6, [GOLD, GOLD, '#b8c0d0', '#e8f0ff', '#ffffff'], 0); P(10, 12, 2, 2, '#ffffff'); }
      if (id === 'c7') for (let y = 8; y < 22; y += 3) { P(5 + (y & 1) * 2, y, 3, 1, '#2a1008'); P(15 - (y & 1) * 2, y, 3, 1, '#2a1008'); }
      if (id === 'c4') for (let y = 8; y < 22; y += 2) P(6, y, 12, 1, l);
    },
    feet: (T, id, p) => {
      const { P } = T, [d, m, l] = p;
      P(6, 2, 9, 14, m); P(6, 2, 9, 3, l); P(6, 5, 2, 11, l); P(13, 5, 2, 11, d); P(4, 14, 17, 6, m); P(3, 19, 19, 3, d); P(4, 14, 17, 1, l); P(18, 14, 3, 5, d);
      if (id === 'f6') for (let y = 6; y < 20; y += 3) P(8, y, 5, 1, '#2a1008');
      if (id === 'f5') { P(15, 5, 6, 2, l); P(17, 3, 5, 2, l); }
      if (id === 'f8') P(6, 10, 9, 2, GOLD);
    },
    acc: (T, id, p) => {
      const { P, blob } = T, [d, m, l] = p, ring = (r, c, n) => { for (let a = 0; a < n; a++) { const t = a / n * 6.283; P(12 + Math.cos(t) * r - 1, 12 + Math.sin(t) * r - 1, 3, 3, a % 3 === 0 ? l : c); } };
      if (id === 'a1') { blob(12, 15, 7, 6, rp(p), 0.1); P(9, 7, 6, 3, d); P(11, 2, 2, 6, l); P(11, 14, 2, 2, '#ffe070'); P(11, 21, 2, 3, m); }
      else if (id === 'a2') for (let k = 0; k < 19; k++) { P(2 + k, 20 - k, 3, 3, m); P(2 + k, 20 - k, 1, 2, l); if (k % 4 === 2) P(3 + k, 21 - k, 1, 1, d); }
      else if (id === 'a3') { P(3, 6, 18, 12, m); P(3, 6, 18, 2, l); P(3, 16, 18, 2, d); P(11, 10, 3, 3, GOLD); P(5, 9, 1, 6, d); P(18, 9, 1, 6, d); }
      else if (id === 'a4') ring(8, m, 12);
      else if (id === 'a5') ring(8, m, 20);
      else if (id === 'a6') { blob(12, 12, 9, 9, [d, d, m, l, l], 0); blob(12, 12, 6, 6, ['#406080', '#6090b0', '#a0d0e8', '#d8f0ff', '#ffffff'], 0); for (const x of [8, 11, 14]) P(x, 3, 2, 1, d); }
      else if (id === 'a7') { blob(12, 11, 8, 8, [d, d, m, l, l], 0); blob(12, 11, 6, 6, ['#305a98', '#4890e8', '#80c0ff', '#c0e0ff', '#ffffff'], 0); P(11, 19, 3, 5, d); P(11, 19, 1, 5, m); }
      else if (id === 'a8') { ring(8, '#c8b880', 8); for (let a = 0; a < 8; a++) { const t = a / 8 * 6.283; P(12 + Math.cos(t) * 8 - 1, 12 + Math.sin(t) * 8, 2, 3, l); } }
      else if (id === 'a9') { blob(12, 16, 7, 6, rp(p), 0.1); blob(12, 8, 4, 4, rp(p), 0.1); P(10, 11, 5, 2, d); P(11, 2, 2, 3, d); P(8, 3, 8, 1, '#c8a060'); }
      else blob(12, 12, 9, 9, [d, d, m, l, l], 0.1), P(8, 8, 3, 3, '#ffffff'), P(7, 7, 1, 1, '#fffbe8');
    }
  };
  const iconCache = {};
  function icon(id, slot) {
    const art = RW.asset('icon_' + id); if (art) return art.u;
    return iconCache[id] || (iconCache[id] = RW.art.paint(24, 24, OUT, T => iconDraw[slot](T, id, COL[id]), 1).toDataURL());
  }

  // ---------- worn gear on the hero (139 x 220 illustration) ----------
  const hero = RW.hero = {
    eq: {}, ready: false, canvas: document.createElement('canvas'),
    init(sp) {
      this.sp = sp; const img = new Image(), c = this.canvas; c.width = 139; c.height = 220;
      img.onload = () => {
        this.base = img; const tex = new THREE.CanvasTexture(c); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.encoding = THREE.sRGBEncoding;
        sp.mat.map = tex; sp.mat.needsUpdate = true; this.tex = tex; this.ready = true; this.draw();
      };
      img.src = SPRITE_DATA_URLS['assets/hero_hunter.png'];
    },
    apply(eq) { this.eq = Object.assign({}, eq); if (this.ready) this.draw(); },
    draw() {
      const eq = this.eq, c = this.canvas, g = c.getContext('2d'), W = 139, H = 220;
      g.clearRect(0, 0, W, H); g.drawImage(this.base, 0, 0);
      const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
      const ramp = id => COL[id].map(rgb);
      const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      const map = (R, L) => L < 0.5 ? mix(R[0], R[1], L * 2) : mix(R[1], R[2], (L - 0.5) * 2);
      if (eq.body || eq.cloak || eq.feet) {
        const im = g.getImageData(0, 0, W, H), d = im.data, RB = eq.body && ramp(eq.body), RC = eq.cloak && ramp(eq.cloak), RF = eq.feet && ramp(eq.feet);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const i = (y * W + x) * 4, r = d[i], gg = d[i + 1], b = d[i + 2]; if (d[i + 3] < 8) continue;
          const L = (0.299 * r + 0.587 * gg + 0.114 * b) / 255; let col = null;
          if (RC && y >= 84 && r > gg * 1.5 && r > b * 1.5 && r > 70 && !(y < 104 && x >= 46 && x <= 106)) col = map(RC, STRIPED[eq.cloak] && (x + y * 0.6 | 0) % 9 < 2 ? L * 0.5 : L);
          else if (RB && x >= 34 && x <= 106 && y >= 90 && y <= 156 && ((b > r + 10 && b >= gg) || (Math.min(r, gg, b) > 140 && b >= r - 4))) col = map(RB, L);
          else if (RF && y >= 172 && r > gg * 1.12 && gg > b * 1.1 && r > 55) col = map(RF, STRIPED[eq.feet] && (x + y * 0.6 | 0) % 8 < 2 ? L * 0.5 : L);
          if (col) { d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; }
        }
        g.putImageData(im, 0, 0);
      }
      const poly = (pts, fill, line) => { g.beginPath(); pts.forEach(([x, y], k) => k ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fillStyle = fill; g.fill(); if (line) { g.strokeStyle = line; g.lineWidth = 1.5; g.stroke(); } };
      const rect = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
      const disc = (x, y, r, col) => { g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fillStyle = col; g.fill(); };
      if (eq.cloak === 'c2') for (const [x, y] of [[46, 98], [100, 98]]) { disc(x, y, 10, COL.c2[1]); disc(x - 2, y - 2, 6, COL.c2[2]); } // shoulder guards
      if (eq.cloak === 'c5') { disc(80, 113, 9, GOLD); disc(80, 113, 7, '#d8e4f4'); disc(77, 110, 2.5, '#ffffff'); }
      if (eq.weapon) { // blade drawn over the original one, along the same line
        const [d1, m1, l1] = COL[eq.weapon], gx = 63, gy = 158, len = eq.weapon === 'w1' ? 0.75 : 1, tx = gx + 75 * len, ty = gy + 30 * len, nx = -0.371, ny = 0.928, hw = eq.weapon === 'w1' ? 7 : 6;
        g.save(); if (GLOW[eq.weapon]) { g.shadowColor = m1; g.shadowBlur = 10; }
        poly([[gx + nx * hw, gy + ny * hw], [gx - nx * hw, gy - ny * hw], [tx, ty]], m1, d1);
        g.restore();
        poly([[gx - nx * hw + 1, gy - ny * hw + 1], [gx - nx * hw * 0.2, gy - ny * hw * 0.2], [tx, ty]], l1);
        g.strokeStyle = d1; g.lineWidth = 1; g.beginPath(); g.moveTo(gx + 4, gy + 1); g.lineTo(tx - 6, ty - 2); g.stroke();
        if (eq.weapon === 'w7') for (const k of [0.3, 0.5, 0.7]) disc(gx + 75 * k, gy + 30 * k, 1.6, '#ffffff');
      }
      const hd = eq.head && COL[eq.head];
      if (hd) {
        const [d1, m1, l1] = hd;
        if (eq.head === 'h1') { rect(40, 31, 70, 7, m1); rect(40, 31, 70, 2, l1); rect(40, 37, 70, 1, d1); poly([[38, 32], [28, 52], [34, 54], [42, 38]], m1, d1); poly([[42, 34], [38, 58], [44, 58], [48, 38]], d1); }
        else if (eq.head === 'h2') { g.beginPath(); g.ellipse(75, 30, 38, 22, 0, Math.PI, 0); g.fillStyle = m1; g.fill(); rect(37, 28, 76, 7, d1); rect(37, 28, 76, 2, l1); }
        else if (eq.head === 'h3') { g.strokeStyle = l1; g.lineWidth = 3; g.beginPath(); g.moveTo(44, 44); g.lineTo(66, 14); g.stroke(); disc(44, 44, 4.5, l1); disc(44, 44, 2.5, '#ffffff'); }
        else if (eq.head === 'h4') { rect(56, 2, 38, 28, m1); rect(56, 2, 8, 28, l1); rect(86, 2, 8, 28, d1); rect(36, 28, 78, 6, d1); rect(36, 28, 78, 2, m1); rect(68, 12, 14, 8, GOLD); }
        else if (eq.head === 'h5') { g.save(); g.shadowColor = m1; g.shadowBlur = 6; g.beginPath(); g.ellipse(106, 18, 8, 22, 0.7, 0, 6.283); g.fillStyle = m1; g.fill(); g.restore(); g.beginPath(); g.ellipse(106, 18, 3, 18, 0.7, 0, 6.283); g.fillStyle = l1; g.fill(); g.strokeStyle = d1; g.lineWidth = 1.5; g.beginPath(); g.moveTo(96, 36); g.lineTo(118, 0); g.stroke(); }
        else if (eq.head === 'h6') { g.beginPath(); g.ellipse(75, 30, 38, 22, 0, Math.PI, 0); g.fillStyle = m1; g.fill(); rect(37, 27, 76, 7, l1); rect(37, 27, 76, 2, '#fff0a0'); disc(75, 24, 4, '#e03030'); }
        else if (eq.head === 'h7') { rect(40, 32, 70, 6, m1); rect(40, 32, 70, 2, l1); poly([[108, 35], [124, 24], [126, 44]], m1, d1); poly([[108, 35], [96, 22], [94, 44]], m1, d1); disc(108, 36, 5, l1); poly([[106, 38], [96, 64], [104, 62], [110, 42]], l1, d1); poly([[110, 38], [124, 62], [116, 62], [108, 42]], m1, d1); }
        else { rect(44, 28, 62, 9, m1); rect(44, 28, 62, 2, l1); rect(44, 36, 62, 1, d1); for (const x of [46, 70, 94]) poly([[x, 28], [x + 7, 8], [x + 14, 28]], m1, d1); disc(75, 32, 3.5, '#e03030'); poly([[104, 26], [124, 8], [118, 36]], '#e03030', d1); poly([[46, 26], [26, 8], [32, 36]], '#e03030', d1); }
      }
      if (eq.acc) { // charm hanging from the belt, or a bangle on the left forearm
        const [d1, m1, l1] = COL[eq.acc];
        if (/^a(3|5|8)$/.test(eq.acc)) { rect(34, 128, 20, 7, m1); rect(34, 128, 20, 2, l1); rect(34, 133, 20, 2, d1); }
        else { g.strokeStyle = l1; g.lineWidth = 1.5; g.beginPath(); g.moveTo(98, 137); g.lineTo(98, 150); g.stroke(); g.save(); if (GLOW[eq.acc]) { g.shadowColor = m1; g.shadowBlur = 8; } disc(98, 156, 7, m1); g.restore(); disc(96, 153, 2.5, l1); }
      }
      if (this.tex) this.tex.needsUpdate = true;
    }
  };
  RW.gearArt = { icon, COL };
})();
