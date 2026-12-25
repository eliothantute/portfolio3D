import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Language, Project } from '../types';
import { DA_CONTAINER } from './da';
import { ProjectCardGrid } from './ProjectCardGrid';
import { SELECTED } from '../content/siteMenu';
import { NotebookStory } from './NotebookStory';

/** Nombre de projets montrés sur l'accueil (les premiers de SELECTED). */
const HOME_COUNT = 8; // toute la sélection, en grille paire sur 2 colonnes

/**
 * Accueil, après le hero : la preuve qu'on sait livrer de vrais sites.
 * 1. Transition : le carnet « Projets sélectionnés » en 3D (NotebookStory), qui s'ouvre et se feuillette ;
 * 2. Les cartes projets, sur 2 colonnes (l'ordre vient de SELECTED, dans content/siteMenu.ts).
 */
export const HomeSelectedWork: React.FC<{
  lang: Language;
  projects: Project[];
  onHoverItem?: (text: string) => void;
  onLeaveItem?: (text?: string) => void;
  /**
   * Pile avec la section suivante (par défaut) : la section reste collée et la suivante monte par-dessus.
   * À désactiver si la section suivante n'a pas de fond propre (les cartes se verraient au travers).
   */
  stack?: boolean;
}> = ({ lang, projects, onHoverItem, onLeaveItem, stack = true }) => {
  const fr = lang === 'fr';
  // mémorisée : le carnet redessine ses pages quand la liste change (pas à chaque rendu)
  const selection = useMemo(
    () => SELECTED.slice(0, HOME_COUNT).flatMap((id) => projects.filter((p) => p.id === id)),
    [projects]
  );

  // Pile de cartes avec le pied de page : la section se colle quand son bas atteint le bas de l'écran
  // (sticky avec top = hauteur d'écran − hauteur de la section), et le formulaire monte par-dessus.
  const sectionRef = useRef<HTMLElement>(null);
  const [stickTop, setStickTop] = useState<number | null>(null);
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || !stack) return;
    const update = () => setStickTop(window.innerHeight - el.offsetHeight);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [stack]);

  return (
    <section
      ref={sectionRef}
      style={stickTop === null ? undefined : { top: stickTop }}
      className={`${stickTop === null ? 'relative' : 'sticky'} pb-20 sm:pb-28`}
    >
      {/* Le carnet « Projets sélectionnés » : il s'ouvre, on feuillette les premiers projets, puis il s'efface */}
      <NotebookStory book="projects" lang={lang} projects={selection} />

      {/* Les cartes : 2 colonnes ; elles montent pendant que le carnet s'efface (relative : au-dessus du carnet épinglé) */}
      <div className={`${DA_CONTAINER} relative -mt-[62vh]`}>
        <ProjectCardGrid projects={selection} columns={2} onHoverItem={onHoverItem} onLeaveItem={onLeaveItem} />
        <div className="mt-14 flex justify-end font-ui text-label uppercase tracking-label text-ink sm:text-xs">
          <Link to="/projets" className="underline decoration-1 underline-offset-4 transition-opacity hover:opacity-60">
            {fr ? 'Tous les projets' : 'All projects'} ↗
          </Link>
        </div>
      </div>
    </section>
  );
};
