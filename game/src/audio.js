// Tumbleforge — tiny synthesised sound effects.
// One clear job: every sound is made with WebAudio oscillators, so the game
// ships no audio files and stays fully offline. Nothing here is a recording.

'use strict';

var TF = window.TF || (window.TF = {});

TF.Audio = (function buildAudio() {
  var context = null;
  var enabled = true;
  var lastThud = 0;

  function ensure() {
    if (!context) {
      var Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) {
        return null;
      }
      context = new Ctor();
    }
    if (context.state === 'suspended') {
      context.resume();
    }
    return context;
  }

  function blip(freq, duration, type, volume) {
    if (!enabled) {
      return;
    }
    var ac = ensure();
    if (!ac) {
      return;
    }
    var osc = ac.createOscillator();
    var gain = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume || 0.08, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + duration);
  }

  // A soft thud when a body lands hard; throttled so a collapse is not noise.
  function thud(strength) {
    var now = Date.now();
    if (now - lastThud < 90) {
      return;
    }
    lastThud = now;
    blip(70 + strength * 4, 0.12, 'triangle', 0.12);
  }

  function pop() {
    blip(320, 0.15, 'square', 0.06);
    blip(160, 0.25, 'sawtooth', 0.05);
  }

  function chime() {
    blip(660, 0.12, 'sine', 0.1);
    setTimeout(function () { blip(880, 0.18, 'sine', 0.1); }, 90);
  }

  function click() {
    blip(520, 0.05, 'sine', 0.05);
  }

  function setEnabled(value) {
    enabled = !!value;
  }

  function isEnabled() {
    return enabled;
  }

  return {
    thud: thud,
    pop: pop,
    chime: chime,
    click: click,
    setEnabled: setEnabled,
    isEnabled: isEnabled
  };
})();
