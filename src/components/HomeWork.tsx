import React, { useMemo, useRef } from 'react';
import { Link } from 'react-router';
import { motion, useInView } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { Language, Project } from '../types';
import { DA_CONTAINER, DA_EASE } from './da';
import { ProjectMedia } from './ProjectCardGrid';
import { ProjectsSidebar } from './ProjectsSidebar';
import { useHoverColor } from './ColorRow';
import { disciplineLine, homeProjectList, kindLabel } from './HomeProjectsIndex';
import { prefetchPath } from '../routes/pageLoaders';
import { replayIntro } from '../diorama/intro';

/**
 * Une carte projet : l'aperçu animé, puis un bandeau avec le nom, le type et la flèche. Toute la carte est le lien vers
 * l'étude de cas. L'aperçu (vidéos, diaporama) ne se monte que quand la carte est à l'écran : pas de six vidéos au chargement.
 * Au survol, le bandeau prend la couleur de l'arbre (comme le menu).
 */
const WorkCard: React.FC<{ project: Project; index: number; onHoverItem?: (t: string) => void; onLeaveItem?: () => void }> = ({
  project,
  index,
  onHoverItem,
  onLeaveItem,
}) => {
  const { handlers, textClass, layer } = useHoverColor(() => onHoverItem?.(project.title.toUpperCase()), onLeaveItem);
  const ref = useRef<HTMLLIElement>(null);
  const seen = useInView(ref, { once: true, margin: '200px 0px' });
  return (
    <motion.li
      ref={ref}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.6, delay: (index % 3) * 0.07, ease: DA_EASE }}
      className="relative min-w-0"
    >
      <Link
        to={`/projets/${project.id}`}
        onPointerEnter={() => prefetchPath(`/projets/${project.id}`)}
        {...handlers}
        className="group block outline-none focus-visible:ring-2 focus-visible:ring-ink"
      >
        <span className="relative block aspect-[5/4] overflow-hidden bg-ink/[0.06]">
          {seen && <ProjectMedia project={project} index={index} />}
          {/* statut (client, proposition…) en étiquette sur l'image : le type du projet est dans la ligne du bandeau */}
          {kindLabel(project) && (
            <span className="absolute left-3 top-3 rounded-full bg-paper/90 px-2.5 py-1 font-ui text-[10px] uppercase tracking-[0.08em] text-ink backdrop-blur-sm">
              {kindLabel(project)}
            </span>
          )}
        </span>
        <span className={`relative isolate flex items-center justify-between gap-3 overflow-hidden bg-ink/[0.045] px-4 py-3.5 transition-colors duration-300 ${textClass}`}>
          {layer}
          <span className="min-w-0">
            <span className="block truncate font-ui text-[11px] uppercase tracking-[0.06em] opacity-60">{disciplineLine(project)}</span>
            <span className="mt-0.5 block truncate font-title text-sm font-bold uppercase tracking-title">{project.title}</span>
          </span>
          <ArrowUpRight className="h-4 w-4 shrink-0 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
        </span>
      </Link>
      {/* le diorama est l'entrée du site : un bouton y ramène directement (à côté du lien, pas dedans : pas de bouton dans un lien) */}
      {project.id === 'diorama' && (
        <button
          type="button"
          onClick={replayIntro}
          className="absolute left-3 top-12 z-10 min-h-11 bg-ink px-4 font-ui text-[11px] uppercase tracking-[0.08em] text-paper transition-opacity hover:opacity-80"
        >
          Entrer dans la scène →
        </button>
      )}
    </motion.li>
  );
};

/**
 * Accueil (ordinateur et tablette, dès 768 px) : sous le hero, le menu du site en barre latérale pleine hauteur (projets
 * dépliés, bouton « M'écrire », liens GitHub / LinkedIn / e-mail) et, à droite, la grille des projets. Sur téléphone,
 * c'est la liste en barres (HomeProjectsIndex) qui s'affiche à la place.
 */
export const HomeWork: React.FC<{ lang: Language; projects: Project[]; onHoverItem?: (t: string) => void; onLeaveItem?: () => void }> = ({
  lang,
  projects,
  onHoverItem,
  onLeaveItem,
}) => {
  const fr = lang === 'fr';
  const list = useMemo(() => homeProjectList(projects), [projects]);
  const ids = useMemo(() => list.map((p) => p.id), [list]);
  return (
    <section
      id="projets-ordi"
      data-projects-anchor
      aria-labelledby="home-work-title"
      // même principe que la liste mobile : une feuille posée sur l'arbre (z-10 + fond papier), bord haut fondu
      className="relative z-10 hidden scroll-mt-20 bg-paper py-10 text-ink md:block lg:py-14"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 -top-32 h-32 bg-gradient-to-b from-transparent to-paper" />
      <div className={`${DA_CONTAINER} grid items-start gap-8 md:grid-cols-[13rem_minmax(0,1fr)] lg:grid-cols-[16rem_minmax(0,1fr)] xl:gap-12`}>
        <ProjectsSidebar lang={lang} projects={projects} only={ids} className="md:sticky md:top-20 md:h-[calc(100svh-6rem)]" />
        <div className="min-w-0 pt-2 lg:pt-6">
          <span className="inline-block bg-ink/[0.07] px-3 py-1.5 font-title text-xs font-bold uppercase tracking-title">{fr ? 'Projets' : 'Work'}</span>
          <h2 id="home-work-title" className="mt-6 font-title text-[clamp(2.25rem,4.4vw,4rem)] font-bold uppercase leading-[0.95] tracking-title">
            {fr ? 'Sélection' : 'Selected work'}
          </h2>
          <p className="mt-5 max-w-[52ch] font-ui text-body text-ink/70">
            {fr
              ? 'Sites et interfaces : projets clients, propositions faites à de vraies entreprises et concepts. Le statut de chacun est indiqué.'
              : 'Websites and interfaces: client projects, proposals made to real businesses and concepts. Each one is labelled.'}
          </p>
          <div className="mb-6 mt-12 flex items-center gap-3">
            <h3 className="font-title text-xl font-bold uppercase tracking-title">{fr ? 'Tous les projets' : 'All projects'}</h3>
            <span className="bg-ink/[0.07] px-2.5 py-1 font-title text-sm font-bold">{list.length}</span>
          </div>
          <ul className="grid gap-x-5 gap-y-8 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3">
            {list.map((p, i) => (
              <WorkCard key={p.id} project={p} index={i} onHoverItem={onHoverItem} onLeaveItem={onLeaveItem} />
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
};
