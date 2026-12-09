import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import galaxyUrl from '../../assets/need_some_space.glb?url';
import type { KarmaEngine } from './KarmaEngine';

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
attribute vec4 aColor;
attribute float aSeed;
varying vec3 vColor;
varying float vAlpha;

void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;

  // Contraste autour de la structure : moins d'étoiles (on en retire une partie) et plus transparentes
  float away = smoothstep(uClear, uClear * 2.4, length(position));
  float keep = step(aSeed, mix(0.3, 1.0, away));

  // Couleurs du fichier affichées telles quelles (on annule la conversion faite à la sortie)
  vColor = pow(aColor.rgb, vec3(2.2));

  float depth = -mv.z;
  float size = clamp(3.2 * 42.0 / depth, 2.0, 9.0) * uPixelRatio;
  vAlpha = keep * mix(0.12, 0.55, away) * smoothstep(0.3, 2.0, depth);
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

const mulberry32 = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export const Galaxy: React.FC<{ engine: KarmaEngine }> = ({ engine }) => {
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
        uniforms: { uPixelRatio: engine.uniforms.uPixelRatio, uClear: { value: 3 } },
        vertexShader: galaxyVertex,
        fragmentShader: softFragment,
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
    material.uniforms.uClear.value = Math.max(2.6, engine.networkRadius * 1.1);
  });

  useEffect(
    () => () => {
      geometry?.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  if (!geometry) return null;
  return (
    <group ref={spin}>
      <points geometry={geometry} material={material} frustumCulled={false} />
    </group>
  );
};

/**
 * Fond d'étoiles brillantes, comme le fond de scène du modèle sur Sketchfab : quelques centaines
 * d'étoiles lointaines (bleu-blanc surtout, quelques orangées), avec un petit halo.
 */
const starVertex = /* glsl */ `
uniform float uPixelRatio;
attribute vec3 aColor;
attribute float aSize;
varying vec3 vColor;
varying float vAlpha;
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  vColor = pow(aColor, vec3(2.2));
  vAlpha = 0.9;
  gl_PointSize = aSize * uPixelRatio;
}
`;
const starFragment = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
void main() {
  float d2 = dot(gl_PointCoord * 2.0 - 1.0, gl_PointCoord * 2.0 - 1.0);
  if (d2 > 1.0) discard;
  float light = exp(-d2 * 14.0) + exp(-d2 * 3.5) * 0.25;
  gl_FragColor = vec4(vColor, light * vAlpha);
  #include <colorspace_fragment>
}
`;

export const Starfield: React.FC<{ engine: KarmaEngine; count?: number }> = ({ engine, count = 420 }) => {
  const geometry = useMemo(() => {
    const rand = mulberry32(7);
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const size = new Float32Array(count);
    const tones = [
      [0.62, 0.74, 1.0],
      [0.85, 0.9, 1.0],
      [1.0, 1.0, 1.0],
      [1.0, 0.72, 0.45],
    ];
    for (let i = 0; i < count; i++) {
      const z = rand() * 2 - 1;
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(1 - z * z);
      const dist = 260 + rand() * 500;
      pos.set([r * Math.cos(a) * dist, z * dist, r * Math.sin(a) * dist], i * 3);
      const t = rand();
      const tone = tones[t < 0.5 ? 0 : t < 0.8 ? 1 : t < 0.92 ? 2 : 3];
      const b = 0.5 + rand() * 0.5;
      col.set([tone[0] * b, tone[1] * b, tone[2] * b], i * 3);
      // Quelques grosses étoiles, beaucoup de petites
      size[i] = rand() < 0.06 ? 7 + rand() * 6 : 2 + rand() * 3;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 800);
    return g;
  }, [count]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uPixelRatio: engine.uniforms.uPixelRatio },
        vertexShader: starVertex,
        fragmentShader: starFragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [engine],
  );

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  return <points geometry={geometry} material={material} frustumCulled={false} />;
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
    material.uniforms.uIntensity.value = (0.09 + engine.energy * 0.14) * engine.uniforms.uBreath.value;
  });

  useEffect(() => () => material.dispose(), [material]);

  return (
    <mesh ref={mesh} material={material} frustumCulled={false}>
      <planeGeometry args={[1, 1]} />
    </mesh>
  );
};
