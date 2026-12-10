/* All tunable constants in one place. */
window.RW = window.RW || {};
RW.colliders = []; // solid boxes {x0, x1, z0, z1} the player cannot walk into
RW.C = {
  HALF: 225,            // map is 450 x 450 m (5x the area of the first 200 x 200 m version), centred on origin
  LIMIT: 213,           // player clamp: stays well inside the rim cliffs, whose inner faces start about HALF-5
  PLAYER: { speed: 7, slowMul: 0.4, hp: 100, invuln: 0.9, respawn: 1.5 },
  MOB_SCALE: 0.75,      // every monster is drawn and collides at this fraction of its design size (v0.9: 0.5 -> 0.75, 1.5x); melee reach scales with it
  HERO_SCALE: 1.5,      // hero and NPC sprites (v0.9: 1.5x)
  DAYNIGHT: { len: 480, start: 8, nightFrom: 19, nightTo: 5, skelDmg: 1.5 }, // game day = len real seconds; skeletons hit harder at night (overworld only)
  CAM: { height: 25.8, back: 34.2, fov: 30 }, // fixed tilted follow camera (HD-2D)
  SAFE: { x: 0, z: 0, r: 24 },
  HOUSE: { x: 0, z: -9, ix: 2000, iz: 2000 },
  FISHERY: { x: -15, z: -2, ix: 2400, iz: 2000 }, // fishing lodge left of the spawn plaza; ix/iz = where its interior room is built (far outside the map)
  ARCHERY: { x: 15, z: -2, ix: 2800, iz: 2000 },  // archery range right of the spawn plaza; ix/iz = its interior room
  // Hazard zones (type: slow | bumpy). Everything else is Normal.
  ZONES: [
    { type: 'slow',  x: -55, z: 35,  r: 24 },
    { type: 'slow',  x: 62,  z: -48, r: 20 },
    { type: 'bumpy', x: 58,  z: 48,  r: 28 },
    { type: 'bumpy', x: -62, z: -55, r: 26 },
    { type: 'bumpy', x: 0,   z: -78, r: 20 }
  ],
  MOBS: { golem: 70, bat: 50, slime: 50, skeleton: 40, goblin: 40 }, // how many of each; positions are generated in terrain.js
  GOLEM: { hp: 60, speed: 2.2, patrolR: 14, radius: 1.5 },
  // 3-hit combo
  COMBO: [
    { dmg: 20, dur: 0.36, hitAt: 0.13, knock: 5, stop: 0.06 },
    { dmg: 20, dur: 0.36, hitAt: 0.13, knock: 5, stop: 0.06 },
    { dmg: 30, dur: 0.5, hitAt: 0.2, knock: 9, stop: 0.11 }   // finisher: longer wind-up, heavier hit-stop
  ],
  COMBO_WINDOW: 0.55,
  SWORD: { reach: 4.0, cos: 0.3 },
  HITSTOP: 0.05,
  RESPAWN: 50, // seconds until a slain monster reappears somewhere else on the map
  // progression: per-kill rewards, stat effects, farm timings
  REWARD: { golem: { gold: 14, xp: 30 }, bat: { gold: 3, xp: 8 }, slime: { gold: 4, xp: 10 }, skeleton: { gold: 8, xp: 20 }, goblin: { gold: 7, xp: 18 } },
  RPG: { ptsPerLevel: 3, strDmg: 0.12, vitHp: 12, agiSpeed: 0.04, regrow: 45, giftGold: 15, heartsFull: 5, harvestXp: 2, atkDmg: 0.01, defK: 1.5, gearSpeed: 0.005, luckGold: 0.01, sprRegen: 0.04, blinkDist: 10, blinkCd: 0.6 },
  DROP: { home: 0.06, blink: 0.07, golemMul: 2.5 }, // chance per kill to drop a Home Scroll / Blink Scroll (golems drop more)
  // Haptic event definitions: intensity 0..1, frequency in Hz, duration in ms
  HAPTIC: {
    resistance: { intensity: 0.6, freqHz: 20, heartbeatMs: 200 },
    bump: { min: 0.2, max: 0.5, freqMin: 90, freqMax: 220, gapMin: 0.05, gapMax: 0.11 },
    whiff: { intensity: 0.15, freqHz: 40, durationMs: 150 },
    hit: { intensity: 1.0, freqHz: 150, durationMs: 80 },
    hitHeavy: { intensity: 1.0, freqHz: 110, durationMs: 120 }
  }
};
// the larger map gets more hazard zones: 8 extra slow + 12 extra bumpy, placed with a seeded generator (no overlaps, clear of the safe zone)
(function () {
  const C = RW.C; let s = 12345; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const span = C.HALF - 45;
  for (const [type, n, rMin, rMax] of [['slow', 8, 16, 24], ['bumpy', 12, 18, 28]]) {
    for (let placed = 0, tries = 0; placed < n && tries < 2000; tries++) {
      const q = { type, x: Math.round((r() * 2 - 1) * span), z: Math.round((r() * 2 - 1) * span), r: Math.round(rMin + r() * (rMax - rMin)) };
      if (Math.hypot(q.x, q.z) < C.SAFE.r + q.r + 14) continue;
      if (C.ZONES.some(o => Math.hypot(q.x - o.x, q.z - o.z) < q.r + o.r + 12)) continue;
      C.ZONES.push(q); placed++;
    }
  }
})();

// ---------- dungeon & quests (DESIGN_DUNGEON_QUEST.md v0.2) ----------
// URL parameters: ?mode=test  -> research mode (linear, locked stats, scaled boss HP, own save slot)
//                 ?affix=noise|speed|blind|none -> fixed dungeon modifier (test mode default: none; free mode: random per entry)
(function () {
  const q = new URLSearchParams(location.search);
  RW.MODE = q.get('mode') === 'test' ? 'test' : 'free';
  RW.AFFIX_PARAM = ['noise', 'speed', 'blind', 'none'].includes(q.get('affix')) ? q.get('affix') : null;
  RW.ASSIST = q.get('assist') !== '0'; // ?assist=0 turns off the visual stand-in for haptic-only cues (screen-edge pulse)
})();
Object.assign(RW.C, {
  ELDER: { x: 5, z: 4 },
  RIFT: { x: 70, z: -6, r: 5 },          // quest 3 target; the mine portal stands here
  DODGE: { dist: 4, dur: 0.3, iframe: 0.4, cd: 1.0, perfect: 0.2, grace: 0.05, breakT: 2, slowmo: 0.35 },
  DUNGEON: { x: 3000, z: 0, rankTime: 300 },   // rooms are built far outside the map (like the cottage interior)
  FOREMAN: { hp: 5000, speed: 3.0, height: 5.1, radius: 1.8,
    swing: { windup: 0.8, reach: 4.2, dmg: 18, cd: 1.4 },
    slam: { windup: 1.2, radius: 8, waveT: 0.7, dmg: 25, every: 10, stagger: 3 },
    summonAt: 0.5, staggerMul: 1.5 },
  CART: { every: 4, speed: 16, dmg: 15, warn: 14 },
  AFFIX: { speed: { mul: 1.4, windup: 0.6, dmg: 1.5 }, noise: { level: 0.2, freq: 30 }, blind: { fogNear: 2, fogFar: 7, mines: 3, mineR: 2, boomR: 0.9, dmg: 15 } },
  QUEST_XP: [80, 150, 100, 200, 220]
});
RW.C.REWARD.foreman = { gold: 150, xp: 120 };
