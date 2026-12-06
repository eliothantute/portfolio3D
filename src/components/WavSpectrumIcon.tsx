import React, { useEffect, useRef } from 'react';

interface WavSpectrumIconProps {
  /** Active l'ondulation de l'onde sinusoïdale lorsque la lecture est en cours (ON). */
  active: boolean;
  className?: string;
}

const SEGMENTS = 32;
const X_START = 1;
const X_END = 27;
const CENTER_Y = 8;

/** Génère le tracé SVG d'une onde sinusoïdale fenêtrée (bords ramenés au centre). */
const buildSinePath = (phase: number, secondaryPhase: number, ampPrimary: number, ampSecondary: number): string => {
  let d = '';
  for (let i = 0; i <= SEGMENTS; i += 1) {
    const u = i / SEGMENTS;
    const x = X_START + u * (X_END - X_START);
    const envelope = Math.sin(Math.PI * u);
    const wave =
      ampPrimary * Math.sin(u * Math.PI * 4 - phase) +
      ampSecondary * Math.sin(u * Math.PI * 7 + secondaryPhase);
    const y = CENTER_Y - envelope * wave;
    d += `${i === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`;
  }
  return d;
};

const STATIC_WAVE_PATH = buildSinePath(0, 0, 3.8, 0);

/**
 * Icône d'onde sinusoïdale (.wav) :
 * - OFF : onde sinusoïdale fixe (immobile).
 * - ON  : la même onde ondule de manière fluide à 60 fps sans re-rendu React.
 */
export const WavSpectrumIcon: React.FC<WavSpectrumIconProps> = ({ active, className = '' }) => {
  const pathRef = useRef<SVGPathElement | null>(null);

  useEffect(() => {
    const pathEl = pathRef.current;
    if (!pathEl) return;

    const reducedMotion =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!active || reducedMotion) {
      pathEl.setAttribute('d', STATIC_WAVE_PATH);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const animate = (now: number) => {
      const t = (now - startTime) * 0.001;
      const ampPrimary = 4.4 + 0.9 * Math.sin(t * 2.8);
      const ampSecondary = 1.4 + 0.5 * Math.cos(t * 4.1);
      pathEl.setAttribute('d', buildSinePath(t * 7.0, t * 4.3, ampPrimary, ampSecondary));
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafId);
  }, [active]);

  return (
    <svg
      viewBox="0 0 28 16"
      fill="none"
      aria-hidden="true"
      className={`h-4 w-7 overflow-visible transition-opacity duration-300 ${
        active ? 'text-current opacity-100' : 'text-current opacity-45'
      } ${className}`}
    >
      <path
        ref={pathRef}
        d={STATIC_WAVE_PATH}
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};
