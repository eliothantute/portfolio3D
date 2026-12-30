import { replayIntro } from '../diorama/intro';
import React from 'react';
import { motion } from 'framer-motion';
import { KIND_LABELS, contentFor } from '../content/projets';
import { projectsData } from '../data/projects';
import { BackLink, DA_CONTAINER, DA_DISPLAY, DA_LABEL, daReveal } from '../components/da';
import { NextLink } from '../components/NextLink';
import { CaseMosaic, MOSAIC_MAX, tilesFor } from '../components/CaseMosaic';
import { HIDDEN_FROM_SELECTION } from '../content/siteMenu';
import { PillList } from '../components/Pills';
import { ColorPill } from '../components/ColorRow';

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
 * Étude de cas en trois colonnes : sur grand écran, les images restent à l'écran pendant qu'on lit les textes de chaque côté.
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
    processus: (cs.processus ?? []).map(clean).filter(Boolean),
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
        <div className="grid grid-cols-1 gap-x-8 gap-y-10 lg:grid-cols-12 lg:items-start lg:gap-y-0 xl:gap-x-10">
          {/* Colonne gauche : l'ouverture de l'article */}
          <header className="flex flex-col lg:sticky lg:top-24 lg:col-span-3 lg:max-h-[calc(100svh-7rem)] lg:overflow-y-auto lg:pr-1 [scrollbar-width:thin]">
            <BackLink to="/projets">Tous les projets</BackLink>
            <p className={`mt-6 text-ink-muted ${DA_LABEL} !text-label sm:!text-label`}>
              {[KIND_LABELS[content.kind], project.year].join(' · ')}
            </p>
            <motion.h1
              {...daReveal()}
              className={`mt-4 break-words text-ink ${DA_DISPLAY} text-[11vw] sm:text-[7vw] lg:text-[clamp(1.9rem,2.7vw,3.1rem)]`}
            >
              {project.title}
            </motion.h1>
            <motion.p
              {...daReveal(0.08)}
              className="mt-4 text-pretty font-accent text-[22px] font-light italic leading-[1.2] text-ink lg:text-[24px] xl:text-[26px]"
            >
              {project.subtitle}
            </motion.p>
            {id === 'diorama' && (
              <motion.div {...daReveal(0.12)} className="mt-6">
                <button
                  type="button"
                  onClick={replayIntro}
                  className="inline-flex min-h-12 w-fit items-center gap-2 bg-ink px-6 font-ui text-label uppercase tracking-label text-paper transition-opacity hover:opacity-80 sm:text-xs"
                >
                  Entrer dans la scène <span aria-hidden="true">→</span>
                </button>
              </motion.div>
            )}
            {link && (
              <motion.div {...daReveal(0.12)} className="mt-6">
                <ColorPill href={link} className="inline-flex w-fit items-center gap-2 rounded-full px-6 py-3 font-ui text-label uppercase tracking-label sm:text-xs">
                  Voir le site <span aria-hidden="true">↗</span>
                </ColorPill>
              </motion.div>
            )}

            <div className="mt-6 sm:columns-2 sm:gap-8 lg:[columns:auto]">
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
          <motion.div {...daReveal(0.05)} className="lg:sticky lg:top-24 lg:col-span-6 lg:h-[calc(100svh-8rem)] lg:min-h-[480px]">
            <CaseMosaic
              project={project}
              tiles={tiles}
              columns={cs.mosaique?.colonnes}
              positions={cs.mosaique?.cadrages}
              className="aspect-[4/5] w-full sm:aspect-[16/11] lg:aspect-auto lg:h-full" />
          </motion.div>

          {/* Colonne droite : le détail du travail */}
          <aside className="sm:columns-2 sm:gap-8 lg:col-span-3 lg:[columns:auto]">
            {(project.role.length > 0 || texts.role) && (
              <Block id="role" title="Mon rôle">
                {project.role.length > 0 && <PillList items={project.role} tone="outline" label="Rôles" />}
                {texts.role && <p className={project.role.length > 0 ? 'mt-3' : ''}>{texts.role}</p>}
              </Block>
            )}
            {cs.defi && (
              <Block id="defi" title="Défi">
                <p>{cs.defi.texte}</p>
                <div className="mt-3">
                  <PillList items={cs.defi.outils} tone="outline" label="Chaîne d’outils" />
                </div>
              </Block>
            )}
            {texts.choix.length > 0 && (
            <Block id="tech" title="Choix techniques">
              <ul className="flex flex-col gap-2.5">
                {texts.choix.map((t) => (
                  <li key={t} className="flex gap-2.5">
                    <span aria-hidden="true" className="select-none text-ink-muted">—</span>
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
            </Block>
            )}
            {texts.processus.length > 0 && (
              <Block id="processus" title="Processus">
                <ul className="flex flex-col gap-2.5">
                  {texts.processus.map((t) => (
                    <li key={t} className="flex gap-2.5">
                      <span aria-hidden="true" className="select-none text-ink-muted">—</span>
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              </Block>
            )}
            {texts.resultat && (
              <Block id="resultat" title="Résultat">
                <p>{texts.resultat}</p>
              </Block>
            )}
            <Block id="outils" title="Outils">
              <PillList items={project.stack} tone="outline" label="Outils" />
            </Block>
          </aside>
        </div>

        {/* Témoignage du client (uniquement s'il est renseigné dans projets.ts) */}
        {cs.temoignage && (
          <figure className="mt-16 border-t border-line pt-3" aria-label="Témoignage">
            <figcaption className={`mb-6 text-ink-muted ${DA_LABEL} !text-label sm:!text-label`}>Témoignage</figcaption>
            <blockquote className="max-w-[28ch] text-balance font-accent text-[30px] font-light italic leading-[1.15] text-ink sm:text-[40px] lg:text-[52px]">
              « {cs.temoignage.texte} »
            </blockquote>
            <p className={`mt-6 ${DA_LABEL} !text-label sm:!text-label`}>
              {cs.temoignage.auteur} <span className="text-ink-muted">· {cs.temoignage.role}</span>
            </p>
          </figure>
        )}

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
