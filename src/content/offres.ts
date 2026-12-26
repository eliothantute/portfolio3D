// Contenu des pages d'offre (/studios, /startups, /food).
// Modifiez les textes ici : la mise en page est gérée par src/pages/OffrePage.tsx.
import { CHOUQUETTE_IMAGES, type FoodImage } from './chouquetteImages';

const EMAIL = 'eliot.hantute@gmail.com';
const mail = (subject: string) => `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}`;

export interface Offre {
  slug: 'studios' | 'startups' | 'food';
  /** Titre de la carte sur l'accueil. */
  carte: string;
  /** Balise <title> et description pour le référencement. */
  seoTitle: string;
  seoDescription: string;
  promesse: string;
  probleme: string;
  livrables: string[];
  /** Identifiants des projets (voir src/data/projects.ts). */
  projets: string[];
  argument?: string;
  /** Mosaïque animée de photos affichée sous le titre. */
  mosaique?: FoodImage[];
  prix: string;
  cta: { label: string; href: string };
}

export const ETAPES = [
  { titre: 'Appel de 20 minutes', texte: 'On parle de votre projet, de vos délais et de votre budget. Sans engagement.' },
  { titre: 'Devis et acompte de 30 %', texte: 'Un devis clair, ligne par ligne. Le travail démarre à réception de l’acompte.' },
  { titre: 'Livraison + 1 semaine de corrections', texte: 'Je livre, puis je reste disponible une semaine pour les ajustements.' },
];

export const OFFRES: Offre[] = [
  {
    slug: 'studios',
    carte: 'Agences & studios : Intégration de maquettes, renfort et sous-traitance',
    seoTitle: 'Intégration de maquettes Figma en Next.js — Eliot Hantute',
    seoDescription:
      'Vos maquettes Figma deviennent des sites Next.js fidèles au pixel, animés avec GSAP, responsives et accessibles. Marque blanche possible.',
    promesse: 'Vos maquettes Figma deviennent des sites Next.js fidèles au pixel, animés, livrés dans les temps.',
    probleme:
      'Le design est terminé, mais personne dans l’équipe ne sait coder les animations ou la 3D. Les intégrations approximatives trahissent la maquette, et les allers-retours mangent vos délais.',
    livrables: [
      'Intégration fidèle au pixel de vos maquettes Figma',
      'Animations GSAP et 3D quand le design le demande',
      'Responsive et accessibilité, du mobile au grand écran',
      'Code propre en TypeScript, marque blanche possible',
      'Missions à la journée, renfort d’équipe ou sous-traitance ; ouvert à une collaboration plus longue ou à une embauche selon le projet',
    ],
    projets: ['atelier-berger', 'elora', 'aum-paris', 'disfocus'],
    argument: 'Un projet se livre en général en 1 à 2 jours, et encore plus vite quand vous arrivez avec une idée précise, vos assets et vos références.',
    prix: 'Tarif journalier à partir de 350 € HT',
    cta: { label: 'M’envoyer votre maquette', href: mail('Maquette à intégrer') },
  },
  {
    slug: 'food',
    mosaique: CHOUQUETTE_IMAGES,
    carte: 'Lieux, food & hôtellerie : Sites vitrines & réservation',
    seoTitle: 'Sites web pour marques food et hôtellerie — Eliot Hantute',
    seoDescription:
      'Des sites qui donnent faim : direction visuelle, produit mis en scène, carte ou e-shop, réservation, rapides sur mobile. 5 ans en cuisine professionnelle.',
    promesse: 'Des sites qui donnent faim.',
    probleme:
      'Votre site est daté et ne transmet ni le goût ni l’ambiance de vos produits. Vos clients le consultent sur leur téléphone, souvent juste avant de choisir où manger.',
    livrables: [
      'Direction visuelle et produit mis en scène (3D ou animation)',
      'Carte ou e-shop',
      'Réservation en ligne',
      'Rapide et lisible sur mobile',
    ],
    projets: ['chouquette', 'le-7-5-club'],
    argument: 'J’ai passé 5 ans en cuisine professionnelle : je parle le langage du métier.',
    prix: '350 € HT/jour — livraison en 1 à 2 jours',
    cta: { label: 'Parlons de votre projet', href: mail('Projet de site food / hôtellerie') },
  },
  {
    slug: 'startups',
    carte: 'Startup & tech : Landing pages & interfaces React',
    seoTitle: 'Landing pages et interfaces React pour startups — Eliot Hantute',
    seoDescription:
      'Des landing pages Next.js et des interfaces React rapides, claires, qui convertissent. Performance, SEO, intégration API ou CMS.',
    promesse: 'Des landing pages et interfaces React rapides, claires, qui convertissent.',
    probleme:
      'Vous avez besoin d’une page ou d’une interface professionnelle rapidement, sans mobiliser votre équipe produit. Chaque semaine sans page claire, ce sont des visiteurs qui repartent sans comprendre votre offre.',
    livrables: [
      'Landing page Next.js',
      'Composants React réutilisables',
      'Performance et SEO soignés',
      'Intégration à votre API ou à votre CMS',
    ],
    projets: ['qwerty-studio', 'roadmap', 'nari-os'],
    prix: 'À partir de 350 € HT/jour',
    // [À COMPLÉTER] Remplacer par votre lien de prise de rendez-vous (Calendly, Cal.com…).
    cta: { label: 'Réserver un appel de 20 minutes', href: mail('Appel de 20 minutes') },
  },
];

export const offreFor = (slug: string) => OFFRES.find((o) => o.slug === slug);
