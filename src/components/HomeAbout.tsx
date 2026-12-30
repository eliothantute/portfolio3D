import React from 'react';
import { Link } from 'react-router';
import { Language, Project } from '../types';
import { contentFor } from '../content/projets';
import { HIDDEN_FROM_SELECTION } from '../content/siteMenu';
import { DA_CONTAINER } from './da';
import { CountUp } from './CountUp';

const STACK = ['React', 'Next.js', 'TypeScript', 'Tailwind', 'GSAP', 'Three.js', 'GLSL'];

/**
 * Bande de technos qui défile en continu (la seule chose qui bouge dans la section). La liste est écrite deux fois et
 * la bande glisse d'une moitié : la boucle est invisible. Elle s'arrête au survol, et reste immobile (et se replie sur
 * plusieurs lignes) avec « réduire les animations ». La copie sert de décor : les lecteurs d'écran lisent la liste une fois.
 */
const StackMarquee: React.FC<{ label: string }> = ({ label }) => (
  <div className="-mx-4 overflow-hidden border-y border-ink py-4 sm:-mx-6 sm:py-6 lg:-mx-10">
    <p className="sr-only">{label}</p>
    <div aria-hidden="true" className="flex w-max animate-marquee gap-6 whitespace-nowrap hover:[animation-play-state:paused] motion-reduce:w-auto motion-reduce:animate-none motion-reduce:flex-wrap motion-reduce:whitespace-normal sm:gap-10">
      {[0, 1].map((copy) => (
        <ul key={copy} className="flex shrink-0 gap-6 sm:gap-10 motion-reduce:flex-wrap" {...(copy === 1 ? { 'aria-hidden': true } : {})}>
          {STACK.map((t) => (
            <li key={t} className="flex items-center gap-6 sm:gap-10">
              <span className="font-title text-[clamp(2.25rem,9.5vw,6rem)] font-bold uppercase leading-none tracking-title">{t}</span>
              <span className="font-title text-[clamp(2.25rem,9.5vw,6rem)] leading-none opacity-30">/</span>
            </li>
          ))}
        </ul>
      ))}
    </div>
  </div>
);

/**
 * « En bref » : de quoi décider en dix secondes. Une bande de technos qui défile, deux phrases (parcours, ce que je fais),
 * puis les chiffres, qui comptent de 0 à leur valeur en gonflant. Uniquement des faits déjà publiés sur le site (pages Offres
 * et Projets) ; aucun statut de disponibilité tant qu'il n'est pas décidé.
 */
export const HomeAbout: React.FC<{ lang: Language; projects: Project[] }> = ({ lang, projects }) => {
  const fr = lang === 'fr';
  // Chiffres calculés depuis les données du site (jamais écrits à la main) : un projet compte s'il a un site en ligne.
  const live = projects.filter((p) => p.liveUrl && contentFor(p.id) && !HIDDEN_FROM_SELECTION.includes(p.id));
  const clients = live.filter((p) => contentFor(p.id)?.kind === 'client').length;
  // « 12 projets en ligne » ne prouvait rien : la preuve est un client réel (étude de cas Spirit of Siam), le chiffre qui reste est le nombre de clients
  const stats = [
    ...(clients > 0 ? [{ n: clients, label: fr ? (clients > 1 ? 'projets clients' : 'projet client') : clients > 1 ? 'client projects' : 'client project' }] : []),
  ];
  const story = fr
    ? [
        'Musique depuis 2018 : producteur electro, DJ, sound designer. Cinq ans de cuisine, chef de ramen. Aujourd’hui développeur front-end autodidacte : OpenClassrooms, tutoriels et pratique.',
        'Sites et interfaces web sur mesure : direction visuelle, intégration fidèle au pixel, animation et 3D quand elle sert le propos. En général livrés en 1 à 2 jours, plus vite encore si le client a déjà ses assets et ses références.',
      ]
    : [
        'Music since 2018: electro producer, DJ, sound designer. Five years in kitchens, as a ramen chef. Today a self-taught front-end developer: OpenClassrooms, tutorials and practice.',
        'Custom websites and interfaces: art direction, pixel-perfect integration, animation and 3D when it serves the idea. Usually delivered in 1 to 2 days, faster still when the client already has assets and references.',
      ];
  return (
    <section aria-labelledby="home-about-title" className="relative z-10 bg-paper pb-section pt-section text-ink">
      <div className={DA_CONTAINER}>
        <h2 id="home-about-title" className="mb-8 flex items-center gap-2.5 font-ui text-label font-normal uppercase tracking-label text-ink/80">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-accent" />
          {fr ? 'En bref' : 'In short'}
        </h2>
        <StackMarquee label={STACK.join(', ')} />
        <div className="mt-10 grid gap-12 sm:mt-14 md:grid-cols-[1.5fr_1fr] md:gap-16">
          <div className="flex max-w-[52ch] flex-col gap-5 font-ui text-[15px] leading-relaxed text-ink/85 sm:text-base">
            {story.map((t) => (
              <p key={t}>{t}</p>
            ))}
            <Link to="/offres" className="mt-2 w-fit font-ui text-label uppercase tracking-label text-ink underline-offset-[6px] hover:underline sm:text-xs">
              {fr ? 'Voir mes offres →' : 'See my services →'}
            </Link>
          </div>
          {/* les chiffres vérifiables (sites réellement en ligne, dont combien pour des clients), qui gonflent de 0 à leur valeur */}
          <div className="flex flex-col gap-10 md:gap-10">
          <Link to="/projets/spirit-of-siam" className="group block max-w-[34ch] border-t border-ink pt-4">
            <span className="font-ui text-label uppercase tracking-label text-ink/60 sm:text-xs">{fr ? 'Client' : 'Client'}</span>
            <span className="mt-2 block font-accent text-2xl font-light italic leading-snug sm:text-[28px]">Spirit of Siam</span>
            <span className="mt-2 block font-ui text-[15px] leading-relaxed text-ink/85">
              {fr
                ? 'Club de Muay Thai en Thaïlande : boutique en ligne et viewer 360° de la veste varsity, livrés en quelques jours.'
                : 'Muay Thai gym in Thailand: online shop and a 360° viewer of the varsity jacket, delivered in a few days.'}
            </span>
            <span className="mt-3 inline-block font-ui text-label uppercase tracking-label underline-offset-[6px] group-hover:underline sm:text-xs">
              {fr ? 'Voir l’étude de cas →' : 'See the case study →'}
            </span>
          </Link>
          <ul className="flex gap-10 sm:gap-16 md:flex-col md:gap-10">
            {stats.map((st) => (
              <li key={st.label}>
                <CountUp to={st.n} className="font-accent text-[clamp(5rem,19vw,9rem)] font-light italic leading-[0.9] tracking-[-0.02em] [font-variant-numeric:lining-nums_tabular-nums]" />
                <span className="mt-3 block font-ui text-label uppercase tracking-label text-ink/60 sm:text-xs">{st.label}</span>
              </li>
            ))}
          </ul>
          </div>
        </div>
      </div>
    </section>
  );
};
