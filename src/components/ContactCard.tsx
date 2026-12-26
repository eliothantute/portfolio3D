import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Github, Linkedin, Mail } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { Language } from '../types';
import { DA_EASE } from './da';
import { EMAIL, GITHUB, LINKEDIN, PHONE, PHONE_TEL } from './Contact';
import { sfx } from './sfx';

/**
 * Carte de visite posée sur le bureau (pied de page de l'accueil, ordinateur) : une carte en papier qui s'incline en 3D
 * en suivant la souris, avec un reflet qui glisse dessus. Un clic sur l'adresse la copie (le bouton « Écrire » ouvre le
 * mail). Les couleurs de la carte sont fixes (papier crème, encre noire) : posée sur le fond, elle reste une carte,
 * de jour comme de nuit.
 *
 * L'inclinaison est écrite directement dans le style de la carte (pas dans l'état React) : aucun rendu à chaque
 * mouvement de souris. Elle est coupée si l'utilisateur demande moins d'animations.
 */
export const ContactCard: React.FC<{
  lang: Language;
  onHoverItem?: (text: string) => void;
  onLeaveItem?: () => void;
  className?: string;
}> = ({ lang, onHoverItem, onLeaveItem, className = '' }) => {
  const fr = lang === 'fr';
  const card = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const onMove = (e: React.PointerEvent) => {
    const el = card.current;
    // inclinaison à la souris seulement : au doigt, la carte reste fixe (pas de carte restée de travers après un tap)
    if (!el || reduced || e.pointerType !== 'mouse') return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.transform = `rotateX(${((0.5 - y) * 14).toFixed(2)}deg) rotateY(${((x - 0.5) * 18).toFixed(2)}deg)`;
    el.style.boxShadow = `${((0.5 - x) * 40).toFixed(1)}px ${(28 - (0.5 - y) * 20).toFixed(1)}px 50px -22px rgba(40,30,10,.5), 0 6px 14px -6px rgba(40,30,10,.25)`;
    el.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
  };
  const reset = () => {
    const el = card.current;
    if (el) {
      el.style.transform = '';
      el.style.boxShadow = '';
    }
    onLeaveItem?.();
  };
  const copy = async () => {
    sfx.blip();
    try {
      await navigator.clipboard.writeText(EMAIL);
    } catch {
      window.location.href = `mailto:${EMAIL}`; // pas de presse-papiers (navigateur ancien) : on ouvre le mail
      return;
    }
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
  };

  // pastilles rondes (comme celles de la barre latérale) : le logo seul se reconnaît ; le nom est dans aria-label et en infobulle
  const dot =
    'inline-flex h-11 w-11 items-center justify-center rounded-full border border-zinc-950/35 text-zinc-950 transition-colors hover:bg-zinc-950 hover:text-[#f6f2e8]';

  return (
    <div className={`flex-col items-center ${className}`}>
      <motion.div
        initial={{ opacity: 0, y: 48, rotate: -3 }}
        whileInView={{ opacity: 1, y: 0, rotate: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.8, ease: DA_EASE }}
        style={{ perspective: 1100 }}
        className="w-full max-w-[560px] py-4"
      >
        <div
          ref={card}
          onPointerMove={onMove}
          onPointerLeave={reset}
          onMouseEnter={() => onHoverItem?.(fr ? 'COPIER L’ADRESSE' : 'COPY ADDRESS')}
          style={{ transition: 'transform .25s ease-out, box-shadow .25s ease-out' }}
          className="relative flex min-h-[15.5rem] w-full flex-col justify-between gap-6 overflow-hidden rounded-lg bg-[#f6f2e8] p-5 text-zinc-950 sm:aspect-[7/4] sm:min-h-0 sm:gap-0 sm:p-6 shadow-[0_28px_50px_-22px_rgba(40,30,10,0.45),0_6px_14px_-6px_rgba(40,30,10,0.25)] lg:p-8"
        >
          {/* grain de papier + reflet qui suit la souris */}
          <div aria-hidden="true" className="paper-grain pointer-events-none absolute inset-0" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 mix-blend-soft-light"
            style={{ background: 'radial-gradient(circle at var(--mx,50%) var(--my,0%), rgba(255,255,255,.65), transparent 55%)' }}
          />

          <div className="relative flex items-center justify-between gap-3 font-title text-xs font-bold uppercase tracking-[0.14em]">
            <span className="flex items-center gap-2.5">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-accent" />
              Eliot Lab
            </span>
            <span aria-live="polite">{copied ? (fr ? 'Adresse copiée ✓' : 'Address copied ✓') : 'Paris'}</span>
          </div>

          <div className="relative">
            <p className="font-title text-[clamp(1.6rem,2.9vw,2.6rem)] font-bold uppercase leading-[0.95] tracking-title">
              Eliot<br />Hantute
            </p>
            <p className="mt-2 font-accent text-lg font-light italic opacity-80">{fr ? 'Développeur front-end créatif' : 'Creative front-end developer'}</p>
          </div>

          <div className="relative flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
            <button
              type="button"
              onClick={copy}
              title={fr ? 'Copier l’adresse' : 'Copy address'}
              className="min-h-11 text-left font-title text-[clamp(0.95rem,1.5vw,1.25rem)] font-bold underline decoration-accent decoration-2 underline-offset-[6px]"
            >
              {EMAIL}
            </button>
            <div className="flex gap-2">
              <a href={`mailto:${EMAIL}`} aria-label={fr ? 'Écrire un e-mail' : 'Send an email'} title={fr ? 'Écrire' : 'Email'} className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-zinc-950 text-[#f6f2e8] transition-opacity hover:opacity-80">
                <Mail className="h-5 w-5" aria-hidden="true" />
              </a>
              <a href={LINKEDIN} target="_blank" rel="noreferrer" aria-label="LinkedIn" title="LinkedIn" className={dot}>
                <Linkedin className="h-5 w-5" aria-hidden="true" />
              </a>
              <a href={GITHUB} target="_blank" rel="noreferrer" aria-label="GitHub" title="GitHub" className={dot}>
                <Github className="h-5 w-5" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </motion.div>

      <p className="mt-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 font-ui text-label uppercase tracking-label text-ink/70">
        <a href={`tel:${PHONE_TEL}`} className="inline-block py-1.5 underline-offset-[6px] hover:underline">{PHONE}</a>
        <Link to="/contact" className="inline-block py-1.5 underline-offset-[6px] hover:underline">{fr ? 'Un message détaillé →' : 'A detailed message →'}</Link>
      </p>
    </div>
  );
};
