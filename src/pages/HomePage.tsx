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
 * Accueil : le hero, puis la sélection de projets (ce que les visiteurs viennent voir en premier : la preuve qu'on
 * sait livrer), puis les expériences du Labo en vidéo (la signature créative), puis le contact. Chaque section a sa propre page (Offres, Projets, Labo, Portrait, Contact),
 * accessible depuis le menu accordéon de la navbar (aussi ouvrable depuis le bouton « Menu + » du hero).
 *
 * Défilement (mécanique commune : usePinnedExit) :
 * 1. l'arbre reste collé ; ELIOT LAB et l'étiquette montent en devenant transparents ;
 * 2. une fois le texte sorti, l'arbre se décolle et remonte avec la page, enchaîné à la section suivante
 *    (même fond, aucune démarcation) ; sa 3D se met en pause d'elle-même une fois hors de l'écran ;
 * 3. un rideau de bandes passe entre les projets et les expériences, et dévoile la première scène.
 */
export default function HomePage({ lang, projects, analyserRef, onHoverItem, onLeaveItem }: HomePageProps) {
  // ELIOT LAB traverse l'écran jusqu'en haut, par-dessus l'arbre, en devenant transparent
  // (course = 85 % d'écran, à la vitesse du défilement). Pas de phase de relais : dès que le texte est sorti,
  // l'arbre se décolle et remonte avec la page, comme s'il faisait partie de la section suivante.
  const pin = usePinnedExit({ exitVh: 85, handoffVh: 0, liftVh: 85 });

  // Rideau entre les projets et les expériences : piloté par le défilement, exprimé en hauteurs d'écran par rapport
  // au haut de la section des expériences (0 = son haut touche le haut de l'écran, c.-à-d. le moment où elle se colle).
  // Les bandes montent 55 % d'écran avant, couvrent tout à −23 %, puis repartent et dévoilent la première carte.
  const { scrollY } = useScroll();
  const expRef = React.useRef<HTMLDivElement>(null);
  const [geo, setGeo] = useState({ vh: 800, top: 1e6 });
  useEffect(() => {
    const el = expRef.current;
    const update = () => {
      if (!el) return;
      setGeo({ vh: window.innerHeight, top: el.getBoundingClientRect().top + window.scrollY });
    };
    update();
    const observer = new ResizeObserver(update); // la page change de hauteur (images, polices) : on remesure
    observer.observe(document.body);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);
  const screens = useTransform(scrollY, (y) => ((y - geo.top) / geo.vh) * 100);
  // Souffle au départ du rideau (dans les deux sens de défilement)
  const lastScreens = React.useRef(-1e6);
  useMotionValueEvent(screens, 'change', (v) => {
    if ((lastScreens.current < -55) !== (v < -55)) sfx.whoosh();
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

      {/* Rideau vertical (au-dessus de tout, fixé à l'écran) : la transition entre les projets et les expériences */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
        <BandWipe progress={screens} center={-23} half={32} bandLen={16} count={9} axis="y" />
      </div>

      {/* Sections suivantes : sans fond propre (on voit le papier de la page), remontées de 45 % d'écran sur le bas
          du hero (vide une fois le texte sorti) : l'arbre remonte pendant que « Projets sélectionnés » s'écrit. */}
      <div className="relative -mt-[45vh] supports-[height:100svh]:-mt-[45svh]">
        {/* stack={false} : les expériences, qui suivent, n'ont pas de fond — les projets ne doivent pas rester dessous */}
        <HomeSelectedWork lang={lang} projects={projects} onHoverItem={onHoverItem} onLeaveItem={onLeaveItem} stack={false} />
        <div ref={expRef}>
          <HomeExperiments lang={lang} />
        </div>
        <HomeContact lang={lang} onHoverItem={onHoverItem} onLeaveItem={onLeaveItem} />
      </div>
    </main>
  );
}
