import React, { useRef } from 'react';
import { motion, useInView } from 'framer-motion';
import { ScrambleText } from './ScrambleText';

/*
 * Direction artistique du site, tirée du header / hero :
 * - papier & encre (bg-paper / text-ink), filets de 1 px, ni boîtes grises, ni arrondis, ni pastilles ;
 * - titres : Space Mono gras en capitales, très serrés (comme le logo ELIOT LAB) ;
 * - libellés : JetBrains Mono en petites capitales très espacées (comme « 3D // INTERACTIVE ») ;
 * - animations : montée en fondu (hero-in) et libellés qui se décodent (ScrambleText).
 * Toutes les sections importent ces réglages : modifier ici harmonise tout le site.
 */

export const DA_EASE = [0.16, 1, 0.3, 1] as const;

/** Même largeur et mêmes marges que le hero. */
export const DA_CONTAINER = 'mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-10';

/** Libellé « barre cinéma » du hero. */
export const DA_LABEL = 'font-mono text-[10px] uppercase [&_button]:uppercase tracking-[0.25em] sm:text-xs sm:tracking-[0.3em]';

/** Grand titre : comme le logo du hero. */
export const DA_DISPLAY = 'font-space-mono font-bold uppercase leading-[0.95] tracking-[-0.02em]';

/** Texte courant en capitales (comme « DÉVELOPPEUR FRONT-END REACT / VITE »). */
export const DA_CAPTION = 'font-space-mono text-xs uppercase leading-relaxed tracking-[-0.01em] sm:text-sm';

/** Apparition des titres : la même montée en fondu que le hero (24 px, 0,8 s). */
export const daReveal = (delay = 0) => ({
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.3 },
  transition: { duration: 0.8, delay, ease: DA_EASE },
});

/**
 * Sous-en-tête d'un élément à l'intérieur d'une section (ex. chaque expérience du Labo) :
 * filet plein, puis « 01 — Nom ········· complément ».
 */
export const SubHead: React.FC<{ index: string; label: string; aside?: React.ReactNode }> = ({ index, label, aside }) => (
  <div className={`flex items-center justify-between gap-4 border-t border-ink pt-3 text-ink ${DA_LABEL}`}>
    <h3 className="font-normal">
      {index} — {label}
    </h3>
    {aside && <span className="text-ink/60">{aside}</span>}
  </div>
);

/**
 * En-tête de section, calqué sur la barre du bas du hero :
 * « 01 // LIBELLÉ ········· complément ········· + », puis un filet.
 * Le libellé se décode (ScrambleText) quand la section arrive à l'écran.
 */
export const SectionHead: React.FC<{
  num: string;
  label: string;
  aside?: React.ReactNode;
  id?: string;
  className?: string;
  /** « p » quand un grand titre (h2) suit déjà dans la section. */
  as?: 'h2' | 'p';
}> = ({ num, label, aside, id, className = '', as: Tag = 'h2' }) => {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });

  return (
    <div ref={ref} className={className}>
      <div className={`flex items-center justify-between gap-4 text-ink/60 ${DA_LABEL}`}>
        <Tag id={id} className="font-normal">
          <span>{num} // </span>
          {/* Le texte réel reste lisible par les lecteurs d'écran ; seul l'affichage se décode */}
          <span className="sr-only">{label}</span>
          <span aria-hidden="true">{inView ? <ScrambleText text={label} /> : <span className="opacity-0">{label}</span>}</span>
        </Tag>
        {aside && <div className="hidden text-center sm:block">{aside}</div>}
        <span aria-hidden="true">+</span>
      </div>
      <motion.div
        aria-hidden="true"
        className="mt-3 h-px w-full origin-left bg-ink/15"
        initial={{ scaleX: 0 }}
        animate={inView ? { scaleX: 1 } : undefined}
        transition={{ duration: 1.1, ease: DA_EASE }}
      />
    </div>
  );
};
