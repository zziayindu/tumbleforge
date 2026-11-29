// Tumbleforge — rigid bodies on verlet points.
// One clear job: planks, crates, balls and golden blocks that stack, topple
// and fly apart. Each body is a few points joined by distance constraints,
// integrated with verlet, so a tower collapses the way a real one would —
// no rotation matrices, no solver, just points and sticks.

'use strict';

var TF = window.TF || (window.TF = {});

TF.Bodies = (function buildBodies() {
  var bodies = [];
  var nextId = 1;
  var gravityDir = 1; // 1 = down, -1 = up (gravity flip)

  var FLOOR = TF.CONFIG.canvasHeight;
  var RIGHT = TF.CONFIG.canvasWidth;
  var DAMPING = 0.995;
  var BOUNCE = 0.35;
  var FRICTION = 0.82;
  var ITERATIONS = 8;

  function makePoint(x, y, radius, bodyId) {
    return { x: x, y: y, px: x, py: y, r: radius, body: bodyId };
  }

  function makeConstraint(a, b, stiff) {
    var dx = b.x - a.x;
    var dy = b.y - a.y;
    return { a: a, b: b, rest: Math.sqrt(dx * dx + dy * dy), stiff: stiff || 1 };
  }

  function addBody(body) {
    body.id = nextId++;
    body.startX = bodyCenterX(body);
    body.startY = bodyCenterY(body);
    body.displaced = false;
    body.sleeping = false;
    body.sleepTimer = 0;
    bodies.push(body);
    if (bodies.length > TF.CONFIG.maxBodies) {
      bodies.shift();
    }
    return body;
  }

  function wakeBody(id) {
    for (var i = 0; i < bodies.length; i++) {
      if (bodies[i].id === id) {
        bodies[i].sleeping = false;
        bodies[i].sleepTimer = 0;
        var pts = bodies[i].points;
        for (var j = 0; j < pts.length; j++) {
          pts[j].fixed = false;
        }
        return;
      }
    }
  }

  function pointSpeed(pt) {
    var vx = pt.x - pt.px;
    var vy = pt.y - pt.py;
    return Math.sqrt(vx * vx + vy * vy);
  }

  function bodyCenterX(body) {
    var s = 0;
    for (var i = 0; i < body.points.length; i++) {
      s += body.points[i].x;
    }
    return s / body.points.length;
  }

  function bodyCenterY(body) {
    var s = 0;
    for (var i = 0; i < body.points.length; i++) {
      s += body.points[i].y;
    }
    return s / body.points.length;
  }

  function spawnBall(x, y) {
    var body = {
      kind: 'ball', color: '#e4572e', points: [], constraints: []
    };
    body.points.push(makePoint(x, y, 14, body.id || 0));
    body.radius = 14;
    return addBody(body);
  }

  function spawnCrate(x, y, color) {
    var h = 14;
    var body = {
      kind: 'crate', color: color || '#c98f2d', points: [], constraints: []
    };
    var p = body.points;
    // Corner points are small (r=2): the quad is drawn through them, so a
    // small radius keeps the drawn crate flush with what it rests on.
    p.push(makePoint(x - h, y - h, 2, 0));
    p.push(makePoint(x + h, y - h, 2, 0));
    p.push(makePoint(x + h, y + h, 2, 0));
    p.push(makePoint(x - h, y + h, 2, 0));
    for (var i = 0; i < 4; i++) {
      body.constraints.push(makeConstraint(p[i], p[(i + 1) % 4], 1));
    }
    body.constraints.push(makeConstraint(p[0], p[2], 0.9));
    body.constraints.push(makeConstraint(p[1], p[3], 0.9));
    return addBody(body);
  }

  function spawnGold(x, y) {
    var body = spawnCrate(x, y, '#ffd60a');
    body.kind = 'gold';
    body.isGold = true;
    return body;
  }

  function spawnPlank(x, y, angle, length) {
    var len = length || 96;
    var n = 7; // seven points: enough that a plank spanning two crates
    // rests on both, instead of sagging into the gap between them
    var body = {
      kind: 'plank', color: '#8a5a2b', points: [], constraints: []
    };
    var dx = Math.cos(angle || 0);
    var dy = Math.sin(angle || 0);
    for (var i = 0; i < n; i++) {
      var t = (i - (n - 1) / 2) * (len / (n - 1));
      body.points.push(makePoint(x + dx * t, y + dy * t, 6, 0));
    }
    var p = body.points;
    for (var j = 0; j < n - 1; j++) {
      body.constraints.push(makeConstraint(p[j], p[j + 1], 1));
    }
    // Every pair, not just neighbours: a plank is a stiff bar, not a chain.
    // Neighbour-only constraints let it fold in the middle under a load.
    for (var a = 0; a < n; a++) {
      for (var b = a + 2; b < n; b++) {
        body.constraints.push(makeConstraint(p[a], p[b], 1));
      }
    }
    return addBody(body);
  }

  function integratePoint(pt) {
    if (pt.fixed) {
      return;
    }
    var vx = (pt.x - pt.px) * DAMPING;
    var vy = (pt.y - pt.py) * DAMPING;
    pt.px = pt.x;
    pt.py = pt.y;
    pt.x += vx;
    pt.y += vy + TF.CONFIG.gravity * gravityDir;
  }

  function collideWalls(pt) {
    if (pt.fixed) {
      return;
    }
    if (pt.x < pt.r) {
      pt.x = pt.r;
      pt.px = pt.x + (pt.x - pt.px) * -BOUNCE;
    } else if (pt.x > RIGHT - pt.r) {
      pt.x = RIGHT - pt.r;
      pt.px = pt.x + (pt.x - pt.px) * -BOUNCE;
    }
    var floorY = gravityDir > 0 ? FLOOR - pt.r : pt.r;
    var ceilY = gravityDir > 0 ? pt.r : FLOOR - pt.r;
    var resting = gravityDir > 0 ? pt.y > floorY : pt.y < floorY;
    if (resting) {
      // Incoming velocity first: the bounce is a fraction of it, and a
      // gentle landing rubs off most of the slide (static friction) while
      // a hard bounce keeps its roll.
      var vy = pt.y - pt.py;
      var vx = pt.x - pt.px;
      pt.y = floorY;
      pt.py = pt.y + vy * BOUNCE;
      var keep = Math.abs(vy) < 2 ? 1 - FRICTION : 0.9;
      pt.px = pt.x - vx * keep;
    } else if (gravityDir > 0 ? pt.y < ceilY : pt.y > ceilY) {
      pt.y = ceilY;
      pt.py = pt.y + (pt.y - pt.py) * -BOUNCE;
    }
  }

  function satisfy(constraint) {
    var a = constraint.a;
    var b = constraint.b;
    if (a.fixed && b.fixed) {
      return;
    }
    var dx = b.x - a.x;
    var dy = b.y - a.y;
    var d = Math.sqrt(dx * dx + dy * dy);
    if (d === 0) {
      return;
    }
    // A fixed end does not move: the free end takes the whole correction.
    var share = (a.fixed || b.fixed) ? 1 : 0.5;
    var diff = ((d - constraint.rest) / d) * share * constraint.stiff;
    var ox = dx * diff;
    var oy = dy * diff;
    if (!a.fixed) {
      a.x += ox;
      a.y += oy;
    }
    if (!b.fixed) {
      b.x -= ox;
      b.y -= oy;
    }
  }

  function collidePoints(all) {
    for (var i = 0; i < all.length; i++) {
      for (var j = i + 1; j < all.length; j++) {
        var a = all[i];
        var b = all[j];
        if (a.body === b.body) {
          continue;
        }
        var dx = b.x - a.x;
        var dy = b.y - a.y;
        var min = a.r + b.r;
        var d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) {
          continue;
        }
        var d = Math.sqrt(d2);
        var nx = dx / d;
        var ny = dy / d;
        // A hard hit wakes a sleeping body; a gentle touch does not.
        if (a.fixed !== b.fixed) {
          var mover = a.fixed ? b : a;
          if (pointSpeed(mover) > 2.5) {
            wakeBody(a.fixed ? a.body : b.body);
          }
        }
        if (a.fixed && b.fixed) {
          continue;
        }
        // Relative velocity BEFORE the positional push: a push is not a
        // velocity, and letting it leak into one makes the pair explode.
        var rvx = (a.x - a.px) - (b.x - b.px);
        var rvy = (a.y - a.py) - (b.y - b.py);
        var push = (min - d) / d * (a.fixed || b.fixed ? 1 : 0.5);
        var ox = dx * push;
        var oy = dy * push;
        if (!a.fixed) {
          a.x -= ox;
          a.y -= oy;
        }
        if (!b.fixed) {
          b.x += ox;
          b.y += oy;
        }
        // Velocity along the contact normal: take the approach out with a
        // little bounce left, and rub off the slide along the contact.
        // Without this, point-on-point contacts push sideways every frame
        // and a stack walks itself apart.
        var rn = rvx * nx + rvy * ny;
        if (rn > 0) { // approaching along the contact normal
          // One fixed end takes the whole impulse; two free ends split it.
          var jn = rn * (1 + 0.2) * (a.fixed || b.fixed ? 1 : 0.5);
          var tf = a.fixed || b.fixed ? 0.5 : 0.25;
          if (!a.fixed) {
            a.px += nx * jn;
            a.py += ny * jn;
          }
          if (!b.fixed) {
            b.px -= nx * jn;
            b.py -= ny * jn;
          }
          var tvx = rvx - rn * nx;
          var tvy = rvy - rn * ny;
          if (!a.fixed) {
            a.px += tvx * tf;
            a.py += tvy * tf;
          }
          if (!b.fixed) {
            b.px -= tvx * tf;
            b.py -= tvy * tf;
          }
        }
      }
    }
  }

  // Edge list of a body: the segments its surface is made of, with the
  // half-thickness a foreign point must keep from the segment's centreline.
  // A crate's surface runs through its corner points (thickness 0); a
  // plank is a thick line (thickness 6, its drawn half-width).
  function edgesOf(body) {
    var edges = [];
    var p = body.points;
    if (body.kind === 'crate' || body.kind === 'gold') {
      for (var i = 0; i < 4; i++) {
        edges.push({ a: p[i], b: p[(i + 1) % 4], thick: 0 });
      }
    } else if (body.kind === 'plank') {
      for (var j = 0; j < p.length - 1; j++) {
        edges.push({ a: p[j], b: p[j + 1], thick: 6 });
      }
    }
    return edges;
  }

  // Push a point out of a foreign body's edge, along the edge's normal.
  // Unlike point-on-point contact this pushes straight up off a flat top,
  // so a crate can sit on a plank without being shoved sideways off it.
  function collidePointEdge(pt, edge, owner) {
    if (pt.fixed) {
      // A sleeping point only moves when something hits it hard.
      if (Math.max(pointSpeed(edge.a), pointSpeed(edge.b)) > 2.5) {
        wakeBody(pt.body);
      } else {
        return;
      }
    }
    var ax = edge.a.x;
    var ay = edge.a.y;
    var bx = edge.b.x;
    var by = edge.b.y;
    var abx = bx - ax;
    var aby = by - ay;
    var len2 = abx * abx + aby * aby;
    if (len2 === 0) {
      return;
    }
    var t = ((pt.x - ax) * abx + (pt.y - ay) * aby) / len2;
    t = Math.max(0, Math.min(1, t));
    var cx = ax + abx * t;
    var cy = ay + aby * t;
    var dx = pt.x - cx;
    var dy = pt.y - cy;
    var min = pt.r + edge.thick;
    var d2 = dx * dx + dy * dy;
    if (d2 >= min * min) {
      return;
    }
    var d = Math.sqrt(d2);
    var nx;
    var ny;
    if (d === 0) {
      // The point sits exactly on the edge (stacked crates): use the
      // edge's outward normal, away from the edge owner's centre.
      var len = Math.sqrt(len2);
      nx = -aby / len;
      ny = abx / len;
      var ocx = bodyCenterX(owner);
      var ocy = bodyCenterY(owner);
      if (nx * (ocx - cx) + ny * (ocy - cy) > 0) {
        nx = -nx;
        ny = -ny;
      }
    } else {
      nx = dx / d;
      ny = dy / d;
    }
    // Velocity before the push: a positional correction is not a velocity.
    var rvx = pt.x - pt.px;
    var rvy = pt.y - pt.py;
    pt.x += nx * (min - d);
    pt.y += ny * (min - d);
    var rn = rvx * nx + rvy * ny;
    if (rn < 0) { // moving into the edge: take the approach out, keep a rub
      // p' = p + n*rn*(1+e): rn is negative here, so this moves the
      // previous position against the normal and kills the approach.
      var jn = rn * (1 + 0.1);
      pt.px += nx * jn;
      pt.py += ny * jn;
      var tvx = rvx - rn * nx;
      var tvy = rvy - rn * ny;
      pt.px += tvx * 0.4;
      pt.py += tvy * 0.4;
    }
  }

  function collideEdges(all) {
    for (var i = 0; i < bodies.length; i++) {
      var edges = edgesOf(bodies[i]);
      for (var e = 0; e < edges.length; e++) {
        for (var j = 0; j < all.length; j++) {
          var pt = all[j];
          if (pt.body === bodies[i].id) {
            continue;
          }
          collidePointEdge(pt, edges[e], bodies[i]);
        }
      }
    }
  }

  // A moving point shoves loose particles aside instead of sinking through.
  function pushParticles(pt) {
    if (!TF.World || pt.fixed) {
      return;
    }
    var cell = TF.CONFIG.cell;
    var cx = Math.floor(pt.x / cell);
    var cy = Math.floor(pt.y / cell);
    var m = TF.World.getCell(cx, cy);
    if (m === TF.MATERIALS.EMPTY || m === TF.MATERIALS.STONE ||
        m === TF.MATERIALS.WOOD) {
      return;
    }
    var dirs = [[0, -1], [1, 0], [-1, 0], [0, 1], [1, -1], [-1, -1]];
    for (var i = 0; i < dirs.length; i++) {
      var nx = cx + dirs[i][0];
      var ny = cy + dirs[i][1];
      if (TF.World.getCell(nx, ny) === TF.MATERIALS.EMPTY) {
        TF.World.setCell(nx, ny, m);
        TF.World.setCell(cx, cy, TF.MATERIALS.EMPTY);
        return;
      }
    }
  }

  function applyExplosions() {
    if (!TF.World) {
      return;
    }
    var blasts = TF.World.drainExplosions();
    for (var b = 0; b < blasts.length; b++) {
      var blast = blasts[b];
      for (var i = 0; i < bodies.length; i++) {
        var pts = bodies[i].points;
        for (var j = 0; j < pts.length; j++) {
          var pt = pts[j];
          var dx = pt.x - blast.x;
          var dy = pt.y - blast.y;
          var d = Math.sqrt(dx * dx + dy * dy);
          if (d > blast.radius || d === 0) {
            continue;
          }
          var force = blast.power * (1 - d / blast.radius);
          var nx = dx / d;
          var ny = dy / d;
          wakeBody(bodies[i].id);
          pt.px -= nx * force;
          pt.py -= ny * force;
          // lift a little extra so blasts throw things up, not just out
          pt.py -= force * 0.4;
        }
      }
    }
  }

  function step() {
    applyExplosions();
    var all = [];
    for (var i = 0; i < bodies.length; i++) {
      var pts = bodies[i].points;
      for (var j = 0; j < pts.length; j++) {
        pts[j].body = bodies[i].id;
        pts[j].fixed = bodies[i].sleeping;
        integratePoint(pts[j]);
        all.push(pts[j]);
      }
    }
    for (var k = 0; k < ITERATIONS; k++) {
      for (var b = 0; b < bodies.length; b++) {
        var cons = bodies[b].constraints;
        for (var c = 0; c < cons.length; c++) {
          satisfy(cons[c]);
        }
      }
      collidePoints(all);
      collideEdges(all);
    }
    for (var m = 0; m < all.length; m++) {
      collideWalls(all[m]);
      pushParticles(all[m]);
    }
    // Micro-damping: a point crawling slower than this is jitter from the
    // solver's own positional corrections, not motion — zero it, or the
    // contacts keep feeding energy back in and nothing ever settles.
    for (var d = 0; d < all.length; d++) {
      if (!all[d].fixed && pointSpeed(all[d]) < 0.35) {
        all[d].px = all[d].x;
        all[d].py = all[d].y;
      }
    }
    // Mark displaced bodies for the score.
    for (var n = 0; n < bodies.length; n++) {
      var body = bodies[n];
      var cx = bodyCenterX(body);
      var cy = bodyCenterY(body);
      var moved = Math.sqrt((cx - body.startX) * (cx - body.startX) +
        (cy - body.startY) * (cy - body.startY));
      if (moved > 48) {
        body.displaced = true;
      }
    }
    // Sleep: a body whose points have barely moved for a while stops being
    // simulated, so a tower at rest stays at rest instead of walking
    // itself apart one contact at a time. Any hit or blast wakes it.
    for (var s = 0; s < bodies.length; s++) {
      var sb = bodies[s];
      if (sb.sleeping) {
        continue;
      }
      var fastest = 0;
      for (var q = 0; q < sb.points.length; q++) {
        fastest = Math.max(fastest, pointSpeed(sb.points[q]));
      }
      if (fastest < 0.8) {
        sb.sleepTimer++;
        if (sb.sleepTimer > 12) {
          sb.sleeping = true;
          for (var r = 0; r < sb.points.length; r++) {
            sb.points[r].px = sb.points[r].x;
            sb.points[r].py = sb.points[r].y;
            sb.points[r].fixed = true;
          }
        }
      } else {
        sb.sleepTimer = 0;
      }
    }
  }

  // Do the particles see a body at this pixel? Used by the particle stepper.
  function bodyAtPixel(x, y) {
    for (var i = 0; i < bodies.length; i++) {
      var pts = bodies[i].points;
      for (var j = 0; j < pts.length; j++) {
        var dx = pts[j].x - x;
        var dy = pts[j].y - y;
        var r = pts[j].r + 2;
        if (dx * dx + dy * dy < r * r) {
          return true;
        }
      }
    }
    return false;
  }

  function flipGravity() {
    gravityDir = -gravityDir;
    for (var i = 0; i < bodies.length; i++) {
      wakeBody(bodies[i].id);
    }
    return gravityDir;
  }

  function getGravityDir() {
    return gravityDir;
  }

  function clear() {
    bodies.length = 0;
    gravityDir = 1;
  }

  function count() {
    return bodies.length;
  }

  return {
    list: bodies,
    step: step,
    spawnBall: spawnBall,
    spawnCrate: spawnCrate,
    spawnGold: spawnGold,
    spawnPlank: spawnPlank,
    bodyAtPixel: bodyAtPixel,
    flipGravity: flipGravity,
    getGravityDir: getGravityDir,
    centerX: bodyCenterX,
    centerY: bodyCenterY,
    clear: clear,
    count: count
  };
})();

TF.bodyAtPixel = TF.Bodies.bodyAtPixel;
