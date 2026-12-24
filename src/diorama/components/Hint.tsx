import { useEffect, useRef, useState } from "react";
import { scroll } from "@/src/diorama/lib/scroll";
import { HALO_DAY, HALO_NIGHT } from "@/src/diorama/lib/ui";

// Indice discret en bas de l'écran, en deux temps (une seule fois par visite) :
// 1. au lever du rideau : « scroll pour explorer » — s'efface dès qu'on défile ;
// 2. à l'arrivée sur la vue d'ensemble : « clique les objets » — 7 s, ou jusqu'au premier clic.
// 3. à l'arrivée sur l'écran du MacBook : l'invitation à entrer, affichée tant qu'on y est (souris ou doigt).
type Phase = "wait" | "scroll" | "between" | "objects" | "done" | "projects" | "end";
const OVERVIEW = 0.35; // progression du scroll où toute la table est visible (objets cliquables)
const PROJECTS_AT = 0.88; // le bouton « Entrer » est à l'écran

export default function Hint({ ready, night, hidden }: { ready: boolean; night: boolean; hidden: boolean }) {
  const [phase, setPhase] = useState<Phase>("wait");
  const ref = useRef<Phase>("wait");
  const [touch, setTouch] = useState(false);
  const go = (p: Phase) => { ref.current = p; setPhase(p); };

  useEffect(() => setTouch(matchMedia("(pointer: coarse)").matches), []);

  useEffect(() => {
    if (!ready) return;
    const start = window.setTimeout(() => { if (ref.current === "wait") go("scroll"); }, 900); // après le fondu d'entrée
    let raf = 0, stop = 0;
    const tick = () => {
      const p = scroll.progress, ph = ref.current;
      if (ph === "scroll" && p > 0.02) go("between");
      if ((ph === "scroll" || ph === "between") && p >= OVERVIEW) {
        go("objects");
        stop = window.setTimeout(() => go("done"), 7000);
      }
      // invitation à entrer : visible dès qu'on arrive sur l'écran, masquée si l'on remonte
      if ((ref.current === "done" || ref.current === "objects") && p >= PROJECTS_AT) go("projects");
      else if (ref.current === "projects" && p < PROJECTS_AT - 0.03) go("done");
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    // un clic pendant l'indice « objets » : l'utilisateur a compris
    const click = () => {
      if (ref.current === "objects") window.setTimeout(() => go("done"), 400);
    };
    window.addEventListener("pointerdown", click);
    return () => { clearTimeout(start); clearTimeout(stop); cancelAnimationFrame(raf); window.removeEventListener("pointerdown", click); };
  }, [ready]);

  const text =
    phase === "projects" || phase === "end"
      ? touch ? "Touche « Entrer » sur l’écran" : "Prends la souris — clique « Entrer » sur l’écran"
      : phase === "objects" || phase === "done" // garde le texte pendant le fondu de sortie
      ? touch ? "Touche les objets — lampe, ventilateur, chips…" : "Clique les objets — lampe, ventilateur, chips, écran…"
      : touch ? "Fais défiler pour explorer" : "Scroll pour explorer";
  const visible = !hidden && (phase === "scroll" || phase === "objects" || phase === "projects");
  return (
    <div
      aria-live="polite"
      className={`pointer-events-none fixed bottom-7 left-1/2 z-20 flex w-max max-w-[calc(100vw-32px)] -translate-x-1/2 flex-col items-center gap-3 text-center font-mono text-[11px] font-medium uppercase tracking-[0.22em] transition-[opacity,color] duration-700 motion-reduce:transition-none ${night ? `text-zinc-200 ${HALO_NIGHT} pointer-coarse:bg-[#0b0d14]/55` : `text-zinc-800 ${HALO_DAY} pointer-coarse:bg-[#eae6df]/70`} pointer-coarse:bottom-[max(1.75rem,env(safe-area-inset-bottom))] pointer-coarse:rounded-2xl pointer-coarse:px-4 pointer-coarse:py-2.5 pointer-coarse:backdrop-blur-md ${visible ? "opacity-100" : "opacity-0"}`}
    >
      <span>{text}</span>
      {/* petit trait qui « coule » vers le bas : invite au défilement */}
      {phase === "scroll" && (
        <span className={`relative h-7 w-px overflow-hidden ${night ? "bg-zinc-200/25" : "bg-zinc-900/15"}`}>
          <span className={`absolute inset-x-0 top-0 h-3 animate-[hint-drop_1.8s_ease-in-out_infinite] motion-reduce:animate-none ${night ? "bg-zinc-200" : "bg-zinc-800"}`} />
        </span>
      )}
    </div>
  );
}
