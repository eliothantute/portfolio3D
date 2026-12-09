import React, { Suspense, lazy, useEffect } from 'react';
import { Language } from '../types';
import { ClientOnly } from '../components/ClientOnly';
import { ErrorBoundary } from '../components/ErrorBoundary';

const KarmaScene = lazy(() => import('../components/karma/KarmaScene'));

const TEXT = {
  fr: {
    title: 'Karma — Infinite Universe',
    intro:
      'Œuvre générative 3D interactive : un univers vivant, sans début ni fin. Chaque geste crée une onde qui se propage, se superpose aux autres et laisse une trace.',
  },
  en: {
    title: 'Karma — Infinite Universe',
    intro:
      'Interactive generative 3D artwork: a living universe with no beginning and no end. Every gesture sends a wave that propagates, overlaps and leaves a trace.',
  },
} as const;

export const KarmaPage: React.FC<{ lang: Language }> = ({ lang }) => {
  const t = TEXT[lang === 'fr' ? 'fr' : 'en'];
  const placeholder = <div className="h-full w-full bg-[#03040A]" aria-hidden="true" />;

  // La scène est un cosmos noir : la barre de navigation passe en encre claire, quel que soit le thème
  // (classe retirée en quittant la page, voir index.css)
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('karma-night');
    return () => root.classList.remove('karma-night');
  }, []);

  // Police à empattements de la citation d'ouverture : chargée seulement sur cette page
  useEffect(() => {
    const id = 'karma-serif-font';
    if (document.getElementById(id)) return;
    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;1,300;1,400&display=swap';
    document.head.appendChild(link);
  }, []);

  return (
    <main className="h-[100vh] w-full bg-[#03040A] supports-[height:100svh]:h-[100svh]">
      <h1 className="sr-only">{t.title}</h1>
      <p className="sr-only">{t.intro}</p>
      <ClientOnly fallback={placeholder}>
        <ErrorBoundary fallback={placeholder}>
          <Suspense fallback={placeholder}>
            <KarmaScene lang={lang} />
          </Suspense>
        </ErrorBoundary>
      </ClientOnly>
    </main>
  );
};

export default KarmaPage;
