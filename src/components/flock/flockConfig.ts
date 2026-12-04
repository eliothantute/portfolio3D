// Réglages partagés de la scène « Murmuration » (page /lab/flock).
// Toutes les distances sont en unités Three.js ; la statue est centrée sur l'origine.

export const FLOCK_COLORS = {
  bg: '#d6dde8',
  fog: '#d6dde8',
  floor: '#cfd7e3',
  paper: '#f7f6f2',
  paperAccent: '#7e9ec9',
  paperPeak: '#e8b878',
  ring: '#8aa4c8',
} as const;

export const STATUE = {
  modelUrl: '/models/youth-binding-his-hair.glb',
  x: 0.35,
  z: -0.3,
  floorY: -1.55,
  plinthHeight: 0.34,
  plinthRadius: 0.68,
  topY: 1.55,
  avoidRadius: 0.92,
} as const;

export const BOIDS = {
  desktopCount: 850,
  mobileCount: 420,
  minSpeed: 1.4,
  maxSpeed: 4.4,
  baseOrbitRadius: 2.35,
  orbitHeightMin: -1.15,
  orbitHeightMax: 1.85,
  // Poids des 3 règles de Reynolds + guidage autour de la statue
  separationDist: 0.42,
  neighborDist: 1.05,
  separationWeight: 2.1,
  alignmentWeight: 1.15,
  cohesionWeight: 0.95,
  orbitWeight: 1.35,
  pointerRadius: 2.2,
} as const;

export type FlockMode = 'orbit' | 'vortex' | 'scatter';

export const FLOCK_MODES: readonly FlockMode[] = ['orbit', 'vortex', 'scatter'] as const;
