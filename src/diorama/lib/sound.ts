// Son de l'intro (bureau 3D) : uniquement le ventilateur, synthétisé (Web Audio) — pas de musique, pas d'effets.
// Un souffle (bruit filtré) + un léger ronron moteur, qui suivent la vitesse du ventilateur (airflow.power :
// plus fort en TURBO, silence quand il est éteint). Les navigateurs exigent un geste avant de démarrer l'audio :
// Diorama.tsx l'active au premier clic / toucher (sauf si le visiteur l'a coupé avec le bouton).
import { airflow } from "./airflow";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let enabled = false;
let fanGain: GainNode | null = null, fanTone: GainNode | null = null, fanFilter: BiquadFilterNode | null = null;
let raf = 0;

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
      startFan();
    }
    await ctx.resume();
    master!.gain.setTargetAtTime(0.9, ctx.currentTime, 0.4); // fondu d'entrée
  } else if (ctx && master) {
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
    const c = ctx;
    window.setTimeout(() => { if (!enabled) { c.suspend(); unlockEl?.pause(); } }, 600);
  }
  try { localStorage.setItem("diorama-sound", on ? "1" : "0"); } catch {}
  window.dispatchEvent(new Event(SOUND_CHANGED));
}

// Effets ponctuels (clics, lampe, chips…) : volontairement muets dans l'intro, seul le ventilateur s'entend.
// Les appels restent en place dans la scène pour pouvoir les réactiver un jour.
export function play(_name: string) {}
export function playWhoosh(_reverse = false) {}

// iOS suspend le contexte quand l'onglet passe en arrière-plan : on le relance au retour
if (typeof document !== "undefined") document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && enabled && ctx && ctx.state !== "running") { unlockEl?.play().catch(() => {}); ctx.resume().catch(() => {}); }
});

// fin de l'intro : tout s'arrête et la mémoire audio est libérée (le portfolio a son propre lecteur)
export function stopSoundEngine() {
  cancelAnimationFrame(raf);
  ctx?.close(); ctx = null; master = null; enabled = false;
  fanGain = fanTone = null; fanFilter = null;
  unlockEl?.pause();
}
