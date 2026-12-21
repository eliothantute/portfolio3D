import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto('http://localhost:3017/projets', { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {});
await p.waitForTimeout(1500);
// Fait défiler les carrousels et note toutes les images vues dans les cartes Chouquette et Disfocus
const seen = { chouquette: new Set(), disfocus: new Set() };
for (const id of ['chouquette', 'disfocus']) {
  const card = p.locator(`a[href="/projets/${id}"]`).first();
  await card.scrollIntoViewIfNeeded(); await p.waitForTimeout(500);
  for (let i = 0; i < 14; i++) {
    for (const src of await card.locator('img').evaluateAll((els) => els.map((e) => e.getAttribute('src')))) seen[id].add(src.split('/').pop().replace(/-[A-Za-z0-9_]{8}\./, '.'));
    await p.waitForTimeout(700);
  }
}
console.log('chouquette :', [...seen.chouquette].join(', '));
console.log('disfocus   :', [...seen.disfocus].join(', '));
console.log('erreurs :', errs.length ? errs.join(' | ') : 'aucune');
await b.close();
