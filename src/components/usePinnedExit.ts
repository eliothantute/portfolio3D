import { useRef } from 'react';
import { useReducedMotion, useScroll, useTransform, type MotionValue } from 'framer-motion';

/**
 * Mécanique commune des textes de l'accueil : « épinglage + fondu vers le haut + relais de section ».
 *
 * La zone épinglée (`ref`, à poser sur un conteneur qui contient un enfant `sticky top-0`) est découpée en deux phases :
 *   1. SORTIE (exitVh) : le décor reste en place, le texte monte de `liftVh` ; il devient transparent
 *      (opaque jusqu'à `fadeStart` de sa course, totalement disparu à `fadeEnd`, parts de 0 à 1) ;
 *   2. RELAIS (handoffVh) : le texte a entièrement disparu ; la section suivante monte et recouvre le décor.
 * Avec un relais, la section suivante doit remonter d'un écran (marge négative `-mt-[100vh]`) pour n'entrer
 * qu'une fois la phase 1 terminée. Sans relais (handoffVh = 0), elle suit simplement la zone épinglée :
 * le décor se décolle à la fin de la sortie du texte et remonte avec elle.
 *
 * Avec exitVh = liftVh, le texte monte exactement à la vitesse du défilement.
 * Exemple : sortie 85vh + relais 100vh → zone de 100 + 85 + 100 = 285vh.
 */
export function usePinnedExit({ exitVh = 85, handoffVh = 100, liftVh = 85, fadeStart = 0.4, fadeEnd = 0.85 } = {}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress: rawProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  // Passage par une fonction : calcul fait par Framer Motion, pas délégué au navigateur (ScrollTimeline),
  // qui peut fausser les plages d'opacité
  const scrollYProgress = useTransform(rawProgress, (v) => v);

  // Part de la progression consacrée à la sortie du texte (le reste est le relais)
  const exitEnd = exitVh / (exitVh + handoffVh); // = 1 sans relais (handoffVh = 0)
  const { y, opacity, visibility } = useRiseAndFade(scrollYProgress, 0, exitEnd, { liftVh, fadeStart, fadeEnd, reduced: !!reduced });

  return {
    ref,
    /** Hauteur totale de la zone épinglée, en écrans (vh). */
    heightVh: 100 + exitVh + handoffVh,
    textStyle: { y, opacity, visibility },
    progress: scrollYProgress,
  };
}

/**
 * « Monter et s'effacer » entre deux points du défilement (`start` → `end`, en progression 0 → 1) :
 * le texte monte de `liftVh` ; il reste entièrement opaque jusqu'à `fadeStart` de sa course,
 * puis devient transparent, totalement à `fadeEnd` (parts de 0 à 1).
 * Utilisé par le hero (ELIOT LAB) et par les scènes d'expériences de l'accueil.
 */
export function useRiseAndFade(
  progress: MotionValue<number>,
  start: number,
  end: number,
  { liftVh = 85, fadeStart = 0.4, fadeEnd = 0.85, reduced = false } = {}
) {
  const y = useTransform(progress, [start, end], ['0vh', reduced ? '0vh' : `-${liftVh}vh`]);
  const opacity = useTransform(
    progress,
    [start, start + (end - start) * fadeStart, start + (end - start) * fadeEnd],
    [1, 1, 0]
  );
  // Texte invisible = plus cliquable (pas de clic fantôme sur un lien effacé)
  // « inherit » et non « visible » : un enfant en visible resterait affiché même si son parent est caché
  const visibility: MotionValue<string> = useTransform(opacity, (o) => (o < 0.02 ? 'hidden' : 'inherit'));
  return { y, opacity, visibility };
}
