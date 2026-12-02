import React from 'react';
import { Project, Language } from '../types';
import { Hero } from '../components/Hero';
import { NicheBands } from '../components/NicheBands';
import { SectionsHub } from '../components/SectionsHub';
import { ContactSection } from '../components/ContactSection';
import { LabSection } from '../components/LabSection';

interface HomePageProps {
  lang: Language;
  projects: Project[];
  analyserRef: React.MutableRefObject<AnalyserNode | null>;
  onOpenContact: () => void;
  onHoverItem: (text: string) => void;
  onLeaveItem: () => void;
}

export default function HomePage({ lang, projects, analyserRef, onOpenContact, onHoverItem, onLeaveItem }: HomePageProps) {
  return (
    <main>
      <Hero lang={lang} analyserRef={analyserRef} onHoverItem={onHoverItem} onLeaveItem={onLeaveItem} />
      <NicheBands num="01" lang={lang} />
      <SectionsHub
        projects={projects}
        lang={lang}
        onOpenContact={onOpenContact}
        onHoverItem={onHoverItem}
        onLeaveItem={onLeaveItem}
      />
      <LabSection lang={lang} num="05" />
      <ContactSection lang={lang} onHoverItem={onHoverItem} onLeaveItem={onLeaveItem} />
    </main>
  );
}
