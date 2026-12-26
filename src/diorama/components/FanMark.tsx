import { useEffect, useRef } from "react";

// Le petit ventilateur du bureau, dessiné au trait, qui accélère avec le chargement (OFF → LENT → TURBO, voyant aux
// couleurs du ventilateur de la scène). Partagé par l'écran de chargement de l'intro (Loader) et celui de l'accueil
// (HeroLoader) : les deux montrent exactement le même. Tout en SVG : pas de WebGL, il s'affiche tout de suite.
// `shown` : avancement 0 → 1 ; `ready` : le chargement est fini, le ventilateur passe à fond.
const MODES = [
  { at: 0, label: "OFF", color: "#94a3b8" },
  { at: 0.18, label: "LENT", color: "#22c55e" },
  { at: 0.72, label: "TURBO", color: "#f97316" },
];

// pale en goutte, dessinée vers le haut depuis le moyeu (centre 0,0), puis tournée de 72° en 72°
const BLADE = "M0,-9 C13,-18 19,-44 6,-55 C-6,-57 -15,-38 -9,-20 C-7,-14 -4,-11 0,-9Z";

export default function FanMark({ shown, ready }: { shown: number; ready: boolean }) {
  const blades = useRef<SVGGElement>(null);
  const disc = useRef<SVGCircleElement>(null);
  const speed = useRef(0); // tours / s visés
  const calm = typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  speed.current = ready ? 7 : 0.15 + shown * 4.2;

  // rotation des pales hors React (60 i/s sans re-rendu), vitesse lissée comme un vrai moteur qui monte en régime
  useEffect(() => {
    if (calm) return;
    let raf = 0, last = performance.now(), angle = 0, w = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      w += (speed.current - w) * (1 - Math.exp(-dt * 2.2));
      angle = (angle + w * 360 * dt) % 360;
      blades.current?.setAttribute("transform", `translate(80 78) rotate(${angle.toFixed(2)})`);
      // flou de mouvement : à haut régime les pales s'estompent au profit d'un disque
      const blur = Math.min(1, Math.max(0, (w - 2) / 4));
      if (blades.current) blades.current.style.opacity = String(1 - blur * 0.65);
      if (disc.current) disc.current.style.opacity = String(blur * 0.22);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [calm]);

  const mode = [...MODES].reverse().find((m) => shown >= m.at) ?? MODES[0];

  return (
    <>
      <svg viewBox="0 0 160 196" width="150" height="184" className="mt-9 overflow-visible" aria-hidden="true">
        {/* grille de protection */}
        <g fill="none" stroke="#18181b" strokeLinecap="round">
          <circle cx="80" cy="78" r="64" strokeWidth="2" />
          <circle cx="80" cy="78" r="46" strokeWidth="1" opacity=".25" />
          <circle cx="80" cy="78" r="28" strokeWidth="1" opacity=".2" />
          {Array.from({ length: 16 }, (_, i) => {
            const a = (i / 16) * Math.PI * 2;
            return <line key={i} x1={80 + Math.cos(a) * 14} y1={78 + Math.sin(a) * 14} x2={80 + Math.cos(a) * 64} y2={78 + Math.sin(a) * 64} strokeWidth=".9" opacity=".22" />;
          })}
        </g>
        {/* disque de flou (haut régime) */}
        <circle ref={disc} cx="80" cy="78" r="55" fill="#18181b" opacity="0" />
        {/* pales */}
        <g ref={blades} transform="translate(80 78)">
          {Array.from({ length: 5 }, (_, i) => (
            <path key={i} d={BLADE} transform={`rotate(${i * 72})`} fill="#e6dfd5" stroke="#18181b" strokeWidth="1.6" strokeLinejoin="round" />
          ))}
        </g>
        {/* moyeu */}
        <circle cx="80" cy="78" r="10" fill="#18181b" />
        <circle cx="80" cy="78" r="3" fill="#e6dfd5" />
        {/* pied + socle + voyant */}
        <g fill="none" stroke="#18181b" strokeWidth="2" strokeLinecap="round">
          <path d="M74 142 L72 170 M86 142 L88 170" />
          <rect x="44" y="170" width="72" height="16" rx="8" fill="#e6dfd5" />
        </g>
        <circle cx="102" cy="178" r="3.2" fill={mode.color} style={{ transition: "fill 300ms" }} />
      </svg>

      <div className="mt-7 flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.3em] text-zinc-500 tabular-nums">
        <span className="inline-block w-[5.5em] text-right" style={{ color: mode.color === "#94a3b8" ? undefined : mode.color }}>{mode.label}</span>
        <span className="h-px w-10 bg-zinc-900/20" />
        <span className="inline-block min-w-[5.5em] whitespace-nowrap text-zinc-700">{String(Math.round(shown * 100)).padStart(3, "0")} %</span>
      </div>
    </>
  );
}
