import React, { useRef } from 'react';
import { useScroll, useTransform } from 'framer-motion';
import { Language } from '../types';
import { DA_CONTAINER } from './da';
import { Reveal } from './ScrollReveal';
import { ContactForm, EMAIL, GITHUB, LINKEDIN, PHONE, PHONE_TEL } from './Contact';
import { ColorPill, useHoverColor } from './ColorRow';
import { ContactCard } from './ContactCard';
import { replayIntro } from '../diorama/intro';

/**
 * Une coordonnée écrite en clair et cliquable (e-mail, téléphone, GitHub). Au survol, le bloc se remplit
 * d'une couleur de l'arbre avec le petit son « jeu vidéo » (même effet que le menu).
 */
const ContactLine: React.FC<{ label: string; value: string; href: string; external?: boolean }> = ({
  label,
  value,
  href,
  external,
}) => {
  const { handlers, textClass, layer } = useHoverColor();
  return (
    <a
      href={href}
      {...handlers}
      {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}
      className={`relative isolate flex flex-col gap-2 border-line px-1 py-6 outline-none transition-colors duration-300 sm:border-l sm:px-6 sm:odd:border-l-0 sm:odd:pl-1 lg:odd:border-l lg:odd:pl-6 lg:first:border-l-0 lg:first:pl-1 ${textClass}`}
    >
      {layer}
      <span className="font-title text-label uppercase tracking-label opacity-60 sm:text-xs">{label}</span>
      <span className="break-all font-title text-base font-bold tracking-title sm:text-lg lg:text-xl">{value}</span>
    </a>
  );
};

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
  /** `footer` : carte qui monte par-dessus les projets (accueil) ; `page` : bloc simple (page Contact). */
  variant?: 'footer' | 'page';
}> = ({ lang, onHoverItem, onLeaveItem, variant = 'footer' }) => {
  const fr = lang === 'fr';
  const ref = useRef<HTMLElement>(null);
  // 0 quand le haut de la section entre en bas de l'écran, 1 quand il atteint le milieu de l'écran (le pied de page est court : il ne monte jamais plus haut en bas de page)
  const { scrollYProgress: raw } = useScroll({ target: ref, offset: ['start end', 'start 0.55'] });
  // Calcul fait par Framer Motion (pas délégué au navigateur, qui fausse les plages d'opacité)
  const progress = useTransform(raw, (v) => v);
  const lines = fr ? ['Un projet ?', 'Écrivons-nous.'] : ['A project?', 'Let’s talk.'];
  const total = lines.join('').length;

  return (
    <footer
      ref={ref}
      aria-label="Contact"
      className={
        variant === 'footer'
          ? 'relative z-10 rounded-t-[20px] bg-paper pb-12 pt-14 shadow-[0_-30px_60px_-20px_rgba(0,0,0,0.25)] sm:rounded-t-[28px] sm:pb-16 sm:pt-20'
          : 'relative pb-12 pt-24 sm:pb-16 sm:pt-32'
      }
    >
      <div className={DA_CONTAINER}>
        {/* Accueil : le titre et la carte de visite (côte à côte dès 768 px, l'un sous l'autre sur téléphone). Page Contact : le titre seul, puis le formulaire. */}
        <div className={variant === 'footer' ? 'md:grid md:grid-cols-[1.1fr_1fr] md:items-center md:gap-10 lg:gap-20' : ''}>
        <h2
          style={{ containerType: 'inline-size' }}
          className={`font-title font-bold uppercase leading-[0.95] tracking-title text-ink ${variant === 'footer' ? 'mb-8 sm:mb-10 md:mb-0' : 'mb-12 sm:mb-16'}`}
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
        {variant === 'footer' && <ContactCard lang={lang} onHoverItem={onHoverItem} onLeaveItem={onLeaveItem} className="flex" />}
        </div>
        {variant === 'footer' && (
          <p className="mt-10 flex flex-col items-center gap-x-5 gap-y-1 text-center sm:mt-14 md:flex-row md:text-left">
            <button
              type="button"
              onClick={replayIntro}
              className="min-h-11 font-ui text-label uppercase tracking-label text-ink/70 underline-offset-4 transition-colors hover:text-ink hover:underline"
            >
              {fr ? '↺ Revoir le bureau en 3D' : '↺ Back to the 3D desk'}
            </button>
            {/* ce que le projet est, techniquement : visible pour un recruteur ou une agence qui cherche la compétence 3D */}
            <span className="font-ui text-label uppercase tracking-label text-ink/50">
              {fr ? 'Diorama R3F avec shaders et post-traitement' : 'R3F diorama with shaders and post-processing'}
            </span>
          </p>
        )}
        {/* Formulaire, bouton et coordonnées : page Contact seulement (sur l'accueil, la carte les remplace) */}
        {variant !== 'footer' && (
        <div>
        {/* Chemin le plus court pour un recruteur : un bouton, un e-mail */}
        <ColorPill
          href={`mailto:${EMAIL}`}
          onEnter={() => onHoverItem?.(fr ? 'M’ÉCRIRE' : 'EMAIL ME')}
          onLeave={onLeaveItem}
          className="mb-12 flex w-full flex-col items-start gap-1.5 rounded-[2rem] px-6 py-5 font-ui text-label uppercase tracking-label sm:mb-16 sm:w-fit sm:min-w-[28rem] sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:rounded-full sm:px-8 sm:py-6 sm:text-xs"
        >
          <span>{fr ? 'M’écrire directement' : 'Email me directly'}</span>
          <span className="break-all normal-case tracking-normal opacity-70">{EMAIL}</span>
        </ColorPill>
        <ContactForm lang={lang} onHoverItem={onHoverItem} onLeaveItem={onLeaveItem} heroType reveal colorHover heading={false} />

        {/* Coordonnées en bas de page, écrites en clair */}
        <address className="mt-20 grid border-t border-ink not-italic sm:mt-28 sm:grid-cols-2 lg:grid-cols-4">
          <ContactLine label="E-mail" value={EMAIL} href={`mailto:${EMAIL}`} />
          <ContactLine label={fr ? 'Téléphone' : 'Phone'} value={PHONE} href={`tel:${PHONE_TEL}`} />
          <ContactLine label="GitHub" value="github.com/eliothantute" href={GITHUB} external />
          <ContactLine label="LinkedIn" value="in/eliot-hantute" href={LINKEDIN} external />
        </address>
        </div>
        )}
      </div>
    </footer>
  );
};
