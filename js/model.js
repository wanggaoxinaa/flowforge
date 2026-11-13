/* 文档数据模型 */

import { uid } from './utils.js';
import { getShape } from './shapes.js';

export const DOC_VERSION = 1;

export const FONT_STACK =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', sans-serif";

export const DEFAULT_NODE_STYLE = {
  fill: '#dae8fc',
  stroke: '#6c8ebf',
  strokeWidth: 2,
  dash: '',
  opacity: 1,
  fontSize: 14,
  fontFamily: FONT_STACK,
  fontColor: '#1f2937',
  fontWeight: 'normal',
  fontStyle: 'normal',
  textDecoration: 'none',
  align: 'center',
  verticalAlign: 'middle',
  radius: 12,
};

export const DEFAULT_EDGE_STYLE = {
  stroke: '#64748b',
  strokeWidth: 2,
  dash: '',
  opacity: 1,
  startArrow: 'none',
  endArrow: 'arrow',
  fontColor: '#475569',
  fontSize: 11,
  fontFamily: FONT_STACK,
  fontWeight: 'normal',
  fontStyle: 'normal',
};

export const DEFAULT_VIEWPORT = { x: 0, y: 0, zoom: 1 };

export const DEFAULT_SETTINGS = {
  grid: true,
  snap: true,
  gridSize: 20,
};

export function createPage(name = '页面 1', opts = {}) {
  return {
    id: opts.id || uid('page'),
    name,
    nodes: [],
    edges: [],
    viewport: { ...DEFAULT_VIEWPORT, ...(opts.viewport || {}) },
    createdAt: Date.now(),
  };
}

export function createDoc(page) {
  const first = page || createPage('页面 1');
  return {
    version: DOC_VERSION,
    meta: {
      title: '未命名图表',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    },
    settings: { ...DEFAULT_SETTINGS },
    pages: [first],
    activePageId: first.id,
  };
}

export function createNode(type, x, y, opts = {}) {
  const def = getShape(type);
  const style = {
    ...DEFAULT_NODE_STYLE,
    ...(def.defaultStyle || {}),
    ...(opts.style || {}),
  };
  const w = Math.max(20, Math.round(opts.w ?? def.defaultW ?? 140));
  const h = Math.max(20, Math.round(opts.h ?? def.defaultH ?? 70));
  return {
    id: opts.id || uid('node'),
    type,
    x: Math.round(x),
    y: Math.round(y),
    w,
    h,
    text: opts.text ?? '',
    style,
  };
}

export function createEdge(sourceId, targetId, opts = {}) {
  return {
    id: opts.id || uid('edge'),
    source: {
      nodeId: sourceId,
      anchor: opts.sourceAnchor || null,
    },
    target: {
      nodeId: targetId,
      anchor: opts.targetAnchor || null,
    },
    routing: opts.routing || 'orthogonal',
    waypoints: Array.isArray(opts.waypoints) ? opts.waypoints.map((p) => ({ x: p.x, y: p.y })) : [],
    label: opts.label ?? '',
    style: { ...DEFAULT_EDGE_STYLE, ...(opts.style || {}) },
  };
}

function asNumber(v, fallback) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export function normalizeNode(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const type = typeof raw.type === 'string' ? raw.type : 'rect';
  const def = getShape(type);
  const w = Math.max(20, asNumber(raw.w, def.defaultW || 140));
  const h = Math.max(20, asNumber(raw.h, def.defaultH || 70));
  return {
    id: raw.id || uid('node'),
    type,
    x: asNumber(raw.x, 0),
    y: asNumber(raw.y, 0),
    w,
    h,
    text: typeof raw.text === 'string' ? raw.text : '',
    style: {
      ...DEFAULT_NODE_STYLE,
      ...(def.defaultStyle || {}),
      ...(raw.style && typeof raw.style === 'object' ? raw.style : {}),
    },
  };
}

export function normalizeEdge(raw, nodeIds) {
  if (!raw || typeof raw !== 'object') return null;
  if (!raw.source || !raw.target) return null;
  const sourceId = raw.source.nodeId;
  const targetId = raw.target.nodeId;
  if (!nodeIds.has(sourceId) || !nodeIds.has(targetId)) return null;
  const routing = ['orthogonal', 'straight', 'curved'].includes(raw.routing)
    ? raw.routing
    : 'orthogonal';
  return {
    id: raw.id || uid('edge'),
    source: {
      nodeId: sourceId,
      anchor: ['n', 'e', 's', 'w'].includes(raw.source.anchor) ? raw.source.anchor : null,
    },
    target: {
      nodeId: targetId,
      anchor: ['n', 'e', 's', 'w'].includes(raw.target.anchor) ? raw.target.anchor : null,
    },
    routing,
    waypoints: Array.isArray(raw.waypoints)
      ? raw.waypoints
          .filter((p) => p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y)))
          .map((p) => ({ x: Number(p.x), y: Number(p.y) }))
      : [],
    label: typeof raw.label === 'string' ? raw.label : '',
    style: {
      ...DEFAULT_EDGE_STYLE,
      ...(raw.style && typeof raw.style === 'object' ? raw.style : {}),
    },
  };
}

export function normalizePage(raw, index = 0) {
  const page = createPage(raw?.name || `页面 ${index + 1}`, {
    id: raw?.id,
    viewport: raw?.viewport,
  });
  const rawNodes = Array.isArray(raw?.nodes) ? raw.nodes : [];
  const nodes = rawNodes.map(normalizeNode).filter(Boolean);
  const nodeIds = new Set(nodes.map((n) => n.id));
  const rawEdges = Array.isArray(raw?.edges) ? raw.edges : [];
  const edges = rawEdges.map((e) => normalizeEdge(e, nodeIds)).filter(Boolean);
  page.nodes = nodes;
  page.edges = edges;
  page.viewport = {
    x: asNumber(raw?.viewport?.x, 0),
    y: asNumber(raw?.viewport?.y, 0),
    zoom: Math.min(4, Math.max(0.1, asNumber(raw?.viewport?.zoom, 1))),
  };
  return page;
}

export function normalizeDoc(raw) {
  if (!raw || typeof raw !== 'object') return createDoc();
  const pages = Array.isArray(raw.pages) && raw.pages.length
    ? raw.pages.map((p, i) => normalizePage(p, i))
    : [createPage('页面 1')];
  const ids = new Set(pages.map((p) => p.id));
  const activePageId = ids.has(raw.activePageId) ? raw.activePageId : pages[0].id;
  const gridSize = Math.min(80, Math.max(5, asNumber(raw?.settings?.gridSize, 20)));
  return {
    version: DOC_VERSION,
    meta: {
      title: typeof raw?.meta?.title === 'string' ? raw.meta.title : '未命名图表',
      createdAt: asNumber(raw?.meta?.createdAt, Date.now()),
      updatedAt: asNumber(raw?.meta?.updatedAt, Date.now()),
    },
    settings: {
      grid: raw?.settings?.grid !== false,
      snap: raw?.settings?.snap !== false,
      gridSize,
    },
    pages,
    activePageId,
  };
}

export function pageStats(page) {
  return {
    nodes: page?.nodes?.length || 0,
    edges: page?.edges?.length || 0,
  };
}

export function getNodeMap(page) {
  const map = new Map();
  for (const n of page.nodes) map.set(n.id, n);
  return map;
}
