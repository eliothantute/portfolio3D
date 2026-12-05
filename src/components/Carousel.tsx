import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * Carrousel natif, partagé par le Labo et les Projets : la rangée défile horizontalement (overflow-x)
 * et « s'aimante » sur chaque carte grâce au scroll-snap CSS. Aucune librairie : le doigt, le trackpad
 * et le clavier marchent d'office, les flèches font juste défiler la rangée d'une carte.
 */
export const useCarousel = () => {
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

export type CarouselState = ReturnType<typeof useCarousel>;

/** Rangée défilante (à poser sur le <ul>). */
export const CAROUSEL_TRACK =
  '-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-5 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:scroll-px-0 sm:px-0 [&::-webkit-scrollbar]:hidden';

/** Largeur d'une carte : 1 carte et un bout de la suivante sur mobile, 2 sur tablette, 3 sur desktop. */
export const CAROUSEL_ITEM = 'w-[82%] shrink-0 snap-start sm:w-[calc((100%-1.25rem)/2)] lg:w-[calc((100%-2.5rem)/3)]';

const ARROW =
  'flex h-11 w-11 items-center justify-center border border-ink/30 text-ink transition-colors hover:border-ink hover:bg-ink hover:text-paper disabled:pointer-events-none disabled:opacity-25';

/** Barre de progression + flèches, dans le style des filets du site. */
export const CarouselControls: React.FC<{ carousel: CarouselState; prevLabel: string; nextLabel: string }> = ({
  carousel,
  prevLabel,
  nextLabel,
}) =>
  // Rien à faire défiler (toutes les cartes tiennent à l'écran) : pas de barre ni de flèches
  carousel.atStart && carousel.atEnd ? null : (
  <div className="mt-8 flex items-center gap-6">
    <div className="relative h-px flex-1 bg-ink/15" aria-hidden="true">
      <span
        className="absolute inset-y-0 left-0 w-full origin-left bg-ink transition-transform duration-300 ease-out"
        style={{ transform: `scaleX(${Math.max(0.08, carousel.progress)})` }}
      />
    </div>
    <div className="flex gap-2">
      <button type="button" onClick={() => carousel.step(-1)} disabled={carousel.atStart} aria-label={prevLabel} className={ARROW}>
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
      </button>
      <button type="button" onClick={() => carousel.step(1)} disabled={carousel.atEnd} aria-label={nextLabel} className={ARROW}>
        <ChevronRight className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  </div>
);
