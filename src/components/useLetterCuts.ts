import { useCallback, useEffect, useRef } from 'react';

/**
 * Entailles au survol : le texte ne bouge pas, mais le curseur laisse de fines coupures à travers les lettres,
 * comme des coups de lame, qui se referment doucement.
 *
 * Technique : un DÉCOUPAGE CSS (clip-path: path(...)). C'est une forme qui dit au navigateur quelle partie
 * de l'élément afficher. On trace un grand rectangle percé de fines fentes en forme de lentille (pointues aux
 * deux bouts) ; la règle « evenodd » transforme chaque fente en trou : à travers, on voit ce qu'il y a
 * derrière le texte (le fond, l'arbre). La forme est redessinée à chaque image tant qu'une entaille est
 * ouverte, directement sur l'élément (sans re-rendu React).
 *
 * Pourquoi pas un masque (mask-image) ? Un masque est une IMAGE : à chaque nouvelle image, le navigateur
 * doit la décoder, et pendant ce temps il considère le masque transparent… donc le texte disparaissait
 * au survol. Un clip-path est une forme géométrique, appliquée immédiatement.
 */

type Cut = { ax: number; ay: number; bx: number; by: number; born: number };

const LIFE = 1900; // durée de vie d'une entaille (ms) : ouverture rapide, maintien, puis cicatrisation
const OPEN = 0.07; // part de la vie consacrée à l'ouverture
const HEAL = 0.45; // part finale consacrée à la fermeture
const MAX_CUTS = 9;

const ease = (t: number) => 1 - Math.pow(1 - t, 3);

/** Fente en forme de lentille de A à B, d'épaisseur maximale `w` au milieu. */
const lensPath = (c: Cut, w: number) => {
  const dx = c.bx - c.ax;
  const dy = c.by - c.ay;
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * (w / 2);
  const ny = (dx / len) * (w / 2);
  const at = (t: number, k: number) => `${(c.ax + dx * t + nx * k).toFixed(1)} ${(c.ay + dy * t + ny * k).toFixed(1)}`;
  return `M${at(0, 0)} L${at(0.25, 0.75)} L${at(0.5, 1)} L${at(0.75, 0.75)} L${at(1, 0)} L${at(0.75, -0.75)} L${at(0.5, -1)} L${at(0.25, -0.75)} Z`;
};

export const useLetterCuts = (targetRef: React.RefObject<HTMLElement | null>) => {
  const cuts = useRef<Cut[]>([]);
  const stroke = useRef<{ x: number; y: number } | null>(null);
  const frame = useRef(0);

  const render = useCallback(() => {
    const el = targetRef.current;
    frame.current = 0;
    if (!el) return;
    const now = performance.now();
    cuts.current = cuts.current.filter((c) => now - c.born < LIFE);
    if (cuts.current.length === 0) {
      el.style.removeProperty('clip-path');
      return;
    }
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const maxWidth = Math.max(2, h * 0.035); // épaisseur d'une entaille : ≈ 3,5 % de la hauteur des lettres
    let holes = '';
    for (const c of cuts.current) {
      const t = (now - c.born) / LIFE;
      const open = t < OPEN ? ease(t / OPEN) : t > 1 - HEAL ? 1 - ease((t - (1 - HEAL)) / HEAL) : 1;
      if (open > 0.01) holes += lensPath(c, maxWidth * open);
    }
    // Grand rectangle (il déborde de l'élément pour ne jamais rogner les lettres) + fentes = trous (evenodd)
    const pad = h;
    const frameRect = `M${-pad} ${-pad} H${w + pad} V${h + pad} H${-pad} Z`;
    el.style.setProperty('clip-path', `path(evenodd, '${frameRect} ${holes}')`);
    frame.current = requestAnimationFrame(render);
  }, [targetRef]);

  /** À appeler à chaque mouvement du pointeur (coordonnées de l'écran). */
  const onPointerMove = useCallback(
    (clientX: number, clientY: number) => {
      const el = targetRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const x = clientX - r.left;
      const y = clientY - r.top;
      const margin = r.height * 0.15;
      if (x < -margin || y < -margin || x > r.width + margin || y > r.height + margin) {
        stroke.current = null; // hors des lettres : le prochain passage commence une nouvelle entaille
        return;
      }
      if (!stroke.current) {
        stroke.current = { x, y };
        return;
      }
      const dx = x - stroke.current.x;
      const dy = y - stroke.current.y;
      const d = Math.hypot(dx, dy);
      if (d < r.height * 0.4) return; // une entaille = un geste assez long
      // La lame dépasse un peu de chaque côté du geste : la coupure traverse bien la lettre
      const ext = 0.35;
      cuts.current.push({
        ax: stroke.current.x - dx * ext,
        ay: stroke.current.y - dy * ext,
        bx: x + dx * ext,
        by: y + dy * ext,
        born: performance.now(),
      });
      if (cuts.current.length > MAX_CUTS) cuts.current.shift();
      stroke.current = { x, y };
      if (!frame.current) frame.current = requestAnimationFrame(render);
    },
    [targetRef, render]
  );

  const onPointerLeave = useCallback(() => {
    stroke.current = null;
  }, []);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  return { onPointerMove, onPointerLeave };
};
