import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Volume2, VolumeX } from 'lucide-react';
import { Link } from 'react-router';
import { Language } from '../../types';
import { KARMA_COLORS } from './karmaConfig';
import type { KarmaState } from './KarmaEngine';
import type { UniverseView } from './useUniverse';

const TEXT = {
  fr: {
    back: 'Retour au Labo',
    eyebrow: 'Labo · Œuvre générative',
    subtitle: 'Infinite Universe',
    hintMouse: 'Survol lent : tirer les fils · Survol vif : les repousser · Clic : laisser une trace',
    hintTouch: 'Glissez pour tourner · Pincez pour zoomer · Touchez pour laisser une trace',
    starMouse: 'Cliquez sur une étoile pour voir sa trace',
    starTouch: 'Touchez une étoile pour voir sa trace',
    hurry: 'Voyage vers le centre · Touchez pour accélérer',
    soundOn: 'Son',
    soundOff: 'Son coupé',
    soundBlocked: 'Touchez pour le son',
    mute: 'Couper le son',
    unmute: 'Activer le son',
    states: { equilibrium: 'Équilibre', disturbance: 'Perturbation', propagation: 'Propagation', return: 'Retour' },
    loading: 'L’univers se souvient…',
    shared: 'Univers partagé',
    local: 'Univers local',
    sharedBody: 'Chaque geste laisse ici une trace permanente et anonyme. Le mycélium grandit de tous ceux qui sont passés avant vous.',
    localBody: 'Cet univers vit dans votre navigateur : il se souvient de chacun de vos gestes, même après votre départ.',
    traces: (n: number) => `${n.toLocaleString('fr-FR')} trace${n > 1 ? 's' : ''}`,
    visitors: (n: number) => `${n.toLocaleString('fr-FR')} visiteur${n > 1 ? 's' : ''}`,
    mine: (n: number, since: string) =>
      `Les vôtres brillent plus fort · ${n} depuis le ${new Date(since).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`,
    first: 'Touchez l’univers pour y laisser votre première trace.',
    live: 'En direct',
    arrival: 'Quelqu’un vient de laisser une trace',
  },
  en: {
    back: 'Back to Lab',
    eyebrow: 'Lab · Generative artwork',
    subtitle: 'Infinite Universe',
    hintMouse: 'Slow hover: pull the threads · Quick hover: push them · Click: leave a trace',
    hintTouch: 'Drag to orbit · Pinch to zoom · Tap to leave a trace',
    starMouse: 'Click a star to see its trace',
    starTouch: 'Tap a star to see its trace',
    hurry: 'Journey to the centre · Tap to speed up',
    soundOn: 'Sound',
    soundOff: 'Muted',
    soundBlocked: 'Tap for sound',
    mute: 'Mute',
    unmute: 'Turn sound on',
    states: { equilibrium: 'Equilibrium', disturbance: 'Disturbance', propagation: 'Propagation', return: 'Return' },
    loading: 'The universe remembers…',
    shared: 'Shared universe',
    local: 'Local universe',
    sharedBody: 'Every gesture leaves a permanent, anonymous trace here. The mycelium grows from everyone who came before you.',
    localBody: 'This universe lives in your browser: it remembers each of your gestures, even after you leave.',
    traces: (n: number) => `${n.toLocaleString('en-GB')} trace${n > 1 ? 's' : ''}`,
    visitors: (n: number) => `${n.toLocaleString('en-GB')} visitor${n > 1 ? 's' : ''}`,
    mine: (n: number, since: string) =>
      `Yours glow brightest · ${n} since ${new Date(since).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`,
    first: 'Touch the universe to leave your first trace.',
    live: 'Live',
    arrival: 'Someone just left a trace',
  },
} as const;

/** Texte de présentation : la même Garamond que la citation d'ouverture */
const SERIF = { fontFamily: "'Cormorant Garamond', Georgia, serif" } as const;
const MONO = 'font-mono uppercase tracking-[0.3em]';

export const KarmaOverlay: React.FC<{
  lang: Language;
  state: KarmaState;
  universe: UniverseView;
  touched: boolean;
  coarse: boolean;
  /** Faux pendant le voyage d'arrivée : l'interface n'apparaît qu'une fois posé devant le mycélium */
  landed: boolean;
  /** La citation d'ouverture est à l'écran : rien d'autre ne s'affiche */
  quote?: boolean;
  /** Nombre d'étoiles (traces écrites) dans l'univers */
  stars?: number;
  /** État de la musique (null : pas de musique) */
  sound: { playing: boolean; muted: boolean; blocked: boolean } | null;
  onToggleSound: () => void;
}> = ({ lang, state, universe, touched, coarse, landed, quote = false, stars = 0, sound, onToggleSound }) => {
  const t = TEXT[lang === 'fr' ? 'fr' : 'en'];

  // Message éphémère quand la trace d'un autre visiteur arrive
  const [arrival, setArrival] = useState(false);
  useEffect(() => {
    if (!universe.arrivals) return;
    setArrival(true);
    const id = setTimeout(() => setArrival(false), 4000);
    return () => clearTimeout(id);
  }, [universe.arrivals]);

  const shared = universe.mode === 'shared';

  return (
    <>
      {/* Pendant le voyage : une seule ligne, au centre en bas */}
      <p
        className={`pointer-events-none absolute inset-x-0 bottom-10 z-20 text-center ${MONO} text-[9px] text-[#DCE6FF]/45 transition-opacity duration-1000 sm:text-[10px] ${
          landed || quote ? 'opacity-0' : 'opacity-100'
        }`}
      >
        {t.hurry}
      </p>

      <div className={`transition-opacity duration-[1800ms] ${landed ? 'opacity-100' : 'pointer-events-none opacity-0'}`}>
      {/* Voiles sombres en haut et en bas : les textes restent lisibles sur le champ d'étoiles */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-10 h-56 bg-gradient-to-b from-[#03040A]/85 via-[#03040A]/40 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-52 bg-gradient-to-t from-[#03040A]/90 via-[#03040A]/45 to-transparent"
      />
      <Link
        to="/labo"
        className="fixed left-5 top-5 z-30 inline-flex min-h-10 items-center gap-2 rounded-full border border-[#DCE6FF]/15 bg-[#DCE6FF]/[0.06] px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-[#DCE6FF]/80 backdrop-blur transition-colors hover:bg-[#DCE6FF]/15 hover:text-[#DCE6FF] sm:left-8 sm:top-8"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        {t.back}
      </Link>

      {/* Mémoire de l'univers : présentée explicitement (partagé ou local, ce que ce navigateur a laissé) */}
      <section
        aria-live="polite"
        className="pointer-events-none absolute left-5 right-5 top-20 z-20 sm:left-auto sm:right-8 sm:top-8 sm:w-[300px]"
      >
        <AnimatePresence mode="wait">
          {universe.mode === 'loading' ? (
            <motion.p
              key="loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className={`${MONO} text-[9px] text-[#DCE6FF]/45 sm:text-[10px]`}
            >
              {t.loading}
            </motion.p>
          ) : (
            <motion.div key="memory" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9 }}>
              <p className={`${MONO} flex items-center gap-2 text-[9px] text-[#FFFFFF]/80 sm:text-[10px]`}>
                {shared ? t.shared : t.local}
                {shared && universe.live && (
                  <span className="inline-flex items-center gap-1.5 text-[#DCE6FF]/45">
                    <span className="h-1 w-1 animate-pulse rounded-full bg-[#FFFFFF]" aria-hidden="true" />
                    {t.live}
                  </span>
                )}
              </p>
              <p className="mt-2 max-w-[34ch] text-[15px] italic leading-snug text-[#DCE6FF]/75 sm:text-base" style={SERIF}>
                {shared ? t.sharedBody : t.localBody}
              </p>
              <p className={`${MONO} mt-3 text-[9px] text-[#DCE6FF]/45 sm:text-[10px]`}>
                {t.traces(universe.traces)}
                {shared && universe.visitors > 0 && ` · ${t.visitors(universe.visitors)}`}
              </p>
              <p className="mt-1.5 text-[15px] italic leading-snug text-[#FFFFFF]/85 sm:text-base" style={SERIF}>
                {universe.mine > 0 ? t.mine(universe.mine, universe.since) : t.first}
              </p>
              <AnimatePresence>
                {arrival && (
                  <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.8 }}
                    className={`${MONO} mt-3 text-[9px] text-[#DCE6FF]/70 sm:text-[10px]`}
                  >
                    {t.arrival}
                  </motion.p>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Cartel : titre + état actuel de l'univers */}
      <div className="pointer-events-none absolute bottom-6 left-5 z-20 sm:bottom-8 sm:left-8">
        <p className={`${MONO} text-[9px] text-[#DCE6FF]/40 sm:text-[10px]`}>{t.eyebrow}</p>
        <h2 className="mt-2 font-space-mono text-2xl font-bold uppercase leading-none tracking-[-0.02em] text-[#DCE6FF]/90 sm:text-3xl">
          Karma
        </h2>
        <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.25em] text-[#FFFFFF]/70 sm:text-[11px]">{t.subtitle}</p>
        <div className={`${MONO} mt-4 flex h-4 items-center gap-2 text-[9px] text-[#DCE6FF]/55 sm:text-[10px]`}>
          <span
            className="h-1 w-1 rounded-full transition-colors duration-700"
            style={{ background: state === 'equilibrium' ? KARMA_COLORS.lunar : KARMA_COLORS.light }}
            aria-hidden="true"
          />
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={state}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.5 }}
            >
              {t.states[state]}
            </motion.span>
          </AnimatePresence>
          {/* Musique : couper / remettre le son */}
          {sound && (
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={sound.muted || !sound.playing ? t.unmute : t.mute}
              aria-pressed={!sound.muted && sound.playing}
              className="pointer-events-auto ml-4 inline-flex items-center gap-1.5 text-[#DCE6FF]/55 transition-colors hover:text-[#DCE6FF]"
            >
              {sound.muted ? <VolumeX className="h-3 w-3" aria-hidden="true" /> : <Volume2 className="h-3 w-3" aria-hidden="true" />}
              {sound.muted ? t.soundOff : sound.blocked ? t.soundBlocked : t.soundOn}
            </button>
          )}
        </div>
      </div>

      {/* Invitation permanente à visiter les étoiles (dès qu'il y en a) */}
      {stars > 0 && (
        <p
          className={`pointer-events-none absolute bottom-12 right-5 z-20 inline-flex items-center gap-2 max-sm:bottom-44 max-sm:left-5 max-sm:right-auto ${MONO} text-[9px] text-[#B8D0FF]/80 sm:bottom-14 sm:right-8 sm:text-[10px]`}
        >
          <span aria-hidden="true" className="text-[11px] text-[#DCE6FF]">✦</span>
          {coarse ? t.starTouch : t.starMouse}
        </p>
      )}

      {/* Indication d'usage : s'efface après le premier geste */}
      <p
        className={`pointer-events-none absolute bottom-6 right-5 z-20 max-w-[calc(100vw-2.5rem)] max-sm:bottom-36 max-sm:left-5 max-sm:right-auto sm:max-w-[62vw] sm:text-right ${MONO} text-[9px] text-[#DCE6FF]/45 transition-opacity duration-[1500ms] sm:bottom-8 sm:right-8 sm:text-[10px] ${
          touched ? 'opacity-0' : 'opacity-100'
        }`}
      >
        {coarse ? t.hintTouch : t.hintMouse}
      </p>

      </div>
    </>
  );
};
