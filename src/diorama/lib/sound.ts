// Son de l'intro (bureau 3D) : le ventilateur en continu, l'ambiance (oiseaux le jour, criquets la nuit), une musique de fond discrète
// (le jour seulement, chargée uniquement à l'activation du son) et les bruitages des objets (clic souris, lampe, chips, table, papier,
// écran du MacBook, stylos). Tout est synthétisé (Web Audio), sauf la musique.
// Un souffle (bruit filtré) + un léger ronron moteur, qui suivent la vitesse du ventilateur (airflow.power :
// plus fort en TURBO, silence quand il est éteint). Les navigateurs exigent un geste avant de démarrer l'audio :
// Diorama.tsx l'active au premier clic / toucher (sauf si le visiteur l'a coupé avec le bouton).
import { airflow } from "./airflow";
import { ambience } from "./ambience";

let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;
let master: GainNode | null = null;
let enabled = false;
let fanGain: GainNode | null = null, fanTone: GainNode | null = null, fanFilter: BiquadFilterNode | null = null;
let raf = 0;
let timers: number[] = [];
// musique : <audio> en streaming branché sur le master ; dayGain = présent le jour / fondu la nuit, duckGain = baissée un instant à chaque effet
const MUSIC_SRC = "/music/music-diorama.m4a";
const MUSIC_VOL = 0.16; // piste mastérisée fort : ≈ −33 dBFS dans le mix
let music: HTMLAudioElement | null = null, dayGain: GainNode | null = null, duckGain: GainNode | null = null;
function startMusic() {
  if (!ctx || !master || music) return;
  music = new Audio(MUSIC_SRC);
  music.loop = true; music.preload = "auto"; music.setAttribute("playsinline", "");
  dayGain = ctx.createGain(); dayGain.gain.value = 0;
  duckGain = ctx.createGain(); duckGain.gain.value = 1;
  ctx.createMediaElementSource(music).connect(dayGain).connect(duckGain).connect(master);
}
function duck(depth = 0.5, hold = 0.35) {
  if (!ctx || !duckGain) return;
  const t = ctx.currentTime, g = duckGain.gain;
  g.cancelScheduledValues(t); g.setValueAtTime(g.value, t);
  g.setTargetAtTime(depth, t, 0.04);
  g.setTargetAtTime(1, t + hold, 0.5);
}

export const SOUND_CHANGED = "sound-changed";

// iPhone / iPad : le Web Audio est rangé par défaut dans la catégorie « ambient », que le bouton silencieux coupe.
// On le passe en « playback » (Safari 16.4+) ; pour les iOS plus anciens, un <audio> muet joué dans le geste fait
// basculer la page dans la même catégorie.
const IOS = typeof navigator !== "undefined" && (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
let unlockEl: HTMLAudioElement | null = null;
function silentWav() {
  const n = 800, b = new ArrayBuffer(44 + n), v = new DataView(b), w = (o: number, t: string) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF"); v.setUint32(4, 36 + n, true); w(8, "WAVE"); w(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, "data"); v.setUint32(40, n, true);
  for (let i = 0; i < n; i++) v.setUint8(44 + i, 128); // 8 bits non signé : 128 = silence
  return URL.createObjectURL(new Blob([b], { type: "audio/wav" }));
}
function unlockIOS() {
  if (!IOS) return;
  try { const s = (navigator as Navigator & { audioSession?: { type: string } }).audioSession; if (s) s.type = "playback"; } catch {}
  if (!unlockEl) {
    unlockEl = document.createElement("audio");
    unlockEl.src = silentWav(); unlockEl.loop = true; unlockEl.setAttribute("playsinline", ""); unlockEl.setAttribute("x-webkit-airplay", "deny");
  }
  unlockEl.play().catch(() => {});
}
export const isSoundOn = () => enabled;

function noiseBuffer(c: AudioContext) {
  const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = w * 0.6 + last * 3; } // blanc + un peu de brun
  return b;
}

function startFan() {
  if (!ctx || !master) return;
  // souffle : bruit passe-bande en boucle
  const fan = ctx.createBufferSource();
  fan.buffer = noiseBuffer(ctx); fan.loop = true;
  fanFilter = ctx.createBiquadFilter(); fanFilter.type = "bandpass"; fanFilter.frequency.value = 500; fanFilter.Q.value = 0.6;
  fanGain = ctx.createGain(); fanGain.gain.value = 0;
  fan.connect(fanFilter).connect(fanGain).connect(master);
  fan.start();
  // ronron du moteur
  const motor = ctx.createOscillator(); motor.type = "triangle"; motor.frequency.value = 118;
  fanTone = ctx.createGain(); fanTone.gain.value = 0;
  motor.connect(fanTone).connect(master);
  motor.start();
  const loop = () => {
    if (!ctx || !fanGain || !fanTone || !fanFilter) return;
    const p = airflow.power, t = ctx.currentTime;
    fanGain.gain.setTargetAtTime(p > 0.01 ? 0.02 + p * 0.07 : 0, t, 0.15);
    fanTone.gain.setTargetAtTime(p > 0.01 ? 0.004 + p * 0.01 : 0, t, 0.15);
    fanFilter.frequency.setTargetAtTime(400 + p * 900, t, 0.2);
    dayGain?.gain.setTargetAtTime(MUSIC_VOL * (1 - ambience.night), t, 0.8); // musique : le jour seulement
    raf = requestAnimationFrame(loop);
  };
  loop();
}

export async function setSound(on: boolean) {
  if (on === enabled) return;
  enabled = on;
  if (on) {
    unlockIOS(); // dans le geste, avant la création du contexte
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
      noise = noiseBuffer(ctx);
      startFan();
      startMusic();
      every(bird, 3, 8);
      every(crickets, 0.6, 1.6);
    }
    music?.play().catch(() => {}); // dans le geste (iOS), avant tout await
    await ctx.resume();
    master!.gain.setTargetAtTime(0.9, ctx.currentTime, 0.4); // fondu d'entrée
  } else if (ctx && master) {
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
    const c = ctx;
    window.setTimeout(() => { if (!enabled) { c.suspend(); unlockEl?.pause(); music?.pause(); } }, 600);
  }
  try { localStorage.setItem("diorama-sound", on ? "1" : "0"); } catch {}
  window.dispatchEvent(new Event(SOUND_CHANGED));
}

// ——— bruitages des objets (synthétisés, aucun fichier) ———
function src() {
  const s = ctx!.createBufferSource();
  s.buffer = noise!;
  return s;
}
function env(g: GainNode, t: number, a: number, peak: number, d: number) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}
function burst(freq: number, q: number, peak: number, a: number, d: number, type: BiquadFilterType = "bandpass", when = 0) {
  if (!ctx || !master || !noise) return;
  const t = ctx.currentTime + when, s = src(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  s.connect(f).connect(g).connect(master);
  env(g, t, a, peak, d);
  s.start(t, Math.random() * 1.5); s.stop(t + a + d + 0.05);
}
function tone(freq: number, peak: number, a: number, d: number, type: OscillatorType = "sine", when = 0, to?: number) {
  if (!ctx || !master) return;
  const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + a + d);
  o.connect(g).connect(master);
  env(g, t, a, peak, d);
  o.start(t); o.stop(t + a + d + 0.05);
}
// ——— ambiance : oiseaux le jour, criquets la nuit ———
function bird() {
  if (!ctx || ambience.night > 0.5) return;
  const base = 2200 + Math.random() * 1800, n = 2 + Math.floor(Math.random() * 4);
  for (let i = 0; i < n; i++) tone(base * (0.9 + Math.random() * 0.3), 0.025, 0.01, 0.08, "sine", i * 0.13, base * 1.35);
}
function crickets() {
  if (!ctx || ambience.night < 0.5) return;
  for (let i = 0; i < 3; i++) tone(4300 + Math.random() * 200, 0.012, 0.004, 0.035, "sine", i * 0.06);
}
function every(fn: () => void, min: number, max: number) {
  const go = () => { fn(); timers.push(window.setTimeout(go, (min + Math.random() * (max - min)) * 1000)); };
  timers.push(window.setTimeout(go, (min + Math.random() * (max - min)) * 1000));
}

const sfx = {
  click: () => { burst(4200, 1.2, 0.18, 0.001, 0.025, "highpass"); tone(1800, 0.03, 0.001, 0.02, "square"); },
  toggle: () => { burst(3000, 2, 0.16, 0.001, 0.03); burst(2200, 2, 0.12, 0.001, 0.04, "bandpass", 0.07); },
  crinkle: () => { for (let i = 0; i < 14; i++) burst(2500 + Math.random() * 5000, 3 + Math.random() * 4, 0.05 + Math.random() * 0.08, 0.002, 0.02 + Math.random() * 0.05, "bandpass", Math.random() * 0.45); },
  knock: () => { tone(110, 0.35, 0.002, 0.16, "sine", 0, 70); burst(400, 1, 0.2, 0.001, 0.07, "lowpass"); },
  paper: () => { burst(3200, 0.8, 0.09, 0.04, 0.32); burst(1600, 1.2, 0.05, 0.02, 0.2, "bandpass", 0.08); },
  page: () => { burst(2200, 0.7, 0.1, 0.08, 0.35); },
  // stylos qui s'entrechoquent dans le pot : une rafale de petits « toc » de plastique, de plus en plus espacés
  pen: () => { for (let i = 0; i < 7; i++) { const w = i * 0.045 + Math.random() * 0.03, k = 1 - i * 0.1; tone(1500 + Math.random() * 1200, 0.05 * k, 0.001, 0.025, "triangle", w); burst(3800 + Math.random() * 1500, 3, 0.07 * k, 0.001, 0.018, "bandpass", w); } },
  // fermeture : souffle d'air chassé, puis « thock » feutré grave (aimants) + petit clic aigu, très bref
  lidClose: () => { burst(900, 0.7, 0.05, 0.05, 0.12); tone(78, 0.42, 0.002, 0.2, "sine", 0.02, 52); burst(260, 0.9, 0.22, 0.001, 0.09, "lowpass", 0.02); burst(3400, 3, 0.06, 0.001, 0.02, "bandpass", 0.025); },
  // ouverture : petit décollement magnétique + friction douce de la charnière
  lidOpen: () => { burst(2600, 4, 0.05, 0.001, 0.015); burst(700, 6, 0.035, 0.12, 0.45, "bandpass", 0.03); },
};
export function play(name: keyof typeof sfx) { if (enabled && ctx && noise) { duck(); sfx[name](); } }
export function playWhoosh(_reverse = false) {}

// iOS suspend le contexte quand l'onglet passe en arrière-plan : on le relance au retour
if (typeof document !== "undefined") document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && enabled && ctx && ctx.state !== "running") { unlockEl?.play().catch(() => {}); music?.play().catch(() => {}); ctx.resume().catch(() => {}); }
});

// fin de l'intro : tout s'arrête et la mémoire audio est libérée (le portfolio a son propre lecteur)
export function stopSoundEngine() {
  timers.forEach(clearTimeout); timers = [];
  cancelAnimationFrame(raf);
  music?.pause(); music = null; dayGain = duckGain = null;
  ctx?.close(); ctx = null; master = null; noise = null; enabled = false;
  fanGain = fanTone = null; fanFilter = null;
  unlockEl?.pause();
}
