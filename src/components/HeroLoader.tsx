import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Language } from '../types';
import { ClientOnly } from './ClientOnly';
import { ErrorBoundary } from './ErrorBoundary';

// Sablier 3D (Three.js) : chargé à part, pour que l'écran de chargement s'affiche tout de suite.
// En attendant (ou sans WebGL), le cercle de progression reste affiché.
const LoaderHourglass3D = lazy(() => import('./LoaderHourglass3D'));

/**
 * Écran de chargement de l'accueil, avant le hero : fond blanc, sablier 3D dans le style de l'arbre
 * (ses bulles s'écoulent au rythme du chargement) ; le cercle minimal le remplace tant que la 3D n'est pas prête.
 *
 * Déroulé :
 * 1. le cercle se remplit progressivement jusqu'à ce que la page soit chargée (au moins MIN_DURATION) ;
 * 2. le site s'ouvre seul (pas de bouton) : la musique démarre au premier clic, toucher ou touche,
 *    n'importe où sur la page (les navigateurs interdisent le son sans geste ; AudioPlayer l'écoute) ;
 * 3. le cercle s'efface tandis qu'une ligne d'horizon s'étire sur toute la largeur ;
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

const STATES = {
  fr: ['calibrage', 'initialisation', 'respiration', 'mise au point'],
  en: ['calibrating', 'initializing', 'breathing', 'focusing'],
} as const;

// Avance « organique » : rapide au début, puis de plus en plus lente (ne dépasse jamais 0,92 tant qu'on attend)
const easeWait = (t: number) => 0.92 * (1 - Math.pow(1 - Math.min(1, t), 2.4));

type Phase = 'loading' | 'stretch' | 'open';

const fadeCircle = (phase: Phase): React.CSSProperties => ({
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
  // La progression est aussi lue par le sablier 3D à chaque image (ref : pas de rendu React supplémentaire)
  const progressRef = useRef(0);
  progressRef.current = progress;
  const [hourglassReady, setHourglassReady] = useState(false);
  const [phase, setPhase] = useState<Phase>('loading');
  const [stateIndex, setStateIndex] = useState(0);
  const callbacks = useRef({ onReveal, onDone });
  callbacks.current = { onReveal, onDone };
  const states = STATES[lang === 'fr' ? 'fr' : 'en'];
  // Une fois le JavaScript actif, on coupe la sécurité CSS qui masque l'écran au bout de 7 s
  // (elle ne sert que sans JavaScript) : l'ouverture est alors pilotée par le code ci-dessous
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  // Ligne d'état : un mot toutes les 0,9 s
  useEffect(() => {
    if (phase !== 'loading') return;
    const id = window.setInterval(() => setStateIndex((i) => (i + 1) % states.length), 900);
    return () => window.clearInterval(id);
  }, [phase, states.length]);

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
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
    >
      <div className="absolute inset-x-0 top-0 h-1/2 bg-white" style={half(-1)} />
      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-white" style={half(1)} />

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

      {/* Cercle minimal futuriste qui se remplit au centre de l'écran */}
      <div
        className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-zinc-950"
        style={fadeCircle(phase)}
      >
        <div className="relative flex h-56 w-48 items-center justify-center sm:h-64 sm:w-56">
          {/* Cercle : affiché pendant que le sablier 3D se charge, puis fondu enchaîné */}
          <div className="absolute inset-0 flex items-center justify-center transition-opacity duration-700" style={{ opacity: hourglassReady ? 0 : 1 }}>
            <FuturisticCircle progress={progress} pct={pct} />
          </div>
          <ClientOnly>
            <ErrorBoundary fallback={null}>
              <Suspense fallback={null}>
                <div className="absolute inset-0 transition-opacity duration-700" style={{ opacity: hourglassReady ? 1 : 0 }}>
                  <LoaderHourglass3D progressRef={progressRef} onReady={() => setHourglassReady(true)} />
                </div>
              </Suspense>
            </ErrorBoundary>
          </ClientOnly>
        </div>
        {/* Pourcentage sous le sablier (le cercle a le sien au centre) */}
        <span
          className="mt-1 h-4 pl-[0.25em] font-title text-xs font-bold tabular-nums tracking-label text-zinc-950 transition-opacity duration-700 sm:text-sm"
          style={{ opacity: hourglassReady ? 1 : 0 }}
        >
          {String(pct).padStart(3, '0')}
        </span>
        <p className="mt-5 h-4 pl-[0.3em] font-ui text-label lowercase tracking-label text-zinc-400 sm:text-label">
          {phase === 'loading' && (
            <span key={stateIndex} className="hero-loader-word inline-block">
              {states[stateIndex]}
            </span>
          )}
        </p>
      </div>

    </div>
  );
};

const RING_RADIUS = 44;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/** Cercle minimal futuriste : anneau orbital gradué, remplissage radial subtil et arc de progression précis. */
const FuturisticCircle: React.FC<{ progress: number; pct: number }> = ({ progress, pct }) => {
  const clamped = Math.max(0, Math.min(1, progress));
  const dashOffset = RING_CIRCUMFERENCE * (1 - clamped);
  const tipAngle = -Math.PI / 2 + clamped * Math.PI * 2;
  const tipX = 60 + RING_RADIUS * Math.cos(tipAngle);
  const tipY = 60 + RING_RADIUS * Math.sin(tipAngle);

  return (
    <div className="relative flex h-36 w-36 items-center justify-center sm:h-40 sm:w-40">
      <svg viewBox="0 0 120 120" fill="none" className="h-full w-full" aria-hidden="true">
        {/* Anneau orbital extérieur pointillé en rotation lente */}
        <circle
          cx="60"
          cy="60"
          r="54"
          stroke="rgba(9,9,11,0.16)"
          strokeWidth="0.75"
          strokeDasharray="1.5 5.5"
          className="hero-loader-orbit"
          style={{ transformOrigin: '60px 60px' }}
        />

        {/* Repères cardinaux fins */}
        <line x1="60" y1="2" x2="60" y2="7" stroke="rgba(9,9,11,0.35)" strokeWidth="0.9" />
        <line x1="60" y1="113" x2="60" y2="118" stroke="rgba(9,9,11,0.35)" strokeWidth="0.9" />
        <line x1="2" y1="60" x2="7" y2="60" stroke="rgba(9,9,11,0.35)" strokeWidth="0.9" />
        <line x1="113" y1="60" x2="118" y2="60" stroke="rgba(9,9,11,0.35)" strokeWidth="0.9" />

        {/* Piste du cercle principal */}
        <circle cx="60" cy="60" r={RING_RADIUS} stroke="rgba(9,9,11,0.10)" strokeWidth="1.25" />

        {/* Remplissage intérieur progressif depuis le centre */}
        <circle cx="60" cy="60" r={RING_RADIUS * clamped} fill="rgba(9,9,11,0.045)" />

        {/* Arc de progression noir qui se remplit dans le sens horaire */}
        <circle
          cx="60"
          cy="60"
          r={RING_RADIUS}
          stroke="#09090b"
          strokeWidth="1.5"
          strokeDasharray={RING_CIRCUMFERENCE}
          strokeDashoffset={dashOffset}
          transform="rotate(-90 60 60)"
        />

        {/* Point lumineux noir à l'extrémité de l'arc */}
        <circle cx={tipX} cy={tipY} r="2" fill="#09090b" />
      </svg>

      {/* Pourcentage et libellé centrés à l'intérieur du cercle */}
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="pl-[0.25em] font-title text-xs font-bold tabular-nums tracking-label text-zinc-950 sm:text-sm">
          {String(pct).padStart(3, '0')}
        </span>
        <span className="mt-1 pl-[0.35em] font-ui text-label uppercase tracking-label text-zinc-950/45">
          Loading
        </span>
      </div>
    </div>
  );
};
