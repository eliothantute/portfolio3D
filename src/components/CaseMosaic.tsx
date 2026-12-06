import React from 'react';
import { Project } from '../types';
import ProjectArtwork from './ProjectArtwork';

/** Une case de la mosaïque : l'image principale ou de survol du projet, sa vidéo, ou une photo en plus. */
export type MosaicTile =
  | { kind: 'video'; src: string; poster: string }
  | { kind: 'artwork'; alternate: boolean }
  | { kind: 'image'; src: string; alt: string };

/**
 * Plans de mosaïque sur une grille de 6 × 6 cases, selon le nombre d'images (style double page de magazine :
 * une grande image qui domine, les autres en contrepoint). Au-delà de 5 images, les suivantes vont sous la page.
 */
const LAYOUTS: Record<number, string[]> = {
  1: ['col-span-6 row-span-6'],
  2: ['col-span-6 row-span-4', 'col-span-6 row-span-2'],
  3: ['col-span-4 row-span-6', 'col-span-2 row-span-3', 'col-span-2 row-span-3'],
  4: ['col-span-4 row-span-4', 'col-span-2 row-span-4', 'col-span-3 row-span-2', 'col-span-3 row-span-2'],
  5: [
    'col-span-4 row-span-4',
    'col-span-2 row-span-2',
    'col-span-2 row-span-2',
    'col-span-3 row-span-2',
    'col-span-3 row-span-2',
  ],
};
export const MOSAIC_MAX = 5;

const TILE = 'group relative overflow-hidden rounded-[3px] bg-ink/10';
const ZOOM = 'transition-transform duration-[1200ms] ease-out group-hover:scale-[1.04]';

/**
 * Mosaïque d'images d'une étude de cas. Elle remplit la hauteur que lui donne son parent
 * (`className`, ex. `h-[calc(100svh-9rem)]`) : la page tient alors en un seul écran.
 */
export const CaseMosaic: React.FC<{
  project: Project;
  tiles: MosaicTile[];
  className?: string;
  /** Images côte à côte en colonnes hautes, au lieu du plan magazine (pour des portraits verticaux). */
  columns?: boolean;
  /** Point de cadrage de chaque image, dans l'ordre (CSS object-position). */
  positions?: string[];
}> = ({ project, tiles, className = '', columns = false, positions = [] }) => {
  const shown = tiles.slice(0, MOSAIC_MAX);
  // En colonnes : chaque image occupe toute la hauteur et une part égale de la largeur (6 colonnes / nombre d'images)
  const columnSpan = ['col-span-6', 'col-span-3', 'col-span-2', 'col-span-2', 'col-span-2'][shown.length - 1];
  const layout = columns ? shown.map(() => `${columnSpan} row-span-6`) : (LAYOUTS[shown.length] ?? LAYOUTS[1]);

  return (
    <div className={`grid grid-cols-6 grid-rows-6 gap-2 sm:gap-3 ${className}`}>
      {shown.map((tile, i) => (
        <figure key={i} className={`${TILE} ${layout[i]}`}>
          {tile.kind === 'video' ? (
            <video
              src={tile.src}
              poster={tile.poster}
              autoPlay
              muted
              loop
              playsInline
              controls
              preload="metadata"
              aria-label={`Vidéo du projet ${project.title}`}
              style={positions[i] ? { objectPosition: positions[i] } : undefined}
              className="h-full w-full object-cover"
            />
          ) : tile.kind === 'artwork' ? (
            <ProjectArtwork
              project={project}
              mode="showcase"
              isAlternate={tile.alternate}
              alt={i === 0 ? `Capture du projet ${project.title}` : ''}
              position={positions[i]}
              className={ZOOM}
            />
          ) : (
            <img
              src={tile.src}
              alt={tile.alt}
              loading={i === 0 ? 'eager' : 'lazy'}
              decoding="async"
              style={positions[i] ? { objectPosition: positions[i] } : undefined}
              className={`h-full w-full object-cover ${ZOOM}`}
            />
          )}
        </figure>
      ))}
    </div>
  );
};

/**
 * Liste des images d'un projet, dans l'ordre de la mosaïque :
 * galerie si le projet en a une, sinon vidéo (ou image principale), image de survol, puis captures.
 */
export const tilesFor = (
  project: Project,
  extra: { galerie?: { src: string; alt: string }[]; captures?: string[] }
): MosaicTile[] => {
  if (extra.galerie?.length) {
    const photos: MosaicTile[] = extra.galerie.map((g) => ({ kind: 'image' as const, src: g.src, alt: g.alt }));
    // L'image de survol du projet prend la dernière case de la mosaïque
    if (project.hoverImage) photos.splice(MOSAIC_MAX - 1, 0, { kind: 'artwork', alternate: true });
    return photos;
  }
  const tiles: MosaicTile[] = [];
  if (project.video) tiles.push({ kind: 'video', src: project.video, poster: project.image });
  else tiles.push({ kind: 'artwork', alternate: false });
  // L'image de survol complète la mosaïque, sauf s'il y a déjà assez de photos (elle ferait souvent doublon)
  if (project.hoverImage && (extra.captures?.length ?? 0) < 2) tiles.push({ kind: 'artwork', alternate: true });
  if (project.video && !project.hoverImage) tiles.push({ kind: 'artwork', alternate: false });
  (extra.captures ?? []).forEach((src) => tiles.push({ kind: 'image', src, alt: `Capture du projet ${project.title}` }));
  return tiles;
};
