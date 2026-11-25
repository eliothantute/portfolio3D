import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Route, Routes, useLocation } from 'react-router';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { projectsData } from './data/projects';
import { Project, Language, Theme } from './types';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { SectionsHub } from './components/SectionsHub';
import { ContactSection } from './components/ContactSection';
import { ProjectModal } from './components/ProjectModal';
import { ContactModal } from './components/ContactModal';
import { ClientOnly } from './components/ClientOnly';
import { metaFor } from './seo';
import { NicheCards } from './components/NicheCards';
import { OFFRES } from './content/offres';
import { OffrePage } from './pages/OffrePage';
import { ProjetPage } from './pages/ProjetPage';
import { useParams } from 'react-router';

const ProjetRoute = () => <ProjetPage id={useParams().id ?? ''} />;

// Browser-only, heavy pieces (WebGL, audio, cursor): split out of the initial bundle and mounted
// after hydration so the pre-rendered text is never waiting on them.
const CustomCursor = lazy(() => import('./components/CustomCursor').then((m) => ({ default: m.CustomCursor })));
const Background3D = lazy(() => import('./components/Background3D').then((m) => ({ default: m.Background3D })));
const DioramaShowcase = lazy(() => import('./components/DioramaShowcase').then((m) => ({ default: m.DioramaShowcase })));
const AudioPlayer = lazy(() => import('./components/AudioPlayer').then((m) => ({ default: m.AudioPlayer })));
const TechInspectorHUD = lazy(() => import('./components/TechInspectorHUD').then((m) => ({ default: m.TechInspectorHUD })));

gsap.registerPlugin(ScrollTrigger);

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
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [isContactOpen, setIsContactOpen] = useState<boolean>(false);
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
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });

    lenis.on('scroll', ScrollTrigger.update);

    const updateTicker = (time: number) => {
      lenis.raf(time * 1000);
    };

    gsap.ticker.add(updateTicker);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(updateTicker);
      lenis.destroy();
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

  return (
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
          isMuted={isMuted}
          toggleAudio={() => setIsMuted(!isMuted)}
          onOpenContact={() => setIsContactOpen(true)}
          onHoverItem={handleHoverItem}
          onLeaveItem={handleLeaveItem}
        />

        <Routes>
          <Route
            path="/"
            element={
              <main key="home">
        <Hero
          lang={lang}
          analyserRef={analyserRef}
          onHoverItem={handleHoverItem}
          onLeaveItem={handleLeaveItem}
        />

        <NicheCards />

        {/* Interactive Sections Hub: All sections (00 Collab, 01 Skills, 02 Projects, 03 CV) closed by default */}
        <SectionsHub
          projects={currentProjects}
          lang={lang}
          onSelectProject={(project) => setSelectedProject(project)}
          onOpenContact={() => setIsContactOpen(true)}
          onHoverItem={handleHoverItem}
          onLeaveItem={handleLeaveItem}
        />

        <ClientOnly fallback={<div className="h-[80vh] min-h-[420px] w-full bg-[#040307]" aria-hidden="true" />}>
          <Suspense fallback={<div className="h-[80vh] min-h-[420px] w-full bg-[#040307]" aria-hidden="true" />}>
            <DioramaShowcase lang={lang} />
          </Suspense>
        </ClientOnly>

        <ContactSection
          lang={lang}
          onHoverItem={handleHoverItem}
          onLeaveItem={handleLeaveItem}
        />
              </main>
            }
          />
          {OFFRES.map((o) => (
            <Route key={o.slug} path={`/${o.slug}`} element={<main key={o.slug}><OffrePage offre={o} /></main>} />
          ))}
          <Route path="/projets/:id" element={<main key="projet"><ProjetRoute /></main>} />
        </Routes>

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

        <ProjectModal
          project={selectedProject}
          lang={lang}
          onClose={() => setSelectedProject(null)}
          onHoverItem={handleHoverItem}
          onLeaveItem={handleLeaveItem}
        />

        {/* Direct Contact Modal with Instant Access */}
        <ContactModal
          isOpen={isContactOpen}
          onClose={() => setIsContactOpen(false)}
          lang={lang}
          onHoverItem={handleHoverItem}
          onLeaveItem={handleLeaveItem}
        />

      </div>
    </div>
  );
}
