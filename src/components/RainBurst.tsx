import React, { useEffect, useRef } from 'react';

/**
 * Pluie à chaque clic dans le hero : des traits de pluie bien verticaux tombent pendant quelques secondes. Le grand
 * titre (ELIOT LAB) fait toiture : la pluie s'arrête sur les lettres (elle ne les traverse pas), sans aucun effet au
 * contact.
 *
 * Comment c'est fait (à retenir) :
 * - La forme exacte des lettres est relue dans la page : chaque lettre du titre (`[data-rain] [data-glyph]`, voir
 *   SliceText) est redessinée dans un petit canvas hors-écran, avec sa vraie police et sa vraie position. Les pixels
 *   donnent un « masque » : solid(x, y) dit si l'on est dans une lettre.
 * - Chaque trait de pluie avance en ligne droite ; dès que son prochain pas entre dans une lettre, il disparaît.
 * - Le masque est relu toutes les 400 ms pendant la pluie (le titre bouge quand on défile).
 * Animation 100 % code (canvas 2D) : rien à télécharger. La boucle s'arrête d'elle-même quand tout est sec.
 */

const BASE_RATE = 280; // traits par seconde à pleine intensité (écran de 1440 px de large)
const RAIN_SECONDS = 5.5; // durée de la pluie après un clic (les clics suivants la prolongent)
const MASK_SCALE = 0.5; // résolution du masque de collision (relatif aux px CSS)

type Streak = { x: number; y: number; vy: number; len: number };
type Glyph = { ch: string; font: string; x: number; base: number };
type Mask = { ox: number; oy: number; mw: number; mh: number; data: Uint8Array };

const rand = (a: number, b: number) => a + Math.random() * (b - a);

const readRgb = (name: string, fallback: number): [number, number, number] => {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const m = /^#([0-9a-f]{6})$/i.exec(v);
  const n = m ? parseInt(m[1], 16) : fallback;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

export const RainBurst: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    // La zone qui écoute les clics est le parent du canvas (la section hero)
    const zone = canvas?.parentElement;
    if (!canvas || !ctx || !zone) return;

    const coarse = window.matchMedia('(pointer: coarse)').matches;
    let dpr = 1;
    let width = zone.clientWidth;
    let height = zone.clientHeight;
    let frame = 0;
    let last = 0;
    let rainStart = 0;
    let rainUntil = 0;
    let spawnDebt = 0;
    let maskTime = -1e9;
    let mask: Mask | null = null;
    let color = 'rgba(9,9,11,0.34)';
    let streaks: Streak[] = [];
    const pointers = new Map<number, { x: number; y: number; moved: boolean }>();

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = zone.clientWidth;
      height = zone.clientHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      mask = null;
      maskTime = -1e9;
    };

    // ---------- le masque : où sont les lettres ----------
    const buildMask = (): Mask | null => {
      const els = Array.from(zone.querySelectorAll<HTMLElement>('[data-rain] [data-glyph]'));
      if (!els.length) return null;
      const zr = zone.getBoundingClientRect();
      const probe = document.createElement('canvas').getContext('2d');
      if (!probe) return null;
      const glyphs: Glyph[] = [];
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const g of els) {
        const r = g.getBoundingClientRect();
        const cs = getComputedStyle(g);
        const ch = (g.querySelector('.invisible')?.textContent ?? g.textContent ?? '').trim();
        if (!ch || r.width === 0) continue;
        const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        probe.font = font;
        const m = probe.measureText('M');
        // la ligne est centrée sur le contenu de la police : la ligne de base se déduit de ses métriques
        const asc = m.fontBoundingBoxAscent ?? parseFloat(cs.fontSize) * 0.9;
        const desc = m.fontBoundingBoxDescent ?? parseFloat(cs.fontSize) * 0.25;
        glyphs.push({
          ch: cs.textTransform === 'uppercase' ? ch.toUpperCase() : ch,
          font,
          x: r.left - zr.left,
          base: r.top - zr.top + (r.height - (asc + desc)) / 2 + asc,
        });
        x0 = Math.min(x0, r.left - zr.left);
        x1 = Math.max(x1, r.right - zr.left);
        y0 = Math.min(y0, r.top - zr.top);
        y1 = Math.max(y1, r.bottom - zr.top);
      }
      if (!glyphs.length) return null;
      const pad = 10;
      const ox = Math.floor(x0 - pad), oy = Math.floor(y0 - pad);
      const mw = Math.max(1, Math.round((x1 - x0 + pad * 2) * MASK_SCALE));
      const mh = Math.max(1, Math.round((y1 - y0 + pad * 2) * MASK_SCALE));
      const small = document.createElement('canvas');
      small.width = mw;
      small.height = mh;
      const sctx = small.getContext('2d', { willReadFrequently: true });
      if (!sctx) return null;
      sctx.setTransform(MASK_SCALE, 0, 0, MASK_SCALE, 0, 0);
      sctx.fillStyle = '#000';
      sctx.textAlign = 'left';
      sctx.textBaseline = 'alphabetic';
      for (const gl of glyphs) {
        sctx.font = gl.font;
        sctx.fillText(gl.ch, gl.x - ox, gl.base - oy);
      }
      const px = sctx.getImageData(0, 0, mw, mh).data;
      const data = new Uint8Array(mw * mh);
      for (let i = 0; i < data.length; i++) data[i] = px[i * 4 + 3] > 110 ? 1 : 0;
      return { ox, oy, mw, mh, data };
    };

    const refreshMask = (now: number) => {
      if (mask && now - maskTime < 400) return;
      maskTime = now;
      mask = buildMask();
    };

    const solid = (x: number, y: number) => {
      if (!mask) return false;
      const mx = Math.floor((x - mask.ox) * MASK_SCALE), my = Math.floor((y - mask.oy) * MASK_SCALE);
      return mx >= 0 && my >= 0 && mx < mask.mw && my < mask.mh && mask.data[my * mask.mw + mx] === 1;
    };

    // ---------- la pluie ----------
    const render = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.033);
      last = now;
      const raining = now < rainUntil;
      if (raining) {
        refreshMask(now);
        // le débit monte en 0,5 s et retombe sur les 1,8 dernières secondes
        const k = Math.min(1, (now - rainStart) / 500) * Math.min(1, (rainUntil - now) / 1800);
        spawnDebt += BASE_RATE * (width / 1440) * (coarse ? 0.55 : 1) * k * dt;
        while (spawnDebt >= 1) {
          spawnDebt -= 1;
          streaks.push({ x: rand(0, width), y: rand(-60, -10), vy: rand(950, 1350), len: rand(16, 40) });
        }
      }

      streaks = streaks.filter((s) => {
        const ny = s.y + s.vy * dt;
        // le trait s'arrête dès que son pas entre dans une lettre (on teste tous les 2 px du trajet)
        if (mask) {
          const n = Math.max(1, Math.ceil((ny - s.y) / 2));
          for (let i = 1; i <= n; i++) if (solid(s.x, s.y + ((ny - s.y) * i) / n)) return false;
        }
        s.y = ny;
        return ny - s.len < height;
      });

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.lineCap = 'round';
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (const s of streaks) {
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x, s.y - s.len);
      }
      ctx.stroke();

      // La boucle s'arrête d'elle-même quand tout est sec (zéro coût au repos)
      if (raining || streaks.length) frame = requestAnimationFrame(render);
      else {
        frame = 0;
        mask = null;
      }
    };

    const startRain = () => {
      const now = performance.now();
      const ink = readRgb('--ink', 0x09090b); // la pluie prend la couleur de l'encre du thème (clair ou nuit)
      color = `rgba(${ink[0]},${ink[1]},${ink[2]},0.34)`;
      if (now >= rainUntil) rainStart = now;
      rainUntil = now + RAIN_SECONDS * 1000;
      if (!frame) {
        last = now;
        maskTime = -1e9;
        frame = requestAnimationFrame(render);
      }
    };

    // Un clic franc (sans glissement) déclenche la pluie ; un défilement au doigt n'en déclenche pas
    const onDown = (e: PointerEvent) => pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, moved: false });
    const onMove = (e: PointerEvent) => {
      const s = pointers.get(e.pointerId);
      if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 10) s.moved = true;
    };
    const onUp = (e: PointerEvent) => {
      const s = pointers.get(e.pointerId);
      pointers.delete(e.pointerId);
      if (s && !s.moved) startRain();
    };
    const onCancel = (e: PointerEvent) => pointers.delete(e.pointerId);

    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(zone);
    zone.addEventListener('pointerdown', onDown, { passive: true });
    zone.addEventListener('pointermove', onMove, { passive: true });
    zone.addEventListener('pointerup', onUp, { passive: true });
    zone.addEventListener('pointercancel', onCancel, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      zone.removeEventListener('pointerdown', onDown);
      zone.removeEventListener('pointermove', onMove);
      zone.removeEventListener('pointerup', onUp);
      zone.removeEventListener('pointercancel', onCancel);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 h-full w-full" />;
};
