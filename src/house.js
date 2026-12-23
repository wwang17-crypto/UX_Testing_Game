/* Cottage next to the spawn point. Walk into its door to enter a farm room: a small zoo of adopted pets on the left and a vegetable /
   fruit garden with a pond on the right. The room is built far away from the map (C.HOUSE.ix, iz) and the player is teleported there
   with a fade. All art is drawn in code, restyled after three reference sheets: pixel farm tiles (tilled soil, crop growth stages,
   fences with gates, pond, flower bushes), cel-shaded pet companions (chunky brown outline, big heads, blush) and a top-down village
   map (terracotta roofs, stone walls, well, haystacks). */
(function () {
  const C = RW.C, HS = C.HOUSE, A = RW.art, IX = HS.ix, IZ = HS.iz, ih = (x, y) => { const h = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return h - Math.floor(h); };
  const WOOD = ['#3a2010', '#6a3c18', '#a05e28', '#c88038', '#e8a858'];   // warm fence / door wood
  const CREAM = ['#8a7a5c', '#b8a880', '#e0d0a8', '#f4e8c8', '#fff8e0'];
  const TILE = ['#5a2410', '#9a3e1a', '#cc5e2c', '#e88444', '#f8ac6c'];   // terracotta roof
  const STONE = ['#4a4a54', '#6a6a76', '#8c8c98', '#aeaeb8', '#d0d0da'];
  const LEAF = ['#1a4a14', '#2e7a1c', '#4aa82c', '#78d048', '#b8f080'];
  const OUT = '#2a1608', PET_OUT = '#4a2a14';
  const tex = (w, h, draw, frames) => A.nearest(new THREE.CanvasTexture(A.paint(w, h, OUT, draw, frames)));
  const canvas = (w, h, draw, frames, out = OUT) => A.paint(w, h, out, draw, frames);
  const ramp = (a, b, c, d, e) => [a, b, c, d, e];

  // ---------- exterior cottage (112 x 100 px): big terracotta roof, stone base, chimney ----------
  const houseDraw = T => {
    const { P } = T;
    P(84, 0, 12, 26, STONE[2]); P(84, 0, 4, 26, STONE[3]); P(93, 0, 3, 26, STONE[1]); for (let y = 5; y < 26; y += 5) P(84, y, 12, 1, STONE[0]); P(82, 0, 16, 3, STONE[3]); P(84, 1, 12, 1, '#2a2a30'); // chimney
    for (let y = 8; y < 56; y++) { // roof: tile rows, left side lit, right side in shade
      const hw = 28 + (y - 8) * 0.52, x0 = Math.round(56 - hw), x1 = Math.round(56 + hw), row = (y - 8) / 3 | 0;
      for (let x = x0; x < x1; x++) {
        const t = Math.floor((x + (row & 1) * 4) / 8), shade = x > 62 ? -1 : 0, c = Math.max(0, Math.min(4, 2 + ((t * 5 + row * 3) % 3 === 0 ? 1 : 0) + shade));
        P(x, y, 1, 1, (y - 8) % 3 === 2 ? TILE[Math.max(0, c - 1)] : (x + (row & 1) * 4) % 8 === 0 ? TILE[Math.max(0, c - 1)] : TILE[c]);
      }
    }
    for (let i = 0; i < 28; i++) P(10 + ih(i, 2) * 92, 14 + ih(i, 7) * 38, 2, 1, i % 3 ? '#5a8a2c' : '#8ab848'); // moss patches
    P(28, 8, 56, 2, TILE[4]); P(28, 10, 56, 1, TILE[3]); // ridge
    P(8, 54, 96, 3, TILE[0]); P(6, 53, 100, 1, TILE[1]);  // eaves shadow
    P(12, 57, 88, 39, CREAM[2]); for (let i = 0; i < 120; i++) P(13 + ih(i, 3) * 86, 58 + ih(i, 5) * 20, 1, 1, ih(i, 9) < 0.5 ? CREAM[3] : CREAM[1]);
    for (let y = 78; y < 96; y += 6) for (let x = 12; x < 100; x += 11) { const o = ((y - 78) / 6 & 1) * 5; P(x + o, y, 10, 5, STONE[2 + (((x + y) >> 3) % 2)]); P(x + o, y, 10, 1, STONE[3]); P(x + o + 10, y, 1, 6, STONE[0]); P(x + o, y + 5, 10, 1, STONE[1]); } // stone lower walls
    for (const x of [12, 40, 72, 96]) { P(x, 57, 4, 21, WOOD[2]); P(x, 57, 1, 21, WOOD[3]); P(x + 3, 57, 1, 21, WOOD[1]); }
    P(12, 76, 88, 3, WOOD[2]); P(12, 76, 88, 1, WOOD[4]);
    const win = (x, y) => {
      P(x - 2, y - 2, 20, 20, WOOD[1]); P(x - 1, y - 1, 18, 18, WOOD[2]); P(x, y, 16, 16, '#8cc8f0'); P(x, y, 16, 5, '#b8e0ff'); P(x + 7, y, 2, 16, WOOD[3]); P(x, y + 7, 16, 2, WOOD[3]);
      P(x - 5, y - 2, 4, 20, '#3c7a6a'); P(x - 5, y - 2, 1, 20, '#5aa890'); P(x + 17, y - 2, 4, 20, '#3c7a6a'); P(x + 20, y - 2, 1, 20, '#2a5a4c'); for (let i = 0; i < 4; i++) P(x - 4, y + i * 5, 2, 1, '#2a5a4c'); // shutters
      P(x - 3, y + 18, 22, 4, WOOD[2]); P(x - 3, y + 18, 22, 1, WOOD[4]); for (let i = 0; i < 5; i++) { P(x - 1 + i * 4, y + 15, 3, 3, ['#ff8fb8', '#ffffff', '#ffd860', '#ff8fb8', '#ffffff'][i]); P(x + i * 4, y + 17, 1, 1, LEAF[3]); }
    };
    win(24, 62); win(76, 62);
    P(46, 66, 20, 30, WOOD[1]); P(48, 68, 16, 28, WOOD[2]); P(50, 65, 12, 3, WOOD[2]); P(52, 64, 8, 1, WOOD[2]); // arched door
    for (const x of [52, 56, 60]) P(x, 68, 1, 28, WOOD[1]); P(48, 68, 2, 28, WOOD[3]); P(48, 80, 16, 2, WOOD[1]); P(60, 82, 2, 3, '#e8d070'); P(60, 82, 1, 1, '#ffffff');
    P(42, 96, 28, 3, STONE[2]); P(42, 96, 28, 1, STONE[3]);
    for (const x of [40, 68]) { P(x + 1, 69, 1, 3, WOOD[0]); P(x - 1, 72, 5, 7, '#ffd860'); P(x, 73, 3, 5, '#fff4b0'); P(x - 1, 72, 5, 1, WOOD[1]); P(x - 1, 78, 5, 1, WOOD[1]); }
    P(50, 58, 16, 7, WOOD[2]); P(50, 58, 16, 1, WOOD[4]); P(52, 60, 3, 3, '#3a2010'); P(51, 59, 1, 1, '#3a2010'); P(55, 59, 1, 1, '#3a2010'); P(53, 58, 1, 1, '#3a2010'); P(60, 60, 3, 4, '#e87020'); P(61, 58, 1, 3, LEAF[3]); P(62, 59, 1, 2, LEAF[2]); // sign: paw + carrot
  };

  // ---------- village props from the map reference ----------
  const propDraw = {
    well: T => { const { P, blob } = T; P(5, 14, 22, 3, WOOD[1]); for (let y = 18; y < 32; y += 5) for (let x = 3; x < 29; x += 6) { const o = ((y - 18) / 5 & 1) * 3; P(x + o, y, 6, 5, STONE[2 + ((x + y) >> 2) % 2]); P(x + o, y, 6, 1, STONE[3]); P(x + o + 5, y, 1, 5, STONE[0]); } P(3, 16, 26, 3, STONE[3]); P(5, 14, 3, 18, WOOD[2]); P(24, 14, 3, 18, WOOD[2]); P(5, 14, 1, 18, WOOD[3]); for (let i = 0; i < 9; i++) P(2 + i * 3, 5 + (i < 5 ? 5 - i : i - 3) * 0 + Math.abs(i - 4) * 1, 6, 2, i % 2 ? TILE[2] : TILE[3]); P(2, 9, 28, 2, TILE[1]); P(15, 11, 1, 5, '#c8b890'); P(13, 16, 5, 4, WOOD[3]); },
    hay: T => { const { P } = T, H = ramp('#8a6a20', '#c0961c', '#e0b838', '#f4d460', '#fff0a0'); for (let y = 2; y < 34; y++) { const hw = 3 + (y - 2) * 0.46; P(18 - hw, y, hw, 1, y % 4 === 0 ? H[1] : H[3]); P(18, y, hw, 1, y % 4 === 0 ? H[0] : H[2]); } P(16, 0, 4, 3, H[4]); P(2, 32, 32, 3, H[0]); for (let i = 0; i < 20; i++) P(5 + ih(i, 1) * 26, 8 + ih(i, 2) * 24, 3, 1, H[i % 2 ? 4 : 1]); },
    bush: (T, r, f, col) => { const { P, blob } = T; blob(14, 14, 12, 8, LEAF, 0.2); blob(8, 16, 7, 5, LEAF, 0.2); blob(21, 16, 7, 5, LEAF, 0.2); for (const [x, y] of [[7, 12], [13, 8], [19, 11], [24, 15], [10, 17], [16, 15]]) { P(x, y, 3, 3, col); P(x + 1, y + 1, 1, 1, '#ffe060'); P(x, y, 1, 1, '#ffffff'); } }
  };
  const FLOWER_COLORS = { white: '#ffffff', pink: '#ff8fc0', lavender: '#a888f0', yellow: '#ffd840' };

  // ---------- cel-shaded pet companions (56 x 50, 2 frames): big heads, chunky brown outline, blush, paws, whiskers ----------
  const cel = (a, b, c, d) => [a, a, b, c, d]; // flat 3-tone ramp for cel shading
  const PINK = '#ff9ab0', EYE = '#2a1608', CREAMW = '#fff4e0';
  const happy = (P, x, y) => { P(x + 1, y, 4, 1, EYE); P(x, y + 1, 1, 1, EYE); P(x + 5, y + 1, 1, 1, EYE); };         // closed, smiling eye (n shape)
  const dot = (P, x, y) => { P(x, y, 3, 4, EYE); P(x, y, 1, 1, '#ffffff'); P(x + 1, y + 2, 1, 1, '#4a3020'); };       // round eye with glint
  const blush = (P, x, y) => P(x, y, 5, 3, '#ffa0a0');
  const whisk = (P, x, y, dir) => { for (let i = 0; i < 3; i++) P(dir < 0 ? x - 7 : x, y + i * 2, 7, 1, CREAMW); };
  const petDraw = {
    cat: (T, r, f) => { const { P, blob } = T, O = cel('#c8601c', '#f08a2c', '#ffb050', '#ffd488'), G = ['#1a5a2a', '#2e8a3e', '#46b058', '#6ad078', '#9aeaa0'], b = f, W = cel('#d8c8b0', '#f4ead8', '#fffaf0', '#ffffff');
      blob(7, 33, 5.5, 13, O, 0); for (const y of [26, 31, 36, 41]) P(2, y, 10, 2, O[1]); P(2, 21, 8, 3, W[2]); P(3 + f, 20, 5, 2, W[3]);       // striped tail
      blob(28, 38, 15, 11, O, 0); blob(28, 42, 8, 7, W, 0); blob(28, 20 - b, 17, 13.5, O, 0); blob(28, 25 - b, 7, 4.5, W, 0);
      P(12, 3 - b, 9, 10, O[2]); P(35, 3 - b, 9, 10, O[2]); P(14, 5 - b, 5, 7, PINK); P(37, 5 - b, 5, 7, PINK); P(12, 3 - b, 9, 2, O[1]); P(35, 3 - b, 9, 2, O[1]);
      for (const x of [25, 28, 31]) P(x, 8 - b, 2, 5 - (x === 28 ? 0 : 2), O[1]); for (const y of [20, 24]) { P(11, y - b, 4, 2, O[1]); P(41, y - b, 4, 2, O[1]); }
      happy(P, 19, 19 - b); happy(P, 32, 19 - b); blush(P, 14, 23 - b); blush(P, 38, 23 - b); P(27, 23 - b, 3, 2, '#e87080'); P(26, 25 - b, 2, 1, EYE); P(29, 25 - b, 2, 1, EYE); P(28, 25 - b, 1, 1, EYE);
      whisk(P, 12, 22 - b, -1); whisk(P, 44, 22 - b, 1);
      P(13, 29 - b, 31, 6, G[2]); P(13, 29 - b, 31, 1, G[3]); P(13, 34 - b, 31, 1, G[1]); for (let x = 15; x < 43; x += 4) P(x, 30 - b, 1, 4, G[3]); P(15, 31 - b, 28, 1, G[3]);
      P(36, 34 - b, 7, 12, G[2]); P(36, 34 - b, 1, 12, G[3]); P(41, 34 - b, 2, 12, G[1]); for (let i = 0; i < 4; i++) P(37 + i * 2, 46 - b, 1, 3, G[1]);
      blob(21, 47, 5, 3, W, 0); blob(36 + f, 47, 5, 3, W, 0); },
    corgi: (T, r, f) => { const { P, blob } = T, O = cel('#c8681c', '#f09030', '#ffb454', '#ffd890'), W = cel('#d8cdb8', '#f4ecdc', '#fffaf0', '#ffffff'), B = ['#1a3a1a', '#2e5a2e', '#46803e', '#68a458', '#9ad07c'];
      blob(8, 31, 5, 4.5, O, 0); blob(7, 33, 3, 3, W, 0);
      blob(25, 35, 18, 11, O, 0); blob(31, 40, 12, 6, W, 0); blob(38, 20 - f, 14.5, 12.5, O, 0); P(35, 9 - f, 6, 14, W[2]); blob(46, 25 - f, 7, 5.5, W, 0);
      P(27, 2 - f, 9, 15, O[2]); P(27, 2 - f, 2, 15, O[1]); P(29, 6 - f, 5, 9, PINK); P(43, 2 - f, 9, 15, O[2]); P(49, 2 - f, 2, 15, O[1]); P(45, 6 - f, 5, 9, PINK); P(27, 2 - f, 9, 2, '#8a4010'); P(43, 2 - f, 9, 2, '#8a4010');
      dot(P, 31, 17 - f); dot(P, 44, 17 - f); blush(P, 28, 24 - f); blush(P, 49, 24 - f); P(48, 22 - f, 5, 3, EYE); P(49, 22 - f, 1, 1, '#ffffff'); P(46, 28 - f, 6, 6, PINK); P(47, 28 - f, 4, 3, '#e0607a'); P(46, 27 - f, 6, 1, EYE);
      P(13, 26, 15, 16, B[2]); P(13, 26, 15, 2, B[3]); P(13, 26, 2, 16, B[3]); P(26, 26, 2, 16, B[1]); P(15, 32, 11, 5, B[1]); P(18, 33, 5, 3, '#e8c860'); P(18, 33, 5, 1, '#fff0a0'); P(29, 26, 3, 18, '#8a5a2c'); P(29, 26, 1, 18, '#b88850'); // backpack + strap
      P(12 + f, 44, 7, 6, W[2]); P(23, 44, 7, 6, W[2]); P(33 - f, 44, 7, 6, W[2]); P(42, 44, 7, 6, W[2]); P(12 + f, 49, 7, 1, W[0]); },
    hamster: (T, r, f) => { const { P, blob } = T, O = cel('#c88a40', '#e8aa5c', '#f8c880', '#ffe0b0'), C2 = cel('#e0c8a0', '#f4e0c0', '#fff0d8', '#fff8ec'), N = ['#3a1c08', '#6a3a14', '#8a5220', '#b87838', '#d8a060'];
      blob(28, 35 - f, 21, 15, O, 0); blob(28, 40 - f, 13, 10, C2, 0); blob(28, 19 - f, 18, 14, O, 0); blob(28, 24 - f, 9, 6, C2, 0);
      blob(13, 7 - f, 5, 5, O, 0); blob(43, 7 - f, 5, 5, O, 0); blob(13, 7 - f, 3, 3, PINK, 0); blob(43, 7 - f, 3, 3, PINK, 0);
      dot(P, 20, 16 - f); dot(P, 33, 16 - f); blush(P, 15, 22 - f); blush(P, 36, 22 - f); P(26, 21 - f, 4, 3, '#e08090'); P(27, 24 - f, 2, 2, EYE); P(24, 26 - f, 3, 1, EYE); P(29, 26 - f, 3, 1, EYE);
      whisk(P, 14, 21 - f, -1); whisk(P, 42, 21 - f, 1); P(10, 12 - f, 2, 3, '#a87038'); P(44, 12 - f, 2, 3, '#a87038');
      blob(28, 40 - f, 6, 7, N, 0); blob(28, 34 - f, 7, 4, N, 0); P(21, 33 - f, 14, 1, N[1]); P(27, 29 - f, 2, 3, N[1]); P(20, 36 - f, 4, 4, '#ffb0b8'); P(32, 36 - f, 4, 4, '#ffb0b8');
      blob(20, 48, 6, 3, '#ffb0b8', 0); blob(36 + f, 48, 6, 3, '#ffb0b8', 0); },
    duck: (T, r, f) => { const { P, blob } = T, W = cel('#c8c0b0', '#f0ebe0', '#fffaf0', '#ffffff'), Y = ['#a87008', '#d89a10', '#f0c020', '#ffe060', '#fff090'];
      blob(24, 33, 18, 13, W, 0); P(4, 22 - f, 9, 8, W[2]); P(2, 19 - f, 6, 6, W[1]); P(18, 28, 17, 10, W[1]); P(20, 29, 13, 1, W[0]); P(22, 33, 9, 1, W[0]);
      blob(35, 15 - f, 12, 11, W, 0); P(34, 3 - f, 3, 4, W[2]); P(37, 4 - f, 2, 3, W[1]);
      blob(47, 19 - f, 6, 4, '#f0a020', 0); P(44, 16 - f, 8, 2, '#ffd060'); P(44, 21 - f, 8, 1, '#c87810'); dot(P, 38, 11 - f); blush(P, 41, 18 - f);
      for (const x of [17 + f, 31 - f]) { P(x + 2, 40, 2, 3, '#f0a020'); P(x, 42, 9, 8, Y[2]); P(x, 42, 9, 2, Y[4]); P(x, 42, 2, 8, Y[3]); P(x + 7, 42, 2, 8, Y[1]); P(x, 49, 11, 1, Y[0]); P(x + 9, 47, 2, 2, Y[2]); } },
    hedgehog: (T, r, f) => { const { P, blob } = T, B = cel('#6a3c18', '#8a5a2c', '#aa7a44', '#c89860'), K = cel('#d8b890', '#f4d8b0', '#fff0d0', '#ffffff');
      blob(24, 30 - f, 21, 18, B, 0.1); for (let i = 0; i < 40; i++) { const a = Math.PI * (0.88 + i * 0.026), sx = 24 + Math.cos(a) * 21, sy = 30 - f + Math.sin(a) * 18; for (let k = 0; k < 6; k++) P(sx - k * 0.7, sy - k, 2, 1, i % 3 === 0 ? B[3] : B[1]); }
      for (let y = 18; y < 44; y += 3) for (let x = 6; x < 40; x += 4) P(x + (y % 2) * 2, y - f, 3, 1, ((x + y) >> 2) % 2 ? B[1] : B[3]);
      blob(42, 36 - f, 11, 9.5, K, 0); blob(52, 38 - f, 3, 2.6, ['#2a1608', '#3a2010', '#5a3418', '#6a4020', '#8a5a2c'], 0); dot(P, 44, 31 - f); P(46, 37 - f, 1, 1, EYE); blush(P, 39, 37 - f); P(45, 40 - f, 4, 1, EYE); P(37, 26 - f, 5, 6, '#ffb0b8'); P(36, 25 - f, 7, 3, K[1]);
      P(26, 12 - f, 12, 10, '#ffffff'); for (const [x, y] of [[26, 12], [32, 8], [37, 12], [34, 18], [28, 18]]) { P(x, y - f, 5, 5, '#ffffff'); P(x, y - f, 5, 1, '#e8e8e8'); } P(31, 13 - f, 5, 4, '#ffd840'); P(20, 18 - f, 8, 3, '#3a9a30'); P(40, 20 - f, 6, 3, '#3a9a30'); // flower + leaves
      P(18, 46, 8, 4, K[1]); P(34 + f, 46, 8, 4, K[1]); P(18, 49, 8, 1, '#8a5a2c'); },
    sheep: (T, r, f) => { const { P, blob } = T, W = cel('#d8d0c0', '#f4efe4', '#fffaf0', '#ffffff'), S = cel('#e0b8a0', '#f8dcc8', '#fff0e0', '#fff8f0'), D = ['#2a1a10', '#4a3020', '#6a4a34', '#8a6a50', '#a88a70'];
      for (const x of [15, 23, 33, 41]) { P(x + ((x < 28) !== (f === 1) ? 1 : 0), 40, 4, 10, D[2]); P(x + ((x < 28) !== (f === 1) ? 1 : 0), 47, 4, 3, D[0]); }
      blob(27, 33 - f, 19, 14, W, 0.1); blob(13, 27 - f, 9, 9, W, 0.1); blob(42, 24 - f, 8, 8, W, 0.1); blob(32, 10 - f, 11, 8, W, 0.1); blob(20, 22 - f, 9, 8, W, 0.1);
      blob(37, 23 - f, 9, 11, S, 0); P(23, 20 - f, 9, 5, S[2]); P(24, 21 - f, 7, 3, PINK); P(43, 20 - f, 10, 5, S[2]); P(44, 21 - f, 8, 3, PINK);
      dot(P, 32, 20 - f); dot(P, 40, 20 - f); blush(P, 28, 26 - f); blush(P, 42, 26 - f); P(36, 25 - f, 3, 2, '#e08090'); P(35, 27 - f, 5, 1, EYE); },
    redpanda: (T, r, f) => { const { P, blob } = T, R = cel('#8a2c10', '#c0501c', '#e07430', '#f09848'), W = cel('#d8ccc0', '#f4ece0', '#fffaf0', '#ffffff'), D = ['#1a0c08', '#2a1610', '#3c2218', '#5a3a2c', '#7a5a48'];
      blob(10, 33, 9, 16, R, 0); for (const y of [20, 26, 32, 38, 44]) P(2, y, 17, 3, D[2]); P(3, 16, 15, 3, W[2]);
      blob(32, 40 - f, 15, 10, R, 0); blob(33, 20 - f, 17, 13, R, 0); blob(26, 25 - f, 7, 5, W, 0); blob(41, 25 - f, 7, 5, W, 0); blob(33, 26 - f, 8, 5, W, 0);
      blob(19, 8 - f, 6, 6, R, 0); blob(47, 8 - f, 6, 6, R, 0); blob(19, 8 - f, 4, 4, W, 0); blob(47, 8 - f, 4, 4, W, 0); P(18, 6 - f, 3, 3, D[2]); P(46, 6 - f, 3, 3, D[2]);
      P(22, 11 - f, 5, 4, W[2]); P(40, 11 - f, 5, 4, W[2]); dot(P, 25, 17 - f); dot(P, 39, 17 - f); P(25, 21 - f, 1, 5, '#8a3a1c'); P(41, 21 - f, 1, 5, '#8a3a1c'); P(31, 24 - f, 4, 3, EYE); P(30, 28 - f, 6, 1, EYE); P(32, 27 - f, 2, 1, '#e08090'); blush(P, 22, 25 - f); blush(P, 43, 25 - f);
      P(38, 31, 14, 18, D[1]); P(39, 32, 12, 16, '#ffd040'); P(41, 34, 8, 12, '#fff4a0'); P(38, 31, 14, 2, D[3]); P(44, 28, 3, 4, D[3]); P(44, 38, 2, 12, D[1]); P(39, 40, 12, 1, D[1]); // glowing lantern
      blob(30, 39 - f, 9, 4, D, 0); blob(26, 48, 7, 3, D, 0); blob(44 + f, 48, 5, 3, D, 0); },
    goat: (T, r, f) => { const { P, blob } = T, W = cel('#d8d0c0', '#f4efe4', '#fffaf0', '#ffffff'), T2 = cel('#a87a48', '#c89c68', '#e0b888', '#f0d0a8'), D = ['#2a1a10', '#4a3020', '#6a4a34', '#8a6a50', '#a88a70'];
      P(6, 22, 6, 11, W[1]); P(5, 18, 4, 6, W[2]); for (const x of [12, 19, 30, 36]) { P(x + ((x < 24) !== (f === 1) ? 1 : 0), 38, 3, 12, D[2]); P(x + ((x < 24) !== (f === 1) ? 1 : 0), 47, 3, 3, D[0]); }
      blob(24, 33, 17, 11, W, 0); blob(17, 32, 8, 6, T2, 0); blob(38, 26, 8, 12, W, 0); blob(41, 18 - f, 12, 10.5, W, 0); blob(44, 15 - f, 6, 5, T2, 0);
      P(35, 2 - f, 4, 9, D[3]); P(36, 1 - f, 3, 3, D[3]); P(46, 2 - f, 4, 9, D[3]); P(47, 1 - f, 3, 3, D[3]); P(35, 2 - f, 1, 8, D[4]);
      P(27, 11 - f, 10, 5, W[1]); P(28, 12 - f, 8, 3, PINK); P(48, 12 - f, 8, 5, W[1]); P(49, 13 - f, 6, 3, PINK); dot(P, 38, 14 - f); dot(P, 47, 14 - f); blush(P, 35, 20 - f); blush(P, 49, 20 - f);
      blob(52, 22 - f, 4, 3, PINK, 0); P(42, 27 - f, 3, 4, W[1]); P(36, 28, 14, 3, '#8a5a2c'); P(36, 28, 14, 1, '#b88850'); P(41, 30, 5, 5, '#e8b020'); P(42, 30, 3, 2, '#ffe070'); P(43, 34, 1, 1, EYE); },
    sloth: (T, r, f) => { const { P, blob } = T, B = cel('#6a4424', '#8a5e34', '#aa7c48', '#c89c68'), K = cel('#d8c098', '#f0dcb8', '#fff0d0', '#ffffff'), L = ['#3a2010', '#5a3418', '#7a4c28', '#9a6638', '#b88450'];
      P(0, 38, 56, 12, L[2]); P(0, 38, 56, 3, L[3]); P(0, 47, 56, 3, L[1]); for (const [x, w] of [[4, 10], [24, 14], [42, 8]]) P(x, 43, w, 1, L[1]); P(50, 38, 6, 12, L[1]); blob(53, 44, 3.5, 5.5, L, 0); P(52, 42, 3, 4, L[0]);
      blob(30, 30 - f, 24, 12, B, 0.1); for (let i = 0; i < 26; i++) P(12 + ih(i, 3) * 38, 22 + ih(i, 5) * 16 - f, 2, 4, i % 2 ? B[1] : B[3]);
      blob(14, 27 - f, 12, 11, B, 0); blob(14, 28 - f, 9, 8, K, 0); P(5, 24 - f, 18, 5, '#6a4424'); P(4, 26 - f, 2, 4, '#6a4424'); P(22, 26 - f, 2, 4, '#6a4424');
      happy(P, 8, 25 - f); happy(P, 17, 25 - f); blush(P, 5, 30 - f); blush(P, 21, 30 - f); P(12, 29 - f, 4, 3, EYE); P(11, 33 - f, 6, 1, EYE); P(10, 32 - f, 1, 1, EYE); P(17, 32 - f, 1, 1, EYE);
      blob(32, 41 - f, 17, 5, B, 0); for (const x of [28, 33, 38]) { P(x, 44 - f, 3, 6, K[2]); P(x, 44 - f, 1, 6, K[3]); } P(0, 40, 10, 6, LEAF[2]); P(1, 40, 8, 2, LEAF[3]); P(2, 44, 7, 3, LEAF[1]); P(44, 35, 10, 5, LEAF[2]); P(45, 35, 8, 2, LEAF[3]); P(48, 31, 5, 5, LEAF[1]); }
  };
  const LEFT_FACING = { sloth: 1 }; // painted pets that look left in their image
  const PET = { cat: [1.7, 1.5], corgi: [1.8, 1.6], hamster: [1.6, 1.45], duck: [1.6, 1.45], hedgehog: [1.7, 1.5], sheep: [1.7, 1.5], redpanda: [1.8, 1.6], goat: [1.7, 1.5], sloth: [1.9, 1.7] };

  // ---------- crops (32 x 40), chunky like the farm tile sheet: 5 growth stages for wheat / carrot / corn ----------
  const SOIL = '#4a2814', SEED = '#2a1408';
  const WHEAT = ramp('#8a5a10', '#c8901c', '#f0b830', '#ffd860', '#fff0a0');
  const TOM = ramp('#6a0c0c', '#a81818', '#e03030', '#ff6a5a', '#ffc0b8'), PUMP = ramp('#6a2a08', '#a8480e', '#e07818', '#ffa840', '#ffd890');
  const MELON = ramp('#0e3a18', '#1c6a2c', '#34a048', '#5ccc6c', '#a0f0a0'), CORN = ramp('#8a6a10', '#d0a020', '#f0c840', '#ffe070', '#fff0a0');
  const CAB = ramp('#1c4a28', '#2e7a3c', '#4ea85a', '#7ed084', '#c0f0b0'), APPLE = ramp('#5a0c10', '#9a1820', '#d83030', '#ff6a58', '#ffc8c0');
  const blade = (P, x, y, len, lean, col, w = 2) => { for (let k = 0; k < len; k++) P(x + lean * k / len, y - k, w, 1, col); };
  const mound = P => { P(3, 35, 26, 5, '#5a3418'); P(5, 34, 22, 2, '#6a3c1c'); P(7, 33, 18, 1, '#8a5a2c'); P(3, 35, 26, 1, '#8a5a2c'); for (let x = 5; x < 28; x += 4) P(x, 37, 2, 1, '#3a2010'); };
  const stageDraw = {
    wheat: s => T => { const { P } = T; mound(P); if (!s) { for (const x of [9, 14, 19, 23]) P(x, 35, 2, 1, SEED); return; }
      for (const dx of [-8, -4, 0, 4, 8]) { const h = [0, 6, 12, 20, 26][s] - (Math.abs(dx) === 8 ? 3 : 0), x = 16 + dx, stem = s === 4 ? WHEAT[1] : LEAF[2];
        P(x, 36 - h, 1, h, stem); P(x + 1, 36 - h, 1, h, s === 4 ? WHEAT[2] : LEAF[3]);
        if (s < 3) { blade(P, x, 36 - h / 2, h / 2, dx > 0 ? 3 : -3, LEAF[3], 1); continue; }
        const L = s === 4 ? 12 : 7, top = 36 - h - L + 2; // ear: stacked grains with awns
        for (let k = 0; k < L; k += 2) { P(x - 1, top + k, 2, 2, s === 4 ? WHEAT[3] : LEAF[3]); P(x + 1, top + k + 1, 2, 2, s === 4 ? WHEAT[2] : LEAF[2]); }
        P(x, top - 1, 1, 1, s === 4 ? WHEAT[4] : LEAF[4]); if (s === 4) { P(x - 2, top + 1, 1, 6, WHEAT[1]); P(x + 3, top + 2, 1, 6, WHEAT[1]); P(x, top - 3, 1, 3, WHEAT[4]); }
        blade(P, x, 36, h * 0.45, dx > 0 ? 4 : -4, s === 4 ? WHEAT[1] : LEAF[2], 1); } },
    carrot: s => T => { const { P } = T; mound(P); if (!s) { for (const x of [10, 15, 20, 24]) P(x, 35, 2, 1, SEED); return; }
      const xs = [7, 13, 19, 25]; for (const x of xs) { const h = [0, 5, 10, 13, 15][s];
        blade(P, x, 35, h, -3, LEAF[2], 2); blade(P, x + 1, 35, h, 0, LEAF[3], 2); blade(P, x + 2, 35, h - 2, 3, LEAF[2], 2); if (s >= 2) blade(P, x + 1, 35, h + 3, 1, LEAF[4], 1);
        if (s >= 3) { P(x, 34, 4, 2, '#f08a20'); P(x, 34, 4, 1, '#ffb050'); if (s === 4) { P(x, 36, 4, 2, '#e07818'); P(x + 1, 38, 2, 1, '#b8500c'); } } } },
    corn: s => T => { const { P, blob } = T; mound(P); if (!s) { P(14, 37, 2, 1, SEED); P(18, 36, 2, 1, SEED); return; } const h = [0, 8, 16, 26, 34][s]; P(15, 38 - h, 3, h, LEAF[2]); P(15, 38 - h, 1, h, LEAF[4]); for (let i = 0; i < h / 3; i++) { P(14 - Math.min(9, i * 1.4 | 0), 36 - i * 3, 3 + (i < 4 ? 2 : 0), 2, i % 2 ? LEAF[1] : LEAF[2]); P(18 + Math.min(9, i * 1.4 | 0), 33 - i * 3, 3 + (i < 4 ? 2 : 0), 2, i % 2 ? LEAF[2] : LEAF[3]); } if (s >= 3) { blob(21, 38 - h * 0.55, 3.2, 6, CORN, 0.1); P(19, 38 - h * 0.55 + 3, 6, 5, '#6aaa4a'); } if (s === 4) { P(14, 2, 5, 5, '#d8c070'); P(15, 0, 1, 3, '#c0a050'); } }
  };
  const plantDraw = {
    cabbage: T => { const { P, blob } = T; blob(16, 29, 13, 10, CAB, 0); P(6, 27, 20, 1, CAB[1]); P(8, 32, 16, 1, CAB[1]); blob(15, 26, 5.5, 4.5, CAB, 0); P(15, 21, 1, 12, CAB[4]); P(9, 24, 3, 1, CAB[4]); P(20, 30, 3, 1, CAB[4]); },
    tomato: T => { const { P, blob } = T; P(15, 4, 2, 36, WOOD[2]); P(15, 4, 1, 36, WOOD[3]); for (const [x, y, rx, ry] of [[9, 14, 6, 5], [23, 20, 7, 6], [10, 27, 7, 6], [22, 10, 5, 4], [21, 32, 6, 5]]) blob(x, y, rx, ry, LEAF, 0); for (const [x, y] of [[7, 22], [22, 28], [12, 33], [24, 15], [9, 12]]) { blob(x, y, 3.4, 3.4, TOM, 0); P(x - 1, y - 4, 3, 1, LEAF[2]); } },
    strawberry: T => { const { P, blob } = T; for (const [x, y, rx, ry] of [[10, 31, 8, 6], [23, 32, 8, 6], [16, 26, 7, 6]]) blob(x, y, rx, ry, LEAF, 0); for (const [x, y] of [[8, 34], [22, 36], [16, 33], [27, 33], [12, 29]]) { blob(x, y, 2.8, 3.4, TOM, 0); P(x - 1, y - 1, 1, 1, '#ffe070'); P(x + 1, y + 1, 1, 1, '#ffe070'); P(x - 1, y - 4, 3, 1, LEAF[3]); } P(14, 20, 4, 4, '#ffffff'); P(15, 21, 2, 2, '#ffd860'); },
    melon: T => { const { P, blob } = T; blob(16, 31, 13, 9, MELON, 0); for (const x of [7, 11, 16, 21, 25]) P(x, 25 + (x === 16 ? 0 : 2), 2, 12 - (x === 16 ? 0 : 3), MELON[1]); for (let i = 0; i < 14; i++) P(4 + i * 1.5, 39 - Math.sin(i * 0.8) * 3, 2, 1, LEAF[2]); blob(27, 21, 4.5, 3.5, LEAF, 0); },
    apple: T => { const { P, blob } = T; P(14, 22, 5, 18, WOOD[2]); P(14, 22, 1, 18, WOOD[3]); P(18, 22, 1, 18, WOOD[1]); blob(16, 14, 13, 11, LEAF, 0); blob(8, 19, 7, 6, LEAF, 0); blob(24, 19, 7, 6, LEAF, 0); for (const [x, y] of [[9, 13], [20, 9], [24, 18], [14, 20], [7, 21], [17, 14]]) { blob(x, y, 2.6, 2.6, APPLE, 0); P(x, y - 4, 1, 2, WOOD[1]); } }
  };
  const PLANT = { wheat: [1.2, 1.4], carrot: [1.1, 1.0], corn: [1.4, 2.0], cabbage: [1.1, 0.95], tomato: [1.3, 1.6], strawberry: [1.1, 0.9], melon: [1.2, 1.0], apple: [1.8, 2.2] };

  // ---------- room decor ----------
  const decorDraw = {
    window: T => { const { P } = T; P(0, 0, 28, 36, WOOD[1]); P(1, 1, 26, 34, WOOD[2]); P(3, 3, 22, 30, '#9cd0f4'); P(3, 3, 22, 10, '#c4e4ff'); P(3, 24, 22, 9, '#6aa858'); P(8, 20, 8, 4, '#5a9448'); P(13, 3, 2, 30, WOOD[3]); P(3, 16, 22, 2, WOOD[3]); P(3, 4, 1, 1, '#ffffff'); P(5, 8, 3, 2, '#ffffff'); P(0, 2, 8, 28, CREAM[3]); P(20, 2, 8, 28, CREAM[3]); for (const x of [2, 5, 22, 25]) P(x, 3, 1, 26, CREAM[1]); P(0, 16, 8, 2, '#c8a860'); P(20, 16, 8, 2, '#c8a860'); P(0, 34, 28, 2, WOOD[3]); },
    painting: T => { const { P } = T; P(0, 0, 32, 26, WOOD[1]); P(1, 1, 30, 24, WOOD[3]); P(3, 3, 26, 20, '#8cc8f0'); P(3, 14, 26, 9, '#6aa858'); P(3, 17, 26, 6, '#4a8a3c'); P(14, 10, 8, 7, '#cc5e2c'); P(13, 8, 10, 3, '#9a3e1a'); P(17, 14, 2, 3, '#ffd860'); P(6, 5, 3, 3, '#fff0a0'); P(18, 18, 6, 1, '#78b0e0'); },
    clock: T => { const { P, blob } = T; blob(11, 11, 10, 11, WOOD, 0.1); blob(11, 11, 7, 8, CREAM, 0.05); P(11, 5, 1, 7, '#2a1808'); P(11, 11, 5, 1, '#2a1808'); P(10, 3, 3, 1, '#2a1808'); P(10, 18, 3, 1, '#2a1808'); P(18, 11, 1, 1, '#2a1808'); P(4, 11, 1, 1, '#2a1808'); P(10, 21, 3, 6, WOOD[2]); blob(11, 29, 3, 3, ramp('#8a6a10', '#c8a030', '#f0c840', '#ffe070', '#fff0a0'), 0.05); },
    plant: T => { const { P, blob } = T; P(5, 20, 14, 2, '#a85a30'); P(6, 22, 12, 9, '#a85a30'); P(6, 22, 3, 9, '#d07a48'); P(15, 22, 3, 9, '#7a3a1c'); P(7, 30, 10, 2, '#5a2a14'); for (const [x, y, rx, ry] of [[12, 12, 4, 9], [6, 14, 4, 7], [18, 14, 4, 7], [9, 8, 3, 6], [15, 8, 3, 6]]) blob(x, y, rx, ry, LEAF, 0.2); P(12, 5, 1, 15, LEAF[4]); },
    lamp: T => { const { P } = T; for (let i = 0; i < 12; i++) P(4 - i * 0.25, 2 + i, 8 + i * 0.5, 1, i < 3 ? CREAM[4] : CREAM[3 - (i > 8 ? 1 : 0)]); P(7, 14, 2, 22, WOOD[2]); P(7, 14, 1, 22, WOOD[3]); P(3, 36, 10, 3, WOOD[1]); P(4, 35, 8, 2, WOOD[2]); P(8, 18, 1, 5, '#e8d070'); },
    hay: T => { const { P, blob } = T, H = ramp('#8a6a20', '#c0961c', '#e0b838', '#f4d460', '#fff0a0'); blob(14, 11, 13, 9, H, 0.3); for (let i = 0; i < 30; i++) P(3 + ih(i, 4) * 22, 4 + ih(i, 5) * 14, 3, 1, ih(i, 6) < 0.5 ? H[4] : H[1]); P(2, 9, 24, 1, '#7a4e24'); P(2, 14, 24, 1, '#7a4e24'); },
    barrel: T => { const { P, blob } = T; blob(10, 12, 9, 11, WOOD, 0.1); P(1, 6, 18, 2, '#5a5a66'); P(1, 16, 18, 2, '#5a5a66'); P(1, 6, 18, 1, '#8a8a96'); P(1, 16, 18, 1, '#8a8a96'); for (const x of [6, 10, 14]) P(x, 3, 1, 18, WOOD[1]); P(4, 2, 12, 2, WOOD[3]); },
    crate: T => { const { P } = T; P(0, 0, 24, 20, WOOD[2]); P(0, 0, 24, 2, WOOD[4]); P(0, 0, 2, 20, WOOD[3]); P(22, 0, 2, 20, WOOD[1]); P(0, 18, 24, 2, WOOD[1]); P(2, 9, 20, 2, WOOD[1]); P(4, 4, 6, 4, '#e03030'); P(13, 3, 7, 5, '#e87020'); P(7, 12, 8, 5, '#a8d048'); },
    trough: T => { const { P } = T; P(0, 2, 32, 12, WOOD[2]); P(0, 2, 32, 2, WOOD[4]); P(2, 4, 28, 4, '#3c8cf0'); P(2, 4, 28, 1, '#8cd0ff'); P(0, 12, 32, 2, WOOD[1]); P(2, 13, 3, 1, WOOD[0]); P(26, 13, 3, 1, WOOD[0]); },
    basket: T => { const { P, blob } = T, G = ramp('#1c3a20', '#2e5a30', '#44803e', '#6aaa58', '#a0d880'), O = cel('#c8601c', '#f08a2c', '#ffb050', '#ffd488'); blob(18, 13, 17, 8, G, 0.1); blob(18, 11, 13, 5.5, CREAM, 0.1); for (let x = 3; x < 34; x += 4) P(x, 8, 1, 10, G[1]); P(2, 12, 32, 1, G[1]); blob(18, 11, 8, 4, O, 0); blob(24, 9, 3.5, 3, O, 0); P(22, 6, 2, 2, O[2]); P(26, 6, 2, 2, O[2]); P(23, 9, 2, 1, '#2a1008'); P(26, 9, 2, 1, '#2a1008'); },
    fence: T => { const { P } = T; for (const y of [7, 16]) { P(0, y, 48, 4, WOOD[3]); P(0, y, 48, 1, WOOD[4]); P(0, y + 3, 48, 1, WOOD[1]); } for (const x of [0, 40]) { P(x, 1, 8, 26, WOOD[3]); P(x, 1, 2, 26, WOOD[4]); P(x + 6, 1, 2, 26, WOOD[2]); P(x, 0, 8, 2, WOOD[4]); P(x, 25, 8, 2, WOOD[1]); } },
    gate: T => { const { P } = T; for (const x of [0, 40]) { P(x, 1, 8, 26, WOOD[3]); P(x, 1, 2, 26, WOOD[4]); P(x + 6, 1, 2, 26, WOOD[2]); P(x, 0, 8, 2, WOOD[4]); } P(8, 5, 32, 3, WOOD[3]); P(8, 18, 32, 3, WOOD[3]); P(8, 5, 32, 1, WOOD[4]); P(8, 18, 32, 1, WOOD[4]); for (let i = 0; i < 28; i++) { const y = Math.round(19 - i * 0.46); P(10 + i, y - 1, 1, 4, WOOD[2]); P(10 + i, y - 1, 1, 1, WOOD[3]); } for (const y of [5, 18]) { P(8, y, 5, 3, '#4a4a54'); P(8, y, 5, 1, '#8c8c98'); P(36, y, 4, 3, '#4a4a54'); } },
    cattail: T => { const { P } = T; for (const [x, h] of [[4, 30], [9, 36], [14, 26]]) { P(x, 38 - h, 2, h, LEAF[2]); P(x, 38 - h, 1, h, LEAF[3]); P(x - 1, 38 - h - 2, 4, 9, '#7a4a20'); P(x - 1, 38 - h - 2, 1, 9, '#a87038'); P(x, 38 - h - 5, 2, 3, '#c8a860'); } blob2(T); }
  };
  function blob2(T) { const { P } = T; P(0, 36, 18, 2, LEAF[1]); P(2, 34, 3, 3, LEAF[3]); P(12, 33, 3, 4, LEAF[3]); }
  const DECOR = { window: [28, 36, 1.9, 2.45], painting: [32, 26, 2.2, 1.8], clock: [22, 32, 1.4, 2.0], plant: [24, 32, 1.4, 1.9], lamp: [16, 40, 0.9, 2.2], hay: [28, 20, 1.7, 1.2], barrel: [20, 24, 1.1, 1.3], crate: [24, 20, 1.3, 1.1], trough: [32, 14, 1.9, 0.85], basket: [36, 20, 2.0, 1.1], fence: [48, 28, 2.5, 1.45], gate: [48, 28, 2.5, 1.45], cattail: [18, 40, 0.9, 2.0] };
  const decorTex = {};
  // painted art (assets_data.js) as a smooth-filtered texture; its aspect comes from the image
  const artTex = a => { const t = new THREE.TextureLoader().load(a.u); t.encoding = THREE.sRGBEncoding; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t; };
  const decor = name => decorTex[name] || (decorTex[name] = tex(DECOR[name][0], DECOR[name][1], decorDraw[name]));
  const decorArtTex = {};
  function decorBoard(parent, name, w, h, x, y, z, f = 1, tilt) { // painted decor_<name> if it exists, else the pixel version at w x h
    const a = RW.asset('decor_' + name); if (!a) return billboard(parent, decor(name), w, h, x, y, z, f, 0, tilt);
    const t = decorArtTex[name] || (decorArtTex[name] = artTex(a)), wide = name === 'fence';
    return billboard(parent, t, wide ? w : h * a.w / a.h, wide ? w * a.h / a.w : h, x, y, z, f, 0, tilt);
  }
  const bushTex = {};
  function bushBoard(parent, k, w, h, x, y, z, emissive = 0) { // painted prop_bush_<color> if it exists
    const a = RW.asset('prop_bush_' + k);
    if (a) return billboard(parent, bushTex[k] || (bushTex[k] = artTex(a)), h * a.w / a.h, h, x, y, z, 1, emissive);
    return billboard(parent, A.nearest(new THREE.CanvasTexture(A.paint(32, 28, OUT, (T, r, f) => propDraw.bush(T, r, f, FLOWER_COLORS[k])))), w, h, x, y, z, 1, emissive);
  }

  // ---------- floor and walls ----------
  const PENS = [ // local coordinates, pet kinds
    { x0: -16.5, x1: -11.5, z0: -8.2, z1: -3.4, kinds: ['cat', 'corgi', 'hamster'] },
    { x0: -10.5, x1: -5.5, z0: -8.2, z1: -3.4, kinds: ['duck', 'hedgehog', 'sheep'] },
    { x0: -4.5, x1: -0.2, z0: -8.2, z1: -3.4, kinds: ['redpanda', 'goat', 'sloth'] }
  ];
  const POND = { x: 12.6, z: 6.6, rx: 3.8, rz: 2.3 };
  const BEDS = [], BED_PLANTS = ['wheat', 'carrot', 'corn', 'cabbage', 'tomato', 'strawberry', 'melon', 'apple'];
  [-8, -5.3, -2.6, 0.1].forEach((z, row) => [2.4, 10.4].forEach((x, col) => BEDS.push({ x0: x, x1: x + 7, z0: z, z1: z + 2.0, plant: BED_PLANTS[row * 2 + col] })));

  function floorTexture() {
    const PPM = 12, W = 36 * PPM, Hh = 20 * PPM, c = document.createElement('canvas'); c.width = W; c.height = Hh; const g = c.getContext('2d');
    g.fillStyle = '#6a4222'; g.fillRect(0, 0, W, Hh); // base seam colour, so no unpainted 1px gaps between plank rows
    const px = x => (x + 18) * PPM, pz = z => (z + 10) * PPM, R = (x, z, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(px(x)), Math.round(pz(z)), Math.round(w * PPM), Math.round(h * PPM)); };
    for (let row = 0; row < 20 / 0.45; row++) { // planks
      const y = Math.round(row * 0.45 * PPM); let x = -((ih(row, 1) * 2.4) * PPM) | 0;
      while (x < W) { const len = Math.round((1.6 + ih(row, x) * 1.6) * PPM), tone = ((ih(x, row) * 3) | 0); g.fillStyle = ['#a06a3a', '#b07a44', '#94603a'][tone]; g.fillRect(x, y, len, Math.round(0.45 * PPM)); g.fillStyle = '#6a4222'; g.fillRect(x, y, len, 1); g.fillRect(x + len - 1, y, 1, Math.round(0.45 * PPM)); for (let k = 0; k < 6; k++) { g.fillStyle = ih(x + k, row) < 0.5 ? '#c08a50' : '#80522c'; g.fillRect(x + 3 + ih(k, x) * (len - 6), y + 2 + ih(row, k) * 3, 4 + ih(k, row) * 8, 1); } x += len; }
    }
    // farm side (right half): grass with tufts, edged with a wooden board
    R(1.0, -10, 17, 20, '#4aa82c');
    for (let ty = 0; ty < Hh; ty += 3) for (let tx = Math.round(px(1)); tx < W; tx += 3) { const n = ih(tx, ty); if (n < 0.35) { g.fillStyle = n < 0.12 ? '#5ec038' : n < 0.24 ? '#3a8a22' : '#4eb030'; g.fillRect(tx, ty, 3, 3); } }
    for (let i = 0; i < 420; i++) { const x = px(1) + ih(i, 11) * (W - px(1)), y = ih(i, 12) * Hh; g.fillStyle = '#2e6a18'; g.fillRect(x, y, 1, 2); g.fillStyle = '#82d850'; g.fillRect(x - 1, y - 1, 1, 1); g.fillRect(x + 1, y - 1, 1, 1); }
    R(0.8, -10, 0.35, 20, '#6a3c18'); R(0.8, -10, 0.12, 20, '#c88038');
    for (const p of PENS) { // straw floor in the pens
      R(p.x0, p.z0, p.x1 - p.x0, p.z1 - p.z0, '#d8b860');
      for (let i = 0; i < 140; i++) { g.fillStyle = ['#f0d888', '#a88830', '#e8c870'][i % 3]; g.fillRect(px(p.x0) + ih(i, p.x0) * (p.x1 - p.x0) * PPM, pz(p.z0) + ih(p.z0, i) * (p.z1 - p.z0) * PPM, 4, 1); }
    }
    for (const b of BEDS) { // tilled soil plots: ridged rows with a darker rim, like the soil tiles
      R(b.x0 - 0.15, b.z0 - 0.15, b.x1 - b.x0 + 0.3, b.z1 - b.z0 + 0.3, '#3a2010'); R(b.x0, b.z0, b.x1 - b.x0, b.z1 - b.z0, '#6a3e22');
      for (let z = b.z0 + 0.15; z < b.z1 - 0.1; z += 0.36) { R(b.x0 + 0.1, z, b.x1 - b.x0 - 0.2, 0.14, '#4a2814'); R(b.x0 + 0.1, z + 0.14, b.x1 - b.x0 - 0.2, 0.06, '#8a5a34'); }
      for (let i = 0; i < 60; i++) { g.fillStyle = i % 2 ? '#7a4c2a' : '#2e1a0c'; g.fillRect(px(b.x0) + ih(i, b.x0) * (b.x1 - b.x0) * PPM, pz(b.z0) + ih(b.z0, i) * (b.z1 - b.z0) * PPM, 2, 1); }
    }
    // pond with stone rim, ripples and lily pads
    const cx = px(POND.x), cz = pz(POND.z), ell = (rx, rz, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(cx, cz, rx * PPM, rz * PPM, 0, 0, 6.2832); g.fill(); };
    ell(POND.rx + 0.5, POND.rz + 0.45, '#3a3a44'); ell(POND.rx, POND.rz, '#3a8ae0'); ell(POND.rx * 0.8, POND.rz * 0.72, '#4a9cf0');
    for (let a = 0; a < 6.2832; a += 0.3) { const x = cx + Math.cos(a) * (POND.rx + 0.25) * PPM, y = cz + Math.sin(a) * (POND.rz + 0.2) * PPM, tone = ih(a * 10, 3); g.fillStyle = tone < 0.5 ? '#8c8c98' : '#aeaeb8'; g.fillRect(x - 5, y - 4, 10, 8); g.fillStyle = '#d0d0da'; g.fillRect(x - 5, y - 4, 10, 2); g.fillStyle = '#5a5a66'; g.fillRect(x - 5, y + 3, 10, 1); }
    ell(POND.rx - 0.35, POND.rz - 0.3, '#3a8ae0'); ell(POND.rx * 0.8, POND.rz * 0.7, '#4a9cf0');
    g.fillStyle = '#9ad4ff'; for (const [dx, dz] of [[-1.8, -0.6], [0.6, 0.9], [1.9, -0.3], [-0.4, 0.2]]) { g.fillRect(cx + dx * PPM, cz + dz * PPM, 9, 1); g.fillRect(cx + dx * PPM + 3, cz + dz * PPM + 2, 6, 1); }
    for (const [dx, dz, fl] of [[-1.4, 0.5, 1], [1.2, -0.7, 0], [2.0, 0.7, 0]]) { g.fillStyle = '#3a9a30'; g.beginPath(); g.ellipse(cx + dx * PPM, cz + dz * PPM, 9, 6, 0, 0, 6.2832); g.fill(); g.fillStyle = '#58c04a'; g.fillRect(cx + dx * PPM - 4, cz + dz * PPM - 3, 5, 2); if (fl) { g.fillStyle = '#ff8fc0'; g.fillRect(cx + dx * PPM - 2, cz + dz * PPM - 2, 5, 4); g.fillStyle = '#ffe060'; g.fillRect(cx + dx * PPM, cz + dz * PPM - 1, 1, 2); } }
    // rug (red border, diamond pattern, fringe) and doormat
    R(-15.4, 2.9, 11.8, 5.4, '#e8d8b0'); R(-15, 3.2, 11, 4.8, '#7a1c14'); R(-14.5, 3.6, 10, 4.0, '#a83428');
    for (let i = 0; i < 4; i++) { const cxr = -12.8 + i * 2.6, czr = 5.6; for (let d = 0; d < 9; d++) { g.fillStyle = d % 2 ? '#e8c060' : '#2e5a30'; const s = (4 - d / 2) * PPM / 3; g.fillRect(px(cxr) - s, pz(czr) - 2 + d - 4, s * 2, 1); } }
    R(-2.2, 8.7, 4.4, 1.2, '#7a5a30'); for (let i = 0; i < 6; i++) R(-2 + i * 0.75, 8.8, 0.35, 1.0, '#a07a40');
    return A.nearest(new THREE.CanvasTexture(c));
  }
  function wallTexture(len) {
    const PPM = 12, W = len * PPM, Hh = 6 * PPM, c = document.createElement('canvas'); c.width = W; c.height = Hh; const g = c.getContext('2d');
    g.fillStyle = '#e8d8b0'; g.fillRect(0, 0, W, Hh);
    for (let i = 0; i < W * 0.4; i++) { g.fillStyle = ih(i, 3) < 0.5 ? '#f4e8c8' : '#d4c498'; g.fillRect(ih(i, 1) * W, ih(2, i) * Hh * 0.65, 2, 1); }
    const wy = Math.round(Hh * 0.62); // wainscot: vertical planks
    for (let x = 0; x < W; x += 5) { g.fillStyle = ['#7a4e24', '#6a4020', '#86582c'][(x / 5) % 3]; g.fillRect(x, wy, 5, Hh - wy); g.fillStyle = '#3a2210'; g.fillRect(x, wy, 1, Hh - wy); }
    g.fillStyle = '#a87038'; g.fillRect(0, wy - 3, W, 3); g.fillStyle = '#d09858'; g.fillRect(0, wy - 3, W, 1); g.fillStyle = '#4a2e14'; g.fillRect(0, 0, W, 4); g.fillStyle = '#7a4e24'; g.fillRect(0, 4, W, 1);
    return A.nearest(new THREE.CanvasTexture(c));
  }

  // ---------- build ----------
  const billboard = (parent, texture, w, h, x, y, z, flip = 1, emissive = 0, tilt = -0.3) => {
    const q = new THREE.PlaneGeometry(w, h); q.translate(0, h / 2, 0);
    const m = new THREE.Mesh(q, new THREE.MeshLambertMaterial({ map: texture, transparent: true, alphaTest: 0.5, emissive })); m.rotation.x = tilt; m.scale.x = flip; m.position.set(x, y, z); parent.add(m); return m;
  };
  const pets = [], plants = [], crops = [], hearts = [];
  let roomGrp = null, near = null;
  const FAV = { cat: 'tomato', corgi: 'carrot', hamster: 'corn', duck: 'wheat', hedgehog: 'strawberry', sheep: 'cabbage', redpanda: 'apple', goat: 'carrot', sloth: 'melon' };
  let heartTex = null;
  let busy = false, fadeEl = null;

  const DX = () => RW.asset('house_v_cottage') ? -1.7 : 0;  // the painted cottage's door sits left of centre
  function build(scn) {
    // exterior cottage next to the spawn point, with a solid footprint, plus village props: well, haystacks, flower bushes
    RW.house3d.decal(scn, { tex: 'floor_v_cobble', x: 0, z: 0, rx: 13.6, rz: 13.6, tile: 3.2, edge: 0.12 });  // painted cobblestone plaza over the pixel one, soft ragged edge (v1.4)
    if (RW.house3d.painted(scn, 'house_v_cottage', 10.5, HS.x, HS.z + 0.9)) { const d = RW.house3d.decal(scn, { tex: 'floor_v_dirt', x: HS.x, z: HS.z - 1.4, rx: 7.6, rz: 4.6, tile: 4, shadow: { x: HS.x, z: HS.z - 1.8, rx: 5.6, rz: 3, a: 0.55 } }); if (d) d.renderOrder = -2; }  // painted cottage (v1.4)
    else if (RW.asset('wall_v_plaster')) RW.house3d(scn, { x: HS.x, z: HS.z + 0.2, w: 9.4, d: 4.2, h: 4.2, foot: 0.6, roofH: 2.3, over: 0.35, wall: 'wall_v_plaster', roof: 'roof_v_terracotta', timber: true, shutter: 0x3a6a9a,
      door: { x: 0, w: 1.4, h: 2.5 }, braces: [-3.95, 3.95], chimney: { x: 2.8, h: 1.6 },
      windows: [{ x: -2.6, y: 2.9, w: 1.2, h: 1.1, side: 'front', planter: true }, { x: 2.6, y: 2.9, w: 1.2, h: 1.1, side: 'front', planter: true }, { x: 0, y: 2.7, w: 1.1, h: 1.0, side: 'left' }, { x: 0, y: 2.7, w: 1.1, h: 1.0, side: 'right' }],
      props: [['prop_v_lamp', 2.4, 1.75, 0.9], ['prop_v_barrel', 0.95, -1.55, 0.7], ['prop_v_woodpile', 1.3, -5.9, -2.6]] });
    else { const houseArt = RW.asset('house_exterior'); billboard(scn, houseArt ? artTex(houseArt) : tex(112, 100, houseDraw), houseArt ? 6.25 * houseArt.w / houseArt.h : 7.0, 6.25, HS.x, RW.heightAt(HS.x, HS.z), HS.z, 1, 0x1a1008); }
    RW.colliders.push({ x0: HS.x - 5.2, x1: HS.x + 5.2, z0: HS.z - 4.1, z1: HS.z + (RW.asset('house_v_cottage') ? 1.1 : 0.4) });  // painted cottage: block up to its billboard so nobody walks behind it
    const prop = (name, w, h, x, z, col, flip = 1) => { const art = name !== 'bush' && RW.asset('prop_' + name); return art ? billboard(scn, artTex(art), h * art.w / art.h, h, x, RW.heightAt(x, z), z, flip, 0x100a04) : billboard(scn, A.nearest(new THREE.CanvasTexture(A.paint(name === 'hay' ? 36 : 32, name === 'hay' ? 36 : name === 'well' ? 36 : 28, OUT, (T, r, f) => propDraw[name](T, r, f, col)))), w, h, x, RW.heightAt(x, z), z, flip, 0x100a04); };
    prop('well', 2.3, 2.6, HS.x + 7.8, HS.z + 1.5); RW.colliders.push({ x0: HS.x + 6.8, x1: HS.x + 8.8, z0: HS.z + 0.8, z1: HS.z + 1.9 });
    prop('hay', 2.2, 2.2, HS.x - 6.6, HS.z - 1.2); prop('hay', 1.7, 1.7, HS.x - 8.4, HS.z - 0.2); prop('hay', 1.9, 1.9, HS.x + 6.2, HS.z - 2.2);
    [['white', -4.6, 1.3], ['pink', -3.1, 1.5], ['lavender', 3.1, 1.5], ['yellow', 4.6, 1.3]].forEach(([k, dx, dz]) => bushBoard(scn, k, 1.8, 1.55, HS.x + dx, RW.heightAt(HS.x + dx, HS.z + dz), HS.z + dz, 0x100a04));

    // room: floor, walls, lights
    const room = new THREE.Group(); room.position.set(IX, 0, IZ); scn.add(room);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(36, 20), new THREE.MeshLambertMaterial({ map: floorTexture() })); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.02; room.add(floor);
    const dark = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ color: 0x120c08 })); dark.rotation.x = -Math.PI / 2; dark.position.y = -0.05; room.add(dark);
    const wallMat = len => new THREE.MeshLambertMaterial({ map: wallTexture(len) });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(36, 6), wallMat(36)); back.position.set(0, 3, -10); room.add(back);
    const left = new THREE.Mesh(new THREE.PlaneGeometry(20, 6), wallMat(20)); left.rotation.y = Math.PI / 2; left.position.set(-18, 3, 0); room.add(left);
    const right = new THREE.Mesh(new THREE.PlaneGeometry(20, 6), wallMat(20)); right.rotation.y = -Math.PI / 2; right.position.set(18, 3, 0); room.add(right);
    for (const x of [-9, 9]) { const l = new THREE.PointLight(0xffc880, 1.1, 30); l.position.set(x, 5, 2); room.add(l); }

    // wall decor (flat on the wall) and floor decor
    for (const [name, x, y] of [['window', -13.5, 1.5], ['window', -7, 1.5], ['clock', -1, 2.3], ['painting', 5, 2.2], ['window', 12, 1.5]]) decorBoard(room, name, DECOR[name][2], DECOR[name][3], x, y, -9.9, 1, 0);
    for (const [name, x, z, f] of [['lamp', -16.2, 4.2, 1], ['plant', -16.4, 9.0, 1], ['plant', 3.6, 9.0, 1], ['plant', -3.2, 9.0, -1], ['basket', -9.5, 5.6, 1], ['hay', -14, -2.5, 1], ['hay', -7.5, -2.4, -1], ['barrel', -2.4, 2.0, 1], ['crate', -3.8, 2.2, 1], ['trough', -6.5, 1.6, 1], ['lamp', 17, 4.2, 1]]) decorBoard(room, name, DECOR[name][2], DECOR[name][3], x, 0, z, f);
    [['cattail', 8.4, 5.2, 1], ['cattail', 16.6, 7.8, -1], ['cattail', 9.0, 8.8, 1]].forEach(([n, x, z, f]) => decorBoard(room, n, DECOR[n][2], DECOR[n][3], x, 0, z, f));
    [['white', 4.0, 4.3], ['pink', 6.3, 7.0], ['lavender', 2.6, 8.4], ['yellow', 17.0, 3.2], ['white', 16.8, 9.2], ['pink', 5.6, 3.9]].forEach(([k, x, z]) => bushBoard(room, k, 1.7, 1.5, x, 0, z));
    RW.colliders.push({ x0: IX + POND.x - POND.rx - 0.6, x1: IX + POND.x + POND.rx + 0.6, z0: IZ + POND.z - POND.rz - 0.6, z1: IZ + POND.z + POND.rz + 0.6 });

    // pens: fence along the front (with a gate in the middle) and both sides, colliders, wandering pets
    for (const p of PENS) {
      const mid = (p.x0 + p.x1) / 2;
      for (let x = p.x0 + 1.25; x < p.x1; x += 2.5) { const gate = Math.abs(x - mid) < 1.3, ga = gate && RW.asset('decor_gate'); ga ? billboard(room, artTex(ga), 2.5, 2.5 * ga.h / ga.w, x, 0, p.z1, 1) : decorBoard(room, gate ? 'gate' : 'fence', 2.5, 0.95, x, 0, p.z1, 1); }
      for (let z = p.z0 + 1.2; z < p.z1; z += 2.4) { decorBoard(room, 'fence', 2.4, 0.95, p.x0, 0, z, 1); decorBoard(room, 'fence', 2.4, 0.95, p.x1, 0, z, 1); }
      RW.colliders.push({ x0: IX + p.x0 - 0.3, x1: IX + p.x1 + 0.3, z0: IZ + p.z0 - 0.3, z1: IZ + p.z1 + 0.3 });
      for (const kind of p.kinds) {
        const art = RW.asset('pets_' + kind), cv = !art && canvas(56, 50, petDraw[kind], 2, PET_OUT),
          sp = art ? RW.sprite.make(art.u, PET[kind][1], art.w / art.h, 1, true) : RW.sprite.make(cv, PET[kind][1], PET[kind][0] / PET[kind][1], 2);
        const x = p.x0 + 0.8 + Math.random() * (p.x1 - p.x0 - 1.6), z = p.z0 + 0.9 + Math.random() * (p.z1 - p.z0 - 1.8);
        room.add(sp.root); sp.root.position.set(x, 0, z); if (art && LEFT_FACING[kind]) sp.facing = -1;
        pets.push({ kind, flip: art && LEFT_FACING[kind] ? -1 : 1, hearts: 0, sp, pen: p, x, z, tx: x, tz: z, wait: Math.random() * 2, t: Math.random() * 5 });
      }
    }
    // garden beds: wheat / carrot / corn show five growth stages from seeds to harvest; the rest are in full crop
    for (const b of BEDS) {
      RW.colliders.push({ x0: IX + b.x0 - 0.2, x1: IX + b.x1 + 0.2, z0: IZ + b.z0 - 0.2, z1: IZ + b.z1 + 0.2 });
      const [pw, ph] = PLANT[b.plant], staged = !!stageDraw[b.plant];
      for (let i = 0; i < 5; i++) {
        const art = RW.asset(staged ? 'crops_' + b.plant + '_' + i : 'crops_' + b.plant); // painted crop if it exists
        const sp = art ? RW.sprite.make(art.u, Math.min(ph, pw * art.h / art.w), art.w / art.h, 1, true) : RW.sprite.make(canvas(32, 40, staged ? stageDraw[b.plant](i) : plantDraw[b.plant]), ph, pw / ph, 1); sp.root.position.set(b.x0 + 0.7 + i * 1.4, 0.02, b.z0 + 1.35 + (i % 2) * 0.2); sp.facing = i % 2 ? -1 : 1; room.add(sp.root); plants.push(sp); crops.push({ sp, plant: b.plant, ripe: !staged || i === 4, regrow: 0 });
      }
    }
    fadeEl = document.getElementById('fade'); roomGrp = room;
  }

  function teleport(inside) {
    const p = RW.player;
    p.inside = inside;
    if (inside) { p.x = IX; p.z = IZ + 6.5; } else { p.x = HS.x + DX(); p.z = HS.z + 3.8; p.inv = 1; }
    p.kx = p.kz = 0; p.camSnap(); p.sync();
  }
  function go(inside) {
    busy = true; RW.player.frozen = true; fadeEl && fadeEl.classList.add('on');
    setTimeout(() => { teleport(inside); fadeEl && fadeEl.classList.remove('on'); setTimeout(() => { busy = false; RW.player.frozen = false; }, 250); }, 280);
  }

  // E key: harvest a ripe crop, or feed a pet with something from the basket
  function pickFood(q) { const fav = FAV[q.kind]; if (RW.rpg.count(fav) > 0) return fav; let best = null; for (const k in RW.rpg.FOOD) if (RW.rpg.count(k) > (best ? RW.rpg.count(best) : 0)) best = k; return best; }
  function spawnHeart(x, z) {
    if (!heartTex) { const cv = document.createElement('canvas'); cv.width = cv.height = 32; const g = cv.getContext('2d'); g.font = '28px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('❤️', 16, 17); heartTex = new THREE.CanvasTexture(cv); }
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: heartTex, transparent: true })); m.scale.set(0.6, 0.6, 1); m.position.set(x, 1.7, z); roomGrp.add(m); hearts.push({ m, t: 0 });
  }
  function findNear() {
    const p = RW.player, lx = p.x - IX, lz = p.z - IZ; let best = null, bd = 1e9;
    for (const c of crops) { if (!c.ripe || !c.sp.root.visible) continue; const d = Math.hypot(c.sp.root.position.x - lx, c.sp.root.position.z - lz); if (d < 1.5 && d < bd) { bd = d; best = { type: 'crop', o: c }; } }
    for (const q of pets) { const d = Math.hypot(q.x - lx, q.z - lz); if (d < 3.2 && d < bd) { bd = d; best = { type: 'pet', o: q }; } }
    return best;
  }
  function interact() {
    if (!near || busy) return; const t = RW.t, K = RW.C.RPG;
    if (near.type === 'crop') {
      const c = near.o; c.sp.root.visible = false; c.regrow = K.regrow; RW.rpg.addItem(c.plant); RW.quests && RW.quests.onHarvest(c.plant); RW.rpg.addXp(K.harvestXp, RW.rpg.FOOD[c.plant] + ' ' + t('crop_' + c.plant)); RW.audio.step && RW.audio.step();
    } else {
      const q = near.o, f = pickFood(q); if (!f) return;
      const fav = f === FAV[q.kind], name = t('pet_' + q.kind); RW.rpg.take(f);
      q.hearts += fav ? 2 : 1; spawnHeart(q.x, q.z); if (fav) spawnHeart(q.x + 0.4, q.z);
      RW.player.hp = Math.min(RW.player.maxHp, RW.player.hp + (fav ? 16 : 8));
      RW.rpg.addXp(fav ? 8 : 4, t('fed').replace('{p}', name) + (fav ? ' ' + t('fav') : ''));
      q.wait = 2; q.tx = q.x; q.tz = q.z;
      if (q.hearts >= K.heartsFull) { q.hearts = 0; RW.rpg.spawnCoins(IX + q.x, 0.8, IZ + q.z, K.giftGold); RW.rpg.toast(t('gift').replace('{p}', name).replace('{n}', K.giftGold)); }
    }
    near = null;
  }
  function updatePrompt() {
    if (!RW.player.inside || RW.player.fishery || RW.player.range) { near = null; return; }
    const t = RW.t; near = RW.player.inside && !busy && !RW.player.dead ? findNear() : null;
    if (!near) return RW.rpg.prompt(null);
    if (near.type === 'crop') return RW.rpg.prompt(t('p_harvest').replace('{c}', RW.rpg.FOOD[near.o.plant] + ' ' + t('crop_' + near.o.plant)));
    const q = near.o, f = pickFood(q), name = t('pet_' + q.kind) + ' ' + '♥'.repeat(q.hearts) + '♡'.repeat(RW.C.RPG.heartsFull - q.hearts);
    RW.rpg.prompt(f ? t('p_feed').replace('{p}', name).replace('{c}', RW.rpg.FOOD[f] + ' ' + t('crop_' + f) + (f === FAV[q.kind] ? ' ★' : '')) : t('p_nofood').replace('{p}', name));
  }

  RW.house = {
    build, interact,
    update(dt) {
      const p = RW.player; RW.terrain.indoor = p.inside || !!p.dungeon;
      for (const c of crops) if (c.regrow > 0 && (c.regrow -= dt) <= 0) c.sp.root.visible = true;
      for (let i = hearts.length - 1; i >= 0; i--) { const h = hearts[i]; h.t += dt; h.m.position.y += dt * 1.1; h.m.material.opacity = Math.max(0, 1 - h.t / 1.1); if (h.t > 1.1) { roomGrp.remove(h.m); hearts.splice(i, 1); } }
      updatePrompt();
      for (const q of pets) { // pets wander inside their pen
        q.t += dt; const dx = q.tx - q.x, dz = q.tz - q.z, d = Math.hypot(dx, dz);
        if (d < 0.2) { q.wait -= dt; q.sp.state = 'idle'; q.sp.setFrame(0); if (q.wait <= 0) { q.wait = 1 + Math.random() * 3; q.tx = q.pen.x0 + 0.8 + Math.random() * (q.pen.x1 - q.pen.x0 - 1.6); q.tz = q.pen.z0 + 0.9 + Math.random() * (q.pen.z1 - q.pen.z0 - 1.8); } }
        else { const s = 0.9 * dt; q.x += dx / d * s; q.z += dz / d * s; q.sp.state = 'walk'; q.sp.setFrame(Math.floor(q.t * 4) % 2); if (Math.abs(dx) > 0.02) q.sp.facing = (dx > 0 ? 1 : -1) * q.flip; }
        q.sp.root.position.set(q.x, 0, q.z);
      }
      if (busy) return;
      if (!p.inside && Math.hypot(p.x - HS.x - DX(), p.z - (HS.z + 1.5)) < 1.4) go(true);
      else if (p.inside && !p.fishery && !p.range && p.z > IZ + 8.3 && Math.abs(p.x - IX) < 2.4) go(false);
    }
  };
})();
