import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { BOIDS, FLOCK_COLORS, FlockMode, STATUE } from './flockConfig';
import { AudioSample } from './audioBands';

interface OrigamiFlockProps {
  count: number;
  mode: FlockMode;
  audioSampleRef: React.MutableRefObject<AudioSample>;
  pointerWorldRef: React.MutableRefObject<THREE.Vector3>;
  pointerActiveRef: React.MutableRefObject<boolean>;
  pulseRef: React.MutableRefObject<{ origin: THREE.Vector3; strength: number }>;
  reducedMotion: boolean;
}

const GRID_MASK = 2047; // table de hachage 2048 alvéoles (puissance de 2)
const CELL_SIZE = BOIDS.neighborDist;
const MAX_NEIGHBORS_CHECKED = 22;

const hashCell = (cx: number, cy: number, cz: number) =>
  ((cx * 73856093) ^ (cy * 19349663) ^ (cz * 83492791)) & GRID_MASK;

/**
 * Construit une géométrie d'oiseau en origami (triangles non-indexés pour un rendu facetté net).
 * L'attribut `aWing` indique quelles parties plient au battement (0 = corps rigide, 1 = bout d'aile).
 */
const createOrigamiGeometry = () => {
  const nose = [0, 0.01, 0.145] as const;
  const mid = [0, 0.016, 0.015] as const;
  const tail = [0, 0.006, -0.125] as const;
  const keel = [0, -0.026, 0.01] as const;
  const tipL = [-0.185, 0.016, -0.02] as const;
  const tipR = [0.185, 0.016, -0.02] as const;
  const tailL = [-0.048, 0.022, -0.145] as const;
  const tailR = [0.048, 0.022, -0.145] as const;

  const positions: number[] = [];
  const wings: number[] = [];

  const pushTri = (
    a: readonly [number, number, number],
    b: readonly [number, number, number],
    c: readonly [number, number, number],
    wa: number,
    wb: number,
    wc: number
  ) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    wings.push(wa, wb, wc);
  };

  // Ailes (battement complet sur les pointes)
  pushTri(nose, tipL, mid, 0, 1, 0);
  pushTri(mid, tipL, tail, 0, 1, 0);
  pushTri(nose, mid, tipR, 0, 0, 1);
  pushTri(mid, tail, tipR, 0, 0, 1);

  // Corps / quille centrale (rigide)
  pushTri(nose, mid, keel, 0, 0, 0);
  pushTri(mid, tail, keel, 0, 0, 0);

  // Queue fendue (léger battement amorti)
  pushTri(mid, tailL, tail, 0, 0.25, 0);
  pushTri(mid, tail, tailR, 0, 0, 0.25);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aWing', new THREE.Float32BufferAttribute(wings, 1));
  geometry.computeVertexNormals();
  return geometry;
};

export const OrigamiFlock: React.FC<OrigamiFlockProps> = ({
  count,
  mode,
  audioSampleRef,
  pointerWorldRef,
  pointerActiveRef,
  pulseRef,
  reducedMotion,
}) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const { gl } = useThree();

  // Uniformes partagés avec le vertex shader sans recréer le matériau
  const shaderUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uFlapSpeed: { value: 9.0 },
      uFlapAmp: { value: 0.48 },
    }),
    []
  );

  // Géométrie + attribut d'instance `aPhase` pour décaler le battement de chaque oiseau
  const { geometry, phases } = useMemo(() => {
    const geo = createOrigamiGeometry();
    const phaseArray = new Float32Array(count);
    for (let i = 0; i < count; i += 1) {
      phaseArray[i] = Math.random() * Math.PI * 2;
    }
    geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phaseArray, 1));
    return { geometry: geo, phases: phaseArray };
  }, [count]);

  const material = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.62,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = shaderUniforms.uTime;
      shader.uniforms.uFlapSpeed = shaderUniforms.uFlapSpeed;
      shader.uniforms.uFlapAmp = shaderUniforms.uFlapAmp;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
attribute float aWing;
attribute float aPhase;
uniform float uTime;
uniform float uFlapSpeed;
uniform float uFlapAmp;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
{
  float angle = sin(uTime * uFlapSpeed + aPhase) * uFlapAmp * aWing;
  float side = sign(transformed.x);
  float c = cos(angle * side);
  float s = sin(angle * side);
  transformed.xy = vec2(
    transformed.x * c - transformed.y * s,
    transformed.x * s + transformed.y * c
  );
}`
        );
    };
    mat.customProgramCacheKey = () => 'origami-flock-paper-v1';
    return mat;
  }, [shaderUniforms]);

  // Buffers de simulation pré-alloués : aucune allocation dans useFrame
  const sim = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const vel = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const gridHead = new Int32Array(GRID_MASK + 1);
    const gridNext = new Int32Array(count);

    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const radius = BOIDS.baseOrbitRadius * (0.65 + Math.random() * 0.85);
      const y = THREE.MathUtils.lerp(BOIDS.orbitHeightMin, BOIDS.orbitHeightMax, Math.random());
      const i3 = i * 3;
      pos[i3] = STATUE.x + Math.cos(angle) * radius;
      pos[i3 + 1] = y;
      pos[i3 + 2] = STATUE.z + Math.sin(angle) * radius;

      // Vitesse tangentielle initiale autour de la statue
      const speed = 2.0 + Math.random() * 0.9;
      vel[i3] = -Math.sin(angle) * speed;
      vel[i3 + 1] = (Math.random() - 0.5) * 0.35;
      vel[i3 + 2] = Math.cos(angle) * speed;

      scales[i] = 0.72 + Math.random() * 0.55;
    }

    return { pos, vel, scales, gridHead, gridNext };
  }, [count]);

  // Couleurs papier de base + accents audio pré-alloués
  const palette = useMemo(
    () => ({
      paper: new THREE.Color(FLOCK_COLORS.paper),
      accent: new THREE.Color(FLOCK_COLORS.paperAccent),
      peak: new THREE.Color(FLOCK_COLORS.paperPeak),
      work: new THREE.Color(),
    }),
    []
  );

  // Objets temporaires pour composer les matrices d'instances sans GC
  const math = useMemo(
    () => ({
      pos: new THREE.Vector3(),
      dir: new THREE.Vector3(),
      forward: new THREE.Vector3(0, 0, 1),
      quat: new THREE.Quaternion(),
      rollQuat: new THREE.Quaternion(),
      zAxis: new THREE.Vector3(0, 0, 1),
      scale: new THREE.Vector3(),
      matrix: new THREE.Matrix4(),
    }),
    []
  );

  // Initialisation des couleurs d'instance au montage
  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    for (let i = 0; i < count; i += 1) {
      const tint = (i % 7) / 6;
      palette.work.copy(palette.paper).lerp(palette.accent, tint * 0.16);
      mesh.setColorAt(i, palette.work);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    gl.shadowMap.needsUpdate = true;
  }, [count, gl, palette]);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material]
  );

  useFrame((state, rawDelta) => {
    const mesh = meshRef.current;
    if (!mesh) return;

    const delta = Math.min(rawDelta, 0.04);
    const time = state.clock.elapsedTime;
    const audio = audioSampleRef.current;

    // Paramètres shader pilotés par les aigus & l'énergie
    shaderUniforms.uTime.value = reducedMotion ? time * 0.25 : time;
    shaderUniforms.uFlapSpeed.value = reducedMotion ? 2.5 : 8.5 + audio.highs * 11.0 + audio.mids * 3.5;
    shaderUniforms.uFlapAmp.value = reducedMotion ? 0.18 : 0.42 + audio.highs * 0.38 + audio.beatPulse * 0.22;

    const { pos, vel, scales, gridHead, gridNext } = sim;
    gridHead.fill(-1);

    // 1. Remplissage de la grille spatiale O(N)
    for (let i = 0; i < count; i += 1) {
      const i3 = i * 3;
      const cx = Math.floor(pos[i3] / CELL_SIZE);
      const cy = Math.floor(pos[i3 + 1] / CELL_SIZE);
      const cz = Math.floor(pos[i3 + 2] / CELL_SIZE);
      const h = hashCell(cx, cy, cz);
      gridNext[i] = gridHead[h];
      gridHead[h] = i;
    }

    const pointerActive = pointerActiveRef.current;
    const ptrX = pointerWorldRef.current.x;
    const ptrY = pointerWorldRef.current.y;
    const ptrZ = pointerWorldRef.current.z;

    const pulse = pulseRef.current;
    const pulseActive = pulse.strength > 0.02;
    if (pulseActive) {
      pulse.strength = Math.max(0, pulse.strength - delta * 1.9);
    }

    // Rayon d'orbite dynamique : se dilate sur les basses / kicks
    const dynamicOrbitRadius =
      BOIDS.baseOrbitRadius *
      (mode === 'scatter' ? 1.45 : mode === 'vortex' ? 0.88 : 1.0) *
      (1 + audio.bass * 0.55 + audio.beatPulse * 0.32);

    const speedFactor = reducedMotion ? 0.22 : 1 + audio.mids * 0.72 + audio.beatPulse * 0.35;
    const minSpeed = BOIDS.minSpeed * speedFactor;
    const maxSpeed = BOIDS.maxSpeed * speedFactor;

    const sepSq = BOIDS.separationDist * BOIDS.separationDist;
    const neiSq = BOIDS.neighborDist * BOIDS.neighborDist;

    // 2. Mise à jour Boids + forces audio / statue / curseur
    for (let i = 0; i < count; i += 1) {
      const i3 = i * 3;
      const px = pos[i3];
      const py = pos[i3 + 1];
      const pz = pos[i3 + 2];
      let vx = vel[i3];
      let vy = vel[i3 + 1];
      let vz = vel[i3 + 2];

      let sepX = 0;
      let sepY = 0;
      let sepZ = 0;
      let aliX = 0;
      let aliY = 0;
      let aliZ = 0;
      let cohX = 0;
      let cohY = 0;
      let cohZ = 0;
      let neighbors = 0;
      let checked = 0;

      const cx = Math.floor(px / CELL_SIZE);
      const cy = Math.floor(py / CELL_SIZE);
      const cz = Math.floor(pz / CELL_SIZE);

      // Parcours des 27 cellules voisines
      cellLoop: for (let ox = -1; ox <= 1; ox += 1) {
        for (let oy = -1; oy <= 1; oy += 1) {
          for (let oz = -1; oz <= 1; oz += 1) {
            let j = gridHead[hashCell(cx + ox, cy + oy, cz + oz)];
            while (j !== -1) {
              if (j !== i) {
                const j3 = j * 3;
                const dx = px - pos[j3];
                const dy = py - pos[j3 + 1];
                const dz = pz - pos[j3 + 2];
                const d2 = dx * dx + dy * dy + dz * dz;

                if (d2 > 0.0001 && d2 < neiSq) {
                  neighbors += 1;
                  aliX += vel[j3];
                  aliY += vel[j3 + 1];
                  aliZ += vel[j3 + 2];
                  cohX += pos[j3];
                  cohY += pos[j3 + 1];
                  cohZ += pos[j3 + 2];

                  if (d2 < sepSq) {
                    const inv = 1 / Math.sqrt(d2);
                    sepX += dx * inv;
                    sepY += dy * inv;
                    sepZ += dz * inv;
                  }
                }
                checked += 1;
                if (checked >= MAX_NEIGHBORS_CHECKED) break cellLoop;
              }
              j = gridNext[j];
            }
          }
        }
      }

      let ax = sepX * BOIDS.separationWeight;
      let ay = sepY * BOIDS.separationWeight;
      let az = sepZ * BOIDS.separationWeight;

      if (neighbors > 0) {
        const invN = 1 / neighbors;
        ax += (aliX * invN - vx) * BOIDS.alignmentWeight;
        ay += (aliY * invN - vy) * BOIDS.alignmentWeight;
        az += (aliZ * invN - vz) * BOIDS.alignmentWeight;

        const cohesionBoost = 1 + audio.mids * 0.5;
        ax += (cohX * invN - px) * BOIDS.cohesionWeight * cohesionBoost;
        ay += (cohY * invN - py) * BOIDS.cohesionWeight * cohesionBoost;
        az += (cohZ * invN - pz) * BOIDS.cohesionWeight * cohesionBoost;
      }

      // Orbite organique autour de la statue
      const relX = px - STATUE.x;
      const relZ = pz - STATUE.z;
      const radialDist = Math.hypot(relX, relZ) || 0.001;
      const nx = relX / radialDist;
      const nz = relZ / radialDist;

      // Force radiale vers le rayon d'orbite cible + poussée tangentielle
      const radialDiff = dynamicOrbitRadius - radialDist;
      const tangentX = -nz;
      const tangentZ = nx;
      const swirl = mode === 'vortex' ? 3.2 : mode === 'scatter' ? 1.15 : 2.15;

      ax += nx * radialDiff * BOIDS.orbitWeight + tangentX * swirl;
      az += nz * radialDiff * BOIDS.orbitWeight + tangentZ * swirl;

      // Ondulation verticale (plus marquée en vortex ou sur les médiums)
      const targetY =
        mode === 'vortex'
          ? 0.15 + Math.sin(time * 1.1 + phases[i]) * 1.35
          : 0.22 + Math.sin(time * 0.7 + radialDist * 0.9 + phases[i] * 0.3) * (0.65 + audio.bass * 0.6);
      ay += (targetY - py) * 0.95;

      // Évitement strict du cylindre englobant de la statue
      if (radialDist < STATUE.avoidRadius && py < STATUE.topY + 0.35) {
        const push = (STATUE.avoidRadius - radialDist) * 14.0;
        ax += nx * push;
        az += nz * push;
        ay += 1.2;
      }

      // Garde-fous doux (sol et plafond)
      if (py < BOIDS.orbitHeightMin) ay += (BOIDS.orbitHeightMin - py) * 8.0;
      if (py > BOIDS.orbitHeightMax) ay += (BOIDS.orbitHeightMax - py) * 6.0;

      // Courant d'air du pointeur
      if (pointerActive) {
        const pdx = ptrX - px;
        const pdy = ptrY - py;
        const pdz = ptrZ - pz;
        const pd2 = pdx * pdx + pdy * pdy + pdz * pdz;
        if (pd2 < BOIDS.pointerRadius * BOIDS.pointerRadius && pd2 > 0.001) {
          const pd = Math.sqrt(pd2);
          const falloff = 1 - pd / BOIDS.pointerRadius;
          if (mode === 'scatter') {
            ax -= (pdx / pd) * falloff * 11.0;
            ay -= (pdy / pd) * falloff * 11.0;
            az -= (pdz / pd) * falloff * 11.0;
          } else {
            // Courant d'attraction + tourbillon doux autour du curseur
            ax += ((pdx / pd) * 6.5 - (pdz / pd) * 4.5) * falloff;
            ay += (pdy / pd) * 6.5 * falloff;
            az += ((pdz / pd) * 6.5 + (pdx / pd) * 4.5) * falloff;
          }
        }
      }

      // Onde de choc déclenchée au clic ou sur un gros kick
      const shockStrength = Math.max(pulseActive ? pulse.strength : 0, audio.beatPulse * 0.55);
      if (shockStrength > 0.02) {
        const ox = px - (pulseActive ? pulse.origin.x : STATUE.x);
        const oy = py - (pulseActive ? pulse.origin.y : 0.2);
        const oz = pz - (pulseActive ? pulse.origin.z : STATUE.z);
        const od = Math.hypot(ox, oy, oz) || 0.001;
        if (od < 4.5) {
          const wave = (1 - od / 4.5) * shockStrength * 16.0;
          ax += (ox / od) * wave;
          ay += (oy / od) * wave * 0.6;
          az += (oz / od) * wave;
        }
      }

      vx += ax * delta;
      vy += ay * delta;
      vz += az * delta;

      // Limitation de vitesse
      const speed = Math.hypot(vx, vy, vz) || 0.001;
      const clamped = THREE.MathUtils.clamp(speed, minSpeed, maxSpeed);
      const scaleVel = clamped / speed;
      vx *= scaleVel;
      vy *= scaleVel;
      vz *= scaleVel;

      vel[i3] = vx;
      vel[i3 + 1] = vy;
      vel[i3 + 2] = vz;

      pos[i3] = px + vx * delta;
      pos[i3 + 1] = py + vy * delta;
      pos[i3 + 2] = pz + vz * delta;

      // Matrice d'instance orientée dans le sens du vol + léger roulis en virage
      math.pos.set(pos[i3], pos[i3 + 1], pos[i3 + 2]);
      math.dir.set(vx / clamped, vy / clamped, vz / clamped);
      math.quat.setFromUnitVectors(math.forward, math.dir);
      const bank = THREE.MathUtils.clamp((tangentX * vx + tangentZ * vz) * 0.12, -0.45, 0.45);
      math.rollQuat.setFromAxisAngle(math.zAxis, bank);
      math.quat.multiply(math.rollQuat);

      const s = scales[i] * (1 + audio.beatPulse * 0.12);
      math.scale.setScalar(s);
      math.matrix.compose(math.pos, math.quat, math.scale);
      mesh.setMatrixAt(i, math.matrix);

      // Teinte papier qui capte un reflet doré / bleuté sur les pics audio
      if (audio.isLive && i % 3 === 0) {
        const sparkle = Math.max(0, Math.sin(phases[i] + time * 4.0)) * audio.highs;
        palette.work
          .copy(palette.paper)
          .lerp(palette.accent, ((i % 5) / 4) * 0.25 + audio.mids * 0.18)
          .lerp(palette.peak, Math.min(1, sparkle * 0.85 + audio.beatPulse * 0.35));
        mesh.setColorAt(i, palette.work);
      }
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (audio.isLive && mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
    }
  });

  return (
    <instancedMesh ref={meshRef} args={[geometry, material, count]} castShadow receiveShadow frustumCulled={false} />
  );
};
