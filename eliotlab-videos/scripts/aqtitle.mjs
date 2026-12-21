import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.addInitScript(() => { const st = document.createElement('style'); st.textContent = 'aside[aria-label*="performance"],aside[aria-label*="Technical"]{display:none!important}'; document.addEventListener('DOMContentLoaded', () => document.head.appendChild(st)); });
await p.goto('http://localhost:3017/', { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(7000);
const H = await p.evaluate(() => document.documentElement.scrollHeight);
let best = null;
// On parcourt la page et on garde la position où le h2 « Aquarium » est le plus visible
for (let y = 0; y < H * 0.75; y += 120) {
  await p.evaluate((yy) => window.scrollTo(0, yy), y);
  await p.waitForTimeout(60);
  const score = await p.evaluate(() => {
    const h = [...document.querySelectorAll('h2')].find((e) => /aquarium/i.test(e.textContent || ''));
    if (!h) return -1;
    const r = h.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return -1;
    let o = 1, el = h;
    while (el) { const s = getComputedStyle(el); o *= parseFloat(s.opacity); if (s.visibility === 'hidden') return -1; el = el.parentElement; }
    return o;
  });
  if (score > 0.95 && !best) best = y;
}
if (best === null) { console.log('titre introuvable'); process.exit(0); }
await p.evaluate((yy) => window.scrollTo(0, yy + 600), best);
await p.waitForTimeout(2500);
const font = await p.evaluate(() => { const h = [...document.querySelectorAll('h2')].find((e) => /aquarium/i.test(e.textContent || '')); return getComputedStyle(h).fontFamily + ' | chargée : ' + document.fonts.check('700 64px "Anonymous Pro"'); });
console.log('position', best, '|', font);
await p.screenshot({ path: 'probe/aq-title.png' });
await b.close();
