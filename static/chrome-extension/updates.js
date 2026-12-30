'use strict';

// An unpacked extension can download its next ZIP, but Chrome still requires
// the user to replace the files and reload it. Never fetch executable code.
(() => {
  const repo = 'lucky210704/small-fun';
  const endpoint = 'https://api.github.com/repos/' + repo;
  const folder = 'static/chrome-extension';
  const validCommit = value => typeof value === 'string' && /^[0-9a-f]{40}$/.test(value);
  const installed = chrome.runtime.getManifest().version;
  const alarm = 'astra-release';
  const day = 24 * 60;
  const local = chrome.storage.local;
  const exclusive = work => navigator.locks.request('astra-updates', work);

  function versionOf(tag) {
    if (typeof tag !== 'string' || !/^v?\d{1,5}(\.\d{1,5}){0,3}$/i.test(tag)) return '';
    const parts = tag.replace(/^v/i, '').split('.');
    if (parts.some(n => Number(n) > 65535 || String(Number(n)) !== n)) return '';
    return parts.join('.');
  }

  function newer(version) {
    const a = version.split('.').map(Number), b = installed.split('.').map(Number);
    for (let i = 0; i < 4; i++) {
      const diff = (a[i] || 0) - (b[i] || 0);
      if (diff) return diff > 0;
    }
    return false;
  }

  async function readJSON(path, signal, raw = false) {
    const res = await fetch(endpoint + path, {
      credentials: 'omit', redirect: 'error', cache: 'no-store',
      headers: { Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json' }, signal
    });
    if (!res.ok) throw res;
    return res.json();
  }

  // Before the first release, pin the manifest and ZIP to the same revision.
  async function fromBranch(signal) {
    const commits = await readJSON('/commits?path=' + folder + '&per_page=1', signal);
    const commit = commits[0]?.sha;
    if (!validCommit(commit)) return { error: '未找到可用的插件版本。' };
    const manifest = await readJSON('/contents/' + folder + '/manifest.json?ref=' + commit, signal, true);
    const version = versionOf(manifest.version);
    if (manifest.manifest_version !== 3 || manifest.name !== chrome.runtime.getManifest().name ||
        !version || version !== manifest.version) {
      return { error: '插件版本信息无效，请稍后再试。' };
    }
    return { commit, version, available: newer(version) };
  }

  async function latest() {
    const signal = AbortSignal.timeout(12000);
    // An empty list is a successful response. A missing or inaccessible
    // repository must still be reported as an unsuccessful check.
    const releases = await readJSON('/releases', signal);
    if (!Array.isArray(releases)) return { error: '无法识别版本信息。' };
    if (!releases.length) return fromBranch(signal);
    const release = releases.find(item => !item.draft && !item.prerelease && versionOf(item.tag_name));
    const tag = release?.tag_name;
    const version = versionOf(tag);
    if (!version) return { error: '未找到有效的正式版本号。' };
    const names = ['chrome-extension.zip', 'chrome-extension-' + tag + '.zip'];
    const asset = names.find(name => release.assets?.some(item => item.name === name && item.state === 'uploaded'));
    const notes = typeof release.body === 'string' ? release.body.trim().slice(0, 2000) : '';
    return { tag, version, notes, asset: asset || '', available: newer(version) };
  }

  async function badge(available) {
    if (available) await chrome.action.setBadgeBackgroundColor({ color: '#4356bf' });
    await chrome.action.setBadgeText({ text: available ? '↑' : '' });
  }

  async function download(state) {
    const { tag, asset, version, commit } = state;
    if (state.download?.status === 'in_progress' || !version || versionOf(version) !== version || !newer(version)) return;
    // Only build URLs under our own repository. Ignore arbitrary URLs in
    // release notes, assets and stored settings.
    let path, packaged = false;
    if (validCommit(commit)) {
      path = '/archive/' + commit + '.zip';
    } else {
      if (versionOf(tag) !== version) return;
      packaged = asset === 'chrome-extension.zip' || asset === 'chrome-extension-' + tag + '.zip';
      path = packaged ? '/releases/download/' + tag + '/' + asset : '/archive/refs/tags/' + tag + '.zip';
    }
    try {
      const id = await chrome.downloads.download({
        url: 'https://github.com/' + repo + path,
        filename: '星屿书签-v' + version + '.zip', conflictAction: 'uniquify', saveAs: false
      });
      state.download = { id, status: 'in_progress', packaged };
    } catch {
      state.download = { status: 'failed' };
    }
    await local.set({ updateState: state });
  }

  // Chrome resolves download() as soon as a job starts. Only the matching job
  // can mark this version complete, even if the worker was suspended meanwhile.
  function downloadChanged(id, status) {
    return exclusive(async () => {
      const { updateState } = await local.get('updateState');
      if (updateState?.download?.id !== id) return;
      updateState.download.status = status;
      await local.set({ updateState });
    });
  }
  chrome.downloads.onChanged.addListener(({ id, state, exists }) => {
    if (exists?.current === false) return downloadChanged(id, 'removed');
    if (state?.current) return downloadChanged(id, state.current);
  });
  chrome.downloads.onErased.addListener(id => downloadChanged(id, 'removed'));

  async function schedule(checkedAt) {
    // Count from the completed check so a slow request cannot cause the next
    // day's alarm to fire a few seconds early and skip an entire day.
    await chrome.alarms.create(alarm, { when: checkedAt + day * 60000, periodInMinutes: day });
  }

  // An alarm, startup and a manual click may arrive together. Serialize them
  // separately from bookmark writes so an offline check never stalls editing.
  function update(action = 'auto') {
    return exclusive(async () => {
      const { updateState: cached, autoCheckUpdates } = await local.get(['updateState', 'autoCheckUpdates']);
      const current = cached?.installed === installed;
      if (action === 'download') {
        if (current && cached.available) await download(cached);
        return;
      }
      if (action === 'auto') {
        if (autoCheckUpdates === false) {
          await chrome.alarms.clear(alarm);
          return;
        }
        // Recheck older clients' provider-specific failures after the upgrade.
        if (current && !/github/i.test(cached.error) && cached.checkedAt > Date.now() - day * 60000) {
          await schedule(cached.checkedAt);
          await badge(cached.available);
          return;
        }
      }
      let release;
      try { release = await latest(); }
      catch (err) {
        if (err.status === 404) release = { error: '暂时找不到更新资源，请稍后再试。' };
        else if ([403, 429].includes(err.status)) release = { error: '更新服务暂时限制了请求，请稍后再试。', retry: true };
        else release = { error: '暂时无法连接更新服务，请检查网络后重试。', retry: true };
      }
      const prefs = await local.get(['autoCheckUpdates', 'autoDownloadUpdates']);
      if (action === 'auto' && prefs.autoCheckUpdates === false) return;
      const state = { ...release, checkedAt: Date.now(), installed };
      if (cached?.version === state.version && cached?.download) {
        // A ZIP may be published after the same version was downloaded as source.
        // Infer the original layout for jobs saved before it was tracked.
        state.download = { packaged: !!cached.asset, ...cached.download };
      }
      // Keep the last known release on transient failures, but never start
      // an automatic download on the basis of stale results.
      if (release.retry && current && cached.available) {
        Object.assign(state, { ...cached, error: release.error, checkedAt: state.checkedAt });
      }
      if (prefs.autoCheckUpdates !== false) await schedule(state.checkedAt);
      await local.set({ updateState: state });
      await badge(state.available);
      if (release.available && !state.download && prefs.autoCheckUpdates !== false && prefs.autoDownloadUpdates !== false) {
        await download(state);
      }
    });
  }

  async function startup() {
    const { updateState } = await local.get('updateState');
    const job = updateState?.download;
    if (job?.status === 'in_progress' && Number.isInteger(job.id)) {
      const [item] = await chrome.downloads.search({ id: job.id });
      await downloadChanged(job.id, item?.state || 'removed');
    }
    await update();
  }

  chrome.runtime.onInstalled.addListener(startup);
  chrome.runtime.onStartup.addListener(startup);
  chrome.alarms.onAlarm.addListener(({ name }) => { if (name === alarm) return update(); });
  chrome.storage.local.onChanged.addListener(changes => {
    if (changes.autoCheckUpdates) return update();
  });
  chrome.runtime.onMessage.addListener((msg, sender, respond) => {
    if (sender.id !== chrome.runtime.id || !['check', 'download'].includes(msg?.astraUpdate)) return;
    update(msg.astraUpdate).then(() => respond(true), () => respond(false));
    return true;
  });
})();
