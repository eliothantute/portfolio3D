import React, { useRef } from 'react';
import { useInView } from 'framer-motion';
import { clipPolygon } from './katana';

// Coupe fixe, en % de la boîte du mot : légèrement en diagonale, montante de gauche à droite.
// (Les points dépassent du mot : la droite le traverse de part en part.)
const CUT_START = { x: -5, y: 68 };
const CUT_END = { x: 105, y: 34 };
const CLIP_BOTTOM = clipPolygon(100, 100, CUT_START, CUT_END, 1);
const CLIP_TOP = clipPolygon(100, 100, CUT_START, CUT_END, -1);

/**
 * Titre tranché au katana, version « statique » de l'effet du hero.
 * Quand le titre arrive à l'écran, un coup de sabre le traverse une fois (la même traînée lumineuse
 * que dans le hero), puis les deux moitiés glissent un peu le long de la coupe et restent figées.
 *
 * Comment ça marche : le mot est affiché deux fois, l'une masquée sur la moitié haute, l'autre sur la
 * moitié basse (clip-path). Les décalages sont en `em` : ils suivent la taille du titre.
 */
export const KatanaText: React.FC<{ text: string; delay?: number; className?: string }> = ({ text, delay = 0, className = '' }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const cut = useInView(ref, { once: true, amount: 0.6 });
  const timing = { '--katana-delay': `${delay}ms` } as React.CSSProperties;

  return (
    <span ref={ref} className={`relative inline-block ${cut ? 'is-cut' : ''} ${className}`} style={timing}>
      {/* Le mot « réel » (invisible) garde la place et reste lu par les lecteurs d'écran */}
      <span className="opacity-0">{text}</span>
      <span
        aria-hidden="true"
        className="katana-cut-piece absolute inset-0"
        style={{ clipPath: CLIP_TOP, '--katana-x': '-0.035em', '--katana-y': '-0.012em' } as React.CSSProperties}
      >
        {text}
      </span>
      <span
        aria-hidden="true"
        className="katana-cut-piece absolute inset-0"
        style={{ clipPath: CLIP_BOTTOM, '--katana-x': '0.035em', '--katana-y': '0.022em' } as React.CSSProperties}
      >
        {text}
      </span>
      {cut && (
        // La traînée du sabre, tracée une fois puis effacée. viewBox en % (0–100) étiré sur le mot ;
        // `vectorEffect` garde un trait fin même quand le dessin est étiré.
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
          <path
            className="katana-trail katana-trail-ink"
            d={`M ${CUT_START.x} ${CUT_START.y} L ${CUT_END.x} ${CUT_END.y}`}
            pathLength={1}
            vectorEffect="non-scaling-stroke"
            style={{ animationDelay: `${delay}ms` }}
          />
        </svg>
      )}
    </span>
  );
};
