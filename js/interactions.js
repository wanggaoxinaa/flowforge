/* 画布交互：选择、拖拽、缩放、连线、折点、文字编辑、平移缩放 */

import {
  anchorPoint,
  nearestSide,
  boundsOfNodes,
  rectsIntersect,
  computeAlignmentSnap,
  snapToGrid,
  routeOrthogonal,
  clamp,
  DIRS,
} from './geometry.js';
import { SHAPES } from './shapes.js';
import { round } from './utils.js';

const MIN_SIZE = 22;

export class Interactions {
  constructor(app) {
    this.app = app;
    this.svg = app.dom.svg;
    this.canvasWrap = app.dom.canvasWrap;
    this.textEditor = app.dom.textEditor;
    this.minimapCanvas = app.dom.minimapCanvas;

    this.mode = null;
    this.session = null;
    this.editing = null;
    this.spaceHeld = false;
    this.minimapDrag = false;
    this.lastPointer = { clientX: 0, clientY: 0, world: { x: 0, y: 0 } };
    this.lastClick = { time: 0, kind: null, id: null, x: 0, y: 0 };

    this.bindEvents();
  }

  bindEvents() {
    this.svg.addEventListener('pointerdown', (e) => this.onPointerDown(e));
    window.addEventListener('pointermove', (e) => this.onPointerMove(e));
    window.addEventListener('pointerup', (e) => this.onPointerUp(e));
    this.svg.addEventListener('wheel', (e) => this.onWheel(e), { passive: false });
    this.svg.addEventListener('dblclick', (e) => this.onDoubleClick(e));
    this.svg.addEventListener('contextmenu', (e) => this.onContextMenu(e));
    this.svg.addEventListener('dragover', (e) => this.onDragOver(e));
    this.svg.addEventListener('dragleave', () => this.svg.classList.remove('shape-dragover'));
    this.svg.addEventListener('drop', (e) => this.onDrop(e));
    this.svg.addEventListener('pointerleave', () => {
      this.app.ui.setCursor(null);
    });

    this.textEditor.addEventListener('blur', () => {
      if (this.editing) this.finishTextEdit(true);
    });
    this.textEditor.addEventListener('input', () => this.autoSizeEditor());
    this.textEditor.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        this.finishTextEdit(false);
        this.svg.focus({ preventScroll: true });
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        this.finishTextEdit(true);
        this.svg.focus({ preventScroll: true });
      }
      e.stopPropagation();
    });

    this.minimapCanvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.minimapDrag = true;
      this.app.renderer.navigateMinimap(e.clientX, e.clientY);
    });
    window.addEventListener('pointermove', (e) => {
      if (this.minimapDrag) this.app.renderer.navigateMinimap(e.clientX, e.clientY);
    });
    window.addEventListener('pointerup', () => {
      this.minimapDrag = false;
    });
  }

  setSpaceHeld(value) {
    this.spaceHeld = value;
    this.app.updateCursorClass?.();
  }

  worldFromEvent(e) {
    return this.app.renderer.screenToWorld(e.clientX, e.clientY);
  }

  rememberClick(kind, id, e) {
    this.lastClick = { time: performance.now(), kind, id, x: e.clientX, y: e.clientY };
  }

  isDoubleClick(kind, id, e) {
    const lc = this.lastClick;
    const now = performance.now();
    const matched =
      lc.kind === kind &&
      lc.id === id &&
      now - lc.time < 380 &&
      Math.abs(e.clientX - lc.x) < 7 &&
      Math.abs(e.clientY - lc.y) < 7;
    if (matched) this.lastClick = { time: 0, kind: null, id: null, x: 0, y: 0 };
    return matched;
  }

  // =============================== 指针按下 ===============================
  onPointerDown(e) {
    if (e.button === 2) return;
    if (this.editing) this.finishTextEdit(true);

    this.app.dom.svg.focus({ preventScroll: true });
    const world = this.worldFromEvent(e);
    this.lastPointer = { clientX: e.clientX, clientY: e.clientY, world };

    const target = e.target;
    const anchorEl = target.closest?.('[data-anchor]');
    const handleEl = target.closest?.('[data-handle]');
    const wpEl = target.closest?.('[data-wp]');
    const addWpEl = target.closest?.('[data-addwp]');
    const endpointEl = target.closest?.('[data-endpoint]');
    const nodeEl = target.closest?.('[data-node-id]');
    const edgeEl = target.closest?.('[data-edge-id]');

    // 平移：中键 / 空格 / 平移工具
    if (e.button === 1 || this.spaceHeld || this.app.state.tool === 'pan') {
      e.preventDefault();
      this.startPan(e);
      return;
    }

    // 点击-点击连线模式下的第二次点击
    if (this.mode === 'connect' && this.session?.clickHold) {
      e.preventDefault();
      this.finishConnect(world, false);
      return;
    }

    if (anchorEl && nodeEl) {
      e.preventDefault();
      const node = this.app.findNode(nodeEl.getAttribute('data-node-id'));
      if (node) this.startConnect(node, anchorEl.getAttribute('data-anchor'), false);
      return;
    }

    if (handleEl) {
      const nodes = this.app.selectionNodes();
      if (nodes.length === 1) {
        e.preventDefault();
        this.startResize(e, nodes[0], handleEl.getAttribute('data-handle'));
        return;
      }
    }

    if (wpEl) {
      const edges = this.app.selectionEdges();
      const edge = edges[0];
      if (edge) {
        e.preventDefault();
        const index = Number(wpEl.getAttribute('data-wp'));
        if (e.altKey) {
          edge.waypoints.splice(index, 1);
          this.app.commit('删除折点');
          this.app.render();
          return;
        }
        this.startWaypointDrag(edge, index);
        return;
      }
    }

    if (addWpEl) {
      const edges = this.app.selectionEdges();
      const edge = edges[0];
      if (edge) {
        e.preventDefault();
        const segIndex = Number(addWpEl.getAttribute('data-addwp'));
        const geo = this.app.renderer.getEdgeGeometry(edge);
        if (!geo) return;
        const a = geo.points[segIndex - 1];
        const b = geo.points[segIndex];
        const insertAt = Math.max(0, Math.min(edge.waypoints.length, segIndex - 1));
        edge.waypoints.splice(insertAt, 0, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
        this.app.renderer.invalidateCache();
        this.startWaypointDrag(edge, insertAt);
        return;
      }
    }

    if (endpointEl) {
      const edges = this.app.selectionEdges();
      const edge = edges[0];
      if (edge) {
        e.preventDefault();
        this.startReconnect(edge, endpointEl.getAttribute('data-endpoint'));
        return;
      }
    }

    if (nodeEl) {
      e.preventDefault();
      const node = this.app.findNode(nodeEl.getAttribute('data-node-id'));
      if (!node) return;

      if (!e.shiftKey && this.isDoubleClick('node', node.id, e)) {
        this.app.selectOnlyNode(node.id);
        this.beginNodeTextEdit(node);
        return;
      }
      this.rememberClick('node', node.id, e);

      if (e.shiftKey) {
        this.app.toggleNodeSelection(node.id);
        if (!this.app.state.selection.nodes.has(node.id)) return;
      } else if (!this.app.state.selection.nodes.has(node.id)) {
        this.app.selectOnlyNode(node.id);
      }

      if (this.app.state.tool === 'connect') {
        const side = nearestSide(node, world);
        this.startConnect(node, side, true);
        return;
      }
      if (this.app.state.tool === 'text') {
        this.app.selectOnlyNode(node.id);
        this.beginNodeTextEdit(node);
        return;
      }
      this.startNodeDrag(e, node);
      return;
    }

    if (edgeEl) {
      e.preventDefault();
      const edge = this.app.findEdge(edgeEl.getAttribute('data-edge-id'));
      if (!edge) return;
      if (!e.shiftKey && this.isDoubleClick('edge', edge.id, e)) {
        this.app.selectOnlyEdge(edge.id);
        this.beginEdgeLabelEdit(edge);
        return;
      }
      this.rememberClick('edge', edge.id, e);
      this.app.selectOnlyEdge(edge.id, e.shiftKey);
      return;
    }

    // 空白画布
    if (this.app.state.tool === 'text') {
      e.preventDefault();
      const worldPoint = world;
      const node = this.app.addNode('text', worldPoint.x - 75, worldPoint.y - 21, {
        w: 150,
        h: 42,
        text: '',
      });
      this.app.selectOnlyNode(node.id);
      this.app.commit('添加文本');
      this.app.render();
      this.app.setTool('select');
      this.beginNodeTextEdit(node);
      return;
    }

    if (this.app.state.tool === 'connect') {
      this.cancelActive();
      return;
    }

    if (!e.shiftKey) {
      this.app.clearSelection(false);
    }
    this.startMarquee(world, e.shiftKey);
  }

  // =============================== 指针移动 ===============================
  onPointerMove(e) {
    if (this.minimapDrag) return;
    const world = this.worldFromEvent(e);
    this.lastPointer = { clientX: e.clientX, clientY: e.clientY, world };
    this.app.ui.setCursor(world);

    if (!this.mode) return;

    switch (this.mode) {
      case 'pan':
        this.updatePan(e);
        break;
      case 'drag':
        this.updateNodeDrag(world, e);
        break;
      case 'resize':
        this.updateResize(world, e);
        break;
      case 'marquee':
        this.updateMarquee(world, e);
        break;
      case 'connect':
        this.updateConnect(world);
        break;
      case 'reconnect':
        this.updateReconnect(world);
        break;
      case 'waypoint':
        this.updateWaypoint(world);
        break;
    }
  }

  // =============================== 指针抬起 ===============================
  onPointerUp(e) {
    if (this.minimapDrag) return;
    const world = this.worldFromEvent(e);

    switch (this.mode) {
      case 'pan': {
        this.endSession();
        this.app.scheduleSave();
        break;
      }
      case 'drag': {
        const moved = this.session?.moved;
        this.app.clearOverlay();
        this.endSession();
        if (moved) {
          this.app.commit('移动图形');
          this.app.render();
        }
        this.app.ui.setHint('就绪');
        break;
      }
      case 'resize': {
        const moved = this.session?.moved;
        this.app.clearOverlay();
        this.endSession();
        if (moved) {
          this.app.commit('调整大小');
          this.app.render();
        }
        break;
      }
      case 'marquee': {
        this.app.overlay.marquee = null;
        this.endSession();
        this.app.render();
        break;
      }
      case 'connect': {
        this.finishConnect(world, true);
        break;
      }
      case 'reconnect': {
        this.finishReconnect(world);
        break;
      }
      case 'waypoint': {
        this.app.overlay.linkPreview = null;
        this.endSession();
        this.app.commit('调整连线');
        this.app.render();
        break;
      }
      default:
        this.endSession();
    }
  }

  endSession() {
    this.mode = null;
    this.session = null;
    this.app.overlay.guides = [];
    this.app.overlay.marquee = null;
    this.svg.classList.remove('panning');
  }

  cancelActive() {
    this.app.clearOverlay();
    this.endSession();
    this.app.ui.setHint('就绪');
    this.app.renderCanvas();
  }

  // =============================== 平移 ===============================
  startPan(e) {
    const vp = this.app.page().viewport;
    this.mode = 'pan';
    this.session = {
      startClient: { x: e.clientX, y: e.clientY },
      startVp: { x: vp.x, y: vp.y },
      moved: false,
    };
    this.svg.classList.add('panning');
    this.app.ui.setHint('平移画布 · 松开完成');
    e.preventDefault();
  }

  updatePan(e) {
    const s = this.session;
    if (!s) return;
    const vp = this.app.page().viewport;
    const dx = e.clientX - s.startClient.x;
    const dy = e.clientY - s.startClient.y;
    if (Math.abs(dx) + Math.abs(dy) > 1) s.moved = true;
    vp.x = s.startVp.x + dx;
    vp.y = s.startVp.y + dy;
    this.app.scheduleRenderCanvas();
    this.app.scheduleSave();
  }

  // ============================== 拖动节点 ==============================
  startNodeDrag(e, node) {
    const page = this.app.page();
    const selIds = this.app.state.selection.nodes;
    let nodes = this.app.selectionNodes();
    if (!selIds.has(node.id)) {
      this.app.selectOnlyNode(node.id);
      nodes = this.app.selectionNodes();
    }
    const startPositions = new Map(nodes.map((n) => [n.id, { x: n.x, y: n.y }]));
    const bounds = boundsOfNodes(nodes);
    const others = page.nodes
      .filter((n) => !selIds.has(n.id))
      .map((n) => ({ x: n.x, y: n.y, w: n.w, h: n.h }));

    this.mode = 'drag';
    this.session = {
      startWorld: this.worldFromEvent(e),
      startPositions,
      bounds,
      others,
      moved: false,
      shift: e.shiftKey,
    };
    this.app.ui.setHint('拖动图形 · Shift 锁定方向');
  }

  updateNodeDrag(world, e) {
    const s = this.session;
    if (!s) return;
    let dx = world.x - s.startWorld.x;
    let dy = world.y - s.startWorld.y;

    if (e.shiftKey) {
      if (Math.abs(dx) > Math.abs(dy)) dy = 0;
      else dx = 0;
    }

    const settings = this.app.doc.settings;
    if (settings.snap && !e.shiftKey) {
      const g = settings.gridSize;
      dx = Math.round((s.bounds.x + dx) / g) * g - s.bounds.x;
      dy = Math.round((s.bounds.y + dy) / g) * g - s.bounds.y;
    }

    const movedBounds = {
      x: s.bounds.x + dx,
      y: s.bounds.y + dy,
      w: s.bounds.w,
      h: s.bounds.h,
    };
    const snap = computeAlignmentSnap(movedBounds, s.others, 6 / this.app.page().viewport.zoom);
    dx += snap.dx;
    dy += snap.dy;
    this.app.overlay.guides = snap.guides;

    for (const [id, pos] of s.startPositions) {
      const node = this.app.findNode(id);
      if (!node) continue;
      node.x = Math.round((pos.x + dx) * 100) / 100;
      node.y = Math.round((pos.y + dy) * 100) / 100;
    }
    if (Math.abs(dx) > 0.2 || Math.abs(dy) > 0.2) s.moved = true;
    this.app.scheduleRenderCanvas();
  }

  // =============================== 缩放 ===============================
  startResize(e, node, handle) {
    this.app.selectOnlyNode(node.id);
    this.mode = 'resize';
    this.session = {
      nodeId: node.id,
      handle,
      startWorld: this.worldFromEvent(e),
      orig: { x: node.x, y: node.y, w: node.w, h: node.h },
      moved: false,
    };
    this.app.ui.setHint('拖动控制点调整大小 · Shift 保持比例');
  }

  updateResize(world, e) {
    const s = this.session;
    if (!s) return;
    const node = this.app.findNode(s.nodeId);
    if (!node) return;
    const zoom = this.app.page().viewport.zoom;
    const dx = world.x - s.startWorld.x;
    const dy = world.y - s.startWorld.y;
    const h = s.handle;
    const o = s.orig;
    const settings = this.app.doc.settings;
    const g = settings.gridSize;

    let nx = o.x;
    let ny = o.y;
    let nw = o.w;
    let nh = o.h;

    if (h.includes('e')) nw = o.w + dx;
    if (h.includes('w')) {
      nx = o.x + dx;
      nw = o.w - dx;
    }
    if (h.includes('s')) nh = o.h + dy;
    if (h.includes('n')) {
      ny = o.y + dy;
      nh = o.h - dy;
    }

    // Shift 等比例（仅角点）
    if (e.shiftKey && h.length === 2) {
      const horizontal = h.includes('e') ? 1 : -1;
      const vertical = h.includes('s') ? 1 : -1;
      const ratio = o.w / Math.max(1, o.h);
      const wantW = Math.max(8, nw);
      const wantH = Math.max(8, nh);
      const scale = Math.max(wantW / o.w, wantH / o.h);
      nw = o.w * scale;
      nh = o.h * scale;
      if (horizontal < 0) nx = o.x + o.w - nw;
      if (vertical < 0) ny = o.y + o.h - nh;
    } else if (settings.snap) {
      if (h.includes('w')) {
        nx = snapToGrid(nx, g);
        nw = o.x + o.w - nx;
      }
      if (h.includes('e')) {
        nw = snapToGrid(o.x + nw, g) - nx;
      }
      if (h.includes('n')) {
        ny = snapToGrid(ny, g);
        nh = o.y + o.h - ny;
      }
      if (h.includes('s')) {
        nh = snapToGrid(o.y + nh, g) - ny;
      }
    }

    nw = Math.max(MIN_SIZE, nw);
    nh = Math.max(MIN_SIZE, nh);
    if (h.includes('w') && nx + nw > o.x + o.w) nx = o.x + o.w - nw;
    if (h.includes('n') && ny + nh > o.y + o.h) ny = o.y + o.h - nh;

    node.x = round(nx, 1);
    node.y = round(ny, 1);
    node.w = round(nw, 1);
    node.h = round(nh, 1);
    s.moved = Math.abs(nw - o.w) > 0.5 || Math.abs(nh - o.h) > 0.5;
    this.app.scheduleRenderCanvas();
  }

  // =============================== 连线 ===============================
  startConnect(node, side, clickMode) {
    const start = anchorPoint(node, side);
    this.mode = 'connect';
    this.session = {
      sourceId: node.id,
      side,
      start,
      clickMode,
      clickHold: false,
    };
    this.app.overlay.linkPreview = { points: [start, start] };
    this.app.overlay.targetId = null;
    this.app.ui.setHint('拖动到目标图形完成连线 · Esc 取消');
    this.app.renderCanvas();
  }

  updateConnect(world) {
    const s = this.session;
    if (!s) return;
    const target = this.app.findNodeAt(world, { exclude: s.sourceId });
    let preview = [s.start, world];
    let targetId = null;
    if (target) {
      const tSide = nearestSide(target, s.start);
      const end = anchorPoint(target, tSide);
      preview = routeOrthogonal(s.start, DIRS[s.side], end, DIRS[tSide]);
      targetId = target.id;
    }
    this.app.overlay.linkPreview = { points: preview };
    this.app.overlay.targetId = targetId;
    this.app.scheduleRenderCanvas();
  }

  finishConnect(world, allowHold) {
    const s = this.session;
    if (!s) return;
    const target = this.app.findNodeAt(world, { exclude: s.sourceId });
    if (target) {
      const tSide = nearestSide(target, s.start);
      const edge = this.app.addEdge(s.sourceId, target.id, {
        sourceAnchor: s.side,
        targetAnchor: tSide,
      });
      this.app.clearOverlay();
      this.endSession();
      this.app.selectOnlyEdge(edge.id);
      this.app.commit('创建连线');
      this.app.render();
      this.app.ui.setHint('就绪');
      return;
    }
    if (allowHold && s.clickMode && !s.clickHold) {
      s.clickHold = true;
      this.app.ui.setHint('点击目标图形完成连线 · Esc 取消');
      this.app.renderCanvas();
      return;
    }
    this.cancelActive();
  }

  // ============================== 重连端点 ==============================
  startReconnect(edge, which) {
    const geo = this.app.renderer.getEdgeGeometry(edge);
    if (!geo) return;
    const fixed =
      which === 'source' ? geo.points[geo.points.length - 1] : geo.points[0];
    this.mode = 'reconnect';
    this.session = { edgeId: edge.id, which, fixed };
    this.app.overlay.linkPreview = { points: [fixed, fixed] };
    this.app.ui.setHint('拖动端点到其他图形以重新连接');
    this.app.renderCanvas();
  }

  updateReconnect(world) {
    const s = this.session;
    if (!s) return;
    const edge = this.app.findEdge(s.edgeId);
    if (!edge) return;
    const otherId = s.which === 'source' ? edge.target.nodeId : edge.source.nodeId;
    const target = this.app.findNodeAt(world, { exclude: otherId });
    let preview = [s.fixed, world];
    let targetId = null;
    if (target) {
      const side = nearestSide(target, s.fixed);
      preview = [s.fixed, anchorPoint(target, side)];
      targetId = target.id;
    }
    this.app.overlay.linkPreview = { points: preview };
    this.app.overlay.targetId = targetId;
    this.app.scheduleRenderCanvas();
  }

  finishReconnect(world) {
    const s = this.session;
    if (!s) return;
    const edge = this.app.findEdge(s.edgeId);
    if (!edge) {
      this.cancelActive();
      return;
    }
    const otherId = s.which === 'source' ? edge.target.nodeId : edge.source.nodeId;
    const target = this.app.findNodeAt(world, { exclude: otherId });
    if (target) {
      const side = nearestSide(target, s.fixed);
      if (s.which === 'source') {
        edge.source = { nodeId: target.id, anchor: side };
      } else {
        edge.target = { nodeId: target.id, anchor: side };
      }
      this.app.clearOverlay();
      this.endSession();
      this.app.commit('重新连接');
      this.app.render();
      this.app.ui.setHint('就绪');
    } else {
      this.cancelActive();
    }
  }

  // ============================== 折点拖拽 ==============================
  startWaypointDrag(edge, index) {
    if (!edge.waypoints[index]) return;
    this.mode = 'waypoint';
    this.session = { edgeId: edge.id, index };
    this.app.ui.setHint('拖动折点调整连线路径 · Alt + 点击删除折点');
  }

  updateWaypoint(world) {
    const s = this.session;
    if (!s) return;
    const edge = this.app.findEdge(s.edgeId);
    if (!edge || !edge.waypoints[s.index]) return;
    let x = world.x;
    let y = world.y;
    const settings = this.app.doc.settings;
    if (settings.snap) {
      x = snapToGrid(x, settings.gridSize);
      y = snapToGrid(y, settings.gridSize);
    }
    edge.waypoints[s.index] = { x, y };
    this.app.renderer.invalidateCache();
    this.app.scheduleRenderCanvas();
  }

  // =============================== 框选 ===============================
  startMarquee(world, additive) {
    const sel = this.app.state.selection;
    const base = additive
      ? {
          nodes: new Set(sel.nodes),
          edges: new Set(sel.edges),
        }
      : { nodes: new Set(), edges: new Set() };
    this.mode = 'marquee';
    this.session = {
      start: world,
      base,
      additive,
      rect: { x: world.x, y: world.y, w: 0, h: 0 },
    };
    this.app.overlay.marquee = { ...this.session.rect };
    this.app.renderCanvas();
  }

  updateMarquee(world) {
    const s = this.session;
    if (!s) return;
    const rect = {
      x: Math.min(s.start.x, world.x),
      y: Math.min(s.start.y, world.y),
      w: Math.abs(world.x - s.start.x),
      h: Math.abs(world.y - s.start.y),
    };
    s.rect = rect;
    this.app.overlay.marquee = rect;
    this.app.updateSelectionByRect(rect, s.base);
    this.app.scheduleRenderCanvas();
  }

  // =============================== 滚轮 ===============================
  onWheel(e) {
    if (this.editing) this.finishTextEdit(true);
    e.preventDefault();
    const vp = this.app.page().viewport;
    if (e.ctrlKey || e.metaKey) {
      const factor = Math.exp(-e.deltaY * 0.0016);
      this.app.zoomBy(factor, { clientX: e.clientX, clientY: e.clientY });
    } else {
      vp.x -= e.deltaX;
      vp.y -= e.deltaY;
      this.app.ui.setHint('平移画布');
      this.app.scheduleRenderCanvas();
      this.app.scheduleSave();
    }
  }

  // =============================== 双击 ===============================
  onDoubleClick(e) {
    if (this.editing) return;
    const nodeEl = e.target.closest?.('[data-node-id]');
    if (nodeEl) {
      const node = this.app.findNode(nodeEl.getAttribute('data-node-id'));
      if (node) {
        this.app.selectOnlyNode(node.id);
        this.app.render();
        this.beginNodeTextEdit(node);
      }
      return;
    }
    const edgeEl = e.target.closest?.('[data-edge-id]');
    if (edgeEl) {
      const edge = this.app.findEdge(edgeEl.getAttribute('data-edge-id'));
      if (edge) {
        this.app.selectOnlyEdge(edge.id);
        this.app.render();
        this.beginEdgeLabelEdit(edge);
      }
    }
  }

  // ============================== 右键菜单 ==============================
  onContextMenu(e) {
    e.preventDefault();
    const nodeEl = e.target.closest?.('[data-node-id]');
    const edgeEl = e.target.closest?.('[data-edge-id]');
    const world = this.worldFromEvent(e);

    if (nodeEl) {
      const node = this.app.findNode(nodeEl.getAttribute('data-node-id'));
      if (!node) return;
      if (!this.app.state.selection.nodes.has(node.id)) {
        this.app.selectOnlyNode(node.id);
        this.app.render();
      }
      this.app.ui.showContextMenu(e.clientX, e.clientY, { kind: 'node', node, world });
      return;
    }
    if (edgeEl) {
      const edge = this.app.findEdge(edgeEl.getAttribute('data-edge-id'));
      if (!edge) return;
      if (!this.app.state.selection.edges.has(edge.id)) {
        this.app.selectOnlyEdge(edge.id);
        this.app.render();
      }
      this.app.ui.showContextMenu(e.clientX, e.clientY, { kind: 'edge', edge, world });
      return;
    }
    this.app.ui.showContextMenu(e.clientX, e.clientY, { kind: 'canvas', world });
  }

  // ============================== 拖放图形 ==============================
  onDragOver(e) {
    if (e.dataTransfer?.types?.includes('application/x-flowforge-shape')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      this.svg.classList.add('shape-dragover');
    }
  }

  onDrop(e) {
    this.svg.classList.remove('shape-dragover');
    const type =
      e.dataTransfer?.getData('application/x-flowforge-shape') ||
      e.dataTransfer?.getData('text/plain');
    if (!type || !SHAPES[type]) return;
    e.preventDefault();
    const world = this.worldFromEvent(e);
    this.app.addNodeFromPalette(type, world.x, world.y);
  }

  // ============================== 文字编辑 ==============================
  beginNodeTextEdit(node) {
    this.finishTextEdit(true);
    const vp = this.app.page().viewport;
    const zoom = vp.zoom;
    const wrapRect = this.canvasWrap.getBoundingClientRect();
    const p = this.app.renderer.worldToScreen(node.x, node.y);
    const ta = this.textEditor;
    const style = node.style;

    ta.value = node.text || '';
    ta.style.left = `${p.x - wrapRect.left}px`;
    ta.style.top = `${p.y - wrapRect.top}px`;
    ta.style.width = `${Math.max(60, node.w * zoom)}px`;
    ta.style.height = `${Math.max(35, node.h * zoom)}px`;
    ta.style.fontSize = `${clamp((Number(style.fontSize) || 14) * zoom, 9, 72)}px`;
    ta.style.fontFamily = style.fontFamily;
    ta.style.fontWeight = style.fontWeight || 'normal';
    ta.style.fontStyle = style.fontStyle || 'normal';
    ta.style.textAlign = style.align || 'center';
    ta.style.color = style.fontColor || '#1f2937';
    ta.style.background = this.app.renderer.theme() === 'dark'
      ? 'rgba(18,27,44,.97)'
      : 'rgba(255,255,255,.97)';
    const pad = Math.max(5, 9 * zoom);
    ta.style.padding = `${pad}px`;
    const lineHeightPx = (Number(style.fontSize) || 14) * 1.32 * zoom;
    const va = style.verticalAlign || 'middle';
    if (va === 'middle' && !(node.text || '').includes('\n')) {
      const verticalPad = Math.max(4, (node.h * zoom - lineHeightPx) / 2);
      ta.style.paddingTop = `${verticalPad}px`;
    } else {
      ta.style.paddingTop = `${pad}px`;
    }
    ta.style.lineHeight = '1.32';

    this.editing = { type: 'node', id: node.id };
    ta.classList.add('show');
    ta.focus({ preventScroll: true });
    ta.select();
  }

  beginEdgeLabelEdit(edge) {
    this.finishTextEdit(true);
    const geo = this.app.renderer.getEdgeGeometry(edge);
    if (!geo) return;
    const vp = this.app.page().viewport;
    const zoom = vp.zoom;
    const wrapRect = this.canvasWrap.getBoundingClientRect();
    const p = this.app.renderer.worldToScreen(geo.label.x, geo.label.y);
    const ta = this.textEditor;
    const style = edge.style;
    const w = Math.max(130, 170 * zoom);
    const h = Math.max(30, 32 * zoom);

    ta.value = edge.label || '';
    ta.style.left = `${p.x - wrapRect.left - w / 2}px`;
    ta.style.top = `${p.y - wrapRect.top - h / 2}px`;
    ta.style.width = `${w}px`;
    ta.style.height = `${h}px`;
    ta.style.fontSize = `${clamp((Number(style.fontSize) || 11) * zoom, 9, 36)}px`;
    ta.style.fontFamily = style.fontFamily;
    ta.style.fontWeight = style.fontWeight || 'normal';
    ta.style.fontStyle = style.fontStyle || 'normal';
    ta.style.textAlign = 'center';
    ta.style.color = style.fontColor || '#475569';
    ta.style.background = this.app.renderer.theme() === 'dark'
      ? 'rgba(18,27,44,.97)'
      : 'rgba(255,255,255,.97)';
    ta.style.padding = '6px 8px';
    ta.style.paddingTop = '6px';
    ta.style.lineHeight = '1.3';

    this.editing = { type: 'edge', id: edge.id };
    ta.classList.add('show');
    ta.focus({ preventScroll: true });
    ta.select();
  }

  autoSizeEditor() {
    if (!this.editing) return;
    const ta = this.textEditor;
    if (this.editing.type === 'edge') {
      ta.style.height = 'auto';
      ta.style.height = `${Math.max(30, ta.scrollHeight + 2)}px`;
    }
  }

  finishTextEdit(commit) {
    if (!this.editing) return;
    const ed = this.editing;
    const value = this.textEditor.value;
    this.editing = null;
    this.textEditor.classList.remove('show');
    this.textEditor.value = '';

    if (!commit) {
      this.app.render();
      return;
    }

    if (ed.type === 'node') {
      const node = this.app.findNode(ed.id);
      if (node) {
        if (node.text !== value) {
          node.text = value;
          this.app.fitNodeToText(node);
          this.app.commit('编辑文字');
        }
      }
    } else {
      const edge = this.app.findEdge(ed.id);
      if (edge && edge.label !== value) {
        edge.label = value;
        this.app.commit('编辑连线文字');
      }
    }
    this.app.render();
  }
}
