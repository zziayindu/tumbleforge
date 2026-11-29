// Tumbleforge — canvas rendering.
// One clear job: turn the particle grid and the verlet bodies into pixels.
// Particles go through one ImageData (fast), bodies are drawn as shapes on
// top, and the background is a cached gradient so the frame stays cheap.

'use strict';

var TF = window.TF || (window.TF = {});

TF.Render = (function buildRender() {
  var W = TF.CONFIG.gridWidth;
  var H = TF.CONFIG.gridHeight;
  var CELL = TF.CONFIG.cell;
  var M = TF.MATERIALS;
  var INFO = TF.MATERIAL_INFO;

  var image = null;
  var imageData = null;
  var background = null;

  function ensureBuffers(ctx) {
    if (!imageData) {
      imageData = ctx.createImageData(W, H);
    }
    if (!background) {
      background = ctx.createLinearGradient(0, 0, 0, TF.CONFIG.canvasHeight);
      background.addColorStop(0, '#1c2733');
      background.addColorStop(0.7, '#2b3a4a');
      background.addColorStop(1, '#3a2f28');
    }
  }

  function drawParticles(ctx) {
    var type = TF.World.type;
    var shade = TF.World.shade;
    var data = imageData.data;
    for (var i = 0; i < type.length; i++) {
      var m = type[i];
      var o = i * 4;
      if (m === M.EMPTY) {
        data[o + 3] = 0;
        continue;
      }
      var info = INFO[m];
      var s = shade[i];
      var base = info.color;
      var alt = info.spread;
      var r, g, b;
      if (s === 0) {
        r = base[0]; g = base[1]; b = base[2];
      } else if (s === 1) {
        r = alt[0]; g = alt[1]; b = alt[2];
      } else {
        r = (base[0] + alt[0]) >> 1;
        g = (base[1] + alt[1]) >> 1;
        b = (base[2] + alt[2]) >> 1;
      }
      // Fire flickers: its brightness wobbles with its remaining life.
      if (m === M.FIRE) {
        var flick = 0.75 + 0.25 * Math.sin(i * 0.7 + Date.now() * 0.02);
        r = Math.min(255, r * flick + 40);
        g = Math.min(255, g * flick);
        b = Math.min(255, b * flick);
      }
      data[o] = r;
      data[o + 1] = g;
      data[o + 2] = b;
      data[o + 3] = 255;
    }
    // One putImageData, then scale up with smoothing off for crisp cells.
    if (!image) {
      image = document.createElement('canvas');
      image.width = W;
      image.height = H;
    }
    var ictx = image.getContext('2d');
    ictx.putImageData(imageData, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image, 0, 0, TF.CONFIG.canvasWidth, TF.CONFIG.canvasHeight);
    ctx.imageSmoothingEnabled = true;
  }

  function drawBall(ctx, body) {
    var p = body.points[0];
    ctx.beginPath();
    ctx.arc(p.x, p.y, body.radius, 0, Math.PI * 2);
    ctx.fillStyle = body.color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x - 4, p.y - 5, 4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fill();
  }

  function drawQuad(ctx, body, fill, stroke) {
    var p = body.points;
    ctx.beginPath();
    ctx.moveTo(p[0].x, p[0].y);
    for (var i = 1; i < p.length; i++) {
      ctx.lineTo(p[i].x, p[i].y);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }

  function drawCrate(ctx, body) {
    drawQuad(ctx, body, body.color, 'rgba(0,0,0,0.5)');
    // Cross planks so a crate reads as built, not dumped.
    var p = body.points;
    ctx.beginPath();
    ctx.moveTo(p[0].x, p[0].y);
    ctx.lineTo(p[2].x, p[2].y);
    ctx.moveTo(p[1].x, p[1].y);
    ctx.lineTo(p[3].x, p[3].y);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.stroke();
    if (body.isGold) {
      var cx = TF.Bodies.centerX(body);
      var cy = TF.Bodies.centerY(body);
      ctx.fillStyle = '#7a5b00';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', cx, cy + 1);
    }
  }

  function drawPlank(ctx, body) {
    var p = body.points;
    ctx.beginPath();
    ctx.moveTo(p[0].x, p[0].y);
    for (var i = 1; i < p.length; i++) {
      ctx.lineTo(p[i].x, p[i].y);
    }
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.strokeStyle = body.color;
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.stroke();
    // Grain line down the middle.
    ctx.beginPath();
    ctx.moveTo(p[0].x, p[0].y);
    for (var j = 1; j < p.length; j++) {
      ctx.lineTo(p[j].x, p[j].y);
    }
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255,220,160,0.35)';
    ctx.stroke();
  }

  function drawBodies(ctx) {
    var list = TF.Bodies.list;
    for (var i = 0; i < list.length; i++) {
      var body = list[i];
      if (body.kind === 'ball') {
        drawBall(ctx, body);
      } else if (body.kind === 'plank') {
        drawPlank(ctx, body);
      } else {
        drawCrate(ctx, body);
      }
    }
  }

  function drawGround(ctx) {
    ctx.fillStyle = '#141a20';
    ctx.fillRect(0, TF.CONFIG.canvasHeight - 4, TF.CONFIG.canvasWidth, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (var x = 0; x < TF.CONFIG.canvasWidth; x += 32) {
      ctx.fillRect(x, TF.CONFIG.canvasHeight - 4, 16, 2);
    }
  }

  function drawBrushPreview(ctx, mouse) {
    if (!mouse || !mouse.inside) {
      return;
    }
    var radius = TF.CONFIG.brushSizes[mouse.brush] * CELL;
    ctx.beginPath();
    ctx.arc(mouse.x, mouse.y, radius, 0, Math.PI * 2);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.stroke();
  }

  function draw(ctx, mouse) {
    ensureBuffers(ctx);
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, TF.CONFIG.canvasWidth, TF.CONFIG.canvasHeight);
    drawParticles(ctx);
    drawBodies(ctx);
    drawGround(ctx);
    drawBrushPreview(ctx, mouse);
  }

  return {
    draw: draw
  };
})();
