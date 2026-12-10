import React from 'react';
import { motion, useTransform, type MotionValue } from 'framer-motion';

/**
 * Texte qui se dévoile au défilement :
 * - `by="char"` : il « s'écrit » sous nos yeux, lettre après lettre, chacune en fondu court (`write`) ;
 *   les lettres sont regroupées par mot, pour qu'une ligne ne coupe jamais un mot en deux ;
 * - sans `write` : chaque lettre monte légèrement en apparaissant (titre).
 * Le texte complet reste lisible par les lecteurs d'écran (aria-label), les morceaux leur sont masqués.
 */
export const Reveal: React.FC<{
  text: string;
  progress: MotionValue<number>;
  range: [number, number];
  write?: boolean;
  className?: string;
}> = ({ text, progress, range, write = false, className = '' }) => {
  const [start, end] = range;
  const chars = Array.from(text);
  // Durée du fondu d'une lettre : courte pour l'écriture (on voit la ligne avancer), plus longue pour le titre
  const len = (end - start) * (write ? 0.06 : 0.35);
  const step = chars.length > 1 ? (end - start - len) / (chars.length - 1) : 0;
  // Mots (avec leur position de départ dans le texte) et espaces
  const tokens: { word: string; at: number }[] = [];
  let index = 0;
  for (const token of text.split(/(\s+)/)) {
    if (token) tokens.push({ word: token, at: index });
    index += Array.from(token).length;
  }
  return (
    <span aria-label={text} role="text" className={className}>
      {tokens.map(({ word, at: first }, w) =>
        /^\s+$/.test(word) ? (
          <span key={w} aria-hidden="true">
            {word}
          </span>
        ) : (
          <span key={w} aria-hidden="true" className="inline-block whitespace-nowrap">
            {Array.from(word).map((ch, c) => {
              const from = start + (first + c) * step;
              return <RevealPart key={c} part={ch} progress={progress} from={from} to={from + len} rise={!write} />;
            })}
          </span>
        )
      )}
    </span>
  );
};

const RevealPart: React.FC<{ part: string; progress: MotionValue<number>; from: number; to: number; rise: boolean }> = ({
  part,
  progress,
  from,
  to,
  rise,
}) => {
  const opacity = useTransform(progress, [from, to], [0, 1]);
  const y = useTransform(progress, [from, to], [rise ? '0.35em' : '0em', '0em']);
  return (
    <motion.span style={{ opacity, y }} className="inline-block whitespace-pre">
      {part}
    </motion.span>
  );
};
