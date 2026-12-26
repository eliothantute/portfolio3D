import React, { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { StarCores } from './StarCores';
import type { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import type { KarmaEngine } from './KarmaEngine';
import type { WordNode } from './useUniverse';

/**
 * Chaque trace écrite devient une étoile à part entière : un cœur éclatant, un halo, des rayons de
 * diffraction (quatre grands, quatre plus fins) qui tournent lentement, et un scintillement propre.
 * Elle garde à peu près la même taille quelle que soit la vue, et son nom l'accompagne, comme sur une
 * carte du ciel. À sa naissance, un éclat ; au survol, elle grandit. La vôtre est cerclée.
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
attribute float aSize;
attribute vec3 aTint;
varying vec3 vColor;
varying float vAlpha;
varying float vAngle;
varying float vSpike;
varying float vMine;
varying float vBright;
varying float vNear;
varying float vSeed;

void main() {
  vec3 p = position + vec3(0.0, sin(uTime * 0.6 + position.x * 2.0) * 0.04, 0.0);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;

  float age = uTime - aBorn;
  float born = smoothstep(0.0, 1.6, age);
  float flash = step(0.0, age) * exp(-max(age, 0.0) * 0.6);
  float hover = 1.0 - step(0.5, abs(aIndex - uHover));
  // Scintillement : chaque étoile a son propre rythme
  float twinkle = 0.86 + 0.1 * sin(uTime * 1.7 + aIndex * 2.3) + 0.06 * sin(uTime * 5.3 + aIndex * 7.1);

  // Chaque étoile a sa propre teinte de bleu (tirée de son identifiant) ; la vôtre est plus éclatante
  vColor = aTint * (2.4 + aMine * 0.8) + uLight * (flash * 4.0 + hover * 1.2);
  vAlpha = born * twinkle;
  vAngle = aIndex * 0.9 + uTime * 0.04;
  vSpike = (0.8 + 0.2 * sin(uTime * 0.9 + aIndex)) * (1.0 + hover * 0.4 + flash);
  vMine = aMine;
  vBright = clamp(aSize + aMine * 0.35 + hover * 0.3, 0.0, 1.0);
  vSeed = fract(aIndex * 0.6180339 + aSize * 7.13);
  // De près : le cœur vire au blanc chaud, les éruptions se détaillent
  vNear = smoothstep(0.9, 1.6, uCamDist / max(-mv.z, 0.001));
  // Taille presque constante à l'écran (un peu plus grande de près), pour rester visible dans chaque plan
  float scale = clamp(uCamDist / -mv.z, 0.75, 1.5);
  // Tailles variées : quelques grosses étoiles, beaucoup de petites
  float variety = 0.5 + 1.15 * aSize;
  float size = (78.0 * variety + aMine * 18.0 + hover * 26.0 + flash * 50.0) * twinkle * scale * uPixelRatio;
  gl_PointSize = min(size, 170.0 * uPixelRatio);
}
`;

const fragment = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
varying float vAngle;
varying float vSpike;
varying float vMine;
varying float vBright;
varying float vNear;
varying float vSeed;

uniform float uReveal;
uniform float uTime;

float ray(vec2 r, float thin, float len) {
  return exp(-abs(r.y) * thin) * pow(max(0.0, 1.0 - abs(r.x) * len), 3.0);
}

void main() {
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  float d = length(uv);
  if (d > 1.0) discard;
  float c = cos(vAngle);
  float s = sin(vAngle);
  vec2 r = vec2(c * uv.x - s * uv.y, s * uv.x + c * uv.y);
  vec2 q = vec2(r.x + r.y, r.x - r.y) * 0.7071;

  // Halo irrégulier : le contour respire, il n'est jamais un disque parfait
  float a = atan(uv.y, uv.x);
  float wob = 1.0 + (0.10 * sin(a * 3.0 + uTime * 0.35 + vSeed * 6.28) + 0.06 * sin(a * 5.0 - uTime * 0.5 + vSeed * 17.0)) * (0.5 + vNear);
  float dw = d * wob;

  // Cœur très petit et très chaud, halo large et doux (la roche reste visible dessous)
  float hollow = mix(0.3, 1.0, smoothstep(0.04, 0.32, d));
  float core = exp(-d * d * 60.0) * 0.25;
  float glow = (exp(-dw * dw * 9.0) * 0.6 + exp(-dw * 3.2) * 0.22) * hollow;

  // Branches : fines et courtes pour les petites étoiles, longues pour les brillantes
  float thin = mix(95.0, 55.0, vBright);
  float len = mix(2.3, 1.0, vBright);
  float spikes = (ray(r, thin, len) + ray(r.yx, thin, len)) * 0.9 * vSpike * mix(0.45, 1.0, vBright);
  float fine = (ray(q, 95.0, len * 1.6) + ray(q.yx, 95.0, len * 1.6)) * 0.35 * vSpike * smoothstep(0.3, 0.8, vBright);
  float ring = vMine * exp(-pow((d - 0.34) / 0.018, 2.0)) * 0.3;

  // Éruptions : de temps en temps, un jet naît de la surface, s'élance puis retombe
  float t = uTime * (0.13 + vSeed * 0.10) + vSeed * 13.1;
  float ph = fract(t);
  float burst = smoothstep(0.0, 0.025, ph) * exp(-ph * 9.0);
  float ang = vSeed * 6.2831 + floor(t) * 2.4;
  vec2 jr = vec2(cos(ang) * uv.x + sin(ang) * uv.y, -sin(ang) * uv.x + cos(ang) * uv.y);
  float jx = jr.x;
  float jet = exp(-abs(jr.y + 0.05 * sin(jx * 9.0 + uTime * 2.0)) * (26.0 + 70.0 * max(jx, 0.0)));
  jet *= smoothstep(0.1, 0.16, jx) * (1.0 - smoothstep(0.12, 0.12 + 0.85 * burst, jx));
  float flare = jet * burst * 2.3 * mix(0.5, 1.0, vBright) * (0.55 + 0.45 * vNear);

  float light = (core + glow + spikes + fine + ring + flare) * smoothstep(1.0, 0.8, d);

  // Cœur blanc doré qui prend le dessus à mesure qu'on s'approche
  vec3 warm = vec3(1.0, 0.92, 0.74) * 1.5;
  float hotCore = exp(-d * d * 85.0) * (0.3 + 0.7 * vNear);
  vec3 col = mix(vColor, warm, clamp(hotCore, 0.0, 0.85));
  gl_FragColor = vec4(col, light * vAlpha * uReveal);
  #include <colorspace_fragment>
}
`;

/**
 * Teinte de bleu propre à chaque étoile, stable (tirée de son identifiant) : du bleu glacier presque
 * blanc au bleu azur profond, en passant par le cyan et la pervenche.
 */
const hashId = (id: string) => {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
};
export const starTint = (id: string) => {
  const a = hashId(id);
  const b = hashId(`${id}:s`);
  // Teinte 190° (cyan) à 235° (pervenche) ; saturation et clarté variées
  return new THREE.Color().setHSL((190 + a * 45) / 360, 0.55 + b * 0.4, 0.62 + (1 - b) * 0.2);
};
export const starTintCss = (id: string) => `#${starTint(id).getHexString()}`;

export const WordNodes: React.FC<{
  engine: KarmaEngine;
  words: WordNode[];
  hovered: number;
  onHover: (hover: { index: number; x: number; y: number } | null) => void;
  /** Clic sur un point (sur le sien : relire ses mots) */
  onSelect: (index: number) => void;
  /** Noms affichés à côté des étoiles (après l'atterrissage) */
  showLabels: boolean;
}> = ({ engine, words, hovered, onHover, onSelect, showLabels }) => {
  const { raycaster, camera } = useThree();

  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(words.flatMap((w) => w.position), 3));
    g.setAttribute('aMine', new THREE.Float32BufferAttribute(words.map((w) => (w.mine ? 1 : 0)), 1));
    g.setAttribute('aBorn', new THREE.Float32BufferAttribute(words.map((w) => w.born), 1));
    g.setAttribute('aIndex', new THREE.Float32BufferAttribute(words.map((_, i) => i), 1));
    g.setAttribute('aSize', new THREE.Float32BufferAttribute(words.map((w) => Math.pow(hashId(`${w.id}:z`), 2.2)), 1));
    g.setAttribute('aTint', new THREE.Float32BufferAttribute(words.flatMap((w) => starTint(w.id).toArray()), 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 30);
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
          uReveal: engine.uniforms.uReveal,
        },
        vertexShader: vertex,
        fragmentShader: fragment,
        transparent: true,
        depthWrite: false,
        // Le halo enveloppe le noyau rocheux au lieu d'être caché par lui
        depthTest: false,
        blending: THREE.AdditiveBlending,
      }),
    [engine],
  );

  useFrame(() => {
    material.uniforms.uHover.value = hovered;
    // Zone de survol proportionnelle à la distance de la caméra : le point reste facile à viser
    const params = raycaster.params as { Points: { threshold: number } };
    params.Points.threshold = camera.position.length() * 0.02;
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
    <>
    {/* Noyaux rocheux (chargés à part : le reste de l'univers n'attend pas le modèle) */}
    <React.Suspense fallback={null}>
      <StarCores engine={engine} words={words} />
    </React.Suspense>
    {showLabels &&
      words.map((w, i) =>
        i === hovered ? null : (
          <Html key={w.id} position={w.position} zIndexRange={[12, 0]} style={{ pointerEvents: 'none' }}>
            <span
              className="block -translate-y-1/2 translate-x-5 whitespace-nowrap font-ui text-[10px] uppercase tracking-[0.3em]"
              style={{ color: starTintCss(w.id), opacity: w.mine ? 1 : 0.85, textShadow: '0 0 6px rgba(3,4,10,1), 0 0 14px rgba(3,4,10,0.9)' }}
            >
              {w.name}
            </span>
          </Html>
        ),
      )}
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
        // Le clic sert à lire l'étoile (l'évènement « click » arrive avant l'image suivante, qui aurait créé la trace)
        engine.interaction.cancelPending();
        onHover({ index: e.index, x: e.nativeEvent.clientX, y: e.nativeEvent.clientY });
        onSelect(e.index);
      }}
    />
    </>
  );
};
