import React, { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import type { KarmaEngine } from './KarmaEngine';
import type { WordNode } from './useUniverse';

/**
 * Les noms laissés dans l'univers : un point lumineux cerclé (on le distingue des spores du mycélium),
 * qui flotte doucement. À sa naissance, un éclat ; au survol, il grandit et son nom s'affiche.
 * Le vôtre est plus lumineux.
 */
const vertex = /* glsl */ `
uniform float uTime;
uniform float uPixelRatio;
uniform float uCamDist;
uniform float uHover;
uniform vec3 uLight;
uniform vec3 uLunar;
attribute float aMine;
attribute float aBorn;
attribute float aIndex;
varying vec3 vColor;
varying float vAlpha;

void main() {
  vec3 p = position + vec3(0.0, sin(uTime * 0.6 + position.x * 2.0) * 0.04, 0.0);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;

  float age = uTime - aBorn;
  float born = smoothstep(0.0, 1.2, age);
  float flash = step(0.0, age) * exp(-max(age, 0.0) * 0.7);
  float hover = 1.0 - step(0.5, abs(aIndex - uHover));
  float beat = 0.75 + 0.25 * sin(uTime * 1.3 + position.y * 3.0);

  vColor = mix(uLunar * 1.3, uLight * 2.0, aMine) + uLight * (flash * 3.0 + hover * 1.2);
  vAlpha = born * (0.8 * beat + flash + hover * 0.4);
  float size = (8.0 + aMine * 3.0 + hover * 7.0 + flash * 16.0) * uPixelRatio * (uCamDist / -mv.z);
  gl_PointSize = clamp(size, 4.0 * uPixelRatio, 48.0 * uPixelRatio);
}
`;

const fragment = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;

void main() {
  float d = length(gl_PointCoord * 2.0 - 1.0);
  if (d > 1.0) discard;
  float core = exp(-d * d * 18.0);
  float ring = exp(-pow((d - 0.62) / 0.07, 2.0)) * 0.55;
  float halo = exp(-d * d * 3.0) * 0.2;
  gl_FragColor = vec4(vColor, (core + ring + halo) * vAlpha);
  #include <colorspace_fragment>
}
`;

export const WordNodes: React.FC<{
  engine: KarmaEngine;
  words: WordNode[];
  hovered: number;
  onHover: (hover: { index: number; x: number; y: number } | null) => void;
  /** Clic sur un point (sur le sien : relire ses mots) */
  onSelect: (index: number) => void;
}> = ({ engine, words, hovered, onHover, onSelect }) => {
  const { raycaster, camera } = useThree();

  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(words.flatMap((w) => w.position), 3));
    g.setAttribute('aMine', new THREE.Float32BufferAttribute(words.map((w) => (w.mine ? 1 : 0)), 1));
    g.setAttribute('aBorn', new THREE.Float32BufferAttribute(words.map((w) => w.born), 1));
    g.setAttribute('aIndex', new THREE.Float32BufferAttribute(words.map((_, i) => i), 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 20);
    return g;
  }, [words]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: engine.uniforms.uTime,
          uPixelRatio: engine.uniforms.uPixelRatio,
          uCamDist: engine.uniforms.uCamDist,
          uLight: engine.uniforms.uLight,
          uLunar: engine.uniforms.uLunar,
          uHover: { value: -1 },
        },
        vertexShader: vertex,
        fragmentShader: fragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [engine],
  );

  useFrame(() => {
    material.uniforms.uHover.value = hovered;
    // Zone de survol proportionnelle à la distance de la caméra : le point reste facile à viser
    const params = raycaster.params as { Points: { threshold: number } };
    params.Points.threshold = camera.position.length() * 0.012;
  });

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  if (!words.length) return null;

  const hover = (e: ThreeEvent<PointerEvent>) => {
    if (e.index === undefined) return;
    e.stopPropagation();
    onHover({ index: e.index, x: e.nativeEvent.clientX, y: e.nativeEvent.clientY });
  };

  return (
    <points
      geometry={geometry}
      material={material}
      frustumCulled={false}
      onPointerMove={hover}
      onPointerOver={hover}
      onPointerOut={() => onHover(null)}
      // Toucher un point affiche son nom (écrans tactiles) ; le sien, on relit ses mots
      onClick={(e) => {
        if (e.index === undefined) return;
        e.stopPropagation();
        onHover({ index: e.index, x: e.nativeEvent.clientX, y: e.nativeEvent.clientY });
        onSelect(e.index);
      }}
    />
  );
};
