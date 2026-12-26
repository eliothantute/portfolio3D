import React, { useRef } from 'react';
import { motion, useInView } from 'framer-motion';
import { Link, useLocation, useNavigate } from 'react-router';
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

export const DA_EASE = [0.16, 1, 0.3, 1] as const; // même courbe que le jeton CSS --ease-da (classe ease-da)

/**
 * Durées d'animation du site (secondes, pour framer-motion). Trois seulement, pour un rythme commun :
 * - fast : survols, petits retours visuels ;
 * - base : apparitions d'éléments ;
 * - slow : grands mouvements (titres, transitions de section).
 * Les couleurs, typos, tailles, interlettrages et arrondis sont des jetons CSS : voir @theme dans index.css.
 */
export const DA_DURATION = { fast: 0.3, base: 0.65, slow: 1.1 } as const;

/** Même largeur et mêmes marges que le hero. */
export const DA_CONTAINER = 'mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-10';

/** Libellé « barre cinéma » du hero. */
export const DA_LABEL = 'font-ui text-label uppercase [&_button]:uppercase tracking-label sm:text-xs'; // 11 px, 12 px sur grand écran

/** Grand titre : comme le logo du hero. */
// `da-title` : marque les grands titres, qui se dévoilent par le bas après chaque transition de page (index.css)
export const DA_DISPLAY = 'da-title font-title font-bold uppercase leading-[0.95] tracking-title';

/** Texte courant en capitales (comme « DÉVELOPPEUR FRONT-END REACT / VITE »). */
export const DA_CAPTION = 'font-title text-xs uppercase leading-relaxed tracking-title sm:text-sm';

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
    {aside && <span className="text-ink-muted">{aside}</span>}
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
      <div className={`flex items-center justify-between gap-4 text-ink-muted ${DA_LABEL}`}>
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
        className="mt-3 h-px w-full origin-left bg-line"
        initial={{ scaleX: 0 }}
        animate={inView ? { scaleX: 1 } : undefined}
        transition={{ duration: 1.1, ease: DA_EASE }}
      />
    </div>
  );
};

/** Lien de retour, en haut des pages de détail (« ← Retour au Labo »). */
export const BackLink: React.FC<{ to: string; children: React.ReactNode }> = ({ to, children }) => (
  <Link to={to} className={`inline-flex min-h-11 items-center gap-2 text-ink-muted transition-colors hover:text-ink ${DA_LABEL}`}>
    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
    {children}
  </Link>
);

/**
 * Bouton « Retour » des pages de rubrique : revient à la page précédente du site.
 * Si on arrive directement sur la page (lien partagé, nouvel onglet), il n'y a pas de page précédente
 * dans le site : on renvoie alors à l'accueil.
 */
export const BackButton: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  // React Router donne la clé « default » à la toute première page ouverte dans l'onglet
  const hasHistory = location.key !== 'default';
  return (
    <button
      type="button"
      onClick={() => (hasHistory ? navigate(-1) : navigate('/'))}
      className={`inline-flex min-h-11 items-center gap-2 text-ink-muted transition-colors hover:text-ink ${DA_LABEL}`}
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      {children}
    </button>
  );
};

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
  showSectionHead?: boolean;
  as?: 'h1' | 'h2';
  id?: string;
  /** Colonne étroite (page Projets avec barre latérale) : le texte passe sous le titre jusqu'au très grand écran. */
  compact?: boolean;
  /** Mobile : moins d'espace sous l'en-tête (la liste qui suit doit apparaître plus vite). */
  tight?: boolean;
}> = ({ num, label, aside, title, lead, size = 'xl', showSectionHead = true, as = 'h2', id, compact, tight }) => {
  const Title = as === 'h1' ? motion.h1 : motion.h2;
  return (
    <div className={`${tight ? 'mb-6' : 'mb-12'} sm:mb-16`}>
      {showSectionHead && <SectionHead as="p" num={num} label={label} aside={aside} />}
      <div className={`${showSectionHead ? 'mt-8 ' : ''}grid gap-4 sm:items-end sm:gap-10 ${compact ? 'xl:grid-cols-[minmax(0,1fr)_minmax(16rem,0.42fr)]' : 'sm:grid-cols-[minmax(0,1fr)_minmax(16rem,0.42fr)]'}`}>
        <Title id={id} {...daReveal()} className={`min-w-0 break-words text-ink ${INTRO_SIZE[size]} ${DA_DISPLAY}`}>
          {title}
        </Title>
        {lead && (
          // Texte de présentation : typo d'interface (font-ui), en minuscules, interligne aéré (celui de text-body),
          // largeur limitée (~42 caractères par ligne) et `text-pretty` pour éviter un mot seul en fin de paragraphe
          <motion.p
            {...daReveal(0.1)}
            className="font-ui max-w-[42ch] text-pretty text-body text-ink/80 sm:pb-3 sm:text-large"
          >
            {lead}
          </motion.p>
        )}
      </div>
    </div>
  );
};

/** Ligne d'information des pages de détail : filet, intitulé à gauche, contenu à droite. */
export const InfoRow: React.FC<{ id: string; title: string; children: React.ReactNode }> = ({ id, title, children }) => (
  <section className="grid gap-4 border-t border-line py-8 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] sm:gap-10" aria-labelledby={id}>
    <h2 id={id} className={`font-normal text-ink-muted ${DA_LABEL}`}>
      {title}
    </h2>
    <div className="max-w-3xl font-title text-sm leading-relaxed text-ink sm:text-base">{children}</div>
  </section>
);
