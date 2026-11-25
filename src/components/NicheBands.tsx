import React, { useState } from 'react';
import { Link } from 'react-router';
import { motion } from 'framer-motion';
import { OFFRES } from '../content/offres';
import { ParticleText } from './ParticleText';

const EASE = [0.16, 1, 0.3, 1] as const;

// Same staggered full-width bands as the former Compétences section, one per offer.
const CASCADE = [
  { ml: '0%', w: '74%', titleFirst: true },
  { ml: '8%', w: '92%', titleFirst: false },
  { ml: '0%', w: '84%', titleFirst: true },
];

export const NicheBands: React.FC<{ num: string }> = ({ num }) => {
  const [active, setActive] = useState<string | null>(null);

  return (
    <section id="modes" className="relative z-10 mx-auto max-w-7xl px-4 pt-12 scroll-mt-24 sm:px-8 lg:px-12" aria-labelledby="offres-titre">
      <h2 id="offres-titre" className="mb-6 flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider">
        <span className="text-zinc-600 dark:text-zinc-400">{num} //</span>
        <span className="text-zinc-500 dark:text-zinc-400">Mes offres</span>
      </h2>

      <ul className="relative left-1/2 flex w-screen -translate-x-1/2 flex-col gap-0.5 bg-white dark:bg-zinc-950">
        {OFFRES.map((o, index) => {
          const [audience, promise] = o.carte.split(' : ');
          const cascade = CASCADE[index % CASCADE.length];
          const isActive = active === o.slug;

          return (
            <motion.li
              key={o.slug}
              initial={{ opacity: 0, y: 32 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.55, delay: index * 0.09, ease: EASE }}
              style={{ ['--ml' as string]: cascade.ml, ['--w' as string]: cascade.w } as React.CSSProperties}
              className="relative w-full sm:ml-[var(--ml)] sm:w-[var(--w)]"
            >
              <Link
                to={`/${o.slug}`}
                onMouseEnter={() => setActive(o.slug)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(o.slug)}
                onBlur={() => setActive(null)}
                className={`relative flex flex-col gap-2 overflow-hidden rounded-md px-5 py-6 transition-colors duration-300 ease-out sm:flex-row sm:items-center sm:gap-8 sm:px-10 sm:py-9 lg:py-10 ${
                  cascade.titleFirst ? '' : 'sm:flex-row-reverse sm:justify-start'
                } ${isActive ? 'bg-black text-white' : 'bg-[#f4f4f4] text-black dark:bg-zinc-900 dark:text-white'}`}
              >
                <span
                  className="min-w-0 text-[30px] uppercase sm:text-[44px] lg:text-[64px]"
                  style={{ fontFamily: "'Martian Mono', monospace", fontVariationSettings: "'wdth' 75", fontWeight: 600, lineHeight: 1, letterSpacing: '-0.03em' }}
                >
                  <ParticleText text={promise} active={isActive} mode="cursor" density={2} />
                </span>
                <span
                  className={`font-space-mono shrink-0 text-[10px] uppercase sm:max-w-[16rem] sm:text-[11px] ${
                    isActive ? 'text-white/70' : 'text-zinc-950 dark:text-zinc-400'
                  } ${cascade.titleFirst ? '' : 'sm:ml-auto'}`}
                >
                  {audience}
                </span>
              </Link>
            </motion.li>
          );
        })}
      </ul>
    </section>
  );
};
