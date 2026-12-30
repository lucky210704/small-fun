'use strict';
document.addEventListener('DOMContentLoaded', async () => {
  const inExtension=location.protocol==='chrome-extension:';
  // Chrome's new-tab override is fixed in the manifest. Resolve its preference
  // before starting the library. The toolbar opens bookmark.html without a query.
  let newTabFailed=false,simpleMode=false;
  if(inExtension&&location.search==='?newtab'){
    try{
      const {showOnNewTab,simpleNewTab}=await chrome.storage.local.get(['showOnNewTab','simpleNewTab']);
      simpleMode=simpleNewTab!==false;
      if(showOnNewTab===false&&performance.getEntriesByType('navigation')[0]?.type!=='back_forward'){
        const tab=await chrome.tabs.getCurrent();
        if(!Number.isInteger(tab?.id))throw Error();
        // chrome://newtab/ would invoke the override again. Always target our
        // own tab, even if the user has already switched to another window.
        await chrome.tabs.update(tab.id,{url:'chrome://new-tab-page/'});
        return;
      }
    }catch{newTabFailed=true}
  }
  const shell=document.documentElement.cloneNode(true);
  const $ = s => document.querySelector(s);
  const all = s => Array.from(document.querySelectorAll(s));
  const html = document.documentElement, body = document.body;
  const q = $('#query'), modal = $('#modal'), pop = $('#pop'), groups = $('#groups');
  const launchpad=$('#launchpad');
  if(simpleMode){
    html.dataset.start='glass';
    $('#hero').setAttribute('aria-label','时间和日期');
    $('#openLibrary').hidden=false;
  }
  const icons = {
    library:'<path d="M4 4v16M8 4v16M12 7v13M16 4l4 16" stroke-width="2.2"/>',
    lock:'<rect x="4.5" y="10" width="15" height="11" rx="2.5"/><path d="M7.5 10V7a4.5 4.5 0 0 1 9 0v3M12 14v3"/>',
    cube:'<path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5"/>',
    grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    list:'<path d="M8 5h13M8 12h13M8 19h13M3 5h.9M3 12h.9M3 19h.9"/>',
    star:'<path d="m12 2.4 3 6.2 6.8 1-4.9 4.8 1.2 6.9-6.1-3.2-6.1 3.2 1.2-6.9-4.9-4.8 6.8-1Z"/>',
    folder:'<path d="M2.5 7V6a2 2 0 0 1 2-2h5l2.2 2.5h7.8a2 2 0 0 1 2 2v9.4a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2V7Z" fill="currentColor" fill-opacity=".12"/><path d="M2.5 9.2h19"/>',
    clock:'<path d="M3.4 8A9.4 9.4 0 1 1 2.6 14M2 3v5.6h5.3M12 7v5l3.5 2"/>',
    magic:'<path d="M10 5c.9 5.5 2.1 6.9 7.5 7.9C12 14 11 15 10 21c-1.1-6-2.2-7-8-8.1C7.8 11.9 8.9 10.5 10 5ZM18 2v6m-3-3h6m-2 12v4m-2-2h4"/>',
    pause:'<path d="M8 5v14m8-14v14" stroke-width="3"/>',
    settings:'<path d="m9.8 2-.7 2.5-2 .99-2.7-.35-2.2 3.8 1.7 2v2.1L2.2 15l2.2 3.8 2.7-.36 2 1 .7 2.5h4.4l.7-2.5 2-1 2.7.36 2.2-3.8-1.7-2v-2l1.7-2-2.2-3.8-2.7.35-2-1-.7-2.5Z"/><circle cx="12" cy="12" r="3.4"/>',
    up:'<path d="M12 20V4m-7 7 7-7 7 7"/>',down:'<path d="m6 9 6 6 6-6"/>',next:'<path d="m9 6 6 6-6 6"/>',
    plus:'<path d="M5 12h14M12 5v14" stroke-width="2.1"/>',close:'<path d="M6 6l12 12M18 6 6 18"/>',
    search:'<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
    sort:'<path d="M8 20V4m-4 4 4-4 4 4m4-4v16m-4-4 4 4 4-4"/>',
    panel:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/>',
    more:'<g fill="currentColor" stroke="none"><circle cx="4.5" cy="12" r="1.65"/><circle cx="12" cy="12" r="1.65"/><circle cx="19.5" cy="12" r="1.65"/></g>',
    edit:'<path d="m15 5 4 4M4 16 17 3a1.5 1.5 0 0 1 2 0l2 2a1.5 1.5 0 0 1 0 2L8 20l-5 1Z"/>',
    trash:'<path d="M3 6h18M9 6V3h6v3M5 6l1.4 14a1.3 1.3 0 0 0 1.3 1.2h8.6a1.3 1.3 0 0 0 1.3-1.2L19 6m-9 4v7m4-7v7"/>',
    copy:'<rect x="8" y="8" width="13" height="13" rx="2.5"/><path d="M5 16H4a1.5 1.5 0 0 1-1.5-1.5v-10a2 2 0 0 1 2-2h10A1.5 1.5 0 0 1 16 4v1"/>',
    link:'<path d="M14 10a5.1 5.1 0 0 0-7-.2L3.7 13a5.1 5.1 0 1 0 7.2 7.2L13 18m-3-4a5.1 5.1 0 0 0 7 .2l3.3-3.2a5.1 5.1 0 1 0-7.2-7.2L11 6"/>',
    user:'<circle cx="12" cy="7.5" r="4"/><path d="M4 21a8 7 0 0 1 16 0"/>',
    check:'<path d="m4 12 5 5L20 6"/>',
    pick:'<rect x="4.2" y="4.2" width="15.6" height="15.6" rx="3.2"/><path d="m8 12 2.6 2.6L16.4 9"/>',
    save:'<path d="M4 3h13l4 4v13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM8 3v6h8V3M7 21v-7h10v7"/>',
    download:'<path d="M12 3v12m-5-5 5 5 5-5M3 16v4a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-4"/>',
    upload:'<path d="M12 15V3m-5 5 5-5 5 5M3 16v4a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-4"/>',
    home:'<path d="M3 11 12 3l9 8v10h-6v-7H9v7H3Z"/>',
    arrowDown:'<path d="M12 4v16m-7-7 7 7 7-7"/>',
    hand:'<path d="M8 5h13M8 12h13M8 19h13M3 5h.2M3 12h.2M3 19h.2" stroke-width="2.5"/>',
    file:'<path d="M5 3h9l5 5v13H5zM14 3v6h5M9 13h6M9 17h4"/>',
    clear:'<path d="M2 5h20M4 5l2 16h12l2-16M9 5V2h6v3"/>',
    globe:'<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.2" ry="9.5"/><path d="M2.5 12h19"/>'
  };
  const icon = k => `<svg aria-hidden="true" viewBox="0 0 24 24" class="icon" stroke="currentColor" fill="none" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${icons[k]||''}</svg>`;
  const esc = v => String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  all('[data-icon]').forEach(el=>{el.innerHTML=icon(el.dataset.icon);if(el.title)el.setAttribute('aria-label',el.title)});
  const embeddedData=$('#data').textContent.trim();
  const seed=embeddedData?JSON.parse(embeddedData):emptyLibrary;
  const backupKey='astra:backup:'+seed.id+':'+seed.rev+':'+location.pathname;
  let sourcePage=null, isPrivate=false, switching=false;
  let db=structuredClone(seed), writable=false, saving=false, edits=[];
  let scope='all', selected=-1, flattened=[], hiddenGroups=new Set(), lastFocus=null, navExpanded=false;
  let selecting=false, picked=new Set(), shownByFolder=new Map();
  let dragging=null,dropTarget=null,after=false;
  const pages={all:'全部书签',stars:'星标收藏',recent:'最近访问'};
  const backgrounds={stars:'经典星空',gradient:'柔和渐变',solid:'纯色',ridge:'晨雾山岚',coast:'晴海白帆',city:'霓虹夜港'};
  const landscapes={ridge:'晨雾飘动',coast:'波光闪烁',city:'夜港灯光'};
  const cursorStyles={sparkle:'星尘',ribbon:'流光',ripple:'涟漪',petals:'落樱',fireflies:'萤火',links:'星链',bubbles:'气泡',off:'关闭'};
  const cardStyles={orbit:'星环',glass:'玻璃',prism:'棱镜',holo:'全息网格',porcelain:'白瓷',paper:'折纸',gilt:'黑金',neon:'霓虹'};
  const cardDefaults={cards3D:true,cardMotion:true,cardStyle:'orbit',cardDepth:60,cardGlow:65};
  const sharedLabel=inExtension?'<small>所有空间共用</small>':'';
  // Only these visual options may cross space boundaries. Older libraries used
  // one animation setting for the sky, the card tilt and the cursor.
  function readAppearance(prefs){
    const choose=(options,key,fallback)=>typeof key==='string'&&Object.hasOwn(options,key)?key:fallback;
    const percent=key=>Number.isFinite(prefs[key])?Math.min(100,Math.max(0,Math.round(prefs[key]))):cardDefaults[key];
    return {
      background:choose(backgrounds,prefs.background,'stars'),
      theme:[0,1,2].includes(prefs.theme)?prefs.theme:0,
      skyMotion:typeof prefs.skyMotion==='boolean'?prefs.skyMotion:prefs.animate!==false,
      cursorEffect:choose(cursorStyles,prefs.cursorEffect,prefs.trail===false||prefs.animate===false?'off':'sparkle'),
      cards3D:typeof prefs.cards3D==='boolean'?prefs.cards3D:cardDefaults.cards3D,
      cardMotion:typeof prefs.cardMotion==='boolean'?prefs.cardMotion:prefs.animate!==false,
      cardStyle:choose(cardStyles,prefs.cardStyle,cardDefaults.cardStyle),
      cardDepth:percent('cardDepth'),cardGlow:percent('cardGlow')
    };
  }
  let appearance=readAppearance(db.prefs),refreshAppearance=null;
  function applyCardSettings(root=groups,prefs=appearance){
    const {cards3D,cardMotion,cardStyle,cardDepth,cardGlow}=prefs;
    const grid=db.prefs.view==='grid';
    if(root===groups){
      const button=$('#cardEffects');
      button.hidden=!grid;
      button.classList.toggle('enabled',cards3D);
      button.title='3D 卡片设置 · '+(cards3D?cardStyles[cardStyle]:'已关闭');
    }
    const enabled=cards3D&&(root!==groups||grid&&!selecting&&!dragging);
    root.toggleAttribute('data-card-motion',enabled&&cardMotion);
    if(!enabled){
      delete root.dataset.cardFx;
      root.style.removeProperty('--depth');
      root.style.removeProperty('--glow');
      return;
    }
    root.dataset.cardFx=cardStyle;
    root.style.setProperty('--depth',cardDepth/100);
    root.style.setProperty('--glow',cardGlow/100);
  }
  function applyAppearance(){
    html.dataset.theme=appearance.theme;
    html.classList.toggle('daylight',['ridge','coast'].includes(appearance.background));
    $('meta[name="theme-color"]').content=appearance.background==='ridge'?'#f8f5ee':
      appearance.background==='coast'?'#edf6fb':'#090d22';
    applyCardSettings();
    anim();
  }
  function receiveAppearance(value){
    const next=readAppearance(value??emptyLibrary.prefs);
    if(Object.keys(next).every(key=>next[key]===appearance[key]))return;
    appearance=next;
    // Leave search, selection, open editors and the space's undo stack intact.
    if(!simpleMode){resetCardTilt();applyAppearance()}
    refreshAppearance?.();
  }
  async function saveAppearance(changes){
    if(!inExtension){
      Object.assign(db.prefs,changes);
      receiveAppearance(db.prefs);
      await persist();
      return writable;
    }
    const error=$('#err'),message='无法保存共享外观，请稍后重试。';
    try{
      // Merge only the changed controls so two tabs can edit different options.
      await navigator.locks.request('astra-appearance',async ()=>{
        const {libraryAppearance}=await chrome.storage.local.get('libraryAppearance');
        const next=readAppearance({...(libraryAppearance??appearance),...changes});
        if(libraryAppearance==null||Object.keys(changes).length)await chrome.storage.local.set({libraryAppearance:next});
        receiveAppearance(next);
      });
      if(error?.textContent===message)error.textContent='';
      return true;
    }catch{
      refreshAppearance?.();
      if(modal.open&&error?.isConnected)problem(message);else toast(message);
      return false;
    }
  }
  const book=id=>db.items.find(b=>b.id===id), folder=id=>db.folders.find(f=>f.id===id);
  const children=id=>db.folders.filter(f=>f.p===id);
  const contents=id=>db.items.filter(b=>b.f===id);
  const choices=['#a9acff','#72d4fe','#74dfcd','#f1b985','#dc9fff','#9cc6ff','#fa9baf','#87d8ef'];
  const tone=id=>choices[Math.abs(db.folders.findIndex(f=>f.id===id))%choices.length];
  const orderOf=(id='',depth=0)=>children(id).flatMap(f=>[{...f,depth},...orderOf(f.id,depth+1)]);
  function lineage(id){
    const names=[];
    for(let f=folder(id);f&&names.length<=db.folders.length;f=folder(f.p)) names.unshift(clean(f.name));
    return names;
  }
  const path=id=>lineage(id).join(' / ')||'未分类';
  function status(){
    const el=$('#status');
    el.classList.toggle('warn',!writable);
    el.querySelector('span').textContent=saving?'正在保存':writable?(isPrivate?'加密保存':'本地保存'):'尚未保存';
    el.title=writable?'数据保存在当前浏览器，点击导出备份':'自动保存失败，点击导出备份';
  }
  // Per-browser switches stay outside imported/exported library preferences.
  const browserPrefs={showOnNewTab:true,simpleNewTab:true,collectChrome:true,autoCheckUpdates:true,autoDownloadUpdates:true};
  let updateState={};
  let savedCount=0, writeToken=0, deferredChange=null;
  function capturedOnly(next,capture){
    return capture?.rev===next.rev&&capture.base<=db.rev&&next.rev>db.rev;
  }
  // A click in another tab must not dismiss an editor, clear its undo stack,
  // or overwrite a simultaneous click. A run of visit-only revisions can be
  // merged without replacing the objects held by open forms.
  function receiveVisits(next){
    const changes=next.visits;
    if(!writable||changes?.rev!==next.rev||changes.base>db.rev||next.rev<=db.rev)return false;
    const byId=new Map(next.items.map(row=>[row.id,row]));
    for(const snapshot of [db,...edits]){
      for(const item of snapshot.items){
        const row=byId.get(item.id);
        if(row?.url===item.url&&row.hits>(item.hits||0)){
          item.hits=row.hits;item.seen=row.seen;
        }
      }
    }
    db.rev=next.rev;
    return true;
  }
  function receiveCaptures(next,localEdits=false){
    const incoming={...next,items:next.items.slice(savedCount)};
    if(localEdits){
      db=planMerge(db,incoming,false,drawings).library;
    }else{
      // Keep object references held by open bookmark and folder forms.
      db.items=db.items.concat(incoming.items);
      db.folders=db.folders.concat(next.folders.slice(db.folders.length));
    }
    db.rev=next.rev;
    savedCount=next.items.length;
    // Undoing a manual edit must not also remove a later Chrome bookmark.
    edits=edits.map(previous=>planMerge(previous,incoming,false,drawings).library);
    return incoming.items.length;
  }
  function acceptChange(next,capture){
    if(!next||next.rev<=db.rev)return;
    if(saving){deferredChange={next,capture};return}
    validate(next);
    if(receiveVisits(next)){
      if(modal.open&&refreshImport)refreshImport();
      if(simpleMode||scope==='recent'||db.prefs.sort==='popular')render();
      else nav();
      return;
    }
    const automatic=capturedOnly(next,capture);
    let message='已同步其他标签页的修改';
    if(automatic){
      const added=receiveCaptures(next,!writable);
      message='已从 Chrome 收集 '+added+' 条新书签';
    }else{
      db=next;delete db.visits;savedCount=db.items.length;
      writable=true;edits=[];hiddenGroups.clear();
    }
    if(modal.open){
      if(refreshImport)refreshImport();
      else if(!automatic||['selectFolders','confirm'].includes(dialogContext))modal.close();
    }
    render();
    if(!simpleMode)toast(message);
  }
  function finishSave(){
    saving=false;status();
    const change=deferredChange;
    deferredChange=null;
    if(change){
      acceptChange(change.next,change.capture);
      if(change.conflict)toast('其他标签页已先保存，本次修改未写入，请重试。');
    }
  }
  async function persist(){
    const token=++writeToken;
    saving=true;status();
    try{
      if(inExtension){
        await privateSpaces.withCurrentLibrary(async (latest,capture,save)=>{
          if(token!==writeToken)return;
          if(latest.rev!==db.rev&&!receiveVisits(latest)){
            if(!capturedOnly(latest,capture)){
              // Do not overwrite an unrelated edit made in another tab.
              deferredChange={next:latest,capture,conflict:true};
              return;
            }
            receiveCaptures(latest,true);
            if(modal.open&&refreshImport)refreshImport();
            render();
          }
          const rev=Math.max(Date.now(),db.rev+1),count=db.items.length;
          await save({...db,rev});
          db.rev=rev;savedCount=count;
        });
      }else{
        db.rev=Math.max(Date.now(),db.rev+1);
        localStorage.setItem(backupKey,JSON.stringify(db));
      }
      if(token===writeToken)writable=true;
    }catch{
      if(token!==writeToken)return;
      writable=false;
      toast('本地保存失败，关闭前请导出备份','export','导出',10000);
    }finally{
      if(token===writeToken)finishSave();
    }
  }
  function captureWarning(){
    toast('Chrome 新收藏暂未收集，可从 Chrome 手动合并','import','导入',10000);
  }
  // Recreate the page on a space change so editors, search, cached icons and
  // undo snapshots never survive into a different space.
  function reloadSpace(){
    if(switching)return;
    switching=true;
    resetLight();
    body.inert=true;
    body.hidden=true;
    modal.close();
    if(location.search==='?newtab'&&!browserPrefs.showOnNewTab)location.replace('bookmark.html');
    else location.reload();
  }
  async function loadLibrary(){
    if(inExtension){
      const unlocked=await privateSpaces.init(reloadSpace,acceptChange);
      isPrivate=!!unlocked;
      $('#lockSpace').hidden=!isPrivate;
      const keys=Object.keys(browserPrefs);
      const {library,libraryAppearance,updateState:updates,...settings}=await chrome.storage.local.get([...keys,'libraryAppearance','updateState',...(isPrivate?[]:['library'])]);
      showUpdateState(updates);
      if(isPrivate)db=unlocked;
      else if(library!==undefined)db=validate(library);
      appearance=readAppearance(libraryAppearance??(isPrivate?emptyLibrary.prefs:db.prefs));
      delete db.visits;
      savedCount=db.items.length;
      for(const key of keys)browserPrefs[key]=settings[key]!==false;
      chrome.storage.local.onChanged.addListener(changes=>{
        if(changes.updateState)showUpdateState(changes.updateState.newValue);
        if(changes.libraryAppearance)receiveAppearance(changes.libraryAppearance.newValue);
        for(const key of keys){
          if(!changes[key])continue;
          browserPrefs[key]=changes[key].newValue!==false;
          const input=$('#'+key);
          if(input)input.checked=browserPrefs[key];
        }
        if(changes.autoCheckUpdates&&$('#autoDownloadUpdates'))$('#autoDownloadUpdates').disabled=!browserPrefs.autoCheckUpdates;
        if(changes.simpleNewTab&&$('#simpleLabel'))$('#simpleLabel').textContent=browserPrefs.simpleNewTab?'已开启':'已关闭';
        if(!isPrivate)acceptChange(changes.library?.newValue,changes.capture?.newValue);
      });
      // A restored or frozen tab may have missed the session notification.
      window.addEventListener('pagehide',()=>{body.inert=true});
      window.addEventListener('pageshow',e=>{if(e.persisted)reloadSpace()});
      document.addEventListener('visibilitychange',async ()=>{
        if(document.hidden){
          if(isPrivate)body.inert=true;
          return;
        }
        try{
          if(!await privateSpaces.matchesSession())return reloadSpace();
          if(!switching)body.inert=false;
        }catch{reloadSpace()}
      });
      // Migrate the public library's old choices once. Without a public
      // library, use defaults rather than copying any private preferences.
      if(libraryAppearance==null)await saveAppearance({});
      if(isPrivate){writable=true;return}
      const session=await chrome.storage.session.get(['sourcePage','captureFailed']).catch(()=>({}));
      sourcePage=session.sourcePage;
      if(session.captureFailed&&browserPrefs.collectChrome)captureWarning();
      chrome.storage.session.onChanged.addListener(changes=>{
        if(changes.captureFailed?.newValue&&browserPrefs.collectChrome)captureWarning();
        if(!changes.sourcePage)return;
        sourcePage=changes.sourcePage.newValue;
        refreshSourcePage();
      });
    }else{
      // A downloaded HTML backup keeps its own changes separate from the extension.
      const raw=localStorage.getItem(backupKey);
      if(raw)db=validate(JSON.parse(raw));
      window.addEventListener('storage',ev=>{
        if(ev.key===backupKey&&ev.newValue)acceptChange(JSON.parse(ev.newValue));
      });
    }
    writable=true;
  }
  let toastTimer;
  function toast(message,action='',label='',time=3400){
    const t=$('#toast');clearTimeout(toastTimer);
    t.innerHTML=`<span>${esc(message)}</span>${action?`<button data-act="${action}">${esc(label)}</button>`:''}`;
    t.hidden=false;
    toastTimer=setTimeout(()=>t.hidden=true,time);
  }
  function rememberEdit(){
    const previous=structuredClone({items:db.items,folders:db.folders,prefs:db.prefs});
    edits.push({...previous,icons:db.icons,scope});
    if(edits.length>15)edits.shift();
  }
  function mutate(work,message='',undoable=true){
    if(undoable)rememberEdit();
    work();persist();render();
    if(message)toast(message,undoable?'undo':'','撤销',8000);
  }
  function undo(){
    const prev=edits.pop();if(!prev)return;
    const {scope:previousScope,...library}=prev;
    Object.assign(db,library);
    scope=previousScope;
    hiddenGroups.clear();persist();render();
    toast('已撤销上次修改');
  }
  const digitPaths=[
    'M26 3C8 3 4 18 4 40S8 77 26 77 48 62 48 40 44 3 26 3Z',
    'M12 16 30 4V76',
    'M5 23C6 10 15 3 27 3 40 3 47 11 47 22 47 31 41 38 34 45L5 75H48',
    'M6 20C8 10 16 3 27 3 39 3 46 11 46 21 46 33 37 39 25 39H22M25 39C38 39 48 44 48 57 48 69 38 77 26 77 13 77 5 70 4 59',
    'M39 76V4H36L3 53H50',
    'M46 5H10L7 38C11 33 18 30 25 30 39 30 48 40 48 53 48 67 38 77 25 77 14 77 6 71 4 61',
    'M46 17C43 8 37 3 27 3 9 3 4 22 4 43 4 64 11 77 27 77 40 77 48 67 48 54S40 32 27 32C14 32 5 42 5 54',
    'M4 5H48L15 76',
    'M26 39C13 39 6 31 6 21 6 11 14 3 26 3S46 11 46 21C46 31 39 39 26 39 12 39 4 47 4 58S13 77 26 77 48 69 48 58 40 39 26 39Z',
    'M6 63C9 72 15 77 25 77 43 77 48 58 48 37 48 16 41 3 25 3 12 3 4 13 4 26S12 48 25 48C38 48 47 38 47 26'
  ];
  function tick(){
    const d=new Date(), n=x=>String(x).padStart(2,'0');
    const t=n(d.getHours())+':'+n(d.getMinutes()), el=$('#clock');
    if(el.dateTime!==t) {
      el.dateTime=t;el.setAttribute('aria-label',t);
      if(simpleMode)el.textContent=t;
      else el.innerHTML=[...t].map(v=>v===':'?'<i class="colon"></i>':`<svg viewBox="0 0 52 80" aria-hidden="true"><path d="${digitPaths[v]}" fill="none" stroke="#f6f9ff" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`).join('');
      $('#date').innerHTML=`${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日<small>·</small>星期${'日一二三四五六'[d.getDay()]}`;
    }
  }
  function refreshClock(){
    tick();
    setTimeout(refreshClock,60000-Date.now()%60000);
  }
  refreshClock();
  if(!/Mac|iPhone|iPad/.test(navigator.platform))$('#shortcut').textContent='Ctrl K';

  // Celestial layers share one clock and stop rendering beyond the panorama.
  const canvas=$('#space'), ctx=canvas.getContext('2d');
  canvas.width=0;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const motionLabel=()=>landscapes[appearance.background]||(appearance.background==='stars'?'星空动效':'');
  const backgroundRunning=()=>!simpleMode&&!!motionLabel()&&appearance.skyMotion&&!reduced.matches;
  let motionActive=false;
  let tiltCard=null,tiltFrame=0,tiltX=0,tiltY=0;
  const PI=Math.PI, TAU=PI*2, {sin,cos,abs,pow}=Math;
  const clamp=v=>Math.max(0,Math.min(v,1));
  let cw=0,ch=0,raf=0,last=0,epoch=0,shoot=[],motionVisible=true,skyMap;
  const dust=simpleMode?[]:Array.from({length:182},(_,i)=>({x:Math.random(),y:Math.random(),r:.4+Math.random()*1.2,f:Math.random()*TAU,i}));
  function surface(w,h){
    const c=document.createElement('canvas');c.width=w;c.height=h;return c;
  }
  // Pre-render small glow maps instead of blurring the whole page.
  const light=$('#light'),ink=light.getContext('2d');
  let daylightInk=false;
  light.width=0;
  const glowColors=['#61cfff','#c48bff','#ffb696','#63ffdb','#ff829f','#daff70','#8fffc4'];
  const dayColors=['#2167cf','#7743bf','#d37b17','#007f76','#bd396b','#829a08','#00856b'];
  const glows=simpleMode?[]:glowColors.concat(dayColors).map(color=>{
    const img=surface(96,96),p=img.getContext('2d'),g=p.createRadialGradient(48,48,0,48,48,48);
    for(const [s,hex] of [[0,'ff'],[.075,'d6'],[.21,'75'],[.44,'30'],[.73,'0e'],[1,'00']])g.addColorStop(s,color+hex);
    p.fillStyle=g;p.fillRect(0,0,96,96);return img;
  });
  function glow(c,x,y,r,color,a,ry=r){
    if(a<=0||r<=0)return;
    c.globalAlpha=clamp(a);
    const index=c===ink&&daylightInk?color+glowColors.length:color;
    c.drawImage(glows[index],x-r,y-ry,r*2,ry*2);
  }
  function star(c,x,y,size,a,color=0){
    if(a<=0||size<=0)return;
    glow(c,x,y,size*3.9,color,a*.74);
    c.globalAlpha=clamp(a);c.fillStyle=c===ink&&daylightInk?dayColors[color]:'#f5fcff';c.beginPath();
    c.moveTo(x,y-size*1.35);c.lineTo(x+size*.18,y-size*.19);
    c.lineTo(x+size,y);c.lineTo(x+size*.18,y+size*.19);
    c.lineTo(x,y+size*1.35);c.lineTo(x-size*.18,y+size*.19);
    c.lineTo(x-size,y);c.lineTo(x-size*.18,y-size*.19);c.fill();
  }
  function arc(c,x,y,r,a,b,color,opacity,width=1){
    c.beginPath();c.arc(x,y,r,a,b);c.lineWidth=width;
    c.strokeStyle=color;c.globalAlpha=clamp(opacity);c.stroke();
  }
  function resizeSky(){
    const d=Math.min(1.65,devicePixelRatio);
    cw=canvas.clientWidth;ch=canvas.clientHeight;
    canvas.width=Math.round(cw*d);canvas.height=Math.round(ch*d);ctx.setTransform(d,0,0,d,0,0);
    // Map effects to the painting, including the cropped artwork on narrow displays.
    const css=getComputedStyle($('.sky')),[w,h]=css.backgroundSize.split(' ');
    const width=w.endsWith('%')?cw*parseFloat(w)/100:parseFloat(w);
    const height=h==='auto'?width*620/1600:ch;
    const x=(cw-width)*parseFloat(css.backgroundPositionX)/100;
    const clock=$('#clock').getBoundingClientRect(),box=canvas.getBoundingClientRect();
    skyMap={sx:width/1600,sy:height/620,x,clockX:cw/2,clockY:clock.top-box.top+clock.height/2,clockH:clock.height};
  }
  // Two layers of folded vertical light. Each ray is sampled from a color strip.
  const aurora=surface(770,192),pen=aurora.getContext('2d');
  const veils=['#43ffed','#7b9dff','#9d6bff'].map((color,i)=>{
    const g=pen.createLinearGradient(0,0,0,1);
    g.addColorStop(0,color+'00');g.addColorStop(.4,color+'16');
    g.addColorStop(.72,color+'59');g.addColorStop(.89,color+'b8');
    g.addColorStop(.93,i===0?'#9cfffadc':'#b6cbffba');
    g.addColorStop(.956,color+'76');g.addColorStop(1,color+'00');
    return g;
  });
  // Reuse a soft silhouette so that the light stays behind the two worlds and the ridgeline.
  const horizon=surface(770,192);
  {
    const mask=horizon.getContext('2d');
    mask.scale(770/1600,192/355);
    for(const [x,y,r] of [[1268,151,101],[356,130,19]]){
      const fade=mask.createRadialGradient(x,y,r-2,x,y,r+6);
      fade.addColorStop(0,'#fff');fade.addColorStop(1,'#fff0');
      mask.fillStyle=fade;
      mask.fillRect(x-r-7,y-r-7,2*r+14,2*r+14);
    }
    const land=[[0,152],[110,180],[204,231],[232,229],[295,250],[338,213],[376,215],[447,264],[600,305],[850,340],[1075,274],[1129,248],[1208,274],[1265,294],[1371,207],[1440,253],[1501,194],[1600,165]];
    let j=1;
    for(let x=0;x<1600;x+=2){
      if(x>land[j][0])j++;
      const [left,a]=land[j-1],[right,b]=land[j];
      const level=a+(b-a)*(x-left)/(right-left);
      const fade=mask.createLinearGradient(0,level-42,0,level+2);
      fade.addColorStop(0,'#fff0');fade.addColorStop(1,'#fff');
      mask.fillStyle=fade;mask.fillRect(x,level-42,4,355-level+42);
    }
  }
  let auroraTime=-1;
  function auroras(t){
    if(t-auroraTime>.059){
      auroraTime=t;pen.clearRect(0,0,770,192);pen.globalCompositeOperation='lighter';
      for(let k=0;k<3;k++){
        const phase=t*.28+k*2.65;
        const count=k===2?315:389;
        pen.fillStyle=veils[k];
        for(let i=0;i<count;i++){
          const p=i/count, x=k===2?769-i:i;
          const curve=p*8.4+phase*.6+.51*sin(p*11.7-phase);
          const fold=.62*sin(curve*1.58+phase)+.31*sin(curve*2.6-phase)+.12*sin(21*p+phase*2);
          const wave=sin(p*11.2-.67*phase+.65*fold);
          const y=(k===2?72:k===1?65:69)+32*p+16*wave+11*fold+10*sin(p*7.9+phase);
          const f=p*156+11*fold+phase*3;
          const ray=.6+.18*sin(f)+.14*cos(f*2.3+phase)+.08*sin(f*5.9);
          const tall=56+38*ray+18*sin(14*p+phase)+8*fold;
          const strength=clamp((1-p)*2.6-.18)*clamp((p+.07)*8);
          pen.globalAlpha=clamp(strength*(.46+ray*.56+fold*.24)*(k===0?.66:k===1?.38:.31));
          pen.setTransform(1,0,(k===2?1:-1)*tall*.14,tall,x,y-tall*.92);
          pen.fillRect(0,0,1.85,1);
        }
      }
      pen.resetTransform();
      pen.globalCompositeOperation='destination-out';
      pen.globalAlpha=1;pen.drawImage(horizon,0,0);
    }
    ctx.globalAlpha=.67;
    ctx.drawImage(aurora,0,0,1600,355);
  }
  // Rings follow the painted planet's inclination. Hide the back half inside the limb.
  function planet(t){
    ctx.save();ctx.translate(1268,151);ctx.rotate(-.3418);
    for(let i=0;i<3;i++){
      const r=[181,221,263][i],h=r*(i===2?.213:.225);
      const a=t*[.56,.34,.25][i]+[2.42,5.71,.38][i];
      const palette=['#b7ebff','#ffdcff','#ae97ff'];
      const color=[0,1,1][i];
      for(let j=0;j<46;j++){
        const v=a-j*.022,x=r*cos(v),y=h*sin(v);
        if(y<0&&x*x+y*y<10180)continue;
        const w=(1-j/46)**2;
        ctx.globalAlpha=w*.82;ctx.strokeStyle=palette[i];ctx.lineWidth=.5+w*.85;
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(r*cos(v-.024),h*sin(v-.024));ctx.stroke();
        if(j%6===0)glow(ctx,x,y,12,color,w*.39);
        if(!j){
          const pulse=1+.24*sin(t*3.4+i);
          glow(ctx,x,y,37,color,.72,3.8);star(ctx,x,y,(i===2?4:6)*pulse,1,color);
        }
      }
      for(let j=0;j<32;j++){
        const v=a*.66+TAU*j/32+i*3,m=r+6*sin(j*13.32),x=m*cos(v),y=h*sin(v);
        if(y<0&&x*x+y*y<10300)continue;
        ctx.fillStyle=palette[i];ctx.globalAlpha=.3+.29*cos(v*9+t*1.4);
        ctx.fillRect(x,y,1.55,1.3);
      }
    }
    ctx.restore();
    const p=.54+.19*sin(t*1.44);
    glow(ctx,1184,96,84,0,p*.62,7);
    star(ctx,1184,96,6.6+2*sin(t*1.44),p,0);
  }
  function lantern(t){
    const x=284,y=252,a=.7+.24*sin(2.6*t);
    glow(ctx,x,y,37,0,a);glow(ctx,x,y,86,0,a*.8,3);
    star(ctx,x,y,5+a*3,.9,3);
    // Stardust lifts from the traveller's staff, carried by the wind.
    for(let i=0;i<55;i++){
      const p=(i*.618+t*.159)%1,w=sin(PI*p),u=p*9+t*.72+i*.33;
      const px=x+85*p+29*p*sin(u)+10*w*cos(i*9.1);
      const py=y-p*(74+31*cos(i*12.91))+10*w*cos(u);
      if(i%7===0)star(ctx,px,py,3.3*w,w*.96,3);
      else glow(ctx,px,py,1.8+4.8*w,i%2?0:3,w*.92);
    }
    glow(ctx,1317,320,28,2,.31+.13*sin(t*1.65));
    for(let i=0;i<76;i++){
      const point=dust[i],z=(point.y+t*.041)%1;
      const x=815+(point.x-.5)*(290+z*245)+sin(t*.84+point.f)*10;
      const y=367+z*z*61,light=(.48+.48*cos(t*2+point.f*4))*(1-z*.6);
      glow(ctx,x,y,3+point.r*16,i%3===0?1:0,light,1.1+point.r*.6);
    }
  }
  // A rotating celestial dial sits behind the existing clock, outside the digits.
  function dial(t){
    const {clockX:x,clockY:y,clockH:size}=skyMap;
    ctx.save();ctx.translate(x,y);
    const s=Math.min(size/80,cw/535);
    ctx.scale(s,s);
    for(let side of [-1,1]){
      const a=side===-1?PI:0;
      for(const [r,span,alpha] of [[182,.63,.33],[188,.57,.23],[198,.39,.19]]){
        arc(ctx,0,0,r,a-span,a+span,'#b8ecff',alpha,.9);
      }
      for(let i=-24;i<=24;i++){
        const u=i*.0236+a+(t*.039)%.0236;
        const l=i%5===0?5.8:2.8;
        ctx.strokeStyle='#cdf3ff';ctx.lineWidth=.86;
        ctx.globalAlpha=clamp((.56-Math.abs(u-a))/.21)*(.36+.13*sin(u*34+t));
        ctx.beginPath();ctx.moveTo(cos(u)*190,sin(u)*190);ctx.lineTo(cos(u)*(190+l),sin(u)*(190+l));ctx.stroke();
      }
      const phase=.52*sin(t*.52+side);
      arc(ctx,0,0,182,a+phase-.103,a+phase+.1,'#a0ecff',.58,1.25);
      star(ctx,182*cos(a+phase),182*sin(a+phase),4,.95,0);
      const position=side*215;
      star(ctx,position,0,6.6+1.4*sin(t*1.58),.93,1);
      glow(ctx,position,0,39,1,.8,2.5);
      for(let i=0;i<5;i++){
        ctx.globalAlpha=.79-i*.13;ctx.fillStyle='#c5e5ff';ctx.fillRect(position+side*(15+i*6),-.85,1.7,1.7);
      }
    }
    ctx.restore();
  }
  function comet(a,b,distance=185,delay=0,slope=.43){
    shoot.push({a,b,distance,slope,born:performance.now()+delay,life:1050+Math.random()*570});
    if(shoot.length>26)shoot.shift();
  }
  function shower(count,x=cw*.63,y=ch*.24){
    if(!raf||!cw||!ch)return;
    const mobile=cw<650;
    for(let i=0;i<count;i++){
      const length=(150+Math.random()*280)*(mobile?.55:1);
      const start=clamp((x+(Math.random()-.5)*cw*.92)/cw)*cw+length*.45;
      const slope=.36+Math.random()*.12;
      comet(start,Math.random()*ch*.22+y*.2-42,length,i*(105+Math.random()*116),slope);
    }
  }
  function meteors(t){
    if(t>epoch){
      const count=epoch===0?5:Math.random()<.3?4:1;
      epoch=t+3750+Math.random()*3900;shower(count);
    }
    shoot=shoot.filter(m=>t-m.born<m.life);
    for(const m of shoot){
      const v=(t-m.born)/m.life;if(v<0)continue;
      const x=m.a-m.distance*v,y=m.b+m.distance*m.slope*v;
      const bright=sin(v*PI),tail=(m.distance*.52)*bright;
      ctx.save();ctx.translate(x,y);ctx.rotate(-Math.atan(m.slope));
      const g=ctx.createLinearGradient(0,0,Math.max(1,tail),0);
      g.addColorStop(0,'#ffffff');g.addColorStop(.19,'#b4ecffb0');g.addColorStop(.55,'#b3a6ff5c');g.addColorStop(1,'#7c92ff00');
      ctx.globalAlpha=bright;ctx.strokeStyle=g;
      ctx.lineWidth=1.45;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(tail,0);ctx.stroke();
      ctx.globalAlpha=.11*bright;ctx.lineWidth=5;ctx.stroke();
      glow(ctx,tail*.14,0,tail*.45,0,.32*bright,5);
      star(ctx,0,0,3.75*bright,bright,0);
      for(let i=1;i<=11;i++){
        ctx.globalAlpha=bright*(12-i)/18;ctx.fillStyle='#e0f4ff';
        ctx.fillRect(tail*i*.077,cos(m.a+i*15.1)*i*.57,1.6,.95);
      }
      ctx.restore();
    }
  }
  function frame(t){
    raf=requestAnimationFrame(frame);
    if(t-last<32)return;
    last=t;
    ctx.clearRect(0,0,cw,ch);
    const time=t*.001;
    ctx.globalCompositeOperation='lighter';
    ctx.save();ctx.translate(skyMap.x,0);ctx.scale(skyMap.sx,skyMap.sy);
    auroras(time);planet(time);lantern(time);
    ctx.restore();
    for(const v of dust){
      const wind=v.i%4===0,x=v.x*cw+(wind?19*cos(v.f+time*.37):0);
      const y=wind?ch*(.57-(v.y+time*.021)%.31):ch*v.y*.54;
      const light=.51+.48*sin(time*(1.25+v.r*.58)+v.f*5.7);
      if(v.r>1.39)star(ctx,x,y,1.7+light*2.3,light*.82,v.i%2);
      else {
        ctx.globalAlpha=light*.82;ctx.fillStyle=v.i%2?'#a5dcff':'#ffceff';
        ctx.beginPath();ctx.arc(x,y,v.r*(.52+light*.45),0,TAU);ctx.fill();
      }
    }
    meteors(t);dial(time);ctx.globalAlpha=1;
  }

  // Transient effects occupy a separate clear layer. There is no idle pointer loop.
  let pointerFx='off',traces=[],flashes=[],lightFrame=0,previousMove=0,prevTap=0;
  const particles={
    petals:{interval:48,life:1430,burst:8},
    fireflies:{interval:35,life:1360,burst:10},
    links:{interval:23,life:680,burst:7},
    bubbles:{interval:57,life:1190,burst:6}
  };
  const petal=new Path2D('M0 1 C-1.1 .25 -.66 -1.38 -.08 -.96 L0 -.71 .17 -.99 C.85 -1 .8 .44 0 1Z');
  function resizeLight(){
    const d=Math.min(devicePixelRatio,1.5);
    light.width=Math.ceil(light.clientWidth*d);light.height=Math.ceil(light.clientHeight*d);
    ink.setTransform(d,0,0,d,0,0);
  }
  function resetLight(){
    cancelAnimationFrame(lightFrame);lightFrame=0;previousMove=0;prevTap=0;traces=[];flashes=[];
    light.width=0;
  }
  // The modal is above the page canvas. Reuse it inside the picker so the
  // preview has the same colors, timing and particle budget as the library.
  function moveLightTo(parent=body){
    if(light.parentElement===parent)return;
    resetLight();
    if(parent===body)$('#top').before(light);
    else parent.append(light);
  }
  function illuminate(){
    if(lightFrame)return;
    if(!light.width)resizeLight();
    lightFrame=requestAnimationFrame(drawLight);
  }
  // A click scatters the same material as the trail. Limit the combined
  // population, including bursts from multiple selected bookmarks.
  function emitParticles(x,y,t,spread=0){
    const count=spread?particles[pointerFx].burst:1;
    const offset=Math.random()*TAU;
    for(let i=0;i<count;i++){
      const direction=offset+TAU*i/count;
      const distance=spread?spread*(.55+.45*Math.random()):5+Math.random()*15;
      traces.push({x,y,t,dx:distance*cos(direction),dy:distance*sin(direction),
        phase:Math.random()*TAU,size:.55+.45*Math.random()});
    }
    if(traces.length>42)traces.splice(0,traces.length-42);
    illuminate();
  }
  function drawParticle(v,i,age){
    const {phase,size}=v,spread=1-(1-age)**4,fade=1-age*age;
    let x=v.x+v.dx*spread,y=v.y+v.dy*spread;
    switch(pointerFx){
      case 'petals':{
        x+=age*(22+23*sin(phase+age*5));
        y+=(35+size*55)*age**1.4;
        ink.save();ink.translate(x,y);ink.rotate(phase+age*4);
        ink.scale((.29+.71*abs(cos(phase+age*6)))*size*8,size*8);
        ink.globalAlpha=fade*.9;
        ink.fillStyle=daylightInk?(phase<PI?'#e44f85':'#f58da5'):(phase<PI?'#ffa6ce':'#ffd7e5');
        ink.fill(petal);
        ink.beginPath();ink.moveTo(0,.92);ink.quadraticCurveTo(.2,.52,0,-.35);
        ink.strokeStyle='#fff9';ink.lineWidth=.09;ink.stroke();ink.restore();
        break;
      }
      case 'fireflies':{
        x+=age*24*sin(phase+age*6);
        y-=age*(43*size+11*cos(phase+age*9));
        const pulse=.67+.33*cos(phase+age*11),color=phase<4?5:6;
        glow(ink,x,y,(12+pulse*13)*size,color,fade*pulse);
        ink.fillStyle=daylightInk?dayColors[color]:'#faffb0';ink.globalAlpha=fade*(.5+.5*pulse);
        ink.beginPath();ink.arc(x,y,2*size,0,TAU);ink.fill();
        break;
      }
      case 'links':{
        // Only look back two points. Never bridge a pause or a large jump.
        v.px=x;v.py=y;
        for(let j=Math.max(0,i-2);j<i;j++){
          const prev=traces[j],distance=Math.hypot(prev.px-x,prev.py-y);
          if(v.t-prev.t>125||distance>110)continue;
          ink.globalAlpha=fade*(1-distance/110);
          ink.strokeStyle=daylightInk?'#3959bb':'#98e5ff';ink.lineWidth=i-j===1?1.25:.7;
          ink.beginPath();ink.moveTo(prev.px,prev.py);ink.lineTo(x,y);ink.stroke();
        }
        glow(ink,x,y,14*size,phase<PI?1:0,fade);
        ink.fillStyle=daylightInk?'#4148ae':'#effaff';ink.globalAlpha=fade;
        ink.beginPath();ink.arc(x,y,2.3*size,0,TAU);ink.fill();
        break;
      }
      case 'bubbles':{
        x+=age*13*sin(phase+age*5);
        y-=age*age*(50+42*size);
        const radius=(5+size*7)*(.43+.57*spread);
        arc(ink,x,y,radius,0,TAU,daylightInk?'#197abd':'#81ebff',fade*.83,1.1);
        ink.fillStyle=daylightInk?'#c2e9ff59':'#65e3ff22';ink.fill();
        arc(ink,x,y,radius*.92,.3,1.88,daylightInk?'#6951b9':'#e1afff',fade*.85,1.4);
        arc(ink,x,y,radius*.72,3.56,4.59,'white',fade,1.6);
        break;
      }
    }
  }
  function flash(x,y,kind='tap'){
    if(pointerFx==='off'||document.hidden)return;
    const magic=kind==='sky',large=kind==='gone'||kind==='star';
    if(particles[pointerFx])return emitParticles(x,y,performance.now(),large?68:44);
    const count=pointerFx!=='sparkle'?0:magic?62:large?30:12;
    const sparks=Array.from({length:count},(_,i)=>({
      angle:TAU*i/count,distance:(.3+Math.random()*.81)*(magic?162:large?77:32),size:1.4+Math.random()*2.8,
      color:kind==='star'?2:kind==='gone'?i%2?4:1:i%3===2?3:i%2
    }));
    flashes.push({x,y,kind,sparks,start:performance.now(),duration:magic?1520:large?830:510});
    if(flashes.length>5)flashes.shift();
    illuminate();
  }
  function mandala(p){
    const r=(35+76*(1-(1-p)**3))*Math.min(1,cw/475);
    const a=pow(1-p,1.4),color='#9ef2ff';
    arc(ink,0,0,r*1.39,0,TAU,color,a*.47,1.35);
    arc(ink,0,0,r*1.33,0,TAU,'#d5abff',a*.77,.9);
    arc(ink,0,0,r*.87,0,TAU,color,a*.68,1.4);
    ink.save();ink.rotate(p*.94);
    for(let i=0;i<12;i++){
      ink.rotate(PI/6);
      arc(ink,r*.49,0,r*.47,-1.55,1.55,'#a9a9ff',a*.52,.92);
      star(ink,r*1.32,0,i%3?3.2:6,a,i%2);
      ink.strokeStyle=color;ink.globalAlpha=a*.76;ink.lineWidth=.95;
      ink.beginPath();ink.moveTo(r*.83,0);ink.lineTo(r*1.06,r*.064);ink.lineTo(r*1.24,0);ink.lineTo(r*1.06,-r*.064);ink.closePath();ink.stroke();
    }
    ink.restore();
    ink.save();ink.rotate(-p*1.56);
    for(let i=0;i<6;i++){
      ink.rotate(PI/3);arc(ink,0,0,r*1.48,0,.69,color,a*.88,1.25);
      star(ink,r*1.48,0,4,a,1);
    }
    ink.restore();
  }
  function drawLight(t){
    lightFrame=0;ink.clearRect(0,0,innerWidth,innerHeight);
    const particle=particles[pointerFx];
    ink.globalCompositeOperation=daylightInk||particle?'source-over':'lighter';
    const life=particle?.life??(pointerFx==='ripple'?600:pointerFx==='ribbon'?260:390);
    traces=traces.filter(v=>t-v.t<life);
    flashes=flashes.filter(v=>t-v.start<v.duration);
    for(let i=0;i<traces.length;i++){
      const v=traces[i],prev=traces[i-1],age=clamp((t-v.t)/life),a=(1-age)**1.58;
      if(particle){drawParticle(v,i,age);continue}
      if(pointerFx==='ripple'){
        const radius=3+22*(1-(1-age)**2);
        arc(ink,v.x,v.y,radius,0,TAU,daylightInk?dayColors[0]:'#8cecff',.58*a,1.1);
        arc(ink,v.x,v.y,radius*.65,0,TAU,daylightInk?dayColors[1]:'#d0baff',.34*a,.8);
        continue;
      }
      const connected=prev&&v.t-prev.t<65&&Math.hypot(prev.x-v.x,prev.y-v.y)<127;
      if(pointerFx==='ribbon'){
        if(connected){
          ink.lineCap='round';ink.beginPath();ink.moveTo(prev.x,prev.y);ink.lineTo(v.x,v.y);
          ink.strokeStyle='#9077ff';ink.lineWidth=12*a;ink.globalAlpha=.14*a;ink.stroke();
          ink.strokeStyle=daylightInk?dayColors[0]:'#81dcff';ink.lineWidth=4*a;ink.globalAlpha=.43*a;ink.stroke();
          ink.strokeStyle=daylightInk?dayColors[1]:'#f5ffff';ink.lineWidth=1.5*a;ink.globalAlpha=.87*a;ink.stroke();
        }
        if(i===traces.length-1)glow(ink,v.x,v.y,18,0,.85*a);
        continue;
      }
      const sy=v.y+age*age*10;
      if(connected){
        ink.lineCap='round';ink.strokeStyle=daylightInk?dayColors[0]:'#8bdcfe';ink.globalAlpha=.53*a;
        ink.lineWidth=.45+1.55*a;
        ink.beginPath();ink.moveTo(prev.x,prev.y+age*age*10);ink.lineTo(v.x,sy);ink.stroke();
      }
      glow(ink,v.x,sy,14,v.color,.36*a);
      const x=v.x+age*v.j,y=sy-age*v.k;
      if(v.h)star(ink,x,y,v.h,a*.93,v.color);
      else glow(ink,x,y,4.5,v.color,.92*a);
    }
    for(const e of flashes){
      const p=clamp((t-e.start)/e.duration),out=1-(1-p)**3;
      ink.save();ink.translate(e.x,e.y);
      const color=daylightInk?dayColors[e.kind==='gone'?4:e.kind==='star'?2:0]:
        e.kind==='gone'?'#ff94ce':e.kind==='star'?'#ffda8c':'#98eaff';
      if(!e.sparks.length){
        const r=(e.kind==='tap'?36:58)*out;
        if(pointerFx==='ripple'){
          for(const scale of [1,.74,.48])arc(ink,0,0,r*scale,0,TAU,color,(1-p)**2,1.5);
        }else{
          for(let i=0;i<3;i++){
            const start=TAU*(p*.65+i/3);
            arc(ink,0,0,r,start,start+1.6,color,1-p,2.4*(1-p)+.4);
            glow(ink,r*cos(start+1.6),r*sin(start+1.6),12,i%2,1-p);
          }
        }
        ink.restore();
        continue;
      }
      if(e.kind==='sky')mandala(p);
      else arc(ink,0,0,(e.kind==='tap'?24:46)*out,0,TAU,color,(1-p)**2*.81,1.3);
      glow(ink,0,0,(1-out)*42,e.sparks[0].color,.66*(1-p));
      for(const s of e.sparks){
        const r=s.distance*out,theta=s.angle+(e.kind==='sky'?.68:.14)*p;
        const x=cos(theta)*r,y=sin(theta)*r+(e.kind==='gone'?-27:14)*p*p;
        star(ink,x,y,s.size*(1-p*.55),clamp(1.35-1.45*p),s.color);
      }
      ink.restore();
    }
    if(traces.length||flashes.length)illuminate();
  }
  document.addEventListener('pointermove',e=>{
    if(pointerFx==='off'||e.pointerType!=='mouse'||e.buttons||document.hidden||dragging)return;
    if(modal.open&&!e.target.closest('.cursorEffectOptions'))return;
    const t=performance.now(),particle=particles[pointerFx];
    if(t-previousMove<(particle?.interval??(pointerFx==='ripple'?82:11)))return;
    previousMove=t;
    let x=e.clientX,y=e.clientY;
    if(modal.open){
      const box=light.getBoundingClientRect();
      x-=box.left;y-=box.top;
    }
    if(particle)return emitParticles(x,y,t);
    const point={x,y,t};
    if(pointerFx==='sparkle')Object.assign(point,{j:Math.random()*30-15,k:Math.random()*48-12,color:Math.random()>.53?1:0,h:Math.random()>.6?1.8+Math.random()*2.8:0});
    traces.push(point);
    if(traces.length>31)traces.shift();
    illuminate();
  },{passive:true});
  document.addEventListener('click',e=>{
    if(simpleMode||!e.detail||!motionActive||modal.open||!pop.hidden||e.target.closest('dialog,#pop,#searchbar,#shade'))return;
    const x=e.clientX,y=e.clientY;
    if(e.target.closest('#hero')&&appearance.background==='stars'&&backgroundRunning()){
      if(prevTap&&performance.now()-prevTap<330)return;
      prevTap=performance.now();flash(x,y,pointerFx==='sparkle'?'sky':'tap');shower(13,x,y+scrollY);
    }else if(e.target.closest('[data-act="star"]'))flash(x,y,'star');
    else if(e.target.closest('button,.card a,#hero'))flash(x,y);
  },true);
  function anim(){
    const on=backgroundRunning(),effect=simpleMode||reduced.matches?'off':appearance.cursorEffect;
    if(simpleMode)motionActive=!reduced.matches&&db.prefs.startEffects!==false;
    else{
      const {cards3D,cardMotion}=appearance;
      motionActive=on||effect!=='off'||(!reduced.matches&&cards3D&&cardMotion);
    }
    html.classList.toggle('still',!motionActive);
    if(!motionActive||document.hidden)resetCardTilt();
    if(simpleMode){
      $('#almanac').title='';
      return;
    }
    const {background}=appearance;
    html.dataset.background=background;
    const sky=on&&background==='stars';
    html.classList.toggle('skyMotion',sky);
    html.classList.toggle('sceneMotion',on&&!sky&&motionVisible&&!document.hidden);
    const nextFx=document.hidden?'off':effect;
    daylightInk=html.classList.contains('daylight');
    if(nextFx!==pointerFx){resetLight();pointerFx=nextFx;light.dataset.effect=nextFx}
    $('#almanac').title=sky?'点击召唤流星雨':'';
    const m=$('#motion');
    m.hidden=!motionLabel();
    m.disabled=reduced.matches;
    m.title=reduced.matches?'系统已开启减少动态效果':(on?'暂停':'开启')+motionLabel();
    m.setAttribute('aria-label',m.title);
    m.classList.toggle('off',!on);m.innerHTML=icon(on?'magic':'pause');
    if(sky&&motionVisible&&!document.hidden){
      if(!raf){resizeSky();raf=requestAnimationFrame(frame)}
    }else if(raf){
      cancelAnimationFrame(raf);raf=0;canvas.width=0;
      shoot=[];epoch=0;
      flashes=flashes.filter(e=>e.kind!=='sky');
    }
  }
  if(!simpleMode)new IntersectionObserver(([entry])=>{
    motionVisible=entry.isIntersecting;
    if(html.dataset.background)anim();
  }).observe(canvas);
  document.addEventListener('visibilitychange',()=>{tick();anim()});
  reduced.addEventListener('change',()=>{anim();updatePreviewHint()});

  function topState(){
    if(simpleMode)return;
    body.classList.toggle('scrolled',scrollY>36);
    body.classList.toggle('compact',scrollY>$('#hero').offsetHeight*.624-64);
    $('#back').hidden=scrollY<440;
  }
  window.addEventListener('scroll',()=>{topState();if(Math.abs(scrollY-menuY)>5)closeMenu()},{passive:true});
  window.addEventListener('resize',()=>{
    if(raf)resizeSky();
    if(light.width)resizeLight();
    topState();closeMenu();if(innerWidth>940)showNavigation(false);
  });
  function showNavigation(on){
    navExpanded=on;body.classList.toggle('navOpen',on);$('#shade').hidden=!on;
    if(on)$('#nav [data-act="closeNav"]').focus({preventScroll:true});
  }
  const tokens=()=>clean(q.value).toLowerCase().split(/\s+/).filter(Boolean);
  const isSearching=()=>tokens().length>0;
  function nav(){
    $('#batchFolders').hidden=!db.folders.length;
    const active=id=>!isSearching()&&scope===id?' active':'';
    $('#shortcuts').innerHTML=Object.keys(pages).map((id,i)=>{
      const num=[db.items.length,db.items.filter(b=>b.star).length,db.items.filter(b=>b.seen).length][i];
      return `<div class="navrow${active(id)}"><button class="goto" data-act="goto" data-id="${id}">${icon(['grid','star','clock'][i])}<span>${pages[id]}</span><span class="num">${num}</span></button></div>`;
    }).join('');
    const counts=new Map();
    for(const b of db.items){
      for(let i=b.f;i;i=folder(i)?.p)counts.set(i,(counts.get(i)||0)+1);
    }
    const branch=(parent,depth=0)=>children(parent).map(f=>{
      const id=f.id,sub=children(id).length, open=!db.prefs.closed.includes(id);
      const inner=sub?`<button class="fold ${open?'open':''}" data-act="fold" data-id="${id}" aria-expanded="${open}" aria-label="${open?'收起':'展开'}${esc(clean(f.name))}">${icon('next')}</button>`:'<i class="fold"></i>';
      return `<div class="navrow${active(id)}" style="--depth:${Math.min(depth,4)};--folder:${tone(id)}" data-target="${id}">
        ${inner}<button class="mini options" title="文件夹选项" aria-label="文件夹选项" data-act="folderMenu" data-id="${id}">${icon('more')}</button>
        <button class="goto" data-act="goto" data-id="${id}" title="${esc(path(id))}">${icon('folder')}<span>${esc(clean(f.name))}</span><span class="num">${counts.get(id)||0}</span></button></div>${sub&&open?branch(id,depth+1):''}`;
    }).join('');
    $('#tree').innerHTML=branch('')+(db.items.some(b=>!b.f)?`<div class="navrow${active('loose')}" data-target=""><i class="fold"></i><button class="goto" data-act="goto" data-id="loose">${icon('folder')}<span>未分类</span><span class="num">${contents('').length}</span></button></div>`:'');
  }
  const iconsByName=new Map();
  function fallback(b){
    const label=clean(b.name),v=Array.from(label)[0]?.toUpperCase()||'';
    const match=iconsByName.get(label.toLowerCase())??(/swagger|^swg$/i.test(label)?2:/eureka/i.test(label)?7:/xxl.?job/i.test(label)?10:-1);
    return [match,choices[(label.codePointAt(0)||0)%choices.length],v];
  }
  // Small vector versions of frequently used 16 px icons. The original PNGs stay in the snapshot.
  const drawings={
      0:'<circle cx="24" cy="24" r="23" fill="#cff4ff"/><path fill="#27233a" d="M5 31Q8 27 8 20C8 1 34 0 39 14C42 21 38 26 43 31Q37 39 24 39Q9 39 5 31"/><path d="M11 43Q14 32 24 32T37 43Q26 51 11 43" fill="#f05a59"/><path d="M11 19Q10 35 24 35T37 19L24 11Z" fill="#ffdec9"/><path d="M10 23Q17 22 25 11Q31 21 38 21C38 4 11 2 10 23" fill="#2e283f"/><path d="M11 15Q18 5 27 8" stroke="#554d5a" stroke-width="2.5" fill="none" stroke-linecap="round"/><g fill="#392c3a"><ellipse cx="18.5" cy="24" rx="1.9" ry="2.35"/><ellipse cx="29.5" cy="24" rx="1.9" ry="2.35"/></g><path d="M22 29Q24 31 26 29" stroke-linecap="round" stroke="#bc6c63" stroke-width="1.3" fill="none"/><path d="M16 35L24 40 32 35" stroke="#ff8174" stroke-width="3" fill="none"/><path d="m31 13 4 3" stroke="#ffe98d" stroke-linecap="round" stroke-width="2"/>',
      1:'<path fill="#2449c7" d="m2 30 22-10 22 10v5L24 45 2 35Z"/><path fill="#5482ff" d="m2 30 22-10 22 10-22 10Z"/><path fill="#142b87" d="M11 11h26v17c0 8-26 8-26 0Z"/><g fill="none" stroke="#518fff" stroke-width="2.5"><path d="M11 11v17c0 8 26 8 26 0V11M11 19c0 7 26 7 26 0"/></g><ellipse cx="24" cy="11" rx="14" ry="6" fill="#679bff"/><circle cx="18" cy="19" r="1.6" fill="#fcb949"/><circle cx="18" cy="28" r="1.6" fill="#fcb949"/>',
      2:'<circle cx="24" cy="24" r="21.2" fill="#87bd14" stroke="#f1ffe7" stroke-width="2"/><path d="M17 13q-4 0-4 5v3q0 3-4 3 4 0 4 3v3q0 5 4 5m14 0q4 0 4-5v-3q0-3 4-3-4 0-4-3v-3q0-5-4-5" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round"/><path d="M19 24h.1m5 0h.1m5 0h.1" stroke="#fff" stroke-linecap="round" stroke-width="2.9"/>',
      3:'<path fill="#ff8125" d="M19 9H8C4 9 2 12 2 17v14q0 8 8 8h9l4-6H11q-3 0-3-3V18q0-3 3-3h12Zm10 0h11q6 0 6 8v14q0 8-8 8h-9l-4-6h12q3 0 3-3V18q0-3-3-3H25Z"/><path stroke="#ff9f47" stroke-width="4.5" d="M18 24h12"/>',
      4:'<path fill="#a17aff" d="M2 5h42L25 44Z"/><path fill="#27d4f5" d="M46 5H29l-9 27 5 12Z"/><path fill="#ff5a9b" d="M2 5h18l-9 15Z"/><path fill="#394cf9" d="m20 32 9-27h9L25 44Z"/>',
      5:'<path d="M12 17 9 6l10 7M36 17l3-11-10 7" fill="#7caaff"/><path d="M5 37c11-6-4-26 19-26s8 20 19 26c-2 8-12 1-19 1S7 45 5 37" fill="#588bff"/><circle cx="24" cy="22" r="8.4" fill="#fff"/><circle cx="24" cy="22" r="5" fill="#2a315e"/><circle cx="26" cy="20" r="1.7" fill="#fff"/>',
      7:'<path d="M6 29C9 13 33 20 42 4c7 28-13 47-33 33Q29 29 36 17C26 28 17 30 6 34Z" fill="#a6cc31"/><path d="M5 42Q24 35 39 14" fill="none" stroke="#bbde49" stroke-linecap="round" stroke-width="2.5"/>',
      8:'<g stroke="#b5c6ea" fill="none" stroke-width="2.7"><path d="M7 43V7a2 2 0 0 1 2-2h18v38m0-25h13v25M3 43h42M12 13h10m-10 8h10m-10 8h10m10-3h4m-4 8h4M15 43v-7h5v7" stroke-linejoin="round"/></g>',
      10:'<circle cx="24" cy="24" r="20" fill="#111e21" stroke="#549672" stroke-width="2.3"/><text x="24" y="29.5" text-anchor="middle" font-size="15" fill="#8bcaa2" font-weight="600" font-family="Arial">XXL</text>',
      25:'<rect width="48" height="48" rx="13" fill="#208bfa"/><path fill="#52b7ff" d="M0 13Q0 0 13 0h22q13 0 13 13v1L0 35Z"/><text x="24" y="35" text-anchor="middle" fill="#fff" font-size="31" font-weight="630" font-family="PingFang SC,Microsoft YaHei,sans-serif">译</text>',
      30:'<rect x="1" y="2" width="46" height="44" rx="12" fill="#39d99c"/><path fill="#2bc18b" d="M1 33 47 15v19q0 12-12 12H13Q1 46 1 33Z"/><text x="24" y="29" text-anchor="middle" fill="#063d39" font-size="14.1" font-weight="800" font-family="Arial">JSON</text>',
      31:'<path fill="#ff5626" d="m24 44-19-14q-4-3-3-8L8 5q1-2 2 0l5 13h18l5-13q1-2 2 0l6 17q1 5-3 8Z"/><path fill="#fc9321" d="M24 44 5 30q-4-3-3-8l2-5 11 1ZM24 44l19-14q4-3 3-8l-2-5-11 1Z"/><path fill="#ffb930" d="M24 44 5 30q-4-3-3-8l1-2 13 9ZM24 44l19-14q4-3 3-8l-1-2-13 9Z"/><path fill="#ef4329" d="M15 18h18l-9 26Z"/>',
      32:'<rect width="48" height="48" rx="13" fill="#7054ea"/><path d="M0 31 41 2Q30 0 13 0 0 0 0 13Z" fill="#9372ff"/><g stroke="#f7f4ff" fill="none" stroke-width="3.2"><circle cx="16" cy="12" r="3.7"/><circle cx="32" cy="12" r="3.7"/><circle cx="16" cy="36" r="3.7"/><path d="M16 16v16m16-16q0 12-16 12"/></g>',
      33:'<g fill="#5477ff"><ellipse cx="9" cy="17" rx="4.6" ry="6.4" transform="rotate(-18 9 17)"/><ellipse cx="19" cy="10" rx="4.4" ry="7"/><ellipse cx="30" cy="10" rx="4.4" ry="7" transform="rotate(13 30 10)"/><ellipse cx="39" cy="18" rx="4.6" ry="6.4" transform="rotate(19 39 18)"/><path d="M24 19C17 19 15 25 10 29 1 36 8 46 17 44Q24 42 31 44C41 46 47 36 38 29 33 25 31 19 24 19"/></g><text x="24" y="39" text-anchor="middle" font-family="Arial" font-size="19" font-weight="800" fill="white">du</text>'
    };
  function vector(i){
    if(!drawings[i])return '';
    return '<svg viewBox="0 0 48 48" aria-hidden="true" class="brandmark">'+drawings[i]+'</svg>';
  }

  function badge(b,url){
    const [idx,hue,initial]=b.ico>=0?[b.ico,'#afc3ff','']:fallback(b);
    const full=[0,25,30,32].includes(idx);
    const brand=['#918ff9','#548dff','#ade55a','#ff842d','#977aff','#6387fd','#5bafff','#abdd51','#b5c6ea','#87f0e9','#81dc8d','#96bbff','#cbee61','#6ada99','#729cfc','#8eafff','#82e494','#b6bfd7','#fabd9d','#49bef8','#488ff1','#55dfa6','#d3d1ff','#91d6a8','#ff995e','#75bdff','#59def3','#8bbaff','#5ae7d4','#8edbff','#40d499','#ff8550','#bfa0ff','#769bff','#f0bb7e','#8bbcff','#f38ec5','#61a6fb'][idx]||hue;
    const image=db.icons[idx];
    const visual=vector(idx)||(/^data:image\/(png|gif|jpe?g|webp|x-icon);base64,/i.test(image)?`<img alt="" draggable="false" src="${esc(image)}">`:url.protocol==='file:'?icon('file'):esc(initial)||icon('globe'));
    return `<span style="--brand:${brand}" class="badge${full?' full':''}">${visual}${b.user?`<i class="user-dot" title="已记住账号">${icon('user')}</i>`:''}</span>`;
  }
  function cardContent(b,flat=false){
    const url=safeURL(b?.url);
    if(!url)return null;
    const host=url.protocol==='file:'?'本机文件':url.protocol==='chrome-extension:'?'Chrome 扩展程序':url.host.replace(/^www\./,'');
    const name=clean(b.name)||host, info=path(b.f);
    const content=`${badge(b,url)}<span class="meta"><span class="title" dir="auto">${esc(name)}</span>
      <span class="host">${esc(host)}</span>${flat?`<span class="trail">${esc(info)}</span>`:''}</span>`;
    return {name,info,host,content};
  }
  function card(b,flat,draggable){
    const details=cardContent(b,flat);
    if(!details)return '';
    const {name,info,host,content}=details;
    const self=db.prefs.same?'_self':'_blank';
    const on=picked.has(b.id);
    return `<article class="card${on?' picked':''}" data-book="${b.id}" draggable="${draggable&&!selecting}">
      <a href="${esc(b.url)}" draggable="false" rel="noopener noreferrer" target="${self}" title="${esc(name+' · '+info+' · '+host)}">
        ${db.prefs.view==='grid'?`<span class="cardFace">${content}</span>`:content}
      </a>
      <button class="mini pick${on?' on':''}" data-act="pick" data-id="${b.id}" title="${on?'取消选择':'选择书签'}" aria-label="${on?'取消选择':'选择'} · ${esc(name)}" aria-pressed="${on}">${icon(on?'check':'pick')}</button>
      <button class="mini more" title="更多操作" aria-label="更多操作 · ${esc(name)}" data-act="bookMenu" data-id="${b.id}">${icon('more')}</button>
      <button class="mini remove" data-act="delete" data-id="${b.id}" title="删除书签" aria-label="删除书签 · ${esc(name)}">${icon('trash')}</button>
      <button class="mini star${b.star?' on':''}" title="${b.star?'取消星标':'添加星标'}" aria-label="${b.star?'取消星标':'添加星标'} · ${esc(name)}" aria-pressed="${!!b.star}" data-act="star" data-id="${b.id}">${icon('star')}</button>
    </article>`;
  }
  function sortBooks(items,sort){
    const cmp=new Intl.Collator('zh-CN',{numeric:true,sensitivity:'base'});
    switch(sort){
      case 'az':return items.sort((a,b)=>cmp.compare(clean(a.name),clean(b.name)));
      case 'za':return items.sort((a,b)=>cmp.compare(clean(b.name),clean(a.name)));
      case 'new':return items.sort((a,b)=>b.at-a.at);
      case 'popular':return items.sort((a,b)=>(b.hits||0)-(a.hits||0));
      case 'recent':return items.sort((a,b)=>b.seen-a.seen);
    }
    return items;
  }
  function render(){
    resetCardTilt();
    if(simpleMode){
      startPage.render(launchpad,db,{badge,esc,icon});
      anim();status();closeMenu();
      return;
    }
    if(!inExtension)appearance=readAppearance(db.prefs);
    applyAppearance();
    if(!folder(scope)&&!Object.hasOwn(pages,scope)&&scope!=='loose')scope='all';
    nav();status();closeMenu();selected=-1;
    const search=isSearching(),parts=tokens();
    const recent=!search&&scope==='recent', sort=recent?'recent':db.prefs.sort;
    const grouped=!search&&sort==='hand'&&scope!=='stars';
    const view=db.prefs.view;
    $('#heading').textContent=search?'搜索结果':pages[scope]||clean(folder(scope)?.name)||'未分类';
    $('#heading').title=folder(scope)&&!search?path(scope):$('#heading').textContent;
    $('#sortName').textContent=recent?'按访问时间':sorts[sort];
    $('.sort').disabled=recent;
    $('.sort').setAttribute('aria-label','排序方式 · '+$('#sortName').textContent);
    $('.sort').title=recent?'最近访问按打开时间排列':'更改排序方式，手动模式支持拖拽';
    for(const el of all('.view button')){
      el.classList.toggle('chosen',el.dataset.act===view);
      el.setAttribute('aria-pressed',el.dataset.act===view);
    }
    $('#shortcut').hidden=!!q.value;
    $('#searchbar button').hidden=!q.value;
    prunePicked();
    const fullOrder=orderOf().map(f=>f.id).concat('');
    const keys=search||Object.hasOwn(pages,scope)?fullOrder:scope==='loose'?['']:[scope,...orderOf(scope).map(f=>f.id)];
    const byFolder=new Map(keys.map(id=>[id,[]]));
    iconsByName.clear();
    for(const b of db.items){
      if(b.ico>=0)iconsByName.set(clean(b.name).toLowerCase(),b.ico);
      if(!byFolder.has(b.f))continue;
      if(search){
        const haystack=(clean(b.name)+' '+b.url+' '+path(b.f)).toLowerCase();
        if(!parts.every(k=>haystack.includes(k)))continue;
      }else if(scope==='stars'&&!b.star||recent&&!b.seen)continue;
      byFolder.get(b.f).push(b);
    }
    const matches=Array.from(byFolder.values()).flat();
    shownByFolder=byFolder;
    $('#count').textContent=matches.length;flattened=[];
    function grid(items) {
      flattened.push(...items);
      return `<div class="cards ${view}">${items.map(b=>card(b,!grouped,grouped)).join('')}</div>`;
    }
    groups.classList.toggle('filtered',!grouped);
    if(!matches.length){
      const [which,name,desc,act,label]=search?['search','没有找到匹配的书签','试试其他名称、网址或文件夹，也可以用空格组合关键词。','clear','清空搜索']:
        scope==='stars'?['star','还没有星标书签','点一下书签上的星星，就可以在这里快速找到它。','home','浏览全部书签']:
        recent?['clock','还没有访问记录','从星屿打开的书签会出现在这里。','home','浏览全部书签']:
        scope==='all'?['folder','这里还没有书签',inExtension&&!isPrivate?'从 Chrome 或本地备份导入，也可以手动添加。':'从本地备份导入，也可以手动添加。','import','导入书签']:
        ['folder','这里还没有书签','在当前文件夹添加第一个网址。','add','添加书签'];
      groups.innerHTML=`<div class="empty"><div class="orb">${icon(which)}</div><h2>${name}</h2><p>${desc}</p><button class="secondary" data-act="${act}">${label}</button></div>`;
    }else if(!grouped){
      groups.innerHTML=`<section class="bookgroup">${grid(sortBooks(matches,sort))}</section>`;
    }else {
      groups.innerHTML=keys.map(id=>{
        const batch=byFolder.get(id);if(!batch.length)return '';
        const parts=lineage(id),name=parts.pop()||'未分类';
        if(parts[0]===db.folders[0]?.name&&parts.length>=1)parts.shift();
        const trail=parts.length?`<span class="parent">${esc(parts.join(' / '))} / </span>`:'';
        const closed=hiddenGroups.has(id);
        return `<section class="bookgroup" data-group="${id}">
          <div class="cap" style="--folder:${tone(id)}">
            <h2><button data-act="collapse" data-id="${id}" aria-expanded="${!closed}" title="${esc(path(id))}">${icon('folder')}<span>${trail}${esc(name)}</span>${icon(closed?'next':'down')}</button></h2>
            <span class="amount">${batch.length}</span><span class="rule"></span>
            <button class="mini pickGroup${batch.every(b=>picked.has(b.id))?' on':''}" data-act="pickGroup" data-id="${id}" title="选择此文件夹中的书签" aria-label="选择${esc(name)}中的书签" aria-pressed="${batch.every(b=>picked.has(b.id))}">${icon(batch.every(b=>picked.has(b.id))?'check':'pick')}</button>
            <button class="mini" data-act="addHere" data-id="${id}" title="在${esc(name)}添加书签" aria-label="在${esc(name)}添加书签">${icon('plus')}</button>
          </div>${closed?'':grid(batch)}</section>`;
      }).join('');
    }
    syncBatchBar();
    topState();
  }
  function jumpToResults(){
    if(scrollY>$('#hero').offsetHeight-75)window.scrollTo(0,$('#hero').offsetHeight-78);
  }
  function navigate(id){
    q.value='';scope=id;hiddenGroups.clear();showNavigation(false);
    if(folder(id))db.prefs.closed=db.prefs.closed.filter(k=>k!==id);
    render();jumpToResults();
  }
  let filterFrame;
  q.addEventListener('input',()=>{
    cancelAnimationFrame(filterFrame);
    filterFrame=requestAnimationFrame(()=>{render();jumpToResults()});
  });
  $('#shortcut').addEventListener('click',()=>q.focus());
  // Measure the stationary hit area once per frame, even as its face tilts.
  function resetCardTilt(){
    if(tiltFrame)cancelAnimationFrame(tiltFrame);
    tiltFrame=0;
    if(!tiltCard)return;
    tiltCard.classList.remove('tilted');
    tiltCard.style.removeProperty('--px');
    tiltCard.style.removeProperty('--py');
    tiltCard=null;
  }
  function paintCardTilt(){
    tiltFrame=0;
    const box=tiltCard.getBoundingClientRect();
    if(!box.width||!box.height)return;
    tiltCard.style.setProperty('--px',clamp((tiltX-box.left)/box.width));
    tiltCard.style.setProperty('--py',clamp((tiltY-box.top)/box.height));
    tiltCard.classList.add('tilted');
  }
  function trackCardTilt(root){
    root.addEventListener('pointermove',e=>{
      if(!motionActive||document.hidden||e.pointerType==='touch'||e.buttons)return;
      const el=e.target.closest('.card,.previewCard,.quickTile');
      if(!el)return;
      if(root===groups&&db.prefs.view==='list'){
        const box=el.getBoundingClientRect();
        el.style.setProperty('--mx',e.clientX-box.left+'px');
        el.style.setProperty('--my',e.clientY-box.top+'px');
        return;
      }
      if(root!==launchpad&&!root.hasAttribute('data-card-motion'))return;
      if(tiltCard!==el){resetCardTilt();tiltCard=el}
      tiltX=e.clientX;tiltY=e.clientY;
      if(!tiltFrame)tiltFrame=requestAnimationFrame(paintCardTilt);
    },{passive:true});
    root.addEventListener('pointerout',e=>{
      if(tiltCard&&!tiltCard.contains(e.relatedTarget))resetCardTilt();
    });
    root.addEventListener('pointercancel',resetCardTilt);
  }
  trackCardTilt(simpleMode?launchpad:groups);
  window.addEventListener('blur',resetCardTilt);

  // Commands and editors
  let menuY=0,popupAnchor,originalURL='',dialogContext='',refreshImport=null;
  function closeMenu(){
    pop.hidden=true;
    popupAnchor?.setAttribute('aria-expanded','false');
    popupAnchor=null;
  }
  function menu(anchor,arr,at){
    if(popupAnchor===anchor&&!at){closeMenu();return}
    closeMenu();menuY=scrollY;popupAnchor=anchor;anchor.setAttribute('aria-expanded','true');
    pop.innerHTML=arr.filter(v=>v!==false).map(o=>{
      if(!o)return '<hr>';
      const [act,k,name,id='',off=false,checked=false]=o;
      return `<button type="button" data-act="${act}" data-id="${esc(id)}" class="${k==='trash'?'red':''}" ${off?'disabled':''}>${icon(k)}${esc(name)}${checked?icon('check'):''}</button>`;
    }).join('');
    pop.hidden=false;
    const box=anchor.getBoundingClientRect(), width=pop.offsetWidth,height=pop.offsetHeight;
    const x=at?at.x:box.right-width, y=at?at.y:box.bottom+7, up=at?at.y:box.top-7;
    pop.style.left=Math.min(innerWidth-width-11,Math.max(11,x))+'px';
    pop.style.top=Math.max(11,y+height<=innerHeight-11?y:Math.min(innerHeight-height-11,up-height))+'px';
    pop.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
  }
  function bookMenu(el,id,at){
    const b=book(id);if(!b)return;
    if(simpleMode){
      menu(el,[['edit','edit','编辑书签',id],['copy','link','复制网址',id],null,['hideTile','close','从常用中隐藏',id]],at);
      return;
    }
    const peers=contents(b.f),index=peers.indexOf(b);
    menu(el,[
      ['edit','edit','编辑书签',id],
      ['star','star',b.star?'取消星标':'添加星标',id],
      ['copy','link','复制网址',id],
      b.user?['account','user','复制账号',id]:['setAccount','user','记住账号',id],
      null,
      ['first','up','移至文件夹首位',id,index<=0],
      ['last','arrowDown','移至文件夹末尾',id,index===peers.length-1],
      null,['delete','trash','删除书签',id]
    ],at);
  }
  function folderMenu(el,id,at){
    const f=folder(id),peers=children(f.p),index=peers.indexOf(f);
    menu(el,[['addHere','plus','在此添加书签',id],['newChild','folder','新建子文件夹',id],['editFolder','edit','编辑文件夹',id],
      null,['earlier','up','上移一位',id,index===0],['later','arrowDown','下移一位',id,index===peers.length-1],
      null,['delFolder','trash','删除文件夹',id]],at);
  }
  function showDialog(k,title,content,mode,submitText='',danger=false){
    closeMenu();resetCardTilt();moveLightTo();
    if(!modal.open)lastFocus=document.activeElement;
    dialogContext=mode;refreshImport=null;refreshAppearance=null;
    modal.innerHTML=`<div class="dialogHead"><i>${icon(k)}</i><h2 id="dialogTitle">${esc(title)}</h2><button type="button" data-act="close" class="mini" title="关闭" aria-label="关闭">${icon('close')}</button></div>
      <form id="editor" autocomplete="off" novalidate>${content}<span id="err" role="alert"></span>
      ${submitText?`<div class="dialogActions"><button type="button" class="secondary" data-act="close">取消</button><button type="submit" class="${danger?'danger':'primary'}">${submitText}</button></div>`:''}</form>`;
    if(!modal.open)modal.showModal();
    modal.scrollTop=0;
    const target=modal.querySelector('[autofocus]')||modal.querySelector('[data-act="close"]');
    target?.focus({preventScroll:true});
  }
  function problem(str,field){
    $('#err').textContent=str;if(field)$(field).focus();
    $('#err').scrollIntoView({block:'nearest'});
  }
  modal.addEventListener('close',()=>{
    if(modal.open)return;
    resetCardTilt();moveLightTo();
    dialogContext='';refreshImport=null;refreshAppearance=null;modal.replaceChildren();
    if(lastFocus?.isConnected)lastFocus.focus({preventScroll:true});
  });
  modal.addEventListener('click',e=>{
    if(e.target!==modal||dialogContext==='loadError')return;
    const r=modal.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();
  });
  function confirmAction(title,details,action,callback){
    showDialog('trash',title,details,'confirm',action,true);
    $('#editor').onsubmit=e=>{e.preventDefault();modal.close();callback()};
  }
  function folderSelect(id,label,exclude=null){
    const skip=!exclude?[]:[exclude,...orderOf(exclude).map(f=>f.id)];
    return `<label class="field select"><span class="label">${label}</span>
      <select id="where" aria-label="${label}"><option value="">${exclude===null?'未分类':'顶层'}</option>
      ${orderOf().filter(f=>!skip.includes(f.id)).map(f=>`<option value="${f.id}" ${id===f.id?'selected':''}>${esc(path(f.id))}</option>`).join('')}</select>${icon('down')}</label>`;
  }
  function defaultFolder(){
    return folder(scope)?scope:scope==='loose'?'':db.folders[0]?.id||'';
  }
  function putBook(obj,where,pos){
    const items=db.items.filter(b=>b.id!==obj.id),remaining=items.filter(b=>b.f===where);
    const target=remaining[pos];
    let index=target?items.indexOf(target):items.length;
    if(!target&&remaining.length)index=items.indexOf(remaining.at(-1))+1;
    obj.f=where;items.splice(index,0,obj);db.items=items;
    hiddenGroups.delete(where);
  }
  function editBook(b,where=defaultFolder(),accountOnly=false){
    const group=b?.f??where,position=b?contents(group).indexOf(b)+1:contents(group).length+1;
    originalURL=b?.url||'';
    showDialog(b?'edit':'plus',b?'编辑书签':'添加书签',`
      <label class="field"><span class="label">网址</span>
        <input id="addr" placeholder="https://example.com" value="${esc(originalURL)}" spellcheck="false" inputmode="url" autofocus autocapitalize="off" required></label>
      <label class="field"><span class="label">名称</span>
        <input id="name" placeholder="留空时使用网站域名" value="${esc(clean(b?.name))}" maxlength="512"></label>
      <div class="optionRow">${folderSelect(group,'文件夹')}
        <label class="field"><span class="label">组内位置</span>
        <input id="position" type="number" inputmode="numeric" min="1" max="${contents(group).length+(b?0:1)}" value="${position}"></label>
      </div>
      <label class="check"><input type="checkbox" id="pinned" ${b?.star||(!b&&scope==='stars')?'checked':''}>加入星标收藏</label>
      <hr class="rule">
      <label class="field"><span class="label">登录账号（可选）</span><input type="text" spellcheck="false" autocomplete="off" id="user" placeholder="仅填写用户名或邮箱，请勿输入密码" value="${esc(b?.user||'')}" maxlength="256" autocapitalize="off"></label>
      <label class="check"><input id="auto" type="checkbox" ${b?.auto?'checked':''} ${!b?.user?'disabled':''}>打开此书签时自动复制账号</label>
      <p class="note">账号${isPrivate?'随当前空间加密保存在本机':'只在本机浏览器中以明文保存'}，重新编辑时会自动填入。打开其他网站后可粘贴登录，浏览器不允许跨站代填。</p>
      `,'editBook',b?'保存修改':'添加书签');
    const whereEl=$('#where'),num=$('#position'),usr=$('#user'),auto=$('#auto');
    if(accountOnly)usr.focus();
    whereEl.onchange=()=>{
      const last=contents(whereEl.value).length+(b?.f===whereEl.value?0:1);
      num.max=last;num.value=b&&whereEl.value===b.f?position:last;
    };
    usr.oninput=()=>{auto.disabled=!usr.value.trim();if(auto.disabled)auto.checked=false};
    $('#editor').onsubmit=e=>{
      e.preventDefault();
      let address=$('#addr').value.trim();
      if(!address)return problem('请输入网址。','#addr');
      if(!/^[a-z][a-z\d+.-]*:/i.test(address)||/^[a-z\d.-]+:\d+(?:[/?#]|$)/i.test(address))address='https://'+address;
      const link=safeURL(address);
      if(!link||/[\u0000-\u001F]/.test(address))return problem('请填写 HTTP、HTTPS、本机文件或 Chrome 扩展地址，网址中不能嵌入登录账号和密码。','#addr');
      const place=whereEl.value, index=Number(num.value);
      if(!Number.isInteger(index)||index<1||index>Number(num.max))return problem('组内位置可填 1 到 '+num.max+'。','#position');
      const name=clean($('#name').value)||link.hostname||'本机文件';
      const old=safeURL(originalURL);
      const obj={...(b||{id:keygen(),at:Date.now(),ico:-1}),name,url:address,star:$('#pinned').checked};
      if(old&&old.host!==link.host)obj.ico=-1;
      if(old&&old.href!==link.href){delete obj.hits;delete obj.seen}
      if(usr.value.trim()){
        obj.user=usr.value.trim();obj.auto=auto.checked;
      }else{delete obj.user;delete obj.auto}
      modal.close();
      mutate(()=>{
        putBook(obj,place,index-1);
        if(!b||place!==b.f){
          if(scope==='recent'||scope==='stars'&&!obj.star||folder(scope)&&scope!==place||scope==='loose'&&place)scope=place||'loose';
          q.value='';
        }
      },!b&&simpleMode?'已添加到书签库，打开后可参与常用网站推荐':
        (b?'书签已更新':'书签已添加')+(simpleMode||db.prefs.sort==='hand'?'':'，手动排序可查看组内位置'));
      if(!b&&!simpleMode)locate(obj.id);
    };
  }
  function locate(id){
    requestAnimationFrame(()=>{
      const el=groups.querySelector('[data-book="'+id+'"]');
      if(!el)return;
      const r=el.getBoundingClientRect();
      if(r.top<74||r.bottom>innerHeight-20)el.scrollIntoView({block:'center',behavior:motionActive?'smooth':'instant'});
    });
  }
  function editFolder(f,p=''){
    showDialog('folder',f?'编辑文件夹':'新建文件夹',`
      <label class="field"><span class="label">文件夹名称</span><input id="name" value="${esc(f?.name||'')}" placeholder="输入文件夹名称" maxlength="100" autofocus required></label>
      ${folderSelect(f?.p??p,'上级文件夹',f?.id??'')}
      `,'folder',f?'保存修改':'创建文件夹');
    $('#editor').onsubmit=e=>{
      e.preventDefault();
      const name=clean($('#name').value), parent=$('#where').value;
      if(!name)return problem('请输入文件夹名称。','#name');
      if(children(parent).some(o=>o.id!==f?.id&&o.name===name))return problem('同一层已经有这个名称。','#name');
      const obj=f||{id:keygen()};
      modal.close();showNavigation(false);
      mutate(()=>{
        if(!f)db.folders.push(obj);
        obj.name=name;obj.p=parent;
        for(let a=parent;a;a=folder(a)?.p)db.prefs.closed=db.prefs.closed.filter(k=>k!==a);
        if(!f){scope=obj.id;q.value=''}
      },f?'文件夹已更新':'已创建文件夹');
      if(!f)jumpToResults();
    };
  }
  function folderRemovalPlan(selectedIds,ordered=orderOf()){
    const ids=new Set(),roots=[];
    // orderOf 按父级在前的顺序遍历整棵树，包括导航中折叠的子级。
    for(const {id,p} of ordered){
      if(ids.has(p))ids.add(id);
      else if(selectedIds.has(id)){
        ids.add(id);
        roots.push(id);
      }
    }
    let count=0;
    for(const b of db.items)if(ids.has(b.f))count++;
    return {ids,roots,summary:`${ids.size} 个文件夹和 ${count} 条书签`};
  }
  function requestFolderRemoval({ids,roots,summary},batch=false){
    if(!ids.size)return;
    const names=roots.slice(0,5).map(id=>'「'+esc(path(id))+'」').join('、');
    const detail=`<p>确定删除${names}${roots.length>5?'等 '+roots.length+' 个所选文件夹':''}吗？</p>
      <p class="note">包含所有子文件夹，共删除 ${summary}。仅影响星屿，删除后可撤销。</p>`;
    confirmAction(batch?'批量删除文件夹':'删除文件夹',detail,'确认删除',()=>{
      mutate(()=>{
        while(ids.has(scope))scope=folder(scope).p||'all';
        db.items=db.items.filter(b=>!ids.has(b.f));
        db.folders=db.folders.filter(f=>!ids.has(f.id));
        db.prefs.closed=db.prefs.closed.filter(id=>!ids.has(id));
        for(const id of ids)hiddenGroups.delete(id);
      },'已删除 '+summary);
    });
  }
  function selectFolders(){
    const ordered=orderOf(),selectedIds=new Set();
    if(!ordered.length)return;
    showDialog('trash','批量删除文件夹',`
      <p>选择父文件夹会同时选中所有子文件夹和其中的书签。</p>
      <div class="sectionHeading folderSelection">
        <label class="check"><input type="checkbox" id="allFolders">全选</label>
        <span id="folderSummary" aria-live="polite"></span>
      </div>
      <div id="folderChoices">${ordered.map(f=>`
        <label class="check" style="--depth:${Math.min(f.depth,6)};--folder:${tone(f.id)}" title="${esc(path(f.id))}">
          <input type="checkbox" value="${f.id}">${icon('folder')}<span>${esc(clean(f.name))}</span>
        </label>`).join('')}
      </div>`,'selectFolders','删除所选',true);
    const form=$('#editor'),master=$('#allFolders'),inputs=all('#folderChoices input');
    const submit=form.querySelector('[type="submit"]');
    let plan;
    function sync(){
      plan=folderRemovalPlan(selectedIds,ordered);
      inputs.forEach((input,i)=>{
        input.checked=plan.ids.has(input.value);
        input.disabled=plan.ids.has(ordered[i].p);
      });
      master.checked=plan.ids.size===ordered.length;
      master.indeterminate=plan.ids.size>0&&!master.checked;
      submit.disabled=!plan.ids.size;
      $('#folderSummary').textContent='已选 '+plan.summary;
    }
    form.onchange=({target})=>{
      if(target===master){
        selectedIds.clear();
        if(master.checked)for(const f of ordered)if(!f.p)selectedIds.add(f.id);
      }else if(target.checked)selectedIds.add(target.value);
      else selectedIds.delete(target.value);
      sync();
    };
    form.onsubmit=e=>{e.preventDefault();requestFolderRemoval(plan,true)};
    sync();
  }
  function shiftFolder(id,delta){
    const f=folder(id),peers=children(f.p),other=peers[peers.indexOf(f)+delta];
    if(!other)return;
    const a=db.folders.indexOf(f),b=db.folders.indexOf(other);
    mutate(()=>{[db.folders[a],db.folders[b]]=[db.folders[b],db.folders[a]]},'文件夹已移动');
  }
  function shiftBook(id,which){
    const b=book(id);if(!b)return;
    mutate(()=>{
      putBook(b,b.f,which==='first'?0:contents(b.f).length);
      db.prefs.sort='hand';if(scope==='recent'||scope==='stars'||isSearching()){scope=b.f||'loose';q.value=''}
    },which==='first'?'已移到文件夹首位':'已移到文件夹末尾');
    locate(id);
  }

  function showImport(){
    showDialog('download','导入书签',`
      ${inExtension&&!isPrivate?`
        <button type="button" class="primary wide" data-act="importChrome">${icon('globe')}从 Chrome 导入</button>
        <p class="note">复制当前 Chrome 的书签和文件夹。在星屿中编辑或删除，不会影响 Chrome 原有的书签。</p>
        <hr class="rule">`:''}
      ${isPrivate?'<p>仅导入到当前私密空间。加密备份需要输入导出时的空间密码。</p>':''}
      <button type="button" class="secondary wide" data-act="importFile">${icon('file')}选择 JSON 或 HTML 文件</button>
      <p class="note">支持星屿备份、旧版插件导出的 JSON，以及 Chrome 导出的书签 HTML。</p>
      <p class="note">导入前可预览结果。默认按网址合并去重，保留已有书签。</p>
    `,'import');
  }
  function showExport(){
    if(isPrivate){
      showDialog('lock','导出加密备份',`
        <p>仅备份当前空间的 ${db.items.length} 条书签、文件夹和外观设置，不含登录账号和访问记录。</p>
        <p class="note">使用当前空间密码加密。以后即使修改密码，恢复这份备份仍需使用导出时的密码。</p>
        <button type="button" class="primary wide" data-act="exportPrivate">${icon('download')}下载加密 JSON</button>
      `,'exportPrivate');
      return;
    }
    showDialog('upload','导出书签',`
      <div class="sectionHeading">星屿书签库 · ${db.items.length} 条书签</div>
      <button type="button" class="primary wide" data-act="exportJson">${icon('download')}导出 bookmarks.json</button>
      <button type="button" class="secondary wide" data-act="download">${icon('file')}下载独立 HTML 备份</button>
      <p class="note">JSON 用于迁移和恢复，HTML 可离线打开。备份不包含登录账号和访问记录。</p>
      ${inExtension?`
        <hr class="rule">
        <div class="sectionHeading">Chrome 浏览器书签</div>
        <button type="button" class="secondary wide" data-act="exportAll">${icon('globe')}导出全部 Chrome 书签 JSON</button>
        <button type="button" class="secondary wide" data-act="exportPage" disabled>${icon('link')}导出来源页书签 JSON</button>
        <p class="note" id="sourcePage"></p>`:''}
    `,'export');
    if(inExtension)refreshSourcePage();
  }
  function refreshSourcePage(){
    if(dialogContext!=='export')return;
    $('[data-act="exportPage"]').disabled=!sourcePage;
    $('#sourcePage').textContent=sourcePage?'来源页 · '+(sourcePage.title||sourcePage.url):'在目标网页点击插件图标，即可在这里导出该网页的书签。';
  }
  // Keep account names and browsing history on this device.
  function withoutLocalDetails(data){
    delete data.visits;
    for(const b of data.items){delete b.user;delete b.auto;delete b.seen;delete b.hits}
    return data;
  }
  function exportData(){
    const data=withoutLocalDetails(structuredClone(db));
    Object.assign(data.prefs,appearance);
    return data;
  }
  // Package only the pristine shell and local assets, never live forms or search input.
  async function snapshot(){
    const page=shell.cloneNode(true);
    page.querySelector('#data').textContent=JSON.stringify(exportData()).replace(/</g,'\\u003c');
    if(inExtension){
      const artwork=['sky.webp',...Object.keys(landscapes).map(name=>name+'.svg')];
      const [css,dataJS,js,images]=await Promise.all([
        fetch('bookmark.css').then(r=>r.text()),
        fetch('bookmark-data.js').then(r=>r.text()),
        fetch('bookmark.js').then(r=>r.text()),
        Promise.all(artwork.map(async name=>{
          const res=await fetch(name);
          if(!res.ok)throw Error('无法读取背景图片，请重新加载插件。');
          const image=await res.blob();
          return new Promise((resolve,reject)=>{
            const reader=new FileReader();
            reader.onload=()=>resolve(reader.result);
            reader.onerror=()=>reject(reader.error);
            reader.readAsDataURL(image);
          });
        }))
      ]);
      const style=document.createElement('style');
      style.textContent=artwork.reduce((text,name,i)=>text.replace('"'+name+'"','"'+images[i]+'"'),css);
      page.querySelector('link[rel="stylesheet"]').replaceWith(style);
      page.querySelector('link[href="start-page.css"]').remove();
      page.querySelector('title').textContent='星屿 · 我的书签';
      page.querySelector('link[rel="icon"]').remove();
      page.querySelector('script[src="chrome-bookmarks.js"]').remove();
      page.querySelector('script[src="private-spaces.js"]').remove();
      page.querySelector('script[src="start-page.js"]').remove();
      for(const [name,code] of [['bookmark-data.js',dataJS],['bookmark.js',js]]){
        const script=page.querySelector('script[src="'+name+'"]');
        script.removeAttribute('src');
        script.textContent=code;
      }
      const policy=document.createElement('meta');
      policy.httpEquiv='Content-Security-Policy';
      policy.content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'";
      page.querySelector('meta[charset]').after(policy);
    }
    return '<!doctype html>\n'+page.outerHTML;
  }
  function downloadBlob(content,name,type){
    const uri=URL.createObjectURL(new Blob([content],{type}));
    const link=document.createElement('a');link.href=uri;link.download=name;
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(uri),30000);
  }
  async function exportBookmarks(action,button){
    if(isPrivate!==(action==='exportPrivate'))return;
    button.disabled=true;
    try{
      if(isPrivate){
        const data=await privateSpaces.backup(exportData());
        if(!button.isConnected||switching)return;
        downloadBlob(JSON.stringify(data),'星屿私密备份.json','application/json;charset=utf-8');
      }else if(action==='download'){
        const content=await snapshot();
        if(!button.isConnected)return;
        downloadBlob(content,'星屿书签.html','text/html;charset=utf-8');
      }else{
        let data,filename;
        if(action==='exportJson'){
          data=exportData();
          filename='bookmarks.json';
        }else{
          if(action==='exportPage'&&!sourcePage)throw Error('请先在目标网页点击插件图标');
          data=await readChromeBookmarks(action==='exportPage'?sourcePage:null);
          if(!button.isConnected)return;
          if(data.page&&!data.count)throw Error('该网页还没有保存在 Chrome 书签中');
          const stamp=new Date().toISOString().slice(0,19).replace(/[:T]/g,'-');
          filename=(data.page?'当前页书签-':'全部书签-')+stamp+'.json';
        }
        downloadBlob(JSON.stringify(data,null,2),filename,'application/json;charset=utf-8');
      }
      modal.close();toast('已请求下载，请查看浏览器下载记录');
    }catch(err){
      if(button.isConnected)problem(err.message||'导出失败，请重试');
    }finally{
      button.disabled=false;
    }
  }
  function libraryFromNetscape(htmlText){
    const doc=new DOMParser().parseFromString(htmlText,'text/html');
    const root={children:[]};
    const visited=new Set();
    const walk=(node,parent)=>{
      if(visited.has(node))return;
      visited.add(node);
      for(const child of node.children){
        if(child.tagName==='DT'){
          const folder=child.querySelector(':scope > h3');
          const link=child.querySelector(':scope > a');
          const nested=child.querySelector(':scope > dl');
          if(folder){
            const next={title:folder.textContent,children:[]};
            parent.children.push(next);
            const dl=nested||child.nextElementSibling;
            if(dl&&dl.tagName==='DL')walk(dl,next);
          }else if(link){
            parent.children.push({title:link.textContent,url:link.getAttribute('href'),dateAdded:Number(link.getAttribute('add_date')||0)*1000});
          }
        }else if(child.tagName==='DL'||child.tagName==='P')walk(child,parent);
      }
    };
    walk(doc.body,root);
    return libraryFromChrome({tree:[root]},db.prefs);
  }
  function parseImport(text,name=''){
    const trimmed=String(text||'').trim();
    if(!trimmed)throw Error('文件是空的');
    if(trimmed.startsWith('{')){
      const data=JSON.parse(trimmed);
      if(inExtension&&data.format===privateSpaces.backupFormat){
        if(!isPrivate)throw Error('请先进入或新建私密空间，再导入加密备份。');
        return data;
      }
      if(data.format===1&&Array.isArray(data.items)&&Array.isArray(data.folders)){
        data.id=seed.id; data.format=1;
        if(!data.prefs)data.prefs={theme:0,view:'grid',sort:'hand',closed:[]};
        if(!Array.isArray(data.prefs.closed))data.prefs.closed=[];
        if(!Array.isArray(data.icons))data.icons=[];
        return validate(data);
      }
      if(data.format==='chrome-bookmarks'||Array.isArray(data.bookmarks))return validate(libraryFromChrome(data,db.prefs));
      throw Error('无法识别这个 JSON 文件');
    }
    const embedded=trimmed.match(/<script id="data" type="application\/json">([\s\S]*?)<\/script>/);
    if(embedded){
      const data=JSON.parse(embedded[1]);
      data.id=seed.id;
      return validate(data);
    }
    if(/<a\s/i.test(trimmed)&&(/bookmarks/i.test(trimmed)||/\.html?$/i.test(name)))return validate(libraryFromNetscape(trimmed));
    throw Error('无法识别这个文件');
  }
  function tooLarge(library){
    return inExtension&&new Blob([JSON.stringify(library)]).size>=chrome.storage.local.QUOTA_BYTES;
  }
  function conflictDetails(plan,source){
    if(!plan.conflicts)return '';
    const describe=(item,folders)=>{
      const names=[];
      for(let id=item.f;id;id=folders.get(id).p)names.unshift(clean(folders.get(id).name));
      return esc((clean(item.name)||'未命名')+' · '+(names.join(' / ')||'未分类'));
    };
    const index=data=>new Map(data.folders.map(f=>[f.id,f]));
    const kept=index(plan.library),incoming=index(source);
    return `<details class="conflicts">
      <summary>同一网址的名称或文件夹不同${plan.conflicts>plan.samples.length?'（前 '+plan.samples.length+' 条）':''}</summary>
      ${plan.samples.map(pair=>`<div>
        <bdi>${esc(pair.incoming.url)}</bdi>
        <p>保留　${describe(pair.existing,kept)}</p>
        <p>来源　${describe(pair.incoming,incoming)}</p>
      </div>`).join('')}
    </details>`;
  }
  async function commitImport(result,message){
    if(saving)return problem('正在保存上一次修改，请稍后再试。');
    const {items,folders,icons,prefs}=result;
    const next={...db,items,folders,icons,prefs,rev:Math.max(Date.now(),db.rev+1)};
    if(tooLarge(next))return problem('导入后将超出本地存储空间。请精简备份，当前书签库未更改。');
    // Keep the current library and undo history intact until storage succeeds.
    saving=true;status();
    modal.inert=true;
    modal.oncancel=e=>e.preventDefault();
    try{
      if(inExtension){
        const committed=await privateSpaces.withCurrentLibrary(async (latest,capture,save)=>{
          if(latest.rev!==db.rev){
            deferredChange={next:latest,capture};
            return false;
          }
          await save(next);
          return true;
        });
        if(!committed)return;
      }else{
        localStorage.setItem(backupKey,JSON.stringify(next));
      }
      rememberEdit();
      db=next;savedCount=next.items.length;writable=true;
      scope='all';q.value='';hiddenGroups.clear();selecting=false;picked.clear();
      modal.close();render();
      toast(message,'undo','撤销',8000);
    }catch{
      problem('导入保存失败，请检查本地存储空间。当前书签库未更改。');
    }finally{
      modal.inert=false;modal.oncancel=null;
      finishSave();
    }
  }
  function previewImport(source,label,mode='smart',refreshed=false){
    showDialog('download','导入预览',`
      <p class="importSource">${esc(label)}</p>
      <p class="note">${source.items.length} 条书签 · ${source.folders.length} 个文件夹${Number.isInteger(source.skipped)&&source.skipped>0?' · 已跳过 '+source.skipped+' 个无效网址':''}</p>
      <div class="importModes" role="radiogroup" aria-label="导入方式">
        ${[['smart','智能合并'],['add','仅导入新增'],['replace','完全覆盖']].map(([value,name])=>`
          <label><input type="radio" name="importMode" value="${value}" ${mode===value?'checked':''}>${name}</label>`).join('')}
      </div>
      <div id="importPreview" aria-live="polite"></div>
      ${refreshed?'<p class="note">书签库有更新，已重新计算，请核对后再确认。</p>':''}
    `,'confirmImport','确认合并');
    const form=$('#editor'),submit=form.querySelector('[type=submit]');
    let plan;
    function update(){
      mode=form.elements.importMode.value;
      const replace=mode==='replace',smart=mode==='smart';
      $('#err').textContent='';
      submit.className=replace?'danger':'primary';
      if(replace){
        submit.disabled=false;submit.textContent='下一步';
        $('#importPreview').innerHTML=`
          <p class="replaceWarning">将替换星屿现有的 ${db.items.length} 条书签和 ${db.folders.length} 个文件夹。</p>
          <p class="note">按来源原样恢复，保留来源中的重复书签。当前账号信息和访问记录会被清除。</p>`;
        return;
      }
      plan=planMerge(db,source,smart,drawings);
      const {added,addedFolders,updated,duplicates,conflicts,library}=plan;
      const changed=added||addedFolders||updated;
      submit.disabled=!changed||tooLarge(library);
      submit.textContent=!changed?'无需导入':smart?'确认合并':'导入新增';
      $('#importPreview').innerHTML=`
        <p class="importHint">${smart?'按网址去重，保留已有名称和位置，补齐星标、空名称和缺失图标。':'只添加新网址和需要的文件夹，已有书签保持不变。'}</p>
        <div class="importStats">${[[added,'新增'],[duplicates,'重复'],[conflicts,'冲突']].map(([n,label])=>`<span><strong>${n}</strong>${label}</span>`).join('')}</div>
        ${conflictDetails(plan,source)}
        <p class="importResult">${changed?'导入后共 '+library.items.length+' 条书签，'+library.folders.length+' 个文件夹':'没有需要导入的内容'}</p>
        <p class="note">${[addedFolders?'新增 '+addedFolders+' 个文件夹':'',updated?'补齐 '+updated+' 条书签信息':'','已有账号和访问记录保留'].filter(Boolean).join(' · ')}</p>`;
      if(changed&&submit.disabled)problem('合并后将超出本地存储空间，请精简备份。');
    }
    form.onchange=update;
    form.onsubmit=e=>{
      e.preventDefault();
      if(submit.disabled)return;
      if(mode==='replace'){
        showDialog('trash','确认完全覆盖？',`
          <p>将用「${esc(label)}」的 ${source.items.length} 条书签和 ${source.folders.length} 个文件夹替换当前星屿书签库。</p>
          <p class="note">当前 ${db.items.length} 条书签及其账号、访问记录将被移除。建议先导出备份。Chrome 原始书签不会改变。</p>
        `,'replaceImport','确认覆盖',true);
        refreshImport=()=>previewImport(source,label,'smart',true);
        $('#editor').onsubmit=ev=>{
          ev.preventDefault();
          commitImport(source,'已覆盖导入 '+source.items.length+' 条书签');
        };
        return;
      }
      const message=[plan.added?'新增 '+plan.added+' 条书签':'',plan.updated?'补齐 '+plan.updated+' 条书签信息':'',plan.addedFolders?'新增 '+plan.addedFolders+' 个文件夹':''].filter(Boolean).join('，');
      commitImport(plan.library,message);
    };
    refreshImport=()=>previewImport(source,label,mode,true);
    update();
  }
  async function prepareImport(button,file){
    if(isPrivate&&!file)return;
    button.disabled=true;
    try{
      const next=file
        ? parseImport(await file.text(),file.name)
        : validate(libraryFromChrome({tree:await chrome.bookmarks.getTree()},db.prefs));
      if(!button.isConnected||!modal.open)return;
      if(isPrivate&&next.format===privateSpaces.backupFormat)return unlockBackup(next,file.name);
      if(!next.items.length)throw Error('没有可导入的有效书签，当前书签库未更改。');
      if(tooLarge(next))throw Error('导入的数据超出本地存储空间，请精简备份。当前书签库未更改。');
      previewImport(withoutLocalDetails(next),file?file.name:'Chrome 书签');
    }catch(err){
      const invalid=err instanceof SyntaxError||err instanceof TypeError||!err.message;
      if(button.isConnected)problem(invalid?'无法识别书签数据，请检查文件格式。':err.message);
    }finally{
      button.disabled=false;
    }
  }
  function pickImport(button){
    const input=$('#importFile');
    input.value='';
    input.onchange=()=>{
      if(input.files.length)prepareImport(button,input.files[0]);
    };
    input.click();
  }
  function stylePicker(name,title,options,chosen){
    return `<div class="cardStyles ${name}Options" role="radiogroup" aria-label="${title}">
      ${Object.entries(options).map(([key,label])=>`
        <label><input type="radio" name="${name}" value="${key}" ${key===chosen?'checked':''}>
          <i class="swatch ${key}" aria-hidden="true"></i>${label}</label>`).join('')}
    </div>`;
  }
  function updatePreviewHint(){
    const hint=$('#previewHint');
    if(!hint)return;
    hint.textContent=!$('#cards3D').checked?'已关闭，使用平面卡片':
      reduced.matches?'系统已开启减少动态效果，显示静态样式':
      !$('#cardMotion').checked?'保留立体样式，卡片不跟随鼠标倾斜':
      matchMedia('(hover: hover)').matches?'在卡片上移动鼠标，预览光影变化':'触屏下显示静态立体样式';
  }
  function showCardEffects(){
    const fromSettings=dialogContext==='settings';
    const prefs={...appearance};
    const example=flattened[0]||db.items[0];
    const sample=cardContent(example)?.content||
      `<span class="badge" style="--brand:var(--ice)">${icon('magic')}</span><span class="meta"><span class="title">星屿书签</span><span class="host">我的收藏</span></span>`;
    const slider=(id,label)=>`<label class="cardSlider">${label}<input id="${id}" type="range" min="0" max="100" value="${prefs[id]}"><output for="${id}">${prefs[id]}%</output></label>`;
    showDialog('cube','3D 卡片',`
      <label class="setting cardSwitch"><span>启用 3D 卡片${sharedLabel}</span><input id="cards3D" class="switch" type="checkbox" ${prefs.cards3D?'checked':''}></label>
      <div id="cardPreview">
        <div class="previewCard${example?.star?' starred':''}" aria-hidden="true"><span class="cardFace">${sample}${icon('star')}</span></div>
        <p class="note" id="previewHint"></p>
      </div>
      <fieldset id="cardOptions">
        <legend>特效样式</legend>
        ${stylePicker('cardStyle','特效样式',cardStyles,prefs.cardStyle)}
        <label class="setting"><span>跟随鼠标倾斜</span><input id="cardMotion" class="switch" type="checkbox" ${prefs.cardMotion?'checked':''}></label>
        ${slider('cardDepth','立体强度')}
        ${slider('cardGlow','光效亮度')}
      </fieldset>
      <div class="dialogActions"><button type="button" class="secondary" id="resetEffects">恢复默认</button>
        <button type="button" class="primary" data-act="${fromSettings?'settings':'close'}">${fromSettings?'返回设置':'完成'}</button></div>
    `,'cardEffects');
    const form=$('#editor'),preview=$('#cardPreview');
    trackCardTilt(preview);
    function updatePreview(){
      prefs.cards3D=$('#cards3D').checked;
      prefs.cardMotion=$('#cardMotion').checked;
      prefs.cardStyle=form.elements.cardStyle.value;
      $('#cardOptions').disabled=!prefs.cards3D;
      for(const key of ['cardDepth','cardGlow']){
        const range=form.elements[key];
        prefs[key]=range.valueAsNumber;
        range.nextElementSibling.value=range.value+'%';
        range.style.setProperty('--progress',range.value+'%');
      }
      applyCardSettings(preview,prefs);
      updatePreviewHint();
    }
    function displayOptions(options){
      $('#cards3D').checked=options.cards3D;
      $('#cardMotion').checked=options.cardMotion;
      form.elements.cardStyle.value=options.cardStyle;
      for(const key of ['cardDepth','cardGlow']){
        const slider=form.elements[key];
        if(!slider.matches(':active'))slider.value=options[key];
      }
      updatePreview();
    }
    refreshAppearance=()=>displayOptions(appearance);
    // Slider input only updates the preview. Commit once when the user releases it.
    form.oninput=updatePreview;
    form.onchange=({target})=>{
      const key=target.name||target.id;
      if(Object.hasOwn(cardDefaults,key))saveAppearance({[key]:prefs[key]});
    };
    $('#resetEffects').onclick=()=>{
      displayOptions(cardDefaults);
      saveAppearance(cardDefaults);
    };
    updatePreview();
  }
  function passwordField(id,label,focus=false){
    return `<label class="field"><span class="label">${label}</span>
      <input type="password" id="${id}" required autocomplete="off" spellcheck="false" ${focus?'autofocus':''}></label>`;
  }
  // Keep the dialog open during key derivation. A cancelled prompt must not
  // activate a space (or start deleting one) after the user has moved on.
  function onPasswordSubmit(work){
    const form=$('#editor'),submit=form.querySelector('[type=submit]');
    form.onsubmit=async e=>{
      e.preventDefault();
      if(submit.disabled||switching)return;
      const label=submit.textContent;
      submit.disabled=true;submit.textContent='处理中…';
      modal.inert=true;
      modal.oncancel=event=>event.preventDefault();
      $('#err').textContent='';
      let error,after;
      try{
        after=await work();
      }catch(err){
        error=err.name==='OperationError'?'密码错误或数据无法解密。':
          err.name==='Error'&&err.message?err.message:'操作失败，请检查本地存储空间后重试。';
      }finally{
        modal.inert=false;modal.oncancel=null;
        submit.disabled=false;submit.textContent=label;
      }
      if(!form.isConnected||switching)return;
      if(error){
        for(const field of form.querySelectorAll('[type=password]'))field.value='';
        problem(error);
        form.querySelector('[type=password]')?.focus();
      }else if(after)after();
    };
  }
  function unlockBackup(record,label){
    showDialog('lock','解密备份',`
      ${passwordField('backupPassword','导出这份备份时的空间密码',true)}
      <p class="note">解密后先预览，确认后再导入当前私密空间。</p>
    `,'unlockBackup','解密并预览');
    onPasswordSubmit(async ()=>{
      const data=await privateSpaces.restore(record,$('#backupPassword').value);
      if(!data.items.length&&!data.folders.length)throw Error('备份中没有可导入的书签或文件夹。');
      return ()=>previewImport(withoutLocalDetails(data),label);
    });
  }
  function spaceDialog(){
    showDialog('lock',isPrivate?'切换私密空间':'进入私密空间',`
      ${isPrivate?`<div class="spaceCurrent"><span>当前空间</span><bdi>${esc(privateSpaces.name)}</bdi>
        <button type="button" data-act="lockSpace">${icon('lock')}锁定并返回</button></div>`:''}
      ${passwordField('spacePassword',isPrivate?'目标空间密码':'空间密码',true)}
      <p class="note">输入密码直接进入对应空间。所有星屿标签页会一起切换，重启浏览器后返回默认空间。</p>
      <div class="spaceActions">
        <button type="button" data-act="createSpace">${icon('plus')}新建私密空间</button>
        ${isPrivate?`<button type="button" data-act="changePassword">修改密码</button>
          <button type="button" class="removeSpace" data-act="deleteSpace">删除空间</button>`:''}
      </div>
    `,'space',isPrivate?'切换空间':'进入空间');
    onPasswordSubmit(()=>privateSpaces.enter($('#spacePassword').value));
  }
  function editSpacePassword(change=false){
    showDialog('lock',change?'修改当前空间密码':'新建私密空间',`
      ${change?passwordField('oldPassword','当前空间密码',true):`
        <label class="field"><span class="label">空间名称</span>
          <input id="spaceName" maxlength="40" placeholder="仅在解锁后显示" autocomplete="off" spellcheck="false" autofocus></label>`}
      ${passwordField('newPassword',change?'新密码':'空间密码')}
      ${passwordField('repeatPassword','确认密码')}
      <p class="note">密码至少 ${privateSpaces.minPasswordLength} 位，可以只用数字。每个空间的密码须不同。短密码容易被猜中，忘记密码后无法找回数据。</p>
      ${change?'<p class="note">已导出的备份仍需旧密码解密。</p>':'<p class="note">新空间从空白开始，Chrome 新收藏只进入默认空间。</p>'}
    `,'editSpace',change?'保存新密码':'创建并进入');
    onPasswordSubmit(()=>{
      const password=$('#newPassword').value;
      if(password!==$('#repeatPassword').value)throw Error('两次输入的密码不一致。');
      return change?privateSpaces.changePassword($('#oldPassword').value,password):
        privateSpaces.create(clean($('#spaceName').value),password);
    });
  }
  function deleteSpace(){
    showDialog('trash','删除当前私密空间？',`
      <p class="replaceWarning">将永久删除「${esc(privateSpaces.name)}」及其中的 ${db.items.length} 条书签、全部文件夹和账号信息。</p>
      ${passwordField('spacePassword','再次输入当前空间密码',true)}
      <label class="check"><input type="checkbox" id="confirmSpaceRemoval">我已确认，删除后无法撤销</label>
    `,'deleteSpace','永久删除',true);
    const submit=$('#editor [type=submit]');
    submit.disabled=true;
    $('#confirmSpaceRemoval').onchange=e=>{submit.disabled=!e.target.checked};
    onPasswordSubmit(()=>privateSpaces.remove($('#spacePassword').value));
  }
  async function lockSpace(){
    if(!isPrivate||switching)return;
    body.inert=true;
    try{await privateSpaces.lock()}
    catch{
      if(switching)return;
      body.inert=false;
      if(modal.open)problem('锁定失败，请重试或退出浏览器。');
      else toast('锁定失败，请重试或退出浏览器。');
    }
  }
  const browserSwitch=(key,title,note)=>inExtension?`
    <label class="setting"><span><strong>${title}</strong><p class="note">${note}</p></span><input class="switch" id="${key}" type="checkbox" ${browserPrefs[key]?'checked':''}></label>`:'';
  const spaceEntry=()=>inExtension?`<button type="button" class="secondary wide spaceEntry" data-act="space">${icon('lock')}
    ${isPrivate?`管理私密空间<bdi>${esc(privateSpaces.name)}</bdi>`:'进入私密空间'}${icon('next')}</button>`:'';
  const updateEntry=()=>inExtension?`<button type="button" class="secondary wide" data-act="updates">
    ${icon('download')}版本更新<span class="currentStyle" id="versionLabel"></span>${icon('next')}</button>`:'';

  // Keep the text of links in externally written release notes.
  function updateNotes(value){
    if(typeof value!=='string')return '';
    return value.replace(/\[([^\]\r\n]+)\]\(https?:\/\/[^\s)]*github[^\s)]*\)/gi,'$1')
      .replace(/https?:\/\/\S*github\S*/gi,'').replace(/github/gi,'更新服务').trim();
  }
  function showUpdateState(state){
    updateState=state||{};
    const installed=chrome.runtime.getManifest().version;
    const available=updateState.available&&updateState.installed===installed;
    $('#top [data-act="settings"]').classList.toggle('hasUpdate',!!available);
    if($('#versionLabel'))$('#versionLabel').textContent=available?'新版 '+updateState.version:'v'+installed;
    if(!$('#releaseInfo'))return;
    const current=updateState.installed===installed;
    const when=current&&updateState.checkedAt?new Date(updateState.checkedAt).toLocaleString('zh-CN'):'';
    $('#lastCheck').textContent='当前版本 v'+installed+(when?' · 上次检查 '+when:'');
    $('#releaseInfo').textContent=available?'发现新版本 v'+updateState.version:
      current&&!updateState.error?'已是最新版本':current?'检查未完成':'尚未检查更新';
    const error=current?updateState.error||'':'';
    $('#releaseError').textContent=/github/i.test(error)?'上次检查未完成，请重新检查。':error;
    $('#releaseNotes').textContent=available?updateNotes(updateState.notes):'';
    const status=updateState.download?.status;
    const message={
      in_progress:'正在下载，请在浏览器下载记录中查看进度。',
      complete:'新版 ZIP 已下载。',
      interrupted:'下载已中断，请重新下载。',
      removed:'找不到原下载文件或记录。',
      failed:'下载未启动，请重试。'
    };
    $('#downloadUpdate').hidden=!available||status==='in_progress';
    $('#downloadUpdate').textContent=status?'重新下载 ZIP':'下载新版 ZIP';
    $('#downloadUpdate').className=status==='complete'?'secondary':'primary';
    $('#showUpdate').hidden=!available||status!=='complete';
    $('#installHint').hidden=!available;
    const activeDownload=status==='complete'||status==='in_progress'?updateState.download:null;
    const packaged=activeDownload?.packaged??!!updateState.asset;
    $('#installHint').textContent=(message[status]||'')+
      '解压后，将'+(packaged?'包含 manifest.json 的':' static/chrome-extension ')+'目录里的文件覆盖到原插件目录，再到扩展程序管理页点「重新加载」。请勿卸载原插件。';
  }
  function updatesDialog(){
    showDialog('download','版本更新',`
      <div class="sectionHeading" id="releaseInfo" role="status"></div>
      <p id="lastCheck" class="note"></p><p id="releaseError" class="note"></p>
      <p id="releaseNotes"></p><p class="note" id="installHint" hidden></p>
      <div class="updateButtons">
        <button type="button" id="checkUpdate" class="secondary">检查更新</button>
        <button type="button" id="downloadUpdate" class="primary" hidden>下载新版 ZIP</button>
        <button type="button" id="showUpdate" class="primary" hidden>显示安装包</button>
      </div>
      <hr class="rule">
      ${browserSwitch('autoCheckUpdates','自动检查更新','每天检查一次新版本，不发送书签数据。')}
      ${browserSwitch('autoDownloadUpdates','自动下载新版 ZIP','每个新版本自动下载一次，安装需手动覆盖文件。')}
      <div class="dialogActions"><button type="button" class="secondary" data-act="settings">返回设置</button></div>
    `,'updates');
    bindBrowserPrefs();
    $('#autoDownloadUpdates').disabled=!browserPrefs.autoCheckUpdates;
    const check=$('#checkUpdate'),download=$('#downloadUpdate');
    async function request(action,button){
      const label=button.textContent;
      check.disabled=download.disabled=true;
      button.textContent=action==='check'?'检查中…':'下载中…';
      $('#err').textContent='';
      try{
        if(!await chrome.runtime.sendMessage({astraUpdate:action}))throw Error();
      }catch{
        if(button.isConnected)problem('操作未完成，请重新加载插件后重试。');
      }finally{
        if(button.isConnected){
          check.disabled=download.disabled=false;button.textContent=label;
          showUpdateState(updateState);
        }
      }
    }
    check.onclick=()=>request('check',check);
    download.onclick=()=>request('download',download);
    $('#showUpdate').onclick=async ({currentTarget})=>{
      const id=updateState.download?.id;
      if(!Number.isInteger(id))return;
      try{
        const [file]=await chrome.downloads.search({id});
        if(!file?.exists||file.state!=='complete')throw Error();
        if(currentTarget.isConnected&&id===updateState.download?.id)chrome.downloads.show(id);
      }catch{
        if(currentTarget.isConnected)problem('找不到安装包，请重新下载。');
      }
    };
  }
  function startSettings(){
    const prefs=db.prefs;
    const chosen=startPage.theme(prefs);
    showDialog('settings','简约页设置',`
      ${browserSwitch('showOnNewTab','新建标签页时打开星屿','关闭后显示 Chrome 自带页面。')}
      ${browserSwitch('simpleNewTab','使用简约模式','关闭后，新标签页打开完整书签库。')}
      ${simpleMode?spaceEntry():''}
      <div class="sectionHeading appearanceHeading"><span>简约页外观<small>仅当前空间</small></span></div>
      <div class="palette startPalette">${Object.entries(startPage.themes).map(([key,name])=>
        `<button type="button" class="${chosen===key?'chosen':''}" data-style="${key}" aria-pressed="${chosen===key}"><i></i>${name}</button>`).join('')}</div>
      <label class="setting"><strong>显示时间和日期</strong><input class="switch" id="startClock" type="checkbox" ${prefs.startClock!==false?'checked':''}></label>
      <label class="setting"><span><strong>轻量动效</strong><p class="note">方块悬浮、立体倾斜和柔光</p></span><input class="switch" id="startEffects" type="checkbox" ${prefs.startEffects!==false?'checked':''}></label>
      <hr class="rule">
      <div class="sectionHeading">常用网站</div>
      <p class="note">只显示在当前空间从星屿打开过的网站，最多 12 个。访问次数多的排在前面，次数相同则最近打开的优先。</p>
      ${simpleMode?`<div class="startTools">
        <button type="button" class="secondary" data-act="add">${icon('plus')}添加书签</button>
        <button type="button" class="secondary" data-act="import">${icon('download')}导入书签</button>
      </div>`:''}
      ${db.items.some(b=>b.hideOnStart)?'<button class="secondary wide" type="button" data-act="restoreTiles">恢复所有隐藏的方块</button>':''}
      ${simpleMode?updateEntry():'<div class="dialogActions"><button type="button" class="secondary" data-act="settings">返回设置</button></div>'}
    `,'startSettings');
    bindBrowserPrefs();
    const apply=()=>{
      if(simpleMode){startPage.appearance(prefs);anim()}
      persist();
    };
    const styles=all('.startPalette button');
    for(const button of styles)button.onclick=()=>{
      prefs.startTheme=button.dataset.style;
      for(const el of styles){el.classList.toggle('chosen',el===button);el.setAttribute('aria-pressed',el===button)}
      apply();
    };
    for(const key of ['startClock','startEffects'])$('#'+key).onchange=e=>{
      prefs[key]=e.target.checked;apply();
    };
  }
  function settings(){
    if(simpleMode)return startSettings();
    const n=db.items.filter(b=>b.seen).length;
    const {background,theme,cards3D,cardStyle,skyMotion,cursorEffect}=appearance;
    showDialog('settings','外观与设置',`
      ${browserSwitch('showOnNewTab','新建标签页时打开星屿','关闭后显示 Chrome 自带页面。右键底栏可隐藏页脚。')}
      ${inExtension?`<button type="button" class="secondary wide" data-act="startSettings">${icon('grid')}简约页设置<span class="currentStyle" id="simpleLabel">${browserPrefs.simpleNewTab?'已开启':'已关闭'}</span>${icon('next')}</button>`:''}
      ${spaceEntry()}
      <div class="sectionHeading appearanceHeading"><span>书签库外观${sharedLabel}</span>
        <label id="skyToggle" ${motionLabel()?'':'hidden'}><span>${motionLabel()}</span><input class="switch" id="fx" type="checkbox" ${skyMotion?'checked':''}></label>
      </div>
      ${stylePicker('background','书签库背景',backgrounds,background)}
      <div class="palette libraryPalette" role="group" aria-label="书签库配色">${['星海蓝','极光青','绮梦紫'].map((label,i)=>`<button type="button" data-act="palette" class="${theme===i?'chosen':''}" aria-pressed="${theme===i}" data-id="${i}"><i></i>${label}</button>`).join('')}</div>
      <button class="secondary wide" type="button" data-act="cardEffects">${icon('cube')}3D 卡片<span class="currentStyle">${cards3D?cardStyles[cardStyle]:'已关闭'}</span>${icon('next')}</button>
      <div class="sectionHeading pointerHeading">鼠标特效<span>在下方移动鼠标预览</span></div>
      ${stylePicker('cursorEffect','鼠标特效',cursorStyles,cursorEffect)}
      <p class="note motionNote">系统已开启减少动态效果，动效偏好已保留。</p>
      <hr class="rule">
      <label class="setting"><span><strong>点击书签时另开标签页</strong><p class="note">打开网址时保留当前书签页</p></span><input class="switch" id="newTab" type="checkbox" ${!db.prefs.same?'checked':''}></label>
      ${isPrivate?'':browserSwitch('collectChrome','自动收集 Chrome 新收藏','仅收集到默认空间。两边的编辑和删除互不影响。')}
      <hr class="rule">
      <div class="sectionHeading">本地数据<button type="button" data-act="purge" class="mini" ${n?'':'disabled'}>清空访问记录</button></div>
      <p class="note">${writable?'修改自动保存在本机浏览器中。':'自动保存失败，请先导出备份。'}${inExtension?'卸载插件前请导出备份。':''} 按 ⌘ / Ctrl + K 搜索，按 ⌘ / Ctrl + Z 撤销。</p>
      <button class="secondary wide" type="button" data-act="import">${icon('download')}导入书签</button>
      <button class="secondary wide" type="button" data-act="export">${icon('upload')}导出书签</button>
      ${updateEntry()}
      ${edits.length?`<button type="button" class="secondary wide" data-act="undo">${icon('clock')}撤销上次修改</button>`:''}
    `,'settings');
    refreshAppearance=()=>{
      const form=$('#editor');
      form.elements.background.value=appearance.background;
      form.elements.cursorEffect.value=appearance.cursorEffect;
      $('#skyToggle').hidden=!motionLabel();
      $('#skyToggle span').textContent=motionLabel();
      $('#fx').checked=appearance.skyMotion;
      $('[data-act="cardEffects"].wide .currentStyle').textContent=appearance.cards3D?cardStyles[appearance.cardStyle]:'已关闭';
      for(const button of all('.libraryPalette button')){
        const chosen=Number(button.dataset.id)===appearance.theme;
        button.classList.toggle('chosen',chosen);button.setAttribute('aria-pressed',chosen);
      }
    };
    $('#fx').onchange=e=>saveAppearance({skyMotion:e.target.checked});
    $('.backgroundOptions').onchange=e=>saveAppearance({background:e.target.value});
    const cursorPicker=$('.cursorEffectOptions');
    moveLightTo(cursorPicker);
    cursorPicker.onchange=async ({target})=>{
      const saved=await saveAppearance({cursorEffect:target.value});
      if(!saved||!target.isConnected||!modal.open||target.value!==pointerFx)return;
      const box=light.getBoundingClientRect(),option=target.getBoundingClientRect();
      flash(option.left+option.width/2-box.left,option.top+option.height/2-box.top);
    };
    $('#newTab').onchange=e=>{db.prefs.same=!e.target.checked;persist();render()};
    if(inExtension)bindBrowserPrefs();
  }
  function bindBrowserPrefs(){
    showUpdateState(updateState);
    for(const key of Object.keys(browserPrefs)){
      const input=$('#'+key);
      if(!input)continue;
      input.onchange=async ({target})=>{
        target.disabled=true;
        try{
          await chrome.storage.local.set({[key]:target.checked});
          if(simpleMode&&key==='simpleNewTab'&&!target.checked)location.replace('bookmark.html');
          if(target.isConnected)$('#err').textContent='';
        }catch{
          target.checked=browserPrefs[key];
          if(target.isConnected)problem('无法保存浏览器设置，请重试。');
        }finally{target.disabled=false}
      };
    }
  }
  function copy(text,ok='已复制',manual=true) {
    const fallback=()=>{
      if(!manual){toast('未能复制账号，请从书签菜单手动复制');return}
      showDialog('copy','手动复制',`<p class="note">浏览器未允许直接写入剪贴板。请复制下方已选中的内容。</p><label class="field"><input readonly value="${esc(text)}" autofocus></label>`,'clipboard');
      modal.querySelector('input').select();
    };
    if(navigator.clipboard?.writeText){
      navigator.clipboard.writeText(text).then(()=>toast(ok)).catch(fallback);
    }else fallback();
  }
  async function saveVisit(el){
    const b=book(el.dataset.book);if(!b)return;
    if(b.user&&b.auto)copy(b.user,'已复制账号，可在登录页粘贴',false);
    const count=row=>{row.seen=Date.now();row.hits=(Number(row.hits)||0)+1};
    if(!inExtension||saving||!writable){
      count(b);
      await persist();
      if(simpleMode||scope==='recent'||db.prefs.sort==='popular')render();
      else nav();
      return;
    }
    try{
      await privateSpaces.withCurrentLibrary(async (latest,capture,save)=>{
        const row=latest.items.find(item=>item.id===b.id&&item.url===b.url);
        if(!row)return;
        count(row);
        const base=latest.visits?.rev===latest.rev?latest.visits.base:latest.rev;
        const rev=Math.max(row.seen,latest.rev+1);
        const next={...latest,rev,visits:{base,rev}};
        await save(next);
        acceptChange(next);
      });
    }catch{
      if(!switching)toast('暂时无法记录本次访问。');
    }
  }
  function prunePicked(){
    for(const id of [...picked])if(!book(id))picked.delete(id);
  }
  function visibleIds(){
    return flattened.map(b=>b.id);
  }
  function syncBatchBar(){
    body.classList.toggle('selecting',selecting);
    const bar=$('#batch'), btn=$('#selectBtn');
    if(bar)bar.hidden=!selecting;
    if(btn){
      btn.classList.toggle('on',selecting);
      btn.setAttribute('aria-pressed',selecting);
    }
    if(!selecting)return;
    const n=picked.size, vis=visibleIds(), allOn=vis.length&&vis.every(id=>picked.has(id));
    $('#pickedCount').textContent='已选 '+n;
    $('#selectAllBtn').textContent=allOn?'取消全选':'全选';
    $('#selectAllBtn').disabled=!vis.length;
    $('#deletePickedBtn').disabled=!n;
    $('#deletePickedBtn').textContent=n?`删除所选 ${n}`:'删除所选';
  }
  function setSelecting(on){
    selecting=!!on;
    if(!selecting)picked.clear();
    render();
  }
  function togglePick(id){
    if(!book(id))return;
    if(picked.has(id))picked.delete(id);else picked.add(id);
    render();
  }
  function toggleVisible(){
    const vis=visibleIds();
    if(!vis.length)return;
    const allOn=vis.every(id=>picked.has(id));
    for(const id of vis)allOn?picked.delete(id):picked.add(id);
    render();
  }
  function toggleGroup(id){
    const items=shownByFolder.get(id)||[];
    if(!items.length)return;
    const allOn=items.every(b=>picked.has(b.id));
    for(const b of items)allOn?picked.delete(b.id):picked.add(b.id);
    render();
  }
  function animateRemoval(ids){
    const gone=new Set(ids);
    const nodes=ids.map(id=>groups.querySelector('[data-book="'+id+'"]')).filter(Boolean);
    const before=new Map();
    const moving=motionActive&&nodes.length;
    if(moving){
      for(const node of nodes){
        for(const el of node.parentElement.children){
          const box=el.getBoundingClientRect();
          if(box.bottom>=0&&box.top<innerHeight+130)before.set(el.dataset.book,box);
        }
      }
    }
    return ()=>{
      if(!moving)return;
      for(const id of ids){
        const removed=before.get(id);
        if(removed)flash(removed.x+removed.width/2,removed.y+removed.height/2,'gone');
      }
      for(const [id,box] of before){
        if(gone.has(id))continue;
        const card=groups.querySelector('[data-book="'+id+'"]');
        if(!card?.animate)continue;
        const dest=card.getBoundingClientRect(),dx=box.x-dest.x,dy=box.y-dest.y;
        if(Math.abs(dx)+Math.abs(dy)<3)continue;
        const start=Math.abs(dx)>box.width*1.25?'scale(.95)':'translate('+dx+'px,'+dy+'px)';
        card.animate([{transform:start,opacity:.54},{transform:'none',opacity:1}],{duration:320,easing:'cubic-bezier(.22,.72,.16,1)'});
      }
    };
  }
  function removeBooks(ids){
    const gone=ids.filter(id=>book(id));
    if(!gone.length)return;
    const play=animateRemoval(gone);
    selecting=false;picked.clear();
    mutate(()=>{db.items=db.items.filter(o=>!gone.includes(o.id))},'已删除 '+gone.length+' 条书签');
    play();
  }
  function requestRemoval(b){
    if(!b)return;
    const name=clean(b.name)||safeURL(b.url)?.hostname||'此书签';
    const details=esc(path(b.f))+' · '+esc(safeURL(b.url)?.host||'本机地址');
    const detail='<p>确定删除「'+esc(name)+'」吗？</p><p class="note">'+details+'</p><p class="note">只从星屿中删除，删除后可撤销。</p>';
    confirmAction('删除书签',detail,'确认删除',()=>removeBooks([b.id]));
  }
  function requestBatchRemoval(){
    const ids=[...picked].filter(id=>book(id));
    if(!ids.length)return;
    const names=ids.slice(0,5).map(id=>clean(book(id).name)||safeURL(book(id).url)?.hostname||'未命名');
    const extra=ids.length>5?' 等 '+ids.length+' 条':'';
    const detail='<p>确定删除选中的 '+ids.length+' 条书签吗？</p><p class="note">'+esc(names.join('、'))+extra+'</p><p class="note">只从星屿中删除，删除后可撤销。</p>';
    confirmAction('批量删除',detail,'确认删除',()=>removeBooks(ids));
  }

  function command(act,id,anchor){
    const b=book(id);
    if(!['bookMenu','folderMenu','sort'].includes(act))closeMenu();
    if(act==='undo'&&modal.open)modal.close();
    switch(act){
      case 'home':navigate('all');scrollTo({top:0,behavior:motionActive?'smooth':'instant'});break;
      case 'back':scrollTo({top:0,behavior:motionActive?'smooth':'instant'});break;
      case 'openNav':showNavigation(true);break;
      case 'closeNav':showNavigation(false);break;
      case 'close':modal.close();break;
      case 'goto':navigate(id);break;
      case 'clear':q.value='';render();q.focus({preventScroll:true});jumpToResults();break;
      case 'motion':
        saveAppearance({skyMotion:!appearance.skyMotion}).then(saved=>{
          if(!saved)return;
          if(backgroundRunning()&&appearance.background==='stars')shower(7);
          toast(motionLabel()+(backgroundRunning()?'已开启':'已暂停'));
        });
        break;
      case 'settings':settings();break;
      case 'startSettings':startSettings();break;
      case 'updates':updatesDialog();break;
      case 'hideTile':if(b)mutate(()=>startPage.hide(db.items,b),'已从常用中隐藏，书签仍保留');break;
      case 'restoreTiles':
        modal.close();
        mutate(()=>{for(const row of db.items)delete row.hideOnStart},'已恢复隐藏的方块');
        break;
      case 'space':spaceDialog();break;
      case 'createSpace':editSpacePassword();break;
      case 'changePassword':editSpacePassword(true);break;
      case 'deleteSpace':deleteSpace();break;
      case 'lockSpace':lockSpace();break;
      case 'cardEffects':showCardEffects();break;
      case 'palette':saveAppearance({theme:Number(id)});break;
      case 'import':showImport();break;
      case 'importFile':pickImport(anchor);break;
      case 'importChrome':prepareImport(anchor);break;
      case 'export':showExport();break;
      case 'download':case 'exportJson':case 'exportPage':case 'exportAll':case 'exportPrivate':exportBookmarks(act,anchor);break;
      case 'undo':undo();break;
      case 'purge':confirmAction('清空访问记录','<p>清空星屿记录的访问时间和次数？书签和星标会保留。</p>','确认清空',()=>{
        edits=[];mutate(()=>{for(const item of db.items){delete item.hits;delete item.seen}},'已清空访问记录',false);
      });break;
      case 'star':if(b)mutate(()=>b.star=!b.star,b.star?'已取消星标':'已加入星标收藏');break;
      case 'bookMenu':bookMenu(anchor,id);break;
      case 'folderMenu':folderMenu(anchor,id);break;
      case 'add':editBook();break;
      case 'addHere':showNavigation(false);editBook(null,id);break;
      case 'edit':if(b)editBook(b);break;
      case 'setAccount':if(b)editBook(b,undefined,true);break;
      case 'account':if(b?.user)copy(b.user,'账号已复制');break;
      case 'copy':if(b)copy(b.url,'网址已复制');break;
      case 'newFolder':editFolder(null);break;
      case 'newChild':editFolder(null,id);break;
      case 'editFolder':editFolder(folder(id));break;
      case 'delFolder':requestFolderRemoval(folderRemovalPlan(new Set([id])));break;
      case 'batchFolders':selectFolders();break;
      case 'earlier':case 'later':shiftFolder(id,act==='earlier'?-1:1);break;
      case 'first':case 'last':shiftBook(id,act);break;
      case 'delete':requestRemoval(b);break;
      case 'sort':menu(anchor,Object.entries(sorts).map(([k,v],i)=>['chooseSort',['hand','sort','sort','clock','star'][i],v,k,false,db.prefs.sort===k]));break;
      case 'chooseSort':
        if(Object.hasOwn(sorts,id)){db.prefs.sort=id;hiddenGroups.clear();persist();render();jumpToResults()}
        break;
      case 'grid':case 'list':db.prefs.view=act;persist();render();break;
      case 'selectMode':setSelecting(!selecting);break;
      case 'cancelSelect':setSelecting(false);break;
      case 'pick':togglePick(id);break;
      case 'pickGroup':toggleGroup(id);break;
      case 'selectAll':toggleVisible();break;
      case 'deletePicked':requestBatchRemoval();break;
      case 'fold':
        if(db.prefs.closed.includes(id))db.prefs.closed=db.prefs.closed.filter(k=>k!==id);else db.prefs.closed.push(id);
        persist();nav();break;
      case 'collapse':if(hiddenGroups.has(id))hiddenGroups.delete(id);else hiddenGroups.add(id);render();break;
    }
  }
  document.addEventListener('click',e=>{
    const anchor=e.target.closest('[data-act]'),link=e.target.closest('[data-book] a');
    if(!anchor&&e.target.closest('#searchbar'))q.focus();
    if(anchor){
      e.preventDefault();
      const {act,id}=anchor.dataset;
      command(act,id,anchor);return;
    }
    if(selecting){
      const card=e.target.closest('.card');
      if(card){e.preventDefault();togglePick(card.dataset.book);return}
    }
    if(!e.target.closest('#pop'))closeMenu();
    if(link&&!e.defaultPrevented){
      const same=link.target==='_self'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey;
      if(same)e.preventDefault();
      const saved=saveVisit(link.closest('[data-book]'));
      if(same&&saved)saved.then(()=>{if(!switching)location.assign(link.href)});
    }
  });
  document.addEventListener('auxclick',e=>{
    const el=e.target.closest('[data-book] a');
    if(e.button===1&&el)saveVisit(el.closest('[data-book]'));
  });
  document.addEventListener('contextmenu',e=>{
    const el=e.target.closest('[data-book]'),f=e.target.closest('[data-target]');
    const point={x:e.clientX,y:e.clientY};
    if(el){e.preventDefault();if(selecting)togglePick(el.dataset.book);else bookMenu(el.querySelector('.more,.tileMenu'),el.dataset.book,point)}
    if(f?.dataset.target){e.preventDefault();folderMenu(f.querySelector('.options'),f.dataset.target,point)}
  });
  document.addEventListener('keydown',e=>{
    if(e.isComposing||modal.open)return;
    if(!pop.hidden){
      if(e.key==='Escape'){e.preventDefault();popupAnchor?.focus({preventScroll:true});closeMenu();return}
      if(['ArrowDown','ArrowUp'].includes(e.key)){
        e.preventDefault();
        const options=all('#pop button:not(:disabled)'),i=options.indexOf(document.activeElement);
        options[(i+(e.key==='ArrowDown'?1:-1)+options.length)%options.length]?.focus();return;
      }
      if(e.key==='Tab')closeMenu();
    }
    const key=e.key.toLowerCase(), mod=e.ctrlKey||e.metaKey;
    if(e.key==='Escape'&&selecting){e.preventDefault();setSelecting(false);return}
    if(e.key==='Escape'&&navExpanded){showNavigation(false);return}
    if(!simpleMode&&((key==='k'&&mod)||(key==='/'&&e.target!==q))){
      e.preventDefault();showNavigation(false);closeMenu();q.focus({preventScroll:true});q.select();return;
    }
    if(mod&&key==='z'&&!e.shiftKey&&e.target!==q){e.preventDefault();undo();return}
    if(e.key==='Escape'&&q.value){e.preventDefault();q.value='';render();jumpToResults();return}
    if(!mod&&e.key==='Delete'){
      if(selecting&&picked.size){e.preventDefault();requestBatchRemoval();return}
      if(e.target.closest('.card')){
        e.preventDefault();requestRemoval(book(e.target.closest('.card').dataset.book));return;
      }
    }
    if(e.target!==q)return;
    if(e.key==='Escape'){q.blur();return}
    if(e.key==='Enter'&&flattened.length&&isSearching()){
      e.preventDefault();const b=flattened[Math.max(0,selected)];
      if(b)groups.querySelector('[data-book="'+b.id+'"] a')?.click();return;
    }
    if(['ArrowDown','ArrowUp'].includes(e.key)&&flattened.length){
      e.preventDefault();
      const cards=all('.card');
      if(selected<0)selected=e.key==='ArrowUp'?cards.length-1:0;
      else selected=(selected+(e.key==='ArrowDown'?1:-1)+cards.length)%cards.length;
      cards.forEach((card,i)=>card.classList.toggle('focused',i===selected));
      const rect=cards[selected].getBoundingClientRect();
      if(rect.bottom>innerHeight-22||rect.top<84)cards[selected].scrollIntoView({block:'center'});
    }
  });
  function cleanDrag(){
    dropTarget?.classList.remove('target','insertBefore','insertAfter');
    dropTarget=null;
  }
  function endDrag(){
    cleanDrag();dragging=null;body.classList.remove('drag');
    applyCardSettings();
    $('.card.moving')?.classList.remove('moving');
  }
  document.addEventListener('dragstart',e=>{
    const el=e.target.closest('.card[draggable="true"]');
    if(!el||selecting||e.target.closest('button'))return;
    closeMenu();dragging=book(el.dataset.book);
    resetCardTilt();applyCardSettings();
    e.dataTransfer.effectAllowed='move';
    e.dataTransfer.setData('text/plain',dragging.id);
    el.classList.add('moving');body.classList.add('drag');
  });
  document.addEventListener('dragover',e=>{
    if(!dragging)return;
    const target=e.target.closest('.card,[data-target]');
    cleanDrag();
    if(!target||target.dataset.book===dragging.id)return;
    e.preventDefault();e.dataTransfer.dropEffect='move';dropTarget=target;
    if(target.hasAttribute('data-target'))target.classList.add('target');
    else{
      const box=target.getBoundingClientRect();
      after=db.prefs.view==='list'?e.clientY>box.top+box.height/2:e.clientX>box.left+box.width/2;
      target.classList.add(after?'insertAfter':'insertBefore');
    }
  });
  document.addEventListener('dragend',endDrag);
  document.addEventListener('drop',e=>{
    if(!dragging||!dropTarget)return;
    e.preventDefault();
    const b=dragging,to=book(dropTarget.dataset.book),dest=to?to.f:dropTarget.dataset.target;
    const peers=contents(dest).filter(o=>o!==b),pos=to?peers.indexOf(to)+(after?1:0):peers.length;
    endDrag();
    if(dest===b.f&&contents(dest).indexOf(b)===pos)return;
    mutate(()=>putBook(b,dest,pos),dest===b.f?'顺序已更新':'已移动至「'+path(dest)+'」');
  });
  loadLibrary().then(()=>{
    if(switching)return;
    render();
    body.inert=false;
    if(newTabFailed)toast('无法打开 Chrome 自带的新标签页，已保留星屿。');
  }).catch(()=>{
    // Do not save an empty library over unreadable data.
    body.inert=false;
    if(!inExtension){
      render();toast('无法读取本地缓存，已打开备份中的书签');
      return;
    }
    showDialog('save','无法读取本地书签','<p>已暂停编辑，原有数据未更改。请重新加载页面再试。</p>','loadError','重新加载');
    modal.querySelector('[data-act="close"]').remove();
    modal.addEventListener('cancel',e=>e.preventDefault());
    $('#editor').onsubmit=e=>{e.preventDefault();location.reload()};
  });
});
