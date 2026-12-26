import React, { useEffect, useMemo, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { KarmaEngine } from './KarmaEngine';
import { NOISE } from './shaders';

/**
 * Le décor : un ciel de nébuleuses.
 *
 * Plutôt que des points, de vrais nuages de gaz : de grandes structures lumineuses aux bords vifs,
 * des filaments, des nœuds plus chauds où naissent les étoiles, et des bandes de poussière sombre qui
 * découpent la lumière. Les teintes suivent la direction artistique : violet retenu dans la profondeur,
 * bleu lunaire pour la matière, un peu d'or pâle dans les foyers les plus denses.
 *
 * Le ciel est calculé UNE SEULE FOIS, dans une texture (projection équirectangulaire), puis simplement
 * lu à chaque image : le coût par image est négligeable, quelle que soit la complexité du bruit.
 * « ?points » dans l'adresse rend l'ancien décor (pour comparer).
 */
export const CLASSIC_DECOR = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('points');

const bakeVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const bakeFragment = /* glsl */ `
${NOISE}
varying vec2 vUv;

float fbm(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * snoise(p);
    p = p * 2.03 + vec3(1.7, 9.2, 4.6);
    a *= 0.5;
  }
  return v; // environ -1 .. 1
}

void main() {
  float lon = (vUv.x - 0.5) * 6.28318530718;
  float lat = (vUv.y - 0.5) * 3.14159265359;
  vec3 d = vec3(cos(lat) * sin(lon), sin(lat), cos(lat) * cos(lon));

  vec3 p = d * 2.0;
  // Déformation du domaine : c'est elle qui donne ces volutes organiques, jamais un simple nuage de bruit
  vec3 q = vec3(fbm(p + vec3(0.0, 0.0, 0.0)), fbm(p + vec3(5.2, 1.3, 2.8)), fbm(p + vec3(1.7, 9.2, 4.1)));
  float n = fbm(p + 1.9 * q) * 0.5 + 0.5;

  // Quelques grandes nébuleuses séparées par du vide
  float mask = smoothstep(0.38, 0.78, snoise(d * 1.15 + vec3(3.0, 1.0, 7.0)) * 0.5 + 0.5);
  float body = smoothstep(0.44, 0.92, n) * mask;

  // Filaments et bords vifs : la crête du bruit
  float ridge = 1.0 - abs(fbm(p * 2.2 + q * 1.4));
  ridge = pow(clamp(ridge, 0.0, 1.0), 3.2);

  // Foyers chauds : seulement les cœurs les plus denses
  float hot = pow(smoothstep(0.62, 0.98, n) * mask, 2.0);

  // Poussière sombre qui découpe la lumière
  float dust = smoothstep(0.48, 0.7, fbm(p * 3.4 + q * 0.9) * 0.5 + 0.5);

  // Teintes (linéaires) : violet #6255A8, bleu lunaire, or pâle #E8D5A3
  vec3 violet = vec3(0.12, 0.09, 0.39);
  vec3 lunar = vec3(0.26, 0.40, 0.95);
  vec3 gold = vec3(0.81, 0.62, 0.30);
  vec3 col = mix(violet, lunar, smoothstep(0.38, 0.72, q.x * 0.5 + 0.5));
  col = mix(col, vec3(0.30, 0.12, 0.55), smoothstep(0.45, 0.8, q.z * 0.5 + 0.5) * 0.7);
  col = mix(col, gold, hot * 0.85);
  col = mix(col, vec3(0.75, 0.84, 1.0), ridge * body * 0.5);

  float light = body * 0.32 + ridge * body * 1.5 + hot * 0.9;
  light *= 1.0 - dust * 0.85;
  gl_FragColor = vec4(col * light, 1.0);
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
${NOISE}
uniform sampler2D uMap;
uniform float uReveal;
uniform float uStrength;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  vec2 uv = vec2(atan(d.x, d.z) / 6.28318530718 + 0.5, asin(clamp(d.y, -1.0, 1.0)) / 3.14159265359 + 0.5);
  vec3 col = texture2D(uMap, uv).rgb * uStrength * uReveal;
  // Détail fin, calculé à l'écran : la texture donne les grandes formes, ceci les rend nettes à tout zoom
  float fine = snoise(d * 22.0) * 0.5 + snoise(d * 51.0) * 0.28 + snoise(d * 113.0) * 0.16;
  float ridged = 1.0 - abs(snoise(d * 34.0));
  col *= clamp(0.62 + 0.55 * fine + 0.6 * pow(ridged, 3.0) * smoothstep(0.02, 0.16, dot(col, vec3(0.33))), 0.0, 2.4);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

export const CosmicNebula: React.FC<{ engine: KarmaEngine; strength?: number }> = ({ engine, strength = 0.2 }) => {
  const { gl, camera } = useThree();
  const [map, setMap] = useState<THREE.Texture | null>(null);

  // Calcul unique du ciel
  useEffect(() => {
    if (CLASSIC_DECOR) return;
    // « ?nebres=512 » : calcul en basse résolution (aperçus sur machine sans carte graphique)
    const res = Number(new URLSearchParams(window.location.search).get('nebres')) || 2048;
    const target = new THREE.WebGLRenderTarget(res, res / 2, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
      depthBuffer: false,
    });
    const material = new THREE.ShaderMaterial({ vertexShader: bakeVertex, fragmentShader: bakeFragment, depthTest: false, depthWrite: false });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    quad.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(quad);
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const previous = gl.getRenderTarget();
    gl.setRenderTarget(target);
    gl.render(scene, cam);
    gl.setRenderTarget(previous);
    material.dispose();
    quad.geometry.dispose();
    setMap(target.texture);
    return () => {
      target.dispose();
    };
  }, [gl]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uMap: { value: null }, uReveal: engine.uniforms.uReveal, uStrength: { value: strength } },
        vertexShader: skyVertex,
        fragmentShader: skyFragment,
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
      }),
    [engine, strength],
  );
  useEffect(() => {
    material.uniforms.uMap.value = map;
  }, [material, map]);
  useEffect(() => () => material.dispose(), [material]);

  const mesh = React.useRef<THREE.Mesh>(null);
  useFrame((_, delta) => {
    const m = mesh.current;
    if (!m) return;
    // À l'infini : elle suit la caméra ; elle tourne très lentement, l'espace est vivant
    m.position.copy(camera.position);
    m.rotation.y += delta * 0.004;
  });

  if (CLASSIC_DECOR || !map) return null;
  return (
    <mesh ref={mesh} material={material} frustumCulled={false} renderOrder={-0.6}>
      <sphereGeometry args={[2800, 64, 32]} />
    </mesh>
  );
};
