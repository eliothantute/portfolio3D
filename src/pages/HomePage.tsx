import React from 'react';
import { usePinnedExit } from '../components/usePinnedExit';
import { NotebookStory } from '../components/NotebookStory';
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
 * 3. entre les projets et les expériences, le carnet « Labo » (NotebookStory) : une transition racontée en 3D
 *    qui finit en plein écran sur la première expérience ; la section des expériences remonte d'un écran dessous
 *    pour prendre le relais au même cadrage.
 */
export default function HomePage({ lang, projects, analyserRef, onHoverItem, onLeaveItem }: HomePageProps) {
  // ELIOT LAB traverse l'écran jusqu'en haut, par-dessus l'arbre, en devenant transparent
  // (course = 85 % d'écran, à la vitesse du défilement). Pas de phase de relais : dès que le texte est sorti,
  // l'arbre se décolle et remonte avec la page, comme s'il faisait partie de la section suivante.
  const pin = usePinnedExit({ exitVh: 85, handoffVh: 0, liftVh: 85 });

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

      {/* Sections suivantes : sans fond propre (on voit le papier de la page), remontées de 45 % d'écran sur le bas
          du hero (vide une fois le texte sorti) : l'arbre remonte pendant que « Projets sélectionnés » s'écrit. */}
      <div className="relative -mt-[45vh] supports-[height:100svh]:-mt-[45svh]">
        {/* stack={false} : les expériences, qui suivent, n'ont pas de fond — les projets ne doivent pas rester dessous */}
        <HomeSelectedWork lang={lang} projects={projects} onHoverItem={onHoverItem} onLeaveItem={onLeaveItem} stack={false} />
        <NotebookStory book="lab" lang={lang} />
        {/* remontée d'un écran sous le carnet (qui passe au-dessus, z-10) : relais au même cadrage, sans coupure */}
        <div className="relative -mt-[100vh] supports-[height:100svh]:-mt-[100svh]">
          <HomeExperiments lang={lang} continuous />
        </div>
        <HomeContact lang={lang} onHoverItem={onHoverItem} onLeaveItem={onLeaveItem} />
      </div>
    </main>
  );
}
