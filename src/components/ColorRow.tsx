import React, { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { BUBBLE_GRADIENTS, gradientLuminance } from '../content/bubbleGradients';
import { sfx } from './sfx';

// Une couleur unie par survol, tirée des dégradés de l'arbre du hero (la couleur centrale de chacun).
// Compteur partagé par toutes les lignes du site, pour que deux survols de suite n'aient jamais la même couleur.
// Les verts / jaune-vert très clairs et fluo (menthe, citron vert) sont écartés du survol : ils criaient trop sur le fond beige.
// Ils restent dans les dégradés de l'arbre.
const TOO_FLUO = new Set(['#92fe9d', '#a8e063']);
const HOVER_COLORS = BUBBLE_GRADIENTS.map((stops) => stops[1]).filter((c) => !TOO_FLUO.has(c));
let nextColor = 0;
const takeColor = () => HOVER_COLORS[nextColor++ % HOVER_COLORS.length];

/** Typo des lignes : titre Space Mono gras en capitales, puis petite ligne d'infos. */
export const ROW_TITLE = 'block font-title text-base font-bold uppercase tracking-title sm:text-lg';
export const ROW_META = 'mt-1.5 block font-ui text-label uppercase tracking-label opacity-60';

/**
 * L'effet « couleur de l'arbre », réutilisable sur n'importe quel bloc : au survol (ou au focus clavier),
 * le bloc se remplit d'une couleur unie tirée des couleurs de l'arbre, puis s'efface en fondu.
 * Renvoie les gestionnaires d'événements à poser sur le bloc, la classe de couleur du texte
 * (blanc sur les couleurs sombres pour rester lisible) et le calque de couleur à placer dedans.
 */
export const useHoverColor = (onEnter?: () => void, onLeave?: () => void) => {
  const [color, setColor] = useState<string | null>(null);
  const [active, setActive] = useState(false);
  const light = active && color !== null && gradientLuminance([color]) < 0.5;

  const start = () => {
    setColor(takeColor());
    setActive(true);
    sfx.blip(); // petit son « jeu vidéo » au survol d'un bloc
    onEnter?.();
  };
  const stop = () => {
    setActive(false);
    onLeave?.();
  };

  return {
    active,
    // Les événements de focus « remontent » en React : focaliser un lien du bloc l'active aussi
    handlers: { onMouseEnter: start, onMouseLeave: stop, onFocus: start, onBlur: stop },
    textClass: active ? (light ? 'text-white' : 'text-zinc-950') : 'text-ink',
    layer: (
      // Calque de couleur : apparaît au survol, puis s'efface et le bloc retrouve sa couleur
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 transition-opacity duration-500 ease-out"
        style={{ opacity: active ? 1 : 0, backgroundColor: color ?? undefined }}
      />
    ),
  };
};

// Pour colorer du texte sur le fond papier : on saute les teintes trop claires (illisibles)
const TEXT_COLORS = HOVER_COLORS.filter((c) => gradientLuminance([c]) < 0.62);
let nextTextColor = 0;
const takeTextColor = () => TEXT_COLORS[nextTextColor++ % TEXT_COLORS.length] ?? HOVER_COLORS[0];

/**
 * Variante de l'effet « couleur de l'arbre » pour les lettres : au survol, le texte prend une couleur
 * de l'arbre (une nouvelle à chaque survol), puis revient en fondu à l'encre. Le fond ne change pas.
 * `start` / `stop` sont à appeler depuis les événements du bloc survolé ; `style` va sur le texte à colorer.
 */
export const useHoverTextColor = () => {
  const [color, setColor] = useState<string | null>(null);
  const [active, setActive] = useState(false);
  return {
    start: () => {
      setColor(takeTextColor());
      setActive(true);
    },
    stop: () => setActive(false),
    style: active && color ? { color } : undefined,
  };
};

/** Ligne de liste avec l'effet « couleur de l'arbre » (voir useHoverColor). */
export const ColorRow: React.FC<{
  children: React.ReactNode;
  className?: string;
  onEnter?: () => void;
  onLeave?: () => void;
}> = ({ children, className = '', onEnter, onLeave }) => {
  const { handlers, textClass, layer } = useHoverColor(onEnter, onLeave);
  return (
    <li
      {...handlers}
      className={`group relative isolate overflow-hidden border-b border-line transition-colors duration-500 ${textClass} ${className}`}
    >
      {layer}
      {children}
    </li>
  );
};

/** Lien en pleine ligne (filets haut et bas) avec l'aplat couleur au survol : CTA et liens externes. */
export const ColorLink: React.FC<{ href: string; children: React.ReactNode; external?: boolean }> = ({ href, children, external }) => {
  const { handlers, textClass, layer } = useHoverColor();
  return (
    <a
      href={href}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      {...handlers}
      className={`group relative isolate flex items-center justify-between gap-4 overflow-hidden border-y border-line px-3 py-4 font-ui text-label uppercase tracking-label transition-colors duration-500 sm:text-xs sm:tracking-label ${textClass}`}
    >
      {layer}
      <span>{children}</span>
      <ArrowUpRight className="h-4 w-4 shrink-0 transition-transform duration-500 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
      {external && <span className="sr-only">(nouvel onglet)</span>}
    </a>
  );
};

/**
 * Bouton plein (fond encre) avec l'effet « couleur de l'arbre » au survol : le fond prend une couleur de l'arbre,
 * le texte passe en blanc ou en noir selon la couleur, puis tout revient à l'encre. Pour les CTA « M'écrire ».
 */
export const ColorPill: React.FC<{
  href: string;
  className?: string;
  onEnter?: () => void;
  onLeave?: () => void;
  children: React.ReactNode;
}> = ({ href, className = '', onEnter, onLeave, children }) => {
  const { active, handlers, textClass, layer } = useHoverColor(onEnter, onLeave);
  return (
    <a
      href={href}
      {...handlers}
      className={`relative isolate overflow-hidden bg-ink transition-colors duration-500 ${active ? textClass : 'text-paper'} ${className}`}
    >
      {layer}
      {children}
    </a>
  );
};
