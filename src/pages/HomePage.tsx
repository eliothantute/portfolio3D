import React from 'react';
import { usePinnedExit } from '../components/usePinnedExit';
import { Project, Language } from '../types';
import { Hero } from '../components/Hero';
import { HomeAbout } from '../components/HomeAbout';
import { HomeDiorama } from '../components/HomeDiorama';
import { HomeProjectsIndex } from '../components/HomeProjectsIndex';
import { HomeWork } from '../components/HomeWork';
import { HomeContact } from '../components/HomeContact';
import { PinStack } from '../components/PinStack';

interface HomePageProps {
  lang: Language;
  projects: Project[];
  analyserRef: React.MutableRefObject<AnalyserNode | null>;
  onHoverItem: (text: string) => void;
  onLeaveItem: () => void;
}

/**
 * Accueil « parcours recruteur » : le hero (deux actions : écrire, voir les projets), la sélection de projets, un bloc
 * « En bref », puis le contact. Le carnet Labo et les expériences (LabNotebook, HomeExperiments) sont gardés dans le
 * dépôt pour le futur parcours immersif ; le Labo reste accessible par le menu (/labo). Chaque section a sa propre page (Offres, Projets, Labo, Portrait, Contact),
 * accessible depuis le menu accordéon de la navbar (aussi ouvrable depuis le bouton « Menu + » du hero).
 *
 * Défilement (mécanique commune : usePinnedExit) :
 * 1. l'arbre reste collé ; ELIOT LAB et l'étiquette montent en devenant transparents ;
 * 2. une fois le texte sorti, l'arbre se décolle et remonte avec la page, enchaîné à la section suivante
 *    (même fond, aucune démarcation) ; sa 3D se met en pause d'elle-même une fois hors de l'écran ;
 * 3. entre les projets et les expériences, le carnet « Labo » (LabNotebook) : une transition racontée en 3D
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
          du hero (vide une fois le texte sorti) : l'arbre remonte pendant que les projets arrivent. */}
      <div className="relative -mt-[45vh] supports-[height:100svh]:-mt-[45svh]">
        {/* Cartes empilées (PinStack) : chaque section reste collée pendant que la suivante glisse par-dessus */}
        <PinStack
          cards={[
            {
              key: 'projets',
              node: (
                <>
                  {/* téléphone (< 768 px) : liste en barres ; dès 768 px : barre latérale + grille de projets */}
                  <div className="md:hidden">
                    <HomeProjectsIndex lang={lang} projects={projects} onHoverItem={onHoverItem} onLeaveItem={onLeaveItem} />
                  </div>
                  <HomeWork lang={lang} projects={projects} onHoverItem={onHoverItem} onLeaveItem={onLeaveItem} />
                </>
              ),
            },
            {
              key: 'diorama',
              node: <HomeDiorama lang={lang} />,
              className: 'overflow-clip rounded-t-[20px] bg-paper shadow-[0_-30px_60px_-20px_rgba(0,0,0,0.25)] sm:rounded-t-[28px]',
            },
            {
              key: 'en-bref',
              node: <HomeAbout lang={lang} projects={projects} />,
              className: 'overflow-clip rounded-t-[20px] bg-paper shadow-[0_-30px_60px_-20px_rgba(0,0,0,0.25)] sm:rounded-t-[28px]',
            },
            { key: 'contact', node: <HomeContact lang={lang} onHoverItem={onHoverItem} onLeaveItem={onLeaveItem} /> },
          ]}
        />
      </div>
    </main>
  );
}
