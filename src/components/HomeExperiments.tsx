import React from 'react';
import { Link } from 'react-router';
import { Language } from '../types';
import { DA_CONTAINER, SubHead } from './da';
import { DEMOS, DEMO_PITCH, DemoCard } from './LabDemos';

const TEXT = {
  fr: {
    label: 'Expériences',
    all: 'Tout le Labo',
    demo: 'Voir la démo',
    status: 'En cours',
  },
  en: {
    label: 'Experiments',
    all: 'The whole Lab',
    demo: 'Open the demo',
    status: 'In progress',
  },
} as const;

/** Démo mise en avant en grand ; les deux autres suivent côte à côte. */
const FEATURED = 'whispers';

/**
 * Accueil, juste après le hero : les expériences du Labo en vidéo font office d'accroche
 * (pas de slogan). Réutilise les cartes du Labo (LabDemos) pour rester identique au Labo.
 */
export const HomeExperiments: React.FC<{ lang: Language }> = ({ lang }) => {
  const t = TEXT[lang === 'fr' ? 'fr' : 'en'];
  const ordered = [...DEMOS].sort((a, b) => Number(b.id === FEATURED) - Number(a.id === FEATURED));

  return (
    <section aria-label={t.label} className="relative py-20 sm:py-28">
      <div className={DA_CONTAINER}>
        <SubHead
          index="01"
          label={t.label}
          aside={
            <Link to="/labo" className="underline decoration-1 underline-offset-4 transition-opacity hover:opacity-60">
              {t.all} ↗
            </Link>
          }
        />
        <ul className="mt-6 grid grid-cols-1 gap-x-6 gap-y-12 md:grid-cols-2">
          {ordered.map((demo, i) => (
            <DemoCard
              key={demo.id}
              demo={demo}
              pitch={DEMO_PITCH[lang === 'fr' ? 'fr' : 'en'][demo.id]}
              cta={t.demo}
              status={t.status}
              index={i}
              className={i === 0 ? 'md:col-span-2' : ''}
            />
          ))}
        </ul>
      </div>
    </section>
  );
};
