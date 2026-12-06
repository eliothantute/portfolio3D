import React, { useEffect, useRef, useState } from 'react';
import { Language } from '../types';

/**
 * Écran de chargement de l'accueil, avant le hero : fond blanc, cercle minimal futuriste noir.
 *
 * Déroulé :
 * 1. le cercle se remplit progressivement jusqu'à ce que la page soit chargée (au moins MIN_DURATION) ;
 * 2. « Entrer » apparaît sous le cercle : le clic ouvre le site ET lance la musique. Les navigateurs
 *    interdisent le son sans geste du visiteur ; ce clic est ce geste (AudioPlayer l'écoute sur toute la page) ;
 * 3. le cercle s'efface tandis qu'une ligne d'horizon s'étire sur toute la largeur ;
 * 4. l'écran blanc s'ouvre en deux à partir de cette ligne et révèle le hero.
 *
 * Il ne s'affiche qu'une fois par visite : en revenant à l'accueil depuis une autre page, le hero apparaît directement.
 * Sans JavaScript, une animation CSS le retire seule au bout de quelques secondes (voir .hero-loader dans index.css).
 */

let alreadyShown = false;
/** Vrai si l'écran de chargement a déjà été joué pendant cette visite. */
export const loaderAlreadyShown = () => alreadyShown;

const MIN_DURATION = 2400; // ms : durée minimale, même si tout est déjà en cache
const MAX_WAIT = 6000; // ms : on n'attend jamais plus longtemps la fin du chargement
const STRETCH = 650; // ms : ouverture de la ligne d'horizon avant la séparation
const OPEN = 1100; // ms : ouverture de l'écran

const ENTER = { fr: 'Entrer', en: 'Enter' } as const;

const STATES = {
  fr: ['calibrage', 'initialisation', 'respiration', 'mise au point'],
  en: ['calibrating', 'initializing', 'breathing', 'focusing'],
} as const;

// Avance « organique » : rapide au début, puis de plus en plus lente (ne dépasse jamais 0,92 tant qu'on attend)
const easeWait = (t: number) => 0.92 * (1 - Math.pow(1 - Math.min(1, t), 2.4));

type Phase = 'loading' | 'ready' | 'stretch' | 'open';

const fadeCircle = (phase: Phase): React.CSSProperties => ({
  opacity: phase === 'loading' || phase === 'ready' ? 1 : 0,
  transform: phase === 'loading' || phase === 'ready' ? 'scale(1)' : 'scale(1.06)',
  filter: phase === 'loading' || phase === 'ready' ? 'none' : 'blur(6px)',
  transition: 'opacity 450ms ease-out, transform 450ms ease-out, filter 450ms ease-out',
});

export const HeroLoader: React.FC<{ lang: Language; onReveal: () => void; onDone: () => void }> = ({
  lang,
  onReveal,
  onDone,
}) => {
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState<Phase>('loading');
  const [stateIndex, setStateIndex] = useState(0);
  const callbacks = useRef({ onReveal, onDone });
  callbacks.current = { onReveal, onDone };
  const states = STATES[lang === 'fr' ? 'fr' : 'en'];
  // Une fois le JavaScript actif, on coupe la sécurité CSS qui masque l'écran au bout de 7 s
  // (elle ne sert que sans JavaScript) : sinon elle cacherait le bouton « Entrer » avant le clic
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const enterRef = useRef<HTMLButtonElement>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  // Ligne d'état : un mot toutes les 0,9 s
  useEffect(() => {
    if (phase !== 'loading') return;
    const id = window.setInterval(() => setStateIndex((i) => (i + 1) % states.length), 900);
    return () => window.clearInterval(id);
  }, [phase, states.length]);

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
      setPhase('ready'); // on attend le clic sur « Entrer »
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('load', onLoad);
    };
  }, []);

  // Le bouton reçoit le focus : la touche Entrée suffit aussi pour entrer
  useEffect(() => {
    if (phase === 'ready') enterRef.current?.focus({ preventScroll: true });
  }, [phase]);

  /** Clic sur « Entrer » : la musique démarre (geste capté par AudioPlayer) et l'écran s'ouvre. */
  const enter = () => {
    if (phase !== 'ready') return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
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
        <FuturisticCircle progress={progress} pct={pct} />
        <p className="mt-5 h-4 pl-[0.3em] font-mono text-[9px] lowercase tracking-[0.3em] text-zinc-400 sm:text-[10px]">
          {phase === 'loading' && (
            <span key={stateIndex} className="hero-loader-word inline-block">
              {states[stateIndex]}
            </span>
          )}
        </p>
      </div>

      {/* « Entrer » : apparaît sous le cercle une fois le chargement terminé */}
      <div className="absolute inset-x-0 top-1/2 flex translate-y-[6.5rem] justify-center sm:translate-y-[7rem]">
        {phase === 'ready' && (
          <button
            ref={enterRef}
            type="button"
            onClick={enter}
            className="hero-loader-word min-h-11 px-6 py-3 pl-[calc(1.5rem+0.35em)] font-mono text-[10px] uppercase tracking-[0.35em] text-zinc-950 transition-opacity duration-300 hover:opacity-60 sm:text-[11px]"
          >
            {ENTER[lang === 'fr' ? 'fr' : 'en']}
          </button>
        )}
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
        <span className="pl-[0.25em] font-space-mono text-xs font-bold tabular-nums tracking-[0.25em] text-zinc-950 sm:text-sm">
          {String(pct).padStart(3, '0')}
        </span>
        <span className="mt-1 pl-[0.35em] font-mono text-[8px] uppercase tracking-[0.35em] text-zinc-950/45">
          Loading
        </span>
      </div>
    </div>
  );
};
