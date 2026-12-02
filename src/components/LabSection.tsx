import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router';
import { ArrowUpRight } from 'lucide-react';
import { Language } from '../types';
import { ErrorBoundary } from './ErrorBoundary';

// La scène 3D (Three.js + modèles ≈ 7,6 Mo) est un chunk à part, téléchargé seulement
// quand la section approche de l'écran : la page d'accueil reste légère au chargement.
const AquariumScene = lazy(() => import('./aquarium/AquariumScene'));

const EASE = [0.16, 1, 0.3, 1] as const;

const TEXT = {
  fr: {
    label: 'Expérimentation en cours',
    title: 'Aquarium',
    intro:
      'Une statue en marbre immergée jusqu’au front, des poissons qui nagent autour et prennent la couleur des billes qu’ils attrapent. Touchez l’eau pour la faire onduler.',
    stack: 'React Three Fiber · GLSL · Simulation d’ondes GPU',
    status: 'En cours',
    full: 'Plein écran',
    loading: 'Chargement de la scène 3D…',
  },
  en: {
    label: 'Work-in-progress experiment',
    title: 'Aquarium',
    intro:
      'A marble statue submerged up to the forehead, fish swimming around it and taking on the colour of the balls they catch. Touch the water to make it ripple.',
    stack: 'React Three Fiber · GLSL · GPU wave simulation',
    status: 'In progress',
    full: 'Full screen',
    loading: 'Loading the 3D scene…',
  },
} as const;

/** Passe à true (une seule fois) quand l'élément arrive à moins de `margin` de l'écran. */
const useNearViewport = (ref: React.RefObject<HTMLElement | null>, margin = '600px 0px') => {
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || near) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: margin }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, margin, near]);
  return near;
};

export const LabSection: React.FC<{ lang: Language; num: string }> = ({ lang, num }) => {
  const t = TEXT[lang === 'fr' ? 'fr' : 'en'];
  const frameRef = useRef<HTMLDivElement>(null);
  const near = useNearViewport(frameRef);

  const placeholder = (
    <div className="flex h-full w-full items-center justify-center bg-[#a9b8cc]">
      <span className="font-mono text-[10px] uppercase tracking-wider text-white/80 sm:text-xs">{t.loading}</span>
    </div>
  );

  return (
    <section id="experimentation" className="relative mx-auto w-full max-w-7xl scroll-mt-24 px-4 pb-6 pt-12 sm:px-8 lg:px-12">
      <div className="mb-6 flex flex-col gap-6">
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-bold text-zinc-600 dark:text-zinc-400">{num} //</span>
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 sm:text-xs">
            {t.label}
          </span>
          <span className="ml-1 inline-flex items-center gap-1.5 rounded-full border border-zinc-300 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-zinc-600 dark:border-zinc-700 dark:text-zinc-400 sm:text-[10px]">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" aria-hidden="true" />
            {t.status}
          </span>
        </div>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(16rem,0.42fr)] sm:items-end sm:gap-10">
          <motion.h2
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.7, ease: EASE }}
            className="font-urbanist text-[13vw] leading-[0.9] text-zinc-950 dark:text-white sm:text-[11vw] lg:text-[9rem]"
          >
            {t.title}
          </motion.h2>
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.7, delay: 0.1, ease: EASE }}
            className="flex flex-col gap-3 sm:pb-3"
          >
            <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">{t.intro}</p>
            <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">{t.stack}</p>
          </motion.div>
        </div>
      </div>

      <motion.div
        ref={frameRef}
        initial={{ opacity: 0, y: 32 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.8, ease: EASE }}
        className="relative h-[78svh] max-h-[860px] min-h-[460px] w-full overflow-hidden rounded-2xl bg-[#a9b8cc] sm:rounded-3xl"
      >
        {near ? (
          <ErrorBoundary fallback={placeholder}>
            <Suspense fallback={placeholder}>
              <AquariumScene lang={lang} />
            </Suspense>
          </ErrorBoundary>
        ) : (
          placeholder
        )}
        <Link
          to="/lab"
          className="absolute right-3 top-3 z-10 inline-flex items-center gap-1 rounded-full bg-white/75 px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-zinc-900 shadow-sm backdrop-blur transition-colors hover:bg-white sm:right-4 sm:top-4 sm:text-xs"
        >
          {t.full}
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </motion.div>
    </section>
  );
};
