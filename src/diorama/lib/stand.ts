import * as THREE from "three";

/**
 * Support d'ordinateur sous le MacBook (comme les pros : un pupitre en alu, l'ordinateur légèrement incliné vers
 * l'utilisateur, l'écran plus à hauteur d'yeux). Tout le MacBook (châssis, écran, interface posée sur l'écran, halo)
 * pivote d'un bloc autour de son arête avant, posée sur le support : ces éléments gardent donc leurs coordonnées
 * d'origine. Seules les caméras qui visent l'écran doivent être recalées : `toDesk` / `dirToDesk` le font.
 */
export const STAND = {
  angle: (15 * Math.PI) / 180, // inclinaison du plan du clavier (l'arrière monte) ; l'écran suit, il pivote avec le châssis
  lift: 0.016, // hauteur de l'arête avant du MacBook au-dessus de la table (épaisseur du support à l'avant)
  z: 0.007, // z de l'arête avant du MacBook (bord de sa base)
  thickness: 0.007, // épaisseur du plateau du support
} as const;

const PIVOT = new THREE.Vector3(0, 0, STAND.z);
const ROT = new THREE.Matrix4().makeRotationX(STAND.angle);
const SHIFT = new THREE.Vector3(0, STAND.lift, STAND.z);

/** Point du repère « MacBook posé à plat » → même point une fois le MacBook sur son support. */
export const toDesk = (p: THREE.Vector3) => p.clone().sub(PIVOT).applyMatrix4(ROT).add(SHIFT);
/** Direction (normale, etc.) du repère « à plat » → sur le support. */
export const dirToDesk = (d: THREE.Vector3) => d.clone().applyMatrix4(ROT).normalize();
