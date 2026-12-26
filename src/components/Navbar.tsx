import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Link, useLocation } from 'react-router';
import { Sun, Moon } from 'lucide-react';
import { Language, Project, Theme } from '../types';
import { buildMenu } from '../content/siteMenu';
import { MenuPanel } from './MenuPanel';
import { DA_LABEL } from './da';
import { prefetchPath } from '../routes/pageLoaders';
import { replayIntro } from '../diorama/intro';
interface NavbarProps {
  lang: Language;
  setLang: (lang: Language) => void;
  theme: Theme;
  toggleTheme: () => void;
  projects: Project[];
  onHoverItem?: (text: string) => void;
  onLeaveItem?: () => void;
}

/**
 * Barre de navigation simple, dans la typo du site : logo à gauche ; langue, thème, Contact et Menu à droite.
 * Le bouton Menu ouvre le menu accordéon plein écran (MenuPanel) qui donne accès à toutes les pages.
 */
export const Navbar: React.FC<NavbarProps> = ({ lang, setLang, theme, toggleTheme, projects, onHoverItem, onLeaveItem }) => {
  const fr = lang === 'fr';
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  // Barre au-dessus d'une section qui n'est pas blanche (marquée data-nav-clear) : ni fond, ni cadre
  const [overScene, setOverScene] = useState(false);
  // Ton de cette section (attribut data-nav-tone) : texte blanc sur une scène sombre
  const [sceneTone, setSceneTone] = useState<'light' | 'dark'>('light');
  const [scrollProgress, setScrollProgress] = useState(0);
  const sections = useMemo(() => buildMenu(lang, projects), [lang, projects]);

  // Ferme le menu à chaque changement de page
  useEffect(() => setMenuOpen(false), [pathname]);

  // Le bouton « Menu + » du hero ouvre le menu de la navbar
  useEffect(() => {
    const open = () => setMenuOpen(true);
    window.addEventListener('eliotlab:open-menu', open);
    return () => window.removeEventListener('eliotlab:open-menu', open);
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 40);
      // Une section marquée data-nav-clear passe-t-elle sous la barre (64 px du haut) ?
      const scene = Array.from(document.querySelectorAll<HTMLElement>('[data-nav-clear]')).find((el) => {
        const r = el.getBoundingClientRect();
        return r.top < 64 && r.bottom > 0;
      });
      setOverScene(Boolean(scene));
      setSceneTone(scene?.dataset.navTone === 'dark' ? 'dark' : 'light');
      const doc = document.documentElement;
      const scrollable = doc.scrollHeight - doc.clientHeight;
      setScrollProgress(scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0);
    };
    handleScroll();
    // Les pages se chargent à la demande : on revérifie peu après le changement de page
    const timers = [150, 600, 1500].map((ms) => window.setTimeout(handleScroll, ms));
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll);
    return () => {
      timers.forEach(window.clearTimeout);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
    };
  }, [pathname]);

  // Fond « papier » dès qu'on défile (lisibilité sur le contenu), sans bordure ; transparent sur le haut de page,
  // menu ouvert, et au-dessus des sections qui ne sont pas blanches (expériences du Labo)
  const solid = scrolled && !menuOpen && !overScene;
  // Sans fond sur une scène sombre : texte blanc pour rester lisible
  const inverted = overScene && sceneTone === 'dark' && !menuOpen;
  const hover = (text: string) => () => onHoverItem?.(text);
  const ITEM = `transition-opacity hover:opacity-60 ${DA_LABEL}`;

  return (
    <>
      {/* Barre de progression de lecture, liée au scroll global */}
      <div data-site-nav className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[2px] bg-transparent">
        <motion.div className="h-full bg-emerald-500" style={{ width: `${scrollProgress * 100}%` }} />
      </div>

      <header
        data-site-nav
        className={`fixed inset-x-0 top-0 z-50 transition-colors duration-500 ${
          solid ? 'bg-paper/85 backdrop-blur-md' : 'bg-transparent'
        } ${inverted ? 'text-white' : 'text-ink'}`}
      >
        <div className="mx-auto flex h-14 w-full max-w-[1440px] items-center justify-between gap-4 px-4 sm:h-16 sm:px-6 lg:px-10">
          <Link
            to="/"
            aria-label={fr ? 'Eliot Lab — accueil' : 'Eliot Lab — home'}
            onClick={(e) => {
              // le logo ramène au diorama (l'entrée du portfolio)
              e.preventDefault();
              replayIntro();
            }}
            onMouseEnter={() => {
              hover('ACCUEIL')();
              prefetchPath('/');
            }}
            onMouseLeave={onLeaveItem}
            className="flex shrink-0 items-center gap-2 font-title text-sm font-bold uppercase tracking-title transition-opacity hover:opacity-70 sm:text-base"
          >
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" aria-hidden="true" />
            Eliot Lab
          </Link>

          <div className="flex items-center gap-3 min-[400px]:gap-4 sm:gap-7">
            {/* Emplacement du lecteur audio (rendu par AudioPlayer via un portail) */}
            <div id="nav-audio" className="flex" />
            <button
              type="button"
              onClick={() => setLang(fr ? 'en' : 'fr')}
              onMouseEnter={hover('LANG')}
              onMouseLeave={onLeaveItem}
              aria-label={fr ? 'Switch to English' : 'Passer en français'}
              className={`whitespace-nowrap ${ITEM}`}
            >
              <span className={fr ? '' : 'opacity-40'}>FR</span>
              <span className="opacity-40"> / </span>
              <span className={fr ? 'opacity-40' : ''}>EN</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              onMouseEnter={hover(theme === 'dark' ? (fr ? 'MODE NUIT' : 'DARK MODE') : fr ? 'MODE JOUR' : 'LIGHT MODE')}
              onMouseLeave={onLeaveItem}
              aria-label={fr ? 'Changer de thème' : 'Toggle theme'}
              className="flex h-8 w-8 items-center justify-center transition-opacity hover:opacity-60"
            >
              {/* le thème « dark » est le bureau de jour (beige) : le bouton propose donc l'autre, la nuit (lune) ; et inversement */}
              {theme === 'dark' ? <Moon className="h-4 w-4" aria-hidden="true" /> : <Sun className="h-4 w-4" aria-hidden="true" />}
            </button>

            <Link
              to="/contact"
              onMouseEnter={() => {
                hover('CONTACT')();
                prefetchPath('/contact');
              }}
              onMouseLeave={onLeaveItem}
              className={`hidden sm:inline ${ITEM}`}
            >
              Contact
            </Link>

            {/* Menu : deux traits qui se croisent en × quand le menu est ouvert */}
            <button
              type="button"
              aria-expanded={menuOpen}
              aria-controls="site-menu"
              aria-label={menuOpen ? (fr ? 'Fermer le menu' : 'Close menu') : 'Menu'}
              onClick={() => setMenuOpen((o) => !o)}
              onMouseEnter={hover('MENU')}
              onMouseLeave={onLeaveItem}
              className={`group flex min-h-11 items-center gap-3 ${DA_LABEL}`}
            >
              {/* très petits écrans (360 px) : on garde les deux traits seuls, sinon la barre déborde */}
              <span className="transition-opacity group-hover:opacity-60 max-[380px]:hidden">{menuOpen ? (fr ? 'Fermer' : 'Close') : 'Menu'}</span>
              <span className="relative block h-3 w-6" aria-hidden="true">
                <span
                  className={`absolute left-0 h-px w-full bg-current transition-transform duration-500 ${
                    menuOpen ? 'top-1/2 rotate-45' : 'top-0.5 group-hover:-translate-y-px'
                  }`}
                />
                <span
                  className={`absolute left-0 h-px w-full bg-current transition-transform duration-500 ${
                    menuOpen ? 'top-1/2 -rotate-45' : 'bottom-0.5 group-hover:translate-y-px'
                  }`}
                />
              </span>
            </button>
          </div>
        </div>
      </header>

      <MenuPanel open={menuOpen} onClose={() => setMenuOpen(false)} sections={sections} lang={lang} />
    </>
  );
};
