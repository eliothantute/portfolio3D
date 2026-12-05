import React from 'react';
import { ETAPES, OFFRES, Offre } from '../content/offres';
import { projectsData } from '../data/projects';
import { FoodMosaic } from '../components/FoodMosaic';
import { ProjectsStack } from '../components/ProjectsStack';
import { ColorLink } from '../components/ColorRow';
import { NextLink } from '../components/NextLink';
import { BackLink, DA_CONTAINER, DA_LABEL, InfoRow, PageIntro } from '../components/da';
import { SECTION_NUM } from '../content/siteMenu';

/**
 * Page d'une offre, dans la même mise en page que les autres pages de détail :
 * ouverture (nom de l'offre + promesse), puis des lignes d'information, les projets liés
 * (la même grille que la page Projets), le tarif et l'appel à l'action.
 */
export const OffrePage: React.FC<{ offre: Offre }> = ({ offre }) => {
  const [audience] = offre.carte.split(' : ');
  const projets = offre.projets
    .map((id) => projectsData.fr.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));
  const at = OFFRES.findIndex((o) => o.slug === offre.slug);
  const next = OFFRES[(at + 1) % OFFRES.length];

  return (
    <main className="min-h-screen bg-paper pb-16 pt-24 text-ink sm:pt-28">
      <article className={DA_CONTAINER}>
        <BackLink to="/offres">Toutes les offres</BackLink>
        <div className="pt-8 sm:pt-10">
          <PageIntro as="h1" size="lg" num={SECTION_NUM.offres} label="L’offre" title={audience} lead={offre.promesse} />
        </div>

        {offre.mosaique && <FoodMosaic images={offre.mosaique} label="Photos de Chouquette — La Manufacture" />}

        <div className="mt-16 border-b border-ink/15">
          <InfoRow id="probleme" title="Le problème">
            <p>{offre.probleme}</p>
            {offre.argument && <p className="mt-4 text-ink/60">{offre.argument}</p>}
          </InfoRow>
          <InfoRow id="livrables" title="Ce que je livre">
            <ul className="space-y-2">
              {offre.livrables.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </InfoRow>
          <InfoRow id="methode" title="Ma façon de travailler">
            <ol className="grid gap-6 sm:grid-cols-3">
              {ETAPES.map((e, i) => (
                <li key={e.titre}>
                  <p className={`text-ink/50 ${DA_LABEL}`}>0{i + 1}</p>
                  <p className="mt-2 font-bold uppercase tracking-[-0.02em]">{e.titre}</p>
                  <p className="mt-2 text-sm text-ink/70">{e.texte}</p>
                </li>
              ))}
            </ol>
          </InfoRow>
          <InfoRow id="prix" title="Tarif">
            <p className="text-lg font-bold uppercase tracking-[-0.02em] sm:text-2xl">{offre.prix}</p>
          </InfoRow>
        </div>

        <div className="mt-10">
          <ColorLink href={offre.cta.href}>{offre.cta.label}</ColorLink>
        </div>

        {projets.length > 0 && (
          <section className="mt-24" aria-labelledby="projets-lies">
            <h2 id="projets-lies" className={`mb-8 border-t border-ink/15 pt-3 font-normal text-ink/60 ${DA_LABEL}`}>
              Projets liés
            </h2>
            <ProjectsStack projects={projets} />
          </section>
        )}
      </article>

      <NextLink to={`/${next.slug}`} kicker="Offre suivante" title={next.carte.split(' : ')[0]} ariaLabel="Offre suivante" />
    </main>
  );
};
