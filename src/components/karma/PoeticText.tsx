import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Language } from '../../types';

/**
 * Relire ses mots : quand on clique sur son propre point, le texte revient doucement,
 * mot après mot, comme une brume qui se condense (flou → net), puis la signature.
 * Il reste un moment, puis se dissipe vers le haut. Un clic, ou Échap, le referme plus tôt.
 *
 * Les mots ne sont gardés que dans ce navigateur : personne d'autre ne peut les relire.
 */
const WORD_STEP = 0.22;
const WORD_FADE = 1.8;

export const PoeticText: React.FC<{
  lang: Language;
  name: string;
  /** null : les mots ont été laissés depuis un autre navigateur, on ne peut plus les relire ici */
  message: string | null;
  onClose: () => void;
}> = ({ lang, name, message, onClose }) => {
  const [shown, setShown] = useState(true);
  const text =
    message ??
    (lang === 'fr'
      ? 'Vos mots sont partis en fumée. Ils vivent encore quelque part dans l’univers.'
      : 'Your words went up in smoke. They still live somewhere in the universe.');
  const words = text.split(/\s+/).filter(Boolean);
  const reveal = words.length * WORD_STEP + WORD_FADE;
  const hold = reveal + Math.max(4, words.length * 0.45);

  useEffect(() => {
    const id = window.setTimeout(() => setShown(false), hold * 1000);
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShown(false);
    };
    window.addEventListener('keydown', key);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener('keydown', key);
    };
  }, [hold]);

  return (
    <AnimatePresence onExitComplete={onClose}>
      {shown && (
        <motion.div
          key="poem"
          role="dialog"
          aria-label={lang === 'fr' ? `Les mots de ${name}` : `${name}'s words`}
          onClick={() => setShown(false)}
          className="fixed inset-0 z-40 flex cursor-pointer items-center justify-center px-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 2.4, ease: 'easeInOut' } }}
          transition={{ duration: 1.6 }}
        >
          {/* Voile : l'univers recule un peu derrière les mots */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{ background: 'radial-gradient(ellipse at center, rgba(3,4,10,0.72) 0%, rgba(3,4,10,0.45) 45%, rgba(3,4,10,0) 80%)' }}
          />
          <motion.div
            className="relative max-w-[34rem] text-center"
            exit={{ y: -24, filter: 'blur(10px)', transition: { duration: 2.4, ease: 'easeIn' } }}
          >
            <p className="text-lg font-light italic leading-[2.1] tracking-[0.04em] text-[#E6EEFF] sm:text-2xl sm:leading-[2.1]">
              {words.map((w, i) => (
                <React.Fragment key={i}>
                <motion.span
                  className="inline-block"
                  initial={{ opacity: 0, filter: 'blur(10px)', y: 8 }}
                  animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
                  transition={{ delay: 0.6 + i * WORD_STEP, duration: WORD_FADE, ease: [0.22, 1, 0.36, 1] }}
                  style={{ textShadow: '0 0 18px rgba(220,230,255,0.35)' }}
                >
                  {w}
                </motion.span>{' '}
                </React.Fragment>
              ))}
            </p>
            <motion.p
              className="mt-8 font-mono text-[10px] uppercase tracking-[0.4em] text-[#DCE6FF]/55"
              initial={{ opacity: 0, letterSpacing: '0.8em' }}
              animate={{ opacity: 1, letterSpacing: '0.4em' }}
              transition={{ delay: 0.6 + reveal * 0.85, duration: 2.2, ease: 'easeOut' }}
            >
              — {name}
            </motion.p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
