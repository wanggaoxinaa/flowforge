/* 应用主控制器 */

import { Renderer } from './renderer.js';
import { Interactions } from './interactions.js';
import { UI } from './ui.js';
import { History } from './history.js';
import {
  createDoc,
  createPage,
  createNode,
  createEdge,
  normalizeDoc,
  DEFAULT_VIEWPORT,
} from './model.js';
import { TEMPLATES, getTemplate } from './templates.js';
import { getShape } from './shapes.js';
import {
  pageContentBounds,
  rectsIntersect,
  snapToGrid,
  clamp,
} from './geometry.js';
import {
  deepClone,
  uid,
  isEditableElement,
  readFileAsText,
} from './utils.js';
import * as storage from './storage.js';
import {
  exportSVGDocument,
  exportJSONDocument,
  exportPNGDocument,
  printDocument,
} from './export.js';

class App {
  constructor() {
    this.dom = {
      svg: document.getElementById('canvas'),
      canvasWrap: document.getElementById('canvas-wrap'),
      textEditor: document.getElementById('text-editor'),
      minimapCanvas: document.getElementById('minimap-canvas'),
      importFile: document.getElementById('import-file'),
    };

    this.state = {
      doc: null,
      selection: { nodes: new Set(), edges: new Set() },
      tool: 'select',
      theme: storage.loadTheme(),
      clipboard: null,
    };
    this.overlay = { guides: [], marquee: null, linkPreview: null, targetId: null };
    this.saveState = 'saved';
    this.lastSaved = 0;
    this.pasteCount = 0;
    this._raf = null;
    this._saveTimer = null;
    this.bootMode = 'welcome';

    document.documentElement.setAttribute('data-theme', this.state.theme);

    this.loadInitialDocument();

    this.renderer = new Renderer(this);
    this.ui = new UI(this);
    this.interactions = new Interactions(this);
    this.history = new History(140);
    this.history.init(this.snapshotDoc());
    this.history.onChange = () => this.ui.updateHistory();

    this.ui.build();
    this.bindKeyboard();
    this.bindImport();
    this.bindLifecycle();
    this.updateCursorClass();

    this.render();

    if (this.bootMode === 'welcome') {
      requestAnimationFrame(() => {
        this.fitToContent(false);
        this.scheduleSave();
      });
      this.ui.setHint('欢迎使用 FlowForge · 从左侧拖入图形开始绘制');
    } else {
      this.ui.setHint('就绪');
    }

    this.ui.updateSaveStatus();
  }

  // ================================= 基础 =================================
  get doc() {
    return this.state.doc;
  }

  page() {
    const doc = this.doc;
    return doc.pages.find((p) => p.id === doc.activePageId) || doc.pages[0];
  }

  loadInitialDocument() {
    const saved = storage.loadDoc();
    if (saved && saved.doc) {
      try {
        this.state.doc = normalizeDoc(saved.doc);
        this.lastSaved = saved.savedAt || 0;
        this.bootMode = 'restored';
        return;
      } catch (e) {
        console.warn('本地文档损坏，已载入示例', e);
      }
    }
    const demo = TEMPLATES[0].build();
    this.state.doc = createDoc(demo);
    this.state.doc.meta.title = 'FlowForge 示例文档';
    this.bootMode = 'welcome';
  }

  // ================================= 选择 =================================
  selectionNodes() {
    const page = this.page();
    return page.nodes.filter((n) => this.state.selection.nodes.has(n.id));
  }

  selectionEdges() {
    const page = this.page();
    return page.edges.filter((e) => this.state.selection.edges.has(e.id));
  }

  findNode(id) {
    return this.page().nodes.find((n) => n.id === id) || null;
  }

  findEdge(id) {
    return this.page().edges.find((e) => e.id === id) || null;
  }

  findNodeAt(point, opts = {}) {
    const exclude = opts.exclude;
    const margin = opts.margin ?? 3;
    const zoom = this.page().viewport.zoom;
    const m = margin / Math.max(0.2, zoom);
    const nodes = this.page().nodes;
    for (let i = nodes.length - 1; i >= 0; i--) {
      const n = nodes[i];
      if (exclude && (exclude === n.id || (Array.isArray(exclude) && exclude.includes(n.id)))) continue;
      if (
        point.x >= n.x - m &&
        point.x <= n.x + n.w + m &&
        point.y >= n.y - m &&
        point.y <= n.y + n.h + m
      ) {
        return n;
      }
    }
    return null;
  }

  selectOnlyNode(id, shouldRender = true) {
    this.state.selection.nodes = new Set([id]);
    this.state.selection.edges = new Set();
    if (shouldRender) this.render();
  }

  selectOnlyEdge(id, additive = false) {
    const sel = this.state.selection;
    if (additive) {
      if (sel.edges.has(id)) sel.edges.delete(id);
      else sel.edges.add(id);
    } else {
      sel.nodes.clear();
      sel.edges.clear();
      sel.edges.add(id);
    }
    this.render();
  }

  toggleNodeSelection(id) {
    const sel = this.state.selection;
    if (sel.nodes.has(id)) sel.nodes.delete(id);
    else sel.nodes.add(id);
    this.render();
  }

  clearSelection(shouldRender = true) {
    this.state.selection.nodes.clear();
    this.state.selection.edges.clear();
    if (shouldRender) this.render();
  }

  selectAll() {
    const page = this.page();
    this.state.selection.nodes = new Set(page.nodes.map((n) => n.id));
    this.state.selection.edges = new Set(page.edges.map((e) => e.id));
    this.render();
    this.ui.setHint(`已全选 ${page.nodes.length} 个图形`);
  }

  updateSelectionByRect(rect, base) {
    const page = this.page();
    const nodes = page.nodes.filter((n) =>
      rectsIntersect(rect, { x: n.x, y: n.y, w: n.w, h: n.h })
    );
    const nodeIds = new Set(nodes.map((n) => n.id));
    for (const id of base.nodes) nodeIds.add(id);
    const edges = new Set(base.edges || []);
    for (const e of page.edges) {
      if (nodeIds.has(e.source.nodeId) && nodeIds.has(e.target.nodeId)) {
        edges.add(e.id);
      }
    }
    this.state.selection.nodes = nodeIds;
    this.state.selection.edges = edges;
  }

  clearOverlay() {
    this.overlay.guides = [];
    this.overlay.marquee = null;
    this.overlay.linkPreview = null;
    this.overlay.targetId = null;
  }

  // ================================= 渲染 =================================
  render() {
    this.renderer.render();
    this.ui.sync();
  }

  renderCanvas() {
    this.renderer.render();
    this.ui.updateStatus();
  }

  scheduleRenderCanvas() {
    if (this._raf) return;
    this._raf = requestAnimationFrame(() => {
      this._raf = null;
      this.renderCanvas();
    });
  }

  updateCursorClass() {
    const svg = this.dom.svg;
    const pan = this.state.tool === 'pan' || this.interactions?.spaceHeld;
    svg.classList.toggle('tool-pan', !!pan);
    svg.classList.toggle('tool-connect', this.state.tool === 'connect' && !pan);
    svg.classList.toggle('tool-text', this.state.tool === 'text' && !pan);
  }

  setTool(tool) {
    if (this.interactions?.mode) this.interactions.cancelActive();
    this.state.tool = tool;
    this.updateCursorClass();
    this.ui.updateToolrail();
    const hints = {
      select: '选择工具 · 拖动图形移动，双击编辑文字',
      pan: '平移工具 · 按住并拖动画布',
      connect: '连线工具 · 点击起点图形，再点击终点图形',
      text: '文本工具 · 点击画布任意位置添加文字',
    };
    this.ui.setHint(hints[tool] || '就绪');
  }

  // ================================= 历史 =================================
  snapshotDoc() {
    const clone = deepClone(this.state.doc);
    delete clone.activePageId;
    delete clone.settings;
    for (const p of clone.pages) delete p.viewport;
    return JSON.stringify(clone);
  }

  restoreSnapshot(snapshot) {
    if (!snapshot) return;
    const restored = JSON.parse(snapshot);
    const current = this.state.doc;
    if (!restored.pages?.length) return;
    restored.activePageId = restored.pages.some((p) => p.id === current.activePageId)
      ? current.activePageId
      : restored.pages[0].id;
    restored.settings = current.settings;
    for (const page of restored.pages) {
      const old = current.pages.find((p) => p.id === page.id);
      page.viewport = old?.viewport || { ...DEFAULT_VIEWPORT };
      if (!page.createdAt) page.createdAt = Date.now();
    }
    this.state.doc = restored;

    const page = this.page();
    const nodeIds = new Set(page.nodes.map((n) => n.id));
    const edgeIds = new Set(page.edges.map((e) => e.id));
    this.state.selection.nodes = new Set(
      [...this.state.selection.nodes].filter((id) => nodeIds.has(id))
    );
    this.state.selection.edges = new Set(
      [...this.state.selection.edges].filter((id) => edgeIds.has(id))
    );
    this.renderer.invalidateCache();
  }

  commit(label = '编辑') {
    this.state.doc.meta.updatedAt = Date.now();
    const snapshot = this.snapshotDoc();
    if (this.history.commit(snapshot, label)) {
      this.scheduleSave();
      this.ui.updateHistory();
      this.ui.updateStatus();
    }
  }

  undo() {
    const entry = this.history.undo();
    if (!entry) return;
    this.restoreSnapshot(entry.snapshot);
    this.ui.setHint(`已撤销 · ${entry.label}`);
    this.render();
  }

  redo() {
    const entry = this.history.redo();
    if (!entry) return;
    this.restoreSnapshot(entry.snapshot);
    this.ui.setHint(`已重做 · ${entry.label}`);
    this.render();
  }

  // ================================= 保存 =================================
  scheduleSave() {
    this.saveState = 'pending';
    this.ui?.updateSaveStatus();
    clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => this.saveNow(), 420);
  }

  saveNow() {
    try {
      this.lastSaved = storage.saveDoc(this.state.doc);
      this.saveState = 'saved';
    } catch (e) {
      console.error(e);
      this.saveState = 'error';
      this.ui?.toast('本地保存失败，可能是存储空间不足', 'error');
    }
    this.ui?.updateSaveStatus();
  }

  // ================================= 节点 =================================
  addNode(type, x, y, opts = {}) {
    const node = createNode(type, x, y, opts);
    this.page().nodes.push(node);
    return node;
  }

  addNodeFromPalette(type, worldX, worldY) {
    const def = getShape(type);
    const w = def.defaultW || 140;
    const h = def.defaultH || 70;
    const settings = this.doc.settings;
    let x = worldX - w / 2;
    let y = worldY - h / 2;
    if (settings.snap) {
      x = snapToGrid(x, settings.gridSize);
      y = snapToGrid(y, settings.gridSize);
    }
    const node = this.addNode(type, x, y, { w, h });
    this.selectOnlyNode(node.id, false);
    this.commit('添加图形');
    this.render();
    this.ui.setHint(`已添加「${def.label}」· 双击图形编辑文字`);
  }

  addShapeAtCenter(type) {
    const center = this.renderer.canvasCenterWorld();
    this.addNodeFromPalette(type, center.x, center.y);
  }

  addEdge(sourceId, targetId, opts = {}) {
    const edge = createEdge(sourceId, targetId, opts);
    this.page().edges.push(edge);
    return edge;
  }

  deleteSelection() {
    const page = this.page();
    const sel = this.state.selection;
    if (!sel.nodes.size && !sel.edges.size) return;
    const nodeIds = new Set(sel.nodes);
    const edgeIds = new Set(sel.edges);
    const before = page.nodes.length + page.edges.length;

    page.nodes = page.nodes.filter((n) => !nodeIds.has(n.id));
    page.edges = page.edges.filter(
      (e) =>
        !edgeIds.has(e.id) &&
        !nodeIds.has(e.source.nodeId) &&
        !nodeIds.has(e.target.nodeId)
    );

    const removed = before - (page.nodes.length + page.edges.length);
    sel.nodes.clear();
    sel.edges.clear();
    if (removed > 0) {
      this.commit('删除元素');
      this.render();
      this.ui.setHint(`已删除 ${removed} 个元素`);
    }
  }

  // ================================ 剪贴板 ================================
  copySelection() {
    const page = this.page();
    const nodes = this.selectionNodes();
    const selectedEdges = this.selectionEdges();
    if (!nodes.length && !selectedEdges.length) return;

    const nodeIds = new Set(nodes.map((n) => n.id));
    const edges = page.edges.filter(
      (e) =>
        selectedEdges.some((se) => se.id === e.id) ||
        (nodeIds.has(e.source.nodeId) && nodeIds.has(e.target.nodeId))
    );

    this.state.clipboard = {
      nodes: deepClone(nodes),
      edges: deepClone(edges),
    };
    this.pasteCount = 0;
    this.ui.setHint(`已复制 ${nodes.length} 个图形、${edges.length} 条连线`);
  }

  cutSelection() {
    this.copySelection();
    this.deleteSelection();
    this.ui.setHint('已剪切到剪贴板');
  }

  insertClones(clip, dx, dy) {
    const page = this.page();
    const idMap = new Map();
    const newNodes = [];
    const newEdges = [];

    for (const raw of clip.nodes || []) {
      const n = deepClone(raw);
      const oldId = n.id;
      n.id = uid('node');
      idMap.set(oldId, n.id);
      n.x += dx;
      n.y += dy;
      page.nodes.push(n);
      newNodes.push(n);
    }

    const existingNodeIds = new Set(page.nodes.map((n) => n.id));
    for (const raw of clip.edges || []) {
      const src = idMap.get(raw.source.nodeId) || raw.source.nodeId;
      const tgt = idMap.get(raw.target.nodeId) || raw.target.nodeId;
      if (!existingNodeIds.has(src) || !existingNodeIds.has(tgt)) continue;
      const e = deepClone(raw);
      e.id = uid('edge');
      e.source.nodeId = src;
      e.target.nodeId = tgt;
      page.edges.push(e);
      newEdges.push(e);
    }

    this.state.selection.nodes = new Set(newNodes.map((n) => n.id));
    this.state.selection.edges = new Set(newEdges.map((e) => e.id));
    return { newNodes, newEdges };
  }

  pasteClipboard() {
    const clip = this.state.clipboard;
    if (!clip || (!clip.nodes?.length && !clip.edges?.length)) {
      this.ui.setHint('剪贴板为空');
      return;
    }
    this.pasteCount += 1;
    const offset = 28 * this.pasteCount;
    const { newNodes, newEdges } = this.insertClones(clip, offset, offset);
    if (!newNodes.length && !newEdges.length) {
      this.ui.setHint('没有可粘贴的内容');
      return;
    }
    this.commit('粘贴');
    this.render();
    this.ui.setHint(`已粘贴 ${newNodes.length} 个图形、${newEdges.length} 条连线`);
  }

  duplicateSelection() {
    const nodes = this.selectionNodes();
    const edges = this.selectionEdges();
    if (!nodes.length && !edges.length) return;
    const nodeIds = new Set(nodes.map((n) => n.id));
    const internal = this.page().edges.filter(
      (e) =>
        edges.some((se) => se.id === e.id) ||
        (nodeIds.has(e.source.nodeId) && nodeIds.has(e.target.nodeId))
    );
    const clip = { nodes, edges: internal };
    const { newNodes, newEdges } = this.insertClones(clip, 28, 28);
    this.commit('创建副本');
    this.render();
    this.ui.setHint(`已创建副本（${newNodes.length} 个图形）`);
  }

  // ================================ 对齐与层级 ================================
  alignSelection(mode) {
    const nodes = this.selectionNodes();
    if (nodes.length < 2) {
      this.ui.setHint('请选择至少两个图形后进行对齐');
      return;
    }
    const b = boundsOfNodes(nodes);
    for (const n of nodes) {
      switch (mode) {
        case 'left': n.x = b.x; break;
        case 'centerX': n.x = b.x + (b.w - n.w) / 2; break;
        case 'right': n.x = b.x + b.w - n.w; break;
        case 'top': n.y = b.y; break;
        case 'middleY': n.y = b.y + (b.h - n.h) / 2; break;
        case 'bottom': n.y = b.y + b.h - n.h; break;
        default: break;
      }
    }
    this.commit('对齐图形');
    this.render();
  }

  distributeSelection(dir) {
    const nodes = this.selectionNodes();
    if (nodes.length < 3) {
      this.ui.setHint('请选择至少三个图形后进行分布');
      return;
    }
    if (dir === 'h') {
      const sorted = [...nodes].sort((a, b) => a.x + a.w / 2 - (b.x + b.w / 2));
      const first = sorted[0].x + sorted[0].w / 2;
      const last = sorted[sorted.length - 1].x + sorted[sorted.length - 1].w / 2;
      const step = (last - first) / (sorted.length - 1);
      sorted.forEach((n, i) => {
        n.x = first + step * i - n.w / 2;
      });
    } else {
      const sorted = [...nodes].sort((a, b) => a.y + a.h / 2 - (b.y + b.h / 2));
      const first = sorted[0].y + sorted[0].h / 2;
      const last = sorted[sorted.length - 1].y + sorted[sorted.length - 1].h / 2;
      const step = (last - first) / (sorted.length - 1);
      sorted.forEach((n, i) => {
        n.y = first + step * i - n.h / 2;
      });
    }
    this.commit('分布图形');
    this.render();
  }

  bringToFront() {
    const page = this.page();
    const sel = this.state.selection.nodes;
    if (!sel.size) return;
    const selected = page.nodes.filter((n) => sel.has(n.id));
    const others = page.nodes.filter((n) => !sel.has(n.id));
    page.nodes = [...others, ...selected];
    this.commit('置于顶层');
    this.render();
  }

  sendToBack() {
    const page = this.page();
    const sel = this.state.selection.nodes;
    if (!sel.size) return;
    const selected = page.nodes.filter((n) => sel.has(n.id));
    const others = page.nodes.filter((n) => !sel.has(n.id));
    page.nodes = [...selected, ...others];
    this.commit('置于底层');
    this.render();
  }

  bringForward() {
    const page = this.page();
    const sel = this.state.selection.nodes;
    if (!sel.size) return;
    for (let i = page.nodes.length - 2; i >= 0; i--) {
      if (sel.has(page.nodes[i].id) && !sel.has(page.nodes[i + 1].id)) {
        [page.nodes[i], page.nodes[i + 1]] = [page.nodes[i + 1], page.nodes[i]];
      }
    }
    this.commit('上移一层');
    this.render();
  }

  sendBackward() {
    const page = this.page();
    const sel = this.state.selection.nodes;
    if (!sel.size) return;
    for (let i = 1; i < page.nodes.length; i++) {
      if (sel.has(page.nodes[i].id) && !sel.has(page.nodes[i - 1].id)) {
        [page.nodes[i], page.nodes[i - 1]] = [page.nodes[i - 1], page.nodes[i]];
      }
    }
    this.commit('下移一层');
    this.render();
  }

  reverseSelectedEdge() {
    const edges = this.selectionEdges();
    if (!edges.length) return;
    for (const e of edges) {
      const src = e.source;
      e.source = e.target;
      e.target = src;
      if (Array.isArray(e.waypoints)) e.waypoints.reverse();
      const sa = e.style.startArrow;
      e.style.startArrow = e.style.endArrow;
      e.style.endArrow = sa;
    }
    this.commit('反转连线方向');
    this.render();
  }

  resetSelectedWaypoints() {
    const edges = this.selectionEdges();
    if (!edges.length) return;
    for (const e of edges) e.waypoints = [];
    this.commit('重置连线折点');
    this.render();
  }

  // ================================= 视图 =================================
  zoomBy(factor, pivot) {
    const vp = this.page().viewport;
    const next = clamp(vp.zoom * factor, 0.1, 4);
    if (Math.abs(next - vp.zoom) < 0.0001) return;
    const rect = this.renderer.svgRect();
    let px;
    let py;
    if (pivot && Number.isFinite(pivot.clientX)) {
      px = pivot.clientX - rect.left;
      py = pivot.clientY - rect.top;
    } else {
      px = rect.width / 2;
      py = rect.height / 2;
    }
    const wx = (px - vp.x) / vp.zoom;
    const wy = (py - vp.y) / vp.zoom;
    vp.zoom = next;
    vp.x = px - wx * next;
    vp.y = py - wy * next;
    this.renderCanvas();
    this.ui.updateZoom();
    this.scheduleSave();
  }

  zoomIn() {
    this.zoomBy(1.2);
  }

  zoomOut() {
    this.zoomBy(1 / 1.2);
  }

  resetZoom() {
    const vp = this.page().viewport;
    const rect = this.renderer.svgRect();
    const cx = (rect.width / 2 - vp.x) / vp.zoom;
    const cy = (rect.height / 2 - vp.y) / vp.zoom;
    vp.zoom = 1;
    vp.x = rect.width / 2 - cx;
    vp.y = rect.height / 2 - cy;
    this.renderCanvas();
    this.ui.updateZoom();
    this.scheduleSave();
  }

  fitToContent(save = true) {
    const page = this.page();
    const vp = page.viewport;
    const rect = this.renderer.svgRect();
    if (rect.width < 2 || rect.height < 2) {
      requestAnimationFrame(() => this.fitToContent(save));
      return;
    }
    const content = pageContentBounds(page);
    if (!content) {
      vp.zoom = 1;
      vp.x = rect.width / 2;
      vp.y = rect.height / 2;
    } else {
      const pad = 90;
      const zoom = clamp(
        Math.min(
          (rect.width - pad * 2) / Math.max(1, content.w),
          (rect.height - pad * 2) / Math.max(1, content.h)
        ),
        0.1,
        2
      );
      vp.zoom = zoom;
      vp.x = rect.width / 2 - (content.x + content.w / 2) * zoom;
      vp.y = rect.height / 2 - (content.y + content.h / 2) * zoom;
    }
    this.renderCanvas();
    this.ui.updateZoom();
    if (save !== false) this.scheduleSave();
    this.ui.setHint('已适应画布');
  }

  toggleSetting(key) {
    const settings = this.doc.settings;
    settings[key] = !settings[key];
    this.renderCanvas();
    this.ui.updateToolrail();
    this.ui.updateInspector();
    this.scheduleSave();
    this.ui.setHint(
      key === 'grid'
        ? settings.grid
          ? '已显示网格'
          : '已隐藏网格'
        : settings.snap
        ? '已开启吸附对齐'
        : '已关闭吸附对齐'
    );
  }

  toggleTheme() {
    this.state.theme = this.state.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', this.state.theme);
    storage.saveTheme(this.state.theme);
    this.renderCanvas();
    this.ui.updateThemeButton();
    this.ui.updateInspector();
  }

  // ================================= 文字 =================================
  fitNodeToText(node) {
    const layout = this.renderer.layoutNodeText(node);
    const def = getShape(node.type);
    const scaleH = def.textScale?.h || 0.9;
    const verticalPad = node.type === 'text' ? 6 : 20;
    const needed =
      (layout.lines.length * layout.lineHeight) / Math.max(0.35, scaleH) + verticalPad;
    if (needed > node.h) node.h = Math.ceil(needed);
  }

  // ================================= 页面 =================================
  addPage() {
    const doc = this.doc;
    const page = createPage(`页面 ${doc.pages.length + 1}`);
    const rect = this.renderer.svgRect();
    page.viewport = { x: rect.width / 2, y: rect.height / 2, zoom: 1 };
    doc.pages.push(page);
    doc.activePageId = page.id;
    this.clearSelection(false);
    this.commit('新建页面');
    this.render();
    this.ui.setActivePanel('pages');
    this.ui.toast(`已新建「${page.name}」`, 'success');
  }

  switchPage(id) {
    const doc = this.doc;
    if (!doc.pages.some((p) => p.id === id) || id === doc.activePageId) return;
    doc.activePageId = id;
    this.clearSelection(false);
    this.scheduleSave();
    this.render();
    this.ui.setHint(`已切换到「${this.page().name}」`);
  }

  async deletePage(id) {
    const doc = this.doc;
    if (doc.pages.length <= 1) {
      this.ui.toast('至少需要保留一个页面', 'error');
      return;
    }
    const page = doc.pages.find((p) => p.id === id);
    if (!page) return;
    const ok = await this.ui.confirm(`确定删除页面「${page.name}」吗？此操作可以撤销。`, {
      title: '删除页面',
      confirmLabel: '删除',
      danger: true,
    });
    if (!ok) return;
    const index = doc.pages.findIndex((p) => p.id === id);
    doc.pages.splice(index, 1);
    if (doc.activePageId === id) {
      doc.activePageId = doc.pages[Math.min(index, doc.pages.length - 1)].id;
    }
    this.clearSelection(false);
    this.commit('删除页面');
    this.render();
    this.ui.toast('页面已删除', 'success');
  }

  renamePage(id, name) {
    const page = this.doc.pages.find((p) => p.id === id);
    if (!page) return;
    page.name = name;
    this.commit('重命名页面');
    this.ui.updatePageTitle();
    this.ui.updatePages();
    this.ui.updateInspector();
  }

  async clearPage() {
    const page = this.page();
    if (!page.nodes.length && !page.edges.length) {
      this.ui.setHint('当前页面已经是空的');
      return;
    }
    const ok = await this.ui.confirm('确定清空当前页面的所有图形和连线吗？此操作可以撤销。', {
      title: '清空页面',
      confirmLabel: '清空',
      danger: true,
    });
    if (!ok) return;
    page.nodes = [];
    page.edges = [];
    this.clearSelection(false);
    this.commit('清空页面');
    this.render();
    this.ui.toast('页面已清空', 'success');
  }

  async addTemplatePage(id) {
    const template = getTemplate(id);
    const doc = this.doc;
    const page = template.build();
    const current = this.page();
    let replacedEmpty = false;

    if (!current.nodes.length && !current.edges.length && doc.pages.length === 1) {
      page.id = current.id;
      page.viewport = { ...current.viewport };
      const idx = doc.pages.findIndex((p) => p.id === current.id);
      doc.pages[idx] = page;
      doc.activePageId = page.id;
      replacedEmpty = true;
    } else {
      doc.pages.push(page);
      doc.activePageId = page.id;
    }

    this.clearSelection(false);
    this.commit(replacedEmpty ? '应用模板' : '添加模板页面');
    this.render();
    this.ui.setActivePanel('pages');
    requestAnimationFrame(() => this.fitToContent());
    this.ui.toast(
      replacedEmpty ? `已应用模板「${template.name}」` : `已添加页面「${template.name}」`,
      'success'
    );
  }

  async newBlankDocument() {
    const hasContent = this.doc.pages.some(
      (p) => p.nodes.length || p.edges.length
    );
    if (hasContent) {
      const ok = await this.ui.confirm(
        '新建空白文档会替换当前文档。当前内容会先自动保存，此操作不可撤销。',
        { title: '新建空白文档', confirmLabel: '新建文档', danger: true }
      );
      if (!ok) return;
    }
    this.saveNow();
    const doc = createDoc(createPage('页面 1'));
    const rect = this.renderer.svgRect();
    doc.pages[0].viewport = { x: rect.width / 2, y: rect.height / 2, zoom: 1 };
    this.state.doc = doc;
    this.clearSelection(false);
    this.history.reset(this.snapshotDoc(), '新建文档');
    this.saveNow();
    this.render();
    this.ui.updateHistory();
    this.ui.toast('已新建空白文档', 'success');
  }

  replaceDocument(doc, label = '导入文档') {
    this.state.doc = normalizeDoc(doc);
    this.clearSelection(false);
    this.history.reset(this.snapshotDoc(), label);
    this.render();
    this.fitToContent();
    this.saveNow();
    this.ui.updateHistory();
  }

  // ================================ 导入导出 ================================
  importJSON() {
    this.dom.importFile.value = '';
    this.dom.importFile.click();
  }

  bindImport() {
    this.dom.importFile.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      try {
        const text = await readFileAsText(file);
        const raw = JSON.parse(text);
        const doc = normalizeDoc(raw.doc || raw);
        this.replaceDocument(doc, '导入文档');
        this.ui.toast(`已导入「${file.name}」`, 'success');
      } catch (err) {
        console.error(err);
        this.ui.toast(`导入失败：${err.message || 'JSON 格式不正确'}`, 'error');
      }
    });
  }

  exportJSON() {
    exportJSONDocument(this);
    this.ui.toast('JSON 源文件已导出', 'success');
  }

  exportSVG() {
    exportSVGDocument(this);
    this.ui.toast('SVG 矢量图已导出', 'success');
  }

  async exportPNG() {
    try {
      this.ui.setHint('正在生成 PNG…');
      await exportPNGDocument(this);
      this.ui.toast('PNG 已导出（2 倍清晰度）', 'success');
    } catch (err) {
      console.error(err);
      this.ui.toast(`导出 PNG 失败：${err.message}`, 'error');
    } finally {
      this.ui.setHint('就绪');
    }
  }

  printPage() {
    try {
      printDocument(this);
      this.ui.setHint('已打开打印窗口');
    } catch (err) {
      this.ui.toast(err.message, 'error');
    }
  }

  // ================================ 键盘 ================================
  moveSelection(dx, dy) {
    const nodes = this.selectionNodes();
    if (!nodes.length) return;
    for (const n of nodes) {
      n.x += dx;
      n.y += dy;
    }
    this.commit('微调位置');
    this.render();
  }

  bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      if (e.defaultPrevented) return;

      if (e.code === 'Space' && !isEditableElement(e.target)) {
        if (!this.interactions.spaceHeld) {
          e.preventDefault();
          this.interactions.setSpaceHeld(true);
        }
        return;
      }

      if (isEditableElement(e.target)) return;

      const mod = e.ctrlKey || e.metaKey;
      const key = e.key;
      const lower = key.toLowerCase();

      if (mod) {
        if (lower === 'z') {
          e.preventDefault();
          if (e.shiftKey) this.redo();
          else this.undo();
          return;
        }
        if (lower === 'y') { e.preventDefault(); this.redo(); return; }
        if (lower === 'c') { e.preventDefault(); this.copySelection(); return; }
        if (lower === 'x') { e.preventDefault(); this.cutSelection(); return; }
        if (lower === 'v') { e.preventDefault(); this.pasteClipboard(); return; }
        if (lower === 'd') { e.preventDefault(); this.duplicateSelection(); return; }
        if (lower === 'a') { e.preventDefault(); this.selectAll(); return; }
        if (lower === 's') {
          e.preventDefault();
          this.saveNow();
          this.ui.toast('文档已保存到本地', 'success');
          return;
        }
        if (lower === 'n') { e.preventDefault(); this.newBlankDocument(); return; }
        if (lower === 'e') { e.preventDefault(); this.exportPNG(); return; }
        if (key === '=' || key === '+') { e.preventDefault(); this.zoomIn(); return; }
        if (key === '-' || key === '_') { e.preventDefault(); this.zoomOut(); return; }
        if (key === '0') { e.preventDefault(); this.resetZoom(); return; }
        if (key === '1') { e.preventDefault(); this.fitToContent(); return; }
        if (key === ']') {
          e.preventDefault();
          if (e.shiftKey) this.bringToFront();
          else this.bringForward();
          return;
        }
        if (key === '[') {
          e.preventDefault();
          if (e.shiftKey) this.sendToBack();
          else this.sendBackward();
          return;
        }
        return;
      }

      if (lower === 'v') { this.setTool('select'); return; }
      if (lower === 'h') { this.setTool('pan'); return; }
      if (lower === 'c') { this.setTool('connect'); return; }
      if (lower === 't') { this.setTool('text'); return; }

      if (key === 'Delete' || key === 'Backspace') {
        e.preventDefault();
        this.deleteSelection();
        return;
      }

      if (key === 'Escape') {
        this.interactions.cancelActive();
        this.clearSelection(true);
        return;
      }

      if (key === 'F2' || key === 'Enter') {
        const nodes = this.selectionNodes();
        const edges = this.selectionEdges();
        if (nodes.length === 1) {
          e.preventDefault();
          this.interactions.beginNodeTextEdit(nodes[0]);
        } else if (edges.length === 1) {
          e.preventDefault();
          this.interactions.beginEdgeLabelEdit(edges[0]);
        }
        return;
      }

      if (key.startsWith('Arrow')) {
        if (!this.state.selection.nodes.size) return;
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        if (key === 'ArrowUp') this.moveSelection(0, -step);
        else if (key === 'ArrowDown') this.moveSelection(0, step);
        else if (key === 'ArrowLeft') this.moveSelection(-step, 0);
        else if (key === 'ArrowRight') this.moveSelection(step, 0);
        return;
      }

      if (key === '=' || key === '+') { this.zoomIn(); return; }
      if (key === '-' || key === '_') { this.zoomOut(); return; }
      if (key === '0') { this.resetZoom(); return; }
      if (key === '1') { this.fitToContent(); return; }
      if (key === '/') { e.preventDefault(); this.ui.focusSearch(); return; }
      if (key === '?') { e.preventDefault(); this.ui.openHelpDialog(); return; }
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') this.interactions.setSpaceHeld(false);
    });

    window.addEventListener('blur', () => {
      this.interactions.setSpaceHeld(false);
    });
  }

  bindLifecycle() {
    window.addEventListener('beforeunload', () => {
      try {
        storage.saveDoc(this.state.doc);
      } catch (e) {
        /* ignore */
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        try {
          storage.saveDoc(this.state.doc);
        } catch (e) {
          /* ignore */
        }
      }
    });
    window.addEventListener('resize', () => {
      if (this.interactions.editing) this.interactions.finishTextEdit(true);
      if (this._raf) return;
      this._raf = requestAnimationFrame(() => {
        this._raf = null;
        this.renderCanvas();
      });
    });
  }
}

window.__FLOWFORGE__ = new App();
