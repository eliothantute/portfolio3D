import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Language } from '../../types';

const TEXT = {
  fr: {
    maxim: 'L’énergie suit l’intention',
    steps: ['Laisser une trace', 'Écrire', 'Partager'],
    stepLabel: (n: number, of: number) => `Étape ${n} sur ${of}`,
    clickMouse: 'Cliquez n’importe où dans l’univers pour y laisser votre trace',
    clickTouch: 'Touchez l’univers pour y laisser votre trace',
    keyboard: 'Au clavier : Entrée ou Espace laisse une trace.',
  },
  en: {
    maxim: 'Energy follows intention',
    steps: ['Leave a trace', 'Write', 'Share'],
    stepLabel: (n: number, of: number) => `Step ${n} of ${of}`,
    clickMouse: 'Click anywhere in the universe to leave your trace',
    clickTouch: 'Tap the universe to leave your trace',
    keyboard: 'With a keyboard: Enter or Space leaves a trace.',
  },
} as const;

const MONO = 'font-ui uppercase tracking-[0.3em]';
const SERIF = { fontFamily: "'Cormorant Garamond', Georgia, serif" };

/**
 * Le parcours du visiteur, en trois étapes et dans cet ordre :
 *  1. laisser une trace en cliquant (l'invitation est écrite en grand tant qu'il ne l'a pas fait) ;
 *  2. écrire quelques mots (le bouton apparaît seulement après la première trace) ;
 *  3. partager son étoile (seulement après avoir écrit).
 * Une petite frise indique où l'on en est ; l'étape courante est annoncée aux lecteurs d'écran.
 */
export const JourneyGuide: React.FC<{
  lang: Language;
  visible: boolean;
  /** 1 : pas encore de trace ; 2 : trace laissée, pas encore de mots ; 3 : mots laissés */
  step: 1 | 2 | 3;
  coarse: boolean;
}> = ({ lang, visible, step, coarse }) => {
  const t = TEXT[lang === 'fr' ? 'fr' : 'en'];
  const current = t.steps[step - 1];

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="journey"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.2 }}
          className="pointer-events-none"
        >
          {/* Étape 1 : l'invitation à cliquer, bien visible au centre bas de l'écran */}
          <AnimatePresence>
            {step === 1 && (
              <motion.p
                key="click"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8, filter: 'blur(6px)' }}
                transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
                className="fixed bottom-24 left-1/2 z-30 w-[min(90vw,40rem)] -translate-x-1/2 text-center italic leading-snug text-[#F2F6FF] max-sm:bottom-[12.5rem]"
                style={{ ...SERIF, textShadow: '0 0 18px rgba(3,4,10,0.95), 0 0 28px rgba(159,194,255,0.35)' }}
              >
                {/* La maxime, en grand ; l'invitation à cliquer, plus discrète, en dessous */}
                <span className="block text-[1.9rem] leading-tight sm:text-[2.6rem]">{t.maxim}</span>
                <motion.span
                  className="mt-2 block text-[1.05rem] sm:text-[1.3rem]"
                  animate={{ opacity: [0.7, 1, 0.7] }}
                  transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
                >
                  {coarse ? t.clickTouch : t.clickMouse}
                </motion.span>
              </motion.p>
            )}
          </AnimatePresence>

          {/* Frise des étapes */}
          <ol
            aria-label={lang === 'fr' ? 'Votre parcours' : 'Your journey'}
            className={`fixed bottom-8 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap max-sm:bottom-36 max-sm:tracking-[0.14em] sm:gap-3 ${MONO} text-[9px] sm:text-[10px]`}
          >
            {t.steps.map((label, i) => {
              const n = i + 1;
              const done = n < step;
              const active = n === step;
              return (
                <li key={label} className="flex items-center gap-2 sm:gap-3" aria-current={active ? 'step' : undefined}>
                  {i > 0 && <span aria-hidden="true" className="h-px w-3 bg-[#DCE6FF]/25 sm:w-8" />}
                  <span
                    className={`inline-flex items-center gap-1.5 sm:gap-2 transition-colors duration-700 ${
                      active ? 'text-[#FFFFFF]' : done ? 'text-[#9FC2FF]/80' : 'text-[#DCE6FF]/35'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`inline-flex h-4 w-4 items-center justify-center rounded-full border text-[8px] tracking-normal transition-colors duration-700 ${
                        active ? 'border-[#FFFFFF] bg-[#FFFFFF]/15' : done ? 'border-[#9FC2FF]/70' : 'border-[#DCE6FF]/30'
                      }`}
                    >
                      {done ? '✓' : n}
                    </span>
                    <span>
                      {label}
                      {done && <span className="sr-only">{lang === 'fr' ? ' (fait)' : ' (done)'}</span>}
                    </span>
                  </span>
                </li>
              );
            })}
          </ol>

          {/* Annonce de l'étape courante aux lecteurs d'écran */}
          <p className="sr-only" role="status" aria-live="polite">
            {`${t.stepLabel(step, 3)} : ${current}. ${step === 1 ? `${coarse ? t.clickTouch : t.clickMouse}. ${t.keyboard}` : ''}`}
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
