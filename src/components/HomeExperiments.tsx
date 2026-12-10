import React from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router';
import { ArrowUpRight } from 'lucide-react';
import { Language } from '../types';
import { DA_CONTAINER, DA_EASE, SubHead } from './da';
import { DEMOS, DEMO_PITCH, LoopVideo } from './LabDemos';

const TEXT = {
  fr: {
    label: 'Expériences',
    all: 'Tout le Labo',
    demo: 'Voir la démo',
    status: 'En cours',
  },
  en: {
    label: 'Experiments',
    all: 'The whole Lab',
    demo: 'Open the demo',
    status: 'In progress',
  },
} as const;

/** Démo mise en avant en grand à gauche ; les deux autres s'empilent à droite. */
const FEATURED = 'whispers';

/**
 * Tuile de la mosaïque : la vidéo remplit la tuile, le titre et le pitch passent par-dessus,
 * sur un dégradé sombre en bas (lisible quelle que soit l'image).
 */
const Tile: React.FC<{
  demo: (typeof DEMOS)[number];
  pitch: string;
  cta: string;
  status: string;
  index: number;
  big: boolean;
}> = ({ demo, pitch, cta, status, index, big }) => (
  <motion.li
    initial={{ opacity: 0, y: 24 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, amount: 0.15 }}
    transition={{ duration: 0.65, delay: index * 0.08, ease: DA_EASE }}
    className={`min-w-0 ${big ? 'md:col-span-2 md:row-span-2' : ''}`}
  >
    <Link
      to={demo.href}
      className={`group relative block aspect-[16/10] h-full w-full overflow-hidden rounded-[4px] bg-ink/10 text-white outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-4 focus-visible:ring-offset-paper ${
        big ? 'md:aspect-auto' : ''
      }`}
    >
      <span className="absolute inset-0 block transition-transform duration-700 ease-out group-hover:scale-[1.035]">
        <LoopVideo src={`/video/lab/${demo.id}.mp4`} poster={`/video/lab/${demo.id}-poster.jpg`} />
      </span>
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
      <span className={`absolute inset-x-0 bottom-0 flex flex-col ${big ? 'gap-3 p-5 sm:p-8' : 'gap-2 p-4 sm:p-5'}`}>
        <span
          className={`flex items-center justify-between gap-3 font-space-mono font-bold uppercase leading-none tracking-[-0.02em] ${
            big ? 'text-2xl sm:text-4xl lg:text-5xl' : 'text-xl sm:text-2xl'
          }`}
        >
          <span className="flex min-w-0 items-center gap-2 truncate">
            <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-emerald-400" role="img" aria-label={status} />
            {demo.title}
          </span>
          <ArrowUpRight
            className="h-5 w-5 shrink-0 transition-transform duration-500 group-hover:-translate-y-1 group-hover:translate-x-1 sm:h-6 sm:w-6"
            aria-hidden="true"
          />
        </span>
        <span className={`leading-relaxed text-white/85 ${big ? 'max-w-xl text-sm sm:text-base' : 'line-clamp-2 text-[13px] sm:text-sm'}`}>
          {pitch}
        </span>
        <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-white/60 sm:text-[10px]">
          {demo.stack.join(' · ')}
          <span className="sr-only"> — {cta}</span>
        </span>
      </span>
    </Link>
  </motion.li>
);

/**
 * Accueil, juste après le hero : les expériences du Labo en vidéo font office d'accroche
 * (pas de slogan). Réutilise les cartes du Labo (LabDemos) pour rester identique au Labo.
 */
export const HomeExperiments: React.FC<{ lang: Language }> = ({ lang }) => {
  const t = TEXT[lang === 'fr' ? 'fr' : 'en'];
  const ordered = [...DEMOS].sort((a, b) => Number(b.id === FEATURED) - Number(a.id === FEATURED));

  return (
    <section aria-label={t.label} className="relative py-20 sm:py-28">
      <div className={DA_CONTAINER}>
        <SubHead
          index="01"
          label={t.label}
          aside={
            <Link to="/labo" className="underline decoration-1 underline-offset-4 transition-opacity hover:opacity-60">
              {t.all} ↗
            </Link>
          }
        />
        {/* Mosaïque : 3 colonnes × 2 rangées sur tablette et plus ; la grande tuile en occupe 2 × 2 */}
        <ul className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3 md:grid-rows-2 md:gap-5">
          {ordered.map((demo, i) => (
            <Tile
              key={demo.id}
              demo={demo}
              pitch={DEMO_PITCH[lang === 'fr' ? 'fr' : 'en'][demo.id]}
              cta={t.demo}
              status={t.status}
              index={i}
              big={i === 0}
            />
          ))}
        </ul>
      </div>
    </section>
  );
};
