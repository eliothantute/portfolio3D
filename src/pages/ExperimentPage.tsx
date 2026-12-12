import React from 'react';
import { Link } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { Language } from '../types';
import { SyzygySection } from '../components/VideoSections';
import { DA_CONTAINER, DA_LABEL } from '../components/da';
import { SECTION_NUM } from '../content/siteMenu';

/**
 * Page d'une expérimentation vidéo du Labo (/lab/:id), ouverte depuis sa carte sur l'accueil.
 * Le carrousel démarre sur le film choisi ; on peut ensuite passer aux autres films.
 */
export const ExperimentPage: React.FC<{ id: string; lang: Language }> = ({ id, lang }) => (
  <main className="min-h-screen bg-paper pb-20 pt-24 text-ink sm:pt-28">
    <div className={DA_CONTAINER}>
      <Link
        to="/labo"
        className={`inline-flex min-h-11 items-center gap-2 text-ink-muted transition-colors hover:text-ink ${DA_LABEL}`}
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {lang === 'fr' ? 'Retour au Labo' : 'Back to the Lab'}
      </Link>
    </div>
    <SyzygySection lang={lang} num={SECTION_NUM.labo} initialId={id} />
  </main>
);

export default ExperimentPage;
