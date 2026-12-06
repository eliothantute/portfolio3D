import React from 'react';
import { motion } from 'framer-motion';
import { KIND_LABELS, TAG_LABELS, contentFor } from '../content/projets';
import { projectsData } from '../data/projects';
import { BackLink, DA_CONTAINER, DA_DISPLAY, DA_LABEL, daReveal } from '../components/da';
import { ColorLink } from '../components/ColorRow';
import { NextLink } from '../components/NextLink';
import { CaseMosaic, MOSAIC_MAX, tilesFor } from '../components/CaseMosaic';
import { HIDDEN_FROM_SELECTION, SECTION_NUM } from '../content/siteMenu';

/** Projets de la sélection, dans l'ordre du menu : sert au lien « Projet suivant ». */
const SELECTION = projectsData.fr.filter((p) => contentFor(p.id) && !HIDDEN_FROM_SELECTION.includes(p.id));

/** Bloc de texte de la double page : petit intitulé mono, puis texte courant en linéale fine. */
const Block: React.FC<{ id: string; title: string; children: React.ReactNode }> = ({ id, title, children }) => (
  <section aria-labelledby={id} className="break-inside-avoid border-t border-ink/15 pb-5 pt-2.5">
    <h2 id={id} className={`mb-2 font-normal text-ink/50 ${DA_LABEL} !text-[9px] sm:!text-[10px]`}>
      {title}
    </h2>
    <div className="font-lead text-[14px] font-light leading-[1.5] text-ink/85 lg:text-[13px] xl:text-[14px]">{children}</div>
  </section>
);

/**
 * Étude de cas en « double page de magazine » : sur grand écran, tout tient dans un seul écran.
 * - à gauche : titre, sous-titre, contexte et besoin, lien vers le site ;
 * - au centre : mosaïque d'images (ou une seule image / vidéo centrée) ;
 * - à droite : rôle, choix techniques, résultat et outils.
 * Sur mobile et tablette, les trois colonnes s'empilent (le texte passe sur deux colonnes en tablette).
 */
export const ProjetPage: React.FC<{ id: string }> = ({ id }) => {
  const project = projectsData.fr.find((p) => p.id === id);
  const content = contentFor(id);
  if (!project || !content) return null;
  const { caseStudy: cs } = content;
  const link = project.liveUrl;
  const at = SELECTION.findIndex((p) => p.id === id);
  const next = SELECTION[(at + 1) % SELECTION.length];

  const tiles = tilesFor(project, cs);
  // Images en trop pour la mosaïque : elles passent sous la double page
  const overflow = tiles.slice(MOSAIC_MAX).flatMap((t) => (t.kind === 'image' ? [t] : []));

  return (
    <main className="min-h-screen bg-paper pb-16 pt-24 text-ink sm:pt-28">
      <article className={DA_CONTAINER}>
        <div className="grid grid-cols-1 gap-x-8 gap-y-10 lg:h-[calc(100svh-8.5rem)] lg:min-h-[560px] lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)] lg:gap-y-0 xl:gap-x-10">
          {/* Colonne gauche : l'ouverture de l'article */}
          <header className="flex min-h-0 flex-col lg:col-span-3 lg:overflow-y-auto lg:pr-1 [scrollbar-width:thin]">
            <BackLink to="/projets">Tous les projets</BackLink>
            <p className={`mt-6 text-ink/50 ${DA_LABEL} !text-[9px] sm:!text-[10px]`}>
              {SECTION_NUM.projets} · {KIND_LABELS[content.kind]} · {project.year}
            </p>
            <motion.h1
              {...daReveal()}
              className={`mt-3 break-words text-ink ${DA_DISPLAY} text-[11vw] sm:text-[7vw] lg:text-[clamp(1.9rem,2.7vw,3.1rem)]`}
            >
              {project.title}
            </motion.h1>
            <motion.p
              {...daReveal(0.08)}
              className="mt-4 text-pretty font-lead text-[16px] font-light leading-[1.45] text-ink/80 lg:text-[15px] xl:text-[16px]"
            >
              {project.subtitle}
            </motion.p>
            <p className={`mt-4 text-ink/45 ${DA_LABEL} !text-[9px] sm:!text-[10px]`}>
              {content.tags.map((t) => TAG_LABELS[t]).join(' · ')}
            </p>

            <div className="mt-6 sm:columns-2 sm:gap-8 lg:columns-1">
              <Block id="contexte" title="Contexte">
                <p>{cs.contexte}</p>
              </Block>
              <Block id="besoin" title="Besoin">
                <p>{cs.besoin}</p>
              </Block>
            </div>

            {link && (
              <div className="mt-auto pt-4">
                <ColorLink href={link} external>
                  Voir le site en ligne
                </ColorLink>
              </div>
            )}
          </header>

          {/* Centre : les images */}
          <motion.div {...daReveal(0.05)} className="min-h-0 lg:col-span-6">
            <CaseMosaic
              project={project}
              tiles={tiles}
              columns={cs.mosaique?.colonnes}
              positions={cs.mosaique?.cadrages}
              className="aspect-[4/5] w-full sm:aspect-[16/11] lg:aspect-auto lg:h-full" />
          </motion.div>

          {/* Colonne droite : le détail du travail */}
          <aside className="min-h-0 sm:columns-2 sm:gap-8 lg:col-span-3 lg:columns-1 lg:overflow-y-auto lg:pr-1 [scrollbar-width:thin]">
            <Block id="role" title="Mon rôle">
              <p>{cs.role}</p>
            </Block>
            <Block id="tech" title="Choix techniques">
              <ul className="space-y-2">
                {cs.choixTechniques.map((c) => (
                  <li key={c} className="relative pl-3.5 before:absolute before:left-0 before:top-[0.7em] before:h-px before:w-2 before:bg-ink/40">
                    {c}
                  </li>
                ))}
              </ul>
            </Block>
            <Block id="resultat" title="Résultat">
              <p>{cs.resultat}</p>
            </Block>
            <Block id="outils" title="Outils">
              <p className={`text-ink/60 ${DA_LABEL} !text-[9px] !leading-relaxed sm:!text-[10px]`}>{project.stack.join(' · ')}</p>
            </Block>
          </aside>
        </div>

        {/* Sous la double page : images en plus et contenus intégrés */}
        {overflow.length > 0 && (
          <section className="mt-16 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" aria-label="Autres images">
            {overflow.map((img) => (
              <img
                key={img.src}
                src={img.src}
                alt={img.alt}
                loading="lazy"
                decoding="async"
                className="aspect-[4/5] w-full rounded-[3px] object-cover"
              />
            ))}
          </section>
        )}

        {id === 'elora' && (
          <section className="mt-16 border-t border-ink/15 pt-3" aria-labelledby="etude-complete">
            <h2 id="etude-complete" className={`mb-6 font-normal text-ink/60 ${DA_LABEL}`}>
              Étude de cas complète
            </h2>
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
          </section>
        )}
      </article>

      {next && next.id !== id && (
        <NextLink to={`/projets/${next.id}`} kicker="Projet suivant" title={next.title} ariaLabel="Projet suivant" />
      )}
    </main>
  );
};
