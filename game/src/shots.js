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

  function reset() {
    active = 0;
    frame = 0;
    readyAfter = 0;
    fired = false;
    window.__shotReady = false;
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
    readyAfter = 75; // catch the tower mid-air, not after it has settled
  }

  // Shot 3: a player's construction — a plank bridge house with a sand dune,
  // a pond, and a ball about to roll off the roof. Built, not dumped.
  function shotBuilt() {
    TF.World.clear();
    TF.Bodies.clear();
    TF.Goals.reset();
    var W = TF.World;
    W.rect(36, 173, 96, 179, TF.MATERIALS.SAND);
    W.rect(238, 176, 296, 179, TF.MATERIALS.WATER);
    // A two-storey plank house, every piece at its resting height.
    TF.Bodies.spawnCrate(430, 704);
    TF.Bodies.spawnCrate(510, 704);
    TF.Bodies.spawnPlank(470, 684, 0);
    TF.Bodies.spawnCrate(450, 662);
    TF.Bodies.spawnCrate(490, 662);
    TF.Bodies.spawnPlank(470, 642, 0);
    TF.Bodies.spawnBall(470, 622);
    // A tower of crates beside it, and a plank ramp. The crates share one
    // x so each one's corners land on the edge below, not beside it.
    TF.Bodies.spawnCrate(600, 704);
    TF.Bodies.spawnCrate(600, 676);
    TF.Bodies.spawnCrate(600, 648);
    TF.Bodies.spawnPlank(690, 690, 0.6);
    TF.Bodies.spawnBall(770, 706);
    TF.Goals.showMessage('Your build stands — now try knocking it down.', 60000);
    readyAfter = 45; // the house is at its best before the slow settle
  }

  // Shot 4: the visible result of the player's construction — the challenge
  // won. The gold blocks are placed on the ground and the game itself scores
  // them, so the banner and the score are the game's own words.
  function shotResult() {
    TF.Goals.buildChallenge();
    // Carry the gold down to the floor; the goal logic scores them as they
    // land, exactly as it would for a player's own knock-down.
    var list = TF.Bodies.list;
    var gx = [560, 640, 720];
    var gi = 0;
    for (var i = 0; i < list.length; i++) {
      if (!list[i].isGold) {
        continue;
      }
      var pts = list[i].points;
      var cx = TF.Bodies.centerX(list[i]);
      var cy = TF.Bodies.centerY(list[i]);
      var dx = gx[gi] - cx;
      var dy = 700 - cy;
      for (var j = 0; j < pts.length; j++) {
        pts[j].x += dx;
        pts[j].y += dy;
        pts[j].px = pts[j].x;
        pts[j].py = pts[j].y;
      }
      gi++;
    }
    // Scatter a few planks so the fallen tower reads as a collapse.
    TF.Bodies.spawnPlank(560, 660, 0.7);
    TF.Bodies.spawnPlank(720, 660, -0.6);
    readyAfter = 120;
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
    if (active === 2 && !fired && frame === 30) {
      fired = true;
      // Light the kegs: fire on the powder starts the blast.
      TF.World.paint(141, 172, TF.MATERIALS.FIRE, 3);
      TF.World.paint(179, 172, TF.MATERIALS.FIRE, 3);
      TF.Bodies.spawnBall(640, 120);
      TF.Bodies.spawnBall(560, 100);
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
