import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { motion, useMotionValueEvent, useScroll, useTransform } from 'framer-motion';
import { Language } from '../types';
import { ErrorBoundary } from './ErrorBoundary';

const NotebookScene = lazy(() => import('./notebook/NotebookScene'));

/** Défilement consacré au carnet, en hauteur d'écran (en plus de l'écran où il est épinglé). */
const STORY_VH = 300;

/**
 * Accueil, avant les expériences : le carnet « Labo » (couverture verte), dans l'esprit de l'intro « bureau 3D »
 * (le carnet Campus du bureau). Piloté par le défilement : la caméra s'approche, il s'ouvre sur sa page de garde
 * (avec le sommaire) et sur le N°01, Whispers, puis plonge dans sa photo — une vraie vidéo — jusqu'au plein écran :
 * la première scène du Labo (HomeExperiments) prend le relais au même cadrage.
 *
 * Relais sans coupure : la section des expériences remonte d'un écran sous celle-ci (voir HomePage) ; quand le
 * carnet arrive au bout, il s'efface d'un coup — l'image dessous est identique (même vidéo, même cadrage).
 *
 * Ressources : la scène 3D (chunk séparé, ~5 Ko) n'est chargée qu'à l'approche, et ne tourne qu'à l'écran.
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

  // à la toute fin, le carnet s'efface d'un coup (la scène du Labo dessous montre la même image)
  const [handedOff, setHandedOff] = useState(false);
  useMotionValueEvent(progress, 'change', (v) => setHandedOff(v > 0.998));

  // texte d'ouverture : apparaît avec le carnet fermé, s'efface quand la couverture s'ouvre
  const introOpacity = useTransform(progress, [0, 0.04, 0.16, 0.24], [0, 1, 1, 0]);
  const introY = useTransform(progress, [0.16, 0.24], ['0vh', '-6vh']);
  // vignette du plan final : la même que la première scène du Labo à son départ (relais invisible)
  const vignette = useTransform(progress, [0.8, 0.9], [0, 1]);

  const label = fr ? 'Le labo' : 'The lab';
  return (
    <section
      ref={ref}
      aria-label={label}
      style={{ '--story-h': 100 + STORY_VH } as React.CSSProperties}
      className="relative z-10 h-[calc(var(--story-h)*1vh)] supports-[height:100svh]:h-[calc(var(--story-h)*1svh)]"
    >
      {/* fond papier : il cache la scène du Labo qui se place dessous */}
      <div className={`sticky top-0 h-[100vh] overflow-hidden bg-paper supports-[height:100svh]:h-[100svh] ${handedOff ? 'invisible' : ''}`}>
        <div aria-hidden="true" className="paper-grain pointer-events-none absolute inset-0" />
        {near && (
          <ErrorBoundary>
            <Suspense fallback={null}>
              <NotebookScene lang={lang} progress={progress} playing={onScreen} />
            </Suspense>
          </ErrorBoundary>
        )}
        <motion.span
          aria-hidden="true"
          style={{ opacity: vignette }}
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(0,0,0,0.7)_100%)]"
        />
        {/* ouverture du chapitre : même typographie que le haut de l'accueil */}
        <motion.div
          style={{ opacity: introOpacity, y: introY }}
          className="pointer-events-none absolute inset-x-0 top-0 mx-auto flex w-full max-w-[1440px] flex-col gap-3 px-4 pt-28 sm:px-6 sm:pt-32 lg:px-10"
        >
          <h2 className="flex items-center gap-2 font-ui text-label font-normal uppercase tracking-label text-ink/80">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-accent" />
            02 — {label}
          </h2>
          <p className="max-w-[18ch] font-accent text-3xl font-light italic leading-[1.1] text-ink sm:text-subtitle lg:text-[44px]">
            {fr ? 'Ce que je teste quand personne ne me le demande.' : 'What I build when nobody asks me to.'}
          </p>
        </motion.div>
      </div>
    </section>
  );
};
