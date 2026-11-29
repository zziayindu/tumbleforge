// Tumbleforge — input: mouse, keyboard, toolbar and HUD.
// One clear job: turn the player's pointer and keys into game actions, and
// keep the toolbar and the score line showing the truth. It never simulates
// physics itself; it asks World and Bodies to do things.

'use strict';

var TF = window.TF || (window.TF = {});

TF.Input = (function buildInput() {
  var mouse = { x: 0, y: 0, inside: false, down: false, brush: TF.CONFIG.defaultBrush };
  var currentTool = TF.TOOLS[0];
  var actions = {};
  var canvas = null;
  var toolButtons = {};

  function toolById(id) {
    for (var i = 0; i < TF.TOOLS.length; i++) {
      if (TF.TOOLS[i].id === id) {
        return TF.TOOLS[i];
      }
    }
    return TF.TOOLS[0];
  }

  function selectTool(id) {
    currentTool = toolById(id);
    for (var key in toolButtons) {
      if (Object.prototype.hasOwnProperty.call(toolButtons, key)) {
        toolButtons[key].classList.toggle('active', key === currentTool.id);
      }
    }
    var label = document.getElementById('tool-label');
    if (label) {
      label.textContent = currentTool.label;
    }
  }

  function canvasPos(event) {
    var rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (TF.CONFIG.canvasWidth / rect.width),
      y: (event.clientY - rect.top) * (TF.CONFIG.canvasHeight / rect.height)
    };
  }

  function gridPos(pos) {
    return {
      x: Math.floor(pos.x / TF.CONFIG.cell),
      y: Math.floor(pos.y / TF.CONFIG.cell)
    };
  }

  function applyToolAt(pos) {
    var g = gridPos(pos);
    if (currentTool.spawner) {
      return; // spawners fire once per press, not per move
    }
    var radius = TF.CONFIG.brushSizes[mouse.brush];
    TF.World.paint(g.x, g.y, currentTool.material, radius);
  }

  function spawnAt(pos) {
    if (currentTool.spawner === 'ball') {
      TF.Bodies.spawnBall(pos.x, pos.y);
      TF.Audio.pop();
    } else if (currentTool.spawner === 'crate') {
      TF.Bodies.spawnCrate(pos.x, pos.y);
      TF.Audio.pop();
    } else if (currentTool.spawner === 'plank') {
      TF.Bodies.spawnPlank(pos.x, pos.y, TF.randomRange(-0.4, 0.4));
      TF.Audio.pop();
    } else if (currentTool.spawner === 'bomb') {
      var g = gridPos(pos);
      TF.World.explode(g.x, g.y, TF.CONFIG.explosionRadius);
      TF.Audio.pop();
    }
  }

  function onPointerDown(event) {
    var pos = canvasPos(event);
    mouse.x = pos.x;
    mouse.y = pos.y;
    mouse.inside = true;
    mouse.down = true;
    if (currentTool.spawner) {
      spawnAt(pos);
    } else {
      applyToolAt(pos);
    }
    event.preventDefault();
  }

  function onPointerMove(event) {
    var pos = canvasPos(event);
    mouse.x = pos.x;
    mouse.y = pos.y;
    mouse.inside = true;
    if (mouse.down && !currentTool.spawner) {
      applyToolAt(pos);
    }
  }

  function onPointerUp() {
    mouse.down = false;
  }

  function buildToolbar() {
    var bar = document.getElementById('toolbar');
    if (!bar) {
      return;
    }
    TF.TOOLS.forEach(function (tool) {
      var button = document.createElement('button');
      button.className = 'tool';
      button.dataset.tool = tool.id;
      button.textContent = tool.label;
      if (tool.material !== undefined && tool.material !== TF.MATERIALS.EMPTY) {
        var info = TF.MATERIAL_INFO[tool.material];
        if (info) {
          var swatch = document.createElement('span');
          swatch.className = 'swatch';
          swatch.style.background = 'rgb(' + info.color.join(',') + ')';
          button.insertBefore(swatch, button.firstChild);
        }
      }
      button.addEventListener('click', function () {
        selectTool(tool.id);
        TF.Audio.click();
      });
      toolButtons[tool.id] = button;
      bar.appendChild(button);
    });
    selectTool(currentTool.id);
  }

  function buildBrushControl() {
    var control = document.getElementById('brush-control');
    if (!control) {
      return;
    }
    TF.CONFIG.brushSizes.forEach(function (size, i) {
      var button = document.createElement('button');
      button.className = 'brush' + (i === mouse.brush ? ' active' : '');
      button.textContent = size === 2 ? 'Fine' : size === 4 ? 'Med' : size === 7 ? 'Big' : 'Huge';
      button.addEventListener('click', function () {
        mouse.brush = i;
        var buttons = control.querySelectorAll('.brush');
        for (var b = 0; b < buttons.length; b++) {
          buttons[b].classList.toggle('active', b === i);
        }
      });
      control.appendChild(button);
    });
  }

  function wireButtons() {
    var mapping = [
      ['btn-pause', 'togglePause'],
      ['btn-gravity', 'flipGravity'],
      ['btn-sound', 'toggleSound'],
      ['btn-challenge', 'loadChallenge'],
      ['btn-clear', 'clearAll'],
      ['btn-reset', 'resetScene']
    ];
    mapping.forEach(function (pair) {
      var el = document.getElementById(pair[0]);
      if (el && actions[pair[1]]) {
        el.addEventListener('click', function () {
          actions[pair[1]]();
          TF.Audio.click();
        });
      }
    });
  }

  function onKey(event) {
    var key = event.key.toLowerCase();
    if (TF.KEYS.pause.indexOf(key) !== -1) {
      if (actions.togglePause) {
        actions.togglePause();
      }
      event.preventDefault();
    } else if (TF.KEYS.gravityFlip.indexOf(key) !== -1) {
      if (actions.flipGravity) {
        actions.flipGravity();
      }
    } else if (TF.KEYS.clear.indexOf(key) !== -1) {
      if (actions.clearAll) {
        actions.clearAll();
      }
    } else if (TF.KEYS.challenge.indexOf(key) !== -1) {
      if (actions.loadChallenge) {
        actions.loadChallenge();
      }
    } else if (TF.KEYS.sound.indexOf(key) !== -1) {
      if (actions.toggleSound) {
        actions.toggleSound();
      }
    } else if (key === '[') {
      mouse.brush = Math.max(0, mouse.brush - 1);
    } else if (key === ']') {
      mouse.brush = Math.min(TF.CONFIG.brushSizes.length - 1, mouse.brush + 1);
    } else if (/^[1-9]$/.test(key)) {
      var n = parseInt(key, 10) - 1;
      if (n < TF.TOOLS.length) {
        selectTool(TF.TOOLS[n].id);
      }
    }
  }

  function updateHud(status, paused, gravityDir, soundOn) {
    var setText = function (id, text) {
      var el = document.getElementById(id);
      if (el) {
        el.textContent = text;
      }
    };
    setText('hud-score', 'Score ' + status.score);
    setText('hud-goal', TF.Goals.goalText());
    setText('hud-gold', status.challengeActive ?
      'Gold ' + status.goldCollected + '/' + status.goldTotal : '');
    setText('hud-pieces', 'Toppled ' + status.piecesToppled);
    setText('hud-counts', 'Particles ' + TF.World.countParticles() +
      ' · Bodies ' + TF.Bodies.count());
    setText('hud-message', status.message || '');
    var pauseBtn = document.getElementById('btn-pause');
    if (pauseBtn) {
      pauseBtn.textContent = paused ? '▶ Resume' : '❚❚ Pause';
    }
    var gravBtn = document.getElementById('btn-gravity');
    if (gravBtn) {
      gravBtn.textContent = gravityDir > 0 ? '⇅ Flip gravity' : '⇅ Gravity: up';
    }
    var soundBtn = document.getElementById('btn-sound');
    if (soundBtn) {
      soundBtn.textContent = soundOn ? '♪ Sound on' : '♪ Sound off';
    }
  }

  function init(canvasEl, gameActions) {
    canvas = canvasEl;
    actions = gameActions || {};
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointerleave', function () {
      mouse.inside = false;
      mouse.down = false;
    });
    canvas.addEventListener('contextmenu', function (event) {
      event.preventDefault();
    });
    window.addEventListener('keydown', onKey);
    buildToolbar();
    buildBrushControl();
    wireButtons();
  }

  return {
    mouse: mouse,
    currentTool: function () { return currentTool; },
    selectTool: selectTool,
    updateHud: updateHud,
    init: init
  };
})();
