import React from 'react';
import { Project } from '../types';

interface ProjectArtworkProps {
  project: Project;
  mode?: 'card' | 'showcase';
  isAlternate?: boolean;
  alt?: string;
  className?: string;
  /** Point de cadrage de l'image (CSS object-position), ex. '70% 20%'. */
  position?: string;
}

const BACKGROUNDS: Record<string, string> = {
  roadmap: 'bg-[radial-gradient(ellipse_at_50%_48%,#6249a5_0%,#282044_48%,#11111c_100%)]',
};

const ProjectArtwork: React.FC<ProjectArtworkProps> = ({
  project,
  mode = 'card',
  isAlternate = false,
  alt = '',
  className = '',
  position,
}) => {
  const image = isAlternate ? project.hoverImage ?? project.image : project.image;

  if (!BACKGROUNDS[project.id]) {
    return (
      <img
        src={image}
        alt={alt}
        loading="lazy"
        decoding="async"
        draggable={false}
        style={position ? { objectPosition: position } : undefined}
        className={`h-full w-full object-cover ${className}`}
      />
    );
  }

  const isRoadmap = project.id === 'roadmap';
  const isCard = mode === 'card';

  return (
    <div
      className={`relative isolate flex h-full w-full items-center justify-center overflow-hidden ${BACKGROUNDS[project.id]} ${className}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_100%,rgba(255,255,255,0.18),transparent_58%)]"
      />
      {isRoadmap ? (
        <img
          src={image}
          alt={alt}
          loading="lazy"
          decoding="async"
          draggable={false}
          className={`relative z-10 h-full w-full object-contain drop-shadow-[0_24px_32px_rgba(0,0,0,0.42)] transition-transform duration-700 ease-out group-hover:scale-[1.035] ${isCard ? 'p-2 sm:p-4' : 'p-4 sm:p-8'}`}
        />
      ) : (
        <div
          className={`relative z-10 overflow-hidden border border-white/40 bg-white shadow-[0_28px_70px_rgba(12,12,24,0.3)] transition-transform duration-700 ease-out group-hover:-translate-y-1 group-hover:scale-[1.015] ${isCard ? 'w-[92%] rounded-card sm:rounded-card' : 'w-[94%] rounded-card sm:rounded-card'}`}
        >
          <div
            aria-hidden="true"
            className={`flex items-center gap-1.5 border-b border-zinc-200 bg-zinc-50 px-3 ${isCard ? 'h-5 sm:h-7' : 'h-7 sm:h-9'}`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#ff6b65] sm:h-2 sm:w-2" />
            <span className="h-1.5 w-1.5 rounded-full bg-[#f7bd4f] sm:h-2 sm:w-2" />
            <span className="h-1.5 w-1.5 rounded-full bg-[#54c77a] sm:h-2 sm:w-2" />
            <span className="ml-2 h-1.5 flex-1 rounded-full bg-zinc-200 sm:h-2" />
          </div>
          <img
            src={image}
            alt={alt}
            loading="lazy"
            decoding="async"
            draggable={false}
            className={`block w-full object-cover object-[50%_42%] ${isCard ? 'aspect-[1.24]' : 'aspect-[1.2]'}`}
          />
        </div>
      )}
    </div>
  );
};

export default ProjectArtwork;
