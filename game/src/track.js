// Sunset Coast circuit: control points of a closed coastal loop (world units).
// The loop runs clockwise: a long beach straight, a hairpin, S-curves through
// the palms, then a fast downhill sweep back to the start/finish straight.
const TRACK_CONTROL = [
  [300, 1180], [760, 1240], [1240, 1220], [1680, 1150], [2050, 1010],
  [2220, 780], [2140, 520], [1900, 340], [1560, 300], [1290, 430],
  [1150, 640], [900, 560], [640, 380], [380, 420], [210, 640],
  [180, 920],
];
const TRACK_HALF_WIDTH = 58;
const TRACK_LAPS = 3;

// Catmull-Rom sampling of the closed loop into dense centreline points.
function sampleTrack(points, perSeg) {
  const out = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n], p1 = points[i];
    const p2 = points[(i + 1) % n], p3 = points[(i + 2) % n];
    for (let j = 0; j < perSeg; j++) {
      const t = j / perSeg, t2 = t * t, t3 = t2 * t;
      out.push({
        x: 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        y: 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      });
    }
  }
  return out;
}

function buildTrack() {
  const sampled = sampleTrack(TRACK_CONTROL, 24);
  // Rotate the loop so sample 0 sits mid-way along the bottom straight,
  // where the road runs dead east: the start/finish line, the grid and the
  // lap wrap all read off index 0, so the start heading is flat instead of
  // the 27-degree dive the raw spline has at the first control point.
  const START_SAMPLE = 28;
  const pts = [...sampled.slice(START_SAMPLE), ...sampled.slice(0, START_SAMPLE)];
  // Cumulative distance along the centreline, and a heading per sample.
  let total = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const dx = b.x - a.x, dy = b.y - a.y;
    const seg = Math.hypot(dx, dy);
    a.dist = total;
    a.heading = Math.atan2(dy, dx);
    a.segLen = seg;
    total += seg;
  }
  // Curvature ahead: how sharply the road bends in the next stretch.
  for (let i = 0; i < pts.length; i++) {
    let bend = 0;
    for (let k = 1; k <= 8; k++) {
      const h0 = pts[i].heading, h1 = pts[(i + k) % pts.length].heading;
      let d = h1 - h0;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      bend += Math.abs(d);
    }
    pts[i].bend = bend;
  }
  return { points: pts, length: total, halfWidth: TRACK_HALF_WIDTH, laps: TRACK_LAPS };
}

// Nearest centreline sample to (x, y); search starts near a hint index so it
// stays cheap and never jumps to the far side of the loop.
function nearestOnTrack(track, x, y, hint) {
  const pts = track.points, n = pts.length;
  let best = hint, bestD = Infinity;
  for (let k = -40; k <= 40; k++) {
    const i = (((hint + k) % n) + n) % n;
    const dx = pts[i].x - x, dy = pts[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  // If the hint was stale (teleport / reset), fall back to a full scan.
  if (bestD > 120 * 120) {
    for (let i = 0; i < n; i++) {
      const dx = pts[i].x - x, dy = pts[i].y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  return { index: best, dist: Math.sqrt(bestD), offTrack: Math.sqrt(bestD) > track.halfWidth };
}

// Signed lateral offset from the centreline at sample i (+ = left of travel).
function lateralOffset(track, i, x, y) {
  const p = track.points[i];
  const dx = x - p.x, dy = y - p.y;
  const nx = -Math.sin(p.heading), ny = Math.cos(p.heading);
  return dx * nx + dy * ny;
}

// Checkpoint gates: 12 evenly spaced gates; a lap counts only after the car
// passes every gate in order and then crosses the start line.
const GATE_COUNT = 12;
function gateIndexAt(track, sampleIndex) {
  return Math.floor(sampleIndex / track.points.length * GATE_COUNT);
}

// World bounds, for the overview camera and the minimap.
function trackBounds(track) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of track.points) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
}
