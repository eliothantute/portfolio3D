import { DEMOS, DEMO_PITCH } from '../LabDemos';
import { Language } from '../../types';
import { ACCENT, BookPages, INK, MONO, MUTED, PH, Rect, SERIF, TITLE, cover, fontsReady, header, photoFrame, sheet, tex, text, wrap } from './draw';

/** Carnet « Labo » : couleur de la couverture (vert de l'accent, assombri pour le carton). */
export const LAB_COVER = '#0d6e51';

/** Cadre de la photo (vidéo de Whispers) de la page N°01, en pixels de page : la scène y pose la vidéo, en 16:9. */
export const LAB_PHOTO: Rect = { x: 112, y: 380, w: 800, h: 450 };

/**
 * Carnet « Labo » (transition vers les expériences) : pas de feuillets à tourner — les expériences viennent juste
 * après, en grand. Le carnet s'ouvre sur sa page de garde (avec le sommaire) et sur le N°01, Whispers, dans
 * lequel la caméra plonge.
 */
export async function drawLabPages(lang: Language): Promise<BookPages> {
  const fr = lang === 'fr';
  await fontsReady();
  const pitch = DEMO_PITCH[fr ? 'fr' : 'en'];
  const stack = DEMOS.find((d) => d.id === 'whispers')?.stack.join('  ·  ') ?? '';

  const coverCanvas = cover(LAB_COVER, fr ? ['Labo'] : ['Lab'], fr ? "Carnet d'expériences" : 'Experiments notebook', '2025 — WEBGL · SHADERS');

  // verso de la couverture : page de garde + sommaire
  const [c0, g0] = sheet();
  text(g0, fr ? 'ELIOT LAB — LE LABO' : 'ELIOT LAB — THE LAB', 112, 150, `500 26px ${MONO}`, MUTED, 6);
  text(g0, fr ? 'Carnet' : 'Lab', 112, 380, `italic 300 140px ${SERIF}`);
  text(g0, fr ? "d'expériences" : 'notebook', 112, 510, `italic 300 140px ${SERIF}`);
  wrap(
    g0,
    fr
      ? 'Shaders, simulations, scènes 3D : ce que le web sait faire quand on le pousse un peu.'
      : 'Shaders, simulations, 3D scenes: what the web can do when you push it a little.',
    112,
    640,
    800,
    46,
    `400 30px ${MONO}`
  );
  text(g0, fr ? 'SOMMAIRE' : 'CONTENTS', 112, 880, `500 26px ${MONO}`, MUTED, 6);
  (['whispers', 'aquarium', 'karma'] as const).forEach((id, i) => {
    const y = 990 + i * 92;
    text(g0, `0${i + 1}`, 112, y, `700 48px ${TITLE}`);
    text(g0, DEMOS.find((d) => d.id === id)?.title ?? id, 220, y, `italic 300 58px ${SERIF}`);
    g0.fillStyle = i === 0 ? ACCENT : 'rgba(20,20,22,0.25)';
    g0.beginPath();
    g0.arc(880, y - 16, 12, 0, Math.PI * 2);
    g0.fill();
  });

  // page du dessous : N°01 Whispers, cadre vide où la scène pose la vidéo
  const [c1, g1] = sheet();
  header(g1, 'N°01', 'Whispers');
  photoFrame(g1, LAB_PHOTO);
  wrap(g1, pitch.whispers, 112, 1000, 800, 52, `italic 300 42px ${SERIF}`, INK);
  text(g1, stack, 112, PH - 90, `500 24px ${MONO}`, MUTED, 2);

  return { cover: tex(coverCanvas), coverBack: tex(c0), leaves: [], base: tex(c1) };
}
