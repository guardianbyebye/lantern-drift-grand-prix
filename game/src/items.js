// Festival items: glowing gift boxes on the racing line hand out a chili
// boost, a firecracker to drop, a tea-cup shield, or a sugar rocket.
// Boost pads reward the brave line through two corners.

import { pointAt } from './track.js';

export const ITEMS = {
  chili:   { label: 'CHILI BOOST', color: '#e63b2e' },
  cracker: { label: 'FIRECRACKER', color: '#f2a81d' },
  shield:  { label: 'TEA SHIELD',  color: '#37c978' },
  rocket:  { label: 'SUGAR ROCKET', color: '#f278b8' },
};
const POOL = ['chili', 'chili', 'cracker', 'shield', 'rocket', 'cracker'];

export function makeItemBoxes(track) {
  const boxes = [];
  for (const idx of [118, 300, 455, 575]) {
    for (const lat of [-52, 0, 52]) {
      const p = pointAt(track, idx, lat);
      boxes.push({ x: p.x, y: p.y, index: idx, lat, ready: 0, ph: (idx + lat) * 0.7 });
    }
  }
  return boxes;
}

export function makeBoostPads(track) {
  return [[205, -38], [402, 40], [520, -30]].map(([idx, lat]) => {
    const p = pointAt(track, idx, lat);
    return { x: p.x, y: p.y, angle: Math.atan2(p.ty, p.tx) };
  });
}

export function updateItems(state, dt) {
  const { karts, boxes, pads, hazards, rockets, particles, raceTime } = state;
  for (const box of boxes) {
    if (box.ready > raceTime) continue;
    for (const k of karts) {
      if (k.item || k.roulette > 0 || k.finished) continue;
      if (Math.hypot(k.x - box.x, k.y - box.y) < 40) {
        box.ready = raceTime + 6;
        k.roulette = 0.85;
        burst(particles, box.x, box.y, '#ffd23e', 14, 130);
        if (k.isPlayer) state.events.push({ type: 'pickup', kart: k });
        break;
      }
    }
  }
  for (const k of karts) {
    if (k.roulette > 0) {
      k.roulette -= dt;
      if (k.roulette <= 0) {
        // Comeback weighting: the back of the pack draws stronger items.
        const pool = k.rank >= 6 ? ['chili', 'rocket', 'chili', 'shield'] : POOL;
        k.item = pool[Math.floor(Math.random() * pool.length)];
        k.aiItemAt = raceTime + 1.2 + Math.random() * 3.5;
        if (k.isPlayer) state.events.push({ type: 'item', kart: k });
      }
    }
    for (const pad of pads) {
      if (Math.hypot(k.x - pad.x, k.y - pad.y) < 44 && k.boost < 0.55) {
        k.boost = 0.85;
        burst(particles, k.x, k.y, '#39d0ff', 10, 160);
        if (k.isPlayer) state.events.push({ type: 'pad', kart: k });
      }
    }
  }
  for (let i = hazards.length - 1; i >= 0; i--) {
    const h = hazards[i];
    h.arm -= dt;
    if (h.arm > 0) continue;
    for (const k of karts) {
      if (k === h.owner || k.spin > 0) continue;
      if (Math.hypot(k.x - h.x, k.y - h.y) < 36) {
        hitKart(state, k, h.x, h.y);
        hazards.splice(i, 1);
        break;
      }
    }
  }
  for (let i = rockets.length - 1; i >= 0; i--) {
    const r = rockets[i];
    r.life -= dt;
    r.x += Math.cos(r.angle) * 760 * dt; r.y += Math.sin(r.angle) * 760 * dt;
    particles.push({ x: r.x, y: r.y, vx: -Math.cos(r.angle) * 60, vy: -Math.sin(r.angle) * 60, life: 0.4, max: 0.4, color: '#f278b8', r: 5 });
    let dead = r.life <= 0;
    for (const k of karts) {
      if (k === r.owner || k.spin > 0) continue;
      if (Math.hypot(k.x - r.x, k.y - r.y) < 38) { hitKart(state, k, r.x, r.y); dead = true; break; }
    }
    if (dead) rockets.splice(i, 1);
  }
}

export function useItem(state, k) {
  if (!k.item || k.spin > 0) return;
  const item = k.item; k.item = null;
  if (item === 'chili') { k.boost = Math.max(k.boost, 2.6); burst(state.particles, k.x, k.y, '#ff7a2e', 22, 220); }
  if (item === 'shield') { k.shield = 9; burst(state.particles, k.x, k.y, '#37c978', 16, 140); }
  if (item === 'cracker') {
    state.hazards.push({ x: k.x - Math.cos(k.angle) * 52, y: k.y - Math.sin(k.angle) * 52, owner: k, arm: 0.7, ph: Math.random() * 6 });
  }
  if (item === 'rocket') {
    state.rockets.push({ x: k.x + Math.cos(k.angle) * 44, y: k.y + Math.sin(k.angle) * 44, angle: k.angle, owner: k, life: 2.2 });
  }
  if (k.isPlayer) state.events.push({ type: 'use', kart: k, item });
}

// One spin, exactly once: a shield eats the hit instead.
export function hitKart(state, k, x, y) {
  if (k.shield > 0) {
    k.shield = 0;
    burst(state.particles, k.x, k.y, '#37c978', 26, 240);
    if (k.isPlayer) state.events.push({ type: 'blocked', kart: k });
    return;
  }
  k.spin = 1.05; k.spinDir = Math.random() < 0.5 ? -1 : 1; k.boost = 0; k.drift = 0; k.driftDir = 0;
  burst(state.particles, x, y, '#ffd23e', 30, 300);
  burst(state.particles, x, y, '#e63b2e', 18, 200);
  if (k.isPlayer) state.events.push({ type: 'hit', kart: k });
}

export function burst(particles, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random() * 0.7);
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.55, max: 0.55, color, r: 3 + Math.random() * 4 });
  }
}

export function updateParticles(particles, dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92;
    if (p.life <= 0) particles.splice(i, 1);
  }
}
