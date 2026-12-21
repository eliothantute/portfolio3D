import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] });
for (const [name, w, h] of [['desk', 1440, 900], ['mob', 390, 844]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => { const st = document.createElement('style'); st.textContent = 'aside[aria-label*="performance"],aside[aria-label*="Technical"]{display:none!important}'; document.addEventListener('DOMContentLoaded', () => document.head.appendChild(st)); });
  await p.goto('http://localhost:3017/', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(8000);
  await p.screenshot({ path: `probe/hero-${name}.png` });
  // Les cartes d'origine dans « Projets sélectionnés »
  const card = p.locator('a:has-text("Tous les projets ↗")').first();
  const top = await card.evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
  await p.evaluate((y) => window.scrollTo(0, y - innerHeight * 1.6), top);
  await p.waitForTimeout(1800);
  await p.screenshot({ path: `probe/cards-${name}.png` });
  console.log(name, 'erreurs :', errs.length ? errs.join(' | ') : 'aucune');
  await p.close();
}
await b.close();
