// Lantern Drift Grand Prix — game state, input, race flow and shot staging.
// Race eight karts over three laps of a lantern-festival circuit: drift for
// turbo, grab gift-box items, brave the dirt shortcut, cross first.

import { buildTrack, buildScenery, shortcutPoints, pointAt, LAPS } from './track.js';
import { makeKarts, stepKart, aiInput, collideKarts, rankKarts } from './karts.js';
import { makeItemBoxes, makeBoostPads, updateItems, useItem, burst, updateParticles } from './items.js';
import { drawGame, VIEW_W, VIEW_H } from './render.js';
import { startAudio, engineSound, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const track = buildTrack();
const scenery = buildScenery(track);
const shortcutPts = shortcutPoints(track);

const state = {
  track, scenery, shortcutPts,
  karts: [], player: null, standings: [],
  boxes: makeItemBoxes(track), pads: makeBoostPads(track),
  hazards: [], rockets: [], particles: [], events: [],
  phase: 'menu', time: 0, raceTime: 0, countdown: 3.4, countBeep: 4,
  camera: { x: 1200, y: 820, zoom: 0.62 },
  banner: null, bestLap: Infinity, lapStart: 0, playerLap: 1,
};
const keys = new Set();

function resetRace() {
  state.karts = makeKarts(track);
  state.player = state.karts[0];
  state.standings = rankKarts(state.karts);
  state.boxes = makeItemBoxes(track);
  state.hazards = []; state.rockets = []; state.particles = []; state.events = [];
  state.raceTime = 0; state.countdown = 3.4; state.countBeep = 4;
  state.bestLap = Infinity; state.lapStart = 0; state.playerLap = 1;
  state.banner = null;
}

function banner(text, seconds = 2.2) {
  state.banner = { text, until: state.time + seconds };
  status.textContent = text;
}

function playerInput() {
  const up = keys.has('ArrowUp') || keys.has('KeyW');
  const down = keys.has('ArrowDown') || keys.has('KeyS');
  const left = keys.has('ArrowLeft') || keys.has('KeyA');
  const right = keys.has('ArrowRight') || keys.has('KeyD');
  return {
    throttle: up ? 1 : down ? -1 : 0,
    steer: (right ? 1 : 0) - (left ? 1 : 0),
    drift: keys.has('ShiftLeft') || keys.has('ShiftRight'),
  };
}

function handleEvents() {
  for (const e of state.events) {
    if (e.type === 'pickup') sfx('pickup');
    if (e.type === 'item') banner(`${e.kart.item.toUpperCase()} READY — SPACE!`, 1.4);
    if (e.type === 'use' && e.item === 'chili') sfx('boost');
    if (e.type === 'pad') sfx('boost');
    if (e.type === 'hit') { sfx('hit'); banner('SPUN OUT!', 1.3); }
    if (e.type === 'blocked') { sfx('blocked'); banner('TEA SHIELD BLOCKED IT!', 1.5); }
  }
  state.events = [];
}

function update(dt) {
  state.time += dt;
  if (state.phase === 'menu') {
    state.camera.x = 1200 + Math.sin(state.time * 0.07) * 420;
    state.camera.y = 830 + Math.cos(state.time * 0.05) * 260;
    state.camera.zoom = 0.6;
    return;
  }
  if (state.phase === 'countdown') {
    state.countdown -= dt;
    const beep = Math.ceil(state.countdown);
    if (beep < state.countBeep && beep >= 1) { state.countBeep = beep; sfx('count'); }
    if (state.countdown <= 0) { state.phase = 'racing'; sfx('go'); banner('GO!', 1.1); }
    updateCamera(dt);
    return;
  }
  if (state.phase === 'paused' || state.phase === 'finished') {
    updateParticles(state.particles, dt);
    return;
  }
  state.raceTime += dt;
  for (const k of state.karts) {
    if (k.finished) { // victory lap cruise
      stepKart(k, { throttle: 0.55, steer: aiInput(k, track, state.player, dt, state.raceTime).steer, drift: false }, dt, track, shortcutPts, state.raceTime);
      continue;
    }
    if (k.isPlayer) {
      stepKart(k, playerInput(), dt, track, shortcutPts, state.raceTime);
    } else {
      const input = aiInput(k, track, state.player, dt, state.raceTime);
      stepKart(k, input, dt, track, shortcutPts, state.raceTime);
      if (input.useItem) useItem(state, k);
    }
    if (k.boost > 0 && Math.random() < 0.75) {
      state.particles.push({
        x: k.x - Math.cos(k.angle) * 34, y: k.y - Math.sin(k.angle) * 34,
        vx: -Math.cos(k.angle) * 120, vy: -Math.sin(k.angle) * 120,
        life: 0.32, max: 0.32, color: Math.random() < 0.5 ? '#ff8a2e' : '#ffd23e', r: 5,
      });
    }
    if (k.drift > 0 && Math.random() < 0.9) {
      state.particles.push({
        x: k.x - Math.cos(k.angle) * 20, y: k.y - Math.sin(k.angle) * 20,
        vx: (Math.random() - 0.5) * 160, vy: (Math.random() - 0.5) * 160,
        life: 0.3, max: 0.3, color: k.drift > 1.5 ? '#39d0ff' : k.drift > 0.55 ? '#ff8a2e' : '#ffe9a8', r: 3.6,
      });
    }
    if (k.progress >= LAPS * track.n && !k.finished) {
      k.finished = true; k.finishTime = state.raceTime;
      burst(state.particles, k.x, k.y, '#ffd23e', 40, 320);
      if (k.isPlayer) {
        state.phase = 'finished'; sfx('finish');
        status.textContent = `Finished in position ${k.rank}`;
      }
    }
  }
  collideKarts(state.karts);
  updateItems(state, dt);
  updateParticles(state.particles, dt);
  state.standings = rankKarts(state.karts);
  handleEvents();

  const p = state.player;
  if (p.lap > state.playerLap && p.lap <= LAPS) {
    const lapTime = state.raceTime - state.lapStart;
    state.bestLap = Math.min(state.bestLap, lapTime);
    state.lapStart = state.raceTime;
    state.playerLap = p.lap;
    sfx('lap');
    banner(p.lap === LAPS ? 'FINAL LAP!' : `LAP ${p.lap}/${LAPS}`, 2);
  }
  engineSound(Math.abs(p.speed || 0) / 700, p.boost > 0, dt);
  updateCamera(dt);
}

function updateCamera(dt) {
  const p = state.player;
  const lookX = p.x + Math.cos(p.angle) * 90, lookY = p.y + Math.sin(p.angle) * 90;
  const ease = Math.min(1, dt * 4.2);
  state.camera.x += (lookX - state.camera.x) * ease;
  state.camera.y += (lookY - state.camera.y) * ease;
  state.camera.zoom += ((p.boost > 0 ? 0.94 : 1.02) - state.camera.zoom) * Math.min(1, dt * 2);
}

function startRace() {
  startAudio();
  resetRace();
  state.phase = 'countdown';
  state.camera.x = state.player.x; state.camera.y = state.player.y; state.camera.zoom = 1.02;
  status.textContent = 'Race starting. Three laps against seven rivals.';
}

addEventListener('keydown', e => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  startAudio();
  if ((e.code === 'Enter' || e.code === 'Space') && state.phase === 'menu') startRace();
  else if (e.code === 'Space' && state.phase === 'racing') useItem(state, state.player);
  if (e.code === 'KeyR' && state.phase !== 'menu') startRace();
  if (e.code === 'KeyP') {
    if (state.phase === 'racing') state.phase = 'paused';
    else if (state.phase === 'paused') state.phase = 'racing';
  }
});
addEventListener('keyup', e => keys.delete(e.code));
canvas.addEventListener('pointerdown', () => {
  startAudio();
  if (state.phase === 'menu') startRace();
});

// ---- Screenshot staging: real game states, posed for the camera. ----
function placeKart(k, index, lateral, progress, speed = 430) {
  const p = pointAt(track, index, lateral);
  k.x = p.x; k.y = p.y; k.angle = Math.atan2(p.ty, p.tx);
  k.vx = p.tx * speed; k.vy = p.ty * speed; k.speed = speed;
  k.index = ((index % track.n) + track.n) % track.n;
  k.progress = progress;
  k.lap = Math.max(1, Math.floor(progress / track.n) + 1);
}

function stageShot(name) {
  resetRace();
  state.phase = 'racing';
  const k = state.karts, n = track.n;
  if (name === 'cover') {
    // Lap 2, charging under the gantry: pack around the player, gift boxes
    // ahead, chili boost lit, item ready, full HUD.
    state.raceTime = 74.6;
    placeKart(k[1], 102, -40, n + 42); placeKart(k[3], 98, 44, n + 38);
    placeKart(k[0], 90, -6, n + 30); k[0].boost = 2.2; k[0].item = 'rocket';
    placeKart(k[2], 80, -48, n + 20); placeKart(k[5], 78, 40, n + 18);
    placeKart(k[4], 68, -20, n + 8); placeKart(k[6], 64, 30, n + 4); placeKart(k[7], 56, -44, n - 4);
    banner('LAP 2/3 — CHILI BOOST!', 99);
  } else if (name === 'drift') {
    state.raceTime = 112.3;
    placeKart(k[0], 486, 18, n + 426, 470); k[0].drift = 1.62; k[0].driftDir = 1; k[0].angle += 0.42;
    k[0].item = 'cracker';
    placeKart(k[3], 500, -34, n + 440); placeKart(k[1], 472, -44, n + 412);
    placeKart(k[2], 466, 46, n + 406); placeKart(k[5], 452, 0, n + 392);
    placeKart(k[4], 440, -40, n + 380); placeKart(k[6], 430, 38, n + 370); placeKart(k[7], 418, -10, n + 358);
    for (let i = 0; i < 46; i++) {
      state.particles.push({ x: k[0].x - 24 - i * 2.4, y: k[0].y + 14 + Math.sin(i) * 9, vx: 0, vy: 0, life: 9, max: 9, color: i % 2 ? '#39d0ff' : '#ff8a2e', r: 4 });
    }
    banner('DRIFT TURBO CHARGED!', 99);
  } else if (name === 'items') {
    state.raceTime = 148.9;
    placeKart(k[0], 292, 0, n + 232, 450); k[0].shield = 8; k[0].item = 'chili';
    placeKart(k[1], 306, -38, n + 246); k[1].spin = 0.8; k[1].angle += 2.2;
    placeKart(k[3], 282, 48, n + 222); placeKart(k[2], 276, -50, n + 216);
    placeKart(k[5], 264, 24, n + 204); placeKart(k[4], 252, -30, n + 192);
    placeKart(k[6], 240, 44, n + 180); placeKart(k[7], 228, -16, n + 168);
    state.hazards.push({ x: k[0].x + 130, y: k[0].y - 60, owner: k[3], arm: 0, ph: 1 });
    state.rockets.push({ x: k[0].x + 150, y: k[0].y + 54, angle: k[0].angle, owner: k[0], life: 2 });
    burst(state.particles, k[1].x, k[1].y, '#ffd23e', 26, 260);
    for (const p of state.particles) { p.life = 9; p.max = 9; }
    banner('FIRECRACKER HIT — MISO SPINS!', 99);
  } else if (name === 'finish') {
    state.raceTime = 201.4;
    placeKart(k[0], 66, -8, 2 * n + 6, 520); k[0].boost = 1.6;
    placeKart(k[3], 54, 42, 2 * n - 6); placeKart(k[1], 48, -46, 2 * n - 12);
    placeKart(k[2], 38, 20, 2 * n - 22); placeKart(k[5], 30, -34, 2 * n - 30);
    placeKart(k[4], 20, 40, 2 * n - 40); placeKart(k[6], 12, -18, 2 * n - 48); placeKart(k[7], 4, 30, 2 * n - 56);
    for (let i = 0; i < 90; i++) {
      state.particles.push({
        x: k[0].x + (Math.random() - 0.3) * 520, y: k[0].y + (Math.random() - 0.5) * 380,
        vx: 0, vy: 0, life: 9, max: 9,
        color: ['#ffd23e', '#e63b2e', '#37c978', '#39d0ff', '#f278b8'][i % 5], r: 4.5,
      });
    }
    banner('FINAL LAP — YOU LEAD!', 99);
  }
  state.standings = rankKarts(state.karts);
  state.playerLap = state.player.lap;
  state.camera.x = state.player.x + Math.cos(state.player.angle) * 90;
  state.camera.y = state.player.y + Math.sin(state.player.angle) * 90;
  state.camera.zoom = 1.0;
}

resetRace();
if (shot) stageShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (!shot) update(dt);
  else state.time += dt;
  // Keep the canvas at the authored 1280x720, letterboxed by CSS scaling.
  const scale = Math.min(innerWidth / VIEW_W, innerHeight / VIEW_H);
  canvas.style.width = `${VIEW_W * scale}px`;
  canvas.style.height = `${VIEW_H * scale}px`;
  canvas.style.left = `${(innerWidth - VIEW_W * scale) / 2}px`;
  canvas.style.top = `${(innerHeight - VIEW_H * scale) / 2}px`;
  canvas.style.position = 'fixed';
  drawGame(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
