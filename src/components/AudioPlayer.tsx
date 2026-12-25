import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Language } from '../types';
import { WavSpectrumIcon } from './WavSpectrumIcon';
import { LITE } from '../diorama/lib/device';

export interface PlaylistTrack {
  id: string;
  title: string;
}

/** Playlist YouTube jouée en boucle (ajouter d'autres IDs ici pour étendre la playlist). */
const YOUTUBE_PLAYLIST: PlaylistTrack[] = [
  { id: 'b816xJWuIVc', title: 'PTR. — ROOTS' },
  { id: 'DYNiV7YgV2o', title: '4TH FRONT — DESTINATION STARS' },
  { id: 'sNGYGSiDCj8', title: 'HELLO METEOR — THE ASTERITE' },
  { id: 'DYNiV7YgV2o', title: '4TH FRONT — DESTINATION STARS' },
  { id: 'sNGYGSiDCj8', title: 'HELLO METEOR — THE ASTERITE' },
];

const YT_STATE = {
  ENDED: 0,
  PLAYING: 1,
  PAUSED: 2,
  BUFFERING: 3,
  CUED: 5,
} as const;

interface YouTubePlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  loadVideoById: (videoId: string) => void;
  mute: () => void;
  unMute: () => void;
  setVolume: (volume: number) => void;
  destroy: () => void;
}

interface YouTubePlayerEvent {
  target: YouTubePlayerInstance;
  data: number;
}

interface YouTubeNamespace {
  Player: new (
    element: HTMLElement,
    options: {
      height?: string | number;
      width?: string | number;
      videoId: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: { target: YouTubePlayerInstance }) => void;
        onStateChange?: (event: YouTubePlayerEvent) => void;
        onError?: () => void;
      };
    }
  ) => YouTubePlayerInstance;
}

declare global {
  interface Window {
    YT?: YouTubeNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YouTubeNamespace> | null = null;

/** Charge l'API officielle YouTube IFrame Player une seule fois côté client. */
const loadYouTubeIframeAPI = (): Promise<YouTubeNamespace> => {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('YOUTUBE_SSR_UNAVAILABLE'));
  }
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) {
    return ytApiPromise;
  }

  ytApiPromise = new Promise<YouTubeNamespace>((resolve, reject) => {
    const previousCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previousCallback?.();
      if (window.YT?.Player) {
        resolve(window.YT);
      } else {
        reject(new Error('YOUTUBE_API_INIT_FAILED'));
      }
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    if (!existingScript) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        ytApiPromise = null;
        reject(new Error('YOUTUBE_SCRIPT_LOAD_FAILED'));
      };
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
};

interface AudioPlayerProps {
  isMuted: boolean;
  toggleAudio: () => void;
  lang: Language;
  analyserRef: React.MutableRefObject<AnalyserNode | null>;
  onHoverItem?: (text: string) => void;
  onLeaveItem?: () => void;
}

export const AudioPlayer: React.FC<AudioPlayerProps> = ({
  isMuted,
  toggleAudio,
  lang,
  analyserRef,
  onHoverItem,
  onLeaveItem,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const [slot, setSlot] = useState<HTMLElement | null>(null);

  const playerHostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YouTubePlayerInstance | null>(null);
  const playerReadyRef = useRef(false);
  const pendingPlayRef = useRef(true);
  const userPausedRef = useRef(false);
  const isPlayingRef = useRef(false);
  const isMutedRef = useRef(isMuted);
  const trackIndexRef = useRef(0);

  isMutedRef.current = isMuted;
  isPlayingRef.current = isPlaying;

  // Une page qui a sa propre musique (Karma) réclame le son : la playlist se met en pause, puis
  // reprend quand la page rend la main (si elle jouait avant et que le visiteur ne l'a pas coupée).
  const exclusiveRef = useRef(false);
  const resumeAfterExclusiveRef = useRef(false);
  /** Le visiteur a relancé lui-même la playlist pendant que Karma jouait : on le laisse faire */
  const manualDuringExclusiveRef = useRef(false);
  useEffect(() => {
    const onExclusive = (event: Event) => {
      const claim = Boolean((event as CustomEvent<boolean>).detail);
      const player = playerRef.current;
      if (claim) {
        if (exclusiveRef.current) return;
        exclusiveRef.current = true;
        resumeAfterExclusiveRef.current = isPlayingRef.current || pendingPlayRef.current;
        pendingPlayRef.current = false;
        if (player && playerReadyRef.current && isPlayingRef.current) player.pauseVideo();
      } else {
        if (!exclusiveRef.current) return;
        exclusiveRef.current = false;
        manualDuringExclusiveRef.current = false;
        if (resumeAfterExclusiveRef.current && !userPausedRef.current) {
          pendingPlayRef.current = true;
          if (player && playerReadyRef.current && !isMutedRef.current) player.playVideo();
        }
        resumeAfterExclusiveRef.current = false;
      }
    };
    window.addEventListener('eliotlab:exclusive-audio', onExclusive);
    return () => window.removeEventListener('eliotlab:exclusive-audio', onExclusive);
  }, []);

  useEffect(() => {
    setSlot(document.getElementById('nav-audio'));
  }, []);

  useEffect(() => {
    // L'iframe YouTube cross-origin ne permet pas l'accès Web Audio API ; les scènes 3D basculent en respiration autonome.
    analyserRef.current = null;
  }, [analyserRef]);

  // Mobile : le lecteur YouTube pèse ~4 Mo (player + vidéo) et concurrençait l'affichage de la page.
  // On le charge donc seulement une fois la page installée (6 s après le chargement) ou dès le premier geste.
  // Ordinateur : inchangé (chargé tout de suite).
  const [armed, setArmed] = useState(() => !LITE);
  useEffect(() => {
    if (armed) return;
    const arm = () => setArmed(true);
    const timer = window.setTimeout(arm, 6000);
    const events = ['pointerdown', 'touchend', 'keydown'] as const;
    events.forEach((name) => window.addEventListener(name, arm, { once: true, passive: true }));
    return () => {
      window.clearTimeout(timer);
      events.forEach((name) => window.removeEventListener(name, arm));
    };
  }, [armed]);

  useEffect(() => {
    let cancelled = false;
    const host = playerHostRef.current;
    if (!armed || !host || YOUTUBE_PLAYLIST.length === 0) return;

    const mountTarget = document.createElement('div');
    host.appendChild(mountTarget);

    loadYouTubeIframeAPI()
      .then((YT) => {
        if (cancelled) return;

        playerRef.current = new YT.Player(mountTarget, {
          width: 1,
          height: 1,
          videoId: YOUTUBE_PLAYLIST[0].id,
          playerVars: {
            autoplay: 1,
            controls: 0,
            disablekb: 1,
            fs: 0,
            iv_load_policy: 3,
            modestbranding: 1,
            playsinline: 1,
            rel: 0,
            origin: window.location.origin,
          },
          events: {
            onReady: ({ target }) => {
              if (cancelled) return;
              playerReadyRef.current = true;
              if (isMutedRef.current) {
                target.mute();
              } else {
                target.unMute();
                target.setVolume(100);
              }
              if (!userPausedRef.current && pendingPlayRef.current && !exclusiveRef.current) {
                target.playVideo();
              }
            },
            onStateChange: ({ target, data }) => {
              if (cancelled) return;

              if (data === YT_STATE.PLAYING && exclusiveRef.current && !userPausedRef.current && !manualDuringExclusiveRef.current) {
                // Démarrée pendant qu'une page réclame le son : on la remet en pause, elle reprendra ensuite
                resumeAfterExclusiveRef.current = true;
                target.pauseVideo();
                return;
              }
              if (data === YT_STATE.PLAYING) {
                pendingPlayRef.current = false;
                isPlayingRef.current = true;
                setIsPlaying(true);
              } else if (data === YT_STATE.PAUSED) {
                isPlayingRef.current = false;
                setIsPlaying(false);
              } else if (data === YT_STATE.ENDED) {
                // Boucle déterministe sur la playlist (1 ou plusieurs morceaux)
                if (YOUTUBE_PLAYLIST.length <= 1) {
                  target.seekTo(0, true);
                  target.playVideo();
                } else {
                  const nextIndex = (trackIndexRef.current + 1) % YOUTUBE_PLAYLIST.length;
                  trackIndexRef.current = nextIndex;
                  setCurrentTrackIndex(nextIndex);
                  target.loadVideoById(YOUTUBE_PLAYLIST[nextIndex].id);
                }
              }
            },
            onError: () => {
              if (cancelled) return;
              pendingPlayRef.current = false;
              setIsPlaying(false);
            },
          },
        });
      })
      .catch(() => {
        if (!cancelled) {
          pendingPlayRef.current = false;
          setIsPlaying(false);
        }
      });

    return () => {
      cancelled = true;
      playerReadyRef.current = false;
      pendingPlayRef.current = false;
      playerRef.current?.destroy();
      playerRef.current = null;
      host.innerHTML = '';
    };
  }, [armed]);

  useEffect(() => {
    const player = playerRef.current;
    if (!player || !playerReadyRef.current) return;
    if (isMuted) {
      player.mute();
    } else {
      player.unMute();
    }
  }, [isMuted]);

  // La lecture est tentée dès l'arrivée (autoplay). Si le navigateur la bloque (règle des navigateurs :
  // pas de son avant une interaction), elle démarre dès la première interaction sur la page.
  useEffect(() => {
    if (isPlaying || userPausedRef.current) return;

    const unlockPlayback = (event: Event) => {
      if (userPausedRef.current || isPlayingRef.current || exclusiveRef.current) return;
      const targetEl = event.target as HTMLElement | null;
      if (targetEl?.closest('[data-audio-toggle]')) return;

      pendingPlayRef.current = true;
      const player = playerRef.current;
      if (player && playerReadyRef.current && !isMutedRef.current) {
        player.unMute();
        player.setVolume(100);
        player.playVideo();
      }
    };

    // Seuls certains gestes autorisent le son aux yeux du navigateur (« activation utilisateur ») :
    // - souris : pointerdown / click ; clavier : keydown ;
    // - tactile : le geste n'est validé qu'au moment où le doigt se lève (pointerup / touchend),
    //   pas au toucher (pointerdown) : sans ces deux-là, la musique ne démarrait jamais sur mobile.
    // Le défilement (molette, swipe) n'en fait pas partie : aucun site ne peut lancer le son au scroll.
    const events = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const;
    events.forEach((name) => window.addEventListener(name, unlockPlayback, { capture: true, passive: true }));
    return () => {
      events.forEach((name) => window.removeEventListener(name, unlockPlayback, { capture: true }));
    };
  }, [isPlaying]);

  const togglePlay = () => {
    setArmed(true);
    if (isMuted) {
      toggleAudio();
    }

    const player = playerRef.current;
    if (!player || !playerReadyRef.current) {
      const nextPending = !pendingPlayRef.current;
      pendingPlayRef.current = nextPending;
      userPausedRef.current = !nextPending;
      window.dispatchEvent(new CustomEvent('eliotlab:sound-pref', { detail: { muted: userPausedRef.current } }));
      return;
    }

    if (isPlaying) {
      userPausedRef.current = true;
      pendingPlayRef.current = false;
      player.pauseVideo();
    } else {
      userPausedRef.current = false;
      pendingPlayRef.current = true;
      if (exclusiveRef.current) manualDuringExclusiveRef.current = true;
      player.unMute();
      player.setVolume(100);
      player.playVideo();
    }
    // Les effets sonores du site suivent ce choix : musique en pause = effets coupés (voir sfx.ts)
    window.dispatchEvent(new CustomEvent('eliotlab:sound-pref', { detail: { muted: userPausedRef.current } }));
  };

  const currentTrack = YOUTUBE_PLAYLIST[currentTrackIndex] ?? YOUTUBE_PLAYLIST[0];

  const control = (
    <div
      onMouseEnter={() => onHoverItem?.(isPlaying && currentTrack ? currentTrack.title : 'AUDIO')}
      onMouseLeave={onLeaveItem}
      className="inline-flex items-center"
    >
      <button
        type="button"
        data-audio-toggle
        onClick={togglePlay}
        aria-label={
          isPlaying
            ? lang === 'fr'
              ? 'Couper la musique'
              : 'Pause music'
            : lang === 'fr'
              ? 'Lancer la musique'
              : 'Play music'
        }
        aria-pressed={isPlaying}
        className="flex h-8 items-center justify-center px-1 transition-opacity hover:opacity-70"
      >
        <WavSpectrumIcon active={isPlaying} />
      </button>
    </div>
  );

  return (
    <>
      {/* Conteneur YouTube hors écran, persistant entre les pages pour ne jamais couper le son */}
      <div
        ref={playerHostRef}
        aria-hidden="true"
        className="pointer-events-none fixed -left-[9999px] top-0 h-px w-px overflow-hidden opacity-0"
      />
      {slot ? createPortal(control, slot) : null}
    </>
  );
};
