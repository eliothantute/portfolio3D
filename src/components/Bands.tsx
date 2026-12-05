import React, { createContext, useContext } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { Variants } from 'framer-motion';
import { RollText } from './RollText';
import { DA_EASE } from './da';
import { useHoverColor } from './ColorRow';

/**
 * Les « bandes » du site (Offres, Contact) : de grands blocs gris en cascade, qui entrent à l'écran
 * comme un rideau et se remplissent d'une couleur de l'arbre au survol.
 * Pièces réutilisables : <BandList> (la liste), <BandItem> (une bande animée), useBandSurface (le bloc
 * gris + couleur au survol, à poser sur un lien ou un bouton), <BandSub> et <BandTitle> (les deux textes).
 */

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

// Un « contexte » React : la bande transmet son sens d'entrée à ses textes sans passer par les props.
const BandContext = createContext<{ from: 1 | -1; reduced: boolean }>({ from: -1, reduced: false });

export const BandList: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ul className="flex w-full flex-col gap-1">{children}</ul>
);

/** Une bande : sa place dans la cascade dépend de son rang (`index`). */
export const BandItem: React.FC<{ index: number; children: React.ReactNode }> = ({ index, children }) => {
  const reduced = useReducedMotion() ?? false;
  const cascade = CASCADE[index % CASCADE.length];
  // Bande collée à gauche → entre par la gauche ; bande décalée vers la droite → par la droite
  const from: 1 | -1 = cascade.ml === '0%' ? -1 : 1;
  return (
    // Le <li> (jamais masqué) détecte l'arrivée à l'écran ; le bloc intérieur porte l'animation.
    // Un élément masqué par clip-path n'est pas « vu » par le détecteur, d'où cette séparation.
    <motion.li
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.35 }}
      style={{ ['--ml' as string]: cascade.ml, ['--w' as string]: cascade.w } as React.CSSProperties}
      className="w-full sm:ml-[var(--ml)] sm:w-[var(--w)]"
    >
      <motion.div variants={bandVariants(from, reduced)}>
        <BandContext.Provider value={{ from, reduced }}>{children}</BandContext.Provider>
      </motion.div>
    </motion.li>
  );
};

/**
 * Le bloc d'une bande : fond gris au repos (encre à 5 % : gris clair sur papier blanc, gris foncé sur
 * papier noir), et au survol l'aplat d'une couleur de l'arbre du hero, puis retour au gris en fondu.
 */
export const useBandSurface = (onEnter?: () => void, onLeave?: () => void) => {
  const { handlers, textClass, layer } = useHoverColor(onEnter, onLeave);
  return {
    handlers,
    layer,
    className: `group relative isolate flex flex-col gap-3 overflow-hidden rounded-md bg-ink/[0.05] px-5 py-8 text-left transition-colors duration-500 sm:flex-row sm:items-center sm:justify-between sm:gap-10 sm:px-10 sm:py-12 lg:px-14 lg:py-16 ${textClass}`,
  };
};

/** Variante composant de useBandSurface, pour poser le bloc sur n'importe quel élément (lien, bouton…). */
export const BandSurface: React.FC<{
  onEnter?: () => void;
  onLeave?: () => void;
  children: (surface: ReturnType<typeof useBandSurface>) => React.ReactNode;
}> = ({ onEnter, onLeave, children }) => <>{children(useBandSurface(onEnter, onLeave))}</>;

/** Petit texte de la bande (à gauche sur desktop). */
export const BandSub: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => {
  const { from, reduced } = useContext(BandContext);
  return (
    <motion.span
      variants={contentVariants(from, reduced, 40)}
      className={`shrink-0 font-space-mono text-[11px] uppercase tracking-[0.04em] opacity-70 sm:max-w-[15rem] sm:text-xs lg:text-sm ${className}`}
    >
      {children}
    </motion.span>
  );
};

/** Grand titre de la bande, dont les lettres « roulent » au survol (RollText). */
// `small` : pour les textes longs d'un seul tenant (une adresse e-mail ne peut pas passer à la ligne)
const TITLE_SIZE = 'text-[34px] sm:text-[48px] lg:text-[60px] xl:text-[76px] 2xl:text-[84px]';
const TITLE_SIZE_SMALL = 'text-[20px] sm:text-[30px] lg:text-[40px] xl:text-[52px]';

export const BandTitle: React.FC<{ text: string; small?: boolean; className?: string }> = ({ text, small, className = '' }) => {
  const { from, reduced } = useContext(BandContext);
  return (
    <motion.span
      variants={contentVariants(from, reduced, 90)}
      className={`min-w-0 uppercase ${small ? TITLE_SIZE_SMALL : TITLE_SIZE} ${className}`}
      style={{ fontFamily: "'Space Mono', 'Space Mono Fallback', monospace", fontWeight: 400, lineHeight: 1.01, letterSpacing: '-0.06em' }}
    >
      <RollText text={text} />
    </motion.span>
  );
};
