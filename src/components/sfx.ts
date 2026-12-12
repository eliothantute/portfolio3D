/**
 * Effets sonores du site, synthétisés avec la Web Audio API : aucun fichier à télécharger.
 *
 * - `sfx.whoosh()` : souffle bref des transitions (bruit filtré qui balaie du grave à l'aigu) ;
 * - `sfx.blip()` : petit son « jeu vidéo » 8-bit au survol d'un champ ou d'un bloc ;
 * - `setAmbience('water' | 'space', niveau)` : ambiances en continu, dont on règle le volume de 0 à 1
 *   (fondu court) : eau synthétisée pour l'Aquarium ; pour Karma, un aperçu de sa musique originale
 *   (« With You »), pendant lequel la musique de fond du site se met en pause.
 *
 * Règles :
 * - rien ne sonne avant le premier geste du visiteur (les navigateurs l'interdisent) : le contexte audio
 *   est créé et réveillé au premier clic, toucher ou touche ;
 * - silence si l'onglet est caché, ou si le visiteur a mis la musique du site en pause
 *   (événement `eliotlab:sound-pref` envoyé par AudioPlayer) ;
 * - volume général bas (MASTER).
 */

import karmaTrack from '../assets/karma/with-you.mp3?url';

const MASTER = 0.35;
/** Volume de l'aperçu musical de Karma, par rapport aux effets (la musique doit passer devant le souffle). */
const KARMA_GAIN = 2;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
let muted = false;
let lastBlip = 0;

const audio = () => {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : MASTER;
    master.connect(ctx.destination);
  }
  return ctx;
};

/** Prêt à jouer : contexte réveillé par un geste, son autorisé, onglet visible. */
const ready = () => Boolean(ctx && master && ctx.state === 'running' && !muted && document.visibilityState === 'visible');

/** Deux secondes de bruit blanc, réutilisées par tous les sons « soufflés ». */
const noiseBuffer = (c: AudioContext) => {
  if (!noise) {
    noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return noise;
};

const noiseSource = (c: AudioContext) => {
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c);
  src.loop = true;
  return src;
};

if (typeof window !== 'undefined') {
  // Premier geste : création / réveil du contexte audio
  const wake = () => {
    const c = audio();
    if (!c) return;
    karmaElement(); // préchargement de la musique de Karma, prête quand on arrive sur la scène
    if (c.state !== 'running') c.resume().then(applyWanted).catch(() => undefined);
  };
  ['pointerdown', 'mousedown', 'click', 'touchend', 'keydown'].forEach((name) =>
    window.addEventListener(name, wake, { capture: true, passive: true })
  );
  // Préférence du visiteur : musique en pause = effets coupés
  window.addEventListener('eliotlab:sound-pref', (e) => {
    muted = Boolean((e as CustomEvent<{ muted: boolean }>).detail?.muted);
    if (ctx && master) master.gain.setTargetAtTime(muted ? 0 : MASTER, ctx.currentTime, 0.1);
  });
}

export const sfx = {
  /** Souffle de transition : bruit passé dans un filtre qui balaie de 250 Hz à 3,5 kHz, plus un léger coup grave. */
  whoosh() {
    if (!ready() || !ctx || !master) return;
    const c = ctx;
    const t = c.currentTime;
    const src = noiseSource(c);
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.2;
    filter.frequency.setValueAtTime(250, t);
    filter.frequency.exponentialRampToValueAtTime(3500, t + 0.55);
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.35, t + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    src.connect(filter).connect(gain).connect(master);
    src.start(t);
    src.stop(t + 0.75);

    const thump = c.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(90, t);
    thump.frequency.exponentialRampToValueAtTime(40, t + 0.35);
    const tg = c.createGain();
    tg.gain.setValueAtTime(0.0001, t);
    tg.gain.exponentialRampToValueAtTime(0.25, t + 0.03);
    tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    thump.connect(tg).connect(master);
    thump.start(t);
    thump.stop(t + 0.45);
  },

  /** Petit son 8-bit : onde carrée qui monte d'une quinte, très court. Limité à un toutes les 60 ms. */
  blip() {
    if (!ready() || !ctx || !master) return;
    const now = performance.now();
    if (now - lastBlip < 60) return;
    lastBlip = now;
    const c = ctx;
    const t = c.currentTime;
    const osc = c.createOscillator();
    osc.type = 'square';
    const base = 660 + Math.random() * 220; // une hauteur un peu différente à chaque fois
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.setValueAtTime(base * 1.5, t + 0.04);
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.06, t + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + 0.12);
  },
};

/* ---------- Ambiances continues ---------- */

type Ambience = { gain: GainNode; level: number; timer?: number };
const ambiences: Partial<Record<'water' | 'space', Ambience>> = {};

/** Eau : bruit grave filtré dont le filtre ondule lentement, plus des bulles (petits « ploc » qui montent). */
const buildWater = (c: AudioContext, out: AudioNode): Ambience => {
  const gain = c.createGain();
  gain.gain.value = 0;
  gain.connect(out);

  const src = noiseSource(c);
  const low = c.createBiquadFilter();
  low.type = 'lowpass';
  low.frequency.value = 520;
  const lfo = c.createOscillator();
  lfo.frequency.value = 0.18;
  const lfoDepth = c.createGain();
  lfoDepth.gain.value = 180;
  lfo.connect(lfoDepth).connect(low.frequency);
  const bed = c.createGain();
  bed.gain.value = 0.35;
  src.connect(low).connect(bed).connect(gain);
  src.start();
  lfo.start();

  const amb: Ambience = { gain, level: 0 };
  const bubble = () => {
    if (amb.level > 0.05 && ready()) {
      const t = c.currentTime;
      const osc = c.createOscillator();
      osc.type = 'sine';
      const f = 300 + Math.random() * 500;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 2.6, t + 0.09);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.12, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      osc.connect(g).connect(gain);
      osc.start(t);
      osc.stop(t + 0.14);
    }
    amb.timer = window.setTimeout(bubble, 250 + Math.random() * 900);
  };
  bubble();
  return amb;
};

/** Élément audio de la musique de Karma, créé une fois (préchargé au premier geste). */
let karmaEl: HTMLAudioElement | null = null;
function karmaElement() {
  if (!karmaEl && typeof Audio !== 'undefined') {
    karmaEl = new Audio(karmaTrack);
    karmaEl.loop = true;
    karmaEl.preload = 'auto';
  }
  return karmaEl;
}

/** Karma : un aperçu de sa musique originale, passée dans la chaîne audio du site (volume réglable en fondu). */
const buildSpace = (c: AudioContext, out: AudioNode): Ambience => {
  const gain = c.createGain();
  gain.gain.value = 0;
  gain.connect(out);
  const el = karmaElement();
  if (el) c.createMediaElementSource(el).connect(gain);
  return { gain, level: 0 };
};

/** Niveaux demandés, même avant que le son soit autorisé : appliqués dès le premier geste. */
const wanted: Partial<Record<'water' | 'space', number>> = {};
function applyWanted() {
  (Object.keys(wanted) as ('water' | 'space')[]).forEach((kind) => setAmbience(kind, wanted[kind] ?? 0));
}

let karmaPauseTimer = 0;
/** Aperçu de Karma : lecture + musique de fond du site en pause ; à l'arrêt, pause après le fondu. */
const karmaPlayback = (on: boolean) => {
  const el = karmaElement();
  if (!el) return;
  window.clearTimeout(karmaPauseTimer);
  if (on) {
    window.dispatchEvent(new CustomEvent('eliotlab:exclusive-audio', { detail: true }));
    el.play().catch(() => undefined);
  } else {
    karmaPauseTimer = window.setTimeout(() => el.pause(), 900);
    window.dispatchEvent(new CustomEvent('eliotlab:exclusive-audio', { detail: false }));
  }
};

/**
 * Règle le volume d'une ambiance (0 = coupée, 1 = pleine), avec un fondu d'environ une seconde.
 * L'ambiance n'est fabriquée qu'au premier besoin, une fois le son autorisé par un geste.
 */
export const setAmbience = (kind: 'water' | 'space', level: number) => {
  wanted[kind] = level;
  const amb = ambiences[kind];
  if (!amb && (level <= 0 || !ctx || !master || ctx.state !== 'running')) return;
  const c = ctx!;
  const a = amb ?? (ambiences[kind] = kind === 'water' ? buildWater(c, master!) : buildSpace(c, master!));
  if (a.level === level) return;
  const wasOn = a.level > 0;
  a.level = level;
  a.gain.gain.setTargetAtTime(level * (kind === 'space' ? KARMA_GAIN : 1), c.currentTime, 0.15);
  if (kind === 'space' && wasOn !== level > 0) karmaPlayback(level > 0);
};
