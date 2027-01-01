import { useEffect, useRef, useState } from "react";
import { scroll } from "@/src/diorama/lib/scroll";
import { HALO_DAY, HALO_NIGHT } from "@/src/diorama/lib/ui";

// Indice discret en bas de l'écran, en deux temps (une seule fois par visite) :
// 1. au lever du rideau : « scroll pour explorer » — s'efface dès qu'on défile ;
// 2. sur la vue d'ensemble : la consigne « touche chaque point », affichée tant qu'on y est.
// 3. à l'arrivée sur l'écran du MacBook : l'invitation à entrer, affichée tant qu'on y est (souris ou doigt).
type Phase = "wait" | "scroll" | "between" | "objects" | "done" | "projects" | "end";
const OVERVIEW = 0.35; // progression du scroll où toute la table est visible (objets cliquables)
const PROJECTS_AT = 0.88; // le bouton « Entrer » est à l'écran

export default function Hint({ ready, night, hidden, onExplore }: { ready: boolean; night: boolean; hidden: boolean; onExplore: () => void }) {
  const [phase, setPhase] = useState<Phase>("wait");
  const ref = useRef<Phase>("wait");
  const [touch, setTouch] = useState(false);
  const go = (p: Phase) => { ref.current = p; setPhase(p); };

  useEffect(() => setTouch(matchMedia("(pointer: coarse)").matches), []);

  useEffect(() => {
    if (!ready) return;
    const start = window.setTimeout(() => { if (ref.current === "wait") go("scroll"); }, 900); // après le fondu d'entrée
    let raf = 0;
    const tick = () => {
      const p = scroll.progress, ph = ref.current;
      if (ph === "scroll" && p > 0.02) go("between");
      // retour tout en haut : les deux chemins (« Voir les projets » / « Explorer le bureau ») réapparaissent
      else if (p < 0.01 && (ph === "between" || ph === "objects" || ph === "done")) go("scroll");
      if ((ph === "scroll" || ph === "between") && p >= OVERVIEW) {
        go("objects"); // la consigne reste tant qu'on est devant le bureau
      }
      // invitation à entrer : visible dès qu'on arrive sur l'écran, masquée si l'on remonte
      if ((ref.current === "done" || ref.current === "objects") && p >= PROJECTS_AT) go("projects");
      else if (ref.current === "projects" && p < PROJECTS_AT - 0.03) go("done");
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { clearTimeout(start); cancelAnimationFrame(raf); };
  }, [ready]);

  const text =
    phase === "projects" || phase === "end"
      ? touch ? "Touche « Accéder au site » sur l’écran" : "Clique sur « Accéder au site » sur l’écran"
      : phase === "objects" || phase === "done" // garde le texte pendant le fondu de sortie
      ? "Clique sur chaque objet"
      : touch ? "Fais défiler pour avancer" : "Scroll pour explorer";
  // tactile : le moins de texte possible — les deux boutons du départ, puis l'invitation à toucher « Entrer » à la fin (pas d'indice « objets »)
  const visible = !hidden && (phase === "scroll" || phase === "objects" || phase === "projects");
  // consigne de la vue d'ensemble : grande pastille pleine, en haut, impossible à manquer
  if (phase === "objects" && !hidden) {
    return (
      <div aria-live="polite" className="pointer-events-none fixed left-1/2 top-[14%] z-20 w-max max-w-[calc(100vw-32px)] -translate-x-1/2">
        <p className={`rounded-full px-7 py-4 text-center font-mono text-base font-bold uppercase tracking-[0.14em] shadow-xl sm:text-xl ${night ? "bg-zinc-100 text-zinc-900" : "bg-zinc-900 text-white"}`}>
          {text}
        </p>
      </div>
    );
  }
  return (
    <div
      aria-live="polite"
      className={`pointer-events-none fixed bottom-7 left-1/2 z-20 flex w-max max-w-[calc(100vw-32px)] -translate-x-1/2 flex-col items-center gap-3 text-center font-mono text-[11px] font-medium uppercase tracking-[0.22em] transition-[opacity,color] duration-700 motion-reduce:transition-none ${night ? `text-zinc-200 ${HALO_NIGHT} pointer-coarse:bg-[#0b0d14]/55` : `text-zinc-800 ${HALO_DAY} pointer-coarse:bg-[#eae6df]/70`} pointer-coarse:bottom-[max(1.75rem,env(safe-area-inset-bottom))] pointer-coarse:rounded-2xl pointer-coarse:px-4 pointer-coarse:py-2.5 pointer-coarse:backdrop-blur-md ${visible ? "opacity-100" : "opacity-0"}`}
    >
      {phase === "scroll" ? (
        // première vue : le choix Visiteur / Recruteur est sur l'écran de l'ordinateur ; ici, seulement l'invitation à explorer le bureau
        <span className="flex flex-col items-stretch gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={onExplore}
            className={`pointer-events-auto flex h-11 items-center justify-center gap-2 rounded-full border px-6 tracking-[0.18em] ${night ? "border-zinc-200/50 text-zinc-100" : "border-zinc-900/40 text-zinc-900"}`}
          >
            Explorer le bureau <span aria-hidden="true">↓</span>
          </button>
        </span>
      ) : (
        <span>{text}</span>
      )}
    </div>
  );
}
