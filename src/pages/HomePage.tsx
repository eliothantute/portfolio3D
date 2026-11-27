import React, { Suspense, lazy } from 'react';
import { Project, Language } from '../types';
import { Hero } from '../components/Hero';
import { NicheBands } from '../components/NicheBands';
import { SectionsHub } from '../components/SectionsHub';
import { ContactSection } from '../components/ContactSection';
import { ClientOnly } from '../components/ClientOnly';

const DioramaShowcase = lazy(() => import('../components/DioramaShowcase').then((m) => ({ default: m.DioramaShowcase })));

interface HomePageProps {
  lang: Language;
  projects: Project[];
  analyserRef: React.MutableRefObject<AnalyserNode | null>;
  onSelectProject: (project: Project) => void;
  onOpenContact: () => void;
  onHoverItem: (text: string) => void;
  onLeaveItem: () => void;
}

const DioramaPlaceholder = () => <div className="h-[80vh] min-h-[420px] w-full bg-[#040307]" aria-hidden="true" />;

export default function HomePage({ lang, projects, analyserRef, onSelectProject, onOpenContact, onHoverItem, onLeaveItem }: HomePageProps) {
  return (
    <main>
      <Hero lang={lang} analyserRef={analyserRef} onHoverItem={onHoverItem} onLeaveItem={onLeaveItem} />
      <NicheBands num="01" />
      <SectionsHub
        projects={projects}
        lang={lang}
        onSelectProject={onSelectProject}
        onOpenContact={onOpenContact}
        onHoverItem={onHoverItem}
        onLeaveItem={onLeaveItem}
      />
      <ClientOnly fallback={<DioramaPlaceholder />}>
        <Suspense fallback={<DioramaPlaceholder />}>
          <DioramaShowcase lang={lang} />
        </Suspense>
      </ClientOnly>
      <ContactSection lang={lang} onHoverItem={onHoverItem} onLeaveItem={onLeaveItem} />
    </main>
  );
}
