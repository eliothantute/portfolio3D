import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Language } from '../types';
import { RollText } from './RollText';

const BASE = import.meta.env.BASE_URL;
const EASE = [0.16, 1, 0.3, 1] as const;

const Label: React.FC<{ num: string; text: string }> = ({ num, text }) => (
  <div className="flex items-center gap-2">
    <span className="font-mono text-xs font-bold text-zinc-600 dark:text-zinc-400">{num} //</span>
    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 sm:text-xs">{text}</span>
  </div>
);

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

const ALL_VIDEOS: VideoItem[] = [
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
  { id: 'son-a-limage', title: 'Son à l’image', youtubeId: 'p_tCq55WbfA' },
];

// Syzygy reste toujours en tête ; les autres projets sont mélangés (Fisher-Yates).
const shuffleAfterFirst = <T,>([first, ...rest]: T[]): T[] => {
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return [first, ...rest];
};

export const SyzygySection: React.FC<{ lang: Language; num: string }> = ({ lang, num }) => {
  const fr = lang === 'fr';
  // Ordre fixe au rendu serveur, mélangé après le montage pour éviter un écart d'hydratation.
  const [videos, setVideos] = useState(ALL_VIDEOS);
  useEffect(() => setVideos(shuffleAfterFirst(ALL_VIDEOS)), []);
  const [index, setIndex] = useState(0);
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
    <section id="syzygy" className="relative w-full pt-10 scroll-mt-24">
      <div className="mx-auto mb-6 flex max-w-7xl flex-col gap-6 px-4 sm:px-8 lg:px-12">
        <Label num={num} text={fr ? 'Projet personnel' : 'Personal project'} />
        <div className="flex flex-col gap-4 sm:gap-6">
          <motion.h2
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.7, ease: EASE }}
            className={`group whitespace-nowrap font-urbanist text-zinc-950 transition-[font-size] duration-500 dark:text-white ${
              current.compactTitle ? 'text-[7vw] sm:text-[6vw] lg:text-[5.5rem]' : 'text-[13vw] sm:text-[11vw] lg:text-[9rem]'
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
          <p className="max-w-md self-end font-mono text-xs uppercase leading-relaxed tracking-wider text-zinc-600 dark:text-zinc-400 sm:text-sm">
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
          className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-zinc-950 transition-transform hover:scale-105 sm:left-6"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => go(index + 1)}
          aria-label={fr ? 'Vidéo suivante' : 'Next video'}
          className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-zinc-950 transition-transform hover:scale-105 sm:right-6"
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-8 lg:px-12">
        <ol className="flex flex-wrap gap-x-6 gap-y-2 py-4" aria-label={fr ? 'Choisir une vidéo' : 'Choose a video'}>
          {videos.map((v, i) => (
            <li key={v.id}>
              <button
                type="button"
                onClick={() => go(i)}
                aria-current={i === index}
                className={`flex min-h-[44px] items-center gap-2 font-mono text-xs uppercase tracking-wider transition-colors ${
                  i === index ? 'text-zinc-950 dark:text-white' : 'text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'
                }`}
              >
                <span className="font-bold">{String(i + 1).padStart(2, '0')}</span>
                <span className={i === index ? 'underline underline-offset-4' : ''}>{v.title}</span>
              </button>
            </li>
          ))}
        </ol>

        <dl className="grid grid-cols-1 gap-px pt-2 sm:grid-cols-3 sm:gap-6">
          {credits.map((c) => (
            <div key={c.k} className="border-t border-zinc-950 py-4 sm:pr-6 dark:border-white">
              <dt className="font-space-mono text-sm font-bold uppercase text-zinc-950 dark:text-white">{c.k}</dt>
              <dd className="mt-1 font-mono text-xs uppercase tracking-wider text-zinc-500 dark:text-zinc-400">{c.v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
};
