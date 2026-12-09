import React, { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import asteroidUrl from '../../assets/karma/asteroid.glb?url';
import type { KarmaEngine } from './KarmaEngine';
import type { WordNode } from './useUniverse';
import { starTint } from './WordNodes';

/**
 * Le noyau de chaque étoile : un astéroïde (« Asteroid » de kayra23, Sketchfab, CC BY-SA 4.0 ;
 * textures réduites à 1024 px pour le web), qui tourne lentement sur lui-même.
 *
 * Rendu : la roche est éclairée par le cœur du mycélium (au centre de l'univers), ses creux rougeoient
 * dans la teinte de l'étoile comme une matière en fusion, et son contour s'embrase (lumière rasante).
 * Le halo de l'étoile (WordNodes) se superpose à elle : un astre incandescent, avec sa roche visible.
 */
const vertex = /* glsl */ `
attribute vec3 aTint;
varying vec3 vNormal;
varying vec3 vWorld;
varying vec2 vUv;
varying vec3 vTint;

void main() {
  vUv = uv;
  vTint = aTint;
  mat4 m = modelMatrix * instanceMatrix;
  vec4 world = m * vec4(position, 1.0);
  vWorld = world.xyz;
  vNormal = normalize(mat3(m) * normal);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const fragment = /* glsl */ `
uniform sampler2D uMap;
uniform float uTime;
varying vec3 vNormal;
varying vec3 vWorld;
varying vec2 vUv;
varying vec3 vTint;

void main() {
  vec3 albedo = texture2D(uMap, vUv).rgb;
  vec3 n = normalize(vNormal);
  vec3 v = normalize(cameraPosition - vWorld);
  // La lumière vient du cœur, au centre de l'univers
  vec3 l = normalize(-vWorld);
  float diffuse = max(dot(n, l), 0.0);
  float wrap = dot(n, l) * 0.5 + 0.5;
  float rim = pow(1.0 - max(dot(n, v), 0.0), 2.4);
  float lum = dot(albedo, vec3(0.299, 0.587, 0.114));
  // Les creux (zones sombres de la roche) rougeoient, et palpitent doucement
  float cracks = smoothstep(0.32, 0.04, lum) * (0.75 + 0.25 * sin(uTime * 1.3 + vWorld.x * 9.0));

  // Contraste de la roche renforcé (relief lisible), éclairage du cœur, creux en fusion, contour embrasé
  vec3 rock = pow(albedo, vec3(1.25)) * 1.6;
  // Lumière d'appoint (la lueur de la galaxie, venue d'en haut) : le relief se lit de tous les côtés
  vec3 l2 = normalize(vec3(0.35, 1.0, 0.25));
  float fill = max(dot(n, l2), 0.0);
  // Un astre brille de lui-même : la roche est lumineuse dans sa teinte, ses creux plus encore
  vec3 col = rock * (0.18 + diffuse * 0.9 + fill * 0.55)
    + rock * vTint * (0.55 + wrap * 0.25)
    + vTint * cracks * 0.7
    + vTint * rim * 1.3;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

/** Taille du noyau dans le monde (diamètre approximatif, en unités) */
const CORE_SIZE = 0.38;

const seedOf = (id: string) => {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
};

export const StarCores: React.FC<{ engine: KarmaEngine; words: WordNode[] }> = ({ engine, words }) => {
  const gltf = useGLTF(asteroidUrl);

  // Géométrie de l'astéroïde, centrée et ramenée à une taille 1 ; sa texture de couleur
  const { geometry, map } = useMemo(() => {
    let mesh: THREE.Mesh | null = null;
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((o) => {
      if (!mesh && (o as THREE.Mesh).isMesh) mesh = o as THREE.Mesh;
    });
    const source = mesh as THREE.Mesh | null;
    const g = (source?.geometry ?? new THREE.IcosahedronGeometry(1, 2)).clone();
    if (source) g.applyMatrix4(source.matrixWorld);
    g.computeBoundingBox();
    const box = g.boundingBox as THREE.Box3;
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    g.translate(-center.x, -center.y, -center.z);
    const s = 1 / Math.max(size.x, size.y, size.z, 1e-6);
    g.scale(s, s, s);
    const m = source?.material as THREE.MeshStandardMaterial | undefined;
    return { geometry: g, map: m?.map ?? null };
  }, [gltf]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uMap: { value: map }, uTime: engine.uniforms.uTime },
        vertexShader: vertex,
        fragmentShader: fragment,
      }),
    [engine, map],
  );

  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(geometry, material, Math.max(1, words.length));
    m.count = words.length;
    m.frustumCulled = false;
    const tint = new Float32Array(Math.max(1, words.length) * 3);
    words.forEach((w, i) => starTint(w.id).toArray(tint, i * 3));
    m.geometry = geometry.clone();
    m.geometry.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 3));
    return m;
  }, [geometry, material, words]);

  const seeds = useMemo(() => words.map((w) => seedOf(w.id)), [words]);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame(() => {
    const t = engine.uniforms.uTime.value;
    words.forEach((w, i) => {
      const seed = seeds[i];
      const [x, y, z] = w.position;
      // Même léger flottement que le halo de l'étoile
      dummy.position.set(x, y + Math.sin(t * 0.6 + x * 2) * 0.04, z);
      dummy.rotation.set(seed * 6.3 + t * (0.05 + seed * 0.06), seed * 3.1 + t * (0.08 + seed * 0.05), seed * 1.7);
      const grow = THREE.MathUtils.smoothstep(t - w.born, 0, 1.6);
      const reveal = engine.uniforms.uReveal.value;
      dummy.scale.setScalar(CORE_SIZE * (w.mine ? 1.15 : 1) * (0.85 + seed * 0.3) * grow * reveal);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });

  useEffect(() => () => mesh.geometry.dispose(), [mesh]);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  if (!words.length) return null;
  return <primitive object={mesh} />;
};

useGLTF.preload(asteroidUrl);
