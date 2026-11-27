import React, { useLayoutEffect, useRef } from 'react';

/**
 * Hover reveal borrowed from the Elora site: each rendered line slides up out of its mask while
 * a copy rises from underneath, one line after another. Must sit inside a `group` element, whose
 * hover or keyboard focus triggers it. Words are grouped into lines by measuring them, and again
 * when the width changes, so the stagger follows the real line breaks.
 */
export const RollText: React.FC<{ text: string }> = ({ text }) => {
  const rootRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const assignLines = () => {
      let line = -1;
      let top: number | null = null;
      root.querySelectorAll<HTMLElement>('[data-roll]').forEach((word) => {
        const t = word.offsetTop;
        if (top === null || Math.abs(t - top) > 2) {
          line += 1;
          top = t;
        }
        word.style.setProperty('--line', String(line));
      });
    };

    assignLines();
    const observer = new ResizeObserver(assignLines);
    observer.observe(root);
    return () => observer.disconnect();
  }, [text]);

  const words = text.trim().split(/\s+/);

  return (
    <span ref={rootRef} className="block">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {words.map((word, i) => (
          <React.Fragment key={i}>
            {i > 0 && ' '}
            <span data-roll="" className="-mb-[0.15em] -mt-[0.25em] inline-block overflow-hidden pb-[0.15em] pt-[0.25em] align-bottom">
              <span
                className="relative block transition-transform duration-[900ms] ease-[cubic-bezier(0.3,1,0.2,1)] [transition-delay:calc(var(--line,0)*80ms)] group-hover:translate-y-[calc(-100%-0.45em)] group-focus-visible:translate-y-[calc(-100%-0.45em)] motion-reduce:transition-none"
              >
                <span className="block">{word}</span>
                <span className="absolute left-0 top-[calc(100%+0.45em)] block">{word}</span>
              </span>
            </span>
          </React.Fragment>
        ))}
      </span>
    </span>
  );
};
