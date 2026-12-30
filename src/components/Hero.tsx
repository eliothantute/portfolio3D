import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useTransform, type MotionValue } from 'framer-motion';
import { Language } from '../types';
import { ScrambleText } from './ScrambleText';
import { ClientOnly } from './ClientOnly';
import { ErrorBoundary } from './ErrorBoundary';
import { SliceText } from './SliceText';
import { EMAIL } from './Contact';
import { ColorPill } from './ColorRow';
import { HeroLoader, loaderAlreadyShown, markLoaderShown } from './HeroLoader';
import { introActive, replayIntro, useIntroDone } from '../diorama/intro';

const PortfolioHero3D = lazy(() =>
  import('./PortfolioHero3D').then((m) => ({ default: m.PortfolioHero3D }))
);
const RainBurst = lazy(() => import('./RainBurst').then((m) => ({ default: m.RainBurst })));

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
  /**
   * Défilement de l'accueil (voir usePinnedExit) : le texte (étiquette + ELIOT LAB) monte en devenant transparent,
   * l'arbre reste en place.
   */
  textStyle?: { y: MotionValue<string>; opacity: MotionValue<number>; visibility: MotionValue<string> };
}

export const Hero: React.FC<HeroProps> = ({ lang, onHoverItem, onLeaveItem, textStyle }) => {
  const roleLabel =
    lang === 'fr' ? 'Développeur créatif, sites et expériences 3D' : 'Creative developer, websites and 3D experiences';
  // Phrase d'accroche : uniquement ce qui est vrai de tous les projets (design + intégration, mots déjà
  // publiés dans « En bref » et sur la page Offres). Pas de promesse d'interactivité : seuls quelques projets le sont.
  const pitch =
    lang === 'fr' ? 'Des sites sur mesure, du design à l’intégration.' : 'Custom websites, from design to integration.';
  // l'arbre 3D attend aussi la fin de l'intro « bureau 3D » (une seule scène WebGL à la fois)
  const introDone = useIntroDone();
  const load3D = useIdleReady() && introDone;
  const [ready3D, setReady3D] = useState(false);
  const heroRef = useRef<HTMLElement>(null);
  const handleReady = useCallback(() => setReady3D(true), []);
  // Écran de chargement : joué une fois par visite. Le texte du hero n'apparaît (en sortant du flou)
  // qu'au moment où l'écran s'ouvre ; avant cela il est simplement présent, caché sous l'écran blanc.
  const [showLoader, setShowLoader] = useState(() => !loaderAlreadyShown());
  const [revealed, setRevealed] = useState(() => loaderAlreadyShown());
  // Intro « bureau 3D » jouée : elle sert d'entrée, pas d'écran de chargement en plus (ni de 2e scène WebGL —
  // le sablier 3D — qui tournerait, invisible, sous l'intro : risque de crash mémoire sur mobile)
  useEffect(() => {
    if (!introActive()) return;
    markLoaderShown();
    setShowLoader(false);
    setRevealed(true);
  }, []);
  const heroIn = revealed ? 'hero-in ' : '';
  // Intensité du voile : 100 % avec le texte, 30 % une fois le texte sorti (1 en dehors de l'accueil)
  const fullOpacity = useMotionValue(1);
  const veil = useTransform(textStyle?.opacity ?? fullOpacity, (o) => 0.3 + 0.7 * o);

  return (
    <section
      ref={heroRef}
      id="top"
      className="relative h-[100vh] w-full touch-pan-y overflow-hidden bg-[linear-gradient(to_bottom,var(--paper-hi),var(--paper)_55%)] text-ink transition-colors duration-500 supports-[height:100svh]:h-[100svh]"
      onMouseEnter={() => onHoverItem?.('ELIOT LAB // 3D')}
      onMouseLeave={onLeaveItem}
    >
      {showLoader && (
        <HeroLoader lang={lang} onReveal={() => setRevealed(true)} onDone={() => setShowLoader(false)} />
      )}

      {/* mobile : la zone de l'arbre est plus basse que l'écran (78 %), pour que son socle ne passe pas sous le texte du bas, même sur un iPhone dont les barres de Safari raccourcissent l'écran. Pas de transform ici : la 3D mesure sa boîte après transformation et se rognerait. */}
      <div className="absolute inset-0 max-sm:bottom-auto max-sm:h-[78svh]">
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

      {/* Voile de lisibilité du texte : il s'allège avec le texte (accueil) et garde 30 % de son intensité,
          pour que l'arbre ne paraisse pas trop sombre une fois le texte sorti */}
      <motion.div
        style={{ opacity: veil }}
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-paper/80 via-paper/10 to-paper/40"
      />

      {/* Grain de papier : la matière du bureau de l'intro, et il efface les bandes du dégradé sur les grands aplats */}
      <div aria-hidden="true" className="paper-grain pointer-events-none absolute inset-0" />

      {/* Pluie à chaque clic, uniquement dans le hero : elle ruisselle sur les lettres du grand titre (data-rain) */}
      <ClientOnly>
        <Suspense fallback={null}>
          <RainBurst />
        </Suspense>
      </ClientOnly>

      {/* Indice de défilement : le même trait qui descend que dans l'intro */}
      <motion.div
        aria-hidden="true"
        style={{ opacity: textStyle?.opacity }}
        className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 sm:right-6 sm:block lg:right-10"
      >
        <div style={{ animationDelay: '1.1s' }} className={`${heroIn}flex flex-col items-center gap-3 font-ui text-label uppercase tracking-label text-ink`}>
        <span className="[writing-mode:vertical-rl]">{lang === 'fr' ? 'Défile' : 'Scroll'}</span>
        <span className="relative h-10 w-px overflow-hidden bg-ink/15">
          <span className="absolute inset-x-0 top-0 h-4 animate-[hint-drop_1.8s_ease-in-out_infinite] bg-ink motion-reduce:animate-none" />
        </span>
        </div>
      </motion.div>

      {/* Ancré au bas de la zone visible (svh) même quand la barre d'adresse mobile est affichée */}
      <motion.div
        className="pointer-events-none absolute inset-x-0 top-0 mx-auto flex h-[100vh] w-full max-w-[1440px] flex-col justify-end px-3 pb-6 supports-[height:100svh]:h-[100svh] sm:px-6 sm:pb-8 lg:px-10"
        style={{ containerType: 'inline-size', ...textStyle }}
      >
        <div>
          {/* Au-dessus du grand titre : sa zone de survol déborde vers le haut et capterait le clic du bouton */}
          <div className="relative z-10 flex flex-col gap-5 px-1 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
            <div className="flex min-w-0 flex-col gap-2 sm:gap-3">
            <h1
              style={{ animationDelay: '0.2s' }}
              className={`${heroIn}flex flex-wrap items-center gap-x-2 gap-y-1 max-sm:whitespace-nowrap font-ui text-[11px] font-normal uppercase tracking-[0.12em] text-ink sm:text-xs sm:tracking-label`}
            >
              {/* le point pulse sur ordinateur et tablette, où le statut freelance est affiché à côté du titre */}
              <span aria-hidden="true" className="relative flex h-1.5 w-1.5 shrink-0">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-60 max-sm:hidden motion-reduce:animate-none" />
                <span className="relative h-1.5 w-1.5 rounded-full bg-accent" />
              </span>
              <span className="sr-only">{roleLabel}</span>
              <span aria-hidden="true">
                <ScrambleText text={roleLabel} />
              </span>
              {/* sur sa propre ligne : plus longue, elle passerait sous l'arbre */}
              <span className="basis-full pl-[0.875rem] text-ink/70 max-sm:hidden">{lang === 'fr' ? 'Disponible : freelance et missions en agence' : 'Available: freelance and agency missions'}</span>
            </h1>
            <p
              style={{ animationDelay: '0.3s' }}
              className={`${heroIn}max-w-[30ch] font-accent text-[26px] font-light italic leading-[1.1] text-ink sm:max-w-[20ch] sm:text-[34px] lg:text-[44px]`}
            >
              {pitch}
            </p>
            {/* retour à l'entrée du site : le diorama 3D (même lien que dans le menu) */}
            <button
              type="button"
              onClick={replayIntro}
              style={{ animationDelay: '0.4s' }}
              className={`${heroIn}pointer-events-auto min-h-11 w-fit self-start font-ui text-label uppercase tracking-label text-ink/70 underline-offset-[6px] transition-colors hover:text-ink hover:underline sm:text-xs`}
            >
              {lang === 'fr' ? '↺ Revoir le bureau en 3D' : '↺ Back to the 3D desk'}
            </button>
            </div>
            {/* Parcours recruteur : un bouton principal (écrire) et un secondaire (voir les projets) */}
            <nav
              aria-label={lang === 'fr' ? 'Actions principales' : 'Main actions'}
              style={{ animationDelay: '0.5s' }}
              // mobile : deux boutons de même largeur côte à côte, sous la phrase (au lieu de se serrer à sa droite) ; dès la tablette : lien + bouton à droite
              className={`${heroIn}pointer-events-auto flex shrink-0 items-stretch gap-2.5 font-ui text-label uppercase tracking-label text-ink sm:items-center sm:gap-5 sm:text-xs`}
            >
              <a
                href="#projets"
                onClick={(e) => {
                  e.preventDefault();
                  // deux sections portent l'ancre (liste mobile, grille ordinateur) : on prend celle qui est affichée
                  [...document.querySelectorAll<HTMLElement>('[data-projects-anchor]')].find((el) => el.offsetParent)?.scrollIntoView({ behavior: 'smooth' });
                }}
                onMouseEnter={() => onHoverItem?.(lang === 'fr' ? 'PROJETS' : 'WORK')}
                onMouseLeave={onLeaveItem}
                className="flex min-h-12 flex-1 items-center justify-center whitespace-nowrap rounded-full border border-ink/40 px-3 text-center max-sm:tracking-[0.07em] transition-opacity active:opacity-70 sm:min-h-0 sm:flex-none sm:justify-start sm:rounded-none sm:border-0 sm:px-0 sm:underline-offset-[6px] sm:hover:underline sm:hover:decoration-1"
              >
                {lang === 'fr' ? 'Voir les projets ↓' : 'See the work ↓'}
              </a>
              <ColorPill
                href={`mailto:${EMAIL}`}
                onEnter={() => onHoverItem?.(lang === 'fr' ? 'M’ÉCRIRE' : 'EMAIL ME')}
                onLeave={onLeaveItem}
                className="flex min-h-12 flex-1 items-center justify-center whitespace-nowrap rounded-full px-3 text-center max-sm:tracking-[0.07em] active:opacity-70 sm:min-h-0 sm:flex-none sm:px-6 sm:py-3"
              >
                {lang === 'fr' ? 'M’écrire' : 'Email me'}
              </ColorPill>
            </nav>
          </div>

          <p
            data-rain
            className={`${heroIn}-ml-1 mt-1 select-none whitespace-nowrap font-title font-normal uppercase leading-none text-ink`}
            style={{ fontSize: '18.5cqw', letterSpacing: '-0.02em', animationDelay: '0.35s' }}
          >
            {/* Survol : les lettres se tranchent et s'écartent en clignotant, un réticule suit le curseur (voir SliceText) */}
            <SliceText text="Eliot Lab" />
          </p>
        </div>

      </motion.div>
    </section>
  );
};
