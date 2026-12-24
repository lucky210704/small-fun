'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

const HOST = '127.0.0.1';
const PORT = 17865;
const ROOT = __dirname;
const HTML = path.join(ROOT, 'bookmark.html');
const DATA = path.join(ROOT, 'bookmarks.json');
const DATA_BAK = path.join(ROOT, 'bookmarks.json.bak');
const DATA_TAG = '<script id="data" type="application/json">';
const LIB_ID = 'xy-4df920de';

function send(res, code, body, type = 'application/json; charset=utf-8') {
  const data = Buffer.isBuffer(body) ? body : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body));
  res.writeHead(code, {
    'Content-Type': type,
    'Content-Length': data.length,
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(data);
}

function readEmbedded(html) {
  const open = html.indexOf(DATA_TAG);
  const end = html.indexOf('</script>', open);
  if (open < 0 || end < 0) return null;
  try {
    return JSON.parse(html.slice(open + DATA_TAG.length, end));
  } catch {
    return null;
  }
}

function emptyLibrary() {
  return {
    format: 1,
    id: LIB_ID,
    rev: Date.now(),
    items: [],
    folders: [{ id: 'g1', name: 'test', p: '' }],
    icons: [],
    prefs: { theme: 0, view: 'grid', sort: 'hand', closed: [] }
  };
}

function validLibrary(data) {
  return !!(data && data.format === 1 && data.id === LIB_ID && Array.isArray(data.items) && Array.isArray(data.folders) && data.prefs);
}

function ensureDataFile() {
  if (fs.existsSync(DATA)) return;
  let data = emptyLibrary();
  if (fs.existsSync(HTML)) {
    const embedded = readEmbedded(fs.readFileSync(HTML, 'utf8'));
    if (validLibrary(embedded) && (embedded.items.length || embedded.folders.length > 1)) data = embedded;
  }
  fs.writeFileSync(DATA, JSON.stringify(data), 'utf8');
}

function readData() {
  ensureDataFile();
  const data = JSON.parse(fs.readFileSync(DATA, 'utf8'));
  if (!validLibrary(data)) throw new Error('书签数据损坏');
  if (!Array.isArray(data.icons)) data.icons = [];
  if (!Array.isArray(data.prefs.closed)) data.prefs.closed = [];
  return data;
}

function writeData(data) {
  const current = readData();
  if (!validLibrary(data) || data.id !== current.id) throw new Error('提交的书签库不匹配');
  const next = {
    format: 1,
    id: current.id,
    rev: Number(data.rev) || Date.now(),
    items: data.items,
    folders: data.folders,
    icons: Array.isArray(data.icons) ? data.icons : current.icons,
    prefs: data.prefs
  };
  const tmp = DATA + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(next), 'utf8');
  if (fs.existsSync(DATA)) fs.copyFileSync(DATA, DATA_BAK);
  fs.copyFileSync(tmp, DATA);
  fs.unlinkSync(tmp);
  const saved = readData();
  if (saved.rev !== next.rev || saved.items.length !== next.items.length) throw new Error('写回校验失败');
  return saved;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', chunk => {
      size += chunk.length;
      if (size > 20 * 1024 * 1024) {
        reject(new Error('提交内容过大'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function mime(name) {
  if (name.endsWith('.html')) return 'text/html; charset=utf-8';
  if (name.endsWith('.json')) return 'application/json; charset=utf-8';
  if (name.endsWith('.js')) return 'text/javascript; charset=utf-8';
  if (name.endsWith('.css')) return 'text/css; charset=utf-8';
  if (name.endsWith('.png')) return 'image/png';
  if (name.endsWith('.txt')) return 'text/plain; charset=utf-8';
  return 'application/octet-stream';
}

function serveStatic(req, res) {
  const raw = decodeURIComponent((req.url || '/').split('?')[0]);
  const name = raw === '/' ? 'bookmark.html' : raw.replace(/^\/+/, '');
  if (name.includes('..') || path.isAbsolute(name)) return send(res, 400, { ok: false, error: '非法路径' });
  const file = path.join(ROOT, name);
  if (!file.startsWith(ROOT)) return send(res, 400, { ok: false, error: '非法路径' });
  fs.readFile(file, (err, data) => {
    if (err) return send(res, 404, { ok: false, error: '未找到文件' });
    send(res, 200, data, mime(name));
  });
}

ensureDataFile();

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === 'OPTIONS') return send(res, 204, '');
    const url = (req.url || '/').split('?')[0];
    if (req.method === 'GET' && url === '/api/status') {
      const data = readData();
      return send(res, 200, { ok: true, id: data.id, file: 'bookmarks.json', items: data.items.length, folders: data.folders.length });
    }
    if (req.method === 'GET' && url === '/api/data') {
      return send(res, 200, readData());
    }
    if (req.method === 'GET' && url === '/api/export') {
      const data = readData();
      const body = JSON.stringify(data, null, 2);
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': 'attachment; filename="bookmarks.json"',
        'Cache-Control': 'no-store',
        'Access-Control-Allow-Origin': '*'
      });
      return res.end(body);
    }
    if (req.method === 'POST' && url === '/api/save') {
      const payload = JSON.parse(await readBody(req) || '{}');
      const saved = writeData(payload.data || payload);
      return send(res, 200, { ok: true, rev: saved.rev, items: saved.items.length });
    }
    if (req.method === 'GET') return serveStatic(req, res);
    send(res, 405, { ok: false, error: '不支持的请求' });
  } catch (err) {
    send(res, 400, { ok: false, error: err.message || '写回失败' });
  }
});

server.listen(PORT, HOST, () => {
  const url = `http://${HOST}:${PORT}/bookmark.html`;
  console.log('星屿书签助手已启动：' + url);
  console.log('书签数据文件：' + DATA);
  console.log('请继续用浏览器打开这个地址。关闭本窗口会停止写回。');
  if (process.argv.includes('--open')) {
    exec(`start "" "${url}"`);
  }
});
