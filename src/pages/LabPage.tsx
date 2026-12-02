import React, { Suspense, lazy } from 'react';
import { Language } from '../types';
import { ClientOnly } from '../components/ClientOnly';
import { ErrorBoundary } from '../components/ErrorBoundary';

// La scène WebGL est un chunk à part, chargé seulement sur cette page et dans le navigateur.
const AquariumScene = lazy(() => import('../components/aquarium/AquariumScene'));

const TEXT = {
  fr: {
    title: 'Aquarium',
    intro: 'Scène 3D interactive : un buste en marbre dans un aquarium, des poissons qui prennent la couleur des billes qu’ils attrapent.',
  },
  en: {
    title: 'Aquarium',
    intro: 'Interactive 3D scene: a marble bust in an aquarium, fish that take on the colour of the balls they catch.',
  },
} as const;

// Page plein écran, sans texte visible : seule la scène est affichée.
// Le titre et la description restent présents pour les lecteurs d'écran et le référencement.
export const LabPage: React.FC<{ lang: Language }> = ({ lang }) => {
  const t = TEXT[lang === 'fr' ? 'fr' : 'en'];
  const placeholder = <div className="h-full w-full bg-[#a9b8cc]" aria-hidden="true" />;

  return (
    <main className="h-[100vh] w-full supports-[height:100svh]:h-[100svh]">
      <h1 className="sr-only">{t.title}</h1>
      <p className="sr-only">{t.intro}</p>
      <ClientOnly fallback={placeholder}>
        <ErrorBoundary fallback={placeholder}>
          <Suspense fallback={placeholder}>
            <AquariumScene lang={lang} />
          </Suspense>
        </ErrorBoundary>
      </ClientOnly>
    </main>
  );
};

export default LabPage;
