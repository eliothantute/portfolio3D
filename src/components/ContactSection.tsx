import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Copy, Check, ArrowUpRight } from 'lucide-react';
import { Language } from '../types';
import { InteractiveText } from './InteractiveText';

interface ContactSectionProps {
  lang: Language;
  onHoverItem?: (text: string) => void;
  onLeaveItem?: () => void;
  hideHeader?: boolean;
}

const BAND_TITLE_STYLE = {
  fontFamily: "'Space Mono', 'Space Mono Fallback', monospace",
  fontWeight: 400,
  lineHeight: 1.01,
  letterSpacing: '-0.06em',
};

export const ContactSection: React.FC<ContactSectionProps> = ({
  lang,
  onHoverItem,
  onLeaveItem,
}) => {
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);

  const email = 'Eliot.Hantute@gmail.com';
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
      className="relative z-10 mx-auto max-w-7xl scroll-mt-24 px-4 pb-8 pt-12 sm:px-8 lg:px-12"
      aria-labelledby="contact-title"
    >
      <h2 id="contact-title" className="mb-6 flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider">
        <span className="text-zinc-600 dark:text-zinc-400">05 //</span>
        <span className="text-zinc-500 dark:text-zinc-400">Contact &amp; collaboration</span>
      </h2>
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        className="grid gap-4 pb-10 sm:grid-cols-[minmax(12rem,0.35fr)_minmax(0,1fr)] sm:items-start sm:gap-10"
      >
        <p className="font-space-mono text-[11px] uppercase tracking-[0.04em] text-zinc-800 dark:text-zinc-400 sm:pt-3 sm:text-xs lg:text-sm">
          {lang === 'fr' ? 'Disponible pour des missions freelance.' : 'Available for freelance projects.'}
        </p>
        <h2
          onMouseEnter={() => onHoverItem?.(lang === 'fr' ? 'PROJET' : 'PROJECT')}
          onMouseLeave={onLeaveItem}
          className="max-w-[22ch] text-balance text-[clamp(2rem,4.3vw,4rem)] uppercase"
          style={BAND_TITLE_STYLE}
        >
          <InteractiveText
            text={lang === 'fr' ? 'Construisons ensemble votre projet.' : 'Let’s build something great together.'}
            hoverColor="#0066ff"
          />
        </h2>
      </motion.div>

      <div className="relative left-1/2 w-screen -translate-x-1/2">
        <div className="flex flex-col gap-1">
          <motion.button
            type="button"
            onClick={handleCopyEmail}
            onMouseEnter={() => onHoverItem?.('COPIER EMAIL')}
            onMouseLeave={onLeaveItem}
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            aria-label={copiedEmail ? (lang === 'fr' ? 'Email copié' : 'Email copied') : (lang === 'fr' ? 'Copier l’adresse e-mail' : 'Copy email address')}
            className="group flex w-full flex-col gap-3 rounded-md bg-[#f4f4f4] px-5 py-8 text-left text-zinc-950 transition-colors hover:bg-zinc-200 active:bg-zinc-300 dark:bg-zinc-900 dark:text-white dark:hover:bg-zinc-800 dark:active:bg-zinc-700 sm:w-[84%] sm:flex-row sm:items-center sm:justify-between sm:gap-10 sm:px-10 sm:py-12 lg:px-14 lg:py-16"
          >
            <span className="font-space-mono shrink-0 text-[11px] uppercase tracking-[0.04em] text-zinc-800 dark:text-zinc-400 sm:max-w-[15rem] sm:text-xs lg:text-sm">
              {copiedEmail
                ? (lang === 'fr' ? 'Email copié' : 'Email copied')
                : (lang === 'fr' ? 'Copier l’adresse e-mail' : 'Copy email address')}
            </span>
            <span className="flex min-w-0 items-center justify-between gap-4 font-space-mono text-[24px] uppercase sm:w-[70%] sm:text-[32px] lg:text-[42px] xl:text-[48px] 2xl:text-[56px]" style={BAND_TITLE_STYLE}>
              <span className="min-w-0 break-all">
                Eliot.Hantute@gmail.com
              </span>
              {copiedEmail ? <Check className="h-6 w-6 shrink-0" /> : <ArrowUpRight className="h-6 w-6 shrink-0 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />}
            </span>
          </motion.button>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.5, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="flex w-full items-center gap-3 rounded-md bg-[#f4f4f4] px-5 py-8 text-zinc-950 dark:bg-zinc-900 dark:text-white sm:ml-[8%] sm:w-[92%] sm:justify-between sm:gap-10 sm:px-10 sm:py-12 lg:px-14 lg:py-16"
          >
            <a
              href={`tel:${phoneTel}`}
              onMouseEnter={() => onHoverItem?.('APPELER')}
              onMouseLeave={onLeaveItem}
              className="group flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-10"
            >
              <span className="font-space-mono shrink-0 text-[11px] uppercase tracking-[0.04em] text-zinc-800 dark:text-zinc-400 sm:max-w-[15rem] sm:text-xs lg:text-sm">
                {lang === 'fr' ? 'Appeler' : 'Call'}
              </span>
              <span className="min-w-0 font-space-mono text-[24px] uppercase sm:w-[70%] sm:text-[32px] lg:text-[42px] xl:text-[48px] 2xl:text-[56px]" style={BAND_TITLE_STYLE}>
                {phone}
              </span>
            </a>
            <button
              type="button"
              onClick={handleCopyPhone}
              onMouseEnter={() => onHoverItem?.('COPIER TEL')}
              onMouseLeave={onLeaveItem}
              title={lang === 'fr' ? 'Copier le numéro' : 'Copy phone number'}
              aria-label={lang === 'fr' ? 'Copier le numéro' : 'Copy phone number'}
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-zinc-300 bg-white text-zinc-700 shadow-sm transition-colors hover:border-zinc-900 hover:bg-zinc-950 hover:text-white active:bg-zinc-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-white dark:hover:text-zinc-950"
            >
              {copiedPhone ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            </button>
          </motion.div>

          {copiedPhone && (
            <p role="status" className="w-full font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400 sm:ml-[8%] sm:w-[92%]">
              {lang === 'fr' ? 'Numéro de téléphone copié dans le presse-papier ✓' : 'Phone number copied to clipboard ✓'}
            </p>
          )}
        </div>
      </div>

      <div className="mx-auto mt-12 flex w-full max-w-7xl flex-wrap items-center justify-start gap-3 px-4 sm:px-8 lg:px-12">
        {[
          { name: 'GitHub', url: 'https://github.com/eliothantute' },
          { name: 'LinkedIn', url: 'https://www.linkedin.com/in/eliot-hantute/' },
        ].map((soc) => (
          <a
            key={soc.name}
            href={soc.url}
            target="_blank"
            rel="noreferrer"
            onMouseEnter={() => onHoverItem?.(soc.name.toUpperCase())}
            onMouseLeave={onLeaveItem}
            className="rounded-full border border-zinc-300 bg-white/70 px-4 py-2 text-xs font-semibold text-zinc-700 transition-all hover:border-zinc-900 hover:bg-white hover:text-zinc-950 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            {soc.name} ↗
          </a>
        ))}
      </div>

      <div className="contact-space relative left-1/2 mt-14 w-screen -translate-x-1/2 overflow-hidden bg-black py-12 text-white sm:py-16">
        <div aria-hidden="true" className="contact-space__stars" />
        <div className="relative z-10 mx-auto grid max-w-7xl gap-10 px-4 sm:grid-cols-[1fr_auto] sm:items-center sm:px-8 lg:px-12">
          <div>
            <p className="mb-3 font-mono text-[10px] uppercase tracking-wider text-zinc-400 sm:text-xs">
              {lang === 'fr' ? 'À bientôt' : 'See you soon'}
            </p>
            <p className="font-space-mono text-[34px] uppercase leading-tight tracking-[-0.06em] sm:text-[48px] lg:text-[60px]">
              {lang === 'fr' ? 'Merci pour votre visite.' : 'Thank you for visiting.'}
            </p>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-[14rem] overflow-hidden mix-blend-screen sm:shrink-0"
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

          <p className="font-mono text-xs text-zinc-400 sm:col-span-2">
            © 2026 Eliot Hantute • Creative Front-End Developer • Paris, France
          </p>
        </div>
      </div>
    </section>
  );
};
