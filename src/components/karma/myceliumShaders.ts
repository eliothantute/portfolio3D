import { FORCES, NOISE, UNIFORMS } from './shaders';

/**
 * Shaders du mycélium (filaments + spores).
 *
 * - Croissance : chaque segment connaît son instant de naissance ; il « sort » de son point de départ
 *   en `uGrowDur` secondes. Un segment qui vient de naître brille en or, puis se calme.
 * - Pouls : des impulsions partent du cœur et parcourent TOUT le réseau en même temps. Chaque segment
 *   connaît sa distance au cœur le long des filaments (aRoot) : il s'allume quand le front d'onde passe.
 * - Tempête : le réseau ondule sans cesse (houle + ondes de plasma), les jeunes filaments bien plus fort.
 * - Cycle : les segments les plus anciens s'effacent doucement avant d'être remplacés par de nouveaux.
 * - Les couleurs dépassent 1 (HDR) dans les zones les plus vives : c'est ce que le bloom transforme en halo.
 */
const COMMON = /* glsl */ `
${NOISE}
${UNIFORMS}
${FORCES}
#define PULSE_SPEED 1.6

uniform float uHead;
uniform float uCapacity;
uniform float uGrowDur;

// Une seule teinte, en intensités. Ce navigateur : blanc pur, le plus lumineux.
// Les autres visiteurs : blanc lunaire. L'univers lui-même (croissance autonome) : lunaire atténué.
vec3 ownerColor(float owner) {
  if (owner > 1.5) return uLight * 1.3;
  if (owner > 0.5) return uLunar;
  return uDim;
}

/**
 * Tempête solaire : le réseau ne s'immobilise jamais (même déformation pour filaments et spores).
 * - Houle : de grandes courbes lentes qui plient tout le réseau.
 * - Ondes de plasma : des vagues qui voyagent le long des filaments, du cœur vers les pointes
 *   (la phase dépend de la distance au cœur le long du réseau, « root », et avance avec le temps).
 * - Les jeunes filaments (moins de ~20 s) sont pris dans la tempête, puis se calment sans s'arrêter.
 * - Ancrage : près du cœur, les filaments bougent peu ; vers les pointes, ils fouettent.
 */
vec3 stormWarp(vec3 p, float root, float age) {
  float t = uTime;
  float storm = exp(-max(age, 0.0) / 20.0);
  float reach = smoothstep(0.0, 1.2, root) * (0.6 + min(root, 6.0) * 0.12);

  vec3 q = p * 0.2 + vec3(0.0, t * 0.035, t * 0.026);
  vec3 swell = vec3(snoise(q), snoise(q + vec3(17.1, 3.2, 9.4)), snoise(q + vec3(-8.3, 11.7, 4.1)));

  float phase = root * 1.3 - t * 0.5;
  vec3 r = p * 0.9;
  vec3 plasma = vec3(
    snoise(r + vec3(phase, 0.0, 0.0)),
    snoise(r + vec3(0.0, phase, 4.7)),
    snoise(r + vec3(2.9, 0.0, phase))
  );
  // Les médiums de la musique agitent un peu plus le plasma
  return p + (swell * 0.52 + plasma * (0.09 + storm * 0.3 + uAudio.y * 0.1)) * reach;
}

/**
 * Éruptions : ponctuellement, une région du réseau s'emballe. Les filaments proches du foyer sont
 * projetés vers l'extérieur en fouettant (une onde court le long d'eux), se tordent au hasard et
 * s'illuminent, puis retombent. Montée rapide, retombée lente, scintillement pendant le sursaut.
 * \`glow\` reçoit l'éclat (pour la couleur et l'opacité).
 */
#define MAX_FLARES 8
uniform vec4 uFlares[MAX_FLARES];
uniform float uFlareAmp[MAX_FLARES];
uniform float uFlareDur[MAX_FLARES];
uniform vec3 uFlareDir[MAX_FLARES];
vec3 eruption(vec3 p, float root, out float glow) {
  vec3 offset = vec3(0.0);
  glow = 0.0;
  for (int i = 0; i < MAX_FLARES; i++) {
    vec4 f = uFlares[i];
    float a = uTime - f.w;
    float dur = uFlareDur[i];
    if (a < 0.0 || a > dur) continue;
    float amp = uFlareAmp[i];
    float radius = 0.9 + amp * 0.8;
    vec3 rel = p - f.xyz;
    float fall = exp(-dot(rel, rel) / (radius * radius));
    if (fall < 0.01) continue;
    float x = a / dur;
    // Montée brève (20 %), retombée lente
    float env = smoothstep(0.0, 0.2, x) * (1.0 - smoothstep(0.2, 1.0, x));
    float flicker = 0.85 + 0.15 * sin(a * 2.4 + f.x * 7.0);
    vec3 outward = uFlareDir[i];
    vec3 side = normalize(cross(outward, vec3(0.31, 0.95, 0.17)) + vec3(1e-4));
    float whip = sin(root * 3.0 - a * 1.6);
    vec3 n = vec3(
      snoise(p * 1.1 + vec3(a * 0.35, 0.0, f.w)),
      snoise(p * 1.1 + vec3(5.2, a * 0.35, f.w)),
      snoise(p * 1.1 + vec3(f.w, 8.1, a * 0.35))
    );
    offset += (outward * (0.7 + 0.5 * whip) + side * whip * 0.55 + n * 0.7) * env * fall * amp;
    glow += env * fall * flicker * min(amp, 1.6) * 0.45;
  }
  return offset;
}


/**
 * Lumière d'organisme : éparse et inégale. Quelques foyers seulement sont allumés (bruit à seuil haut),
 * chacun respire à son propre rythme (vitesse et phase tirées du lieu), les foyers dérivent lentement,
 * et de rares éclats crépitent au hasard. Le reste du réseau reste dans la pénombre.
 * Renvoie un facteur de lumière (environ 0.05 à 2.5).
 */
float organicLight(vec3 p, float owner, float serial) {
  float t = uTime;
  // Foyers : un bruit lent qui dérive ; seules ses crêtes s'allument
  float field = snoise(p * 0.28 + vec3(owner * 3.7, t * 0.02, -t * 0.015));
  float lit = smoothstep(-0.05, 0.8, field);
  // Respiration : chaque région a son tempo (2 à 9 s) et sa phase
  float tempo = 0.7 + 2.4 * (0.5 + 0.5 * snoise(p * 0.15 + 11.0));
  float phase = 6.2831 * (0.5 + 0.5 * snoise(p * 0.21 - 5.0));
  float breath = 0.5 + 0.5 * sin(t * tempo * 0.5 + phase);
  breath = breath * breath * (3.0 - 2.0 * breath);
  // Deuxième souffle plus large et plus lent : des vagues de lumière traversent l'organisme
  float swell = 0.5 + 0.5 * sin(t * 0.21 + dot(p, vec3(0.35, 0.2, -0.3)));
  // Éclats rares : une mèche sur quelques-unes crépite brièvement
  float g = floor(serial / 30.0);
  float seed = fract(sin(g * 78.233) * 43758.5453);
  float spark = step(0.86, seed) * pow(max(0.0, sin(t * (0.7 + seed * 2.0) + seed * 60.0)), 40.0);
  float light = lit * lit * mix(0.25, 1.0, breath) * mix(0.6, 1.25, swell) * 1.65;
  // Embrasements : de temps en temps une région s'enflamme jusqu'à éblouir, puis retombe dans le calme.
  // La phase varie dans l'espace (bruit lent) : la flambée se propage comme une vague à travers
  // l'organisme, et chaque région a son moment.
  float cyc = t * 0.055 + snoise(p * 0.08 + vec3(3.0, owner * 1.3, 0.0)) * 1.6;
  float surge = pow(0.5 + 0.5 * sin(cyc * 6.2831), 14.0);
  // Battement à l'intérieur de la flambée : elle palpite au lieu de s'allumer d'un bloc
  surge *= 0.8 + 0.2 * pow(0.5 + 0.5 * sin(t * 0.7 + phase), 4.0);
  surge *= smoothstep(-0.2, 0.6, snoise(p * 0.13 - vec3(t * 0.012, 0.0, 7.0)));
  return 0.15 + light + surge * 1.0 + spark * 0.8;
}

/** Flux de plasma : des traits de lumière qui courent le long des filaments, plus vifs dans la tempête */
float plasmaStream(float root, float age) {
  float storm = exp(-max(age, 0.0) / 20.0);
  float streak = pow(0.5 + 0.5 * sin(root * 3.0 - uTime * 1.2), 10.0);
  return streak * (0.12 + storm * 0.6 + uAudio.w * 0.5);
}

float pulseGlow(float root) {
  float g = 0.0;
  for (int i = 0; i < MAX_PULSES; i++) {
    float start = uPulses[i];
    float age = uTime - start;
    if (age < 0.0 || age > 14.0) continue;
    float x = (root - age * PULSE_SPEED) / 0.4;
    g += exp(-x * x) * exp(-age * 0.12);
  }
  return g;
}

// Les plus anciens segments se dissolvent avant d'être recyclés
float lifeOf(float serial) {
  return 1.0 - smoothstep(uCapacity * 0.72, uCapacity * 0.97, uHead - serial);
}
`;

export const hyphaVertex = /* glsl */ `
${COMMON}
attribute vec3 aFrom;
attribute float aBirth;
attribute float aRoot;
attribute float aWidth;
attribute float aOwner;
attribute float aSerial;
varying vec3 vColor;
varying float vAlpha;

void main() {
  float age = uTime - aBirth;
  float reveal = clamp(age / uGrowDur, 0.0, 1.0);
  // Pendant qu'un segment se déroule, son extrémité est à mi-chemin : sa distance au cœur aussi
  float root = aRoot - (1.0 - reveal) * length(position - aFrom);
  vec3 base = mix(aFrom, position, reveal);
  float flareGlow;
  vec3 burst = eruption(base, root, flareGlow);
  vec4 world = modelMatrix * vec4(stormWarp(base, root, age) + burst, 1.0);
  float glow, lit, deep;
  karmaForces(world.xyz, 0.5, glow, lit, deep);
  gl_Position = projectionMatrix * viewMatrix * world;

  float born = step(0.0, age);
  float fresh = exp(-max(age, 0.0) * 0.8);
  float pulse = pulseGlow(root);
  float breathe = 0.75 + 0.25 * sin(uTime * 0.25 - root * 0.9);
  float stream = plasmaStream(root, age);

  // Chaque ramification a sa propre intensité : certaines brillent, d'autres restent dans la pénombre
  // (bruit lent dans l'espace : les segments voisins partagent la même lumière, qui dérive doucement)
  float intensity = organicLight(aFrom, aOwner, aSerial);
  float tone = clamp(intensity / 1.4, 0.0, 1.0);

  vec3 col = ownerColor(aOwner) * mix(0.65, 1.3, tone);
  col = mix(col, uLight * 1.3, clamp(fresh * 1.2 + lit * 0.5, 0.0, 1.0));
  col = mix(col, uDim * 2.0, clamp(deep, 0.0, 1.0) * 0.5);
  col += uLight * (pulse * 1.0 + stream * 0.7 + flareGlow * 0.5);
  vColor = col;

  float w = mix(0.3, 1.0, aWidth);
  // Atténuation générale : le réseau est dense, l'addition des filaments ne doit pas éblouir
  vAlpha = 0.68 * born * lifeOf(aSerial) * (0.24 * w * intensity + fresh * 0.9 + (pulse * 0.5 * w + stream * 0.5 * w) * mix(0.25, 1.4, tone) + glow * 0.35 + flareGlow * 0.3 * w);
}
`;

export const sporeVertex = /* glsl */ `
${COMMON}
uniform float uSize;
attribute float aBirth;
attribute float aSize;
attribute float aOwner;
attribute float aSerial;
attribute float aRoot;
attribute float aKind;
varying vec3 vColor;
varying float vAlpha;

/**
 * Nœuds reliés (embranchements, et surtout fusions entre deux filaments) : ils clignotent par brefs
 * éclats, chacun à son rythme. Toutes les fusions clignotent, un embranchement sur deux.
 * pow(sin, 28) ne garde que le sommet de la sinusoïde : un éclat court, puis une longue pause.
 */
float blinkOf(float kind, float seed) {
  float linked = kind > 1.5 ? 1.0 : (kind > 0.5 ? step(0.5, fract(seed * 7.13)) : 0.0);
  float rate = 0.22 + seed * 0.6;
  float flash = pow(max(0.0, sin(uTime * rate + seed * 40.0)), 28.0);
  return linked * flash * (kind > 1.5 ? 1.0 : 0.7);
}

void main() {
  float age = uTime - aBirth;
  float flareGlow;
  vec3 burst = eruption(position, aRoot, flareGlow);
  vec4 world = modelMatrix * vec4(stormWarp(position, aRoot, age) + burst, 1.0);
  float glow, lit, deep;
  karmaForces(world.xyz, 0.5, glow, lit, deep);
  vec4 mv = viewMatrix * world;
  gl_Position = projectionMatrix * mv;

  float born = smoothstep(0.0, 0.8, age);
  float fresh = exp(-max(age, 0.0) * 0.6);
  float seed = fract(aSerial * 0.61803);
  float twinkle = 0.55 + 0.45 * sin(uTime * (0.25 + seed * 0.5) + seed * 50.0);
  float pulse = pulseGlow(aRoot);
  float blink = blinkOf(aKind, seed);
  float organic = organicLight(position, aOwner, aSerial);

  vec3 col = ownerColor(aOwner);
  col = mix(col, uLight * 1.4, clamp(fresh + lit * 0.5, 0.0, 1.0));
  col += uLight * pulse * 1.0;
  // Éclat blanc au-delà de 1 (HDR) : le bloom en fait un petit halo
  col += uLight * (blink * 1.2 + flareGlow * 0.6);
  vColor = col;

  vAlpha = 0.68 * born * lifeOf(aSerial) * (0.45 * twinkle * min(organic, 1.6) + fresh + pulse * 0.8 + glow * 0.5 + blink * 0.8 + flareGlow * 0.35 + uAudio.z * 0.3 * twinkle);
  float size = uSize * aSize * uPixelRatio * (uCamDist / -mv.z) * (1.0 + fresh * 1.5 + pulse * 0.5 + blink * 1.2);
  gl_PointSize = clamp(size, 1.0, 18.0 * uPixelRatio);
}
`;
