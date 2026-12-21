import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome' });
for (const [name, w, h] of [['desk', 1440, 900], ['mob', 390, 844]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:3017/contact', { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {});
  await p.waitForTimeout(1500);
  const addr = p.locator('footer address').first();
  await addr.scrollIntoViewIfNeeded(); await p.waitForTimeout(1200);
  const font = await addr.locator('span.font-anonymous').first().evaluate((el) => getComputedStyle(el).fontFamily + ' ' + getComputedStyle(el).fontWeight);
  await addr.screenshot({ path: `probe/contact-${name}.png` });
  console.log(name, '|', font, '| erreurs :', errs.length ? errs.join(' | ') : 'aucune');
  await p.close();
}
await b.close();
