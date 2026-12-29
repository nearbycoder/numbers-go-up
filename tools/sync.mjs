#!/usr/bin/env node
// Pulls press/, docs/graphics/ and release sizes for each game into synced/.
//   node tools/sync.mjs                 from GitHub (public repos)
//   node tools/sync.mjs --local ~/idle8 use local checkouts for press/docs when a repo is not pushed yet
//   node tools/sync.mjs --only slug,slug
// Missing things are reported and skipped. A failed fetch never deletes what was synced before.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { GAMES, OWNER } from '../content/games.mjs';

const run = promisify(execFile);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'synced');
const arg = n => { const i = process.argv.indexOf(n); return i < 0 ? null : process.argv[i + 1]; };
const only = arg('--only')?.split(',');
const local = arg('--local')?.replace(/^~/, os.homedir());
const env = { ...process.env, GIT_TERMINAL_PROMPT: '0' };

const OS = [['windows', /windows.*\.zip$/i], ['mac', /mac.*\.zip$/i], ['linux', /linux.*\.(zip|tar\.gz|tar\.xz)$/i], ['android', /\.apk$/i]];
const live = async url => { try { return (await fetch(url, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(15000) })).status; } catch { return 0; } };   // 0: no answer, which is not the same as gone

async function copyDir(from, to) {
  if (!existsSync(from)) return false;
  await fs.rm(to, { recursive: true, force: true });
  await fs.cp(from, to, { recursive: true });
  return true;
}

async function sync(g) {
  const dir = path.join(OUT, g.slug), r = { slug: g.slug, repo: false, press: false, graphics: false, play: false, site: false, tag: null, assets: {}, notes: [], doubt: [] };
  let old = {}; try { old = JSON.parse(await fs.readFile(path.join(dir, 'sync.json'), 'utf8')); } catch { /* first time */ }
  await fs.mkdir(dir, { recursive: true });
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'ngu-sync-'));
  try {
    let src = path.join(tmp, 'r');
    try {
      await run('git', ['clone', '-q', '--depth', '1', '--filter=blob:none', '--sparse', '-b', 'main', `https://github.com/${OWNER}/${g.slug}.git`, src], { env, timeout: 120000 });
      await run('git', ['-C', src, 'sparse-checkout', 'set', 'press', 'docs/graphics'], { env, timeout: 300000 });
      r.repo = true;
    } catch (e) { if (!/not found|could not read/i.test(e.stderr || '')) { r.doubt.push('repo'); r.repo = !!old.repo; } r.notes.push(/not found|could not read/i.test(e.stderr || '') ? 'no public repo yet' : 'clone failed: ' + String(e.stderr || e.message).trim().split('\n').pop()); }
    if (local && !existsSync(path.join(src, 'press')) && existsSync(path.join(local, g.slug, 'press'))) { src = path.join(local, g.slug); r.notes.push('press from local folder'); }
    r.press = await copyDir(path.join(src, 'press'), path.join(dir, 'press'));
    r.graphics = await copyDir(path.join(src, 'docs/graphics'), path.join(dir, 'graphics'));
    // git-lfs pointer files are text, not media
    for (const f of r.press ? await fs.readdir(path.join(dir, 'press')) : []) {
      const p = path.join(dir, 'press', f), s = await fs.stat(p);
      if (s.isFile() && s.size < 300 && (await fs.readFile(p, 'utf8')).startsWith('version https://git-lfs')) { await fs.rm(p); r.notes.push(`${f} is an LFS pointer, skipped`); }
    }
    if (r.repo || old.repo) {
      try {
        const { stdout } = await run('gh', ['api', `repos/${OWNER}/${g.slug}/releases/latest`], { timeout: 30000 });
        const rel = JSON.parse(stdout); r.tag = rel.tag_name; r.release = rel.html_url;
        for (const [name, re] of OS) { const a = rel.assets.find(a => re.test(a.name)); if (a) r.assets[name] = { url: a.browser_download_url, bytes: a.size, file: a.name }; else r.notes.push(`release has no ${name} file`); }
        const sums = rel.assets.find(a => /sha256/i.test(a.name)); if (sums) r.sums = sums.browser_download_url;
      } catch (e) { if (/404|Not Found/.test(e.stderr + e.message)) r.notes.push('no release yet'); else { r.doubt.push('release'); for (const k of ['tag', 'release', 'assets', 'sums']) if (old[k]) r[k] = old[k]; } }
      const [play, site] = await Promise.all([live(`https://${OWNER}.github.io/${g.slug}/play/`), live(`https://${OWNER}.github.io/${g.slug}/`)]);
      for (const [k, st] of [['play', play], ['site', site]]) { r[k] = st === 200; if (st !== 200 && st !== 404) { r[k] = !!old[k]; r.doubt.push(`${k} (${st || 'no answer'})`); } }
      if (!r.play) r.notes.push('/play/ is not live');
    }
  } finally { await fs.rm(tmp, { recursive: true, force: true }); }
  if (r.press) for (const f of ['card.jpg', 'loop.mp4', 'game.json']) if (!existsSync(path.join(dir, 'press', f))) r.notes.push(`press/${f} missing`);
  await fs.writeFile(path.join(dir, 'sync.json'), JSON.stringify(r, null, 2));
  return r;
}

const list = GAMES.filter(g => !only || only.includes(g.slug));
const res = [];
for (let i = 0; i < list.length; i += 4) res.push(...await Promise.all(list.slice(i, i + 4).map(sync)));
const y = v => (v ? 'yes' : '-').padEnd(6);
console.log('game'.padEnd(26) + ['repo', 'press', 'gfx', 'play', 'site'].map(s => s.padEnd(6)).join('') + 'release   files');
for (const r of res) {
  console.log(r.slug.padEnd(26) + y(r.repo) + y(r.press) + y(r.graphics) + y(r.play) + y(r.site) + (r.tag || '-').padEnd(10) + Object.keys(r.assets).length + '/4');
  for (const n of r.notes) console.log('    ' + n);
  if (r.doubt.length) { console.log(`    WARNING: could not check ${r.doubt.join(', ')}; kept what was known before`); process.exitCode = 1; }
}
