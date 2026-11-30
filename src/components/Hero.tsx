import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { Language } from '../types';
import { ScrambleText } from './ScrambleText';
import { ClientOnly } from './ClientOnly';
import { ErrorBoundary } from './ErrorBoundary';

const PortfolioHero3D = lazy(() =>
  import('./PortfolioHero3D').then((m) => ({ default: m.PortfolioHero3D }))
);
const PetalBurst = lazy(() => import('./PetalBurst').then((m) => ({ default: m.PetalBurst })));

const BASE = import.meta.env.BASE_URL;

// Attend que la page soit chargée puis que le navigateur soit inactif : Three.js et le modèle
// ne concurrencent plus le texte, les polices et le JS principal (meilleurs LCP et TBT).
const useIdleReady = () => {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let idleId: number | undefined;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      if ('requestIdleCallback' in window) idleId = window.requestIdleCallback(() => setReady(true), { timeout: 2000 });
      else timeoutId = setTimeout(() => setReady(true), 200);
    };
    if (document.readyState === 'complete') schedule();
    else window.addEventListener('load', schedule, { once: true });
    return () => {
      window.removeEventListener('load', schedule);
      if (idleId !== undefined) window.cancelIdleCallback(idleId);
      if (timeoutId !== undefined) clearTimeout(timeoutId);
    };
  }, []);
  return ready;
};

interface HeroProps {
  lang: Language;
  analyserRef: React.MutableRefObject<AnalyserNode | null>;
  onHoverItem?: (text: string) => void;
  onLeaveItem?: () => void;
}

export const Hero: React.FC<HeroProps> = ({ lang, onHoverItem, onLeaveItem }) => {
  const roleLabel =
    lang === 'fr' ? 'Développeur Front-end React / Vite' : 'Front-end Developer React / Vite';
  const load3D = useIdleReady();
  const [ready3D, setReady3D] = useState(false);
  const handleReady = useCallback(() => setReady3D(true), []);

  return (
    <section
      id="top"
      className="relative h-[100vh] w-full overflow-hidden bg-zinc-950 text-white transition-colors duration-500 dark:bg-white dark:text-zinc-950 supports-[height:100svh]:h-[100svh]"
      onMouseEnter={() => onHoverItem?.('ELIOT LAB // 3D')}
      onMouseLeave={onLeaveItem}
    >
      <div className="absolute inset-0">
        {/* Poster : rendu statique de l'arbre, au même cadrage que la caméra 3D (carré centré, hauteur du hero).
            Présent dans le HTML pré-rendu, il s'affiche tout de suite puis s'efface quand la 3D est prête. */}
        <img
          src={`${BASE}images/hero-tree-poster-1200.webp`}
          srcSet={`${BASE}images/hero-tree-poster-600.webp 600w, ${BASE}images/hero-tree-poster-1200.webp 1200w`}
          sizes="100vh"
          alt=""
          aria-hidden="true"
          fetchPriority="high"
          decoding="async"
          draggable={false}
          className={`pointer-events-none absolute left-1/2 top-0 aspect-square h-full max-w-none -translate-x-1/2 select-none transition-opacity duration-700 ${
            ready3D ? 'opacity-0' : 'opacity-100'
          }`}
        />
        {load3D && (
          <div className={`absolute inset-0 transition-opacity duration-700 ${ready3D ? 'opacity-100' : 'opacity-0'}`}>
            {/* En cas d'échec (réseau, WebGL indisponible), le poster reste affiché */}
            <ErrorBoundary>
              <Suspense fallback={null}>
                <PortfolioHero3D onReady={handleReady} />
              </Suspense>
            </ErrorBoundary>
          </div>
        )}
      </div>

      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-black/40 dark:from-white/75 dark:via-white/10 dark:to-white/40" />

      {/* Pluie de pétales à chaque clic, uniquement dans le hero */}
      <ClientOnly>
        <Suspense fallback={null}>
          <PetalBurst />
        </Suspense>
      </ClientOnly>

      {/* Ancré au bas de la zone visible (svh) même quand la barre d'adresse mobile est affichée */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 mx-auto flex h-[100vh] w-full max-w-[1440px] flex-col justify-end px-3 pb-20 supports-[height:100svh]:h-[100svh] sm:px-6 sm:pb-24 lg:px-10"
        style={{ containerType: 'inline-size' }}
      >
        <div>
          <h1
            style={{ animationDelay: '0.2s' }}
            className="hero-in block px-1 font-space-mono text-xs font-normal uppercase tracking-[-0.01em] text-white/80 dark:text-zinc-800 sm:text-base"
          >
            <span className="sr-only">{roleLabel}</span>
            <span aria-hidden="true">
              <ScrambleText text={roleLabel} />
            </span>
          </h1>

          <p
            className="hero-in -ml-1 mt-1 select-none whitespace-nowrap font-space-mono font-bold uppercase leading-none text-white dark:text-zinc-950"
            style={{ fontSize: '18.5cqw', letterSpacing: '-0.02em', animationDelay: '0.35s' }}
          >
            Eliot Lab
          </p>
        </div>

        {/* Barre cinéma : repère de scroll */}
        <div className="absolute inset-x-0 bottom-0 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-7 lg:px-10">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.25em] text-white/60 dark:text-zinc-700 sm:text-xs sm:tracking-[0.3em]">
            <span>3D // INTERACTIVE</span>
            <div>
              {lang === 'fr' ? 'Défiler' : 'Scroll'}
              <span className="hidden sm:inline">{lang === 'fr' ? ' pour explorer' : ' to explore'}</span>
            </div>
            <span>+</span>
          </div>
          <div className="mt-3 h-px w-full bg-white/15 dark:bg-zinc-950/15" />
        </div>
      </div>
    </section>
  );
};
