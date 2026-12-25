import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { Link } from 'react-router';
import { Language, Project } from '../types';
import { DA_CONTAINER } from './da';
import { ProjectCardGrid } from './ProjectCardGrid';
import { SELECTED } from '../content/siteMenu';
import { Reveal } from './ScrollReveal';
import { useRiseAndFade } from './usePinnedExit';

/** Nombre de projets montrés sur l'accueil (les premiers de SELECTED). */
const HOME_COUNT = 8; // toute la sélection, en grille paire sur 2 colonnes

/** Défilement consacré au titre (en hauteur d'écran), en plus de l'écran où il est épinglé. */
const TITLE_VH = 160;
/*
 * Déroulé du titre, en part de ce défilement (0 → 1) :
 *   0,02 → 0,40  les lettres apparaissent une à une ;
 *   0,40 → 0,55  le titre reste affiché, en entier ;
 *   0,55 → 1     il monte et s'efface (même mécanique qu'ELIOT LAB dans le hero), puis les cartes arrivent.
 */
const LETTERS: [number, number] = [0.02, 0.4];
const EXIT: [number, number] = [0.55, 1];

/**
 * Accueil, après les expériences : la preuve qu'on sait livrer de vrais sites.
 * 1. Transition : « PROJETS SÉLECTIONNÉS » en très grand, lettre par lettre, épinglé, puis il monte et s'efface ;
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
  const selection = SELECTED.slice(0, HOME_COUNT).flatMap((id) => projects.filter((p) => p.id === id));
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion() ?? false;
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  // Passage par une fonction : Framer Motion ne peut plus confier l'opacité des lettres à une animation native
  // du navigateur (ScrollTimeline), qui calculait ici des plages fausses (lettres à moitié transparentes)
  const progress = useTransform(scrollYProgress, (v) => v);
  const exit = useRiseAndFade(progress, EXIT[0], EXIT[1], { liftVh: 85, fadeStart: 0.4, fadeEnd: 0.85, reduced });
  const lines = fr ? ['Projets', 'sélectionnés'] : ['Selected', 'work'];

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
      aria-label={fr ? 'Projets sélectionnés' : 'Selected work'}
      style={stickTop === null ? undefined : { top: stickTop }}
      className={`${stickTop === null ? 'relative' : 'sticky'} pb-20 sm:pb-28`}
    >
      {/* Titre épinglé : il occupe toute la largeur de l'écran, le temps de s'écrire puis de sortir */}
      <div
        ref={ref}
        style={{ '--title-h': 100 + TITLE_VH } as React.CSSProperties}
        className="relative h-[calc(var(--title-h)*1vh)] supports-[height:100svh]:h-[calc(var(--title-h)*1svh)]"
      >
        <div className="sticky top-0 flex h-[100vh] items-center overflow-hidden supports-[height:100svh]:h-[100svh]">
          <motion.h2
            style={{ ...exit, containerType: 'inline-size' }}
            className={`${DA_CONTAINER} font-title font-bold uppercase leading-[0.92] tracking-title text-ink`}
          >
            {/* Taille calée sur la largeur : le mot le plus long remplit la ligne (12 lettres mono ≈ 100 % de large) */}
            {lines.map((line, i) => {
              const [a, b] = LETTERS;
              const total = lines.join('').length;
              const before = lines.slice(0, i).join('').length;
              const span = b - a;
              return (
                <Reveal
                  key={line}
                  text={line}
                  progress={progress}
                  range={[a + (span * before) / total, a + (span * (before + line.length)) / total]}
                  className="block text-[13.6cqw]"
                />
              );
            })}
          </motion.h2>
        </div>
      </div>

      {/* Les cartes : 2 colonnes ; elles remontent pendant que le titre s'en va (pas d'écran vide entre les deux) */}
      <div className={`${DA_CONTAINER} -mt-[60vh]`}>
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
