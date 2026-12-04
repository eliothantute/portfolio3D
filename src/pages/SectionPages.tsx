import React, { useMemo } from 'react';
import { Link, useNavigate } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { Language, Project } from '../types';
import { buildMenu, MenuSection } from '../content/siteMenu';
import { NicheBands } from '../components/NicheBands';
import { SectionsHub } from '../components/SectionsHub';
import { LabSection } from '../components/LabSection';
import { CollageSpread } from '../components/CollageSpread';
import { ContactPanel } from '../components/Contact';
import { DA_CONTAINER, DA_DISPLAY, DA_LABEL, SectionHead } from '../components/da';
import { useHoverColor } from '../components/ColorRow';

type PageProps = {
  lang: Language;
  projects: Project[];
  onHoverItem?: (text: string) => void;
  onLeaveItem?: () => void;
};

/** Lien vers la page suivante, en bas de page : même effet couleur que les lignes de projets au survol. */
const NextPage: React.FC<{ next: MenuSection; lang: Language }> = ({ next, lang }) => {
  const { handlers, textClass, layer } = useHoverColor();
  return (
    <nav className={`${DA_CONTAINER} mt-24 sm:mt-32`} aria-label={lang === 'fr' ? 'Page suivante' : 'Next page'}>
      <Link
        to={next.to}
        {...handlers}
        className={`group relative isolate flex items-end justify-between gap-6 overflow-hidden border-t border-ink px-3 pb-6 pt-4 transition-colors duration-500 sm:pb-8 ${textClass}`}
      >
        {layer}
        <span className="flex flex-col gap-3">
          <span className={`opacity-60 ${DA_LABEL}`}>
            {lang === 'fr' ? 'Page suivante' : 'Next page'} — {next.num}
          </span>
          <span className={`text-[clamp(2.5rem,8vw,7rem)] ${DA_DISPLAY}`}>{next.label}</span>
        </span>
        <ArrowRight
          className="mb-2 h-8 w-8 shrink-0 transition-transform duration-500 group-hover:translate-x-2 sm:h-12 sm:w-12"
          aria-hidden="true"
        />
      </Link>
    </nav>
  );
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
      {children}
      <NextPage next={next} lang={lang} />
    </main>
  );
};

export const OffresPage: React.FC<PageProps> = ({ lang, projects }) => (
  <PageShell id="offres" lang={lang} projects={projects}>
    <NicheBands num="01" lang={lang} />
  </PageShell>
);

export const ProjetsPage: React.FC<PageProps> = ({ lang, projects, onHoverItem, onLeaveItem }) => {
  const navigate = useNavigate();
  return (
    <PageShell id="projets" lang={lang} projects={projects}>
      <SectionsHub
        projects={projects}
        lang={lang}
        onOpenContact={() => navigate('/contact')}
        onHoverItem={onHoverItem}
        onLeaveItem={onLeaveItem}
      />
    </PageShell>
  );
};

export const LaboPage: React.FC<PageProps> = ({ lang, projects }) => (
  <PageShell id="labo" lang={lang} projects={projects}>
    <LabSection lang={lang} num="03" />
  </PageShell>
);

export const PortraitPage: React.FC<PageProps> = ({ lang, projects }) => (
  <PageShell id="portrait" lang={lang} projects={projects}>
    <CollageSpread lang={lang} />
  </PageShell>
);

export const ContactPage: React.FC<PageProps> = ({ lang, projects, onHoverItem, onLeaveItem }) => (
  <PageShell id="contact" lang={lang} projects={projects}>
    <section className={`${DA_CONTAINER} pt-20 sm:pt-28`}>
      <SectionHead as="p" num="05" label={lang === 'fr' ? 'Contact & collaboration' : 'Contact & collaboration'} className="mb-10 sm:mb-14" />
      <ContactPanel lang={lang} onHoverItem={onHoverItem} onLeaveItem={onLeaveItem} />
    </section>
  </PageShell>
);
