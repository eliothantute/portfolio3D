// Réglages partagés de la scène « Aquarium » (page /lab/aquarium).
// Toutes les distances sont en unités Three.js ; l'aquarium est centré sur l'origine.

export const TANK = {
  minX: -4.3,
  maxX: 4.3,
  minZ: -1.3,
  maxZ: 1.1,
  sandY: -1.55, // niveau du sable
  surfaceY: 1.06, // surface de l'eau : au niveau du front des statues, comme sur la vidéo
};

// Zone où les poissons nagent librement (un peu à distance du sable et de la surface)
export const SWIM = {
  minY: TANK.sandY + 0.4,
  maxY: TANK.surfaceY - 0.35,
};

// Volume approximatif du buste, que les poissons contournent
export const BUST = { x: 0.7, z: -0.55, radius: 0.95, topY: 1.35 };

// Cadrage cinématique : point visé par la caméra (la statue un peu à droite, comme dans la vidéo)
// et demi-hauteur visible (de la surface de l'eau jusqu'au sable).
export const VIEW = { x: 0.3, y: 0.02, halfHeight: 1.72 };

// Calque (layer) Three.js des objets solides (statue, poissons, billes), en plus du calque 0.
// L'effet « toucher l'eau » s'en sert pour dessiner leur silhouette et ne pas les déformer.
export const OBJECT_LAYER = 3;
/** Ajoute un objet (et tous ses enfants) au calque des objets solides. */
export const addToObjectLayer = (object: { traverse: (cb: (o: { layers: { enable: (l: number) => void } }) => void) => void }) =>
  object.traverse((o) => o.layers.enable(OBJECT_LAYER));

export const FISH_COUNT = 6;
export const MAX_BALLS = 16;
export const BALL_RADIUS = 0.075;

export type Primary = 'red' | 'yellow' | 'blue';
export const PRIMARIES: Primary[] = ['red', 'yellow', 'blue'];

export const BALL_COLORS: Record<Primary, string> = {
  red: '#e8402f',
  yellow: '#f3c531',
  blue: '#2546e8',
};

export const MARBLE_WHITE = '#f1f1ee';

// Mélange façon peinture : deux primaires donnent une secondaire (bleu + jaune = vert…).
// Au troisième pigment différent, le poisson redevient blanc et le cycle recommence.
const MIX: Record<string, string> = {
  '': MARBLE_WHITE,
  red: BALL_COLORS.red,
  yellow: BALL_COLORS.yellow,
  blue: BALL_COLORS.blue,
  'red+yellow': '#f2811f',
  'blue+yellow': '#3fc63a',
  'blue+red': '#7a3ee4',
};

export const fishColorFor = (pigments: Set<Primary>): string => {
  if (pigments.size >= PRIMARIES.length) return MIX[''];
  return MIX[[...pigments].sort().join('+')];
};
