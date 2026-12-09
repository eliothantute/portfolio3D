import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { PenLine, X } from 'lucide-react';
import type { Language } from '../../types';
import type { LeaveResult } from './universeStore';
import { isValidName } from './useUniverse';

const TEXT = {
  fr: {
    invite: 'Laissez une trace écrite',
    name: 'Votre nom',
    message: 'Ce que vous laissez à l’univers…',
    submit: 'Confier à l’univers',
    sending: 'Envoi…',
    close: 'Fermer',
    noteShared: 'Une seule trace par visiteur. Vos mots partiront en fumée et deviendront une étoile à votre nom. En cliquant sur elle, chaque visiteur pourra les lire.',
    noteLocal: 'Une seule trace. Vos mots partiront en fumée et deviendront une étoile à votre nom. Rien n’est enregistré ailleurs que dans ce navigateur.',
    badName: 'Un nom (sans lien), 24 caractères au plus.',
    exists: 'Vous avez déjà laissé votre trace écrite.',
    error: 'L’univers n’a pas pu recevoir votre trace. Réessayez dans un instant.',
  },
  en: {
    invite: 'Leave a written trace',
    name: 'Your name',
    message: 'What you leave to the universe…',
    submit: 'Give it to the universe',
    sending: 'Sending…',
    close: 'Close',
    noteShared: 'One trace per visitor. Your words will vanish into smoke and become a star bearing your name. Any visitor who clicks it will be able to read them.',
    noteLocal: 'One trace only. Your words will vanish into smoke and become a star bearing your name. Nothing is stored outside this browser.',
    badName: 'A name (no links), 24 characters at most.',
    exists: 'You have already left your written trace.',
    error: 'The universe could not receive your trace. Please try again shortly.',
  },
} as const;

const MONO = 'font-mono uppercase tracking-[0.3em]';

/**
 * Invitation discrète à laisser une trace écrite (une seule par visiteur), puis le formulaire.
 * À l'envoi, le formulaire disparaît : `onSent` lance la fumée.
 */
export const WordPrompt: React.FC<{
  lang: Language;
  visible: boolean;
  shared: boolean;
  onSubmit: (name: string, message: string) => Promise<LeaveResult>;
  onSent: (name: string, message: string) => void;
}> = ({ lang, visible, shared, onSubmit, onSent }) => {
  const t = TEXT[lang === 'fr' ? 'fr' : 'en'];
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'error' | 'exists' | 'badName'>('idle');
  const nameRef = useRef<HTMLInputElement>(null);

  // L'invitation arrive quelques secondes après l'atterrissage : on laisse d'abord le visiteur découvrir
  useEffect(() => {
    if (!visible) return;
    const id = window.setTimeout(() => setReady(true), 4000);
    return () => window.clearTimeout(id);
  }, [visible]);

  useEffect(() => {
    if (open) nameRef.current?.focus();
  }, [open]);

  const show = visible && ready && !dismissed;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidName(name)) {
      setStatus('badName');
      return;
    }
    if (!message.trim()) return;
    setStatus('sending');
    const result = await onSubmit(name, message);
    if (result === 'ok') {
      setOpen(false);
      setDismissed(true);
      onSent(name, message);
    } else setStatus(result);
  };

  return (
    <AnimatePresence>
      {show && !open && (
        <motion.button
          key="invite"
          type="button"
          initial={{ opacity: 0, y: 12, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 6 }}
          transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
          onClick={() => setOpen(true)}
          className="group fixed bottom-24 left-1/2 z-30 -translate-x-1/2 max-sm:bottom-auto max-sm:top-[60%]"
        >
          {/* Halo qui respire derrière l'invitation */}
          <motion.span
            aria-hidden="true"
            className="pointer-events-none absolute -inset-3 rounded-full bg-[#9FC2FF]/25 blur-xl"
            animate={{ opacity: [0.35, 0.9, 0.35], scale: [0.94, 1.06, 0.94] }}
            transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
          />
          <span
            className={`relative inline-flex items-center gap-2.5 rounded-full border border-[#DCE6FF]/45 bg-[#03040A]/55 px-5 py-2.5 ${MONO} text-[10px] text-[#FFFFFF] shadow-[0_0_24px_rgba(159,194,255,0.35)] backdrop-blur-md transition-colors group-hover:border-[#FFFFFF]/80 group-hover:bg-[#DCE6FF]/10 sm:text-[11px]`}
          >
            <PenLine className="h-3.5 w-3.5" aria-hidden="true" />
            {t.invite}
          </span>
        </motion.button>
      )}

      {show && open && (
        <motion.form
          key="form"
          onSubmit={submit}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{ duration: 0.5 }}
          className="fixed bottom-20 left-1/2 z-30 w-[min(92vw,420px)] -translate-x-1/2 rounded-[6px] border border-[#DCE6FF]/15 bg-[#03040A]/75 p-5 text-[#DCE6FF] backdrop-blur-md max-sm:bottom-auto max-sm:top-1/2 max-sm:-translate-y-1/2"
        >
          <div className="flex items-center justify-between">
            <p className={`${MONO} text-[9px] text-[#DCE6FF]/60 sm:text-[10px]`}>{t.invite}</p>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setDismissed(true);
              }}
              aria-label={t.close}
              className="text-[#DCE6FF]/50 transition-colors hover:text-[#FFFFFF]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <label className="mt-4 block">
            <span className="sr-only">{t.name}</span>
            <input
              ref={nameRef}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (status === 'badName') setStatus('idle');
              }}
              maxLength={24}
              placeholder={t.name}
              autoComplete="nickname"
              className="w-full border-b border-[#DCE6FF]/20 bg-transparent pb-2 font-space-mono text-base text-[#FFFFFF] outline-none placeholder:text-[#DCE6FF]/35 focus:border-[#DCE6FF]/60"
            />
          </label>
          <label className="mt-4 block">
            <span className="sr-only">{t.message}</span>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={280}
              rows={3}
              placeholder={t.message}
              className="w-full resize-none border-b border-[#DCE6FF]/20 bg-transparent pb-2 text-sm leading-relaxed text-[#FFFFFF] outline-none placeholder:text-[#DCE6FF]/35 focus:border-[#DCE6FF]/60"
            />
          </label>
          <p className="mt-1 text-right font-mono text-[9px] text-[#DCE6FF]/35">{message.length}/280</p>

          <p className="mt-2 text-[11px] leading-relaxed text-[#DCE6FF]/50">{shared ? t.noteShared : t.noteLocal}</p>
          {status !== 'idle' && status !== 'sending' && (
            <p role="alert" className="mt-2 text-[11px] leading-relaxed text-[#FFFFFF]/80">
              {status === 'badName' ? t.badName : status === 'exists' ? t.exists : t.error}
            </p>
          )}

          <button
            type="submit"
            disabled={status === 'sending' || !name.trim() || !message.trim() || status === 'exists'}
            className={`mt-4 w-full rounded-full border border-[#DCE6FF]/25 py-2.5 ${MONO} text-[10px] text-[#FFFFFF] transition-colors hover:bg-[#DCE6FF]/10 disabled:opacity-40`}
          >
            {status === 'sending' ? t.sending : t.submit}
          </button>
        </motion.form>
      )}
    </AnimatePresence>
  );
};
