import React, { useState } from 'react';
import { motion } from 'framer-motion';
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
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  if (projects.length === 0) return null;

  return (
    <div
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3 xl:gap-6"
      onMouseLeave={() => {
        setHoveredIndex(null);
        onLeaveItem?.();
      }}
    >
      {projects.map((project, index) => {
        const isActive = hoveredIndex === index;
        const isMuted = hoveredIndex !== null && !isActive;

        return (
          <motion.button
            key={project.id}
            type="button"
            aria-label={project.title}
            onClick={() => navigate(`/projets/${project.id}`)}
            onFocus={() => setHoveredIndex(index)}
            onBlur={() => setHoveredIndex(null)}
            onMouseEnter={() => {
              setHoveredIndex(index);
              onHoverItem?.(project.title.toUpperCase());
            }}
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.55, delay: (index % 3) * 0.06, ease: EASE }}
            className="group relative aspect-[4/3] min-h-[250px] overflow-hidden rounded-2xl bg-zinc-200 text-left outline-none focus-visible:ring-2 focus-visible:ring-zinc-950 focus-visible:ring-offset-4 dark:bg-zinc-800 dark:focus-visible:ring-white"
          >
            <motion.div
              aria-hidden="true"
              animate={{ opacity: isActive ? 0 : 1 }}
              transition={{ duration: 0.65, ease: EASE }}
              className="absolute inset-0"
            >
              <ProjectArtwork project={project} mode="card" className="transition-transform duration-700 ease-out group-hover:scale-[1.035]" />
            </motion.div>
            <motion.div
              aria-hidden="true"
              animate={{
                opacity: isActive ? 1 : 0,
                scale: isActive ? 1.045 : 1,
                filter: isMuted ? 'saturate(0.7) brightness(0.82)' : 'saturate(1)',
              }}
              transition={{ duration: 0.65, ease: EASE }}
              className="absolute inset-0"
            >
              <ProjectArtwork
                project={project}
                mode="card"
                isAlternate
                className="transition-transform duration-700 ease-out group-hover:scale-[1.035]"
              />
            </motion.div>
            <span
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent opacity-90 transition-opacity duration-500 group-hover:opacity-100"
            />
            <span className="absolute inset-x-0 bottom-0 p-5 font-urbanist text-xl font-semibold tracking-tight text-white sm:p-6 sm:text-2xl">
              {project.title}
            </span>
          </motion.button>
        );
      })}
    </div>
  );
};
