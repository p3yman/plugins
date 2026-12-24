// Where mocks live on disk: <home>/<project>/<mock>/{mock.json, assets/, round-1/, round-2/, ...}
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
export const assets = join(here, '../assets');
export const home = process.env.MOCK_HOME || join(homedir(), '.claude/tmp/mocks');
export const { version } = JSON.parse(readFileSync(join(here, '../../../.claude-plugin/plugin.json'), 'utf8'));
export const devices = JSON.parse(readFileSync(join(assets, 'devices.json'), 'utf8'));

export const slug = /^[a-z0-9][a-z0-9-]*$/;
export const readJson = (file, fallback) => {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT' && fallback !== undefined) return fallback;
    throw new Error(`${file}: ${error.message}`);
  }
};
/** Written whole, so a reader never sees half a file. */
export const writeJson = (file, value) => {
  const temporary = `${file}.${process.pid}.tmp`;
  writeFileSync(temporary, JSON.stringify(value, null, 2) + '\n');
  renameSync(temporary, file);
};

/** This folder's project. Every worktree of a repository is the same project; two repositories never share one. */
export function currentProject(cwd = process.cwd()) {
  let root = cwd;
  try {
    const git = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    root = basename(git) === '.git' ? dirname(git) : git;
  } catch {}
  const plain = basename(root).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'project';
  const owner = readJson(join(home, plain, 'project.json'), null);
  const name = owner && owner.root !== root ? `${plain}-${createHash('sha1').update(root).digest('hex').slice(0, 6)}` : plain;
  return { name, root, dir: join(home, name) };
}

export const list = (dir) => (existsSync(dir) ? readdirSync(dir) : []);
export const roundsOf = (dir) => list(dir).map((name) => +/^round-(\d+)$/.exec(name)?.[1]).filter(Boolean).sort((a, b) => a - b);
export const mocksOf = (dir) => list(dir).filter((name) => slug.test(name) && existsSync(join(dir, name, 'mock.json')));

/** Deletes one mock, and only something that is one. */
export function removeMock(dir) {
  if (!dir.startsWith(home + '/') || !existsSync(join(dir, 'mock.json'))) throw new Error(`Not a mock: ${dir}`);
  rmSync(dir, { recursive: true });
}
export const makeDir = (dir) => mkdirSync(dir, { recursive: true });
