/* 本地持久化（localStorage） */

const DOC_KEY = 'flowforge.studio.doc.v2';
const THEME_KEY = 'flowforge.studio.theme';
const UI_KEY = 'flowforge.studio.ui';

export function saveDoc(doc) {
  const payload = JSON.stringify({ savedAt: Date.now(), doc });
  localStorage.setItem(DOC_KEY, payload);
  return Date.now();
}

export function loadDoc() {
  try {
    const raw = localStorage.getItem(DOC_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.doc) return null;
    return { doc: parsed.doc, savedAt: parsed.savedAt || 0 };
  } catch (e) {
    console.warn('[FlowForge] 读取本地文档失败', e);
    return null;
  }
}

export function clearDoc() {
  try {
    localStorage.removeItem(DOC_KEY);
  } catch (e) {
    /* ignore */
  }
}

export function saveTheme(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch (e) {
    /* ignore */
  }
}

export function loadTheme() {
  try {
    const t = localStorage.getItem(THEME_KEY);
    if (t === 'dark' || t === 'light') return t;
  } catch (e) {
    /* ignore */
  }
  return 'light';
}

export function saveUI(ui) {
  try {
    localStorage.setItem(UI_KEY, JSON.stringify(ui));
  } catch (e) {
    /* ignore */
  }
}

export function loadUI() {
  try {
    const raw = localStorage.getItem(UI_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}
