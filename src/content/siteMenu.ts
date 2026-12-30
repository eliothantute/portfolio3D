import { Language, Project } from '../types';
import { OFFRES } from './offres';
import { contentFor } from './projets';
import { ALL_VIDEOS } from '../components/VideoSections';

/** Projets retirés de la sélection (page et menu). */
export const HIDDEN_FROM_SELECTION = ['motion-study']; // Son à l'image

/** Projets mis en avant sur la page Projets, dans cet ordre. Les autres passent dans « Archives » (pages conservées). */
export const SELECTED = ['diorama', 'spirit-of-siam', 'elora', 'chouquette', 'le-7-5-club', 'atelier-berger', 'disfocus', 'mindheart', 'aum-paris'];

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

/** Numéro de chaque rubrique : une seule source pour le menu, les en-têtes de section et la transition. */
export const SECTION_NUM = { projets: '01', labo: '02', portrait: '03', offres: '04', contact: '05' } as const;

/**
 * Plan du site : une seule source pour le menu accordéon, les liens du hero
 * et le lien « page suivante » en bas de chaque page. Ajouter une page ici l'ajoute partout.
 */
export const buildMenu = (lang: Language, projects: Project[]): MenuSection[] => {
  const l = LABELS[lang === 'fr' ? 'fr' : 'en'];
  return [
    {
      id: 'projets',
      num: SECTION_NUM.projets,
      to: '/projets',
      label: l.projets,
      children: projects
        .filter((p) => contentFor(p.id) && !HIDDEN_FROM_SELECTION.includes(p.id))
        .map((p) => ({ to: `/projets/${p.id}`, label: p.title })),
    },
    {
      id: 'labo',
      num: SECTION_NUM.labo,
      to: '/labo',
      label: l.labo,
      children: [
        { to: '/lab/aquarium', label: l.aquarium },
        { to: '/lab/whispers', label: 'Whispers' },
        { to: '/lab/karma', label: 'Karma' },
        ...ALL_VIDEOS.map((v) => ({ to: `/lab/${v.id}`, label: v.title })),
      ],
    },
    { id: 'portrait', num: SECTION_NUM.portrait, to: '/portrait', label: l.portrait },
    {
      id: 'offres',
      num: SECTION_NUM.offres,
      to: '/offres',
      label: l.offres,
      children: OFFRES.map((o) => ({ to: `/${o.slug}`, label: o.carte.split(' : ')[0] })),
    },
    { id: 'contact', num: SECTION_NUM.contact, to: '/contact', label: l.contact },
  ];
};
