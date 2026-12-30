import { NIGHT_CHANGED, ambience } from './diorama/lib/ambience';
import React, { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router';
import { MotionConfig, animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { loadExperiment, loadFlock, loadHome, loadKarma, loadLab, loadSections } from './routes/pageLoaders';
import { projectsData } from './data/projects';
import { Language, Theme } from './types';
import { Navbar } from './components/Navbar';
import { ClientOnly } from './components/ClientOnly';
import { metaFor } from './seo';
import { OFFRES } from './content/offres';
import { OffrePage } from './pages/OffrePage';
import { ProjetPage } from './pages/ProjetPage';
import { useParams } from 'react-router';
import { introActive, revealSite, markIntroEntry, useBackToIntro, landing } from './diorama/intro';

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

/**
 * Transition entre deux pages : fondu au papier (la matière du site, comme entre les scènes du Labo).
 * Le papier monte jusqu'à couvrir l'écran ; on change de page pendant que tout est couvert (l'ancienne page reste
 * affichée jusque-là) ; puis il se retire et dévoile la nouvelle page.
 *
 * Valeur animée dans le temps (useMotionValue + animate) : 0 → 0,5 le papier arrive, 0,5 il couvre tout,
 * 0,5 → 1 il se retire.
 */
const BANDS_DURATION = 1.5; // secondes, aller et retour compris
const BANDS_TIMES = [0, 0.38, 0.55, 1]; // arrivée, écran couvert (on change de page ici), départ
const BANDS_EASE = [0.65, 0, 0.35, 1] as const;

const ProjetRoute = () => <ProjetPage id={useParams().id ?? ''} />;
const ExperimentRoute = ({ lang }: { lang: Language }) => <ExperimentPage id={useParams().id ?? ''} lang={lang} />;

// Browser-only, heavy pieces (WebGL, audio, cursor): split out of the initial bundle and mounted
// after hydration so the pre-rendered text is never waiting on them.
const CustomCursor = lazy(() => import('./components/CustomCursor').then((m) => ({ default: m.CustomCursor })));
const Background3D = lazy(() => import('./components/Background3D').then((m) => ({ default: m.Background3D })));
const AudioPlayer = lazy(() => import('./components/AudioPlayer').then((m) => ({ default: m.AudioPlayer })));
// Intro « bureau 3D » (src/diorama) : son propre chunk, téléchargé seulement quand l'intro est jouée.
const DioramaIntro = lazy(() => import('./diorama/components/Diorama'));
const TechInspectorHUD = lazy(() => import('./components/TechInspectorHUD').then((m) => ({ default: m.TechInspectorHUD })));

/**
 * Pastille de performance (développement seulement) : masquée par défaut, car elle recouvre le bas de l'écran.
 * `?hud=1` l'affiche (retenu pour la session, y compris après un changement de page) ; `?hud=0` la coupe.
 */
const devHudWanted = () => {
  try {
    const q = new URLSearchParams(window.location.search).get('hud');
    if (q === '1') sessionStorage.setItem('dev-hud', '1');
    if (q === '0') sessionStorage.removeItem('dev-hud');
    return sessionStorage.getItem('dev-hud') === '1';
  } catch {
    return false;
  }
};

export default function App() {
  const [lang, setLang] = useState<Language>('fr');
  const [cursorText, setCursorText] = useState<string>('');
  const [isHovered, setIsHovered] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  // Always start dark to match the pre-rendered HTML; the saved choice is applied right after hydration.
  const [theme, setTheme] = useState<Theme>('dark');
  useEffect(() => {
    // clé « v2 » : les choix enregistrés avec l'ancien bouton (libellé inversé) sont oubliés, tout le monde repart du beige
    if (localStorage.getItem('theme-v2') === 'light') setTheme('light');
  }, []);
  const analyserRef = useRef<AnalyserNode | null>(null);
  // Intro « bureau 3D » en cours (décidée par index.html). Faux au rendu serveur ; ne sert qu'à du contenu
  // client (ClientOnly), donc aucun écart à l'hydratation.
  const [intro, setIntro] = useState(introActive);
  useBackToIntro(); // « retour » depuis le site : on retrouve le diorama

  // La lune / le soleil de l'intro « bureau 3D » change aussi le thème du site (une seule ambiance, de l'intro au site).
  // Convention du site : thème « dark » = bureau de jour (beige), thème « light » = nuit.
  useEffect(() => {
    const onNight = () => setTheme(ambience.target > 0.5 ? 'light' : 'dark');
    window.addEventListener(NIGHT_CHANGED, onNight);
    return () => window.removeEventListener(NIGHT_CHANGED, onNight);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      localStorage.setItem('theme-v2', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('theme-v2', 'light');
    }
  }, [theme]);

  const currentProjects = projectsData[lang];
  const location = useLocation();
  const navigate = useNavigate();
  const navigateRef = useRef(navigate); // la fonction change à chaque navigation : le rappel de fin d'intro lit toujours la dernière
  navigateRef.current = navigate;

  // Page affichée : elle suit l'adresse, mais avec un temps de retard, le temps que les bandes couvrent l'écran.
  // pageChanges = nombre de changements depuis l'arrivée (0 = premier affichage : ni bandes, ni apparition).
  const [shown, setShown] = useState(location);
  const shownPath = useRef(location.pathname);
  const [pageChanges, setPageChanges] = useState(0);
  const bands = useMotionValue(0);
  const paperVeil = useTransform(bands, [0.08, 0.5, 0.92], [0, 1, 0]);
  useLayoutEffect(() => {
    // Même page (seule l'ancre ou les paramètres changent) : pas de transition
    if (location.pathname === shownPath.current) {
      setShown(location);
      return;
    }
    const swap = () => {
      shownPath.current = location.pathname;
      setShown(location);
      setPageChanges((n) => n + 1);
    };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      swap();
      return;
    }
    const controls = animate(bands, [0, 0.5, 0.5, 1], {
      duration: BANDS_DURATION,
      times: BANDS_TIMES,
      ease: [BANDS_EASE, 'linear', BANDS_EASE],
    });
    const timer = window.setTimeout(swap, BANDS_DURATION * BANDS_TIMES[1] * 1000 + 30);
    return () => {
      controls.stop();
      window.clearTimeout(timer);
    };
  }, [location, bands]);

  // Défilement doux (Lenis) : gardé ici pour pouvoir remettre la page en haut à chaque changement de page
  const lenisRef = useRef<{ scrollTo: (target: number, options?: { immediate?: boolean; force?: boolean }) => void } | null>(null);

  // Nouvelle page affichée : titre, et retour en haut immédiat (caché par les bandes). On passe par Lenis s'il est
  // actif, sinon il garderait son ancienne position en mémoire et ferait sauter la page.
  useLayoutEffect(() => {
    document.title = metaFor(shown.pathname).title;
    if (shown.hash) return;
    if (lenisRef.current) lenisRef.current.scrollTo(0, { immediate: true, force: true });
    else window.scrollTo(0, 0);
  }, [shown.pathname, shown.hash]);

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

  // Fin de l'intro : le site réapparaît (début du fondu), en haut de page ; puis l'intro est démontée.
  const handleIntroReveal = useCallback(() => {
    revealSite();
    markIntroEntry();
    if (lenisRef.current) lenisRef.current.scrollTo(0, { immediate: true, force: true });
    else window.scrollTo(0, 0);
    if (landing.to) { // projet choisi sur l'écran du MacBook : on atterrit directement sur sa page
      const to = landing.to;
      landing.to = null;
      navigateRef.current(to);
    } else if (landing.projects) {
      landing.projects = false;
      // « Voir les projets » : on atterrit sur la liste (la section visible : bandeaux sur mobile, grille sur ordinateur)
      requestAnimationFrame(() => {
        const el = Array.from(document.querySelectorAll<HTMLElement>('[data-projects-anchor]')).find((e) => e.offsetParent !== null);
        if (!el) return;
        const y = el.getBoundingClientRect().top + window.scrollY - 56;
        if (lenisRef.current) lenisRef.current.scrollTo(y, { immediate: true, force: true });
        else window.scrollTo(0, y);
      });
    }
    // la barre de défilement réapparaît : les animations au scroll recalculent leurs positions
    requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
  }, []);
  const handleIntroDone = useCallback(() => setIntro(false), []);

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
    <div className="relative min-h-screen overflow-x-clip bg-[#fafafa] dark:bg-[#09090b] text-zinc-950 dark:text-zinc-50 selection:bg-zinc-950 selection:text-white dark:selection:bg-white dark:selection:text-zinc-950 transition-colors duration-500">
      {/* Curseur Magnétique Custom */}
      <ClientOnly>
        <Suspense fallback={null}>
          {/* pendant l'intro : curseur système et une seule scène WebGL à la fois */}
          {!intro && <CustomCursor cursorText={cursorText} isHovered={isHovered} />}
          {!intro && <Background3D analyserRef={analyserRef} isIntroActive={false} />}
          {intro && <DioramaIntro onReveal={handleIntroReveal} onDone={handleIntroDone} />}
        </Suspense>
      </ClientOnly>


      {/* Calque de Bruit Cinématique Subtil */}
      <div className="cyber-noise" />

      <div className="relative z-10">
        {/* Karma : immersion complète, pas de barre de navigation (un petit retour discret dans la scène) */}
        {!(shown.pathname.startsWith('/lab/karma') || location.pathname.startsWith('/lab/karma')) && (
        <Navbar
          lang={lang}
          setLang={setLang}
          theme={theme}
          toggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
          projects={currentProjects}
          onHoverItem={handleHoverItem}
          onLeaveItem={handleLeaveItem}
        />
        )}

        {/* Transition entre les pages : fondu au papier (transparent au repos) */}
        <motion.div aria-hidden="true" style={{ opacity: paperVeil }} className="pointer-events-none fixed inset-0 z-[45] bg-paper">
          <div className="paper-grain absolute inset-0" />
        </motion.div>

        {/* Recréé à chaque page : la classe page-enter rejoue l'apparition progressive (index.css) */}
        <div key={shown.pathname} className={pageChanges > 0 ? 'page-enter' : undefined}>
        <Suspense fallback={null}>
          <Routes location={shown}>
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
            {/* pas de musique pendant l'intro (on n'y entend que le ventilateur) */}
            {!intro && <AudioPlayer
              isMuted={isMuted}
              toggleAudio={() => setIsMuted(!isMuted)}
              lang={lang}
              analyserRef={analyserRef}
              onHoverItem={handleHoverItem}
              onLeaveItem={handleLeaveItem}
            />}
            {/* Outil de mesure (FPS…) : seulement en développement local, jamais en ligne */}
            {import.meta.env.DEV && devHudWanted() && <TechInspectorHUD lang={lang} />}
          </Suspense>
        </ClientOnly>


      </div>
    </div>
    </MotionConfig>
  );
}
