import React, { useEffect, useRef, useState } from 'react';

interface CustomCursorProps {
  cursorText?: string;
  isHovered?: boolean;
}

export const CustomCursor: React.FC<CustomCursorProps> = ({ cursorText = '', isHovered = false }) => {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const position = useRef({ x: -100, y: -100 });
  const ringPosition = useRef({ x: -100, y: -100 });
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const syncDesktop = () => setIsDesktop(window.matchMedia('(pointer: fine)').matches);
    syncDesktop();

    const handleMouseMove = (event: MouseEvent) => {
      position.current = { x: event.clientX, y: event.clientY };
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0) translate(-50%, -50%)`;
      }
    };

    let frame = 0;
    const animateRing = () => {
      ringPosition.current.x += (position.current.x - ringPosition.current.x) * 0.18;
      ringPosition.current.y += (position.current.y - ringPosition.current.y) * 0.18;
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${ringPosition.current.x}px, ${ringPosition.current.y}px, 0) translate(-50%, -50%)`;
      }
      frame = requestAnimationFrame(animateRing);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('resize', syncDesktop);
    frame = requestAnimationFrame(animateRing);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('resize', syncDesktop);
      cancelAnimationFrame(frame);
    };
  }, []);

  if (!isDesktop) return null;

  const active = isHovered || cursorText.length > 0;

  return (
    <>
      <div
        ref={dotRef}
        className="pointer-events-none fixed left-0 top-0 z-[10001] h-1.5 w-1.5 rounded-full bg-white mix-blend-difference transition-[width,height] duration-200"
        style={{ width: active ? 10 : 6, height: active ? 10 : 6 }}
      />
      <div
        ref={ringRef}
        className="pointer-events-none fixed left-0 top-0 z-[10000] flex items-center justify-center rounded-full border border-white bg-white/5 text-center mix-blend-difference transition-[width,height,opacity] duration-300"
        style={{
          width: cursorText ? 84 : active ? 52 : 34,
          height: cursorText ? 84 : active ? 52 : 34,
          opacity: active ? 1 : 0.55,
        }}
      >
        {cursorText && (
          <span className="max-w-[68px] px-2 font-mono text-[8px] font-bold uppercase leading-tight tracking-[0.16em] text-white">
            {cursorText}
          </span>
        )}
      </div>
    </>
  );
};
