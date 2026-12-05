import React from 'react';
import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { DA_CONTAINER, DA_DISPLAY, DA_LABEL } from './da';
import { useHoverColor } from './ColorRow';
import { prefetchPath } from '../routes/pageLoaders';

/**
 * Grand lien de bas de page (« Page suivante — 02 / LABO », « Projet suivant / ELORA ») :
 * même effet couleur que les autres lignes au survol. Il enchaîne les pages comme un film.
 */
export const NextLink: React.FC<{ to: string; kicker: string; title: string; ariaLabel: string }> = ({ to, kicker, title, ariaLabel }) => {
  const { handlers, textClass, layer } = useHoverColor();
  return (
    <nav className={`${DA_CONTAINER} mt-24 sm:mt-32`} aria-label={ariaLabel}>
      <Link
        to={to}
        {...handlers}
        onPointerEnter={() => prefetchPath(to)}
        className={`group relative isolate flex items-end justify-between gap-6 overflow-hidden border-t border-ink px-3 pb-6 pt-4 transition-colors duration-500 sm:pb-8 ${textClass}`}
      >
        {layer}
        <span className="flex min-w-0 flex-col gap-3">
          <span className={`opacity-60 ${DA_LABEL}`}>{kicker}</span>
          <span className={`break-words text-[clamp(2.5rem,8vw,7rem)] ${DA_DISPLAY}`}>{title}</span>
        </span>
        <ArrowRight
          className="mb-2 h-8 w-8 shrink-0 transition-transform duration-500 group-hover:translate-x-2 sm:h-12 sm:w-12"
          aria-hidden="true"
        />
      </Link>
    </nav>
  );
};
