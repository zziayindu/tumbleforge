// Tumbleforge — main loop and game state.
// One clear job: own the frame loop, the title/play/pause states, and the
// wiring between the modules. It simulates one fixed step per frame, draws,
// and keeps the HUD honest.

'use strict';

var TF = window.TF || (window.TF = {});

TF.Game = (function buildGame() {
  var canvas = null;
  var ctx = null;
  var state = 'title'; // 'title' | 'playing' | 'paused'
  var soundOn = true;
  var frame = 0;
  var lastTime = 0;
  var fps = 60;
  var shotMode = 0;

  function queryShot() {
    var match = window.location.search.match(/[?&]shot=(\d)/);
    return match ? parseInt(match[1], 10) : 0;
  }

  function showTitle(show) {
    var overlay = document.getElementById('title-screen');
    if (overlay) {
      overlay.style.display = show ? 'flex' : 'none';
    }
  }

  function startPlaying() {
    state = 'playing';
    showTitle(false);
    TF.Audio.click();
  }

  function togglePause() {
    if (state === 'playing') {
      state = 'paused';
    } else if (state === 'paused') {
      state = 'playing';
    }
  }

  function flipGravity() {
    var dir = TF.Bodies.flipGravity();
    TF.Goals.showMessage(dir > 0 ? 'Gravity: down' : 'Gravity: UP — everything falls skyward!', 2200);
  }

  function toggleSound() {
    soundOn = !soundOn;
    TF.Audio.setEnabled(soundOn);
  }

  function clearAll() {
    TF.World.clear();
    TF.Bodies.clear();
    TF.Goals.reset();
    TF.Goals.showMessage('Cleared. Build something new.', 2000);
  }

  function loadChallenge() {
    TF.Goals.buildChallenge();
    if (state === 'title') {
      startPlaying();
    }
  }

  function resetScene() {
    TF.Goals.buildStarterScene();
    if (state === 'title') {
      startPlaying();
    }
  }

  function step() {
    TF.World.step();
    TF.Bodies.step();
    TF.Goals.update();
  }

  function draw() {
    TF.Render.draw(ctx, TF.Input.mouse);
    var status = TF.Goals.status();
    TF.Input.updateHud(status, state === 'paused', TF.Bodies.getGravityDir(), soundOn);
    var fpsEl = document.getElementById('hud-fps');
    if (fpsEl) {
      fpsEl.textContent = Math.round(fps) + ' fps';
    }
  }

  function loop(time) {
    requestAnimationFrame(loop);
    var dt = time - lastTime;
    lastTime = time;
    if (dt > 0 && dt < 250) {
      fps = fps * 0.95 + (1000 / dt) * 0.05;
    }
    frame++;
    window.__frameCount = frame;
    if (state === 'playing') {
      step();
    }
    if (shotMode) {
      TF.Shots.tick();
    }
    draw();
  }

  function init() {
    canvas = document.getElementById('game');
    ctx = canvas.getContext('2d');
    shotMode = queryShot();
    TF.Input.init(canvas, {
      togglePause: togglePause,
      flipGravity: flipGravity,
      toggleSound: toggleSound,
      loadChallenge: loadChallenge,
      clearAll: clearAll,
      resetScene: resetScene
    });
    if (shotMode) {
      TF.Shots.apply(shotMode);
      if (shotMode === 1) {
        state = 'title';
        showTitle(true);
      } else {
        state = 'playing';
        showTitle(false);
      }
    } else {
      TF.Goals.buildStarterScene();
      state = 'title';
      showTitle(true);
    }
    var startBtn = document.getElementById('btn-start');
    if (startBtn) {
      startBtn.addEventListener('click', startPlaying);
    }
    var challengeBtn = document.getElementById('btn-start-challenge');
    if (challengeBtn) {
      challengeBtn.addEventListener('click', loadChallenge);
    }
    canvas.addEventListener('pointerdown', function () {
      if (state === 'title') {
        startPlaying();
      }
    });
    lastTime = performance.now();
    requestAnimationFrame(loop);
    // Self-test hook for the screenshot driver: the game is up when the
    // first frame has been drawn and the world exists.
    window.__gameReady = true;
  }

  return {
    init: init,
    startPlaying: startPlaying,
    state: function () { return state; }
  };
})();

window.addEventListener('DOMContentLoaded', function () {
  TF.Game.init();
});
