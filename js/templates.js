/* 内置模板库 */

import { createNode, createEdge, createPage, createDoc } from './model.js';

const STYLE = {
  blue: { fill: '#dae8fc', stroke: '#6c8ebf' },
  green: { fill: '#d5e8d4', stroke: '#82b366' },
  yellow: { fill: '#fff2cc', stroke: '#d6b656' },
  orange: { fill: '#ffe6cc', stroke: '#d79b00' },
  purple: { fill: '#e1d5e7', stroke: '#9673a6' },
  red: { fill: '#f8cecc', stroke: '#b85450' },
  teal: { fill: '#d5f5f0', stroke: '#4da6a0' },
  slate: { fill: '#f1f5f9', stroke: '#94a3b8' },
};

function node(type, x, y, text, style = {}, size = {}) {
  return createNode(type, x, y, { text, style, ...size });
}

function edge(a, b, label = '', opts = {}) {
  return createEdge(a.id, b.id, { label, ...opts });
}

function approvalPage() {
  const page = createPage('报销审批流程');
  const start = node('terminator', 430, 60, '提交申请', STYLE.green, { w: 140, h: 56 });
  const fill = node('process', 420, 160, '填写报销单', STYLE.blue, { w: 160, h: 70 });
  const review = node('decision', 400, 285, '主管审批', STYLE.yellow, { w: 200, h: 118 });
  const finance = node('process', 690, 305, '财务审核', STYLE.blue, { w: 150, h: 70 });
  const pay = node('process', 690, 430, '出纳付款', STYLE.blue, { w: 150, h: 70 });
  const archive = node('document', 700, 555, '归档凭证', STYLE.orange, { w: 130, h: 78 });
  const fix = node('process', 130, 305, '修改申请', STYLE.orange, { w: 150, h: 70 });
  const note = node(
    'note',
    920,
    120,
    '提示：双击图形即可编辑文字\n拖动图形边缘的小圆点可以连线',
    { fill: '#fff8d6', stroke: '#d6b656', fontSize: 12 },
    { w: 248, h: 92 }
  );

  page.nodes = [start, fill, review, finance, pay, archive, fix, note];
  page.edges = [
    edge(start, fill),
    edge(fill, review),
    edge(review, finance, '通过', { sourceAnchor: 'e', targetAnchor: 'w' }),
    edge(finance, pay),
    edge(pay, archive),
    edge(review, fix, '驳回', { sourceAnchor: 'w', targetAnchor: 'e' }),
    edge(fix, fill, '', { sourceAnchor: 'n', targetAnchor: 'w' }),
    edge(note, review, '', {
      routing: 'straight',
      style: { dash: '5 4', stroke: '#d6b656', endArrow: 'none' },
    }),
  ];
  return page;
}

function architecturePage() {
  const page = createPage('系统架构');
  const layer1 = node('container', 70, 70, '客户端层', {}, { w: 900, h: 150 });
  const layer2 = node('container', 70, 260, '接入层', {}, { w: 900, h: 110 });
  const layer3 = node('container', 70, 410, '服务层', {}, { w: 900, h: 175 });
  const layer4 = node('container', 70, 625, '数据层', {}, { w: 900, h: 150 });

  const web = node('rounded', 130, 120, 'Web 前端', STYLE.blue, { w: 170, h: 64 });
  const mobile = node('rounded', 350, 120, '移动端 App', STYLE.blue, { w: 170, h: 64 });
  const mini = node('rounded', 570, 120, '小程序', STYLE.blue, { w: 170, h: 64 });
  const gateway = node('hexagon', 430, 280, 'API 网关', STYLE.purple, { w: 240, h: 68 });
  const userSvc = node('component', 110, 465, '用户服务', STYLE.teal, { w: 170, h: 80 });
  const orderSvc = node('component', 330, 465, '订单服务', STYLE.teal, { w: 170, h: 80 });
  const paySvc = node('component', 550, 465, '支付服务', STYLE.teal, { w: 170, h: 80 });
  const msgSvc = node('component', 770, 465, '通知服务', STYLE.teal, { w: 170, h: 80 });
  const mysql = node('database', 130, 675, 'MySQL', STYLE.purple, { w: 130, h: 84 });
  const redis = node('cylinder', 320, 675, 'Redis', STYLE.purple, { w: 130, h: 84 });
  const mq = node('cylinder', 510, 675, '消息队列', STYLE.purple, { w: 130, h: 84 });
  const oss = node('cloud', 720, 672, '对象存储', STYLE.blue, { w: 150, h: 90 });

  page.nodes = [
    layer1, layer2, layer3, layer4,
    web, mobile, mini, gateway,
    userSvc, orderSvc, paySvc, msgSvc,
    mysql, redis, mq, oss,
  ];

  const line = { stroke: '#94a3b8', strokeWidth: 1.8, endArrow: 'arrow' };
  page.edges = [
    edge(web, gateway, 'HTTPS', { style: line }),
    edge(mobile, gateway, '', { style: line }),
    edge(mini, gateway, '', { style: line }),
    edge(gateway, userSvc, 'RPC', { style: line }),
    edge(gateway, orderSvc, '', { style: line }),
    edge(gateway, paySvc, '', { style: line }),
    edge(gateway, msgSvc, '', { style: line }),
    edge(userSvc, mysql, '', { style: line }),
    edge(userSvc, redis, '', { style: line }),
    edge(orderSvc, mq, '', { style: line }),
    edge(paySvc, mysql, '', { style: line, dash: '5 4' }),
    edge(msgSvc, oss, '', { style: line }),
  ];
  return page;
}

function loginPage() {
  const page = createPage('登录流程');
  const start = node('terminator', 400, 70, '开始', STYLE.green, { w: 120, h: 54 });
  const input = node('manualInput', 385, 175, '输入账号 / 密码', STYLE.orange, { w: 170, h: 76 });
  const check = node('process', 385, 300, '服务端校验凭证', STYLE.blue, { w: 170, h: 72 });
  const valid = node('decision', 370, 425, '校验通过？', STYLE.yellow, { w: 200, h: 120 });
  const mfa = node('process', 680, 440, '短信二次验证', STYLE.blue, { w: 160, h: 72 });
  const success = node('terminator', 690, 565, '登录成功', STYLE.green, { w: 140, h: 56 });
  const fail = node('process', 110, 440, '提示错误信息', STYLE.red, { w: 155, h: 72 });
  const limit = node('decision', 110, 565, '超过 5 次？', STYLE.yellow, { w: 160, h: 96 });
  const lock = node('terminator', 110, 710, '锁定账号 15 分钟', STYLE.red, { w: 170, h: 58 });

  page.nodes = [start, input, check, valid, mfa, success, fail, limit, lock];
  page.edges = [
    edge(start, input),
    edge(input, check),
    edge(check, valid),
    edge(valid, mfa, '是', { sourceAnchor: 'e', targetAnchor: 'w' }),
    edge(mfa, success),
    edge(valid, fail, '否', { sourceAnchor: 'w', targetAnchor: 'e' }),
    edge(fail, limit),
    edge(limit, lock, '是', { targetAnchor: 'n' }),
    edge(limit, input, '否', { sourceAnchor: 'w', targetAnchor: 'w' }),
  ];
  return page;
}

function orgPage() {
  const page = createPage('组织结构');
  const ceo = node('rounded', 430, 70, 'CEO', { fill: '#eef2ff', stroke: '#6366f1', fontWeight: 700 }, { w: 150, h: 64 });
  const cto = node('rounded', 170, 220, 'CTO 技术', STYLE.blue, { w: 150, h: 60 });
  const cfo = node('rounded', 430, 220, 'CFO 财务', STYLE.green, { w: 150, h: 60 });
  const coo = node('rounded', 690, 220, 'COO 运营', STYLE.orange, { w: 150, h: 60 });
  const dev = node('rounded', 70, 370, '研发部', STYLE.slate, { w: 130, h: 54 });
  const product = node('rounded', 230, 370, '产品部', STYLE.slate, { w: 130, h: 54 });
  const finance = node('rounded', 430, 370, '财务部', STYLE.slate, { w: 130, h: 54 });
  const market = node('rounded', 630, 370, '市场部', STYLE.slate, { w: 130, h: 54 });
  const ops = node('rounded', 790, 370, '运营部', STYLE.slate, { w: 130, h: 54 });

  page.nodes = [ceo, cto, cfo, coo, dev, product, finance, market, ops];
  const tree = { stroke: '#94a3b8', strokeWidth: 1.6, endArrow: 'none', routing: 'orthogonal' };
  page.edges = [
    edge(ceo, cto, '', { style: tree }),
    edge(ceo, cfo, '', { style: tree }),
    edge(ceo, coo, '', { style: tree }),
    edge(cto, dev, '', { style: tree }),
    edge(cto, product, '', { style: tree }),
    edge(cfo, finance, '', { style: tree }),
    edge(coo, market, '', { style: tree }),
    edge(coo, ops, '', { style: tree }),
  ];
  return page;
}

function mindmapPage() {
  const page = createPage('产品思维导图');
  const center = node('ellipse', 430, 280, '产品规划 2027', {
    fill: '#4f46e5', stroke: '#4338ca', fontColor: '#ffffff',
    fontSize: 17, fontWeight: 700,
  }, { w: 210, h: 108 });

  const branches = [
    { x: 100, y: 90, t: '用户增长', s: STYLE.green, leaves: ['拉新渠道', '留存策略'] },
    { x: 90, y: 280, t: '体验优化', s: STYLE.blue, leaves: ['性能优化', '交互升级'] },
    { x: 100, y: 470, t: '商业化', s: STYLE.orange, leaves: ['会员体系', '广告变现'] },
    { x: 770, y: 100, t: '技术架构', s: STYLE.purple, leaves: ['微服务', '可观测性'] },
    { x: 810, y: 290, t: '数据体系', s: STYLE.teal, leaves: ['指标体系', '数据看板'] },
    { x: 770, y: 470, t: '团队建设', s: STYLE.red, leaves: ['人才梯队', '研发效能'] },
  ];

  page.nodes = [center];
  page.edges = [];

  for (const b of branches) {
    const main = node('rounded', b.x, b.y, b.t, b.s, { w: 160, h: 64 });
    page.nodes.push(main);
    page.edges.push(
      createEdge(center.id, main.id, {
        routing: 'curved',
        style: {
          stroke: b.s.stroke, strokeWidth: 2.6, endArrow: 'none',
          opacity: 1,
        },
      })
    );
    const dir = b.x < 400 ? -1 : 1;
    b.leaves.forEach((leaf, i) => {
      const lx = b.x + (dir < 0 ? 175 : -30);
      const ly = b.y + 82 + i * 52;
      const child = node('rect', lx, ly, leaf, {
        fill: '#ffffff', stroke: b.s.stroke, fontSize: 12,
      }, { w: 125, h: 40 });
      page.nodes.push(child);
      page.edges.push(
        createEdge(main.id, child.id, {
          routing: 'curved',
          style: { stroke: b.s.stroke, strokeWidth: 1.4, endArrow: 'none' },
        })
      );
    });
  }
  return page;
}

function blankPage() {
  return createPage('未命名页面');
}

export const TEMPLATES = [
  {
    id: 'approval',
    name: '审批流程',
    description: '带判断分支与归档节点的经典业务审批流程。',
    build: approvalPage,
  },
  {
    id: 'architecture',
    name: '系统架构图',
    description: '分层架构：客户端、网关、微服务与数据层。',
    build: architecturePage,
  },
  {
    id: 'login',
    name: '登录校验流程',
    description: '包含二次验证、失败重试与账号锁定分支。',
    build: loginPage,
  },
  {
    id: 'org',
    name: '组织结构图',
    description: '公司层级与部门关系，适合快速改造成团队架构。',
    build: orgPage,
  },
  {
    id: 'mindmap',
    name: '思维导图',
    description: '曲线连接的中心辐射式信息梳理模板。',
    build: mindmapPage,
  },
  {
    id: 'blank',
    name: '空白页面',
    description: '从零开始，创建完全自定义的图表。',
    build: blankPage,
  },
];

export function getTemplate(id) {
  return TEMPLATES.find((t) => t.id === id) || TEMPLATES[0];
}

export function buildTemplateDoc(id) {
  const t = getTemplate(id);
  const page = t.build();
  return createDoc(page);
}
