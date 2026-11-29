// Tumbleforge — goals and scoring.
// One clear job: what the player is aiming at, and how the game counts it.
// The challenge is a tower with three golden blocks on top: knock the gold
// down to the ground to score. Knocking any built piece out of place scores
// a little too, so breaking things is always progress.

'use strict';

var TF = window.TF || (window.TF = {});

TF.Goals = (function buildGoals() {
  var score = 0;
  var goldTotal = 0;
  var goldCollected = 0;
  var piecesToppled = 0;
  var challengeActive = false;
  var challengeDone = false;
  var scoredBodies = {};
  var message = '';
  var messageUntil = 0;

  function reset() {
    score = 0;
    goldTotal = 0;
    goldCollected = 0;
    piecesToppled = 0;
    challengeActive = false;
    challengeDone = false;
    scoredBodies = {};
    message = '';
  }

  function showMessage(text, ms) {
    message = text;
    messageUntil = Date.now() + (ms || 2500);
  }

  function currentMessage() {
    if (message && Date.now() < messageUntil) {
      return message;
    }
    return '';
  }

  // The challenge tower: a stone footing, plank floors, crates, and three
  // golden blocks on the roof. Built from the same pieces the player can
  // spawn, so everything in it is fair game to knock down.
  function buildChallenge() {
    TF.World.clear();
    TF.Bodies.clear();
    reset();
    challengeActive = true;
    var W = TF.World;
    // A sand dune on the left and a pond on the right, clear of the tower.
    W.rect(30, 173, 90, 179, TF.MATERIALS.SAND);
    W.rect(240, 176, 296, 179, TF.MATERIALS.WATER);
    // Every piece spawns at its resting height, so the tower stands still
    // until the player touches it — nothing scores before it is earned.
    // Heights count the point radii: a crate corner (r=2) rests 2px above
    // its surface, a plank point (r=6) 6px above, a ball (r=14) 14px above,
    // and a plank is 6px thick — so a crate on a plank sits 22px above the
    // plank's centreline, not 14.
    // Ground floor: two crates with a plank roof.
    TF.Bodies.spawnCrate(600, 704);
    TF.Bodies.spawnCrate(680, 704);
    TF.Bodies.spawnPlank(640, 684, 0);
    // Second floor: planks on crates, slightly off-centre.
    TF.Bodies.spawnCrate(612, 662);
    TF.Bodies.spawnCrate(668, 662);
    TF.Bodies.spawnPlank(640, 642, 0.06);
    // Third floor: a longer plank bridge (120) so the crates on it sit
    // fully on the plank instead of tipping off its overhanging ends.
    TF.Bodies.spawnPlank(640, 630, -0.05, 120);
    TF.Bodies.spawnCrate(596, 608);
    TF.Bodies.spawnCrate(684, 608);
    // The roof and the prize: three golden blocks in a row.
    TF.Bodies.spawnPlank(640, 588, 0);
    TF.Bodies.spawnGold(608, 566);
    TF.Bodies.spawnGold(640, 566);
    TF.Bodies.spawnGold(672, 566);
    // A ball on the side, ready to roll in.
    TF.Bodies.spawnBall(760, 706);
    goldTotal = 3;
    showMessage('Challenge: knock all 3 gold blocks to the ground!', 4000);
  }

  // A small starter scene for free play: a plank house with a ball on top,
  // so the sandbox is never an empty field on first sight.
  function buildStarterScene() {
    TF.World.clear();
    TF.Bodies.clear();
    reset();
    var W = TF.World;
    // A sand dune on the left, a pond on the right.
    W.rect(30, 173, 90, 179, TF.MATERIALS.SAND);
    W.rect(240, 176, 296, 179, TF.MATERIALS.WATER);
    // A two-storey plank house, every piece at its resting height.
    TF.Bodies.spawnCrate(440, 704);
    TF.Bodies.spawnCrate(520, 704);
    TF.Bodies.spawnPlank(480, 684, 0);
    TF.Bodies.spawnCrate(460, 662);
    TF.Bodies.spawnCrate(500, 662);
    TF.Bodies.spawnPlank(480, 642, 0.04);
    TF.Bodies.spawnBall(480, 622);
    TF.Bodies.spawnPlank(620, 688, 0.5);
    showMessage('Sandbox: build anything, then knock it down.', 3500);
  }

  function groundLine() {
    return TF.CONFIG.canvasHeight - 56;
  }

  function update() {
    var list = TF.Bodies.list;
    for (var i = 0; i < list.length; i++) {
      var body = list[i];
      if (body.isGold && !body.scored) {
        var cy = TF.Bodies.centerY(body);
        if (cy > groundLine()) {
          body.scored = true;
          goldCollected++;
          score += TF.CONFIG.challengeScorePerGold;
          TF.Audio.chime();
          showMessage('Gold down! +' + TF.CONFIG.challengeScorePerGold +
            '  (' + goldCollected + '/' + goldTotal + ')', 2200);
          if (challengeActive && goldCollected >= goldTotal && !challengeDone) {
            challengeDone = true;
            score += 50;
            showMessage('CHALLENGE COMPLETE! +50 bonus', 5000);
            TF.Audio.chime();
          }
        }
      } else if (body.displaced && !scoredBodies[body.id]) {
        scoredBodies[body.id] = true;
        piecesToppled++;
        score += TF.CONFIG.challengeScorePerPiece;
      }
    }
  }

  function status() {
    return {
      score: score,
      goldCollected: goldCollected,
      goldTotal: goldTotal,
      piecesToppled: piecesToppled,
      challengeActive: challengeActive,
      challengeDone: challengeDone,
      message: currentMessage()
    };
  }

  function goalText() {
    if (challengeActive) {
      return 'Goal: knock the 3 gold blocks to the ground — ' +
        goldCollected + '/3 down';
    }
    return 'Free play — build, burn, blast, topple';
  }

  return {
    buildChallenge: buildChallenge,
    buildStarterScene: buildStarterScene,
    update: update,
    status: status,
    goalText: goalText,
    reset: reset,
    showMessage: showMessage
  };
})();
