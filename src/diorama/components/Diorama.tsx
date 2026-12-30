import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { Component, Suspense, lazy, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { GRAB_CHANGED, SITE_FULL, deskCursor, mobileFree, notebook, scroll, site } from "@/src/diorama/lib/scroll";
import { CLOSE_NOTEBOOK, NOTEBOOK_PAGE, OPEN_NOTEBOOK } from "@/src/diorama/lib/notebook";
import { CLOSE_PHONE, OPEN_PHONE, PHONE_PROJECTS, phone } from "@/src/diorama/lib/phone";
import { PhoneSheet, PhoneTip } from "./PhoneContact";
import { CLOSE_WINDOW, OPEN_WINDOW, windowView } from "@/src/diorama/lib/windowview";
import { ENTER, VISIT } from "@/src/diorama/lib/enter";
import { NIGHT_CHANGED, TOGGLE_NIGHT, ambience } from "@/src/diorama/lib/ambience";
import { SCENE_READY, loadState } from "@/src/diorama/lib/loading";
import { landing } from "../intro";
import Loader from "./Loader";
import Hint from "./Hint";
import ScrollSpy from "./ScrollSpy";
import { HALO_DAY, HALO_NIGHT } from "@/src/diorama/lib/ui";
import { SOUND_CHANGED, isSoundOn, setSound, stopSoundEngine } from "@/src/diorama/lib/sound";

// Intro du portfolio : le bureau 3D en plein écran, par-dessus l'accueil (qui reste en dessous, dans le HTML).
// On s'y promène au scroll, on clique les objets ; au bout, l'écran du MacBook affiche « Entrer » : la caméra plonge
// dans l'écran (qui montre l'accueil du site) et l'intro s'efface sur le vrai site. Bouton « Entrer directement »
// toujours visible. Son : uniquement le ventilateur.
//
// Le calque a SON PROPRE défilement (conteneur overflow + Lenis dédié) : le scroll de l'accueil n'est jamais touché.
// data-lenis-prevent : le Lenis du portfolio (sur la fenêtre) ignore la molette et le doigt à l'intérieur du calque.
const DioramaScene = lazy(() => import("./DioramaScene"));

const FADE_MS = 700;
// Plans de caméra de la visite tactile (progression 0→1, voir cameraKeyframes.ts) : écran, table, carnet, fenêtre, ventilateur, écran final
const STOPS = [0, 0.55, 0.66, 0.73, 0.8, 1];
const ICON_BTN = "flex h-10 w-10 pointer-coarse:h-11 pointer-coarse:w-11 items-center justify-center opacity-70 transition hover:scale-110 hover:opacity-100";
const Svg = ({ children }: { children: ReactNode }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
const MoonIcon = () => <Svg><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z" /></Svg>;
const SunIcon = () => (
  <Svg>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
  </Svg>
);
const Speaker = () => <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />;
const SoundOnIcon = () => <Svg><Speaker /><path d="M15.5 9.5a3.5 3.5 0 0 1 0 5M18 7a7 7 0 0 1 0 10" /></Svg>;
const SoundOffIcon = () => <Svg><Speaker /><path d="M16 9.5l5 5M21 9.5l-5 5" /></Svg>;

// WebGL indisponible ou erreur dans la scène : on ne bloque jamais le visiteur, l'intro s'efface sur le site
class SceneBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError(); }
  render() { return this.state.failed ? null : this.props.children; }
}

// onReveal : début du fondu de sortie (le site réapparaît en dessous) ; onDone : fin du fondu (l'intro peut être démontée)
export default function Diorama({ onReveal, onDone }: { onReveal: () => void; onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const lenisRef = useRef<Lenis | null>(null);
  const [free, setFree] = useState(false); // mobile : exploration libre après « Visiteur » (défilement natif + rail + mouvements de caméra)
  const [nbOpen, setNbOpen] = useState(false);
  const [nbPage, setNbPage] = useState<0 | 1>(0); // page du carnet affichée (0 = notes, 1 = Labo)
  const [phoneOpen, setPhoneOpen] = useState(false); // fiche de contact (iPhone du bureau)
  const [winOpen, setWinOpen] = useState(false); // vue « regarder dehors » (fenêtre)
  const [entering, setEntering] = useState(false); // plongée dans l'écran en cours
  const [leaving, setLeaving] = useState(false); // fondu de sortie vers le site
  const [grabbed, setGrabbed] = useState(false);
  const [night, setNight] = useState(() => ambience.target > 0.5); // même thème que le site dès le départ
  const [soundOn, setSoundOn] = useState(false);
  const [ready, setReady] = useState(false); // scène chargée + shaders compilés : l'écran de chargement s'efface
  const done = useRef(onDone);
  done.current = onDone;
  const reveal = useRef(onReveal);
  reveal.current = onReveal;

  // sortie (une seule fois) : fondu du calque, puis le portfolio reprend la main (App démonte l'intro)
  const left = useRef(false);
  const leave = useRef(() => {
    if (left.current) return;
    left.current = true;
    reveal.current();
    setLeaving(true);
    window.setTimeout(() => done.current(), FADE_MS);
  });

  useEffect(() => {
    if (loadState.ready) { setReady(true); return; }
    const on = () => setReady(true);
    window.addEventListener(SCENE_READY, on);
    const safety = window.setTimeout(on, 30000); // filet : ne jamais rester bloqué derrière l'écran de chargement
    return () => { window.removeEventListener(SCENE_READY, on); clearTimeout(safety); };
  }, []);

  useEffect(() => {
    const wrapper = root.current!, inner = content.current!;
    gsap.registerPlugin(ScrollTrigger);
    const lenis = new Lenis({ wrapper, content: inner, lerp: 0.09, smoothWheel: true });
    lenisRef.current = lenis;
    lenis.on("scroll", ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    // carnet : ouvert = scroll figé, caméra sur la page (CameraRig) ; Échap / clic sur la page / bouton pour refermer
    const open = () => { notebook.open = true; setNbOpen(true); lenis.stop(); };
    const close = () => { notebook.open = false; setNbOpen(false); lenis.start(); document.body.style.cursor = ""; };
    // « Entrer » cliqué sur l'écran : la caméra plonge (CameraRig, site.index ≥ 0) ; arrivée = SITE_FULL → sortie
    const enter = () => {
      if (site.index >= 0) return;
      if (notebook.open) close();
      site.index = 0;
      setEntering(true);
      lenis.stop();
      document.body.style.cursor = "";
    };
    const arrived = () => leave.current();
    // iPhone : la fiche de contact s'ouvre par-dessus la scène, défilement figé
    const openPhone = () => { if (site.index >= 0) return; phone.open = true; setPhoneOpen(true); lenis.stop(); document.body.style.cursor = ""; };
    const closePhone = () => { phone.open = false; setPhoneOpen(false); if (!notebook.open) lenis.start(); };
    const openWin = () => { if (site.index >= 0 || phone.open) return; windowView.open = true; setWinOpen(true); lenis.stop(); document.body.style.cursor = ""; };
    const closeWin = () => { windowView.open = false; setWinOpen(false); if (!notebook.open) lenis.start(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { if (windowView.open) closeWin(); else if (phone.open) closePhone(); else if (notebook.open) close(); } };
    window.addEventListener(OPEN_WINDOW, openWin);
    window.addEventListener(CLOSE_WINDOW, closeWin);
    const phoneProjects = () => { closePhone(); toProjectsRef.current(); };
    window.addEventListener(PHONE_PROJECTS, phoneProjects);
    window.addEventListener(OPEN_PHONE, openPhone);
    window.addEventListener(CLOSE_PHONE, closePhone);
    window.addEventListener(OPEN_NOTEBOOK, open);
    window.addEventListener(CLOSE_NOTEBOOK, close);
    const turned = () => window.setTimeout(() => setNbPage(notebook.page), 0); // après la mise à jour faite par Notebook.tsx
    window.addEventListener(NOTEBOOK_PAGE, turned);
    const visit = () => { mobileFree.on = true; setFree(true); jumpRef.current(STOPS[1]); }; // « Visiteur » : vue d'ensemble du bureau ; sur mobile, exploration libre
    window.addEventListener(VISIT, visit);
    window.addEventListener(ENTER, enter);
    window.addEventListener(SITE_FULL, arrived);
    const grab = () => setGrabbed(deskCursor.grabbed);
    window.addEventListener(GRAB_CHANGED, grab);
    const nightChanged = () => setNight(ambience.target > 0.5);
    window.addEventListener(NIGHT_CHANGED, nightChanged);
    window.addEventListener("keydown", key);
    // son du ventilateur : démarré au premier geste (exigence des navigateurs), sauf si le visiteur l'a coupé
    const soundChanged = () => setSoundOn(isSoundOn());
    window.addEventListener(SOUND_CHANGED, soundChanged);
    let muted = false;
    try { muted = localStorage.getItem("diorama-sound") === "0"; } catch {}
    const firstGesture = (e: Event) => {
      if (muted || (e.target as HTMLElement | null)?.closest?.("[data-sound-toggle]")) return;
      setSound(true);
    };
    // iOS n'accorde l'audio qu'à la fin d'un toucher (touchend), pas au pointerdown
    const gestureEvt = matchMedia("(pointer: coarse)").matches ? "touchend" : "pointerdown";
    window.addEventListener(gestureEvt, firstGesture, { once: true });

    const st = ScrollTrigger.create({
      trigger: inner,
      scroller: wrapper,
      start: "top top",
      end: "bottom bottom",
      onUpdate: (self) => { scroll.progress = self.progress; },
    });
    return () => {
      window.removeEventListener(OPEN_WINDOW, openWin);
      window.removeEventListener(CLOSE_WINDOW, closeWin);
      windowView.open = false;
      window.removeEventListener(PHONE_PROJECTS, phoneProjects);
      window.removeEventListener(OPEN_PHONE, openPhone);
      window.removeEventListener(CLOSE_PHONE, closePhone);
      phone.open = false;
      window.removeEventListener(OPEN_NOTEBOOK, open);
      window.removeEventListener(CLOSE_NOTEBOOK, close);
      window.removeEventListener(NOTEBOOK_PAGE, turned);
      window.removeEventListener(VISIT, visit);
      window.removeEventListener(ENTER, enter);
      window.removeEventListener(SITE_FULL, arrived);
      window.removeEventListener(GRAB_CHANGED, grab);
      window.removeEventListener(NIGHT_CHANGED, nightChanged);
      window.removeEventListener(SOUND_CHANGED, soundChanged);
      window.removeEventListener(gestureEvt, firstGesture);
      window.removeEventListener("keydown", key);
      stopSoundEngine();
      notebook.open = false;
      site.index = -1;
      site.full = false;
      st.kill();
      gsap.ticker.remove(tick);
      lenis.destroy();
      lenisRef.current = null;
      scroll.progress = 0;
      document.body.style.cursor = "";
    };
  }, []);

  const tone = night ? `text-zinc-100 ${HALO_NIGHT}` : `text-zinc-900 ${HALO_DAY}`;
  const busy = nbOpen || entering || phoneOpen || winOpen;
  // repère de chapitres : un clic emmène la caméra au plan voulu (défilement doux du calque)
  const toProjects = () => { landing.to = null; landing.projects = true; leave.current(); };
  const toProjectsRef = useRef(toProjects);
  toProjectsRef.current = toProjects;
  const jump = (p: number) => {
    const l = lenisRef.current, w = root.current;
    if (!l || !w) return;
    l.scrollTo(p * (w.scrollHeight - w.clientHeight), { duration: 1.8, easing: (t) => 1 - Math.pow(1 - t, 3) });
  };
  // Tactile : un balayage = un plan de caméra (pas de défilement libre, trop flou à doigt : scroll + caméra + indices se superposaient).
  // Balayer vers le haut avance au plan suivant, vers le bas revient au précédent ; ignoré quand un panneau est ouvert,
  // quand on vise avec la souris du bureau, ou pendant la transition en cours.
  const jumpRef = useRef(jump);
  jumpRef.current = jump;
  const blockedRef = useRef(false);
  blockedRef.current = busy || grabbed || leaving || !ready;
  useEffect(() => {
    const el = root.current;
    if (!el || free || !matchMedia("(pointer: coarse)").matches) return;
    let x0 = 0, y0 = 0, tracking = false, lockUntil = 0;
    const onStart = (e: TouchEvent) => { tracking = e.touches.length === 1; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; };
    const onEnd = (e: TouchEvent) => {
      if (!tracking) return;
      tracking = false;
      const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
      if (blockedRef.current || performance.now() < lockUntil || Math.abs(dy) < 45 || Math.abs(dy) < Math.abs(dx) * 1.2) return;
      const p = scroll.progress;
      const target = dy < 0 ? STOPS.find((s) => s > p + 0.02) : [...STOPS].reverse().find((s) => s < p - 0.02);
      if (target === undefined) return;
      lockUntil = performance.now() + 1100;
      jumpRef.current(target);
    };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchend", onEnd, { passive: true });
    return () => { el.removeEventListener("touchstart", onStart); el.removeEventListener("touchend", onEnd); };
  }, [free]);

  return createPortal(
    <div
      ref={root}
      data-lenis-prevent=""
      data-diorama-intro=""
      aria-label="Intro : bureau 3D interactif"
      className={`fixed inset-0 z-[200] touch-pan-y overflow-y-auto overscroll-contain ${free ? "" : "pointer-coarse:overflow-y-hidden"} bg-[#eae6df] font-mono text-zinc-900 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden transition-opacity ease-out motion-reduce:transition-none ${leaving ? "pointer-events-none opacity-0" : "opacity-100"}`}
      style={{ transitionDuration: `${FADE_MS}ms` }}
    >
      {/* La scène est « sticky » (et non « fixed ») : au tactile, un geste posé sur un élément fixed fait défiler la page
          entière et saute ce conteneur — le doigt sur la 3D ne faisait alors rien. Sticky reste dans le conteneur qui défile.
          Placée en premier, avec une marge négative d'une hauteur d'écran, elle ne change pas la longueur du parcours.
          Pas de transform CSS ici : R3F mesure le canvas avec getBoundingClientRect (transform compris). */}
      <div className="sticky top-0 h-dvh w-full" style={{ marginBottom: "-100dvh" }}>
        <SceneBoundary onError={() => leave.current()}>
          <Suspense fallback={null}>
            <DioramaScene />
          </Suspense>
        </SceneBoundary>
      </div>
      {/* longueur du parcours au scroll */}
      <div ref={content} className="pointer-events-none relative" style={{ height: "700vh" }} />
      <Loader ready={ready} onSkip={toProjects} />
      <Hint ready={ready} night={night} hidden={busy || grabbed || leaving} onExplore={() => jump(STOPS[1])} />
      <PhoneTip night={night} />
      <PhoneSheet open={phoneOpen} />
      <ScrollSpy visible={ready && !busy && !leaving} night={night} onJump={jump} free={free} />

      {/* CTA : entrer directement sur le site, toujours à portée */}
      <button
        type="button"
        onClick={toProjects}
        className={`fixed right-5 top-6 z-20 flex h-10 items-center gap-2 px-1 text-xs uppercase tracking-[0.2em] underline-offset-4 transition-[opacity,color] duration-700 hover:underline pointer-coarse:right-4 pointer-coarse:top-4 pointer-coarse:h-11 ${tone} ${busy ? "pointer-events-none opacity-0" : "opacity-90 hover:opacity-100"}`}
      >
        Voir les projets <span aria-hidden="true">→</span>
      </button>

      {/* jour / nuit + son du ventilateur */}
      <div className={`fixed left-4 top-4 z-20 flex gap-1 transition-[opacity,color] duration-700 ${tone} ${entering ? "pointer-events-none opacity-0" : ""}`}>
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event(TOGGLE_NIGHT))}
          aria-label={night ? "Passer en mode jour" : "Passer en mode nuit"}
          title={night ? "Mode jour" : "Mode nuit"}
          className={ICON_BTN}
        >
          {night ? <SunIcon /> : <MoonIcon />}
        </button>
        <button
          type="button"
          data-sound-toggle=""
          onClick={() => setSound(!soundOn)}
          aria-pressed={soundOn}
          aria-label={soundOn ? "Couper le son" : "Activer le son"}
          title={soundOn ? "Couper le son" : "Activer le son"}
          className={ICON_BTN}
        >
          {soundOn ? <SoundOnIcon /> : <SoundOffIcon />}
        </button>
      </div>

      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event(CLOSE_WINDOW))}
        className={`fixed right-6 top-6 z-20 rounded-full border border-zinc-900/30 bg-[#eae6df]/70 px-4 py-2 text-xs uppercase tracking-wider text-zinc-900 backdrop-blur transition hover:bg-zinc-900 hover:text-white ${winOpen ? "opacity-100" : "pointer-events-none opacity-0"}`}
      >
        Fermer la fenêtre ✕
      </button>
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event(CLOSE_PHONE))}
        className={`fixed right-6 top-6 z-20 rounded-full border border-zinc-900/30 bg-[#eae6df]/70 px-4 py-2 text-xs uppercase tracking-wider text-zinc-900 backdrop-blur transition hover:bg-zinc-900 hover:text-white ${phoneOpen ? "opacity-100" : "pointer-events-none opacity-0"}`}
      >
        Fermer ✕
      </button>
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event(CLOSE_NOTEBOOK))}
        className={`fixed right-6 top-6 z-20 rounded-full border border-zinc-900/30 bg-[#eae6df]/70 px-4 py-2 text-xs uppercase tracking-wider text-zinc-900 backdrop-blur transition hover:bg-zinc-900 hover:text-white ${nbOpen ? "opacity-100" : "pointer-events-none opacity-0"}`}
      >
        Fermer le carnet ✕
      </button>
      {/* carnet ouvert : tourner la page (aussi possible en touchant la page) */}
      <div className={`fixed right-6 top-[4.25rem] z-20 flex flex-col items-end gap-2 transition ${nbOpen ? "opacity-100" : "pointer-events-none opacity-0"}`}>
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event(NOTEBOOK_PAGE))}
          className="rounded-full border border-zinc-900/30 bg-[#eae6df]/70 px-4 py-2 text-xs uppercase tracking-wider text-zinc-900 backdrop-blur transition hover:bg-zinc-900 hover:text-white"
        >
          {nbPage === 0 ? "Page suivante →" : "← Page précédente"}
        </button>
      </div>

      {/* souris saisie : rappel discret */}
      <div className={`pointer-events-none fixed bottom-6 left-1/2 z-20 -translate-x-1/2 rounded-full border border-zinc-900/20 bg-[#eae6df]/80 px-4 py-2 text-xs uppercase tracking-wider text-zinc-900 backdrop-blur transition pointer-coarse:bottom-[max(1.5rem,env(safe-area-inset-bottom))] pointer-coarse:w-max pointer-coarse:max-w-[calc(100vw-32px)] pointer-coarse:text-center pointer-coarse:text-[11px] pointer-coarse:leading-relaxed ${grabbed && !entering ? "opacity-100" : "opacity-0"}`}>
        <span className="pointer-coarse:hidden">Souris en main — pointe « Explorer le bureau » ou « Aller au site » sur l’écran et clique · clic ailleurs pour la lâcher</span>
        <span className="hidden pointer-coarse:inline">Fais glisser la souris pour viser<br />tape-la pour cliquer</span>
      </div>
    </div>,
    document.body,
  );
}
