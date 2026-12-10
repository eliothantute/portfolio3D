import React from 'react';
import { motion, useTransform, type MotionValue } from 'framer-motion';

/**
 * Transition en bandes, pilotée par le défilement (aucune animation autonome : en remontant, tout se rembobine).
 * Les bandes arrivent l'une après l'autre jusqu'à couvrir l'écran (autour de `center`), puis repartent
 * dans le même sens et dévoilent ce qui est derrière.
 *
 * - `axis="x"` : bandes horizontales, qui traversent l'écran de côté (les paires depuis la gauche, les impaires
 *   depuis la droite) ;
 * - `axis="y"` : bandes verticales, qui montent depuis le bas et repartent par le haut, de gauche à droite.
 *
 * `progress`, `center`, `half` et `bandLen` sont dans la même unité (progression 0 → 1, ou hauteur d'écran…) :
 * - `half` : durée de l'arrivée (et du départ) de l'ensemble des bandes ;
 * - `bandLen` : durée du passage d'une seule bande (le reste sert au décalage entre les bandes).
 */
export const BandWipe: React.FC<{
  progress: MotionValue<number>;
  center: number;
  half: number;
  bandLen: number;
  count: number;
  axis: 'x' | 'y';
}> = ({ progress, center, half, bandLen, count, axis }) => (
  <>
    {Array.from({ length: count }, (_, i) => (
      <Band key={i} i={i} count={count} axis={axis} progress={progress} center={center} half={half} bandLen={bandLen} />
    ))}
  </>
);

const Band: React.FC<{
  i: number;
  count: number;
  axis: 'x' | 'y';
  progress: MotionValue<number>;
  center: number;
  half: number;
  bandLen: number;
}> = ({ i, count, axis, progress, center, half, bandLen }) => {
  const step = count > 1 ? (half - bandLen) / (count - 1) : 0;
  const inStart = center - half + i * step;
  const outStart = center + i * step;
  // Sens : horizontales alternées gauche / droite ; verticales toujours du bas vers le haut
  const from = axis === 'y' ? 101 : i % 2 === 0 ? -101 : 101;
  const shift = useTransform(progress, [inStart, inStart + bandLen, outStart, outStart + bandLen], [from, 0, 0, -from]);
  const offset = useTransform(shift, (v) => `${v}%`);
  const size = `${100 / count + 0.15}%`; // léger recouvrement : pas de fente entre deux bandes
  const place = `${(i * 100) / count}%`;

  return (
    <motion.div
      style={
        axis === 'y'
          ? { y: offset, left: place, width: size }
          : { x: offset, top: place, height: size }
      }
      className={`absolute bg-ink ${axis === 'y' ? 'inset-y-0' : 'inset-x-0'}`}
    >
      {/* Filet très discret sur l'arête qui avance : donne du relief sans couleur */}
      <span className={`absolute bg-paper/10 ${axis === 'y' ? 'inset-x-0 top-0 h-px' : 'inset-y-0 w-px ' + (from < 0 ? 'right-0' : 'left-0')}`} />
    </motion.div>
  );
};
