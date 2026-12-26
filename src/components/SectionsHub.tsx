import React, { useEffect, useState } from 'react';
import { Project, Language } from '../types';
import { ProjectCardGrid } from './ProjectCardGrid';
import { ProjectTag, TAG_LABELS, contentFor } from '../content/projets';
import { DA_CONTAINER, DA_LABEL, PageIntro } from './da';
import { InteractiveTitle } from './InteractiveTitle';
import { HIDDEN_FROM_SELECTION, SECTION_NUM, SELECTED } from '../content/siteMenu';
import { ProjectIndex } from './ProjectIndex';

interface SectionsHubProps {
  projects: Project[];
  lang: Language;
  onOpenContact?: () => void;
  onHoverItem?: (text: string) => void;
  onLeaveItem?: () => void;
  /** Affichée à droite de la barre latérale (page Projets, grand écran) : pas de conteneur propre. */
  embedded?: boolean;
}

export const SectionsHub: React.FC<SectionsHubProps> = ({
  projects,
  lang,
  onOpenContact,
  onHoverItem,
  onLeaveItem,
  embedded,
}) => {
  const fr = lang === 'fr';
  const [tagFilter, setTagFilter] = useState<ProjectTag | 'all'>('all');
  // Automatically open target section and scroll to it when CTA or navbar link is clicked
  useEffect(() => {
    const handleNavigation = (sectionKey: string) => {
      const normalizedKey =
        sectionKey === 'modes' || sectionKey === 'prestations' || sectionKey === 'collaboration' || sectionKey === 'collab' || sectionKey === 'services'
          ? 'modes'
          : sectionKey === 'projects' || sectionKey === 'projet' || sectionKey === 'projets'
            ? 'projects'
            : sectionKey === 'cv'
              ? 'cv'
              : sectionKey;

      if (['modes', 'projects', 'cv'].includes(normalizedKey)) {
        setTimeout(() => {
          const el = document.getElementById(normalizedKey);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }, 150);
      } else if (normalizedKey === 'contact') {
        // Plus de section contact : les liens « #contact » ouvrent la fenêtre de contact
        onOpenContact?.();
      }
    };

    const handleHashChange = () => {
      if (window.location.hash) {
        handleNavigation(window.location.hash.replace('#', ''));
      }
    };

    const handleGlobalClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement).closest('a[href^="#"]');
      if (!target) return;
      const href = target.getAttribute('href');
      if (!href) return;
      const sectionKey = href.replace('#', '');
      if (['modes', 'prestations', 'collaboration', 'collab', 'services', 'projects', 'projet', 'projets', 'cv', 'contact'].includes(sectionKey)) {
        handleNavigation(sectionKey);
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    document.addEventListener('click', handleGlobalClick);

    // Initial check on mount
    if (window.location.hash) {
      handleNavigation(window.location.hash.replace('#', ''));
    }

    return () => {
      window.removeEventListener('hashchange', handleHashChange);
      document.removeEventListener('click', handleGlobalClick);
    };
  }, []);

  // Filtered projects according to active skill type
  // Projets retirés de la sélection (leur page /projets/… reste en ligne)
  const listed = projects.filter((p) => contentFor(p.id) && !HIDDEN_FROM_SELECTION.includes(p.id));
  // Sélection : les projets de SELECTED, dans cet ordre. Le reste va dans « Archives », replié sous la grille.
  const tagged = SELECTED.flatMap((id) => listed.filter((p) => p.id === id));
  const archived = listed.filter((p) => !SELECTED.includes(p.id));
  const filteredProjects = tagged.filter((p) => tagFilter === 'all' || contentFor(p.id)!.tags.includes(tagFilter));
  const allFilters: { value: ProjectTag | 'all'; label: string; count: number }[] = [
    { value: 'all', label: 'Tous', count: tagged.length },
    ...(Object.keys(TAG_LABELS) as ProjectTag[]).map((t) => ({
      value: t,
      label: TAG_LABELS[t],
      count: tagged.filter((p) => contentFor(p.id)!.tags.includes(t)).length,
    })),
  ];
  const filters = allFilters.filter((f) => f.count > 0); // pas de filtre qui mènerait à une grille vide

  return (
    <section id="projects" aria-labelledby="projects-title" className={`relative z-10 scroll-mt-24 pt-20 sm:pt-28 ${embedded ? '' : DA_CONTAINER}`}>
      <div onMouseEnter={() => onHoverItem?.(fr ? 'PROJETS' : 'WORK')} onMouseLeave={onLeaveItem}>
        <PageIntro
          id="projects-title"
          num={SECTION_NUM.projets}
          label={fr ? 'Sélection de travaux' : 'Selected works'}
          aside={`${tagged.length} ${fr ? 'projets' : 'projects'}`}
          size="lg"
          compact={embedded}
          tight
          showSectionHead={false}
          title={<InteractiveTitle text={fr ? 'Projets' : 'Work'} />}
          lead={
            <>
              <span className="sm:hidden">
                {fr ? 'Projets clients, propositions et concepts. Le statut de chacun est indiqué.' : 'Client work, proposals and concepts. Each one is labelled.'}
              </span>
              <span className="max-sm:hidden">
                {fr
                  ? 'Sites et interfaces : projet client, propositions faites à de vraies entreprises, concepts et projets personnels. Le statut de chacun est indiqué.'
                  : 'Websites and interfaces: a client project, proposals made to real businesses, concepts and personal projects. Each one is labelled.'}
              </span>
            </>
          }
        />
      </div>

      {/* Filtres : de simples libellés séparés par « / ». Le filtre actif passe en encre pleine et se souligne. */}
      <div
        // mobile : une seule ligne de pastilles qui défile à l'horizontale (jusqu'au bord de l'écran) ; dès la tablette : libellés séparés par « / »
        className={`-mx-4 mb-8 flex items-center gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:gap-x-1 sm:gap-y-1 sm:overflow-visible sm:px-0 sm:pb-0 [&::-webkit-scrollbar]:hidden ${DA_LABEL}`}
        role="group"
        aria-label={fr ? 'Filtrer les projets' : 'Filter projects'}
      >
        {filters.map((f, i) => {
          const active = tagFilter === f.value;
          return (
            <React.Fragment key={f.value}>
              {i > 0 && <span aria-hidden="true" className="text-ink/25 max-sm:hidden">/</span>}
              <button
                type="button"
                aria-pressed={active}
                onClick={() => setTagFilter(f.value)}
                className={`group inline-flex min-h-11 shrink-0 items-center whitespace-nowrap transition-colors max-sm:rounded-full max-sm:border max-sm:px-4 sm:px-2 sm:first:pl-0 ${
                  active ? 'text-ink max-sm:border-ink max-sm:bg-ink max-sm:text-paper' : 'text-ink-muted hover:text-ink max-sm:border-ink/25'
                }`}
              >
                <span className={`underline-offset-[6px] ${active ? 'sm:underline sm:decoration-1' : 'sm:group-hover:underline sm:group-hover:decoration-1'}`}>
                  {f.label}
                </span>
              </button>
            </React.Fragment>
          );
        })}
      </div>

      {/* key : changer de filtre recrée la grille, et les cartes rejouent leur apparition */}
      <ProjectCardGrid
        key={tagFilter}
        projects={filteredProjects}
        columns={embedded ? 'sidebar' : 3}
        onHoverItem={onHoverItem}
        onLeaveItem={onLeaveItem}
      />

      {/* Archives : repliées par défaut (balise details, accessible sans JavaScript). Les pages restent en ligne. */}
      {archived.length > 0 && (
        <details className="group/archives mt-16 sm:mt-20">
          <summary
            className={`mb-6 flex min-h-11 cursor-pointer list-none items-center justify-between border-t border-ink pt-3 text-ink-muted transition-colors hover:text-ink [&::-webkit-details-marker]:hidden ${DA_LABEL}`}
          >
            <span>
              {fr ? 'Archives' : 'Archive'} · {archived.length} {fr ? 'projets' : 'projects'}
            </span>
            <span aria-hidden="true" className="text-base leading-none transition-transform duration-300 group-open/archives:rotate-45">
              +
            </span>
          </summary>
          <ProjectIndex projects={archived} />
        </details>
      )}
    </section>
  );
};
