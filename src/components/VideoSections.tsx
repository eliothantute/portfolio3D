import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Language } from '../types';

const BASE = import.meta.env.BASE_URL;
const EASE = [0.16, 1, 0.3, 1] as const;

const Label: React.FC<{ num: string; text: string }> = ({ num, text }) => (
  <div className="flex items-center gap-2">
    <span className="font-mono text-xs font-bold text-zinc-600 dark:text-zinc-400">{num} //</span>
    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 sm:text-xs">{text}</span>
  </div>
);

// Videos of the 2026 release, in carousel order (files in public/video).
const VIDEOS = [
  { id: 'syzygy', title: 'Syzygy' },
  { id: 'nuee', title: 'Nuée' },
  { id: 'icarus', title: 'Icarus' },
  { id: 'beyond', title: 'Beyond' },
  { id: 'attachment', title: 'Attachment' },
];

export const SyzygySection: React.FC<{ lang: Language; num: string }> = ({ lang, num }) => {
  const fr = lang === 'fr';
  const [index, setIndex] = useState(0);
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const touchX = useRef<number | null>(null);

  const go = (next: number) => setIndex((next + VIDEOS.length) % VIDEOS.length);

  // Only the visible video may keep playing.
  useEffect(() => {
    videoRefs.current.forEach((v, i) => {
      if (v && i !== index && !v.paused) v.pause();
    });
  }, [index]);

  const credits = fr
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

  return (
    <section id="syzygy" className="relative w-full pt-10 scroll-mt-24">
      <div className="mx-auto mb-6 flex max-w-7xl flex-col gap-6 px-4 sm:px-8 lg:px-12">
        <Label num={num} text={fr ? 'Projet personnel' : 'Personal project'} />
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <motion.h2
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 0.7, ease: EASE }}
            className="font-urbanist text-[16vw] text-zinc-950 dark:text-white sm:text-[11vw] lg:text-[9rem]"
          >
            Syzygy
          </motion.h2>
          <p className="max-w-md font-mono text-xs uppercase leading-relaxed tracking-wider text-zinc-600 dark:text-zinc-400 sm:text-sm">
            {fr
              ? 'Projet audiovisuel personnel, dont la sortie est prévue en 2026. J’en assure l’intégralité de la conception : composition et production musicale, direction artistique des visuels 3D, et développement du logiciel de conversion d’images en particules.'
              : 'Personal audiovisual project, scheduled for release in 2026. I handle every part of it: music composition and production, art direction of the 3D visuals, and development of the software that converts images into particles.'}
          </p>
        </div>
      </div>

      <div
        role="region"
        aria-roledescription={fr ? 'carrousel' : 'carousel'}
        aria-label={fr ? 'Vidéos de la release 2026' : '2026 release videos'}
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
          {VIDEOS.map((v, i) => (
            <div
              key={v.id}
              role="group"
              aria-roledescription={fr ? 'diapositive' : 'slide'}
              aria-label={`${i + 1} / ${VIDEOS.length} — ${v.title}`}
              inert={i !== index}
              className="w-full shrink-0"
            >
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
          {VIDEOS.map((v, i) => (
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
