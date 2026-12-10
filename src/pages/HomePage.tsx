import React, { useEffect, useState } from 'react';
import { useMotionValueEvent, useScroll, useTransform } from 'framer-motion';
import { usePinnedExit } from '../components/usePinnedExit';
import { BandWipe } from '../components/BandWipe';
import { sfx } from '../components/sfx';
import { Project, Language } from '../types';
import { Hero } from '../components/Hero';
import { HomeExperiments } from '../components/HomeExperiments';
import { HomeSelectedWork } from '../components/HomeSelectedWork';
import { HomeContact } from '../components/HomeContact';

interface HomePageProps {
  lang: Language;
  projects: Project[];
  analyserRef: React.MutableRefObject<AnalyserNode | null>;
  onHoverItem: (text: string) => void;
  onLeaveItem: () => void;
}

/**
 * Accueil : le hero, puis les expériences du Labo en vidéo (elles servent d'accroche),
 * puis une sélection de projets (la preuve qu'on sait livrer). Chaque section a sa propre page (Offres, Projets, Labo, Portrait, Contact),
 * accessible depuis le menu accordéon de la navbar (aussi ouvrable depuis le bouton « Menu + » du hero).
 *
 * Défilement (mécanique commune : usePinnedExit) :
 * 1. l'arbre reste collé ; ELIOT LAB et l'étiquette montent en devenant transparents ;
 * 2. une fois le texte sorti, l'arbre se décolle et remonte avec la page, enchaîné à la section suivante
 *    (même fond, aucune démarcation) ; sa 3D se met en pause d'elle-même une fois hors de l'écran.
 */
export default function HomePage({ lang, projects, analyserRef, onHoverItem, onLeaveItem }: HomePageProps) {
  // ELIOT LAB traverse l'écran jusqu'en haut, par-dessus l'arbre, en devenant transparent
  // (course = 85 % d'écran, à la vitesse du défilement). Pas de phase de relais : dès que le texte est sorti,
  // l'arbre se décolle et remonte avec la page, comme s'il faisait partie de la section suivante.
  const pin = usePinnedExit({ exitVh: 85, handoffVh: 0, liftVh: 85 });

  // Rideau entre le hero et les expériences : piloté par le défilement de la page, exprimé en hauteurs d'écran.
  // Les bandes montent dès que le texte du hero est sorti (85 % d'écran), couvrent tout à ~117 %,
  // puis repartent vers le haut et dévoilent la première carte, juste avant que sa section se colle (~140 %).
  const { scrollY } = useScroll();
  const [vh, setVh] = useState(800);
  useEffect(() => {
    const update = () => setVh(window.innerHeight);
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  const screens = useTransform(scrollY, (y) => (y / vh) * 100);
  // Souffle au départ du rideau (dans les deux sens de défilement)
  const lastScreens = React.useRef(0);
  useMotionValueEvent(screens, 'change', (v) => {
    if ((lastScreens.current < 85) !== (v < 85)) sfx.whoosh();
    lastScreens.current = v;
  });

  return (
    <main className="relative bg-paper text-ink">
      {/* Zone épinglée : l'arbre reste collé pendant la sortie du texte, puis remonte avec la page */}
      <div
        ref={pin.ref}
        style={{ '--pin-h': pin.heightVh } as React.CSSProperties}
        className="relative h-[calc(var(--pin-h)*1vh)] supports-[height:100svh]:h-[calc(var(--pin-h)*1svh)]"
      >
        <div className="sticky top-0 overflow-hidden">
          <Hero
            lang={lang}
            analyserRef={analyserRef}
            onHoverItem={onHoverItem}
            onLeaveItem={onLeaveItem}
            textStyle={pin.textStyle}
          />
        </div>
      </div>

      {/* Rideau vertical (au-dessus de tout, fixé à l'écran) : la transition entre le hero et les expériences */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
        <BandWipe progress={screens} center={117} half={32} bandLen={16} count={9} axis="y" />
      </div>

      {/* Section suivante : sans fond propre (on voit le papier de la page), sans bord ni ombre, et remontée de
          45 % d'écran sur le bas du hero (vide une fois le texte sorti). L'arbre et la première carte défilent
          ensemble, dans le même plan : la transition entre les deux sections ne se voit pas. */}
      <div className="relative -mt-[45vh] supports-[height:100svh]:-mt-[45svh]">
        <HomeExperiments lang={lang} />
        <HomeSelectedWork lang={lang} projects={projects} onHoverItem={onHoverItem} onLeaveItem={onLeaveItem} />
        <HomeContact lang={lang} onHoverItem={onHoverItem} onLeaveItem={onLeaveItem} />
      </div>
    </main>
  );
}
