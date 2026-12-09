/**
 * Shaders GLSL de Karma.
 *
 * Principe : la position de base de chaque particule est envoyée une seule fois à la carte graphique.
 * À chaque image, le vertex shader recalcule sa position réelle à partir du temps et de quelques
 * valeurs partagées (respiration, pointeur, ondes, traces). Le processeur ne touche jamais aux
 * milliers de particules : c'est ce qui permet d'en animer des dizaines de milliers à 60 i/s.
 *
 * Les particules et les filaments utilisent EXACTEMENT la même fonction `corePosition` : un filament
 * relie deux particules et suit donc leur mouvement sans aucun calcul supplémentaire.
 */

/* Bruit de simplexe 3D — Ashima Arts / Stefan Gustavson, licence MIT (github.com/ashima/webgl-noise) */
export const NOISE = /* glsl */ `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 10.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(
      i.z + vec4(0.0, i1.z, i2.z, 1.0))
    + i.y + vec4(0.0, i1.y, i2.y, 1.0))
    + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.5 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 105.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
`;

/* Valeurs partagées par tous les matériaux (voir KarmaEngine.uniforms) */
export const UNIFORMS = /* glsl */ `
uniform float uTime;
uniform float uCoreFade;
uniform vec4 uAudio;
uniform float uPulses[MAX_PULSES];
uniform float uBreath;
uniform float uEnergy;
uniform float uMotion;
uniform vec3 uPointer;
uniform float uAttract;
uniform float uRepel;
uniform float uGather;
uniform vec4 uRipples[MAX_RIPPLES];
uniform float uRippleAmp[MAX_RIPPLES];
uniform vec4 uTraces[MAX_TRACES];
uniform vec3 uWaveAxis;
uniform float uPixelRatio;
uniform float uCamDist;
uniform vec3 uLight;
uniform vec3 uLunar;
uniform vec3 uDim;
`;

/**
 * Forces du monde, appliquées en coordonnées monde (après la rotation de la sphère) :
 * pointeur (attirer / repousser / rassembler), ondes qui se propagent, traces de mémoire.
 * Renvoie aussi combien la particule doit briller (glow), blanchir (lit) ou bleuir (deep).
 */
export const FORCES = /* glsl */ `
#define RIPPLE_SPEED 1.25
#define RIPPLE_WIDTH 0.34

void karmaForces(inout vec3 world, float sensitivity, out float glow, out float lit, out float deep) {
  glow = 0.0;
  lit = 0.0;
  deep = 0.0;

  // Pointeur : attraction douce de près, rassemblement plus large quand on maintient l'appui,
  // répulsion quand le geste est rapide
  vec3 toP = uPointer - world;
  float d2 = dot(toP, toP);
  float near = exp(-d2 * 1.7);
  float wide = exp(-d2 * 0.42);
  vec3 dirP = toP / max(sqrt(d2), 1e-3);
  world += toP * near * uAttract * 0.16 * sensitivity;
  world += toP * wide * uGather * 0.42 * sensitivity;
  world -= dirP * near * uRepel * 0.4 * sensitivity;
  glow += near * (uAttract * 0.35 + uRepel * 0.7) + wide * uGather * 0.8;
  lit += near * uAttract * 0.35 + wide * uGather * 0.6;

  // Ondes : un front sphérique s'éloigne de l'origine ; derrière lui, la matière est « transformée » (bleu profond)
  for (int i = 0; i < MAX_RIPPLES; i++) {
    float amp = uRippleAmp[i];
    if (amp <= 0.001) continue;
    vec4 r = uRipples[i];
    float age = uTime - r.w;
    vec3 fromO = world - r.xyz;
    float d = length(fromO);
    float front = age * RIPPLE_SPEED;
    float x = (d - front) / RIPPLE_WIDTH;
    float band = exp(-x * x);
    float fade = exp(-age * 0.35) * amp;
    // Une petite oscillation derrière le front : on lit une onde, pas une simple poussée
    float wave = band * fade;
    float wake = sin(x * 2.4) * exp(-x * x * 0.25) * fade * 0.35;
    world += (fromO / max(d, 1e-3)) * (wave * 0.3 + wake * 0.08) * sensitivity * mix(0.6, 1.0, uMotion);
    glow += wave * 1.5;
    lit += wave * 0.9;
    deep += smoothstep(0.0, -0.6, d - front) * fade * exp(-max(front - d, 0.0) * 0.55) * 0.9;
  }

  // Mémoire : chaque trace est un petit champ qui rallume les particules qui la traversent
  for (int i = 0; i < MAX_TRACES; i++) {
    vec4 tr = uTraces[i];
    if (tr.w <= 0.001) continue;
    vec3 dv = world - tr.xyz;
    float k = exp(-dot(dv, dv) * 3.2) * tr.w;
    world += dv * k * 0.08 * sensitivity;
    glow += k * 0.55;
    lit += k * 0.75;
  }
}
`;

/** Forme vivante de l'entité centrale : respiration + déformation organique + flux tangent. */
const CORE_POSITION = /* glsl */ `
vec3 corePosition(vec3 p) {
  float r = length(p);
  vec3 dir = p / max(r, 1e-4);
  float t = uTime;
  float n = snoise(dir * 1.25 + vec3(0.0, t * 0.06, t * 0.035));
  float n2 = snoise(dir * 3.2 + vec3(t * 0.09, 0.0, -t * 0.05));
  // Les basses creusent un peu plus le relief (organique, jamais un simple « zoom »)
  float rr = r * uBreath * (1.0 + n * (0.13 + uAudio.x * 0.04) + n2 * (0.035 + uEnergy * 0.03));
  // Flux le long de la surface : la matière circule sans jamais quitter la sphère
  vec3 q = dir * 0.9 + vec3(4.2, 1.7, 0.0);
  vec3 flow = vec3(
    snoise(q + vec3(t * 0.05, 0.0, 0.0)),
    snoise(q.yzx + vec3(0.0, t * 0.05, 3.1)),
    snoise(q.zxy + vec3(5.7, 0.0, t * 0.05))
  );
  flow -= dir * dot(flow, dir);
  return dir * rr + flow * 0.1 * r;
}

// Vague d'énergie lente qui balaie la sphère au repos (une fine bande lumineuse)
float energyBand(vec3 p) {
  float s = 0.5 + 0.5 * sin(dot(normalize(p), uWaveAxis) * 5.0 - uTime * 0.55);
  return pow(s, 10.0);
}

// Orientation vers la caméra (-1 = face cachée, 1 = face visible) : la face cachée est plus discrète
float facing(vec3 p) {
  vec3 n = normalize(mat3(viewMatrix) * mat3(modelMatrix) * normalize(p));
  return n.z;
}
`;

const HEADER = NOISE + UNIFORMS + FORCES + CORE_POSITION;

export const coreVertex = /* glsl */ `
${HEADER}
uniform float uSize;
attribute float aSeed;
attribute float aSize;
varying vec3 vColor;
varying float vAlpha;

void main() {
  vec4 world = modelMatrix * vec4(corePosition(position), 1.0);
  float glow, lit, deep;
  karmaForces(world.xyz, 1.0, glow, lit, deep);
  vec4 mv = viewMatrix * world;
  gl_Position = projectionMatrix * mv;

  float band = energyBand(position);
  float twinkle = 0.72 + 0.28 * sin(uTime * (0.5 + aSeed * 1.9) + aSeed * 61.0);

  // Palette monochrome : surtout bleu glacé, des particules blanches, quelques bleus profonds
  vec3 col = uLunar;
  if (aSeed > 0.68) col = mix(uLunar, uLight, 0.9);
  if (aSeed > 0.93) col = mix(uDim * 1.5, uLunar, 0.3);
  col = mix(col, uDim * 1.6, clamp(deep, 0.0, 1.0) * 0.75);
  col = mix(col, uLight * 1.1, clamp(lit, 0.0, 1.0));
  col += uLight * band * 0.3;
  vColor = col;

  float f = facing(position);
  // Les aigus de la musique font scintiller un peu plus les particules
  float alpha = 0.36 * twinkle + band * 0.35 + glow * 0.85 + uEnergy * 0.06 + uAudio.z * 0.15 * twinkle;
  alpha *= mix(0.4, 1.0, smoothstep(-0.8, 0.4, f));
  // Le cœur s'efface à mesure que le mycélium grandit autour de lui
  alpha *= uCoreFade;

  float size = uSize * aSize * uPixelRatio * (uCamDist / -mv.z) * (1.0 + glow * 0.6 + band * 0.25);
  // En dessous d'un pixel, on garde un pixel mais on baisse l'opacité (pas de scintillement)
  vAlpha = alpha * min(size, 1.0);
  gl_PointSize = clamp(size, 1.0, 36.0 * uPixelRatio);
}
`;

export const pointFragment = /* glsl */ `
uniform float uReveal;
varying vec3 vColor;
varying float vAlpha;

void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float d2 = dot(c, c);
  if (d2 > 1.0) discard;
  // Un cœur net + un halo doux : c'est ce qui donne l'impression de lumière sans post-traitement
  float light = exp(-d2 * 22.0) + exp(-d2 * 4.5) * 0.5;
  gl_FragColor = vec4(vColor, light * vAlpha * uReveal);
  #include <colorspace_fragment>
}
`;

export const filamentVertex = /* glsl */ `
${HEADER}
uniform float uFilament;
varying vec3 vColor;
varying float vAlpha;

void main() {
  vec4 world = modelMatrix * vec4(corePosition(position), 1.0);
  float glow, lit, deep;
  karmaForces(world.xyz, 1.0, glow, lit, deep);
  gl_Position = projectionMatrix * viewMatrix * world;

  float band = energyBand(position);
  vColor = mix(mix(uLunar, uDim * 1.4, 0.5), uLight * 1.1, clamp(lit + band * 0.5, 0.0, 1.0));
  float alpha = 0.045 + band * 0.14 + glow * 0.5 + uEnergy * 0.04 + uAudio.y * 0.04;
  vAlpha = alpha * mix(0.3, 1.0, smoothstep(-0.8, 0.4, facing(position))) * uFilament * uCoreFade;
}
`;

export const lineFragment = /* glsl */ `
uniform float uReveal;
varying vec3 vColor;
varying float vAlpha;

void main() {
  gl_FragColor = vec4(vColor, vAlpha * uReveal);
  #include <colorspace_fragment>
}
`;

export const dustVertex = /* glsl */ `
${NOISE + UNIFORMS + FORCES}
uniform float uSize;
attribute float aSeed;
attribute float aSize;
varying vec3 vColor;
varying float vAlpha;

void main() {
  vec3 p = position;
  float t = uTime;
  vec3 q = p * 0.12;
  p += vec3(
    snoise(q + vec3(t * 0.02, 0.0, 0.0)),
    snoise(q + vec3(0.0, t * 0.02, 7.0)),
    snoise(q + vec3(3.0, 0.0, t * 0.02))
  ) * 0.9;

  vec4 world = modelMatrix * vec4(p, 1.0);
  float glow, lit, deep;
  karmaForces(world.xyz, 0.7, glow, lit, deep);
  vec4 mv = viewMatrix * world;
  gl_Position = projectionMatrix * mv;

  float twinkle = 0.5 + 0.5 * sin(t * (0.3 + aSeed * 1.3) + aSeed * 91.0);
  vec3 col = aSeed > 0.55 ? mix(uDim * 1.6, uLunar, 0.35) : uLunar;
  col = mix(col, uLight, clamp(lit, 0.0, 1.0));
  vColor = col;

  // Les grains trop proches de la caméra s'effacent (sinon ils deviennent de grosses taches)
  float nearFade = smoothstep(1.5, 5.0, -mv.z);
  float size = uSize * aSize * uPixelRatio * (uCamDist / -mv.z);
  vAlpha = (0.12 + 0.12 * twinkle + glow * 0.7) * nearFade * min(size, 1.0);
  gl_PointSize = clamp(size, 1.0, 5.0 * uPixelRatio);
}
`;

/* Fond : nébuleuse très discrète + lueur derrière l'entité + vignettage. Un seul triangle plein écran. */
export const nebulaVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.999, 1.0);
}
`;

export const nebulaFragment = /* glsl */ `
uniform float uTime;
uniform float uBreath;
uniform float uEnergy;
uniform float uAspect;
uniform vec2 uCenter;
uniform vec3 uVoid;
uniform vec3 uDim;
uniform vec3 uLight;
uniform vec3 uLunar;
uniform float uReveal;
varying vec2 vUv;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
  float t = uTime * 0.012;
  float n = fbm(p * 1.5 + vec2(t, -t * 0.6) + fbm(p * 0.7 - t) * 0.9);

  vec2 c = (vUv - uCenter) * vec2(uAspect, 1.0);
  float r = length(c);
  float edge = length(p);

  vec3 col = uVoid;
  col += uDim * smoothstep(0.42, 0.9, n) * 0.012 * (1.0 - smoothstep(0.3, 1.2, edge) * 0.5);
  col += uLunar * pow(n, 7.0) * 0.004;
  // Lueur derrière l'entité : elle respire avec elle et s'intensifie avec l'énergie
  // (valeurs linéaires : 0.007 devient déjà une lueur visible une fois converti pour l'écran)
  float halo = exp(-r * r * 6.0) * (0.007 + uEnergy * 0.008) * uBreath * uReveal;
  col += mix(uDim, uLight, 0.4) * halo;
  col *= 1.0 - smoothstep(0.55, 1.3, edge) * 0.55;

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  // Léger grain : évite les bandes visibles dans les dégradés très sombres
  gl_FragColor.rgb += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) / 2048.0;
}
`;
