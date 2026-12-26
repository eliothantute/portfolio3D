import React from 'react';
import { motion } from 'framer-motion';
import { Language } from '../types';
import { DA_CONTAINER, SectionHead } from './da';
import { SECTION_NUM } from '../content/siteMenu';
import photo1 from '../assets/gallery/photo-1.webp';
import photo2 from '../assets/gallery/photo-2.webp';
import photo3 from '../assets/gallery/photo-3.webp';
import photo4 from '../assets/gallery/photo-4.webp';
import photo5 from '../assets/gallery/photo-5.webp';
import pixelAvatar from '../assets/gallery/pixel-avatar.webp';

const photos = [photo1, photo2, photo3, photo4, photo5];

export const CollageSpread: React.FC<{ lang: Language }> = ({ lang }) => (
  <section id="gallery" className="relative left-1/2 w-screen -translate-x-1/2 bg-paper pb-16 pt-20 text-ink sm:pb-24 sm:pt-28">
    <SectionHead
      className={`${DA_CONTAINER} mb-8 sm:mb-10`}
      num={SECTION_NUM.portrait}
      label="Portrait"
      aside={lang === 'fr' ? '← Glisser pour découvrir →' : '← Scroll to explore →'}
    />

    <div
      role="region"
      aria-roledescription={lang === 'fr' ? 'galerie défilante' : 'scrolling gallery'}
      aria-label={lang === 'fr' ? 'Galerie de portraits' : 'Portrait gallery'}
      tabIndex={0}
      className="flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-4 pb-6 scroll-smooth focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink sm:gap-5 sm:px-6 lg:px-10"
    >
      {photos.map((src, index) => (
        <motion.figure
          key={src}
          whileHover={{ y: -8 }}
          transition={{ type: 'spring', stiffness: 220, damping: 22 }}
          className="group relative h-[58vh] min-h-[360px] max-h-[720px] w-[84vw] shrink-0 snap-center overflow-hidden bg-line sm:h-[68vh] sm:w-[65vw] lg:w-[48vw] xl:w-[44vw]"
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
        className="group relative flex h-[58vh] min-h-[360px] max-h-[720px] w-[84vw] shrink-0 snap-center items-center justify-center overflow-hidden bg-line sm:h-[68vh] sm:w-[65vw] lg:w-[48vw] xl:w-[44vw]"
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
