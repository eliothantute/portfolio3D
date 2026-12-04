import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router';
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { Language } from '../types';
import { ALL_VIDEOS, filmPoster } from './VideoSections';
import { KatanaText } from './KatanaText';
import { DA_CAPTION, DA_CONTAINER, DA_DISPLAY, DA_EASE, SectionHead, daReveal } from './da';

const TEXT = {
  fr: {
    label: 'Expérimentations — Labo',
    title: 'Labo',
    lead: 'Mes projets personnels en cours : expériences 3D en temps réel, films et animations. Un terrain de jeu pour tester de nouvelles idées.',
    status: 'En cours',
    prev: 'Expériences précédentes',
    next: 'Expériences suivantes',
    aquarium: {
      title: 'Aquarium',
      meta: ['3D temps réel', 'React Three Fiber', 'GLSL', 'Simulation d’ondes GPU'],
    },
    flock: {
      title: 'Murmuration',
      meta: ['InstancedMesh', 'Boids', 'GLSL', 'Audio-réactif'],
    },
    film: ['Film', 'Musique', 'Visuels 3D'],
    filmMusic: ['Film', 'Composition à l’image'],
  },
  en: {
    label: 'Experiments — Lab',
    title: 'Lab',
    lead: 'My ongoing personal projects: real-time 3D experiments, films and animations. A playground to try out new ideas.',
    status: 'In progress',
    prev: 'Previous experiments',
    next: 'Next experiments',
    aquarium: {
      title: 'Aquarium',
      meta: ['Real-time 3D', 'React Three Fiber', 'GLSL', 'GPU wave simulation'],
    },
    flock: {
      title: 'Murmuration',
      meta: ['InstancedMesh', 'Boids', 'GLSL', 'Audio-reactive'],
    },
    film: ['Film', 'Music', '3D visuals'],
    filmMusic: ['Film', 'Scoring to picture'],
  },
} as const;

type Card = { href: string; title: string; image: string; meta: readonly string[]; live?: boolean };

// Carte d'expérimentation : même style que les cartes de la sélection de travaux
// (image 16/10 à angles droits, ligne d'infos, titre gras, flèche au survol).
const LabCard: React.FC<{ card: Card; index: number; status: string }> = ({ card, index, status }) => (
  <motion.li
    initial={{ opacity: 0, y: 24 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, amount: 0.15 }}
    transition={{ duration: 0.65, delay: (index % 3) * 0.08, ease: DA_EASE }}
    // Largeur d'une carte dans le carrousel : 1 carte et un bout de la suivante sur mobile, 2 sur tablette, 3 sur desktop
    className="w-[82%] shrink-0 snap-start sm:w-[calc((100%-1.25rem)/2)] lg:w-[calc((100%-2.5rem)/3)]"
  >
    <Link
      to={card.href}
      className="group flex min-w-0 flex-col outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-4 focus-visible:ring-offset-paper"
    >
      <span className="relative block aspect-[16/10] w-full overflow-hidden rounded-[4px] bg-ink/10">
        <img
          src={card.image}
          alt=""
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.035]"
        />
        {card.live && (
          // Point vert : le même que dans le header
          <span className="absolute left-3 top-3 inline-flex items-center gap-2 bg-paper px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.25em] text-ink">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" aria-hidden="true" />
            {status}
          </span>
        )}
      </span>
      <span className="mt-4 block truncate font-mono text-[9px] uppercase leading-relaxed tracking-[0.2em] text-ink/50 sm:text-[10px]">
        {String(index + 1).padStart(2, '0')} · {card.meta.join(' · ')}
      </span>
      <span className="mt-2 flex items-center justify-between gap-3 font-space-mono text-xl font-bold uppercase leading-none tracking-[-0.02em] text-ink sm:text-2xl">
        <span className="min-w-0 truncate">{card.title}</span>
        <ArrowUpRight
          className="h-5 w-5 shrink-0 transition-transform duration-500 group-hover:-translate-y-1 group-hover:translate-x-1"
          aria-hidden="true"
        />
      </span>
    </Link>
  </motion.li>
);

/**
 * Carrousel natif : la rangée défile horizontalement (overflow-x) et « s'aimante » sur chaque carte
 * grâce au scroll-snap CSS. Aucune librairie : le doigt, le trackpad et le clavier marchent d'office,
 * les flèches font juste défiler la rangée d'une carte.
 */
const useCarousel = () => {
  const track = useRef<HTMLUListElement>(null);
  const [state, setState] = useState({ progress: 0, atStart: true, atEnd: false });

  const update = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setState({ progress: max > 0 ? el.scrollLeft / max : 1, atStart: el.scrollLeft < 4, atEnd: el.scrollLeft > max - 4 });
  }, []);

  useEffect(() => {
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [update]);

  const step = (dir: 1 | -1) => {
    const el = track.current;
    const [first, second] = Array.from(el?.children ?? []) as HTMLElement[];
    if (!el || !first) return;
    // Distance entre deux cartes = largeur d'une carte + l'espace entre elles
    const distance = second ? second.offsetLeft - first.offsetLeft : first.offsetWidth;
    el.scrollBy({ left: dir * distance, behavior: 'smooth' });
  };

  return { track, update, step, ...state };
};

const ARROW =
  'flex h-11 w-11 items-center justify-center border border-ink/30 text-ink transition-colors hover:border-ink hover:bg-ink hover:text-paper disabled:pointer-events-none disabled:opacity-25';

export const LabSection: React.FC<{ lang: Language; num: string }> = ({ lang, num }) => {
  const carousel = useCarousel();
  const t = TEXT[lang === 'fr' ? 'fr' : 'en'];

  // Une carte par expérimentation : l'aquarium (/lab), la nuée audio-réactive (/lab/flock), puis chaque film (/lab/:id)
  const cards: Card[] = [
    { href: '/lab', title: t.aquarium.title, image: '/images/lab/aquarium.webp', meta: t.aquarium.meta, live: true },
    { href: '/lab/flock', title: t.flock.title, image: '/images/lab/flock.jpg', meta: t.flock.meta, live: true },
    ...ALL_VIDEOS.map((v) => ({
      href: `/lab/${v.id}`,
      title: v.title,
      image: filmPoster(v),
      // Philharmonie et Son à l'image : musique à l'image ; les autres : films avec visuels 3D
      meta: v.credits || v.youtubeId ? t.filmMusic : t.film,
    })),
  ];

  return (
    <section id="experimentation" className="relative scroll-mt-24 pb-6 pt-20 sm:pt-28">
      <div className={DA_CONTAINER}>
        <SectionHead as="p" num={num} label={t.label} aside={`${cards.length} ${lang === 'fr' ? 'expériences' : 'experiments'}`} />
        {/* Titre du Labo et présentation */}
        <div className="mb-12 mt-8 grid gap-4 sm:mb-16 sm:grid-cols-[minmax(0,1fr)_minmax(16rem,0.42fr)] sm:items-end sm:gap-10">
          <motion.h2 {...daReveal()} className={`text-[22vw] text-ink sm:text-[16vw] lg:text-[14rem] ${DA_DISPLAY}`}>
            <KatanaText text={t.title} />
          </motion.h2>
          <motion.p {...daReveal(0.1)} className={`text-ink/70 sm:pb-4 ${DA_CAPTION}`}>
            {t.lead}
          </motion.p>
        </div>

        <ul
          ref={carousel.track}
          onScroll={carousel.update}
          className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-5 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:scroll-px-0 sm:px-0 [&::-webkit-scrollbar]:hidden"
        >
          {cards.map((card, i) => (
            <LabCard key={card.href} card={card} index={i} status={t.status} />
          ))}
        </ul>

        {/* Barre de progression + flèches, dans le style des filets du site */}
        <div className="mt-8 flex items-center gap-6">
          <div className="relative h-px flex-1 bg-ink/15" aria-hidden="true">
            <span
              className="absolute inset-y-0 left-0 w-full origin-left bg-ink transition-transform duration-300 ease-out"
              style={{ transform: `scaleX(${Math.max(0.08, carousel.progress)})` }}
            />
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => carousel.step(-1)} disabled={carousel.atStart} aria-label={t.prev} className={ARROW}>
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <button type="button" onClick={() => carousel.step(1)} disabled={carousel.atEnd} aria-label={t.next} className={ARROW}>
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
