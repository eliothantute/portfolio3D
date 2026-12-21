import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.addInitScript(() => { const st = document.createElement('style'); st.textContent = 'aside[aria-label*="performance"],aside[aria-label*="Technical"]{display:none!important}'; document.addEventListener('DOMContentLoaded', () => document.head.appendChild(st)); });
await p.goto('http://localhost:3017/contact', { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {});
await p.waitForTimeout(1500);
await p.evaluate(() => window.scrollTo(0, 600)); await p.waitForTimeout(500);
const run = async (label, prefix) => {
  await p.click(`header nav a:has-text("${label}")`);
  for (let i = 0; i < 16; i++) { await p.screenshot({ path: `probe/${prefix}${String(i).padStart(2, '0')}.png` }); await p.waitForTimeout(120); }
  await p.waitForTimeout(800);
  console.log(label, '-> url', new URL(p.url()).pathname, '| titre', await p.title(), '| scrollY', await p.evaluate(() => window.scrollY));
};
await run('Projets', 't');
await run('Portrait', 'u');
console.log('erreurs :', errs.length ? errs.join(' | ') : 'aucune');
await b.close();
