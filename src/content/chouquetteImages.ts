import pains from '../assets/chouquette/pains.webp';
import epicerie1 from '../assets/chouquette/epicerie-1.webp';
import epicerie2 from '../assets/chouquette/epicerie-2.webp';
import confitures from '../assets/chouquette/confitures.webp';
import tomatePersil from '../assets/chouquette/tomate-persil.webp';
import chouKale from '../assets/chouquette/chou-kale.webp';
import quinoa from '../assets/chouquette/quinoa.jpg';
import pastequeFeta from '../assets/chouquette/pasteque-feta.webp';
import bleFume from '../assets/chouquette/ble-fume.jpg';

export interface FoodImage {
  src: string;
  alt: string;
}

// Photos from Chouquette — La Manufacture, used on its case study and on the food offer page.
export const CHOUQUETTE_IMAGES: FoodImage[] = [
  { src: tomatePersil, alt: 'Salade tomates et persil, Chouquette — La Manufacture' },
  { src: pains, alt: 'Pains au levain enfournés à la main' },
  { src: confitures, alt: 'Pots de confitures maison' },
  { src: chouKale, alt: 'Salade de chou kale' },
  { src: epicerie1, alt: 'Produits d’épicerie fine et pain de campagne' },
  { src: quinoa, alt: 'Salade de quinoa, betterave et pois chiches' },
  { src: pastequeFeta, alt: 'Salade pastèque et feta' },
  { src: epicerie2, alt: 'Terrines et crème de betterave servies avec du pain' },
  { src: bleFume, alt: 'Salade de blé fumé, aubergines, tomates et épinards' },
];
