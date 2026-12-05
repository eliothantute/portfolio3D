import React, { useRef } from 'react';
import { motion, useInView } from 'framer-motion';
import { Link } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { ScrambleText } from './ScrambleText';

/*
 * Direction artistique du site, tirée du header / hero :
 * - papier & encre (bg-paper / text-ink), filets de 1 px, ni boîtes grises, ni arrondis, ni pastilles ;
 * - titres : Space Mono gras en capitales, très serrés (comme le logo ELIOT LAB) ;
 * - libellés : JetBrains Mono en petites capitales très espacées ;
 * - une seule couleur vive : l'aplat « couleur de l'arbre » au survol (useHoverColor) et le point vert ;
 * - animations : montée en fondu (hero-in) et libellés qui se décodent (ScrambleText).
 * Toutes les sections importent ces réglages : modifier ici harmonise tout le site.
 */

export const DA_EASE = [0.16, 1, 0.3, 1] as const;

/** Même largeur et mêmes marges que le hero. */
export const DA_CONTAINER = 'mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-10';

/** Libellé « barre cinéma » du hero. */
export const DA_LABEL = 'font-mono text-[10px] uppercase [&_button]:uppercase tracking-[0.25em] sm:text-xs sm:tracking-[0.3em]';

/** Grand titre : comme le logo du hero. */
// `da-title` : marque les grands titres, qui se dévoilent par le bas après chaque transition de page (index.css)
export const DA_DISPLAY = 'da-title font-space-mono font-bold uppercase leading-[0.95] tracking-[-0.02em]';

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
 * En-tête de section : « 01 — LIBELLÉ ········· complément », puis un filet.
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
          <span>{num} — </span>
          {/* Le texte réel reste lisible par les lecteurs d'écran ; seul l'affichage se décode */}
          <span className="sr-only">{label}</span>
          <span aria-hidden="true">{inView ? <ScrambleText text={label} /> : <span className="opacity-0">{label}</span>}</span>
        </Tag>
        {aside && <div className="hidden text-right sm:block">{aside}</div>}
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

/** Lien de retour, en haut des pages de détail (« ← Retour au Labo »). */
export const BackLink: React.FC<{ to: string; children: React.ReactNode }> = ({ to, children }) => (
  <Link to={to} className={`inline-flex min-h-11 items-center gap-2 text-ink/60 transition-colors hover:text-ink ${DA_LABEL}`}>
    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
    {children}
  </Link>
);

const INTRO_SIZE = {
  // Pages de rubrique (PROJETS, LABO) : le titre occupe toute la largeur
  xl: 'text-[22vw] sm:text-[16vw] lg:text-[14rem]',
  // Pages de détail : les noms de projets sont plus longs
  lg: 'text-[12vw] sm:text-[8vw] lg:text-[7.5rem]',
} as const;

/**
 * Ouverture commune à toutes les pages : en-tête numéroté, puis grand titre à gauche et
 * court texte de présentation à droite (dessous sur mobile). Une seule mise en page pour tout le site.
 */
export const PageIntro: React.FC<{
  num: string;
  label: string;
  aside?: React.ReactNode;
  title: React.ReactNode;
  lead?: React.ReactNode;
  size?: keyof typeof INTRO_SIZE;
  as?: 'h1' | 'h2';
  id?: string;
}> = ({ num, label, aside, title, lead, size = 'xl', as = 'h2', id }) => {
  const Title = as === 'h1' ? motion.h1 : motion.h2;
  return (
    <div className="mb-12 sm:mb-16">
      <SectionHead as="p" num={num} label={label} aside={aside} />
      <div className="mt-8 grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(16rem,0.42fr)] sm:items-end sm:gap-10">
        <Title id={id} {...daReveal()} className={`min-w-0 break-words text-ink ${INTRO_SIZE[size]} ${DA_DISPLAY}`}>
          {title}
        </Title>
        {lead && (
          <motion.p {...daReveal(0.1)} className={`text-ink/70 sm:pb-4 ${DA_CAPTION}`}>
            {lead}
          </motion.p>
        )}
      </div>
    </div>
  );
};

/** Ligne d'information des pages de détail : filet, intitulé à gauche, contenu à droite. */
export const InfoRow: React.FC<{ id: string; title: string; children: React.ReactNode }> = ({ id, title, children }) => (
  <section className="grid gap-4 border-t border-ink/15 py-8 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] sm:gap-10" aria-labelledby={id}>
    <h2 id={id} className={`font-normal text-ink/60 ${DA_LABEL}`}>
      {title}
    </h2>
    <div className="max-w-3xl font-space-mono text-sm leading-relaxed text-ink sm:text-base">{children}</div>
  </section>
);
