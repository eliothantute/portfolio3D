import React, { Suspense, lazy } from 'react';
import { Language } from '../types';
import { ClientOnly } from '../components/ClientOnly';
import { ErrorBoundary } from '../components/ErrorBoundary';

const FlockScene = lazy(() => import('../components/flock/FlockScene'));

const TEXT = {
  fr: {
    title: 'Murmuration — Nuée audio-réactive',
    intro:
      'Scène 3D interactive : une nuée d’oiseaux en origami vole autour d’une statue en marbre et réagit au spectre audio et au curseur.',
  },
  en: {
    title: 'Murmuration — Audio-reactive flock',
    intro:
      'Interactive 3D scene: a murmuration of origami birds flying around a marble statue, reacting to audio frequencies and cursor.',
  },
} as const;

export const FlockPage: React.FC<{
  lang: Language;
  analyserRef: React.MutableRefObject<AnalyserNode | null>;
}> = ({ lang, analyserRef }) => {
  const t = TEXT[lang === 'fr' ? 'fr' : 'en'];
  const placeholder = <div className="h-full w-full bg-[#9dadc4]" aria-hidden="true" />;

  return (
    <main className="h-[100vh] w-full supports-[height:100svh]:h-[100svh]">
      <h1 className="sr-only">{t.title}</h1>
      <p className="sr-only">{t.intro}</p>
      <ClientOnly fallback={placeholder}>
        <ErrorBoundary fallback={placeholder}>
          <Suspense fallback={placeholder}>
            <FlockScene lang={lang} analyserRef={analyserRef} />
          </Suspense>
        </ErrorBoundary>
      </ClientOnly>
    </main>
  );
};

export default FlockPage;
