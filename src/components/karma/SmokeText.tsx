import React, { useEffect, useRef } from 'react';

/**
 * Les mots partent en fumée.
 *
 * 1. Le texte apparaît au centre de l'écran en sortant du flou (style `serif` : mot après mot, chacun à
 *    son rythme, qui monte à sa place et flotte doucement, comme une pensée qui se forme).
 * 2. On relève tous les pixels allumés du texte : chacun devient une particule.
 * 3. Un balayage de gauche à droite libère les particules : elles s'élèvent, tourbillonnent
 *    (champ de « courants » fait de sinusoïdes), grossissent et s'effacent, comme de la fumée.
 *
 * Tout est dessiné dans un <canvas> 2D posé au-dessus de la scène, sans bloquer les clics.
 * Sert aux traces écrites des visiteurs et à la citation d'ouverture (style `serif`).
 */
type Particle = { x: number; y: number; vx: number; vy: number; delay: number; seed: number; size: number };

const READ_TIME = 1.4;
const DISSOLVE_TIME = 3.2;
/** Durée totale de l'effet (s) : le nom apparaît dans l'univers à la fin */
export const SMOKE_DURATION = READ_TIME + DISSOLVE_TIME;
/** Décalage d'apparition entre deux lignes (style serif) */
const LINE_STAGGER = 0.55;
/** Durée du balayage de gauche à droite, et désordre ajouté à chaque particule (s) */
const SWEEP = 1.2;
const JITTER = 0.35;

export const SmokeText: React.FC<{
  message: string;
  name: string;
  onDone: () => void;
  /** Temps pendant lequel le texte est à l'écran avant de partir en fumée (s) */
  readTime?: number;
  /** Apparition de chaque ligne (s) : elle sort lentement du flou */
  fadeIn?: number;
  /** Typographie à empattements, en italique léger (citation) */
  serif?: boolean;
  /** Passe tout de suite à la fumée (le visiteur est pressé) */
  rush?: boolean;
  /** Appelé quand la fumée est bien engagée (on peut lancer la suite sans attendre la fin) */
  onRelease?: () => void;
  releaseAfter?: number;
  /** Hauteur du texte à l'écran (0 : en haut, 1 : en bas) */
  anchorY?: number;
}> = ({ message, name, onDone, readTime = READ_TIME, fadeIn = 0.4, serif = false, rush = false, onRelease, releaseAfter = 1.6, anchorY = 0.5 }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rushRef = useRef(rush);
  rushRef.current = rush;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let cancelled = false;
    let raf = 0;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.scale(dpr, dpr);

    const fontSize = serif ? Math.max(26, Math.min(48, w / 21)) : Math.max(18, Math.min(34, w / 26));
    const mainFont = serif
      ? `italic 300 ${fontSize}px 'Cormorant Garamond', Georgia, serif`
      : `300 ${fontSize}px 'Space Mono', ui-monospace, monospace`;
    const signFont = serif
      ? `500 ${Math.round(fontSize * 0.34)}px 'Cormorant Garamond', Georgia, serif`
      : `400 ${Math.round(fontSize * 0.42)}px 'Space Mono', ui-monospace, monospace`;
    const maxWidth = Math.min(w * 0.8, serif ? 820 : 760);
    const lineHeight = fontSize * (serif ? 1.3 : 1.45);

    const run = () => {
      // Mise en page : retours à la ligne automatiques, signature en dessous
      ctx.font = mainFont;
      const lines: string[] = [];
      for (const paragraph of message.split('\n')) {
        let line = '';
        for (const word of paragraph.split(' ')) {
          const test = line ? `${line} ${word}` : word;
          if (ctx.measureText(test).width > maxWidth && line) {
            lines.push(line);
            line = word;
          } else line = test;
        }
        lines.push(line);
      }
      const top = h * anchorY - ((lines.length - 1) * lineHeight) / 2 - fontSize * 0.6;
      const signY = top + lines.length * lineHeight + fontSize * (serif ? 0.5 : 0.4);
      const sign = name ? `— ${name.toUpperCase()}` : '';

      // Style serif : chaque mot a sa place (alignement à gauche dans une ligne centrée), son délai, son souffle
      ctx.font = mainFont;
      type Word = { text: string; x: number; y: number; delay: number; seed: number };
      const placed: Word[] = [];
      lines.forEach((line, li) => {
        const width = ctx.measureText(line).width;
        const start = w / 2 - width / 2;
        let prefix = '';
        for (const word of line.split(' ')) {
          const x = start + ctx.measureText(prefix).width;
          const seed = Math.random();
          placed.push({ text: word, x, y: top + li * lineHeight, delay: 0.5 + placed.length * 0.17 + seed * 0.35, seed });
          prefix += `${word} `;
        }
      });
      const signDelay = (placed.length ? placed[placed.length - 1].delay : 0) + 0.7;
      const WORD_FADE = 1.9;
      const wordAppear = (t: number, delay: number) => {
        const a = Math.min(1, Math.max(0, (t - delay) / WORD_FADE));
        return a * a * (3 - 2 * a);
      };
      /** Mots qui sortent de la brume, montent à leur place et flottent ; t = Infinity : texte immobile */
      const drawWords = (target: CanvasRenderingContext2D, t: number) => {
        // Le souffle s'éteint juste avant la fumée : le texte relevé correspond exactement à l'image
        const breath = Number.isFinite(t) ? 1 - Math.min(1, Math.max(0, (t - (readTime - 1.4)) / 1.1)) : 0;
        target.save();
        target.fillStyle = '#E6EEFF';
        target.textAlign = 'left';
        target.textBaseline = 'middle';
        target.font = mainFont;
        placed.forEach((wd, i) => {
          const a = Number.isFinite(t) ? wordAppear(t, wd.delay) : 1;
          if (a <= 0) return;
          const dx = (1 - a) * (wd.seed - 0.5) * 18 + Math.sin(t * 0.7 + i * 1.3) * 1.2 * breath;
          const dy = (1 - a) * 16 + Math.sin(t * 0.9 + i * 0.8) * 2.4 * breath;
          const blur = (1 - a) * 11;
          target.filter = blur > 0.3 ? `blur(${blur.toFixed(1)}px)` : 'none';
          target.globalAlpha = a;
          target.fillText(wd.text, wd.x + (Number.isFinite(dx) ? dx : 0), wd.y + (Number.isFinite(dy) ? dy : 0));
        });
        const a = Number.isFinite(t) ? wordAppear(t, signDelay) : 1;
        if (a > 0) {
          target.textAlign = 'center';
          target.font = signFont;
          if ('letterSpacing' in target) (target as unknown as { letterSpacing: string }).letterSpacing = '0.3em';
          const blur = (1 - a) * 8;
          target.filter = blur > 0.3 ? `blur(${blur.toFixed(1)}px)` : 'none';
          target.globalAlpha = a * 0.6;
          target.fillText(sign, w / 2, signY + (1 - a) * 8);
        }
        target.restore();
      };

      /** `alphaOf(i)` : opacité de la ligne i (la signature est la dernière) ; `blurOf(i)` : son flou */
      const draw = (target: CanvasRenderingContext2D, alphaOf: (i: number) => number, blurOf?: (i: number) => number) => {
        target.save();
        target.fillStyle = '#E6EEFF';
        target.textAlign = 'center';
        target.textBaseline = 'middle';
        target.font = mainFont;
        lines.forEach((l, i) => {
          const a = alphaOf(i);
          if (a <= 0) return;
          const blur = blurOf?.(i) ?? 0;
          target.filter = blur > 0.3 ? `blur(${blur.toFixed(1)}px)` : 'none';
          target.globalAlpha = a;
          target.fillText(l, w / 2, top + i * lineHeight);
        });
        const a = alphaOf(lines.length);
        if (a > 0) {
          target.font = signFont;
          if (serif && 'letterSpacing' in target) (target as unknown as { letterSpacing: string }).letterSpacing = '0.3em';
          const blur = blurOf?.(lines.length) ?? 0;
          target.filter = blur > 0.3 ? `blur(${blur.toFixed(1)}px)` : 'none';
          target.globalAlpha = a * 0.6;
          target.fillText(sign, w / 2, signY);
        }
        target.restore();
      };

      // Relevé des pixels du texte (sur un canvas caché, en pixels CSS)
      const off = document.createElement('canvas');
      off.width = w;
      off.height = h;
      const octx = off.getContext('2d');
      const particles: Particle[] = [];
      let span = 1;
      let sweepStart = 0;
      if (octx) {
        if (serif) drawWords(octx, Infinity);
        else draw(octx, () => 1);
        const data = octx.getImageData(0, 0, w, h).data;
        const step = w < 700 || serif ? 2 : 3;
        let minX = w;
        let maxX = 0;
        for (let y = 0; y < h; y += step) {
          for (let x = 0; x < w; x += step) {
            if (data[(y * w + x) * 4 + 3] > 100) {
              minX = Math.min(minX, x);
              maxX = Math.max(maxX, x);
              // Chaque particule part avec un petit élan (vers le haut, de biais) : elle quitte la forme de la lettre dès sa naissance
              particles.push({ x, y, vx: (Math.random() - 0.5) * 34, vy: -12 - Math.random() * 26, delay: 0, seed: Math.random(), size: 1 + Math.random() * 0.8 });
            }
          }
        }
        // Balayage de gauche à droite (avec un peu de désordre)
        span = Math.max(1, maxX - minX);
        sweepStart = minX;
        for (const p of particles) p.delay = ((p.x - minX) / span) * SWEEP + Math.random() * JITTER;
      }

      // Le texte net, à la résolution de l'écran : il reste affiché pendant la fumée et s'efface
      // derrière le front du balayage (aucune étape « pixelisée »)
      const crisp = document.createElement('canvas');
      crisp.width = w * dpr;
      crisp.height = h * dpr;
      const cctx = crisp.getContext('2d');
      if (cctx) {
        cctx.scale(dpr, dpr);
        if (serif) drawWords(cctx, Infinity);
        else draw(cctx, () => 1);
      }
      const wipe = document.createElement('canvas');
      wipe.width = crisp.width;
      wipe.height = crisp.height;
      const wctx = wipe.getContext('2d');

      // Apparition : ligne après ligne (serif), ou tout le texte d'un coup
      const appear = (t: number, i: number) => {
        const a = Math.min(1, Math.max(0, (t - (serif ? 0.5 + i * LINE_STAGGER : 0)) / fadeIn));
        return a * a * (3 - 2 * a);
      };

      let start = 0;
      let last = 0;
      let released = false;
      const total = readTime + DISSOLVE_TIME;
      const frame = (now: number) => {
        if (cancelled) return;
        if (!start) {
          start = now;
          last = now;
        }
        // Pressé : on avance l'horloge jusqu'au début de la fumée
        if (rushRef.current && (now - start) / 1000 < readTime) start = now - readTime * 1000;
        const t = (now - start) / 1000;
        const dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        ctx.clearRect(0, 0, w, h);

        if (t < readTime) {
          if (serif) drawWords(ctx, t);
          else draw(ctx, (i) => appear(t, i), (i) => (1 - appear(t, i)) * 12);
        } else {
          const d = t - readTime;
          if (!released && d > releaseAfter) {
            released = true;
            onRelease?.();
          }
          // Le texte net, effacé en fondu à gauche du front (qui avance au rythme où la fumée se libère)
          if (wctx && d < SWEEP + JITTER + 0.2) {
            const front = sweepStart + (d / SWEEP) * span;
            const soft = Math.max(40, (span * JITTER) / SWEEP) * dpr;
            const fx = front * dpr;
            wctx.globalCompositeOperation = 'source-over';
            wctx.clearRect(0, 0, wipe.width, wipe.height);
            wctx.drawImage(crisp, 0, 0);
            wctx.globalCompositeOperation = 'destination-out';
            const g = wctx.createLinearGradient(fx - soft, 0, fx, 0);
            g.addColorStop(0, 'rgba(0,0,0,1)');
            g.addColorStop(1, 'rgba(0,0,0,0)');
            wctx.fillStyle = g;
            wctx.fillRect(0, 0, wipe.width, wipe.height);
            ctx.drawImage(wipe, 0, 0, w, h);
          }
          ctx.globalCompositeOperation = 'lighter';
          for (const p of particles) {
            const life = d - p.delay;
            if (life < 0) continue;
            // Fumée : poussée vers le haut + courants tourbillonnants
            p.vy -= (18 + p.seed * 22) * dt;
            p.vx += Math.sin(p.y * 0.018 + d * 2.1 + p.seed * 6.28) * 26 * dt;
            p.vy += Math.cos(p.x * 0.015 + d * 1.7) * 9 * dt;
            p.vx *= 0.985;
            p.vy *= 0.985;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            const fade = Math.max(0, 1 - life / 1.9);
            if (fade <= 0) continue;
            const r = p.size + life * 2.2;
            // La fumée naît en douceur pendant que le texte net s'efface : on ne voit jamais les lettres en « points »
            const birth = Math.min(1, life / 0.6);
            ctx.globalAlpha = fade * fade * birth * birth * (serif ? 0.4 : 0.5);
            ctx.fillStyle = '#C9D4EE';
            ctx.beginPath();
            ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = 1;
        }

        if (t < total) raf = requestAnimationFrame(frame);
        else {
          ctx.clearRect(0, 0, w, h);
          if (!released) onRelease?.();
          onDone();
        }
      };
      raf = requestAnimationFrame(frame);
    };

    // On attend la police (sinon le texte serait relevé dans une police de secours), au plus 1,5 s
    const fonts = document.fonts as FontFaceSet | undefined;
    if (fonts) {
      Promise.race([Promise.all([fonts.load(mainFont, message), fonts.load(signFont, name)]), new Promise((r) => setTimeout(r, 1500))])
        .catch(() => undefined)
        .then(() => {
          if (!cancelled) run();
        });
    } else run();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
    // L'effet ne se joue qu'une fois, pour ce message
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 h-full w-full" />;
};
