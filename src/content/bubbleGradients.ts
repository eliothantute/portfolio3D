// Dégradés à 3 couleurs des bulles de l'arbre du hero (un nouveau à chaque survol).
// Partagés avec la liste des projets, qui reprend les mêmes couleurs au survol.
// Fichier sans Three.js : il peut être importé partout sans alourdir la page.
export const BUBBLE_GRADIENTS: [string, string, string][] = [
  // Palette « famille de l'arbre » : chaque dégradé reste dans une seule teinte (foncé → milieu → clair), et les six
  // teintes vont ensemble avec le beige, l'encre et le vert d'accent du site (verts, bleus-verts, terre cuite, ambre).
  // Pas de rose, de violet ni de néon : ils juraient avec le reste.
  ['#047857', '#10b981', '#6ee7b7'], // émeraude (l'accent du site)
  ['#0f766e', '#14b8a6', '#99f6e4'], // lagon
  ['#155e75', '#0891b2', '#67e8f9'], // mer
  ['#3f6b5b', '#7fb69e', '#cfe8da'], // sauge
  ['#9a3412', '#ea580c', '#fdba74'], // terre cuite
  ['#b45309', '#f59e0b', '#fcd34d'], // ambre
];

/** Luminosité perçue moyenne d'un dégradé (0 = noir, 1 = blanc), pour choisir un texte noir ou blanc lisible. */
export const gradientLuminance = (stops: string[]) =>
  stops.reduce((sum, hex) => {
    const n = parseInt(hex.slice(1), 16);
    const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    return sum + (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  }, 0) / stops.length;
