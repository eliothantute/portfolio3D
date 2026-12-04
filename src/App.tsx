import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Route, Routes, useLocation } from 'react-router';
import { MotionConfig } from 'framer-motion';
import { projectsData } from './data/projects';
import { Language, Theme } from './types';
import { Navbar } from './components/Navbar';
import { ClientOnly } from './components/ClientOnly';
import { metaFor } from './seo';
import { OFFRES } from './content/offres';
import { OffrePage } from './pages/OffrePage';
import { ProjetPage } from './pages/ProjetPage';
import { useParams } from 'react-router';

// The home page (animations, carousel, video) is its own chunk so the small offer and case study
// pages never download it. The build-time prerender waits for it, so the HTML is complete either way.
const HomePage = lazy(() => import('./pages/HomePage'));
// Page d'expérimentations 3D : son propre chunk, jamais téléchargé depuis les autres pages.
const LabPage = lazy(() => import('./pages/LabPage'));
const FlockPage = lazy(() => import('./pages/FlockPage'));
const ExperimentPage = lazy(() => import('./pages/ExperimentPage'));
// Une page par section (même fichier, découpé à la demande)
const sectionPage = (name: 'OffresPage' | 'ProjetsPage' | 'LaboPage' | 'PortraitPage' | 'ContactPage') =>
  lazy(() => import('./pages/SectionPages').then((m) => ({ default: m[name] })));
const OffresPage = sectionPage('OffresPage');
const ProjetsPage = sectionPage('ProjetsPage');
const LaboPage = sectionPage('LaboPage');
const PortraitPage = sectionPage('PortraitPage');
const ContactPage = sectionPage('ContactPage');

const ProjetRoute = () => <ProjetPage id={useParams().id ?? ''} />;
const ExperimentRoute = ({ lang }: { lang: Language }) => <ExperimentPage id={useParams().id ?? ''} lang={lang} />;

// Browser-only, heavy pieces (WebGL, audio, cursor): split out of the initial bundle and mounted
// after hydration so the pre-rendered text is never waiting on them.
const CustomCursor = lazy(() => import('./components/CustomCursor').then((m) => ({ default: m.CustomCursor })));
const Background3D = lazy(() => import('./components/Background3D').then((m) => ({ default: m.Background3D })));
const AudioPlayer = lazy(() => import('./components/AudioPlayer').then((m) => ({ default: m.AudioPlayer })));
const TechInspectorHUD = lazy(() => import('./components/TechInspectorHUD').then((m) => ({ default: m.TechInspectorHUD })));

export default function App() {
  const [lang, setLang] = useState<Language>('fr');
  const [cursorText, setCursorText] = useState<string>('');
  const [isHovered, setIsHovered] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  // Always start dark to match the pre-rendered HTML; the saved choice is applied right after hydration.
  const [theme, setTheme] = useState<Theme>('dark');
  useEffect(() => {
    if (localStorage.getItem('theme') === 'light') setTheme('light');
  }, []);
  const analyserRef = useRef<AnalyserNode | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [theme]);

  const currentProjects = projectsData[lang];
  const { pathname } = useLocation();

  useEffect(() => {
    document.title = metaFor(pathname).title;
    if (!window.location.hash) window.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    // Initialize Lenis Smooth Scroll with GSAP Ticker synchronization
    // Loaded after the first paint: smooth scroll isn't needed to read the page.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let cleanup = () => {};
    let cancelled = false;
    Promise.all([import('lenis'), import('gsap'), import('gsap/ScrollTrigger')]).then(([{ default: Lenis }, { default: gsap }, { ScrollTrigger }]) => {
      if (cancelled) return;
      gsap.registerPlugin(ScrollTrigger);
      const lenis = new Lenis({
        duration: 1.2,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
      });
      lenis.on('scroll', ScrollTrigger.update);
      const updateTicker = (time: number) => lenis.raf(time * 1000);
      gsap.ticker.add(updateTicker);
      gsap.ticker.lagSmoothing(0);
      cleanup = () => {
        gsap.ticker.remove(updateTicker);
        lenis.destroy();
      };
    });
    return () => {
      cancelled = true;
      cleanup();
    };
  }, []);

  const handleHoverItem = (text: string) => {
    setCursorText(text);
    setIsHovered(true);
  };

  const handleLeaveItem = () => {
    setCursorText('');
    setIsHovered(false);
  };

  // Propriétés communes des pages de section (Offres, Projets, Labo, Portrait, Contact)
  const sectionProps = { lang, projects: currentProjects, onHoverItem: handleHoverItem, onLeaveItem: handleLeaveItem };

  return (
    <MotionConfig reducedMotion="user">
    <div className="relative min-h-screen overflow-x-hidden bg-[#fafafa] dark:bg-[#09090b] text-zinc-950 dark:text-zinc-50 selection:bg-zinc-950 selection:text-white dark:selection:bg-white dark:selection:text-zinc-950 transition-colors duration-500">
      {/* Curseur Magnétique Custom */}
      <ClientOnly>
        <Suspense fallback={null}>
          <CustomCursor cursorText={cursorText} isHovered={isHovered} />
          <Background3D analyserRef={analyserRef} isIntroActive={false} />
        </Suspense>
      </ClientOnly>


      {/* Calque de Bruit Cinématique Subtil */}
      <div className="cyber-noise" />

      <div className="relative z-10">
        <Navbar
          lang={lang}
          setLang={setLang}
          theme={theme}
          toggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
          projects={currentProjects}
          onHoverItem={handleHoverItem}
          onLeaveItem={handleLeaveItem}
        />

        <Suspense fallback={null}>
          <Routes>
            <Route
              path="/"
              element={
                <HomePage
                  lang={lang}
                  projects={currentProjects}
                  analyserRef={analyserRef}
                  onHoverItem={handleHoverItem}
                  onLeaveItem={handleLeaveItem}
                />
              }
            />
            {OFFRES.map((o) => (
              <Route key={o.slug} path={`/${o.slug}`} element={<main key={o.slug}><OffrePage offre={o} /></main>} />
            ))}
            <Route path="/offres" element={<OffresPage {...sectionProps} />} />
            <Route path="/projets" element={<ProjetsPage {...sectionProps} />} />
            <Route path="/labo" element={<LaboPage {...sectionProps} />} />
            <Route path="/portrait" element={<PortraitPage {...sectionProps} />} />
            <Route path="/contact" element={<ContactPage {...sectionProps} />} />
            <Route path="/projets/:id" element={<main key="projet"><ProjetRoute /></main>} />
            <Route path="/lab" element={<LabPage lang={lang} />} />
            <Route path="/lab/flock" element={<FlockPage lang={lang} analyserRef={analyserRef} />} />
            <Route path="/lab/:id" element={<ExperimentRoute lang={lang} />} />
          </Routes>
        </Suspense>

        <ClientOnly>
          <Suspense fallback={null}>
            <AudioPlayer
              isMuted={isMuted}
              toggleAudio={() => setIsMuted(!isMuted)}
              lang={lang}
              analyserRef={analyserRef}
              onHoverItem={handleHoverItem}
              onLeaveItem={handleLeaveItem}
            />
            <TechInspectorHUD lang={lang} />
          </Suspense>
        </ClientOnly>


      </div>
    </div>
    </MotionConfig>
  );
}
