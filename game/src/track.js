// The Lantern Festival circuit: a closed spline through a night market,
// around a lake, past food stalls and under strings of glowing lanterns.
// Everything here is geometry and scenery data; rendering lives in render.js.

export const TRACK_WIDTH = 168;
export const LAPS = 3;

// Control points, counter-clockwise from the start/finish straight (bottom).
const CONTROL = [
  [520, 1380], [1050, 1420], [1580, 1400], [1980, 1280], [2180, 1020],
  [2050, 760], [1720, 700], [1500, 470], [1620, 240], [1280, 130],
  [880, 190], [700, 430], [420, 470], [240, 720], [330, 1010], [300, 1280],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Sample the spline into evenly indexed centreline points with headings.
export function buildTrack() {
  const pts = [];
  const per = 40;
  for (let i = 0; i < CONTROL.length; i++) {
    const p0 = CONTROL[(i - 1 + CONTROL.length) % CONTROL.length];
    const p1 = CONTROL[i], p2 = CONTROL[(i + 1) % CONTROL.length];
    const p3 = CONTROL[(i + 2) % CONTROL.length];
    for (let j = 0; j < per; j++) pts.push(catmull(p0, p1, p2, p3, j / per));
  }
  const n = pts.length;
  const samples = pts.map(([x, y], i) => {
    const [nx, ny] = pts[(i + 1) % n], [px, py] = pts[(i - 1 + n) % n];
    const dx = nx - px, dy = ny - py, len = Math.hypot(dx, dy) || 1;
    return { x, y, tx: dx / len, ty: dy / len, nx: -dy / len, ny: dx / len };
  });
  // Cumulative length for progress-in-metres displays.
  let total = 0;
  for (let i = 0; i < n; i++) {
    const a = samples[i], b = samples[(i + 1) % n];
    a.seg = Math.hypot(b.x - a.x, b.y - a.y); a.dist = total; total += a.seg;
  }
  return { samples, n, length: total };
}

export const START_INDEX = 60; // on the bottom straight, gantry overhead

// A dirt shortcut cutting the top hairpin: slower surface, shorter line.
export const SHORTCUT = { from: 318, to: 392, width: 92 };
export function shortcutPoints(track) {
  const a = track.samples[SHORTCUT.from], b = track.samples[SHORTCUT.to];
  const mx = (a.x + b.x) / 2 + 60, my = (a.y + b.y) / 2 + 130;
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24, u = 1 - t;
    pts.push([u * u * a.x + 2 * u * t * mx + t * t * b.x,
              u * u * a.y + 2 * u * t * my + t * t * b.y]);
  }
  return pts;
}
export function distToShortcut(pts, x, y) {
  let best = 1e9;
  for (const [px, py] of pts) best = Math.min(best, Math.hypot(px - x, py - y));
  return best;
}

// Nearest centreline sample near a kart's last known index (window search,
// wide forward so the shortcut rejoins cleanly, narrow back against cuts).
export function nearestIndex(track, x, y, last) {
  let best = last, bestD = 1e18;
  for (let o = -45; o <= 150; o++) {
    const i = ((last + o) % track.n + track.n) % track.n;
    const s = track.samples[i];
    const d = (s.x - x) ** 2 + (s.y - y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

export function pointAt(track, index, lateral = 0) {
  const s = track.samples[((Math.floor(index) % track.n) + track.n) % track.n];
  return { x: s.x + s.nx * lateral, y: s.y + s.ny * lateral, tx: s.tx, ty: s.ty, nx: s.nx, ny: s.ny };
}

// Deterministic scenery: lanterns, stalls, trees, lake sparkles, crowd dots.
export function buildScenery(track) {
  let seed = 20261223;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const lanterns = [], stalls = [], trees = [], sparkles = [], crowd = [], houses = [];
  for (let i = 0; i < track.n; i += 7) {
    const s = track.samples[i];
    for (const side of [-1, 1]) {
      if (rnd() < 0.82) lanterns.push({
        x: s.x + s.nx * side * (TRACK_WIDTH / 2 + 26), y: s.y + s.ny * side * (TRACK_WIDTH / 2 + 26),
        hue: [8, 38, 48, 350][Math.floor(rnd() * 4)], r: 9 + rnd() * 6, ph: rnd() * 6.28,
      });
    }
  }
  for (let k = 0; k < 260; k++) {
    const x = 60 + rnd() * 2320, y = 60 + rnd() * 1480;
    let dMin = 1e9;
    for (let i = 0; i < track.n; i += 4) {
      const s = track.samples[i];
      dMin = Math.min(dMin, Math.hypot(s.x - x, s.y - y));
    }
    if (dMin < TRACK_WIDTH / 2 + 55) continue;
    const kind = rnd();
    if (kind < 0.30) stalls.push({ x, y, hue: [350, 200, 150, 280, 25][Math.floor(rnd() * 5)], rot: rnd() * 6.28 });
    else if (kind < 0.72) trees.push({ x, y, r: 20 + rnd() * 26, hue: 130 + rnd() * 50 });
    else houses.push({ x, y, w: 52 + rnd() * 46, h: 40 + rnd() * 30, hue: [18, 210, 265, 330][Math.floor(rnd() * 4)] });
  }
  for (let k = 0; k < 130; k++) sparkles.push({ x: 820 + rnd() * 760, y: 560 + rnd() * 520, ph: rnd() * 6.28 });
  for (let k = 0; k < 220; k++) crowd.push({ x: 700 + rnd() * 980, y: 1505 + rnd() * 58, hue: rnd() * 360 });
  return { lanterns, stalls, trees, sparkles, crowd, houses };
}

export const LAKE = { x: 1200, y: 820, rx: 430, ry: 300 };
