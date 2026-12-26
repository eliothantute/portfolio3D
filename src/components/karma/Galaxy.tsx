import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import galaxyUrl from '../../assets/need_some_space.glb?url';
import type { KarmaEngine } from './KarmaEngine';
import { CLASSIC_DECOR } from './Nebulae';

/**
 * La galaxie : « Need some space? » de Loïc Norgeot (Sketchfab, CC BY 4.0).
 *
 * Rendu calqué sur celui de Sketchfab (image officielle du modèle) :
 * - des points ronds, doux et semi-transparents qui s'additionnent (le voile bleuté des bras),
 *   et non les carrés opaques du matériau par défaut de Three.js (effet « pixelisé ») ;
 * - les couleurs du fichier lues telles quelles (orangé au cœur, bleu sur les bras) : Three.js les
 *   considère par défaut comme « linéaires » et les éclaircit, ce qui les délave en blanc ;
 * - la seule modification : autour de la structure, moins d'étoiles et plus transparentes (contraste).
 *
 * Mise en place : son cœur (mesuré dans le fichier, GALAXY_CORE) est amené à l'origine, où pousse
 * le mycélium, et elle est agrandie uniformément (GALAXY_SCALE).
 */
const GALAXY_CORE = new THREE.Vector3(1.445, 1.446, -1.374);
export const GALAXY_SCALE = 14;
/** Rayon contenant 99 % des étoiles, une fois agrandie (unités monde) */
export const GALAXY_RADIUS = 1.9 * GALAXY_SCALE;

const galaxyVertex = /* glsl */ `
uniform float uPixelRatio;
uniform float uClear;
uniform float uReveal;
uniform float uShare;
attribute vec4 aColor;
attribute float aSeed;
varying vec3 vColor;
varying float vAlpha;

void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;

  // Contraste autour de la structure : moins d'étoiles (on en retire une partie) et plus transparentes
  float away = smoothstep(uClear, uClear * 2.4, length(position));
  float keep = step(aSeed, mix(0.3, 1.0, away)) * step(aSeed, uShare);

  // Couleurs du fichier affichées telles quelles (on annule la conversion faite à la sortie)
  vColor = pow(aColor.rgb, vec3(2.2));

  float depth = -mv.z;
  float size = clamp(3.2 * 42.0 / depth, 2.0, 9.0) * uPixelRatio;
  vAlpha = keep * mix(0.12, 0.55, away) * smoothstep(0.3, 2.0, depth);
  // Vue de loin, les points s'empilent : on les adoucit pour garder la spirale lisible (pas une boule blanche)
  vAlpha *= mix(1.0, 0.4, smoothstep(50.0, 220.0, depth));
  // Pendant la citation d'ouverture, la galaxie n'est pas encore là ; elle apparaît avec le voyage
  vAlpha *= uReveal;
  gl_PointSize = size;
}
`;

/** Point doux : cœur lumineux + léger halo, bord invisible (aucun carré) */
const softFragment = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;

void main() {
  float d2 = dot(gl_PointCoord * 2.0 - 1.0, gl_PointCoord * 2.0 - 1.0);
  if (d2 > 1.0) discard;
  float light = exp(-d2 * 7.0) + exp(-d2 * 2.5) * 0.15;
  gl_FragColor = vec4(vColor, light * vAlpha);
  #include <colorspace_fragment>
}
`;

/**
 * Gaz stellaire : la même galaxie, mais rendue en nuages. Un petit échantillon des points devient de grands
 * sprites aux contours irréguliers (bruit), teintés par la couleur du fichier : orangé au cœur, bleu sur les
 * bras. Ils s'effacent quand on s'approche (relativement à la vue principale) : de près, rien ne voile l'image.
 */
const gasVertex = /* glsl */ `
uniform float uPixelRatio;
uniform float uReveal;
uniform float uClear;
uniform float uCamDist;
uniform float uHome;
attribute vec4 aColor;
attribute float aSeed;
varying vec3 vColor;
varying float vAlpha;
varying float vSeed;

void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float depth = -mv.z;
  float r = length(position.xz) / ${(1.9 * 14).toFixed(2)};
  float keep = step(aSeed, 0.035);
  float away = smoothstep(uClear, uClear * 2.4, length(position));
  float far = smoothstep(0.62 * uHome, 1.5 * uHome, uCamDist);
  vColor = mix(pow(aColor.rgb, vec3(2.2)), vec3(0.4, 0.5, 1.0), 0.3);
  float size = 3.4 + 3.6 * fract(aSeed * 91.7);
  vAlpha = keep * (0.028 + 0.05 * exp(-r * r * 6.0)) * (0.45 + 0.55 * away) * far * uReveal * smoothstep(0.5, 3.0, depth);
  vSeed = aSeed * 100.0;
  gl_PointSize = clamp(size * 690.0 * uPixelRatio / depth, 2.0, 150.0 * uPixelRatio);
  if (vAlpha < 0.0004) {
    gl_Position = vec4(3.0, 3.0, 3.0, 1.0);
    gl_PointSize = 0.0;
  }
}
`;
const gasFragment = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
varying float vSeed;
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  float d2 = dot(uv, uv);
  if (d2 > 1.0) discard;
  float c = cos(vSeed);
  float s = sin(vSeed);
  vec2 p = mat2(c, -s, s, c) * uv * 2.4 + vSeed;
  float cloud = 0.55 * n2(p) + 0.3 * n2(p * 2.1 + 7.0) + 0.15 * n2(p * 4.3 + 3.0);
  float f = exp(-d2 * 2.4) * smoothstep(0.18, 0.85, cloud) * (1.0 - smoothstep(0.6, 1.0, sqrt(d2)));
  gl_FragColor = vec4(vColor, f * vAlpha);
  #include <colorspace_fragment>
}
`;

const mulberry32 = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export const Galaxy: React.FC<{ engine: KarmaEngine; /** Distance de la vue principale (le gaz s'estompe en deçà) */ home?: number }> = ({ engine, home = 30 }) => {
  const gltf = useGLTF(galaxyUrl);
  const spin = useRef<THREE.Group>(null);

  const geometry = useMemo(() => {
    let source: THREE.Points | null = null;
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((o) => {
      if (!source && (o as THREE.Points).isPoints) source = o as THREE.Points;
    });
    if (!source) return null;
    const points = source as THREE.Points;
    const g = points.geometry.clone();
    g.applyMatrix4(points.matrixWorld);
    g.translate(-GALAXY_CORE.x, -GALAXY_CORE.y, -GALAXY_CORE.z);
    g.scale(GALAXY_SCALE, GALAXY_SCALE, GALAXY_SCALE);
    const color = g.getAttribute('color');
    if (color) {
      g.setAttribute('aColor', color);
      g.deleteAttribute('color');
    }
    const rand = mulberry32(42);
    g.setAttribute('aSeed', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count).map(() => rand()), 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), GALAXY_RADIUS * 1.6);
    return g;
  }, [gltf]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uPixelRatio: engine.uniforms.uPixelRatio, uClear: { value: 3 }, uReveal: engine.uniforms.uReveal, uShare: { value: CLASSIC_DECOR ? 1 : 0.1 } },
        vertexShader: galaxyVertex,
        fragmentShader: softFragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [engine],
  );

  const gasMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uPixelRatio: engine.uniforms.uPixelRatio,
          uReveal: engine.uniforms.uReveal,
          uCamDist: engine.uniforms.uCamDist,
          uClear: { value: 3 },
          uHome: { value: home },
        },
        vertexShader: gasVertex,
        fragmentShader: gasFragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [engine],
  );

  useFrame(() => {
    // La galaxie tourne sur elle-même, très lentement
    if (spin.current) spin.current.rotation.y = -engine.time * 0.006;
    // La zone éclaircie suit la taille de la structure
    const clear = Math.max(2.6, engine.networkRadius * 1.1);
    material.uniforms.uClear.value = clear;
    gasMaterial.uniforms.uClear.value = clear;
    gasMaterial.uniforms.uHome.value = home;
  });

  useEffect(
    () => () => {
      geometry?.dispose();
      material.dispose();
      gasMaterial.dispose();
    },
    [geometry, material, gasMaterial],
  );

  if (!geometry) return null;
  return (
    <group ref={spin}>
      {!CLASSIC_DECOR && <points geometry={geometry} material={gasMaterial} frustumCulled={false} renderOrder={-0.4} />}
      <points geometry={geometry} material={material} frustumCulled={false} />
    </group>
  );
};

/**
 * Le ciel profond, pour se sentir dans l'espace dès l'ouverture :
 * - une voûte de milliers d'étoiles lointaines, dont beaucoup se pressent le long d'une bande
 *   (comme la Voie lactée vue de la Terre) ;
 * - des étoiles proches, réparties autour de la galaxie : pendant la plongée elles défilent
 *   (parallaxe), ce qui donne la sensation de voyager ;
 * - une bande laiteuse de nuages et de poussières, très discrète, derrière tout le reste.
 * Les étoiles scintillent doucement.
 */
const BAND_NORMAL = new THREE.Vector3(0.8, 0.25, -0.55).normalize();

const starVertex = /* glsl */ `
uniform float uPixelRatio;
uniform float uTime;
uniform float uReveal;
attribute vec3 aColor;
attribute float aSize;
attribute float aSeed;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float depth = -mv.z;
  // Les étoiles proches grossissent quand on s'en approche ; les lointaines gardent leur taille
  float size = aSize * clamp(160.0 / depth, 1.0, 2.8);
  float twinkle = 0.7 + 0.3 * sin(uTime * (0.5 + aSeed * 2.2) + aSeed * 40.0);
  vColor = pow(aColor, vec3(2.2));
  // Avant l'apparition de l'univers, seuls quelques astres (les plus éclatants) brillent déjà
  float few = step(4.8, aSize) * step(aSeed, 0.4);
  vAlpha = twinkle * smoothstep(6.0, 30.0, depth) * mix(few * 1.4, 1.0, uReveal);
  gl_PointSize = max(size, 1.0) * uPixelRatio;
}
`;
const starFragment = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
void main() {
  float d2 = dot(gl_PointCoord * 2.0 - 1.0, gl_PointCoord * 2.0 - 1.0);
  if (d2 > 1.0) discard;
  float light = exp(-d2 * 10.0) + exp(-d2 * 3.0) * 0.22;
  gl_FragColor = vec4(vColor, light * vAlpha);
  #include <colorspace_fragment>
}
`;

const skyVertex = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
const skyFragment = /* glsl */ `
uniform vec3 uBandNormal;
uniform float uReveal;
uniform vec3 uLunar;
uniform vec3 uDim;
uniform float uTime;
varying vec3 vDir;

float hash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
float fbm3(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise3(p);
    p = p * 2.07 + vec3(3.1, 1.7, 5.3);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec3 dir = normalize(vDir);
  float b = dot(dir, uBandNormal);
  float wide = exp(-b * b * 14.0);
  float core = exp(-b * b * 70.0);
  float clouds = fbm3(dir * 3.2);
  float detail = fbm3(dir * 9.0 + 4.0);
  float light = wide * smoothstep(0.3, 0.8, clouds) * 0.6 + core * (0.35 + detail * 0.9);
  // Lignes de poussière sombre au milieu de la bande
  float lanes = smoothstep(0.5, 0.68, fbm3(dir * 6.0 + 9.0)) * core;
  light *= 1.0 - lanes * 0.75;
  vec3 col = mix(uDim, uLunar, detail) * light * 0.0065 * uReveal;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  // Léger grain : pas de bandes visibles dans un dégradé si sombre
  gl_FragColor.rgb += (hash3(vec3(gl_FragCoord.xy, fract(uTime))) - 0.5) / 512.0;
}
`;

/** Une direction au hasard ; `band` : resserrée autour de la bande laiteuse */
const randomDirection = (rand: () => number, band: boolean) => {
  if (!band) {
    const z = rand() * 2 - 1;
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(1 - z * z);
    return new THREE.Vector3(r * Math.cos(a), z, r * Math.sin(a));
  }
  const u = new THREE.Vector3(0, 1, 0).cross(BAND_NORMAL).normalize();
  const v = BAND_NORMAL.clone().cross(u);
  const a = rand() * Math.PI * 2;
  // Écart gaussien de part et d'autre de la bande
  const g = Math.sqrt(-2 * Math.log(Math.max(1e-6, rand()))) * Math.cos(rand() * Math.PI * 2) * 0.11;
  return u.multiplyScalar(Math.cos(a)).add(v.multiplyScalar(Math.sin(a))).addScaledVector(BAND_NORMAL, g).normalize();
};

const TONES = [
  [0.62, 0.74, 1.0],
  [0.85, 0.9, 1.0],
  [1.0, 1.0, 1.0],
  [1.0, 0.78, 0.55],
];

const buildStars = (count: number, near: number) => {
  const rand = mulberry32(7);
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const size = new Float32Array(count);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const isNear = i < near;
    const dir = randomDirection(rand, !isNear && rand() < 0.5);
    // Proches : entre 45 et 420 unités du cœur (hors de la galaxie) ; lointaines : sur la voûte
    const dist = isNear ? 45 + Math.pow(rand(), 1.4) * 375 : 1400 + rand() * 900;
    pos.set([dir.x * dist, dir.y * dist, dir.z * dist], i * 3);
    const t = rand();
    const tone = TONES[t < 0.45 ? 0 : t < 0.78 ? 1 : t < 0.93 ? 2 : 3];
    const bright = rand();
    const b = isNear ? 0.55 + bright * 0.45 : 0.25 + bright * bright * 0.75;
    col.set([tone[0] * b, tone[1] * b, tone[2] * b], i * 3);
    // Quelques étoiles éclatantes, beaucoup de minuscules
    const big = rand() < (isNear ? 0.05 : 0.02);
    size[i] = big ? 5 + rand() * 5 : isNear ? 1.8 + rand() * 1.6 : 1.2 + rand() * 1.4;
    seed[i] = rand();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2400);
  return g;
};

export const Starfield: React.FC<{ engine: KarmaEngine; count?: number; near?: number }> = ({
  engine,
  count = 9000,
  near = 1600,
}) => {
  const { camera } = useThree();
  const sky = useRef<THREE.Mesh>(null);
  const spin = useRef<THREE.Group>(null);
  const geometry = useMemo(() => buildStars(count, near), [count, near]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uPixelRatio: engine.uniforms.uPixelRatio, uTime: engine.uniforms.uTime, uReveal: engine.uniforms.uReveal },
        vertexShader: starVertex,
        fragmentShader: starFragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [engine],
  );

  const skyMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uBandNormal: { value: BAND_NORMAL },
          uLunar: engine.uniforms.uLunar,
          uDim: engine.uniforms.uDim,
          uTime: engine.uniforms.uTime,
          uReveal: engine.uniforms.uReveal,
        },
        vertexShader: skyVertex,
        fragmentShader: skyFragment,
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
      }),
    [engine],
  );

  // La voûte suit la caméra : elle est à l'infini
  useFrame((_, delta) => {
    sky.current?.position.copy(camera.position);
    // Le ciel tourne lentement sur lui-même : l'espace est vivant dès la première image
    // (plus vite pendant la citation, où ces quelques astres sont seuls à l'écran)
    if (spin.current) spin.current.rotation.y += delta * (0.012 + (1 - engine.uniforms.uReveal.value) * 0.05);
  });

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
      skyMaterial.dispose();
    },
    [geometry, material, skyMaterial],
  );

  return (
    <>
      <mesh ref={sky} material={skyMaterial} frustumCulled={false} renderOrder={-0.5}>
        <sphereGeometry args={[3000, 48, 24]} />
      </mesh>
      <group ref={spin}>
        <points geometry={geometry} material={material} frustumCulled={false} />
      </group>
    </>
  );
};

useGLTF.preload(galaxyUrl);

/**
 * Halo au cœur : un grand disque de lumière toujours tourné vers la caméra (« billboard »),
 * qui respire avec l'univers et s'intensifie quand il est perturbé. Le bloom l'adoucit encore.
 */
const haloVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
const haloFragment = /* glsl */ `
uniform float uIntensity;
uniform vec3 uLight;
uniform vec3 uDim;
varying vec2 vUv;
void main() {
  float r = length(vUv - 0.5) * 2.0;
  if (r > 1.0) discard;
  float glow = exp(-r * r * 4.0) * 0.6 + exp(-r * r * 22.0) * 0.4;
  vec3 col = mix(uLight * 1.2, uDim * 1.4, smoothstep(0.0, 0.8, r));
  gl_FragColor = vec4(col, glow * uIntensity * (1.0 - r));
  #include <colorspace_fragment>
}
`;

export const CoreHalo: React.FC<{ engine: KarmaEngine }> = ({ engine }) => {
  const mesh = useRef<THREE.Mesh>(null);
  const { camera } = useThree();
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uIntensity: { value: 0.1 }, uLight: engine.uniforms.uLight, uDim: engine.uniforms.uDim },
        vertexShader: haloVertex,
        fragmentShader: haloFragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [engine],
  );

  useFrame(() => {
    const m = mesh.current;
    if (!m) return;
    m.quaternion.copy(camera.quaternion);
    m.scale.setScalar(Math.max(8, engine.networkRadius * 3.4));
    material.uniforms.uIntensity.value =
      (0.09 + engine.energy * 0.14 + engine.uniforms.uAudio.value.w * 0.06) * engine.uniforms.uBreath.value * engine.uniforms.uReveal.value;
  });

  useEffect(() => () => material.dispose(), [material]);

  return (
    <mesh ref={mesh} material={material} frustumCulled={false}>
      <planeGeometry args={[1, 1]} />
    </mesh>
  );
};
