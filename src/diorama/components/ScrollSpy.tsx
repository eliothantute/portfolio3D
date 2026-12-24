import { useEffect, useRef, useState } from "react";
import { scroll } from "@/src/diorama/lib/scroll";
import { HALO_DAY, HALO_NIGHT } from "@/src/diorama/lib/ui";

// Repère de progression de l'intro (bord droit) : un rail fin, les chapitres en mono (numéro + nom du chapitre en
// cours), et comme curseur le petit ventilateur de l'écran de chargement — ses pales tournent quand on fait défiler
// et s'arrêtent avec le scroll. Clic sur un chapitre = la caméra y va. Pourcentage en bas, comme au chargement.
//
// `at` : progression où le plan du chapitre est atteint (keyframes de cameraKeyframes.ts, desktop et portrait) ;
// les chapitres sont espacés régulièrement sur le rail (la progression y est projetée par morceaux).
const CHAPTERS = [
  { n: "01", label: "Écran", at: 0 },
  { n: "02", label: "Bureau", at: 0.55 },
  { n: "03", label: "Carnet", at: 0.66 },
  { n: "04", label: "Ventilo", at: 0.8 },
  { n: "05", label: "Entrer", at: 1 },
];
const LAST = CHAPTERS.length - 1;

// progression (0..1) → position sur le rail (0..LAST)
function railPos(p: number) {
  for (let i = 0; i < LAST; i++) {
    const a = CHAPTERS[i].at, b = CHAPTERS[i + 1].at;
    if (p <= b) return i + Math.max(0, (p - a) / (b - a));
  }
  return LAST;
}

export default function ScrollSpy({ visible, night, onJump }: { visible: boolean; night: boolean; onJump: (p: number) => void }) {
  const [active, setActive] = useState(0);
  const fill = useRef<HTMLDivElement>(null);
  const marker = useRef<HTMLDivElement>(null);
  const blades = useRef<SVGGElement>(null);
  const pct = useRef<HTMLSpanElement>(null);

  // suit le scroll hors React (60 i/s sans re-rendu) ; seul le changement de chapitre re-rend
  useEffect(() => {
    let raf = 0, last = performance.now(), p = scroll.progress, cur = -1;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      p += (scroll.progress - p) * (1 - Math.exp(-dt * 10));
      const y = railPos(p) / LAST; // 0..1 sur la hauteur du rail
      if (fill.current) fill.current.style.transform = `scaleY(${y})`;
      if (marker.current) marker.current.style.top = `${y * 100}%`;
      blades.current?.setAttribute("transform", `rotate(${(p * 1800).toFixed(1)} 8 8)`); // ≈ 5 tours sur tout le parcours
      if (pct.current) pct.current.textContent = String(Math.round(p * 100)).padStart(3, "0");
      const a = Math.min(LAST, Math.round(railPos(p))); // chapitre le plus proche
      if (a !== cur) { cur = a; setActive(a); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const bg = night ? "#0b0d14" : "#eae6df";
  const halo = night ? HALO_NIGHT : HALO_DAY; // libellés lisibles sur la scène, sans pastille
  return (
    <nav
      aria-label="Chapitres de l'intro"
      className={`group/spy fixed right-5 top-1/2 z-20 -translate-y-1/2 select-none font-mono uppercase transition-[opacity,color] duration-700 pointer-coarse:right-3 ${night ? "text-zinc-100" : "text-zinc-900"} ${visible ? "opacity-100" : "pointer-events-none opacity-0"}`}
    >
      <div className="relative h-[38vh] max-h-80 min-h-52 w-40 pointer-coarse:h-[32vh] pointer-coarse:w-32">
        {/* capsule givrée derrière le rail (même matière que les boutons de l'intro) : visible sur n'importe quel plan */}
        <div className={`absolute -bottom-4 -right-[3px] -top-4 w-7 rounded-full border backdrop-blur-md transition-colors duration-700 ${night ? "border-zinc-100/15 bg-[#0b0d14]/45" : "border-zinc-900/15 bg-[#eae6df]/60"}`} />
        {/* rail : fond + partie parcourue */}
        <div className="absolute bottom-0 right-[11px] top-0 w-px bg-current opacity-20" />
        <div ref={fill} className="absolute bottom-0 right-[11px] top-0 w-px origin-top bg-current" style={{ transform: "scaleY(0)" }} />

        {/* chapitres */}
        {CHAPTERS.map((c, i) => {
          const on = i === active, end = i === LAST;
          return (
            <button
              key={c.n}
              type="button"
              onClick={() => onJump(c.at)}
              aria-current={on ? "step" : undefined}
              aria-label={`${c.n} ${c.label}`}
              className="absolute right-0 flex -translate-y-1/2 cursor-pointer items-center gap-2.5 py-2 pl-3 text-[11px] tracking-[0.2em] pointer-coarse:py-3 pointer-coarse:text-[10px]"
              style={{ top: `${(i / LAST) * 100}%` }}
            >
              <span
                className={`overflow-hidden whitespace-nowrap transition-[max-width,opacity] duration-500 ${halo} ${on ? "max-w-28 font-semibold opacity-100" : "max-w-0 opacity-0 group-hover/spy:max-w-28 group-hover/spy:opacity-70"}`}
              >
                {c.label}
                {end && <span className={on ? "text-emerald-500" : ""}> ↗</span>}
              </span>
              <span className={`tabular-nums transition-opacity duration-500 ${halo} ${on ? "font-semibold opacity-100" : "opacity-50"}`}>{c.n}</span>
              {/* repère sur le rail */}
              <span className={`block h-px bg-current transition-[width,opacity] duration-500 ${on ? "w-[18px] opacity-100" : "w-[10px] opacity-50"} ${end && !on ? "w-[18px]" : ""}`} style={{ marginRight: on || end ? 2 : 6 }} />
            </button>
          );
        })}

        {/* curseur : le ventilateur du chargement, ses pales tournent avec le défilement */}
        <div ref={marker} className="pointer-events-none absolute right-[3px] -translate-y-1/2" style={{ top: "0%" }}>
          <svg width="17" height="17" viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="8" cy="8" r="7.2" fill={bg} stroke="currentColor" strokeWidth="1.1" />
            <g ref={blades}>
              {[0, 120, 240].map((r) => (
                <path key={r} d="M8 8 C9.6 6.6 10 3.6 8.6 2.2 C7.2 2 6.4 4.6 8 8Z" transform={`rotate(${r} 8 8)`} fill="currentColor" opacity=".85" />
              ))}
            </g>
            <circle cx="8" cy="8" r="1.6" fill="#34d399" />
          </svg>
        </div>
      </div>

      {/* pourcentage, comme sur l'écran de chargement */}
      <div className={`mt-7 flex items-center justify-end gap-0.5 text-[9px] tracking-[0.15em] opacity-70 tabular-nums ${halo}`}>
        <span ref={pct}>000</span>
        <span>%</span>
      </div>
    </nav>
  );
}
