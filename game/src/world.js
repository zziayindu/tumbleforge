// Tumbleforge — the falling-sand particle world.
// One clear job: a grid of materials (sand, water, stone, wood, fire, smoke,
// oil, powder, ash) and the rules that make them fall, flow, burn and blow up.
// Rigid bodies live in bodies.js; this file only asks bodies.js whether a
// pixel is blocked, through TF.bodyAtPixel when it exists.

'use strict';

var TF = window.TF || (window.TF = {});

TF.World = (function buildWorld() {
  var W = TF.CONFIG.gridWidth;
  var H = TF.CONFIG.gridHeight;
  var CELL = TF.CONFIG.cell;
  var M = TF.MATERIALS;
  var INFO = TF.MATERIAL_INFO;

  var type = new Uint8Array(W * H);
  var life = new Uint8Array(W * H);
  var shade = new Uint8Array(W * H);
  var moved = new Uint8Array(W * H);
  var stepId = 1;

  // Explosions this step, drained by the body simulation.
  var explosions = [];

  function index(x, y) {
    return y * W + x;
  }

  function inside(x, y) {
    return x >= 0 && x < W && y >= 0 && y < H;
  }

  function isEmpty(x, y) {
    return inside(x, y) && type[index(x, y)] === M.EMPTY;
  }

  // A pixel is blocked for particles when a rigid body covers it.
  function blockedByBody(pixelX, pixelY) {
    if (typeof TF.bodyAtPixel === 'function') {
      return TF.bodyAtPixel(pixelX, pixelY);
    }
    return false;
  }

  function cellBlocked(x, y) {
    if (!inside(x, y)) {
      return true;
    }
    if (type[index(x, y)] !== M.EMPTY) {
      return true;
    }
    return blockedByBody(x * CELL + CELL / 2, y * CELL + CELL / 2);
  }

  function swap(a, b) {
    var t = type[a];
    type[a] = type[b];
    type[b] = t;
    var l = life[a];
    life[a] = life[b];
    life[b] = l;
    var s = shade[a];
    shade[a] = shade[b];
    shade[b] = s;
    moved[a] = stepId;
    moved[b] = stepId;
  }

  function setCell(x, y, material) {
    if (!inside(x, y)) {
      return;
    }
    var i = index(x, y);
    type[i] = material;
    var info = INFO[material];
    life[i] = info && info.life ? info.life : 0;
    shade[i] = (TF.rng() * 3) | 0;
    moved[i] = stepId;
  }

  function getCell(x, y) {
    if (!inside(x, y)) {
      return M.EMPTY;
    }
    return type[index(x, y)];
  }

  // Try to move the particle at (x, y) to (nx, ny). Returns true on success.
  // A move into a denser liquid swaps instead of failing, so sand sinks.
  function tryMove(x, y, nx, ny) {
    if (!inside(nx, ny)) {
      return false;
    }
    var from = index(x, y);
    var to = index(nx, ny);
    var here = type[from];
    var there = type[to];
    if (there === M.EMPTY && !blockedByBody(nx * CELL + CELL / 2, ny * CELL + CELL / 2)) {
      swap(from, to);
      return true;
    }
    var hereInfo = INFO[here];
    var thereInfo = INFO[there];
    if (thereInfo && hereInfo && hereInfo.density > thereInfo.density &&
        (thereInfo.kind === 'liquid')) {
      swap(from, to);
      return true;
    }
    return false;
  }

  function stepPowder(x, y, material) {
    var dir = TF.rng() < 0.5 ? 1 : -1;
    if (material === M.ASH && TF.rng() < 0.5) {
      return; // ash drifts down slowly
    }
    if (tryMove(x, y, x, y + 1)) {
      return;
    }
    if (tryMove(x, y, x + dir, y + 1)) {
      return;
    }
    tryMove(x, y, x - dir, y + 1);
  }

  function stepLiquid(x, y, material) {
    var dir = TF.rng() < 0.5 ? 1 : -1;
    if (tryMove(x, y, x, y + 1)) {
      return;
    }
    if (tryMove(x, y, x + dir, y + 1)) {
      return;
    }
    if (tryMove(x, y, x - dir, y + 1)) {
      return;
    }
    // Flow sideways; water runs further than thick oil.
    var reach = material === M.WATER ? 3 : 2;
    for (var d = 1; d <= reach; d++) {
      if (tryMove(x, y, x + dir * d, y)) {
        return;
      }
    }
    tryMove(x, y, x - dir, y);
  }

  function igniteNeighbour(x, y) {
    var m = getCell(x, y);
    if (m === M.WOOD && TF.rng() < 0.03) {
      setCell(x, y, M.FIRE);
    } else if (m === M.OIL && TF.rng() < 0.12) {
      setCell(x, y, M.FIRE);
    } else if (m === M.POWDER && TF.rng() < 0.2) {
      explode(x, y, 10);
    }
  }

  function stepGas(x, y, material) {
    var i = index(x, y);
    var dir = TF.rng() < 0.5 ? 1 : -1;
    if (material === M.FIRE) {
      igniteNeighbour(x + 1, y);
      igniteNeighbour(x - 1, y);
      igniteNeighbour(x, y + 1);
      igniteNeighbour(x, y - 1);
    }
    life[i] -= 1;
    if (life[i] <= 0) {
      if (material === M.FIRE) {
        var roll = TF.rng();
        if (roll < 0.25) {
          setCell(x, y, M.SMOKE);
        } else if (roll < 0.35) {
          setCell(x, y, M.ASH);
        } else {
          setCell(x, y, M.EMPTY);
        }
      } else {
        setCell(x, y, M.EMPTY);
      }
      return;
    }
    if (tryMove(x, y, x, y - 1)) {
      return;
    }
    if (tryMove(x, y, x + dir, y - 1)) {
      return;
    }
    if (tryMove(x, y, x - dir, y - 1)) {
      return;
    }
    tryMove(x, y, x + dir, y);
  }

  function step() {
    stepId = (stepId + 1) & 255;
    if (stepId === 0) {
      stepId = 1;
      moved.fill(0);
    }
    // Bottom-up so falling matter is never stepped twice in one frame.
    for (var y = H - 1; y >= 0; y--) {
      var dir = TF.rng() < 0.5 ? 1 : -1;
      var start = dir > 0 ? 0 : W - 1;
      var end = dir > 0 ? W : -1;
      for (var x = start; x !== end; x += dir) {
        var i = index(x, y);
        if (moved[i] === stepId) {
          continue;
        }
        var material = type[i];
        if (material === M.EMPTY) {
          continue;
        }
        var kind = INFO[material].kind;
        moved[i] = stepId;
        if (kind === 'powder') {
          stepPowder(x, y, material);
        } else if (kind === 'liquid') {
          stepLiquid(x, y, material);
        } else if (kind === 'gas') {
          stepGas(x, y, material);
        }
        // solids never move
      }
    }
  }

  function explode(cellX, cellY, radiusCells) {
    var radius = radiusCells || TF.CONFIG.explosionRadius;
    var power = TF.CONFIG.explosionPower;
    var r2 = radius * radius;
    for (var y = cellY - radius; y <= cellY + radius; y++) {
      for (var x = cellX - radius; x <= cellX + radius; x++) {
        if (!inside(x, y)) {
          continue;
        }
        var dx = x - cellX;
        var dy = y - cellY;
        var d2 = dx * dx + dy * dy;
        if (d2 > r2) {
          continue;
        }
        var m = type[index(x, y)];
        if (m === M.STONE) {
          continue; // stone survives blasts
        }
        var roll = TF.rng();
        if (d2 < r2 * 0.25) {
          setCell(x, y, roll < 0.7 ? M.FIRE : M.SMOKE);
        } else if (roll < 0.4) {
          setCell(x, y, M.SMOKE);
        } else {
          setCell(x, y, M.EMPTY);
        }
      }
    }
    explosions.push({
      x: cellX * CELL + CELL / 2,
      y: cellY * CELL + CELL / 2,
      radius: radius * CELL,
      power: power
    });
  }

  // Stamp a disc of one material. Empty means erase.
  function paint(cellX, cellY, material, radiusCells) {
    var r = Math.max(1, radiusCells || 1);
    var r2 = r * r;
    for (var y = cellY - r; y <= cellY + r; y++) {
      for (var x = cellX - r; x <= cellX + r; x++) {
        if (!inside(x, y)) {
          continue;
        }
        var dx = x - cellX;
        var dy = y - cellY;
        if (dx * dx + dy * dy > r2) {
          continue;
        }
        if (material === M.EMPTY) {
          setCell(x, y, M.EMPTY);
        } else if (type[index(x, y)] === M.EMPTY) {
          setCell(x, y, material);
        } else if (material === M.FIRE) {
          // fire paints over anything flammable
          var under = type[index(x, y)];
          if (under === M.WOOD || under === M.OIL || under === M.POWDER) {
            setCell(x, y, M.FIRE);
          }
        }
      }
    }
  }

  // A straight line of material, for walls and floors in demo scenes.
  function line(x0, y0, x1, y1, material, thickness) {
    var dx = x1 - x0;
    var dy = y1 - y0;
    var steps = Math.max(Math.abs(dx), Math.abs(dy));
    for (var s = 0; s <= steps; s++) {
      var x = Math.round(x0 + (dx * s) / (steps || 1));
      var y = Math.round(y0 + (dy * s) / (steps || 1));
      paint(x, y, material, thickness || 1);
    }
  }

  // A filled rectangle of material.
  function rect(x0, y0, x1, y1, material) {
    for (var y = y0; y <= y1; y++) {
      for (var x = x0; x <= x1; x++) {
        setCell(x, y, material);
      }
    }
  }

  function clear() {
    type.fill(M.EMPTY);
    life.fill(0);
    shade.fill(0);
  }

  function countParticles() {
    var n = 0;
    for (var i = 0; i < type.length; i++) {
      if (type[i] !== M.EMPTY) {
        n++;
      }
    }
    return n;
  }

  function drainExplosions() {
    var out = explosions;
    explosions = [];
    return out;
  }

  return {
    width: W,
    height: H,
    cell: CELL,
    type: type,
    shade: shade,
    step: step,
    explode: explode,
    paint: paint,
    line: line,
    rect: rect,
    clear: clear,
    getCell: getCell,
    setCell: setCell,
    countParticles: countParticles,
    drainExplosions: drainExplosions,
    cellBlocked: cellBlocked
  };
})();
