import { useEffect, useState } from 'react';

/**
 * Intro « bureau 3D » (src/diorama) : état partagé entre index.html, App et le Hero.
 *
 * Le petit script de index.html décide AVANT l'affichage s'il faut jouer l'intro (accueil, première arrivée de la
 * session, pas un robot d'indexation ; ?intro=1 pour la forcer, ?intro=0 pour la sauter) et pose alors la classe
 * `diorama-intro` sur <html> : le site reste masqué en dessous (index.css) le temps de l'intro, sans flash.
 * Le HTML pré-rendu de l'accueil ne change pas : Google et les aperçus de liens voient toujours le vrai site.
 */
export const INTRO_CLASS = 'diorama-intro';
export const INTRO_DONE = 'diorama-intro-done';

export const introActive = () =>
  typeof document !== 'undefined' && document.documentElement.classList.contains(INTRO_CLASS);

/** Révèle le site (début du fondu de sortie de l'intro) et mémorise la visite pour la session. */
export function revealSite() {
  document.documentElement.classList.remove(INTRO_CLASS);
  try {
    sessionStorage.setItem('diorama-intro-seen', '1');
  } catch {}
  window.dispatchEvent(new Event(INTRO_DONE));
}

/**
 * Vrai quand l'intro est terminée (ou n'a pas lieu). Faux pendant le rendu serveur et la première
 * hydratation : à réserver à du contenu monté côté client (3D, curseur, audio…).
 */
export function useIntroDone() {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!introActive()) {
      setDone(true);
      return;
    }
    const on = () => setDone(true);
    window.addEventListener(INTRO_DONE, on);
    return () => window.removeEventListener(INTRO_DONE, on);
  }, []);
  return done;
}
