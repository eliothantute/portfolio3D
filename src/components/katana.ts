/**
 * Outils du coup de katana, partagés par le hero et les titres tranchés (KatanaText).
 *
 * clipPolygon : découpe un rectangle (largeur × hauteur) par une droite passant par `start` et `end`,
 * et renvoie la moitié demandée (side = 1 ou -1) sous forme de `clip-path: polygon(...)` en %.
 * On affiche deux copies du mot, chacune masquée par une moitié : ensemble elles redonnent le mot entier,
 * et en les décalant on obtient l'effet « tranché ».
 */
export const clipPolygon = (
  width: number,
  height: number,
  start: { x: number; y: number },
  end: { x: number; y: number },
  side: 1 | -1
) => {
  const corners = [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: height },
    { x: 0, y: height },
  ];
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const distanceFromCut = (point: { x: number; y: number }) =>
    (dx * (point.y - start.y) - dy * (point.x - start.x)) * side;
  const clipped: { x: number; y: number }[] = [];

  for (let index = 0; index < corners.length; index += 1) {
    const current = corners[index];
    const previous = corners[(index + corners.length - 1) % corners.length];
    const currentDistance = distanceFromCut(current);
    const previousDistance = distanceFromCut(previous);
    const currentInside = currentDistance >= 0;
    const previousInside = previousDistance >= 0;

    if (currentInside !== previousInside) {
      const progress = previousDistance / (previousDistance - currentDistance);
      clipped.push({
        x: previous.x + (current.x - previous.x) * progress,
        y: previous.y + (current.y - previous.y) * progress,
      });
    }
    if (currentInside) clipped.push(current);
  }

  return `polygon(${clipped
    .map((point) => `${((point.x / width) * 100).toFixed(2)}% ${((point.y / height) * 100).toFixed(2)}%`)
    .join(', ')})`;
};
