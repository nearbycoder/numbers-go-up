#!/usr/bin/env node
// Opens the built site in headless Chrome and looks for trouble.
//   node tools/check.mjs [dist-dev] [--widths 360,768] [--quick] [--no-links] [--only slug]
// Saves screenshots of every section in shots/<build>/<width>/. Exit code 1 if anything failed.
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), opt = n => { const i = args.indexOf(n); return i < 0 ? null : args[i + 1]; };
const dir = path.resolve(ROOT, args[0] && !args[0].startsWith('--') ? args[0] : 'dist'), DEV = dir.endsWith('dist-dev');
const SIZES = { 360: 780, 768: 1024, 1440: 900, 2560: 1440 };
const widths = (opt('--widths') || Object.keys(SIZES).join(',')).split(',').map(Number), only = opt('--only');
const SHOTS = path.join(ROOT, 'shots', path.basename(dir)), fails = [], warns = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));
if (!existsSync(path.join(dir, 'index.html'))) { console.error(`No build in ${dir}. Run node tools/build.mjs first.`); process.exit(1); }

const TYPE = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml', mp4: 'video/mp4', woff2: 'font/woff2', txt: 'text/plain' };
const BASE = '/numbers-go-up/';
const srv = http.createServer(async (q, s) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (!p.startsWith(BASE)) { s.writeHead(404); return s.end(); }
  p = path.join(dir, p.slice(BASE.length) || 'index.html'); if (!p.startsWith(dir) || !existsSync(p)) { s.writeHead(404); return s.end(); }
  const b = await fs.readFile(p), h = { 'content-type': TYPE[p.split('.').pop()] || 'application/octet-stream', 'accept-ranges': 'bytes' };
  const m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || '');
  if (m) { const a = +m[1], z = m[2] ? +m[2] : b.length - 1; s.writeHead(206, { ...h, 'content-range': `bytes ${a}-${z}/${b.length}`, 'content-length': z - a + 1 }); return s.end(b.subarray(a, z + 1)); }
  s.writeHead(200, { ...h, 'content-length': b.length }); s.end(b);
}).listen(0, '127.0.0.1');
await new Promise(r => srv.once('listening', r));
const ORIGIN = `http://127.0.0.1:${srv.address().port}`, URL_ = ORIGIN + BASE;

const prof = await fs.mkdtemp(path.join(os.tmpdir(), 'ngu-chrome-'));
const chrome = spawn('google-chrome-stable', ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${prof}`, '--no-first-run', '--disable-extensions', '--hide-scrollbars', '--renderer-process-limit=2', '--mute-audio', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
process.on('exit', () => chrome.kill('SIGKILL')); for (const g of ['SIGTERM', 'SIGINT']) process.on(g, () => process.exit(1));
const wsUrl = await new Promise((ok, no) => { let t = ''; chrome.stderr.on('data', d => { t += d; const m = /ws:\/\/\S+/.exec(t); if (m) ok(m[0]); }); setTimeout(() => no(new Error('Chrome did not start: ' + t.slice(-400))), 180000).unref(); });
const ws = new WebSocket(wsUrl); await new Promise(r => { ws.onopen = r; });
let id = 0; const pend = new Map(), hear = new Set();
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.no(new Error(m.error.message)) : p.ok(m.result); } else hear.forEach(f => f(m)); };
const send = (method, params = {}, sessionId) => new Promise((ok, no) => { pend.set(++id, { ok, no }); ws.send(JSON.stringify({ id, method, params, sessionId })); });

async function open(w, h, { js = true, reduced = false, label }) {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' }), { sessionId: s } = await send('Target.attachToTarget', { targetId, flatten: true });
  const c = (m, p) => send(m, p, s), ev = async x => { const r = await c('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  let bytes = 0, vid = 0; const type = {};
  const f = m => {
    if (m.sessionId !== s) return; const p = m.params;
    if (m.method === 'Runtime.exceptionThrown') fails.push(`${label}: exception: ${p.exceptionDetails.text} ${p.exceptionDetails.exception?.description || ''} ${JSON.stringify(p.exceptionDetails.exception?.preview?.properties || p.exceptionDetails.exception || '').slice(0, 300)} ${p.exceptionDetails.url || ''}:${p.exceptionDetails.lineNumber}`);
    if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(p.type)) fails.push(`${label}: console ${p.type}: ${p.args.map(a => a.value ?? a.description).join(' ')}`);
    if (m.method === 'Log.entryAdded' && p.entry.level === 'error') fails.push(`${label}: ${p.entry.text} ${p.entry.url || ''}`);
    if (m.method === 'Network.requestWillBeSent' && /^http/.test(p.request.url) && !p.request.url.startsWith(ORIGIN) && !p.request.url.startsWith('https://app.bloodhog.com/')) fails.push(`${label}: request left the site: ${p.request.url}`);
    if (m.method === 'Network.responseReceived') { type[p.requestId] = p.response.mimeType; if (p.response.status >= 400) fails.push(`${label}: ${p.response.status} ${p.response.url}`); }
    if (m.method === 'Network.loadingFinished') { if (/video/.test(type[p.requestId])) vid += p.encodedDataLength; else bytes += p.encodedDataLength; }
  };
  hear.add(f);
  for (const d of ['Page', 'Runtime', 'Log', 'Network']) await c(d + '.enable');
  await c('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 700 });
  if (w < 700) await c('Emulation.setTouchEmulationEnabled', { enabled: true });
  if (!js) await c('Emulation.setScriptExecutionDisabled', { value: true });
  if (reduced) await c('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  const loaded = new Promise(r => { const g = m => { if (m.sessionId === s && m.method === 'Page.loadEventFired') { hear.delete(g); r(); } }; hear.add(g); });
  await c('Page.navigate', { url: URL_ }); await loaded; await sleep(500);
  return { c, ev, shot: async n => { const { data } = await c('Page.captureScreenshot', { format: 'jpeg', quality: 82 }); await fs.mkdir(path.dirname(n), { recursive: true }); await fs.writeFile(n, Buffer.from(data, 'base64')); }, size: () => [bytes, vid], close: async () => { hear.delete(f); await send('Target.closeTarget', { targetId }); } };
}
const OVER = `(()=>{const W=document.documentElement.clientWidth,o=[];if(document.documentElement.scrollWidth>W+1)o.push('page is '+document.documentElement.scrollWidth+' wide');
for(const e of document.querySelectorAll('h1,h2,h2 span,h3,p,a,button,dd,dt,li,.gval,.play,figcaption')){if(e.closest('.scene,.tlist,.ansdrum,.spot,.mini,[hidden],.skip'))continue;const r=e.getBoundingClientRect();if(r.width&&(r.right>W+1.5||r.left<-1.5||(e.matches('h1,h2,h2 span')&&e.scrollWidth>e.clientWidth+2&&e.clientWidth))&&getComputedStyle(e).position!=='absolute')o.push(e.tagName.toLowerCase()+'.'+e.className+' "'+e.textContent.trim().slice(0,30)+'" '+Math.round(r.left)+'..'+Math.round(r.right))}return o})()`;
const small = [];
let t;
try {
  for (const w of widths) {
    const h = SIZES[w] || 900, label = `${w}px`, out = path.join(SHOTS, String(w)); await fs.rm(out, { recursive: true, force: true });
    t = await open(w, h, { label });
    const go = async (y) => { await t.ev(`scrollTo({top:${y},behavior:'instant'})`); await sleep(700); };
    if (!only || only === 'pick') {
      await sleep(400); await t.shot(path.join(out, '00-hero.jpg'));
      const y = await t.ev(`document.querySelector('#pick').getBoundingClientRect().top+scrollY-56`); await go(y); await t.shot(path.join(out, '01-pick.jpg'));
    }
    const secs = await t.ev(`[...document.querySelectorAll('.game')].map(e=>({id:e.id,y:e.getBoundingClientRect().top+scrollY-56,h:e.offsetHeight}))`);
    for (const [i, s] of secs.entries()) {
      if (only && s.id !== only) continue;
      const steps = Math.max(1, Math.ceil((s.h - 40) / (h - 56)));
      for (let k = 0; k < steps; k++) { await go(s.y + Math.min(k * (h - 56), Math.max(0, s.h - h + 56))); await t.shot(path.join(out, `${i + 2}`.padStart(2, '0') + `-${s.id}-${k + 1}.jpg`)); }
    }
    if (!only) for (const [n, q] of [['10-making', '#making'], ['11-downloads', '#downloads'], ['12-foot', '.foot']]) { const [y, H] = await t.ev(`(e=>[e.getBoundingClientRect().top+scrollY-56,e.offsetHeight])(document.querySelector('${q}'))`); await go(y); await t.shot(path.join(out, n + '.jpg')); if (H > h * 1.2) { await go(y + H - h + 56); await t.shot(path.join(out, n + '-b.jpg')); } }
    if (!only) for (const o of await t.ev(`[...document.querySelectorAll('.moods a')].filter(a=>{a.scrollIntoView({block:'center',behavior:'instant'});const r=a.getBoundingClientRect(),e=document.elementFromPoint(r.left+Math.min(40,r.width/2),r.top+r.height/2);return !a.contains(e)}).map(a=>a.textContent)`)) fails.push(`${label}: mood is covered: ${o}`);
    for (const o of await t.ev(OVER)) fails.push(`${label}: overflow: ${o}`);
    if (w < 700) for (const o of await t.ev(`[...document.querySelectorAll('.dl a,.links a,.play,.moods a,.down,.pause,.tlist a')].filter(e=>e.offsetWidth&&e.offsetHeight<40).map(e=>e.textContent.trim().slice(0,30)+' '+e.offsetHeight+'px')`)) warns.push(`${label}: small target: ${o}`);
    const [b, v] = t.size(); console.log(`${label}: ${(b / 1e6).toFixed(2)} MB scrolled to the end, plus ${(v / 1e6).toFixed(1)} MB video`);
    if (b > 3e6) fails.push(`${label}: ${(b / 1e6).toFixed(1)} MB before videos`);
    await t.close();
  }
  if (!only && !args.includes('--quick')) {
    // the toy, by keyboard and by pointer
    t = await open(1440, 900, { label: 'toy' });
    const read = `+[...document.querySelectorAll('.mini b')].map(b=>b.textContent).join('')`;
    await t.ev(`document.querySelector('.drum[data-k="0"]').focus()`);
    await t.c('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 }); await sleep(2600); await t.c('Input.dispatchKeyEvent', { type: 'keyUp', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 });
    const a = await t.ev(read); if (a < 12) fails.push(`toy: holding Space for 2.6 s only reached ${a}`);
    const [x, y] = await t.ev(`(r=>[r.x+r.width/2,r.y+r.height/2])(document.querySelector('.drum[data-k="1"]').getBoundingClientRect())`);
    await t.c('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }); await sleep(2000); await t.c('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }); await sleep(500);
    const b = await t.ev(read); if (b < a + 40) fails.push(`toy: holding the tens drum went from ${a} to ${b}`);
    await t.shot(path.join(SHOTS, 'toy.jpg'));
    // picker, clips and sliders
    const right = await t.ev(`(()=>{const bad=[];for(const a of document.querySelectorAll('[data-pick]')){a.click();const on=[...document.querySelectorAll('[data-ans]')].filter(x=>!x.hidden);if(on.length!==1||on[0].dataset.ans!==a.dataset.pick)bad.push(a.textContent)}for(const a of document.querySelectorAll('a[data-tech]')){a.click();const on=document.querySelectorAll('.ba.show');if(on.length!==1||on[0].dataset.n!==a.dataset.tech)bad.push('technique '+a.dataset.tech)}const r=document.querySelector('.ba.show input');if(r){r.value=20;r.dispatchEvent(new Event('input'));if(r.parentElement.style.getPropertyValue('--x')!=='20%')bad.push('slider')}return bad})()`);
    for (const b of right) fails.push(`picker or slider: ${b}`);
    const clips = await t.ev(`document.querySelectorAll('.screen video').length`);
    for (let i = 0; i < clips; i++) {
      await t.ev(`document.querySelectorAll('.screen video')[${i}].scrollIntoView({block:'center',behavior:'instant'})`);
      let ok = false; for (let k = 0; k < 40 && !ok; k++) { await sleep(250); ok = await t.ev(`(v=>!v.paused&&v.currentTime>0)(document.querySelectorAll('.screen video')[${i}])`); }
      if (!ok) fails.push(`clip ${i + 1} did not play when visible`);
      await t.ev(`scrollTo({top:0,behavior:'instant'})`); await sleep(500); if (!(await t.ev(`document.querySelectorAll('.screen video')[${i}].paused`))) fails.push(`clip ${i + 1} kept playing out of sight`);
    }
    if (clips) console.log(`${clips} clips: play in view, stop out of view`);
    await t.ev(`dispatchEvent(new Event('pagehide'))`); const kept = await t.ev(`JSON.parse(localStorage.getItem('numbers-go-up.v1')).n`); if (kept < b) fails.push('toy: not saved');
    await t.ev(`localStorage.setItem('numbers-go-up.v1','{broken')`); await t.close();
    t = await open(1440, 900, { label: 'damaged save' }); await t.ev(`localStorage.clear()`); await t.close();
    console.log(`toy: ${a} by keyboard, ${b} by pointer, saved`);
    // without JavaScript, and with reduced motion
    for (const [n, o] of [['nojs', { js: false }], ['reduced', { reduced: true }]]) { t = await open(1440, 900, { ...o, label: n }); await t.shot(path.join(SHOTS, `${n}-hero.jpg`)); if (o.reduced) { await t.ev(`scrollTo({top:document.querySelector('#ten-thousand-starlings').offsetTop+300,behavior:'instant'})`); await sleep(500); await t.shot(path.join(SHOTS, `${n}-starlings.jpg`)); const p = await t.ev(`[...document.querySelectorAll('video')].filter(v=>!v.paused).length`); if (p) fails.push('reduced motion: a clip is playing'); } else { const { cssContentSize: z } = await t.c('Page.getLayoutMetrics'); const { data } = await t.c('Page.captureScreenshot', { format: 'jpeg', quality: 80, captureBeyondViewport: true, clip: { x: 0, y: 0, width: z.width, height: z.height, scale: .4 } }); await fs.writeFile(path.join(SHOTS, 'nojs-long.jpg'), Buffer.from(data, 'base64')); } await t.close(); }
  }
} finally { ws.close(); chrome.kill(); srv.close(); srv.closeAllConnections(); await new Promise(r => chrome.once('exit', r)); await fs.rm(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }

/* links */
const html = await fs.readFile(path.join(dir, 'index.html'), 'utf8'), ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1])), ext = new Set();
for (const [, u] of html.matchAll(/\s(?:href|src|data-src)="([^"]+)"/g)) {
  if (u.startsWith('#')) { if (u.length > 1 && u !== '#top' && !ids.has(u.slice(1))) fails.push(`link: nothing has the id ${u}`); } else if (/^https?:/.test(u)) ext.add(u.replace(/&amp;/g, '&')); else if (!existsSync(path.join(dir, u))) fails.push(`link: missing file ${u}`);
}
if (!existsSync(path.join(dir, 'share.jpg'))) fails.push('missing share.jpg');
if (!DEV && /stand-in/i.test(html)) fails.push('a stand-in is in the published build');
if (!args.includes('--no-links') && !DEV) {
  const L = [...ext].filter(u => u !== 'https://nearbycoder.github.io/numbers-go-up/' && !u.endsWith('/numbers-go-up/share.jpg'));
  for (let i = 0; i < L.length; i += 6) await Promise.all(L.slice(i, i + 6).map(async u => { try { const r = await fetch(u, { method: 'HEAD', redirect: 'follow', signal: AbortSignal.timeout(20000) }); if (r.status >= 400 && r.status !== 403 && r.status !== 429) fails.push(`link: ${r.status} ${u}`); } catch (e) { fails.push(`link: ${u} did not answer (${e.name})`); } }));
  console.log(`${L.length} outside links tried`);
}
warns.push(...small);
for (const w of new Set(warns)) console.log('note  ' + w);
for (const f of new Set(fails)) console.log('FAIL  ' + f);
console.log(fails.length ? `\n${new Set(fails).size} problems. Screenshots in ${path.relative(ROOT, SHOTS)}/` : `\nNo problems. Screenshots in ${path.relative(ROOT, SHOTS)}/`);
process.exit(fails.length ? 1 : 0);
