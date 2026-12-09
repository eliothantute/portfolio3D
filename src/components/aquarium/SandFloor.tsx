import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { TANK } from './aquariumConfig';
import { injectWater } from './water';

// Sol de sable blanc qui garde la trace du survol.
//
// Principe : une « carte des hauteurs » (heightmap) de 512×160 valeurs couvre le fond de l'aquarium.
// Quand la souris survole le sable, un « doigt » virtuel la suit lentement et creuse un sillon dans
// cette carte (avec deux bourrelets de sable repoussé sur les côtés). La carte est envoyée au GPU
// sous forme de texture ; le shader du sable s'en sert pour assombrir le creux et calculer la
// lumière sur le relief. Le sillon se comble ensuite très lentement, comme du sable qui se tasse.

const TRAIL_W = 512;
const TRAIL_H = 220;
// Zone couverte par la carte (en coordonnées du monde, x et z)
// (vue depuis la ligne d'eau, la partie visible du sable va du mur du fond jusqu'au milieu de l'aquarium)
const RECT = { minX: -5, minZ: TANK.minZ - 1.3, sizeX: 10, sizeZ: TANK.maxZ + 0.5 - (TANK.minZ - 1.3) };
const TEXEL = RECT.sizeX / TRAIL_W; // ≈ 2 cm par case
const BRUSH_RADIUS = 0.13; // demi-largeur du sillon (vu de loin et en angle rasant, il doit rester lisible)
const BRUSH_MAX_SPEED = 0.75; // le doigt ne va jamais plus vite (unités / s) : la traînée se dessine lentement
const BRUSH_FOLLOW = 2.4; // réactivité du doigt (plus petit = plus de retard)
const HEAL_TIME = 40; // secondes pour que le sillon s'efface presque entièrement (le sable se tasse lentement)
const GROOVE_DEPTH = 0.12; // profondeur visuelle du sillon (unités du monde)
const DUST_COUNT = 180;

const SAND_GLSL = `
uniform sampler2D uTrail;
uniform vec4 uTrailRect;
uniform float uTrailTexel;
uniform float uTrailDepth;
// Hauteur du sillon (-1 = creux, + = bourrelet), lue dans la carte envoyée par JavaScript
float trailHeight(vec2 xz) {
  vec2 uv = (xz - uTrailRect.xy) / uTrailRect.zw;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return 0.0;
  return (texture2D(uTrail, uv).r * 255.0 - 128.0) / 127.0;
}
float sandHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// Bruit « doux » (interpolé) pour le grain du sable
float sandNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(sandHash(i), sandHash(i + vec2(1.0, 0.0)), f.x),
             mix(sandHash(i + vec2(0.0, 1.0)), sandHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
`;

type TrailUniforms = {
  uTrail: { value: THREE.DataTexture };
  uTrailRect: { value: THREE.Vector4 };
  uTrailTexel: { value: number };
  uTrailDepth: { value: number };
};

/** Ajoute au shader du sable : grain, couleur du sillon et relief (via la normale). */
const injectSand = (shader: THREE.WebGLProgramParametersWithUniforms, uniforms: TrailUniforms) => {
  Object.assign(shader.uniforms, uniforms);
  // `vWaterWorld` (position dans le monde) est déjà fourni par injectWater
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\n${SAND_GLSL}`)
    .replace(
      '#include <map_fragment>',
      `#include <map_fragment>
{
  vec2 xz = vWaterWorld.xz;
  // Le grain s'efface au loin pour éviter le scintillement (fwidth = taille d'un pixel au sol)
  float grainFade = 1.0 - smoothstep(0.004, 0.02, length(fwidth(xz)));
  float grain = sandNoise(xz * 240.0) * 0.6 + sandNoise(xz * 70.0) * 0.4;
  diffuseColor.rgb *= 1.0 - grainFade * 0.07 + grain * grainFade * 0.07;
  diffuseColor.rgb *= 0.985 + sandNoise(xz * 6.0) * 0.03;
  // Sable remué : le creux est un peu plus sombre, les bourrelets un peu plus clairs
  float th = trailHeight(xz);
  // + ombre au fond du creux : vu de loin et en angle rasant, c'est elle qui rend le sillon lisible
  diffuseColor.rgb *= 1.0 + clamp(th, -1.0, 1.0) * 0.3 + min(th, 0.0) * 0.15;
}`
    )
    .replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
{
  vec2 xz = vWaterWorld.xz;
  float e = uTrailTexel * 1.5;
  float hx = trailHeight(xz + vec2(e, 0.0)) - trailHeight(xz - vec2(e, 0.0));
  float hz = trailHeight(xz + vec2(0.0, e)) - trailHeight(xz - vec2(0.0, e));
  vec3 slope = vec3(-hx, 0.0, -hz) * uTrailDepth / (2.0 * e);
  // Micro-relief du grain
  float grainFade = 1.0 - smoothstep(0.004, 0.02, length(fwidth(xz)));
  slope += vec3(sandNoise(xz * 180.0) - 0.5, 0.0, sandNoise(xz * 180.0 + 17.0) - 0.5) * 0.35 * grainFade;
  normal = normalize(normal + mat3(viewMatrix) * slope);
}`
    );
};

export const SandFloor: React.FC<{ reducedMotion: boolean }> = ({ reducedMotion }) => {
  // --- Carte des hauteurs (CPU) et sa texture (GPU) ---
  const trail = useMemo(() => {
    const heights = new Float32Array(TRAIL_W * TRAIL_H);
    const bytes = new Uint8Array(TRAIL_W * TRAIL_H).fill(128);
    const texture = new THREE.DataTexture(bytes, TRAIL_W, TRAIL_H, THREE.RedFormat, THREE.UnsignedByteType);
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return { heights, bytes, texture, maxAbs: 0 };
  }, []);

  const uniforms = useMemo<TrailUniforms>(
    () => ({
      uTrail: { value: trail.texture },
      uTrailRect: { value: new THREE.Vector4(RECT.minX, RECT.minZ, RECT.sizeX, RECT.sizeZ) },
      uTrailTexel: { value: TEXEL },
      uTrailDepth: { value: GROOVE_DEPTH },
    }),
    [trail]
  );

  // --- Géométrie et matériau du sable ---
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(14, 5, 160, 60);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      // Ondulations douces du fond
      p.setZ(i, Math.sin(x * 0.9) * 0.035 + Math.sin(x * 2.3 + y * 1.7) * 0.015 + Math.cos(y * 2.2) * 0.02);
    }
    g.computeVertexNormals();
    return g;
  }, []);

  const material = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: '#eef0f2', roughness: 1 });
    m.onBeforeCompile = (shader) => {
      injectWater(shader, { caustics: 0.5, scale: 1.4 });
      injectSand(shader, uniforms);
    };
    m.customProgramCacheKey = () => 'aquarium-white-sand-trail-v2';
    return m;
  }, [uniforms]);

  // --- Poussière de sable soulevée par le doigt ---
  const dust = useMemo(() => {
    const geometryDust = new THREE.BufferGeometry();
    const positions = new Float32Array(DUST_COUNT * 3);
    const alphas = new Float32Array(DUST_COUNT);
    geometryDust.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometryDust.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    const materialDust = new THREE.ShaderMaterial({
      uniforms: { uPixelRatio: { value: 1 } },
      vertexShader: `
        uniform float uPixelRatio;
        attribute float aAlpha;
        varying float vAlpha;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = 2.2 * uPixelRatio * (8.0 / -mv.z);
          vAlpha = aAlpha;
        }
      `,
      fragmentShader: `
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          gl_FragColor = vec4(0.96, 0.95, 0.92, vAlpha * smoothstep(0.5, 0.15, d));
        }
      `,
      transparent: true,
      depthWrite: false,
    });
    return {
      geometry: geometryDust,
      material: materialDust,
      positions,
      alphas,
      vel: new Float32Array(DUST_COUNT * 3),
      age: new Float32Array(DUST_COUNT).fill(1),
      life: new Float32Array(DUST_COUNT).fill(1),
      next: 0,
      budget: 0,
    };
  }, []);

  useEffect(
    () => () => {
      trail.texture.dispose();
      geometry.dispose();
      material.dispose();
      dust.geometry.dispose();
      dust.material.dispose();
    },
    [trail, geometry, material, dust]
  );

  // --- Le « doigt » : suit le point survolé avec retard ---
  const brush = useRef({
    pos: new THREE.Vector2(),
    prev: new THREE.Vector2(),
    target: new THREE.Vector2(),
    down: false, // le doigt touche le sable
    lastHover: -1,
  });
  const clock = useRef(0);

  const onHover = (e: ThreeEvent<PointerEvent>) => {
    const b = brush.current;
    // Grand saut (le pointeur est passé derrière la statue, ou geste très rapide) : le doigt se relève
    // et se repose plus loin, au lieu de tracer un trait sous la statue
    const jumped = b.down && Math.hypot(e.point.x - b.target.x, e.point.z - b.target.y) > 1.2;
    b.target.set(e.point.x, e.point.z);
    if (!b.down || jumped) {
      // Nouveau contact : le doigt se pose directement sous le pointeur
      b.pos.copy(b.target);
      b.prev.copy(b.target);
      b.down = true;
    }
    b.lastHover = clock.current;
  };

  /** Creuse un segment de sillon entre a et b (forme de capsule, bourrelets sur les côtés). */
  const carve = (ax: number, az: number, bx: number, bz: number) => {
    const R = BRUSH_RADIUS;
    const reach = R * 2.3;
    const minI = Math.max(0, Math.floor((Math.min(ax, bx) - reach - RECT.minX) / TEXEL));
    const maxI = Math.min(TRAIL_W - 1, Math.ceil((Math.max(ax, bx) + reach - RECT.minX) / TEXEL));
    const minJ = Math.max(0, Math.floor((Math.min(az, bz) - reach - RECT.minZ) / (RECT.sizeZ / TRAIL_H)));
    const maxJ = Math.min(TRAIL_H - 1, Math.ceil((Math.max(az, bz) + reach - RECT.minZ) / (RECT.sizeZ / TRAIL_H)));
    const dx = bx - ax;
    const dz = bz - az;
    const len2 = dx * dx + dz * dz || 1e-9;
    const { heights } = trail;
    for (let j = minJ; j <= maxJ; j++) {
      const z = RECT.minZ + (j + 0.5) * (RECT.sizeZ / TRAIL_H);
      for (let i = minI; i <= maxI; i++) {
        const x = RECT.minX + (i + 0.5) * TEXEL;
        // Projection sur le segment : t < 0 = derrière le doigt (déjà creusé)
        const t = ((x - ax) * dx + (z - az) * dz) / len2;
        const tc = Math.min(1, Math.max(0, t));
        const d = Math.hypot(x - (ax + dx * tc), z - (az + dz * tc));
        if (d > reach) continue;
        const k = j * TRAIL_W + i;
        // Profil en travers du sillon : un creux au centre, un bourrelet de sable repoussé de chaque côté
        const profile = -Math.exp(-(d * d) / (R * R)) + 0.42 * Math.exp(-((d - 1.55 * R) ** 2) / ((0.45 * R) ** 2));
        if (profile < 0) heights[k] = Math.min(heights[k], profile);
        // Les bourrelets ne sont pas posés derrière le doigt, pour ne pas reboucher le sillon déjà tracé
        else if (t >= 0) heights[k] = Math.max(heights[k], profile);
      }
    }
    trail.maxAbs = 1;
  };

  const spawnDust = (x: number, z: number, amount: number) => {
    dust.budget += amount;
    while (dust.budget >= 1) {
      dust.budget -= 1;
      const i = dust.next;
      dust.next = (dust.next + 1) % DUST_COUNT;
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * BRUSH_RADIUS * 1.4;
      dust.positions[i * 3] = x + Math.cos(a) * r;
      dust.positions[i * 3 + 1] = TANK.sandY + 0.02;
      dust.positions[i * 3 + 2] = z + Math.sin(a) * r;
      dust.vel[i * 3] = (Math.random() - 0.5) * 0.08;
      dust.vel[i * 3 + 1] = 0.05 + Math.random() * 0.12;
      dust.vel[i * 3 + 2] = (Math.random() - 0.5) * 0.08;
      dust.age[i] = 0;
      dust.life[i] = 2.5 + Math.random() * 2.5;
    }
  };

  useFrame(({ gl }, delta) => {
    const dt = Math.min(delta, 0.05);
    clock.current += dt;
    const b = brush.current;

    // 1. Le doigt avance vers la cible, avec retard et vitesse limitée, et creuse en chemin
    if (b.down) {
      if (clock.current - b.lastHover > 0.35) {
        b.down = false; // le pointeur a quitté le sable : le doigt se lève
      } else {
        const vx = (b.target.x - b.pos.x) * BRUSH_FOLLOW;
        const vz = (b.target.y - b.pos.y) * BRUSH_FOLLOW;
        const speed = Math.hypot(vx, vz);
        const k = speed > BRUSH_MAX_SPEED * (reducedMotion ? 0.6 : 1) ? (BRUSH_MAX_SPEED / speed) : 1;
        b.pos.x += vx * k * dt;
        b.pos.y += vz * k * dt;
        const moved = b.prev.distanceTo(b.pos);
        if (moved > TEXEL * 0.5) {
          carve(b.prev.x, b.prev.y, b.pos.x, b.pos.y);
          spawnDust(b.pos.x, b.pos.y, reducedMotion ? 0 : moved * 60);
          b.prev.copy(b.pos);
        }
      }
    }

    // 2. Le sable se tasse lentement, puis la carte est renvoyée au GPU
    if (trail.maxAbs > 0.003) {
      const decay = Math.exp(-dt * (3 / HEAL_TIME));
      const { heights, bytes } = trail;
      let maxAbs = 0;
      for (let k = 0; k < heights.length; k++) {
        const h = heights[k] * decay;
        heights[k] = h;
        const a = h < 0 ? -h : h;
        if (a > maxAbs) maxAbs = a;
        bytes[k] = 128 + Math.round(Math.max(-1, Math.min(1, h)) * 127);
      }
      trail.maxAbs = maxAbs;
      trail.texture.needsUpdate = true;
    }

    // 3. Poussière : monte un peu, ralentit dans l'eau, puis retombe en s'effaçant
    let alive = false;
    for (let i = 0; i < DUST_COUNT; i++) {
      if (dust.age[i] >= dust.life[i]) {
        dust.alphas[i] = 0;
        continue;
      }
      alive = true;
      dust.age[i] += dt;
      const drag = Math.exp(-1.4 * dt);
      dust.vel[i * 3] *= drag;
      dust.vel[i * 3 + 1] = dust.vel[i * 3 + 1] * drag - 0.025 * dt;
      dust.vel[i * 3 + 2] *= drag;
      dust.positions[i * 3] += dust.vel[i * 3] * dt;
      dust.positions[i * 3 + 1] = Math.max(TANK.sandY + 0.005, dust.positions[i * 3 + 1] + dust.vel[i * 3 + 1] * dt);
      dust.positions[i * 3 + 2] += dust.vel[i * 3 + 2] * dt;
      const life = dust.age[i] / dust.life[i];
      dust.alphas[i] = Math.sin(Math.min(1, life) * Math.PI) * 0.55;
    }
    if (alive || dust.budget > 0) {
      dust.geometry.attributes.position.needsUpdate = true;
      dust.geometry.attributes.aAlpha.needsUpdate = true;
    }
    dust.material.uniforms.uPixelRatio.value = gl.getPixelRatio();
  });

  const depthCenter = (TANK.minZ + TANK.maxZ) / 2;
  return (
    <>
      <mesh
        geometry={geometry}
        material={material}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, TANK.sandY, depthCenter]}
        receiveShadow
        onPointerMove={onHover}
        onPointerOver={onHover}
      />
      <points geometry={dust.geometry} material={dust.material} frustumCulled={false} />
    </>
  );
};
