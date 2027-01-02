import * as THREE from "three";
import { dirToDesk, toDesk } from "./stand";

// Repère : y vers le haut, dessus du verre à y = 0, caméra côté +z. Unités : mètres.
// L'écran du MacBook (à plat) est centré vers (0, 0.114, -0.237) et regarde vers (0, 0.31, 0.95) ; sur son support, tout pivote de STAND.angle.
export type Keyframe = { t: number; pos: THREE.Vector3; target: THREE.Vector3; fov: number };
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// Table (plateau) : position / lacet ; tout ce qui est « sur la table » est exprimé dans ce repère (la fenêtre, entre autres).
export const TABLE_POSE = { position: [-0.016, 0, -0.184] as [number, number, number], rotationY: -0.253, depthScale: 0.9 };
// Fenêtre : un pan de mur posé sur le bord gauche de la table (repère de la table). `turn` = lacet en plus pour l'offrir à la caméra.
// pan de mur de la taille de la table : exactement sa profondeur (71 cm ; `front` / `back` = longueur de part et d'autre du centre de la fenêtre), posé SUR le bord gauche du plateau (face extérieure à fleur du chant, base enfoncée de 1 cm dans le plateau : pas de jour)
export const WALL = { front: 0.355, back: 0.355, h: 1.8, t: 0.03, y0: -0.01 }; // 1,8 m : assez haut pour remplir tout l'écran quand on regarde par la fenêtre (le champ vertical d'un téléphone est large)
export const WIN = { w: 0.46, h: 0.5, cy: 0.5 }; // ouverture, centrée en x
export const WINDOW_POSE = { position: [-0.605, 0, 0] as [number, number, number], turn: 0 };
// centre de la vitre et normale (vers l'intérieur), dans le monde : cibles de la caméra quand on « regarde dehors »
export function windowFrame() {
  const m = new THREE.Matrix4()
    .compose(new THREE.Vector3(...TABLE_POSE.position), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), TABLE_POSE.rotationY), new THREE.Vector3(1, 1, 1))
    .multiply(new THREE.Matrix4().compose(new THREE.Vector3(...WINDOW_POSE.position), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2 + WINDOW_POSE.turn), new THREE.Vector3(1, 1, 1)));
  const center = new THREE.Vector3(0, WIN.cy, 0).applyMatrix4(m);
  const normal = new THREE.Vector3(0, 0, 1).transformDirection(m);
  return { center, normal };
}
export const WINDOW_FRAME = windowFrame();

// (valeurs d'origine du MacBook à plat, ramenées sur le support par toDesk : voir stand.ts)
const SCREEN_CENTER = toDesk(v(0, 0.114, -0.237));
const SCREEN: Keyframe = { t: 0, pos: toDesk(v(0, 0.2, 0.09)), target: SCREEN_CENTER, fov: 34 };

export const KEYFRAMES: Keyframe[] = [
  SCREEN,                                                                                    // 0–25 %  l'illusion : plan serré sur l'écran
  { ...SCREEN, t: 0.25 },
  { t: 0.55, pos: v(0.06, 0.42, 0.66), target: v(0.02, 0.03, -0.03), fov: 38 },               // 25–55 % la révélation
  { t: 0.66, pos: v(-0.22, 0.4, 0.62), target: v(-0.2, 0.02, 0.0), fov: 36 },                 // 55–80 % détails : carnet (gauche)…
  { t: 0.8, pos: v(0.16, 0.42, 0.7), target: v(0.2, 0.05, -0.06), fov: 37 },                   // …puis rouleau de PQ et bouteille (droite)
  { t: 0.95, pos: v(0.4, 0.66, 0.62), target: v(-0.18, 0.2, -0.2), fov: 63 },            // 80–100 % vue d'ensemble = point de vue de la photo (un peu reculé pour l'écran large)
  { t: 1, pos: v(0.4, 0.66, 0.62), target: v(-0.18, 0.2, -0.2), fov: 63 },
];

// Portrait (téléphone) : la table (1,24 m) ne tient pas en largeur sans rendre les objets minuscules → parcours vertical
// dédié, plans plus plongeants et champ plus large (vfov 55–62 ≈ hfov 28–32° sur un écran 9:19,5).
const S_NORMAL = dirToDesk(v(0, 0.309, 0.951));
const P_INTRO_TARGET = v(0, 0.045, -0.2);
export const KEYFRAMES_PORTRAIT: Keyframe[] = [
  // écran pleine largeur, visée un peu sous l'écran : il remonte vers le haut du cadre (plus de vide en haut, le bol respire)
  { t: 0, pos: SCREEN_CENTER.clone().addScaledVector(S_NORMAL, 0.68), target: P_INTRO_TARGET, fov: 58 },
  { t: 0.25, pos: SCREEN_CENTER.clone().addScaledVector(S_NORMAL, 0.68), target: P_INTRO_TARGET, fov: 58 },
  { t: 0.55, pos: v(0.02, 1.48, 0.83), target: v(0.02, 0.0, -0.06), fov: 64 },                           // tout le bureau vu de haut et de loin : carnet, téléphone, ventilateur visibles avec leurs points
  { t: 0.66, pos: v(-0.29, 0.66, 0.36), target: v(-0.29, 0.0, -0.1), fov: 56 },                          // carnet + figurine + iPhone
  { t: 0.72, pos: WINDOW_FRAME.center.clone().addScaledVector(WINDOW_FRAME.normal, 1.45).add(v(0, 0.18, 0)), target: WINDOW_FRAME.center.clone(), fov: 58 }, // fenêtre vue de plus loin (≈ 65 % de la largeur) : le tap la fait remplir tout l'écran
  // ventilateur et PQ, vus de biais pour que le rouleau ne cache pas le ventilateur ; le plan reste fixe de 78 à 86 % : on a le temps de les toucher
  { t: 0.78, pos: v(0.2, 0.74, 0.22), target: v(0.47, 0.04, -0.28), fov: 58 },
  { t: 0.86, pos: v(0.2, 0.74, 0.22), target: v(0.47, 0.04, -0.28), fov: 58 },
  // fin = chapitre « projets » : MacBook au centre, assez près pour que la liste de l'écran se lise et se touche du doigt
  // (la table entière rendait les lignes minuscules) ; bol, chips et bouteille restent dans le cadre
  { t: 0.95, pos: v(0.07, 0.64, 0.45), target: v(0.06, 0.05, -0.12), fov: 58 },
  { t: 1, pos: v(0.07, 0.64, 0.45), target: v(0.06, 0.05, -0.12), fov: 58 },
];

const ease = (u: number) => u * u * (3 - 2 * u);

export function sampleCamera(p: number, outPos: THREE.Vector3, outTarget: THREE.Vector3, portrait = false): number {
  const k = portrait ? KEYFRAMES_PORTRAIT : KEYFRAMES;
  let i = 0;
  while (i < k.length - 2 && p > k[i + 1].t) i++;
  const a = k[i], b = k[i + 1];
  const u = ease(THREE.MathUtils.clamp((p - a.t) / (b.t - a.t), 0, 1));
  outPos.lerpVectors(a.pos, b.pos, u);
  outTarget.lerpVectors(a.target, b.target, u);
  return THREE.MathUtils.lerp(a.fov, b.fov, u);
}

// Disposition calée sur public/models/eliotlab_reference.png : la pose de la caméra de la photo a été résolue à partir
// des 4 coins de l'écran du MacBook (PnP, erreur ≈ 3 px), puis chaque objet a été rétro-projeté sur la table.
// Le MacBook reste à l'origine ; la table, le mur et les objets sont placés autour de lui.
type Pose = { position: [number, number, number]; rotationY: number; scale?: number };
export const PHOTO_CAMERA = { pos: [0.238, 0.457, 0.387] as const, target: [0.015, -0.032, -0.207] as const, vfov: 58.8 };
export const WALL_POSE = { position: [0.078, 0.55, -0.55] as [number, number, number], rotationY: -0.253 };
// souris du bureau sur mobile : posée devant le bol, dans le tout premier plan (on peut la saisir dès l'arrivée)
export const MOUSE_MOBILE: Pose = { position: [0.108, 0, 0.14], rotationY: 1.5, scale: 1.15 };
export const PLACEMENT: Record<"bowl" | "bag" | "mouse" | "figurine" | "card" | "flyer", Pose> = {
  bowl: { position: [0.045, 0, 0.05], rotationY: 0.4 }, // centre du bol ≈ (0, 0.07) ; baguettes vers le sac
  bag: { position: [0.257, 0, -0.07], rotationY: 0.075, scale: 1.12 },
  mouse: { position: [0.2, 0, 0.13], rotationY: 1.5, scale: 1.15 }, // boutons vers l'arrière-droite
  figurine: { position: [-0.205, 0, -0.145], rotationY: 0.5 },
  card: { position: [-0.2, 0.0012, -0.33], rotationY: 0.13 },
  flyer: { position: [-0.411, 0.0015, -0.499], rotationY: 0.75 },
};
// pot à stylos : coin avant gauche de la table, devant le carnet
export const PEN_KIT: Pose = { position: [-0.46, 0, -0.01], rotationY: 0.5, scale: 0.1 };
// iPhone posé écran vers le haut, devant le carnet, côté gauche de la table (y négatif : l'objectif arrière s'enfonce dans le plateau, le corps repose dessus)
export const PHONE_POSE = { position: [-0.19, -0.004, 0.06] as [number, number, number], rotationY: 0.35 };
// portrait (téléphone) : couché devant le carnet, dans le plan « carnet + figurine » (le plan large le coupait au bord)
export const PHONE_POSE_PORTRAIT = { position: [-0.28, -0.004, 0.055] as [number, number, number], rotationY: 1.25 };
// carnet : centre de la page et orientation (recalé par rapport à la photo : ouvert, la double page doit tenir sur la table sans toucher le MacBook) (le .glb a son propre placement : centre (-0.37, 0, 0.03), lacet 0.174)
export const NOTEBOOK_POSE = { position: [-0.35, 0, -0.17] as [number, number, number], rotationY: 0.3 };
// carnet ouvert : il se soulève au-dessus du pot à stylos et s'écarte du mur (la couverture rabattue y entrait)
export const NOTEBOOK_OPEN_POSE = { position: [-0.27, 0.16, -0.15] as [number, number, number], rotationY: 0.22 };
// point visé caméra quand le carnet est ouvert : la spirale (centre de la double page), à 0,095 m à gauche du centre
export const NOTEBOOK_FOCUS: [number, number, number] = [
  NOTEBOOK_OPEN_POSE.position[0] - 0.095 * Math.cos(NOTEBOOK_OPEN_POSE.rotationY),
  NOTEBOOK_OPEN_POSE.position[1] + 0.01,
  NOTEBOOK_OPEN_POSE.position[2] + 0.095 * Math.sin(NOTEBOOK_OPEN_POSE.rotationY),
];
// bouteille : centre dans le .glb, cible sur la photo (juste à droite de l'arrière du MacBook), étiquette face caméra
export const POCARI_CENTER: [number, number, number] = [0.235, 0, -0.17];
export const POCARI_TARGET: [number, number, number] = [0.2, 0, -0.27];
export const POCARI_ROT_Y = 0.25;
