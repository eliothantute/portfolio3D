import React, { useEffect, useRef, useState } from 'react';

/**
 * Ciel de nuit (mode nuit uniquement) : des étoiles lointaines qui scintillent, et de temps en temps une étoile filante.
 * Canvas 2D, pas WebGL : quelques centaines de points se dessinent sans effort, rien à télécharger, et on n'ouvre pas
 * un 2e contexte WebGL à côté de celui de l'arbre (fragile sur téléphone).
 *
 * Réalisme :
 * - la plupart des étoiles sont minuscules et faibles, quelques-unes seulement sont brillantes et ont un halo ;
 * - teintes réalistes (blanc bleuté, blanc, blanc chaud) ; plus denses vers le haut du ciel ;
 * - le scintillement mêle deux oscillations d'allures différentes, et seule une partie des étoiles scintille franchement ;
 * - une étoile filante toutes les 6 à 14 s : un trait fin, tête brillante, queue qui s'efface, sur moins d'une seconde.
 * Économies : la boucle ne tourne que de nuit, quand le ciel est à l'écran et l'onglet visible ; 30 images/s au doigt ;
 * si l'utilisateur demande moins d'animations, le ciel est dessiné une fois, immobile.
 * Le canvas ne reçoit aucun clic et est caché des lecteurs d'écran.
 */
type Star = { x: number; y: number; r: number; base: number; amp: number; speed: number; phase: number; tint: number; glow: boolean };
type Meteor = { x: number; y: number; dx: number; dy: number; speed: number; len: number; life: number; age: number };

const TINTS = ['205,222,255', '255,255,255', '255,238,214']; // blanc bleuté, blanc, blanc chaud
const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** Petit halo précalculé (un point lumineux flou) : dessiné à l'échelle voulue pour les étoiles brillantes. */
const makeGlow = (rgb: string) => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, `rgba(${rgb},0.55)`);
  grad.addColorStop(0.25, `rgba(${rgb},0.16)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return c;
};

const isNight = () => !document.documentElement.classList.contains('dark'); // thème « dark » = bureau de jour (beige)

export const NightSky: React.FC<{ className?: string }> = ({ className = '' }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const [night, setNight] = useState(false);

  // suit le thème du site (le bouton lune/soleil change la classe de <html>)
  useEffect(() => {
    const update = () => setNight(isNight());
    update();
    const mo = new MutationObserver(update);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => mo.disconnect();
  }, []);

  useEffect(() => {
    const canvas = ref.current;
    const zone = canvas?.parentElement;
    const ctx = canvas?.getContext('2d');
    if (!night || !canvas || !zone || !ctx) return;

    const coarse = window.matchMedia('(pointer: coarse)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const glows = TINTS.map(makeGlow);
    let w = 0, h = 0, dpr = 1;
    let stars: Star[] = [];
    let meteor: Meteor | null = null;
    let nextMeteor = 0;
    let frame = 0;
    let last = 0;
    let visible = true;
    let skip = false;

    const build = () => {
      dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2);
      w = zone.clientWidth;
      h = zone.clientHeight;
      if (!w || !h) return;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.min(260, Math.round((w * h) / (coarse ? 14000 : 8500)));
      stars = Array.from({ length: n }, () => {
        const r = 0.35 + Math.pow(Math.random(), 3.4) * 1.25; // surtout de très petites étoiles
        return {
          x: Math.random() * w,
          y: h * Math.pow(Math.random(), 1.3), // un peu plus dense vers le haut
          r,
          base: 0.28 + Math.min(0.72, (r - 0.35) * 0.55 + Math.random() * 0.3),
          amp: Math.random() < 0.45 ? rand(0.35, 0.8) : rand(0.05, 0.2), // seule une partie scintille franchement
          speed: rand(0.8, 3.6),
          phase: rand(0, Math.PI * 2),
          tint: Math.random() < 0.55 ? 1 : Math.random() < 0.55 ? 0 : 2,
          glow: r > 1.15,
        };
      });
    };

    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      for (const s of stars) {
        const v = 0.6 * Math.sin(t * s.speed + s.phase) + 0.4 * Math.sin(t * s.speed * 2.7 + s.phase * 1.3);
        const a = reduced ? s.base : s.base * (1 - s.amp * (0.5 + 0.5 * v));
        if (s.glow) {
          const d = s.r * 11;
          ctx.globalAlpha = a * 0.8;
          ctx.drawImage(glows[s.tint], s.x - d / 2, s.y - d / 2, d, d);
        }
        ctx.globalAlpha = a;
        ctx.fillStyle = `rgb(${TINTS[s.tint]})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (meteor) {
        const m = meteor;
        const k = m.age / m.life;
        const env = Math.pow(Math.sin(Math.PI * k), 0.7); // apparaît et s'éteint en douceur
        const hx = m.x + m.dx * m.speed * m.age, hy = m.y + m.dy * m.speed * m.age;
        const tail = m.len * (0.35 + 0.65 * Math.min(1, k * 3));
        const tx = hx - m.dx * tail, ty = hy - m.dy * tail;
        const grad = ctx.createLinearGradient(hx, hy, tx, ty);
        grad.addColorStop(0, `rgba(255,255,255,${0.95 * env})`);
        grad.addColorStop(0.35, `rgba(205,222,255,${0.35 * env})`);
        grad.addColorStop(1, 'rgba(205,222,255,0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.globalAlpha = env;
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(hx, hy, 1.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    };

    const loop = (now: number) => {
      frame = 0;
      if (!visible || document.hidden) return; // la boucle repart seule quand le ciel redevient visible
      if (!last) last = now;
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      frame = requestAnimationFrame(loop);
      if (coarse) {
        skip = !skip; // 30 images/s sur téléphone
        if (skip) return;
      }
      if (meteor) {
        meteor.age += dt * (coarse ? 2 : 1);
        if (meteor.age >= meteor.life) meteor = null;
      } else if (now >= nextMeteor) {
        const dir = Math.random() < 0.5 ? 1 : -1;
        const ang = rand(0.35, 0.7); // 20° à 40° sous l'horizontale
        const scale = Math.min(1.2, Math.max(0.6, w / 1440));
        meteor = { x: rand(w * 0.1, w * 0.9), y: rand(0, h * 0.4), dx: dir * Math.cos(ang), dy: Math.sin(ang), speed: rand(750, 1150) * scale, len: rand(140, 240) * scale, life: rand(0.7, 1.1), age: 0 };
        nextMeteor = now + rand(6000, 14000);
      }
      draw(now / 1000);
    };
    const start = () => {
      if (frame || reduced) return;
      last = 0;
      frame = requestAnimationFrame(loop);
    };

    build();
    nextMeteor = performance.now() + rand(3000, 6000); // la première, vite : on remarque que le ciel est vivant
    if (reduced) draw(0);
    else start();

    const ro = new ResizeObserver(() => {
      build();
      if (reduced) draw(0);
    });
    ro.observe(zone);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) start();
    });
    io.observe(zone);
    const onVis = () => !document.hidden && start();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [night]);

  if (!night) return null;
  return <canvas ref={ref} aria-hidden="true" className={`pointer-events-none h-full w-full ${className}`} />;
};
