'use strict';

// Keep the JSON format used by the original exporter, including the full tree
// for "all" so that importing it can restore empty and identically named folders.
async function readChromeBookmarks(page = null) {
  const tree = await chrome.bookmarks.getTree();
  const bookmarks = [];
  const target = page && normalizeUrl(page.url);

  function normalizeUrl(url) {
    try {
      const a = new URL(url);
      a.hash = '';
      const href = a.href;
      return href.endsWith('/') && a.pathname !== '/' ? href.slice(0, -1) : href;
    } catch {
      return String(url || '');
    }
  }

  function walk(nodes, folderPath) {
    for (const node of nodes) {
      if (!node.url) {
        walk(node.children || [], node.title ? [...folderPath, node.title] : folderPath);
      } else if (!page || normalizeUrl(node.url) === target) {
        bookmarks.push({
          id: node.id,
          title: node.title || '',
          url: node.url,
          parentId: node.parentId || '',
          folderPath,
          dateAdded: node.dateAdded || 0
        });
      }
    }
  }
  walk(tree, []);

  return {
    format: 'chrome-bookmarks',
    version: 1,
    source: 'chrome',
    exportedAt: new Date().toISOString(),
    scope: page ? 'page' : 'all',
    browser: 'chrome',
    page,
    count: bookmarks.length,
    bookmarks,
    tree: page ? undefined : tree
  };
}
