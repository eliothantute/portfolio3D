import React from 'react';
import { ArrowLeft, Volume2, VolumeX } from 'lucide-react';
import { Link } from 'react-router';
import { Language } from '../../types';
import type { KarmaState } from './KarmaEngine';
import type { UniverseView } from './useUniverse';

const TEXT = {
  fr: {
    back: 'Retour au Labo',
    hintMouse: 'Glisser : tourner · Molette : zoomer',
    starMouse: 'Cliquez sur une étoile pour voir sa trace',
    starTouch: 'Touchez une étoile pour voir sa trace',
    hurry: 'Voyage vers le centre · Touchez pour accélérer',
    karmas: (n: number) => `${n.toLocaleString('fr-FR')} visiteur${n > 1 ? 's ont' : ' a'} laissé ${n > 1 ? 'leur' : 'son'} karma`,
    mute: 'Couper le son',
    unmute: 'Activer le son',
  },
  en: {
    back: 'Back to Lab',
    hintMouse: 'Drag: orbit · Scroll: zoom',
    starMouse: 'Click a star to see its trace',
    starTouch: 'Tap a star to see its trace',
    hurry: 'Journey to the centre · Tap to speed up',
    karmas: (n: number) => `${n.toLocaleString('en-GB')} visitor${n > 1 ? 's have' : ' has'} left their karma`,
    mute: 'Mute',
    unmute: 'Turn sound on',
  },
} as const;

const MONO = 'font-ui uppercase tracking-[0.3em]';
const ROUND =
  'fixed z-30 inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#DCE6FF]/15 bg-[#03040A]/30 text-[#DCE6FF]/55 backdrop-blur transition-colors hover:border-[#DCE6FF]/40 hover:text-[#FFFFFF] focus-visible:text-[#FFFFFF] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#DCE6FF]/70';

/**
 * L'interface se fait oublier : on profite du décor entier. Seules restent les instructions
 * (pendant le voyage, puis comment naviguer et visiter les étoiles) et deux petits boutons sans texte :
 * le retour et, s'il y a de la musique, le son.
 */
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
}> = ({ lang, universe, touched, coarse, landed, quote = false, stars = 0, sound, onToggleSound }) => {
  const t = TEXT[lang === 'fr' ? 'fr' : 'en'];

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
        {/* Voile léger en bas : les instructions restent lisibles sur la structure lumineuse */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-40 bg-gradient-to-t from-[#03040A]/70 to-transparent"
        />

        <Link to="/labo" aria-label={t.back} title={t.back} className={`${ROUND} left-5 top-5 sm:left-8 sm:top-8`}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </Link>

        {/* Pastille : combien de visiteurs ont laissé leur karma (univers partagé) */}
        {universe.mode === 'shared' && universe.visitors > 0 && (
          <p
            aria-live="polite"
            className={`pointer-events-none fixed left-1/2 top-5 z-30 inline-flex h-10 -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-[#DCE6FF]/15 bg-[#03040A]/30 px-4 backdrop-blur max-sm:top-[4.25rem] sm:top-8 ${MONO} text-[9px] tracking-[0.18em] text-[#DCE6FF]/70 sm:text-[10px]`}
          >
            <span aria-hidden="true" className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#FFFFFF] shadow-[0_0_8px_rgba(220,230,255,0.9)]" />
            {t.karmas(universe.visitors)}
          </p>
        )}

        {/* Musique : couper / remettre le son */}
        {sound && (
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={sound.muted || !sound.playing ? t.unmute : t.mute}
            title={sound.muted || !sound.playing ? t.unmute : t.mute}
            aria-pressed={!sound.muted && sound.playing}
            className={`${ROUND} right-5 top-5 sm:right-8 sm:top-8 ${sound.blocked && !sound.muted ? 'animate-pulse' : ''}`}
          >
            {sound.muted || !sound.playing ? <VolumeX className="h-4 w-4" aria-hidden="true" /> : <Volume2 className="h-4 w-4" aria-hidden="true" />}
          </button>
        )}

        {/* Invitation à visiter les étoiles : après la première trace, pour ne pas brouiller la première étape */}
        {stars > 0 && touched && (
          <p
            className={`pointer-events-none absolute bottom-12 right-5 z-20 inline-flex items-center gap-2 max-sm:bottom-44 max-sm:left-5 max-sm:right-auto ${MONO} text-[9px] text-[#B8D0FF]/80 sm:bottom-14 sm:right-8 sm:text-[10px]`}
          >
            <span aria-hidden="true" className="text-[11px] text-[#DCE6FF]">✦</span>
            {coarse ? t.starTouch : t.starMouse}
          </p>
        )}

        {/* Comment naviguer (ordinateur) : discret, en bas à droite */}
        {!coarse && (
          <p className={`pointer-events-none absolute bottom-8 right-8 z-20 text-right ${MONO} text-[10px] text-[#DCE6FF]/40 max-lg:hidden`}>
            {t.hintMouse}
          </p>
        )}
      </div>
    </>
  );
};
