import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Mail, Phone, Copy, Check, ArrowUpRight } from 'lucide-react';
import { Language } from '../types';
import { InteractiveText } from './InteractiveText';

interface ContactSectionProps {
  lang: Language;
  onHoverItem?: (text: string) => void;
  onLeaveItem?: () => void;
  hideHeader?: boolean;
}

export const ContactSection: React.FC<ContactSectionProps> = ({
  lang,
  onHoverItem,
  onLeaveItem,
}) => {
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);

  const email = 'contact@eliotlab.fr';
  const phone = '+33 7 75 03 68 75';
  const phoneTel = '+33775036875';

  const handleCopyEmail = (e: React.MouseEvent) => {
    e.preventDefault();
    navigator.clipboard.writeText(email);
    setCopiedEmail(true);

    setTimeout(() => {
      setCopiedEmail(false);
    }, 2500);
  };

  const handleCopyPhone = (e: React.MouseEvent) => {
    e.preventDefault();
    navigator.clipboard.writeText(phone);
    setCopiedPhone(true);

    setTimeout(() => {
      setCopiedPhone(false);
    }, 2500);
  };

  return (
    <section
      id="contact"
      className="relative z-10 mx-auto max-w-7xl px-4 py-16 sm:px-8 lg:px-12 scroll-mt-24 [perspective:1200px]"
      aria-label={lang === 'fr' ? 'Contactez-moi' : 'Contact me'}
    >
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="mx-0 max-w-7xl p-8 text-left [transform-style:preserve-3d] sm:p-14"
      >
        <span className="mb-4 inline-block font-mono text-xs font-bold uppercase tracking-[0.2em] text-zinc-600 dark:text-zinc-400">
          05 // {lang === 'fr' ? 'CONTACT & COLLABORATION' : 'CONTACT & COLLABORATION'}
        </span>

        <h2
          onMouseEnter={() => onHoverItem?.(lang === 'fr' ? 'PROJET' : 'PROJECT')}
          onMouseLeave={onLeaveItem}
          className="font-space-mono text-3xl font-bold uppercase tracking-tight text-zinc-950 dark:text-white sm:text-5xl lg:text-6xl"
        >
          <InteractiveText
            text={lang === 'fr' ? 'Construisons ensemble votre projet.' : 'Let’s build something great together.'}
            hoverColor="#0066ff"
          />
        </h2>

        {/* Dual Direct Contact Actions: Email + Phone */}
        <div className="mt-10 flex flex-col items-start gap-4 sm:flex-row">
          {/* Email Button with 1-click Copy */}
          <button
            type="button"
            onClick={handleCopyEmail}
            onMouseEnter={() => onHoverItem?.('COPIER EMAIL')}
            onMouseLeave={onLeaveItem}
            className="group flex w-full sm:w-auto items-center justify-center gap-3 rounded-full bg-zinc-950 px-8 py-4 text-sm sm:text-base font-urbanist font-bold text-white shadow-lg transition-all hover:bg-zinc-800 hover:scale-105 active:scale-95 cursor-pointer dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            <Mail className="h-4 w-4" />
            <span>{copiedEmail ? (lang === 'fr' ? 'Email copié' : 'Email copied') : email}</span>
            {copiedEmail ? <Check className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4 text-zinc-400 transition-colors group-hover:text-white dark:group-hover:text-zinc-950" />}
          </button>

          {/* Phone Button: Direct Call + Copy */}
          <div className="flex w-full sm:w-auto items-center gap-2">
            <a
              href={`tel:${phoneTel}`}
              onMouseEnter={() => onHoverItem?.('APPELER')}
              onMouseLeave={onLeaveItem}
              className="flex flex-1 sm:flex-initial items-center justify-center gap-2.5 rounded-full border border-zinc-300 bg-white px-5 py-4 text-sm sm:px-7 sm:text-base font-urbanist font-bold text-zinc-900 shadow-sm transition-all hover:border-zinc-900 hover:bg-zinc-50 hover:scale-105 active:scale-95 cursor-pointer dark:border-white/15 dark:bg-zinc-900 dark:text-white dark:hover:border-white/40 dark:hover:bg-zinc-800"
            >
              <Phone className="h-4 w-4" />
              <span className="whitespace-nowrap">{phone}</span>
              <span className="font-mono text-xs text-blue-600 dark:text-blue-400">
                {lang === 'fr' ? 'Appeler' : 'Call'}
              </span>
            </a>

            <button
              type="button"
              onClick={handleCopyPhone}
              onMouseEnter={() => onHoverItem?.('COPIER TEL')}
              onMouseLeave={onLeaveItem}
              title={lang === 'fr' ? 'Copier le numéro' : 'Copy phone number'}
              aria-label={lang === 'fr' ? 'Copier le numéro' : 'Copy phone number'}
              className="flex h-12 w-12 items-center justify-center rounded-full border border-zinc-300 bg-white text-zinc-700 shadow-sm transition-all hover:border-zinc-900 hover:bg-zinc-950 hover:text-white hover:scale-105 active:scale-95 cursor-pointer dark:border-white/15 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-white dark:hover:text-zinc-950"
            >
              {copiedPhone ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {copiedPhone && (
          <p className="mt-3 font-mono text-xs text-emerald-600 dark:text-emerald-400 font-semibold animate-pulse">
            {lang === 'fr' ? 'Numéro de téléphone copié dans le presse-papier ✓' : 'Phone number copied to clipboard ✓'}
          </p>
        )}

        {/* Social Links */}
        <div className="mt-12 flex flex-wrap items-center justify-start gap-3">
          {[
            { name: 'GitHub', url: 'https://github.com/eliothantute' },
            { name: 'Instagram', url: 'https://www.instagram.com/zedenmusic' },
            { name: 'Spotify', url: 'https://open.spotify.com/intl-fr/artist/77sTx1uwPp7N9KlNPPGH49' },
            { name: 'LinkedIn', url: 'https://www.linkedin.com/' },
          ].map((soc) => (
            <a
              key={soc.name}
              href={soc.url}
              target="_blank"
              rel="noreferrer"
              onMouseEnter={() => onHoverItem?.(soc.name.toUpperCase())}
              onMouseLeave={onLeaveItem}
              className="rounded-full border border-zinc-200 bg-zinc-50 px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider text-zinc-700 transition-all hover:border-zinc-900 hover:bg-white hover:text-zinc-950 dark:border-white/10 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-white/40 dark:hover:bg-zinc-800 dark:hover:text-white"
            >
              {soc.name} ↗
            </a>
          ))}
        </div>

        {/* Zone de fin toujours noire (thème clair ou sombre) : la vidéo au fond noir s'y fond sans retouche */}
        <div className="mt-14 rounded-3xl bg-black p-6 text-white sm:p-10">
        <p className="font-urbanist text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          {lang === 'fr' ? 'Merci pour votre visite.' : 'Thank you for visiting.'}
        </p>

        <p className="mt-10 font-mono text-xs text-zinc-400">
          © 2026 Eliot Hantute • Creative Front-End Developer • Paris, France
        </p>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="mt-6 w-full max-w-xs overflow-hidden rounded-2xl bg-black"
        >
          <video
            className="block h-auto w-full"
            src="/video/game-cyberpunk.mp4"
            autoPlay
            loop
            muted
            playsInline
            preload="metadata"
            aria-label={lang === 'fr' ? 'Animation cyberpunk' : 'Cyberpunk animation'}
          />
        </motion.div>
        </div>
      </motion.div>
    </section>
  );
};
