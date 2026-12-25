import React from 'react';
import { Link } from 'react-router';
import { Language } from '../types';
import { DA_CONTAINER } from './da';

/**
 * « En bref » : de quoi décider en dix secondes (ce que je fais, avec quoi, d'où je viens). Uniquement des faits déjà
 * publiés sur le site (pages Offres et Projets) ; aucun statut de disponibilité tant qu'il n'est pas décidé.
 */
export const HomeAbout: React.FC<{ lang: Language }> = ({ lang }) => {
  const fr = lang === 'fr';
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
