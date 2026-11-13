/* 图形库：路径定义 + 默认样式 + 分类 */

const BLUE = { fill: '#dae8fc', stroke: '#6c8ebf' };
const GREEN = { fill: '#d5e8d4', stroke: '#82b366' };
const YELLOW = { fill: '#fff2cc', stroke: '#d6b656' };
const ORANGE = { fill: '#ffe6cc', stroke: '#d79b00' };
const PURPLE = { fill: '#e1d5e7', stroke: '#9673a6' };
const GRAY = { fill: '#f1f5f9', stroke: '#94a3b8' };
const RED = { fill: '#f8cecc', stroke: '#b85450' };
const TEAL = { fill: '#d5f5f0', stroke: '#4da6a0' };

function roundedPath(w, h, r = 12) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  return `M ${rr} 0 H ${w - rr} Q ${w} 0 ${w} ${rr} V ${h - rr} Q ${w} ${h} ${w - rr} ${h} H ${rr} Q 0 ${h} 0 ${h - rr} V ${rr} Q 0 0 ${rr} 0 Z`;
}

function ellipsePath(w, h) {
  const rx = w / 2;
  const ry = h / 2;
  return `M 0 ${ry} A ${rx} ${ry} 0 1 1 ${w} ${ry} A ${rx} ${ry} 0 1 1 0 ${ry} Z`;
}

function starPath(w, h) {
  const cx = w / 2;
  const cy = h / 2;
  const R = Math.min(w, h) / 2;
  const r = R * 0.44;
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? R : r;
    pts.push(`${cx + Math.cos(angle) * rad} ${cy + Math.sin(angle) * rad}`);
  }
  return `M ${pts.join(' L ')} Z`;
}

function cloudPath(w, h) {
  const X = (v) => (v / 100) * w;
  const Y = (v) => (v / 60) * h;
  return [
    `M ${X(24)} ${Y(52)}`,
    `Q ${X(9)} ${Y(52)} ${X(9)} ${Y(38)}`,
    `Q ${X(9)} ${Y(24)} ${X(23)} ${Y(22)}`,
    `Q ${X(27)} ${Y(7)} ${X(42)} ${Y(9)}`,
    `Q ${X(52)} ${Y(0)} ${X(64)} ${Y(11)}`,
    `Q ${X(80)} ${Y(7)} ${X(84)} ${Y(22)}`,
    `Q ${X(96)} ${Y(24)} ${X(94)} ${Y(37)}`,
    `Q ${X(99)} ${Y(46)} ${X(88)} ${Y(52)}`,
    `Q ${X(82)} ${Y(58)} ${X(70)} ${Y(52)}`,
    `Q ${X(58)} ${Y(59)} ${X(46)} ${Y(53)}`,
    `Q ${X(35)} ${Y(58)} ${X(24)} ${Y(52)} Z`,
  ].join(' ');
}

function documentPath(w, h) {
  const wave = Math.min(16, h * 0.16);
  return `M 0 0 H ${w} V ${h - wave} C ${w * 0.72} ${h + wave * 0.55} ${w * 0.28} ${h - wave * 2.1} 0 ${h - wave * 0.7} Z`;
}

function cylinderParts(w, h) {
  const ry = Math.min(15, h * 0.18);
  return {
    body: `M 0 ${ry} C 0 ${ry * 0.2} ${w * 0.22} 0 ${w / 2} 0 C ${w * 0.78} 0 ${w} ${ry * 0.2} ${w} ${ry} L ${w} ${h - ry} C ${w} ${h - ry * 0.2} ${w * 0.78} ${h} ${w / 2} ${h} C ${w * 0.22} ${h} 0 ${h - ry * 0.2} 0 ${h - ry} Z`,
    lid: `M 0 ${ry} Q ${w / 2} ${ry * 2.15} ${w} ${ry}`,
  };
}

function noteParts(w, h) {
  const fold = Math.min(22, w * 0.22, h * 0.34);
  return {
    body: `M 0 0 H ${w - fold} L ${w} ${fold} V ${h} H 0 Z`,
    fold: `M ${w - fold} 0 V ${fold} H ${w}`,
  };
}

function delayPath(w, h) {
  const r = Math.min(h / 2, w * 0.42);
  return `M 0 0 H ${w - r} A ${r} ${r} 0 0 1 ${w - r} ${h} H 0 Z`;
}

function calloutPath(w, h) {
  const bh = h * 0.74;
  const r = Math.min(11, w * 0.15, bh * 0.35);
  const tail1 = w * 0.28;
  const tail2 = w * 0.46;
  const tip = w * 0.22;
  return [
    `M ${r} 0 H ${w - r} Q ${w} 0 ${w} ${r} V ${bh - r} Q ${w} ${bh} ${w - r} ${bh}`,
    `H ${tail2} L ${tip} ${h} L ${tail1} ${bh} H ${r}`,
    `Q 0 ${bh} 0 ${bh - r} V ${r} Q 0 0 ${r} 0 Z`,
  ].join(' ');
}

export const SHAPES = {
  /* ---------------------------------- 基础 ---------------------------------- */
  rect: {
    label: '矩形', category: 'basic', defaultW: 150, defaultH: 72,
    path: (w, h) => `M 0 0 H ${w} V ${h} H 0 Z`,
    defaultStyle: BLUE,
  },
  rounded: {
    label: '圆角矩形', category: 'basic', defaultW: 150, defaultH: 72,
    path: (w, h, s) => roundedPath(w, h, s.radius ?? 12),
    defaultStyle: BLUE,
  },
  ellipse: {
    label: '椭圆', category: 'basic', defaultW: 150, defaultH: 80,
    path: ellipsePath, defaultStyle: BLUE, textScale: { w: 0.72, h: 0.68 },
  },
  circle: {
    label: '圆形', category: 'basic', defaultW: 96, defaultH: 96,
    path: ellipsePath, defaultStyle: TEAL, textScale: { w: 0.72, h: 0.7 },
  },
  triangle: {
    label: '三角形', category: 'basic', defaultW: 110, defaultH: 90,
    path: (w, h) => `M ${w / 2} 0 L ${w} ${h} L 0 ${h} Z`,
    defaultStyle: BLUE, textScale: { w: 0.5, h: 0.48 },
  },
  hexagon: {
    label: '六边形', category: 'basic', defaultW: 145, defaultH: 76,
    path: (w, h) => `M ${w * 0.2} 0 H ${w * 0.8} L ${w} ${h / 2} L ${w * 0.8} ${h} H ${w * 0.2} L 0 ${h / 2} Z`,
    defaultStyle: TEAL, textScale: { w: 0.76, h: 0.8 },
  },
  diamond: {
    label: '菱形', category: 'basic', defaultW: 130, defaultH: 90,
    path: (w, h) => `M ${w / 2} 0 L ${w} ${h / 2} L ${w / 2} ${h} L 0 ${h / 2} Z`,
    defaultStyle: YELLOW, textScale: { w: 0.62, h: 0.6 },
  },
  parallelogram: {
    label: '平行四边形', category: 'basic', defaultW: 150, defaultH: 72,
    path: (w, h) => `M ${w * 0.2} 0 H ${w} L ${w * 0.8} ${h} H 0 Z`,
    defaultStyle: ORANGE, textScale: { w: 0.78, h: 0.8 },
  },
  trapezoid: {
    label: '梯形', category: 'basic', defaultW: 150, defaultH: 72,
    path: (w, h) => `M ${w * 0.18} 0 H ${w * 0.82} L ${w} ${h} H 0 Z`,
    defaultStyle: ORANGE, textScale: { w: 0.72, h: 0.8 },
  },
  star: {
    label: '星形', category: 'basic', defaultW: 100, defaultH: 100,
    path: starPath, defaultStyle: YELLOW, textScale: { w: 0.55, h: 0.55 },
  },
  cross: {
    label: '十字', category: 'basic', defaultW: 90, defaultH: 90,
    path: (w, h) => {
      const a = 0.33, b = 0.67;
      return `M ${w * a} 0 H ${w * b} V ${h * a} H ${w} V ${h * b} H ${w * b} V ${h} H ${w * a} V ${h * b} H 0 V ${h * a} H ${w * a} Z`;
    },
    defaultStyle: GREEN, textScale: { w: 0.5, h: 0.5 },
  },
  arrow: {
    label: '箭头', category: 'basic', defaultW: 150, defaultH: 74,
    path: (w, h) => `M 0 ${h * 0.28} H ${w * 0.62} V ${h * 0.06} L ${w} ${h * 0.5} L ${w * 0.62} ${h * 0.94} V ${h * 0.72} H 0 Z`,
    defaultStyle: BLUE, textScale: { w: 0.55, h: 0.5 },
  },
  cylinder: {
    label: '圆柱', category: 'basic', defaultW: 120, defaultH: 88,
    path: (w, h) => cylinderParts(w, h).body,
    extras: (w, h) => [cylinderParts(w, h).lid],
    defaultStyle: BLUE, textScale: { w: 0.78, h: 0.66 },
  },

  /* --------------------------------- 流程图 --------------------------------- */
  process: {
    label: '流程', category: 'flow', defaultW: 150, defaultH: 72,
    path: (w, h) => `M 0 0 H ${w} V ${h} H 0 Z`,
    defaultStyle: BLUE,
  },
  decision: {
    label: '判断', category: 'flow', defaultW: 140, defaultH: 96,
    path: (w, h) => `M ${w / 2} 0 L ${w} ${h / 2} L ${w / 2} ${h} L 0 ${h / 2} Z`,
    defaultStyle: YELLOW, textScale: { w: 0.62, h: 0.6 },
  },
  terminator: {
    label: '开始/结束', category: 'flow', defaultW: 130, defaultH: 58,
    path: (w, h) => roundedPath(w, h, h / 2),
    defaultStyle: GREEN, textScale: { w: 0.82, h: 0.9 },
  },
  data: {
    label: '数据', category: 'flow', defaultW: 150, defaultH: 72,
    path: (w, h) => `M ${w * 0.2} 0 H ${w} L ${w * 0.8} ${h} H 0 Z`,
    defaultStyle: ORANGE, textScale: { w: 0.78, h: 0.8 },
  },
  document: {
    label: '文档', category: 'flow', defaultW: 140, defaultH: 82,
    path: documentPath, defaultStyle: ORANGE, textScale: { w: 0.82, h: 0.74 },
  },
  database: {
    label: '数据库', category: 'flow', defaultW: 120, defaultH: 92,
    path: (w, h) => cylinderParts(w, h).body,
    extras: (w, h) => [cylinderParts(w, h).lid],
    defaultStyle: PURPLE, textScale: { w: 0.78, h: 0.66 },
  },
  manualInput: {
    label: '手动输入', category: 'flow', defaultW: 145, defaultH: 76,
    path: (w, h) => `M 0 ${h * 0.22} L ${w} 0 V ${h} H 0 Z`,
    defaultStyle: ORANGE, textScale: { w: 0.84, h: 0.74 },
  },
  predefined: {
    label: '预定义流程', category: 'flow', defaultW: 150, defaultH: 74,
    path: (w, h) => `M 0 0 H ${w} V ${h} H 0 Z`,
    extras: (w, h) => [`M 14 0 V ${h}`, `M ${w - 14} 0 V ${h}`],
    defaultStyle: BLUE, textScale: { w: 0.8, h: 0.86 },
  },
  delay: {
    label: '延时', category: 'flow', defaultW: 130, defaultH: 70,
    path: delayPath, defaultStyle: ORANGE, textScale: { w: 0.76, h: 0.8 },
  },
  offpage: {
    label: '离页连接', category: 'flow', defaultW: 110, defaultH: 90,
    path: (w, h) => `M 0 0 H ${w} V ${h * 0.76} L ${w / 2} ${h} L 0 ${h * 0.76} Z`,
    defaultStyle: BLUE, textScale: { w: 0.78, h: 0.7 },
  },

  /* -------------------------------- 注释/容器 -------------------------------- */
  note: {
    label: '注释', category: 'note', defaultW: 150, defaultH: 84,
    path: (w, h) => noteParts(w, h).body,
    extras: (w, h) => [noteParts(w, h).fold],
    defaultStyle: YELLOW, textScale: { w: 0.82, h: 0.7 },
  },
  text: {
    label: '文本', category: 'note', defaultW: 150, defaultH: 42,
    path: () => '',
    defaultStyle: {
      fill: 'none', stroke: 'none', strokeWidth: 0,
      fontSize: 16, fontWeight: 600, align: 'left',
    },
    textScale: { w: 0.96, h: 1 },
  },
  cloud: {
    label: '云', category: 'note', defaultW: 150, defaultH: 94,
    path: cloudPath, defaultStyle: BLUE, textScale: { w: 0.72, h: 0.6 },
  },
  callout: {
    label: '标注', category: 'note', defaultW: 150, defaultH: 94,
    path: calloutPath, defaultStyle: YELLOW, textScale: { w: 0.76, h: 0.55 },
  },
  container: {
    label: '容器', category: 'note', defaultW: 300, defaultH: 200,
    path: (w, h, s) => roundedPath(w, h, s.radius ?? 10),
    defaultStyle: {
      fill: 'none', stroke: '#94a3b8', strokeWidth: 1.6, dash: '7 5',
      align: 'left', verticalAlign: 'top', fontSize: 13, fontWeight: 600, fontColor: '#64748b',
    },
    textScale: { w: 0.9, h: 0.9 },
  },

  /* ----------------------------------- UML ---------------------------------- */
  actor: {
    label: '角色', category: 'uml', defaultW: 72, defaultH: 112,
    path: (w, h) => {
      const hr = Math.min(w * 0.17, h * 0.1);
      const cx = w / 2;
      const headCy = h * 0.15;
      return [
        `M ${cx - hr} ${headCy} a ${hr} ${hr} 0 1 0 ${hr * 2} 0 a ${hr} ${hr} 0 1 0 ${-hr * 2} 0`,
        `M ${cx} ${headCy + hr} V ${h * 0.56}`,
        `M ${w * 0.14} ${h * 0.36} H ${w * 0.86}`,
        `M ${cx} ${h * 0.56} L ${w * 0.2} ${h * 0.96}`,
        `M ${cx} ${h * 0.56} L ${w * 0.8} ${h * 0.96}`,
      ].join(' ');
    },
    extras: () => [],
    defaultStyle: {
      fill: 'none', stroke: '#475569', strokeWidth: 2,
      fontSize: 12, verticalAlign: 'bottom',
    },
    noFill: true,
    textScale: { w: 1, h: 1 },
  },
  component: {
    label: '组件', category: 'uml', defaultW: 150, defaultH: 84,
    path: (w, h) => `M 16 0 H ${w} V ${h} H 0 V 0 Z`,
    extras: (w, h) => [
      `M 0 ${h * 0.22} H 16 V ${h * 0.42} H 0`,
      `M 0 ${h * 0.62} H 16 V ${h * 0.82} H 0`,
    ],
    defaultStyle: PURPLE, textScale: { w: 0.8, h: 0.82 },
  },
  package: {
    label: '包', category: 'uml', defaultW: 160, defaultH: 96,
    path: (w, h) => {
      const tab = Math.min(18, h * 0.24);
      const tw = w * 0.42;
      return `M 0 ${tab} V 0 H ${tw} L ${tw + tab} ${tab} H ${w} V ${h} H 0 Z`;
    },
    extras: (w, h) => {
      const tab = Math.min(18, h * 0.24);
      return [`M 0 ${tab} H ${w}`];
    },
    defaultStyle: ORANGE, textScale: { w: 0.82, h: 0.76 },
  },
  usecase: {
    label: '用例', category: 'uml', defaultW: 140, defaultH: 76,
    path: ellipsePath, defaultStyle: PURPLE, textScale: { w: 0.72, h: 0.68 },
  },
};

export const SHAPE_CATEGORIES = [
  {
    id: 'basic',
    label: '基础图形',
    shapes: ['rect', 'rounded', 'ellipse', 'circle', 'triangle', 'hexagon', 'diamond', 'parallelogram', 'trapezoid', 'star', 'cross', 'arrow', 'cylinder'],
  },
  {
    id: 'flow',
    label: '流程图',
    shapes: ['process', 'decision', 'terminator', 'data', 'document', 'database', 'manualInput', 'predefined', 'delay', 'offpage'],
  },
  {
    id: 'note',
    label: '注释与容器',
    shapes: ['note', 'text', 'cloud', 'callout', 'container'],
  },
  {
    id: 'uml',
    label: 'UML',
    shapes: ['actor', 'component', 'package', 'usecase'],
  },
];

export function getShape(type) {
  return SHAPES[type] || SHAPES.rect;
}

export function shapeLabel(type) {
  return getShape(type).label;
}

/** 生成图形预览 SVG（用于左侧图形库） */
export function shapePreview(type) {
  const def = getShape(type);
  if (type === 'text') {
    return `<svg viewBox="0 0 40 28" xmlns="http://www.w3.org/2000/svg">
      <text x="20" y="20" text-anchor="middle" font-size="19" font-weight="700"
        font-family="Georgia, serif" fill="#64748b">T</text></svg>`;
  }
  const w = 100;
  const h = 68;
  const style = {
    radius: 10,
    ...Object.fromEntries(
      Object.entries(def.defaultStyle || {}).map(([k, v]) => [k, v])
    ),
  };
  const fill = style.fill && style.fill !== 'none' ? style.fill : 'transparent';
  const stroke = style.stroke && style.stroke !== 'none' ? style.stroke : '#94a3b8';
  const sw = style.strokeWidth ?? 2;
  const shapePath = def.path(w, h, style);
  const extras = (def.extras ? def.extras(w, h, style) : [])
    .map((d) => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${sw}" />`)
    .join('');
  return `<svg viewBox="-6 -6 ${w + 12} ${h + 12}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet">
    <path d="${shapePath}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" stroke-dasharray="${style.dash || ''}"/>
    ${extras}
  </svg>`;
}
