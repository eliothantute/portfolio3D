import { Language } from '../../types';
import { BOOK } from './draw';
import { LAB_COVER, LAB_PHOTO, drawLabPages } from './labPages';
import { pageRectToWorld, type Key, type Story } from './book';

const { W, D } = BOOK;
/** téléphone : la page de droite seule, en pleine largeur (le projet ou l'expérience en cours se lit) */
const RIGHT_PAGE = { target: [W / 2, 0, 0.004] as [number, number, number], dir: [0, 1, 0.12] as [number, number, number], w: W * 1.06, h: D * 1.04 };

/**
 * Carnet « Labo » (transition vers les expériences) :
 *   0    → 0,12  le carnet vert, fermé, vu de loin ;
 *   0,12 → 0,40  la caméra s'approche, il s'ouvre (page de garde + sommaire / N°01 Whispers) ;
 *   0,48 → 0,90  la caméra plonge dans la photo de Whispers (une vraie vidéo) jusqu'au plein écran, au cadrage
 *                exact de la première scène du Labo qui prend le relais.
 */
export function labStory(lang: Language): Story {
  const photo = pageRectToWorld(LAB_PHOTO);
  const keys: Key[] = [
    { t: 0, target: [W / 2, 0, 0], dir: [0.45, 1, 1.15], w: 0.6, h: 0.46 },
    { t: 0.3, target: [W * 0.25, 0, 0], dir: [0.2, 1, 0.55], w: 0.47, h: 0.34 },
    { t: 0.48, target: [0, 0, 0.005], dir: [0, 1, 0.2], w: 0.42, h: 0.3, portrait: RIGHT_PAGE },
    { t: 0.72, target: photo.center, dir: [-0.04, 1, 0.1], w: photo.w * 1.7, h: photo.h * 1.7 },
    { t: 0.9, target: photo.center, dir: [0, 1, 0], w: photo.w, h: photo.h, cover: true },
    { t: 1, target: photo.center, dir: [0, 1, 0], w: photo.w, h: photo.h, cover: true },
  ];
  return {
    pages: () => drawLabPages(lang),
    coverColor: LAB_COVER,
    open: [0.12, 0.4],
    keys,
    video: { rect: LAB_PHOTO, poster: '/video/lab/whispers-poster.jpg', src: '/video/lab/whispers.mp4', selector: '[data-lab-first] video' },
  };
}
