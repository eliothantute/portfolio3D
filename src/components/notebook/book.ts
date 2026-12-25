import { BOOK, PH, PW, type BookPages, type Rect } from './draw';

/** Types et géométrie partagés par la scène des carnets (NotebookScene) et leurs configurations (stories). */
const { W, D } = BOOK;
export const T = 0.008; // épaisseur du bloc de pages

/** Position d'un cadre de la page du dessous (en pixels de page) dans le monde : centre et taille. */
export function pageRectToWorld(r: Rect) {
  return {
    center: [((r.x + r.w / 2) / PW) * W, T + 0.0004, -D / 2 + ((r.y + r.h / 2) / PH) * D] as [number, number, number],
    w: (r.w / PW) * W,
    h: (r.h / PH) * D,
  };
}

/**
 * Plans clés de caméra : cible + direction de vue + cadre à faire tenir à l'écran, reliés par une courbe douce.
 * La distance est calculée pour chaque format d'écran (le même cadrage tient sur un écran large comme sur un
 * téléphone). `cover` : le cadre remplit tout l'écran (on déborde plutôt que de laisser des bords).
 */
export type Key = {
  t: number;
  target: [number, number, number];
  dir: [number, number, number];
  w: number;
  h: number;
  cover?: boolean;
  /** écran en hauteur (téléphone) : cadrage remplacé (ex. la seule page de droite, pour qu'elle se lise) */
  portrait?: Partial<Omit<Key, 't' | 'portrait'>>;
};

export type Story = {
  /** dessine les pages (canvas) */
  pages: () => Promise<BookPages>;
  /** couleur de la tranche de la couverture */
  coverColor: string;
  /** ouverture de la couverture et feuilletage, en progression */
  open: [number, number];
  flips?: [number, number];
  keys: Key[];
  /** vidéo collée sur la page du dessous (carnet du labo) */
  video?: { rect: Rect; poster: string; src: string; selector: string };
};

