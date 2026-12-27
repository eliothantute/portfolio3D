import { useEffect, useRef, useState } from "react";
import { scroll } from "@/src/diorama/lib/scroll";
import { HALO_DAY, HALO_NIGHT } from "@/src/diorama/lib/ui";

// Étapes de la visite (progression du défilement) : vue d'ensemble, carnet, fenêtre, ventilateur, écran du MacBook.
const STOPS = [0.4, 0.66, 0.73, 0.8, 0.97];

// Bouton « Suite ↓ » pour le tactile : sans lui, il faut deviner qu'on peut balayer l'écran vers le haut.
// Un toucher emmène la caméra à l'étape suivante ; il disparaît à la dernière (l'écran du MacBook).
export default function NextStep({ visible, night, onJump }: { visible: boolean; night: boolean; onJump: (p: number) => void }) {
  const [touch, setTouch] = useState(false);
  const [show, setShow] = useState(false);
  const shown = useRef(false);

  useEffect(() => setTouch(matchMedia("(pointer: coarse)").matches), []);
  useEffect(() => {
    if (!touch) return;
    let raf = 0;
    const tick = () => {
      const on = scroll.progress > 0.02 && scroll.progress < STOPS[STOPS.length - 1] - 0.04;
      if (on !== shown.current) { shown.current = on; setShow(on); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [touch]);

  if (!touch) return null;
  const next = () => onJump(STOPS.find((s) => s > scroll.progress + 0.02) ?? STOPS[STOPS.length - 1]);
  return (
    <button
      type="button"
      onClick={next}
      aria-label="Étape suivante"
      className={`fixed right-4 z-20 flex h-11 items-center gap-2 rounded-full px-5 font-mono text-[11px] font-medium uppercase tracking-[0.2em] backdrop-blur-md transition-opacity duration-500 bottom-[max(6.5rem,calc(env(safe-area-inset-bottom)+5.5rem))] ${night ? `bg-zinc-100 text-zinc-950 ${HALO_NIGHT}` : `bg-zinc-950 text-white ${HALO_DAY}`} ${visible && show ? "opacity-100" : "pointer-events-none opacity-0"}`}
    >
      Suite <span aria-hidden="true">↓</span>
    </button>
  );
}
