import * as THREE from 'three';

/**
 * Direction artistique : minimalisme cosmique, monochrome.
 * Noir bleuté profond, et une seule teinte pour la structure — le blanc lunaire — déclinée en intensités :
 * atténuée pour la profondeur, lunaire pour la matière, blanc pur pour les éclats.
 */
export const KARMA_COLORS = {
  void: '#03040A',
  /** Éclats : croissance, impulsions, vos traces, nœuds qui clignotent */
  light: '#FFFFFF',
  /** Blanc lunaire : la structure */
  lunar: '#DCE6FF',
  /** Lunaire atténué : profondeur, ondes, croissance autonome, nébuleuse */
  dim: '#8E9AB8',
} as const;

/** Rayon de la sphère centrale (unités monde), partagé avec le worker de croissance */
export { CORE_RADIUS } from './growth/constants';

/** Nombre maximum d'ondes simultanées et de traces mémorisées (taille des tableaux envoyés aux shaders). */
export const MAX_RIPPLES = 8;
export const MAX_TRACES = 24;
/** Impulsions simultanées qui parcourent le mycélium */
export const MAX_PULSES = 6;
/** Éruptions simultanées au plus (sursauts ponctuels de certaines ramifications) */
export const MAX_FLARES = 8;

export type KarmaQuality = {
  /** Particules de l'entité centrale */
  core: number;
  /** Particules qui portent des filaments (prises parmi celles de la surface) */
  nodes: number;
  /** Poussière cosmique autour */
  dust: number;
  /** Segments du mycélium gardés en mémoire (au-delà, les plus anciens se dissolvent) */
  segments: number;
};

/**
 * Nombre de particules selon l'appareil. Tout est animé sur la carte graphique, mais chaque particule
 * a un coût de dessin : on en met moins sur mobile et sur les machines modestes.
 */
export const pickQuality = (): KarmaQuality => {
  const mobile = window.matchMedia('(max-width: 767px), (pointer: coarse)').matches;
  const cores = navigator.hardwareConcurrency || 4;
  if (mobile) return { core: 9000, nodes: 650, dust: 2200, segments: 70000 };
  if (cores <= 4) return { core: 14000, nodes: 1000, dust: 3500, segments: 140000 };
  return { core: 22000, nodes: 1500, dust: 5000, segments: 240000 };
};

/** Couleurs converties une fois pour toutes (Three.js travaille en espace linéaire). */
export const colorUniforms = () => ({
  uLight: { value: new THREE.Color(KARMA_COLORS.light) },
  uLunar: { value: new THREE.Color(KARMA_COLORS.lunar) },
  uDim: { value: new THREE.Color(KARMA_COLORS.dim) },
});
