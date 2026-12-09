/**
 * Constantes partagées entre la scène et le Web Worker de croissance.
 * (Fichier sans Three.js, pour que le worker reste léger.)
 */

/** Rayon de la sphère-cœur (unités monde) */
export const CORE_RADIUS = 1.6;
/** Le mycélium ne s'étend pas au-delà (limite douce) */
export const MAX_NETWORK_RADIUS = 9;

/** Qui a laissé une trace : la croissance autonome de l'univers, un autre visiteur, ou ce navigateur */
export const OWNER = { auto: 0, others: 1, mine: 2 } as const;
export type Owner = (typeof OWNER)[keyof typeof OWNER];

/** Types de nœuds : extrémité d'un filament, embranchement, fusion de deux filaments (anastomose).
 *  Les deux derniers sont des nœuds « reliés » : ils clignotent. */
export const NODE_KIND = { tip: 0, branch: 1, fusion: 2 } as const;

/** Une trace = un geste qui fait pousser le mycélium vers un point */
export type TraceInput = { id: string; x: number; y: number; z: number; strength: number; owner: Owner };

/** Rythme d'apparition : instant de départ (s) + durée d'un pas de croissance (s) */
export type Pace = { start: number; step: number };

/** Ce que le worker renvoie après une croissance : des segments à ajouter + des spores */
export type GrowthChunk = {
  /** Numéro du premier segment (les numéros se suivent) */
  serialStart: number;
  count: number;
  from: Float32Array;
  to: Float32Array;
  birth: Float32Array;
  /** Distance le long du réseau depuis le cœur (sert aux impulsions lumineuses) */
  root: Float32Array;
  /** Épaisseur relative (1 à la base d'un filament, presque 0 à sa pointe) */
  width: Float32Array;
  owner: Float32Array;
  spores: {
    count: number;
    position: Float32Array;
    birth: Float32Array;
    size: Float32Array;
    owner: Float32Array;
    serial: Float32Array;
    root: Float32Array;
    /** Type de nœud (voir NODE_KIND) */
    kind: Float32Array;
  };
  /** Rayon actuel du réseau (la caméra recule quand il grandit) */
  radius: number;
};

export type WorkerRequest =
  | { type: 'init'; capacity: number }
  | { type: 'grow'; traces: TraceInput[]; pace: Pace; span?: number }
  | { type: 'auto'; counter: number; pace: Pace };

export type WorkerResponse = { type: 'chunk'; chunk: GrowthChunk };
