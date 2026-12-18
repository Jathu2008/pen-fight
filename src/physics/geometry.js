import { view } from '../runtime.js';
import { bodyOffset, lengthOf, sizeOf } from './body.js';

// Collision geometry is expressed in desk units.
function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function closestPointsBetweenSegments(ax, ay, bx, by, cx, cy, dx, dy) {
  const ux = bx - ax,
    uy = by - ay;
  const vx = dx - cx,
    vy = dy - cy;
  const wx = ax - cx,
    wy = ay - cy;
  const a = ux * ux + uy * uy;
  const b = ux * vx + uy * vy;
  const c = vx * vx + vy * vy;
  const d = ux * wx + uy * wy;
  const e = vx * wx + vy * wy;
  const D = a * c - b * b;

  let sc,
    sN,
    sD = D;
  let tc,
    tN,
    tD = D;

  if (D < 1e-6) {
    sN = 0;
    sD = 1;
    tN = e;
    tD = c;
  } else {
    sN = b * e - c * d;
    tN = a * e - b * d;
    if (sN < 0) {
      sN = 0;
      tN = e;
      tD = c;
    } else if (sN > sD) {
      sN = sD;
      tN = e + b;
      tD = c;
    }
  }

  if (tN < 0) {
    tN = 0;
    if (-d < 0) sN = 0;
    else if (-d > a) sN = sD;
    else {
      sN = -d;
      sD = a;
    }
  } else if (tN > tD) {
    tN = tD;
    if (-d + b < 0) sN = 0;
    else if (-d + b > a) sN = sD;
    else {
      sN = -d + b;
      sD = a;
    }
  }

  sc = Math.abs(sN) < 1e-6 ? 0 : sN / sD;
  tc = Math.abs(tN) < 1e-6 ? 0 : tN / tD;

  const p1x = ax + sc * ux,
    p1y = ay + sc * uy;
  const p2x = cx + tc * vx,
    p2y = cy + tc * vy;
  const dxp = p2x - p1x,
    dyp = p2y - p1y;
  return { p1x, p1y, p2x, p2y, distSq: dxp * dxp + dyp * dyp };
}

function closestPointOnSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax,
    aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 1e-6) return { x: ax, y: ay };
  const t = clamp(((px - ax) * abx + (py - ay) * aby) / lenSq, 0, 1);
  return { x: ax + t * abx, y: ay + t * aby };
}
function getPenEndpoints(p) {
  const r = (p.spec.width * sizeOf(p)) / 2,
    h = lengthOf(p) / 2 - r;
  const c = Math.cos(p.angle),
    s = Math.sin(p.angle),
    dx = h * c,
    dy = h * s,
    o = bodyOffset(p);
  const x = p.x + o * c,
    y = p.y + o * s;
  return { ax: x - dx, ay: y - dy, bx: x + dx, by: y + dy, r, dx, dy, x, y };
}
function nearest(point, s) {
  return closestPointOnSegment(point.x, point.y, s.ax, s.ay, s.bx, s.by);
}
function segments(a, b) {
  return closestPointsBetweenSegments(a.ax, a.ay, a.bx, a.by, b.ax, b.ay, b.bx, b.by);
}
function inside(p) {
  const s = getPenEndpoints(p),
    w = Math.abs(s.dx) + s.r,
    h = Math.abs(s.dy) + s.r;
  return s.x >= w && s.y >= h && s.x <= view.DESK_W - w && s.y <= view.DESK_H - h;
}
// Minimum separating axis for intersecting centerlines or a rounded box.
// Face axes plus corner/endpoint axes cover the rounded corners.
function separation(a, b, box, margin = 0) {
  const u = getPenEndpoints(a),
    v = box ? null : getPenEndpoints(b);
  const hw = box ? b.w / 2 - 8 : 0,
    hh = box ? b.h / 2 - 8 : 0;
  const axes = [[-u.dy, u.dx]];
  if (box) {
    axes.push([1, 0], [0, 1]);
    for (const dx of [-hw, hw])
      for (const dy of [-hh, hh]) {
        const corner = { x: b.x + dx, y: b.y + dy },
          cp = nearest(corner, u);
        axes.push([corner.x - cp.x, corner.y - cp.y]);
      }
  } else axes.push([-v.dy, v.dx], [u.dx, u.dy], [v.dx, v.dy]);
  let best = null;
  for (let [x, y] of axes) {
    const d = Math.hypot(x, y);
    if (d < 1e-8) continue;
    x /= d;
    y /= d;
    const s = ((v || b).x - u.x) * x + ((v || b).y - u.y) * y;
    const depth =
      Math.abs(u.dx * x + u.dy * y) +
      u.r +
      margin +
      (box ? hw * Math.abs(x) + hh * Math.abs(y) + 8 : Math.abs(v.dx * x + v.dy * y) + v.r) -
      Math.abs(s);
    if (depth <= 0) return null;
    if (best && depth >= best.depth - 1e-8) continue;
    const sign = Math.sign(s) || Math.sign((a.vx - (b.vx || 0)) * x + (a.vy - (b.vy || 0)) * y) || 1;
    best = { nx: x * sign, ny: y * sign, depth };
  }
  if (!best) return null;
  const { nx, ny } = best;
  const dot = u.dx * nx + u.dy * ny;
  let t =
    u.dx ** 2 + u.dy ** 2 < 1e-9
      ? 0
      : Math.abs(dot) < 1e-5
        ? clamp((((v || b).x - u.x) * u.dx + ((v || b).y - u.y) * u.dy) / (u.dx ** 2 + u.dy ** 2), -1, 1)
        : Math.sign(dot);
  return { ...best, x: u.x + t * u.dx + nx * u.r, y: u.y + t * u.dy + ny * u.r };
}
function contact(a, b, margin = 0) {
  if (Math.abs(a.x - b.x) > 152 + margin || Math.abs(a.y - b.y) > 152 + margin) return null;
  const u = getPenEndpoints(a),
    v = getPenEndpoints(b),
    r = u.r + v.r + margin;
  const q = segments(u, v);
  if (q.distSq >= r * r) return null;
  const d = Math.sqrt(q.distSq);
  if (d < 1e-6) {
    // In the ambiguous case order the geometry, independently of roster order.
    const orientation = (q) => Math.atan2(Math.sin(2 * q.angle), Math.cos(2 * q.angle));
    const order =
      a.x - b.x ||
      a.y - b.y ||
      orientation(a) - orientation(b) ||
      lengthOf(a) - lengthOf(b) ||
      a.vx - b.vx ||
      a.vy - b.vy ||
      a.player - b.player;
    if (order < 0) return separation(a, b, false, margin);
    const flip = separation(b, a, false, margin);
    return flip && { ...flip, nx: -flip.nx, ny: -flip.ny };
  }
  // Midpoint between the two barrel surfaces, not their centerlines.
  const offset = (u.r - v.r) / (2 * d);
  let x = (q.p1x + q.p2x) / 2 + (q.p2x - q.p1x) * offset;
  let y = (q.p1y + q.p2y) / 2 + (q.p2y - q.p1y) * offset;
  // A parallel contact acts at the middle of the shared interval.
  if (Math.abs(Math.sin(a.angle - b.angle)) < 0.003) {
    const ax = Math.cos(a.angle),
      ay = Math.sin(a.angle);
    const m = (v.x - u.x) * ax + (v.y - u.y) * ay;
    const ha = Math.hypot(u.dx, u.dy),
      hb = Math.hypot(v.dx, v.dy);
    const lo = Math.max(-ha, m - hb),
      hi = Math.min(ha, m + hb);
    if (hi > lo) {
      const shift = (lo + hi) / 2 - (x - u.x) * ax - (y - u.y) * ay;
      x += shift * ax;
      y += shift * ay;
    }
  }
  return { nx: (q.p2x - q.p1x) / d, ny: (q.p2y - q.p1y) / d, depth: r - d, x, y };
}

export { clamp, contact, getPenEndpoints, inside, nearest };
