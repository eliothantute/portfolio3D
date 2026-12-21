import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto('http://localhost:3017/', { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {});
await p.waitForTimeout(3000);
const r = await p.evaluate(async () => {
  await document.fonts.ready;
  const pick = (el, label) => { if (!el) return { label, missing: true }; const s = getComputedStyle(el); return { label, family: s.fontFamily, weight: s.fontWeight, size: s.fontSize, transform: s.textTransform, tracking: s.letterSpacing }; };
  const footer = document.querySelector('footer[aria-label="Contact"]');
  return [
    pick(document.querySelector('h1'), 'hero h1 (rôle)'),
    pick(document.querySelector('p.font-space-mono'), 'hero ELIOT LAB'),
    pick(document.querySelector('.font-lead'), 'texte des sections (font-lead)'),
    pick(footer?.querySelector('h2'), 'footer titre'),
    pick(footer?.querySelector('input'), 'footer champ input'),
    pick(footer?.querySelector('textarea'), 'footer textarea'),
    pick(footer?.querySelector('label, span'), 'footer libellé'),
    [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family + ' ' + f.weight).join(' | '),
  ];
});
console.log(JSON.stringify(r, null, 1));
const f = await p.$('footer[aria-label="Contact"]');
if (f) { await f.scrollIntoViewIfNeeded(); await p.waitForTimeout(2500); await f.screenshot({ path: 'probe/footer.png' }); }
await b.close();
