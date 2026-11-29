import React from 'react';
import { Link } from 'react-router';
import { ArrowUpRight } from 'lucide-react';
import { Project } from '../types';
import { KIND_LABELS, TAG_LABELS, contentFor } from '../content/projets';

// Plain-link list of the filtered projects: crawlable, keyboard friendly, and the way into each case study.
export const ProjectIndex: React.FC<{ projects: Project[] }> = ({ projects }) => (
  <ul className="grid gap-px border-t border-zinc-950 dark:border-zinc-300 sm:grid-cols-2">
    {projects.map((p) => {
      const content = contentFor(p.id)!;
      return (
        <li key={p.id} className="border-b border-zinc-200 dark:border-zinc-300">
          <Link
            to={`/projets/${p.id}`}
            className="group flex items-start justify-between gap-4 py-4 pr-2 focus-visible:bg-zinc-100 dark:focus-visible:bg-zinc-100"
          >
            <span>
              <span className="font-urbanist block text-lg text-zinc-950 group-hover:underline dark:text-zinc-950">{p.title}</span>
              <span className="mt-1 block font-mono text-[11px] uppercase tracking-wider text-zinc-600 dark:text-zinc-600">
                {[KIND_LABELS[content.kind], ...content.tags.map((t) => TAG_LABELS[t])].join(' · ')}
              </span>
            </span>
            <ArrowUpRight className="mt-1 h-4 w-4 shrink-0 text-zinc-950 dark:text-zinc-950" aria-hidden="true" />
          </Link>
        </li>
      );
    })}
  </ul>
);
