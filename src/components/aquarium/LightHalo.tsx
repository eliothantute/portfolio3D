import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { BUST, TANK } from './aquariumConfig';
import { HALO, WATER_GLSL, waterUniforms } from './water';

// Halo de lumière sous-marin : ce qu'on voit du faisceau de soleil dans l'eau.
// Sous l'eau, les particules en suspension diffusent la lumière : le faisceau devient visible
// (« lumière volumétrique »). On le simule avec des surfaces transparentes en mélange additif
// (leurs couleurs s'ajoutent à l'image, comme de la lumière) :
// - un cône doux qui suit exactement le faisceau défini dans HALO ;
// - des rayons fins (god rays) qui ondulent et scintillent, comme sous des vagues ;
// - une tache lumineuse sous la surface, là où le soleil entre dans l'eau ;
// - une lueur diffuse derrière la statue.
// Tout est coupé au-dessus de la ligne d'eau : dans l'air, pas de faisceau visible.

const SHAFT_COUNT = 9;

/** Oriente un objet le long du faisceau : son axe +Y pointe vers le soleil, son centre au milieu du cône. */
const beamTransform = () => {
  const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), HALO.dir.clone().negate());
  const position = HALO.origin.clone().addScaledVector(HALO.dir, HALO.length / 2);
  return { quaternion, position };
};

const CONE_VERTEX = `
  ${WATER_GLSL}
  uniform float uLength;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  varying float vAlong;
  varying float vAngle;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vAlong = 0.5 - position.y / uLength; // 0 à la surface, 1 au fond
    vAngle = atan(position.z, position.x);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const CONE_FRAGMENT = `
  ${WATER_GLSL}
  uniform float uIntensity;
  varying vec3 vWorld;
  varying vec3 vNormalW;
  varying float vAlong;
  varying float vAngle;
  void main() {
    if (vWorld.y > uWaterLevel + waterHeight(vWorld.xz, uWaterTime)) discard;
    vec3 V = normalize(cameraPosition - vWorld);
    // Plus on regarde « à travers » le cône (centre), plus il y a d'eau éclairée : plus c'est lumineux
    float through = pow(abs(dot(normalize(vNormalW), V)), 2.2);
    float fade = pow(1.0 - vAlong, 1.4) * smoothstep(0.0, 0.06, vAlong);
    float t = uWaterTime;
    // Stries qui glissent lentement : la lumière est découpée par les vagues
    float streaks = 0.55 + 0.45 * sin(vAngle * 11.0 + sin(vAngle * 4.0 + t * 0.35) * 2.2 + t * 0.12);
    streaks *= 0.7 + 0.3 * sin(vAngle * 23.0 - t * 0.21 + vAlong * 3.0);
    gl_FragColor = vec4(vec3(1.0, 0.985, 0.95), through * fade * streaks * uIntensity);
  }
`;

const SHAFT_VERTEX = `
  ${WATER_GLSL}
  attribute float aSide;
  attribute float aAlong;
  attribute float aSeed;
  varying vec3 vWorld;
  varying float vSide;
  varying float vAlong;
  varying float vSeed;
  void main() {
    vec3 p = position;
    // Les rayons se balancent lentement, davantage en profondeur (les vagues déplacent la lumière)
    p.x += sin(uWaterTime * (0.18 + aSeed * 0.2) + aSeed * 12.0) * 0.16 * aAlong;
    vec4 w = modelMatrix * vec4(p, 1.0);
    vWorld = w.xyz;
    vSide = aSide;
    vAlong = aAlong;
    vSeed = aSeed;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const SHAFT_FRAGMENT = `
  ${WATER_GLSL}
  uniform float uIntensity;
  varying vec3 vWorld;
  varying float vSide;
  varying float vAlong;
  varying float vSeed;
  void main() {
    if (vWorld.y > uWaterLevel + waterHeight(vWorld.xz, uWaterTime)) discard;
    float profile = exp(-vSide * vSide * 3.5);
    float fade = pow(1.0 - vAlong, 1.6) * smoothstep(0.0, 0.05, vAlong);
    // Scintillement propre à chaque rayon
    float flicker = 0.55 + 0.45 * sin(uWaterTime * (0.6 + vSeed * 0.9) + vSeed * 31.0);
    flicker *= 0.75 + 0.25 * sin(uWaterTime * (1.7 + vSeed) + vSeed * 7.0);
    gl_FragColor = vec4(vec3(1.0, 0.985, 0.95), profile * fade * flicker * uIntensity);
  }
`;

const GLOW_VERTEX = `
  varying vec2 vUv;
  varying vec3 vWorld;
  void main() {
    vUv = uv;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const GLOW_FRAGMENT = `
  ${WATER_GLSL}
  uniform float uIntensity;
  uniform vec3 uColor;
  varying vec2 vUv;
  varying vec3 vWorld;
  void main() {
    if (vWorld.y > uWaterLevel + waterHeight(vWorld.xz, uWaterTime)) discard;
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    // Dégradé radial qui s'éteint complètement avant le bord du plan (aucun bord visible)
    float glow = exp(-r * r * 2.6) * (1.0 - smoothstep(0.55, 1.0, r));
    // Respiration très lente de la lumière
    float breath = 0.9 + 0.1 * sin(uWaterTime * 0.4);
    gl_FragColor = vec4(uColor, glow * uIntensity * breath);
  }
`;

const additive = {
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
} as const;

export const LightHalo: React.FC = () => {
  const { quaternion, position } = useMemo(beamTransform, []);

  // Cône ouvert : rayon r0 en haut (surface), r1 en bas (fond)
  const coneGeometry = useMemo(
    () => new THREE.CylinderGeometry(HALO.r0, HALO.r1, HALO.length, 48, 1, true),
    []
  );
  const coneMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { ...waterUniforms, uLength: { value: HALO.length }, uIntensity: { value: 0.13 } },
        vertexShader: CONE_VERTEX,
        fragmentShader: CONE_FRAGMENT,
        side: THREE.DoubleSide,
        ...additive,
      }),
    []
  );

  // Rayons : des bandes dans le plan du faisceau, réparties dans le cône, chacune avec sa largeur
  const shaftGeometry = useMemo(() => {
    const positions: number[] = [];
    const sides: number[] = [];
    const alongs: number[] = [];
    const seeds: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i < SHAFT_COUNT; i++) {
      const seed = (i * 0.618 + 0.13) % 1;
      const offset = (i / (SHAFT_COUNT - 1)) * 1.6 - 0.8 + (seed - 0.5) * 0.15;
      const width = 0.1 + seed * 0.28;
      const base = positions.length / 3;
      for (const along of [0, 1]) {
        const radius = THREE.MathUtils.lerp(HALO.r0, HALO.r1, along);
        const y = HALO.length * (0.5 - along);
        for (const side of [-1, 1]) {
          positions.push(offset * radius + side * width * (1 + along * 0.8), y, 0);
          sides.push(side);
          alongs.push(along);
          seeds.push(seed);
        }
      }
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('aSide', new THREE.Float32BufferAttribute(sides, 1));
    g.setAttribute('aAlong', new THREE.Float32BufferAttribute(alongs, 1));
    g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1));
    g.setIndex(indices);
    return g;
  }, []);
  const shaftMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { ...waterUniforms, uIntensity: { value: 0.22 } },
        vertexShader: SHAFT_VERTEX,
        fragmentShader: SHAFT_FRAGMENT,
        side: THREE.DoubleSide,
        ...additive,
      }),
    []
  );

  const makeGlow = (intensity: number, color: string) =>
    new THREE.ShaderMaterial({
      uniforms: { ...waterUniforms, uIntensity: { value: intensity }, uColor: { value: new THREE.Color(color) } },
      vertexShader: GLOW_VERTEX,
      fragmentShader: GLOW_FRAGMENT,
      ...additive,
    });
  const surfaceGlow = useMemo(() => makeGlow(0.55, '#fffaf0'), []);
  const backGlow = useMemo(() => makeGlow(0.24, '#f4f8ff'), []);

  useEffect(
    () => () => {
      coneGeometry.dispose();
      coneMaterial.dispose();
      shaftGeometry.dispose();
      shaftMaterial.dispose();
      surfaceGlow.dispose();
      backGlow.dispose();
    },
    [coneGeometry, coneMaterial, shaftGeometry, shaftMaterial, surfaceGlow, backGlow]
  );

  // Pas de useFrame ici : le temps de l'eau (uWaterTime) est partagé et déjà mis à jour par la scène.
  return (
    <group>
      <mesh geometry={coneGeometry} material={coneMaterial} position={position} quaternion={quaternion} renderOrder={4} />
      <mesh geometry={shaftGeometry} material={shaftMaterial} position={position} quaternion={quaternion} renderOrder={4} />
      {/* Tache de lumière juste sous la surface, là où le soleil entre dans l'eau */}
      <mesh material={surfaceGlow} position={[HALO.origin.x, TANK.surfaceY - 0.28, BUST.z - 0.9]} renderOrder={4}>
        <planeGeometry args={[5.5, 1.3]} />
      </mesh>
      {/* Lueur diffuse derrière la statue : l'eau éclairée dans le lointain */}
      <mesh material={backGlow} position={[HALO.origin.x + 0.6, 0.15, TANK.minZ - 1.0]} renderOrder={1}>
        <planeGeometry args={[8, 5]} />
      </mesh>
    </group>
  );
};
