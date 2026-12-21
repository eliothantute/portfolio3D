import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const errs = [];
p.on('pageerror', (e) => errs.push(e.message));
await p.addInitScript(() => { const st = document.createElement('style'); st.textContent = 'aside[aria-label*="performance"],aside[aria-label*="Technical"]{display:none!important}'; document.addEventListener('DOMContentLoaded', () => document.head.appendChild(st)); });
await p.goto('http://localhost:3017/', { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(9000);
const box = await p.locator('span:has(> span > span[data-glyph])').first().boundingBox();
const clip = { x: 0, y: box.y - 60, width: 1440, height: box.height + 120 };
await p.mouse.move(700, 150); await p.waitForTimeout(600);
await p.screenshot({ path: 'probe/slice-0-repos.png', clip });
// Entrée : rafale pendant le clignotement
await p.mouse.move(box.x + box.width * 0.62, box.y + box.height * 0.55);
for (let i = 0; i < 6; i++) { await p.screenshot({ path: `probe/slice-f${i}.png`, clip }); await p.waitForTimeout(40); }
await p.waitForTimeout(700);
await p.screenshot({ path: 'probe/slice-1-pose.png', clip });
await p.mouse.move(box.x + box.width * 0.15, box.y + box.height * 0.55, { steps: 15 }); await p.waitForTimeout(500);
await p.screenshot({ path: 'probe/slice-2-gauche.png', clip });
await p.mouse.move(700, 150, { steps: 6 }); await p.waitForTimeout(1200);
await p.screenshot({ path: 'probe/slice-3-retour.png', clip });
console.log('erreurs page :', errs.length ? errs.join(' | ') : 'aucune');
await b.close();
