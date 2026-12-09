import * as THREE from 'three';
import { CORE_RADIUS, KarmaQuality } from './karmaConfig';

/**
 * Construction des géométries, une seule fois au chargement. Ensuite tout bouge dans les shaders.
 * Un générateur pseudo-aléatoire « seedé » donne le même univers à chaque visite (et en développement).
 */
const mulberry32 = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const unit = (rand: () => number, out: number[]) => {
  const z = rand() * 2 - 1;
  const a = rand() * Math.PI * 2;
  const r = Math.sqrt(1 - z * z);
  out[0] = r * Math.cos(a);
  out[1] = r * Math.sin(a);
  out[2] = z;
  return out;
};

export type CoreGeometries = { points: THREE.BufferGeometry; filaments: THREE.BufferGeometry };

/**
 * Entité centrale : surtout une coquille (la surface de la sphère), plus un peu de matière à l'intérieur
 * pour la profondeur. Les `nodes` premières particules, sur la surface, portent les filaments.
 */
export const buildCore = ({ core, nodes }: KarmaQuality): CoreGeometries => {
  const rand = mulberry32(108);
  const positions = new Float32Array(core * 3);
  const seeds = new Float32Array(core);
  const sizes = new Float32Array(core);
  const u = [0, 0, 0];

  for (let i = 0; i < core; i++) {
    unit(rand, u);
    let r: number;
    let size: number;
    if (i < nodes) {
      r = CORE_RADIUS * (0.995 + rand() * 0.02);
      size = 1.1 + rand() * 0.5;
    } else if (rand() < 0.8) {
      // Coquille : épaisseur douce (somme de deux tirages = répartition en cloche)
      r = CORE_RADIUS * (0.95 + (rand() + rand()) * 0.045);
      size = rand() < 0.03 ? 2.2 + rand() * 1.1 : 0.55 + rand() * 0.75;
    } else {
      // Intérieur : plus dense vers la surface, plus petit, plus discret
      r = CORE_RADIUS * Math.cbrt(rand()) * 0.92;
      size = 0.45 + rand() * 0.45;
    }
    positions.set([u[0] * r, u[1] * r, u[2] * r], i * 3);
    seeds[i] = rand();
    sizes[i] = size;
  }

  const points = new THREE.BufferGeometry();
  points.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  points.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  points.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  // Les particules bougent dans le shader : la boîte englobante doit couvrir leur amplitude
  points.boundingSphere = new THREE.Sphere(new THREE.Vector3(), CORE_RADIUS * 2);

  return { points, filaments: buildFilaments(positions, nodes) };
};

/**
 * Filaments : chaque nœud est relié à ses deux plus proches voisins.
 * Pour ne pas comparer chaque nœud à tous les autres (n² comparaisons), on range les nœuds dans une
 * grille 3D dont la case fait la distance maximale : il suffit de regarder les 27 cases voisines.
 */
const buildFilaments = (positions: Float32Array, nodes: number) => {
  // Espacement moyen entre nœuds sur la sphère, d'où la portée des liens
  const spacing = Math.sqrt((4 * Math.PI * CORE_RADIUS * CORE_RADIUS) / nodes);
  const reach = spacing * 1.45;
  const key = (x: number, y: number, z: number) => `${x},${y},${z}`;
  const cell = (v: number) => Math.floor(v / reach);

  const grid = new Map<string, number[]>();
  for (let i = 0; i < nodes; i++) {
    const k = key(cell(positions[i * 3]), cell(positions[i * 3 + 1]), cell(positions[i * 3 + 2]));
    const list = grid.get(k);
    if (list) list.push(i);
    else grid.set(k, [i]);
  }

  const seen = new Set<number>();
  const segments: number[] = [];
  const seeds: number[] = [];
  for (let i = 0; i < nodes; i++) {
    const x = positions[i * 3];
    const y = positions[i * 3 + 1];
    const z = positions[i * 3 + 2];
    const cx = cell(x);
    const cy = cell(y);
    const cz = cell(z);
    const near: { j: number; d: number }[] = [];
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++)
        for (let dz = -1; dz <= 1; dz++) {
          for (const j of grid.get(key(cx + dx, cy + dy, cz + dz)) ?? []) {
            if (j === i) continue;
            const d = Math.hypot(positions[j * 3] - x, positions[j * 3 + 1] - y, positions[j * 3 + 2] - z);
            if (d < reach) near.push({ j, d });
          }
        }
    near.sort((a, b) => a.d - b.d);
    for (const { j } of near.slice(0, 2)) {
      const pair = Math.min(i, j) * nodes + Math.max(i, j);
      if (seen.has(pair)) continue;
      seen.add(pair);
      segments.push(x, y, z, positions[j * 3], positions[j * 3 + 1], positions[j * 3 + 2]);
      const s = (i * 0.618) % 1;
      seeds.push(s, s);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(segments, 3));
  geometry.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), CORE_RADIUS * 2);
  return geometry;
};

/** Poussière cosmique : un grand nuage légèrement aplati, de plus en plus clairsemé vers l'extérieur. */
export const buildDust = ({ dust }: KarmaQuality) => {
  const rand = mulberry32(7);
  const positions = new Float32Array(dust * 3);
  const seeds = new Float32Array(dust);
  const sizes = new Float32Array(dust);
  const u = [0, 0, 0];
  for (let i = 0; i < dust; i++) {
    unit(rand, u);
    const r = CORE_RADIUS * 2 + Math.pow(rand(), 1.7) * 13;
    positions.set([u[0] * r, u[1] * r * 0.72, u[2] * r], i * 3);
    seeds[i] = rand();
    sizes[i] = rand() < 0.04 ? 1.8 + rand() : 0.5 + rand() * 0.7;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 20);
  return geometry;
};
