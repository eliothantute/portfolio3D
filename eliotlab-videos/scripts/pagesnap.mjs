// Captures pleine page des pages principales (avant / après la migration)
import { chromium } from 'playwright';
const tag = process.argv[2];
const PAGES = ['/', '/projets', '/labo', '/offres', '/portrait', '/contact', '/projets/elora'];
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] });
const errs = [];
for (const [dev, w, h] of [['desk', 1440, 900], ['mob', 390, 844]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
  await ctx.addInitScript(() => { const st = document.createElement('style'); st.textContent = 'aside[aria-label*="performance"],aside[aria-label*="Technical"]{display:none!important}'; document.addEventListener('DOMContentLoaded', () => document.head.appendChild(st)); });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(`${dev} ${p.url()} : ${e.message}`));
  for (const path of PAGES) {
    await p.goto('http://localhost:3017' + path, { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {});
    await p.waitForTimeout(2500);
    // Défilement complet pour déclencher les apparitions
    const H = await p.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < H; y += h) { await p.evaluate((yy) => window.scrollTo(0, yy), y); await p.waitForTimeout(120); }
    await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(600);
    const name = path === '/' ? 'home' : path.slice(1).replace(/\//g, '-');
    await p.screenshot({ path: `probe/${tag}/${dev}-${name}.png`, fullPage: true });
  }
  await ctx.close();
}
console.log('erreurs :', errs.length ? errs.join('\n') : 'aucune');
await b.close();
