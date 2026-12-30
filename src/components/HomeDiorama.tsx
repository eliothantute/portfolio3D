import React, { useEffect, useRef } from 'react';
import { useInView, useReducedMotion } from 'framer-motion';
import { Language } from '../types';
import { DA_CONTAINER } from './da';
import { replayIntro } from '../diorama/intro';

const REPO = 'https://github.com/eliothantute/portfolio3D#readme';
const TECH = ['React Three Fiber', 'GLSL', 'Post-traitement', 'Web Audio'];

/**
 * Le diorama mis en avant : l'entrée du site est elle-même un projet. Une démo de 20 s (lecture seulement à l'écran),
 * ce qui est fait en R3F / shaders / post-traitement, le lien pour le revoir et celui du code. Uniquement des faits
 * vérifiables dans le dépôt (voir README.md).
 */
export const HomeDiorama: React.FC<{ lang: Language }> = ({ lang }) => {
  const fr = lang === 'fr';
  const reduced = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const inView = useInView(box, { amount: 0.4 });

  // la vidéo ne joue que lorsqu'elle est à l'écran (batterie, bande passante) ; avec « réduire les animations », contrôles manuels
  useEffect(() => {
    const v = video.current;
    if (!v || reduced) return;
    if (inView) v.play().catch(() => {});
    else v.pause();
  }, [inView, reduced]);

  return (
    <section aria-labelledby="home-diorama-title" className="relative z-10 bg-paper pb-section pt-section text-ink">
      <div className={DA_CONTAINER}>
        <h2 id="home-diorama-title" className="mb-8 flex items-center gap-2.5 font-ui text-label font-normal uppercase tracking-label text-ink/80">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-accent" />
          {fr ? 'Le diorama' : 'The diorama'}
        </h2>
        <div className="grid items-center gap-10 md:grid-cols-[1fr_1.15fr] md:gap-14">
          <div className="flex max-w-[52ch] flex-col gap-5">
            <p className="font-title text-[clamp(2.25rem,7vw,4.5rem)] font-bold uppercase leading-[0.95] tracking-title">
              {fr ? 'Diorama R3F' : 'R3F diorama'}
            </p>
            <p className="font-accent text-xl font-light italic leading-snug sm:text-2xl">
              {fr ? 'Avec shaders et post-traitement.' : 'With shaders and post-processing.'}
            </p>
            <p className="font-ui text-[15px] leading-relaxed text-ink/85 sm:text-base">
              {fr
                ? 'L’entrée du site : un bureau en 3D où chaque objet réagit. Construit avec React Three Fiber, des shaders GLSL écrits à la main (ciel de la fenêtre, étoiles, bouillon du ramen) et une chaîne de post-traitement (occlusion ambiante, bloom, tone mapping ACES, vignette).'
                : 'The site’s entrance: a 3D desk where every object reacts. Built with React Three Fiber, hand-written GLSL shaders (window sky, stars, ramen broth) and a post-processing chain (ambient occlusion, bloom, ACES tone mapping, vignette).'}
            </p>
            <ul className="flex flex-wrap gap-x-5 gap-y-1 font-ui text-label uppercase tracking-label text-ink/60">
              {TECH.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
            <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-2">
              <button
                type="button"
                onClick={replayIntro}
                className="min-h-11 bg-ink px-6 font-ui text-label uppercase tracking-label text-paper transition-opacity hover:opacity-80"
              >
                {fr ? '↺ Revoir le bureau en 3D' : '↺ Back to the 3D desk'}
              </button>
              <a
                href={REPO}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center font-ui text-label uppercase tracking-label text-ink underline-offset-[6px] hover:underline"
              >
                {fr ? 'Code et détails ↗' : 'Code and details ↗'}
              </a>
            </div>
          </div>
          <div ref={box} className="border border-ink">
            <video
              ref={video}
              src="/video/diorama-20s.mp4"
              aria-label={fr ? 'Démo de 20 secondes du diorama 3D : l’écran d’accueil, le bureau, le passage en nuit' : '20-second demo of the 3D diorama: the home screen, the desk, the switch to night'}
              className="block aspect-video w-full bg-ink/5"
              muted
              loop
              playsInline
              preload="none"
              controls={!!reduced}
            />
          </div>
        </div>
      </div>
    </section>
  );
};
