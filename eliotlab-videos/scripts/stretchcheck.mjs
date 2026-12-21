import { chromium } from 'playwright';
const theme = process.argv[2] || 'dark';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const errs = [];
p.on('pageerror', (e) => errs.push(e.message));
await p.addInitScript(() => { const st = document.createElement('style'); st.textContent = 'aside[aria-label*="performance"],aside[aria-label*="Technical"]{display:none!important}'; document.addEventListener('DOMContentLoaded', () => document.head.appendChild(st)); });
await p.goto('http://localhost:3017/', { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(9000); // écran de chargement + 3D
if (theme === 'light') { await p.click('button[aria-label="Changer de thème"]').catch(() => {}); await p.waitForTimeout(1200); }
const box = await p.locator('span:has(> span[data-letter])').first().boundingBox();
console.log('titre', JSON.stringify(box));
const cy = box.y + box.height * 0.55;
const at = async (fx, name, wait = 700) => {
  const x = box.x + box.width * fx;
  await p.mouse.move(x, cy, { steps: 12 });
  await p.waitForTimeout(wait);
  await p.screenshot({ path: `probe/stretch-${theme}-${name}.png`, clip: { x: 0, y: box.y - 90, width: 1440, height: box.height + 180 } });
};
await p.mouse.move(700, 200); await p.waitForTimeout(500);
await p.screenshot({ path: `probe/stretch-${theme}-0-repos.png`, clip: { x: 0, y: box.y - 90, width: 1440, height: box.height + 180 } });
await at(0.18, '1-gauche');
await at(0.5, '2-centre');
await at(0.82, '3-droite');
await p.mouse.move(720, 120, { steps: 10 }); await p.waitForTimeout(1500);
await p.screenshot({ path: `probe/stretch-${theme}-4-retour.png`, clip: { x: 0, y: box.y - 90, width: 1440, height: box.height + 180 } });
console.log('erreurs page :', errs.length ? errs.join(' | ') : 'aucune');
await b.close();
