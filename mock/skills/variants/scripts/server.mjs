// Serves every project's mocks on one local port, and passes replies typed on a page to the session waiting for them.
// mock.mjs starts it when it is needed. It stops by itself after 8 hours without a visitor.
import { existsSync, readFileSync, realpathSync, statSync, watch } from 'node:fs';
import { createServer, get } from 'node:http';
import { extname, join, sep } from 'node:path';
import { assets, devices, home, list, makeDir, mocksOf, readJson, roundsOf, slug, version, writeJson } from './store.mjs';

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff': 'font/woff', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.mp4': 'video/mp4' };
const idle = 8 * 3600e3;
let port;
let lastVisit = Date.now();
/** Per mock ("project/mock"): the pages open on it, and the sessions waiting for a reply. */
const pages = new Map();
const waiting = new Map();
const add = (map, key, value) => map.set(key, (map.get(key) ?? new Set()).add(value));
const drop = (map, key, value) => {
  map.get(key)?.delete(value);
  if (!map.get(key)?.size) map.delete(key);
};
const tell = (key, event, data) => pages.get(key)?.forEach((page) => page.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));

const send = (res, status, body, type = 'application/json') => {
  res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
  res.end(type === 'application/json' ? JSON.stringify(body) : body);
};
const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function index() {
  const groups = list(home).filter((name) => slug.test(name)).map((project) => {
    const links = mocksOf(join(home, project)).map((name) => ({ name, ...readJson(join(home, project, name, 'mock.json')) })).filter((mock) => mock.shown && !mock.done);
    return links.length ? `<h2>${project}</h2>${links.map((mock) => `<a href="/${project}/${mock.name}/">${escape(mock.title)}</a>`).join('')}` : '';
  }).join('');
  return `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Mocks</title><style>:root{color-scheme:light dark}body{font:16px/1.4 system-ui;max-width:520px;margin:48px auto;padding:0 20px}h2{font-size:14px;opacity:.6;margin:28px 0 6px}a{display:block;padding:12px 0;color:inherit;font-weight:600;text-decoration:none;border-bottom:1px solid #8883}</style>${groups || '<p>No mocks yet.</p>'}</html>`;
}

function data(key, dir) {
  const { title, shown } = readJson(join(dir, 'mock.json'));
  const rounds = Object.fromEntries(roundsOf(dir).map((n) => [n, readJson(join(dir, `round-${n}`, 'round.json'), { versions: [] })]));
  return { title, shown, rounds, devices, listening: waiting.has(key) };
}

/** Hands unread replies to a waiting session. */
function deliver(key, dir) {
  const file = join(dir, 'replies.json');
  const replies = readJson(file, []);
  const unread = replies.filter((reply) => !reply.read);
  const [session] = waiting.get(key) ?? [];
  if (!unread.length || !session) return false;
  drop(waiting, key, session);
  send(session, 200, unread);
  writeJson(file, replies.map((reply) => ({ ...reply, read: true })));
  return true;
}

async function reply(req, res, key, dir) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 20_000) return send(res, 413, { error: 'Too long' });
  }
  const { text, versions, round, view } = JSON.parse(body);
  const entry = { at: new Date().toISOString(), round: Number(round), versions: [versions].flat().map(Number).filter(Boolean), text: String(text ?? '').trim(), view: String(view ?? '') };
  if (!entry.text && !entry.versions.length) return send(res, 400, { error: 'Empty' });
  const file = join(dir, 'replies.json');
  writeJson(file, [...readJson(file, []), entry]);
  const delivered = deliver(key, dir);
  send(res, 200, { delivered });
  tell(key, 'listening', waiting.has(key));
}

function events(req, res, key, dir) {
  res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
  res.write(`event: listening\ndata: ${waiting.has(key)}\n\n`);
  add(pages, key, res);
  const changed = new Set();
  let timer;
  const watcher = watch(dir, { recursive: true }, (_, name) => {
    if (name && /^(shots|replies\.json)|\.tmp$/.test(name)) return;
    changed.add(name ?? '');
    clearTimeout(timer);
    timer = setTimeout(() => {
      res.write(`event: change\ndata: ${JSON.stringify([...changed])}\n\n`);
      changed.clear();
    }, 150);
  });
  watcher.on('error', () => res.end());
  res.on('close', () => {
    clearTimeout(timer);
    watcher.close();
    drop(pages, key, res);
  });
}

function file(res, root, path) {
  const wanted = join(root, path);
  if (!existsSync(wanted)) return send(res, 404, 'Not found', 'text/plain');
  const real = realpathSync(wanted);
  if (!real.startsWith(realpathSync(root) + sep) || !statSync(real).isFile()) return send(res, 404, 'Not found', 'text/plain');
  const type = types[extname(real).toLowerCase()] ?? 'application/octet-stream';
  if (extname(real) !== '.html') return send(res, 200, readFileSync(real), type === 'application/json' ? 'application/json; charset=utf-8' : type);
  // Every mock gets `view` before its own code runs.
  const html = readFileSync(real, 'utf8');
  const script = '<script src="/_/frame.js"></script>';
  send(res, 200, /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (head) => head + script) : script + html, type);
}

async function handle(req, res) {
  // Only pages from this server, on this computer: other sites can neither read mocks nor send or take replies.
  if (![`127.0.0.1:${port}`, `localhost:${port}`].includes(req.headers.host)) return send(res, 403, { error: 'Wrong host' });
  const path = decodeURIComponent(new URL(req.url, 'http://mock').pathname);
  if (path === '/_/health') return send(res, 200, { app: 'mock', version, home });
  lastVisit = Date.now();
  const trusted = req.headers['x-mock'] === '1';
  if (path === '/_/stop' && req.method === 'POST' && trusted) {
    send(res, 200, {});
    return setTimeout(() => process.exit(), 50);
  }
  if (path === '/') return send(res, 200, index(), types['.html']);
  if (path === '/_/frame.js') return file(res, assets, 'frame.js');

  const [, project, name, ...rest] = path.split('/');
  const dir = join(home, project, name ?? '');
  if (!slug.test(project) || !slug.test(name ?? '') || !existsSync(join(dir, 'mock.json'))) return send(res, 404, 'No such mock. It may have been cleaned up.', 'text/plain');
  const key = `${project}/${name}`;
  const inside = rest.join('/');
  if (!rest.length) {
    res.writeHead(302, { location: `/${key}/` });
    return res.end();
  }
  if (inside === '') return send(res, 200, readFileSync(join(assets, 'shell.html')), types['.html']);
  if (inside === 'data') return send(res, 200, data(key, dir));
  if (inside === 'events') return events(req, res, key, dir);
  if (inside === 'reply' && req.method === 'POST' && trusted) return reply(req, res, key, dir);
  if (inside === 'wait' && trusted) {
    add(waiting, key, res);
    res.on('close', () => {
      drop(waiting, key, res);
      tell(key, 'listening', waiting.has(key));
    });
    if (!deliver(key, dir)) tell(key, 'listening', true);
    return;
  }
  if (/^(round-\d+|assets)\//.test(inside)) return file(res, dir, inside);
  send(res, 404, 'Not found', 'text/plain');
}

const server = createServer((req, res) => {
  handle(req, res).catch((error) => (res.headersSent ? res.end() : send(res, 500, { error: error.message })));
});
const ours = (at) => new Promise((resolve) => {
  get({ host: '127.0.0.1', port: at, path: '/_/health', timeout: 1000 }, (res) => {
    let body = '';
    res.on('data', (chunk) => (body += chunk)).on('end', () => {
      try {
        resolve(JSON.parse(body).home === home);
      } catch {
        resolve(false);
      }
    });
  }).on('error', () => resolve(false)).on('timeout', function () { this.destroy(); });
});

makeDir(home);
const settings = join(home, 'server.json');
// The same port every time, so that old links keep working.
port = readJson(settings, {}).port ?? 4747;
server.on('error', async (error) => {
  if (error.code !== 'EADDRINUSE') throw error;
  if (await ours(port)) process.exit();
  server.listen(++port, '127.0.0.1');
});
server.on('listening', () => writeJson(settings, { port, pid: process.pid }));
server.listen(port, '127.0.0.1');
setInterval(() => {
  if (!pages.size && !waiting.size && Date.now() - lastVisit > idle) process.exit();
}, 600e3);
