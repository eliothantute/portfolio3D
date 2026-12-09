import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router';
import { Project } from '../types';
import { prefetchPath } from '../routes/pageLoaders';
import { BandItem, BandList, BandSub, BandTitle, useBandSurface } from './Bands';
import ProjectArtwork from './ProjectArtwork';

interface ProjectsStackProps {
  projects: Project[];
  onHoverItem?: (text: string) => void;
  onLeaveItem?: () => void;
}

const ProjectBand: React.FC<{
  project: Project;
  index: number;
  onHoverItem?: (text: string) => void;
  onLeaveItem?: () => void;
}> = ({ project, index, onHoverItem, onLeaveItem }) => {
  const [isHovered, setIsHovered] = useState(false);
  const { handlers, className, layer } = useBandSurface(
    () => {
      setIsHovered(true);
      onHoverItem?.(project.title.toUpperCase());
    },
    () => {
      setIsHovered(false);
      onLeaveItem?.();
    }
  );
  const metadata = project.role.filter(Boolean).slice(0, 2).join(' · ') || project.category;

  return (
    <BandItem index={index}>
      <Link
        to={`/projets/${project.id}`}
        {...handlers}
        onPointerEnter={() => prefetchPath(`/projets/${project.id}`)}
        className={`${className} gap-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink sm:gap-8`}
        style={{ flexDirection: 'row' }}
      >
        {layer}
        <BandSub className="hidden sm:block">{metadata}</BandSub>
        <BandTitle text={project.title} className="flex-1" />
        <div className="relative z-10 h-16 w-20 shrink-0 overflow-hidden rounded-[2px] bg-ink/10 sm:h-20 sm:w-28 lg:h-24 lg:w-36">
          <motion.div
            aria-hidden="true"
            animate={{ opacity: isHovered && project.hoverImage ? 0 : 1 }}
            transition={{ duration: 0.4 }}
            className="absolute inset-0"
          >
            <ProjectArtwork
              project={project}
              mode="card"
              className="transition-transform duration-700 ease-out group-hover:scale-[1.06]"
            />
          </motion.div>
          {project.hoverImage && (
            <motion.div
              aria-hidden="true"
              animate={{ opacity: isHovered ? 1 : 0 }}
              transition={{ duration: 0.45 }}
              className="absolute inset-0"
            >
              <ProjectArtwork
                project={project}
                mode="card"
                isAlternate
                className="transition-transform duration-700 ease-out group-hover:scale-[1.06]"
              />
            </motion.div>
          )}
        </div>
      </Link>
    </BandItem>
  );
};

export const ProjectsStack: React.FC<ProjectsStackProps> = ({
  projects,
  onHoverItem,
  onLeaveItem,
}) => {
  if (projects.length === 0) return null;

  return (
    <BandList>
      {projects.map((project, index) => (
        <ProjectBand
          key={project.id}
          project={project}
          index={index}
          onHoverItem={onHoverItem}
          onLeaveItem={onLeaveItem}
        />
      ))}
    </BandList>
  );
};
