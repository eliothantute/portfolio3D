import React from 'react';
import { Link } from 'react-router';
import { motion } from 'framer-motion';
import { OFFRES } from '../content/offres';
import { RollText } from './RollText';
import { Language } from '../types';

const EASE = [0.16, 1, 0.3, 1] as const;

// Staggered gray bands: each one starts and ends at a different point of the screen width.
const CASCADE = [
  { ml: '0%', w: '84%' },
  { ml: '8%', w: '92%' },
  { ml: '0%', w: '84%' },
];

// One gray band per offer: small caption on the left, large Space Mono title on the right.
export const NicheBands: React.FC<{ num: string; lang: Language }> = ({ num, lang }) => {
  return (
    <section id="modes" className="relative z-10 mx-auto max-w-7xl px-4 pt-12 scroll-mt-24 sm:px-8 lg:px-12" aria-labelledby="offres-titre">
      <h2 id="offres-titre" className="mb-6 flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider">
        <span className="text-zinc-600 dark:text-zinc-400">{num} //</span>
        <span className="text-zinc-500 dark:text-zinc-400">{lang === 'fr' ? 'Mes offres' : 'My offers'}</span>
      </h2>

      <ul className="relative left-1/2 flex w-screen -translate-x-1/2 flex-col gap-1">
        {OFFRES.map((o, index) => {
          const [audience, promise] = o.carte.split(' : ');
          const cascade = CASCADE[index % CASCADE.length];

          return (
            <motion.li
              key={o.slug}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.5, delay: index * 0.08, ease: EASE }}
              style={{ ['--ml' as string]: cascade.ml, ['--w' as string]: cascade.w } as React.CSSProperties}
              className="w-full sm:ml-[var(--ml)] sm:w-[var(--w)]"
            >
              <Link
                to={`/${o.slug}`}
                className="group flex flex-col gap-3 rounded-md bg-[#f4f4f4] px-5 py-8 text-black dark:bg-zinc-900 dark:text-white sm:flex-row sm:items-center sm:justify-between sm:gap-10 sm:px-10 sm:py-12 lg:px-14 lg:py-16"
              >
                <span className="font-space-mono shrink-0 text-[11px] uppercase tracking-[0.04em] text-zinc-800 dark:text-zinc-400 sm:max-w-[15rem] sm:text-xs lg:text-sm">
                  {promise}.
                </span>

                <span
                  className="min-w-0 text-[34px] uppercase sm:text-[48px] lg:text-[60px] xl:text-[76px] 2xl:text-[84px]"
                  style={{ fontFamily: "'Space Mono', 'Space Mono Fallback', monospace", fontWeight: 400, lineHeight: 1.01, letterSpacing: '-0.06em' }}
                >
                  <RollText text={audience} />
                </span>
              </Link>
            </motion.li>
          );
        })}
      </ul>
    </section>
  );
};
