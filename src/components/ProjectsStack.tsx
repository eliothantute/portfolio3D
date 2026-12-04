import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { useNavigate } from 'react-router';
import { Project } from '../types';
import ProjectArtwork from './ProjectArtwork';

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
  const navigate = useNavigate();
  const [hoveredProjectId, setHoveredProjectId] = useState<string | null>(null);

  if (projects.length === 0) return null;

  return (
    <div
      className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 sm:gap-x-5 sm:gap-y-14"
      onMouseLeave={() => {
        setHoveredProjectId(null);
        onLeaveItem?.();
      }}
    >
      {projects.map((project, index) => {
        const isActive = hoveredProjectId === project.id;
        const metadata = project.role.filter(Boolean).slice(0, 4).join(' • ');

        return (
          <motion.button
            key={project.id}
            type="button"
            aria-label={project.title}
            onClick={() => navigate(`/projets/${project.id}`)}
            onFocus={() => setHoveredProjectId(project.id)}
            onBlur={() => setHoveredProjectId(null)}
            onMouseEnter={() => {
              setHoveredProjectId(project.id);
              onHoverItem?.(project.title.toUpperCase());
            }}
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.65, delay: (index % 2) * 0.1, ease: EASE }}
            className="group flex min-w-0 flex-col text-left outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-4 focus-visible:ring-offset-paper"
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
              {metadata || project.category}
            </span>
            <span className="mt-2 flex items-center font-space-mono text-xl font-bold uppercase leading-none tracking-[-0.02em] text-ink sm:text-2xl lg:text-3xl">
              <motion.span
                aria-hidden="true"
                animate={{ width: isActive ? 24 : 0, opacity: isActive ? 1 : 0, x: isActive ? 0 : -6 }}
                transition={{ duration: 0.3, ease: EASE }}
                className="shrink-0 overflow-hidden"
              >
                <ArrowUpRight className="h-5 w-5" />
              </motion.span>
              <span>{project.title}</span>
            </span>
          </motion.button>
        );
      })}
    </div>
  );
};
