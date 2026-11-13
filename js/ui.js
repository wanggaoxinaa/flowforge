/* 界面层：菜单、工具栏、图形库、属性面板、页面、弹窗、Toast */

import { SHAPE_CATEGORIES, SHAPES, getShape, shapePreview } from './shapes.js';
import { TEMPLATES } from './templates.js';
import { boundsOfNodes, buildEdgeGeometry } from './geometry.js';
import { FONT_STACK } from './model.js';
import { ARROW_OPTIONS } from './renderer.js';
import {
  escapeHtml,
  escapeXml,
  shortcutMod,
  formatTime,
  clamp,
} from './utils.js';

const ICONS = {
  cursor: '<path d="M5 3l13.5 8.6-6.1 1.5L9.3 20 5 3z"/>',
  pan: '<path d="M12 2v20M2 12h20M8 6l4-4 4 4M8 18l4 4 4-4M6 8l-4 4 4 4M18 8l4 4-4 4"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l2-2a5 5 0 0 0-7.07-7.07l-1.1 1.1M14 11a5 5 0 0 0-7.54-.54l-2 2a5 5 0 0 0 7.07 7.07l1.1-1.1"/>',
  text: '<path d="M5 5h14M12 5v14M8 19h8"/>',
  undo: '<path d="M9 14L4 9l5-5M4 9h9a6 6 0 1 1 0 12H7"/>',
  redo: '<path d="M15 14l5-5-5-5M20 9h-9a6 6 0 1 0 0 12h6"/>',
  'zoom-in': '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35M8 11h6M11 8v6"/>',
  'zoom-out': '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35M8 11h6"/>',
  fit: '<path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3"/>',
  grid: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/>',
  snap: '<path d="M4 4l7 16 2.5-6.5L20 11z"/><path d="M14 14l5 5"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v5M14 11v5"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
  duplicate: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3M14 11v6M11 14h6"/>',
  front: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3"/>',
  back: '<rect x="4" y="4" width="11" height="11" rx="2"/><path d="M9 20h9a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4 7 7 0 0 0 20 14.5z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  'chevron-down': '<path d="M6 9l6 6 6-6"/>',
  'file-plus': '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5M12 12v6M9 15h6"/>',
  folder: '<path d="M3 7a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/>',
  save: '<path d="M5 3h11l5 5v13H3V3h2zM8 3v6h8V3M7 21v-7h10v7"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>',
  json: '<path d="M9 4H7a2 2 0 0 0-2 2v4a2 2 0 0 1-2 2 2 2 0 0 1 2 2v4a2 2 0 0 0 2 2h2M15 4h2a2 2 0 0 1 2 2v4a2 2 0 0 0 2 2 2 2 0 0 0-2 2v4a2 2 0 0 1-2 2h-2"/>',
  print: '<path d="M6 9V3h12v6M6 18H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2"/><rect x="6" y="14" width="12" height="7"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.6 2.3c-.7.4-1.1 1-1.1 1.8v.4M12 17h.01"/>',
  keyboard: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M6 13h.01M18 13h.01M8 16h8"/>',
  template: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 9v12"/>',
  page: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5M8 13h8M8 17h5"/>',
  'align-left': '<path d="M4 3v18M8 7h12M8 12h8M8 17h10"/>',
  'align-center': '<path d="M12 3v18M6 7h12M8 12h8M7 17h10"/>',
  'align-right': '<path d="M20 3v18M4 7h12M8 12h8M6 17h10"/>',
  'align-top': '<path d="M3 4h18M7 8v12M12 8v8M17 8v10"/>',
  'align-middle': '<path d="M3 12h18M7 6v12M12 8v8M17 5v14"/>',
  'align-bottom': '<path d="M3 20h18M7 4v12M12 8v8M17 6v10"/>',
  'distribute-h': '<path d="M4 4v16M20 4v16M8 8v8M16 8v8"/>',
  'distribute-v': '<path d="M4 4h16M4 20h16M8 8h8M8 16h8"/>',
  delete: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
  shortcut: '<path d="M9 9h6v6H9zM5 9h.01M19 9h.01M5 15h.01M19 15h.01M9 5h6M9 19h6"/>',
  check: '<path d="M20 6L9 17l-5-5"/>',
  sparkle: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 17l.8 2.2L22 20l-2.2.8L19 23l-.8-2.2L16 20l2.2-.8z"/>',
  center: '<circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
  reverse: '<path d="M4 7h13M13 3l4 4-4 4M20 17H7M11 13l-4 4 4 4"/>',
  reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
};

function I(name, size = 16, extra = '') {
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${extra} aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

const M = shortcutMod;

function colorValue(c) {
  if (typeof c === 'string' && /^#[0-9a-f]{6}/i.test(c)) return c.slice(0, 7);
  return '#ffffff';
}

function colorLabel(c) {
  if (!c || c === 'none' || c === 'transparent') return '透明';
  return String(c).slice(0, 7).toUpperCase();
}

function templatePreview(page) {
  const W = 240;
  const H = 126;
  if (!page.nodes.length) {
    return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
      <rect x="58" y="31" width="124" height="64" rx="8" fill="none" stroke="#94a3b8"
        stroke-width="1.4" stroke-dasharray="5 4"/>
      <path d="M120 51v24M108 63h24" stroke="#94a3b8" stroke-width="1.6" stroke-linecap="round"/>
    </svg>`;
  }
  const b = boundsOfNodes(page.nodes);
  const pad = 14;
  const sc = Math.min((W - pad * 2) / Math.max(40, b.w), (H - pad * 2) / Math.max(30, b.h));
  const ox = W / 2 - (b.x + b.w / 2) * sc;
  const oy = H / 2 - (b.y + b.h / 2) * sc;
  const nodeMap = new Map(page.nodes.map((n) => [n.id, n]));
  let edges = '';
  for (const e of page.edges) {
    const geo = buildEdgeGeometry(e, nodeMap);
    if (!geo) continue;
    const d = geo.points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${(p.x * sc + ox).toFixed(1)} ${(p.y * sc + oy).toFixed(1)}`)
      .join(' ');
    edges += `<path d="${d}" fill="none" stroke="${e.style.stroke || '#94a3b8'}" stroke-width="1" opacity=".7"/>`;
  }
  let nodes = '';
  for (const n of page.nodes) {
    const fill = n.style.fill && n.style.fill !== 'none' ? n.style.fill : 'none';
    nodes += `<rect x="${(n.x * sc + ox).toFixed(1)}" y="${(n.y * sc + oy).toFixed(1)}"
      width="${Math.max(1, n.w * sc).toFixed(1)}" height="${Math.max(1, n.h * sc).toFixed(1)}"
      rx="${n.type === 'ellipse' || n.type === 'circle' ? '50%' : '2'}"
      fill="${fill}" stroke="${n.style.stroke && n.style.stroke !== 'none' ? n.style.stroke : '#94a3b8'}"
      stroke-width="1.1"/>`;
  }
  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${W}" height="${H}" fill="transparent"/>
    ${edges}${nodes}
  </svg>`;
}

export class UI {
  constructor(app) {
    this.app = app;
    this.dom = {
      menubar: document.getElementById('menubar'),
      headerActions: document.getElementById('header-actions'),
      toolrail: document.getElementById('toolrail'),
      shapeGroups: document.getElementById('shape-groups'),
      shapeSearch: document.getElementById('shape-search'),
      searchIcon: document.getElementById('search-icon'),
      pageList: document.getElementById('page-list'),
      addPage: document.getElementById('add-page'),
      inspectorBody: document.getElementById('inspector-body'),
      deselectBtn: document.getElementById('deselect-btn'),
      pageTitle: document.getElementById('page-title'),
      zoomControls: document.getElementById('zoom-controls'),
      statusCounts: document.getElementById('status-counts'),
      statusSave: document.getElementById('status-save'),
      statusHint: document.getElementById('status-hint'),
      statusPos: document.getElementById('status-pos'),
      statusZoom: document.getElementById('status-zoom'),
      titleStatus: document.getElementById('title-status'),
      titleStatusText: document.getElementById('title-status-text'),
      contextMenu: document.getElementById('context-menu'),
      toastStack: document.getElementById('toast-stack'),
      modalRoot: document.getElementById('modal-root'),
      importFile: document.getElementById('import-file'),
      minimap: document.getElementById('minimap'),
      sidebar: document.getElementById('sidebar'),
    };
    this.activePopup = null;
    this.contextMenuOpen = false;
    this.ctxActions = [];
    this.activePanel = 'shapes';
    this._outsideBound = false;
  }

  build() {
    this.dom.searchIcon.innerHTML = I('search', 14);
    this.buildMenus();
    this.buildHeaderActions();
    this.buildToolrail();
    this.buildPalette();
    this.buildZoomControls();
    this.bindGlobal();
    this.bindSidebar();
    this.bindPages();
    this.bindPageTitle();
    this.bindInspector();
    this.updateThemeButton();
    this.sync();
  }

  // =============================== 全局事件 ===============================
  bindGlobal() {
    if (this._outsideBound) return;
    this._outsideBound = true;
    document.addEventListener('pointerdown', (e) => {
      if (
        this.activePopup &&
        !this.activePopup.el.contains(e.target) &&
        !this.activePopup.anchor.contains(e.target)
      ) {
        this.closeMenus();
      }
      if (this.contextMenuOpen && !this.dom.contextMenu.contains(e.target)) {
        this.hideContextMenu();
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.closeMenus();
        this.hideContextMenu();
      }
    });
    window.addEventListener('resize', () => {
      this.closeMenus();
      this.hideContextMenu();
    });
    window.addEventListener('scroll', () => this.closeMenus(), true);
  }

  bindSidebar() {
    const tabs = this.dom.sidebar.querySelectorAll('.sidebar-tab');
    const panels = this.dom.sidebar.querySelectorAll('.sidebar-panel');
    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        this.activePanel = tab.dataset.panel;
        tabs.forEach((t) => t.classList.toggle('active', t === tab));
        panels.forEach((p) =>
          p.classList.toggle('hidden', p.dataset.panelBody !== this.activePanel)
        );
      });
    });
    this.dom.shapeSearch.addEventListener('input', () => {
      this.filterPalette(this.dom.shapeSearch.value);
    });
  }

  setActivePanel(panel) {
    this.activePanel = panel;
    this.dom.sidebar.querySelectorAll('.sidebar-tab').forEach((t) => {
      t.classList.toggle('active', t.dataset.panel === panel);
    });
    this.dom.sidebar.querySelectorAll('.sidebar-panel').forEach((p) => {
      p.classList.toggle('hidden', p.dataset.panelBody !== panel);
    });
  }

  focusSearch() {
    this.setActivePanel('shapes');
    this.dom.shapeSearch.focus();
    this.dom.shapeSearch.select();
  }

  // ================================= 菜单 =================================
  getMenuDefs() {
    const a = this.app;
    return {
      file: [
        { icon: 'file-plus', label: '新建空白文档', shortcut: `${M}+N`, action: () => a.newBlankDocument() },
        { icon: 'template', label: '从模板添加页面…', action: () => this.openTemplateDialog() },
        { sep: true },
        { icon: 'folder', label: '导入 JSON…', action: () => a.importJSON() },
        { icon: 'save', label: '保存到本地', shortcut: `${M}+S`, action: () => { a.saveNow(); this.toast('文档已保存到本地', 'success'); } },
        { icon: 'json', label: '导出 JSON', action: () => a.exportJSON() },
        { icon: 'image', label: '导出 SVG', action: () => a.exportSVG() },
        { icon: 'download', label: '导出 PNG', action: () => a.exportPNG() },
        { sep: true },
        { icon: 'print', label: '打印…', action: () => a.printPage() },
      ],
      edit: [
        { icon: 'undo', label: '撤销', shortcut: `${M}+Z`, action: () => a.undo() },
        { icon: 'redo', label: '重做', shortcut: `${M}+Shift+Z`, action: () => a.redo() },
        { sep: true },
        { icon: 'copy', label: '剪切', shortcut: `${M}+X`, action: () => a.cutSelection() },
        { icon: 'copy', label: '复制', shortcut: `${M}+C`, action: () => a.copySelection() },
        { icon: 'copy', label: '粘贴', shortcut: `${M}+V`, action: () => a.pasteClipboard() },
        { icon: 'duplicate', label: '创建副本', shortcut: `${M}+D`, action: () => a.duplicateSelection() },
        { icon: 'trash', label: '删除', shortcut: 'Delete', danger: true, action: () => a.deleteSelection() },
        { sep: true },
        { icon: 'check', label: '全选', shortcut: `${M}+A`, action: () => a.selectAll() },
      ],
      view: [
        { icon: 'zoom-in', label: '放大', shortcut: `${M}+=`, action: () => a.zoomIn() },
        { icon: 'zoom-out', label: '缩小', shortcut: `${M}+-`, action: () => a.zoomOut() },
        { icon: 'fit', label: '适应画布', shortcut: '1', action: () => a.fitToContent() },
        { icon: 'center', label: '实际大小', shortcut: '0', action: () => a.resetZoom() },
        { sep: true },
        {
          icon: 'grid',
          label: `${a.doc.settings.grid ? '隐藏' : '显示'}网格`,
          action: () => a.toggleSetting('grid'),
        },
        {
          icon: 'snap',
          label: `${a.doc.settings.snap ? '关闭' : '开启'}吸附`,
          action: () => a.toggleSetting('snap'),
        },
        { icon: a.state.theme === 'dark' ? 'sun' : 'moon', label: '切换主题', action: () => a.toggleTheme() },
      ],
      arrange: [
        { icon: 'front', label: '置于顶层', shortcut: `${M}+Shift+]`, action: () => a.bringToFront() },
        { icon: 'up', label: '上移一层', shortcut: `${M}+]`, action: () => a.bringForward() },
        { icon: 'down', label: '下移一层', shortcut: `${M}+[`, action: () => a.sendBackward() },
        { icon: 'back', label: '置于底层', shortcut: `${M}+Shift+[`, action: () => a.sendToBack() },
        { sep: true },
        { icon: 'align-left', label: '左对齐', action: () => a.alignSelection('left') },
        { icon: 'align-center', label: '水平居中', action: () => a.alignSelection('centerX') },
        { icon: 'align-right', label: '右对齐', action: () => a.alignSelection('right') },
        { icon: 'align-top', label: '顶端对齐', action: () => a.alignSelection('top') },
        { icon: 'align-middle', label: '垂直居中', action: () => a.alignSelection('middleY') },
        { icon: 'align-bottom', label: '底端对齐', action: () => a.alignSelection('bottom') },
        { sep: true },
        { icon: 'distribute-h', label: '水平分布', action: () => a.distributeSelection('h') },
        { icon: 'distribute-v', label: '垂直分布', action: () => a.distributeSelection('v') },
      ],
      help: [
        { icon: 'keyboard', label: '键盘快捷键', shortcut: '?', action: () => this.openHelpDialog() },
        { icon: 'help', label: '关于 FlowForge', action: () => this.openAboutDialog() },
      ],
    };
  }

  buildMenus() {
    const menus = [
      ['file', '文件'],
      ['edit', '编辑'],
      ['view', '视图'],
      ['arrange', '排列'],
      ['help', '帮助'],
    ];
    this.dom.menubar.innerHTML = menus
      .map(
        ([key, label]) =>
          `<div class="menu-wrap" data-menu-wrap="${key}"><button class="menu-btn" data-menu-btn="${key}">${label}</button></div>`
      )
      .join('');
    this.dom.menubar.querySelectorAll('[data-menu-btn]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const key = btn.dataset.menuBtn;
        if (this.activePopup?.anchor === btn) {
          this.closeMenus();
          return;
        }
        this.showMenuFor(btn, this.getMenuDefs()[key]);
      });
    });
  }

  buildHeaderActions() {
    this.dom.headerActions.innerHTML = `
      <button class="icon-btn" data-action="undo" title="撤销 (${M}+Z)">${I('undo', 17)}</button>
      <button class="icon-btn" data-action="redo" title="重做 (${M}+Shift+Z)">${I('redo', 17)}</button>
      <div class="header-divider"></div>
      <button class="icon-btn" data-action="theme" title="切换浅色 / 深色主题">${I('moon', 17)}</button>
      <button class="btn-export" data-action="export" title="导出图表">
        ${I('download', 15)}<span>导出</span>
      </button>`;

    this.dom.headerActions.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      if (action === 'undo') this.app.undo();
      else if (action === 'redo') this.app.redo();
      else if (action === 'theme') this.app.toggleTheme();
      else if (action === 'export') {
        if (this.activePopup?.anchor === btn) this.closeMenus();
        else this.showMenuFor(btn, [
          { icon: 'image', label: '导出 PNG（2 倍清晰度）', action: () => this.app.exportPNG() },
          { icon: 'image', label: '导出 SVG 矢量图', action: () => this.app.exportSVG() },
          { icon: 'json', label: '导出 JSON 源文件', action: () => this.app.exportJSON() },
          { sep: true },
          { icon: 'print', label: '打印当前页面…', action: () => this.app.printPage() },
        ]);
      }
    });
  }

  renderMenuItems(items) {
    return items
      .map((item, i) => {
        if (item.sep) return '<div class="menu-sep"></div>';
        return `<button class="menu-item ${item.danger ? 'danger' : ''}" data-menu-index="${i}" ${
          item.disabled ? 'disabled' : ''
        }>
          <span class="mi-icon">${item.icon ? I(item.icon, 16) : ''}</span>
          <span>${escapeHtml(item.label)}</span>
          ${item.shortcut ? `<span class="mi-shortcut">${escapeHtml(item.shortcut)}</span>` : ''}
        </button>`;
      })
      .join('');
  }

  showMenuFor(anchor, items) {
    this.closeMenus();
    const popup = document.createElement('div');
    popup.className = 'menu-popup';
    popup.style.position = 'fixed';
    popup.style.zIndex = '600';
    popup.innerHTML = this.renderMenuItems(items);
    document.body.appendChild(popup);

    const r = anchor.getBoundingClientRect();
    let left = r.left;
    let top = r.bottom + 6;
    const pr = popup.getBoundingClientRect();
    if (left + pr.width > window.innerWidth - 8) left = window.innerWidth - pr.width - 8;
    if (top + pr.height > window.innerHeight - 8) top = Math.max(8, r.top - pr.height - 6);
    popup.style.left = `${Math.max(8, left)}px`;
    popup.style.top = `${Math.max(8, top)}px`;

    popup.querySelectorAll('[data-menu-index]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = items[Number(btn.dataset.menuIndex)];
        this.closeMenus();
        try {
          item?.action?.();
        } catch (err) {
          console.error(err);
          this.toast(err.message || '操作失败', 'error');
        }
      });
    });

    anchor.parentElement?.classList.add('open');
    this.activePopup = { el: popup, anchor };
  }

  closeMenus() {
    if (this.activePopup) {
      this.activePopup.el.remove();
      this.activePopup.anchor.parentElement?.classList.remove('open');
      this.activePopup = null;
    }
  }

  // ================================ 工具栏 ================================
  buildToolrail() {
    const tools = [
      ['select', 'cursor', '选择工具', 'V'],
      ['pan', 'pan', '平移工具', 'H'],
      ['connect', 'link', '连线工具', 'C'],
      ['text', 'text', '文本工具', 'T'],
    ];
    this.dom.toolrail.innerHTML =
      tools
        .map(
          ([tool, icon, label, key]) =>
            `<button class="tool-btn" data-tool="${tool}" data-tooltip="${label} (${key})" title="${label} (${key})">${I(icon, 18)}</button>`
        )
        .join('') +
      `<div class="tool-sep"></div>
       <button class="tool-btn" data-quick="grid" data-tooltip="显示/隐藏网格" title="显示/隐藏网格">${I('grid', 17)}</button>
       <button class="tool-btn" data-quick="fit" data-tooltip="适应画布 (1)" title="适应画布 (1)">${I('fit', 17)}</button>`;

    this.dom.toolrail.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tool]');
      if (btn) {
        this.app.setTool(btn.dataset.tool);
        return;
      }
      const quick = e.target.closest('[data-quick]');
      if (quick) {
        if (quick.dataset.quick === 'grid') this.app.toggleSetting('grid');
        else if (quick.dataset.quick === 'fit') this.app.fitToContent();
      }
    });
  }

  // ================================ 图形库 ================================
  buildPalette() {
    this.dom.shapeGroups.innerHTML = SHAPE_CATEGORIES.map((cat) => {
      const items = cat.shapes
        .map((key) => {
          const def = SHAPES[key];
          if (!def) return '';
          const search = `${def.label} ${key} ${cat.label}`.toLowerCase();
          return `<button class="shape-item" draggable="true" data-shape="${key}"
            data-search="${escapeXml(search)}" title="${escapeXml(def.label)}">
            <span class="shape-thumb">${shapePreview(key)}</span>
            <span class="shape-name">${escapeHtml(def.label)}</span>
          </button>`;
        })
        .join('');
      return `<div class="shape-group" data-category="${cat.id}">
        <div class="shape-group-head">${escapeHtml(cat.label)}</div>
        <div class="shape-grid">${items}</div>
      </div>`;
    }).join('') + '<div class="palette-empty hidden">没有找到匹配的图形</div>';

    this.dom.shapeGroups.addEventListener('click', (e) => {
      const item = e.target.closest('.shape-item');
      if (!item) return;
      this.app.addShapeAtCenter(item.dataset.shape);
    });

    this.dom.shapeGroups.addEventListener('dragstart', (e) => {
      const item = e.target.closest('.shape-item');
      if (!item) return;
      item.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'copy';
      e.dataTransfer.setData('application/x-flowforge-shape', item.dataset.shape);
      e.dataTransfer.setData('text/plain', item.dataset.shape);
    });
    this.dom.shapeGroups.addEventListener('dragend', (e) => {
      const item = e.target.closest('.shape-item');
      item?.classList.remove('dragging');
    });
  }

  filterPalette(query) {
    const q = query.trim().toLowerCase();
    let total = 0;
    this.dom.shapeGroups.querySelectorAll('.shape-group').forEach((group) => {
      let visible = 0;
      group.querySelectorAll('.shape-item').forEach((item) => {
        const match = !q || item.dataset.search.includes(q);
        item.classList.toggle('hidden', !match);
        if (match) visible++;
      });
      group.classList.toggle('hidden', visible === 0);
      total += visible;
    });
    this.dom.shapeGroups.querySelector('.palette-empty')?.classList.toggle('hidden', total > 0);
  }

  // ================================= 页面 =================================
  bindPages() {
    this.dom.addPage.addEventListener('click', () => this.app.addPage());
    this.dom.pageList.addEventListener('click', (e) => {
      const del = e.target.closest('.page-delete');
      const item = e.target.closest('.page-item');
      if (!item) return;
      const id = item.dataset.page;
      if (del) {
        e.stopPropagation();
        this.app.deletePage(id);
      } else {
        this.app.switchPage(id);
      }
    });
    this.dom.pageList.addEventListener('dblclick', (e) => {
      const nameEl = e.target.closest('.page-name');
      if (!nameEl) return;
      const item = nameEl.closest('.page-item');
      this.startPageRename(item);
    });
  }

  startPageRename(item) {
    if (!item || item.querySelector('.page-rename-input')) return;
    const page = this.app.doc.pages.find((p) => p.id === item.dataset.page);
    if (!page) return;
    const nameEl = item.querySelector('.page-name');
    const old = page.name;
    const input = document.createElement('input');
    input.className = 'page-rename-input';
    input.value = old;
    nameEl.replaceWith(input);
    input.focus();
    input.select();
    let done = false;
    const finish = (commit) => {
      if (done) return;
      done = true;
      const value = input.value.trim() || old;
      if (commit && value !== old) {
        this.app.renamePage(page.id, value);
      } else {
        this.updatePages();
      }
    };
    input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') finish(true);
      else if (e.key === 'Escape') finish(false);
    });
    input.addEventListener('blur', () => finish(true));
    input.addEventListener('pointerdown', (e) => e.stopPropagation());
  }

  updatePages() {
    const doc = this.app.doc;
    this.dom.pageList.innerHTML = doc.pages
      .map((page) => {
        const active = page.id === doc.activePageId;
        return `<div class="page-item ${active ? 'active' : ''}" data-page="${page.id}">
          <span class="page-icon">${I('page', 14)}</span>
          <div class="page-meta">
            <div class="page-name">${escapeHtml(page.name)}</div>
            <div class="page-sub">${page.nodes.length} 图形 · ${page.edges.length} 连线</div>
          </div>
          ${
            doc.pages.length > 1
              ? `<button class="page-delete" title="删除页面">${I('close', 12)}</button>`
              : ''
          }
        </div>`;
      })
      .join('');
  }

  // ================================ 页标题 ================================
  bindPageTitle() {
    const input = this.dom.pageTitle;
    const commit = () => {
      const value = input.value.trim() || '未命名页面';
      const page = this.app.page();
      if (value !== page.name) {
        page.name = value;
        this.app.commit('重命名页面');
        this.updatePages();
      }
      input.value = value;
    };
    input.addEventListener('change', commit);
    input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        input.blur();
      } else if (e.key === 'Escape') {
        input.value = this.app.page().name;
        input.blur();
      }
    });
  }

  updatePageTitle() {
    const input = this.dom.pageTitle;
    if (document.activeElement !== input) input.value = this.app.page().name;
  }

  // ================================ 缩放控件 ================================
  buildZoomControls() {
    this.dom.zoomControls.innerHTML = `
      <button class="zoom-btn" data-zoom="out" title="缩小 (${M}+-)">${I('zoom-out', 15)}</button>
      <button class="zoom-btn zoom-value" data-zoom="reset" title="实际大小 (0)">100%</button>
      <button class="zoom-btn" data-zoom="in" title="放大 (${M}+=)">${I('zoom-in', 15)}</button>
      <div class="zoom-sep"></div>
      <button class="zoom-btn" data-zoom="fit" title="适应画布 (1)">${I('fit', 15)}</button>`;
    this.dom.zoomControls.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-zoom]');
      if (!btn) return;
      const z = btn.dataset.zoom;
      if (z === 'in') this.app.zoomIn();
      else if (z === 'out') this.app.zoomOut();
      else if (z === 'fit') this.app.fitToContent();
      else if (z === 'reset') this.app.resetZoom();
    });
  }

  updateZoom() {
    const pct = Math.round(this.app.page().viewport.zoom * 100);
    const el = this.dom.zoomControls.querySelector('.zoom-value');
    if (el) el.textContent = `${pct}%`;
    this.dom.statusZoom.textContent = `${pct}%`;
  }

  // ================================ 属性面板 ================================
  bindInspector() {
    this.dom.deselectBtn.addEventListener('click', () => this.app.clearSelection(true));

    this.dom.inspectorBody.addEventListener('input', (e) => {
      const el = e.target;
      if (el.dataset.prop) this.applyProp(el.dataset.prop, el, false);
      else if (el.dataset.pageProp) this.applyPageProp(el.dataset.pageProp, el, false);
    });

    this.dom.inspectorBody.addEventListener('change', (e) => {
      const el = e.target;
      if (el.dataset.prop) this.applyProp(el.dataset.prop, el, true);
      else if (el.dataset.pageProp) this.applyPageProp(el.dataset.pageProp, el, true);
    });

    this.dom.inspectorBody.addEventListener('click', (e) => {
      const align = e.target.closest('[data-align]');
      if (align) {
        this.app.alignSelection(align.dataset.align, true);
        return;
      }
      const dist = e.target.closest('[data-distribute]');
      if (dist) {
        this.app.distributeSelection(dist.dataset.distribute, true);
        return;
      }
      const z = e.target.closest('[data-z]');
      if (z) {
        const map = {
          front: () => this.app.bringToFront(true),
          up: () => this.app.bringForward(true),
          down: () => this.app.sendBackward(true),
          back: () => this.app.sendToBack(true),
        };
        map[z.dataset.z]?.();
        return;
      }
      const toggle = e.target.closest('[data-style-toggle]');
      if (toggle) {
        this.toggleStyle(toggle.dataset.styleToggle);
        return;
      }
      const ta = e.target.closest('[data-text-align]');
      if (ta) {
        this.setNodeProp('align', ta.dataset.textAlign);
        return;
      }
      const va = e.target.closest('[data-valign]');
      if (va) {
        this.setNodeProp('verticalAlign', va.dataset.valign);
        return;
      }
      const action = e.target.closest('[data-action-btn]');
      if (action) {
        this.runInspectorAction(action.dataset.actionBtn);
        return;
      }
      const pageAction = e.target.closest('[data-page-action]');
      if (pageAction) {
        this.runPageAction(pageAction.dataset.pageAction);
      }
    });
  }

  setNodeProp(key, value) {
    const nodes = this.app.selectionNodes();
    if (!nodes.length) return;
    for (const n of nodes) n.style[key] = value;
    this.app.commit('修改文字样式');
    this.app.render();
  }

  toggleStyle(prop) {
    const nodes = this.app.selectionNodes();
    if (!nodes.length) return;
    for (const n of nodes) {
      if (prop === 'fontWeight') {
        const bold = String(n.style.fontWeight) === '700' || n.style.fontWeight === 'bold';
        n.style.fontWeight = bold ? 'normal' : '700';
      } else if (prop === 'fontStyle') {
        n.style.fontStyle = n.style.fontStyle === 'italic' ? 'normal' : 'italic';
      } else if (prop === 'textDecoration') {
        n.style.textDecoration = n.style.textDecoration === 'underline' ? 'none' : 'underline';
      }
    }
    this.app.commit('修改文字样式');
    this.app.render();
  }

  runInspectorAction(action) {
    const a = this.app;
    switch (action) {
      case 'duplicate': a.duplicateSelection(); break;
      case 'delete': a.deleteSelection(); break;
      case 'deselect': a.clearSelection(true); break;
      case 'reverse-edge': a.reverseSelectedEdge(); break;
      case 'reset-waypoints': a.resetSelectedWaypoints(); break;
      case 'fit': a.fitToContent(); break;
      case 'templates': this.openTemplateDialog(); break;
      case 'help': this.openHelpDialog(); break;
      case 'clear-page': a.clearPage(); break;
      case 'copy': a.copySelection(); break;
      case 'paste': a.pasteClipboard(); break;
    }
  }

  runPageAction(action) {
    if (action === 'fit') this.app.fitToContent();
    else if (action === 'templates') this.openTemplateDialog();
    else if (action === 'help') this.openHelpDialog();
    else if (action === 'clear') this.app.clearPage();
  }

  applyProp(prop, el, isCommit) {
    const a = this.app;
    const nodes = a.selectionNodes();
    const edges = a.selectionEdges();
    let value;
    if (el.type === 'checkbox') value = el.checked;
    else if (el.type === 'number' || el.type === 'range') value = Number(el.value);
    else value = el.value;

    let label = '修改样式';

    if (prop === 'text') {
      if (nodes[0]) {
        nodes[0].text = value;
        if (isCommit) a.fitNodeToText(nodes[0]);
      }
      label = '编辑文字';
    } else if (prop === 'type') {
      for (const n of nodes) n.type = value;
      label = '更改形状';
    } else if (prop === 'label') {
      for (const e of edges) e.label = value;
      label = '编辑连线文字';
    } else if (prop === 'routing') {
      for (const e of edges) e.routing = value;
      label = '更改连线路由';
    } else if (prop === 'x' || prop === 'y' || prop === 'w' || prop === 'h') {
      const n = nodes[0];
      if (n) {
        if (prop === 'w') n.w = Math.max(20, value);
        else if (prop === 'h') n.h = Math.max(20, value);
        else n[prop] = value;
      }
      label = '调整位置与大小';
    } else if (prop.startsWith('style.')) {
      const field = prop.slice(6);
      if (field === 'transparent') {
        for (const n of nodes) {
          n.style.fill = value ? 'none' : n.style.fill === 'none' ? '#dae8fc' : n.style.fill;
        }
      } else if (field === 'opacityPct') {
        const v = clamp(value / 100, 0.05, 1);
        for (const n of nodes) n.style.opacity = v;
        for (const e of edges) e.style.opacity = v;
        const out = el.closest('.field')?.querySelector('.range-value');
        if (out) out.textContent = `${Math.round(v * 100)}%`;
      } else {
        const nodeOnly = ['fill', 'radius', 'align', 'verticalAlign', 'textDecoration'];
        const edgeOnly = ['startArrow', 'endArrow'];
        const v = ['strokeWidth', 'fontSize', 'radius'].includes(field) ? Number(value) : value;
        if (!edgeOnly.includes(field)) {
          for (const n of nodes) n.style[field] = v;
        }
        if (!nodeOnly.includes(field)) {
          for (const e of edges) e.style[field] = v;
        }
        if (el.type === 'color') {
          const hex = el.closest('.color-field')?.querySelector('.color-hex');
          if (hex) hex.textContent = String(v).toUpperCase();
          const noneBox = el.closest('.insp-card')?.querySelector('[data-prop="style.transparent"]');
          if (noneBox) noneBox.checked = false;
        }
      }
      label = '修改样式';
    }

    if (isCommit) {
      a.commit(label);
      a.scheduleRenderCanvas();
    } else {
      a.scheduleRenderCanvas();
    }
  }

  applyPageProp(prop, el, isCommit) {
    const a = this.app;
    const page = a.page();
    let value = el.type === 'checkbox' ? el.checked : el.value;
    if (prop === 'name') {
      if (!isCommit) return;
      value = value.trim() || page.name;
      if (value !== page.name) {
        page.name = value;
        this.updatePageTitle();
        this.updatePages();
        a.commit('重命名页面');
      }
      return;
    }
    if (prop === 'gridSize') {
      a.doc.settings.gridSize = clamp(Number(value) || 20, 5, 80);
    } else if (prop === 'grid' || prop === 'snap') {
      a.doc.settings[prop] = Boolean(value);
    }
    this.updateToolrail();
    a.scheduleRenderCanvas();
    a.scheduleSave();
    if (isCommit) a.commit('修改画布设置');
  }

  renderField(label, inner) {
    return `<label class="field"><span>${escapeHtml(label)}</span>${inner}</label>`;
  }

  colorField(label, prop, value) {
    const v = colorValue(value);
    const text = colorLabel(value);
    return `<label class="field"><span>${escapeHtml(label)}</span>
      <div class="color-field">
        <input type="color" data-prop="${prop}" value="${v}">
        <span class="color-hex">${escapeHtml(text)}</span>
      </div>
    </label>`;
  }

  numberField(label, prop, value, opts = {}) {
    const min = opts.min ?? 0;
    const max = opts.max ?? 9999;
    const step = opts.step ?? 1;
    return `<label class="field"><span>${escapeHtml(label)}</span>
      <input class="input" type="number" data-prop="${prop}" value="${Number(value) || 0}"
        min="${min}" max="${max}" step="${step}">
    </label>`;
  }

  selectField(label, prop, options, value) {
    const html = options
      .map(
        (o) =>
          `<option value="${escapeXml(o.value ?? o)}" ${String(o.value ?? o) === String(value) ? 'selected' : ''}>${escapeHtml(o.label ?? o)}</option>`
      )
      .join('');
    return `<label class="field"><span>${escapeHtml(label)}</span>
      <select class="select" data-prop="${prop}">${html}</select>
    </label>`;
  }

  section(title, inner) {
    return `<div class="insp-section">
      <div class="insp-section-title">${escapeHtml(title)}</div>
      ${inner}
    </div>`;
  }

  shapeOptions(type) {
    return SHAPE_CATEGORIES.map(
      (cat) => `<optgroup label="${escapeHtml(cat.label)}">
        ${cat.shapes
          .map(
            (key) =>
              `<option value="${key}" ${key === type ? 'selected' : ''}>${escapeHtml(SHAPES[key].label)}</option>`
          )
          .join('')}
      </optgroup>`
    ).join('');
  }

  fontOptions(value) {
    const opts = [
      { value: FONT_STACK, label: '系统默认' },
      { value: "Georgia, 'Songti SC', 'SimSun', serif", label: '衬线体' },
      { value: "'SFMono-Regular', Consolas, 'Liberation Mono', monospace", label: '等宽体' },
    ];
    if (value && !opts.some((o) => o.value === value)) {
      opts.push({ value, label: '自定义字体' });
    }
    return opts;
  }

  nodeInspectorFull(node) {
    const s = node.style;
    const bold = String(s.fontWeight) === '700' || s.fontWeight === 'bold';
    const italic = s.fontStyle === 'italic';
    const underline = s.textDecoration === 'underline';
    const opacity = Math.round((s.opacity ?? 1) * 100);
    const isText = node.type === 'text';

    return `
      <div class="insp-section">
        <div class="insp-section-title">
          <span>${escapeHtml(getShape(node.type).label)}</span>
          <code style="font-size:9px;color:var(--muted-2)">#${escapeHtml(node.id.slice(-6))}</code>
        </div>
        <div class="insp-card">
          <div class="insp-row one">
            <label class="field"><span>形状</span>
              <select class="select" data-prop="type">${this.shapeOptions(node.type)}</select>
            </label>
          </div>
          <div class="insp-row one">
            <label class="field"><span>文字内容</span>
              <textarea class="input" data-prop="text" rows="2" placeholder="输入文字…">${escapeXml(node.text || '')}</textarea>
            </label>
          </div>
        </div>
      </div>

      ${this.section(
        '外观',
        `<div class="insp-card">
          <div class="insp-row">
            ${this.colorField('填充色', 'style.fill', s.fill)}
            ${this.colorField('描边色', 'style.stroke', s.stroke)}
          </div>
          <div class="insp-row">
            ${this.numberField('描边宽度', 'style.strokeWidth', s.strokeWidth, { min: 0, max: 12, step: 0.5 })}
            ${this.selectField('线型', 'style.dash', [
              { value: '', label: '实线' },
              { value: '6 4', label: '虚线' },
              { value: '2 4', label: '点线' },
            ], s.dash || '')}
          </div>
          <div class="insp-row">
            ${this.numberField('圆角', 'style.radius', s.radius ?? 12, { min: 0, max: 80 })}
            <label class="check-row" style="align-self:end;padding:0 0 8px">
              <input type="checkbox" data-prop="style.transparent" ${s.fill === 'none' ? 'checked' : ''}>
              无填充
            </label>
          </div>
          <div class="insp-row one">
            <label class="field"><span>不透明度 <b class="range-value">${opacity}%</b></span>
              <input class="range-input" type="range" min="5" max="100" step="1"
                value="${opacity}" data-prop="style.opacityPct">
            </label>
          </div>
        </div>`
      )}

      ${this.section(
        '文字',
        `<div class="insp-card">
          <div class="insp-row">
            ${this.numberField('字号', 'style.fontSize', s.fontSize, { min: 6, max: 96 })}
            ${this.colorField('文字颜色', 'style.fontColor', s.fontColor)}
          </div>
          <div class="insp-row one">
            ${this.selectField('字体', 'style.fontFamily', this.fontOptions(s.fontFamily), s.fontFamily)}
          </div>
          <div class="insp-row">
            <div class="field"><span>字形</span>
              <div class="segmented">
                <button class="${bold ? 'active' : ''}" data-style-toggle="fontWeight" title="加粗"><b>B</b></button>
                <button class="${italic ? 'active' : ''}" data-style-toggle="fontStyle" title="斜体"><i style="font-family:Georgia,serif">I</i></button>
                <button class="${underline ? 'active' : ''}" data-style-toggle="textDecoration" title="下划线"><u>U</u></button>
              </div>
            </div>
            <div class="field"><span>水平对齐</span>
              <div class="segmented">
                <button class="${s.align === 'left' ? 'active' : ''}" data-text-align="left" title="左对齐">${I('align-left', 13)}</button>
                <button class="${s.align === 'center' || !s.align ? 'active' : ''}" data-text-align="center" title="居中">${I('align-center', 13)}</button>
                <button class="${s.align === 'right' ? 'active' : ''}" data-text-align="right" title="右对齐">${I('align-right', 13)}</button>
              </div>
            </div>
          </div>
          <div class="insp-row one">
            <div class="field"><span>垂直对齐</span>
              <div class="segmented">
                <button class="${s.verticalAlign === 'top' ? 'active' : ''}" data-valign="top" title="顶部">${I('align-top', 13)}</button>
                <button class="${s.verticalAlign === 'middle' || !s.verticalAlign ? 'active' : ''}" data-valign="middle" title="居中">${I('align-middle', 13)}</button>
                <button class="${s.verticalAlign === 'bottom' ? 'active' : ''}" data-valign="bottom" title="底部">${I('align-bottom', 13)}</button>
              </div>
            </div>
          </div>
        </div>`
      )}

      ${this.section(
        '位置与层级',
        `<div class="insp-card">
          <div class="insp-row">
            ${this.numberField('X', 'x', node.x, { min: -99999 })}
            ${this.numberField('Y', 'y', node.y, { min: -99999 })}
          </div>
          <div class="insp-row">
            ${this.numberField('宽度', 'w', node.w, { min: 20 })}
            ${this.numberField('高度', 'h', node.h, { min: 20 })}
          </div>
        </div>
        <div class="insp-actions" style="margin-top:8px">
          <button class="btn grow" data-z="front" title="置于顶层">${I('front', 14)} 置顶</button>
          <button class="btn grow" data-z="up">${I('up', 14)} 上移</button>
          <button class="btn grow" data-z="down">${I('down', 14)} 下移</button>
          <button class="btn grow" data-z="back">${I('back', 14)} 置底</button>
        </div>`
      )}

      <div class="insp-actions">
        <button class="btn grow" data-action-btn="duplicate">${I('duplicate', 14)} 创建副本</button>
        <button class="btn grow danger" data-action-btn="delete">${I('trash', 14)} 删除</button>
      </div>
      <div class="insp-hint">
        双击图形即可编辑文字 · 拖动边缘小圆点创建连线 · 按住 <kbd>Alt</kbd> 可临时关闭吸附
      </div>
    `;
  }

  edgeInspector(edge) {
    const s = edge.style;
    const opacity = Math.round((s.opacity ?? 1) * 100);
    return `
      <div class="insp-section">
        <div class="insp-section-title">
          <span>连接线</span>
          <code style="font-size:9px;color:var(--muted-2)">#${escapeHtml(edge.id.slice(-6))}</code>
        </div>
        <div class="insp-card">
          <div class="insp-row one">
            <label class="field"><span>标签文字</span>
              <textarea class="input" data-prop="label" rows="2" placeholder="例如：是 / 否">${escapeXml(edge.label || '')}</textarea>
            </label>
          </div>
          <div class="insp-row one">
            ${this.selectField('走线方式', 'routing', [
              { value: 'orthogonal', label: '正交折线' },
              { value: 'straight', label: '直线' },
              { value: 'curved', label: '平滑曲线' },
            ], edge.routing)}
          </div>
        </div>
      </div>

      ${this.section(
        '线条样式',
        `<div class="insp-card">
          <div class="insp-row">
            ${this.colorField('线条颜色', 'style.stroke', s.stroke)}
            ${this.numberField('线条宽度', 'style.strokeWidth', s.strokeWidth, { min: 0.5, max: 12, step: 0.5 })}
          </div>
          <div class="insp-row">
            ${this.selectField('线型', 'style.dash', [
              { value: '', label: '实线' },
              { value: '6 4', label: '虚线' },
              { value: '2 4', label: '点线' },
            ], s.dash || '')}
            <label class="field"><span>不透明度 <b class="range-value">${opacity}%</b></span>
              <input class="range-input" type="range" min="5" max="100" step="1" value="${opacity}" data-prop="style.opacityPct">
            </label>
          </div>
        </div>`
      )}

      ${this.section(
        '箭头',
        `<div class="insp-card">
          <div class="insp-row">
            ${this.selectField('起点箭头', 'style.startArrow', ARROW_OPTIONS, s.startArrow || 'none')}
            ${this.selectField('终点箭头', 'style.endArrow', ARROW_OPTIONS, s.endArrow || 'arrow')}
          </div>
        </div>`
      )}

      ${this.section(
        '标签样式',
        `<div class="insp-card">
          <div class="insp-row">
            ${this.numberField('字号', 'style.fontSize', s.fontSize, { min: 6, max: 48 })}
            ${this.colorField('文字颜色', 'style.fontColor', s.fontColor)}
          </div>
        </div>`
      )}

      ${this.section(
        '路径',
        `<div class="insp-actions">
          <button class="btn grow" data-action-btn="reverse-edge">${I('reverse', 14)} 反转方向</button>
          <button class="btn grow" data-action-btn="reset-waypoints">${I('reset', 14)} 重置折点</button>
        </div>
        <div class="insp-hint">
          拖动画布上的小菱形可添加折点，拖动方形折点可调整路径；<kbd>Alt</kbd> + 点击折点可删除。
        </div>`
      )}

      <div class="insp-actions">
        <button class="btn grow danger" data-action-btn="delete">${I('trash', 14)} 删除连线</button>
      </div>
    `;
  }

  multiInspector(nodes, edges) {
    const n = nodes.length;
    const e = edges.length;
    const nodeStyle = nodes[0]?.style;
    const edgeStyle = edges[0]?.style;
    const alignButtons = [
      ['left', 'align-left', '左对齐'],
      ['centerX', 'align-center', '水平居中'],
      ['right', 'align-right', '右对齐'],
      ['top', 'align-top', '顶端对齐'],
      ['middleY', 'align-middle', '垂直居中'],
      ['bottom', 'align-bottom', '底端对齐'],
    ];
    return `
      ${this.section(
        '当前选择',
        `<div class="stats-grid">
          <div class="stat-box"><strong>${n}</strong><span>个图形</span></div>
          <div class="stat-box"><strong>${e}</strong><span>条连线</span></div>
        </div>`
      )}

      ${
        n
          ? this.section(
              '统一外观',
              `<div class="insp-card">
                <div class="insp-row">
                  ${this.colorField('填充色', 'style.fill', nodeStyle.fill)}
                  ${this.colorField('描边色', 'style.stroke', nodeStyle.stroke)}
                </div>
                <div class="insp-row">
                  ${this.numberField('描边宽度', 'style.strokeWidth', nodeStyle.strokeWidth, { min: 0, max: 12, step: 0.5 })}
                  ${this.colorField('文字颜色', 'style.fontColor', nodeStyle.fontColor)}
                </div>
              </div>`
            )
          : ''
      }

      ${
        e
          ? this.section(
              '连线外观',
              `<div class="insp-card">
                <div class="insp-row">
                  ${this.colorField('线条颜色', 'style.stroke', edgeStyle.stroke)}
                  ${this.numberField('线条宽度', 'style.strokeWidth', edgeStyle.strokeWidth, { min: 0.5, max: 12, step: 0.5 })}
                </div>
              </div>`
            )
          : ''
      }

      ${this.section(
        '对齐与分布',
        `<div class="icon-grid">
          ${alignButtons
            .map(
              ([key, icon, label]) =>
                `<button class="btn" data-align="${key}" title="${label}">${I(icon, 15)}</button>`
            )
            .join('')}
          <button class="btn" data-distribute="h" title="水平分布">${I('distribute-h', 15)}</button>
          <button class="btn" data-distribute="v" title="垂直分布">${I('distribute-v', 15)}</button>
        </div>`
      )}

      <div class="insp-actions">
        <button class="btn grow" data-action-btn="duplicate">${I('duplicate', 14)} 创建副本</button>
        <button class="btn grow danger" data-action-btn="delete">${I('trash', 14)} 删除</button>
      </div>
      <div class="insp-hint">提示：按住 <kbd>Shift</kbd> 点击可多选，拖动任意选中图形可整体移动。</div>
    `;
  }

  pageInspector() {
    const a = this.app;
    const page = a.page();
    const stats = a.doc.pages.reduce(
      (acc, p) => {
        acc.nodes += p.nodes.length;
        acc.edges += p.edges.length;
        return acc;
      },
      { nodes: 0, edges: 0 }
    );
    const s = a.doc.settings;
    return `
      ${this.section(
        '当前页面',
        `<div class="insp-card">
          <div class="insp-row one">
            <label class="field"><span>页面名称</span>
              <input class="input" type="text" data-page-prop="name" value="${escapeXml(page.name)}">
            </label>
          </div>
        </div>`
      )}

      ${this.section(
        '文档统计',
        `<div class="stats-grid">
          <div class="stat-box"><strong>${page.nodes.length}</strong><span>本页图形</span></div>
          <div class="stat-box"><strong>${page.edges.length}</strong><span>本页连线</span></div>
          <div class="stat-box"><strong>${stats.nodes}</strong><span>文档图形</span></div>
          <div class="stat-box"><strong>${a.doc.pages.length}</strong><span>页面数量</span></div>
        </div>`
      )}

      ${this.section(
        '画布设置',
        `<div class="insp-card">
          <div class="insp-row">
            ${this.numberField('网格大小', 'gridSize', s.gridSize, { min: 5, max: 80 })}
            <label class="field"><span>辅助功能</span>
              <div style="display:flex;flex-direction:column;gap:6px;padding-top:4px">
                <label class="check-row"><input type="checkbox" data-page-prop="grid" ${s.grid ? 'checked' : ''}>显示网格</label>
                <label class="check-row"><input type="checkbox" data-page-prop="snap" ${s.snap ? 'checked' : ''}>吸附对齐</label>
              </div>
            </label>
          </div>
        </div>`
      )}

      ${this.section(
        '快捷操作',
        `<div class="insp-actions">
          <button class="btn grow" data-page-action="fit">${I('fit', 14)} 适应画布</button>
          <button class="btn grow" data-page-action="templates">${I('template', 14)} 模板</button>
        </div>
        <div class="insp-actions" style="margin-top:6px">
          <button class="btn grow" data-page-action="help">${I('keyboard', 14)} 快捷键</button>
          <button class="btn grow danger" data-page-action="clear">${I('trash', 14)} 清空页面</button>
        </div>`
      )}

      <div class="insp-empty">
        <div class="empty-art">${I('cursor', 26)}</div>
        <h4>未选择任何元素</h4>
        <p>点击图形查看属性，或从左侧拖入新图形。<br>双击画布空白处可创建文本。</p>
      </div>
      <div class="insp-hint">
        <kbd>${M}</kbd> + 滚轮缩放 · <kbd>空格</kbd> 拖动平移 · <kbd>1</kbd> 适应画布
      </div>
    `;
  }

  updateInspector() {
    const nodes = this.app.selectionNodes();
    const edges = this.app.selectionEdges();
    let html;
    if (!nodes.length && !edges.length) html = this.pageInspector();
    else if (nodes.length === 1 && !edges.length) html = this.nodeInspectorFull(nodes[0]);
    else if (edges.length === 1 && !nodes.length) html = this.edgeInspector(edges[0]);
    else html = this.multiInspector(nodes, edges);
    this.dom.inspectorBody.innerHTML = html;
  }

  // ================================ 状态栏 ================================
  setHint(text) {
    this.dom.statusHint.textContent = text || '就绪';
  }

  setCursor(world) {
    if (!world) {
      this.dom.statusPos.textContent = 'x: —, y: —';
      return;
    }
    this.dom.statusPos.textContent = `x: ${Math.round(world.x)}, y: ${Math.round(world.y)}`;
  }

  updateCounts() {
    const page = this.app.page();
    this.dom.statusCounts.textContent = `${page.nodes.length} 个图形 · ${page.edges.length} 条连线`;
  }

  updateStatus() {
    this.updateCounts();
    this.updateZoom();
    this.updateSaveStatus();
  }

  updateSaveStatus() {
    const state = this.app.saveState || 'saved';
    const time = this.app.lastSaved ? formatTime(this.app.lastSaved) : '';
    let text = '已保存';
    if (state === 'pending') text = '保存中…';
    else if (state === 'error') text = '本地保存失败';
    else if (time) text = `已自动保存 · ${time}`;

    this.dom.statusSave.textContent = text;
    this.dom.statusSave.classList.toggle('pending', state === 'pending');
    this.dom.statusSave.classList.toggle('error', state === 'error');

    if (this.dom.titleStatusText) this.dom.titleStatusText.textContent = state === 'pending' ? '保存中…' : state === 'error' ? '保存失败' : '自动保存';
    this.dom.titleStatus?.classList.toggle('pending', state === 'pending');
    this.dom.titleStatus?.classList.toggle('error', state === 'error');
  }

  updateHistory() {
    const undoBtn = this.dom.headerActions.querySelector('[data-action="undo"]');
    const redoBtn = this.dom.headerActions.querySelector('[data-action="redo"]');
    if (undoBtn) undoBtn.disabled = !this.app.history.canUndo;
    if (redoBtn) redoBtn.disabled = !this.app.history.canRedo;
  }

  updateToolrail() {
    this.dom.toolrail.querySelectorAll('[data-tool]').forEach((b) => {
      b.classList.toggle('active', b.dataset.tool === this.app.state.tool);
    });
    const gridBtn = this.dom.toolrail.querySelector('[data-quick="grid"]');
    if (gridBtn) gridBtn.classList.toggle('active', this.app.doc.settings.grid);
  }

  updateThemeButton() {
    const btn = this.dom.headerActions.querySelector('[data-action="theme"]');
    if (!btn) return;
    const dark = this.app.state.theme === 'dark';
    btn.innerHTML = I(dark ? 'sun' : 'moon', 17);
    btn.title = dark ? '切换到浅色主题' : '切换到深色主题';
  }

  sync() {
    this.updateInspector();
    this.updatePages();
    this.updatePageTitle();
    this.updateToolrail();
    this.updateHistory();
    this.updateStatus();
    this.updateThemeButton();
  }

  // ================================ 上下文菜单 ================================
  contextMenuItems(ctx) {
    const a = this.app;
    if (ctx.kind === 'node') {
      return [
        { icon: 'text', label: '编辑文字', shortcut: 'F2', action: () => {
          a.selectOnlyNode(ctx.node.id);
          a.render();
          a.interactions.beginNodeTextEdit(ctx.node);
        } },
        { sep: true },
        { icon: 'copy', label: '复制', shortcut: `${M}+C`, action: () => a.copySelection() },
        { icon: 'copy', label: '粘贴', shortcut: `${M}+V`, disabled: !a.state.clipboard, action: () => a.pasteClipboard() },
        { icon: 'duplicate', label: '创建副本', shortcut: `${M}+D`, action: () => a.duplicateSelection() },
        { icon: 'trash', label: '删除', shortcut: 'Delete', danger: true, action: () => a.deleteSelection() },
        { sep: true },
        { icon: 'front', label: '置于顶层', action: () => a.bringToFront() },
        { icon: 'back', label: '置于底层', action: () => a.sendToBack() },
      ];
    }
    if (ctx.kind === 'edge') {
      return [
        { icon: 'text', label: '编辑连线标签', action: () => {
          a.selectOnlyEdge(ctx.edge.id);
          a.render();
          a.interactions.beginEdgeLabelEdit(ctx.edge);
        } },
        { icon: 'reverse', label: '反转方向', action: () => a.reverseSelectedEdge() },
        { icon: 'reset', label: '重置折点', action: () => a.resetSelectedWaypoints() },
        { sep: true },
        { icon: 'trash', label: '删除连线', shortcut: 'Delete', danger: true, action: () => a.deleteSelection() },
      ];
    }
    return [
      { icon: 'copy', label: '粘贴', shortcut: `${M}+V`, disabled: !a.state.clipboard, action: () => a.pasteClipboard() },
      { icon: 'check', label: '全选', shortcut: `${M}+A`, action: () => a.selectAll() },
      { sep: true },
      { icon: 'fit', label: '适应画布', shortcut: '1', action: () => a.fitToContent() },
      { icon: 'center', label: '实际大小', shortcut: '0', action: () => a.resetZoom() },
      { sep: true },
      { icon: 'template', label: '从模板添加页面…', action: () => this.openTemplateDialog() },
      { icon: 'keyboard', label: '键盘快捷键', action: () => this.openHelpDialog() },
    ];
  }

  showContextMenu(x, y, ctx) {
    this.hideContextMenu();
    const items = this.contextMenuItems(ctx);
    const menu = this.dom.contextMenu;
    menu.innerHTML = this.renderMenuItems(items);
    menu.style.left = `${x}px`;
    menu.style.top = `${y}px`;
    menu.classList.add('show');
    const r = menu.getBoundingClientRect();
    if (x + r.width > window.innerWidth - 8) menu.style.left = `${window.innerWidth - r.width - 8}px`;
    if (y + r.height > window.innerHeight - 8) menu.style.top = `${window.innerHeight - r.height - 8}px`;
    this.contextMenuOpen = true;
    menu.querySelectorAll('[data-menu-index]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = items[Number(btn.dataset.menuIndex)];
        this.hideContextMenu();
        try {
          item?.action?.();
        } catch (err) {
          console.error(err);
          this.toast(err.message || '操作失败', 'error');
        }
      });
    });
  }

  hideContextMenu() {
    this.dom.contextMenu.classList.remove('show');
    this.contextMenuOpen = false;
  }

  // ================================= Toast =================================
  toast(message, type = 'info') {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.innerHTML = `<span class="toast-dot"></span><span>${escapeHtml(message)}</span>`;
    this.dom.toastStack.appendChild(el);
    while (this.dom.toastStack.children.length > 4) {
      this.dom.toastStack.firstElementChild.remove();
    }
    setTimeout(() => el.classList.add('out'), 2800);
    setTimeout(() => el.remove(), 3080);
  }

  // ================================= 弹窗 =================================
  openModal({ title, subtitle = '', body = '', footerButtons = [], width = '', onClose }) {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    const footerHTML = footerButtons.length
      ? `<div class="modal-foot">${footerButtons
          .map(
            (b, i) =>
              `<button class="btn ${b.variant || ''}" data-modal-btn="${i}">${escapeHtml(b.label)}</button>`
          )
          .join('')}</div>`
      : '';
    backdrop.innerHTML = `<div class="modal ${width}">
      <div class="modal-head">
        <div>
          <h3>${escapeHtml(title)}</h3>
          ${subtitle ? `<div class="modal-sub">${escapeHtml(subtitle)}</div>` : ''}
        </div>
        <button class="icon-btn small" data-modal-close title="关闭">${I('close', 15)}</button>
      </div>
      <div class="modal-body">${body}</div>
      ${footerHTML}
    </div>`;
    this.dom.modalRoot.appendChild(backdrop);

    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKey);
      backdrop.remove();
      onClose?.();
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close();
      }
    };
    document.addEventListener('keydown', onKey);
    backdrop.addEventListener('pointerdown', (e) => {
      if (e.target === backdrop) close();
    });
    backdrop.querySelector('[data-modal-close]')?.addEventListener('click', close);

    const footerEl = backdrop.querySelector('.modal-foot');
    backdrop.querySelectorAll('[data-modal-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const def = footerButtons[Number(btn.dataset.modalBtn)];
        if (def?.action) def.action(close, backdrop);
        else close();
      });
    });

    requestAnimationFrame(() => {
      const focusTarget =
        backdrop.querySelector('.modal-foot .primary') ||
        backdrop.querySelector('.modal-body input, .modal-body textarea, .modal-body button');
      focusTarget?.focus?.({ preventScroll: true });
    });

    return {
      close,
      root: backdrop,
      bodyEl: backdrop.querySelector('.modal-body'),
      footerEl,
    };
  }

  confirm(message, opts = {}) {
    const {
      title = '确认操作',
      confirmLabel = '确定',
      cancelLabel = '取消',
      danger = false,
    } = opts;
    return new Promise((resolve) => {
      let settled = false;
      const modal = this.openModal({
        title,
        width: 'narrow',
        body: `<p class="confirm-text">${escapeHtml(message)}</p>`,
        footerButtons: [
          { label: cancelLabel, action: (close) => { settled = true; close(); resolve(false); } },
          {
            label: confirmLabel,
            variant: danger ? 'danger primary' : 'primary',
            action: (close) => { settled = true; close(); resolve(true); },
          },
        ],
        onClose: () => { if (!settled) resolve(false); },
      });
    });
  }

  openTemplateDialog() {
    const cards = TEMPLATES.map((t) => {
      let preview = '';
      try {
        preview = templatePreview(t.build());
      } catch (e) {
        preview = '';
      }
      return `<button class="template-card" data-template="${t.id}">
        <div class="template-preview">${preview}</div>
        <div class="template-info">
          <strong>${escapeHtml(t.name)}</strong>
          <span>${escapeHtml(t.description)}</span>
        </div>
      </button>`;
    }).join('');

    const modal = this.openModal({
      title: '模板库',
      subtitle: '选择一个模板作为新页面添加，不会覆盖当前内容',
      width: 'wide',
      body: `<div class="template-grid">${cards}</div>`,
    });

    modal.bodyEl.querySelectorAll('[data-template]').forEach((card) => {
      card.addEventListener('click', () => {
        const id = card.dataset.template;
        modal.close();
        this.app.addTemplatePage(id);
      });
    });
  }

  openHelpDialog() {
    const groups = [
      {
        title: '编辑',
        rows: [
          ['撤销 / 重做', [M, 'Z'], [M, 'Shift', 'Z']],
          ['剪切 / 复制 / 粘贴', [M, 'X'], [M, 'C'], [M, 'V']],
          ['创建副本', [M, 'D']],
          ['全选', [M, 'A']],
          ['删除所选', ['Delete']],
          ['保存到本地', [M, 'S']],
        ],
      },
      {
        title: '工具与画布',
        rows: [
          ['选择工具', ['V']],
          ['平移工具', ['H']],
          ['连线工具', ['C']],
          ['文本工具', ['T']],
          ['临时平移', ['空格', '拖动']],
          ['缩放', [M, '滚轮']],
          ['适应画布', ['1']],
          ['实际大小', ['0']],
          ['编辑文字', ['双击'], ['F2']],
          ['取消 / 关闭', ['Esc']],
        ],
      },
      {
        title: '图形操作',
        rows: [
          ['微调位置', ['↑', '↓', '←', '→']],
          ['快速移动', ['Shift', '方向键']],
          ['创建连线', ['拖动图形边缘圆点']],
          ['添加折点', ['拖动连线中点菱形']],
          ['删除折点', ['Alt', '点击折点']],
          ['锁定方向移动', ['Shift', '拖动']],
          ['等比缩放', ['Shift', '拖动手柄']],
        ],
      },
    ];

    const body = `<div class="shortcut-grid">
      ${groups
        .map(
          (g) => `<div class="shortcut-col">
            <h4>${escapeHtml(g.title)}</h4>
            ${g.rows
              .map(
                (r) => `<div class="shortcut-row">
                  <span>${escapeHtml(r[0])}</span>
                  <span class="shortcut-keys">
                    ${r
                      .slice(1)
                      .map(
                        (combo) =>
                          combo.map((k) => `<kbd class="key">${escapeHtml(k)}</kbd>`).join('<span style="color:var(--muted-2);font-size:9px">+</span>')
                      )
                      .join('<span style="color:var(--muted-2);font-size:9px"> / </span>')}
                  </span>
                </div>`
              )
              .join('')}
          </div>`
        )
        .join('')}
    </div>
    <div class="insp-hint" style="margin-top:18px">
      小提示：选中多个图形后，可在右侧属性面板进行对齐和分布；在画布上拖动图形时会出现粉色对齐参考线。
    </div>`;

    this.openModal({
      title: '键盘快捷键',
      subtitle: '熟练使用快捷键可以显著提升绘图效率',
      width: 'wide',
      body,
      footerButtons: [{ label: '知道了', variant: 'primary' }],
    });
  }

  openAboutDialog() {
    const features = [
      ['sparkle', '专业图形库', '30+ 流程图、UML、容器与注释图形'],
      ['link', '智能连线', '正交 / 直线 / 曲线路由，支持折点与重连'],
      ['copy', '多页面文档', '模板、页面管理与本地自动保存'],
      ['download', '高清导出', 'PNG（2x）、SVG 矢量、JSON 源文件'],
      ['keyboard', '快捷键体系', '撤销重做、复制粘贴、对齐微调一应俱全'],
      ['grid', '精细画布', '网格吸附、对齐参考线、标尺与缩略图导航'],
    ];
    const body = `<div class="about-hero">
      <span class="brand-mark">${I('sparkle', 24)}</span>
      <div>
        <h3>FlowForge <span style="font-size:11px;color:var(--muted-2);font-weight:500">v1.0</span></h3>
        <p>一个零依赖、完全运行在浏览器本地的专业流程图工作室。</p>
      </div>
    </div>
    <div class="feature-list">
      ${features
        .map(
          ([icon, title, desc]) => `<div class="feature-item">
            ${I(icon, 17)}
            <div><b>${escapeHtml(title)}</b>${escapeHtml(desc)}</div>
          </div>`
        )
        .join('')}
    </div>
    <div class="insp-hint" style="margin-top:16px">
      数据仅保存在本机浏览器中，不会上传到任何服务器。使用「导出 JSON」即可备份完整文档。
    </div>`;
    this.openModal({
      title: '关于 FlowForge',
      width: 'narrow',
      body,
      footerButtons: [{ label: '关闭', variant: 'primary' }],
    });
  }
}
