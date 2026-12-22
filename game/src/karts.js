// Racers: arcade kart physics (grip, drift charge, boost), rival AI that
// follows a racing line with personality, and kart-to-kart contact.

import { TRACK_WIDTH, START_INDEX, pointAt, nearestIndex, distToShortcut, SHORTCUT } from './track.js';

export const RACERS = [
  { name: 'YOU · Panda', body: '#e63b2e', suit: '#f7f3e8', helmet: '#f7f3e8', ears: true, skill: 1 },
  { name: 'Miso',   body: '#2e9be6', suit: '#123a5c', helmet: '#ffd23e', skill: 0.928 },
  { name: 'Bao',    body: '#f2a81d', suit: '#6b3410', helmet: '#fff3d6', skill: 0.945 },
  { name: 'Pepper', body: '#37c978', suit: '#0d4d2e', helmet: '#e63b2e', skill: 0.962 },
  { name: 'Mochi',  body: '#f278b8', suit: '#7c2450', helmet: '#ffffff', skill: 0.938 },
  { name: 'Noodle', body: '#8b5cf6', suit: '#33205e', helmet: '#ffd23e', skill: 0.95 },
  { name: 'Plum',   body: '#14b8a6', suit: '#083f3a', helmet: '#f278b8', skill: 0.955 },
  { name: 'Tofu',   body: '#e8e3d5', suit: '#5c5546', helmet: '#2e9be6', skill: 0.942 },
];

const MAX_SPEED = 385, ACCEL = 265, BRAKE = 460, REVERSE = 130;

export function makeKarts(track) {
  return RACERS.map((r, i) => {
    const row = Math.floor(i / 2), col = i % 2;
    const idx = START_INDEX - 14 - row * 13;
    const p = pointAt(track, idx, col === 0 ? -42 : 42);
    return {
      ...r, id: i, isPlayer: i === 0,
      x: p.x, y: p.y, angle: Math.atan2(p.ty, p.tx), vx: 0, vy: 0,
      index: ((idx % track.n) + track.n) % track.n, progress: idx - START_INDEX,
      lap: 1, finished: false, finishTime: 0, rank: i + 1,
      item: null, roulette: 0, boost: 0, shield: 0, spin: 0, spinDir: 1,
      drift: 0, driftDir: 0, offTrack: false, onDirt: false, wrongWay: false,
      aiOffset: (i - 3.5) * 13, aiWander: Math.random() * 6.28, aiItemAt: 0,
      steerVis: 0, wheel: 0, marks: [],
    };
  });
}

function wrapAngle(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }

// input: {throttle -1..1, steer -1..1, drift bool}
export function stepKart(k, input, dt, track, shortcutPts, raceTime) {
  const fx = Math.cos(k.angle), fy = Math.sin(k.angle);
  let fSpeed = k.vx * fx + k.vy * fy;
  let lSpeed = -k.vx * fy + k.vy * fx;

  const near = nearestIndex(track, k.x, k.y, k.index);
  const prevProgress = k.progress;
  k.index = near.index;
  k.onDirt = distToShortcut(shortcutPts, k.x, k.y) < SHORTCUT.width / 2;
  k.offTrack = near.dist > TRACK_WIDTH / 2 && !k.onDirt;
  // Unwrapped progress relative to the start line.
  let rel = k.index - START_INDEX;
  if (rel > track.n / 2) rel -= track.n;
  if (rel < -track.n / 2) rel += track.n;
  const base = Math.round((prevProgress - rel) / track.n) * track.n;
  k.progress = base + rel;
  k.lap = Math.max(1, Math.floor(k.progress / track.n) + 1);
  const s = track.samples[k.index];
  k.wrongWay = fSpeed > 60 && (fx * s.tx + fy * s.ty) < -0.45;

  if (k.spin > 0) {
    k.spin -= dt;
    k.angle += k.spinDir * 11 * dt;
    fSpeed *= Math.pow(0.12, dt); lSpeed *= Math.pow(0.12, dt);
    input = { throttle: 0, steer: 0, drift: false };
  }

  const boosting = k.boost > 0;
  if (boosting) k.boost -= dt;
  if (k.shield > 0) k.shield -= dt;

  const surfaceCap = k.offTrack ? 165 : k.onDirt ? 255 : MAX_SPEED;
  const cap = boosting ? 545 : surfaceCap;
  if (input.throttle > 0) fSpeed += (ACCEL + (boosting ? 330 : 0)) * input.throttle * dt;
  else if (input.throttle < 0) fSpeed += (fSpeed > 8 ? -BRAKE : -REVERSE * 0.7) * -input.throttle * dt;
  fSpeed -= fSpeed * (k.offTrack ? 1.5 : k.onDirt ? 0.55 : 0.16) * dt;
  if (!boosting && fSpeed > cap) fSpeed = Math.max(cap, fSpeed - 260 * dt);
  fSpeed = Math.max(-REVERSE, Math.min(570, fSpeed));

  // Steering: sharper with speed, much sharper while drifting.
  const wantDrift = input.drift && Math.abs(input.steer) > 0.25 && fSpeed > 195 && k.spin <= 0;
  if (wantDrift && k.driftDir === 0) k.driftDir = Math.sign(input.steer);
  if (!input.drift || fSpeed < 115) {
    if (k.drift > 0.55) k.boost = Math.max(k.boost, k.drift > 1.5 ? 1.15 : 0.6); // release = mini-turbo
    k.drift = 0; k.driftDir = 0;
  }
  const drifting = k.driftDir !== 0;
  if (drifting) k.drift += dt;
  const steerRate = (drifting ? 2.55 : 1.85) * Math.min(1, Math.abs(fSpeed) / 190) * Math.sign(fSpeed || 1);
  k.angle += input.steer * steerRate * dt * (drifting ? 0.92 : 1);
  k.steerVis += ((input.steer * 0.5) - k.steerVis) * Math.min(1, dt * 10);

  // Grip: kill lateral velocity; drifting keeps a slide alive.
  const grip = drifting ? 2.1 : 9.5;
  lSpeed *= Math.exp(-grip * dt);
  if (drifting) lSpeed += -k.driftDir * 120 * dt;

  const nfx = Math.cos(k.angle), nfy = Math.sin(k.angle);
  k.vx = nfx * fSpeed - nfy * lSpeed;
  k.vy = nfy * fSpeed + nfx * lSpeed;
  k.x += k.vx * dt; k.y += k.vy * dt;
  k.wheel += fSpeed * dt * 0.09;
  k.speed = fSpeed;
  k.raceTime = raceTime;
  if ((drifting && Math.abs(lSpeed) > 40) || (k.offTrack && Math.abs(fSpeed) > 120)) {
    k.marks.push({ x: k.x, y: k.y, a: k.angle, life: 2.4 });
    if (k.marks.length > 90) k.marks.shift();
  }
  for (const m of k.marks) m.life -= dt;
  k.marks = k.marks.filter(m => m.life > 0);
}

// Rival driver: aim at a point up the racing line, brake for curvature,
// wander a little, use items, and rubber-band gently toward the player.
export function aiInput(k, track, player, dt, raceTime) {
  k.aiWander += dt * 0.35;
  const look = 26 + Math.abs(k.speed || 0) * 0.055;
  const target = pointAt(track, k.index + look, k.aiOffset + Math.sin(k.aiWander) * 26);
  const want = Math.atan2(target.y - k.y, target.x - k.x);
  const diff = wrapAngle(want - k.angle);
  const ahead = track.samples[(k.index + 46) % track.n];
  const here = track.samples[k.index];
  const curve = Math.abs(wrapAngle(Math.atan2(ahead.ty, ahead.tx) - Math.atan2(here.ty, here.tx)));
  let targetSpeed = MAX_SPEED * k.skill * (curve > 0.85 ? 0.58 : curve > 0.5 ? 0.74 : curve > 0.28 ? 0.88 : 1);
  const gap = (player.progress - k.progress) / track.n; // laps behind player
  targetSpeed *= 1 + Math.max(-0.03, Math.min(0.035, gap * 0.09));
  const throttle = (k.speed || 0) < targetSpeed ? 1 : (k.speed || 0) > targetSpeed + 55 ? -0.7 : 0.25;
  return {
    throttle,
    steer: Math.max(-1, Math.min(1, diff * 2.4)),
    drift: Math.abs(diff) > 0.62 && (k.speed || 0) > 255,
    useItem: k.item && raceTime > k.aiItemAt,
  };
}

export function collideKarts(karts) {
  for (let i = 0; i < karts.length; i++) for (let j = i + 1; j < karts.length; j++) {
    const a = karts[i], b = karts[j];
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d > 0.01 && d < 46) {
      const push = (46 - d) / 2, ux = dx / d, uy = dy / d;
      a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push;
      const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
      if (rel < 0) {
        a.vx += ux * rel * 0.55; a.vy += uy * rel * 0.55;
        b.vx -= ux * rel * 0.55; b.vy -= uy * rel * 0.55;
      }
    }
  }
}

export function rankKarts(karts) {
  const sorted = [...karts].sort((a, b) =>
    (b.finished - a.finished) || (a.finished ? a.finishTime - b.finishTime : b.progress - a.progress));
  sorted.forEach((k, i) => k.rank = i + 1);
  return sorted;
}
