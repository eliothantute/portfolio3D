import React from 'react';

/**
 * Logo du site, façon terminal : `[ELIOT_LAB█]`. Les crochets et le curseur sont en vert d'accent ; le curseur
 * clignote comme dans un vrai terminal (une seconde par cycle, sans transition) et reste fixe avec « réduire les
 * animations ». Le nom accessible est porté par le lien qui l'entoure : les symboles sont décoratifs.
 */
export const LogoMark: React.FC<{ className?: string }> = ({ className = '' }) => (
  <span className={`inline-flex items-center whitespace-nowrap ${className}`}>
    <span aria-hidden="true" className="text-accent">[</span>
    <span aria-hidden="true">ELIOT_LAB</span>
    <span
      aria-hidden="true"
      className="ml-[0.18em] inline-block h-[0.95em] w-[0.5em] bg-accent motion-safe:animate-[cursor-blink_1.1s_steps(1,end)_infinite]"
    />
    <span aria-hidden="true" className="text-accent">]</span>
  </span>
);
