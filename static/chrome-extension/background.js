'use strict';

importScripts('bookmark-data.js', 'chrome-bookmarks.js', 'updates.js');

const libraryUrl = chrome.runtime.getURL('bookmark.html');
const newTabUrl = chrome.runtime.getURL(chrome.runtime.getManifest().chrome_url_overrides.newtab);
let opening = false;

async function openLibrary(tab) {
  const { simpleNewTab } = await chrome.storage.local.get('simpleNewTab');
  const pages = await chrome.runtime.getContexts({
    contextTypes: ['TAB'],
    documentUrls: simpleNewTab === false ? [libraryUrl, newTabUrl] : [libraryUrl]
  });
  // Chrome reports an overridden tab as chrome://newtab/ in the tab strip.
  if (pages.some(page => page.tabId === tab.id)) return;

  // “当前页书签”指点击图标前的网页。仅在本次浏览器会话内保留。
  if (tab.url !== libraryUrl) {
    const sourcePage = /^(https?|file):/.test(tab.url)
      ? { url: tab.url, title: tab.title || '' }
      : null;
    // 来源页导出不可用时，仍应能打开书签页。
    try {
      const { privateSession } = await chrome.storage.session.get('privateSession');
      await chrome.storage.session.set({ sourcePage: privateSession ? null : sourcePage });
    } catch {
      await chrome.storage.session.remove('sourcePage').catch(() => {});
    }
  }

  const page = pages.find(item => item.windowId === tab.windowId) || pages[0];
  if (page) {
    // 查找和激活之间，原来的标签页可能已经被关闭。
    const active = await chrome.tabs.update(page.tabId, { active: true }).catch(() => null);
    if (active) {
      if (active.windowId !== tab.windowId) {
        await chrome.windows.update(active.windowId, { focused: true });
      }
      return;
    }
  }
  await chrome.tabs.create({ url: libraryUrl, active: true });
}

chrome.action.onClicked.addListener(async tab => {
  if (opening) return;
  opening = true;
  try {
    await openLibrary(tab);
  } finally {
    opening = false;
  }
});

// Keep only the new Chrome IDs until their batch is saved. A worker restart
// between the native bookmark dialog and the merge must not lose the batch.
const pending = new Set();
let collecting = true, importing = false, capturing = false, captureTimer;
let writingIds = false, idsChanged = false;
const captureFailed = () => chrome.storage.session.set({ captureFailed: true });

async function rememberPending() {
  idsChanged = true;
  if (writingIds) return;
  writingIds = true;
  try {
    do {
      idsChanged = false;
      await chrome.storage.local.set({ captureIds: [...pending] });
    } while (idsChanged);
  } catch {
    await captureFailed();
  } finally {
    writingIds = false;
  }
}

function scheduleCapture() {
  clearTimeout(captureTimer);
  if (!importing && !capturing && pending.size) captureTimer = setTimeout(captureBookmarks, 1000);
}

const captureReady = chrome.storage.local.get(['collectChrome', 'captureIds']).then(({ collectChrome, captureIds }) => {
  collecting = collectChrome !== false;
  if (collecting && Array.isArray(captureIds)) {
    for (const id of captureIds) pending.add(id);
    scheduleCapture();
  }
}).catch(captureFailed);

chrome.storage.local.onChanged.addListener(async changes => {
  if (!changes.collectChrome) return;
  await captureReady;
  collecting = changes.collectChrome.newValue !== false;
  if (!collecting) {
    clearTimeout(captureTimer);
    pending.clear();
    rememberPending();
    await chrome.storage.session.remove('captureFailed');
  }
});

async function captureBookmarks() {
  if (!collecting || !pending.size || importing || capturing) return;
  capturing = true;
  const ids = new Set(pending);
  let failed = false;
  try {
    const { bookmarks } = await readChromeBookmarks(null, ids);
    if (bookmarks.length) {
      const incoming = libraryFromChrome({ bookmarks });
      // The native collector always appends to the default library. It never
      // opens a private space, even when the user has one unlocked.
      await withLibraryLock(async (current, last, enabled) => {
        if (!enabled || !collecting) return;
        const { library, added } = planMerge(current, incoming, false);
        if (!added) return;
        library.rev = Math.max(Date.now(), current.rev + 1);
        // A run of automatic captures only appends items. Open editors can
        // keep their forms and undo history when they see these revisions.
        const base = last?.rev === current.rev ? last.base : current.rev;
        await chrome.storage.local.set({ library, capture: { rev: library.rev, base } });
      });
    }
    for (const id of ids) pending.delete(id);
    rememberPending();
    await chrome.storage.session.remove('captureFailed');
  } catch {
    failed = true;
    await captureFailed();
  } finally {
    capturing = false;
    if (!failed || [...pending].some(id => !ids.has(id))) scheduleCapture();
  }
}

chrome.bookmarks.onCreated.addListener(async (id, node) => {
  if (!node.url || node.url === libraryUrl || node.url === newTabUrl || !safeURL(node.url)) return;
  await captureReady;
  if (!collecting) return;
  pending.add(id);
  rememberPending();
  scheduleCapture();
});

// Re-read the current title and folder after changes in the native dialog.
chrome.bookmarks.onChanged.addListener(id => { if (pending.has(id)) scheduleCapture(); });
chrome.bookmarks.onMoved.addListener(id => { if (pending.has(id)) scheduleCapture(); });
chrome.bookmarks.onRemoved.addListener(id => { if (pending.delete(id)) rememberPending(); });
chrome.bookmarks.onImportBegan.addListener(() => { importing = true; clearTimeout(captureTimer); });
chrome.bookmarks.onImportEnded.addListener(() => { importing = false; scheduleCapture(); });
chrome.runtime.onStartup.addListener(() => captureReady.then(scheduleCapture));
