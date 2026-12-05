import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { Language } from '../types';
import { DA_CONTAINER, DA_LABEL } from './da';
import { BandItem, BandList, BandSub, BandSurface, BandTitle } from './Bands';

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
 * Bloc contact : coordonnées directes en bandes (copier l'e-mail, appeler, copier le numéro, réseaux),
 * puis le formulaire. Affiché sur la page /contact.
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
    <>
      {/* Contacts directs, présentés comme les offres : bandes grises en cascade, couleur de l'arbre au survol */}
      <BandList>
        <BandItem index={0}>
          <BandSurface onEnter={() => onHoverItem?.('COPIER EMAIL')} onLeave={onLeaveItem}>
            {({ handlers, className, layer }) => (
              <button
                type="button"
                {...handlers}
                onClick={handleCopyEmail}
                aria-label={copiedEmail ? t.emailCopied : t.copyEmail}
                className={`w-full ${className}`}
              >
                {layer}
                <BandSub>
                  <span aria-live="polite">{copiedEmail ? `${t.emailCopied} ✓` : t.copyEmail}</span>
                </BandSub>
                <BandTitle text={email} small />
              </button>
            )}
          </BandSurface>
        </BandItem>

        <BandItem index={1}>
          <BandSurface onEnter={() => onHoverItem?.('APPELER')} onLeave={onLeaveItem}>
            {({ handlers, className, layer }) => (
              <div {...handlers} className={className}>
                {layer}
                <BandSub>
                  <span aria-live="polite">{copiedPhone ? t.phoneCopied : t.call}</span>
                </BandSub>
                {/* Lien « étiré » : son ::after couvre toute la bande, qui devient cliquable pour appeler */}
                <a href={`tel:${phoneTel}`} className="outline-none after:absolute after:inset-0 after:content-['']">
                  <BandTitle text={phone} />
                </a>
                {/* Copier le numéro : posé au-dessus du lien étiré */}
                <button
                  type="button"
                  onClick={handleCopyPhone}
                  title={t.copyPhone}
                  aria-label={t.copyPhone}
                  className="absolute right-2 top-2 z-10 flex h-10 w-10 items-center justify-center transition-opacity hover:opacity-60 sm:right-4 sm:top-4"
                >
                  {copiedPhone ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                </button>
              </div>
            )}
          </BandSurface>
        </BandItem>

        {[
          { name: 'GitHub', url: 'https://github.com/eliothantute', meta: lang === 'fr' ? 'Code & projets' : 'Code & projects' },
          { name: 'LinkedIn', url: 'https://www.linkedin.com/in/eliot-hantute/', meta: lang === 'fr' ? 'Parcours' : 'Background' },
        ].map((soc, i) => (
          <BandItem key={soc.name} index={i + 2}>
            <BandSurface onEnter={() => onHoverItem?.(soc.name.toUpperCase())} onLeave={onLeaveItem}>
              {({ handlers, className, layer }) => (
                <a href={soc.url} target="_blank" rel="noreferrer" {...handlers} className={className}>
                  {layer}
                  <BandSub>{soc.meta}</BandSub>
                  <BandTitle text={soc.name} />
                </a>
              )}
            </BandSurface>
          </BandItem>
        ))}
      </BandList>

      <div className={`${DA_CONTAINER} mt-16 sm:mt-24`}>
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
    </>
  );
};
