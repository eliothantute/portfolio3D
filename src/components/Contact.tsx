import React, { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Copy, Check } from 'lucide-react';
import { Language } from '../types';
import { DA_CONTAINER, DA_LABEL } from './da';
import { BandItem, BandList, BandSub, BandSurface, BandTitle } from './Bands';
import { useHoverColor } from './ColorRow';

interface ContactPanelProps {
  lang: Language;
  onHoverItem?: (text: string) => void;
  onLeaveItem?: () => void;
}


// Champs « encadrés » : trait fin, angles droits, texte en capitales mono (JetBrains Mono, comme le bouton et les libellés)
const FIELD =
  'w-full rounded-none border border-ink/30 bg-transparent px-4 py-4 font-ui text-sm uppercase text-ink placeholder:text-ink-muted transition-colors hover:border-ink/60 focus:border-ink focus:outline-none sm:px-5 sm:py-5 sm:text-base';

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

/** Coordonnées, partagées par le formulaire, le pied de page et la page Contact. */
export const EMAIL = 'Eliot.Hantute@gmail.com';
export const PHONE = '+33 7 75 03 68 75';
export const PHONE_TEL = '+33775036875';
export const GITHUB = 'https://github.com/eliothantute';
export const LINKEDIN = 'https://www.linkedin.com/in/eliot-hantute/';

/**
 * Apparition d'un champ quand il arrive à l'écran : fondu, légère montée, flou qui se dissipe,
 * chaque champ un peu après le précédent (`index`). Sans `reveal`, le champ est simplement affiché.
 */
const Appear: React.FC<{ reveal: boolean; index: number; className?: string; children: React.ReactNode }> = ({
  reveal,
  index,
  className,
  children,
}) => {
  const reduced = useReducedMotion();
  if (!reveal || reduced) return <div className={className}>{children}</div>;
  return (
    <motion.div
      initial={{ opacity: 0, y: 28, filter: 'blur(6px)' }}
      whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      viewport={{ once: true, amount: 0.6 }}
      transition={{ duration: 0.9, delay: index * 0.09, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

/**
 * Champ qui se remplit d'une couleur de l'arbre au survol (même effet que le menu : useHoverColor).
 * Le texte et l'indication passent en blanc ou en noir selon la couleur, pour rester lisibles.
 * Sans `enabled`, le champ garde son style habituel.
 */
const HoverFill: React.FC<{ enabled: boolean; children: (fieldClass: string) => React.ReactNode }> = ({ enabled, children }) => {
  const { handlers, textClass, layer, active } = useHoverColor();
  if (!enabled) return <>{children(FIELD)}</>;
  const fieldClass = `${FIELD.replace('text-ink', textClass)} ${active ? 'placeholder:text-current placeholder:opacity-60 border-transparent' : ''}`;
  return (
    <div className="relative isolate" {...handlers}>
      {layer}
      {children(fieldClass)}
    </div>
  );
};

/**
 * Formulaire de contact. Site statique (pas de serveur) : il prépare un e-mail dans la messagerie du visiteur.
 * - `heroType` : libellés et bouton en Space Mono, la police du titre ELIOT LAB (pied de page de l'accueil) ;
 * - `reveal` : les champs apparaissent un par un en arrivant à l'écran.
 */
export const ContactForm: React.FC<{
  lang: Language;
  onHoverItem?: (text: string) => void;
  onLeaveItem?: () => void;
  heroType?: boolean;
  reveal?: boolean;
  /** Les champs se remplissent d'une couleur de l'arbre au survol (effet du menu). */
  colorHover?: boolean;
  /** Trait et intitulé « Écrire un message » au-dessus des champs (masqués en pied de page de l'accueil). */
  heading?: boolean;
}> = ({ lang, onHoverItem, onLeaveItem, heroType = false, reveal = false, colorHover = false, heading = true }) => {
  const t = TEXT[lang === 'fr' ? 'fr' : 'en'];
  const [sent, setSent] = useState(false);
  const label = heroType ? 'font-title text-xs uppercase tracking-label sm:text-sm' : DA_LABEL;

  // « mailto: » + encodeURIComponent permet de pré-remplir l'objet et le corps du message.
  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const get = (key: string) => String(data.get(key) ?? '').trim();
    const body = [get('message'), '', '—', get('name'), get('email'), get('phone')]
      .filter((line, i) => i < 3 || line)
      .join('\n');
    const subject = get('subject') || t.defaultSubject;
    window.location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setSent(true);
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 sm:gap-5">
      {heading && (
        <Appear reveal={reveal} index={0}>
          <p className={`border-t border-ink pt-4 text-ink-muted ${label}`}>{t.writeUs}</p>
        </Appear>
      )}
      <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
        <Appear reveal={reveal} index={1}>
          <label className="block">
            <span className="sr-only">{t.name}</span>
            <HoverFill enabled={colorHover}>{(c) => <input name="name" type="text" autoComplete="name" required placeholder={t.name} className={c} />}</HoverFill>
          </label>
        </Appear>
        <Appear reveal={reveal} index={2}>
          <label className="block">
            <span className="sr-only">{t.phone}</span>
            <HoverFill enabled={colorHover}>{(c) => <input name="phone" type="tel" autoComplete="tel" placeholder={t.phone} className={c} />}</HoverFill>
          </label>
        </Appear>
      </div>
      <Appear reveal={reveal} index={3}>
        <label className="block">
          <span className="sr-only">{t.email}</span>
          <HoverFill enabled={colorHover}>{(c) => <input name="email" type="email" autoComplete="email" required placeholder={t.email} className={c} />}</HoverFill>
        </label>
      </Appear>
      <Appear reveal={reveal} index={4}>
        <label className="block">
          <span className="sr-only">{t.subject}</span>
          <HoverFill enabled={colorHover}>{(c) => <input name="subject" type="text" placeholder={t.subject} className={c} />}</HoverFill>
        </label>
      </Appear>
      <Appear reveal={reveal} index={5}>
        <label className="block">
          <span className="sr-only">{t.message}</span>
          <HoverFill enabled={colorHover}>
            {(c) => <textarea name="message" required rows={7} placeholder={t.message} className={`${c} min-h-[12rem] resize-y normal-case placeholder:uppercase`} />}
          </HoverFill>
        </label>
      </Appear>
      <Appear reveal={reveal} index={6}>
        {heroType ? (
          // Pied de page : barre encadrée que le noir remplit de gauche à droite au survol (ou au focus clavier).
          // Deux couches de texte : noire au repos ; claire, portée par le remplissage, qui se dévoile avec lui
          // (découpe clip-path, pas d'étirement : le texte n'est jamais déformé).
          <button
            type="submit"
            onMouseEnter={() => onHoverItem?.(t.send.toUpperCase())}
            onMouseLeave={onLeaveItem}
            className={`group relative w-full overflow-hidden border border-ink py-5 text-ink outline-none active:opacity-80 ${label}`}
          >
            <span className="inline-flex items-center gap-3">
              {t.send}
              <span aria-hidden="true">→</span>
            </span>
            <span
              aria-hidden="true"
              className="absolute inset-0 flex items-center justify-center bg-ink text-paper transition-[clip-path] duration-700 ease-[cubic-bezier(0.76,0,0.24,1)] [clip-path:inset(0_100%_0_0)] group-hover:[clip-path:inset(0_0_0_0)] group-focus-visible:[clip-path:inset(0_0_0_0)]"
            >
              <span className="inline-flex items-center gap-3">
                {t.send}
                <span className="inline-block translate-x-0 transition-transform duration-700 ease-[cubic-bezier(0.76,0,0.24,1)] group-hover:translate-x-2">→</span>
              </span>
            </span>
          </button>
        ) : (
          <button
            type="submit"
            onMouseEnter={() => onHoverItem?.(t.send.toUpperCase())}
            onMouseLeave={onLeaveItem}
            className={`w-full bg-ink py-5 text-paper transition-opacity hover:opacity-85 active:opacity-70 ${label}`}
          >
            {t.send}
          </button>
        )}
      </Appear>
      {sent && (
        <p role="status" className={`text-ink-muted ${label}`}>
          {t.sent}
        </p>
      )}
    </form>
  );
};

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

  const email = EMAIL;
  const phone = PHONE;
  const phoneTel = PHONE_TEL;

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
          { name: 'LinkedIn', url: LINKEDIN, meta: lang === 'fr' ? 'Parcours' : 'Background' },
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
        <ContactForm lang={lang} onHoverItem={onHoverItem} onLeaveItem={onLeaveItem} />
      </div>
    </>
  );
};
