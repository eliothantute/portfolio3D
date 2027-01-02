// Événements du carnet (ouverture/fermeture) partagés entre la scène 3D, le rig caméra et l'interface.
export const OPEN_NOTEBOOK = "open-notebook";
export const CLOSE_NOTEBOOK = "close-notebook";
export const NOTEBOOK_PAGE = "notebook-page"; // tourne la page (0 ↔ 1)
// téléphone tenu droit : le carnet se lit une page à la fois (gauche puis droite), sans la page « Labo »
export const isPortrait = () => window.innerWidth / window.innerHeight < 0.8;
