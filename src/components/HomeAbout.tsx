import React, { useRef } from 'react';
import { Link } from 'react-router';
import { motion, useReducedMotion, useScroll } from 'framer-motion';
import { Compass, PenTool, Wrench, type LucideIcon } from 'lucide-react';
import { Language, Project } from '../types';
import { contentFor } from '../content/projets';
import { HIDDEN_FROM_SELECTION } from '../content/siteMenu';
import { DA_CONTAINER, DA_EASE } from './da';
import { Reveal } from './ScrollReveal';
import { CountUp } from './CountUp';

/** Apparition d'un visuel : il monte et se dévoile à l'arrivée à l'écran (immédiat avec « réduire les animations »). */
const pop = (reduced: boolean, delay = 0) => ({
  initial: reduced ? false : { opacity: 0, y: 28, scale: 0.96 },
  whileInView: { opacity: 1, y: 0, scale: 1 },
  viewport: { once: true, amount: 0.3 },
  transition: { duration: 0.8, delay, ease: DA_EASE },
});

/** Dernier chapitre : la boîte à outils, en pastilles qui apparaissent en cascade. */
const STACK = ['React', 'Next.js', 'TypeScript', 'Tailwind', 'GSAP', 'Three.js', 'GLSL'];
const StackVisual: React.FC = () => {
  const reduced = !!useReducedMotion();
  return (
    <ul className="flex flex-wrap gap-2 sm:gap-2.5">
      {STACK.map((t, i) => (
        <motion.li
          key={t}
          {...pop(reduced, i * 0.06)}
          className="rounded-full border border-ink/25 px-4 py-2.5 font-title text-sm font-bold tracking-title sm:px-5 sm:py-3 sm:text-base"
        >
          {t}
        </motion.li>
      ))}
    </ul>
  );
};

/**
 * Un chapitre de l'histoire : une icône et une question, puis la réponse en grand, qui « s'écrit » lettre après lettre
 * à mesure qu'on défile (Reveal). Chaque chapitre occupe presque un écran, texte centré : la page respire, un chapitre
 * à la fois. Avec « réduire les animations », le texte est affiché en entier.
 */
const Chapter: React.FC<{ icon: LucideIcon; question: string; text: string; extra?: React.ReactNode }> = ({ icon: Icon, question, text, extra }) => {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  // la réponse s'écrit pendant que le texte lui-même monte du bas de l'écran vers son milieu
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.85', 'end 0.5'] });
  return (
    <div className="flex min-h-[78svh] items-center sm:min-h-[85svh]">
      <div ref={ref} className="flex flex-col gap-6 sm:gap-8">
        <div className="flex items-center gap-3.5">
          <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-ink/25 text-ink">
            <Icon className="h-5 w-5" strokeWidth={1.5} />
          </span>
          <h3 className="font-ui text-label uppercase tracking-label text-ink/70 sm:text-xs">{question}</h3>
        </div>
        <p className="max-w-[22ch] font-accent text-[clamp(1.875rem,7.2vw,3.5rem)] font-light italic leading-[1.14] sm:max-w-[28ch]">
          {reduced ? text : <Reveal text={text} progress={scrollYProgress} range={[0, 1]} write />}
        </p>
        {extra}
      </div>
    </div>
  );
};

/**
 * « En bref » raconté en trois chapitres (d'où je viens, ce que je fais, avec quoi), un par écran, puis les
 * chiffres en conclusion : ils comptent de 0 à leur valeur en gonflant. Uniquement des faits déjà publiés sur le site
 * (pages Offres et Projets) ; aucun statut de disponibilité tant qu'il n'est pas décidé.
 */
export const HomeAbout: React.FC<{ lang: Language; projects: Project[] }> = ({ lang, projects }) => {
  const fr = lang === 'fr';
  // Chiffres calculés depuis les données du site (jamais écrits à la main) : un projet compte s'il a un site en ligne.
  const live = projects.filter((p) => p.liveUrl && contentFor(p.id) && !HIDDEN_FROM_SELECTION.includes(p.id));
  const clients = live.filter((p) => contentFor(p.id)?.kind === 'client').length;
  const stats = [
    { n: live.length, label: fr ? 'projets en ligne' : 'projects online' },
    ...(clients > 0 ? [{ n: clients, label: fr ? (clients > 1 ? 'projets clients' : 'projet client') : clients > 1 ? 'client projects' : 'client project' }] : []),
  ];
  // l'ordre raconte une histoire : d'où je viens → ce que j'en fais → avec quels outils
  const chapters: { icon: LucideIcon; question: string; text: string; extra?: React.ReactNode }[] = fr
    ? [
        {
          icon: Compass,
          question: 'D’où je viens ?',
          text: 'Musique depuis 2018 : producteur electro, DJ, sound designer. Cinq ans de cuisine, chef de ramen. Aujourd’hui développeur front-end autodidacte : OpenClassrooms, tutoriels et pratique.',
        },
        {
          icon: PenTool,
          question: 'Que fais-je ?',
          text: 'Sites et interfaces web sur mesure : direction visuelle, intégration fidèle au pixel, animation et 3D quand elle sert le propos.',
        },
        { icon: Wrench, question: 'Avec quoi ?', text: 'React, Next.js, TypeScript, Tailwind, GSAP, Three.js, GLSL.', extra: <StackVisual /> },
      ]
    : [
        {
          icon: Compass,
          question: 'Where from?',
          text: 'Music since 2018: electro producer, DJ, sound designer. Five years in kitchens, as a ramen chef. Today a self-taught front-end developer: OpenClassrooms, tutorials and practice.',
        },
        {
          icon: PenTool,
          question: 'What do I do?',
          text: 'Custom websites and interfaces: art direction, pixel-perfect integration, animation and 3D when it serves the idea.',
        },
        { icon: Wrench, question: 'With what?', text: 'React, Next.js, TypeScript, Tailwind, GSAP, Three.js, GLSL.', extra: <StackVisual /> },
      ];
  return (
    <section aria-labelledby="home-about-title" className="relative z-10 bg-paper pb-section pt-8 text-ink sm:pt-12">
      <div className={DA_CONTAINER}>
        {/* titre de la section : masqué à l'écran (l'histoire se suffit), conservé pour les lecteurs d'écran */}
        <h2 id="home-about-title" className="sr-only">
          {fr ? 'En bref' : 'In short'}
        </h2>
        <div>
          {chapters.map((c) => (
            <Chapter key={c.question} {...c} />
          ))}
        </div>
        {/* conclusion : les chiffres vérifiables (sites réellement en ligne, dont combien pour des clients), qui gonflent de 0 à leur valeur */}
        <ul className="mt-12 flex gap-10 border-t border-ink pt-12 sm:mt-20 sm:gap-20">
          {stats.map((st) => (
            <li key={st.label}>
              <CountUp to={st.n} className="font-title text-[clamp(4.5rem,17vw,9rem)] font-bold leading-[0.9] tracking-title" />
              <span className="mt-3 block font-ui text-label uppercase tracking-label text-ink/60 sm:text-xs">{st.label}</span>
            </li>
          ))}
        </ul>
        <Link to="/offres" className="mt-12 inline-block font-ui text-label uppercase tracking-label underline-offset-[6px] hover:underline sm:text-xs">
          {fr ? 'Voir mes offres →' : 'See my services →'}
        </Link>
      </div>
    </section>
  );
};
