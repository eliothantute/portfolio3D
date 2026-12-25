import React, { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { Plus } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Language, Project } from '../types';
import { SELECTED, buildMenu } from '../content/siteMenu';
import { DA_EASE, DA_LABEL } from './da';
import { ColorRow } from './ColorRow';
import { prefetchPath } from '../routes/pageLoaders';

/**
 * Barre latérale de la page Projets (à partir de 768 px) : le menu accordéon du site, avec la liste des projets dépliée par
 * défaut. Un clic sur un projet ouvre sa page. Les autres rubriques sont à un clic ; celles qui ont des sous-pages
 * (Labo, Offres) se déplient. Même source que le menu plein écran (buildMenu) : une page ajoutée au menu apparaît ici.
 * Sur mobile (moins de 768 px), la barre est masquée : le bouton « Menu » de la barre du haut joue ce rôle.
 */
export const ProjectsSidebar: React.FC<{ lang: Language; projects: Project[] }> = ({ lang, projects }) => {
  const { pathname } = useLocation();
  // Même ordre que la grille : la sélection d'abord, puis le reste
  const rank = (to: string) => {
    const i = SELECTED.indexOf(to.replace('/projets/', ''));
    return i < 0 ? SELECTED.length : i;
  };
  const sections = buildMenu(lang, projects).map((s) =>
    s.id === 'projets' && s.children ? { ...s, children: [...s.children].sort((a, b) => rank(a.to) - rank(b.to)) } : s
  );
  const [expanded, setExpanded] = useState<string | null>('projets');
  const fr = lang === 'fr';

  return (
    <nav aria-label={fr ? 'Menu du site' : 'Site menu'} className="hidden md:sticky md:top-24 md:block md:max-h-[calc(100svh-6rem)] md:self-start md:overflow-y-auto md:pb-6 md:pt-24 lg:pt-28 [scrollbar-width:thin]">
      <ul className="border-t border-ink">
        {sections.map((s) => {
          const isOpen = expanded === s.id;
          const isHere = pathname === s.to || !!s.children?.some((c) => pathname === c.to);
          const head = `flex w-full items-center gap-3 px-2 py-3 text-left font-title text-sm font-bold uppercase tracking-title ${isHere ? 'underline decoration-2 underline-offset-4' : ''}`;
          return (
            <React.Fragment key={s.id}>
              <ColorRow className={s.children && isOpen ? 'border-b-0' : ''} onEnter={() => prefetchPath(s.to)}>
                {s.children ? (
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={`side-${s.id}`}
                    onClick={() => setExpanded(isOpen ? null : s.id)}
                    className={head}
                  >
                    <span className={`opacity-40 ${DA_LABEL}`}>{s.num}</span>
                    <span className="flex-1">{s.label}</span>
                    <Plus className={`h-4 w-4 transition-transform duration-500 ${isOpen ? 'rotate-45' : ''}`} aria-hidden="true" />
                  </button>
                ) : (
                  <Link to={s.to} className={head}>
                    <span className={`opacity-40 ${DA_LABEL}`}>{s.num}</span>
                    <span className="flex-1">{s.label}</span>
                  </Link>
                )}
              </ColorRow>
              <AnimatePresence initial={false}>
                {s.children && isOpen && (
                  <motion.li
                    id={`side-${s.id}`}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.45, ease: DA_EASE }}
                    className="overflow-hidden border-b border-line"
                  >
                    <ul className="pb-2">
                      {s.children.map((c) => (
                        <ColorRow key={c.to} className="border-b-0" onEnter={() => prefetchPath(c.to)}>
                          <Link
                            to={c.to}
                            aria-current={pathname === c.to ? 'page' : undefined}
                            className="block truncate py-1.5 pl-9 pr-2 font-ui text-[13px] aria-[current=page]:underline aria-[current=page]:underline-offset-4"
                          >
                            {c.label}
                          </Link>
                        </ColorRow>
                      ))}
                    </ul>
                  </motion.li>
                )}
              </AnimatePresence>
            </React.Fragment>
          );
        })}
      </ul>
      <a
        href="mailto:Eliot.Hantute@gmail.com"
        className="mt-6 flex w-full items-center justify-center rounded-full bg-ink px-5 py-3 font-ui text-label uppercase tracking-label text-paper transition-opacity hover:opacity-85"
      >
        {fr ? 'M’écrire' : 'Email me'}
      </a>
    </nav>
  );
};
