import { OFFRES } from './content/offres';
import { PROJETS } from './content/projets';
import { projectsData } from './data/projects';

export const SITE_URL = 'https://eliotlab.fr';
export const DEFAULT_OG_IMAGE = '/og-image.jpg';

export interface PageMeta {
  path: string;
  title: string;
  description: string;
  ogImage?: string;
}

export const PAGES: PageMeta[] = [
  {
    path: '/',
    title: 'Eliot Hantute — Développeur front-end',
    description:
      'Je conçois et je développe des interfaces soignées et animées (React, Next.js, GSAP, 3D). Intégration de maquettes, landing pages, sites food & hôtellerie.',
  },
  ...OFFRES.map((o) => ({ path: `/${o.slug}`, title: o.seoTitle, description: o.seoDescription })),
  {
    path: '/lab',
    title: 'Lab — Aquarium 3D interactif — Eliot Hantute',
    description:
      'Expérimentation React Three Fiber : un buste en marbre dans un aquarium, des poissons qui prennent la couleur des billes qu’ils attrapent.',
  },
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
