import * as THREE from 'three';

/**
 * Outils de dessin des pages des carnets de l'accueil (carnet « Projets sélectionnés », carnet « Labo »).
 * Tout est dessiné en canvas : pas d'image à produire, textes traduits, et les vraies polices du site
 * (Space Mono, JetBrains Mono, Newsreader).
 *
 * Une page = un canvas au format du carnet (B5 : 0,19 × 0,253 m). Le haut du canvas = le haut de la page.
 */
export const BOOK = { W: 0.19, D: 0.253 } as const;
export const PW = 1024;
export const PH = Math.round((PW * BOOK.D) / BOOK.W); // 1363

export const PAPER = '#f4f1e8';
export const INK = '#141416';
export const MUTED = '#77736b';
export const ACCENT = '#10b981';
const LINE = 'rgba(70, 110, 170, 0.20)';
const MARGIN = 'rgba(205, 75, 60, 0.38)';
const TAPE = 'rgba(232, 222, 190, 0.82)';

export const MONO = '"JetBrains Mono", ui-monospace, monospace';
export const TITLE = '"Space Mono", ui-monospace, monospace';
export const SERIF = 'Newsreader, Georgia, serif';

export type Ctx = CanvasRenderingContext2D;
export type Rect = { x: number; y: number; w: number; h: number };

/** Les polices du site doivent être prêtes avant de dessiner (sinon le canvas prend la police par défaut). */
export function fontsReady() {
  return Promise.all(
    [`700 40px ${TITLE}`, `400 30px ${MONO}`, `italic 300 40px ${SERIF}`].map((f) => document.fonts.load(f).catch(() => null))
  );
}

/** Page vierge : papier, réglure bleu pâle et marge rouge, comme un vrai Campus. */
export function sheet(): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = PW;
  c.height = PH;
  const g = c.getContext('2d')!;
  g.fillStyle = PAPER;
  g.fillRect(0, 0, PW, PH);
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

export function text(g: Ctx, s: string, x: number, y: number, font: string, color = INK, spacing = 0, align: CanvasTextAlign = 'left') {
  g.font = font;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = 'alphabetic';
  // interlettrage (canvas récent) ; sinon le texte reste lisible sans
  (g as Ctx & { letterSpacing?: string }).letterSpacing = `${spacing}px`;
  g.fillText(s, x, y);
  (g as Ctx & { letterSpacing?: string }).letterSpacing = '0px';
  g.textAlign = 'left';
}

/** Texte sur plusieurs lignes (au plus `maxLines`) ; renvoie l'ordonnée de la dernière ligne. */
export function wrap(g: Ctx, s: string, x: number, y: number, maxW: number, lh: number, font: string, color = INK, maxLines = 99) {
  g.font = font;
  g.fillStyle = color;
  let line = '';
  let n = 1;
  for (const word of s.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (g.measureText(next).width > maxW && line) {
      if (n >= maxLines) {
        g.fillText(`${line}…`, x, y);
        return y;
      }
      g.fillText(line, x, y);
      line = word;
      y += lh;
      n++;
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

export function loadImage(src: string) {
  return new Promise<HTMLImageElement | null>((ok) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => ok(img);
    img.onerror = () => ok(null);
    img.src = src;
  });
}

/** Image recadrée pour remplir un rectangle (comme object-fit: cover). */
function drawCover(g: Ctx, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / img.width, h / img.height);
  const sw = w / s, sh = h / s;
  g.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
}

/** Photo collée (de travers si `angle`), bord blanc + deux morceaux de scotch. Format 16:10 par défaut. */
export function photo(g: Ctx, img: HTMLImageElement | null, cx: number, cy: number, w: number, angle: number, ratio = 10 / 16) {
  const h = w * ratio;
  g.save();
  g.translate(cx, cy);
  g.rotate(angle);
  g.shadowColor = 'rgba(0,0,0,0.18)';
  g.shadowBlur = 24;
  g.shadowOffsetY = 10;
  g.fillStyle = '#ffffff';
  g.fillRect(-w / 2 - 18, -h / 2 - 18, w + 36, h + 36);
  g.shadowColor = 'transparent';
  if (img) drawCover(g, img, -w / 2, -h / 2, w, h);
  else {
    g.fillStyle = '#1b1c20';
    g.fillRect(-w / 2, -h / 2, w, h);
  }
  g.restore();
  tape(g, cx - w / 2 + 40, cy - h / 2 - 6, -0.5 + angle);
  tape(g, cx + w / 2 - 40, cy - h / 2 - 6, 0.45 + angle);
}

/** Cadre blanc vide (la scène y pose une vidéo). */
export function photoFrame(g: Ctx, r: Rect) {
  g.shadowColor = 'rgba(0,0,0,0.16)';
  g.shadowBlur = 24;
  g.shadowOffsetY = 10;
  g.fillStyle = '#ffffff';
  g.fillRect(r.x - 18, r.y - 18, r.w + 36, r.h + 36);
  g.shadowColor = 'transparent';
  g.fillStyle = '#1b1c20';
  g.fillRect(r.x, r.y, r.w, r.h);
}

/** En-tête de page : grand numéro, point vert, titre en capitales. */
export function header(g: Ctx, n: string, title: string) {
  text(g, n, 112, 250, `700 150px ${TITLE}`, INK, -4);
  g.fillStyle = ACCENT;
  g.beginPath();
  g.arc(124, 300, 9, 0, Math.PI * 2);
  g.fill();
  text(g, title.toUpperCase(), 146, 312, `700 40px ${TITLE}`, INK, 6);
}

/**
 * Couverture façon cahier Campus : aplat de couleur, étiquette crème avec le titre, filet en bas, pied.
 * `title` : une ligne par entrée.
 */
export function cover(color: string, title: string[], sub: string, foot: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = PW;
  c.height = PH;
  const g = c.getContext('2d')!;
  g.fillStyle = color;
  g.fillRect(0, 0, PW, PH);
  // grain discret du carton
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
    g.fillRect(Math.random() * PW, Math.random() * PH, 2, 2);
  }
  // étiquette
  const lx = 112, ly = 300, lw = PW - 224, lh = 190 + title.length * 108;
  g.fillStyle = '#f3eee2';
  g.fillRect(lx, ly, lw, lh);
  g.strokeStyle = 'rgba(20,20,22,0.55)';
  g.lineWidth = 3;
  g.strokeRect(lx + 16, ly + 16, lw - 32, lh - 32);
  g.fillStyle = ACCENT;
  g.beginPath();
  g.arc(lx + 64, ly + 82, 11, 0, Math.PI * 2);
  g.fill();
  text(g, 'ELIOT LAB', lx + 90, ly + 94, `600 32px ${MONO}`, INK, 8);
  title.forEach((t, i) => text(g, t.toUpperCase(), lx + 56, ly + 210 + i * 108, `700 84px ${TITLE}`, INK, -2));
  text(g, sub, lx + 56, ly + lh - 52, `italic 300 44px ${SERIF}`, MUTED);
  // filet + pied
  g.fillStyle = 'rgba(243,238,226,0.9)';
  g.fillRect(0, PH - 190, PW, 10);
  text(g, foot, 112, PH - 100, `500 30px ${MONO}`, 'rgba(243,238,226,0.85)', 6);
  return c;
}

export function tex(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Ce que la scène reçoit : couverture, verso de couverture, feuillets à tourner, page du dessous. */
export type BookPages = {
  cover: THREE.Texture;
  coverBack: THREE.Texture;
  leaves: { front: THREE.Texture; back: THREE.Texture }[];
  base: THREE.Texture;
};

export const disposePages = (p: BookPages) =>
  [p.cover, p.coverBack, p.base, ...p.leaves.flatMap((l) => [l.front, l.back])].forEach((t) => t.dispose());
