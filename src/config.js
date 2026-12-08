/* All tunable constants in one place. */
window.RW = window.RW || {};
RW.C = {
  HALF: 100,            // map is 200 x 200 m, centred on origin
  LIMIT: 95,            // player clamp
  PLAYER: { speed: 7, slowMul: 0.4, hp: 100, invuln: 0.9, respawn: 1.5 },
  MOB_SCALE: 0.5,       // every monster is drawn and collides at this fraction of its design size
  CAM: { height: 25.8, back: 34.2, fov: 30 }, // fixed tilted follow camera (HD-2D)
  SAFE: { x: 0, z: 0, r: 24 },
  // Hazard zones (type: slow | bumpy). Everything else is Normal.
  ZONES: [
    { type: 'slow',  x: -55, z: 35,  r: 24 },
    { type: 'slow',  x: 62,  z: -48, r: 20 },
    { type: 'bumpy', x: 58,  z: 48,  r: 28 },
    { type: 'bumpy', x: -62, z: -55, r: 26 },
    { type: 'bumpy', x: 0,   z: -78, r: 20 }
  ],
  GOLEM_SPAWNS: [[-35, -25], [32, -30], [22, 28], [-25, 48], [78, 5], [-80, 5], [5, 72]],
  // other monsters: [x, z, kind, colour variant]
  MOB_SPAWNS: [
    [-20, 30, 'bat', 0], [40, 10, 'bat', 1], [-45, -5, 'bat', 0], [30, -60, 'bat', 1], [-10, -45, 'bat', 0],
    [-30, -50, 'slime', 0], [45, -15, 'slime', 1], [-75, -25, 'slime', 0], [15, 50, 'slime', 1], [60, 15, 'slime', 0],
    [-50, -20, 'skeleton', 0], [35, -75, 'skeleton', 1], [80, -10, 'skeleton', 0], [-30, 75, 'skeleton', 1],
    [10, 35, 'goblin', 0], [-88, 10, 'goblin', 1], [50, -10, 'goblin', 0], [-30, -72, 'goblin', 1]
  ],
  GOLEM: { hp: 60, speed: 2.2, patrolR: 14, radius: 1.5 },
  // 3-hit combo
  COMBO: [
    { dmg: 20, dur: 0.34, hitAt: 0.12, knock: 5 },
    { dmg: 20, dur: 0.34, hitAt: 0.12, knock: 5 },
    { dmg: 30, dur: 0.46, hitAt: 0.18, knock: 9 }
  ],
  COMBO_WINDOW: 0.55,
  SWORD: { reach: 3.4, cos: 0.3 },
  HITSTOP: 0.05,
  // Haptic event definitions: intensity 0..1, frequency in Hz, duration in ms
  HAPTIC: {
    resistance: { intensity: 0.6, freqHz: 20, heartbeatMs: 200 },
    bump: { min: 0.2, max: 0.5, freqMin: 90, freqMax: 220, gapMin: 0.05, gapMax: 0.11 },
    whiff: { intensity: 0.15, freqHz: 40, durationMs: 150 },
    hit: { intensity: 1.0, freqHz: 150, durationMs: 80 }
  }
};
