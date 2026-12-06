import React, { useRef } from 'react';
import { motion, useInView, useReducedMotion } from 'framer-motion';
import { DA_EASE } from './da';
import { useLetterCuts } from './useLetterCuts';

/**
 * Grand titre animé et interactif (PROJETS, LABO) :
 * 1. Animation : à l'arrivée à l'écran, chaque lettre monte de derrière une ligne invisible, l'une après
 *    l'autre (le même geste que le rideau de transition entre les pages).
 * 2. Interaction : au survol, le curseur laisse de fines entailles dans les lettres, qui se referment
 *    (le même effet que le grand « ELIOT LAB » de l'accueil, voir useLetterCuts).
 * Le texte reste entier et lisible : rien n'est découpé au repos.
 */
export const InteractiveTitle: React.FC<{ text: string; delay?: number }> = ({ text, delay = 0.15 }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useInView(ref, { once: true, amount: 0.4 });
  const reduced = useReducedMotion();
  const cuts = useLetterCuts(ref);

  return (
    <span
      ref={ref}
      className="relative inline-block cursor-crosshair"
      onPointerMove={(e) => cuts.onPointerMove(e.clientX, e.clientY)}
      onPointerLeave={cuts.onPointerLeave}
    >
      {/* Le mot entier pour les lecteurs d'écran ; les lettres animées sont décoratives */}
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="inline-flex overflow-hidden pb-[0.06em]">
        {[...text].map((char, i) => (
          <motion.span
            key={i}
            className="inline-block whitespace-pre"
            initial={reduced ? false : { y: '110%' }}
            animate={shown ? { y: '0%' } : undefined}
            transition={{ duration: 0.8, delay: delay + i * 0.05, ease: DA_EASE }}
          >
            {char}
          </motion.span>
        ))}
      </span>
    </span>
  );
};
