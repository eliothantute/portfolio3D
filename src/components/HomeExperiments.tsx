import React, { useEffect, useRef, useState } from 'react';
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
} from 'framer-motion';
import { Link } from 'react-router';
import { ArrowUpRight } from 'lucide-react';
import { Language } from '../types';
import { DEMOS, DEMO_PITCH, LoopVideo } from './LabDemos';
import { useRiseAndFade } from './usePinnedExit';
import { Reveal } from './ScrollReveal';
import { setAmbience, sfx } from './sfx';

const TEXT = {
  fr: { label: 'Expériences', demo: 'Voir la démo' },
  en: { label: 'Experiments', demo: 'Open the demo' },
} as const;

/** Ordre de la séquence : Whispers, puis Aquarium, puis Karma. */
const ORDER = ['whispers', 'aquarium', 'karma'] as const;
const SCENES = ORDER.map((id) => DEMOS.find((d) => d.id === id)!);
const N = SCENES.length;

/** Défilement consacré à chaque expérience, en hauteur d'écran (240 = 2,4 écrans : le texte a le temps d'être lu). */
const SCENE_VH = 240;

/*
 * Déroulé d'une scène, en part de sa propre durée (0 → 1) :
 *   0    → 0,30  APPARITION + APPROCHE : la carte arrive de loin et grandit jusqu'au plein écran,
 *                  sa fenêtre s'ouvre (format large → plein écran) ;
 *   0,26 → 0,56  TEXTE : un filet se trace, le titre se dévoile lettre par lettre, puis le descriptif s'écrit ;
 *   0,56 → 0,76  LECTURE : le texte reste immobile et pleinement lisible ;
 *   0,76 → 0,98  SORTIE DU TEXTE : il monte et s'efface, comme ELIOT LAB dans le hero ;
 *   0,30 → 1     TRAVERSÉE : l'image continue de zoomer et la vignette s'écarte, on « passe la porte ».
 */
const APPROACH_END = 0.3;
const TITLE_IN: [number, number] = [0.26, 0.36];
const PITCH_IN: [number, number] = [0.33, 0.56];
const META_IN: [number, number] = [0.34, 0.38];
const TEXT_OUT: [number, number] = [0.76, 0.98];
/** Zoom de la traversée (modéré : l'image HD reste nette même agrandie). */
const ZOOM = 1.3;

/** Transition entre deux scènes : fondu au papier, durée de chaque moitié (en progression totale). */
const HALF = 0.05;

/** Point de la progression totale (0 → 1) correspondant à l'instant `q` de la scène `k`. */
const at = (k: number, q: number) => (k + q) / N;
/** Courbe douce au départ et à l'arrivée : la carte reste un moment au loin, puis se rapproche et se pose. */
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

/** Fondu au papier entre deux scènes : le papier monte jusqu'à couvrir l'écran à `center`, puis se retire. */
const PaperFade: React.FC<{ progress: MotionValue<number>; center: number }> = ({ progress, center }) => {
  const opacity = useTransform(progress, [center - HALF, center, center + HALF], [0, 1, 0]);
  return (
    <motion.div aria-hidden="true" style={{ opacity }} className="pointer-events-none absolute inset-0 bg-paper">
      <div className="paper-grain absolute inset-0" />
    </motion.div>
  );
};

/** Taille de la fenêtre du navigateur (pour calculer la fenêtre « au loin » au bon format). */
function useViewport() {
  const [vp, setVp] = useState({ w: 1280, h: 800 });
  useEffect(() => {
    const update = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  return vp;
}

/** Une expérience : apparition au loin, approche jusqu'au plein écran, texte, puis traversée. */
const Scene: React.FC<{
  demo: (typeof SCENES)[number];
  k: number;
  progress: MotionValue<number>;
  reduced: boolean;
  vp: { w: number; h: number };
  pitch: string;
  cta: string;
  /** Scène déjà en plein écran au départ (relais du carnet de labo) : pas d'approche depuis le lointain. */
  full?: boolean;
}> = ({ demo, k, progress, reduced, vp, pitch, cta, full = false }) => {
  // Fenêtre « au loin » : format 2,39:1 (16:9 sur mobile), réduite à 38 % (72 % sur mobile)
  const mobile = vp.w < 640;
  const aspect = mobile ? 16 / 9 : 2.39;
  const farScale = mobile ? 0.72 : 0.38;
  // Marge haute et basse (en %) qui donne ce format à une fenêtre aussi large que l'écran
  const insetY = Math.max(0, (1 - vp.w / aspect / vp.h) / 2) * 100;

  // 0 → 1 pendant l'apparition et l'approche
  const t = useTransform(progress, (p) => (full ? 1 : easeInOut(Math.min(1, Math.max(0, (p - at(k, 0)) / (at(k, APPROACH_END) - at(k, 0)))))));
  // Chaque carte apparaît en fondu une fois sa transition passée (rideau vertical pour la première,
  // bandes horizontales pour les suivantes) : on ne la voit jamais avant ni pendant la transition
  const appear = useTransform(progress, (p) => (full ? 1 : Math.min(1, Math.max(0, (p - at(k, 0.01)) / (at(k, 0.06) - at(k, 0.01))))));
  const scale = useTransform(t, (v) => (reduced ? 1 : farScale + (1 - farScale) * v));
  const rotateX = useTransform(t, (v) => (reduced ? 0 : 6 * (1 - v)));
  const edge = useTransform(t, (v) => (reduced ? 0 : insetY * (1 - v)));
  const clipPath = useTransform(edge, (e) => `inset(${e}% 0% ${e}% 0%)`);
  const edgePct = useTransform(edge, (e) => `${e}%`);
  const frameOpacity = useTransform(t, [0.75, 1], [1, 0]);
  // Repères de coins : ils s'écartent de la carte en diagonale et s'effacent pendant qu'elle approche
  const marksOpacity = useTransform(t, [0, 0.55], [1, 0]);
  const spread = useTransform(t, [0, 0.55], [0, reduced ? 0 : 90]);
  const out = useTransform(spread, (v) => -v);

  // Traversée : zoom de l'image et vignette qui s'écarte vers les bords
  const zoom = useTransform(progress, [at(k, APPROACH_END), at(k, 1)], [1, reduced ? 1 : ZOOM]);
  const vignette = useTransform(progress, [at(k, APPROACH_END), at(k, 1)], [55, 115]);
  const vignetteBg = useTransform(
    vignette,
    (v) => `radial-gradient(ellipse at center, transparent ${v}%, rgba(0,0,0,0.7) ${v + 45}%)`
  );

  // Texte : se dévoile, puis monte et s'efface comme ELIOT LAB (mécanique commune useRiseAndFade)
  const exit = useRiseAndFade(progress, at(k, TEXT_OUT[0]), at(k, TEXT_OUT[1]), { liftVh: 60, fadeStart: 0.5, fadeEnd: 0.95, reduced });
  // « inherit » : le texte suit la visibilité de la scène (un « visible » passerait outre une scène cachée)
  const textIn = useTransform(progress, (p) => (p < at(k, TITLE_IN[0]) ? 'hidden' : 'inherit'));
  const metaOpacity = useTransform(progress, [at(k, META_IN[0]), at(k, META_IN[1])], [0, 1]);
  const rule = useTransform(progress, [at(k, TITLE_IN[0] - 0.03), at(k, TITLE_IN[1])], [0, 1]);
  // Dégradé de lisibilité sous le texte : présent tant que le texte est là
  const shade = useTransform(
    progress,
    [at(k, TITLE_IN[0]), at(k, TITLE_IN[1]), at(k, TEXT_OUT[0]), at(k, TEXT_OUT[1])],
    [0, 1, 1, 0]
  );

  // La scène n'est affichée (et sa vidéo ne tourne) que pendant son tiers ; les bandes cachent le changement
  const isOn = (p: number) => (k === 0 || p >= at(k, 0)) && (k === N - 1 || p < at(k + 1, 0));
  const visibility = useTransform(progress, (p) => (isOn(p) ? 'visible' : 'hidden'));
  const [active, setActive] = useState(k === 0);
  useMotionValueEvent(progress, 'change', (p) => setActive(isOn(p)));

  return (
    <motion.div style={{ visibility }} className="absolute inset-0" data-lab-first={full ? '' : undefined}>
      {/* La carte : un calque plein écran, réduit et découpé en fenêtre large au loin, qui grandit et s'ouvre */}
      <motion.div
        style={{ scale, rotateX, opacity: appear, transformPerspective: 1400 }}
        className="absolute inset-0 will-change-transform"
      >
        <motion.div style={{ clipPath }} className="absolute inset-0 overflow-hidden bg-black">
          <motion.div style={{ scale: zoom }} className="absolute inset-0 will-change-transform">
            <LoopVideo src={`/video/lab/${demo.id}.mp4`} poster={`/video/lab/${demo.id}-poster.jpg`} active={active} />
          </motion.div>
          <motion.span aria-hidden="true" style={{ background: vignetteBg }} className="pointer-events-none absolute inset-0" />
        </motion.div>

        {/* Habillage du cadre au loin : filet, ombre de profondeur, repères de coins. S'efface en plein écran. */}
        <motion.div
          aria-hidden="true"
          style={{ top: edgePct, bottom: edgePct, opacity: frameOpacity }}
          className="pointer-events-none absolute inset-x-0 shadow-[0_50px_120px_-40px_rgba(0,0,0,0.45)] ring-1 ring-ink/15"
        >
          {(
            [
              ['-left-5 -top-5 border-l-2 border-t-2', out, out],
              ['-right-5 -top-5 border-r-2 border-t-2', spread, out],
              ['-bottom-5 -left-5 border-b-2 border-l-2', out, spread],
              ['-bottom-5 -right-5 border-b-2 border-r-2', spread, spread],
            ] as const
          ).map(([pos, x, y]) => (
            <motion.span key={pos} style={{ x, y, opacity: marksOpacity }} className={`absolute h-8 w-8 border-ink/40 ${pos}`} />
          ))}
        </motion.div>
      </motion.div>

      {/* Dégradé sombre en bas : le texte reste lisible sur n'importe quelle image */}
      <motion.div
        aria-hidden="true"
        style={{ opacity: shade }}
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(0,0,0,0.88)_0%,rgba(0,0,0,0.45)_38%,transparent_70%),linear-gradient(to_right,rgba(0,0,0,0.45)_0%,transparent_60%)]"
      />

      {/* Texte descriptif : même comportement que le hero (monte et s'efface), après s'être dévoilé */}
      <motion.div style={exit} className="absolute inset-x-0 bottom-0">
        <motion.div style={{ visibility: textIn }}>
          <Link
            to={demo.href}
            aria-label={`${demo.title} — ${cta}`}
            className="group mx-auto flex w-full max-w-[1440px] flex-col gap-4 px-4 pb-10 text-white outline-none focus-visible:ring-2 focus-visible:ring-white sm:px-6 sm:pb-14 lg:px-10"
          >
            {/* Filet éditorial : il se trace de gauche à droite au moment où le titre apparaît */}
            <motion.span aria-hidden="true" style={{ scaleX: rule }} className="block h-px w-24 origin-left bg-white/70 sm:w-40" />
            <h2 className="flex items-center gap-4 font-title text-5xl font-bold uppercase leading-none tracking-title sm:text-7xl lg:text-8xl">
              <Reveal text={demo.title} progress={progress} range={[at(k, TITLE_IN[0]), at(k, TITLE_IN[1])]} />
              <motion.span style={{ opacity: metaOpacity }} className="inline-flex">
                <ArrowUpRight
                  className="h-8 w-8 shrink-0 transition-transform duration-500 group-hover:-translate-y-1 group-hover:translate-x-1 sm:h-12 sm:w-12"
                  aria-hidden="true"
                />
              </motion.span>
            </h2>
            <Reveal
              text={pitch}
              write
              progress={progress}
              range={[at(k, PITCH_IN[0]), at(k, PITCH_IN[1])]}
              className="font-accent italic max-w-3xl text-2xl font-light leading-[1.25] text-white sm:text-[30px] lg:text-[36px]"
            />
          </Link>
        </motion.div>
      </motion.div>
    </motion.div>
  );
};

/**
 * Accueil, après le hero : les expériences du Labo en séquence plein écran pilotée par le défilement.
 * La section est haute de N × 1,8 écran (+ 1 écran) ; une scène y reste collée (position: sticky).
 * Pour chaque expérience : apparition au loin, approche jusqu'au plein écran, texte qui se dévoile puis
 * monte et s'efface, traversée (zoom). Entre deux expériences, des bandes (couleur d'encre du site) cachent le changement.
 * Tout découle d'une seule valeur : la progression du défilement dans la section (0 → 1). En remontant,
 * tout se rembobine.
 */
export const HomeExperiments: React.FC<{
  lang: Language;
  /** La première scène démarre en plein écran (elle prend le relais du carnet de labo, voir LabNotebook). */
  continuous?: boolean;
}> = ({ lang, continuous = false }) => {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion() ?? false;
  const vp = useViewport();
  const t = TEXT[lang === 'fr' ? 'fr' : 'en'];
  const pitches = DEMO_PITCH[lang === 'fr' ? 'fr' : 'en'];
  const { scrollYProgress: rawProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  // Passage par une fonction : Framer Motion ne peut plus confier les opacités à une animation native du
  // navigateur (ScrollTimeline), qui calculait des plages fausses (texte resté à ~87 % d'opacité)
  const scrollYProgress = useTransform(rawProgress, (v) => v);

  // Son : souffle au départ de chaque série de bandes ; eau pendant Aquarium, espace pendant Karma
  const last = useRef(0);
  useMotionValueEvent(scrollYProgress, 'change', (p) => {
    for (let k = 1; k < N; k++) {
      const start = at(k, 0) - HALF;
      if ((last.current < start) !== (p < start)) sfx.whoosh();
    }
    last.current = p;
    const inside = p > 0 && p < 0.999; // section épinglée à l'écran
    const scene = Math.min(N - 1, Math.floor(p * N));
    setAmbience('water', inside && SCENES[scene].id === 'aquarium' ? 1 : 0);
    setAmbience('space', inside && SCENES[scene].id === 'karma' ? 1 : 0);
    // Ton de la scène pour la barre de navigation (texte blanc sur Karma, sombre ; texte encre ailleurs)
    if (ref.current) ref.current.dataset.navTone = SCENES[scene].id === 'karma' ? 'dark' : 'light';
  });
  // En quittant l'accueil : on coupe les ambiances
  useEffect(
    () => () => {
      setAmbience('water', 0);
      setAmbience('space', 0);
    },
    []
  );

  return (
    <section
      ref={ref}
      aria-label={t.label}
      data-nav-clear // la barre de navigation reste transparente au-dessus des scènes (voir Navbar)
      data-nav-tone="light"
      style={{ '--seq-h': N * SCENE_VH + 100 } as React.CSSProperties}
      className="relative h-[calc(var(--seq-h)*1vh)] supports-[height:100svh]:h-[calc(var(--seq-h)*1svh)]"
    >
      {/* Scène transparente : on voit le papier de la page derrière (et l'arbre du hero tant qu'il est à l'écran),
          la séquence prolonge la page au lieu de la couper */}
      <div className="sticky top-0 h-[100vh] overflow-hidden supports-[height:100svh]:h-[100svh]">
        {SCENES.map((demo, k) => (
          <Scene
            key={demo.id}
            demo={demo}
            k={k}
            progress={scrollYProgress}
            reduced={reduced}
            vp={vp}
            pitch={pitches[demo.id]}
            cta={t.demo}
            full={continuous && k === 0}
          />
        ))}

        {/* Les transitions : la scène qui finit se fond dans le papier, la suivante en ressort (au loin, puis approche) */}
        {SCENES.slice(1).map((demo, j) => (
          <PaperFade key={demo.id} progress={scrollYProgress} center={at(j + 1, 0)} />
        ))}
      </div>
    </section>
  );
};
