import * as THREE from "three";

// Écran du MacBook (rabattable) : `closed` = consigne, `c` = 0 ouvert … 1 fermé (animé par <LaptopLid />).
// Le pivot du .glb (MacBook_LidPivot, sur la charnière) est enregistré au chargement du modèle.
export const laptop = { closed: false, c: 0, pivot: null as THREE.Object3D | null };
// ouvert = −0,489 rad : écran incliné de 28° vers l'arrière (il était à 18° : trop droit, comme posé sur un support)
export const LID_OPEN = -0.489, LID_CLOSED = 1.553; // rotation X du pivot (rad)

if (typeof window !== "undefined" && import.meta.env.DEV) (window as unknown as { __laptop: unknown }).__laptop = laptop;
