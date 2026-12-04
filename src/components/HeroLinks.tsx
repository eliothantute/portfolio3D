import React, { useMemo } from 'react';
import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { Language, Project } from '../types';
import { buildMenu, MenuSection } from '../content/siteMenu';
import { useHoverColor } from './ColorRow';
import { DA_LABEL } from './da';

/** Une ligne : numéro, nom de la page, flèche. Au survol, l'aplat de couleur de l'arbre, comme les listes du site. */
const HeroLink: React.FC<{ section: MenuSection; index: number; onHoverItem?: (t: string) => void; onLeaveItem?: () => void }> = ({
  section,
  index,
  onHoverItem,
  onLeaveItem,
}) => {
  const { handlers, textClass, layer } = useHoverColor(
    () => onHoverItem?.(section.label.toUpperCase()),
    onLeaveItem
  );
  return (
    <li className="hero-in border-b border-current/15" style={{ animationDelay: `${0.5 + index * 0.07}s` }}>
      <Link
        to={section.to}
        {...handlers}
        className={`group relative isolate flex items-center gap-4 overflow-hidden px-2 py-2 transition-colors duration-500 sm:py-2.5 ${textClass}`}
      >
        {layer}
        <span className={`w-6 shrink-0 opacity-50 ${DA_LABEL}`}>{section.num}</span>
        <span className="flex-1 font-space-mono text-base font-bold uppercase tracking-[-0.02em] sm:text-xl">{section.label}</span>
        <ArrowRight className="h-4 w-4 shrink-0 transition-transform duration-500 group-hover:translate-x-1" aria-hidden="true" />
      </Link>
    </li>
  );
};

/**
 * Liens des pages posés sur le hero : fixes (ils ne bougent pas avec la 3D), en haut à gauche.
 * La couleur du texte suit celle du hero (encre sur fond blanc, blanc sur fond noir en mode nuit).
 */
export const HeroLinks: React.FC<{
  lang: Language;
  projects: Project[];
  onHoverItem?: (t: string) => void;
  onLeaveItem?: () => void;
}> = ({ lang, projects, onHoverItem, onLeaveItem }) => {
  const sections = useMemo(() => buildMenu(lang, projects), [lang, projects]);
  return (
    <nav
      aria-label={lang === 'fr' ? 'Pages du site' : 'Site pages'}
      className="pointer-events-none absolute inset-x-0 top-0 z-20 mx-auto w-full max-w-[1440px] px-4 pt-24 sm:px-6 sm:pt-28 lg:px-10"
    >
      <ul className="pointer-events-auto w-full max-w-[17rem] border-t border-current/15 text-ink max-sm:bg-paper/80 max-sm:backdrop-blur-sm sm:max-w-[20rem]">
        {sections.map((s, i) => (
          <HeroLink key={s.id} section={s} index={i} onHoverItem={onHoverItem} onLeaveItem={onLeaveItem} />
        ))}
      </ul>
    </nav>
  );
};
