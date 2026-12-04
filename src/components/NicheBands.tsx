import React from 'react';
import { Link } from 'react-router';
import { motion, useReducedMotion } from 'framer-motion';
import type { Variants } from 'framer-motion';
import { OFFRES } from '../content/offres';
import { RollText } from './RollText';
import { Language } from '../types';
import { DA_CONTAINER, DA_EASE, SectionHead } from './da';
import { useHoverColor } from './ColorRow';

// Bandes grises en cascade : chacune commence et finit à un point différent de la largeur de l'écran.
const CASCADE = [
  { ml: '0%', w: '84%' },
  { ml: '8%', w: '92%' },
  { ml: '0%', w: '84%' },
];

// Apparition « motion design » : chaque bande entre par le côté où elle est ancrée
// (gauche si elle part du bord gauche, droite si elle est décalée) au moment où elle arrive à l'écran.
// 1. la bande glisse et se dévoile comme un rideau (clip-path) ;
// 2. puis son contenu suit, en décalé : le sous-titre, puis le grand titre.
// Les « variants » de framer-motion se transmettent aux enfants : le parent pilote le timing.
const bandVariants = (from: 1 | -1, reduced: boolean): Variants => ({
  hidden: reduced
    ? { opacity: 0 }
    : {
        opacity: 0,
        x: `${from * 14}%`,
        clipPath: from < 0 ? 'inset(0% 100% 0% 0%)' : 'inset(0% 0% 0% 100%)',
      },
  show: {
    opacity: 1,
    x: '0%',
    clipPath: 'inset(0% 0% 0% 0%)',
    transition: { duration: 1.1, ease: DA_EASE, staggerChildren: 0.12, delayChildren: 0.35 },
  },
});

const contentVariants = (from: 1 | -1, reduced: boolean, distance: number): Variants => ({
  hidden: reduced ? { opacity: 0 } : { opacity: 0, x: from * distance },
  show: { opacity: 1, x: 0, transition: { duration: 0.9, ease: DA_EASE } },
});

/**
 * Lien d'une bande : fond gris au repos, et au survol le même effet que les lignes de projets
 * (aplat d'une couleur de l'arbre du hero, puis retour au gris en fondu).
 */
const OfferLink: React.FC<{ to: string; children: React.ReactNode }> = ({ to, children }) => {
  const { handlers, textClass, layer } = useHoverColor();
  return (
    <Link
      to={to}
      {...handlers}
      className={`group relative isolate flex flex-col gap-3 overflow-hidden rounded-md bg-ink/[0.05] px-5 py-8 transition-colors duration-500 sm:flex-row sm:items-center sm:justify-between sm:gap-10 sm:px-10 sm:py-12 lg:px-14 lg:py-16 ${textClass}`}
    >
      {layer}
      {children}
    </Link>
  );
};

// Une bande grise par offre : petit sous-titre à gauche, grand titre Space Mono à droite.
export const NicheBands: React.FC<{ num: string; lang: Language }> = ({ num, lang }) => {
  const reduced = useReducedMotion() ?? false;

  return (
    <section id="modes" className="relative z-10 scroll-mt-24 pt-20 sm:pt-28" aria-labelledby="offres-titre">
      <SectionHead
        id="offres-titre"
        className={`${DA_CONTAINER} mb-6`}
        num={num}
        label={lang === 'fr' ? 'Mes offres' : 'My offers'}
      />

      <ul className="flex w-full flex-col gap-1">
        {OFFRES.map((o, index) => {
          const [audience, promise] = o.carte.split(' : ');
          const cascade = CASCADE[index % CASCADE.length];
          // Bande collée à gauche → entre par la gauche ; bande décalée vers la droite → par la droite
          const from: 1 | -1 = cascade.ml === '0%' ? -1 : 1;

          return (
            // Le <li> (jamais masqué) détecte l'arrivée à l'écran ; le bloc intérieur porte l'animation.
            // Un élément masqué par clip-path n'est pas « vu » par le détecteur, d'où cette séparation.
            <motion.li
              key={o.slug}
              initial="hidden"
              whileInView="show"
              viewport={{ once: true, amount: 0.35 }}
              style={{ ['--ml' as string]: cascade.ml, ['--w' as string]: cascade.w } as React.CSSProperties}
              className="w-full sm:ml-[var(--ml)] sm:w-[var(--w)]"
            >
              <motion.div variants={bandVariants(from, reduced)}>
                {/* Gris = encre à 5 % : gris clair sur papier blanc, gris foncé sur papier noir */}
                <OfferLink to={`/${o.slug}`}>
                  <motion.span
                    variants={contentVariants(from, reduced, 40)}
                    className="font-space-mono shrink-0 text-[11px] uppercase tracking-[0.04em] opacity-70 sm:max-w-[15rem] sm:text-xs lg:text-sm"
                  >
                    {promise}.
                  </motion.span>

                  <motion.span
                    variants={contentVariants(from, reduced, 90)}
                    className="min-w-0 text-[34px] uppercase sm:text-[48px] lg:text-[60px] xl:text-[76px] 2xl:text-[84px]"
                    style={{ fontFamily: "'Space Mono', 'Space Mono Fallback', monospace", fontWeight: 400, lineHeight: 1.01, letterSpacing: '-0.06em' }}
                  >
                    <RollText text={audience} />
                  </motion.span>
                </OfferLink>
              </motion.div>
            </motion.li>
          );
        })}
      </ul>
    </section>
  );
};
