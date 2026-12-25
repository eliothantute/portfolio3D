// Ambiance jour / nuit : `night` est animé (0 = jour studio, 1 = nuit Chiang Mai) vers `target`, piloté par le bouton
// de Diorama.tsx (événement TOGGLE_NIGHT). Lu à chaque image par <Ambience /> (DioramaScene).
// Lampe de bureau : `lampOn` (clic sur la lampe, allumée automatiquement à la tombée de la nuit), `lamp` = valeur animée.
// L'ambiance de départ suit le thème du site (clé « theme-v2 » : « light » = nuit) : la nuit choisie sur le site est
// déjà là quand l'intro se joue. Dans l'autre sens, App.tsx écoute NIGHT_CHANGED et aligne le thème du site.
const startsAtNight = (() => {
  try {
    return typeof localStorage !== "undefined" && localStorage.getItem("theme-v2") === "light";
  } catch {
    return false;
  }
})();
const N = startsAtNight ? 1 : 0;
export const ambience = { night: N, target: N, lampOn: startsAtNight, lamp: N };
export const TOGGLE_NIGHT = "toggle-night";
export const NIGHT_CHANGED = "night-changed";
