import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] });
const shots = [
  { name: 'desk-top', w: 1440, h: 900, url: '/', scroll: 0 },
  { name: 'desk-scrolled', w: 1440, h: 900, url: '/', scroll: 1600 },
  { name: 'desk-projets', w: 1440, h: 900, url: '/projets', scroll: 0 },
  { name: 'desk-dark-scrolled', w: 1440, h: 900, url: '/projets', scroll: 900, dark: true },
  { name: 'tablet', w: 820, h: 1000, url: '/labo', scroll: 400 },
  { name: 'mobile', w: 390, h: 800, url: '/', scroll: 1200 },
  { name: 'karma-desk', w: 1440, h: 900, url: '/lab/karma', scroll: 0, tall: 260 },
  { name: 'karma-mobile', w: 390, h: 800, url: '/lab/karma', scroll: 0, tall: 330 },
];
for (const s of shots) {
  const p = await b.newPage({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: 2 });
  await p.addInitScript(() => { const st = document.createElement('style'); st.textContent = 'aside[aria-label*="performance"],aside[aria-label*="Technical"]{display:none!important}'; document.addEventListener('DOMContentLoaded', () => document.head.appendChild(st)); });
  await p.goto('http://localhost:3017' + s.url, { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {});
  if (s.dark) { await p.click('button[aria-label="Changer de thème"]').catch(() => {}); }
  await p.waitForTimeout(1500);
  await p.evaluate((y) => window.scrollTo(0, y), s.scroll);
  await p.waitForTimeout(1800);
  await p.screenshot({ path: `probe/nav-${s.name}.png`, clip: { x: 0, y: 0, width: s.w, height: s.tall || 110 } });
  await p.close();
}
await b.close();
