import React from 'react';
import { Link } from 'react-router';
import { ArrowUpRight } from 'lucide-react';
import { OFFRES } from '../content/offres';

export const NicheCards: React.FC = () => (
  <nav aria-label="Mes offres" className="relative z-10 mx-auto max-w-7xl px-4 pt-12 sm:px-8 lg:px-12">
    <ul className="grid gap-3 sm:grid-cols-3">
      {OFFRES.map((o) => {
        const [audience, promise] = o.carte.split(' : ');
        return (
          <li key={o.slug}>
            <Link
              to={`/${o.slug}`}
              className="group flex h-full flex-col justify-between gap-8 rounded-xl border border-zinc-300 bg-[#f4f4f4] p-6 transition-colors hover:bg-zinc-950 hover:text-white focus-visible:bg-zinc-950 focus-visible:text-white dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-white dark:hover:text-zinc-950 dark:focus-visible:bg-white dark:focus-visible:text-zinc-950 motion-reduce:transition-none"
            >
              <span className="font-mono text-xs font-bold uppercase tracking-wider opacity-80">{audience}</span>
              <span className="flex items-end justify-between gap-4">
                <span className="font-space-mono text-xl font-bold uppercase leading-tight tracking-tight">{promise}</span>
                <ArrowUpRight className="h-5 w-5 shrink-0" aria-hidden="true" />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  </nav>
);
