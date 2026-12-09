/**
 * Chargement des pages, en une seule source : les routes (App) s'en servent pour leur `lazy()`, et le menu
 * s'en sert pour PRÉCHARGER une page dès que la souris survole son lien. Comme le navigateur garde en mémoire
 * un fichier déjà téléchargé, la page est prête au moment du clic : plus d'écran vide entre deux pages.
 */
export const loadHome = () => import('../pages/HomePage');
export const loadSections = () => import('../pages/SectionPages'); // Offres, Projets, Labo, Portrait, Contact
export const loadLab = () => import('../pages/LabPage');
export const loadFlock = () => import('../pages/FlockPage');
export const loadKarma = () => import('../pages/KarmaPage');
export const loadExperiment = () => import('../pages/ExperimentPage');

const SECTION_PATHS = ['/offres', '/projets', '/labo', '/portrait', '/contact'];

/** Précharge le code de la page vers laquelle mène `to` (sans rien afficher). */
export const prefetchPath = (to: string) => {
  const path = to.split(/[?#]/)[0].replace(/\/+$/, '') || '/';
  const loader =
    path === '/'
      ? loadHome
      : SECTION_PATHS.includes(path)
        ? loadSections
        : path === '/lab/aquarium'
          ? loadLab
          : path === '/lab/whispers'
            ? loadFlock
            : path === '/lab/karma'
              ? loadKarma
              : path.startsWith('/lab/')
                ? loadExperiment
                : null;
  loader?.().catch(() => {
    /* hors ligne : la page sera chargée au clic */
  });
};
