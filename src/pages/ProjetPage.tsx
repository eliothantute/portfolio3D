import React from 'react';
import { Link } from 'react-router';
import { ArrowUpRight } from 'lucide-react';
import { KIND_LABELS, TAG_LABELS, contentFor } from '../content/projets';
import { projectsData } from '../data/projects';
import { HoverSwapImage } from '../components/HoverSwapImage';

const Block: React.FC<{ id: string; title: string; children: React.ReactNode }> = ({ id, title, children }) => (
  <section className="grid gap-4 border-t border-zinc-950 pt-8 dark:border-white sm:grid-cols-[1fr_2fr]" aria-labelledby={id}>
    <h2 id={id} className="font-urbanist text-xl">{title}</h2>
    <div className="text-lg leading-relaxed text-zinc-700 dark:text-zinc-300">{children}</div>
  </section>
);

export const ProjetPage: React.FC<{ id: string }> = ({ id }) => {
  const project = projectsData.fr.find((p) => p.id === id);
  const content = contentFor(id);
  if (!project || !content) return null;
  const { caseStudy: cs } = content;
  const link = project.liveUrl;

  return (
    <article className="mx-auto max-w-5xl px-4 pb-24 pt-32 text-zinc-950 dark:text-white sm:px-8 sm:pt-40">
      <Link to="/#projects" className="font-mono text-xs uppercase tracking-wider text-zinc-600 underline-offset-4 hover:underline dark:text-zinc-400">
        ← Tous les projets
      </Link>

      <header className="mt-10">
        <ul className="flex flex-wrap gap-2" aria-label="Étiquettes">
          <li className="rounded-full bg-zinc-950 px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-white dark:bg-white dark:text-zinc-950">
            {KIND_LABELS[content.kind]}
          </li>
          {content.tags.map((t) => (
            <li key={t} className="rounded-full border border-zinc-400 px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-zinc-700 dark:border-zinc-600 dark:text-zinc-300">
              {TAG_LABELS[t]}
            </li>
          ))}
        </ul>
        <h1 className="font-urbanist mt-6 text-4xl sm:text-6xl">{project.title}</h1>
        <p className="mt-4 max-w-2xl text-lg text-zinc-700 dark:text-zinc-300">{project.subtitle}</p>
        {link && (
          <a
            href={link}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-zinc-950 px-5 font-mono text-xs font-bold uppercase tracking-wider text-white dark:bg-white dark:text-zinc-950"
          >
            Voir le site en ligne
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            <span className="sr-only">(nouvel onglet)</span>
          </a>
        )}
      </header>

      {cs.galerie ? (
        <HoverSwapImage images={cs.galerie} />
      ) : project.video ? (
        <figure className="mt-12 overflow-hidden rounded-2xl bg-black">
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
        <figure className="mt-12 overflow-hidden rounded-2xl bg-zinc-100 dark:bg-zinc-900">
          <img src={project.image} alt={`Capture du projet ${project.title}`} className="w-full object-cover" decoding="async" />
        </figure>
      )}

      <div className="mt-16 space-y-12">
        <Block id="contexte" title="Contexte et besoin">
          <p>{cs.contexte}</p>
          <p className="mt-4">{cs.besoin}</p>
        </Block>
        <Block id="role" title="Mon rôle">
          <p>{cs.role}</p>
        </Block>
        <Block id="tech" title="Choix techniques">
          <ul className="space-y-3">
            {cs.choixTechniques.map((c) => (
              <li key={c} className="flex gap-3">
                <span aria-hidden="true" className="font-mono text-zinc-500 dark:text-zinc-400">→</span>
                {c}
              </li>
            ))}
          </ul>
          <p className="mt-6 font-mono text-xs uppercase tracking-wider text-zinc-600 dark:text-zinc-400">{project.stack.join(' · ')}</p>
        </Block>
        <Block id="resultat" title="Résultat">
          <p>{cs.resultat}</p>
        </Block>
        {id === 'elora' && (
          <Block id="etude-complete" title="Étude de cas complète">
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
          </Block>
        )}
      </div>

      {cs.captures && cs.captures.length > 0 && (
        <section className="mt-16 grid gap-6 sm:grid-cols-2" aria-label="Captures">
          {cs.captures.map((src) => (
            <img key={src} src={src} alt={`Capture du projet ${project.title}`} loading="lazy" className="rounded-xl" />
          ))}
        </section>
      )}
    </article>
  );
};
