// Rendu d'une vidéo : texte animé (overlay.html, image par image, fond transparent) posé sur le montage des rushes.
// Usage : node scripts/render.mjs karma [--preview]   (--preview : 540x960, plus rapide)
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import ffmpeg from 'ffmpeg-static';

const ROOT = path.resolve(import.meta.dirname, '..');
const FPS = 30;
const name = process.argv[2];
const preview = process.argv.includes('--preview');
const { default: cfg } = await import(path.join(ROOT, 'comp', 'projects', `${name}.mjs`));

// Durée totale = somme des plans moins les fondus
const FADE = cfg.fade ?? 0.6;
const total = cfg.clips.reduce((s, c) => s + (c.out - c.in), 0) - FADE * (cfg.clips.length - 1);
const nFrames = Math.round(total * FPS);
console.log(`${name} : ${total.toFixed(2)} s, ${nFrames} images`);

// 1. Le texte, image par image
const framesDir = path.join(ROOT, 'build', name, 'overlay');
fs.rmSync(framesDir, { recursive: true, force: true });
fs.mkdirSync(framesDir, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: preview ? 0.5 : 1 });
await page.goto('file://' + path.join(ROOT, 'comp', 'overlay.html'));
const fontOk = await page.evaluate((c) => window.setup(c), cfg.overlay);
if (!fontOk) { console.error('Typo introuvable : vérifiez fonts/EBGaramond-400.woff2'); process.exit(1); }
for (let i = 0; i < nFrames; i++) {
  await page.evaluate((t) => window.render(t), i / FPS);
  await page.screenshot({ path: path.join(framesDir, `o${String(i).padStart(5, '0')}.png`), omitBackground: true });
  if (i % 150 === 0) process.stdout.write(`  texte ${i}/${nFrames}\n`);
}
await browser.close();

// 2. Montage : chaque plan découpé, étalonné, puis enchaîné en fondu ; le texte par-dessus
const W = preview ? 540 : 1080, H = preview ? 960 : 1920;
const inputs = [];
const filters = [];
cfg.clips.forEach((c, i) => {
  inputs.push('-i', path.join(ROOT, c.src));
  const grade = c.grade ?? cfg.grade ?? '';
  filters.push(`[${i}:v]trim=${c.in}:${c.out},setpts=PTS-STARTPTS,fps=${FPS},scale=${W}:${H}:flags=lanczos,setsar=1${grade ? ',' + grade : ''},format=yuv420p[c${i}]`);
});
let last = 'c0';
let offset = cfg.clips[0].out - cfg.clips[0].in;
for (let i = 1; i < cfg.clips.length; i++) {
  offset -= FADE;
  filters.push(`[${last}][c${i}]xfade=transition=fade:duration=${FADE}:offset=${offset.toFixed(3)}[x${i}]`);
  last = `x${i}`;
  offset += cfg.clips[i].out - cfg.clips[i].in;
}
const ovIdx = cfg.clips.length;
inputs.push('-framerate', String(FPS), '-i', path.join(framesDir, 'o%05d.png'));
// Fondu au noir (ou au blanc) final
const endFade = cfg.endFadeColor ?? 'black';
filters.push(`[${ovIdx}:v]scale=${W}:${H},format=rgba[ov]`);
filters.push(`[${last}][ov]overlay=0:0:format=auto,fade=t=in:st=0:d=0.5:color=${endFade},fade=t=out:st=${(total - 0.6).toFixed(2)}:d=0.6:color=${endFade},format=yuv420p[out]`);

const outDir = path.join(ROOT, 'renders');
fs.mkdirSync(outDir, { recursive: true });
const out = path.join(outDir, `${name}${preview ? '-preview' : ''}.mp4`);
execFileSync(ffmpeg, ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', filters.join(';'), '-map', '[out]',
  '-t', total.toFixed(3), '-r', String(FPS), '-c:v', 'libx264', '-preset', preview ? 'veryfast' : 'slow', '-crf', preview ? '23' : '16',
  '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: 'inherit' });
console.log('->', out);
