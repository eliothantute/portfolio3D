import React from 'react';
import { Link } from 'react-router';
import { ArrowUpRight } from 'lucide-react';
import { ETAPES, Offre } from '../content/offres';
import { KIND_LABELS, contentFor } from '../content/projets';
import { projectsData } from '../data/projects';
import { FoodMosaic } from '../components/FoodMosaic';

const Label: React.FC<{ num: string; children: React.ReactNode }> = ({ num, children }) => (
  <p className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
    <span>{num} //</span>
    <span>{children}</span>
  </p>
);

export const ProjectCard: React.FC<{ id: string }> = ({ id }) => {
  const project = projectsData.fr.find((p) => p.id === id);
  const content = contentFor(id);
  if (!project) return null;
  return (
    <Link
      to={`/projets/${project.id}`}
      className="group block overflow-hidden rounded-xl border border-zinc-200 bg-white transition-colors hover:border-zinc-950 focus-visible:border-zinc-950 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-white"
    >
      <div className="aspect-[16/10] overflow-hidden bg-zinc-100 dark:bg-zinc-900">
        <img
          src={project.image}
          alt={`Capture du projet ${project.title}`}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none"
        />
      </div>
      <div className="flex items-start justify-between gap-4 p-5">
        <div>
          {content && (
            <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-600 dark:text-zinc-400">{KIND_LABELS[content.kind]}</p>
          )}
          <h3 className="font-urbanist mt-1 text-2xl text-zinc-950 dark:text-white">{project.title}</h3>
          <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">{project.subtitle}</p>
        </div>
        <ArrowUpRight className="mt-1 h-5 w-5 shrink-0 text-zinc-950 dark:text-white" aria-hidden="true" />
      </div>
    </Link>
  );
};

export const OffrePage: React.FC<{ offre: Offre }> = ({ offre }) => (
  <article className="mx-auto max-w-5xl px-4 pb-24 pt-32 text-zinc-950 dark:text-white sm:px-8 sm:pt-40">
    <Link to="/" className="font-mono text-xs uppercase tracking-wider text-zinc-600 underline-offset-4 hover:underline dark:text-zinc-400">
      ← Retour à l’accueil
    </Link>

    <header className="mt-10">
      <Label num="01">L’offre</Label>
      <h1 className="font-space-mono mt-4 text-4xl font-normal sm:text-6xl">{offre.promesse}</h1>
    </header>

    {offre.mosaique && <FoodMosaic images={offre.mosaique} label="Photos de Chouquette — La Manufacture" />}

    <section className="mt-16 grid gap-6 border-t border-zinc-950 pt-8 dark:border-white sm:grid-cols-[1fr_2fr]" aria-labelledby="probleme">
      <h2 id="probleme" className="font-urbanist text-xl">Le problème</h2>
      <p className="text-lg leading-relaxed text-zinc-700 dark:text-zinc-300">{offre.probleme}</p>
    </section>

    <section className="mt-12 grid gap-6 border-t border-zinc-950 pt-8 dark:border-white sm:grid-cols-[1fr_2fr]" aria-labelledby="livrables">
      <h2 id="livrables" className="font-urbanist text-xl">Ce que je livre</h2>
      <ul className="space-y-3">
        {offre.livrables.map((l) => (
          <li key={l} className="flex gap-3 text-lg leading-snug text-zinc-800 dark:text-zinc-200">
            <span aria-hidden="true" className="font-mono text-zinc-500 dark:text-zinc-400">→</span>
            {l}
          </li>
        ))}
      </ul>
    </section>

    {offre.argument && (
      <p className="mt-10 border-l-2 border-zinc-950 pl-4 text-lg italic text-zinc-800 dark:border-white dark:text-zinc-200">{offre.argument}</p>
    )}

    <section className="mt-16" aria-labelledby="projets">
      <h2 id="projets" className="font-urbanist text-xl">Projets liés</h2>
      <div className="mt-6 grid gap-6 sm:grid-cols-2">
        {offre.projets.map((id) => (
          <ProjectCard key={id} id={id} />
        ))}
      </div>
    </section>

    <section className="mt-16 border-t border-zinc-950 pt-8 dark:border-white" aria-labelledby="methode">
      <h2 id="methode" className="font-urbanist text-xl">Ma façon de travailler</h2>
      <ol className="mt-6 grid gap-6 sm:grid-cols-3">
        {ETAPES.map((e, i) => (
          <li key={e.titre}>
            <p className="font-mono text-xs font-bold text-zinc-600 dark:text-zinc-400">0{i + 1}</p>
            <p className="font-urbanist mt-2 text-lg">{e.titre}</p>
            <p className="mt-2 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">{e.texte}</p>
          </li>
        ))}
      </ol>
    </section>

    <section className="mt-16 flex flex-col items-start gap-6 rounded-2xl bg-zinc-950 p-8 text-white dark:bg-white dark:text-zinc-950 sm:flex-row sm:items-center sm:justify-between sm:p-10" aria-labelledby="prix">
      <div>
        <h2 id="prix" className="font-mono text-xs uppercase tracking-wider opacity-80">Tarif</h2>
        <p className="font-urbanist mt-2 text-2xl sm:text-3xl">{offre.prix}</p>
      </div>
      <a
        href={offre.cta.href}
        className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-white px-6 font-mono text-sm font-bold uppercase tracking-wider text-zinc-950 transition-transform hover:scale-[1.03] motion-reduce:transition-none dark:bg-zinc-950 dark:text-white"
      >
        {offre.cta.label}
        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
      </a>
    </section>
  </article>
);
