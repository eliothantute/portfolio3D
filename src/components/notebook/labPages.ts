import { DEMOS, DEMO_PITCH } from '../LabDemos';
import { Language } from '../../types';
import { BookPages, Ctx, MONO, PH, PW, Rect, loadImage, photoFrame, tape, tex, text, wrap } from './draw';

/** Carnet « Labo » : tranche de la couverture (le crème du carnet Campus du bureau). */
export const LAB_COVER = '#e9e3d4';

/** Cadre de la photo (vidéo de Whispers) de la page N°01, en pixels de page : la scène y pose la vidéo, en 16:9. */
export const LAB_PHOTO: Rect = { x: 112, y: 380, w: 800, h: 450 };

// Le carnet du bureau (src/diorama/components/Notebook.tsx) : couverture Campus crème, pages lignées, écrites à la
// main à l'encre bleue. Le carnet Labo reprend exactement cette matière.
const PAPER = '#f5f1e6';
const RULE = 'rgba(96, 108, 130, 0.30)';
const BLUE = '#1c2a9c'; // encre de stylo bille
const FADED = 'rgba(28, 42, 156, 0.55)';
const HAND = 'Kalam, "Comic Sans MS", cursive'; // écriture à la main (chargée à la demande, voir handFont)
const LINE0 = 164; // première ligne du carnet
const STEP = 46; // interligne
const line = (i: number) => LINE0 + i * STEP;

/** Police manuscrite : demandée à Google Fonts seulement quand le carnet s'affiche (pas dans le chargement du site). */
async function handFont() {
  if (typeof document === 'undefined') return;
  if (!document.getElementById('lab-hand-font')) {
    const l = document.createElement('link');
    l.id = 'lab-hand-font';
    l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Kalam:wght@300;400&display=swap';
    document.head.appendChild(l);
    // on attend la feuille de style (4 s au plus : sans réseau, le carnet s'écrit avec la police de secours)
    await Promise.race([new Promise((ok) => { l.onload = ok; l.onerror = ok; }), new Promise((ok) => setTimeout(ok, 4000))]);
  }
  await Promise.race([Promise.all([document.fonts.load('300 40px Kalam'), document.fonts.load('400 40px Kalam')]), new Promise((ok) => setTimeout(ok, 3000))]).catch(() => null);
}

/** Page du carnet Campus : papier crème, lignes fines gris-bleu, petits champs « No. » et « Date » en haut. */
function deskSheet(): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = PW;
  c.height = PH;
  const g = c.getContext('2d')!;
  g.fillStyle = PAPER;
  g.fillRect(0, 0, PW, PH);
  g.strokeStyle = RULE;
  g.lineWidth = 2;
  for (let y = LINE0; y < PH - 50; y += STEP) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(PW, y);
    g.stroke();
  }
  // en-tête imprimé : « No. » et « Date » (comme les pages du vrai carnet)
  for (const [label, y] of [['No.', 62], ['Date', 108]] as const) {
    text(g, label, 70, y, `400 20px ${MONO}`, 'rgba(96,108,130,0.7)');
    g.strokeStyle = 'rgba(96,108,130,0.35)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(70, y + 10);
    g.lineTo(PW - 70, y + 10);
    g.stroke();
  }
  return [c, g];
}

/** Mot entouré au stylo : un rectangle aux coins arrondis, tracé un peu de travers comme à la main. */
function circle(g: Ctx, x: number, y: number, w: number, h: number, seed = 1) {
  const j = (n: number) => Math.sin(seed * 12.9 + n * 7.7) * 3.2;
  g.strokeStyle = BLUE;
  g.lineWidth = 2.6;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x + 10 + j(1), y + j(2));
  g.quadraticCurveTo(x + w / 2, y - 5 + j(3), x + w - 8 + j(4), y + 2 + j(5));
  g.quadraticCurveTo(x + w + 6, y + h / 2, x + w - 6 + j(6), y + h + j(7));
  g.quadraticCurveTo(x + w / 2, y + h + 6, x + 6 + j(8), y + h - 2 + j(9));
  g.quadraticCurveTo(x - 6, y + h / 2, x + 14 + j(10), y - 4 + j(11));
  g.stroke();
}

const hand = (g: Ctx, s: string, x: number, y: number, size: number, color = BLUE, weight = 400) => text(g, s, x, y, `${weight} ${size}px ${HAND}`, color);

/**
 * Carnet « Labo » (transition vers les expériences), façon carnet du bureau : couverture Campus, pages lignées
 * écrites à la main. Pas de feuillets à tourner — les expériences viennent juste après, en grand. Il s'ouvre sur la
 * page de garde (ce qu'on y fait : WebGL, Three.js, shaders…, et le sommaire) et sur le N°01, Whispers, dans lequel
 * la caméra plonge.
 */
export async function drawLabPages(lang: Language): Promise<BookPages> {
  const fr = lang === 'fr';
  const [, , coverImg] = await Promise.all([handFont(), document.fonts.ready, loadImage('/diorama/textures/notebook_cover.jpg')]);
  const pitch = DEMO_PITCH[fr ? 'fr' : 'en'];
  const stack = DEMOS.find((d) => d.id === 'whispers')?.stack.join(' · ') ?? '';

  // couverture : la vraie couverture Campus du carnet du bureau
  const cv = document.createElement('canvas');
  cv.width = PW;
  cv.height = PH;
  const cg = cv.getContext('2d')!;
  cg.fillStyle = '#efe9da';
  cg.fillRect(0, 0, PW, PH);
  if (coverImg) cg.drawImage(coverImg, 0, 0, PW, PH);

  // verso de la couverture : page de garde, notes de ce qu'on trouve dans le labo
  const [c0, g0] = deskSheet();
  hand(g0, fr ? 'Labo' : 'Lab', 96, line(3) - 6, 96, BLUE, 400);
  g0.strokeStyle = BLUE;
  g0.lineWidth = 3;
  g0.beginPath();
  g0.moveTo(96, line(3) + 8);
  g0.quadraticCurveTo(210, line(3) + 14, 330, line(3) + 6);
  g0.stroke();
  hand(g0, fr ? 'expériences WebGL' : 'WebGL experiments', 100, line(4) + 16, 40, FADED, 300);
  const bullets = fr
    ? ['WebGL & Three.js', 'Shaders GLSL', 'Simulations GPU, caustiques', 'Post-processing', 'Audio réactif (Web Audio)']
    : ['WebGL & Three.js', 'GLSL shaders', 'GPU simulations, caustics', 'Post-processing', 'Reactive audio (Web Audio)'];
  bullets.forEach((b, i) => {
    hand(g0, '•', 84, line(6 + i) - 7, 38);
    hand(g0, b, 120, line(6 + i) - 7, 38);
  });
  circle(g0, 108, line(7) - 44, 214, 56, 2); // « Shaders GLSL » entouré
  hand(g0, fr ? 'Sommaire' : 'Contents', 96, line(12) - 7, 44, BLUE, 400);
  g0.strokeStyle = BLUE;
  g0.lineWidth = 2.4;
  g0.beginPath();
  g0.moveTo(96, line(12) + 2);
  g0.lineTo(330, line(12) + 4);
  g0.stroke();
  (['whispers', 'aquarium', 'karma'] as const).forEach((id, i) => {
    hand(g0, `${i + 1}`, 100, line(13 + i) - 7, 40);
    hand(g0, DEMOS.find((d) => d.id === id)?.title ?? id, 150, line(13 + i) - 7, 40);
  });
  circle(g0, 138, line(13) - 46, 200, 58, 5); // le n°1 entouré : on commence par lui
  wrap(
    g0,
    fr ? 'Ce que le web sait faire quand on le pousse un peu.' : 'What the web can do when you push it a little.',
    96,
    line(18) - 7,
    PW - 180,
    STEP,
    `300 38px ${HAND}`,
    FADED
  );

  // page du dessous : N°01 Whispers, cadre vide où la scène pose la vidéo (scotchée comme une photo)
  const [c1, g1] = deskSheet();
  hand(g1, 'N°01', 96, line(3) - 6, 92, BLUE, 400);
  hand(g1, 'Whispers', 350, line(3) - 6, 66, BLUE, 400);
  g1.strokeStyle = BLUE;
  g1.lineWidth = 3;
  g1.beginPath();
  g1.moveTo(350, line(3) + 8);
  g1.quadraticCurveTo(500, line(3) + 14, 640, line(3) + 6);
  g1.stroke();
  photoFrame(g1, LAB_PHOTO);
  tape(g1, LAB_PHOTO.x + 60, LAB_PHOTO.y - 14, -0.5);
  tape(g1, LAB_PHOTO.x + LAB_PHOTO.w - 60, LAB_PHOTO.y - 14, 0.45);
  wrap(g1, pitch.whispers, 100, line(17) - 7, PW - 190, STEP, `400 36px ${HAND}`);
  hand(g1, stack, 100, line(21) - 7, 34, FADED, 300);
  circle(g1, 92, line(21) - 46, 96, 56, 3); // « GLSL » entouré
  hand(g1, fr ? '→ puis Aquarium, Karma' : '→ then Aquarium, Karma', 100, line(24) - 7, 34, FADED, 300);

  return { cover: tex(cv), coverBack: tex(c0), leaves: [], base: tex(c1) };
}
