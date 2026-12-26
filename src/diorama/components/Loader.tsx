import { useEffect, useState } from "react";
import { LOAD_PROGRESS } from "@/src/diorama/lib/loading";
import FanMark from "./FanMark";

// Écran de chargement de l'intro : le petit ventilateur du bureau, dessiné au trait, qui accélère avec le vrai
// chargement (OFF → LENT → TURBO, voyant aux couleurs du ventilateur de la scène). À 100 % (SCENE_READY : modèles
// chargés + shaders compilés), il passe à fond et une rafale balaie l'écran vers la droite : la scène apparaît derrière.
// Tout en DOM / SVG (pas de WebGL) : il s'affiche tout de suite, pendant que la 3D se prépare.
const GUST_DELAY = 280; // ms : le ventilateur s'emballe, puis la rafale part
const GONE_AFTER = 1500; // ms : retiré du DOM une fois la rafale passée

export default function Loader({ ready, onSkip }: { ready: boolean; onSkip?: () => void }) {
  const [p, setP] = useState(0);
  const [gust, setGust] = useState(false);
  const [gone, setGone] = useState(false);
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

  if (gone) return null;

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
        className="pointer-events-auto absolute inset-0 flex flex-col items-center justify-center bg-[#e6dfd5] font-mono text-zinc-900"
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
            Voir les projets <span aria-hidden="true">→</span>
          </button>
        )}
        <div className="flex items-center gap-2.5 text-sm font-extrabold tracking-[0.2em]">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          ELIOT LAB
        </div>

        <FanMark shown={shown} ready={ready} />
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
