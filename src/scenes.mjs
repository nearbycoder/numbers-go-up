// Drawn at build time, so every scene is there without JavaScript.
const rnd = seed => () => ((seed = Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296;

function blob(r, seed, squash = 0.72, cx = 500, cy = 400) {
  const R = rnd(seed), ph = [R() * 6.28, R() * 6.28, R() * 6.28, R() * 6.28], n = 72, pts = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2;
    const k = 1 + .13 * Math.sin(2 * a + ph[0]) + .09 * Math.sin(3 * a + ph[1]) + .055 * Math.sin(5 * a + ph[2]) + .028 * Math.sin(9 * a + ph[3]);
    pts.push([cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * k * squash]);
  }
  let d = `M${pts.map(p => p.map(v => v.toFixed(0)).join(' ')).join('L')}Z`;
  return d;
}

export const scenes = {
  barn: () => `<svg class="shadow" viewBox="-500 -330 1000 660"><path d="M0-250C14-262 26-246 24-226 22-206 14-196 16-176 20-150 40-140 60-142 120-160 190-226 262-238 330-248 420-214 490-140 440-142 408-120 392-84 352-104 316-92 296-52 258-78 214-66 190-22 160-44 118-38 96 2 80-6 62 0 52 18 44 70 34 118 20 168 14 206 20 244 44 282 22 276 8 290 0 318-8 290-22 276-44 282-20 244-14 206-20 168-34 118-44 70-52 18-62 0-80-6-96 2-118-38-160-44-190-22-214-66-258-78-296-52-316-92-352-104-392-84-408-120-440-142-490-140-420-214-330-248-262-238-190-226-120-160-60-142-40-140-20-150-16-176-14-196-22-206-24-226-26-246-14-262 0-250Z"/></svg>`,
  drifts: () => `<div class="road"><span>keep clear</span></div><div class="cover"></div><div class="blade"><i></i><i></i><i></i><i></i><i></i></div>`,
  friday: () => `<div class="week">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map((d, i) => `<span style="--d:${i}">${d}</span>`).join('')}</div><div class="crane"><b></b></div>`,
  starlings: () => `<div class="marsh"></div><div class="sun"></div><canvas data-scene="flock"></canvas><svg class="reeds" viewBox="0 0 1600 160" preserveAspectRatio="none"><path d="${(() => { const R = rnd(77); let d = 'M0 160V120'; for (let x = 0; x < 1600; x += 9) { const h = 30 + R() * 70 + (R() > .93 ? 40 : 0), l = (R() - .5) * 22; d += `L${x} ${118 + R() * 12 | 0}L${(x + 4 + l) | 0} ${(150 - h) | 0}L${x + 7} ${118 + R() * 12 | 0}`; } return d + 'L1600 120V160Z'; })()}"/></svg>`,
  sea: () => `<div class="marks">${Array.from({ length: 11 }, (_, i) => `<span style="--m:${i}">${i ? i * 100 + ' m' : 'surface'}</span>`).join('')}</div><div class="water"><svg viewBox="0 0 1600 60" preserveAspectRatio="none"><path d="M0 60V26C100 6 200 6 300 26S500 46 600 26 800 6 900 26 1100 46 1200 26 1400 6 1600 26V60Z"/></svg></div>`,
  land: () => {
    const c = ['#0E5561', '#12717A', '#2B8F8C', '#171312', '#2C2521', '#3F4D28', '#587332', '#7A9A3E', '#5D5344', '#40342E', '#2A1F1B'];
    const r = [470, 432, 394, 356, 326, 296, 244, 190, 136, 92, 60];
    const flow = 'M512 372C540 410 520 440 556 474 588 506 572 540 612 572 640 596 640 640 668 700M500 372C452 398 460 430 416 452 380 470 384 500 350 520';
    return `<div class="isle">${c.map((f, i) => { const d = blob(r[i], i < 3 ? 9 : 14, .8, 500, 400 - i * 2); return `<svg viewBox="0 0 1000 800" style="--l:${i}" class="${i < 3 ? 'sea' : 'rock'}"><path fill="${f}" d="${d}"/>${i > 3 ? `<clipPath id="k${i}"><path d="${d}"/></clipPath><g clip-path="url(#k${i})" fill="none" stroke-linecap="round"><path d="${flow}" stroke="#8E2408" stroke-width="30"/><path d="${flow}" stroke="#FF5A1C" stroke-width="19"/><path d="${flow}" stroke="#FFC24A" stroke-width="7"/></g>` : ''}${i === 10 ? `<ellipse cx="506" cy="376" rx="36" ry="27" fill="#FF5A1C"/><ellipse cx="506" cy="376" rx="22" ry="15" fill="#FFD36B"/>` : ''}</svg>`; }).join('')}</div>`;
  },
  breath: () => `<div class="pipe"></div>`,
  round: () => `<canvas data-scene="orrery"></canvas>`,
};
