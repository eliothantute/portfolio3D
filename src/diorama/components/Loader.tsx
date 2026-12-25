import { useEffect, useRef, useState } from "react";
import { LOAD_PROGRESS } from "@/src/diorama/lib/loading";

// Écran de chargement de l'intro : le petit ventilateur du bureau, dessiné au trait, qui accélère avec le vrai
// chargement (OFF → LENT → TURBO, voyant aux couleurs du ventilateur de la scène). À 100 % (SCENE_READY : modèles
// chargés + shaders compilés), il passe à fond et une rafale balaie l'écran vers la droite : la scène apparaît derrière.
// Tout en DOM / SVG (pas de WebGL) : il s'affiche tout de suite, pendant que la 3D se prépare.
const MODES = [
  { at: 0, label: "OFF", color: "#94a3b8" },
  { at: 0.18, label: "LENT", color: "#22c55e" },
  { at: 0.72, label: "TURBO", color: "#f97316" },
];
const GUST_DELAY = 280; // ms : le ventilateur s'emballe, puis la rafale part
const GONE_AFTER = 1500; // ms : retiré du DOM une fois la rafale passée

// pale en goutte, dessinée vers le haut depuis le moyeu (centre 0,0), puis tournée de 72° en 72°
const BLADE = "M0,-9 C13,-18 19,-44 6,-55 C-6,-57 -15,-38 -9,-20 C-7,-14 -4,-11 0,-9Z";

export default function Loader({ ready, onSkip }: { ready: boolean; onSkip?: () => void }) {
  const [p, setP] = useState(0);
  const [gust, setGust] = useState(false);
  const [gone, setGone] = useState(false);
  const blades = useRef<SVGGElement>(null);
  const disc = useRef<SVGCircleElement>(null);
  const speed = useRef(0); // tours / s visés
  const calm = typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  // progression : 1re moitié = modèles téléchargés dès le HTML (window.__glb, index.html) ; 2de = décodage / textures
  useEffect(() => {
    let files = 0, assets = 0;
    const glb = Object.values((window as { __glb?: Record<string, Promise<unknown>> }).__glb ?? {});
    const push = () => setP((v) => Math.max(v, (glb.length ? (files / glb.length) * 0.5 : 0.5) + assets * 0.5));
    glb.forEach((pr) => pr.then(() => { files++; push(); }));
    const on = (e: Event) => { assets = Math.max(assets, (e as CustomEvent<number>).detail); push(); };
    window.addEventListener(LOAD_PROGRESS, on);
    return () => window.removeEventListener(LOAD_PROGRESS, on);
  }, []);

  // sortie : le ventilateur s'emballe, la rafale part, puis le calque est retiré
  useEffect(() => {
    if (!ready) return;
    const a = window.setTimeout(() => setGust(true), calm ? 0 : GUST_DELAY);
    const b = window.setTimeout(() => setGone(true), GONE_AFTER);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [ready, calm]);

  const shown = ready ? 1 : 0.04 + p * 0.88; // le reste = compilation des shaders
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

  if (gone) return null;
  const mode = [...MODES].reverse().find((m) => shown >= m.at) ?? MODES[0];

  return (
    <div
      aria-hidden={ready}
      role="status"
      aria-label={`Chargement ${Math.round(shown * 100)} %`}
      className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
    >
      <style>{`
        @keyframes dio-wind { from { transform: translateX(-45vw) scaleX(.6); opacity: 0 } 15% { opacity: 1 } to { transform: translateX(120vw) scaleX(1.4); opacity: 0 } }
      `}</style>
      {/* le panneau beige est « soufflé » vers la droite ; en mouvement réduit : simple fondu */}
      <div
        className="pointer-events-auto absolute inset-0 flex flex-col items-center justify-center bg-[#eae6df] font-mono text-zinc-900"
        style={
          calm
            ? { opacity: gust ? 0 : 1, transition: "opacity 600ms ease" }
            : {
                transform: gust ? "translateX(112%) skewX(-7deg)" : "none",
                opacity: gust ? 0 : 1,
                transition: "transform 900ms cubic-bezier(.55,0,.75,.15), opacity 350ms ease 650ms",
              }
        }
      >
        {/* accès direct au site pendant le chargement : on n'attend jamais la 3D pour entrer */}
        {onSkip && (
          <button
            type="button"
            onClick={onSkip}
            className="absolute right-5 top-6 flex h-10 items-center gap-2 px-1 text-xs uppercase tracking-[0.2em] text-zinc-700 underline-offset-4 hover:text-zinc-950 hover:underline pointer-coarse:right-4 pointer-coarse:top-4 pointer-coarse:h-11"
          >
            Entrer sur le site <span aria-hidden="true">→</span>
          </button>
        )}
        <div className="flex items-center gap-2.5 text-sm font-extrabold tracking-[0.2em]">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          ELIOT LAB
        </div>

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
              <path key={i} d={BLADE} transform={`rotate(${i * 72})`} fill="#eae6df" stroke="#18181b" strokeWidth="1.6" strokeLinejoin="round" />
            ))}
          </g>
          {/* moyeu */}
          <circle cx="80" cy="78" r="10" fill="#18181b" />
          <circle cx="80" cy="78" r="3" fill="#eae6df" />
          {/* pied + socle + voyant */}
          <g fill="none" stroke="#18181b" strokeWidth="2" strokeLinecap="round">
            <path d="M74 142 L72 170 M86 142 L88 170" />
            <rect x="44" y="170" width="72" height="16" rx="8" fill="#eae6df" />
          </g>
          <circle cx="102" cy="178" r="3.2" fill={mode.color} style={{ transition: "fill 300ms" }} />
        </svg>

        <div className="mt-7 flex items-center gap-3 text-[10px] uppercase tracking-[0.3em] text-zinc-500 tabular-nums">
          <span className="inline-block w-[5.5em] text-right" style={{ color: mode.color === "#94a3b8" ? undefined : mode.color }}>{mode.label}</span>
          <span className="h-px w-10 bg-zinc-900/20" />
          <span className="inline-block min-w-[5.5em] whitespace-nowrap text-zinc-700">{String(Math.round(shown * 100)).padStart(3, "0")} %</span>
        </div>
      </div>

      {/* rafale : lignes de vent qui traversent l'écran au moment où le panneau s'envole */}
      {gust && !calm && (
        <div className="absolute inset-0">
          {[0.18, 0.31, 0.44, 0.52, 0.63, 0.77, 0.86].map((y, i) => (
            <span
              key={i}
              className="absolute left-0 h-px bg-zinc-900/30"
              style={{
                top: `${y * 100}%`,
                width: `${28 + ((i * 37) % 25)}vw`,
                animation: `dio-wind ${560 + ((i * 53) % 220)}ms cubic-bezier(.4,0,.6,1) ${(i * 47) % 160}ms both`,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
