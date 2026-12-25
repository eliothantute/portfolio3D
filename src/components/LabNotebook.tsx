import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { motion, useMotionValueEvent, useScroll, useTransform } from 'framer-motion';
import { Language } from '../types';
import { ErrorBoundary } from './ErrorBoundary';

const LabNotebookScene = lazy(() => import('./labnotebook/LabNotebookScene'));

/** Défilement consacré au carnet, en hauteur d'écran (en plus de l'écran où il est épinglé). */
const STORY_VH = 380;

/**
 * Accueil, entre les Projets et le Labo : une transition racontée, dans l'esprit de l'intro « bureau 3D ».
 * Le carnet Campus du bureau devient le carnet de labo : la caméra s'approche, il s'ouvre, on feuillette
 * (N°03 Karma, N°02 Aquarium… compte à rebours) et on plonge dans la photo du N°01, Whispers — une vraie vidéo —
 * jusqu'au plein écran : la première scène du Labo (HomeExperiments) prend le relais au même cadrage.
 *
 * Relais sans coupure : la section des expériences remonte d'un écran sous celle-ci (voir HomePage). Pendant le
 * dernier écran, elle se place dessous ; quand le carnet se décolle, il dévoile la même image, déjà en place.
 *
 * Ressources : la scène 3D (chunk séparé) n'est chargée qu'à l'approche de la section, et ne tourne qu'à l'écran.
 */
export const LabNotebook: React.FC<{ lang: Language }> = ({ lang }) => {
  const fr = lang === 'fr';
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  // Passage par une fonction : pas d'animation native du navigateur (ScrollTimeline), plages exactes
  const progress = useTransform(scrollYProgress, (v) => v);

  // monter la scène à l'approche (1 écran avant), la faire tourner seulement quand la section est à l'écran
  const [near, setNear] = useState(false);
  const [onScreen, setOnScreen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const nearObs = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: '100% 0px' });
    const screenObs = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { threshold: 0 });
    nearObs.observe(el);
    screenObs.observe(el);
    return () => {
      nearObs.disconnect();
      screenObs.disconnect();
    };
  }, []);

  // texte d'ouverture : apparaît avec le carnet fermé, s'efface quand la couverture s'ouvre
  const introOpacity = useTransform(progress, [0, 0.04, 0.16, 0.24], [0, 1, 1, 0]);
  const introY = useTransform(progress, [0.16, 0.24], ['0vh', '-6vh']);
  // Relais : à la toute fin, le carnet s'efface d'un coup — la scène du Labo dessous montre la même image
  // (même vidéo, même cadrage, voir LabNotebookScene)
  const [handedOff, setHandedOff] = useState(false);
  useMotionValueEvent(progress, 'change', (v) => setHandedOff(v > 0.998));
  // vignette du plan final : la même que la première scène du Labo à son départ (relais invisible)
  const vignette = useTransform(progress, [0.84, 0.93], [0, 1]);

  return (
    <section
      ref={ref}
      aria-label={fr ? "Le labo : carnet d'expériences" : 'The lab: experiments notebook'}
      style={{ '--story-h': 100 + STORY_VH } as React.CSSProperties}
      className="relative z-10 h-[calc(var(--story-h)*1vh)] supports-[height:100svh]:h-[calc(var(--story-h)*1svh)]"
    >
      <div
        className={`sticky top-0 h-[100vh] overflow-hidden bg-paper supports-[height:100svh]:h-[100svh] ${handedOff ? 'invisible' : ''}`}
      >
        <div aria-hidden="true" className="paper-grain pointer-events-none absolute inset-0" />
        {near && (
          <ErrorBoundary>
            <Suspense fallback={null}>
              <LabNotebookScene progress={progress} lang={lang} playing={onScreen} />
            </Suspense>
          </ErrorBoundary>
        )}

        <motion.span
          aria-hidden="true"
          style={{ opacity: vignette }}
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(0,0,0,0.7)_100%)]"
        />

        {/* Ouverture du chapitre : même typographie que le haut de l'accueil */}
        <motion.div
          style={{ opacity: introOpacity, y: introY }}
          className="pointer-events-none absolute inset-x-0 top-0 mx-auto flex w-full max-w-[1440px] flex-col gap-3 px-4 pt-28 sm:px-6 sm:pt-32 lg:px-10"
        >
          <span className="flex items-center gap-2 font-ui text-label uppercase tracking-label text-ink/80">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            {fr ? 'Le labo' : 'The lab'}
          </span>
          <h2 className="max-w-[18ch] font-accent text-3xl font-light italic leading-[1.1] text-ink sm:text-subtitle lg:text-[44px]">
            {fr ? 'Ce que je teste quand personne ne me le demande.' : 'What I build when nobody asks me to.'}
          </h2>
        </motion.div>
      </div>
    </section>
  );
};
