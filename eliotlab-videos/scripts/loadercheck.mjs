import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 140)); });
// Réseau ralenti : pour que le chargement dure et qu'on voie le sablier se vider
const cdp = await p.context().newCDPSession(p);
p.on('response', (r) => { if (r.status() === 404) errs.push('404 ' + r.url()); });
await p.goto('http://localhost:3017/', { waitUntil: 'commit' });
const t0 = Date.now();
for (const ms of [700, 1200, 1700, 2200, 2700, 3200]) {
  await p.waitForTimeout(ms - (Date.now() - t0));
  const pct = await p.evaluate(() => document.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow') ?? 'fini');
  await p.screenshot({ path: `probe/loader-${ms}.png`, clip: { x: 440, y: 180, width: 400, height: 440 } });
  console.log(ms, 'ms -> progression', pct);
}
console.log('erreurs :', errs.length ? errs.join(' | ') : 'aucune');
await b.close();
