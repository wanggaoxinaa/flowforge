/* 几何计算：锚点、正交路由、路径、包围盒 */

export const SIDES = ['n', 'e', 's', 'w'];

export const DIRS = {
  n: { x: 0, y: -1 },
  e: { x: 1, y: 0 },
  s: { x: 0, y: 1 },
  w: { x: -1, y: 0 },
};

export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

export const round2 = (v) => Math.round(v * 100) / 100;

export function addPoint(p, d, k = 1) {
  return { x: p.x + d.x * k, y: p.y + d.y * k };
}

export function anchorPoint(node, side) {
  const { x, y, w, h } = node;
  switch (side) {
    case 'n': return { x: x + w / 2, y };
    case 's': return { x: x + w / 2, y: y + h };
    case 'e': return { x: x + w, y: y + h / 2 };
    case 'w':
    default:
      return { x, y: y + h / 2 };
  }
}

export function nearestSide(node, point) {
  const sides = SIDES.map((side) => {
    const p = anchorPoint(node, side);
    const dx = point.x - p.x;
    const dy = point.y - p.y;
    return { side, d: dx * dx + dy * dy };
  });
  sides.sort((a, b) => a.d - b.d);
  return sides[0].side;
}

export function oppositeSide(side) {
  return { n: 's', s: 'n', e: 'w', w: 'e' }[side] || 'w';
}

export function autoSides(a, b) {
  const ac = { x: a.x + a.w / 2, y: a.y + a.h / 2 };
  const bc = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  const dx = bc.x - ac.x;
  const dy = bc.y - ac.y;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0 ? { source: 'e', target: 'w' } : { source: 'w', target: 'e' };
  }
  return dy >= 0 ? { source: 's', target: 'n' } : { source: 'n', target: 's' };
}

/** 计算一条边的完整几何信息 */
export function buildEdgeGeometry(edge, nodeMap) {
  const sourceNode = nodeMap.get(edge.source.nodeId);
  const targetNode = nodeMap.get(edge.target.nodeId);
  if (!sourceNode || !targetNode) return null;

  let sSide = edge.source.anchor;
  let tSide = edge.target.anchor;

  if (!sSide && !tSide) {
    const auto = autoSides(sourceNode, targetNode);
    sSide = auto.source;
    tSide = auto.target;
  } else if (!sSide) {
    sSide = nearestSide(sourceNode, anchorPoint(targetNode, tSide));
  } else if (!tSide) {
    tSide = nearestSide(targetNode, anchorPoint(sourceNode, sSide));
  }

  const p = anchorPoint(sourceNode, sSide);
  const q = anchorPoint(targetNode, tSide);
  const d1 = DIRS[sSide];
  const d2 = DIRS[tSide];
  const routing = edge.routing || 'orthogonal';
  const waypoints = Array.isArray(edge.waypoints) ? edge.waypoints : [];

  let points;
  if (routing === 'straight') {
    points = [p, ...waypoints, q];
  } else if (routing === 'curved') {
    points = [p, ...waypoints, q];
  } else if (waypoints.length) {
    points = routeManual(p, q, d1, d2, waypoints);
  } else {
    points = routeOrthogonal(p, d1, q, d2);
  }

  points = simplifyPoints(points);
  const path = pointsToPath(points, routing, d1, d2);
  const label = labelPoint(points);

  return { sourceNode, targetNode, sSide, tSide, d1, d2, points, path, label, routing };
}

/** 自动正交路由：从两端锚点向外延伸，再以 1~2 个拐点连接 */
export function routeOrthogonal(p, d1, q, d2, margin = 20) {
  const s = addPoint(p, d1, margin);
  const e = addPoint(q, d2, margin);
  const pts = [p, s];
  const h1 = d1.x !== 0;
  const h2 = d2.x !== 0;

  if (h1 && h2) {
    // 两个水平朝向：在中间竖直转折
    const midX = (s.x + e.x) / 2;
    if (Math.abs(s.y - e.y) < 0.5) {
      pts.push(e);
    } else {
      pts.push({ x: midX, y: s.y }, { x: midX, y: e.y });
    }
  } else if (!h1 && !h2) {
    const midY = (s.y + e.y) / 2;
    if (Math.abs(s.x - e.x) < 0.5) {
      pts.push(e);
    } else {
      pts.push({ x: s.x, y: midY }, { x: e.x, y: midY });
    }
  } else if (h1 && !h2) {
    pts.push({ x: e.x, y: s.y });
  } else {
    pts.push({ x: s.x, y: e.y });
  }

  pts.push(e, q);
  return simplifyPoints(pts);
}

/** 带手动折点时的正交路由 */
export function routeManual(p, q, d1, d2, waypoints) {
  const pts = [p, addPoint(p, d1, 20)];
  const targets = [...waypoints, addPoint(q, d2, 20)];
  let prev = pts[1];

  for (const t of targets) {
    const dx = t.x - prev.x;
    const dy = t.y - prev.y;
    if (Math.abs(dx) > 0.5 && Math.abs(dy) > 0.5) {
      if (Math.abs(dx) >= Math.abs(dy)) {
        pts.push({ x: t.x, y: prev.y });
      } else {
        pts.push({ x: prev.x, y: t.y });
      }
    }
    pts.push({ x: t.x, y: t.y });
    prev = t;
  }

  pts.push(q);
  return simplifyPoints(pts);
}

export function simplifyPoints(points) {
  const out = [];
  for (const p of points) {
    if (!p || !isFinite(p.x) || !isFinite(p.y)) continue;
    const last = out[out.length - 1];
    if (!last || Math.abs(last.x - p.x) > 0.01 || Math.abs(last.y - p.y) > 0.01) {
      out.push({ x: round2(p.x), y: round2(p.y) });
    }
  }
  // 去掉共线的中间点
  if (out.length > 2) {
    for (let i = out.length - 2; i >= 1; i--) {
      const a = out[i - 1];
      const b = out[i];
      const c = out[i + 1];
      const collinear =
        (Math.abs(a.x - b.x) < 0.01 && Math.abs(b.x - c.x) < 0.01) ||
        (Math.abs(a.y - b.y) < 0.01 && Math.abs(b.y - c.y) < 0.01);
      if (collinear) out.splice(i, 1);
    }
  }
  return out;
}

export function pointsToPath(points, routing = 'orthogonal', d1, d2) {
  if (!points.length) return '';
  if (points.length < 2) return `M ${points[0].x} ${points[0].y}`;

  if (routing === 'curved') {
    if (points.length === 2) {
      const p = points[0];
      const q = points[1];
      const dist = Math.hypot(q.x - p.x, q.y - p.y);
      const k = Math.max(24, Math.min(170, dist * 0.42));
      const c1 = addPoint(p, d1 || { x: 1, y: 0 }, k);
      const c2 = addPoint(q, d2 || { x: -1, y: 0 }, k);
      return `M ${p.x} ${p.y} C ${c1.x} ${c1.y} ${c2.x} ${c2.y} ${q.x} ${q.y}`;
    }
    // 途经点平滑曲线
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length - 1; i++) {
      const cur = points[i];
      const next = points[i + 1];
      const mid = { x: (cur.x + next.x) / 2, y: (cur.y + next.y) / 2 };
      d += ` Q ${cur.x} ${cur.y} ${mid.x} ${mid.y}`;
    }
    const last = points[points.length - 1];
    d += ` L ${last.x} ${last.y}`;
    return d;
  }

  return 'M ' + points.map((p) => `${p.x} ${p.y}`).join(' L ');
}

export function polylineLength(points) {
  let len = 0;
  for (let i = 1; i < points.length; i++) {
    len += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  return len;
}

export function pointAtLength(points, ratio = 0.5) {
  if (!points || points.length === 0) return null;
  if (points.length === 1) return { ...points[0], angle: 0 };
  const total = polylineLength(points);
  const target = clamp(ratio, 0, 1) * total;
  let acc = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    if (acc + seg >= target || i === points.length - 1) {
      const t = seg === 0 ? 0 : (target - acc) / seg;
      return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI,
      };
    }
    acc += seg;
  }
  return { ...points[points.length - 1], angle: 0 };
}

export function labelPoint(points) {
  const total = polylineLength(points);
  if (total < 28) {
    return pointAtLength(points, 0.5);
  }
  // 选择最长一段的中点，视觉上更稳定
  let best = null;
  let bestLen = -1;
  let acc = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len > bestLen) {
      bestLen = len;
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, angle: 0 };
      best = { ...mid, offset: acc };
    }
    acc += len;
  }
  return best || pointAtLength(points, 0.5);
}

export function boundsOfNodes(nodes) {
  if (!nodes || !nodes.length) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const n of nodes) {
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x + n.w);
    maxY = Math.max(maxY, n.y + n.h);
  }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

export function unionBounds(a, b) {
  if (!a) return b ? { ...b } : null;
  if (!b) return { ...a };
  const minX = Math.min(a.x, b.x);
  const minY = Math.min(a.y, b.y);
  const maxX = Math.max(a.x + a.w, b.x + b.w);
  const maxY = Math.max(a.y + a.h, b.y + b.h);
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

export function padBounds(b, p) {
  if (!b) return null;
  return { x: b.x - p, y: b.y - p, w: b.w + p * 2, h: b.h + p * 2 };
}

export function pageContentBounds(page) {
  const nb = boundsOfNodes(page.nodes);
  if (!nb) return null;
  let bound = nb;
  for (const e of page.edges) {
    const pts = e.waypoints || [];
    for (const p of pts) {
      bound = unionBounds(bound, { x: p.x - 1, y: p.y - 1, w: 2, h: 2 });
    }
  }
  return bound;
}

export function rectsIntersect(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

export function pointInRect(p, r) {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

export function snapToGrid(value, grid) {
  if (!grid || grid <= 0) return value;
  return Math.round(value / grid) * grid;
}

export function distanceToSegment(p, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = clamp(t, 0, 1);
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

export function pathDistance(points, p) {
  let min = Infinity;
  for (let i = 1; i < points.length; i++) {
    const d = distanceToSegment(p, points[i - 1], points[i]);
    if (d < min) min = d;
  }
  return min;
}

/** 在移动选区时计算吸附与参考线 */
export function computeAlignmentSnap(bounds, others, threshold) {
  const result = { dx: 0, dy: 0, guides: [] };
  if (!others.length) return result;

  const movingX = [
    { value: bounds.x, kind: 'left' },
    { value: bounds.x + bounds.w / 2, kind: 'center' },
    { value: bounds.x + bounds.w, kind: 'right' },
  ];
  const movingY = [
    { value: bounds.y, kind: 'top' },
    { value: bounds.y + bounds.h / 2, kind: 'middle' },
    { value: bounds.y + bounds.h, kind: 'bottom' },
  ];

  let bestX = null;
  let bestY = null;

  for (const n of others) {
    const targetsX = [n.x, n.x + n.w / 2, n.x + n.w];
    const targetsY = [n.y, n.y + n.h / 2, n.y + n.h];
    for (const m of movingX) {
      for (const t of targetsX) {
        const diff = t - m.value;
        if (Math.abs(diff) <= threshold && (!bestX || Math.abs(diff) < Math.abs(bestX.diff))) {
          bestX = { diff, pos: t, node: n };
        }
      }
    }
    for (const m of movingY) {
      for (const t of targetsY) {
        const diff = t - m.value;
        if (Math.abs(diff) <= threshold && (!bestY || Math.abs(diff) < Math.abs(bestY.diff))) {
          bestY = { diff, pos: t, node: n };
        }
      }
    }
  }

  if (bestX) {
    result.dx = bestX.diff;
    const ys = [bounds.y, bounds.y + bounds.h, bestX.node.y, bestX.node.y + bestX.node.h];
    result.guides.push({
      type: 'v',
      pos: bestX.pos,
      from: Math.min(...ys) - 20,
      to: Math.max(...ys) + 20,
    });
  }
  if (bestY) {
    result.dy = bestY.diff;
    const xs = [bounds.x, bounds.x + bounds.w, bestY.node.x, bestY.node.x + bestY.node.w];
    result.guides.push({
      type: 'h',
      pos: bestY.pos,
      from: Math.min(...xs) - 20,
      to: Math.max(...xs) + 20,
    });
  }
  return result;
}
