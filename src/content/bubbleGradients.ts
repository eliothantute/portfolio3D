// Dégradés à 3 couleurs des bulles de l'arbre du hero (un nouveau à chaque survol).
// Partagés avec la liste des projets, qui reprend les mêmes couleurs au survol.
// Fichier sans Three.js : il peut être importé partout sans alourdir la page.
export const BUBBLE_GRADIENTS: [string, string, string][] = [
  ['#ff4e50', '#fc913a', '#f9d423'], // coucher de soleil
  ['#00c9a7', '#92fe9d', '#f9f871'], // tropical
  ['#1fa2ff', '#12d8fa', '#a6ffcb'], // océan
  ['#8e2de2', '#e040fb', '#ff6ec4'], // baie
  ['#7f00ff', '#3a86ff', '#00f5d4'], // aurore boréale
  ['#ff6ec4', '#7873f5', '#4adede'], // bonbon
  ['#c31432', '#ff512f', '#ffb347'], // feu
  ['#56ab2f', '#a8e063', '#fff95b'], // citron vert
  ['#ff3cac', '#784ba0', '#2b86c5'], // néon
];

/** Luminosité perçue moyenne d'un dégradé (0 = noir, 1 = blanc), pour choisir un texte noir ou blanc lisible. */
export const gradientLuminance = (stops: string[]) =>
  stops.reduce((sum, hex) => {
    const n = parseInt(hex.slice(1), 16);
    const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    return sum + (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  }, 0) / stops.length;
