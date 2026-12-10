import React, { useRef } from 'react';
import { useScroll, useTransform } from 'framer-motion';
import { Language } from '../types';
import { DA_CONTAINER } from './da';
import { Reveal } from './ScrollReveal';
import { ContactForm } from './Contact';

/**
 * Pied de page de l'accueil, posé comme une carte (coins arrondis, ombre) : il monte par-dessus les projets,
 * restés collés en bas de l'écran (effet « pile de cartes », voir HomeSelectedWork).
 * Un grand titre dans la police du hero (Space Mono), qui s'écrit lettre par lettre
 * au défilement, puis le formulaire de contact, dont les champs apparaissent un par un.
 */
export const HomeContact: React.FC<{
  lang: Language;
  onHoverItem?: (text: string) => void;
  onLeaveItem?: () => void;
}> = ({ lang, onHoverItem, onLeaveItem }) => {
  const fr = lang === 'fr';
  const ref = useRef<HTMLElement>(null);
  // 0 quand le haut de la section entre en bas de l'écran, 1 quand il atteint le tiers haut
  const { scrollYProgress: raw } = useScroll({ target: ref, offset: ['start end', 'start 0.3'] });
  // Calcul fait par Framer Motion (pas délégué au navigateur, qui fausse les plages d'opacité)
  const progress = useTransform(raw, (v) => v);
  const lines = fr ? ['Un projet ?', 'Écrivons-nous.'] : ['A project?', 'Let’s talk.'];
  const total = lines.join('').length;

  return (
    <footer
      ref={ref}
      aria-label="Contact"
      className="relative z-10 rounded-t-[20px] bg-paper pb-24 pt-14 shadow-[0_-30px_60px_-20px_rgba(0,0,0,0.25)] sm:rounded-t-[28px] sm:pb-32 sm:pt-20"
    >
      <div className={DA_CONTAINER}>
        <h2
          style={{ containerType: 'inline-size' }}
          className="mb-12 font-space-mono font-bold uppercase leading-[0.95] tracking-[-0.03em] text-ink sm:mb-16"
        >
          {lines.map((line, i) => {
            const before = lines.slice(0, i).join('').length;
            return (
              <Reveal
                key={line}
                text={line}
                progress={progress}
                range={[0.1 + (0.85 * before) / total, 0.1 + (0.85 * (before + line.length)) / total]}
                className="block text-[11.5cqw]"
              />
            );
          })}
        </h2>
        <ContactForm lang={lang} onHoverItem={onHoverItem} onLeaveItem={onLeaveItem} heroType reveal colorHover heading={false} />
      </div>
    </footer>
  );
};
