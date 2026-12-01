import React from 'react';
import { motion } from 'framer-motion';
import { Language } from '../types';
import photo1 from '../assets/gallery/photo-1.jpg';
import photo2 from '../assets/gallery/photo-2.jpg';
import photo3 from '../assets/gallery/photo-3.jpg';
import photo4 from '../assets/gallery/photo-4.jpg';
import photo5 from '../assets/gallery/photo-5.jpg';
import pixelAvatar from '../assets/gallery/pixel-avatar.png';

const photos = [photo1, photo2, photo3, photo4, photo5];

export const CollageSpread: React.FC<{ lang: Language }> = ({ lang }) => (
  <section id="gallery" className="relative left-1/2 w-screen -translate-x-1/2 bg-white pb-16 pt-10 text-zinc-950 sm:pb-24">
    <div className="mx-auto mb-8 flex max-w-7xl items-center gap-2 px-4 sm:mb-10 sm:px-8 lg:px-12">
      <span className="font-mono text-xs font-bold text-zinc-600">04 //</span>
      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-500 sm:text-xs">
        Portrait
      </span>
      <span className="ml-auto font-mono text-[10px] uppercase tracking-wider text-zinc-500 sm:text-xs">
        {lang === 'fr' ? '← Glisser pour découvrir →' : '← Scroll to explore →'}
      </span>
    </div>

    <div
      role="region"
      aria-roledescription={lang === 'fr' ? 'galerie défilante' : 'scrolling gallery'}
      aria-label={lang === 'fr' ? 'Galerie de portraits' : 'Portrait gallery'}
      tabIndex={0}
      className="flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-4 pb-6 scroll-smooth focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-500 sm:gap-5 sm:px-8 lg:px-12"
    >
      {photos.map((src, index) => (
        <motion.figure
          key={src}
          whileHover={{ y: -8 }}
          transition={{ type: 'spring', stiffness: 220, damping: 22 }}
          className="group relative h-[58vh] min-h-[360px] max-h-[720px] w-[84vw] shrink-0 snap-center overflow-hidden bg-zinc-200 sm:h-[68vh] sm:w-[65vw] lg:w-[48vw] xl:w-[44vw]"
        >
          <motion.img
            src={src}
            alt={lang === 'fr' ? `Photo de portrait ${index + 1}` : `Portrait photo ${index + 1}`}
            loading="lazy"
            decoding="async"
            draggable={false}
            whileHover={{ scale: 1.06, y: -14 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="h-full w-full object-cover"
          />
        </motion.figure>
      ))}

      <motion.figure
        whileHover={{ y: -8 }}
        transition={{ type: 'spring', stiffness: 220, damping: 22 }}
        className="group relative flex h-[58vh] min-h-[360px] max-h-[720px] w-[84vw] shrink-0 snap-center items-center justify-center overflow-hidden bg-zinc-100 sm:h-[68vh] sm:w-[65vw] lg:w-[48vw] xl:w-[44vw]"
      >
        <motion.img
          src={pixelAvatar}
          alt={lang === 'fr' ? 'Avatar pixel art' : 'Pixel art avatar'}
          loading="lazy"
          decoding="async"
          draggable={false}
          whileHover={{ scale: 1.08, y: -12 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="h-full w-full object-contain p-8"
        />
      </motion.figure>
    </div>
  </section>
);
