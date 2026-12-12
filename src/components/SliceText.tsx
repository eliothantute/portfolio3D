import React, { useEffect, useRef } from 'react';

/**
 * Titre « tranché » qui s'éclate au survol, d'après une animation typographique de référence.
 *
 * Au survol :
 * 1. Chaque lettre est coupée en deux tranches (haut / bas). Les tranches s'écartent et glissent
 *    légèrement l'une par rapport à l'autre : de fines fentes s'ouvrent dans les lettres. L'ensemble forme
 *    un petit escalier (la gauche descend, la droite monte). Sous le curseur, les fentes s'ouvrent davantage.
 * 2. En entrant et en sortant, chaque tranche clignote au hasard (invisible, à demi visible, pleine)
 *    pendant une fraction de seconde, puis tout se stabilise.
 * 3. Un réticule (4 coins + un point) suit le curseur avec un léger retard.
 *
 * Comment c'est fait (à retenir) :
 * - Une lettre = trois couches superposées : une copie invisible qui garde la place dans la ligne
 *   (la mise en page ne bouge jamais), et deux copies visibles découpées avec `clip-path: inset(...)`,
 *   l'une ne montrant que le haut, l'autre que le bas. Chaque tranche se déplace ensuite seule (transform).
 * - La « pose » de chaque tranche vient d'un pseudo-hasard déterministe (une formule à base de sinus) :
 *   elle paraît aléatoire, mais elle est identique à chaque survol, donc le dessin reste maîtrisé.
 * - Le clignotement change de tirage toutes les 55 ms (et non à chaque image) : c'est ce rythme
 *   saccadé qui donne l'aspect « écran qui grésille ».
 * - Les valeurs sont écrites directement dans le style (pas d'état React) : aucun re-rendu à 60 i/s.
 */

const SPLIT = 52; // hauteur de la coupe, en % de la hauteur de ligne (au milieu des capitales)
const OVERLAP = 0.6; // les deux tranches se chevauchent un peu (en %) : aucune ligne claire au repos
// Toutes les distances ci-dessous sont des fractions de la hauteur de lettre
const STAIR = 0.06; // escalier : écart vertical entre la première et la dernière lettre
const JITTER = 0.09; // décalage vertical propre à chaque lettre (l'essentiel du mouvement, comme la référence)
const OPEN_MIN = 0.008; // fente fine entre le haut et le bas d'une même lettre
const OPEN_RAND = 0.018; // ouverture supplémentaire, différente pour chaque lettre
const SLIDE = 0.07; // glissement horizontal entre tranche haute et tranche basse
const SPREAD = 0.015; // l'ensemble s'élargit très légèrement au survol
const CURSOR_OPEN = 0.018; // la fente s'ouvre un peu plus sous le curseur
const REACH = 1.5; // portée du curseur, en largeurs de lettre
const SMOOTH = 14; // vitesse à laquelle les tranches rejoignent leur position
const FLICKER_IN = 450; // durée du clignotement à l'entrée (ms)
const FLICKER_OUT = 380; // à la sortie (ms)
const FLICKER_STEP = 55; // un nouveau tirage toutes les 55 ms
const RETICLE_SMOOTH = 22; // retard du réticule

/** Pseudo-hasard déterministe : même entrée, même résultat (entre 0 et 1). */
const rand = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export const SliceText: React.FC<{ text: string; className?: string }> = ({ text, className = '' }) => {
  const wrapRef = useRef<HTMLSpanElement>(null);
  const reticleRef = useRef<HTMLSpanElement>(null);
  const chars = Array.from(text);

  useEffect(() => {
    const wrap = wrapRef.current;
    const reticle = reticleRef.current;
    if (!wrap || !reticle) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const glyphs = Array.from(wrap.querySelectorAll<HTMLElement>('[data-glyph]'));
    const n = glyphs.length;
    const slices = glyphs.flatMap((g, gi) =>
      Array.from(g.querySelectorAll<HTMLElement>('[data-slice]')).map((el, si) => {
        const top = si === 0;
        // Pose éclatée de cette tranche : escalier + décalage de la lettre + fente entre ses deux moitiés
        const stair = (0.5 - gi / Math.max(1, n - 1)) * STAIR; // gauche plus bas, droite plus haut
        const letter = (rand(gi + 20) - 0.5) * JITTER; // la lettre entière monte ou descend
        const open = OPEN_MIN + rand(gi) * OPEN_RAND;
        const slide = (rand(gi + 10) - 0.5) * SLIDE;
        return {
          el,
          g,
          top,
          seed: gi * 2 + si,
          poseY: stair + letter + (top ? -open : open),
          poseX: top ? slide : -slide,
          x: 0,
          y: 0,
        };
      })
    );

    let hovered = false;
    let pointer: { x: number; y: number } | null = null;
    let flickerStart = -1e9;
    let flickerDur = 0;
    let flickerIn = false;
    const ret = { x: 0, y: 0, visible: false };
    let raf = 0;
    let last = 0;

    const flickerOpacity = (seed: number, now: number) => {
      const p = (now - flickerStart) / flickerDur; // 0 → 1 pendant le clignotement
      const step = Math.floor((now - flickerStart) / FLICKER_STEP);
      const r = rand(seed * 7.31 + step * 13.7 + (flickerIn ? 0 : 101));
      // Au début, beaucoup de tranches éteintes ; vers la fin, presque tout est allumé
      const off = flickerIn ? 0.5 * (1 - p) + 0.08 : 0.35 * (1 - p) + 0.05;
      const dim = 0.32;
      if (r < off) return 0;
      if (r < off + dim) return 0.32;
      return 1;
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      const ease = 1 - Math.exp(-SMOOTH * dt);
      const flickering = now - flickerStart < flickerDur;
      const W = wrap.offsetWidth;
      let busy = hovered || flickering;

      for (const s of slices) {
        const h = s.g.offsetHeight;
        const w = s.g.offsetWidth;
        const cx = s.g.offsetLeft + w / 2;
        let tx = 0;
        let ty = 0;
        if (hovered) {
          tx = s.poseX * h + (cx - W / 2) * SPREAD;
          ty = s.poseY * h;
          if (pointer) {
            const k = Math.exp(-Math.pow((pointer.x - cx) / (w * REACH), 2));
            ty += (s.top ? -1 : 1) * CURSOR_OPEN * h * k;
          }
        }
        s.x += (tx - s.x) * ease;
        s.y += (ty - s.y) * ease;
        if (Math.abs(tx - s.x) > 0.05 || Math.abs(ty - s.y) > 0.05) busy = true;
        s.el.style.transform = `translate3d(${s.x.toFixed(2)}px,${s.y.toFixed(2)}px,0)`;
        s.el.style.opacity = flickering ? String(flickerOpacity(s.seed, now)) : '';
      }

      if (ret.visible && pointer) {
        const k = 1 - Math.exp(-RETICLE_SMOOTH * dt);
        ret.x += (pointer.x - ret.x) * k;
        ret.y += (pointer.y - ret.y) * k;
        reticle.style.transform = `translate3d(${ret.x.toFixed(1)}px,${ret.y.toFixed(1)}px,0)`;
      }

      if (busy) {
        raf = requestAnimationFrame(frame);
      } else {
        raf = 0;
        for (const s of slices) {
          s.el.style.transform = '';
          s.el.style.opacity = '';
          s.el.style.willChange = '';
        }
      }
    };

    const start = () => {
      if (raf) return;
      for (const s of slices) s.el.style.willChange = 'transform, opacity';
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };

    const flicker = (entering: boolean) => {
      flickerStart = performance.now();
      flickerDur = entering ? FLICKER_IN : FLICKER_OUT;
      flickerIn = entering;
    };

    const leave = () => {
      pointer = null;
      ret.visible = false;
      reticle.style.opacity = '0';
      if (hovered) {
        hovered = false;
        flicker(false);
        start();
      }
    };

    const onMove = (e: PointerEvent) => {
      const r = wrap.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      const margin = r.height * 0.12;
      const inside = x > -margin && y > -margin && x < r.width + margin && y < r.height + margin;
      if (!inside) {
        leave();
        return;
      }
      pointer = { x, y };
      if (!hovered) {
        hovered = true;
        flicker(true);
      }
      if (e.pointerType !== 'touch' && !ret.visible) {
        ret.x = x;
        ret.y = y;
        ret.visible = true;
        reticle.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
        reticle.style.opacity = '1';
      }
      start();
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', leave, { passive: true }); // doigt levé : tout se referme
    window.addEventListener('pointercancel', leave, { passive: true });
    window.addEventListener('blur', leave);
    document.documentElement.addEventListener('pointerleave', leave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', leave);
      window.removeEventListener('pointercancel', leave);
      window.removeEventListener('blur', leave);
      document.documentElement.removeEventListener('pointerleave', leave);
      cancelAnimationFrame(raf);
    };
  }, [text]);

  return (
    <span ref={wrapRef} className={`relative inline-block pointer-events-auto ${className}`}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {chars.map((c, i) =>
          c === ' ' ? (
            <span key={i} className="inline-block">
              {' '}
            </span>
          ) : (
            <span key={i} data-glyph className="relative inline-block">
              {/* Copie invisible : garde la place de la lettre dans la ligne */}
              <span className="invisible">{c}</span>
              {/* Tranche haute, puis tranche basse (les marges négatives évitent de rogner les côtés) */}
              <span data-slice className="absolute inset-0" style={{ clipPath: `inset(-30% -30% ${100 - SPLIT - OVERLAP}% -30%)` }}>
                {c}
              </span>
              <span data-slice className="absolute inset-0" style={{ clipPath: `inset(${SPLIT - OVERLAP}% -30% -30% -30%)` }}>
                {c}
              </span>
            </span>
          )
        )}
      </span>
      {/* Réticule : 4 coins et un point, à la couleur du texte, avec un liseré inverse pour rester visible sur les lettres.
          Assez grand pour encadrer le curseur du site (cercle) comme un viseur, sans se superposer à lui. */}
      <span
        ref={reticleRef}
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 z-10 opacity-0 transition-opacity duration-200"
      >
        <span className="absolute -left-14 -top-14 h-28 w-28 text-ink drop-shadow-[0_0_1px_var(--paper)]">
          <span className="absolute left-0 top-0 h-4 w-4 border-l-2 border-t-2 border-current" />
          <span className="absolute right-0 top-0 h-4 w-4 border-r-2 border-t-2 border-current" />
          <span className="absolute bottom-0 left-0 h-4 w-4 border-b-2 border-l-2 border-current" />
          <span className="absolute bottom-0 right-0 h-4 w-4 border-b-2 border-r-2 border-current" />
          <span className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-current" />
        </span>
      </span>
    </span>
  );
};
