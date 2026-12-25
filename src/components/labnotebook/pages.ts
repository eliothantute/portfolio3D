import * as THREE from 'three';
import { DEMOS, DEMO_PITCH } from '../LabDemos';
import { Language } from '../../types';

/**
 * Pages du « carnet de labo » (transition Projets → Labo de l'accueil), dessinées en canvas : pas d'image à produire,
 * textes traduits, et les vraies polices du site (Space Mono, JetBrains Mono, Newsreader).
 *
 * Une page = un canvas au format du carnet (B5 : 0,19 × 0,253 m). Le haut du canvas = le haut de la page.
 */
export const BOOK = { W: 0.19, D: 0.253 } as const;
export const PW = 1024;
export const PH = Math.round((PW * BOOK.D) / BOOK.W); // 1363

const PAPER = '#f4f1e8';
const INK = '#141416';
const MUTED = '#77736b';
const LINE = 'rgba(70, 110, 170, 0.20)';
const MARGIN = 'rgba(205, 75, 60, 0.38)';
const TAPE = 'rgba(232, 222, 190, 0.82)';
const ACCENT = '#10b981';

const MONO = '"JetBrains Mono", ui-monospace, monospace';
const TITLE = '"Space Mono", ui-monospace, monospace';
const SERIF = 'Newsreader, Georgia, serif';

/** Cadre de la photo (vidéo) de la page « N°01 » : la scène y pose la vidéo de Whispers, en 16:9. */
export const PHOTO = { x: 112, y: 380, w: 800, h: 450 } as const;

type Ctx = CanvasRenderingContext2D;

function sheet(): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = PW;
  c.height = PH;
  const g = c.getContext('2d')!;
  g.fillStyle = PAPER;
  g.fillRect(0, 0, PW, PH);
  // réglure du carnet (bleu pâle) + marge rouge, comme un vrai Campus
  g.strokeStyle = LINE;
  g.lineWidth = 2;
  for (let y = 170; y < PH - 40; y += 46) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(PW, y);
    g.stroke();
  }
  g.strokeStyle = MARGIN;
  g.beginPath();
  g.moveTo(88, 0);
  g.lineTo(88, PH);
  g.stroke();
  return [c, g];
}

function text(g: Ctx, s: string, x: number, y: number, font: string, color = INK, spacing = 0) {
  g.font = font;
  g.fillStyle = color;
  g.textBaseline = 'alphabetic';
  // interlettrage (canvas récent) ; sinon le texte reste lisible sans
  (g as Ctx & { letterSpacing?: string }).letterSpacing = `${spacing}px`;
  g.fillText(s, x, y);
  (g as Ctx & { letterSpacing?: string }).letterSpacing = '0px';
}

function wrap(g: Ctx, s: string, x: number, y: number, maxW: number, lh: number, font: string, color = INK) {
  g.font = font;
  g.fillStyle = color;
  let line = '';
  for (const word of s.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (g.measureText(next).width > maxW && line) {
      g.fillText(line, x, y);
      line = word;
      y += lh;
    } else line = next;
  }
  if (line) g.fillText(line, x, y);
  return y;
}

function tape(g: Ctx, cx: number, cy: number, angle: number) {
  g.save();
  g.translate(cx, cy);
  g.rotate(angle);
  g.fillStyle = TAPE;
  g.fillRect(-70, -22, 140, 44);
  g.restore();
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement | null>((ok) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => ok(img);
    img.onerror = () => ok(null);
    img.src = src;
  });
}

/** Photo collée de travers, bord blanc + deux morceaux de scotch. */
function photo(g: Ctx, img: HTMLImageElement | null, cx: number, cy: number, w: number, angle: number) {
  const h = (w * 9) / 16;
  g.save();
  g.translate(cx, cy);
  g.rotate(angle);
  g.shadowColor = 'rgba(0,0,0,0.18)';
  g.shadowBlur = 24;
  g.shadowOffsetY = 10;
  g.fillStyle = '#ffffff';
  g.fillRect(-w / 2 - 18, -h / 2 - 18, w + 36, h + 36);
  g.shadowColor = 'transparent';
  if (img) g.drawImage(img, -w / 2, -h / 2, w, h);
  else {
    g.fillStyle = '#1b1c20';
    g.fillRect(-w / 2, -h / 2, w, h);
  }
  g.restore();
  tape(g, cx - w / 2 + 40, cy - h / 2 - 6, -0.5 + angle);
  tape(g, cx + w / 2 - 40, cy - h / 2 - 6, 0.45 + angle);
}

function header(g: Ctx, n: string, title: string) {
  text(g, n, 112, 250, `700 150px ${TITLE}`, INK, -4);
  g.fillStyle = ACCENT;
  g.beginPath();
  g.arc(124, 300, 9, 0, Math.PI * 2);
  g.fill();
  text(g, title.toUpperCase(), 146, 312, `700 40px ${TITLE}`, INK, 6);
}

function tex(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export type BookPages = {
  /** dos de la couverture (page de gauche une fois le carnet ouvert) */
  coverBack: THREE.Texture;
  /** feuillet 1 : recto « N°03 Karma », verso blanc annoté */
  leaf1Front: THREE.Texture;
  leaf1Back: THREE.Texture;
  /** feuillet 2 : recto « N°02 Aquarium », verso = sommaire (page de gauche à la fin) */
  leaf2Front: THREE.Texture;
  leaf2Back: THREE.Texture;
  /** page du dessous : « N°01 Whispers », avec un cadre vide où la scène pose la vidéo */
  base: THREE.Texture;
};

export async function drawPages(lang: Language): Promise<BookPages> {
  const fr = lang === 'fr';
  // les polices du site doivent être prêtes avant de dessiner (sinon le canvas prend la police par défaut)
  await Promise.all(
    [`700 40px ${TITLE}`, `400 30px ${MONO}`, `italic 300 40px ${SERIF}`].map((f) => document.fonts.load(f).catch(() => null))
  );
  const [karma, aquarium] = await Promise.all([loadImage('/video/lab/karma-poster.jpg'), loadImage('/video/lab/aquarium-poster.jpg')]);
  const pitch = DEMO_PITCH[fr ? 'fr' : 'en'];
  const stack = (id: string) => DEMOS.find((d) => d.id === id)?.stack.join('  ·  ') ?? '';

  // dos de couverture : la page de garde du carnet
  const [c0, g0] = sheet();
  text(g0, fr ? 'ELIOT LAB — LE LABO' : 'ELIOT LAB — THE LAB', 112, 150, `500 26px ${MONO}`, MUTED, 6);
  text(g0, fr ? 'Carnet' : 'Lab', 112, 420, `italic 300 150px ${SERIF}`);
  text(g0, fr ? "d'expériences" : 'notebook', 112, 560, `italic 300 150px ${SERIF}`);
  wrap(
    g0,
    fr
      ? 'Shaders, simulations, scènes 3D : ce que le web sait faire quand on le pousse un peu.'
      : 'Shaders, simulations, 3D scenes: what the web can do when you push it a little.',
    112,
    720,
    800,
    46,
    `400 32px ${MONO}`
  );
  text(g0, '→', 112, PH - 120, `400 60px ${MONO}`, ACCENT);

  // feuillet 1 : Karma
  const [c1, g1] = sheet();
  header(g1, 'N°03', 'Karma');
  photo(g1, karma, PW / 2 + 10, 640, 760, -0.035);
  wrap(g1, pitch.karma, 112, 1000, 800, 52, `italic 300 42px ${SERIF}`);
  text(g1, stack('karma'), 112, PH - 90, `500 24px ${MONO}`, MUTED, 2);
  const [c1b, g1b] = sheet();
  text(g1b, fr ? 'à suivre…' : 'to be continued…', 112, 600, `italic 300 64px ${SERIF}`, MUTED);

  // feuillet 2 : Aquarium ; au verso, le sommaire
  const [c2, g2] = sheet();
  header(g2, 'N°02', 'Aquarium');
  photo(g2, aquarium, PW / 2 - 6, 650, 760, 0.03);
  wrap(g2, pitch.aquarium, 112, 1000, 800, 52, `italic 300 42px ${SERIF}`);
  text(g2, stack('aquarium'), 112, PH - 90, `500 24px ${MONO}`, MUTED, 2);
  const [c2b, g2b] = sheet();
  text(g2b, fr ? 'SOMMAIRE' : 'CONTENTS', 112, 150, `500 26px ${MONO}`, MUTED, 6);
  [
    ['01', 'Whispers'],
    ['02', 'Aquarium'],
    ['03', 'Karma'],
  ].forEach(([n, t], i) => {
    const y = 400 + i * 138;
    text(g2b, n, 112, y, `700 64px ${TITLE}`);
    text(g2b, t, 250, y, `italic 300 76px ${SERIF}`);
    g2b.fillStyle = i === 0 ? ACCENT : 'rgba(20,20,22,0.25)';
    g2b.beginPath();
    g2b.arc(880, y - 22, 14, 0, Math.PI * 2);
    g2b.fill();
  });
  text(g2b, fr ? 'on commence par le n°01 ↘' : 'starting with no. 01 ↘', 112, 1000, `italic 300 46px ${SERIF}`, MUTED);

  // page du dessous : Whispers (la vidéo est posée par la scène dans le cadre PHOTO)
  const [c3, g3] = sheet();
  header(g3, 'N°01', 'Whispers');
  g3.shadowColor = 'rgba(0,0,0,0.16)';
  g3.shadowBlur = 24;
  g3.shadowOffsetY = 10;
  g3.fillStyle = '#ffffff';
  g3.fillRect(PHOTO.x - 18, PHOTO.y - 18, PHOTO.w + 36, PHOTO.h + 36);
  g3.shadowColor = 'transparent';
  g3.fillStyle = '#1b1c20';
  g3.fillRect(PHOTO.x, PHOTO.y, PHOTO.w, PHOTO.h);
  wrap(g3, pitch.whispers, 112, 1000, 800, 52, `italic 300 42px ${SERIF}`);
  text(g3, stack('whispers'), 112, PH - 90, `500 24px ${MONO}`, MUTED, 2);

  return {
    coverBack: tex(c0),
    leaf1Front: tex(c1),
    leaf1Back: tex(c1b),
    leaf2Front: tex(c2),
    leaf2Back: tex(c2b),
    base: tex(c3),
  };
}
