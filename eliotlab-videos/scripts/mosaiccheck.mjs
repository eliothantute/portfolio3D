import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] });
for (const [name, w, h] of [['desk', 1440, 900], ['mob', 390, 844]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => { const st = document.createElement('style'); st.textContent = 'aside[aria-label*="performance"],aside[aria-label*="Technical"]{display:none!important}'; document.addEventListener('DOMContentLoaded', () => document.head.appendChild(st)); });
  await p.goto('http://localhost:3017/', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(7000);
  const label = p.locator('a:has-text("Tous les projets ↗")').first();
  const top = await label.evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
  const font = await label.evaluate((el) => getComputedStyle(el).fontFamily);
  for (let i = 0; i < 5; i++) {
    await p.evaluate((y) => window.scrollTo(0, y), top - 80 + i * h * 0.85);
    await p.waitForTimeout(1600);
    await p.screenshot({ path: `probe/mosaic-${name}-${i}.png` });
  }
  console.log(name, 'police du libellé :', font, '| erreurs :', errs.length ? errs.join(' | ') : 'aucune');
  await p.close();
}
await b.close();
