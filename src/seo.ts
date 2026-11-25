export const SITE_URL = 'https://www.eliotlab.fr';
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
];

export const metaFor = (path: string): PageMeta =>
  PAGES.find((p) => p.path === path) ?? PAGES[0];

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
