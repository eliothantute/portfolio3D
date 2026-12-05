import React, { useState } from 'react';
import type { FoodImage } from '../content/chouquetteImages';

/** One framed picture that moves to the next photo each time the pointer enters it (or on tap). */
export const HoverSwapImage: React.FC<{ images: FoodImage[] }> = ({ images }) => {
  const [index, setIndex] = useState(0);
  const next = () => setIndex((i) => (i + 1) % images.length);

  return (
    <figure className="relative overflow-hidden rounded-[4px] bg-ink/10" onPointerEnter={next} onClick={next}>
      <div className="relative aspect-[4/5] sm:aspect-[16/10]">
        {images.map((img, i) => (
          <img
            key={img.src}
            src={img.src}
            alt={i === index ? img.alt : ''}
            aria-hidden={i === index ? undefined : true}
            loading={i === 0 ? 'eager' : 'lazy'}
            decoding="async"
            className={`absolute inset-0 h-full w-full object-cover transition-[opacity,transform] duration-700 ease-out motion-reduce:transition-none ${
              i === index ? 'scale-100 opacity-100' : 'scale-[1.04] opacity-0'
            }`}
          />
        ))}
      </div>
      <figcaption className="pointer-events-none absolute bottom-4 right-4 bg-paper px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.25em] text-ink">
        {String(index + 1).padStart(2, '0')} / {String(images.length).padStart(2, '0')} · survoler pour changer
      </figcaption>
    </figure>
  );
};
