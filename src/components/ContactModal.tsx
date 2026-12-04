import React, { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { Language } from '../types';
import { ContactPanel } from './Contact';
import { DA_CONTAINER, DA_EASE, DA_LABEL } from './da';

interface ContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  onHoverItem?: (text: string) => void;
  onLeaveItem?: () => void;
}

/**
 * Fenêtre de contact plein écran, ouverte par le bouton « Contact » de la navbar.
 * Elle monte du bas comme un rideau (clip-path), dans la DA du site : papier, encre, filets.
 * Échap ou « Fermer » la referme ; la page derrière ne défile pas pendant qu'elle est ouverte.
 */
export const ContactModal: React.FC<ContactModalProps> = ({ isOpen, onClose, lang, onHoverItem, onLeaveItem }) => {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    // Le focus clavier va dans la fenêtre (accessibilité), sans cadre visible à l'ouverture
    dialogRef.current?.focus({ preventScroll: true });
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="contact-modal"
          ref={dialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-labelledby="contact-title"
          // data-lenis-prevent : le défilement fluide de la page ne capte pas la molette ici
          data-lenis-prevent
          initial={{ clipPath: 'inset(100% 0% 0% 0%)' }}
          animate={{ clipPath: 'inset(0% 0% 0% 0%)' }}
          exit={{ clipPath: 'inset(0% 0% 100% 0%)' }}
          transition={{ duration: 0.8, ease: DA_EASE }}
          className="fixed inset-0 z-[80] overflow-y-auto overscroll-contain bg-paper text-ink outline-none"
        >
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8, delay: 0.25, ease: DA_EASE }}
            className={`${DA_CONTAINER} flex min-h-full flex-col pb-10 pt-24 sm:pt-28`}
          >
            {/* Barre du haut, comme les en-têtes de section */}
            <div className={`flex items-center justify-between gap-4 text-ink/60 ${DA_LABEL}`}>
              <span>Contact &amp; collaboration</span>
              <button
                type="button"
                onClick={onClose}
                onMouseEnter={() => onHoverItem?.(lang === 'fr' ? 'FERMER' : 'CLOSE')}
                onMouseLeave={onLeaveItem}
                className="inline-flex min-h-11 items-center gap-2 uppercase text-ink transition-opacity hover:opacity-60"
              >
                {lang === 'fr' ? 'Fermer' : 'Close'}
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="mb-10 mt-3 h-px w-full bg-ink/15 sm:mb-14" aria-hidden="true" />

            <ContactPanel lang={lang} onHoverItem={onHoverItem} onLeaveItem={onLeaveItem} />

            <p className={`mt-auto pt-14 text-ink/40 ${DA_LABEL}`}>
              © 2026 Eliot Hantute • Creative Front-End Developer • Paris, France
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
