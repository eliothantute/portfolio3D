import React, { useState } from 'react';
import { Copy, Check, ArrowUpRight } from 'lucide-react';
import { Language } from '../types';
import { KatanaText } from './KatanaText';
import { DA_DISPLAY, DA_LABEL } from './da';
import { ColorRow, ROW_META, ROW_TITLE } from './ColorRow';

interface ContactPanelProps {
  lang: Language;
  onHoverItem?: (text: string) => void;
  onLeaveItem?: () => void;
}


// Champs « encadrés » : trait fin, angles droits, texte en capitales mono
const FIELD =
  'w-full rounded-none border border-ink/30 bg-transparent px-4 py-4 font-space-mono text-sm uppercase text-ink placeholder:text-ink/40 transition-colors hover:border-ink/60 focus:border-ink focus:outline-none sm:px-5 sm:py-5 sm:text-base';

const TEXT = {
  fr: {
    available: 'Disponible pour des missions freelance.',
    title: 'Contact',
    writeUs: 'Écrire un message',
    name: 'Nom prénom',
    phone: 'Téléphone',
    email: 'Votre mail',
    subject: 'Objet',
    message: 'Message',
    send: 'Envoyer',
    sent: 'Votre messagerie s’ouvre avec le message prêt à partir.',
    copyEmail: 'Copier l’e-mail',
    emailCopied: 'E-mail copié',
    call: 'Appeler',
    copyPhone: 'Copier le numéro',
    phoneCopied: 'Numéro copié ✓',
    defaultSubject: 'Prise de contact',
  },
  en: {
    available: 'Available for freelance projects.',
    title: 'Contact',
    writeUs: 'Write a message',
    name: 'Full name',
    phone: 'Phone',
    email: 'Your email',
    subject: 'Subject',
    message: 'Message',
    send: 'Send',
    sent: 'Your mail app opens with the message ready to go.',
    copyEmail: 'Copy email',
    emailCopied: 'Email copied',
    call: 'Call',
    copyPhone: 'Copy phone number',
    phoneCopied: 'Number copied ✓',
    defaultSubject: 'Getting in touch',
  },
} as const;

/**
 * Bloc contact : titre, coordonnées directes (copier l'e-mail, appeler, copier le numéro, réseaux)
 * et formulaire. Affiché dans la fenêtre de contact ouverte depuis la navbar (voir ContactModal).
 */
export const ContactPanel: React.FC<ContactPanelProps> = ({
  lang,
  onHoverItem,
  onLeaveItem,
}) => {
  const t = TEXT[lang === 'fr' ? 'fr' : 'en'];
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [sent, setSent] = useState(false);

  const email = 'Eliot.Hantute@gmail.com';
  const phone = '+33 7 75 03 68 75';
  const phoneTel = '+33775036875';

  const handleCopyEmail = (e: React.MouseEvent) => {
    e.preventDefault();
    navigator.clipboard.writeText(email);
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2500);
  };

  const handleCopyPhone = (e: React.MouseEvent) => {
    e.preventDefault();
    navigator.clipboard.writeText(phone);
    setCopiedPhone(true);
    setTimeout(() => setCopiedPhone(false), 2500);
  };

  // Site statique (pas de serveur) : le formulaire prépare un e-mail dans la messagerie du visiteur.
  // « mailto: » + encodeURIComponent permet de pré-remplir l'objet et le corps du message.
  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const get = (key: string) => String(data.get(key) ?? '').trim();
    const body = [
      get('message'),
      '',
      '—',
      get('name'),
      get('email'),
      get('phone'),
    ]
      .filter((line, i) => i < 3 || line)
      .join('\n');
    const subject = get('subject') || t.defaultSubject;
    window.location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setSent(true);
  };

  return (
    // Une seule colonne : titre, contacts directs, puis le formulaire en bas
    <div className="flex flex-col gap-12 lg:gap-16">
        <div className="flex flex-col gap-10">
          <div className="flex flex-col gap-6">
            <p className={`text-ink/60 ${DA_LABEL}`}>{t.available}</p>
            <h2
              id="contact-title"
              onMouseEnter={() => onHoverItem?.(lang === 'fr' ? 'PROJET' : 'PROJECT')}
              onMouseLeave={onLeaveItem}
              className={`flex items-end justify-between gap-6 text-[clamp(3rem,9vw,8.5rem)] ${DA_DISPLAY}`}
            >
              <KatanaText text={t.title} delay={650} />
              {/* 話 (hanashi, « parler ») : le même kanji que le daruma Contact, au pinceau */}
              <span
                aria-hidden="true"
                className="font-['Yuji_Boku','Hiragino_Mincho_ProN','Yu_Mincho',serif] text-[0.9em] font-normal leading-none tracking-normal"
              >
                話
              </span>
            </h2>
          </div>

          {/* Contacts directs, comme la liste des projets : même typo, même couleur de l'arbre au survol */}
          <ul className="border-t border-ink">
            <ColorRow onEnter={() => onHoverItem?.('COPIER EMAIL')} onLeave={onLeaveItem}>
              <button
                type="button"
                onClick={handleCopyEmail}
                aria-label={copiedEmail ? t.emailCopied : t.copyEmail}
                className="flex w-full items-start justify-between gap-4 px-3 py-4 text-left"
              >
                <span className="min-w-0">
                  <span className={`${ROW_TITLE} break-all`}>{email}</span>
                  <span className={ROW_META} aria-live="polite">{copiedEmail ? t.emailCopied : t.copyEmail}</span>
                </span>
                {copiedEmail ? (
                  <Check className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <Copy className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
                )}
              </button>
            </ColorRow>

            <ColorRow onEnter={() => onHoverItem?.('APPELER')} onLeave={onLeaveItem}>
              <div className="flex items-start justify-between gap-4 px-3 py-4">
                <a href={`tel:${phoneTel}`} className="min-w-0 flex-1">
                  <span className={ROW_TITLE}>{phone}</span>
                  <span className={ROW_META} aria-live="polite">{copiedPhone ? t.phoneCopied : t.call}</span>
                </a>
                <button
                  type="button"
                  onClick={handleCopyPhone}
                  title={t.copyPhone}
                  aria-label={t.copyPhone}
                  className="-m-2 flex h-10 w-10 shrink-0 items-center justify-center transition-opacity hover:opacity-60"
                >
                  {copiedPhone ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                </button>
              </div>
            </ColorRow>

            {[
              { name: 'GitHub', url: 'https://github.com/eliothantute', meta: lang === 'fr' ? 'Code & projets' : 'Code & projects' },
              { name: 'LinkedIn', url: 'https://www.linkedin.com/in/eliot-hantute/', meta: lang === 'fr' ? 'Parcours' : 'Background' },
            ].map((soc) => (
              <ColorRow key={soc.name} onEnter={() => onHoverItem?.(soc.name.toUpperCase())} onLeave={onLeaveItem}>
                <a href={soc.url} target="_blank" rel="noreferrer" className="flex items-start justify-between gap-4 px-3 py-4">
                  <span>
                    <span className={ROW_TITLE}>{soc.name}</span>
                    <span className={ROW_META}>{soc.meta}</span>
                  </span>
                  <ArrowUpRight
                    className="mt-1 h-4 w-4 shrink-0 transition-transform duration-500 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </a>
              </ColorRow>
            ))}
          </ul>
        </div>

        {/* Formulaire, en bas */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-4 sm:gap-5">
          <p className={`border-t border-ink pt-4 text-ink/60 ${DA_LABEL}`}>{t.writeUs}</p>
          <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
            <label className="block">
              <span className="sr-only">{t.name}</span>
              <input name="name" type="text" autoComplete="name" required placeholder={t.name} className={FIELD} />
            </label>
            <label className="block">
              <span className="sr-only">{t.phone}</span>
              <input name="phone" type="tel" autoComplete="tel" placeholder={t.phone} className={FIELD} />
            </label>
          </div>
          <label className="block">
            <span className="sr-only">{t.email}</span>
            <input name="email" type="email" autoComplete="email" required placeholder={t.email} className={FIELD} />
          </label>
          <label className="block">
            <span className="sr-only">{t.subject}</span>
            <input name="subject" type="text" placeholder={t.subject} className={FIELD} />
          </label>
          <label className="block">
            <span className="sr-only">{t.message}</span>
            <textarea name="message" required rows={7} placeholder={t.message} className={`${FIELD} min-h-[12rem] resize-y normal-case placeholder:uppercase`} />
          </label>
          <button
            type="submit"
            onMouseEnter={() => onHoverItem?.(t.send.toUpperCase())}
            onMouseLeave={onLeaveItem}
            className={`w-full bg-ink py-5 text-paper transition-opacity hover:opacity-85 active:opacity-70 ${DA_LABEL}`}
          >
            {t.send}
          </button>
          {sent && (
            <p role="status" className={`text-ink/60 ${DA_LABEL}`}>
              {t.sent}
            </p>
          )}
        </form>
    </div>
  );
};
