import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router';
import { Project } from '../types';
import ProjectArtwork from './ProjectArtwork';
import { prefetchPath } from '../routes/pageLoaders';

interface ProjectsStackProps {
  projects: Project[];
  onHoverItem?: (text: string) => void;
  onLeaveItem?: () => void;
}

const EASE = [0.22, 1, 0.36, 1] as const;

export const ProjectsStack: React.FC<ProjectsStackProps> = ({
  projects,
  onHoverItem,
  onLeaveItem,
}) => {
  const [hoveredProjectId, setHoveredProjectId] = useState<string | null>(null);

  if (projects.length === 0) return null;

  return (
    // Grille : 2 grandes cartes par ligne (1 sur mobile), pour laisser toute la place aux images
    <ul
      className="grid grid-cols-1 gap-x-5 gap-y-12 sm:grid-cols-2 sm:gap-y-16"
      onMouseLeave={() => {
        setHoveredProjectId(null);
        onLeaveItem?.();
      }}
    >
      {projects.map((project, index) => {
        const isActive = hoveredProjectId === project.id;
        const metadata = project.role.filter(Boolean).slice(0, 2).join(' · ');

        return (
          <motion.li
            key={project.id}
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.65, delay: (index % 2) * 0.1, ease: EASE }}
            className="min-w-0"
          >
          <Link
            to={`/projets/${project.id}`}
            onPointerEnter={() => prefetchPath(`/projets/${project.id}`)}
            onFocus={() => setHoveredProjectId(project.id)}
            onBlur={() => setHoveredProjectId(null)}
            onMouseEnter={() => {
              setHoveredProjectId(project.id);
              onHoverItem?.(project.title.toUpperCase());
            }}
            className="group flex w-full min-w-0 flex-col text-left outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-4 focus-visible:ring-offset-paper"
          >
            <div className="relative block aspect-[16/10] w-full overflow-hidden rounded-[4px] bg-ink/10">
              <motion.div
                aria-hidden="true"
                animate={{ opacity: isActive ? 0 : 1 }}
                transition={{ duration: 0.45, ease: EASE }}
                className="absolute inset-0"
              >
                <ProjectArtwork project={project} mode="card" className="transition-transform duration-700 ease-out group-hover:scale-[1.035]" />
              </motion.div>
              <motion.div
                aria-hidden="true"
                animate={{ opacity: isActive ? 1 : 0, scale: isActive ? 1.035 : 1 }}
                transition={{ duration: 0.55, ease: EASE }}
                className="absolute inset-0"
              >
                <ProjectArtwork
                  project={project}
                  mode="card"
                  isAlternate
                  className="transition-transform duration-700 ease-out group-hover:scale-[1.035]"
                />
              </motion.div>
            </div>
            <span className="mt-4 block truncate font-mono text-[9px] uppercase leading-relaxed tracking-[0.2em] text-ink/50 sm:text-[10px]">
              {String(index + 1).padStart(2, '0')} · {metadata || project.category}
            </span>
            <span className="mt-2 flex items-center justify-between gap-3 font-space-mono text-xl font-bold uppercase leading-none tracking-[-0.02em] text-ink sm:text-2xl">
              <span className="min-w-0 truncate">{project.title}</span>
              <ArrowUpRight
                className="h-5 w-5 shrink-0 transition-transform duration-500 group-hover:-translate-y-1 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </span>
          </Link>
          </motion.li>
        );
      })}
    </ul>
  );
};
