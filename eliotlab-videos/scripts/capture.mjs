// Enregistre une page du portfolio en vertical 1080x1920 (screencast Chrome), puis la convertit en MP4 30 i/s.
// Usage : node scripts/capture.mjs <take>   (take = karma-clean | karma-write | aquarium | site)
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import ffmpeg from 'ffmpeg-static';

const ROOT = path.resolve(import.meta.dirname, '..');
const BASE = 'http://localhost:3017';
const W = 390, H = 693, DPR = 1080 / 390; // 1080 x 1920 en sortie

const HIDE_HUD = `aside[aria-label*="performance"], aside[aria-label*="Technical"], [class*="z-[10001]"], [class*="z-[10000]"] { display: none !important; }`;
// Ne garder que le canvas WebGL (et ce qu'on autorise avec .keep)
const ONLY_CANVAS = `body * { visibility: hidden !important; } canvas, canvas * { visibility: visible !important; }`;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Glissé du doigt (souris) en courbe douce entre deux points */
async function drag(page, from, to, ms = 900, steps = 40) {
  await page.mouse.move(from[0], from[1]);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const e = t * t * (3 - 2 * t);
    await page.mouse.move(from[0] + (to[0] - from[0]) * e, from[1] + (to[1] - from[1]) * e + Math.sin(t * Math.PI) * 30);
    await wait(ms / steps);
  }
}

const TAKES = {
  // Karma sans interface : intro, voyage, puis des gestes qui laissent des traces
  'karma-clean': {
    url: '/lab/karma',
    css: HIDE_HUD + ONLY_CANVAS,
    duration: 34000,
    async run(page) {
      await wait(16000); // citation + voyage vers le centre
      const taps = [[195, 330], [120, 420], [270, 300], [200, 470], [150, 260], [250, 420]];
      for (const [x, y] of taps) {
        await page.mouse.click(x, y);
        await wait(2600);
      }
    },
  },
  // Karma avec l'interface : trace, écrire, partir en fumée, partager
  'karma-write': {
    url: '/lab/karma',
    css: HIDE_HUD + ONLY_CANVAS + ` form, form * { visibility: visible !important; }`,
    duration: 40000,
    async run(page) {
      await wait(16000);
      await page.mouse.click(195, 330);
      await wait(4000);
      const name = page.locator('input').first();
      await name.waitFor({ state: 'visible', timeout: 8000 }).catch(() => {});
      await name.click({ timeout: 3000 }).catch(() => {});
      await name.pressSequentially('Eliot', { delay: 110, timeout: 5000 }).catch(() => {});
      await wait(500);
      const msg = page.locator('textarea').first();
      await msg.click({ timeout: 3000 }).catch(() => {});
      await msg.pressSequentially('Pour toi, une étoile qui ne s’éteint pas.', { delay: 70, timeout: 8000 }).catch(() => {});
      await wait(900);
      await page.locator('form button[type="submit"], form button').last().click({ timeout: 3000 }).catch(() => {});
      await wait(18000);
    },
  },
  aquarium: {
    url: '/lab/aquarium',
    css: HIDE_HUD + ` header, nav, a[href^="/lab"], a[href="/"] { visibility: hidden !important; }`,
    duration: 40000,
    async run(page) {
      await wait(5000);
      // Toucher l'eau
      await drag(page, [60, 330], [330, 360], 1400);
      await drag(page, [330, 420], [80, 380], 1400);
      await wait(1500);
      const pick = async (label) => {
        await page.evaluate((l) => document.querySelector(`button[aria-label="${l}"]`)?.click(), label);
        await wait(700);
      };
      for (const [label, xs] of [
        ['Bille jaune', [140, 250]],
        ['Bille bleue', [200, 120, 280]],
        ['Bille rouge', [170, 240]],
      ]) {
        await pick(label);
        for (const x of xs) {
          await page.mouse.click(x, 400);
          await wait(1300);
        }
        await wait(2500);
      }
      await drag(page, [80, 340], [320, 330], 1600);
      await wait(6000);
    },
  },
};

async function capture(takeName) {
  const take = TAKES[takeName];
  if (!take) throw new Error('take inconnue : ' + takeName);
  const dir = path.join(ROOT, 'footage', takeName);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });

  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--mute-audio'],
  });
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR, isMobile: false, hasTouch: false, locale: 'fr-FR' });
  await ctx.addInitScript((css) => {
    const s = document.createElement('style');
    s.textContent = css;
    document.addEventListener('DOMContentLoaded', () => document.head.appendChild(s));
  }, take.css);
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);

  const frames = [];
  let t0 = null;
  cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
    const ts = metadata.timestamp;
    if (t0 === null) t0 = ts;
    const file = path.join(dir, `f${String(frames.length).padStart(5, '0')}.jpg`);
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
    frames.push({ file, t: ts - t0 });
    await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });

  await page.goto(BASE + take.url, { waitUntil: 'domcontentloaded' });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1080, maxHeight: 1920, everyNthFrame: 1 });
  const started = Date.now();
  await take.run(page);
  const left = take.duration - (Date.now() - started);
  if (left > 0) await wait(left);
  await cdp.send('Page.stopScreencast');
  await browser.close();

  // Liste concat avec la durée réelle de chaque image -> vidéo 30 i/s constante
  const lines = [];
  for (let i = 0; i < frames.length; i++) {
    const d = i + 1 < frames.length ? frames[i + 1].t - frames[i].t : 1 / 30;
    lines.push(`file '${frames[i].file}'`, `duration ${Math.max(d, 0.001).toFixed(4)}`);
  }
  lines.push(`file '${frames[frames.length - 1].file}'`);
  const list = path.join(dir, 'list.txt');
  fs.writeFileSync(list, lines.join('\n'));
  const out = path.join(ROOT, 'footage', `${takeName}.mp4`);
  execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list,
    '-vf', 'fps=30,scale=1080:1920:flags=lanczos,setsar=1,format=yuv420p', '-c:v', 'libx264', '-crf', '14', '-preset', 'slow', out]);
  const span = frames.length ? frames[frames.length - 1].t : 0;
  console.log(`${takeName}: ${frames.length} images sur ${span.toFixed(1)} s (${(frames.length / span).toFixed(1)} i/s moyennes) -> ${out}`);
  fs.rmSync(dir, { recursive: true, force: true });
}

for (const t of process.argv.slice(2)) await capture(t);
