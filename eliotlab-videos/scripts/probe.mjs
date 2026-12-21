import { chromium } from 'playwright';
const base = 'http://localhost:3017';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 693 }, deviceScaleFactor: 2.77, isMobile: true, hasTouch: true, reducedMotion: 'no-preference' });
const page = await ctx.newPage();
page.on('console', m => { if (m.type() === 'error') console.log('ERR', m.text().slice(0, 160)); });
for (const p of process.argv.slice(2)) {
  await page.goto(base + p, { waitUntil: 'networkidle', timeout: 60000 }).catch(e => console.log('goto', e.message));
  await page.waitForTimeout(6000);
  const name = p.replace(/\//g, '_') || '_home';
  await page.screenshot({ path: `${process.env.HOME}/Desktop/eliotlab-videos/probe/${name}.jpg`, quality: 70 });
  console.log('shot', p, await page.evaluate(() => document.title));
}
await browser.close();
