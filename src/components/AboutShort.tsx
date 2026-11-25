import React from 'react';

export const AboutShort: React.FC<{ num: string }> = ({ num }) => (
  <section id="a-propos" className="mx-auto max-w-4xl pt-16 scroll-mt-24" aria-labelledby="a-propos-titre">
    <p className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
      <span>{num} //</span>
      <span>À propos</span>
    </p>
    <h2 id="a-propos-titre" className="font-urbanist mt-4 text-3xl text-zinc-950 dark:text-white sm:text-5xl">
      De la cuisine au code
    </h2>
    <div className="mt-6 space-y-4 text-lg leading-relaxed text-zinc-700 dark:text-zinc-300">
      <p>
        Ancien cuisinier et compositeur, je suis devenu développeur front-end. De la brigade, j’ai gardé la rigueur : des
        délais tenus, un travail propre, chaque détail à sa place.
      </p>
      <p>
        De la musique, j’ai gardé l’oreille pour le rythme : une animation réussie, c’est un tempo juste, ni trop vite ni
        trop lent.
      </p>
    </div>
  </section>
);
