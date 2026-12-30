import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { Language, Project } from '../types';
import { DA_CONTAINER, DA_EASE } from './da';
import { ProjectMedia } from './ProjectCardGrid';
import { useHoverColor } from './ColorRow';
import { BandItem, BandList, BandSub, BandTitle, useBandSurface } from './Bands';
import { SELECTED } from '../content/siteMenu';
import { KIND_LABELS, contentFor, type ProjectTag } from '../content/projets';
import { prefetchPath } from '../routes/pageLoaders';

/** Projets mis en avant : ils ouvrent la liste, dans cet ordre (les autres de SELECTED suivent). */
const FEATURED = ['diorama', 'elora', 'spirit-of-siam', 'le-7-5-club', 'chouquette'];
/** Projets retirés de la liste de l'accueil seulement (leurs pages et la page Projets ne changent pas). */
const HOME_HIDDEN = ['atelier-berger', 'aum-paris'];

const TEXT = {
  fr: { title: 'Projets', all: 'Tous les projets' },
  en: { title: 'Work', all: 'All projects' },
} as const;

/** Liste des projets de l'accueil, dans l'ordre : les phares d'abord, puis le reste de la sélection (sans les projets masqués). */
export const homeProjectList = (projects: Project[]) => {
  const byId = new Map(projects.map((p) => [p.id, p]));
  const ids = [...FEATURED, ...SELECTED.filter((id) => !FEATURED.includes(id))].filter((id) => !HOME_HIDDEN.includes(id));
  return ids.flatMap((id) => byId.get(id) ?? []);
};

/** Libellés courts des disciplines, pour la ligne au-dessus du nom (« Web · E-commerce · 3D »). */
const SHORT_TAGS: Record<ProjectTag, string> = {
  startup: 'Startup',
  food: 'Food',
  'marque-blanche': 'Marque blanche',
  'experimentation-3d': '3D',
  'e-commerce': 'E-commerce',
};
/** Disciplines du projet : « Web » (tous sont des sites), puis ses domaines, sans le statut (affiché à part). */
export const disciplineLine = (p: Project) => p.id === 'diorama' ? '3D temps réel · R3F · GSAP' : ['Web', ...(contentFor(p.id)?.tags.map((t) => SHORT_TAGS[t]) ?? [])].join(' · ');
/** Statut du projet (client, proposition, concept, personnel), en entier. */
export const kindLabel = (p: Project) => {
  const c = contentFor(p.id);
  return c ? KIND_LABELS[c.kind] : null;
};

const PREVIEW_W = 400; // largeur de la miniature (px)
const GAP = 36; // écart entre le curseur et la miniature

/**
 * Un projet = une bande grise, comme les offres (voir Bands) : type de projet en petit, nom en grand ; au survol,
 * l'aplat de couleur de l'arbre et la miniature animée. Clic = étude de cas.
 */
const Row: React.FC<{
  project: Project;
  index: number;
  onActive: (i: number | null, el?: HTMLElement) => void;
  onHoverItem?: (text: string) => void;
  onLeaveItem?: () => void;
}> = ({ project, index, onActive, onHoverItem, onLeaveItem }) => {
  const { handlers, className, layer } = useBandSurface(
    () => onHoverItem?.(project.title.toUpperCase()),
    () => onLeaveItem?.()
  );
  return (
    <BandItem index={index}>
      <Link
        to={`/projets/${project.id}`}
        onPointerEnter={() => prefetchPath(`/projets/${project.id}`)}
        onMouseEnter={(e) => {
          handlers.onMouseEnter();
          onActive(index, e.currentTarget);
        }}
        onMouseLeave={() => {
          handlers.onMouseLeave();
          onActive(null);
        }}
        onFocus={(e) => {
          handlers.onFocus();
          onActive(index, e.currentTarget);
        }}
        onBlur={() => {
          handlers.onBlur();
          onActive(null);
        }}
        // mobile : bande basse, texte à gauche et vignette carrée à droite (on voit le projet, pas seulement son nom)
        className={`${className} max-sm:flex-row! max-sm:items-center! max-sm:justify-between! max-sm:gap-4! max-sm:py-4! max-sm:pr-4!`}
      >
        {layer}
        <span className="flex min-w-0 flex-col gap-2 sm:contents">
          <BandSub>{disciplineLine(project)}</BandSub>
          <BandTitle text={project.title} className="max-sm:text-[26px]! max-sm:leading-[1.05]!" />
        </span>
        <span aria-hidden="true" className="relative block h-[72px] w-[72px] shrink-0 overflow-hidden rounded-card bg-line sm:hidden">
          {/* même média animé que la carte de la page Projets (vidéo, diaporama ou mouvement lent) ; il ne tourne que s'il est à l'écran */}
          <ProjectMedia project={project} index={index} />
        </span>
      </Link>
    </BandItem>
  );
};

/**
 * Accueil, section Projets : une liste de grandes barres (comme les rubriques du menu), avec sur chacune seulement
 * le nom du projet et son type. Sur ordinateur, une miniature animée du projet (ses vidéos, photos ou images en
 * mouvement) suit le curseur pendant le survol ; sur téléphone, il n'y a pas de survol : toucher une barre ouvre
 * directement le projet.
 *
 * Pensée pour aller vite (un recruteur voit tous les projets d'un coup d'œil, sans défilement imposé) tout en gardant
 * l'effet : la liste tient dans un écran et demi.
 */
export const HomeProjectsIndex: React.FC<{
  lang: Language;
  projects: Project[];
  onHoverItem?: (text: string) => void;
  onLeaveItem?: () => void;
}> = ({ lang, projects, onHoverItem, onLeaveItem }) => {
  const t = TEXT[lang === 'fr' ? 'fr' : 'en'];
  const reduced = useReducedMotion();
  const list = useMemo(() => homeProjectList(projects), [projects]);

  const [active, setActive] = useState<number | null>(null);
  // la miniature n'existe qu'une fois la page affichée côté navigateur (portail dans <body>)
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // position de la miniature : suit le curseur avec un peu d'inertie
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 260, damping: 28, mass: 0.6 });
  const sy = useSpring(y, { stiffness: 260, damping: 28, mass: 0.6 });
  const place = (cx: number, cy: number, jump = false) => {
    const w = Math.min(PREVIEW_W, window.innerWidth * 0.4);
    const h = w * 0.625;
    // à droite du curseur ; à gauche s'il n'y a plus la place
    const left = cx + GAP + w > window.innerWidth - 16 ? cx - GAP - w : cx + GAP;
    const top = Math.min(Math.max(cy - h / 2, 80), window.innerHeight - h - 16);
    x.set(left);
    y.set(top);
    if (jump || reduced) {
      sx.jump(left);
      sy.jump(top);
    }
  };
  const onActive = (i: number | null, el?: HTMLElement) => {
    setActive(i);
    // clavier : pas de curseur, la miniature se pose vers le bord droit de la barre
    if (i !== null && el && !el.matches(':hover')) {
      const r = el.getBoundingClientRect();
      place(r.right - PREVIEW_W - 140, r.top + r.height / 2, true);
    }
  };

  const current = active !== null ? list[active] : null;
  const all = useHoverColor();

  return (
    <section
      id="projets"
      data-projects-anchor
      aria-labelledby="home-projects-title"
      // z-10 + fond papier : la section glisse par-dessus l'arbre du haut de page, comme une feuille posée dessus
      className="relative z-10 bg-paper py-section text-ink"
    >
      {/* bord haut fondu : l'arbre disparaît en douceur sous la feuille, sans coupure nette */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 -top-32 h-32 bg-gradient-to-b from-transparent to-paper" />
      <div className={DA_CONTAINER}>
        {/* titre masqué à l'écran (la liste se comprend seule), conservé pour les lecteurs d'écran */}
        <h2 id="home-projects-title" className="sr-only">
          {t.title}
        </h2>

        <div onMouseMove={(e) => active !== null && place(e.clientX, e.clientY)}>
          <BandList>
          {list.map((p, i) => (
            <Row key={p.id} project={p} index={i} onActive={onActive} onHoverItem={onHoverItem} onLeaveItem={onLeaveItem} />
          ))}
          </BandList>
        </div>

        {/* dernière barre : la page Projets complète */}
        <Link
          to="/projets"
          {...all.handlers}
          onPointerEnter={() => prefetchPath('/projets')}
          className={`group relative isolate flex items-center justify-between gap-4 overflow-hidden border-y border-line px-3 py-4 font-ui text-label uppercase tracking-label transition-colors duration-500 sm:text-xs ${all.textClass}`}
        >
          {all.layer}
          {t.all}
          <ArrowUpRight className="h-4 w-4 shrink-0 transition-transform duration-500 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
      </div>

      {/* la miniature animée (ordinateur seulement) : portail dans <body>, au-dessus des sections voisines */}
      {mounted &&
        createPortal(
          <div aria-hidden="true" className="pointer-events-none fixed left-0 top-0 z-30 hidden pointer-fine:block">
            <motion.div style={{ x: sx, y: sy, width: `min(${PREVIEW_W}px, 40vw)` }}>
              <AnimatePresence>
                {current && (
                  <motion.div
                    key={current.id}
                    initial={{ opacity: 0, scale: 0.92, rotate: -1.5 }}
                    animate={{ opacity: 1, scale: 1, rotate: 0 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.35, ease: DA_EASE }}
                    className="absolute left-0 top-0 aspect-[16/10] w-full overflow-hidden rounded-card bg-line shadow-[0_30px_60px_-24px_rgba(0,0,0,0.55)]"
                  >
                    <ProjectMedia project={current} index={active ?? 0} />
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </div>,
          document.body
        )}
    </section>
  );
};
