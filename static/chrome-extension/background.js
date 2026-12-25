'use strict';

const libraryUrl = chrome.runtime.getURL('bookmark.html');
let opening = false;

async function openLibrary(tab) {
  // “当前页书签”指点击图标前的网页。仅在本次浏览器会话内保留。
  if (tab.url !== libraryUrl) {
    const sourcePage = /^(https?|file):/.test(tab.url)
      ? { url: tab.url, title: tab.title || '' }
      : null;
    // 来源页导出不可用时，仍应能打开书签页。
    try {
      await chrome.storage.session.set({ sourcePage });
    } catch {
      await chrome.storage.session.remove('sourcePage').catch(() => {});
    }
  }

  const pages = await chrome.runtime.getContexts({
    contextTypes: ['TAB'],
    documentUrls: [libraryUrl]
  });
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
