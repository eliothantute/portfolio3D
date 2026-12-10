import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router';
import { ArrowUpRight } from 'lucide-react';
import { DA_EASE } from './da';

/**
 * Les démos interactives du Labo : chacune a une courte vidéo en boucle (6 à 8 s, sans son),
 * enregistrée depuis la démo elle-même. La stack est volontairement courte : 3 technos maximum.
 */
export const DEMOS = [
  { id: 'aquarium', href: '/lab/aquarium', title: 'Aquarium', stack: ['GLSL', 'Simulation GPU', 'Caustiques'] },
  { id: 'whispers', href: '/lab/whispers', title: 'Whispers', stack: ['GLSL', 'InstancedMesh', 'Ombres PCSS'] },
  { id: 'karma', href: '/lab/karma', title: 'Karma', stack: ['GLSL', 'Supabase', 'Post-processing'] },
] as const;

/** À quoi sert chaque démo pour un client (une ligne), en français et en anglais. */
export const DEMO_PITCH = {
  fr: {
    aquarium: 'Une scène 3D qui réagit au toucher, pour donner vie à la page d’accueil d’une marque.',
    whispers: 'Un récit qui se dévoile quand on bouge la souris, pour une campagne ou un lancement.',
    karma: 'Un espace partagé où chaque visiteur laisse sa trace, pour un événement ou une communauté.',
  },
  en: {
    aquarium: 'A 3D scene that reacts to touch, to bring a brand’s home page to life.',
    whispers: 'A story that unfolds as you move the mouse, for a campaign or a launch.',
    karma: 'A shared space where every visitor leaves a trace, for an event or a community.',
  },
} as const;

/**
 * Vidéo en boucle, sobre en ressources :
 * - rien n'est téléchargé tant que la carte n'approche pas de l'écran (preload="none" + IntersectionObserver) ;
 * - elle se met en pause dès qu'elle sort de l'écran ;
 * - mouvement réduit ou mode « économie de données » : on garde l'image fixe (poster) ;
 * - `active={false}` : la vidéo reste en pause même à l'écran (scène masquée d'une séquence).
 */
export const LoopVideo: React.FC<{ src: string; poster: string; active?: boolean }> = ({ src, poster, active = true }) => {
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
        if (entry.isIntersecting && active) video.play().catch(() => setStill(true));
        else video.pause();
      },
      { rootMargin: '200px 0px', threshold: 0.01 }
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, [active]); // active : une vidéo cachée (scène inactive) reste en pause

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
export const DemoCard: React.FC<{
  demo: (typeof DEMOS)[number];
  pitch: string;
  cta: string;
  status: string;
  index: number;
  className?: string;
}> = ({ demo, pitch, cta, status, index, className = '' }) => (
  <motion.li
    initial={{ opacity: 0, y: 24 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, amount: 0.15 }}
    transition={{ duration: 0.65, delay: index * 0.08, ease: DA_EASE }}
    className={`min-w-0 ${className}`}
  >
    <Link
      to={demo.href}
      className="group flex h-full flex-col outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-4 focus-visible:ring-offset-paper"
    >
      <span className="relative block aspect-[16/10] w-full overflow-hidden rounded-[4px] bg-ink/10">
        <span className="block h-full w-full transition-transform duration-700 ease-out group-hover:scale-[1.035]">
          {/* Version légère (1280 px, ~1 Mo) : suffit pour une vignette ; la HD sert à la séquence plein écran de l'accueil */}
          <LoopVideo src={`/video/lab/${demo.id}-sm.mp4`} poster={`/video/lab/${demo.id}-sm-poster.jpg`} />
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
