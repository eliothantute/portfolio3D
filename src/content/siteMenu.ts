import { Language, Project } from '../types';
import { OFFRES } from './offres';
import { contentFor } from './projets';
import { ALL_VIDEOS } from '../components/VideoSections';

/** Projets retirés de la sélection (page et menu). */
export const HIDDEN_FROM_SELECTION = ['motion-study']; // Son à l'image

export type MenuLink = { to: string; label: string };
export type MenuSection = {
  id: 'offres' | 'projets' | 'labo' | 'portrait' | 'contact';
  num: string;
  to: string;
  label: string;
  /** Sous-pages affichées quand on ouvre la rubrique dans le menu accordéon. */
  children?: MenuLink[];
};

const LABELS = {
  fr: { offres: 'Offres', projets: 'Projets', labo: 'Labo', portrait: 'Portrait', contact: 'Contact', aquarium: 'Aquarium' },
  en: { offres: 'Offers', projets: 'Work', labo: 'Lab', portrait: 'Portrait', contact: 'Contact', aquarium: 'Aquarium' },
} as const;

/**
 * Plan du site : une seule source pour le menu accordéon, la liste de liens du hero
 * et le lien « page suivante » en bas de chaque page. Ajouter une page ici l'ajoute partout.
 */
export const buildMenu = (lang: Language, projects: Project[]): MenuSection[] => {
  const l = LABELS[lang === 'fr' ? 'fr' : 'en'];
  return [
    {
      id: 'offres',
      num: '01',
      to: '/offres',
      label: l.offres,
      children: OFFRES.map((o) => ({ to: `/${o.slug}`, label: o.carte.split(' : ')[0] })),
    },
    {
      id: 'projets',
      num: '02',
      to: '/projets',
      label: l.projets,
      children: projects
        .filter((p) => contentFor(p.id) && !HIDDEN_FROM_SELECTION.includes(p.id))
        .map((p) => ({ to: `/projets/${p.id}`, label: p.title })),
    },
    {
      id: 'labo',
      num: '03',
      to: '/labo',
      label: l.labo,
      children: [
        { to: '/lab', label: l.aquarium },
        { to: '/lab/flock', label: 'Murmuration' },
        ...ALL_VIDEOS.map((v) => ({ to: `/lab/${v.id}`, label: v.title })),
      ],
    },
    { id: 'portrait', num: '04', to: '/portrait', label: l.portrait },
    { id: 'contact', num: '05', to: '/contact', label: l.contact },
  ];
};
