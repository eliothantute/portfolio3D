import React from 'react';
import { motion } from 'framer-motion';
import { KIND_LABELS, TAG_LABELS, contentFor } from '../content/projets';
import { projectsData } from '../data/projects';
import { BackLink, DA_CONTAINER, DA_DISPLAY, DA_LABEL, daReveal } from '../components/da';
import { NextLink } from '../components/NextLink';
import { CaseMosaic, MOSAIC_MAX, tilesFor } from '../components/CaseMosaic';
import { HIDDEN_FROM_SELECTION } from '../content/siteMenu';
import { Pill, PillCards, PillList } from '../components/Pills';

/** Projets de la sélection, dans l'ordre du menu : sert au lien « Projet suivant ». */
const SELECTION = projectsData.fr.filter((p) => contentFor(p.id) && !HIDDEN_FROM_SELECTION.includes(p.id));

/** Retire les « [À COMPLÉTER : …] » du contenu : un visiteur ne doit jamais les lire (le bloc vide est masqué). */
const clean = (t?: string) => (t ?? '').replace(/\s*\[À COMPLÉTER[^\]]*\]/g, '').trim();

/** Bloc de la double page : petit intitulé mono, puis son contenu (texte courant ou pastilles). */
const Block: React.FC<{ id: string; title: string; children: React.ReactNode }> = ({ id, title, children }) => (
  <section aria-labelledby={id} className="break-inside-avoid border-t border-line pb-5 pt-2.5">
    <h2 id={id} className={`mb-2 font-normal text-ink-muted ${DA_LABEL} !text-label sm:!text-label`}>
      {title}
    </h2>
    <div className="font-ui text-[13.5px] leading-[1.65] text-ink/80">{children}</div>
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
  const texts = {
    contexte: clean(cs.contexte),
    besoin: clean(cs.besoin),
    role: clean(cs.role),
    resultat: clean(cs.resultat),
    choix: cs.choixTechniques.map(clean).filter(Boolean),
  };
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
            <div className="mt-6 flex flex-wrap gap-2">
              <Pill tone="solid">{KIND_LABELS[content.kind]}</Pill>
              <Pill tone="outline">{project.year}</Pill>
            </div>
            <motion.h1
              {...daReveal()}
              className={`mt-3 break-words text-ink ${DA_DISPLAY} text-[11vw] sm:text-[7vw] lg:text-[clamp(1.9rem,2.7vw,3.1rem)]`}
            >
              {project.title}
            </motion.h1>
            <motion.p
              {...daReveal(0.08)}
              className="mt-4 text-pretty font-accent text-[22px] font-light italic leading-[1.2] text-ink lg:text-[24px] xl:text-[26px]"
            >
              {project.subtitle}
            </motion.p>
            {link && (
              <motion.a
                {...daReveal(0.12)}
                href={link}
                target="_blank"
                rel="noreferrer"
                className="mt-6 inline-flex w-fit items-center gap-2 rounded-full bg-ink px-6 py-3 font-ui text-label uppercase tracking-label text-paper transition-opacity hover:opacity-80 sm:text-xs"
              >
                Voir le site <span aria-hidden="true">↗</span>
              </motion.a>
            )}
            {content.tags.length > 0 && (
              <div className="mt-5">
                <PillList items={content.tags.map((t) => TAG_LABELS[t])} tone="soft" label="Domaines" />
              </div>
            )}

            <div className="mt-6 sm:columns-2 sm:gap-8 lg:columns-1">
              {texts.contexte && (
                <Block id="contexte" title="Contexte">
                  <p>{texts.contexte}</p>
                </Block>
              )}
              {texts.besoin && (
                <Block id="besoin" title="Besoin">
                  <p>{texts.besoin}</p>
                </Block>
              )}
            </div>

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
            {(project.role.length > 0 || texts.role) && (
              <Block id="role" title="Mon rôle">
                {project.role.length > 0 && <PillList items={project.role} tone="outline" label="Rôles" />}
                {texts.role && <p className={project.role.length > 0 ? 'mt-3 text-ink/70' : ''}>{texts.role}</p>}
              </Block>
            )}
            {texts.choix.length > 0 && (
            <Block id="tech" title="Choix techniques">
              <PillCards items={texts.choix} label="Choix techniques" />
            </Block>
            )}
            {texts.resultat && (
              <Block id="resultat" title="Résultat">
                <p className="font-accent text-[19px] font-light italic leading-[1.3] text-ink">{texts.resultat}</p>
              </Block>
            )}
            <Block id="outils" title="Outils">
              <PillList items={project.stack} tone="solid" label="Outils" />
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
          <section className="mt-16 border-t border-line pt-3" aria-labelledby="etude-complete">
            <h2 id="etude-complete" className={`mb-6 font-normal text-ink-muted ${DA_LABEL}`}>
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
