import * as THREE from 'three';

// Fini « marbre poli » partagé par la statue et les poissons : même texture de scan, même brillance,
// mêmes éclats. Modifier un réglage ici change les deux à la fois.

const FINISH = {
  roughness: 0.34, // peau lisse : rugosité faible et uniforme
  clearcoat: 0.35, // vernis transparent, comme une pierre polie
  clearcoatRoughness: 0.12,
  selfLight: 0.35, // part d'auto-éclairage du scan d'origine (75 % dans le modèle Sketchfab)
};

/**
 * Crée un MeshPhysicalMaterial (matériau standard + vernis) à partir du matériau du scan,
 * avec le fini marbre poli. La texture de couleur est conservée telle quelle.
 */
export const createPolishedMarble = (source: THREE.Material) => {
  const material = new THREE.MeshPhysicalMaterial();
  if (source instanceof THREE.MeshStandardMaterial) THREE.MeshStandardMaterial.prototype.copy.call(material, source);
  // L'émission du scan est remplacée par l'auto-éclairage du shader (voir injectMarble)
  material.emissive.set(0, 0, 0);
  material.emissiveMap = null;
  material.emissiveIntensity = 0;
  // La carte de rugosité du scan créait des zones mates irrégulières : rugosité uniforme
  material.roughnessMap = null;
  material.metalnessMap = null;
  material.roughness = FINISH.roughness;
  material.metalness = 0;
  material.clearcoat = FINISH.clearcoat;
  material.clearcoatRoughness = FINISH.clearcoatRoughness;
  return material;
};

/**
 * Ajoute au shader : l'auto-éclairage partiel et les éclats scintillants.
 * À appeler APRÈS injectWater (on réutilise vWaterWorld, uWaterTime et haloAmount).
 */
export const injectMarble = (shader: THREE.WebGLProgramParametersWithUniforms) => {
  shader.fragmentShader = shader.fragmentShader
    // Auto-éclairage : une part de la couleur finale (texture × teinte) éclaire la pierre elle-même.
    // La couleur du scan reste fidèle, et un poisson coloré garde sa couleur vive.
    .replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
totalEmissiveRadiance += diffuseColor.rgb * ${FINISH.selfLight.toFixed(2)};`
    )
    // Éclats scintillants : l'espace est découpé en petites cases (≈ 2 cm) ; quelques-unes au hasard
    // s'allument très brièvement, chacune à son rythme (toutes les 5 à 18 s environ),
    // surtout là où le marbre est bien éclairé par le halo.
    .replace(
      '#include <aomap_fragment>',
      `#include <aomap_fragment>
{
  vec3 sp = vWaterWorld * 48.0;
  vec3 cell = floor(sp);
  float h1 = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  float h2 = fract(sin(dot(cell, vec3(39.346, 11.135, 83.155))) * 24634.6345);
  float chosen = step(0.97, h1);
  float flash = pow(max(sin(uWaterTime * (0.35 + h2 * 0.9) + h1 * 62.8), 0.0), 120.0);
  float point = smoothstep(0.32, 0.0, length(fract(sp) - 0.5));
  float lit = (0.25 + 0.75 * haloAmount(vWaterWorld)) * smoothstep(0.02, 0.25, dot(reflectedLight.directDiffuse, vec3(0.333)));
  reflectedLight.directSpecular += vec3(1.0, 0.97, 0.9) * point * chosen * flash * lit * 9.0;
}`
    );
};

/**
 * Le même marbre, hors de l'eau (statue de la Murmuration) : injectMarble a besoin de trois choses
 * que fournit d'habitude injectWater — la position du point (vWaterWorld), l'horloge (uWaterTime)
 * et le faisceau de lumière (haloAmount). On les déclare ici, sans eau : plein éclairage partout.
 */
export const injectMarbleDry = (shader: THREE.WebGLProgramParametersWithUniforms, time: { value: number }) => {
  shader.uniforms.uWaterTime = time;
  shader.vertexShader =
    'varying vec3 vWaterWorld;\n' +
    shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
vWaterWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`
    );
  shader.fragmentShader =
    'varying vec3 vWaterWorld;\nuniform float uWaterTime;\nfloat haloAmount(vec3 p) { return 1.0; }\n' + shader.fragmentShader;
  injectMarble(shader);
};
