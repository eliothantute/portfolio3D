import React from 'react';
import { Project, Language } from '../types';
import { Hero } from '../components/Hero';
import { HeroLinks } from '../components/HeroLinks';

interface HomePageProps {
  lang: Language;
  projects: Project[];
  analyserRef: React.MutableRefObject<AnalyserNode | null>;
  onHoverItem: (text: string) => void;
  onLeaveItem: () => void;
}

/**
 * Accueil : le hero seul, avec les liens vers les pages posés dessus.
 * Chaque section a maintenant sa propre page (Offres, Projets, Labo, Portrait, Contact),
 * accessible depuis ces liens et depuis le menu accordéon de la navbar.
 */
export default function HomePage({ lang, projects, analyserRef, onHoverItem, onLeaveItem }: HomePageProps) {
  return (
    <main className="relative bg-paper text-ink">
      <Hero lang={lang} analyserRef={analyserRef} onHoverItem={onHoverItem} onLeaveItem={onLeaveItem} />
      <HeroLinks lang={lang} projects={projects} onHoverItem={onHoverItem} onLeaveItem={onLeaveItem} />
    </main>
  );
}
