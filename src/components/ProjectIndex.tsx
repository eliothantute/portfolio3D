import React from 'react';
import { Link } from 'react-router';
import { ArrowUpRight } from 'lucide-react';
import { Project } from '../types';
import { KIND_LABELS, TAG_LABELS, contentFor } from '../content/projets';
import { ColorRow, ROW_META, ROW_TITLE } from './ColorRow';

// Liste de liens simples des projets filtrés : lisible par Google, utilisable au clavier,
// et porte d'entrée vers chaque étude de cas. Chaque ligne prend une couleur de l'arbre au survol.
export const ProjectIndex: React.FC<{ projects: Project[] }> = ({ projects }) => (
  <ul className="grid gap-x-10 border-t border-ink sm:grid-cols-2">
    {projects.map((p) => {
      const content = contentFor(p.id)!;
      return (
        <ColorRow key={p.id}>
          <Link to={`/projets/${p.id}`} className="flex items-start justify-between gap-4 px-3 py-4">
            <span>
              <span className={ROW_TITLE}>{p.title}</span>
              <span className={ROW_META}>
                {[KIND_LABELS[content.kind], ...content.tags.map((t) => TAG_LABELS[t])].join(' · ')}
              </span>
            </span>
            <ArrowUpRight
              className="mt-1 h-4 w-4 shrink-0 transition-transform duration-500 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </ColorRow>
      );
    })}
  </ul>
);
