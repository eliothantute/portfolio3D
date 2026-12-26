import React, { createRef, useEffect, useMemo, useState } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';

/**
 * Effet « cartes empilées » (card pinning) : chaque section reste collée pendant que la suivante glisse par-dessus,
 * comme une pile de cartes. La carte recouverte s'assombrit à mesure qu'on la couvre.
 *
 * Une carte plus haute que l'écran ne se colle pas par le haut (on ne verrait jamais sa fin) mais par le bas :
 * on la lit en entier, et c'est seulement au moment où son bas atteint le bas de l'écran que la suivante la recouvre.
 * `top` = min(0, hauteur de l'écran − hauteur de la carte), recalculé quand la carte ou l'écran changent de taille.
 *
 * Chaque carte est un enfant direct d'un même parent (celui qui porte la pile) : c'est ce qui permet le « sticky ».
 * `className` : arrondi du haut, ombre, fond… pour les cartes qui n'en ont pas déjà (overflow-clip découpe le contenu
 * aux coins sans empêcher les éléments collés qu'il contient de fonctionner, contrairement à overflow-hidden).
 */
export type PinCardDef = { key: string; node: React.ReactNode; className?: string };

const PinCard: React.FC<{
  index: number;
  def: PinCardDef;
  cardRef: React.RefObject<HTMLDivElement | null>;
  nextRef?: React.RefObject<HTMLDivElement | null>;
}> = ({ index, def, cardRef, nextRef }) => {
  const [top, setTop] = useState(0);

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const measure = () => setTop(Math.min(0, Math.round(window.innerHeight - el.offsetHeight)));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [cardRef]);

  // voile sombre : 0 tant que la carte suivante est sous l'écran, 0,05 quand elle atteint le haut (le noir grisait le beige : on laisse surtout l’ombre portée parler)
  const { scrollYProgress } = useScroll({ target: nextRef, offset: ['start end', 'start start'] });
  const dim = useTransform(scrollYProgress, [0, 1], [0, 0.05]);

  return (
    <div ref={cardRef} style={{ position: 'sticky', top, zIndex: 10 + index }} className={def.className}>
      {def.node}
      {nextRef && <motion.div aria-hidden="true" style={{ opacity: dim }} className="pointer-events-none absolute inset-0 z-50 bg-black" />}
    </div>
  );
};

export const PinStack: React.FC<{ cards: PinCardDef[] }> = ({ cards }) => {
  const refs = useMemo(() => cards.map(() => createRef<HTMLDivElement>()), [cards.length]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      {cards.map((def, i) => (
        <PinCard key={def.key} index={i} def={def} cardRef={refs[i]} nextRef={refs[i + 1]} />
      ))}
    </>
  );
};
