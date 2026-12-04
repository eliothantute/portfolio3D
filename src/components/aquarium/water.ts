import * as THREE from 'three';
import { BUST, TANK } from './aquariumConfig';

// Eau « procédurale » : tout est calculé dans les shaders, sans texture.
// - `waterHeight` décrit les vagues de la surface (somme de sinusoïdes de directions différentes) ;
//   la même fonction GLSL sert à la surface ET aux matériaux, donc la ligne d'eau sur la statue
//   suit exactement les vagues.
// - `injectWater` s'ajoute aux matériaux Three.js existants via `onBeforeCompile` :
//   caustiques, teinte de l'eau sous la surface, marbre sec au-dessus, bande mouillée et ménisque.

/**
 * Le « halo » : le faisceau de soleil qui traverse la surface et descend en biais à travers la statue.
 * C'est un cône : `origin` = point d'entrée dans l'eau, `dir` = direction de la lumière,
 * rayon `r0` à la surface et `r1` au fond (la lumière s'élargit en descendant).
 * La lumière zénithale (TopLight) et le cône visible (LightHalo) utilisent exactement ces valeurs.
 */
const LIGHT_FROM = new THREE.Vector3(BUST.x - 2.6, 8, BUST.z + 1.8);
const LIGHT_TO = new THREE.Vector3(BUST.x - 0.1, TANK.sandY, BUST.z);
const haloDir = LIGHT_TO.clone().sub(LIGHT_FROM).normalize();
const haloOrigin = LIGHT_FROM.clone().addScaledVector(haloDir, (LIGHT_FROM.y - TANK.surfaceY) / -haloDir.y);
export const HALO = {
  lightFrom: LIGHT_FROM,
  lightTo: LIGHT_TO,
  origin: haloOrigin,
  dir: haloDir,
  r0: 1.15,
  r1: 2.3,
  length: (TANK.surfaceY - TANK.sandY) / -haloDir.y,
};

/** Uniforms partagés par tous les matériaux « aquatiques » (mis à jour une fois par image). */
export const waterUniforms = {
  uWaterTime: { value: 0 },
  uWaterLevel: { value: TANK.surfaceY },
  uHaloOrigin: { value: HALO.origin },
  uHaloDir: { value: HALO.dir },
  uHaloR0: { value: HALO.r0 },
  uHaloR1: { value: HALO.r1 },
  uHaloLength: { value: HALO.length },
};

/** Motif des caustiques (lignes lumineuses de l'eau), partagé avec la statue de la Murmuration. */
export const CAUSTIC_GLSL = `
// Une couche de lignes lumineuses : des ondes sinusoïdales déformées, dont on garde les zéros
float causticLayer(vec2 p, float t) {
  vec2 w = p + vec2(sin(p.y * 1.3 + t), cos(p.x * 1.1 - t * 0.8)) * 0.8;
  float a = sin(w.x * 2.0 + t * 0.6) + sin(w.y * 2.0 - t * 0.5);
  return pow(1.0 - min(abs(a) * 0.5, 1.0), 9.0);
}
`;

export const WATER_GLSL = `
uniform float uWaterTime;
uniform float uWaterLevel;
uniform vec3 uHaloOrigin;
uniform vec3 uHaloDir;
uniform float uHaloR0;
uniform float uHaloR1;
uniform float uHaloLength;
// 1 dans le faisceau de lumière, 0 en dehors (bords très doux) ; au-dessus de l'eau : plein soleil
float haloAmount(vec3 p) {
  vec3 v = p - uHaloOrigin;
  float a = dot(v, uHaloDir);
  if (a < 0.0) return 1.0;
  float r = mix(uHaloR0, uHaloR1, clamp(a / uHaloLength, 0.0, 1.0));
  float d = length(v - uHaloDir * a);
  return 1.0 - smoothstep(r * 0.45, r * 1.25, d);
}
// Hauteur des vagues (quelques millimètres à l'échelle de la statue)
float waterHeight(vec2 p, float t) {
  float h = sin(p.x * 1.7 + t * 1.1) * 0.012;
  h += sin(p.y * 2.3 - t * 0.9 + p.x * 0.6) * 0.009;
  h += sin((p.x + p.y) * 4.1 + t * 1.9) * 0.004;
  h += sin((p.x * 0.7 - p.y) * 6.3 - t * 2.4) * 0.0025;
  return h;
}
${CAUSTIC_GLSL}`;

type WaterOptions = {
  /** Intensité des caustiques (0 = aucune). */
  caustics: number;
  /** Taille des mailles lumineuses. */
  scale?: number;
  /** true si l'objet traverse la surface (statue) : partie sèche au-dessus de l'eau. */
  waterline?: boolean;
};

export const injectWater = (
  shader: THREE.WebGLProgramParametersWithUniforms,
  { caustics, scale = 1.6, waterline = false }: WaterOptions
) => {
  Object.assign(shader.uniforms, waterUniforms);

  shader.vertexShader =
    'varying vec3 vWaterWorld;\nvarying float vWaterUp;\n' +
    shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
vWaterWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
vWaterUp = normalize(mat3(modelMatrix) * objectNormal).y;`
    );

  // `d` = distance verticale à la surface (négative sous l'eau) ; `under` vaut 1 sous l'eau, 0 au-dessus
  const submersion = waterline
    ? `float d = vWaterWorld.y - (uWaterLevel + waterHeight(vWaterWorld.xz, uWaterTime));
       float under = 1.0 - smoothstep(-0.003, 0.003, d);`
    : `float d = vWaterWorld.y - uWaterLevel;
       float under = 1.0;`;

  shader.fragmentShader =
    'varying vec3 vWaterWorld;\nvarying float vWaterUp;\n' +
    WATER_GLSL +
    shader.fragmentShader
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
float waterCaustic = 0.0;
{
  ${submersion}
  // Caustiques projetées depuis la surface, seulement sous l'eau, plus fortes près de la surface
  vec2 cp = vWaterWorld.xz * ${scale.toFixed(2)} + vWaterWorld.y * vec2(0.22, 0.12);
  float c = causticLayer(cp, uWaterTime * 0.9) * 0.65
          + causticLayer(cp * 1.7 + 3.1, uWaterTime * 1.25) * 0.45;
  float facing = 0.3 + 0.7 * max(vWaterUp, 0.0);
  float depthFade = smoothstep(-2.4, 0.0, d);
  waterCaustic = c * facing * depthFade * under * ${caustics.toFixed(3)};
  // Un léger reste en émission, pour que les reflets restent perceptibles dans la pénombre
  totalEmissiveRadiance += vec3(0.82, 0.92, 1.0) * waterCaustic * 0.15;
}`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
// Les caustiques modulent la lumière directe : elles disparaissent naturellement dans les ombres
reflectedLight.directDiffuse *= 1.0 + waterCaustic * 2.2;
reflectedLight.directSpecular *= 1.0 + waterCaustic * 3.0;
{
  // Halo sous-marin : plein éclairage dans le faisceau, pénombre en dehors,
  // et la lumière s'éteint doucement avec la profondeur (l'eau l'absorbe)
  float halo = haloAmount(vWaterWorld);
  float depthLight = mix(0.55, 1.12, smoothstep(${(TANK.sandY - 0.2).toFixed(2)}, ${TANK.surfaceY.toFixed(2)}, vWaterWorld.y));
  reflectedLight.directDiffuse *= (0.5 + 0.7 * halo) * depthLight;
  reflectedLight.directSpecular *= (0.35 + 1.0 * halo) * depthLight;
  reflectedLight.indirectDiffuse *= (0.8 + 0.35 * halo) * mix(0.75, 1.05, depthLight - 0.1);
}`
      )
      .replace(
        '#include <fog_fragment>',
        `{
  ${submersion}
  // Sous l'eau : l'eau absorbe un peu le rouge (teinte froide) et diffuse la lumière avec la profondeur
  float depthBelow = clamp(-d, 0.0, 3.0);
  vec3 wet = gl_FragColor.rgb * vec3(0.9, 0.95, 1.0);
  wet = mix(wet, vec3(0.80, 0.86, 0.93), 0.04 + depthBelow * 0.035);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, wet, under);
  ${
    waterline
      ? `// Au-dessus : marbre sec, un peu plus lumineux ; juste au-dessus de l'eau, bande mouillée plus sombre
  float band = 0.035 + 0.012 * sin(vWaterWorld.x * 23.0 + vWaterWorld.z * 17.0);
  float wetBand = (1.0 - under) * (1.0 - smoothstep(0.0, band, d));
  gl_FragColor.rgb *= (1.0 + 0.05 * (1.0 - under)) * (1.0 - wetBand * 0.16);
  // Ménisque : fin liseré lumineux là où l'eau touche le marbre
  gl_FragColor.rgb += vec3(0.9, 0.95, 1.0) * exp(-abs(d) * 260.0) * 0.32;`
      : ''
  }
}
#include <fog_fragment>`
      );
};
