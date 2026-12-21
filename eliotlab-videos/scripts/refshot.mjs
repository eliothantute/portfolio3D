import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome' });
for (const [name, w, h] of [['desk', 1440, 900], ['mob', 390, 844]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto('https://rec.framer.photos/', { waitUntil: 'networkidle', timeout: 60000 }).catch((e) => console.log('goto', e.message));
  await p.waitForTimeout(2500);
  // Défilement progressif pour déclencher les apparitions et le chargement des images
  const H = await p.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < H; y += h * 0.6) { await p.evaluate((yy) => window.scrollTo(0, yy), y); await p.waitForTimeout(350); }
  await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(800);
  await p.screenshot({ path: `ref/rec/${name}-full.png`, fullPage: true });
  for (let i = 0; i < 4; i++) { await p.evaluate((yy) => window.scrollTo(0, yy), i * h); await p.waitForTimeout(700); await p.screenshot({ path: `ref/rec/${name}-v${i}.png` }); }
  if (name === 'desk') {
    const info = await p.evaluate(() => {
      const out = new Set();
      document.querySelectorAll('h1,h2,h3,p,a,span').forEach((el) => {
        const s = getComputedStyle(el); const t = (el.textContent || '').trim().slice(0, 40);
        if (t && el.children.length === 0) out.add(`${s.fontFamily.split(',')[0]} | ${s.fontSize} | ${s.fontWeight} | ${s.letterSpacing} | ${s.textTransform} | ${t}`);
      });
      return [...out].slice(0, 60);
    });
    console.log(info.join('\n'));
    console.log('hauteur page', H);
  }
  await p.close();
}
await b.close();
