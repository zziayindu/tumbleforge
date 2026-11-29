// Tumbleforge — configuration and material table.
// One clear job: every tunable number and every material's look and
// behaviour lives here, so the simulation files never hard-code magic values.

'use strict';

var TF = window.TF || (window.TF = {});

TF.CONFIG = {
  // Logical playfield. The canvas is scaled by CSS; the simulation grid is
  // fixed so a screenshot and a live game always see the same world.
  canvasWidth: 1280,
  canvasHeight: 720,
  cell: 4,                       // pixels per simulation cell
  gridWidth: 320,                // 1280 / 4
  gridHeight: 180,               // 720 / 4
  gravity: 0.55,                 // pixels per frame^2 for rigid points
  particleGravity: 1,            // cells per frame^2 is implicit in the stepper
  maxBodies: 60,
  maxPoints: 400,
  brushSizes: [2, 4, 7, 11],
  defaultBrush: 2,               // index into brushSizes
  explosionRadius: 26,           // cells
  explosionPower: 14,            // impulse applied to verlet points
  challengeScorePerGold: 100,
  challengeScorePerPiece: 5,
  targetFps: 60
};

// Material ids. 0 is always empty; the order is the toolbar order.
TF.MATERIALS = {
  EMPTY: 0,
  SAND: 1,
  WATER: 2,
  STONE: 3,
  WOOD: 4,
  FIRE: 5,
  SMOKE: 6,
  OIL: 7,
  POWDER: 8,
  ASH: 9
};

// Per-material behaviour flags used by the particle stepper.
TF.MATERIAL_INFO = {};
TF.MATERIAL_INFO[TF.MATERIALS.SAND] = {
  name: 'Sand', kind: 'powder', color: [233, 196, 106],
  spread: [214, 178, 88], flammable: false, density: 3
};
TF.MATERIAL_INFO[TF.MATERIALS.WATER] = {
  name: 'Water', kind: 'liquid', color: [64, 140, 230],
  spread: [52, 118, 205], flammable: false, density: 2
};
TF.MATERIAL_INFO[TF.MATERIALS.STONE] = {
  name: 'Stone', kind: 'solid', color: [139, 139, 148],
  spread: [112, 112, 122], flammable: false, density: 9
};
TF.MATERIAL_INFO[TF.MATERIALS.WOOD] = {
  name: 'Wood', kind: 'solid', color: [150, 104, 54],
  spread: [122, 82, 40], flammable: true, density: 8
};
TF.MATERIAL_INFO[TF.MATERIALS.FIRE] = {
  name: 'Fire', kind: 'gas', color: [255, 122, 26],
  spread: [255, 196, 40], flammable: false, density: 0, life: 26
};
TF.MATERIAL_INFO[TF.MATERIALS.SMOKE] = {
  name: 'Smoke', kind: 'gas', color: [110, 110, 118],
  spread: [88, 88, 96], flammable: false, density: 0, life: 90
};
TF.MATERIAL_INFO[TF.MATERIALS.OIL] = {
  name: 'Oil', kind: 'liquid', color: [96, 66, 30],
  spread: [74, 50, 22], flammable: true, density: 1
};
TF.MATERIAL_INFO[TF.MATERIALS.POWDER] = {
  name: 'Powder', kind: 'powder', color: [70, 70, 78],
  spread: [52, 52, 60], flammable: true, density: 3, explosive: true
};
TF.MATERIAL_INFO[TF.MATERIALS.ASH] = {
  name: 'Ash', kind: 'powder', color: [168, 164, 156],
  spread: [140, 136, 128], flammable: false, density: 2
};

// Tools shown in the toolbar. A tool is either a material brush, a rigid
// body spawner, the bomb, or the eraser.
TF.TOOLS = [
  { id: 'sand', label: 'Sand', material: TF.MATERIALS.SAND },
  { id: 'water', label: 'Water', material: TF.MATERIALS.WATER },
  { id: 'stone', label: 'Stone', material: TF.MATERIALS.STONE },
  { id: 'wood', label: 'Wood', material: TF.MATERIALS.WOOD },
  { id: 'oil', label: 'Oil', material: TF.MATERIALS.OIL },
  { id: 'powder', label: 'Powder', material: TF.MATERIALS.POWDER },
  { id: 'fire', label: 'Fire', material: TF.MATERIALS.FIRE },
  { id: 'ball', label: 'Ball', spawner: 'ball' },
  { id: 'crate', label: 'Crate', spawner: 'crate' },
  { id: 'plank', label: 'Plank', spawner: 'plank' },
  { id: 'bomb', label: 'Bomb', spawner: 'bomb' },
  { id: 'eraser', label: 'Eraser', material: TF.MATERIALS.EMPTY }
];

// Keyboard shortcuts, shown on the title screen and the help line.
TF.KEYS = {
  pause: ['p', ' '],
  gravityFlip: ['g'],
  clear: ['c'],
  challenge: ['h'],
  sound: ['m']
};
