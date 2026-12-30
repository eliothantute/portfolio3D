import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Link, useLocation } from 'react-router';
import { ArrowUpRight, Moon, Plus, Sun } from 'lucide-react';
import { Language } from '../types';
import { MenuSection } from '../content/siteMenu';
import { DA_CONTAINER, DA_EASE, DA_LABEL } from './da';
import { ROW_TITLE, useHoverColor } from './ColorRow';
import { prefetchPath } from '../routes/pageLoaders';
import { replayIntro } from '../diorama/intro';

/**
 * Effet « couleur de l'arbre » du site sur une ligne du menu (même hook que les listes de projets).
 * Fonction-enfant : elle reçoit les gestionnaires de survol, la classe de couleur et le calque de couleur.
 */
type HoverProps = { handlers: ReturnType<typeof useHoverColor>['handlers']; colorClass: string; layer: React.ReactNode };
const HoverColor: React.FC<{ children: (p: HoverProps) => React.ReactNode }> = ({ children }) => {
  const { handlers, textClass, layer } = useHoverColor();
  return <>{children({ handlers, colorClass: `relative isolate overflow-hidden transition-colors duration-500 ${textClass}`, layer })}</>;
};

const ROW_HEAD =
  'flex w-full items-baseline gap-4 px-3 py-5 text-left font-title text-[clamp(2rem,6vw,4.5rem)] font-bold uppercase leading-[0.95] tracking-title sm:gap-8 sm:py-6';

/**
 * Menu plein écran en accordéon. Chaque rubrique (Offres, Projets, Labo) s'ouvre sur ses sous-pages ;
 * Portrait et Contact sont des liens directs. Une seule rubrique ouverte à la fois.
 *
 * Accordéon : la hauteur du contenu passe de 0 à « auto ». framer-motion sait animer vers `height: auto`
 * (il mesure le contenu), ce que le CSS seul ne sait pas faire.
 */
export const MenuPanel: React.FC<{
  open: boolean;
  onClose: () => void;
  sections: MenuSection[];
  lang: Language;
  /** Réglages (langue, thème) : sur mobile ils quittent la barre du haut et vivent ici, en haut du menu. */
  setLang?: (l: Language) => void;
  theme?: 'light' | 'dark';
  toggleTheme?: () => void;
}> = ({ open, onClose, sections, lang, setLang, theme, toggleTheme }) => {
  const fr = lang === 'fr';
  const { pathname } = useLocation();
  const panelRef = useRef<HTMLDivElement>(null);
  // Par défaut, la rubrique de la page en cours est ouverte
  const current = sections.find((s) => pathname === s.to || s.children?.some((c) => pathname === c.to));
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setExpanded(current?.children ? current.id : null);
    panelRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    // Bloque le défilement de la page derrière le menu
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={panelRef}
          id="site-menu"
          role="dialog"
          aria-modal="true"
          aria-label={fr ? 'Menu' : 'Menu'}
          tabIndex={-1}
          data-lenis-prevent
          // Rideau : le panneau se déroule du haut vers le bas, et remonte à la fermeture
          initial={{ clipPath: 'inset(0 0 100% 0)' }}
          animate={{ clipPath: 'inset(0 0 0% 0)' }}
          exit={{ clipPath: 'inset(0 0 100% 0)' }}
          transition={{ duration: 0.7, ease: DA_EASE }}
          className="fixed inset-0 z-40 overflow-y-auto bg-paper pb-16 pt-24 text-ink outline-none sm:pt-28"
        >
          <nav className={DA_CONTAINER} aria-label={fr ? 'Pages du site' : 'Site pages'}>
            {/* Réglages, mobile seulement (sur ordinateur ils restent dans la barre du haut) */}
            {(setLang || toggleTheme) && (
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.2, ease: DA_EASE }}
                className={`mb-5 flex items-center justify-between gap-4 sm:hidden ${DA_LABEL}`}
              >
                {setLang && (
                  <button
                    type="button"
                    onClick={() => setLang(fr ? 'en' : 'fr')}
                    aria-label={fr ? 'FR / EN — Switch to English' : 'FR / EN — Passer en français'}
                    className="flex min-h-11 items-center gap-1 rounded-full border border-ink/25 px-5"
                  >
                    <span className={fr ? '' : 'opacity-60'}>FR</span>
                    <span className="opacity-40">/</span>
                    <span className={fr ? 'opacity-60' : ''}>EN</span>
                  </button>
                )}
                {toggleTheme && (
                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="flex min-h-11 items-center gap-2 rounded-full border border-ink/25 px-5"
                  >
                    {/* le thème « dark » est le bureau de jour (beige) : le bouton propose donc l'autre, la nuit ; et inversement */}
                    {theme === 'dark' ? <Moon className="h-4 w-4" aria-hidden="true" /> : <Sun className="h-4 w-4" aria-hidden="true" />}
                    {theme === 'dark' ? (fr ? 'Mode nuit' : 'Dark mode') : fr ? 'Mode jour' : 'Light mode'}
                  </button>
                )}
              </motion.div>
            )}
            {/* retour à l'entrée du site : le diorama 3D (même lien que dans le hero) */}
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2, ease: DA_EASE }}
              className="mb-4"
            >
              <button
                type="button"
                onClick={() => { onClose(); replayIntro(); }}
                className={`flex min-h-11 items-center gap-2 underline-offset-[6px] hover:underline ${DA_LABEL}`}
              >
                {fr ? '↺ Revoir le bureau en 3D' : '↺ Back to the 3D desk'}
              </button>
            </motion.div>
            <ul className="border-b border-line">
              {sections.map((s, i) => {
                const isOpen = expanded === s.id;
                const isCurrent = current?.id === s.id;
                return (
                  <motion.li
                    key={s.id}
                    initial={{ opacity: 0, y: 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, delay: 0.25 + i * 0.06, ease: DA_EASE }}
                    className="border-t border-line"
                  >
                    {s.children ? (
                      <HoverColor>
                        {(h) => (
                          <button
                            type="button"
                            aria-expanded={isOpen}
                            aria-controls={`menu-${s.id}`}
                            onClick={() => setExpanded(isOpen ? null : s.id)}
                            onPointerEnter={() => prefetchPath(s.to)}
                            {...h.handlers}
                            className={`group ${ROW_HEAD} ${h.colorClass}`}
                          >
                            {h.layer}
                            <span className={`shrink-0 opacity-65 ${DA_LABEL}`}>{s.num}</span>
                            <span className={`flex-1 ${isCurrent ? 'underline decoration-2 underline-offset-[0.12em]' : ''}`}>{s.label}</span>
                            {/* Le + tourne en × quand la rubrique est ouverte */}
                            <Plus
                              className={`h-6 w-6 shrink-0 self-center transition-transform duration-500 sm:h-8 sm:w-8 ${isOpen ? 'rotate-45' : ''}`}
                              aria-hidden="true"
                            />
                          </button>
                        )}
                      </HoverColor>
                    ) : (
                      <HoverColor>
                        {(h) => (
                          <Link
                            to={s.to}
                            onClick={onClose}
                            onPointerEnter={() => prefetchPath(s.to)}
                            {...h.handlers}
                            onFocus={() => {
                              h.handlers.onFocus();
                              prefetchPath(s.to);
                            }}
                            className={`group ${ROW_HEAD} ${h.colorClass}`}
                          >
                            {h.layer}
                            <span className={`shrink-0 opacity-65 ${DA_LABEL}`}>{s.num}</span>
                            <span className={`flex-1 ${isCurrent ? 'underline decoration-2 underline-offset-[0.12em]' : ''}`}>{s.label}</span>
                            <ArrowUpRight
                              className="h-6 w-6 shrink-0 self-center transition-transform duration-500 group-hover:-translate-y-1 group-hover:translate-x-1 sm:h-8 sm:w-8"
                              aria-hidden="true"
                            />
                          </Link>
                        )}
                      </HoverColor>
                    )}

                    <AnimatePresence initial={false}>
                      {s.children && isOpen && (
                        <motion.div
                          id={`menu-${s.id}`}
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.5, ease: DA_EASE }}
                          className="overflow-hidden"
                        >
                          <ul className="grid gap-x-8 pb-8 sm:grid-cols-2 sm:pl-[calc(2rem+3ch)] lg:grid-cols-3">
                            {/* Premier lien : la page de la rubrique */}
                            <li className="border-t border-line sm:col-span-full">
                              <HoverColor>
                                {(h) => (
                                  <Link
                                    to={s.to}
                                    onClick={onClose}
                                    onPointerEnter={() => prefetchPath(s.to)}
                                    {...h.handlers}
                                    onFocus={() => {
                                      h.handlers.onFocus();
                                      prefetchPath(s.to);
                                    }}
                                    className={`group flex items-center justify-between gap-4 px-2 py-3 ${DA_LABEL} ${h.colorClass}`}
                                  >
                                    {h.layer}
                                    {fr ? `Voir la page ${s.label}` : `Open ${s.label}`}
                                    <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
                                  </Link>
                                )}
                              </HoverColor>
                            </li>
                            {s.children.map((c) => (
                              <li key={c.to} className="border-t border-line">
                                <HoverColor>
                                  {(h) => (
                                    <Link
                                      to={c.to}
                                      onClick={onClose}
                                      onPointerEnter={() => prefetchPath(c.to)}
                                      {...h.handlers}
                                      onFocus={() => {
                                        h.handlers.onFocus();
                                        prefetchPath(c.to);
                                      }}
                                      aria-current={pathname === c.to ? 'page' : undefined}
                                      className={`group flex items-center justify-between gap-4 px-2 py-3 ${ROW_TITLE} ${h.colorClass} aria-[current=page]:underline aria-[current=page]:underline-offset-4`}
                                    >
                                      {h.layer}
                                      <span className="min-w-0 truncate">{c.label}</span>
                                      <ArrowUpRight className="h-4 w-4 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
                                    </Link>
                                  )}
                                </HoverColor>
                              </li>
                            ))}
                          </ul>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.li>
                );
              })}
            </ul>

          </nav>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
