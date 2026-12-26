// Événements de l'iPhone du bureau (contact), partagés entre la scène 3D, le rig caméra et l'interface.
export const OPEN_PHONE = "open-phone";
export const CLOSE_PHONE = "close-phone";
// survol : detail = { on: boolean, x, y } (position du curseur en pixels) → bulle « appel manqué de maman… »
export const PHONE_HOVER = "phone-hover";
// bouton « Voir les projets » de la fiche : l'intro s'efface sur le site
export const PHONE_PROJECTS = "phone-projects";
// open = demandé ; e = progression lissée du vol de caméra (0 → 1), écrite par CameraRig
export const phone = { open: false, e: 0 };
