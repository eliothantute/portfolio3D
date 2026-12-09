import React, { Suspense, lazy, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router';
import { MotionConfig, motion } from 'framer-motion';
import { loadExperiment, loadFlock, loadHome, loadKarma, loadLab, loadSections } from './routes/pageLoaders';
import { DA_EASE } from './components/da';
import { projectsData } from './data/projects';
import { Language, Theme } from './types';
import { Navbar } from './components/Navbar';
import { ClientOnly } from './components/ClientOnly';
import { metaFor } from './seo';
import { OFFRES } from './content/offres';
import { SECTION_NUM } from './content/siteMenu';
import { OffrePage } from './pages/OffrePage';
import { ProjetPage } from './pages/ProjetPage';
import { useParams } from 'react-router';

// The home page (animations, carousel, video) is its own chunk so the small offer and case study
// pages never download it. The build-time prerender waits for it, so the HTML is complete either way.
const HomePage = lazy(loadHome);
// Page d'expérimentations 3D : son propre chunk, jamais téléchargé depuis les autres pages.
const LabPage = lazy(loadLab);
const FlockPage = lazy(loadFlock);
const KarmaPage = lazy(loadKarma);
const ExperimentPage = lazy(loadExperiment);
// Une page par section (même fichier, découpé à la demande)
const sectionPage = (name: 'OffresPage' | 'ProjetsPage' | 'LaboPage' | 'PortraitPage' | 'ContactPage') =>
  lazy(() => loadSections().then((m) => ({ default: m[name] })));
const OffresPage = sectionPage('OffresPage');
const ProjetsPage = sectionPage('ProjetsPage');
const LaboPage = sectionPage('LaboPage');
const PortraitPage = sectionPage('PortraitPage');
const ContactPage = sectionPage('ContactPage');

// Numéro de rubrique affiché dans le rideau (01 Offres … 05 Contact ; les sous-pages prennent celui de leur rubrique)
const sectionNumber = (path: string) => {
  if (path.startsWith('/projets')) return SECTION_NUM.projets;
  if (path.startsWith('/lab')) return SECTION_NUM.labo;
  if (path === '/portrait') return SECTION_NUM.portrait;
  if (path === '/contact') return SECTION_NUM.contact;
  if (path === '/offres' || OFFRES.some((o) => path === `/${o.slug}`)) return SECTION_NUM.offres;
  return '00';
};
// Nom court de la page : la 1re partie de son titre (« Nuée — Labo — Eliot Hantute » → « Nuée »)
const pageName = (path: string) => (path === '/' ? 'Eliot Lab' : metaFor(path).title.split(' — ')[0]);

/**
 * Transition entre deux pages, en motion design :
 * 1. un rideau couleur papier couvre l'écran dès le changement d'adresse (avant que la nouvelle page ne soit peinte) ;
 * 2. le nom de la page d'arrivée apparaît en grand, lettre par lettre (chaque lettre monte de derrière une ligne
 *    invisible : `overflow-hidden` sur la ligne, la lettre part de 110 % sous elle) ;
 * 3. le rideau se lève vers le haut en emportant le titre, et la page apparaît progressivement dessous (index.css).
 */
const PageCurtain: React.FC<{ pass: number; path: string }> = ({ pass, path }) => {
  if (pass === 0) return null;
  const words = pageName(path).split(' ');
  return (
    <motion.div
      key={pass}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[45] flex flex-col justify-center bg-paper px-4 text-ink sm:px-6 lg:px-10"
      initial={{ clipPath: 'inset(0% 0% 0% 0%)' }}
      animate={{ clipPath: 'inset(0% 0% 100% 0%)' }}
      transition={{ duration: 0.85, delay: 0.62, ease: DA_EASE }}
    >
      <motion.span
        className="mb-4 font-mono text-[10px] uppercase tracking-[0.3em] text-ink/50 sm:text-xs"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: DA_EASE }}
      >
        {sectionNumber(path)} — Eliot Lab
      </motion.span>
      <span className="flex flex-wrap gap-x-[0.3em] font-space-mono text-[clamp(2.6rem,10vw,9rem)] font-bold uppercase leading-[0.95] tracking-[-0.02em]">
        {words.map((word, w) => (
          <span key={w} className="inline-flex overflow-hidden pb-[0.06em]">
            {[...word].map((char, c) => (
              <motion.span
                key={c}
                className="inline-block"
                initial={{ y: '110%' }}
                animate={{ y: '0%' }}
                transition={{ duration: 0.55, delay: 0.04 + (w * 4 + c) * 0.025, ease: DA_EASE }}
              >
                {char}
              </motion.span>
            ))}
          </span>
        ))}
      </span>
    </motion.div>
  );
};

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

  // Nombre de changements de page depuis l'arrivée (0 = premier affichage : ni rideau, ni apparition)
  const previousPath = useRef(pathname);
  const [pageChanges, setPageChanges] = useState(0);
  useLayoutEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    setPageChanges((n) => n + 1);
  }, [pathname]);

  // Défilement doux (Lenis) : gardé ici pour pouvoir remettre la page en haut à chaque changement de page
  const lenisRef = useRef<{ scrollTo: (target: number, options?: { immediate?: boolean; force?: boolean }) => void } | null>(null);

  // Nouvelle page : titre, et retour en haut immédiat (caché par le rideau). On passe par Lenis s'il est actif,
  // sinon il garderait son ancienne position en mémoire et ferait sauter la page.
  useLayoutEffect(() => {
    document.title = metaFor(pathname).title;
    if (window.location.hash) return;
    if (lenisRef.current) lenisRef.current.scrollTo(0, { immediate: true, force: true });
    else window.scrollTo(0, 0);
  }, [pathname]);

  // Pendant les temps morts après l'arrivée, précharge les pages de section (légères) : le menu sera instantané
  useEffect(() => {
    const prefetch = () => loadSections().catch(() => {});
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(prefetch, { timeout: 4000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(prefetch, 2500);
    return () => clearTimeout(id);
  }, []);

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
      lenisRef.current = lenis;
      lenis.on('scroll', ScrollTrigger.update);
      const updateTicker = (time: number) => lenis.raf(time * 1000);
      gsap.ticker.add(updateTicker);
      gsap.ticker.lagSmoothing(0);
      cleanup = () => {
        gsap.ticker.remove(updateTicker);
        lenisRef.current = null;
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

        <PageCurtain pass={pageChanges} path={pathname} />

        {/* Recréé à chaque page : la classe page-enter rejoue l'apparition progressive (index.css) */}
        <div key={pathname} className={pageChanges > 0 ? 'page-enter' : undefined}>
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
              <Route key={o.slug} path={`/${o.slug}`} element={<OffrePage offre={o} />} />
            ))}
            <Route path="/offres" element={<OffresPage {...sectionProps} />} />
            <Route path="/projets" element={<ProjetsPage {...sectionProps} />} />
            <Route path="/labo" element={<LaboPage {...sectionProps} />} />
            <Route path="/portrait" element={<PortraitPage {...sectionProps} />} />
            <Route path="/contact" element={<ContactPage {...sectionProps} />} />
            <Route path="/projets/:id" element={<ProjetRoute />} />
            <Route path="/lab/aquarium" element={<LabPage lang={lang} />} />
            {/* Ancienne adresse de l'aquarium : les liens déjà partagés restent valides */}
            <Route path="/lab" element={<Navigate to="/lab/aquarium" replace />} />
            <Route path="/lab/whispers" element={<FlockPage lang={lang} analyserRef={analyserRef} />} />
            {/* Ancienne adresse (avant le renommage en Whispers) : les liens déjà partagés restent valides */}
            <Route path="/lab/flock" element={<Navigate to="/lab/whispers" replace />} />
            <Route path="/lab/karma" element={<KarmaPage lang={lang} />} />
            <Route path="/lab/:id" element={<ExperimentRoute lang={lang} />} />
          </Routes>
        </Suspense>
        </div>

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
            {/* Outil de mesure (FPS…) : seulement en développement local, jamais en ligne */}
            {import.meta.env.DEV && <TechInspectorHUD lang={lang} />}
          </Suspense>
        </ClientOnly>


      </div>
    </div>
    </MotionConfig>
  );
}
