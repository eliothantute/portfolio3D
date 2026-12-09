import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Heart } from 'lucide-react';
import type { Language } from '../../types';

const TEXT = {
  fr: {
    invite: 'Partager avec quelqu’un que vous portez dans votre cœur',
    title: 'Karma — Infinite Universe',
    message: 'J’ai laissé une trace dans cet univers, et j’ai pensé à toi.',
    copied: 'Lien copié : il mène à votre étoile',
    failed: 'Copiez l’adresse de la page pour la partager',
  },
  en: {
    invite: 'Share with someone you hold in your heart',
    title: 'Karma — Infinite Universe',
    message: 'I left a trace in this universe, and I thought of you.',
    copied: 'Link copied: it leads to your star',
    failed: 'Copy the page address to share it',
  },
} as const;

const MONO = 'font-mono uppercase tracking-[0.3em]';

/**
 * Une fois sa trace écrite laissée, le visiteur peut partager l'œuvre avec quelqu'un qu'il porte dans
 * son cœur. Le lien mène directement à son étoile : à l'arrivée, la caméra vole jusqu'à elle et ses
 * mots apparaissent. Partage natif du téléphone ou de l'ordinateur s'il existe, sinon le lien est copié.
 */
export const SharePrompt: React.FC<{ lang: Language; visible: boolean; starId: string | null }> = ({ lang, visible, starId }) => {
  const t = TEXT[lang === 'fr' ? 'fr' : 'en'];
  const [ready, setReady] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  // Il apparaît un peu après la naissance de l'étoile
  useEffect(() => {
    if (!visible) return;
    const id = window.setTimeout(() => setReady(true), 2500);
    return () => window.clearTimeout(id);
  }, [visible]);

  useEffect(() => {
    if (!note) return;
    const id = window.setTimeout(() => setNote(null), 3200);
    return () => window.clearTimeout(id);
  }, [note]);

  const share = async () => {
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    if (starId) url.searchParams.set('star', starId);
    const link = url.toString();
    const nav = navigator as Navigator & { share?: (data: ShareData) => Promise<void> };
    if (nav.share) {
      try {
        await nav.share({ title: t.title, text: t.message, url: link });
        return;
      } catch (e) {
        // Partage annulé par le visiteur : rien à faire
        if ((e as DOMException)?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${t.message} ${link}`);
      setNote(t.copied);
    } catch {
      setNote(t.failed);
    }
  };

  return (
    <AnimatePresence>
      {visible && ready && (
        <motion.div
          key="share"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
          className="fixed bottom-24 left-1/2 z-30 flex -translate-x-1/2 flex-col items-center gap-2 max-sm:bottom-auto max-sm:top-[60%]"
        >
          <button type="button" onClick={share} className="group relative">
            <motion.span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-3 rounded-full bg-[#9FC2FF]/20 blur-xl"
              animate={{ opacity: [0.3, 0.85, 0.3], scale: [0.95, 1.05, 0.95] }}
              transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
            />
            <span
              className={`relative inline-flex items-center gap-2.5 rounded-full border border-[#DCE6FF]/45 bg-[#03040A]/55 px-5 py-2.5 ${MONO} text-[9px] text-[#FFFFFF] shadow-[0_0_24px_rgba(159,194,255,0.3)] backdrop-blur-md transition-colors group-hover:border-[#FFFFFF]/80 group-hover:bg-[#DCE6FF]/10 sm:text-[10px]`}
            >
              <Heart className="h-3.5 w-3.5" aria-hidden="true" />
              {t.invite}
            </span>
          </button>
          <AnimatePresence>
            {note && (
              <motion.p
                role="status"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="text-[15px] italic text-[#DCE6FF]/80"
                style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
              >
                {note}
              </motion.p>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
