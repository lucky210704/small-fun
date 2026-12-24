'use strict';

const pageEl = document.getElementById('page');
const statusEl = document.getElementById('status');
const exportPageBtn = document.getElementById('exportPage');
const exportAllBtn = document.getElementById('exportAll');

function setStatus(text, bad) {
  statusEl.hidden = !text;
  statusEl.textContent = text || '';
  statusEl.classList.toggle('bad', !!bad);
}

function stamp() {
  const d = new Date();
  const n = v => String(v).padStart(2, '0');
  return `${d.getFullYear()}${n(d.getMonth() + 1)}${n(d.getDate())}-${n(d.getHours())}${n(d.getMinutes())}${n(d.getSeconds())}`;
}

function normalizeUrl(url) {
  try {
    const a = new URL(url);
    a.hash = '';
    let href = a.href;
    if (href.endsWith('/') && a.pathname !== '/') href = href.slice(0, -1);
    return href;
  } catch {
    return String(url || '');
  }
}

function folderPath(nodes, parentId) {
  const names = [];
  let id = parentId;
  const guard = new Set();
  while (id && !guard.has(id)) {
    guard.add(id);
    const node = nodes.get(id);
    if (!node) break;
    if (node.title) names.unshift(node.title);
    id = node.parentId;
  }
  return names;
}

async function loadTree() {
  const tree = await chrome.bookmarks.getTree();
  const nodes = new Map();
  const bookmarks = [];
  function walk(list, parentId) {
    for (const node of list || []) {
      nodes.set(node.id, node);
      if (node.url) {
        bookmarks.push({
          id: node.id,
          title: node.title || '',
          url: node.url,
          parentId: node.parentId || parentId || '',
          folderPath: folderPath(nodes, node.parentId || parentId),
          dateAdded: node.dateAdded || 0
        });
      }
      if (node.children) walk(node.children, node.id);
    }
  }
  walk(tree, '');
  return { tree, bookmarks };
}

async function currentTab() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0] || null;
}

function downloadJson(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  return chrome.downloads.download({ url, filename, saveAs: true }).finally(() => {
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  });
}

async function exportPayload(scope, tab) {
  const { tree, bookmarks } = await loadTree();
  const pageUrl = tab?.url || '';
  const matched = scope === 'page'
    ? bookmarks.filter(item => normalizeUrl(item.url) === normalizeUrl(pageUrl) || item.url === pageUrl)
    : bookmarks;
  return {
    format: 'chrome-bookmarks',
    version: 1,
    source: 'chrome',
    exportedAt: new Date().toISOString(),
    scope,
    browser: 'chrome',
    page: scope === 'page' ? { title: tab?.title || '', url: pageUrl } : null,
    count: matched.length,
    bookmarks: matched,
    tree: scope === 'all' ? tree : undefined
  };
}

async function runExport(scope) {
  exportPageBtn.disabled = true;
  exportAllBtn.disabled = true;
  setStatus('正在导出…');
  try {
    const tab = await currentTab();
    if (scope === 'page' && (!tab || !tab.url)) throw new Error('无法读取当前页面');
    const payload = await exportPayload(scope, tab);
    const filename = scope === 'page' ? `当前页书签-${stamp()}.json` : `全部书签-${stamp()}.json`;
    await downloadJson(filename, payload);
    setStatus(scope === 'page'
      ? `已导出当前页 ${payload.count} 条书签`
      : `已导出全部 ${payload.count} 条书签`);
  } catch (err) {
    setStatus(err.message || '导出失败', true);
  } finally {
    exportPageBtn.disabled = false;
    exportAllBtn.disabled = false;
  }
}

currentTab().then(tab => {
  if (!tab) {
    pageEl.textContent = '无法读取当前页面';
    return;
  }
  pageEl.textContent = (tab.title || '当前页面') + '\n' + (tab.url || '');
}).catch(() => {
  pageEl.textContent = '无法读取当前页面';
});

exportPageBtn.addEventListener('click', () => runExport('page'));
exportAllBtn.addEventListener('click', () => runExport('all'));
