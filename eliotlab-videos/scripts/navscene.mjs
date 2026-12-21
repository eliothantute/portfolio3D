import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.addInitScript(() => { const st = document.createElement('style'); st.textContent = 'aside[aria-label*="performance"],aside[aria-label*="Technical"]{display:none!important}'; document.addEventListener('DOMContentLoaded', () => document.head.appendChild(st)); });
await p.goto('http://localhost:3017/', { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(8000);
const sec = await p.evaluate(() => { const r = document.querySelector('[data-nav-clear]').getBoundingClientRect(); return { top: r.top + scrollY, h: r.height }; });
const shots = [['1-hero', 400], ['2-scene-debut', sec.top + sec.h * 0.15], ['3-scene-milieu', sec.top + sec.h * 0.5], ['4-scene-fin', sec.top + sec.h * 0.8], ['5-projets', sec.top + sec.h + 1500]];
for (const [n, y] of shots) {
  await p.evaluate((yy) => window.scrollTo(0, yy), y); await p.waitForTimeout(1500);
  const st = await p.evaluate(() => { const h = document.querySelector('header[data-site-nav]'); const s = getComputedStyle(h); return `fond ${s.backgroundColor} | bordure ${s.borderBottomWidth} | texte ${s.color}`; });
  console.log(n, '|', st);
  await p.screenshot({ path: `probe/navscene-${n}.png`, clip: { x: 0, y: 0, width: 1440, height: 140 } });
}
console.log('erreurs :', errs.length ? errs.join(' | ') : 'aucune');
await b.close();
