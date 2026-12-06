const N = 360;
const W = 22;
const FWD = 14;
const LAT = 10;
const HALF = 5;
const TAU = 0.12;

export function buildTrack(kind) {
  const pts = [];
  for (let i = 0; i < N; i++) {
    const t = (i / N) * 2 * Math.PI;
    let x, y;
    if (kind === 'oval') {
      x = 320 + 235 * Math.cos(t);
      y = 200 + 125 * Math.sin(t);
    } else {
      x = 320 + 228 * Math.cos(t) + 20 * Math.cos(3 * t);
      y = 200 + 120 * Math.sin(t) + 20 * Math.sin(3 * t);
    }
    pts.push([x, y]);
  }
  return pts;
}

function nearest(pts, x, y) {
  let best = 1e9, bi = 0;
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const l2 = dx * dx + dy * dy;
    let u = ((x - a[0]) * dx + (y - a[1]) * dy) / l2;
    u = u < 0 ? 0 : u > 1 ? 1 : u;
    const px = a[0] + u * dx - x, py = a[1] + u * dy - y;
    const d = px * px + py * py;
    if (d < best) {
      best = d;
      bi = i;
    }
  }
  return { d: Math.sqrt(best), i: bi };
}

const ACTIONS = {
  forward: () => [1, 1],
  left: k => [1 - k, 1],
  right: k => [1, 1 - k],
  sharpL: k => [-0.6 * k, 1],
  sharpR: k => [1, -0.6 * k],
  toward: (k, last) => (last === 'L' ? [-0.6 * k, 1] : [1, -0.6 * k]),
  stop: () => [0, 0]
};

const matches = (sel, on) => sel === 'any' || (sel === 'line') === on;

export function sensorPoints(s) {
  const fx = Math.cos(s.th), fy = Math.sin(s.th);
  const lx = Math.sin(s.th), ly = -Math.cos(s.th);
  const cx = s.x + fx * FWD, cy = s.y + fy * FWD;
  return [[cx + lx * LAT, cy + ly * LAT], [cx, cy], [cx - lx * LAT, cy - ly * LAT]];
}

export function createSim(opts) {
  const pts = buildTrack(opts.kind || 'oval');
  const p0 = pts[0], p1 = pts[1];
  return {
    pts,
    rules: opts.rules,
    base: opts.base || 60,
    k: opts.k == null ? 0.7 : opts.k,
    x: p0[0],
    y: p0[1],
    th: Math.atan2(p1[1] - p0[1], p1[0] - p0[0]),
    t: 0,
    progress: 0,
    lastIdx: 0,
    lost: 0,
    lostActive: false,
    lastSeen: 'R',
    sens: [false, false, false],
    ruleIdx: -1,
    done: false,
    failed: false,
    reason: '',
    vl: 1,
    vr: 1,
    lostPattern: null,
    trail: [[p0[0], p0[1]]],
    sensorPts: [[0, 0], [0, 0], [0, 0]]
  };
}

export function stepSim(s, dt) {
  if (s.done || s.failed) return;
  const sp = sensorPoints(s);
  s.sensorPts = sp;
  for (let j = 0; j < 3; j++) {
    s.sens[j] = nearest(s.pts, sp[j][0], sp[j][1]).d <= HALF;
  }
  if (s.sens[0]) s.lastSeen = 'L';
  else if (s.sens[2]) s.lastSeen = 'R';

  let act = 'forward';
  s.ruleIdx = -1;
  for (let r = 0; r < s.rules.length; r++) {
    const q = s.rules[r];
    if (matches(q.L, s.sens[0]) && matches(q.C, s.sens[1]) && matches(q.R, s.sens[2])) {
      act = q.act;
      s.ruleIdx = r;
      break;
    }
  }
  const w = (ACTIONS[act] || ACTIONS.forward)(s.k, s.lastSeen);
  const a = 1 - Math.exp(-dt / TAU);
  s.vl += (w[0] - s.vl) * a;
  s.vr += (w[1] - s.vr) * a;
  const v = (s.base * (s.vl + s.vr)) / 2;
  const om = (s.base * (s.vr - s.vl)) / W;
  s.th -= om * dt;
  s.x += Math.cos(s.th) * v * dt;
  s.y += Math.sin(s.th) * v * dt;
  s.t += dt;

  const nr = nearest(s.pts, s.x, s.y);
  const delta = ((nr.i - s.lastIdx + N + N / 2) % N) - N / 2;
  s.progress += delta;
  s.lastIdx = nr.i;
  if (nr.d > 16 && !s.lostActive) {
    s.lostActive = true;
    s.lost++;
    s.lostPattern = s.sens.slice();
  }
  if (nr.d < 8) s.lostActive = false;
  if (nr.d > 70) {
    s.failed = true;
    s.reason = 'The robot left the track.';
  }
  if (s.progress >= N - 3) s.done = true;
  if (s.t > 120) {
    s.failed = true;
    s.reason = 'Time ran out before one lap.';
  }
  const tr = s.trail[s.trail.length - 1];
  if ((tr[0] - s.x) ** 2 + (tr[1] - s.y) ** 2 > 36) s.trail.push([s.x, s.y]);
}

export const SIM_N = N;
