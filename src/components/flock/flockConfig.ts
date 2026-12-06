// Réglages partagés de la scène « Whispers » (page /lab/whispers).
// Toutes les distances sont en unités Three.js ; la statue est centrée sur l'origine.

// Une seule teinte froide pour toute la scène : murs, sol, socle, statue et papier partent du même
// blanc bleuté, puis l'éclairage froid les teinte ensemble (comme l'image de référence)
export const COOL_WHITE = '#cfd8e5';
export const FLOCK_COLORS = {
  bg: '#9dadc4', // fond et brume : le bleu des murs dans l'ombre
  fog: '#9dadc4',
  wallTone: COOL_WHITE, // lavis des murs et du sol
  floorTone: '#c3cede',
  wallShade: '#8d9eb7',
  plinth: COOL_WHITE, // bloc de marbre, même blanc bleuté que la statue
  paper: '#050608', // corbeaux : noir profond (pensées sombres)
  paperAccent: '#141824', // à peine bleuté, pour varier légèrement d'un oiseau à l'autre
  paperPeak: '#05060a',
  crowSheen: '#3a3f7a', // reflet bleu-violet des plumes de corbeau, sur les bords des ailes
  ring: '#7d90aa', // = « deep » de l'aquarium
} as const;

/**
 * La pièce = un angle de deux murs (comme l'image de référence) : le mur du fond (z = backZ) et le mur
 * de gauche (x = cornerX) se rejoignent derrière la statue, à gauche. Les deux murs partent de l'angle
 * sur `length` mètres ; le reste de la scène se fond dans la brume bleutée.
 */
export const ROOM = {
  cornerX: -2.7, // mur de gauche, ≈ 3 m à gauche de la statue
  backZ: -2.3, // mur du fond, ≈ 2 m derrière la statue
  length: 18,
  height: 10,
  floorY: -1.55,
} as const;

export const STATUE = {
  modelUrl: '/models/flock/thinker-rodin.glb',
  x: 0.35,
  z: -0.3,
  floorY: -1.55,
  plinthHeight: 0.34,
  plinthRadius: 0.88,
  topY: 1.28,
} as const;

/**
 * Vol en spirale : chaque oiseau est une pensée qui naît au-dessus de la tête du Penseur,
 * s'élargit en tournant autour de la statue, puis s'échappe vers le puits de lumière.
 */
export const FLIGHT = {
  desktopCount: 64,
  mobileCount: 42,
  loopSeconds: 19, // temps pour qu'un oiseau parcoure toute la spirale
  turns: 1.75, // nombre de tours autour de la statue pendant la montée
  endY: 6.2, // sortie : au-dessus du cadre, vers le puits de lumière
  radiusMin: 1.0, // la nuée serre la statue de plus près : elle l'assiège
  radiusMax: 2.3, // la spirale s'évase à mi-hauteur
  // Centre de la spirale décalé vers la pièce : les oiseaux ne frôlent pas les murs de l'angle
  centerOffsetX: 0.55,
  centerOffsetZ: 0.85,
  ribbonWidth: 0.55, // épaisseur du ruban (écart entre oiseaux)
  scaleMin: 1.9,
  scaleMax: 2.9, // corbeaux : plus grands et plus imposants que les mouettes de papier d'origine
  pointerRadius: 2.2, // distance à laquelle une pensée remarque le curseur
  // Les oiseaux sont des pensées : ils naissent au-dessus de la tête du Penseur
  birthSpan: 0.22, // part du trajet pour passer de la tête à la spirale (0–1)
  birthPuff: 0.35, // petite montée juste après la naissance (la pensée « s'échappe »)
  dip: 1.7, // puis la spirale redescend autour de la statue avant de monter vers la lumière
} as const;

/**
 * Point de naissance des pensées : juste au-dessus du crâne du Penseur. La statue regarde à l'opposé
 * de l'angle des murs ; la tête, penchée sur la main, est donc un peu en avant de l'axe du socle.
 */
export const HEAD = {
  x: STATUE.x + 0.12,
  y: STATUE.topY + 0.04,
  z: STATUE.z + 0.08,
} as const;

/**
 * Influence des pensées sur l'état d'esprit : tant que les oiseaux noirs tournent autour du Penseur,
 * la statue est recouverte d'encre noire brillante. Écarter les oiseaux (curseur, clic) la lave peu à peu ;
 * quand on les laisse revenir, l'encre remonte doucement.
 * `clarity` : 0 = statue entièrement noire, 1 = marbre blanc et lumineux.
 */
export const INK = {
  scatterDistance: 0.35, // écart moyen des oiseaux (m) qui compte comme « nuée complètement dispersée »
  cleanRate: 0.8, // vitesse de lavage quand la nuée est dispersée (par seconde)
  returnRate: 1 / 7, // retour de l'encre quand on laisse les oiseaux revenir : statue entièrement noire en 7 s
  color: '#0a0c12', // encre : noir bleuté, pas totalement noir pour garder la lecture des volumes
  sheen: '#5d6f96', // reflet froid sur les bords et les reliefs de l'encre
} as const;
