/* SVG 渲染器 */

import { getShape } from './shapes.js';
import {
  buildEdgeGeometry,
  boundsOfNodes,
  pageContentBounds,
  unionBounds,
} from './geometry.js';
import { escapeXml, hashString, niceNumber } from './utils.js';

const RULER_SIZE = 22;

const ARROW_LABELS = {
  none: '无',
  arrow: '实心箭头',
  open: '开放箭头',
  diamond: '菱形',
  circle: '圆点',
  bar: '竖线',
};

export const ARROW_OPTIONS = Object.entries(ARROW_LABELS).map(([value, label]) => ({ value, label }));

function markerId(type, color) {
  return `ff-mk-${type}-${hashString(String(color))}`;
}

function markerDef(type, color) {
  const id = markerId(type, color);
  const common = `id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.2" markerHeight="6.2" markerUnits="strokeWidth" orient="auto-start-reverse"`;
  let body = '';
  switch (type) {
    case 'arrow':
      body = `<path d="M 0 0 L 10 5 L 0 10 Z" fill="${color}"/>`;
      break;
    case 'open':
      body = `<path d="M 1 1 L 9 5 L 1 9" fill="none" stroke="${color}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`;
      break;
    case 'diamond':
      body = `<path d="M 0 5 L 5 0 L 10 5 L 5 10 Z" fill="${color}"/>`;
      break;
    case 'circle':
      body = `<circle cx="5" cy="5" r="4" fill="${color}"/>`;
      break;
    case 'bar':
      body = `<path d="M 8 0 V 10" stroke="${color}" stroke-width="2.2" stroke-linecap="round"/>`;
      break;
    default:
      return '';
  }
  return `<marker ${common}>${body}</marker>`;
}

function fontString(style) {
  const weight = style.fontWeight || 'normal';
  const italic = style.fontStyle === 'italic' ? 'italic' : 'normal';
  const size = style.fontSize || 14;
  const family = style.fontFamily || 'sans-serif';
  return `${italic} ${weight} ${size}px ${family}`;
}

export class Renderer {
  constructor(app) {
    this.app = app;
    this.svg = document.getElementById('canvas');
    this.rulerH = document.getElementById('ruler-h');
    this.rulerV = document.getElementById('ruler-v');
    this.minimapCanvas = document.getElementById('minimap-canvas');
    this.measureCtx = document.createElement('canvas').getContext('2d');
    this.geometryCache = new Map();
    this.minimapView = null;
    this._theme = 'light';
  }

  // ---------------------------------- 坐标 ----------------------------------
  svgRect() {
    return this.svg.getBoundingClientRect();
  }

  screenToWorld(clientX, clientY) {
    const r = this.svgRect();
    const vp = this.app.page().viewport;
    return {
      x: (clientX - r.left - vp.x) / vp.zoom,
      y: (clientY - r.top - vp.y) / vp.zoom,
    };
  }

  worldToScreen(x, y) {
    const r = this.svgRect();
    const vp = this.app.page().viewport;
    return {
      x: r.left + vp.x + x * vp.zoom,
      y: r.top + vp.y + y * vp.zoom,
    };
  }

  canvasCenterWorld() {
    const r = this.svgRect();
    const vp = this.app.page().viewport;
    return {
      x: (r.width / 2 - vp.x) / vp.zoom,
      y: (r.height / 2 - vp.y) / vp.zoom,
    };
  }

  getEdgeGeometry(edge) {
    let g = this.geometryCache.get(edge.id);
    if (!g) {
      const nodeMap = new Map(this.app.page().nodes.map((n) => [n.id, n]));
      g = buildEdgeGeometry(edge, nodeMap);
      if (g) this.geometryCache.set(edge.id, g);
    }
    return g;
  }

  invalidateCache() {
    this.geometryCache.clear();
  }

  theme() {
    return document.documentElement.getAttribute('data-theme') || 'light';
  }

  haloColor() {
    return this.theme() === 'dark' ? '#0a1120' : '#fbfcff';
  }

  // ---------------------------------- 文本 ----------------------------------
  measureText(text, style) {
    this.measureCtx.font = fontString(style);
    return this.measureCtx.measureText(text).width;
  }

  wrapText(text, maxWidth, style) {
    const ctx = this.measureCtx;
    ctx.font = fontString(style);
    const result = [];
    const paragraphs = String(text ?? '').split('\n');

    for (const para of paragraphs) {
      if (para === '') {
        result.push('');
        continue;
      }
      const tokens =
        para.match(/[\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff]|[^\s\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff]+|\s+/g) ||
        [para];
      let line = '';
      for (const token of tokens) {
        if (ctx.measureText(token).width > maxWidth) {
          if (line) {
            result.push(line.trimEnd());
            line = '';
          }
          let chunk = '';
          for (const ch of token) {
            if (chunk && ctx.measureText(chunk + ch).width > maxWidth) {
              result.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          line = chunk;
          continue;
        }
        const test = line + token;
        if (line && ctx.measureText(test).width > maxWidth) {
          result.push(line.trimEnd());
          line = token.trimStart();
        } else {
          line = test;
        }
      }
      result.push(line.trimEnd());
    }
    return result.length ? result : [''];
  }

  layoutNodeText(node) {
    const def = getShape(node.type);
    const scale = def.textScale || { w: 0.9, h: 0.9 };
    const padX = node.type === 'text' ? 2 : 9;
    const areaW = Math.max(12, node.w * scale.w);
    const areaH = Math.max(12, node.h * scale.h);
    const areaX = (node.w - areaW) / 2;
    const areaY = (node.h - areaH) / 2;
    const lines = this.wrapText(node.text || '', Math.max(8, areaW - padX * 2), node.style);
    const fontSize = Number(node.style.fontSize) || 14;
    const lineHeight = Math.max(10, Math.round(fontSize * 1.32 * 10) / 10);
    const blockH = lines.length * lineHeight;
    const align = node.style.align || 'center';
    const va = node.style.verticalAlign || 'middle';

    let x = node.w / 2;
    let anchor = 'middle';
    if (align === 'left') {
      x = areaX + padX;
      anchor = 'start';
    } else if (align === 'right') {
      x = node.w - areaX - padX;
      anchor = 'end';
    }

    let startY;
    if (va === 'top') {
      startY = areaY + (node.type === 'text' ? 2 : 7) + lineHeight * 0.8;
    } else if (va === 'bottom') {
      startY = areaY + areaH - (node.type === 'text' ? 2 : 6) - blockH + lineHeight * 0.8;
    } else {
      startY = areaY + (areaH - blockH) / 2 + lineHeight * 0.8;
    }

    return { lines, lineHeight, x, startY, anchor };
  }

  // ---------------------------------- 渲染 ----------------------------------
  render() {
    const page = this.app.page();
    const vp = page.viewport;
    const settings = this.app.doc.settings;
    const rect = this.svgRect();
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    const zoom = vp.zoom;
    const step = settings.gridSize * zoom;

    this.geometryCache.clear();
    const theme = this.theme();
    if (this._theme !== theme) this._theme = theme;

    let gridMarkup = '';
    if (settings.grid && step >= 5) {
      const step5 = step * 5;
      const ox = ((vp.x % step) + step) % step;
      const oy = ((vp.y % step) + step) % step;
      const ox5 = ((vp.x % step5) + step5) % step5;
      const oy5 = ((vp.y % step5) + step5) % step5;
      const gridDefs = `
        <pattern id="ff-grid-minor" width="${step}" height="${step}" patternUnits="userSpaceOnUse" x="${ox}" y="${oy}">
          <path d="M ${step} 0 H 0 V ${step}" class="grid-line" fill="none" stroke-width="1"/>
        </pattern>
        <pattern id="ff-grid-major" width="${step5}" height="${step5}" patternUnits="userSpaceOnUse" x="${ox5}" y="${oy5}">
          <path d="M ${step5} 0 H 0 V ${step5}" class="grid-line-strong" fill="none" stroke-width="1"/>
        </pattern>`;
      gridMarkup = `<g class="grid-layer">
        <rect class="grid-rect" x="0" y="0" width="100%" height="100%" fill="url(#ff-grid-minor)"/>
        <rect class="grid-rect" x="0" y="0" width="100%" height="100%" fill="url(#ff-grid-major)"/>
      </g>`;
      this._gridDefs = gridDefs;
    } else {
      this._gridDefs = '';
    }

    const scene = this.sceneMarkup(page, false);
    const overlay = this.overlayMarkup(page, zoom);
    const markerDefs = this.markerDefsMarkup(page);

    this.svg.innerHTML = `
      <defs>
        ${this._gridDefs}
        ${markerDefs}
      </defs>
      <rect class="canvas-background" x="0" y="0" width="100%" height="100%"/>
      ${gridMarkup}
      <g class="viewport" transform="translate(${vp.x} ${vp.y}) scale(${zoom})">
        <g class="diagram-layer">
          ${scene.edges}
          ${scene.nodes}
        </g>
        <g class="overlay-layer">
          ${overlay}
        </g>
      </g>`;

    this.drawRulers();
    this.drawMinimap();
  }

  markerDefsMarkup(page) {
    const seen = new Set();
    let out = '';
    for (const edge of page.edges) {
      const types = [edge.style.startArrow, edge.style.endArrow];
      for (const t of types) {
        if (!t || t === 'none') continue;
        const id = markerId(t, edge.style.stroke);
        if (seen.has(id)) continue;
        seen.add(id);
        out += markerDef(t, edge.style.stroke);
      }
    }
    return out;
  }

  sceneMarkup(page, exportMode = false) {
    const nodeMap = new Map(page.nodes.map((n) => [n.id, n]));
    const selection = exportMode
      ? { nodes: new Set(), edges: new Set() }
      : this.app.state.selection;
    const targetId = !exportMode ? this.app.overlay?.targetId : null;
    const zoom = page.viewport.zoom;

    const edgeMarkups = [];
    for (const edge of page.edges) {
      const m = this.edgeMarkup(edge, nodeMap, selection.edges.has(edge.id), zoom, exportMode);
      if (m) edgeMarkups.push(m);
    }
    const nodeMarkups = [];
    for (const node of page.nodes) {
      nodeMarkups.push(
        this.nodeMarkup(node, selection.nodes.has(node.id), zoom, exportMode, node.id === targetId)
      );
    }
    return { edges: edgeMarkups.join(''), nodes: nodeMarkups.join('') };
  }

  nodeMarkup(node, selected, zoom, exportMode, isTarget) {
    const def = getShape(node.type);
    const style = node.style || {};
    const w = node.w;
    const h = node.h;
    const shapePath = def.path(w, h, style);
    const dash = style.dash ? ` stroke-dasharray="${escapeXml(style.dash)}"` : '';
    const strokeWidth = Math.max(0, Number(style.strokeWidth) || 0);
    const fill = style.fill && style.fill !== 'none' ? style.fill : 'none';
    const stroke = style.stroke && style.stroke !== 'none' ? style.stroke : 'none';
    const opacity = Number(style.opacity);
    const opacityAttr = isFinite(opacity) && opacity < 1 ? ` opacity="${opacity}"` : '';

    let shapeMarkup = '';
    if (shapePath || def.extras) {
      shapeMarkup = shapePath
        ? `<path class="node-shape" d="${shapePath}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}" stroke-linejoin="round"${dash}/>`
        : '';
      const extras = def.extras ? def.extras(w, h, style) : [];
      for (const d of extras) {
        shapeMarkup += `<path class="node-shape-decor" d="${d}" fill="none" stroke="${stroke}" stroke-width="${strokeWidth}" stroke-linejoin="round"${dash}/>`;
      }
    }

    let labelMarkup = '';
    if (node.text) {
      const layout = this.layoutNodeText(node);
      const tspans = layout.lines
        .map(
          (line, i) =>
            `<tspan x="${layout.x}" y="${layout.startY + i * layout.lineHeight}">${escapeXml(
              line
            )}</tspan>`
        )
        .join('');
      labelMarkup = `<text class="node-label" text-anchor="${layout.anchor}"
        font-family="${escapeXml(style.fontFamily)}" font-size="${style.fontSize || 14}"
        font-weight="${style.fontWeight || 'normal'}"
        font-style="${style.fontStyle || 'normal'}"
        text-decoration="${style.textDecoration || 'none'}"
        fill="${style.fontColor || '#1f2937'}">${tspans}</text>`;
    }

    let anchorsMarkup = '';
    if (!exportMode) {
      const r = Math.max(1.5, 4.6 / zoom);
      const sw = Math.max(0.4, 1.5 / zoom);
      const pts = [
        ['n', w / 2, 0],
        ['e', w, h / 2],
        ['s', w / 2, h],
        ['w', 0, h / 2],
      ];
      anchorsMarkup = pts
        .map(
          ([side, x, y]) =>
            `<circle class="anchor" data-anchor="${side}" cx="${x}" cy="${y}" r="${r}" fill="#ffffff" stroke="#4f46e5" stroke-width="${sw}"/>`
        )
        .join('');
    }

    const classes = ['node'];
    if (selected) classes.push('selected');
    if (isTarget) classes.push('link-target');

    return `<g class="${classes.join(' ')}" data-node-id="${node.id}" transform="translate(${node.x} ${node.y})"${opacityAttr}>
      ${exportMode ? '' : `<rect class="node-hit" x="0" y="0" width="${w}" height="${h}"/>`}
      ${shapeMarkup}
      ${labelMarkup}
      ${anchorsMarkup}
    </g>`;
  }

  edgeMarkup(edge, nodeMap, selected, zoom, exportMode) {
    const geo = buildEdgeGeometry(edge, nodeMap);
    if (!geo) return '';
    this.geometryCache.set(edge.id, geo);
    const style = edge.style || {};
    const stroke = style.stroke || '#64748b';
    const width = Math.max(0.5, Number(style.strokeWidth) || 1.5);
    const dash = style.dash ? ` stroke-dasharray="${escapeXml(style.dash)}"` : '';
    const opacity = Number(style.opacity);
    const opacityAttr = isFinite(opacity) && opacity < 1 ? ` opacity="${opacity}"` : '';
    const d = geo.path;

    const markerStart =
      style.startArrow && style.startArrow !== 'none'
        ? ` marker-start="url(#${markerId(style.startArrow, stroke)})"`
        : '';
    const markerEnd =
      style.endArrow && style.endArrow !== 'none'
        ? ` marker-end="url(#${markerId(style.endArrow, stroke)})"`
        : '';

    let labelMarkup = '';
    if (edge.label) {
      const fs = Number(style.fontSize) || 11;
      const lh = Math.round(fs * 1.3 * 10) / 10;
      const lines = String(edge.label).split('\n');
      const total = lines.length;
      const lp = geo.label;
      const startY = lp.y - ((total - 1) * lh) / 2 + fs * 0.34;
      const halo = exportMode ? '#ffffff' : this.haloColor();
      const tspans = lines
        .map(
          (line, i) =>
            `<tspan x="${lp.x}" y="${startY + i * lh}">${escapeXml(line)}</tspan>`
        )
        .join('');
      labelMarkup = `<text class="edge-label" text-anchor="middle" paint-order="stroke"
        stroke="${halo}" stroke-width="4" stroke-linejoin="round"
        font-family="${escapeXml(style.fontFamily)}" font-size="${fs}"
        font-weight="${style.fontWeight || 'normal'}"
        font-style="${style.fontStyle || 'normal'}"
        fill="${style.fontColor || '#475569'}">${tspans}</text>`;
    }

    const classes = ['edge'];
    if (selected) classes.push('selected');
    const hit = exportMode
      ? ''
      : `<path class="edge-hit" d="${d}"/>`;

    return `<g class="${classes.join(' ')}" data-edge-id="${edge.id}"${opacityAttr}>
      <path class="edge-line" d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}"
        stroke-linecap="round" stroke-linejoin="round"${dash}${markerStart}${markerEnd}/>
      ${labelMarkup}
      ${hit}
    </g>`;
  }

  // --------------------------------- 覆盖层 ---------------------------------
  overlayMarkup(page, zoom) {
    const sel = this.app.state.selection;
    const overlay = this.app.overlay || {};
    const parts = [];

    for (const guide of overlay.guides || []) {
      if (guide.type === 'v') {
        parts.push(
          `<line class="guide" x1="${guide.pos}" y1="${guide.from}" x2="${guide.pos}" y2="${guide.to}" stroke-width="${Math.max(0.5, 1 / zoom)}"/>`
        );
      } else {
        parts.push(
          `<line class="guide" x1="${guide.from}" y1="${guide.pos}" x2="${guide.to}" y2="${guide.pos}" stroke-width="${Math.max(0.5, 1 / zoom)}"/>`
        );
      }
    }

    const selNodes = page.nodes.filter((n) => sel.nodes.has(n.id));
    if (selNodes.length) {
      const b = boundsOfNodes(selNodes);
      const sw = 1.4 / zoom;
      parts.push(
        `<rect class="sel-box" x="${b.x - 2 / zoom}" y="${b.y - 2 / zoom}" width="${b.w + 4 / zoom}" height="${b.h + 4 / zoom}" stroke-width="${sw}" stroke-dasharray="${5 / zoom} ${4 / zoom}"/>`
      );
      if (selNodes.length === 1) {
        const n = selNodes[0];
        const s = 9 / zoom;
        const hs = s / 2;
        // 侧边手柄略微外移，避免遮挡连接锚点
        const off = s * 0.75;
        const handles = [
          ['nw', n.x, n.y],
          ['n', n.x + n.w / 2, n.y - off],
          ['ne', n.x + n.w, n.y],
          ['e', n.x + n.w + off, n.y + n.h / 2],
          ['se', n.x + n.w, n.y + n.h],
          ['s', n.x + n.w / 2, n.y + n.h + off],
          ['sw', n.x, n.y + n.h],
          ['w', n.x - off, n.y + n.h / 2],
        ];
        for (const [name, x, y] of handles) {
          parts.push(
            `<rect class="handle" data-handle="${name}" x="${x - hs}" y="${y - hs}" width="${s}" height="${s}" rx="${1.6 / zoom}" stroke-width="${1.4 / zoom}"/>`
          );
        }
      }
    }

    const selEdges = page.edges.filter((e) => sel.edges.has(e.id));
    for (const edge of selEdges) {
      const geo = this.getEdgeGeometry(edge);
      if (!geo) continue;
      parts.push(
        `<path class="sel-glow" d="${geo.path}" stroke-width="${10 / zoom}" stroke-linecap="round"/>`
      );
      if (selEdges.length === 1) {
        const r = 4.5 / zoom;
        const endpoints = [
          ['source', geo.points[0]],
          ['target', geo.points[geo.points.length - 1]],
        ];
        for (const [which, p] of endpoints) {
          parts.push(
            `<circle class="anchor-handle" data-endpoint="${which}" cx="${p.x}" cy="${p.y}" r="${r}" stroke-width="${1.4 / zoom}"/>`
          );
        }
        const wps = edge.waypoints || [];
        for (let i = 0; i < wps.length; i++) {
          const p = wps[i];
          const s = 8 / zoom;
          parts.push(
            `<rect class="wp-handle" data-wp="${i}" x="${p.x - s / 2}" y="${p.y - s / 2}" width="${s}" height="${s}" rx="${1.5 / zoom}" stroke-width="${1.3 / zoom}"/>`
          );
        }
        const pts = geo.points;
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1];
          const b = pts[i];
          if (Math.hypot(b.x - a.x, b.y - a.y) < 30 / zoom) continue;
          const mx = (a.x + b.x) / 2;
          const my = (a.y + b.y) / 2;
          const s = 7 / zoom;
          parts.push(
            `<rect class="wp-add" data-addwp="${i}" x="${mx - s / 2}" y="${my - s / 2}" width="${s}" height="${s}" rx="${1.2 / zoom}" stroke-width="${1.2 / zoom}" transform="rotate(45 ${mx} ${my})"/>`
          );
        }
      }
    }

    if (overlay.marquee) {
      const m = overlay.marquee;
      parts.push(
        `<rect class="marquee" x="${m.x}" y="${m.y}" width="${m.w}" height="${m.h}" stroke-width="${1.2 / zoom}"/>`
      );
    }

    if (overlay.linkPreview && overlay.linkPreview.points) {
      const pts = overlay.linkPreview.points;
      if (pts.length > 1) {
        const d = 'M ' + pts.map((p) => `${p.x} ${p.y}`).join(' L ');
        parts.push(`<path class="link-preview" d="${d}" stroke-width="${1.6 / zoom}" stroke-dasharray="${6 / zoom} ${4 / zoom}"/>`);
        const last = pts[pts.length - 1];
        parts.push(`<circle class="link-preview-dot" cx="${last.x}" cy="${last.y}" r="${3.2 / zoom}"/>`);
      }
    }

    return parts.join('');
  }

  // ---------------------------------- 标尺 ----------------------------------
  drawRulers() {
    const vp = this.app.page().viewport;
    const zoom = vp.zoom;
    const dpr = window.devicePixelRatio || 1;
    const css = getComputedStyle(document.documentElement);
    const textColor = css.getPropertyValue('--ruler-text').trim() || '#8492a6';
    const lineColor = css.getPropertyValue('--ruler-line').trim() || '#cfd8e6';

    const h = this.rulerH;
    const v = this.rulerV;
    if (!h || !v) return;

    const hw = h.clientWidth;
    const hh = h.clientHeight;
    if (hw <= 0 || hh <= 0) return;
    if (h.width !== Math.round(hw * dpr) || h.height !== Math.round(hh * dpr)) {
      h.width = Math.round(hw * dpr);
      h.height = Math.round(hh * dpr);
    }
    const hctx = h.getContext('2d');
    hctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    hctx.clearRect(0, 0, hw, hh);
    hctx.font = '9px -apple-system, "PingFang SC", sans-serif';
    hctx.textBaseline = 'middle';
    hctx.fillStyle = textColor;
    hctx.strokeStyle = lineColor;
    hctx.lineWidth = 1;

    const worldStep = niceNumber(78 / zoom);
    const minorStep = worldStep / 5;
    const startWorld = (RULER_SIZE - vp.x) / zoom;
    const endWorld = (RULER_SIZE + hw - vp.x) / zoom;
    const firstMinor = Math.floor(startWorld / minorStep) * minorStep;

    for (let w = firstMinor; w <= endWorld + minorStep; w += minorStep) {
      const x = Math.round(w * zoom + vp.x - RULER_SIZE) + 0.5;
      if (x < -2 || x > hw + 2) continue;
      const major = Math.abs(w / worldStep - Math.round(w / worldStep)) < 0.001;
      hctx.beginPath();
      hctx.moveTo(x, major ? hh - 8 : hh - 4);
      hctx.lineTo(x, hh);
      hctx.stroke();
      if (major) {
        hctx.fillText(String(Math.round(w)), x + 3, hh - 12);
      }
    }

    const vw = v.clientWidth;
    const vh = v.clientHeight;
    if (vw <= 0 || vh <= 0) return;
    if (v.width !== Math.round(vw * dpr) || v.height !== Math.round(vh * dpr)) {
      v.width = Math.round(vw * dpr);
      v.height = Math.round(vh * dpr);
    }
    const vctx = v.getContext('2d');
    vctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    vctx.clearRect(0, 0, vw, vh);
    vctx.font = '9px -apple-system, "PingFang SC", sans-serif';
    vctx.textBaseline = 'middle';
    vctx.fillStyle = textColor;
    vctx.strokeStyle = lineColor;
    vctx.lineWidth = 1;

    const startWorldY = (RULER_SIZE - vp.y) / zoom;
    const endWorldY = (RULER_SIZE + vh - vp.y) / zoom;
    const firstMinorY = Math.floor(startWorldY / minorStep) * minorStep;

    for (let w = firstMinorY; w <= endWorldY + minorStep; w += minorStep) {
      const y = Math.round(w * zoom + vp.y - RULER_SIZE) + 0.5;
      if (y < -2 || y > vh + 2) continue;
      const major = Math.abs(w / worldStep - Math.round(w / worldStep)) < 0.001;
      vctx.beginPath();
      vctx.moveTo(major ? vw - 8 : vw - 4, y);
      vctx.lineTo(vw, y);
      vctx.stroke();
      if (major) {
        vctx.save();
        vctx.translate(vw - 11, y + 3);
        vctx.rotate(-Math.PI / 2);
        vctx.fillText(String(Math.round(w)), 0, 0);
        vctx.restore();
      }
    }
  }

  // --------------------------------- 缩略图 ---------------------------------
  drawMinimap() {
    const canvas = this.minimapCanvas;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const W = Math.round(rect.width);
    const H = Math.round(rect.height);
    if (W <= 0 || H <= 0) return;
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const page = this.app.page();
    const vp = page.viewport;
    const svgR = this.svgRect();
    const viewWorld = {
      x: -vp.x / vp.zoom,
      y: -vp.y / vp.zoom,
      w: svgR.width / vp.zoom,
      h: svgR.height / vp.zoom,
    };
    const content = pageContentBounds(page);
    const bounds = content
      ? unionBounds(content, viewWorld)
      : viewWorld;
    const bw = Math.max(40, bounds.w);
    const bh = Math.max(40, bounds.h);
    const pad = 8;
    const scale = Math.min((W - pad * 2) / bw, (H - pad * 2) / bh);
    const ox = (W - bw * scale) / 2 - bounds.x * scale;
    const oy = (H - bh * scale) / 2 - bounds.y * scale;
    this.minimapView = { scale, ox, oy, bounds, W, H };

    const isDark = this.theme() === 'dark';
    const edgeColor = isDark ? '#334764' : '#c8d3e4';
    const nodeStroke = isDark ? '#3d4f6e' : '#b6c3d8';
    const accent = isDark ? '#818cf8' : '#4f46e5';

    const nodeMap = new Map(page.nodes.map((n) => [n.id, n]));
    ctx.lineWidth = 0.8;
    for (const edge of page.edges) {
      const geo = buildEdgeGeometry(edge, nodeMap);
      if (!geo) continue;
      ctx.strokeStyle = edgeColor;
      ctx.beginPath();
      const pts = geo.points.map((p) => [p.x * scale + ox, p.y * scale + oy]);
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();
    }

    for (const node of page.nodes) {
      const x = node.x * scale + ox;
      const y = node.y * scale + oy;
      const w = Math.max(1.2, node.w * scale);
      const h = Math.max(1.2, node.h * scale);
      const fill = node.style?.fill;
      if (fill && fill !== 'none') {
        ctx.fillStyle = fill;
        ctx.fillRect(x, y, w, h);
      }
      ctx.strokeStyle = nodeStroke;
      ctx.strokeRect(x, y, w, h);
    }

    const vx = viewWorld.x * scale + ox;
    const vy = viewWorld.y * scale + oy;
    const vw = viewWorld.w * scale;
    const vh = viewWorld.h * scale;
    ctx.fillStyle = isDark ? 'rgba(129,140,248,.13)' : 'rgba(79,70,229,.08)';
    ctx.fillRect(vx, vy, vw, vh);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(vx + 0.5, vy + 0.5, Math.max(2, vw - 1), Math.max(2, vh - 1));
  }

  navigateMinimap(clientX, clientY) {
    const view = this.minimapView;
    if (!view) return;
    const rect = this.minimapCanvas.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const wx = (mx - view.ox) / view.scale;
    const wy = (my - view.oy) / view.scale;
    const page = this.app.page();
    const vp = page.viewport;
    const svgR = this.svgRect();
    vp.x = svgR.width / 2 - wx * vp.zoom;
    vp.y = svgR.height / 2 - wy * vp.zoom;
    this.app.renderCanvas();
    this.app.scheduleSave();
  }

  // --------------------------------- 导出 ----------------------------------
  buildExportSVG() {
    const page = this.app.page();
    const pad = 40;
    let content = pageContentBounds(page);
    if (!content) content = { x: 0, y: 0, w: 640, h: 420 };
    const width = Math.max(1, Math.ceil(content.w + pad * 2));
    const height = Math.max(1, Math.ceil(content.h + pad * 2));
    const scene = this.sceneMarkup(page, true);
    const markerDefs = this.markerDefsMarkup(page);
    const tx = -content.x + pad;
    const ty = -content.y + pad;
    const title = escapeXml(page.name || 'FlowForge');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <title>${title}</title>
  <defs>${markerDefs}</defs>
  <rect width="${width}" height="${height}" fill="#ffffff"/>
  <g transform="translate(${tx} ${ty})">
    ${scene.edges}
    ${scene.nodes}
  </g>
</svg>`;
    return { svg, width, height };
  }
}
