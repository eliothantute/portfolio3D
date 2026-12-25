import React, { useMemo } from 'react';
import { useNavigate } from 'react-router';
import { NextLink } from '../components/NextLink';
import { Language, Project } from '../types';
import { buildMenu, MenuSection, SECTION_NUM } from '../content/siteMenu';
import { NicheBands } from '../components/NicheBands';
import { SectionsHub } from '../components/SectionsHub';
import { ProjectsSidebar } from '../components/ProjectsSidebar';
import { LabSection } from '../components/LabSection';
import { CollageSpread } from '../components/CollageSpread';
import { HomeContact } from '../components/HomeContact';
import { BackButton, DA_CONTAINER, SectionHead } from '../components/da';

type PageProps = {
  lang: Language;
  projects: Project[];
  onHoverItem?: (text: string) => void;
  onLeaveItem?: () => void;
};

/**
 * Gabarit commun des pages de section : fond papier, espace pour la navbar,
 * la section elle-même, puis le lien « page suivante » (Offres → Projets → Labo → Portrait → Contact → Offres).
 */
const PageShell: React.FC<{ id: MenuSection['id']; lang: Language; projects: Project[]; children: React.ReactNode }> = ({
  id,
  lang,
  projects,
  children,
}) => {
  const sections = useMemo(() => buildMenu(lang, projects), [lang, projects]);
  const index = sections.findIndex((s) => s.id === id);
  const next = sections[(index + 1) % sections.length];
  return (
    <main className="min-h-screen overflow-x-clip bg-paper pb-16 pt-10 text-ink sm:pt-12">
      {/* Titre de la page pour les moteurs de recherche et les lecteurs d'écran (le titre visible est dans la section) */}
      <h1 className="sr-only">{sections[index].label} — Eliot Lab</h1>
      {/* Retour à la page précédente ; la marge négative le loge dans l'espace au-dessus du titre de la section */}
      <div className={`relative z-20 ${DA_CONTAINER} pt-12 -mb-14 sm:pt-14 sm:-mb-16`}>
        <BackButton>{lang === 'fr' ? 'Retour' : 'Back'}</BackButton>
      </div>
      {children}
      <NextLink
        to={next.to}
        kicker={`${lang === 'fr' ? 'Page suivante' : 'Next page'} — ${next.num}`}
        title={next.label}
        ariaLabel={lang === 'fr' ? 'Page suivante' : 'Next page'}
      />
    </main>
  );
};

export const OffresPage: React.FC<PageProps> = ({ lang, projects }) => (
  <PageShell id="offres" lang={lang} projects={projects}>
    <NicheBands num={SECTION_NUM.offres} lang={lang} />
  </PageShell>
);

export const ProjetsPage: React.FC<PageProps> = ({ lang, projects, onHoverItem, onLeaveItem }) => {
  const navigate = useNavigate();
  return (
    <PageShell id="projets" lang={lang} projects={projects}>
      {/* dès 768 px : le menu du site en barre latérale (projets dépliés) à gauche, les projets à droite */}
      <div className={`${DA_CONTAINER} md:grid md:grid-cols-[13rem_minmax(0,1fr)] md:gap-8 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10 xl:gap-14`}>
        <ProjectsSidebar lang={lang} projects={projects} className="md:sticky md:top-24 md:max-h-[calc(100svh-8rem)] md:self-start md:mt-24 lg:mt-28" />
        <SectionsHub
          projects={projects}
          lang={lang}
          onOpenContact={() => navigate('/contact')}
          onHoverItem={onHoverItem}
          onLeaveItem={onLeaveItem}
          embedded
        />
      </div>
    </PageShell>
  );
};

export const LaboPage: React.FC<PageProps> = ({ lang, projects }) => (
  <PageShell id="labo" lang={lang} projects={projects}>
    <LabSection lang={lang} num={SECTION_NUM.labo} />
  </PageShell>
);

export const PortraitPage: React.FC<PageProps> = ({ lang, projects }) => (
  <PageShell id="portrait" lang={lang} projects={projects}>
    <CollageSpread lang={lang} />
  </PageShell>
);

export const ContactPage: React.FC<PageProps> = ({ lang, projects, onHoverItem, onLeaveItem }) => (
  <PageShell id="contact" lang={lang} projects={projects}>
    {/* Même bloc que le pied de page de l'accueil : grand titre, formulaire, coordonnées */}
    <HomeContact lang={lang} onHoverItem={onHoverItem} onLeaveItem={onLeaveItem} variant="page" />
  </PageShell>
);
