import React, { useEffect, useRef } from 'react';
import { animate, motion, useInView, useReducedMotion } from 'framer-motion';

/**
 * Compteur qui « gonfle » : à l'arrivée à l'écran, le chiffre monte de 0 à `to` (ralentissant vers la fin) pendant que
 * le chiffre grossit depuis une petite taille et dépasse un peu sa taille finale avant de se poser (ressort).
 * Le chiffre final est dans le HTML (lecture sans JavaScript, référencement) ; l'animation ne se joue qu'une fois.
 * Avec « réduire les animations » activé, le chiffre final s'affiche directement.
 */
export const CountUp: React.FC<{ to: number; duration?: number; className?: string }> = ({ to, duration = 2.4, className = '' }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  const inView = useInView(ref, { once: true, amount: 0.7 });
  const started = useRef(false);

  // avant l'arrivée à l'écran, le compteur est à 0 (posé avant l'affichage : pas de flash du chiffre final)
  useEffect(() => {
    if (!reduced && textRef.current && !started.current) textRef.current.textContent = '0';
  }, [reduced]);

  useEffect(() => {
    if (reduced || !inView || started.current || !textRef.current) return;
    started.current = true;
    const controls = animate(0, to, {
      duration,
      ease: [0.4, 0, 0.2, 1], // démarrage doux puis ralentissement : on voit les chiffres défiler
      onUpdate: (v) => {
        if (textRef.current) textRef.current.textContent = String(Math.round(v));
      },
    });
    return () => controls.stop();
  }, [inView, reduced, to, duration]);

  return (
    <motion.span
      ref={ref}
      initial={reduced ? false : { scale: 0.45, opacity: 0.2 }}
      animate={inView || reduced ? { scale: 1, opacity: 1 } : undefined}
      transition={{ type: 'spring', stiffness: 150, damping: 9, mass: 0.9 }}
      style={{ transformOrigin: '0% 100%' }}
      className={`inline-block tabular-nums ${className}`}
    >
      <span ref={textRef}>{to}</span>
    </motion.span>
  );
};
