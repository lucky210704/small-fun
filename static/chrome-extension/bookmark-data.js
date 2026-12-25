'use strict';

const clean = v => String(v || '').replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, '').trim();
const keygen = () => 'x' + (crypto.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2));

function safeURL(value) {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    if (!['http:', 'https:', 'file:', 'chrome-extension:'].includes(url.protocol) || url.password || url.username) return null;
    return url;
  } catch {
    return null;
  }
}

const emptyLibrary = {
  format: 1, id: 'xy-4df920de', rev: 0, items: [], icons: [],
  folders: [{ id: 'g1', name: '书签栏', p: '' }],
  prefs: { theme: 0, view: 'grid', sort: 'hand', closed: [] }
};
const sorts={hand:'手动排序',az:'名称升序',za:'名称降序',new:'最新添加',popular:'访问最多'};

function validate(d) {
  if(!d||d.format!==1||d.id!==emptyLibrary.id||!Array.isArray(d.folders)||!Array.isArray(d.items)||!d.prefs||Array.isArray(d.prefs)||!Array.isArray(d.prefs.closed))throw Error();
  const parents=new Map(d.folders.map(f=>[f.id,f.p]));
  const validID = s=>typeof s==='string'&&/^[gbx][0-9a-z-]+$/.test(s);
  if(new Set([...d.folders,...d.items].map(o=>o.id)).size!==d.folders.length+d.items.length)throw Error();
  for(const f of d.folders) {
    if(!validID(f.id)||typeof f.name!=='string'||typeof f.p!=='string')throw Error();
    const seen=new Set();
    for(let i=f.id;i;i=parents.get(i)){
      if(seen.has(i)||!parents.has(i))throw Error();
      seen.add(i);
    }
  }
  for(const b of d.items){
    if(!validID(b.id)||typeof b.name!=='string'||!safeURL(b.url)||typeof b.f!=='string'||(b.f&&!parents.has(b.f)))throw Error();
    if(!Number.isInteger(b.ico))b.ico=-1;
  }
  if(!Object.hasOwn(sorts,d.prefs.sort))d.prefs.sort='hand';
  if(!['grid','list'].includes(d.prefs.view))d.prefs.view='grid';
  if(![0,1,2].includes(d.prefs.theme))d.prefs.theme=0;
  if(!Number.isSafeInteger(d.rev)||d.rev<0||d.rev>=Number.MAX_SAFE_INTEGER)d.rev=0;
  if(!Array.isArray(d.icons))d.icons=[];
  return d;
}

function libraryFromChrome(payload, prefs = emptyLibrary.prefs){
  const items=[],folders=[],paths=new Map();
  let skipped=0;
  function addFolder(name,p){
    const id=keygen();
    folders.push({id,name:clean(name)||'未命名文件夹',p});
    return id;
  }
  function addBookmark(row,f){
    const url=safeURL(row.url);
    if(!url){skipped++;return}
    items.push({id:keygen(),name:clean(row.title)||url.hostname||'本机文件',url:url.href,f,at:Number(row.dateAdded)||Date.now(),ico:-1});
  }
  function walk(nodes,parent){
    for(const node of nodes){
      if(Object.hasOwn(node,'url'))addBookmark(node,parent);
      else if(node.children)walk(node.children,addFolder(node.title,parent));
    }
  }
  if(Array.isArray(payload.tree)){
    for(const root of payload.tree)walk(root.children||[],'');
  }else{
    for(const row of payload.bookmarks){
      let parent='';
      for(const name of Array.isArray(row.folderPath)?row.folderPath:[]){
        const key=JSON.stringify([parent,name]);
        if(!paths.has(key))paths.set(key,addFolder(name,parent));
        parent=paths.get(key);
      }
      addBookmark(row,parent);
    }
  }
  return {format:1,id:emptyLibrary.id,rev:0,items,folders,icons:[],prefs:{...prefs,closed:[]},skipped};
}

// Plan against an immutable snapshot. Opening or cancelling a preview never
// mutates the current library, its icon table, or any earlier undo snapshot.
function planMerge(current, incoming, smart, drawings = {}) {
  const items = current.items.slice();
  const folders = current.folders.slice();
  const icons = current.icons.slice();
  const ids = new Set([...items, ...folders].map(row => row.id));
  const uniqueId = preferred => {
    const id = ids.has(preferred) ? keygen() : preferred;
    ids.add(id);
    return id;
  };

  // A slash is legal in a folder name. Use parent IDs, not joined path strings.
  const folderKey = (parent, name) => JSON.stringify([parent, clean(name).normalize()]);
  const byPath = new Map(folders.map(f => [folderKey(f.p, f.name), f.id]));
  const source = new Map(incoming.folders.map(f => [f.id, f]));
  const mapped = new Map([['', '']]);
  const newFolders = new Map();
  function resolveFolder(id) {
    const chain = [];
    while (!mapped.has(id)) {
      const folder = source.get(id);
      chain.push(folder);
      id = folder.p;
    }
    let parent = mapped.get(id);
    while (chain.length) {
      const folder = chain.pop();
      const key = folderKey(parent, folder.name);
      if (!byPath.has(key)) {
        const row = { id: uniqueId(folder.id), name: folder.name, p: parent };
        newFolders.set(row.id, row);
        byPath.set(key, row.id);
      }
      parent = byPath.get(key);
      mapped.set(folder.id, parent);
    }
    return parent;
  }
  for (const folder of incoming.folders) resolveFolder(folder.id);
  const needed = new Set();
  function includeFolder(id) {
    while (newFolders.has(id) && !needed.has(id)) {
      needed.add(id);
      id = newFolders.get(id).p;
    }
  }
  if (smart) {
    // Preserve intentionally empty folders without creating empty copies of
    // branches whose only contents were duplicate URLs.
    const nonempty = new Set(incoming.folders.map(f => f.p));
    for (const item of incoming.items) nonempty.add(item.f);
    for (const folder of incoming.folders) {
      if (!nonempty.has(folder.id)) includeFolder(mapped.get(folder.id));
    }
  }

  // The original library reserves certain icon slots for inline SVGs.
  // Never move a bitmap into a slot where it would render as another logo.
  const usedIcons = new Set(items.map(item => item.ico));
  const iconIndices = new Map();
  icons.forEach((image, index) => {
    if (image && !Object.hasOwn(drawings, index)) iconIndices.set(image, index);
  });
  function importIcon(index) {
    if (index < 0) return -1;
    const image = incoming.icons[index];
    if (Object.hasOwn(drawings, index)) {
      if (image && !icons[index]) {
        while (icons.length < index) icons.push(null);
        icons[index] = image;
      }
      return index;
    }
    if (!image) return -1;
    if (iconIndices.has(image)) return iconIndices.get(image);
    let target = !icons[index] && !usedIcons.has(index) ? index : icons.length;
    while (Object.hasOwn(drawings, target) || usedIcons.has(target)) target++;
    while (icons.length < target) icons.push(null);
    icons[target] = image;
    iconIndices.set(image, target);
    return target;
  }

  // URL.href normalizes the host and default port. Keep queries and fragments
  // intact because many apps use them to address different documents.
  const byURL = new Map();
  items.forEach((item, index) => {
    const key = safeURL(item.url).href;
    if (!byURL.has(key)) byURL.set(key, index);
  });
  const updated = new Set();
  const samples = [];
  let duplicates = 0, conflicts = 0;
  for (const row of incoming.items) {
    const key = safeURL(row.url).href;
    const f = mapped.get(row.f);
    if (!byURL.has(key)) {
      includeFolder(f);
      byURL.set(key, items.length);
      items.push({ ...row, id: uniqueId(row.id), f, ico: importIcon(row.ico) });
      continue;
    }

    const index = byURL.get(key);
    const existing = items[index];
    if (existing.f !== f || clean(existing.name) !== clean(row.name)) {
      conflicts++;
      if (samples.length < 8) samples.push({ existing, incoming: row });
    } else {
      duplicates++;
    }
    if (!smart) continue;
    const additions = {};
    if (!existing.star && row.star === true) additions.star = true;
    if (!clean(existing.name) && clean(row.name)) additions.name = row.name;
    if (!Object.hasOwn(drawings, existing.ico) && !icons[existing.ico] && row.ico >= 0) {
      const ico = importIcon(row.ico);
      if (ico >= 0) additions.ico = ico;
    }
    if (Object.keys(additions).length) {
      items[index] = { ...existing, ...additions };
      if (index < current.items.length) updated.add(index);
    }
  }
  for (const folder of newFolders.values()) {
    if (needed.has(folder.id)) folders.push(folder);
  }
  return {
    library: { ...current, items, folders, icons },
    added: items.length - current.items.length,
    addedFolders: folders.length - current.folders.length,
    updated: updated.size,
    duplicates, conflicts, samples
  };
}
