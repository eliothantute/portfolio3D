/**
 * Musique de Karma et analyse du son.
 *
 * - Le morceau (« With You ») est joué depuis le début, en boucle.
 * - Pendant qu'elle joue, Karma demande au reste du site de se taire (événement EXCLUSIVE_AUDIO_EVENT :
 *   le lecteur du portfolio met sa musique en pause, puis la reprend quand on quitte Karma).
 * - Lecture automatique : les navigateurs l'interdisent tant que le visiteur n'a pas interagi avec la
 *   page. On essaie au chargement ; si c'est refusé, la musique démarre au premier clic / toucher / touche.
 * - Analyse : un AnalyserNode (Web Audio) découpe le son en fréquences à chaque image. On en tire trois
 *   bandes (basses, médiums, aigus) et un niveau global, lissés pour réagir en douceur, et une
 *   détection des temps forts (quand les basses dépassent nettement leur moyenne récente).
 */

/** Début de lecture dans le morceau (s) */
const START_AT = 0;
/** Karma réclame le son pour lui seul ; detail = true (réclame) ou false (rend la main) */
export const EXCLUSIVE_AUDIO_EVENT = 'eliotlab:exclusive-audio';
const claimAudio = (claim: boolean) => window.dispatchEvent(new CustomEvent(EXCLUSIVE_AUDIO_EVENT, { detail: claim }));
/** Montée du volume à l'arrivée (s) */
const FADE_IN = 4;
const VOLUME = 0.8;

export type AudioLevels = { bass: number; mid: number; high: number; level: number };

export class KarmaAudio {
  readonly levels: AudioLevels = { bass: 0, mid: 0, high: 0, level: 0 };
  /** Vrai pendant une image quand un temps fort est détecté */
  beat = false;
  playing = false;
  muted = false;
  /** Vrai si le navigateur a bloqué la lecture automatique (en attente d'un geste) */
  blocked = false;
  onChange: (() => void) | null = null;

  private readonly element: HTMLAudioElement;
  private context: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private gain: GainNode | null = null;
  private bins: Uint8Array<ArrayBuffer> | null = null;
  private bassAverage = 0;
  private lastBeat = 0;
  private disposed = false;
  // Tous les gestes que les navigateurs acceptent comme « activation » (sur mobile : quand le doigt se lève)
  private readonly unlockEvents = ['pointerdown', 'pointerup', 'click', 'keydown', 'touchend'] as const;

  constructor(url: string) {
    this.element = new Audio(url);
    // Chargé tout de suite : la musique part à la première image si le navigateur l'autorise
    this.element.preload = 'auto';
    this.element.autoplay = true;
    // À la fin du morceau, on reprend : la musique ne s'arrête jamais
    this.element.addEventListener('ended', () => {
      this.element.currentTime = START_AT;
      void this.element.play();
    });
    // Positionnement au point de départ dès que la durée est connue
    this.element.addEventListener('loadedmetadata', () => {
      if (this.element.currentTime < START_AT) this.element.currentTime = START_AT;
    });
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  /** Tente de jouer ; sinon attend le premier geste du visiteur. */
  start() {
    // Le reste du site se tait tant que Karma est ouvert
    claimAudio(true);
    this.tryPlay();
  }

  private readonly unlock = () => {
    this.unlockEvents.forEach((e) => window.removeEventListener(e, this.unlock, true));
    this.tryPlay();
  };

  private tryPlay() {
    if (this.disposed || this.muted) return;
    this.ensureGraph();
    if (this.element.currentTime < START_AT && this.element.readyState >= 1) this.element.currentTime = START_AT;
    this.context?.resume().catch(() => {});
    this.element
      .play()
      .then(() => {
        this.playing = true;
        this.blocked = false;
        this.fadeTo(VOLUME, FADE_IN);
        this.onChange?.();
      })
      .catch(() => {
        // Lecture automatique refusée : on réessaiera au premier geste
        this.blocked = true;
        this.onChange?.();
        this.unlockEvents.forEach((e) => window.addEventListener(e, this.unlock, { capture: true, once: true }));
      });
  }

  /** Chaîne Web Audio : lecteur → analyseur → volume → haut-parleurs */
  private ensureGraph() {
    if (this.context) return;
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const context = new Ctx();
    const source = context.createMediaElementSource(this.element);
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.75;
    const gain = context.createGain();
    gain.gain.value = 0;
    source.connect(analyser);
    analyser.connect(gain);
    gain.connect(context.destination);
    this.context = context;
    this.analyser = analyser;
    this.gain = gain;
    this.bins = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
  }

  private fadeTo(value: number, seconds: number) {
    if (!this.gain || !this.context) return;
    const now = this.context.currentTime;
    this.gain.gain.cancelScheduledValues(now);
    this.gain.gain.setValueAtTime(this.gain.gain.value, now);
    this.gain.gain.linearRampToValueAtTime(value, now + seconds);
  }

  toggleMute() {
    // Musique pas encore lancée (lecture automatique bloquée) : ce clic la démarre, il ne coupe rien
    if (!this.muted && !this.playing) {
      this.tryPlay();
      return;
    }
    this.muted = !this.muted;
    if (this.muted) {
      this.fadeTo(0, 0.6);
      window.setTimeout(() => this.muted && this.element.pause(), 650);
      this.playing = false;
    } else {
      this.tryPlay();
    }
    this.onChange?.();
  }

  // Onglet caché : on met en pause ; retour : on reprend (si le son n'a pas été coupé)
  private readonly onVisibility = () => {
    if (document.hidden) {
      if (this.playing) this.element.pause();
    } else if (this.playing && !this.muted) {
      void this.element.play();
    }
  };

  /** Une fois par image : bandes de fréquences lissées et détection des temps forts. */
  update(delta: number) {
    this.beat = false;
    const l = this.levels;
    if (!this.analyser || !this.bins || !this.playing || this.element.paused) {
      // Sans musique, tout retombe doucement à zéro
      const k = 1 - Math.exp(-delta * 2);
      l.bass -= l.bass * k;
      l.mid -= l.mid * k;
      l.high -= l.high * k;
      l.level -= l.level * k;
      return;
    }
    this.analyser.getByteFrequencyData(this.bins);
    const hzPerBin = (this.context?.sampleRate ?? 44100) / this.analyser.fftSize;
    const band = (from: number, to: number) => {
      const a = Math.max(1, Math.floor(from / hzPerBin));
      const b = Math.min(this.bins!.length - 1, Math.ceil(to / hzPerBin));
      let sum = 0;
      for (let i = a; i <= b; i++) sum += this.bins![i];
      return sum / ((b - a + 1) * 255);
    };
    const bass = band(30, 160);
    const mid = band(160, 2000);
    const high = band(2000, 9000);
    const level = bass * 0.45 + mid * 0.35 + high * 0.2;

    // Lissage : montée rapide (attaque), retombée lente — le mouvement reste souple
    const follow = (current: number, target: number) =>
      current + (target - current) * (1 - Math.exp(-delta * (target > current ? 12 : 3)));
    l.bass = follow(l.bass, bass);
    l.mid = follow(l.mid, mid);
    l.high = follow(l.high, high);
    l.level = follow(l.level, level);

    // Temps fort : les basses dépassent nettement leur moyenne des dernières secondes
    this.bassAverage += (bass - this.bassAverage) * (1 - Math.exp(-delta * 0.8));
    const now = performance.now() / 1000;
    if (bass > 0.3 && bass > this.bassAverage * 1.3 && now - this.lastBeat > 0.45) {
      this.beat = true;
      this.lastBeat = now;
    }
  }

  dispose() {
    this.disposed = true;
    claimAudio(false);
    this.unlockEvents.forEach((e) => window.removeEventListener(e, this.unlock, true));
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.element.pause();
    this.element.removeAttribute('src');
    this.element.load();
    if (this.context && this.context.state !== 'closed') this.context.close().catch(() => {});
  }
}

/**
 * Le fichier musical est facultatif : s'il n'est pas dans src/assets (dépôt cloné sans lui), Karma
 * fonctionne simplement sans musique. import.meta.glob liste les fichiers présents à la compilation.
 */
const tracks = import.meta.glob('../../assets/karma/*.mp3', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
/** « With You » en priorité, sinon le premier morceau trouvé */
const chosen = Object.keys(tracks).find((path) => /with[\s_-]*you/i.test(path)) ?? Object.keys(tracks)[0];
export const musicUrl: string | null = chosen ? tracks[chosen] : null;
