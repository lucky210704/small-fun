'use strict';

const startPage = (() => {
  const themes = { white: '纯白', glass: '渐变玻璃', sky: '浅色星空' };
  const theme = prefs => typeof prefs.startTheme === 'string' && Object.hasOwn(themes, prefs.startTheme) ? prefs.startTheme : 'glass';
  const limit = 12;

  function frequent(items) {
    // Sort a copy, leaving the library's manual order and folder tree intact.
    const ranked = items.filter(b => b.hideOnStart !== true).sort((a, b) =>
      (b.hits || 0) - (a.hits || 0) || (b.seen || 0) - (a.seen || 0) || (b.at || 0) - (a.at || 0));
    const result = [], seen = new Set();
    for (const b of ranked) {
      const url = safeURL(b.url);
      if (!url || seen.has(url.href)) continue;
      seen.add(url.href);
      result.push(b);
      if (result.length === limit) break;
    }
    return result;
  }

  // A full restore can preserve duplicate bookmarks in different folders.
  // Hide the URL everywhere on the start page without changing the folders.
  function hide(items, bookmark) {
    const href = safeURL(bookmark.url).href;
    for (const item of items) {
      if (safeURL(item.url)?.href === href) item.hideOnStart = true;
    }
  }

  // Ask Chrome for locally cached favicons only. On a cache miss Chrome can
  // return its generic globe instead of an error. Keep the monogram in that case.
  const favicons = new Map();
  let genericIcon;
  async function cachedIcon(href) {
    const src = new URL(chrome.runtime.getURL('_favicon/'));
    src.searchParams.set('pageUrl', href);
    src.searchParams.set('size', '64');
    const img = new Image();
    img.src = src.href;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 16;
    canvas.getContext('2d').drawImage(img, 0, 0, 16, 16);
    return { src: img.src, pixels: canvas.toDataURL() };
  }
  async function showIcon(slot, href) {
    try {
      genericIcon ??= cachedIcon('https://no-favicon.invalid/').catch(() => null);
      if (!favicons.has(href)) favicons.set(href, cachedIcon(href));
      const [image, fallback] = await Promise.all([favicons.get(href), genericIcon]);
      if (!slot.isConnected || image.pixels === fallback?.pixels) return;
      const img = new Image();
      img.alt = '';
      img.draggable = false;
      img.src = image.src;
      slot.replaceChildren(img);
    } catch {
      favicons.delete(href);
    }
  }

  function appearance(prefs) {
    const style = theme(prefs);
    document.documentElement.dataset.start = style;
    document.querySelector('#hero').hidden = prefs.startClock === false;
    document.querySelector('meta[name="theme-color"]').content =
      { white: '#ffffff', glass: '#eef4ff', sky: '#d8e5ff' }[style];
  }

  function render(root, db, { badge, esc, icon }) {
    appearance(db.prefs);
    const items = frequent(db.items);
    const target = db.prefs.same ? '_self' : '_blank';
    const tiles = items.map(b => {
      const url = safeURL(b.url);
      const name = clean(b.name) || url.hostname || '本机文件';
      const color = Array.from(url.hostname || name).reduce((n, c) => (n * 31 + c.codePointAt(0)) % 360, 0);
      const symbol = b.ico >= 0 || url.protocol === 'file:' ? badge(b, url) : esc(Array.from(name)[0].toUpperCase());
      return `<article class="quickTile" data-book="${b.id}" style="--hue:${color}">
        <a draggable="false" href="${esc(b.url)}" target="${target}" rel="noopener noreferrer" title="${esc(name+' · '+url.host)}">
          <span class="tileFace"><span class="tileSymbol" aria-hidden="true">${symbol}</span></span>
          <bdi>${esc(name)}</bdi>
        </a>
        <button class="tileMenu" data-act="bookMenu" data-id="${b.id}" aria-haspopup="true" aria-label="更多操作 · ${esc(name)}">${icon('more')}</button>
      </article>`;
    });
    function action(act, glyph, label) {
      return `<button type="button" class="quickTile tileAction" data-act="${act}">
        <span class="tileFace">${icon(glyph)}</span><bdi>${label}</bdi></button>`;
    }
    if (items.length < limit) tiles.push(action('add', 'plus', '添加书签'));
    if (!db.items.length) tiles.push(action('import', 'download', '导入书签'));
    root.innerHTML = tiles.join('');
    root.querySelectorAll('[data-book]').forEach((tile, index) => {
      const item = items[index];
      if (item.ico < 0 && /^https?:/i.test(item.url)) showIcon(tile.querySelector('.tileSymbol'), item.url);
    });
  }
  return { themes, theme, appearance, render, hide };
})();
