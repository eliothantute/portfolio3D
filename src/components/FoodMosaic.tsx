import React, { useEffect, useRef, useState } from 'react';
import type { FoodImage } from '../content/chouquetteImages';

// Bento layout on 4 columns × 3 rows (2 columns on mobile); each tile holds one photo.
const TILES = [
  'col-span-2 row-span-2',
  'col-span-1 row-span-1',
  'col-span-1 row-span-2',
  'col-span-1 row-span-1',
  'col-span-1 row-span-1',
  'col-span-2 sm:col-span-3 row-span-1',
];

const SWAP_EVERY = 1800;

/**
 * Animated mosaic: while it is on screen, one tile at a time crossfades to a photo that is not
 * already shown, and every photo drifts slowly. Static under reduced motion.
 */
export const FoodMosaic: React.FC<{ images: FoodImage[]; label: string }> = ({ images, label }) => {
  const [shown, setShown] = useState(() => TILES.map((_, i) => i % images.length));
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let timer: number | undefined;
    let lastTile = -1;
    const swap = () => {
      setShown((current) => {
        let tile = Math.floor(Math.random() * TILES.length);
        if (tile === lastTile) tile = (tile + 1) % TILES.length;
        lastTile = tile;
        const free = images.map((_, i) => i).filter((i) => !current.includes(i));
        if (free.length === 0) return current;
        const nextShown = [...current];
        nextShown[tile] = free[Math.floor(Math.random() * free.length)];
        return nextShown;
      });
    };

    const observer = new IntersectionObserver(([entry]) => {
      window.clearInterval(timer);
      if (entry.isIntersecting) timer = window.setInterval(swap, SWAP_EVERY);
    });
    observer.observe(root);
    return () => {
      observer.disconnect();
      window.clearInterval(timer);
    };
  }, [images]);

  return (
    <div
      ref={rootRef}
      role="group"
      aria-label={label}
      className="mt-12 grid auto-rows-[140px] grid-flow-dense grid-cols-2 gap-2 sm:auto-rows-[190px] sm:grid-cols-4"
    >
      {TILES.map((span, tile) => (
        <div key={tile} className={`relative overflow-hidden rounded-xl bg-zinc-100 dark:bg-zinc-900 ${span}`}>
          {images.map((img, i) => (
            <img
              key={img.src}
              src={img.src}
              alt={shown[tile] === i ? img.alt : ''}
              aria-hidden={shown[tile] === i ? undefined : true}
              loading="lazy"
              decoding="async"
              style={{ animationDelay: `${-tile * 2.3}s` }}
              className={`mosaic-drift absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ease-out motion-reduce:transition-none ${
                shown[tile] === i ? 'opacity-100' : 'opacity-0'
              }`}
            />
          ))}
        </div>
      ))}
    </div>
  );
};
