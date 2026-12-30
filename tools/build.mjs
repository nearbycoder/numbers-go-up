#!/usr/bin/env node
// node tools/build.mjs        writes dist/ (for publishing). Anything a game has not delivered is left out, and listed.
//   --strict                  exit 1 if anything is missing
//   --allow-removal           publish even if a game that was out in the last dist/ is gone now
// node tools/build.mjs --dev  writes dist-dev/ with labelled stand-ins, for design work only.
//   --out slug,slug           with --dev: only these are out, to look at a partial launch
import fs from 'node:fs/promises';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { GAMES, TECHNIQUES, OWNER, SITE } from '../content/games.mjs';
import { scenes } from '../src/scenes.mjs';

const run = promisify(execFile);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEV = process.argv.includes('--dev'), STRICT = process.argv.includes('--strict');
const OUT = DEV && process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1].split(',') : null;
const FINAL = path.join(ROOT, DEV ? 'dist-dev' : 'dist'), DIST = FINAL + '.new', CACHE = path.join(ROOT, '.cache');
const SYNCED = process.env.NGU_SYNCED || path.join(ROOT, 'synced'); // the variable is for tests with made-up press files
const missing = [];
// Written beside the target, then renamed: a build that is cut off never leaves half a file behind.
const make = async (file, args) => { const [, base, ext] = /(.*)(\.\w+)$/.exec(file), tmp = `${base}.part${process.pid}${ext}`; await run('magick', ['-limit', 'thread', '2', ...args, tmp]); await fs.rename(tmp, file); };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const text = v => (typeof v === 'string' && v.trim() && v.length < 200 ? v.trim() : null);
const mb = b => (b >= 1e9 ? (b / 1e9).toFixed(1) + ' GB' : b >= 1e6 ? Math.round(b / 1e6) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB');

await fs.rm(DIST, { recursive: true, force: true });
await fs.mkdir(path.join(DIST, 'media'), { recursive: true });
await fs.mkdir(CACHE, { recursive: true });

async function image(src, name, width, quality = 80, crop = '') {
  const buf = await fs.readFile(src), h = crypto.createHash('sha1').update(buf).update(`${width}q${quality}v1${crop}`).digest('hex').slice(0, 10);
  const cached = path.join(CACHE, h + '.webp'), out = `media/${name}-${width}.${h.slice(0, 6)}.webp`;
  if (!existsSync(cached)) await make(cached, [src, '-auto-orient', '-strip', ...(crop ? ['-crop', crop, '+repage'] : []), '-resize', `${width}x>`, '-quality', String(quality), '-define', 'webp:method=5']);
  await fs.copyFile(cached, path.join(DIST, out));
  return out;
}
const pics = async (src, name, widths, q, crop) => {
  const o = {}; for (const w of widths) o[w] = await image(src, name, w, q, crop);
  return { src: o[widths.at(-1)], set: widths.map(w => `${o[w]} ${w}w`).join(', ') };
};
async function standIn(name, label, fill, ink) {
  const p = path.join(CACHE, `standin-${name}.png`);
  if (!existsSync(p)) await make(p, ['-size', '1600x900', `xc:${fill}`, '-fill', 'none', '-stroke', ink, '-strokewidth', '3', '-draw', 'line 0,0 1600,900 line 0,900 1600,0', '-fill', ink, '-stroke', 'none', '-font', FONT, '-pointsize', '64', '-gravity', 'center', '-annotate', '0', `STAND-IN\n${label}`]);
  return p;
}
const FONT = DEV ? (await run('fc-match', ['-f', '%{file}', 'sans:bold'])).stdout : '';
const find = (dir, re) => existsSync(dir) ? readdirSync(dir).filter(f => re.test(f)).sort().map(f => path.join(dir, f)) : [];
const hash = b => crypto.createHash('sha1').update(b).digest('hex').slice(0, 8);

/* ---------- games ---------- */
for (const g of GAMES) {
  const dir = path.join(SYNCED, g.slug), press = path.join(dir, 'press');
  const info = existsSync(path.join(dir, 'sync.json')) ? JSON.parse(readFileSync(path.join(dir, 'sync.json'), 'utf8')) : { assets: {} };
  let pj = {};
  try { pj = JSON.parse(readFileSync(path.join(press, 'game.json'), 'utf8')); } catch (e) { if (e.code !== 'ENOENT') missing.push(`${g.slug}: game.json does not parse`); }
  g.length = text(pj.length) || g.length;
  g.home = `https://${OWNER}.github.io/${g.slug}/`;
  g.live = OUT ? OUT.includes(g.slug) : DEV || info.play; g.hasSite = OUT ? g.live : DEV || info.site;
  if (!info.play) missing.push(`${g.slug}: game is not live at /play/`);
  g.assets = info.assets || {}; g.sums = info.sums; g.release = info.release;
  if (DEV && g.live && !Object.keys(g.assets).length) {
    const u = `https://github.com/${OWNER}/${g.slug}/releases/download/v1.0.0/${g.slug}-1.0.0-`;
    g.assets = { windows: { url: u + 'windows.zip', bytes: 0 }, mac: { url: u + 'mac.zip', bytes: 0 }, linux: { url: u + 'linux.zip', bytes: 0 }, android: { url: u + 'android.apk', bytes: 0 } };
  }
  for (const o of ['windows', 'mac', 'linux', 'android']) if (!info.assets?.[o]) missing.push(`${g.slug}: no ${o} download`);
  g.out = g.live || Object.keys(g.assets).length > 0;
  // art names the picture when card.jpg has lettering in it; content/cards is for games whose press kit is not there yet
  let card = (g.art && find(press, new RegExp(`^${g.art}\\.(jpe?g|png|webp)$`, 'i'))[0]) || find(press, /^card\.(jpe?g|png|webp)$/i)[0] || find(press, /^shot-1\./i)[0] || find(path.join(ROOT, 'content/cards'), new RegExp(`^${g.slug}\\.`))[0];
  if (!card) { missing.push(`${g.slug}: no press/card.jpg`); if (DEV && g.live) card = await standIn(g.key, g.title, g.enamel, g.digit); }
  if (card) g.card = await pics(card, g.slug, [640, 1280, 1920], 78, g.crop);
  const loop = path.join(press, 'loop.mp4');
  if (existsSync(loop)) {
    const b = await fs.readFile(loop); g.loop = `media/${g.slug}-loop.${hash(b)}.mp4`; await fs.writeFile(path.join(DIST, g.loop), b);
    if (b.length > 5e6) missing.push(`${g.slug}: loop.mp4 is ${mb(b.length)}, over 4 MB`);
  } else missing.push(`${g.slug}: no press/loop.mp4`);
}

/* ---------- before and after pairs ---------- */
// Accepts any sane naming: 07-planar-reflection-on.jpg, on/07.png, reflection_before.webp ...
const OFF = /(^|[-_. \/])(off|before|without|disabled)([-_. \/]|$)/i, ON = /(^|[-_. \/])(on|after|with|enabled)([-_. \/]|$)/i;
const walk = d => existsSync(d) ? readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : /\.(jpe?g|png|webp)$/i.test(e.name) ? [path.join(d, e.name)] : []) : [];
function pair(slug, t) {
  const base = path.join(SYNCED, slug, 'graphics'), rel = walk(base).map(f => path.relative(base, f));
  const byNum = rel.filter(f => new RegExp(`(^|[^0-9])0?${t.n}([^0-9]|$)`).test(f.replace(/\d{3,}x?\d*/g, '')));
  const byWord = rel.filter(f => t.words.some(w => new RegExp(`(^|[^a-z])${w}`, 'i').test(f)));
  for (const set of [byWord, byNum]) { const off = set.find(f => OFF.test(f)), on = set.find(f => ON.test(f) && !OFF.test(f)); if (off && on) return { off: path.join(base, off), on: path.join(base, on) }; }
}
const used = {};
for (const t of TECHNIQUES) {
  const order = [t.use, ...GAMES.map(g => g.slug).filter(s => s !== t.use).sort((a, b) => (used[a] || 0) - (used[b] || 0))];
  for (const s of order) { const p = pair(s, t); if (p) { t.pair = p; t.from = GAMES.find(g => g.slug === s); used[s] = (used[s] || 0) + 1; break; } }
  if (!t.pair) {
    missing.push(`technique ${t.n} (${t.name}): no before/after captures in any game`);
    if (DEV) { t.from = GAMES.find(g => g.slug === t.use); t.pair = { off: await standIn(`t${t.n}off`, `${t.n} OFF`, '#59605c', '#cfd4d0'), on: await standIn(`t${t.n}on`, `${t.n} ON`, t.from.enamel, t.from.digit) }; }
  }
  if (t.pair) { t.off = await pics(t.pair.off, `tech-${t.n}-off`, [640, 1280], 80); t.on = await pics(t.pair.on, `tech-${t.n}-on`, [640, 1280], 80); }
}

/* ---------- hero art ---------- */
const wide = await pics(path.join(ROOT, 'art/hero.jpg'), 'machine', [960, 1600, 2560], 78), tall = await pics(path.join(ROOT, 'art/hero-tall.jpg'), 'machine-tall', [540, 1080], 76);

/* ---------- files ---------- */
await fs.cp(path.join(ROOT, 'src/fonts'), path.join(DIST, 'fonts'), { recursive: true });
if (existsSync(path.join(ROOT, 'src/static'))) await fs.cp(path.join(ROOT, 'src/static'), DIST, { recursive: true });
const asset = async f => { const b = await fs.readFile(path.join(ROOT, 'src', f)); const [n, e] = f.split('.'); const o = `${n}.${hash(b)}.${e}`; await fs.writeFile(path.join(DIST, o), b); return o; };
const css = await asset('styles.css'), js = await asset('main.js');

/* ---------- html ---------- */
const NUM = ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'];
const ORDER = [3, 6, 2, 4, 1, 0, 5, 7];                                    // the order of the moods
const liveN = GAMES.filter(g => g.live).length, all8 = liveN === 8;
const first = ORDER.find(i => GAMES[i].live) ?? 3;                         // the picker opens on a game you can play
const lede = all8 ? 'Eight new incremental games, each about one thing getting bigger. Each has an ending. All of them are free, and they play in this tab.'
  : liveN ? `Eight new incremental games, each about one thing getting bigger. ${NUM[liveN]} ${liveN === 1 ? 'is' : 'are'} out: free, and ${liveN === 1 ? 'it plays' : 'they play'} in this tab. The other ${NUM[8 - liveN].toLowerCase()} ${liveN === 7 ? 'is' : 'are'} being finished.`
  : 'Eight new incremental games, each about one thing getting bigger. They are being finished now.';
const allFiles = GAMES.every(g => ['windows', 'mac', 'linux', 'android'].every(o => g.assets?.[o]));   // promise downloads only when every one is out
const desc = all8 ? `Eight new incremental games with real endings. Play free in your browser${allFiles ? ', or download for Windows, Mac, Linux and Android' : ''}.`
  : liveN ? `Eight new incremental games with real endings. ${NUM[liveN]} ${liveN === 1 ? 'is' : 'are'} out now, free in your browser. The rest are on the way.` : 'Eight new incremental games with real endings. They are being finished now.';
const was = path.join(FINAL, 'index.html');
if (!DEV && existsSync(was) && !process.argv.includes('--allow-removal')) {
  const old = readFileSync(was, 'utf8'), lost = GAMES.filter(g => !g.live && old.includes(`href="${g.home}play/"`)).map(g => g.slug);
  if (lost.length) { await fs.rm(DIST, { recursive: true, force: true }); console.error(`These were out in the last build and are not now: ${lost.join(', ')}. Sync again, or pass --allow-removal.`); process.exit(1); }
}
const OSN = { windows: 'Windows', mac: 'Mac', linux: 'Linux', android: 'Android' };
const dl = g => {
  const have = Object.keys(OSN).filter(o => g.assets[o]);
  if (!have.length) return '';
  return `<ul class="dl" aria-label="Download ${esc(g.title)}">${have.map(o => `<li data-os="${o}"><a href="${esc(g.assets[o].url)}">${OSN[o]}<span>${g.assets[o].bytes ? mb(g.assets[o].bytes) : 'size to come'}</span></a></li>`).join('')}</ul>`;
};
const gaugeEnd = g => g.gauge.metres ? `${g.gauge.to} m` : Number(g.gauge.to).toLocaleString('en-US');
const game = (g, i) => `
<section class="game g-${g.key}${g.card || g.loop ? '' : ' bare'}" id="${g.slug}" data-i="${i}" aria-labelledby="t-${g.key}">
  <div class="scene" aria-hidden="true">${scenes[g.key]()}</div>
  <div class="plate">
    <h2 id="t-${g.key}">${g.lines.map(l => `<span>${esc(l)}</span>`).join(' ')}</h2>
    <div class="hook"><p class="premise">${esc(g.premise)}</p>
      ${g.live ? `<a class="play" href="${g.home}play/" aria-label="Play ${esc(g.title)} in your browser">Play</a>` : `<p class="soon">${g.out ? 'Out to download. The browser version is on its way.' : 'Not out yet. It is being finished now.'}</p>`}</div>
    ${g.card || g.loop ? `<figure class="screen"${g.loop ? '' : ' data-still'}>
      ${g.card ? `<img src="${g.card.src}" srcset="${g.card.set}" sizes="(min-width: 900px) 62vw, 100vw" width="1600" height="900" alt="${esc(g.title)}" loading="lazy" decoding="async">` : ''}
      ${g.loop ? `<video data-src="${g.loop}" src="${g.loop}" muted loop playsinline preload="none" controls${g.card ? ` poster="${g.card.src}"` : ''} width="1280" height="720" aria-label="Silent gameplay clip of ${esc(g.title)}"></video><button class="pause" type="button" hidden>Pause clip</button>` : ''}
    </figure>` : ''}
    <div class="own">${dl(g)}<p class="links">${g.hasSite ? `<a href="${g.home}">More about this game</a>` : ''} <a href="https://github.com/${OWNER}/${g.slug}" aria-label="Source code of ${esc(g.title)}">${g.out ? 'Source' : 'See it being made'}</a>${Object.keys(g.assets).length ? ' <a href="#opening">How to open it</a>' : ''}</p></div>
    <div class="gauge" data-gauge='${JSON.stringify(g.gauge).replace(/'/g, '&#39;')}'>
      <span class="glabel">${esc(g.gauge.label)}</span>
      <span class="gval"><span class="gnum">${gaugeEnd(g)}</span></span>
    </div>
    <div class="info">
      <p>${esc(g.more)}</p>
      <dl><div><dt>You</dt><dd>${esc(g.verb.toLowerCase())}</dd></div><div><dt>It is</dt><dd>${esc(g.view)}</dd></div><div><dt>It takes</dt><dd>${esc(g.length)}</dd></div></dl>
    </div>
  </div>
</section>`;

const withPairs = TECHNIQUES.filter(t => t.pair);
const making = `
<section class="bench making" id="making" aria-labelledby="t-making">
  <h2 id="t-making">How they were made</h2>
  <div class="mk-text">
    <p>Eight games, made side by side. The rules, the shaders, the sounds and this page were written by Claude. Every model was built and lit in bloodshot, which makes 3D out of code, and every game runs in Unity 7.</p>
    <p>No asset packs and no image generators. Twelve techniques run through these games, the 2D ones included.${withPairs.length ? ' Each pair below is the same camera in a finished scene, with one thing switched off and on.' : ''}</p></div>
  <div class="tech${withPairs.length ? '' : ' plain'}">
    <ol class="tlist">${TECHNIQUES.map(t => `<li>${t.pair ? `<a href="#tech-${t.n}" data-tech="${t.n}"><b>${String(t.n).padStart(2, '0')}</b>${esc(t.name)}</a>` : `<span><b>${String(t.n).padStart(2, '0')}</b>${esc(t.name)}</span>`}</li>`).join('')}</ol>
    ${withPairs.length ? `<div class="tstage">${withPairs.map(t => `
      <figure class="ba" id="tech-${t.n}" data-n="${t.n}">
        <div class="ba-pics">
          <img class="off" src="${t.off.src}" srcset="${t.off.set}" sizes="(min-width: 900px) 66vw, 100vw" width="1600" height="900" loading="lazy" decoding="async" alt="${esc(t.name)} off, in ${esc(t.from.title)}">
          <img class="on" src="${t.on.src}" srcset="${t.on.set}" sizes="(min-width: 900px) 66vw, 100vw" width="1600" height="900" loading="lazy" decoding="async" alt="${esc(t.name)} on, in ${esc(t.from.title)}">
          <span class="tag tag-off" aria-hidden="true">Off</span><span class="tag tag-on" aria-hidden="true">On</span>
        </div>
        <figcaption><strong>${esc(t.name)}</strong> ${esc(t.does)} <a href="#${t.from.slug}">${esc(t.from.title)}</a></figcaption>
      </figure>`).join('')}</div>` : ''}
  </div>
</section>`;

const anySums = GAMES.filter(g => g.sums);
const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Numbers Go Up: eight incremental games${liveN ? ', free in your browser' : ''}</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${SITE}">
<meta name="theme-color" content="#15181A">
<meta property="og:type" content="website"><meta property="og:title" content="Numbers Go Up"><meta property="og:description" content="${desc}"><meta property="og:url" content="${SITE}"><meta property="og:image" content="${SITE}share.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="A brass counter with eight coloured drums on a workbench, with a small dragon, a starling, a volcano, a comet and a crane on top">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="preload" href="fonts/anybody.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="fonts/atkinson-next.woff2" as="font" type="font/woff2" crossorigin>
<script>document.documentElement.classList.add('js')</script>
<link rel="stylesheet" href="${css}">
<script type="module" src="${js}"></script>
</head>
<body>
<a class="skip" href="#games">Skip to the games</a>
<header class="bar">
  <a class="mark" href="#top" aria-label="Numbers Go Up, top of the page">Numbers <span>Go</span> <span>Up</span></a>
  <nav class="mini" aria-label="The eight games">${GAMES.map((g, i) => `<a href="#${g.slug}" class="d-${g.key}" data-i="${i}" aria-label="${esc(g.title)}"><span class="mini-n" aria-hidden="true"><b>0</b></span><span class="tip" aria-hidden="true">${esc(g.title)}</span></a>`).join('')}</nav>
  <a class="help" href="#downloads">Downloads</a>
</header>
<main>
<section class="hero" aria-labelledby="t-hero">
  <h1 id="t-hero"><span>Numbers</span> <span>Go</span> <span>Up</span></h1>
  <div class="counter" id="counter">
    <div class="drums" role="group" aria-label="A counter you can push" aria-describedby="now">${GAMES.map((g, i) => `<button type="button" class="drum d-${g.key}" data-k="${7 - i}" aria-label="Push the ${['ones', 'tens', 'hundreds', 'thousands', 'ten thousands', 'hundred thousands', 'millions', 'ten millions'][7 - i]} drum"><span class="cyl">${Array.from({ length: 10 }, (_, n) => `<i style="--i:${n}">${n}</i>`).join('')}</span></button>`).join('')}</div>
    <ul class="under">${GAMES.map(g => `<li><a href="#${g.slug}">${esc(g.title)}${g.out ? '' : ' <small>soon</small>'}</a></li>`).join('')}</ul>
    <p class="vh" id="now">The number is 0.</p>
  </div>
  <div class="hero-foot">
    <p class="lede">${lede}</p>
    <div class="toy"><p class="say" id="say" aria-live="polite">Eight drums, one for each game.</p><button type="button" id="zero" hidden>Back to zero</button></div>
    <div class="go">${GAMES[first].live ? `<a class="play" href="${GAMES[first].home}play/">Play ${esc(GAMES[first].title)}</a>` : ''}<a class="down" href="#pick">Pick a game</a><a class="todl" href="#downloads">Downloads</a></div>
  </div>
</section>

<section class="pick" id="pick" aria-labelledby="t-pick">
  <div class="machine">
    <div class="mpic"><picture><source media="(max-width: 899px)" srcset="${tall.set}" sizes="100vw"><img src="${wide.src}" srcset="${wide.set}" sizes="100vw" width="2560" height="1440" loading="lazy" decoding="async" alt="A brass and black counter with eight enamelled drums on a workbench at night. A small dragon, a starling, a volcano, a comet and a crane stand on it. A toy snowplough, a glass moon and a bucket of sea are beside it."></picture>
    ${GAMES.map((g, i) => `<a class="spot s-${g.key} d-${g.key}" href="#${g.slug}" data-spot="${i}" tabindex="-1" aria-hidden="true"><span>${esc(g.title)}</span></a>`).join('')}</div>
    <div class="ask"><h2 id="t-pick">What are you in the mood for?</h2>
    <ul class="moods">${GAMES.map((g, i) => ({ g, i })).sort((a, b) => ORDER.indexOf(a.i) - ORDER.indexOf(b.i)).map(({ g, i }) => `<li><a href="#${g.slug}" data-pick="${i}">${esc(g.mood)}${g.out ? '' : ' <small>soon</small>'}</a></li>`).join('')}</ul></div>
  </div>
  <div class="answer" id="answer">
    <div class="ansdrum" aria-hidden="true"><div class="anscyl" data-first="${first}" style="--a:${first * 45}deg">${GAMES.map((g, i) => `<b class="d-${g.key}" style="--i:${i}">${esc(g.title)}</b>`).join('')}</div></div>
    <div class="anstext" aria-live="polite">${GAMES.map((g, i) => `<div data-ans="${i}"${i === first ? '' : ' hidden'}><p><strong class="vh">${esc(g.title)}. </strong>${esc(g.why)}</p><p class="ansgo">${g.live ? `<a class="play" href="${g.home}play/" aria-label="Play ${esc(g.title)}">Play</a>` : `<span class="soon">${g.out ? 'Out to download' : 'Not out yet'}</span>`}<a href="#${g.slug}">${g.live ? 'See it first' : 'Have a look'}</a></p></div>`).join('')}</div>
  </div>
</section>

<div id="games">${GAMES.map(game).join('\n')}</div>
${making}

<section class="bench open" id="downloads" aria-labelledby="t-open">
  <h2 id="t-open">Downloads</h2>
  <p class="ios">On an iPhone or iPad, play in the browser: there is no download.</p>
  <ul class="shelf">${GAMES.map(g => `<li class="d-${g.key}"><h3><a href="#${g.slug}">${esc(g.title)}</a></h3>${g.live ? `<a class="shplay" href="${g.home}play/" aria-label="Play ${esc(g.title)} in your browser">Play</a>` : ''}${Object.keys(g.assets).length ? dl(g) : `<p>${g.live ? 'Downloads are on their way' : 'Not out yet'}</p>`}</li>`).join('')}</ul>
  <h3 class="opening" id="opening">Opening one</h3>
  <p class="open-lede">These games have no paid certificate, so Windows and Mac stop you the first time you open one. It takes a minute, once per game. If you would rather not, the browser version is the same game.</p>
  <div class="oses">
    <section data-os="windows"><h3>Windows</h3><ol><li>Unzip the whole folder first.</li><li>Open the program named after the game. A blue box says Windows protected your PC.</li><li>Choose <b>More info</b>, then <b>Run anyway</b>.</li></ol></section>
    <section data-os="mac"><h3>Mac</h3><ol><li>Unzip, then open the app. macOS refuses. Choose <b>Done</b>, not Move to Trash.</li><li>Go to <b>System Settings</b>, <b>Privacy &amp; Security</b>, and scroll down.</li><li>Choose <b>Open Anyway</b>, and give your password if it asks.</li></ol><p>Needs a Mac with Apple silicon (M1 or later).</p></section>
    <section data-os="linux"><h3>Linux</h3><ol><li>Unzip the folder.</li><li>If it will not start, mark the program as executable: <code>chmod +x</code> and its name.</li><li>Run it.</li></ol><p>For 64-bit Intel and AMD.</p></section>
    <section data-os="android"><h3>Android</h3><ol><li>Open the .apk from your downloads.</li><li>Allow your browser or file app to install unknown apps when it asks.</li><li>Go back and choose <b>Install</b>.</li></ol><p>For 64-bit ARM phones and tablets, which is nearly all of them. If yours still refuses, play in the browser.</p></section>
  </div>
  ${anySums.length ? `<details><summary>Check a file before you open it</summary><p>Every release lists its SHA-256 sums: ${anySums.map(g => `<a href="${esc(g.sums)}">${esc(g.title)}</a>`).join(', ')}.</p></details>` : ''}
</section>
</main>
<footer class="bench foot">
  <h2>Credits</h2>
  <div class="cred">
    <p>Made by <a href="https://github.com/${OWNER}">${OWNER}</a>. Code, models and sound were made with <a href="https://claude.com/claude-code">Claude</a> and <a href="https://github.com/anomalyco/bloodshot">bloodshot</a>. The games run in Unity 7.</p>
    <p>Set in Anybody by Tyler Finck and Atkinson Hyperlegible Next by the Braille Institute, both under the <a href="fonts/OFL-anybody.txt">SIL Open Font</a> <a href="fonts/OFL-atkinson-next.txt">Licence</a>. The games and this page are MIT licensed, and <a href="https://github.com/${OWNER}/numbers-go-up">the source is here</a>.<br><a href="https://buymeacoffee.com/nearbycoder" target="_blank" rel="noopener noreferrer">Buy me a coffee</a></p>
    <p>No ads, no purchases. No accounts, cookies or player tracking. This website counts visitors, page views and play clicks anonymously. The number at the top is kept in your browser and goes nowhere.</p>
  </div>
  <a class="upup" href="#top">Go up</a>
</footer>
<script referrerpolicy="no-referrer">(async u=>{try{await fetch(u,{referrerPolicy:"no-referrer"});await import(u)}catch{}})("https://app.bloodhog.com/t.js?k=bhp_UpC-mJ8QsTfSG-zpevcXLTfquaGOqQ94j51u-w3gdHQ")</script>
</body>
</html>
`;
await fs.writeFile(path.join(DIST, 'index.html'), html);
if (!DEV && !liveN) console.log('NOTE: no game is out. Do not publish this build.');
await fs.writeFile(path.join(DIST, '404.html'), `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>404, Numbers Go Up</title><style>body{margin:0;min-height:100vh;display:grid;place-content:center;gap:1rem;background:#DDE1DD;color:#14181A;font:20px/1.5 system-ui,sans-serif;text-align:center}b{font-size:30vw;line-height:.8}a{color:inherit}</style><b>404</b><p>A number, but not one we wanted.<br><a href="/numbers-go-up/">Back to the counter</a></p></html>`);
await fs.writeFile(path.join(DIST, '.nojekyll'), '');
await fs.writeFile(path.join(DIST, 'robots.txt'), 'User-agent: *\nAllow: /\n');
if (!DEV && /stand-in|size to come/i.test(html)) throw new Error('stand-in reached the published build');

const size = async d => (await Promise.all((await fs.readdir(d, { withFileTypes: true, recursive: true })).filter(e => e.isFile()).map(async e => [e.name, (await fs.stat(path.join(e.parentPath, e.name))).size])));
const all = await size(DIST), vid = all.filter(([n]) => n.endsWith('.mp4')).reduce((a, [, s]) => a + s, 0), tot = all.reduce((a, [, s]) => a + s, 0);
await fs.rm(FINAL, { recursive: true, force: true }); await fs.rename(DIST, FINAL);
console.log(`${path.relative(ROOT, FINAL)}/ written: ${mb(tot - vid)} without videos, ${vid ? mb(vid) + " of video" : "no videos yet"}`);
if (missing.length) console.log(`\nWaiting for the games (${missing.length})${DEV ? ', shown as stand-ins' : ', left out'}:\n  ` + missing.join('\n  '));
if (missing.length && STRICT) process.exit(1);
