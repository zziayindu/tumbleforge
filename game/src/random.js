// Tumbleforge — deterministic random numbers.
// One clear job: a small seeded generator so demo scenes and screenshot
// setups play out the same way every time they are built.

'use strict';

var TF = window.TF || (window.TF = {});

// mulberry32: tiny, fast, and good enough for visual variation.
TF.makeRng = function makeRng(seed) {
  var state = seed >>> 0;
  return function next() {
    state = (state + 0x6D2B79F5) >>> 0;
    var t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// The shared generator for anything cosmetic (colour jitter, spawn scatter).
// Gameplay never depends on its exact sequence, but a fixed seed keeps the
// title scene and the scripted screenshots identical between runs.
TF.rng = TF.makeRng(20261129);

TF.random = function random() {
  return TF.rng();
};

TF.randomRange = function randomRange(min, max) {
  return min + TF.rng() * (max - min);
};

TF.randomInt = function randomInt(min, max) {
  return Math.floor(TF.randomRange(min, max + 1));
};

// Pick one entry of an array, uniformly.
TF.pick = function pick(list) {
  return list[Math.floor(TF.rng() * list.length)];
};

// Re-seed the shared generator (used by scripted screenshot scenes).
TF.reseed = function reseed(seed) {
  TF.rng = TF.makeRng(seed);
};
