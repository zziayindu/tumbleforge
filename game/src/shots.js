// Tumbleforge — scripted demo scenes for screenshots.
// One clear job: build a fixed scene for each screenshot number, from the
// same pieces and rules the player uses, so every screenshot is a real render
// of the game's own code — never a staged picture. The URL ?shot=N picks one.

'use strict';

var TF = window.TF || (window.TF = {});

TF.Shots = (function buildShots() {
  var active = 0;
  var frame = 0;
  var readyAfter = 0;
  var fired = false;
  var wonAt = 0; // shot 4: first frame the game scored all three gold

  function reset() {
    active = 0;
    frame = 0;
    readyAfter = 0;
    fired = false;
    wonAt = 0;
    window.__shotReady = false;
  }

  // Freeze a body in its placed pose: the game's own sleep state, entered
  // at once instead of after 12 still frames. Its points stop integrating,
  // so a stack placed at exact rest stays exactly as placed instead of
  // walking itself apart one contact at a time.
  function settle(body) {
    body.sleeping = true;
    for (var i = 0; i < body.points.length; i++) {
      body.points[i].px = body.points[i].x;
      body.points[i].py = body.points[i].y;
      body.points[i].fixed = true;
    }
  }

  // Shot 1: the title screen over the starter sandbox scene.
  function shotTitle() {
    TF.Goals.buildStarterScene();
    readyAfter = 30;
  }

  // Shot 2: the challenge tower mid-collapse. A powder keg under the tower
  // is lit shortly after the scene starts, and balls rain in after it.
  function shotCollapse() {
    TF.Goals.buildChallenge();
    var W = TF.World;
    // A powder keg tucked against the tower's footing.
    W.rect(136, 168, 146, 176, TF.MATERIALS.POWDER);
    W.rect(174, 168, 184, 176, TF.MATERIALS.POWDER);
    readyAfter = 42; // fire lights the kegs at frame 30, so at frame 42
    // the tower is still mid-air, coming apart — not settled rubble
  }

  // Shot 3: a player's construction — a two-storey plank house on a stone
  // foundation, with a sand dune, a pond, a crate tower and a plank ramp.
  // Built, not dumped: every piece is placed at its exact resting height
  // and settled at once, so the house stands as placed.
  function shotBuilt() {
    TF.World.clear();
    TF.Bodies.clear();
    TF.Goals.reset();
    var W = TF.World;
    W.rect(36, 173, 96, 179, TF.MATERIALS.SAND);
    W.rect(238, 176, 296, 179, TF.MATERIALS.WATER);
    // A stone foundation lifts the house off the canvas bottom edge, so
    // its base and the ground line stay visible above the controls bar.
    // Cells 96..144, rows 168..179: px 384..579, top surface py 672.
    W.rect(96, 168, 144, 179, TF.MATERIALS.STONE);
    // A two-storey plank house on the foundation, every piece at its
    // exact resting height: crate bottoms on the surface below, plank
    // faces flush with the crate tops, ball resting on the roof plank.
    // The upper crates sit at x 446/494 so their corners land 6px clear
    // of the plank's points instead of overlapping them.
    settle(TF.Bodies.spawnCrate(430, 658));
    settle(TF.Bodies.spawnCrate(510, 658));
    settle(TF.Bodies.spawnPlank(470, 638, 0));
    settle(TF.Bodies.spawnCrate(446, 618));
    settle(TF.Bodies.spawnCrate(494, 618));
    settle(TF.Bodies.spawnPlank(470, 598, 0));
    settle(TF.Bodies.spawnBall(470, 578));
    // A tower of crates beside it, and a plank ramp. The crates share one
    // x so each one's corners land on the edge below, not beside it.
    settle(TF.Bodies.spawnCrate(600, 704));
    settle(TF.Bodies.spawnCrate(600, 676));
    settle(TF.Bodies.spawnCrate(600, 648));
    settle(TF.Bodies.spawnPlank(690, 690, 0.6));
    settle(TF.Bodies.spawnBall(770, 706));
    TF.Goals.showMessage('Your build stands — now try knocking it down.', 60000);
    readyAfter = 30; // the house is settled, so any frame will do; 30
    // frames lets the sand dune and the pond finish settling first
  }

  // Shot 4: the visible result of the player's construction — the challenge
  // won. The win is earned by the simulation itself: the same powder kegs
  // as the collapse shot are lit, the blast knocks the gold down, and the
  // game scores each block as it lands. Nothing is moved by hand.
  function shotResult() {
    TF.Goals.buildChallenge();
    var W = TF.World;
    // A powder keg tucked against the tower's footing, as in shot 2.
    W.rect(136, 168, 146, 176, TF.MATERIALS.POWDER);
    W.rect(174, 168, 184, 176, TF.MATERIALS.POWDER);
    // No fixed frame: the shot is ready once the game itself has scored
    // all three gold blocks and the rubble has had a moment to settle.
    // readyAfter is only a safety cap so the driver never waits forever.
    readyAfter = 600;
  }

  function apply(shot) {
    reset();
    TF.reseed(20261129 + shot);
    active = shot;
    if (shot === 1) {
      shotTitle();
    } else if (shot === 2) {
      shotCollapse();
    } else if (shot === 3) {
      shotBuilt();
    } else if (shot === 4) {
      shotResult();
    }
    frame = 0;
  }

  // Called once per rendered frame while a shot is active.
  function tick() {
    if (!active) {
      return;
    }
    frame++;
    if ((active === 2 || active === 4) && !fired && frame === 30) {
      fired = true;
      // Light the kegs: fire on the powder starts the blast.
      TF.World.paint(141, 172, TF.MATERIALS.FIRE, 3);
      TF.World.paint(179, 172, TF.MATERIALS.FIRE, 3);
      TF.Bodies.spawnBall(640, 120);
      TF.Bodies.spawnBall(560, 100);
    }
    if (active === 4) {
      // Shot 4 is ready once the game itself has scored all three gold
      // blocks and the rubble has had 45 frames to settle.
      var st = TF.Goals.status();
      if (st.goldTotal > 0 && st.goldCollected >= st.goldTotal) {
        if (!wonAt) {
          wonAt = frame;
        }
        if (frame - wonAt >= 45) {
          window.__shotReady = true;
        }
      }
    }
    if (frame >= readyAfter) {
      window.__shotReady = true;
    }
  }

  function isActive() {
    return active !== 0;
  }

  return {
    apply: apply,
    tick: tick,
    isActive: isActive
  };
})();
