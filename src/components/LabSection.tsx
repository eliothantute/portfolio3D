import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router';
import { ArrowUpRight } from 'lucide-react';
import { CAROUSEL_ITEM, CAROUSEL_TRACK, CarouselControls, useCarousel } from './Carousel';
import { Language } from '../types';
import { ALL_VIDEOS, filmPoster } from './VideoSections';
import { InteractiveTitle } from './InteractiveTitle';
import { DA_CONTAINER, DA_EASE, PageIntro, SubHead } from './da';

const TEXT = {
  fr: {
    label: 'Expérimentations',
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
      title: 'Whispers',
      meta: ['InstancedMesh', 'Boids', 'GLSL', 'Audio-réactif'],
    },
    karma: {
      title: 'Karma',
      meta: ['Univers partagé', 'GLSL', 'Web Worker', 'Supabase'],
    },
    film: ['Film', 'Musique', 'Visuels 3D'],
    filmMusic: ['Film', 'Composition à l’image'],
    demos: 'Expériences interactives',
    films: 'Films & musique',
    demo: 'Voir la démo',
    pitch: {
      aquarium: 'Une scène 3D qui réagit au toucher, pour donner vie à la page d’accueil d’une marque.',
      whispers: 'Un récit qui se dévoile quand on bouge la souris, pour une campagne ou un lancement.',
      karma: 'Un espace partagé où chaque visiteur laisse sa trace, pour un événement ou une communauté.',
    },
  },
  en: {
    label: 'Experiments',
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
      title: 'Whispers',
      meta: ['InstancedMesh', 'Boids', 'GLSL', 'Audio-reactive'],
    },
    karma: {
      title: 'Karma',
      meta: ['Shared universe', 'GLSL', 'Web Worker', 'Supabase'],
    },
    film: ['Film', 'Music', '3D visuals'],
    filmMusic: ['Film', 'Scoring to picture'],
    demos: 'Interactive experiments',
    films: 'Films & music',
    demo: 'Open the demo',
    pitch: {
      aquarium: 'A 3D scene that reacts to touch, to bring a brand’s home page to life.',
      whispers: 'A story that unfolds as you move the mouse, for a campaign or a launch.',
      karma: 'A shared space where every visitor leaves a trace, for an event or a community.',
    },
  },
} as const;

/**
 * Les démos interactives du Labo : chacune a une courte vidéo en boucle (6 à 8 s, sans son),
 * enregistrée depuis la démo elle-même. La stack est volontairement courte : 3 technos maximum.
 */
const DEMOS = [
  { id: 'aquarium', href: '/lab/aquarium', title: 'Aquarium', stack: ['GLSL', 'Simulation GPU', 'Caustiques'] },
  { id: 'whispers', href: '/lab/whispers', title: 'Whispers', stack: ['GLSL', 'InstancedMesh', 'Ombres PCSS'] },
  { id: 'karma', href: '/lab/karma', title: 'Karma', stack: ['GLSL', 'Supabase', 'Post-processing'] },
] as const;

/**
 * Vidéo en boucle, sobre en ressources :
 * - rien n'est téléchargé tant que la carte n'approche pas de l'écran (preload="none" + IntersectionObserver) ;
 * - elle se met en pause dès qu'elle sort de l'écran ;
 * - mouvement réduit ou mode « économie de données » : on garde l'image fixe (poster).
 */
const LoopVideo: React.FC<{ src: string; poster: string }> = ({ src, poster }) => {
  const ref = useRef<HTMLVideoElement>(null);
  const [still, setStill] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || saveData) {
      setStill(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) video.play().catch(() => setStill(true));
        else video.pause();
      },
      { rootMargin: '200px 0px', threshold: 0.01 }
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  if (still) return <img src={poster} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />;
  return (
    <video
      ref={ref}
      src={src}
      poster={poster}
      muted
      loop
      playsInline
      preload="none"
      aria-hidden="true"
      className="h-full w-full object-cover"
    />
  );
};

/** Carte de démo : vidéo en boucle, titre, à quoi ça sert pour un client, stack en petit, lien vers la démo. */
const DemoCard: React.FC<{
  demo: (typeof DEMOS)[number];
  pitch: string;
  cta: string;
  status: string;
  index: number;
}> = ({ demo, pitch, cta, status, index }) => (
  <motion.li
    initial={{ opacity: 0, y: 24 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, amount: 0.15 }}
    transition={{ duration: 0.65, delay: index * 0.08, ease: DA_EASE }}
    className="min-w-0"
  >
    <Link
      to={demo.href}
      className="group flex h-full flex-col outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-4 focus-visible:ring-offset-paper"
    >
      <span className="relative block aspect-[16/10] w-full overflow-hidden rounded-[4px] bg-ink/10">
        <span className="block h-full w-full transition-transform duration-700 ease-out group-hover:scale-[1.035]">
          <LoopVideo src={`/video/lab/${demo.id}.mp4`} poster={`/video/lab/${demo.id}-poster.jpg`} />
        </span>
      </span>
      <span className="mt-4 flex items-center justify-between gap-3 font-space-mono text-xl font-bold uppercase leading-none tracking-[-0.02em] text-ink sm:text-2xl">
        <span className="flex min-w-0 items-center gap-2 truncate">
          <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-emerald-500" role="img" aria-label={status} />
          {demo.title}
        </span>
        <ArrowUpRight
          className="h-5 w-5 shrink-0 transition-transform duration-500 group-hover:-translate-y-1 group-hover:translate-x-1"
          aria-hidden="true"
        />
      </span>
      {/* Une seule ligne utile pour un client : à quoi ça sert, pas comment c'est fait */}
      <span className="mt-3 text-sm leading-relaxed text-ink/75 sm:text-[15px]">{pitch}</span>
      {/* Stack puis lien, chacun sur sa ligne : les trois cartes restent alignées quelle que soit la longueur de la stack */}
      <span className="mt-auto flex flex-col gap-2 pt-4 font-mono text-[9px] uppercase tracking-[0.2em] text-ink/50 sm:text-[10px]">
        <span>{demo.stack.join(' · ')}</span>
        <span className="text-ink underline decoration-1 underline-offset-4">{cta} ↗</span>
      </span>
    </Link>
  </motion.li>
);

type Card = { href: string; title: string; image: string; meta: readonly string[]; live?: boolean };

// Carte d'expérimentation : même style que les cartes de la sélection de travaux
// (image 16/10 à angles droits, ligne d'infos, titre gras, flèche au survol).
const LabCard: React.FC<{ card: Card; index: number; status: string }> = ({ card, index, status }) => (
  <motion.li
    initial={{ opacity: 0, y: 24 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, amount: 0.15 }}
    transition={{ duration: 0.65, delay: (index % 3) * 0.08, ease: DA_EASE }}
    className={CAROUSEL_ITEM}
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
      </span>
      <span className="mt-4 flex items-center gap-2 truncate font-mono text-[9px] uppercase leading-relaxed tracking-[0.2em] text-ink/50 sm:text-[10px]">
        {/* Expérience en cours : le point vert du logo, sans pastille */}
        {card.live && (
          <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-emerald-500" role="img" aria-label={status} />
        )}
        {String(index + 1).padStart(2, '0')} · {card.meta.slice(0, 2).join(' · ')}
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

export const LabSection: React.FC<{ lang: Language; num: string }> = ({ lang, num }) => {
  const carousel = useCarousel();
  const t = TEXT[lang === 'fr' ? 'fr' : 'en'];

  // Les démos interactives (grille, vidéo en boucle) puis les films (carrousel, une carte par film : /lab/:id)
  const cards: Card[] = [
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
        <PageIntro
          num={num}
          label={t.label}
          aside={`${DEMOS.length + cards.length} ${lang === 'fr' ? 'expériences' : 'experiments'}`}
          title={<InteractiveTitle text={t.title} />}
          lead={t.lead}
        />

        <div className="mt-2">
          <SubHead index="01" label={t.demos} aside={DEMOS.length} />
          <ul className="mt-6 grid grid-cols-1 gap-x-6 gap-y-12 md:grid-cols-3">
            {DEMOS.map((demo, i) => (
              <DemoCard key={demo.id} demo={demo} pitch={t.pitch[demo.id]} cta={t.demo} status={t.status} index={i} />
            ))}
          </ul>
        </div>

        <div className="mb-6 mt-16 sm:mt-20">
          <SubHead index="02" label={t.films} aside={cards.length} />
        </div>
        <ul
          ref={carousel.track}
          onScroll={carousel.update}
          className={CAROUSEL_TRACK}
        >
          {cards.map((card, i) => (
            <LabCard key={card.href} card={card} index={i} status={t.status} />
          ))}
        </ul>

        <CarouselControls carousel={carousel} prevLabel={t.prev} nextLabel={t.next} />
      </div>
    </section>
  );
};
