#!/usr/bin/env node
// Draws a round of app icons with Codex, from the brief in the round's folder.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { closeSync, existsSync, openSync, readFileSync, rmSync, writeSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { currentProject, makeDir, readJson, roundsOf, slug, writeJson } from '../../variants/scripts/store.mjs';

const usage = `Draws the newest round of an icon mock with Codex.

  draw <name>            the ideas in brief.md  → icons/1.png, 2.png, …   (Sol, low effort)
                         four ideas share one image, which is then cut up; never redrawn
  draw <name> --final    the artwork in final.md → art/<heading>.png      (Sol, high effort)

  --only 2,5             redraw only these ideas; one idea alone gets a whole image
  --effort <level>       low, medium or high; xhigh only with --final
  --model <id>           another Codex model
  --dry-run              print what would be sent, draw nothing`;
const fail = (message) => {
  console.error(message);
  process.exit(1);
};
// Usage goes into the number of images, hardly into the model or its effort. So ideas share an image: a quarter
// of one is still over 600 px, and a phone shows an icon at 180.
const together = 4;
const places = ['Top left', 'Top right', 'Bottom left', 'Bottom right'];
const atOnce = 4;

const args = process.argv.slice(2);
const options = {};
const words = [];
while (args.length) {
  const word = args.shift();
  if (['--final', '--dry-run'].includes(word)) options[word.slice(2)] = true;
  else if (['--only', '--effort', '--model'].includes(word)) options[word.slice(2)] = args.shift() ?? fail(`${word} needs a value\n\n${usage}`);
  else if (word.startsWith('-')) fail(`Unknown option ${word}\n\n${usage}`);
  else words.push(word);
}
const [name] = words;
if (words.length !== 1) fail(usage);
const dir = join(currentProject().dir, name);
if (!slug.test(name) || !existsSync(join(dir, 'mock.json'))) fail(`No mock "${name}" in this project. Start one with: mock.mjs new ${name} "<title>" --icons`);
const { final } = options;
const model = options.model ?? 'gpt-6.2-sol';
const effort = options.effort ?? (final ? 'high' : 'low');
if (!['low', 'medium', 'high', ...(final ? ['xhigh'] : [])].includes(effort)) fail(`Effort "${effort}" is not for ${final ? 'final artwork' : 'ideas'}.\n\n${usage}`);

const number = roundsOf(dir).at(-1);
const round = join(dir, `round-${number}`);
const briefFile = join(round, final ? 'final.md' : 'brief.md');
if (!existsSync(briefFile)) fail(`Write ${briefFile} first.`);

const brief = readFileSync(briefFile, 'utf8');
if (/\bTODO\b/.test(brief)) fail(`${briefFile} still has a TODO.`);

/** A brief is shared text, then one "## Name" section per image. ![what it is](path) attaches a picture to its part. */
const [shared, ...parts] = brief.split(/^## +/m);
const sections = parts.map((part, i) => {
  const [title, ...text] = part.split('\n');
  const heading = title.trim();
  return { id: i + 1, title: heading, text: text.join('\n').trim(), file: final ? `${heading.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png` : `${i + 1}.png` };
});
if (!sections.length) fail(`${briefFile} has no "## Name" sections.`);
if (new Set(sections.map((section) => section.file)).size < sections.length) fail(`${briefFile} has two sections with the same name.`);
if (final && options.only) fail('--only is for ideas. Final artwork is drawn in one go, because each image builds on the first.');
const wanted = options.only?.split(',').map(Number);
if (wanted?.some((id) => !sections[id - 1])) fail(`--only ${options.only}: the brief has ideas 1 to ${sections.length}.`);
const chosen = sections.filter((section) => !wanted || wanted.includes(section.id));

/** Turns ![role](path) into "Image N (role)" and collects the files, in the order Codex gets them. */
function attach(text, files) {
  return text.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, role, path) => {
    const file = resolve(dirname(briefFile), path);
    if (!existsSync(file)) fail(`The brief attaches ${path}, which doesn't exist: ${file}`);
    if (!files.includes(file)) files.push(file);
    return `Image ${files.indexOf(file) + 1}: ${role}.`;
  });
}
const out = join(round, final ? 'art' : 'icons');
const sheets = join(round, 'sheets');
const batches = final ? [chosen] : Array.from({ length: Math.ceil(chosen.length / together) }, (_, i) => chosen.slice(i * together, (i + 1) * together));
const runs = batches.map((batch, i) => {
  const files = [];
  const label = `round-${number}${final ? '-final' : ''}-${String.fromCharCode(97 + i)}`;
  const rules = 'No text, letters, numbers or watermark except what is asked for.';
  const fills = 'No rounded-corner mask, no border or thin line near the edges, no icon mockup, no outer backdrop. Phones cut the corners off, so nothing important sits there. It must read at 60 pixels: strong contrast between the main shape and what is behind it.';
  const intro = attach(shared.trim(), files);
  let prompt;
  if (final) {
    prompt = `Use your built-in image_gen tool, one call per image, to make ${batch.length === 1 ? 'ONE image' : `${batch.length} separate images`}. Do not write code, SVG or scripts to draw anything.

${intro}

${batch.map((section) => `### ${section.title}, save as ${section.file}\n${attach(section.text, files)}`).join('\n\n')}

Every image: square 1:1, with square corners. ${rules}

Look at each image when it is made. If a letter is wrong, two parts touch, or an image differs from master where it should match, redo that image once at most. Then copy the results from the generated_images folder into the current directory under exactly the names given, and stop. In your last message, name any fault that is left.`;
  } else {
    const alone = batch.length === 1;
    const empty = alone ? [] : places.slice(batch.length);
    prompt = `Use your built-in image_gen tool exactly ONCE, to make ONE square image. Never redo it, whatever the result. Do not write code, SVG or scripts to draw anything.

${alone ? 'The image is one app icon. The artwork fills the square to all four edges.' : `The image is a sheet of ${batch.length} different app icons in an exact 2 x 2 grid. Each icon is a full square that fills its quarter to all four edges, with its own background. The quarters meet directly at the exact middle of the image: no gaps, no frames, no captions, no numbers, and nothing crosses from one quarter into another.${empty.length ? ` Leave ${empty.join(' and ').toLowerCase()} plain grey.` : ''} Where the text below speaks of "the icon" or "the square", it means one quarter.`}

${intro}

${batch.map((section, at) => `### ${alone ? '' : `${places[at]}: `}${section.title}\n${attach(section.text, files)}`).join('\n\n')}

Every icon: square corners. ${fills} ${rules}

When the image is made, copy it from the generated_images folder into the current directory as ${label}.png, and stop. In your last message, name any icon with a wrong letter.`;
  }
  return { label, batch, files, prompt };
});

if (options['dry-run']) {
  for (const { label, batch, files, prompt } of runs) console.log(`=== ${label}: ${batch.map((section) => section.file).join(', ')}${final ? '' : ' from one image'} (${model}, ${effort})\n${files.map((file, i) => `Image ${i + 1} = ${file}`).join('\n')}\n\n${prompt}\n`);
  process.exit();
}

if (!final && spawnSync('magick', ['-version']).error) fail('ImageMagick cuts the sheets into icons, and it is not installed: brew install imagemagick');

const logs = join(dir, 'logs');
const target = final ? out : sheets;
makeDir(out);
makeDir(target);
makeDir(logs);
// Old files go first, so that a failed run can't pass off the last round's icon as its own.
for (const { file } of chosen) rmSync(join(out, file), { force: true });
if (!final) for (const { label } of runs) rmSync(join(sheets, `${label}.png`), { force: true });
if (!final) writeJson(join(round, 'round.json'), { ...readJson(join(round, 'round.json')), versions: sections.map((section) => section.title) });

let limit = '';
function draw({ label, files, prompt }) {
  const log = join(logs, `${label}.log`);
  const last = join(logs, `${label}.txt`);
  rmSync(last, { force: true });
  return new Promise((done) => {
    const output = openSync(log, 'w');
    writeSync(output, prompt + '\n\n--- codex ---\n');
    const child = spawn('codex', ['exec', '-m', model, '-c', `model_reasoning_effort=${effort}`, '-s', 'workspace-write', '--skip-git-repo-check', '-C', target, ...files.flatMap((file) => ['-i', file]), '-o', last, '-'], { stdio: ['pipe', output, output] });
    child.stdin.on('error', () => {});
    child.stdin.end(prompt);
    child.on('error', (error) => fail(error.code === 'ENOENT' ? 'Codex is not installed: npm install -g @openai/codex, then codex login.' : error.message));
    child.on('close', () => {
      closeSync(output);
      // Only what Codex itself reports, never the prompt or the model's words.
      limit ||= readFileSync(log, 'utf8').split('--- codex ---')[1].split('\n').find((line) => /^ERROR.*(usage|rate) limit/i.test(line)) ?? '';
      done();
    });
  });
}
const queue = [...runs];
await Promise.all(Array.from({ length: atOnce }, async () => {
  while (queue.length && !limit) await draw(queue.shift());
}));

/** Width and height of a PNG, or null. */
function sizeOf(path) {
  const png = readFileSync(path);
  return png.subarray(1, 4).toString() === 'PNG' ? [png.readUInt32BE(16), png.readUInt32BE(20)] : null;
}

/** Cuts a sheet into its icons. A sliver goes off every side, so that no neighbour shows if the middle is a little off. */
function cut({ label, batch }) {
  const sheet = join(sheets, `${label}.png`);
  if (!existsSync(sheet)) return;
  const [w, h] = sizeOf(sheet) ?? [];
  if (!w || w !== h) return console.log(`${sheet} is ${w ? `not square, ${w} x ${h}` : 'not a PNG'}, so it was not cut.`);
  const alone = batch.length === 1;
  const half = Math.floor(w / 2);
  const trim = alone ? 0 : Math.ceil(half / 100);
  const side = (alone ? w : half) - 2 * trim;
  batch.forEach(({ file }, i) => {
    const [x, y] = [(i % 2) * half + trim, Math.floor(i / 2) * half + trim];
    execFileSync('magick', [sheet, '-crop', `${side}x${side}+${x}+${y}`, '+repage', join(out, file)]);
  });
}
if (!final) runs.forEach(cut);

let missing = 0;
for (const { label, batch } of runs) {
  for (const { id, title, file } of batch) {
    const path = join(out, file);
    let note = 'NOT DRAWN';
    if (existsSync(path)) {
      const [w, h] = sizeOf(path) ?? [];
      note = !w ? 'NOT A PNG' : w === h ? `${w} px` : `NOT SQUARE, ${w} x ${h}`;
    }
    if (!/^\d+ px$/.test(note)) missing++;
    console.log(`${id}  ${title}  ${note}  ${path}`);
  }
  const last = join(logs, `${label}.txt`);
  if (existsSync(last)) console.log(`   ${readFileSync(last, 'utf8').trim().replaceAll('\n', '\n   ')}`);
}
console.log(`${model}, ${effort} effort. Logs: ${logs}`);
if (limit) fail(`Codex is at its limit: ${limit}`);
if (missing) fail(`${missing} of ${chosen.length} are missing or wrong. See the logs.`);
