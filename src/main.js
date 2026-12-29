const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/* ================= the counter =================
   One rule: a drum can be pushed once the number has reached it. Higher drums are heavier.
   The number never goes down. Saved in this browser only. */
const KEY = 'numbers-go-up.v1', FULL = 1e8;
const now_ = $('#now');
const drums = $$('.drum').sort((a, b) => a.dataset.k - b.dataset.k);     // ones first
const mini = $$('.mini a').reverse().map(a => $('b', a));
const say = $('#say'), zero = $('#zero');
let n = 0, laps = 0;
try { const s = JSON.parse(localStorage.getItem(KEY)); if (Number.isFinite(s?.n) && s.n >= 0 && s.n < FULL) { n = Math.floor(s.n); laps = Math.max(0, s.laps | 0); } } catch { /* private window */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ n, laps })); } catch { /* full or blocked */ } };
const digit = k => Math.floor(n / 10 ** k) % 10;
const D = drums.map((el, k) => ({ el, cyl: $('.cyl', el), at: still.matches ? digit(k) : digit(k) - 7 - k, to: digit(k), v: 0, wait: 0, lean: 0 }));

const WOKE = [
  'Push a drum. Hold it if you like.',
  'The tens drum woke up. It is worth ten of the last one.',
  'Hundreds. Slightly heavier.',
  'Thousands. It carries on if you stop, but slowly.',
  'Ten thousands. That is a lot of starlings.',
  'Hundred thousands. You are doing this instead of something else.',
  'Millions. Put your shoulder into it.',
  'The last drum. There is nothing to the left of this one.',
];
const reached = k => k === 0 || laps > 0 || n >= 10 ** k;
let top_ = 0;
const topDrum = () => { let k = 0; while (k < 7 && n >= 10 ** (k + 1)) k++; return k; };

function paint() {
  D.forEach((d, k) => { d.el.setAttribute('aria-disabled', String(!reached(k))); mini[k].textContent = digit(k); });
  zero.hidden = n < 100 && !laps && !undo;
}
function tell(t) { if (say.textContent !== t) say.textContent = t; }
function add(v, from = 0) {
  n += v;
  if (n >= FULL) { n -= FULL; laps++; tell(laps === 1 ? 'All the way round. That is the whole of this one. The eight below go a good deal further.' : `All the way round, ${laps} times.`); save(); }
  let c = 0;
  D.forEach((d, k) => { const t = digit(k), now = ((d.to % 10) + 10) % 10; if (t !== now) { d.to += (t - now + 10) % 10; d.wait = Math.max(0, k - from) * 55; c++; } });
  const t = topDrum(); if (t > top_ && !laps) tell(WOKE[t]); top_ = t;
  paint(); wake();
}
let undo = null;
function reset() {
  if (undo) { clearTimeout(undo.t); ({ n, laps } = undo); undo = null; zero.textContent = 'Back to zero'; D.forEach((d, k) => { d.at = ((d.at % 10) + 10) % 10; d.to = digit(k); }); top_ = topDrum(); tell('As it was.'); save(); paint(); wake(); return; }
  undo = { n, laps, t: setTimeout(() => { undo = null; zero.textContent = 'Back to zero'; paint(); }, 8000) }; zero.textContent = 'Undo';
  n = 0; laps = 0; top_ = 0; D.forEach(d => { d.at = ((d.at % 10) + 10) % 10; d.to = d.at > .5 ? 10 : 0; }); tell(WOKE[0]); save(); paint(); wake(); }
zero.addEventListener('click', reset);

const weight = k => 110 + k * 150;
let held = null;
function push(k) {
  const d = D[k];
  if (!reached(k)) { d.v += 3.4; tell('That one is still asleep. The number has to reach it first.'); wake(); return false; }
  if (d.busy) return true;
  d.busy = weight(k); d.full = d.busy; wake(); return true;
}
drums.forEach((el, k) => {
  const stop = () => { if (held === k) held = null; };
  el.addEventListener('pointerdown', e => { if (e.button) return; if (push(k)) held = k; });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) el.addEventListener(t, stop);
  el.addEventListener('keydown', e => { if (e.key !== ' ' && e.key !== 'Enter') return; e.preventDefault(); if (!e.repeat && push(k)) held = k; });
  el.addEventListener('keyup', stop);
  el.addEventListener('click', e => { if (e.detail === 0) push(k); });   // screen readers
  el.addEventListener('contextmenu', e => e.preventDefault());
  el.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !still.matches) { const r = el.getBoundingClientRect(); d_lean(k, (e.clientY - r.top) / r.height - .5); } });
  el.addEventListener('pointerleave', () => d_lean(k, 0));
});
function d_lean(k, v) { D[k].lean = v * -.22; wake(); }

let raf = 0, last = 0;
function wake() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(turn); } }
function turn(now) {
  const dt = Math.min(.034, (now - last) / 1000); last = now; let busy = false;
  D.forEach((d, k) => {
    let aim = d.to + d.lean;
    if (d.busy) {
      d.busy -= dt * 1000; busy = true;
      if (d.busy <= 0) { d.busy = 0; add(10 ** k, k); now_.textContent = `The number is ${n.toLocaleString('en-US')}.`; d.v += 2; if (held === k) push(k); }
      else aim += .42 * (1 - d.busy / d.full);
    }
    if (d.wait > 0) { d.wait -= dt * 1000; busy = true; aim = d.at; }
    if (still.matches) { d.at = d.to; d.v = 0; }
    else { const pull = clamp(aim - d.at, -1, 1); d.v += (pull * 420 - d.v * 26) * dt; d.at += d.v * dt; }
    if (Math.abs(d.v) > .002 || Math.abs(aim - d.at) > .001) busy = true; else if (!d.busy) { d.at = aim; }
    d.cyl.style.setProperty('--a', (((d.at % 10) + 10) % 10 * 36).toFixed(2) + 'deg');
  });
  raf = busy ? requestAnimationFrame(turn) : 0;
}
top_ = topDrum(); paint(); if (n) tell(`Welcome back. It was at ${n.toLocaleString('en-US')} and it still is.`);
wake();
setInterval(() => { if (!document.hidden) add(1); }, 1000);
setInterval(save, 4000); addEventListener('pagehide', save); document.addEventListener('visibilitychange', () => { held = null; if (document.hidden) save(); });
setTimeout(() => { if (n < 10) tell(WOKE[0]); }, 2600);

/* ================= picker ================= */
const picks = $$('[data-pick]'), cyl = $('.anscyl');
let turnTo = +cyl.dataset.first; const FIRST = turnTo;
const light = i => $$('.spot').forEach(s => s.classList.toggle('lit', +s.dataset.spot === i));
light(FIRST);
picks.forEach(a => {
  a.setAttribute('role', 'button');
  const on = e => {
    e.preventDefault(); const i = +a.dataset.pick;
    let diff = (i - turnTo) % 8; if (diff <= 0) diff += 8; if (i !== ((turnTo % 8) + 8) % 8) turnTo += diff;
    cyl.style.setProperty('--a', turnTo * 45 + 'deg');
    picks.forEach(p => p.setAttribute('aria-pressed', String(p === a)));
    $$('[data-ans]').forEach(x => { x.hidden = +x.dataset.ans !== i; });
    light(i);
  };
  a.addEventListener('click', on); a.addEventListener('keydown', e => { if (e.key === ' ') on(e); });
  a.setAttribute('aria-pressed', String(+a.dataset.pick === FIRST));
});

/* ================= each game's own number ================= */
const games = $$('.game').map(el => ({ el, i: +el.dataset.i, g: JSON.parse($('.gauge', el).dataset.gauge), num: $('.gnum', el), box: $('.gauge', el), val: $('.gval', el), p: -1, txt: '' }));
const comma = v => Math.round(v).toLocaleString('en-US');
function reading(g, p) {
  const v = g.log ? g.from * (g.to / g.from) ** p : g.from + (g.to - g.from) * p;
  if (!g.metres) return [comma(v), ''];
  if (v < .01) return [(v * 1000).toFixed(0), 'mm']; if (v < 1) return v < .1 ? [(v * 1000).toFixed(0), 'mm'] : [(v * 100).toFixed(0), 'cm'];
  return v < 1000 ? [v < 10 ? v.toFixed(1) : v.toFixed(0), 'm'] : [comma(v / 1000), 'km'];
}
games.forEach(o => {
  const end = reading(o.g, o.g.to < o.g.from ? 0 : 1);
  o.wide = end[0].length; o.num.textContent = '';
  const first = reading(o.g, 0)[0]; o.num.innerHTML = [...first].map(c => `<i${/\d/.test(c) ? '' : ' class="c"'}>${c}</i>`).join('');
  o.unit = document.createElement('span'); o.unit.className = 'gunit'; if (o.g.metres) o.val.append(o.unit);
});
const pick = $('#pick');
function measure() {
  const vh = innerHeight; let cur = -1;
  pick.classList.toggle('stick', pick.getBoundingClientRect().top < vh * .55);   // the answer bar must not cover the first screen
  for (const o of games) {
    const r = o.el.getBoundingClientRect();
    if (r.top < vh * .5 && r.bottom > vh * .5) cur = o.i;
    if (r.bottom < -vh * .3 || r.top > vh * 1.3) { o.near = false; continue; }
    o.near = true;
    const p = still.matches ? 1 : clamp((vh * .7 - r.top) / (r.height - vh * .35));
    // the number has its own clock: it starts as it comes into view and is done well before it leaves
    const gr = o.box.getBoundingClientRect(), q = still.matches ? 1 : clamp((vh * .94 - gr.bottom) / (vh * .36));
    if (Math.abs(p - o.p) < .0004 && q === o.q) continue;
    o.p = p; o.q = q; o.el.style.setProperty('--p', p.toFixed(4));
    if (o.i === 2) o.el.style.setProperty('--swing', (Math.cos(p * 13) * 34 * (1 - p * .25)).toFixed(2) + 'deg');
    const [t, u] = reading(o.g, q);
    if (t !== o.txt) { o.txt = t; o.num.innerHTML = [...t].map(c => `<i${/\d/.test(c) ? '' : ' class="c"'}>${c}</i>`).join(''); }
    o.unit.textContent = u;
  }
  if (cur !== measure.cur) { measure.cur = cur; $$('.mini a').forEach((a, i) => { if (i === cur) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }); }
}
let queued = false;
const ask = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; measure(); }); } };
addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); addEventListener('load', ask); measure();

/* ================= clips: play only while you can see them ================= */
const quiet = still.matches || navigator.connection?.saveData;
const watch = new IntersectionObserver(es => es.forEach(({ target: v, isIntersecting }) => {
  if (isIntersecting && !v.dataset.stopped) v.play().catch(e => { if (e.name === 'NotAllowedError') v.dataset.stopped = '1'; }); else v.pause();
}), { threshold: .35 });
$$('.screen video').forEach(v => {
  const b = v.parentElement.querySelector('.pause'), label = () => { b.textContent = v.paused ? 'Play clip' : 'Pause clip'; };
  v.controls = false; v.muted = true; b.hidden = false; if (quiet) v.dataset.stopped = '1';
  v.addEventListener('playing', () => { v.classList.add('on'); label(); }); v.addEventListener('pause', label); label();
  v.addEventListener('error', () => { b.hidden = true; v.classList.remove('on'); });
  b.addEventListener('click', () => { if (v.paused) { delete v.dataset.stopped; v.play(); } else { v.dataset.stopped = '1'; v.pause(); } });
  watch.observe(v);
});

/* ================= downloads: yours first ================= */
const ua = navigator.userAgent, plat = navigator.userAgentData?.platform || '';
const ios = /iPhone|iPad|iPod/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1);
const mine = ios ? '' : /Android/i.test(ua) ? 'android' : /Win/i.test(plat || ua) ? 'windows' : /mac/i.test(plat || ua) ? 'mac' : /Linux|X11/i.test(plat || ua) ? 'linux' : '';
if (ios) document.documentElement.classList.add('ios-device');
if (mine) $$(`[data-os="${mine}"]`).forEach(li => { li.classList.add('mine'); li.parentElement.prepend(li); if (li.tagName === 'LI' && !li.closest('.shelf')) li.firstChild.firstChild.textContent = 'Download for ' + li.firstChild.firstChild.textContent; });

/* ================= before and after ================= */
const bas = $$('.ba'), tabs = $$('[data-tech]');
bas.forEach((f, i) => {
  if (!i) f.classList.add('show');
  const box = $('.ba-pics', f), r = Object.assign(document.createElement('input'), { type: 'range', min: 0, max: 100, value: 50 });
  r.setAttribute('aria-label', `${$('strong', f).textContent}: drag to compare off and on`);
  r.addEventListener('input', () => box.style.setProperty('--x', r.value + '%')); const g = document.createElement('span'); g.className = 'grip'; g.textContent = '‹ ›'; box.append(g, r);
});
tabs.forEach((a, i) => {
  a.setAttribute('role', 'button'); a.setAttribute('aria-pressed', String(!i));
  const on = e => { e.preventDefault(); bas.forEach(f => f.classList.toggle('show', f.dataset.n === a.dataset.tech)); tabs.forEach(t => t.setAttribute('aria-pressed', String(t === a))); };
  a.addEventListener('click', on); a.addEventListener('keydown', e => { if (e.key === ' ') on(e); });
});

/* ================= drawn scenes ================= */
const small = innerWidth < 900;
function canvas(c, o) {
  const x = c.getContext('2d'); let w = 0, h = 0;
  const fit = () => { const d = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.25), r = c.getBoundingClientRect(); w = r.width; h = r.height; c.width = w * d; c.height = h * d; x.setTransform(d, 0, 0, d, 0, 0); };
  new ResizeObserver(() => { fit(); if (still.matches) o.draw(x, w, h, 0, 1); }).observe(c); fit();
  return dt => o.draw(x, w, h, dt, games[o.i].p);
}
const flock = {
  i: 3, b: null, t: 0, mx: null, my: 0,
  draw(x, w, h, dt, p) {
    const N = small ? 420 : 1300;
    if (!this.b) { this.b = Array.from({ length: N }, () => ({ x: w * (.2 + Math.random() * .5), y: h * (.06 + Math.random() * .2), vx: 60, vy: 0, a: Math.random() * 6.28, s: .6 + Math.random() * .8, o: Math.random() })); }
    this.t += dt; const t = this.t, live = Math.max(1, Math.floor(N * Math.pow(clamp(p * 1.15), 1.6)));
    const top = small ? .15 : .2;
    const lx = this.mx ?? w * (.5 + .34 * Math.sin(t * .31)), ly = this.my && this.mx != null ? this.my : h * (top + .1 * Math.sin(t * .47 + 1));
    x.clearRect(0, 0, w, h); x.fillStyle = '#1A0B28'; x.beginPath();
    const steps = dt ? 1 : 0;
    for (let i = 0; i < live; i++) {
      const b = this.b[i];
      if (steps) {
        // each bird keeps its own place in a slowly folding sheet that chases the leader
        const u = b.o * 6.283, R = (small ? 70 : 170) * (.35 + b.s * .75), f = Math.sin(t * .8 + u * 2) * .6 + 1;
        const tx = lx + Math.cos(b.a + t * .45) * R * 1.9 * f, ty = ly + Math.sin(b.a * 2 + t * .7) * R * .62 + Math.cos(u + t) * R * .3;
        const k = 1.5 + b.s; b.vx += (tx - b.x) * k * dt; b.vy += (ty - b.y) * k * dt;
        const v = Math.hypot(b.vx, b.vy), m = 320; if (v > m) { b.vx *= m / v; b.vy *= m / v; } b.vx *= 1 - .7 * dt; b.vy *= 1 - .7 * dt;
        b.x += b.vx * dt; b.y += b.vy * dt;
      }
      const v = Math.hypot(b.vx, b.vy) || 1, cx = b.vx / v, cy = b.vy / v, s = (small ? 2.8 : 5) * b.s + 1.4, q = s * (.5 + .45 * Math.sin(t * 13 + i));
      x.moveTo(b.x + cx * s, b.y + cy * s); x.lineTo(b.x - cx * s - cy * q, b.y - cy * s + cx * q); x.lineTo(b.x - cx * s * .3, b.y - cy * s * .3); x.lineTo(b.x - cx * s + cy * q, b.y - cy * s - cx * q);
    }
    x.fill();
  },
};
const orrery = {
  i: 7, t: 40,
  c: Array.from({ length: 26 }, (_, i) => ({ a: .16 + ((i * 37) % 26) / 26 * .62, e: .25 + ((i * 17) % 23) / 23 * .5, w: i * 2.39996, m: i * 1.7 })),
  draw(x, w, h, dt, p) {
    this.t += dt; const S = small ? w * 1.1 : w * .5, cx = w * (small ? .6 : .7), cy = small ? w * .62 : w * .31;
    x.clearRect(0, 0, w, h); x.lineWidth = 1.5; x.strokeStyle = '#DDAA4B66';
    for (let k = 1; k < 6; k++) { x.beginPath(); x.arc(cx, cy, S * k * .15, 0, 7); x.stroke(); }
    x.strokeStyle = '#DDAA4B99'; for (let k = 0; k < 180; k++) { const a = k / 180 * 6.2832, r0 = S * .75, r1 = r0 + (k % 5 ? 7 : 16); x.beginPath(); x.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); x.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); x.stroke(); }
    for (let k = 1; k < 6; k++) { const a = this.t * .5 / k ** 1.5 + k * 2, r = S * k * .15; x.fillStyle = ['#C96F4A', '#7FB8A8', '#E8D9A8', '#B2543A', '#8FA6C9'][k - 1]; x.beginPath(); x.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, [7, 11, 9, 22, 16][k - 1] * (small ? .6 : 1), 0, 7); x.fill(); }
    x.fillStyle = '#FFE7A8'; x.beginPath(); x.arc(cx, cy, small ? 13 : 24, 0, 7); x.fill();
    const live = 1 + Math.floor(clamp(p * 1.1) * 25);
    for (let i = 0; i < live; i++) {
      const c = this.c[i], a = S * c.a, b = a * Math.sqrt(1 - c.e * c.e), M = this.t * .22 / c.a ** 1.5 + c.m, at = m => {
        let E = m; for (let j = 0; j < 4; j++) E = m + c.e * Math.sin(E);
        const X = a * (Math.cos(E) - c.e), Y = b * Math.sin(E); return [cx + X * Math.cos(c.w) - Y * Math.sin(c.w), cy + X * Math.sin(c.w) + Y * Math.cos(c.w)];
      };
      let q = at(M); const len = 34;
      for (let j = 1; j <= len; j++) { const r = at(M - j * .045); x.strokeStyle = `rgba(214,242,232,${(.75 * (1 - j / len)).toFixed(3)})`; x.lineWidth = 3.4 * (1 - j / len) + .4; x.beginPath(); x.moveTo(q[0], q[1]); x.lineTo(r[0], r[1]); x.stroke(); q = r; }
      const hd = at(M); x.fillStyle = '#F2FFFA'; x.beginPath(); x.arc(hd[0], hd[1], 3.6, 0, 7); x.fill();
    }
  },
};
const run = { 3: canvas($('[data-scene=flock]'), flock), 7: canvas($('[data-scene=orrery]'), orrery) };
const sky = games[3].el;
sky.addEventListener('pointermove', e => { const r = sky.getBoundingClientRect(); flock.mx = e.clientX - r.left; flock.my = e.clientY - r.top; });
sky.addEventListener('pointerleave', () => { flock.mx = null; });
if (still.matches) { for (let i = 0; i < 240; i++) flock.draw({ clearRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, fill() {} }, sky.clientWidth, sky.clientHeight, .016, 1); Object.values(run).forEach(f => f(0)); }
else { let t0 = 0; const loop = t => { const dt = Math.min(.04, (t - t0) / 1000); t0 = t; if (!document.hidden) for (const i in run) if (games[i].near) run[i](dt); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
