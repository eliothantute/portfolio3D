import { useEffect, useState } from 'react';

/**
 * Intro « bureau 3D » (src/diorama) : état partagé entre index.html, App et le Hero.
 *
 * Le petit script de index.html décide AVANT l'affichage s'il faut jouer l'intro (accueil, à chaque arrivée sur le site
 * (chargement de la page), pas un robot d'indexation ; ?intro=1 pour la forcer, ?intro=0 pour la sauter) et pose alors la classe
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
    // visite mémorisée 7 jours : au retour, l'accueil s'ouvre directement (voir index.html) ; le logo rejoue l'intro
    localStorage.setItem('diorama-intro-visited', String(Date.now()));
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

/**
 * Rejouer l'intro (logo « Eliot Lab », bouton retour) : rechargement complet sur /?intro=1. C'est le chemin le plus sûr :
 * la scène 3D, l'ambiance (jour / nuit) et le défilement repartent d'un état propre, comme à la première visite.
 */
export function replayIntro() {
  try {
    sessionStorage.removeItem('diorama-intro-seen');
  } catch {}
  window.location.assign('/?intro=1');
}

/**
 * À l'entrée sur le site : l'entrée d'historique du diorama est marquée, puis une nouvelle entrée (même adresse) est
 * ajoutée pour le site. Le bouton « retour » du navigateur tombe alors sur l'entrée marquée et rouvre le diorama
 * (voir useBackToIntro). Les champs usr / key / idx imitent ceux de React Router pour qu'il ne s'y perde pas.
 */
export function markIntroEntry() {
  try {
    const cur = window.history.state ?? {};
    window.history.replaceState({ ...cur, introEntry: true }, '', '/');
    window.history.pushState({ usr: null, key: 'site' + Date.now().toString(36), idx: (cur.idx ?? 0) + 1 }, '', '/');
  } catch {}
}

/** Écoute « retour » : si l'on revient sur l'entrée du diorama, on le rejoue. */
export function useBackToIntro() {
  useEffect(() => {
    const onPop = () => {
      if (window.history.state?.introEntry) replayIntro();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
}

/** Les boutons « Voir les projets » de l'intro demandent d'atterrir sur la liste des projets (et non en haut de l'accueil). */
/** `to` : page précise où atterrir (ex. la page d'un projet choisi sur l'écran du MacBook). */
export const landing = { projects: false, to: null as string | null };
