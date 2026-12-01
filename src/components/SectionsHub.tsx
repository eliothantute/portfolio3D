import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Project, Language } from '../types';
import { InteractiveText } from './InteractiveText';
import { CollageSpread } from './CollageSpread';
import { SyzygySection } from './VideoSections';
import { ProjectsStack } from './ProjectsStack';
import { ProjectIndex } from './ProjectIndex';
import { ProjectTag, TAG_LABELS, contentFor } from '../content/projets';

interface SectionsHubProps {
  projects: Project[];
  lang: Language;
  onOpenContact?: () => void;
  onHoverItem?: (text: string) => void;
  onLeaveItem?: () => void;
}

export const SectionsHub: React.FC<SectionsHubProps> = ({
  projects,
  lang,
  onOpenContact,
  onHoverItem,
  onLeaveItem,
}) => {
  const [tagFilter, setTagFilter] = useState<ProjectTag | 'all'>('all');
  // Sections closed by default on initial page load, and open on click
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    modes: false,
    projects: false,
    cv: false,
  });

  const toggleSection = (sectionKey: string) => {
    setOpenSections((prev) => ({
      ...prev,
      [sectionKey]: !prev[sectionKey],
    }));
  };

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
        setOpenSections((prev) => ({
          ...prev,
          [normalizedKey]: true,
        }));
        setTimeout(() => {
          const el = document.getElementById(normalizedKey);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }, 150);
      } else if (normalizedKey === 'contact') {
        const el = document.getElementById('contact');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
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
  const tagged = projects.filter((p) => contentFor(p.id));
  const filteredProjects = tagged.filter((p) => tagFilter === 'all' || contentFor(p.id)!.tags.includes(tagFilter));
  const filters: { value: ProjectTag | 'all'; label: string; count: number }[] = [
    { value: 'all', label: 'Tous', count: tagged.length },
    ...(Object.keys(TAG_LABELS) as ProjectTag[]).map((t) => ({
      value: t,
      label: TAG_LABELS[t],
      count: tagged.filter((p) => contentFor(p.id)!.tags.includes(t)).length,
    })),
  ];

  const sectionHeaders = [
    {
      key: 'projects',
      id: 'projects',
      num: '02',
      badge: lang === 'fr' ? 'SÉLECTION DE TRAVAUX' : 'SELECTED WORKS',
      title: lang === 'fr' ? 'Sélection de travaux' : 'Selected works',
    },
  ];

  return (
    <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-8 lg:px-12">
      {/* Sections Accordion List */}
      <div className="flex flex-col">
        {sectionHeaders.map((sec) => {
          const isOpen = openSections[sec.key];

          return (
            <React.Fragment key={sec.key}>
            <section
              id={sec.id}
              aria-labelledby="projects-title"
              className={`relative isolate pt-10 transition-colors duration-300 scroll-mt-24 ${
                sec.key === 'projects' ? 'text-zinc-950 dark:text-zinc-950' : ''
              }`}
            >
              {sec.key === 'projects' && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-1/2 -z-10 w-screen -translate-x-1/2 bg-transparent transition-colors duration-300 dark:bg-white"
                />
              )}
              {/* Section Header Title Row (Clickable to open/close, except "modes"/"projects" which reveal themselves on scroll) */}
              {sec.key === 'projects' ? (
                <motion.h2
                  id="projects-title"
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                  onMouseEnter={() => onHoverItem?.(sec.title.toUpperCase())}
                  onMouseLeave={onLeaveItem}
                  className="mb-6 flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-600"
                >
                  <span>{sec.num} //</span>
                  <span>{sec.badge}</span>
                </motion.h2>
              ) : (
                <button
                  type="button"
                  onClick={() => toggleSection(sec.key)}
                  onMouseEnter={() => onHoverItem?.(sec.title.toUpperCase())}
                  onMouseLeave={onLeaveItem}
                  className="group flex w-full items-center justify-between text-left cursor-pointer focus:outline-none"
                >
                  <div className="flex flex-col gap-1.5 sm:gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-zinc-600 dark:text-zinc-400 group-hover:text-zinc-950 dark:group-hover:text-white transition-colors">
                        {sec.num} //
                      </span>
                      <span className="font-mono text-[10px] sm:text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        {sec.badge}
                      </span>
                    </div>
                    <h2 className="font-urbanist text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-zinc-950 group-hover:text-zinc-800 transition-colors dark:text-white dark:group-hover:text-zinc-200">
                      <InteractiveText text={sec.title} hoverColor="#52525b" />
                    </h2>
                  </div>

                  <div className="flex items-center gap-4">
                    <motion.span
                      animate={{ rotate: isOpen ? 45 : 0 }}
                      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                      className="flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-950 font-mono text-lg shadow-sm transition-all group-hover:scale-105 group-hover:bg-zinc-950 group-hover:text-white cursor-pointer dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                    >
                      +
                    </motion.span>
                  </div>
                </button>
              )}

              {/* "modes"/"projects" always render their scroll-driven reveal; other sections stay a click-to-expand accordion */}

              {sec.key === 'projects' && (
                <div className="flex flex-col gap-8 pt-8 pb-6">
                  <div
                    className="flex flex-wrap items-center justify-center gap-2 py-2 sm:gap-3"
                    role="group"
                    aria-label={lang === 'fr' ? 'Filtrer les projets' : 'Filter projects'}
                  >
                    {filters.map((f) => (
                      <button
                        key={f.value}
                        type="button"
                        aria-pressed={tagFilter === f.value}
                        onClick={() => setTagFilter(f.value)}
                        className={`min-h-11 rounded-full px-5 py-3 font-mono text-xs font-bold uppercase tracking-wider transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-zinc-950 sm:min-h-[60px] sm:px-7 ${
                          tagFilter === f.value
                            ? 'bg-zinc-950 text-white dark:bg-zinc-950 dark:text-white'
                            : 'bg-zinc-100 text-zinc-800 hover:bg-zinc-200 dark:bg-zinc-100 dark:text-zinc-800 dark:hover:bg-zinc-200'
                        }`}
                      >
                        {f.label} ({f.count})
                      </button>
                    ))}
                  </div>

                  <ProjectsStack
                    projects={filteredProjects}
                    onHoverItem={onHoverItem}
                    onLeaveItem={onLeaveItem}
                  />
                  <ProjectIndex projects={filteredProjects} />
                </div>
              )}

              {/* Section Expandable Body (CV, and any other future accordion sections) */}
              {sec.key !== 'modes' && sec.key !== 'projects' && (
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    key={`content-${sec.key}`}
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                    className="overflow-hidden pt-8"
                  >
                  </motion.div>
                )}
              </AnimatePresence>
              )}
            </section>
            </React.Fragment>
          );
        })}
        <SyzygySection lang={lang} num="03" />
        <CollageSpread lang={lang} />
      </div>
    </div>
  );
};
