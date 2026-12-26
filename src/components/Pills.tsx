import React from 'react';

/**
 * Design system « pastilles » du site (pages de projets, et réutilisable ailleurs) :
 * - <Pill> : une étiquette courte (rôle, outil, discipline), en trois tons :
 *     outline = filet fin (rôles), solid = fond encre (outils), soft = aplat discret (disciplines, statut) ;
 * - <PillList> : une rangée de pastilles qui passe à la ligne ;
 * - <PillCard> : une pastille « carte » pour une phrase entière (choix techniques), avec un point d'accent.
 * Typo : toujours la police d'interface en petites capitales espacées, comme les filtres de la page Projets.
 */
export type PillTone = 'outline' | 'solid' | 'soft';

const TONES: Record<PillTone, string> = {
  outline: 'border border-ink/40 text-ink',
  solid: 'bg-ink text-paper',
  soft: 'bg-ink/[0.07] text-ink',
};

export const Pill: React.FC<{ tone?: PillTone; children: React.ReactNode; className?: string }> = ({ tone = 'outline', children, className = '' }) => (
  <span className={`inline-flex items-center rounded-full px-3.5 py-2 font-ui text-label uppercase leading-none tracking-label ${TONES[tone]} ${className}`}>
    {children}
  </span>
);

export const PillList: React.FC<{ items: string[]; tone?: PillTone; label?: string }> = ({ items, tone = 'outline', label }) => (
  <ul aria-label={label} className="flex flex-wrap gap-2">
    {items.map((t) => (
      <li key={t}>
        <Pill tone={tone}>{t}</Pill>
      </li>
    ))}
  </ul>
);

export const PillCards: React.FC<{ items: string[]; label?: string }> = ({ items, label }) => (
  <ul aria-label={label} className="flex flex-col gap-2">
    {items.map((t) => (
      <li key={t} className="flex gap-3 rounded-card bg-ink/[0.05] px-4 py-3.5 font-ui text-[13px] leading-[1.55] text-ink/85">
        <span aria-hidden="true" className="mt-[0.55em] h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
        <span>{t}</span>
      </li>
    ))}
  </ul>
);
