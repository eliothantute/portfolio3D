import React from 'react';
import { Project, Language } from '../types';
import { Hero } from '../components/Hero';
import { HomeExperiments } from '../components/HomeExperiments';

interface HomePageProps {
  lang: Language;
  projects: Project[];
  analyserRef: React.MutableRefObject<AnalyserNode | null>;
  onHoverItem: (text: string) => void;
  onLeaveItem: () => void;
}

/**
 * Accueil : le hero, puis les expériences du Labo en vidéo (elles servent d'accroche). Chaque section a sa propre page (Offres, Projets, Labo, Portrait, Contact),
 * accessible depuis le menu accordéon de la navbar (aussi ouvrable depuis le bouton « Menu + » du hero).
 */
export default function HomePage({ lang, analyserRef, onHoverItem, onLeaveItem }: HomePageProps) {
  return (
    <main className="relative bg-paper text-ink">
      <Hero lang={lang} analyserRef={analyserRef} onHoverItem={onHoverItem} onLeaveItem={onLeaveItem} />
      <HomeExperiments lang={lang} />
    </main>
  );
}
