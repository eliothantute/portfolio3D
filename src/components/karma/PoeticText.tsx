import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Language } from '../../types';

/**
 * Lire les mots d'une étoile : quand on clique sur elle, la caméra s'en approche et le texte revient doucement,
 * mot après mot, comme une brume qui se condense (flou → net), puis la signature.
 * Il reste un moment, puis se dissipe vers le haut. Un clic, ou Échap, le referme plus tôt.
 *
 * Les mots sont publics s'ils ont été laissés en le sachant ; les plus anciens restent privés.
 */
const WORD_STEP = 0.22;
const WORD_FADE = 1.8;

export const PoeticText: React.FC<{
  lang: Language;
  name: string;
  /** null : mots illisibles (privés, ou laissés depuis un autre navigateur) */
  message: string | null;
  /** L'étoile est celle de ce visiteur */
  mine?: boolean;
  /** Teinte de l'étoile (signature) */
  tint?: string;
  onClose: () => void;
}> = ({ lang, name, message, mine = true, tint = '#DCE6FF', onClose }) => {
  const [shown, setShown] = useState(true);
  const fr = lang === 'fr';
  const text =
    message ??
    (mine
      ? fr
        ? 'Vos mots sont partis en fumée. Ils vivent encore quelque part dans l’univers.'
        : 'Your words went up in smoke. They still live somewhere in the universe.'
      : fr
        ? 'Ses mots sont partis en fumée. Seul son nom est resté parmi les étoiles.'
        : 'Their words went up in smoke. Only their name remains among the stars.');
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
          className="fixed inset-0 z-40 flex cursor-pointer items-end justify-center px-6 pb-[14vh]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 2.4, ease: 'easeInOut' } }}
          transition={{ duration: 1.6 }}
        >
          {/* Voile : l'univers recule un peu derrière les mots */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{ background: 'radial-gradient(ellipse 70% 45% at 50% 78%, rgba(3,4,10,0.75) 0%, rgba(3,4,10,0.4) 55%, rgba(3,4,10,0) 100%)' }}
          />
          <motion.div
            className="relative max-w-[34rem] text-center"
            exit={{ y: -24, filter: 'blur(10px)', transition: { duration: 2.4, ease: 'easeIn' } }}
          >
            <p className="text-2xl font-light italic leading-[1.6] text-[#E6EEFF] sm:text-[2rem] sm:leading-[1.55]" style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}>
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
              style={{ color: tint }}
              className="mt-8 font-mono text-[10px] uppercase tracking-[0.4em] opacity-80"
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
