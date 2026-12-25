import React, { useEffect, useRef } from 'react';

/**
 * Pluie à chaque clic dans le hero : des gouttes tombent, et le grand titre (ELIOT LAB) se comporte comme une toiture.
 * - Une goutte qui touche le haut d'une lettre éclabousse, et parfois reste : elle court sur la surface jusqu'au
 *   bord, contourne l'arête, ruisselle le long de la paroi de la lettre, puis se suspend et tombe (comme dans une
 *   gouttière). Elle laisse un sillage mouillé qui sèche peu à peu.
 * - Les gouttes qui tombent retouchent parfois une lettre plus bas : l'eau continue son chemin.
 *
 * Comment c'est fait (à retenir) :
 * - La forme exacte des lettres est relue dans la page : chaque lettre du titre (`[data-rain] [data-glyph]`, voir
 *   SliceText) est redessinée dans un petit canvas hors-écran, avec sa vraie police et sa vraie position. Les pixels
 *   donnent un « masque » : solid(x, y) dit si l'on est dans une lettre. Toute la physique repose sur cette question.
 * - Une goutte posée est une petite machine à états : `top` (elle court sur le dessus), `wall` (elle coule le long
 *   d'un côté), `hang` (elle grossit, suspendue), `fall` (elle tombe, accélérée par la gravité).
 * - Le masque est relu toutes les 400 ms pendant la pluie (le titre bouge quand on défile) ; si le titre a trop bougé,
 *   l'eau posée s'arrête plutôt que de couler dans le vide.
 * Animation 100 % code (canvas 2D) : rien à télécharger. La boucle s'arrête d'elle-même quand tout est sec.
 */

const BASE_RATE = 280; // gouttes par seconde à pleine intensité (écran de 1440 px de large)
const RAIN_SECONDS = 5.5; // durée de la pluie après un clic (les clics suivants la prolongent)
const BEAD_CHANCE = 0.26; // part des gouttes qui restent sur une lettre (les autres éclaboussent et disparaissent)
const MAX_BEADS = 130;
const MASK_SCALE = 0.5; // résolution du masque de collision (relatif aux px CSS)
const SINK_TIME = 0.1; // durée pendant laquelle une goutte s'enfonce dans la surface (s)
const GRAVITY = 1500; // chute libre d'une goutte qui se détache (px/s²)

type Streak = { x: number; y: number; vx: number; vy: number; tx: number; ty: number };
type Sink = { x: number; y: number; tx: number; ty: number; age: number }; // goutte qui s'enfonce dans une surface
type Bead = {
  x: number;
  y: number;
  r: number;
  mass: number;
  mode: 'top' | 'wall' | 'hang' | 'fall';
  dir: number; // sens de course sur le dessus : -1 gauche, 1 droite
  side: number; // côté où se trouve la paroi (-1 gauche, 1 droite)
  vy: number;
  age: number;
  wait: number; // temps posée avant de partir
  hang: number; // temps suspendue avant de tomber
};
type Glyph = { ch: string; font: string; x: number; base: number };
type Mask = { ox: number; oy: number; w: number; h: number; mw: number; mh: number; data: Uint8Array; canvas: HTMLCanvasElement };

const rand = (a: number, b: number) => a + Math.random() * (b - a);

const readRgb = (name: string, fallback: number): [number, number, number] => {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const m = /^#([0-9a-f]{6})$/i.exec(v);
  const n = m ? parseInt(m[1], 16) : fallback;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const rgba = (c: [number, number, number], a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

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
    let glyphs: Glyph[] = [];
    let wet: HTMLCanvasElement | null = null; // sillages mouillés (persistants, s'effacent doucement)
    let ink: [number, number, number] = [9, 9, 11];
    let paper: [number, number, number] = [234, 230, 223];
    let streaks: Streak[] = [];
    let sinks: Sink[] = [];
    let beads: Bead[] = [];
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
    const buildMask = () => {
      const els = Array.from(zone.querySelectorAll<HTMLElement>('[data-rain] [data-glyph]'));
      if (!els.length) return null;
      const zr = zone.getBoundingClientRect();
      glyphs = [];
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      const probe = document.createElement('canvas').getContext('2d');
      if (!probe) return null;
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
        const base = r.top - zr.top + (r.height - (asc + desc)) / 2 + asc;
        glyphs.push({ ch: cs.textTransform === 'uppercase' ? ch.toUpperCase() : ch, font, x: r.left - zr.left, base });
        x0 = Math.min(x0, r.left - zr.left);
        x1 = Math.max(x1, r.right - zr.left);
        y0 = Math.min(y0, r.top - zr.top);
        y1 = Math.max(y1, r.bottom - zr.top);
      }
      if (!glyphs.length) return null;
      const pad = 10;
      const ox = Math.floor(x0 - pad), oy = Math.floor(y0 - pad);
      const w = Math.ceil(x1 - x0 + pad * 2), h = Math.ceil(y1 - y0 + pad * 2);
      const paint = (c: CanvasRenderingContext2D, sc: number) => {
        c.setTransform(sc, 0, 0, sc, 0, 0);
        c.clearRect(0, 0, w, h);
        c.fillStyle = '#000';
        c.textAlign = 'left';
        c.textBaseline = 'alphabetic';
        for (const gl of glyphs) {
          c.font = gl.font;
          c.fillText(gl.ch, gl.x - ox, gl.base - oy);
        }
      };
      const small = document.createElement('canvas');
      const mw = Math.max(1, Math.round(w * MASK_SCALE)), mh = Math.max(1, Math.round(h * MASK_SCALE));
      small.width = mw;
      small.height = mh;
      const sctx = small.getContext('2d', { willReadFrequently: true });
      if (!sctx) return null;
      paint(sctx, MASK_SCALE);
      const px = sctx.getImageData(0, 0, mw, mh).data;
      const data = new Uint8Array(mw * mh);
      for (let i = 0; i < data.length; i++) data[i] = px[i * 4 + 3] > 110 ? 1 : 0;
      const big = document.createElement('canvas');
      big.width = Math.round(w * dpr);
      big.height = Math.round(h * dpr);
      const bctx = big.getContext('2d');
      if (bctx) paint(bctx, dpr);
      return { ox, oy, w, h, mw, mh, data, canvas: big };
    };

    const refreshMask = (now: number) => {
      if (mask && now - maskTime < 400) return;
      maskTime = now;
      const next = buildMask();
      if (mask && next && Math.hypot(next.ox - mask.ox, next.oy - mask.oy) > 30) {
        // le titre a bougé (défilement) : l'eau posée s'arrête plutôt que de couler dans le vide
        beads = beads.filter((b) => b.mode === 'fall');
        wet = null;
      }
      if (!mask || !next || next.w !== mask.w || next.h !== mask.h) wet = null;
      mask = next;
    };

    const solid = (x: number, y: number) => {
      if (!mask) return false;
      const mx = Math.floor((x - mask.ox) * MASK_SCALE), my = Math.floor((y - mask.oy) * MASK_SCALE);
      return mx >= 0 && my >= 0 && mx < mask.mw && my < mask.mh && mask.data[my * mask.mw + mx] === 1;
    };
    /** Premier point plein sur le segment (de haut en bas), ou null. */
    const firstSolid = (x0: number, y0: number, x1: number, y1: number) => {
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2));
      for (let i = 1; i <= n; i++) {
        const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
        if (solid(x, y)) return { x, y };
      }
      return null;
    };
    /** Ordonnée du dessus de la lettre près de (x, y), ou null s'il n'y a plus de surface. */
    const surfaceY = (x: number, y: number) => {
      for (let d = 0; d <= 7; d++) {
        for (const s of d === 0 ? [0] : [-d, d]) {
          const yy = y + s;
          if (!solid(x, yy - 1) && solid(x, yy + 1)) return yy;
        }
      }
      return null;
    };
    const edgeDistance = (x: number, y: number, dir: number) => {
      let cx = x, cy = y;
      for (let d = 0; d < 700; d += 3) {
        cx += dir * 3;
        const sy = surfaceY(cx, cy);
        if (sy === null) return d;
        cy = sy;
      }
      return 700;
    };

    // ---------- la pluie ----------
    const spawnStreak = () => {
      const vy = rand(950, 1350);
      const vx = 0; // pluie bien verticale
      const len = rand(16, 40);
      const k = len / Math.hypot(vx, vy);
      streaks.push({ x: rand(-0.05, 1.2) * width, y: rand(-60, -10), vx, vy, tx: vx * k, ty: vy * k });
    };

    /** Une goutte touche une lettre en (x, y) : elle éclabousse, et parfois reste (ou rejoint une voisine). */
    const impact = (x: number, y: number, mass = 1, force = false) => {
      if (!force && Math.random() > BEAD_CHANCE) return;
      const near = beads.find((b) => b.mode === 'top' && Math.abs(b.x - x) < 7 && Math.abs(b.y - y) < 7);
      if (near) {
        near.mass += mass;
        near.r = 2.3 + Math.sqrt(near.mass) * 1.1;
        return;
      }
      if (beads.length >= MAX_BEADS) return;
      const sy = surfaceY(x, y) ?? y;
      // elle file vers le bord le plus proche (avec un peu de hasard)
      const l = edgeDistance(x, sy, -1), r = edgeDistance(x, sy, 1);
      const dir = l === r ? (Math.random() < 0.5 ? -1 : 1) : Math.random() < 0.85 ? (l < r ? -1 : 1) : l < r ? 1 : -1;
      beads.push({ x, y: sy, r: 2.3 + Math.sqrt(mass) * 1.1, mass, mode: 'top', dir, side: 0, vy: 0, age: 0, wait: rand(0.15, 1.1), hang: rand(0.25, 0.8) });
    };

    const trail = (x0: number, y0: number, x1: number, y1: number) => {
      if (!mask) return;
      if (!wet || wet.width !== Math.round(mask.w * dpr)) {
        wet = document.createElement('canvas');
        wet.width = Math.round(mask.w * dpr);
        wet.height = Math.round(mask.h * dpr);
      }
      const c = wet.getContext('2d');
      if (!c) return;
      c.setTransform(dpr, 0, 0, dpr, -mask.ox * dpr, -mask.oy * dpr);
      c.strokeStyle = rgba(paper, 0.55);
      c.lineWidth = 2.2;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x1, y1);
      c.stroke();
    };

    const updateBead = (b: Bead, dt: number) => {
      b.age += dt;
      if (b.mode === 'top') {
        if (b.age < b.wait) {
          const sy = surfaceY(b.x, b.y);
          if (sy !== null) b.y = sy;
          return;
        }
        const speed = (16 + Math.min(b.mass, 8) * 9) * (1 + Math.min(b.age - b.wait, 2) * 0.5);
        const nx = b.x + b.dir * speed * dt;
        const sy = surfaceY(nx, b.y);
        if (sy === null) {
          // le bord : elle passe l'arête et se met à couler le long de la paroi
          b.mode = 'wall';
          b.side = -b.dir;
          b.vy = 18;
          b.x += b.dir * 1.2;
        } else {
          trail(b.x, b.y, nx, sy);
          b.x = nx;
          b.y = sy;
        }
      } else if (b.mode === 'wall') {
        b.vy = Math.min(b.vy + (120 + b.mass * 18) * dt, 70 + b.mass * 14);
        const ny = b.y + b.vy * dt;
        if (solid(b.x + b.side * 3, ny + 3) || solid(b.x + b.side * 3, ny)) {
          trail(b.x, b.y, b.x, ny);
          b.y = ny;
          b.x += Math.sin(b.age * 9 + b.mass) * 0.12; // un léger tremblement
        } else {
          // la paroi s'arrête (bas d'un jambage, dessous d'une barre) : elle se suspend
          b.mode = 'hang';
          b.age = 0;
        }
      } else if (b.mode === 'hang') {
        b.r += dt * (0.5 + b.mass * 0.05);
        if (b.age > b.hang) {
          b.mode = 'fall';
          b.vy = 30;
        }
      } else {
        const ny = b.y + b.vy * dt + 0.5 * GRAVITY * dt * dt;
        b.vy += GRAVITY * dt;
        const hit = firstSolid(b.x, b.y, b.x, ny);
        if (hit) {
          b.mode = 'top';
          b.mass = Math.max(1, b.mass * 0.7);
          impact(hit.x, hit.y, b.mass, Math.random() < 0.6);
          b.age = -1; // marquée pour suppression
        } else b.y = ny;
      }
    };

    // ---------- dessin ----------
    const drawBead = (b: Bead) => {
      // forme selon l'état : posée (lentille), qui coule (allongée), suspendue (poire), qui tombe (étirée)
      let cx = b.x, cy = b.y - b.r * 0.55, rx = b.r * 1.3, ry = b.r * 0.85;
      if (b.mode === 'fall') {
        cy = b.y;
        rx = b.r * 0.85;
        ry = b.r * (1.1 + Math.min(b.vy / 500, 2.2));
      } else if (b.mode === 'wall') {
        cx = b.x + b.side * b.r * 0.2;
        cy = b.y;
        rx = b.r * 0.9;
        ry = b.r * 1.35;
      } else if (b.mode === 'hang') {
        const t = Math.min(b.age / b.hang, 1);
        cy = b.y + b.r * (0.5 + t * 0.6);
        rx = b.r * (1 - t * 0.15);
        ry = b.r * (1 + t * 0.5);
      }
      // corps translucide : clair au centre, presque transparent sur les bords (pas de cerne)
      const g = ctx.createRadialGradient(cx - rx * 0.25, cy - ry * 0.3, 0, cx, cy, Math.max(rx, ry));
      g.addColorStop(0, rgba(paper, 0.85));
      g.addColorStop(1, rgba(paper, 0.3));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      // bord très discret, pour qu'elle se voie aussi devant le fond clair
      ctx.strokeStyle = rgba(ink, 0.16);
      ctx.lineWidth = 0.8;
      ctx.stroke();
      // reflet
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.ellipse(cx - rx * 0.3, cy - ry * 0.35, Math.max(0.5, rx * 0.22), Math.max(0.4, ry * 0.16), -0.5, 0, Math.PI * 2);
      ctx.fill();
    };

    const render = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.033);
      last = now;
      const raining = now < rainUntil;
      if (raining) {
        refreshMask(now);
        const k = Math.min(1, (now - rainStart) / 500) * Math.min(1, (rainUntil - now) / 1800);
        spawnDebt += BASE_RATE * (width / 1440) * (coarse ? 0.55 : 1) * k * dt;
        while (spawnDebt >= 1) {
          spawnDebt -= 1;
          spawnStreak();
        }
      }

      // gouttes de pluie
      streaks = streaks.filter((s) => {
        const nx = s.x + s.vx * dt, ny = s.y + s.vy * dt;
        const hit = mask ? firstSolid(s.x, s.y, nx, ny) : null;
        if (hit) {
          sinks.push({ x: hit.x, y: hit.y, tx: s.tx, ty: s.ty, age: 0 });
          impact(hit.x, hit.y);
          return false;
        }
        s.x = nx;
        s.y = ny;
        return ny < height + 20;
      });
      for (const k of sinks) k.age += dt;
      sinks = sinks.filter((k) => k.age < SINK_TIME);
      for (const b of beads) updateBead(b, dt);
      beads = beads.filter((b) => b.age >= 0 && b.y < height + 40);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // sillages mouillés : ils s'estompent peu à peu
      if (mask && wet) {
        const wc = wet.getContext('2d');
        if (wc) {
          wc.setTransform(1, 0, 0, 1, 0, 0);
          wc.globalCompositeOperation = 'destination-out';
          wc.fillStyle = 'rgba(0,0,0,0.03)';
          wc.fillRect(0, 0, wet.width, wet.height);
          wc.globalCompositeOperation = 'source-over';
        }
        ctx.drawImage(wet, mask.ox, mask.oy, mask.w, mask.h);
      }

      // traînées de pluie (toutes d'un seul trait : peu coûteux)
      ctx.lineCap = 'round';
      ctx.strokeStyle = rgba(ink, 0.34);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (const s of streaks) {
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x - s.tx, s.y - s.ty);
      }
      ctx.stroke();
      // les gouttes qui s'enfoncent : la traînée se raccourcit vers le point d'impact, en blanc sur la lettre
      ctx.strokeStyle = rgba(paper, 0.7);
      ctx.beginPath();
      for (const k of sinks) {
        const f = 1 - k.age / SINK_TIME;
        ctx.moveTo(k.x, k.y);
        ctx.lineTo(k.x - k.tx * f, k.y - k.ty * f);
      }
      ctx.stroke();
      for (const b of beads) drawBead(b);

      // La boucle s'arrête d'elle-même quand tout est sec (zéro coût au repos)
      const alive = raining || streaks.length || sinks.length || beads.length;
      if (alive) frame = requestAnimationFrame(render);
      else {
        frame = 0;
        ctx.clearRect(0, 0, width, height);
        wet = null;
        mask = null;
      }
    };

    const startRain = () => {
      const now = performance.now();
      ink = readRgb('--ink', 0x09090b);
      paper = readRgb('--paper', 0xeae6df);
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
