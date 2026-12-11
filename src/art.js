/* Pixel-art painters for the world: ground texture (grass, flowers, dirt path, cobblestone, pond, sand) and prop sprites
   (trees, bushes, rocks, grass tufts, wooden fence). Everything is drawn in code - no image assets. */
RW.art = (function () {
  const HALF = RW.C.HALF, WORLD = HALF * 2, T = 3072, K = T / WORLD, AREA = (WORLD / 200) ** 2; // ground texture: 3072 px over the whole map (~7 px per metre)
  const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const pal = a => a.map(rgb);
  const rng = seed => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
  const ih = (x, y) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const nearest = t => { t.magFilter = t.minFilter = THREE.NearestFilter; t.encoding = THREE.sRGBEncoding; return t; };

  const GRASS = pal(['#2f7424', '#388228', '#42912e', '#4ea136']), TUFT_D = rgb('#2a6a1c'), TUFT_L = rgb('#78d04c');
  const DIRT = pal(['#8a5c34', '#a07040', '#b08050']), SAND = pal(['#c8a868', '#d8b878', '#e2c68a']), WET = pal(['#a88a50', '#b89a5c']);
  const ROCK = pal(['#40342f', '#52443d', '#665650']), STONE = pal(['#7c7c88', '#8c8c98', '#9c9ca8']), MORTAR = rgb('#4a4a54');
  const FLOWERS = [rgb('#ffffff'), rgb('#ff8fb8'), rgb('#6aa8ff'), rgb('#ffe060')];

  // ground: weightAt(x, z, out) fills out = [slow, bumpy, safe] weights (see terrain.js)
  function ground(weightAt, vnoise) {
    const PAINTED_PLAZA = !!(RW.asset && RW.asset('floor_v_cobble'));
    const c = document.createElement('canvas'); c.width = c.height = T;
    const g = c.getContext('2d'), img = g.createImageData(T, T), d = img.data, kind = new Uint8Array(T * T), w = [0, 0, 0];
    // kind: 0 grass, 1 water, 2 sand, 3 dirt, 4 cobble, 5 rim rock
    const put = (x, y, col) => { if (x < 0 || y < 0 || x >= T || y >= T) return; const i = (y * T + x) * 4; d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255; };
    for (let ty = 0; ty < T; ty++) for (let tx = 0; tx < T; tx++) {
      const x = (tx + 0.5) / K - HALF, z = (ty + 0.5) / K - HALF, n = ih(tx, ty), m = Math.max(Math.abs(x), Math.abs(z));
      weightAt(x, z, w);
      const j = 0.8 + n * 0.4, sl = w[0] * j, bu = w[1] * j, sf = w[2] * j; // multiplicative dither: zero weight stays zero
      const blk = vnoise(x * 0.8, z * 0.8) * 0.7 + vnoise(x * 3.1, z * 3.1) * 0.3;
      let col, k = 0;
      if (m > HALF - 18 + (n - 0.5) * 3) { col = ROCK[(n * 3) | 0]; k = 5; }
      else if (sl > 0.5) { // pond: rippling water, darker in the middle
        const v = (Math.sin(x * 3.1 + Math.sin(z * 2.3) * 2) + Math.sin(z * 2.7 + Math.sin(x * 1.9) * 2)) * 0.5;
        col = v > 0.85 ? rgb('#8cd0ff') : v > 0.55 ? rgb('#3c8cf0') : v < -0.55 || w[0] > 0.97 && v < -0.2 ? rgb('#1858b8') : rgb('#2870e0'); k = 1;
      }
      else if (sl > 0.44) { col = rgb('#eef6ff'); k = 2; }             // shoreline foam
      else if (sl > 0.2) { col = WET[(n * 2) | 0]; k = 2; }            // wet sand
      else if (sl > 0.03) { col = SAND[1 + ((n * 2) | 0)]; k = 2; }
      else if (bu > 0.5) { col = SAND[Math.min(2, (blk * 3.5 + (n - 0.5)) | 0)]; k = 2; }
      else if (sf > 0.5) {
        if (!PAINTED_PLAZA && Math.hypot(x, z) < 13 + (n - 0.5) * 1.2) { // cobblestone plaza: brick rows with offset (v1.4: replaced by the painted floor_v_cobble decal when it exists, dirt underneath)
          const row = Math.floor(ty / 8), off = (row & 1) * 6, cx = Math.floor((tx + off) / 12), lx = (tx + off) % 12, ly = ty % 8;
          if (lx === 0 || ly === 0) col = MORTAR;
          else { const b = STONE[(ih(cx, row) * 3) | 0]; const f = (lx === 1 || ly === 1) ? 1.18 : (lx === 11 || ly === 7) ? 0.8 : 1; col = [Math.min(255, b[0] * f), Math.min(255, b[1] * f), Math.min(255, b[2] * f)]; }
          k = 4;
        } else if (PAINTED_PLAZA && Math.hypot(x, z) > 19.5 + (blk - 0.5) * 5) { col = GRASS[2]; k = 0; } // v1.5: painted village keeps dirt only around the plaza and houses, grass beyond the fence
        else { col = DIRT[Math.min(2, (blk * 3.5 + (n - 0.5)) | 0)]; k = 3; }
      }
      else {
        const wob = (vnoise(x * 0.15 + 7, z * 0.15) - 0.5) * 1.6, pw = 1.3 + vnoise(x * 0.3, 5) * 0.7, pwz = 1.3 + vnoise(5, z * 0.3) * 0.7;
        const onX = Math.abs(z - wob) < pw && Math.abs(x) > 10 && Math.abs(x) < HALF - 45, onZ = Math.abs(x - wob) < pwz && Math.abs(z) > 10 && Math.abs(z) < HALF - 45;
        if (onX || onZ) { // dirt paths leading out of the plaza
          const edge = onX ? pw - Math.abs(z - wob) : pwz - Math.abs(x - wob);
          col = edge < 0.22 ? DIRT[0] : DIRT[1 + ((blk * 2 + n * 0.8) | 0) % 2]; k = 3;
        } else col = GRASS[Math.max(0, Math.min(3, (blk * 4 + (n - 0.5) * 1.1) | 0))];
      }
      kind[ty * T + tx] = k; put(tx, ty, col);
    }
    // decorations, placed with a seeded rng so the world is identical every run
    const r = rng(77), at = (x, y) => (x < 0 || y < 0 || x >= T || y >= T) ? -1 : kind[y * T + x];
    const pick = (want, tries, fn) => { for (let i = 0; i < tries; i++) { const x = (r() * T) | 0, y = (r() * T) | 0; if (at(x, y) === want) fn(x, y); } };
    pick(0, 9000 * AREA, (x, y) => { // grass tufts
      for (const [dx, dy, c2] of [[0, 0, TUFT_D], [-1, 0, TUFT_D], [1, 0, TUFT_D], [0, -1, TUFT_L], [-1, -2, TUFT_L], [1, -2, TUFT_L]]) if (at(x + dx, y + dy) === 0) put(x + dx, y + dy, c2);
    });
    for (let q = 0; q < 170 * AREA; q++) { // flower patches (one colour per patch)
      const cx = (r() * T) | 0, cy = (r() * T) | 0; if (at(cx, cy) !== 0) continue;
      const fc = FLOWERS[(r() * 4) | 0], cnt = 8 + ((r() * 9) | 0);
      for (let i = 0; i < cnt; i++) {
        const x = cx + (((r() - 0.5) * 2 * 2.5 * K) | 0), y = cy + (((r() - 0.5) * 2 * 2 * K) | 0); if (at(x, y) !== 0) continue;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(x + dx, y + dy, fc);
        put(x, y, fc === FLOWERS[3] ? rgb('#ffffff') : FLOWERS[3]);
      }
    }
    const pebble = (x, y, big) => {
      const s = big ? 3 : 2, a = rgb('#8a8a94'), b = rgb('#b4b4be'), sh = rgb('#4a4650');
      for (let j = 0; j < s; j++) for (let i = 0; i < s + 1; i++) put(x + i, y + j, a);
      put(x, y, b); put(x + 1, y, b); for (let i = 1; i < s + 2; i++) put(x + i, y + s, sh);
    };
    pick(2, 7000 * AREA, (x, y) => { if (r() < 0.8) pebble(x, y, false); else pebble(x, y, true); });
    pick(3, 2500 * AREA, (x, y) => pebble(x, y, false));
    g.putImageData(img, 0, 0);
    // v1.5 splat map for the painted ground (terrain.js blends floor_v_grass / floor_v_dirt over the pixel colours with it):
    // r = grass, g = dirt (paths, plaza ring), b = slow noise used to mix two scales of the grass so its tiling doesn't show. Linear filtered = soft edges.
    if (RW.asset && RW.asset('floor_v_grass')) {
      const S = 1024, sc = document.createElement('canvas'); sc.width = sc.height = S;
      const sg = sc.getContext('2d'), si = sg.createImageData(S, S), sd = si.data, st = T / S;
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const kk = kind[((y * st + 1) | 0) * T + ((x * st + 1) | 0)], o = (y * S + x) * 4, wx = (x + 0.5) / S * WORLD - HALF, wz = (y + 0.5) / S * WORLD - HALF;
        sd[o] = kk === 0 ? 255 : 0; sd[o + 1] = kk === 3 ? 255 : 0; sd[o + 2] = 255 * Math.max(0, Math.min(1, vnoise(wx * 0.07, wz * 0.07) * 1.6 - 0.3)); sd[o + 3] = 255;
      }
      sg.putImageData(si, 0, 0);
      const stx = new THREE.CanvasTexture(sc); stx.magFilter = THREE.LinearFilter; stx.minFilter = THREE.LinearMipmapLinearFilter; RW.art.groundSplat = stx;
    }
    return nearest(new THREE.CanvasTexture(c));
  }

  // ---- prop sprites ----
  function tools(g, ox = 0) { // ox: x offset of the current frame inside a multi-frame atlas
    const P = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect((x | 0) + ox, y | 0, w, h); };
    const blob = (cx, cy, rx, ry, rp, grit = 0.2) => {
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry, dd = nx * nx + ny * ny; if (dd > 1) continue;
        const s = (-nx * 0.5 - ny * 0.7) - dd * 0.7 + (ih(x, y) - 0.5) * grit;
        P(x, y, 1, 1, rp[s > 0.35 ? 4 : s > 0.05 ? 3 : s > -0.3 ? 2 : s > -0.65 ? 1 : 0]);
      }
    };
    const inside = (x, y) => g.getImageData((x | 0) + ox, y | 0, 1, 1).data[3] > 0;
    return { P, blob, inside };
  }
  // draw(tools, rng, frameIndex) once per frame into a horizontal atlas of `frames` frames, then add a 1px outline. Returns the canvas.
  function paint(w, h, outline, draw, frames = 1) {
    const c = document.createElement('canvas'); c.width = w * frames; c.height = h;
    const g = c.getContext('2d');
    for (let f = 0; f < frames; f++) draw(tools(g, f * w), rng(w * 31 + h + f * 7), f);
    const W = c.width, d = g.getImageData(0, 0, W, h).data, a = (x, y) => (x < 0 || y < 0 || x >= W || y >= h) ? 0 : d[(y * W + x) * 4 + 3];
    g.fillStyle = outline;
    for (let y = 0; y < h; y++) for (let x = 0; x < W; x++) if (!a(x, y) && (a(x - 1, y) || a(x + 1, y) || a(x, y - 1) || a(x, y + 1))) g.fillRect(x, y, 1, 1);
    return c;
  }
  const sprite = (w, h, outline, draw) => nearest(new THREE.CanvasTexture(paint(w, h, outline, draw)));
  const WOOD = ['#2a1808', '#4a2e14', '#7a4e24', '#a87038', '#d09858'];
  const GREEN = ['#12361a', '#1f6228', '#2e8a36', '#4cb04a', '#94e07a'];
  const PALS = {
    green: GREEN,
    autumn: ['#5a1c0c', '#9c3e18', '#d4602a', '#f09040', '#ffc878'],
    teal: ['#0c3236', '#1c6264', '#2c8c88', '#52b8aa', '#a4ecd8'],
    stone: ['#2a2c34', '#4a4e5a', '#7a808e', '#a8aebc', '#d8dce8']
  };
  const TREE_OUT = '#0e1a10';

  const art = {
    ground, paint, nearest,
    tree: kind => sprite(64, 80, TREE_OUT, (T2, r) => {
      const { P, blob, inside } = T2, R = PALS[kind];
      P(28, 46, 8, 30, WOOD[2]); P(28, 46, 2, 30, WOOD[3]); P(34, 46, 2, 30, WOOD[1]); P(24, 72, 16, 4, WOOD[2]); P(21, 75, 8, 3, WOOD[1]); P(35, 75, 8, 3, WOOD[1]);
      blob(32, 26, 22, 20, R, 0.25); blob(15, 34, 12, 10, R, 0.25); blob(49, 34, 12, 10, R, 0.25); blob(32, 11, 14, 10, R, 0.25); blob(22, 16, 9, 8, R, 0.25); blob(44, 18, 9, 8, R, 0.25);
      for (let i = 0; i < 110; i++) { const x = 6 + r() * 52, y = 3 + r() * 46; if (inside(x, y)) P(x, y, 1 + (r() < 0.3), 1, R[r() < 0.5 ? 4 : r() < 0.5 ? 3 : 0]); }
    }),
    bush: kind => sprite(40, 32, TREE_OUT, (T2, r) => {
      const { P, blob, inside } = T2;
      blob(20, 20, 16, 11, GREEN, 0.25); blob(10, 22, 9, 8, GREEN, 0.25); blob(30, 22, 9, 8, GREEN, 0.25); blob(20, 13, 10, 8, GREEN, 0.25);
      for (let i = 0; i < 40; i++) { const x = 3 + r() * 34, y = 4 + r() * 24; if (inside(x, y)) P(x, y, 1, 1, GREEN[r() < 0.5 ? 4 : 0]); }
      for (let i = 0, n = 0; i < 80 && n < 11; i++) {
        const x = 5 + r() * 30, y = 6 + r() * 20; if (!inside(x, y)) continue; n++;
        if (kind === 'flower') { P(x, y, 2, 2, '#ffffff'); P(x, y, 1, 1, '#ffe060'); } else if (kind === 'berry') { P(x, y, 2, 2, '#d82828'); P(x, y, 1, 1, '#ff9090'); }
      }
    }),
    rock: () => sprite(40, 28, '#0e1014', (T2, r) => {
      const { P, blob } = T2, R = PALS.stone;
      blob(13, 20, 10, 7, R, 0.3); blob(27, 19, 12, 9, R, 0.3); blob(21, 11, 8, 6, R, 0.3); blob(35, 24, 5, 3, R, 0.3);
      for (let i = 0; i < 7; i++) P(10 + r() * 20, 8 + r() * 6, 2, 1, '#4a8a3a'); // moss
    }),
    tuft: () => sprite(24, 20, '#0e2a10', (T2, r) => {
      const { P } = T2;
      for (let i = 0; i < 7; i++) {
        const bx = 4 + i * 2.6, h = 8 + ((i * 5) % 6), lean = (i - 3) * 0.7;
        for (let k = 0; k < h; k++) P(bx + lean * k / h, 19 - k, 2, 1, GREEN[(i + (k > h * 0.6 ? 2 : 1)) % 3 + 2]);
      }
    }),
    fence: () => sprite(56, 40, '#140a04', (T2) => {
      const { P } = T2;
      for (const y of [13, 25]) { P(4, y, 48, 6, WOOD[2]); P(4, y, 48, 1, WOOD[4]); P(4, y + 5, 48, 1, WOOD[1]); P(4, y + 2, 48, 1, WOOD[3]); }
      for (const x of [3, 45]) { P(x, 6, 8, 32, WOOD[2]); P(x, 6, 2, 32, WOOD[3]); P(x + 6, 6, 2, 32, WOOD[1]); P(x, 5, 8, 2, WOOD[4]); P(x + 1, 4, 6, 1, WOOD[3]); }
    })
  };
  return art;
})();
