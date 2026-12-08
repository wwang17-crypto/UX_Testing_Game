/* Extra monster kinds (bat, slime, skeleton, goblin): pixel art drawn in code, same 4-frame atlas format as the golem.
   Registered in RW.mobKinds and spawned through RW.Golem(scene, x, z, variant, kind). */
(function () {
  const OUT = '#0a0e14', NF = 4, cache = {};
  const hash = (x, y) => { const h = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return h - Math.floor(h); };

  // drawing tools bound to one atlas frame
  function tools(g, ox) {
    const P = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(ox + x, y, w, h); };
    // shaded pixel ellipse, light from top-left; ramp = [deep, dark, mid, light, highlight]
    const blob = (cx, cy, rx, ry, r, grit = 0.2) => {
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry, d = nx * nx + ny * ny;
        if (d > 1) continue;
        const s = (-nx * 0.5 - ny * 0.7) - d * 0.7 + (hash(x, y) - 0.5) * grit;
        P(x, y, 1, 1, r[s > 0.35 ? 4 : s > 0.05 ? 3 : s > -0.3 ? 2 : s > -0.65 ? 1 : 0]);
      }
    };
    return { P, blob };
  }
  function atlas(key, W, H, draw) {
    if (cache[key]) return cache[key];
    const c = document.createElement('canvas'); c.width = W * NF; c.height = H;
    const g = c.getContext('2d');
    for (let f = 0; f < NF; f++) draw(tools(g, f * W), f);
    const d = g.getImageData(0, 0, c.width, H).data, w = c.width;
    const a = (x, y) => (x < 0 || y < 0 || x >= w || y >= H) ? 0 : d[(y * w + x) * 4 + 3];
    g.fillStyle = OUT; // 1px dark outline around each silhouette
    for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) if (!a(x, y) && (a(x - 1, y) || a(x + 1, y) || a(x, y - 1) || a(x, y + 1))) g.fillRect(x, y, 1, 1);
    return cache[key] = c;
  }

  // ---------- bat 48x32 : frames = wing positions up / mid / down / mid ----------
  const BAT = [
    { body: ['#150c1c', '#2c1a3c', '#4c3068', '#74509c', '#a888d0'], wing: ['#3a0c18', '#6a1428', '#a02840', '#d04c64'], hex: 0x4c3068, hex2: 0xa02840 },
    { body: ['#0c1420', '#1c2c44', '#34507c', '#5c84b8', '#98c0e8'], wing: ['#0c2438', '#144c68', '#2c84a0', '#58b8d0'], hex: 0x34507c, hex2: 0x2c84a0 }
  ];
  const batDraw = V => (T, f) => {
    const { P, blob } = T, tipY = [3, 13, 26, 13][f], by = f === 2 ? 1 : 0, W = V.wing;
    for (const s of [-1, 1]) for (let i = 0; i < 20; i++) {
      const x = s < 0 ? 19 - i : 28 + i, k = i / 19;
      const top = Math.round(15 + (tipY - 15) * k), bot = Math.round(22 + (tipY - 22) * 0.55 * k) + ((i % 5) === 4 ? 1 : 0);
      const y0 = Math.min(top, bot), y1 = Math.max(top, bot);
      for (let y = y0; y <= y1; y++) P(x, y, 1, 1, y === y0 ? W[3] : y === y1 ? W[0] : (i + y) % 7 === 0 ? W[1] : W[2]);
      if (i === 19) P(x, y0 - 1, 1, 1, W[3]); // claw tip
    }
    blob(24, 19 + by, 5, 6.5, V.body); blob(24, 12 + by, 5, 4.5, V.body);
    P(20, 6 + by, 2, 4, V.body[2]); P(26, 6 + by, 2, 4, V.body[2]); P(20, 6 + by, 1, 3, V.body[3]); P(27, 6 + by, 1, 3, V.body[1]); // ears
    P(21, 12 + by, 2, 2, '#ff3030'); P(26, 12 + by, 2, 2, '#ff3030'); P(21, 12 + by, 1, 1, '#ffc0c0'); P(26, 12 + by, 1, 1, '#ffc0c0');
    P(22, 15 + by, 5, 1, '#1a0a14'); P(22, 16 + by, 1, 2, '#ffffff'); P(26, 16 + by, 1, 2, '#ffffff'); // fangs
    P(22, 25 + by, 1, 3, V.body[1]); P(26, 25 + by, 1, 3, V.body[1]);
  };

  // ---------- slime 40x28 : 0 idle, 1 squash, 2 idle (taller), 3 stretch ----------
  const SLIME = [
    { gel: ['#0c4a1c', '#168a2c', '#38c84c', '#88f080', '#d8ffd0'], hex: 0x38c84c, hex2: 0x88f080 },
    { gel: ['#1c1060', '#3a30b0', '#6a5cf0', '#a498ff', '#e4e0ff'], hex: 0x6a5cf0, hex2: 0xa498ff }
  ];
  const slimeDraw = V => (T, f) => {
    const { P, blob } = T, [rx, ry] = [[17, 11], [19, 9], [16, 12], [14, 14]][f], cy = 27 - ry, G = V.gel;
    blob(20, cy, rx, ry, G, 0.12);
    for (const [bx, by, br] of [[26, 0.35, 1.5], [14, 0.6, 1]]) blob(bx, cy + ry * by, br, br, [G[1], G[1], G[2], G[2], G[3]], 0); // bubbles inside
    P(20 - rx * 0.55 | 0, cy - ry * 0.55 | 0, 3, 2, G[4]); P(20 - rx * 0.55 + 3 | 0, cy - ry * 0.55 + 2 | 0, 1, 1, G[4]); // shine
    const ey = cy - 1;
    P(13, ey, 3, 5, '#10202a'); P(24, ey, 3, 5, '#10202a'); P(14, ey, 1, 2, '#ffffff'); P(25, ey, 1, 2, '#ffffff');
    P(18, ey + 6, 4, 1, '#10202a'); P(17, ey + 5, 1, 1, '#10202a'); P(22, ey + 5, 1, 1, '#10202a');
  };

  // ---------- skeleton 40x56 : swordsman, walk frames swing legs / arms ----------
  const SKEL = [
    { bone: ['#3a3426', '#7a7058', '#b8ae90', '#e0d8c0', '#fffbe8'], eye: '#ff4020', hex: 0xb8ae90, hex2: 0xe0d8c0 },
    { bone: ['#2a3040', '#505c78', '#8a98b8', '#b8c4e0', '#eef4ff'], eye: '#30e0ff', hex: 0x8a98b8, hex2: 0xb8c4e0 }
  ];
  const skelDraw = V => (T, f) => {
    const { P, blob } = T, B = V.bone, b = f === 2 ? 1 : 0, step = f === 1 ? 1 : f === 3 ? -1 : 0;
    for (const s of [-1, 1]) { // legs
      const x = 20 + s * 5 - 1 + (s > 0 ? step : -step) * 2;
      P(x, 38 + b, 3, 8, B[2]); P(x, 38 + b, 1, 8, B[3]); P(x + 2, 38 + b, 1, 8, B[1]);
      blob(x + 1, 46, 2.2, 2, B); P(x, 47, 3, 6, B[2]); P(x, 47, 1, 6, B[3]); P(x + 2, 47, 1, 6, B[1]);
      P(x - 1, 53, 6, 2, B[2]); P(x - 1, 54, 6, 1, B[1]);
    }
    blob(20, 37 + b, 6.5, 3.2, B);
    P(19, 17 + b, 2, 20, B[1]); for (let y = 18; y < 36; y += 3) P(19, y + b, 2, 1, B[3]); // spine
    [14, 14, 12, 10].forEach((w, k) => { const y = 19 + b + k * 4, x = 20 - w / 2; P(x, y, w, 2, B[2]); P(x, y, w, 1, B[3]); P(x, y + 1, w, 1, B[1]); P(19, y, 2, 2, B[1]); P(x, y, 1, 2, B[0]); P(x + w - 1, y, 1, 2, B[0]); });
    blob(12, 18 + b, 3.2, 3, B); blob(28, 18 + b, 3.2, 3, B);
    P(9 + step, 20 + b, 3, 8, B[2]); P(9 + step, 20 + b, 1, 8, B[3]); P(8 - step, 28 + b, 3, 7, B[2]); blob(9 - step, 36 + b, 2.2, 2, B);
    P(28, 20 + b, 3, 8, B[2]); P(28, 20 + b, 1, 8, B[3]); P(30, 28 + b, 3, 6, B[2]); blob(31, 35 + b, 2.2, 2, B);
    P(31, 10 + b, 2, 24, '#b8c0cc'); P(31, 10 + b, 1, 24, '#f0f4f8'); P(32, 10 + b, 1, 24, '#7a8494'); P(31, 9 + b, 1, 1, '#f0f4f8'); // sword
    P(29, 34 + b, 6, 2, '#6a4a2a'); P(31, 36 + b, 2, 3, '#4a3018');
    blob(20, 9 + b, 7.5, 7, B); blob(20, 15 + b, 5, 2.6, B);
    P(15, 8 + b, 4, 4, '#08080c'); P(22, 8 + b, 4, 4, '#08080c'); P(16, 9 + b, 2, 2, V.eye); P(23, 9 + b, 2, 2, V.eye);
    P(19, 12 + b, 2, 2, B[0]); P(17, 15 + b, 7, 1, '#f4f0e0'); for (let x = 18; x < 24; x += 2) P(x, 16 + b, 1, 1, '#08080c');
  };

  // ---------- goblin 40x52 : hunched, dagger, leather vest ----------
  const GOB = [
    { skin: ['#1a3a10', '#2e6a1c', '#52a02c', '#86d048', '#c0f080'], hex: 0x52a02c, hex2: 0x86d048 },
    { skin: ['#10303a', '#1c5a68', '#2c90a0', '#5cc8d0', '#a8f0f0'], hex: 0x2c90a0, hex2: 0x5cc8d0 }
  ];
  const LEATHER = ['#2a1810', '#4a2e1c', '#7a5030', '#a87848', '#d0a070'];
  const gobDraw = V => (T, f) => {
    const { P, blob } = T, G = V.skin, b = f === 2 ? 1 : 0, step = f === 1 ? 1 : f === 3 ? -1 : 0;
    blob(16 - step, 44, 3.2, 6.5, G); blob(25 + step, 44, 3.2, 6.5, G); blob(15 - step, 50, 4.5, 2.2, G); blob(26 + step, 50, 4.5, 2.2, G);
    blob(20, 31 + b, 7.5, 8.5, G);
    blob(20, 32 + b, 6.5, 7.5, LEATHER, 0.3); P(19, 25 + b, 2, 13, G[2]); P(19, 25 + b, 1, 13, G[3]); // open vest
    P(13, 38 + b, 14, 2, LEATHER[1]); P(19, 38 + b, 2, 2, '#e0b030');
    P(14, 40, 12, 4, LEATHER[2]); for (let x = 14; x < 26; x += 3) P(x, 44, 2, 1, LEATHER[2]); P(14, 40, 12, 1, LEATHER[3]);
    blob(11 + step, 32 + b, 2.6, 6, G); blob(10 + step, 39 + b, 2.6, 2.6, G);
    blob(29 - step, 32 + b, 2.6, 6, G); blob(30 - step, 39 + b, 2.6, 2.6, G);
    P(31 - step, 27 + b, 2, 10, '#c8d0d8'); P(31 - step, 27 + b, 1, 10, '#ffffff'); P(32 - step, 27 + b, 1, 10, '#7a8494'); P(31 - step, 26 + b, 1, 1, '#ffffff');
    P(29 - step, 37 + b, 6, 1, '#6a4a2a');
    for (let i = 0; i < 8; i++) { // pointed ears
      const y = 14 - (i >> 1) + b, h = Math.max(1, 4 - (i >> 1));
      P(12 - i, y, 1, h, i < 3 ? G[3] : G[2]); P(27 + i, y, 1, h, i < 3 ? G[2] : G[1]);
    }
    P(10, 14 + b, 2, 2, '#c07070'); P(28, 14 + b, 2, 2, '#c07070');
    blob(20, 15 + b, 8, 7, G); blob(20, 18 + b, 2.2, 2, G, 0.1);
    P(14, 12 + b, 5, 1, G[0]); P(21, 12 + b, 5, 1, G[0]);
    P(15, 14 + b, 4, 3, '#ffe030'); P(22, 14 + b, 4, 3, '#ffe030'); P(17, 14 + b, 1, 3, '#201000'); P(23, 14 + b, 1, 3, '#201000');
    P(16, 21 + b, 8, 1, '#2a0a0a'); P(16, 19 + b, 1, 3, '#f4f0e0'); P(23, 19 + b, 1, 3, '#f4f0e0');
  };

  const kind = (W, H, hgt, hp, speed, radius, pals, draw, extra) => Object.assign({
    W, H, hgt, hp, speed, radius, pals, atlas: v => atlas(draw.name + v, W, H, draw(pals[v]))
  }, extra);
  RW.mobKinds = {
    bat: kind(48, 32, 1.5, 20, 4.6, 0.9, BAT, batDraw, { fly: true, lift: 1.1, frameFn: t => Math.floor(t * 9) % 4, chase: { aggro: 16, mul: 1.1, reach: 1.1, windup: 0.3, cd: 1.2, dmg: 8, retreat: true } }),
    slime: kind(40, 28, 1.5, 40, 1.7, 1.1, SLIME, slimeDraw),
    skeleton: kind(40, 56, 2.5, 50, 3.0, 1.0, SKEL, skelDraw),
    goblin: kind(40, 52, 2.1, 40, 3.6, 0.9, GOB, gobDraw, { chase: { aggro: 14, mul: 1, reach: 1.2, windup: 0.4, cd: 1.3, dmg: 12 } })
  };
})();
