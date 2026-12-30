import { OFFRES } from './content/offres';
import { PROJETS } from './content/projets';
import { projectsData } from './data/projects';
import { ALL_VIDEOS } from './components/VideoSections';

export const SITE_URL = 'https://eliotlab.fr';
// Nouveau nom à chaque changement d'image : les réseaux (WhatsApp, LinkedIn…) gardent l'ancienne en cache par adresse
export const DEFAULT_OG_IMAGE = '/og-image-hero.jpg';

export interface PageMeta {
  path: string;
  title: string;
  description: string;
  ogImage?: string;
}

export const PAGES: PageMeta[] = [
  {
    path: '/',
    title: 'Eliot Hantute — Développeur créatif 3D / WebGL',
    description:
      'Je conçois et je développe des interfaces soignées et animées (React, Next.js, GSAP, 3D). Intégration de maquettes, landing pages, sites food & hôtellerie.',
  },
  // Pages de section (accessibles depuis le hero et le menu accordéon)
  {
    path: '/offres',
    title: 'Offres — Eliot Hantute, développeur front-end',
    description: 'Intégration de maquettes et renfort d’équipe pour agences et studios ; landing pages et interfaces React pour les startups ; sites vitrines et réservation pour la food et l’hôtellerie.',
  },
  {
    path: '/projets',
    title: 'Projets — Sélection de travaux — Eliot Hantute',
    description: 'Sélection de projets front-end : sites, interfaces React, expériences 3D et animations. Études de cas détaillées.',
  },
  {
    path: '/labo',
    title: 'Labo — Expérimentations 3D, films et animations — Eliot Hantute',
    description: 'Projets personnels en cours : expériences 3D en temps réel (React Three Fiber, GLSL), films et animations.',
  },
  {
    path: '/portrait',
    title: 'Portrait — Eliot Hantute',
    description: 'Portrait d’Eliot Hantute, développeur front-end créatif à Paris : parcours, cuisine, musique et images.',
  },
  {
    path: '/contact',
    title: 'Contact — Eliot Hantute, développeur front-end',
    description: 'Disponible pour des missions freelance. Écrivez-moi pour parler de votre projet de site ou d’interface.',
  },
  ...OFFRES.map((o) => ({ path: `/${o.slug}`, title: o.seoTitle, description: o.seoDescription })),
  {
    path: '/lab/aquarium',
    title: 'Lab — Aquarium 3D interactif — Eliot Hantute',
    description:
      'Expérimentation React Three Fiber : un buste en marbre dans un aquarium, des poissons qui prennent la couleur des billes qu’ils attrapent.',
  },
  {
    path: '/lab/whispers',
    title: 'Lab — Whispers, 3D interactive — Eliot Hantute',
    description:
      'Expérimentation React Three Fiber : une nuée d’oiseaux en origami (InstancedMesh + GLSL + Boids) qui vole autour d’une statue et réagit à la musique.',
  },
  {
    path: '/lab/karma',
    title: 'Karma — Infinite Universe — Labo — Eliot Hantute',
    description:
      'Œuvre générative 3D interactive (React Three Fiber + GLSL) : une sphère de particules qui respire ; chaque geste crée une onde qui se propage et laisse une trace.',
  },
  // Une page par film du Labo (ouverte depuis les cartes de l'accueil)
  ...ALL_VIDEOS.map((v) => ({
    path: `/lab/${v.id}`,
    title: `${v.title.replace('’', "'")} — Labo — Eliot Hantute`,
    description: (v.description?.fr ?? 'Projet audiovisuel personnel : composition et production musicale, direction artistique des visuels 3D et développement du logiciel de conversion d’images en particules.').slice(0, 300),
  })),
  ...projectsData.fr
    .filter((p) => PROJETS[p.id])
    .map((p) => ({
      path: `/projets/${p.id}`,
      title: `${p.title} — Étude de cas — Eliot Hantute`,
      description: `${p.subtitle}. ${p.description}`.slice(0, 300),
      ogImage: p.image.startsWith('/') ? p.image : undefined,
    })),
];

export const metaFor = (path: string): PageMeta => {
  const clean = path.length > 1 ? path.replace(/\/+$/, '') : path;
  return PAGES.find((p) => p.path === clean) ?? PAGES[0];
};

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export const headTags = (meta: PageMeta): string => {
  const url = `${SITE_URL}${meta.path}`;
  const image = `${SITE_URL}${meta.ogImage ?? DEFAULT_OG_IMAGE}`;
  return [
    `<title>${escape(meta.title)}</title>`,
    `<meta name="description" content="${escape(meta.description)}" />`,
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:locale" content="fr_FR" />`,
    `<meta property="og:site_name" content="Eliot Lab" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:title" content="${escape(meta.title)}" />`,
    `<meta property="og:description" content="${escape(meta.description)}" />`,
    `<meta property="og:image" content="${image}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escape(meta.title)}" />`,
    `<meta name="twitter:description" content="${escape(meta.description)}" />`,
    `<meta name="twitter:image" content="${image}" />`,
  ].join('\n    ');
};
