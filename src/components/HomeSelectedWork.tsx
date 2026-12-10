import React from 'react';
import { Link } from 'react-router';
import { Language, Project } from '../types';
import { DA_CONTAINER, SubHead } from './da';
import { ProjectCardGrid } from './ProjectCardGrid';
import { SELECTED } from '../content/siteMenu';

/** Nombre de projets montrés sur l'accueil (les premiers de SELECTED). */
const HOME_COUNT = 4;

/**
 * Accueil, après les expériences : la preuve qu'on sait livrer de vrais sites.
 * Réutilise la grille de la page Projets ; l'ordre vient de SELECTED (content/siteMenu.ts).
 */
export const HomeSelectedWork: React.FC<{
  lang: Language;
  projects: Project[];
  onHoverItem?: (text: string) => void;
  onLeaveItem?: () => void;
}> = ({ lang, projects, onHoverItem, onLeaveItem }) => {
  const fr = lang === 'fr';
  const selection = SELECTED.slice(0, HOME_COUNT).flatMap((id) => projects.filter((p) => p.id === id));

  return (
    <section aria-label={fr ? 'Projets sélectionnés' : 'Selected work'} className="relative pb-20 sm:pb-28">
      <div className={DA_CONTAINER}>
        <SubHead
          index="02"
          label={fr ? 'Projets sélectionnés' : 'Selected work'}
          aside={
            <Link to="/projets" className="underline decoration-1 underline-offset-4 transition-opacity hover:opacity-60">
              {fr ? 'Tous les projets' : 'All projects'} ↗
            </Link>
          }
        />
        <div className="mt-6">
          <ProjectCardGrid projects={selection} onHoverItem={onHoverItem} onLeaveItem={onLeaveItem} />
        </div>
      </div>
    </section>
  );
};
