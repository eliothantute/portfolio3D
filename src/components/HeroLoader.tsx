import React, { useEffect, useRef, useState } from 'react';
import { Language } from '../types';
import FanMark from '../diorama/components/FanMark';

/**
 * Écran de chargement de l'accueil, avant le hero : le même petit ventilateur que dans l'intro « bureau 3D » (FanMark),
 * dont le régime monte au rythme du chargement (OFF → LENT → TURBO). Tout en SVG : il s'affiche tout de suite, sans WebGL.
 *
 * Déroulé :
 * 1. le ventilateur monte en régime jusqu'à ce que la page soit chargée (au moins MIN_DURATION) ;
 * 2. le site s'ouvre seul (pas de bouton) : la musique démarre au premier clic, toucher ou touche,
 *    n'importe où sur la page (les navigateurs interdisent le son sans geste ; AudioPlayer l'écoute) ;
 * 3. le ventilateur s'efface tandis qu'une ligne d'horizon s'étire sur toute la largeur ;
 * 4. l'écran blanc s'ouvre en deux à partir de cette ligne et révèle le hero.
 *
 * Il ne s'affiche qu'une fois par visite : en revenant à l'accueil depuis une autre page, le hero apparaît directement.
 * Sans JavaScript, une animation CSS le retire seule au bout de quelques secondes (voir .hero-loader dans index.css).
 */

let alreadyShown = false;
/** Vrai si l'écran de chargement a déjà été joué pendant cette visite. */
export const loaderAlreadyShown = () => alreadyShown;
/** L'intro « bureau 3D » sert d'entrée : l'écran de chargement de l'accueil n'est alors pas joué. */
export const markLoaderShown = () => {
  alreadyShown = true;
};

const MIN_DURATION = 2400; // ms : durée minimale, même si tout est déjà en cache
const MAX_WAIT = 6000; // ms : on n'attend jamais plus longtemps la fin du chargement
const STRETCH = 650; // ms : ouverture de la ligne d'horizon avant la séparation
const OPEN = 1100; // ms : ouverture de l'écran

// Avance « organique » : rapide au début, puis de plus en plus lente (ne dépasse jamais 0,92 tant qu'on attend)
const easeWait = (t: number) => 0.92 * (1 - Math.pow(1 - Math.min(1, t), 2.4));

type Phase = 'loading' | 'stretch' | 'open';

const fadeMark = (phase: Phase): React.CSSProperties => ({
  opacity: phase === 'loading' ? 1 : 0,
  transform: phase === 'loading' ? 'scale(1)' : 'scale(1.06)',
  filter: phase === 'loading' ? 'none' : 'blur(6px)',
  transition: 'opacity 450ms ease-out, transform 450ms ease-out, filter 450ms ease-out',
});

export const HeroLoader: React.FC<{ lang: Language; onReveal: () => void; onDone: () => void }> = ({
  lang,
  onReveal,
  onDone,
}) => {
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState<Phase>('loading');
  const callbacks = useRef({ onReveal, onDone });
  callbacks.current = { onReveal, onDone };
  // Une fois le JavaScript actif, on coupe la sécurité CSS qui masque l'écran au bout de 7 s
  // (elle ne sert que sans JavaScript) : l'ouverture est alors pilotée par le code ci-dessous
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  /** Fin du chargement : la ligne d'horizon s'étire, puis l'écran s'ouvre sur le hero. */
  const open = (reduced: boolean) => {
    alreadyShown = true;
    setPhase('stretch');
    timers.current.push(
      window.setTimeout(() => {
        setPhase('open');
        callbacks.current.onReveal(); // le texte du hero commence à apparaître pendant l'ouverture
      }, reduced ? 0 : STRETCH),
      window.setTimeout(() => callbacks.current.onDone(), reduced ? 0 : STRETCH + OPEN)
    );
  };

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const start = performance.now();
    let loaded = document.readyState === 'complete';
    const onLoad = () => (loaded = true);
    window.addEventListener('load', onLoad, { once: true });

    let raf = 0;
    let finishing = 0; // moment où la page est prête et la durée minimale écoulée

    const tick = (now: number) => {
      const elapsed = now - start;
      const ready = (loaded && elapsed >= MIN_DURATION) || elapsed >= MAX_WAIT || reduced;
      if (!ready) {
        setProgress(easeWait(elapsed / MIN_DURATION));
        raf = requestAnimationFrame(tick);
        return;
      }
      // Fin du chargement : le cercle rejoint 100 % en douceur (0,45 s)
      if (!finishing) finishing = now;
      const k = Math.min(1, (now - finishing) / (reduced ? 1 : 450));
      setProgress((p) => p + (1 - p) * k);
      if (k < 1) {
        raf = requestAnimationFrame(tick);
        return;
      }
      setProgress(1);
      open(reduced);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('load', onLoad);
    };
  }, []);

  const pct = Math.round(progress * 100);
  const opening = phase === 'open';
  const ease = 'cubic-bezier(0.76, 0, 0.24, 1)';
  // Les deux moitiés blanches : elles s'écartent vers le haut et vers le bas
  const half = (dir: -1 | 1): React.CSSProperties => ({
    transform: opening ? `translate3d(0, ${dir * 100}%, 0)` : 'none',
    transition: `transform ${OPEN}ms ${ease}`,
  });

  return (
    <div
      className="hero-loader fixed inset-0 z-[200] select-none"
      style={hydrated ? { animation: 'none' } : undefined}
      role={phase === 'loading' ? 'progressbar' : undefined}
      aria-label={phase === 'loading' ? (lang === 'fr' ? 'Chargement' : 'Loading') : undefined}
      {...(phase === 'loading' ? { 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': pct } : {})}
    >
      <div className="absolute inset-x-0 top-0 h-1/2 bg-[#e4e0d8]" style={half(-1)} />
      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-[#e4e0d8]" style={half(1)} />

      {/* Ligne d'horizon lors de la transition finale avant la séparation de l'écran */}
      <div className="pointer-events-none absolute inset-x-0 top-1/2 flex -translate-y-1/2 justify-center">
        <div
          className="h-px bg-zinc-950"
          style={{
            width: phase === 'loading' ? '0px' : '100vw',
            opacity: phase === 'stretch' ? 1 : 0,
            transition: `width ${STRETCH}ms ${ease}, opacity 280ms ease-out`,
          }}
        />
      </div>

      {/* Le ventilateur de l'intro, au centre : son régime suit le chargement (le logo est déjà dans la barre du haut) */}
      <div
        className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center font-mono text-zinc-900"
        style={fadeMark(phase)}
      >
        <FanMark shown={progress} ready={phase !== 'loading'} />
      </div>

    </div>
  );
};
