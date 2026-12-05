import React from 'react';
import { Link } from 'react-router';
import { OFFRES } from '../content/offres';
import { Language } from '../types';
import { DA_CONTAINER, SectionHead } from './da';
import { BandItem, BandList, BandSub, BandTitle, useBandSurface } from './Bands';

/** Lien d'une bande : bloc gris, couleur de l'arbre au survol (voir Bands). */
const OfferLink: React.FC<{ to: string; children: React.ReactNode }> = ({ to, children }) => {
  const { handlers, className, layer } = useBandSurface();
  return (
    <Link to={to} {...handlers} className={className}>
      {layer}
      {children}
    </Link>
  );
};

// Une bande grise par offre : petit sous-titre à gauche, grand titre Space Mono à droite.
export const NicheBands: React.FC<{ num: string; lang: Language }> = ({ num, lang }) => {
  return (
    <section id="modes" className="relative z-10 scroll-mt-24 pt-20 sm:pt-28" aria-labelledby="offres-titre">
      <SectionHead
        id="offres-titre"
        className={`${DA_CONTAINER} mb-6`}
        num={num}
        label={lang === 'fr' ? 'Mes offres' : 'My offers'}
      />

      <BandList>
        {OFFRES.map((o, index) => {
          const [audience, promise] = o.carte.split(' : ');
          return (
            <BandItem key={o.slug} index={index}>
              <OfferLink to={`/${o.slug}`}>
                <BandSub>{promise}.</BandSub>
                <BandTitle text={audience} />
              </OfferLink>
            </BandItem>
          );
        })}
      </BandList>
    </section>
  );
};
