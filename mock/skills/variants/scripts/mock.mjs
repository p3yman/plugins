#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { homeApps } from './apps.mjs';
import { assets, currentProject, devices, home, makeDir, mocksOf, readJson, removeMock, roundsOf, slug, version, writeJson } from './store.mjs';

const usage = `Mocks of this project (${process.cwd()}). Other projects are never touched.

  new <name> "<title>"      start a mock; prints the folder of round 1
                            --set: of store screenshots, a whole set per version
                            --icons: of app icons, up to 8 in a grid
  round <name>              start the next round as a copy of the last one
  shots <name> <label:query>...   screenshot the newest round; prints the sheet
  show <name>               put the newest round on the mock's page; prints the link
  wait <name>               end when the user replies on the page, printing the reply
  list                      this project's mocks
  done <name>               settled: take it off the list, delete it after 14 days
  rm <name>                 delete it now`;
const keep = 14 * 86400e3;
const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const call = (port, method, path, timeout) => new Promise((resolve, reject) => {
  const req = request({ host: '127.0.0.1', port, method, path, headers: { 'x-mock': '1' }, timeout }, (res) => {
    let body = '';
    res.on('data', (chunk) => (body += chunk)).on('error', reject).on('end', () => resolve({ status: res.statusCode, body }));
  });
  req.on('error', reject).on('timeout', () => req.destroy(new Error('timeout'))).end();
});
const older = (a, b) => a.localeCompare(b, 'en', { numeric: true }) < 0;

/** The port of the shared server, started if it isn't running and replaced if this plugin is newer. */
async function serverPort() {
  const find = async () => {
    const { port } = readJson(join(home, 'server.json'), {});
    if (!port) return null;
    try {
      const health = JSON.parse((await call(port, 'GET', '/_/health', 1500)).body);
      return health.app === 'mock' && health.home === home ? { port, version: health.version } : null;
    } catch {
      return null;
    }
  };
  const running = await find();
  if (running && !older(running.version, version)) return running.port;
  if (running) {
    await call(running.port, 'POST', '/_/stop', 1500).catch(() => {});
    await sleep(200);
  }
  spawn(process.execPath, [join(dirname(fileURLToPath(import.meta.url)), 'server.mjs')], { detached: true, stdio: 'ignore' }).unref();
  for (let i = 0; i < 50; i++) {
    await sleep(100);
    const started = await find();
    if (started) return started.port;
  }
  fail('The mock server did not start.');
}

const [command, name, ...rest] = process.argv.slice(2);
const project = currentProject();
const dir = join(project.dir, name ?? '');
const link = async () => `http://127.0.0.1:${await serverPort()}/${project.name}/${name}/`;
const last = () => roundsOf(dir).at(-1);
if (['round', 'shots', 'show', 'wait', 'done', 'rm'].includes(command) && !(slug.test(name ?? '') && existsSync(join(dir, 'mock.json')))) fail(`No mock "${name ?? ''}" in ${project.name}. Has: ${mocksOf(project.dir).join(', ') || 'none'}`);

// This project's settled mocks go after a while.
for (const old of mocksOf(project.dir)) {
  const { done } = readJson(join(project.dir, old, 'mock.json'));
  if (done && Date.now() - Date.parse(done) > keep) removeMock(join(project.dir, old));
}

const commands = {
  async new() {
    const kind = rest.includes('--set') ? 'template-set' : rest.includes('--icons') ? 'template-icons' : 'template';
    const title = rest.filter((word) => !['--set', '--icons'].includes(word)).join(' ').trim();
    if (!slug.test(name ?? '') || !title) fail('new <name> "<title>", the name in lowercase letters, digits and dashes');
    if (existsSync(dir)) fail(`"${name}" exists already. Add a round to it with: round ${name}`);
    makeDir(join(dir, 'assets'));
    writeJson(join(project.dir, 'project.json'), { root: project.root });
    cpSync(join(assets, kind), join(dir, 'round-1'), { recursive: true });
    writeJson(join(dir, 'mock.json'), { title, created: new Date().toISOString(), shown: 0 });
    if (kind === 'template-icons') {
      cpSync(join(assets, 'wallpapers'), join(dir, 'assets/wallpapers'), { recursive: true });
      const missing = await homeApps(join(dir, 'assets/apps'));
      if (missing) console.error(`${missing} app icons for the home screen could not be fetched. It shows the ones it has.`);
    }
    console.log(join(dir, 'round-1'));
  },
  round() {
    const next = join(dir, `round-${last() + 1}`);
    cpSync(join(dir, `round-${last()}`), next, { recursive: true });
    console.log(next);
  },
  async show() {
    const mock = readJson(join(dir, 'mock.json'));
    delete mock.done;
    writeJson(join(dir, 'mock.json'), { ...mock, shown: last() });
    console.log(`Round ${last()} is live: ${await link()}`);
  },
  async wait() {
    for (;;) {
      const port = await serverPort();
      const answer = await call(port, 'GET', `/${project.name}/${name}/wait`).catch(() => null);
      if (answer?.status === 404) fail(`"${name}" was removed.`);
      if (answer?.status === 200) {
        const { title } = readJson(join(dir, 'mock.json'));
        for (const { round, versions, text, view } of JSON.parse(answer.body)) {
          console.log(`Reply on the page of "${title}" (${name}), round ${round}, looking at ${view}`);
          if (versions.length) console.log(`Marked: ${versions.join(', ')}`);
          if (text) console.log(text);
        }
        return;
      }
      // The server was restarted or replaced.
      await sleep(1000);
    }
  },
  list() {
    for (const each of mocksOf(project.dir)) {
      const { title, shown, done } = readJson(join(project.dir, each, 'mock.json'));
      console.log(`${each}  "${title}"  ${done ? `settled ${done.slice(0, 10)}` : `round ${shown || 'none'} shown`}  ${join(project.dir, each)}`);
    }
  },
  done() {
    writeJson(join(dir, 'mock.json'), { ...readJson(join(dir, 'mock.json')), done: new Date().toISOString() });
    console.log(`"${name}" is settled. It will be deleted after 14 days; "show ${name}" brings it back.`);
  },
  rm() {
    removeMock(dir);
    console.log(`Deleted ${dir}`);
  },
  shots: () => shoot(rest),
};

async function shoot(shots) {
  if (!shots.length) fail('shots <name> <label:query>..., e.g. "dark:dark=1" "mid:state=Saved&at=600"');
  const chrome = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((path) => path && existsSync(path));
  if (!chrome) fail('No Chrome found. Set CHROME to its path.');
  const url = await link();
  const round = readJson(join(dir, `round-${last()}`, 'round.json'));
  const allowed = { ...round.options, device: round.devices ?? Object.keys(devices).slice(0, 4), dark: ['0', '1'], size: ['row', 'page', 'search'] };
  const plans = shots.map((shot) => {
    const [, label, text] = /^([\w-]+):(.*)$/.exec(shot) ?? fail(`Bad shot, want label:query: ${shot}`);
    const query = new URLSearchParams(text);
    for (const [key, value] of query) if (!['at', 'seed'].includes(key) && !allowed[key]?.includes(value)) fail(`${shot}: ${key} can be ${allowed[key]?.join(', ') ?? 'nothing; the options are ' + Object.keys(allowed).join(', ')}`);
    const device = devices[query.get('device') ?? allowed.device[0]];
    const count = round.versions.length;
    const stacked = (device.set && query.get('size') !== 'search') || device.w > 600;
    // A set is as wide as its screenshots side by side, 24 apart, unless it is shot at a store's size.
    const frames = Number(query.get('count') ?? round.frames ?? round.options?.count?.[0]) || 1;
    const size = query.get('size');
    const small = device.set && size && size !== 'row' ? device[size] / device.w : 1;
    const wide = (device.set ? (size === 'search' ? Math.min(3, frames) : frames) * (device.w + 24) : device.w) * small;
    // Icons stand four to a row.
    const across = device.tile ? Math.min(4, count) : count;
    const rows = device.tile ? Math.ceil(count / 4) : 1;
    query.set('round', last());
    query.set('shot', '1');
    return { label, query, width: Math.max(1000, Math.ceil(60 + (stacked ? wide : across * (wide + 50)))), height: Math.ceil(90 + (stacked ? count : rows) * (device.h * small + 80)) };
  });

  const temporary = mkdtempSync(join(tmpdir(), 'mock-shots-'));
  const take = (label, width, height, address) => new Promise((resolve) => {
    // A profile each lets them run side by side.
    const args = ['--headless=new', `--user-data-dir=${join(temporary, 'profile-' + label)}`, '--no-first-run', '--hide-scrollbars', `--window-size=${width},${height}`, '--virtual-time-budget=4000', `--screenshot=${join(temporary, label + '.png')}`, address];
    spawn(chrome, args, { stdio: 'ignore', timeout: 40_000 }).on('close', resolve).on('error', resolve);
  });
  try {
    await Promise.all(plans.map(({ label, query, width, height }) => take(label, width, height, `${url}?${query}`)));
    for (const { label } of plans) if (!existsSync(join(temporary, label + '.png'))) throw new Error(`No screenshot for ${label}`);
    // A whole set is wide: one to a row, or it is too small to judge.
    const columns = plans.some((plan) => plan.width > 2200) ? 1 : Math.min(2, plans.length);
    const cell = 1900 / columns;
    const tall = (plan) => ((cell - 8) * plan.height) / plan.width + 32;
    let height = 0;
    for (let i = 0; i < plans.length; i += columns) height += Math.max(...plans.slice(i, i + columns).map(tall));
    writeFileSync(join(temporary, 'sheet.html'), `<!DOCTYPE html><meta charset="utf-8"><style>body{margin:0;background:#888;display:grid;grid-template-columns:repeat(${columns},${cell}px);align-items:start}figure{margin:0;padding:4px}figcaption{font:600 15px/22px system-ui;color:#fff}img{display:block;width:100%}</style>${plans.map(({ label }) => `<figure><figcaption>${label}</figcaption><img src="${label}.png"></figure>`).join('')}`);
    await take('sheet', 1900, Math.ceil(height), `file://${temporary}/sheet.html`);
    const out = join(dir, 'shots');
    makeDir(out);
    for (const label of [...plans.map((plan) => plan.label), 'sheet']) cpSync(join(temporary, label + '.png'), join(out, label + '.png'));
    console.log(join(out, 'sheet.png'));
  } finally {
    rmSync(temporary, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

if (!Object.hasOwn(commands, command ?? '')) fail(usage);
await Promise.resolve(commands[command]()).catch((error) => fail(error.message));
