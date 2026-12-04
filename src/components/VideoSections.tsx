import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Language } from '../types';
import { RollText } from './RollText';
import { DA_CAPTION, DA_CONTAINER, DA_DISPLAY, DA_LABEL, SectionHead, SubHead } from './da';

const BASE = import.meta.env.BASE_URL;
const EASE = [0.16, 1, 0.3, 1] as const;

// Personal project videos, in carousel order (files in public/video unless hosted on YouTube).
type Credit = { k: string; v: string };
type VideoItem = {
  id: string;
  title: string;
  youtubeId?: string;
  compactTitle?: boolean; // titre long : taille réduite pour tenir sur une ligne
  // Texte et crédits propres à la vidéo (sinon ceux du projet audiovisuel par défaut)
  description?: { fr: string; en: string };
  credits?: { fr: Credit[]; en: Credit[] };
};

export const ALL_VIDEOS: VideoItem[] = [
  { id: 'syzygy', title: 'Syzygy' },
  {
    id: 'philharmonie',
    title: 'Philharmonie de Paris',
    compactTitle: true,
    description: {
      fr: 'Composition et arrangement musical à l’image pour un film de la Philharmonie de Paris.',
      en: 'Music composition and arrangement to picture for a Philharmonie de Paris film.',
    },
    credits: {
      fr: [{ k: 'Musique', v: 'Composition et arrangement à l’image.' }],
      en: [{ k: 'Music', v: 'Composition and arrangement to picture.' }],
    },
  },
  { id: 'nuee', title: 'Nuée' },
  { id: 'icarus', title: 'Icarus' },
  { id: 'beyond', title: 'Beyond' },
  { id: 'attachment', title: 'Attachment' },
];

/** Image d'aperçu d'un film : l'affiche locale, ou la miniature YouTube. */
export const filmPoster = (v: VideoItem) =>
  v.youtubeId ? `https://img.youtube.com/vi/${v.youtubeId}/maxresdefault.jpg` : `${BASE}video/${v.id}-poster.jpg`;

/** Liste en commençant par le film demandé (les autres suivent dans l'ordre). */
const startingWith = (id: string) => {
  const i = Math.max(0, ALL_VIDEOS.findIndex((v) => v.id === id));
  return [...ALL_VIDEOS.slice(i), ...ALL_VIDEOS.slice(0, i)];
};

// Syzygy reste toujours en tête ; les autres projets sont mélangés (Fisher-Yates).
const shuffleAfterFirst = <T,>([first, ...rest]: T[]): T[] => {
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return [first, ...rest];
};

/**
 * Carrousel des films.
 * embedded : affiché comme une entrée d'une section (sous-en-tête) plutôt qu'en section complète.
 * initialId : ouvre le carrousel sur ce film (page /lab/:id, depuis les cartes du Labo).
 */
export const SyzygySection: React.FC<{ lang: Language; num: string; embedded?: boolean; initialId?: string }> = ({
  lang,
  num,
  embedded = false,
  initialId,
}) => {
  const fr = lang === 'fr';
  // Ordre fixe au rendu serveur, mélangé après le montage pour éviter un écart d'hydratation.
  // Ouvert depuis une carte du Labo : le film choisi en premier, sans mélange.
  const [index, setIndex] = useState(0);
  const [videos, setVideos] = useState(() => (initialId ? startingWith(initialId) : ALL_VIDEOS));
  useEffect(() => {
    setVideos(initialId ? startingWith(initialId) : shuffleAfterFirst(ALL_VIDEOS));
    setIndex(0);
  }, [initialId]);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const touchX = useRef<number | null>(null);

  const go = (next: number) => setIndex((next + videos.length) % videos.length);

  // Only the visible video may keep playing.
  useEffect(() => {
    videoRefs.current.forEach((v, i) => {
      if (v && i !== index && !v.paused) v.pause();
    });
  }, [index]);

  const current = videos[index];
  const defaultCredits = fr
    ? [
        { k: 'Musique', v: 'Composition, arrangement et production.' },
        { k: 'Visuels 3D', v: 'Direction artistique et réalisation des univers en particules.' },
        { k: 'Logiciel', v: 'Développement de Nuée, outil de conversion d’images en particules.' },
      ]
    : [
        { k: 'Music', v: 'Composition, arrangement and production.' },
        { k: '3D visuals', v: 'Art direction and production of the particle worlds.' },
        { k: 'Software', v: 'Development of Nuée, a tool that converts images into particles.' },
      ];
  const credits = current.credits ? current.credits[fr ? 'fr' : 'en'] : defaultCredits;
  const defaultDescription = fr
    ? 'Projet audiovisuel personnel : composition et production musicale, direction artistique des visuels 3D, et développement du logiciel de conversion d’images en particules.'
    : 'Personal audiovisual project: music composition and production, art direction of the 3D visuals, and development of the software that converts images into particles.';
  const description = current.description ? current.description[fr ? 'fr' : 'en'] : defaultDescription;

  return (
    <section id="syzygy" className={`relative w-full scroll-mt-24 ${initialId ? 'pt-8 sm:pt-10' : embedded ? 'pt-20 sm:pt-24' : 'pt-20 sm:pt-28'}`}>
      <div className={`${DA_CONTAINER} mb-8 flex flex-col gap-8 sm:mb-10`}>
        {embedded ? (
          <SubHead index={num} label={fr ? 'Films & animations' : 'Films & animations'} aside={`${videos.length} films`} />
        ) : (
          <SectionHead
            as="p"
            num={num}
            label={initialId ? (fr ? 'Labo — Films & animations' : 'Lab — Films & animations') : fr ? 'Projet personnel' : 'Personal project'}
            aside={`${videos.length} films`}
          />
        )}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between sm:gap-10">
          <motion.h2
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.7, ease: EASE }}
            className={`group min-w-0 whitespace-nowrap text-ink transition-[font-size] duration-500 ${DA_DISPLAY} ${
              current.compactTitle ? 'text-[7vw] sm:text-[5vw] lg:text-[4.75rem]' : 'text-[15vw] sm:text-[11vw] lg:text-[10rem]'
            }`}
          >
            {/* The title follows the video: the old one leaves upward, the new one rises from under the mask. */}
            <span className="relative block overflow-hidden pb-[0.15em] -mb-[0.15em]">
              <AnimatePresence initial={false} mode="popLayout">
                <motion.span
                  key={videos[index].id}
                  className="block"
                  initial={{ y: '110%' }}
                  animate={{ y: 0 }}
                  exit={{ y: '-110%' }}
                  transition={{ duration: 0.9, ease: [0.3, 1, 0.2, 1] }}
                >
                  <RollText text={videos[index].title} />
                </motion.span>
              </AnimatePresence>
            </span>
          </motion.h2>
          <p className={`max-w-md shrink-0 text-ink/70 sm:pb-3 ${DA_CAPTION}`}>
            {description}
          </p>
        </div>
      </div>

      <div
        role="region"
        aria-roledescription={fr ? 'carrousel' : 'carousel'}
        aria-label={fr ? 'Vidéos du projet personnel' : 'Personal project videos'}
        className="relative w-full overflow-hidden bg-black"
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') go(index + 1);
          if (e.key === 'ArrowLeft') go(index - 1);
        }}
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 50) go(index + (dx < 0 ? 1 : -1));
          touchX.current = null;
        }}
      >
        <div
          className="flex transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
          style={{ transform: `translateX(-${index * 100}%)` }}
        >
          {videos.map((v, i) => (
            <div
              key={v.id}
              role="group"
              aria-roledescription={fr ? 'diapositive' : 'slide'}
              aria-label={`${i + 1} / ${videos.length} — ${v.title}`}
              inert={i !== index}
              className="w-full shrink-0"
            >
              {v.youtubeId ? (
                i === index && (
                  <div className="aspect-[4/3] w-full bg-black sm:aspect-[16/10]">
                    <iframe
                      src={`https://www.youtube-nocookie.com/embed/${v.youtubeId}?rel=0&modestbranding=1&playsinline=1`}
                      title={v.title}
                      allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="h-full w-full"
                    />
                  </div>
                )
              ) : (
                <video
                  ref={(el) => {
                    videoRefs.current[i] = el;
                  }}
                  src={`${BASE}video/${v.id}.mp4`}
                  poster={`${BASE}video/${v.id}-poster.jpg`}
                  controls
                  playsInline
                  preload={i === index ? 'metadata' : 'none'}
                  aria-label={v.title}
                  className="block aspect-[4/3] w-full bg-black object-contain sm:aspect-[16/10]"
                />
              )}
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => go(index - 1)}
          aria-label={fr ? 'Vidéo précédente' : 'Previous video'}
          className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center bg-paper text-ink transition-colors hover:bg-ink hover:text-paper sm:left-6"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => go(index + 1)}
          aria-label={fr ? 'Vidéo suivante' : 'Next video'}
          className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center bg-paper text-ink transition-colors hover:bg-ink hover:text-paper sm:right-6"
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className={DA_CONTAINER}>
        <ol className={`flex flex-wrap gap-x-6 gap-y-1 py-4 ${DA_LABEL}`} aria-label={fr ? 'Choisir une vidéo' : 'Choose a video'}>
          {videos.map((v, i) => (
            <li key={v.id}>
              <button
                type="button"
                onClick={() => go(i)}
                aria-current={i === index}
                className={`flex min-h-[44px] items-center gap-2 transition-colors ${
                  i === index ? 'text-ink' : 'text-ink/40 hover:text-ink'
                }`}
              >
                <span>{String(i + 1).padStart(2, '0')}</span>
                <span className={i === index ? 'underline decoration-1 underline-offset-[6px]' : ''}>{v.title}</span>
              </button>
            </li>
          ))}
        </ol>

        <dl className="grid grid-cols-1 gap-px pt-4 sm:grid-cols-3 sm:gap-10">
          {credits.map((c) => (
            <div key={c.k} className="border-t border-ink py-4 sm:pr-6">
              <dt className="font-space-mono text-sm font-bold uppercase tracking-[-0.02em] text-ink sm:text-base">{c.k}</dt>
              <dd className={`mt-2 text-ink/60 ${DA_CAPTION}`}>{c.v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
};
