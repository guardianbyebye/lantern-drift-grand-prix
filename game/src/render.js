// Rendering: a lantern-lit night-market circuit drawn in canvas vector art.
// Camera follows the player; the HUD keeps lap, position, item, timer,
// standings and a minimap readable at a glance (and in a shrunk screenshot).

import { TRACK_WIDTH, START_INDEX, LAKE, LAPS, pointAt } from './track.js';
import { ITEMS } from './items.js';

export const VIEW_W = 1280, VIEW_H = 720;
const TAU = Math.PI * 2;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

export function drawGame(ctx, state) {
  const { track, scenery, karts, player, camera, time } = state;
  ctx.save();
  ctx.fillStyle = '#1d3a2a'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);

  drawGround(ctx, state);
  drawLake(ctx, state);
  drawSceneryBack(ctx, state);
  drawShortcut(ctx, state);
  drawTrack(ctx, state);
  drawPadsAndBoxes(ctx, state);
  drawHazards(ctx, state);
  for (const k of karts) drawMarks(ctx, k);
  const sorted = [...karts].sort((a, b) => a.y - b.y);
  for (const k of sorted) drawKart(ctx, k, time, k === player);
  drawRockets(ctx, state);
  drawParticles(ctx, state);
  drawLanternGlow(ctx, state);
  ctx.restore();

  drawVignette(ctx);
  if (state.phase !== 'menu') drawHud(ctx, state);
  if (state.phase === 'menu') drawMenu(ctx, state);
  if (state.phase === 'countdown') drawCountdown(ctx, state);
  if (state.phase === 'finished') drawResults(ctx, state);
  if (state.banner && state.banner.until > time) drawBanner(ctx, state.banner.text);
}

function drawGround(ctx, state) {
  const { camera } = state;
  const x0 = camera.x - 900, y0 = camera.y - 620;
  const grad = ctx.createRadialGradient(camera.x, camera.y, 200, camera.x, camera.y, 1150);
  grad.addColorStop(0, '#27543a'); grad.addColorStop(1, '#16301f');
  ctx.fillStyle = grad; ctx.fillRect(x0, y0, 1800, 1240);
  // Mown stripes and scattered festival confetti on the grass.
  ctx.save(); ctx.globalAlpha = 0.04; ctx.fillStyle = '#ffffff';
  for (let i = -8; i < 16; i++) if (i % 2 === 0) ctx.fillRect(x0 + i * 130, y0, 65, 1240);
  ctx.restore();
}

function drawLake(ctx, state) {
  const { scenery, time } = state;
  ctx.save();
  ctx.beginPath(); ctx.ellipse(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, -0.15, 0, TAU);
  const g = ctx.createRadialGradient(LAKE.x - 120, LAKE.y - 90, 60, LAKE.x, LAKE.y, LAKE.rx);
  g.addColorStop(0, '#1e6f8e'); g.addColorStop(1, '#0d3a5c');
  ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = 10; ctx.strokeStyle = '#c9a86a'; ctx.stroke();
  ctx.clip();
  for (const sp of scenery.sparkles) {
    const a = 0.25 + 0.55 * Math.abs(Math.sin(time * 1.6 + sp.ph));
    ctx.fillStyle = `rgba(255,214,120,${a})`;
    ctx.beginPath(); ctx.ellipse(sp.x, sp.y, 13, 2.6, 0, 0, TAU); ctx.fill();
  }
  // Reflected lantern dots.
  for (let i = 0; i < 26; i++) {
    const x = LAKE.x - 360 + (i * 137) % 720, y = LAKE.y - 210 + (i * 89) % 420;
    ctx.fillStyle = `hsla(${[8, 38, 350][i % 3]},95%,62%,0.5)`;
    ctx.beginPath(); ctx.ellipse(x, y + Math.sin(time * 2 + i) * 3, 7, 3, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function drawSceneryBack(ctx, state) {
  const { scenery } = state;
  for (const h of scenery.houses) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; roundRect(ctx, h.x - h.w / 2 + 5, h.y - h.h / 2 + 8, h.w, h.h, 6); ctx.fill();
    ctx.fillStyle = `hsl(${h.hue},32%,30%)`; roundRect(ctx, h.x - h.w / 2, h.y - h.h / 2, h.w, h.h, 6); ctx.fill();
    ctx.fillStyle = `hsl(${h.hue},45%,20%)`;
    ctx.beginPath(); ctx.moveTo(h.x - h.w / 2 - 7, h.y); ctx.lineTo(h.x, h.y - h.h / 2 - 15); ctx.lineTo(h.x + h.w / 2 + 7, h.y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect(h.x - h.w / 4, h.y - 4, 11, 13); ctx.fillRect(h.x + h.w / 6, h.y - 4, 11, 13);
  }
  for (const t of scenery.trees) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(t.x + 6, t.y + 9, t.r, t.r * 0.8, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = `hsl(${t.hue},45%,24%)`;
    ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, TAU); ctx.fill();
    ctx.fillStyle = `hsl(${t.hue},55%,34%)`;
    ctx.beginPath(); ctx.arc(t.x - t.r * 0.3, t.y - t.r * 0.3, t.r * 0.62, 0, TAU); ctx.fill();
    ctx.fillStyle = 'hsla(38,95%,65%,0.9)';
    ctx.beginPath(); ctx.arc(t.x + t.r * 0.35, t.y + t.r * 0.2, 4.5, 0, TAU); ctx.fill();
  }
  for (const s of scenery.stalls) {
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.rot);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; roundRect(ctx, -30, -16, 64, 40, 6); ctx.fill();
    ctx.fillStyle = '#7a4a26'; roundRect(ctx, -32, -20, 64, 40, 6); ctx.fill();
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#f7f3e8' : `hsl(${s.hue},75%,52%)`;
      ctx.fillRect(-34 + i * 11.4, -27, 11.4, 17);
    }
    ctx.fillStyle = '#ffd23e';
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(-20 + i * 13, 6, 4.6, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  // Grandstand along the start straight.
  const { crowd } = state.scenery;
  ctx.fillStyle = '#4a2c5a'; roundRect(ctx, 660, 1492, 1080, 86, 10); ctx.fill();
  ctx.fillStyle = '#e63b2e'; roundRect(ctx, 660, 1492, 1080, 20, 10); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('★ LANTERN FESTIVAL GRANDSTAND ★', 1200, 1507);
  for (const c of crowd) {
    ctx.fillStyle = `hsl(${c.hue},70%,62%)`;
    ctx.beginPath(); ctx.arc(c.x, c.y + Math.sin(state.time * 3 + c.x) * 1.6, 5.2, 0, TAU); ctx.fill();
  }
}

function strokePath(ctx, pts, close = true) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  if (close) ctx.closePath();
}

function drawShortcut(ctx, state) {
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  strokePath(ctx, state.shortcutPts, false);
  ctx.lineWidth = 96; ctx.strokeStyle = '#8a6a42'; ctx.stroke();
  ctx.lineWidth = 78; ctx.strokeStyle = '#a9835a'; ctx.stroke();
  ctx.setLineDash([16, 22]); ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(90,62,32,0.65)'; ctx.stroke();
  ctx.setLineDash([]);
  const mid = state.shortcutPts[12];
  ctx.translate(mid.x, mid.y); ctx.rotate(-0.5);
  ctx.fillStyle = '#5c3d1e'; roundRect(ctx, -64, -17, 128, 34, 7); ctx.fill();
  ctx.fillStyle = '#ffd98a'; ctx.font = 'bold 19px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('SHORTCUT →', 0, 7);
  ctx.restore();
}

function drawTrack(ctx, state) {
  const { track } = state;
  const centre = track.samples.map(s => [s.x, s.y]);
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  strokePath(ctx, centre);
  ctx.lineWidth = TRACK_WIDTH + 34; ctx.strokeStyle = '#8c2f26'; ctx.stroke();       // red apron
  ctx.lineWidth = TRACK_WIDTH + 18; ctx.strokeStyle = '#f7f3e8'; ctx.stroke();       // white edge
  ctx.lineWidth = TRACK_WIDTH; ctx.strokeStyle = '#39415e'; ctx.stroke();            // asphalt
  ctx.lineWidth = TRACK_WIDTH - 26; ctx.strokeStyle = '#424c6e'; ctx.stroke();
  // Red/white kerb dashes hugging both edges.
  for (const side of [-1, 1]) {
    for (let i = 0; i < track.n; i += 6) {
      const s = track.samples[i];
      ctx.fillStyle = (i / 6) % 2 ? '#e63b2e' : '#f7f3e8';
      ctx.save();
      ctx.translate(s.x + s.nx * side * (TRACK_WIDTH / 2 + 4), s.y + s.ny * side * (TRACK_WIDTH / 2 + 4));
      ctx.rotate(Math.atan2(s.ty, s.tx));
      ctx.fillRect(-17, -6, 34, 12);
      ctx.restore();
    }
  }
  // Golden centre dashes = the racing line to learn.
  ctx.setLineDash([30, 34]); ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,210,62,0.75)';
  strokePath(ctx, centre); ctx.stroke(); ctx.setLineDash([]);
  drawStartLine(ctx, state);
  ctx.restore();
}

function drawStartLine(ctx, state) {
  const { track } = state;
  const s = track.samples[START_INDEX];
  ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(Math.atan2(s.ty, s.tx));
  const cell = TRACK_WIDTH / 8;
  for (let r = 0; r < 3; r++) for (let c = 0; c < 8; c++) {
    ctx.fillStyle = (r + c) % 2 ? '#14141c' : '#ffffff';
    ctx.fillRect(-cell * 1.5 + r * cell, -TRACK_WIDTH / 2 + c * cell, cell, cell);
  }
  // Grid slots behind the line.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 4;
  for (let row = 0; row < 4; row++) for (const lat of [-42, 42]) {
    const back = -58 - row * 92;
    ctx.strokeRect(back - 30, lat - 26, 60, 52);
  }
  ctx.restore();
  // Gantry with the festival banner and hanging lanterns.
  const a = pointAt(track, START_INDEX, -TRACK_WIDTH / 2 - 34);
  const b = pointAt(track, START_INDEX, TRACK_WIDTH / 2 + 34);
  ctx.save();
  ctx.strokeStyle = '#5c3d1e'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.fillStyle = '#8c2f26';
  for (const p of [a, b]) { ctx.beginPath(); ctx.arc(p.x, p.y, 15, 0, TAU); ctx.fill(); }
  ctx.translate(s.x, s.y); ctx.rotate(Math.atan2(s.ty, s.tx) + Math.PI / 2);
  ctx.fillStyle = '#c1271b'; roundRect(ctx, -168, -25, 336, 44, 11); ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = '#ffd23e'; roundRect(ctx, -168, -25, 336, 44, 11); ctx.stroke();
  ctx.fillStyle = '#ffe9a8'; ctx.font = '900 27px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('LANTERN DRIFT GP', 0, 3);
  for (let i = -4; i <= 4; i++) drawLantern(ctx, i * 40, 30 + Math.sin(state.time * 2 + i) * 3, 11, i % 2 ? 38 : 8);
  ctx.restore();
}

function drawLantern(ctx, x, y, r, hue) {
  const glow = ctx.createRadialGradient(x, y, 1, x, y, r * 3.1);
  glow.addColorStop(0, `hsla(${hue},100%,68%,0.55)`); glow.addColorStop(1, 'hsla(38,100%,60%,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, r * 3.1, 0, TAU); ctx.fill();
  ctx.fillStyle = `hsl(${hue},92%,56%)`;
  ctx.beginPath(); ctx.ellipse(x, y, r * 0.82, r, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = `hsla(${hue},90%,34%,0.8)`; ctx.lineWidth = 1.6;
  for (const o of [-0.45, 0, 0.45]) {
    ctx.beginPath(); ctx.ellipse(x, y, r * 0.82 * Math.abs(o) + 1.5, r, 0, 0, TAU); ctx.stroke();
  }
  ctx.fillStyle = '#ffd23e'; ctx.fillRect(x - 3, y + r, 6, 7);
}

function drawLanternGlow(ctx, state) {
  for (const l of state.scenery.lanterns) {
    const bob = Math.sin(state.time * 1.8 + l.ph) * 2.5;
    drawLantern(ctx, l.x, l.y + bob, l.r, l.hue);
  }
}

function drawPadsAndBoxes(ctx, state) {
  for (const pad of state.pads) {
    ctx.save(); ctx.translate(pad.x, pad.y); ctx.rotate(pad.angle);
    ctx.fillStyle = 'rgba(20,60,90,0.85)'; roundRect(ctx, -34, -30, 68, 60, 10); ctx.fill();
    ctx.fillStyle = '#39d0ff';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-22 + i * 20, -20); ctx.lineTo(-6 + i * 20, 0); ctx.lineTo(-22 + i * 20, 20);
      ctx.lineTo(-14 + i * 20, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  for (const box of state.boxes) {
    if (box.ready > state.raceTime) continue;
    const bob = Math.sin(state.time * 3 + box.ph) * 5;
    ctx.save(); ctx.translate(box.x, box.y + bob); ctx.rotate(Math.sin(state.time * 2 + box.ph) * 0.16);
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 52);
    glow.addColorStop(0, 'rgba(255,210,62,0.6)'); glow.addColorStop(1, 'rgba(255,210,62,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 52, 0, TAU); ctx.fill();
    ctx.fillStyle = '#c1271b'; roundRect(ctx, -21, -21, 42, 42, 8); ctx.fill();
    ctx.lineWidth = 3.5; ctx.strokeStyle = '#ffd23e'; roundRect(ctx, -21, -21, 42, 42, 8); ctx.stroke();
    ctx.fillStyle = '#ffd23e'; ctx.fillRect(-4, -21, 8, 42); ctx.fillRect(-21, -4, 42, 8);
    ctx.fillStyle = '#fff7dd'; ctx.font = '900 25px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('?', 0, 9);
    ctx.restore();
  }
}

function drawHazards(ctx, state) {
  for (const h of state.hazards) {
    ctx.save(); ctx.translate(h.x, h.y);
    const pulse = 1 + Math.sin(state.time * 9 + h.ph) * 0.14;
    ctx.scale(pulse, pulse);
    ctx.fillStyle = 'rgba(230,59,46,0.25)'; ctx.beginPath(); ctx.arc(0, 0, 30, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e63b2e'; roundRect(ctx, -9, -17, 18, 34, 6); ctx.fill();
    ctx.fillStyle = '#ffd23e'; ctx.fillRect(-9, -5, 18, 9);
    ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(0, -17); ctx.quadraticCurveTo(9, -28, 3, -34); ctx.stroke();
    ctx.fillStyle = '#fff2b0'; ctx.beginPath(); ctx.arc(3, -35, 4 + Math.sin(state.time * 22) * 1.6, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

function drawMarks(ctx, k) {
  ctx.save(); ctx.fillStyle = 'rgba(16,16,24,0.4)';
  for (const m of k.marks) {
    ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(m.a);
    ctx.globalAlpha = Math.min(0.28, m.life * 0.14);
    ctx.fillRect(-16, -17, 15, 7); ctx.fillRect(-16, 10, 15, 7);
    ctx.restore();
  }
  ctx.restore();
}

export function drawKart(ctx, k, time, isPlayer) {
  ctx.save(); ctx.translate(k.x, k.y);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(4, 9, 34, 21, k.angle, 0, TAU); ctx.fill();
  ctx.rotate(k.angle);
  // Boost flames.
  if (k.boost > 0) {
    const flick = 40 + Math.sin(time * 46 + k.id) * 12;
    for (const oy of [-11, 11]) {
      const g = ctx.createLinearGradient(-24, oy, -24 - flick - 34, oy);
      g.addColorStop(0, '#fff2b0'); g.addColorStop(0.45, '#ff8a2e'); g.addColorStop(1, 'rgba(230,59,46,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(-24, oy - 9); ctx.lineTo(-26 - flick - 40, oy); ctx.lineTo(-24, oy + 9); ctx.closePath(); ctx.fill();
    }
  }
  // Wheels.
  ctx.fillStyle = '#17171f';
  for (const [wx, wy, front] of [[17, -20, 1], [17, 20, 1], [-17, -21, 0], [-17, 21, 0]]) {
    ctx.save(); ctx.translate(wx, wy); if (front) ctx.rotate(k.steerVis);
    roundRect(ctx, -10, -6.5, 20, 13, 5); ctx.fill();
    ctx.fillStyle = '#c9ccd6'; ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, TAU); ctx.fill();
    ctx.fillStyle = '#17171f'; ctx.restore();
  }
  // Body: nose, side pods, seat, rear wing.
  ctx.fillStyle = k.body;
  ctx.beginPath(); ctx.moveTo(34, 0); ctx.quadraticCurveTo(30, -15, 12, -16); ctx.lineTo(-14, -17);
  ctx.quadraticCurveTo(-27, -16, -27, 0); ctx.quadraticCurveTo(-27, 16, -14, 17); ctx.lineTo(12, 16);
  ctx.quadraticCurveTo(30, 15, 34, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.beginPath(); ctx.moveTo(33, 0); ctx.quadraticCurveTo(24, -8, 8, -8); ctx.lineTo(8, 8);
  ctx.quadraticCurveTo(24, 8, 33, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = k.body; roundRect(ctx, -31, -21, 10, 42, 4); ctx.fill();
  ctx.fillStyle = '#23232e'; roundRect(ctx, -18, -12, 24, 24, 7); ctx.fill();
  // Driver: suit, arms to the wheel, helmet (panda ears for the player).
  ctx.fillStyle = k.suit; ctx.beginPath(); ctx.ellipse(-3, 0, 12, 13, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = k.suit; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(13, -8); ctx.moveTo(0, 10); ctx.lineTo(13, 8); ctx.stroke();
  ctx.strokeStyle = '#23232e'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(15, 0, 8, -1.2, 1.2); ctx.stroke();
  if (k.ears) {
    ctx.fillStyle = '#23232e';
    ctx.beginPath(); ctx.arc(-9, -10, 6.5, 0, TAU); ctx.arc(-9, 10, 6.5, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = k.helmet; ctx.beginPath(); ctx.arc(-4, 0, 11.5, 0, TAU); ctx.fill();
  ctx.fillStyle = k.body; ctx.beginPath(); ctx.arc(-4, 0, 11.5, -0.65, 0.65); ctx.fill();
  ctx.fillStyle = 'rgba(20,24,40,0.9)';
  ctx.beginPath(); ctx.ellipse(5, 0, 4.2, 7, 0, 0, TAU); ctx.fill();
  if (k.shield > 0) {
    ctx.strokeStyle = `rgba(55,201,120,${0.65 + Math.sin(time * 6) * 0.3})`; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 42, 0, TAU); ctx.stroke();
    ctx.fillStyle = 'rgba(55,201,120,0.13)'; ctx.beginPath(); ctx.arc(0, 0, 42, 0, TAU); ctx.fill();
  }
  if (k.spin > 0) {
    ctx.fillStyle = '#ffd23e'; ctx.font = '900 22px system-ui'; ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const a = time * 9 + i * 2.1;
      ctx.fillText('★', Math.cos(a) * 26, Math.sin(a) * 26 - 14);
    }
  }
  ctx.restore();
  // Name plate + player marker, always upright.
  ctx.save(); ctx.translate(k.x, k.y - 46);
  if (isPlayer) {
    ctx.fillStyle = '#ffd23e';
    const bob = Math.sin(time * 5) * 3;
    ctx.beginPath(); ctx.moveTo(-10, -16 + bob); ctx.lineTo(10, -16 + bob); ctx.lineTo(0, -3 + bob); ctx.closePath(); ctx.fill();
  }
  ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center';
  const w = ctx.measureText(k.name).width + 16;
  ctx.fillStyle = isPlayer ? 'rgba(193,39,27,0.92)' : 'rgba(18,18,32,0.72)';
  roundRect(ctx, -w / 2, -2, w, 21, 10); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillText(k.name, 0, 13);
  ctx.restore();
}

function drawRockets(ctx, state) {
  for (const r of state.rockets) {
    ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.angle);
    ctx.fillStyle = '#f278b8';
    ctx.beginPath(); ctx.moveTo(22, 0); ctx.quadraticCurveTo(8, -9, -14, -8); ctx.lineTo(-14, 8);
    ctx.quadraticCurveTo(8, 9, 22, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(6, 0, 5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e63b2e';
    ctx.beginPath(); ctx.moveTo(-12, -8); ctx.lineTo(-24, -17); ctx.lineTo(-20, -4); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-12, 8); ctx.lineTo(-24, 17); ctx.lineTo(-20, 4); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawVignette(ctx) {
  const g = ctx.createRadialGradient(640, 360, 420, 640, 360, 820);
  g.addColorStop(0, 'rgba(10,6,30,0)'); g.addColorStop(1, 'rgba(10,6,30,0.42)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

export function fmtTime(sec) {
  if (!isFinite(sec) || sec < 0) return '--:--.-';
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(16,14,38,0.78)'; roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,210,62,0.55)'; roundRect(ctx, x, y, w, h, 14); ctx.stroke();
}

function drawHud(ctx, state) {
  const p = state.player;
  ctx.save(); ctx.textAlign = 'left';
  // Position + lap, top-left.
  panel(ctx, 22, 20, 252, 104);
  ctx.fillStyle = '#ffd23e'; ctx.font = '900 58px system-ui';
  ctx.fillText(`${p.rank}`, 40, 82);
  ctx.fillStyle = '#fff'; ctx.font = '900 24px system-ui';
  ctx.fillText(`/ 8`, 92, 82);
  ctx.font = 'bold 21px system-ui'; ctx.fillStyle = '#ffe9a8';
  ctx.fillText(`LAP ${Math.min(p.lap, LAPS)}/${LAPS}`, 150, 56);
  ctx.fillStyle = '#cfd6ff'; ctx.font = 'bold 19px system-ui';
  ctx.fillText(fmtTime(state.raceTime), 150, 86);
  // Item slot, top-centre.
  panel(ctx, 548, 20, 184, 84);
  ctx.textAlign = 'center';
  if (p.roulette > 0) {
    const names = Object.values(ITEMS);
    const it = names[Math.floor(state.time * 14) % names.length];
    ctx.fillStyle = it.color; ctx.font = '900 30px system-ui'; ctx.fillText('?', 640, 62);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 15px system-ui'; ctx.fillText(it.label, 640, 90);
  } else if (p.item) {
    const it = ITEMS[p.item];
    ctx.fillStyle = it.color; ctx.beginPath(); ctx.arc(640, 50, 21, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '900 22px system-ui'; ctx.fillText('!', 640, 58);
    ctx.font = 'bold 15px system-ui'; ctx.fillText(`${it.label}  [SPACE]`, 640, 92);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.font = 'bold 16px system-ui';
    ctx.fillText('ITEM — gift box ahead', 640, 66);
  }
  // Standings, top-right.
  panel(ctx, 1018, 20, 240, 196);
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffd23e'; ctx.font = '900 17px system-ui';
  ctx.fillText('STANDINGS', 1036, 46);
  state.standings.forEach((k, i) => {
    const y = 72 + i * 18;
    ctx.fillStyle = k.body; ctx.beginPath(); ctx.arc(1046, y - 5, 6.5, 0, TAU); ctx.fill();
    ctx.fillStyle = k.isPlayer ? '#ffd23e' : '#e8ebff';
    ctx.font = `${k.isPlayer ? '900' : 'bold'} 15px system-ui`;
    ctx.fillText(`${i + 1}. ${k.name}`, 1060, y);
  });
  // Speed + drift meter, bottom-right.
  panel(ctx, 1006, 586, 252, 112);
  ctx.textAlign = 'right'; ctx.fillStyle = '#fff'; ctx.font = '900 46px system-ui';
  ctx.fillText(`${Math.round(Math.abs(p.speed || 0) * 0.26)}`, 1180, 642);
  ctx.font = 'bold 17px system-ui'; ctx.fillStyle = '#cfd6ff'; ctx.fillText('km/h', 1240, 642);
  ctx.textAlign = 'left'; ctx.font = 'bold 14px system-ui'; ctx.fillStyle = '#ffe9a8';
  ctx.fillText(p.drift > 0 ? 'DRIFT CHARGE — release for turbo!' : 'DRIFT  [SHIFT + steer]', 1024, 668);
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; roundRect(ctx, 1024, 676, 216, 12, 6); ctx.fill();
  const charge = Math.min(1, p.drift / 1.5);
  ctx.fillStyle = charge >= 1 ? '#39d0ff' : charge > 0.37 ? '#ff8a2e' : '#ffd23e';
  if (charge > 0) { roundRect(ctx, 1024, 676, 216 * charge, 12, 6); ctx.fill(); }
  // Controls reminder, bottom-left.
  panel(ctx, 22, 632, 430, 66);
  ctx.fillStyle = '#e8ebff'; ctx.font = 'bold 16.5px system-ui';
  ctx.fillText('Drive ↑↓←→ / WASD · Drift SHIFT · Item SPACE', 40, 660);
  ctx.fillStyle = '#9fb2ff'; ctx.font = 'bold 14.5px system-ui';
  ctx.fillText('Gift boxes give items · dirt shortcut cuts the hairpin', 40, 684);
  if (p.wrongWay && state.phase === 'racing') {
    ctx.textAlign = 'center'; ctx.fillStyle = '#ff5347'; ctx.font = '900 44px system-ui';
    ctx.fillText('⚠ WRONG WAY ⚠', 640, 190);
  }
  drawMinimap(ctx, state);
  ctx.restore();
}

function drawMinimap(ctx, state) {
  const { track, karts } = state;
  const x = 22, y = 420, w = 196, h = 196;
  panel(ctx, x, y, w, h);
  const sx = v => x + 14 + (v / 2450) * (w - 28);
  const sy = v => y + 14 + (v / 1650) * (h - 28);
  ctx.save();
  ctx.beginPath();
  track.samples.forEach((s, i) => i ? ctx.lineTo(sx(s.x), sy(s.y)) : ctx.moveTo(sx(s.x), sy(s.y)));
  ctx.closePath();
  ctx.lineWidth = 11; ctx.strokeStyle = '#39415e'; ctx.stroke();
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffd23e'; ctx.stroke();
  const st = track.samples[START_INDEX];
  ctx.fillStyle = '#fff'; ctx.fillRect(sx(st.x) - 5, sy(st.y) - 2, 10, 4);
  for (const k of karts) {
    ctx.fillStyle = k.body;
    ctx.beginPath(); ctx.arc(sx(k.x), sy(k.y), k.isPlayer ? 6.5 : 5, 0, TAU); ctx.fill();
    if (k.isPlayer) { ctx.lineWidth = 2.5; ctx.strokeStyle = '#fff'; ctx.stroke(); }
  }
  ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'left';
  ctx.fillText('FESTIVAL CIRCUIT', x + 14, y + h - 10);
  ctx.restore();
}

function drawBanner(ctx, text) {
  ctx.save(); ctx.textAlign = 'center';
  ctx.font = '900 54px system-ui';
  ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(16,14,38,0.85)';
  ctx.strokeText(text, 640, 238);
  ctx.fillStyle = '#ffd23e'; ctx.fillText(text, 640, 238);
  ctx.restore();
}

function drawCountdown(ctx, state) {
  const n = Math.ceil(state.countdown);
  ctx.save(); ctx.textAlign = 'center';
  ctx.font = '900 150px system-ui';
  ctx.lineWidth = 18; ctx.strokeStyle = 'rgba(16,14,38,0.85)';
  const label = state.countdown > 0 ? `${n}` : 'GO!';
  ctx.strokeText(label, 640, 400);
  ctx.fillStyle = state.countdown > 0 ? '#ff8a2e' : '#37c978';
  ctx.fillText(label, 640, 400);
  ctx.font = 'bold 24px system-ui'; ctx.fillStyle = '#fff';
  ctx.fillText('3 laps · 8 racers · first across the line wins', 640, 452);
  ctx.restore();
}

function drawMenu(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(12,8,34,0.55)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  for (let i = -5; i <= 5; i++) drawLantern(ctx, 640 + i * 105, 92 + Math.abs(i) * 7 + Math.sin(state.time * 2 + i) * 4, 17, i % 2 ? 38 : 8);
  ctx.font = '900 86px system-ui';
  ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(90,10,6,0.9)';
  ctx.strokeText('LANTERN DRIFT', 640, 252);
  ctx.fillStyle = '#ffd23e'; ctx.fillText('LANTERN DRIFT', 640, 252);
  ctx.font = '900 44px system-ui'; ctx.fillStyle = '#ff8a6b';
  ctx.fillText('G R A N D   P R I X', 640, 308);
  ctx.font = 'bold 23px system-ui'; ctx.fillStyle = '#fff';
  ctx.fillText('Eight karts. Three laps under the lanterns. One very rude firecracker.', 640, 362);
  panel(ctx, 355, 402, 570, 168);
  ctx.font = 'bold 21px system-ui'; ctx.fillStyle = '#e8ebff';
  ctx.fillText('Drive  ↑ ↓ ← →  or  WASD', 640, 446);
  ctx.fillText('Drift  SHIFT + steer, release for turbo', 640, 482);
  ctx.fillText('Item  SPACE      Pause  P      Restart  R', 640, 518);
  ctx.fillStyle = '#9fb2ff'; ctx.font = 'bold 17px system-ui';
  ctx.fillText('Gift boxes: chili boost · firecracker · tea shield · sugar rocket', 640, 550);
  const pulse = 0.75 + Math.sin(state.time * 4) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#37c978'; ctx.font = '900 34px system-ui';
  ctx.fillText('PRESS ENTER OR CLICK TO RACE', 640, 648);
  ctx.restore();
}

function drawResults(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(12,8,34,0.62)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  const p = state.player;
  ctx.font = '900 72px system-ui';
  ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(90,10,6,0.9)';
  const title = p.rank === 1 ? '🏆 YOU WIN!' : `FINISHED ${p.rank}${['st', 'nd', 'rd'][p.rank - 1] || 'th'}`;
  ctx.strokeText(title, 640, 168);
  ctx.fillStyle = '#ffd23e'; ctx.fillText(title, 640, 168);
  ctx.font = 'bold 23px system-ui'; ctx.fillStyle = '#fff';
  ctx.fillText(`Your time ${fmtTime(p.finishTime)} · best lap ${fmtTime(state.bestLap)}`, 640, 212);
  panel(ctx, 430, 242, 420, 316);
  state.standings.forEach((k, i) => {
    const y = 286 + i * 36;
    ctx.fillStyle = k.body; ctx.beginPath(); ctx.arc(478, y - 7, 10, 0, TAU); ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = k.isPlayer ? '#ffd23e' : '#e8ebff';
    ctx.font = `${k.isPlayer ? '900' : 'bold'} 22px system-ui`;
    ctx.fillText(`${i + 1}. ${k.name}`, 502, y);
    ctx.textAlign = 'right';
    ctx.fillText(k.finished ? fmtTime(k.finishTime) : 'racing…', 822, y);
    ctx.textAlign = 'center';
  });
  ctx.fillStyle = '#37c978'; ctx.font = '900 28px system-ui';
  ctx.fillText('PRESS R TO RACE AGAIN', 640, 626);
  ctx.restore();
}
