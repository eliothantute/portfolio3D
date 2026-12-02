import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { Language } from '../types';
import { ScrambleText } from './ScrambleText';
import { ClientOnly } from './ClientOnly';
import { ErrorBoundary } from './ErrorBoundary';

const PortfolioHero3D = lazy(() =>
  import('./PortfolioHero3D').then((m) => ({ default: m.PortfolioHero3D }))
);
const PetalBurst = lazy(() => import('./PetalBurst').then((m) => ({ default: m.PetalBurst })));

const BASE = import.meta.env.BASE_URL;

type Point = { x: number; y: number; time: number };
type Vector = { x: number; y: number };
type Rect = { left: number; top: number; width: number; height: number };

interface KatanaSlice {
  id: number;
  clipPositive: string;
  clipNegative: string;
  positiveX: number;
  positiveY: number;
  negativeX: number;
  negativeY: number;
  lineStart: Point;
  lineEnd: Point;
  impact: Point;
}

const clipPolygon = (width: number, height: number, start: Vector, end: Vector, side: 1 | -1) => {
  const corners = [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: height },
    { x: 0, y: height },
  ];
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const distanceFromCut = (point: Vector) =>
    (dx * (point.y - start.y) - dy * (point.x - start.x)) * side;
  const clipped: Vector[] = [];

  for (let index = 0; index < corners.length; index += 1) {
    const current = corners[index];
    const previous = corners[(index + corners.length - 1) % corners.length];
    const currentDistance = distanceFromCut(current);
    const previousDistance = distanceFromCut(previous);
    const currentInside = currentDistance >= 0;
    const previousInside = previousDistance >= 0;

    if (currentInside !== previousInside) {
      const progress = previousDistance / (previousDistance - currentDistance);
      clipped.push({
        x: previous.x + (current.x - previous.x) * progress,
        y: previous.y + (current.y - previous.y) * progress,
      });
    }
    if (currentInside) clipped.push(current);
  }

  return `polygon(${clipped
    .map((point) => `${((point.x / width) * 100).toFixed(2)}% ${((point.y / height) * 100).toFixed(2)}%`)
    .join(', ')})`;
};

const segmentRectInterval = (start: Point, end: Point, rect: Rect) => {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  let enter = 0;
  let exit = 1;
  const edges: [number, number][] = [
    [-dx, start.x - rect.left],
    [dx, rect.left + rect.width - start.x],
    [-dy, start.y - rect.top],
    [dy, rect.top + rect.height - start.y],
  ];

  for (const [direction, offset] of edges) {
    if (direction === 0) {
      if (offset < 0) return null;
      continue;
    }
    const intersection = offset / direction;
    if (direction < 0) enter = Math.max(enter, intersection);
    else exit = Math.min(exit, intersection);
    if (enter > exit) return null;
  }

  return { enter, exit };
};

const getSliceMotionStyle = (clipPath: string, x: number, y: number, rotation: number): React.CSSProperties & {
  '--katana-x': string;
  '--katana-y': string;
  '--katana-rotation': string;
} => ({
  clipPath,
  '--katana-x': `${x}px`,
  '--katana-y': `${y}px`,
  '--katana-rotation': `${rotation}deg`,
});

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
  const [slash, setSlash] = useState<KatanaSlice | null>(null);
  const heroRef = useRef<HTMLElement>(null);
  const wordmarkRef = useRef<HTMLSpanElement>(null);
  const pointerPathRef = useRef<Point[]>([]);
  const activeTouchRef = useRef<number | null>(null);
  const lastSlashAtRef = useRef(0);
  const slashIdRef = useRef(0);
  const slashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleReady = useCallback(() => setReady3D(true), []);

  useEffect(
    () => () => {
      if (slashTimerRef.current) clearTimeout(slashTimerRef.current);
    },
    []
  );

  const handlePointerDown = (event: React.PointerEvent<HTMLElement>) => {
    if (event.pointerType !== 'touch') return;
    activeTouchRef.current = event.pointerId;
    pointerPathRef.current = [{ x: event.clientX, y: event.clientY, time: performance.now() }];
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLElement>) => {
    if (event.pointerType === 'touch' && activeTouchRef.current !== event.pointerId) return;
    if (event.pointerType !== 'touch' && event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;

    const now = performance.now();
    const path = pointerPathRef.current;
    if (path.length && now - path[path.length - 1].time > 180) path.length = 0;
    path.push({ x: event.clientX, y: event.clientY, time: now });
    while (path.length > 2 && now - path[0].time > 150) path.shift();
    if (path.length < 2 || now - lastSlashAtRef.current < 680) return;

    const start = path[0];
    const end = path[path.length - 1];
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const distance = Math.hypot(dx, dy);
    const duration = end.time - start.time;
    const pathLength = path.slice(1).reduce((total, point, index) => {
      const previous = path[index];
      return total + Math.hypot(point.x - previous.x, point.y - previous.y);
    }, 0);

    if (
      distance < 52 ||
      pathLength < 58 ||
      duration <= 0 ||
      duration > 170 ||
      distance / duration < 0.42 ||
      distance / pathLength < 0.74 ||
      Math.abs(dx) < distance * 0.28
    ) {
      return;
    }

    const wordmark = wordmarkRef.current;
    const hero = heroRef.current;
    if (!wordmark || !hero) return;

    const wordmarkBounds = wordmark.getBoundingClientRect();
    const wordmarkRect = {
      left: wordmarkBounds.left,
      top: wordmarkBounds.top,
      width: wordmarkBounds.width,
      height: wordmarkBounds.height,
    };
    const intersection = segmentRectInterval(start, end, wordmarkRect);
    if (!intersection || wordmarkBounds.width === 0 || wordmarkBounds.height === 0) return;

    const localStart = { x: start.x - wordmarkRect.left, y: start.y - wordmarkRect.top, time: start.time };
    const localEnd = { x: end.x - wordmarkRect.left, y: end.y - wordmarkRect.top, time: end.time };
    const length = Math.max(distance, 1);
    const normalX = -dy / length;
    const normalY = dx / length;
    const separation = 24;
    const heroBounds = hero.getBoundingClientRect();
    const impactProgress = (intersection.enter + intersection.exit) / 2;

    lastSlashAtRef.current = now;
    slashIdRef.current += 1;
    setSlash({
      id: slashIdRef.current,
      clipPositive: clipPolygon(wordmarkRect.width, wordmarkRect.height, localStart, localEnd, 1),
      clipNegative: clipPolygon(wordmarkRect.width, wordmarkRect.height, localStart, localEnd, -1),
      positiveX: normalX * separation,
      positiveY: normalY * separation,
      negativeX: -normalX * separation,
      negativeY: -normalY * separation,
      lineStart: { x: start.x - heroBounds.left, y: start.y - heroBounds.top, time: start.time },
      lineEnd: { x: end.x - heroBounds.left, y: end.y - heroBounds.top, time: end.time },
      impact: {
        x: start.x + dx * impactProgress - heroBounds.left,
        y: start.y + dy * impactProgress - heroBounds.top,
        time: now,
      },
    });
    if (slashTimerRef.current) clearTimeout(slashTimerRef.current);
    const resetDelay = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 20 : 560;
    slashTimerRef.current = setTimeout(() => setSlash(null), resetDelay);
    pointerPathRef.current = [];
  };

  const handlePointerEnd = (event: React.PointerEvent<HTMLElement>) => {
    if (event.pointerId !== activeTouchRef.current) return;
    activeTouchRef.current = null;
    pointerPathRef.current = [];
  };

  return (
    <section
      ref={heroRef}
      id="top"
      className="relative h-[100vh] w-full touch-pan-y overflow-hidden bg-zinc-950 text-white transition-colors duration-500 dark:bg-white dark:text-zinc-950 supports-[height:100svh]:h-[100svh]"
      onMouseEnter={() => onHoverItem?.('ELIOT LAB // 3D')}
      onMouseLeave={onLeaveItem}
      onPointerDownCapture={handlePointerDown}
      onPointerMoveCapture={handlePointerMove}
      onPointerUpCapture={handlePointerEnd}
      onPointerCancelCapture={handlePointerEnd}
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

      {slash && (
        <div key={slash.id} aria-hidden="true" className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
          <svg className="absolute inset-0 h-full w-full overflow-visible">
            <path
              className="katana-trail"
              d={`M ${slash.lineStart.x} ${slash.lineStart.y} L ${slash.lineEnd.x} ${slash.lineEnd.y}`}
              pathLength="1"
            />
            <circle className="katana-impact" cx={slash.impact.x} cy={slash.impact.y} r="9" />
            {[-1, 0, 1].map((particle) => (
              <circle
                key={particle}
                className="katana-spark"
                style={{
                  '--spark-x': `${particle * 10}px`,
                  '--spark-y': `${particle * 8 - 2}px`,
                } as React.CSSProperties}
                cx={slash.impact.x}
                cy={slash.impact.y}
                r={particle === 0 ? 2 : 1.35}
              />
            ))}
          </svg>
        </div>
      )}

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
            <span
              ref={wordmarkRef}
              data-katana-target="wordmark"
              className="relative inline-block pointer-events-auto"
            >
              <span className={slash ? 'opacity-0' : ''}>Eliot Lab</span>
              {slash && (
                <>
                  <span
                    aria-hidden="true"
                    className="katana-slice-piece katana-slice-piece-positive absolute inset-0"
                    style={getSliceMotionStyle(slash.clipPositive, slash.positiveX, slash.positiveY, 2)}
                  >
                    Eliot Lab
                  </span>
                  <span
                    aria-hidden="true"
                    className="katana-slice-piece katana-slice-piece-negative absolute inset-0"
                    style={getSliceMotionStyle(slash.clipNegative, slash.negativeX, slash.negativeY, -2)}
                  >
                    Eliot Lab
                  </span>
                </>
              )}
            </span>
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
