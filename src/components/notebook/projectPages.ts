import { Language, Project } from '../../types';
import { BookPages, INK, MONO, MUTED, PH, PW, SERIF, TITLE, cover, fontsReady, header, loadImage, photo, sheet, tex, text, wrap } from './draw';

/** Carnet « Projets sélectionnés » : couverture noire (encre du site). */
export const PROJECTS_COVER = '#1b1c20';

/** Nombre de feuillets tournés dans le carnet (les projets suivants sont dans la grille, juste après). */
export const PROJECT_LEAVES = 4;

const pad = (i: number) => String(i + 1).padStart(2, '0');

/** Page d'un projet (recto) : numéro, titre, photo collée, sous-titre, statut et année. */
function projectPage(p: Project, i: number, img: HTMLImageElement | null) {
  const [c, g] = sheet();
  header(g, pad(i), p.title);
  photo(g, img, PW / 2, 640, 760, i % 2 ? 0.03 : -0.03);
  wrap(g, p.subtitle, 112, 1000, 800, 52, `italic 300 42px ${SERIF}`, INK, 3);
  text(g, `${p.status.toUpperCase()}  ·  ${p.year}`, 112, PH - 90, `500 24px ${MONO}`, MUTED, 2);
  return c;
}

/** Fiche d'un projet (verso, lisible à gauche une fois la page tournée) : rôle, outils, objectif. */
function projectNotes(p: Project, i: number, fr: boolean) {
  const [c, g] = sheet();
  text(g, `${pad(i)} — ${fr ? 'NOTES' : 'NOTES'}`, 112, 150, `500 26px ${MONO}`, MUTED, 6);
  text(g, p.title, 112, 300, `italic 300 92px ${SERIF}`);
  let y = 420;
  const block = (label: string, value: string, lines = 3) => {
    text(g, label, 112, y, `500 24px ${MONO}`, MUTED, 4);
    y = wrap(g, value, 112, y + 58, 800, 50, `400 32px ${MONO}`, INK, lines) + 100;
  };
  if (p.role.length) block(fr ? 'RÔLE' : 'ROLE', p.role.join(' · '), 2);
  if (p.stack.length) block(fr ? 'OUTILS' : 'TOOLS', p.stack.join(' · '), 2);
  if (p.objective) block(fr ? 'OBJECTIF' : 'GOAL', p.objective, 5);
  return c;
}

/**
 * Carnet « Projets sélectionnés » : il s'ouvre sur le sommaire, on feuillette les premiers projets (recto : la page
 * du projet ; verso : ses notes), puis la grille des projets prend le relais.
 */
export async function drawProjectPages(lang: Language, projects: Project[]): Promise<BookPages> {
  const fr = lang === 'fr';
  await fontsReady();
  const shown = projects.slice(0, PROJECT_LEAVES + 1);
  const imgs = await Promise.all(shown.map((p) => loadImage(p.image)));

  const coverCanvas = cover(
    PROJECTS_COVER,
    fr ? ['Projets', 'sélectionnés'] : ['Selected', 'work'],
    fr ? 'Sites et interfaces' : 'Websites & interfaces',
    `${projects.length} ${fr ? 'PROJETS' : 'PROJECTS'} — ELIOTLAB.FR`
  );

  // verso de la couverture : le sommaire
  const [c0, g0] = sheet();
  text(g0, fr ? 'SOMMAIRE' : 'CONTENTS', 112, 150, `500 26px ${MONO}`, MUTED, 6);
  text(g0, fr ? 'Projets' : 'Selected', 112, 330, `italic 300 120px ${SERIF}`);
  text(g0, fr ? 'sélectionnés' : 'work', 112, 450, `italic 300 120px ${SERIF}`);
  projects.slice(0, 9).forEach((p, i) => {
    const y = 600 + i * 78;
    text(g0, pad(i), 112, y, `700 36px ${TITLE}`);
    text(g0, p.title, 200, y, `400 36px ${MONO}`);
  });

  const leaves = shown.slice(0, PROJECT_LEAVES).map((p, i) => ({ front: tex(projectPage(p, i, imgs[i])), back: tex(projectNotes(p, i, fr)) }));
  const last = shown.length - 1;
  const base = tex(projectPage(shown[last], last, imgs[last]));
  return { cover: tex(coverCanvas), coverBack: tex(c0), leaves, base };
}
