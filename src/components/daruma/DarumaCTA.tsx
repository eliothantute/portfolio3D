import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Language } from '../../types';
import { ErrorBoundary } from '../ErrorBoundary';
import { ClientOnly } from '../ClientOnly';
import { DA_CONTAINER, DA_EASE, DA_LABEL } from '../da';

// La scène 3D est un chunk à part, chargé seulement quand la bande approche de l'écran
const DarumaScene = lazy(() => import('./DarumaScene'));

type Action = 'projects' | 'lab' | 'contact';

const ITEMS: { kanji: string; action: Action; fr: [string, string]; en: [string, string] }[] = [
  { kanji: '作', action: 'projects', fr: ['Projets', 'Créer'], en: ['Projects', 'Create'] },
  { kanji: '研', action: 'lab', fr: ['Labo', 'Rechercher'], en: ['Lab', 'Research'] },
  { kanji: '話', action: 'contact', fr: ['Contact', 'Parler'], en: ['Contact', 'Talk'] },
];

/** Vrai tant que l'élément est à moins de `margin` de l'écran (pour charger puis mettre en pause la 3D). */
const useInViewport = (ref: React.RefObject<HTMLElement | null>, margin = '200px 0px') => {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { rootMargin: margin });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, margin]);
  return inView;
};

/**
 * Grand kanji au pinceau, sous la poupée.
 * Au repos : encre légère. Au survol (ou focus clavier) : encre pleine, il monte un peu, et un ensō
 * (le cercle zen tracé d'un seul geste de pinceau) se dessine autour de lui.
 * L'ensō est un cercle SVG : `pathLength=100` permet de régler le tracé en pourcentage avec
 * stroke-dashoffset (100 = rien de tracé, 8 = cercle presque fermé, comme un vrai ensō).
 */
const BrushKanji: React.FC<{ kanji: string }> = ({ kanji }) => (
  <span className="mt-3 flex w-full justify-center text-[clamp(36px,6vw,88px)] sm:mt-4" aria-hidden="true">
    <span className="relative inline-flex h-[1.45em] w-[1.45em] items-center justify-center">
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full -rotate-[100deg] overflow-visible text-ink">
        <circle
          cx="50"
          cy="50"
          r="46"
          pathLength={100}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeDasharray="100"
          className="[stroke-dashoffset:100] transition-[stroke-dashoffset] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:[stroke-dashoffset:8] group-focus-visible:[stroke-dashoffset:8]"
        />
      </svg>
      <span className="relative font-['Yuji_Boku','Hiragino_Mincho_ProN','Yu_Mincho',serif] leading-none text-ink/30 transition-[color,transform] duration-500 ease-out group-hover:-translate-y-[0.06em] group-hover:scale-110 group-hover:text-ink group-focus-visible:-translate-y-[0.06em] group-focus-visible:scale-110 group-focus-visible:text-ink [@media(hover:none)]:text-ink">
        {kanji}
      </span>
    </span>
  </span>
);

/**
 * Trois darumas sous le hero, un par destination : 作 Projets, 研 Labo, 話 Contact.
 * Les boutons sont de vrais éléments HTML posés sur la scène 3D : cliquables, utilisables au clavier
 * et lisibles par les lecteurs d'écran. La 3D (derrière) ne fait que suivre le survol.
 */
export const DarumaCTA: React.FC<{ lang: Language; onOpenContact: () => void }> = ({ lang, onOpenContact }) => {
  const fr = lang === 'fr';
  const ref = useRef<HTMLElement>(null);
  const inView = useInViewport(ref);
  const [loaded, setLoaded] = useState(false);
  const [active, setActive] = useState<number | null>(null);
  const [pulses, setPulses] = useState([0, 0, 0]);

  useEffect(() => {
    if (inView) setLoaded(true); // une fois chargée, la scène reste montée (et se met en pause hors écran)
  }, [inView]);

  const nudge = (i: number) => setPulses((p) => p.map((v, j) => (j === i ? v + 1 : v)));

  const go = (action: Action, i: number) => {
    nudge(i);
    if (action === 'contact') return onOpenContact();
    const id = action === 'projects' ? 'projects' : 'experimentation';
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <section ref={ref} aria-label={fr ? 'Accès rapides' : 'Quick links'} className="relative pt-12 sm:pt-16">
      <div className={`${DA_CONTAINER} relative`}>
        {/* Scène 3D derrière les trois colonnes */}
        <div className="pointer-events-none absolute inset-x-4 top-0 h-[clamp(140px,26vw,380px)] sm:inset-x-6 lg:inset-x-10">
          {loaded && (
            <ClientOnly>
              <ErrorBoundary fallback={null}>
                <Suspense fallback={null}>
                  <DarumaScene active={active} pulses={pulses} visible={inView} />
                </Suspense>
              </ErrorBoundary>
            </ClientOnly>
          )}
        </div>

        <ul className="relative grid grid-cols-3">
          {ITEMS.map((item, i) => {
            const [label, meaning] = item[fr ? 'fr' : 'en'];
            return (
              <motion.li
                key={item.action}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.8, delay: i * 0.1, ease: DA_EASE }}
              >
                <button
                  type="button"
                  onClick={() => go(item.action, i)}
                  onMouseEnter={() => {
                    setActive(i);
                    nudge(i);
                  }}
                  onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  className="group flex w-full flex-col items-center text-ink outline-none"
                  aria-label={`${label} — ${item.kanji}`}
                >
                  {/* Zone transparente au-dessus du daruma : toute la poupée est cliquable */}
                  <span className="block h-[clamp(140px,26vw,380px)] w-full" aria-hidden="true" />
                  {/* Le kanji, sous la poupée */}
                  <BrushKanji kanji={item.kanji} />
                  <span
                    className={`mt-4 flex w-full flex-col items-center gap-1 border-t border-ink/15 pt-3 transition-colors group-hover:border-ink group-focus-visible:border-ink ${DA_LABEL}`}
                  >
                    <span className="text-ink">{label}</span>
                    <span className="text-ink/40">{meaning}</span>
                  </span>
                </button>
              </motion.li>
            );
          })}
        </ul>

        {/* Crédit obligatoire de la licence CC BY 4.0 du modèle 3D */}
        <p className="mt-6 text-center font-mono text-[9px] uppercase tracking-[0.2em] text-ink/30">
          {fr ? 'Modèle 3D « Daruma » par patrakeevasveta — CC BY 4.0' : '3D model “Daruma” by patrakeevasveta — CC BY 4.0'}
        </p>
      </div>
    </section>
  );
};
