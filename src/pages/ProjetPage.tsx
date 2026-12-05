import React from 'react';
import { KIND_LABELS, TAG_LABELS, contentFor } from '../content/projets';
import { projectsData } from '../data/projects';
import { HoverSwapImage } from '../components/HoverSwapImage';
import { BackLink, DA_CONTAINER, DA_LABEL, InfoRow, PageIntro } from '../components/da';
import { ColorLink } from '../components/ColorRow';
import { NextLink } from '../components/NextLink';
import { HIDDEN_FROM_SELECTION, SECTION_NUM } from '../content/siteMenu';

/** Projets de la sélection, dans l'ordre du menu : sert au lien « Projet suivant ». */
const SELECTION = projectsData.fr.filter((p) => contentFor(p.id) && !HIDDEN_FROM_SELECTION.includes(p.id));

export const ProjetPage: React.FC<{ id: string }> = ({ id }) => {
  const project = projectsData.fr.find((p) => p.id === id);
  const content = contentFor(id);
  if (!project || !content) return null;
  const { caseStudy: cs } = content;
  const link = project.liveUrl;
  const at = SELECTION.findIndex((p) => p.id === id);
  const next = SELECTION[(at + 1) % SELECTION.length];

  return (
    <main className="min-h-screen bg-paper pb-16 pt-24 text-ink sm:pt-28">
      <article className={DA_CONTAINER}>
        <BackLink to="/projets">Tous les projets</BackLink>
        <div className="pt-8 sm:pt-10">
          <PageIntro
            as="h1"
            size="lg"
            num={SECTION_NUM.projets}
            label={KIND_LABELS[content.kind]}
            aside={content.tags.map((t) => TAG_LABELS[t]).join(' · ')}
            title={project.title}
            lead={project.subtitle}
          />
        </div>

        {cs.galerie ? (
          <HoverSwapImage images={cs.galerie} />
        ) : project.video ? (
          <figure className="overflow-hidden rounded-[4px] bg-black">
            <video
              src={project.video}
              poster={project.image}
              autoPlay
              muted
              loop
              playsInline
              controls
              preload="metadata"
              aria-label={`Vidéo du projet ${project.title}`}
              className="aspect-video w-full object-cover"
            />
          </figure>
        ) : (
          <figure className="overflow-hidden rounded-[4px] bg-ink/10">
            <img src={project.image} alt={`Capture du projet ${project.title}`} className="aspect-[16/10] w-full object-cover" decoding="async" />
          </figure>
        )}

        {link && (
          <div className="mt-10">
            <ColorLink href={link} external>Voir le site en ligne</ColorLink>
          </div>
        )}

        <div className="mt-16 border-b border-ink/15">
          <InfoRow id="contexte" title="Contexte et besoin">
            <p>{cs.contexte}</p>
            <p className="mt-4">{cs.besoin}</p>
          </InfoRow>
          <InfoRow id="role" title="Mon rôle">
            <p>{cs.role}</p>
          </InfoRow>
          <InfoRow id="tech" title="Choix techniques">
            <ul className="space-y-3">
              {cs.choixTechniques.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
            <p className={`mt-6 text-ink/50 ${DA_LABEL}`}>{project.stack.join(' · ')}</p>
          </InfoRow>
          <InfoRow id="resultat" title="Résultat">
            <p>{cs.resultat}</p>
          </InfoRow>
          {id === 'elora' && (
            <InfoRow id="etude-complete" title="Étude de cas complète">
              <iframe
                src="https://www.behance.net/embed/project/259043825?ilo0=1"
                title="Étude de cas Elora sur Behance"
                width="404"
                height="316"
                allowFullScreen
                loading="lazy"
                allow="clipboard-write"
                referrerPolicy="strict-origin-when-cross-origin"
                className="w-full max-w-[404px] border-0"
              />
            </InfoRow>
          )}
        </div>

        {cs.captures && cs.captures.length > 0 && (
          <section className="mt-16 grid gap-5 sm:grid-cols-2" aria-label="Captures">
            {cs.captures.map((src) => (
              <img key={src} src={src} alt={`Capture du projet ${project.title}`} loading="lazy" className="rounded-[4px]" />
            ))}
          </section>
        )}
      </article>

      {next && next.id !== id && (
        <NextLink to={`/projets/${next.id}`} kicker="Projet suivant" title={next.title} ariaLabel="Projet suivant" />
      )}
    </main>
  );
};
