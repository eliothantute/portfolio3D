import React, { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { Github, Linkedin, Mail, Plus } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Language, Project } from '../types';
import { SELECTED, buildMenu } from '../content/siteMenu';
import { DA_EASE, DA_LABEL } from './da';
import { ColorRow } from './ColorRow';
import { EMAIL, GITHUB, LINKEDIN } from './Contact';
import { prefetchPath } from '../routes/pageLoaders';

/**
 * Barre latérale du site (à partir de 768 px) : le menu accordéon, avec la liste des projets dépliée par défaut, un
 * bouton « M'écrire » et les liens GitHub / LinkedIn / e-mail en bas. Un clic sur un projet ouvre sa page. Les rubriques
 * avec sous-pages (Labo, Offres) se déplient. Même source que le menu plein écran (buildMenu).
 * - `only` : restreint (et ordonne) la liste des projets (accueil) ; sans, tous les projets, la sélection d'abord.
 * - `className` : positionnement (sticky, hauteur…) choisi par la page.
 * Sous 768 px, la barre est masquée : le bouton « Menu » de la barre du haut joue ce rôle.
 */
export const ProjectsSidebar: React.FC<{ lang: Language; projects: Project[]; only?: string[]; className?: string }> = ({
  lang,
  projects,
  only,
  className = '',
}) => {
  const { pathname } = useLocation();
  const fr = lang === 'fr';
  const rank = (to: string) => {
    const id = to.replace('/projets/', '');
    const i = (only ?? SELECTED).indexOf(id);
    return i < 0 ? 999 : i;
  };
  const sections = buildMenu(lang, projects).map((s) =>
    s.id === 'projets' && s.children
      ? {
          ...s,
          children: [...s.children].filter((c) => !only || only.includes(c.to.replace('/projets/', ''))).sort((a, b) => rank(a.to) - rank(b.to)),
        }
      : s
  );
  const [expanded, setExpanded] = useState<string | null>('projets');

  const social = [
    { href: GITHUB, label: 'GitHub', icon: <Github className="h-5 w-5" aria-hidden="true" />, external: true },
    { href: LINKEDIN, label: 'LinkedIn', icon: <Linkedin className="h-5 w-5" aria-hidden="true" />, external: true },
    { href: `mailto:${EMAIL}`, label: 'E-mail', icon: <Mail className="h-5 w-5" aria-hidden="true" />, external: false },
  ];

  return (
    <nav
      aria-label={fr ? 'Menu du site' : 'Site menu'}
      className={`hidden flex-col bg-ink/[0.045] md:flex ${className}`}
    >
      <ul className="min-h-0 flex-1 overflow-y-auto px-3 pb-4 pt-5 [scrollbar-width:thin]">
        {sections.map((s) => {
          const isOpen = expanded === s.id;
          const isHere = pathname === s.to || !!s.children?.some((c) => pathname === c.to);
          const head = `flex w-full items-center gap-3 px-2 py-3.5 text-left font-title text-sm font-bold uppercase tracking-title ${isHere ? 'underline decoration-2 underline-offset-4' : ''}`;
          return (
            <React.Fragment key={s.id}>
              <ColorRow className="border-b-0" onEnter={() => prefetchPath(s.to)}>
                {s.children ? (
                  <button type="button" aria-expanded={isOpen} aria-controls={`side-${s.id}`} onClick={() => setExpanded(isOpen ? null : s.id)} className={head}>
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
                    className="overflow-hidden"
                  >
                    {/* filet vertical à gauche de la sous-liste */}
                    <ul className="mb-2 ml-[1.35rem] border-l border-line">
                      {s.children.map((c) => (
                        <ColorRow key={c.to} className="border-b-0" onEnter={() => prefetchPath(c.to)}>
                          <Link
                            to={c.to}
                            aria-current={pathname === c.to ? 'page' : undefined}
                            className="block truncate py-2 pl-4 pr-2 font-ui text-[13px] uppercase tracking-[0.04em] text-ink/70 aria-[current=page]:text-ink aria-[current=page]:underline aria-[current=page]:underline-offset-4"
                          >
                            {c.label}
                          </Link>
                        </ColorRow>
                      ))}
                      {only && s.id === 'projets' && (
                        <ColorRow className="border-b-0" onEnter={() => prefetchPath('/projets')}>
                          <Link to="/projets" className="block py-2 pl-4 pr-2 font-ui text-[13px] uppercase tracking-[0.04em] text-ink/70">
                            {fr ? 'Tous les projets →' : 'All projects →'}
                          </Link>
                        </ColorRow>
                      )}
                    </ul>
                  </motion.li>
                )}
              </AnimatePresence>
            </React.Fragment>
          );
        })}
      </ul>
      <div className="shrink-0 px-3 pb-3">
        <a
          href={`mailto:${EMAIL}`}
          className="mb-3 flex w-full items-center justify-center rounded-full bg-ink px-5 py-3 font-ui text-label uppercase tracking-label text-paper transition-opacity hover:opacity-85"
        >
          {fr ? 'M’écrire' : 'Email me'}
        </a>
        <div className="grid grid-cols-3 gap-px bg-line">
          {social.map((l) => (
            <a
              key={l.label}
              href={l.href}
              aria-label={l.label}
              {...(l.external ? { target: '_blank', rel: 'noreferrer' } : {})}
              className="flex items-center justify-center bg-paper py-4 text-ink/70 transition-colors hover:text-ink"
            >
              {l.icon}
            </a>
          ))}
        </div>
      </div>
    </nav>
  );
};
