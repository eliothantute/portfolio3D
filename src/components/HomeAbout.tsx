import React from 'react';
import { Link } from 'react-router';
import { Language, Project } from '../types';
import { contentFor } from '../content/projets';
import { HIDDEN_FROM_SELECTION } from '../content/siteMenu';
import { DA_CONTAINER } from './da';

/**
 * « En bref » : de quoi décider en dix secondes (ce que je fais, avec quoi, d'où je viens). Uniquement des faits déjà
 * publiés sur le site (pages Offres et Projets) ; aucun statut de disponibilité tant qu'il n'est pas décidé.
 */
export const HomeAbout: React.FC<{ lang: Language; projects: Project[] }> = ({ lang, projects }) => {
  const fr = lang === 'fr';
  // Chiffres calculés depuis les données du site (jamais écrits à la main) : un projet compte s'il a un site en ligne.
  const live = projects.filter((p) => p.liveUrl && contentFor(p.id) && !HIDDEN_FROM_SELECTION.includes(p.id));
  const clients = live.filter((p) => contentFor(p.id)?.kind === 'client').length;
  const stats = [
    { n: live.length, label: fr ? 'projets en ligne' : 'projects online' },
    ...(clients > 0 ? [{ n: clients, label: fr ? (clients > 1 ? 'projets clients' : 'projet client') : clients > 1 ? 'client projects' : 'client project' }] : []),
  ];
  const cols = fr
    ? [
        { h: 'Ce que je fais', t: 'Sites et interfaces web sur mesure : direction visuelle, intégration fidèle au pixel, animation et 3D quand elle sert le propos.' },
        { h: 'Avec quoi', t: 'React, Next.js, TypeScript, Tailwind, GSAP, Three.js, GLSL.' },
        { h: 'Mon parcours', t: 'Musique depuis 2018 : producteur electro, DJ, sound designer. Cinq ans de cuisine, chef de ramen. Aujourd’hui développeur front-end autodidacte : OpenClassrooms, tutoriels et pratique.' },
      ]
    : [
        { h: 'What I do', t: 'Custom websites and interfaces: art direction, pixel-perfect integration, animation and 3D when it serves the idea.' },
        { h: 'With', t: 'React, Next.js, TypeScript, Tailwind, GSAP, Three.js, GLSL.' },
        { h: 'Background', t: 'Music since 2018: electro producer, DJ, sound designer. Five years in kitchens, as a ramen chef. Today a self-taught front-end developer: OpenClassrooms, tutorials and practice.' },
      ];
  return (
    <section aria-labelledby="home-about-title" className="relative z-10 bg-paper pb-section pt-8 text-ink sm:pt-12">
      <div className={DA_CONTAINER}>
        <h2 id="home-about-title" className="mb-8 flex items-center gap-2.5 font-ui text-label font-normal uppercase tracking-label text-ink/80">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-accent" />
          02 — {fr ? 'En bref' : 'In short'}
        </h2>
        {/* chiffres vérifiables : le nombre de sites réellement en ligne, et combien sont pour des clients */}
        <ul className="mb-10 flex gap-10 sm:gap-16">
          {stats.map((st) => (
            <li key={st.label}>
              <span className="block font-title text-[clamp(3rem,6vw,5rem)] font-bold leading-none tracking-title">{st.n}</span>
              <span className="mt-2 block font-ui text-label uppercase tracking-label text-ink/60 sm:text-xs">{st.label}</span>
            </li>
          ))}
        </ul>
        <div className="grid gap-8 border-t border-ink pt-8 sm:grid-cols-3 sm:gap-10">
          {cols.map((c) => (
            <div key={c.h} className="flex flex-col gap-3">
              <h3 className="font-ui text-label uppercase tracking-label opacity-60 sm:text-xs">{c.h}</h3>
              <p className="max-w-[34ch] font-accent text-xl font-light leading-snug sm:text-2xl">{c.t}</p>
            </div>
          ))}
        </div>
        <Link to="/offres" className="mt-10 inline-block font-ui text-label uppercase tracking-label underline-offset-[6px] hover:underline sm:text-xs">
          {fr ? 'Voir mes offres →' : 'See my services →'}
        </Link>
      </div>
    </section>
  );
};
