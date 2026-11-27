import React from 'react';
import { Link } from 'react-router';
import { motion } from 'framer-motion';
import { OFFRES } from '../content/offres';
import { RollText } from './RollText';

const EASE = [0.16, 1, 0.3, 1] as const;

// Full-width gray bands, one per offer; the title switches sides from one band to the next.

export const NicheBands: React.FC<{ num: string }> = ({ num }) => {
  return (
    <section id="modes" className="relative z-10 mx-auto max-w-7xl px-4 pt-12 scroll-mt-24 sm:px-8 lg:px-12" aria-labelledby="offres-titre">
      <h2 id="offres-titre" className="mb-6 flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider">
        <span className="text-zinc-600 dark:text-zinc-400">{num} //</span>
        <span className="text-zinc-500 dark:text-zinc-400">Mes offres</span>
      </h2>

      <ul className="relative left-1/2 flex w-screen -translate-x-1/2 flex-col gap-0.5">
        {OFFRES.map((o, index) => {
          const [audience, promise] = o.carte.split(' : ');
          const titleFirst = index % 2 === 0;

          return (
            <motion.li
              key={o.slug}
              initial={{ opacity: 0, y: 32 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.55, delay: index * 0.09, ease: EASE }}
              className="w-full"
            >
              <Link
                to={`/${o.slug}`}
                className={`group flex flex-col gap-2 bg-[#f4f4f4] px-5 py-6 text-black dark:bg-zinc-900 dark:text-white sm:items-center sm:justify-between sm:gap-8 sm:px-10 sm:py-9 lg:px-12 lg:py-10 ${
                  titleFirst ? 'sm:flex-row' : 'sm:flex-row-reverse sm:text-right'
                }`}
              >
                <span
                  className={`min-w-0 text-[30px] uppercase sm:text-[44px] lg:text-[64px] ${titleFirst ? '' : 'sm:mr-[12%] lg:mr-[22%]'}`}
                  style={{ fontFamily: "'Martian Mono', monospace", fontVariationSettings: "'wdth' 75", fontWeight: 600, lineHeight: 1, letterSpacing: '-0.03em' }}
                >
                  <RollText text={audience} />
                </span>
                <span
                  className="font-space-mono shrink-0 text-left text-[10px] uppercase text-zinc-950 dark:text-zinc-400 sm:max-w-[16rem] sm:text-[11px]"
                >
                  {promise}
                </span>
              </Link>
            </motion.li>
          );
        })}
      </ul>
    </section>
  );
};
