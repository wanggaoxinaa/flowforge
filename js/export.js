/* 导出：SVG / PNG / JSON / 打印 */

import { downloadFile, safeFilename } from './utils.js';

export function buildFileName(app, ext) {
  const page = app.page();
  return `${safeFilename(page.name, 'flowforge')}${ext}`;
}

export function exportSVGDocument(app) {
  const { svg } = app.renderer.buildExportSVG();
  downloadFile(buildFileName(app, '.svg'), svg, 'image/svg+xml;charset=utf-8');
}

export function exportJSONDocument(app) {
  const payload = JSON.stringify(app.doc, null, 2);
  downloadFile(buildFileName(app, '.flow.json'), payload, 'application/json;charset=utf-8');
}

export function svgToPngBlob(svgString, cssWidth, cssHeight, scale = 2) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(cssWidth * scale));
        canvas.height = Math.max(1, Math.round(cssHeight * scale));
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new Error('无法生成 PNG'))),
          'image/png'
        );
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error('SVG 渲染失败'));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString)}`;
  });
}

export async function exportPNGDocument(app) {
  const { svg, width, height } = app.renderer.buildExportSVG();
  const blob = await svgToPngBlob(svg, width, height, 2);
  downloadFile(buildFileName(app, '@2x.png'), blob, 'image/png');
}

export function printDocument(app) {
  const { svg, width, height } = app.renderer.buildExportSVG();
  const win = window.open('', '_blank');
  if (!win) {
    throw new Error('浏览器阻止了打印窗口，请允许弹出窗口');
  }
  win.document.open();
  win.document.write(`<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <title>${app.page().name} - FlowForge</title>
  <style>
    @page { size: auto; margin: 12mm; }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 12px; background: #fff; display: flex; align-items: center; justify-content: center; min-height: 100vh; }
    svg { width: 100%; height: auto; max-height: 92vh; }
    @media print { body { padding: 0; display: block; min-height: auto; } svg { max-height: none; } }
  </style>
</head>
<body>${svg}
<script>window.addEventListener('load', function(){ setTimeout(function(){ window.focus(); window.print(); }, 150); });<\/script>
</body>
</html>`);
  win.document.close();
  return { width, height };
}
