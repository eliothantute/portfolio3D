import React, { useEffect, useRef } from 'react';

// Réglages de la pluie de pétales déclenchée à chaque clic
const PETALS_PER_FULL_HD = 75; // densité de référence pour un écran 1920×1080
const MAX_PETALS = 220; // plafond si l'on clique plusieurs fois de suite
const LIFE_MIN = 3.2; // durée de vie d'un pétale (secondes) avant disparition
const LIFE_MAX = 4.4;
const FADE_IN = 0.4;
const FADE_OUT = 0.9;
const SPRITE_SIZE = 64;

// Teintes inspirées des pétales de cerisier : [base, pointe]
const PETAL_TINTS: [string, string][] = [
  ['#f27aa8', '#ffe3ee'],
  ['#f590b8', '#fff0f5'],
  ['#ee6f9f', '#ffd6e6'],
];

type Petal = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  rotationSpeed: number;
  flip: number; // angle de bascule 3D (le pétale se retourne en tombant)
  flipSpeed: number;
  swayPhase: number;
  swaySpeed: number;
  swayAmplitude: number;
  age: number;
  life: number;
  sprite: HTMLCanvasElement;
};

const random = (min: number, max: number) => min + Math.random() * (max - min);

// Dessine une fois chaque pétale dans un petit canvas hors-écran (sprite),
// puis on le réutilise à chaque frame : bien plus rapide que de redessiner la forme.
const createPetalSprite = ([base, tip]: [string, string]) => {
  const sprite = document.createElement('canvas');
  sprite.width = SPRITE_SIZE;
  sprite.height = SPRITE_SIZE;
  const ctx = sprite.getContext('2d');
  if (!ctx) return sprite;

  ctx.translate(SPRITE_SIZE / 2, SPRITE_SIZE / 2);

  // Forme du pétale de cerisier : étroit à la base, large en haut, petite encoche à la pointe
  const petalPath = new Path2D();
  petalPath.moveTo(0, 29);
  petalPath.bezierCurveTo(-21, 15, -21, -20, -7, -28);
  petalPath.quadraticCurveTo(-3, -24, 0, -20);
  petalPath.quadraticCurveTo(3, -24, 7, -28);
  petalPath.bezierCurveTo(21, -20, 21, 15, 0, 29);

  const gradient = ctx.createLinearGradient(0, 29, 0, -28);
  gradient.addColorStop(0, base);
  gradient.addColorStop(0.65, tip);
  gradient.addColorStop(1, '#ffffff');
  ctx.fillStyle = gradient;
  ctx.fill(petalPath);

  // Reflet doux et nervure centrale pour donner du volume
  ctx.save();
  ctx.clip(petalPath);
  const highlight = ctx.createRadialGradient(-6, -8, 1, -6, -8, 18);
  highlight.addColorStop(0, 'rgba(255,255,255,0.55)');
  highlight.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = highlight;
  ctx.fillRect(-32, -32, 64, 64);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, 26);
  ctx.quadraticCurveTo(1.5, 0, 0, -18);
  ctx.stroke();
  ctx.restore();

  return sprite;
};

/**
 * Pluie de pétales de cerisier pendant quelques secondes à chaque clic dans la zone parente
 * (le hero). Le canvas se place en absolu dans son parent, qui doit être positionné (relative).
 * Animation 100 % code (canvas 2D) : pas de vidéo à télécharger.
 */
export const PetalBurst: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    // La zone qui écoute les clics est le parent du canvas (ex. la section hero)
    const zone = canvas?.parentElement;
    if (!canvas || !ctx || !zone) return;

    const sprites = PETAL_TINTS.map(createPetalSprite);
    let petals: Petal[] = [];
    let frame = 0;
    let lastTime = 0;
    let width = zone.clientWidth;
    let height = zone.clientHeight;
    const pointerStarts = new Map<number, { x: number; y: number; moved: boolean }>();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = zone.clientWidth;
      height = zone.clientHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const spawnRain = () => {
      const count = Math.round(
        Math.min(Math.max(((width * height) / (1920 * 1080)) * PETALS_PER_FULL_HD, 30), 90)
      );
      const sizeScale = Math.min(Math.max(width / 1920, 0.6), 1.2);

      for (let i = 0; i < count; i++) {
        // depth : 0 = loin (petit, lent), 1 = proche (grand, rapide) → effet de profondeur
        const depth = Math.random();
        const size = (14 + depth * 26) * sizeScale;
        petals.push({
          x: random(-0.05, 1.05) * width,
          y: random(-0.3, 0.85) * height,
          vx: random(-18, 30),
          vy: (60 + depth * 110) * (height / 1080 + 0.3),
          size,
          rotation: random(0, Math.PI * 2),
          rotationSpeed: random(-1.6, 1.6),
          flip: random(0, Math.PI * 2),
          flipSpeed: random(1.5, 4),
          swayPhase: random(0, Math.PI * 2),
          swaySpeed: random(1, 2.2),
          swayAmplitude: random(12, 38),
          age: 0,
          life: random(LIFE_MIN, LIFE_MAX),
          sprite: sprites[Math.floor(Math.random() * sprites.length)],
        });
      }
      if (petals.length > MAX_PETALS) petals = petals.slice(petals.length - MAX_PETALS);
    };

    const render = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      ctx.clearRect(0, 0, width, height);

      petals = petals.filter((p) => p.age < p.life && p.y < height + p.size * 2);

      for (const p of petals) {
        p.age += dt;
        p.y += p.vy * dt;
        p.x += (p.vx + Math.cos(p.swayPhase + p.age * p.swaySpeed) * p.swayAmplitude) * dt;
        p.rotation += p.rotationSpeed * dt;
        p.flip += p.flipSpeed * dt;

        const alpha = Math.min(p.age / FADE_IN, (p.life - p.age) / FADE_OUT, 1);
        if (alpha <= 0) continue;

        // Bascule 3D simulée : on écrase le pétale sur un axe (cos) pour qu'il paraisse se retourner
        const scaleX = Math.cos(p.flip);
        const scaleY = 0.8 + Math.sin(p.flip * 0.6) * 0.2;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.scale(scaleX * (p.size / SPRITE_SIZE), scaleY * (p.size / SPRITE_SIZE));
        ctx.drawImage(p.sprite, -SPRITE_SIZE / 2, -SPRITE_SIZE / 2);
        ctx.restore();
      }

      // La boucle s'arrête d'elle-même quand il n'y a plus de pétales (zéro coût au repos)
      frame = petals.length ? requestAnimationFrame(render) : 0;
    };

    const handlePointerDown = (event: PointerEvent) => {
      pointerStarts.set(event.pointerId, { x: event.clientX, y: event.clientY, moved: false });
    };

    const handlePointerMove = (event: PointerEvent) => {
      const start = pointerStarts.get(event.pointerId);
      if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) start.moved = true;
    };

    const handlePointerUp = (event: PointerEvent) => {
      const start = pointerStarts.get(event.pointerId);
      pointerStarts.delete(event.pointerId);
      if (!start || start.moved) return;

      spawnRain();
      if (!frame) {
        lastTime = performance.now();
        frame = requestAnimationFrame(render);
      }
    };

    const handlePointerCancel = (event: PointerEvent) => {
      pointerStarts.delete(event.pointerId);
    };

    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(zone);
    zone.addEventListener('pointerdown', handlePointerDown, { passive: true });
    zone.addEventListener('pointermove', handlePointerMove, { passive: true });
    zone.addEventListener('pointerup', handlePointerUp, { passive: true });
    zone.addEventListener('pointercancel', handlePointerCancel, { passive: true });

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      zone.removeEventListener('pointerdown', handlePointerDown);
      zone.removeEventListener('pointermove', handlePointerMove);
      zone.removeEventListener('pointerup', handlePointerUp);
      zone.removeEventListener('pointercancel', handlePointerCancel);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 h-full w-full"
    />
  );
};
