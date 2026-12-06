// Runs after `vite build` (client) and `vite build --ssr` (server bundle): writes one static HTML
// file per route with its real text and meta tags, plus sitemap.xml and robots.txt.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const ssrDir = join(root, 'dist-ssr');
const SITE_URL = 'https://eliotlab.fr';

const { render, PAGES } = await import(pathToFileURL(join(ssrDir, 'entry-server.js')).href);
const template = readFileSync(join(dist, 'index.html'), 'utf8');

for (const { path } of PAGES) {
  const { html, head } = await render(path);
  const page = template.replace('<!--app-head-->', head).replace('<!--app-html-->', html);
  const file = path === '/' ? join(dist, 'index.html') : join(dist, path.slice(1), 'index.html');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, page);
  console.log(`prerendered ${path} (${(page.length / 1024).toFixed(0)} kB)`);
}

// Anciennes adresses renommées : une petite page statique qui redirige aussitôt (fonctionne sur
// n'importe quel hébergeur, sans configuration serveur) et indique la nouvelle adresse aux moteurs.
const REDIRECTS = { '/lab': '/lab/aquarium', '/lab/flock': '/lab/whispers' };
for (const [from, to] of Object.entries(REDIRECTS)) {
  const file = join(dist, from.slice(1), 'index.html');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(
    file,
    `<!doctype html><meta charset="utf-8"><title>Redirection</title>` +
      `<link rel="canonical" href="${SITE_URL}${to}"><meta name="robots" content="noindex">` +
      `<meta http-equiv="refresh" content="0; url=${to}">` +
      `<script>location.replace(${JSON.stringify(to)} + location.search + location.hash)</script>` +
      `<a href="${to}">${SITE_URL}${to}</a>\n`
  );
  console.log(`redirect ${from} -> ${to}`);
}

const today = new Date().toISOString().slice(0, 10);
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${PAGES.map(({ path }) => `  <url><loc>${SITE_URL}${path}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`;
writeFileSync(join(dist, 'sitemap.xml'), sitemap);
writeFileSync(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);
rmSync(ssrDir, { recursive: true, force: true });
console.log(`sitemap.xml + robots.txt written (${PAGES.length} urls)`);
