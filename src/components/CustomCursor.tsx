import React, { useEffect, useRef, useState } from 'react';

interface CustomCursorProps {
  cursorText?: string;
  isHovered?: boolean;
}

// pale en goutte du ventilateur du bureau (même dessin que FanMark, repère centré sur le moyeu)
const BLADE = 'M0,-9 C13,-18 19,-44 6,-55 C-6,-57 -15,-38 -9,-20 C-7,-14 -4,-11 0,-9Z';

/**
 * Curseur du site : le petit ventilateur du bureau, dessiné au trait. Il suit la souris sans retard (le moyeu est le point
 * exact visé), tourne doucement au repos et un peu plus vite au survol d'un élément cliquable. Volontairement discret :
 * petit, d'une seule teinte, sans libellé ni changement de taille. Fixe avec « réduire les animations ».
 */
export const CustomCursor: React.FC<CustomCursorProps> = ({ cursorText = '', isHovered = false }) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const bladesRef = useRef<SVGGElement>(null);
  const activeRef = useRef(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const active = isHovered || cursorText.length > 0;
  activeRef.current = active;

  useEffect(() => {
    const syncDesktop = () => setIsDesktop(window.matchMedia('(pointer: fine)').matches);
    syncDesktop();
    window.addEventListener('resize', syncDesktop);
    return () => window.removeEventListener('resize', syncDesktop);
  }, []);

  useEffect(() => {
    if (!isDesktop) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const onMove = (e: MouseEvent) => {
      if (wrapRef.current) wrapRef.current.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
    };
    window.addEventListener('mousemove', onMove);
    let raf = 0;
    let last = performance.now();
    let angle = 0;
    let w = 0.25; // tours par seconde, lissé comme un vrai moteur
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const target = activeRef.current ? 1.1 : 0.25;
      w += (target - w) * (1 - Math.exp(-dt * 5));
      angle = (angle + w * 360 * dt) % 360;
      bladesRef.current?.setAttribute('transform', `rotate(${angle.toFixed(1)})`);
      raf = requestAnimationFrame(tick);
    };
    if (!calm) raf = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener('mousemove', onMove);
      cancelAnimationFrame(raf);
    };
  }, [isDesktop]);

  if (!isDesktop) return null;

  return (
    <div
      ref={wrapRef}
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-[10001]"
      style={{ transform: 'translate3d(-100px, -100px, 0)' }}
    >
      {/* une seule teinte (l'encre du site) cernée d'un liseré de la couleur du fond : lisible partout, sans jamais se
          mélanger aux couleurs des survols (boutons, cartes) */}
      <svg viewBox="-60 -60 120 120" className="absolute left-0 top-0 h-[24px] w-[24px] -translate-x-1/2 -translate-y-1/2">
        <g ref={bladesRef} fill="none" strokeLinejoin="round">
          {[0, 72, 144, 216, 288].map((a) => (
            <path key={a} d={BLADE} transform={`rotate(${a})`} stroke="var(--paper)" strokeWidth="12" />
          ))}
          {[0, 72, 144, 216, 288].map((a) => (
            <path key={`i${a}`} d={BLADE} transform={`rotate(${a})`} stroke="var(--ink)" strokeWidth="6" />
          ))}
        </g>
        {/* grille de protection : c'est elle qui fait lire « ventilateur » plutôt que « fleur » */}
        <circle r="57" fill="none" stroke="var(--paper)" strokeWidth="11" />
        <circle r="57" fill="none" stroke="var(--ink)" strokeWidth="4.5" />
        <circle r="10" fill="var(--paper)" />
        <circle r="6" fill="var(--ink)" />
      </svg>
    </div>
  );
};
