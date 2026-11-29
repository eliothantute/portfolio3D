import React, { useEffect, useRef, useState } from 'react';
import { motion, MotionValue, useMotionValue, useMotionValueEvent, useScroll, useSpring, useTransform } from 'framer-motion';
import { Language } from '../types';
import photo1 from '../assets/gallery/photo-1.jpg';
import photo2 from '../assets/gallery/photo-2.jpg';
import photo3 from '../assets/gallery/photo-3.jpg';
import photo4 from '../assets/gallery/photo-4.jpg';
import photo5 from '../assets/gallery/photo-5.jpg';
import pixelAvatar from '../assets/gallery/pixel-avatar.png';

// Positions are % of the stage; width % of its width; ratio = width / height.
// dir: how far the box travels sideways, as a multiple of the shared spread.
const SLOTS = [
  { src: photo1, left: 37, top: 12, width: 26, ratio: 2 / 3, dir: 0 },
  { src: photo2, left: 14, top: 30, width: 28, ratio: 3 / 2, dir: -0.5 },
  { src: photo3, left: 61, top: 16, width: 14, ratio: 2 / 3, dir: 0.5 },
  { src: photo4, left: 20, top: 58, width: 17, ratio: 9 / 16, dir: -1 },
  { src: photo5, left: 58, top: 56, width: 20, ratio: 9 / 16, dir: 1 },
];
const PHONE_SLOTS = [
  { left: 24, top: 10, width: 52 },
  { left: 2, top: 22, width: 40 },
  { left: 68, top: 6, width: 26 },
  { left: 6, top: 66, width: 30 },
  { left: 60, top: 70, width: 32 },
];
const STAGE_RATIO = 100 / 90;
const PHONE_STAGE_RATIO = 100 / 150;
const SPRING = { stiffness: 140, damping: 30, mass: 0.5 };

const Photo: React.FC<{
  src: string;
  style: React.CSSProperties;
  dir: number;
  spread: MotionValue<number>;
  drop: MotionValue<number>;
  priority: number;
}> = ({ src, style, dir, spread, drop, priority }) => {
  const x = useTransform(spread, (v) => v * dir);
  return (
    <motion.div className="absolute overflow-hidden bg-zinc-200 dark:bg-zinc-900" style={{ ...style, x, y: drop, zIndex: priority }}>
      <img src={src} alt="" loading="lazy" decoding="async" draggable={false} className="h-full w-full object-cover" />
    </motion.div>
  );
};

export const CollageSpread: React.FC<{ lang: Language }> = ({ lang }) => {
  const fr = lang === 'fr';
  const stageRef = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
  const spreadRaw = useMotionValue(0);
  const dropRaw = useMotionValue(0);
  const spread = useSpring(spreadRaw, SPRING);
  const drop = useSpring(dropRaw, SPRING);
  const { scrollY } = useScroll();

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 640px)');
    const sync = () => setNarrow(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const update = () => {
    const el = stageRef.current;
    if (!el) return;
    const vh = window.innerHeight;
    const { top, height, width } = el.getBoundingClientRect();
    // 0 when the stage enters at the bottom of the screen, 1 when its lower photos reach the top.
    const t = Math.min(1, Math.max(0, (vh - top) / (vh + height * 0.85)));
    const maxSpread = width * (narrow ? 0.32 : 0.2);
    spreadRaw.set(maxSpread * t);
    dropRaw.set(maxSpread * t);
  };
  useMotionValueEvent(scrollY, 'change', update);
  useEffect(update, [narrow]);

  return (
    <section id="gallery" className="relative left-1/2 w-screen -translate-x-1/2 overflow-x-clip bg-white pb-[24vw] pt-10 text-zinc-950 sm:pb-[14vw]">
      <div className="mx-auto mb-10 flex max-w-7xl items-center gap-2 px-4 sm:px-8 lg:px-12">
        <span className="font-mono text-xs font-bold text-zinc-600">04 //</span>
        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-500 sm:text-xs">
          Portrait
        </span>
      </div>

      <div
        ref={stageRef}
        className="relative mx-auto w-full max-w-[1200px]"
        style={{ aspectRatio: narrow ? PHONE_STAGE_RATIO : STAGE_RATIO }}
      >
        {SLOTS.map((slot, i) => {
          const pos = narrow ? { ...slot, ...PHONE_SLOTS[i] } : slot;
          return (
            <Photo
              key={slot.src}
              src={slot.src}
              dir={slot.dir}
              spread={spread}
              drop={drop}
              priority={i === 0 ? 5 : 1}
              style={{ left: `${pos.left}%`, top: `${pos.top}%`, width: `${pos.width}%`, aspectRatio: `${slot.ratio}` }}
            />
          );
        })}
        <motion.img
          src={pixelAvatar}
          alt={fr ? 'Avatar pixel art' : 'Pixel art avatar'}
          loading="lazy"
          decoding="async"
          draggable={false}
          className="pointer-events-none absolute bottom-[2%] left-1/2 z-10 h-[52%] w-[58%] -translate-x-1/2 object-contain drop-shadow-lg sm:h-[58%] sm:w-[48%]"
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        />
      </div>
    </section>
  );
};
