import React, { useEffect, useRef, useState } from 'react';
import { KIND_LABELS, contentFor } from '../content/projets';
import { motion, useInView, useReducedMotion } from 'framer-motion';
import { Link } from 'react-router';
import { ArrowUpRight } from 'lucide-react';
import { Project } from '../types';
import { prefetchPath } from '../routes/pageLoaders';
import ProjectArtwork from './ProjectArtwork';
import { DA_EASE } from './da';
import { useHoverTextColor } from './ColorRow';
import { sfx } from './sfx';
import { LITE } from '../diorama/lib/device';
import { CHOUQUETTE_IMAGES } from '../content/chouquetteImages';
import confituresImg from '../assets/chouquette/confitures.webp';
import epicerie1Img from '../assets/chouquette/epicerie-1.webp';
import epicerie2Img from '../assets/chouquette/epicerie-2.webp';
import disfocusLive1 from '../assets/images/disfocus/disfocus-live-1.webp';
import disfocusLive2 from '../assets/images/disfocus/disfocus-live-2.webp';
import disfocusMockup from '../assets/images/disfocus/disfocus-mockup.webp';

interface ProjectCardGridProps {
  projects: Project[];
  /** Colonnes sur grand écran : 3 par défaut, 2 pour des cartes plus grandes (accueil). */
  columns?: 2 | 3 | 'sidebar';
  onHoverItem?: (text: string) => void;
  onLeaveItem?: () => void;
}

/**
 * Mouvement de chaque miniature (classes définies dans index.css, section « Miniatures de la page Projets ») :
 * - `wrap` : animation du cadre qui contient l'image (déplacement, zoom, rotation…) ;
 * - `img` : classes ajoutées à l'image elle-même (recadrage, ou animation de recadrage) ;
 * - `origin` : point vers lequel on zoome (en % de la carte) ;
 * - `slides` : à la place de l'image, une boucle de photos en fondu (voir ThumbSlideshow) ;
 * - `videos` : à la place de l'image, des vidéos enchaînées l'une après l'autre (voir ThumbVideos).
 * Les mouvements sont des animations CSS, sans JavaScript : le navigateur les calcule sur la carte graphique.
 */
type ThumbMotion = { wrap: string; img?: string; origin?: string; slides?: string[]; videos?: { src: string; poster: string; sd?: string }[] };

// Photos de la mosaïque de l'offre Food & Hôtellerie, en commençant par la 2e (le pain).
// Retirées du carrousel : les pots de confiture et les deux photos d'épicerie (boîtes de conserve).
// Disfocus : deux photos de concert (logo de la salle retiré au recadrage), puis la carte de visite
// (le portrait rose a été retiré du carrousel ; il reste l'image principale du projet).
const DISFOCUS_SLIDES = [disfocusLive1, disfocusLive2, disfocusMockup];
const CHOUQUETTE_HIDDEN = new Set([confituresImg, epicerie1Img, epicerie2Img]);
const CHOUQUETTE_SLIDES = [...CHOUQUETTE_IMAGES.slice(1), CHOUQUETTE_IMAGES[0]]
  .map((img) => img.src)
  .filter((src) => !CHOUQUETTE_HIDDEN.has(src));

const FRAME = 'absolute inset-0 block';
const MOTIONS: Record<string, ThumbMotion> = {
  // Spirit of Siam : le montage rendu sous Blender (gros plans matière, dos « 8 Weapons », veste entre les barres de lumière) ; version légère sur téléphone
  'spirit-of-siam': {
    wrap: FRAME,
    videos: [{ src: '/video/siam-ad.mp4', sd: '/video/siam-ad-sd.mp4', poster: '/video/siam-ad-poster.jpg' }],
  },
  'atelier-berger': { wrap: `${FRAME} thumb-travel` },
  // Carré plus grand que la carte (124 % = couvre rotation + pulsation sans jamais montrer les coins)
  // Le Sept Cinq : enregistrement du site sur iPhone (rogné sur le titre et le bouton, sans barre d'état)
  'le-7-5-club': {
    wrap: FRAME,
    videos: [{ src: '/video/sept-cinq-mobile.mp4', sd: '/video/sept-cinq-mobile-sd.mp4', poster: '/video/sept-cinq-mobile-poster.jpg' }],
  },
  // Cadré tout en haut de la photo (la tête entière tient dans la carte), puis travelling dynamique
  // Cadré en haut de la photo (la tête entière tient dans la carte), simple respiration lente
  // Elora : la publicité sur le mur d'écrans (vidéo)
  elora: {
    wrap: FRAME,
    videos: [{ src: '/video/elora-ad.mp4', sd: '/video/elora-ad-sd.mp4', poster: '/video/elora-ad-poster.jpg' }],
  },
  'ping-paris': { wrap: `${FRAME} thumb-float` },
  mindheart: { wrap: `${FRAME} thumb-breathe`, img: 'thumb-tilt' },
  'qwerty-studio': { wrap: `${FRAME} thumb-breathe` },
  'aum-paris': { wrap: `${FRAME} thumb-reveal`, img: 'object-[50%_35%]', origin: '50% 45%' },
  disfocus: { wrap: FRAME, slides: DISFOCUS_SLIDES },
  chouquette: { wrap: FRAME, slides: CHOUQUETTE_SLIDES },
  'nari-os': { wrap: `${FRAME} thumb-breathe` }, // GIF animé + respiration douce
  roadmap: { wrap: `${FRAME} thumb-levitate` },
};
// Projets ajoutés plus tard : un mouvement choisi selon leur position
const FALLBACK = ['thumb-travel', 'thumb-float', 'thumb-breathe', 'thumb-dolly'];
const motionFor = (id: string, index: number): ThumbMotion =>
  MOTIONS[id] ?? { wrap: `${FRAME} ${FALLBACK[index % FALLBACK.length]}` };

const SLIDE_EVERY = 2100; // ms entre deux photos

/**
 * Boucle de photos : toutes les ~3 s, la photo suivante apparaît en fondu par-dessus la précédente,
 * pendant que chaque photo avance doucement (même dérive que la mosaïque Food & Hôtellerie).
 * La boucle ne tourne que si la carte est à l'écran ; image fixe si l'utilisateur réduit les animations.
 */
const ThumbSlideshow: React.FC<{ slides: string[]; className?: string }> = ({ slides, className = '' }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { amount: 0.2 });
  const reduced = useReducedMotion();
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    if (!inView || reduced) return;
    const timer = window.setInterval(() => setCurrent((c) => (c + 1) % slides.length), SLIDE_EVERY);
    return () => window.clearInterval(timer);
  }, [inView, reduced, slides.length]);

  return (
    <span ref={ref} className="absolute inset-0 block">
      {slides.map((src, i) => {
        // On ne charge que la photo affichée et la suivante (les autres arrivent au fil de la boucle)
        const near = i === current || i === (current + 1) % slides.length || i === (current - 1 + slides.length) % slides.length;
        if (!near) return null;
        return (
          <img
            key={src}
            src={src}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
            className={`thumb-slide-drift absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ease-out ${
              i === current ? 'opacity-100' : 'opacity-0'
            } ${className}`}
          />
        );
      })}
    </span>
  );
};

/**
 * Vidéos enchaînées : chacune joue en entier puis laisse place à la suivante, en boucle.
 * Elles ne tournent que si la carte est à l'écran ; image fixe (affiche) si l'utilisateur réduit les animations.
 */
const ThumbVideos: React.FC<{ videos: { src: string; poster: string; sd?: string }[] }> = ({ videos }) => {
  const ref = useRef<HTMLVideoElement>(null);
  const inView = useInView(ref, { amount: 0.2 });
  const reduced = useReducedMotion();
  const [current, setCurrent] = useState(0);
  const { poster } = videos[current];
  const src = LITE && videos[current].sd ? videos[current].sd : videos[current].src;

  useEffect(() => {
    const video = ref.current;
    if (!video || reduced) return;
    if (inView) video.play().catch(() => undefined);
    else video.pause();
  }, [inView, reduced, current]);

  if (reduced) {
    return <img src={videos[0].poster} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />;
  }
  return (
    <video
      ref={ref}
      key={src}
      src={src}
      poster={poster}
      muted
      playsInline
      preload="none"
      loop={videos.length === 1}
      onEnded={() => setCurrent((c) => (c + 1) % videos.length)}
      className="absolute inset-0 h-full w-full object-cover"
    />
  );
};

/**
 * Carte projet : même style que les cartes du Labo (image 16/10, ligne d'infos, titre gras, flèche au survol).
 * Au survol, l'image alternative du projet (`hoverImage`) apparaît en fondu.
 */
const ProjectCard: React.FC<{
  project: Project;
  index: number;
  onHoverItem?: (text: string) => void;
  onLeaveItem?: () => void;
}> = ({ project, index, onHoverItem, onLeaveItem }) => {
  const [active, setActive] = useState(false);
  const frameRef = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  const titleColor = useHoverTextColor(); // nom du projet aux couleurs de l'arbre au survol
  // Type de projet en premier (client, proposition, concept, personnel) : on sait tout de suite ce qu'on regarde
  const kind = contentFor(project.id)?.kind;
  const roles = project.role.filter(Boolean).slice(0, kind ? 1 : 2);
  const kindLabel = kind && KIND_LABELS[kind];
  const metadata = [kindLabel, ...roles].filter(Boolean).join(' · ') || project.category;
  const motionStyle = motionFor(project.id, index);
  // Une carte en boucle de photos n'a pas besoin d'image de survol
  const swap = active && Boolean(project.hoverImage) && !motionStyle.slides && !motionStyle.videos;

  const handleCardPointerMove = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (reduced || !frameRef.current) return;
    const rect = frameRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    frameRef.current.style.setProperty('--rx', `${((0.5 - ny) * 9).toFixed(2)}deg`);
    frameRef.current.style.setProperty('--ry', `${((nx - 0.5) * 11).toFixed(2)}deg`);
    frameRef.current.style.setProperty('--mx', `${(nx * 100).toFixed(1)}%`);
    frameRef.current.style.setProperty('--my', `${(ny * 100).toFixed(1)}%`);
  };

  const resetCardTilt = () => {
    if (!frameRef.current) return;
    frameRef.current.style.setProperty('--rx', '0deg');
    frameRef.current.style.setProperty('--ry', '0deg');
  };

  return (
    <motion.li
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.65, delay: (index % 3) * 0.08, ease: DA_EASE }}
      className="min-w-0"
    >
      <Link
        to={`/projets/${project.id}`}
        onPointerEnter={() => prefetchPath(`/projets/${project.id}`)}
        onMouseMove={handleCardPointerMove}
        onMouseEnter={() => {
          setActive(true);
          sfx.blip();
          titleColor.start();
          onHoverItem?.(project.title.toUpperCase());
        }}
        onMouseLeave={() => {
          setActive(false);
          resetCardTilt();
          titleColor.stop();
          onLeaveItem?.();
        }}
        onFocus={() => {
          setActive(true);
          titleColor.start();
        }}
        onBlur={() => {
          setActive(false);
          resetCardTilt();
          titleColor.stop();
        }}
        className="group flex min-w-0 flex-col outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-4 focus-visible:ring-offset-paper"
      >
        <span
          ref={frameRef}
          style={{
            transform: active && !reduced
              ? 'perspective(900px) rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg)) scale(1.015)'
              : 'perspective(900px) rotateX(0deg) rotateY(0deg) scale(1)',
          }}
          className="relative block aspect-[16/10] w-full overflow-hidden rounded-card bg-line transition-transform duration-300 ease-out will-change-transform"
        >
          <motion.span
            aria-hidden="true"
            animate={{ opacity: swap ? 0 : 1 }}
            transition={{ duration: 0.45, ease: DA_EASE }}
            className="absolute inset-0 block"
          >
            <span
              className={`thumb-motion ${motionStyle.wrap}`}
              style={motionStyle.origin ? { transformOrigin: motionStyle.origin } : undefined}
            >
              {motionStyle.videos ? (
                <ThumbVideos videos={motionStyle.videos} />
              ) : motionStyle.slides ? (
                <ThumbSlideshow slides={motionStyle.slides} />
              ) : (
                <ProjectArtwork
                  project={project}
                  mode="card"
                  className={`transition-transform duration-700 ease-out group-hover:scale-[1.06] ${motionStyle.img ?? ''}`}
                />
              )}
            </span>
          </motion.span>
          {project.hoverImage && (
            <motion.span
              aria-hidden="true"
              animate={{ opacity: swap ? 1 : 0 }}
              transition={{ duration: 0.55, ease: DA_EASE }}
              className="absolute inset-0 block"
            >
              <ProjectArtwork
                project={project}
                mode="card"
                isAlternate
                className="transition-transform duration-700 ease-out group-hover:scale-[1.06]"
              />
            </motion.span>
          )}
          {/* Reflet speculaire qui suit le curseur au survol */}
          <span
            aria-hidden="true"
            style={{
              background:
                'radial-gradient(circle 220px at var(--mx, 50%) var(--my, 50%), rgba(255,255,255,0.22), transparent 68%)',
            }}
            className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          />
        </span>
        <span className="mt-4 font-ui text-label uppercase leading-relaxed tracking-label text-ink-muted sm:truncate sm:text-label">
          {/* mobile : seulement le type, en entier ; dès la tablette : type + rôle (tronqué si trop long) */}
          {kindLabel ? (
            <>
              <span className="sm:hidden">{kindLabel}</span>
              <span className="max-sm:hidden">{metadata}</span>
            </>
          ) : (
            metadata
          )}
        </span>
        <span
          style={titleColor.style}
          className="mt-2 flex items-center justify-between gap-3 font-title text-xl font-bold uppercase leading-none tracking-title text-ink transition-colors duration-500 ease-out sm:text-2xl"
        >
          <span className="min-w-0 truncate">{project.title}</span>
          <ArrowUpRight
            className="h-6 w-6 shrink-0 sm:h-5 sm:w-5 transition-transform duration-500 group-hover:-translate-y-1 group-hover:translate-x-1"
            aria-hidden="true"
          />
        </span>
      </Link>
    </motion.li>
  );
};

/**
 * Média animé d'un projet seul (vidéos enchaînées, diaporama ou image en mouvement), sans la carte autour :
 * réutilisé par l'index des projets de l'accueil (le grand « écran »).
 */
export const ProjectMedia: React.FC<{ project: Project; index: number }> = ({ project, index }) => {
  const motionStyle = motionFor(project.id, index);
  return (
    <span className={`thumb-motion ${motionStyle.wrap}`} style={motionStyle.origin ? { transformOrigin: motionStyle.origin } : undefined}>
      {motionStyle.videos ? (
        <ThumbVideos videos={motionStyle.videos} />
      ) : motionStyle.slides ? (
        <ThumbSlideshow slides={motionStyle.slides} />
      ) : (
        <ProjectArtwork project={project} mode="card" className={motionStyle.img ?? ''} />
      )}
    </span>
  );
};

/** Grille de projets : les cartes du Labo (même style), 1 colonne sur mobile, 2 sur tablette, 3 sur desktop. */
export const ProjectCardGrid: React.FC<ProjectCardGridProps> = ({ projects, columns = 3, onHoverItem, onLeaveItem }) => {
  if (projects.length === 0) return null;

  return (
    <ul className={`grid grid-cols-1 gap-x-5 gap-y-12 sm:gap-y-14 ${columns === 'sidebar' ? 'sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3' : `sm:grid-cols-2 ${columns === 3 ? 'lg:grid-cols-3' : 'lg:gap-x-8 lg:gap-y-20'}`}`}>
      {projects.map((project, i) => (
        <ProjectCard
          key={project.id}
          project={project}
          index={i}
          onHoverItem={onHoverItem}
          onLeaveItem={onLeaveItem}
        />
      ))}
    </ul>
  );
};
