import React, { useRef } from 'react';
import { Link } from 'react-router';
import { motion, useReducedMotion, useScroll } from 'framer-motion';
import { ChefHat, Code2, Compass, Music, PenTool, Wrench, type LucideIcon } from 'lucide-react';
import { Language, Project } from '../types';
import { contentFor } from '../content/projets';
import { HIDDEN_FROM_SELECTION } from '../content/siteMenu';
import { DA_CONTAINER, DA_EASE } from './da';
import { Reveal } from './ScrollReveal';
import { CountUp } from './CountUp';
import ProjectArtwork from './ProjectArtwork';

/** Apparition d'un visuel : il monte et se dévoile à l'arrivée à l'écran (immédiat avec « réduire les animations »). */
const pop = (reduced: boolean, delay = 0) => ({
  initial: reduced ? false : { opacity: 0, y: 28, scale: 0.96 },
  whileInView: { opacity: 1, y: 0, scale: 1 },
  viewport: { once: true, amount: 0.3 },
  transition: { duration: 0.8, delay, ease: DA_EASE },
});

/** Chapitre 1 : les trois vies, en trois pastilles (faits du parcours, aucune image inventée). */
const JourneyVisual: React.FC<{ fr: boolean }> = ({ fr }) => {
  const reduced = !!useReducedMotion();
  const steps: { icon: LucideIcon; big: string; small: string }[] = [
    { icon: Music, big: fr ? 'Musique' : 'Music', small: fr ? 'depuis 2018' : 'since 2018' },
    { icon: ChefHat, big: fr ? 'Cuisine' : 'Kitchen', small: fr ? 'chef de ramen' : 'ramen chef' },
    { icon: Code2, big: 'Code', small: fr ? 'aujourd’hui' : 'today' },
  ];
  return (
    <ol className="grid grid-cols-3 gap-2.5 sm:gap-3">
      {steps.map(({ icon: Icon, big, small }, i) => (
        <motion.li
          key={big}
          {...pop(reduced, i * 0.12)}
          className="flex aspect-[3/4] flex-col justify-between rounded-card bg-ink/[0.06] p-3.5 sm:p-5"
        >
          <Icon className="h-7 w-7 sm:h-9 sm:w-9" strokeWidth={1.25} aria-hidden="true" />
          <div>
            <span className="block font-title text-base font-bold uppercase leading-none tracking-title sm:text-xl">{big}</span>
            <span className="mt-1.5 block font-ui text-[10px] uppercase tracking-label text-ink/60 sm:text-label">{small}</span>
          </div>
        </motion.li>
      ))}
    </ol>
  );
};

/** Chapitre 2 : trois projets en vignettes verticales (images fixes : les vidéos 16:10 y seraient rognées), cliquables. */
const WorkVisual: React.FC<{ projects: Project[] }> = ({ projects }) => {
  const reduced = !!useReducedMotion();
  const picks = ['elora', 'spirit-of-siam', 'le-7-5-club'].flatMap((id) => projects.find((p) => p.id === id) ?? []);
  // décalage vertical en escalier, pour casser l'alignement
  const stagger = ['translate-y-5', '', 'translate-y-9'];
  return (
    <ul className="grid grid-cols-3 gap-2.5 pb-9 sm:gap-3">
      {picks.map((p, i) => (
        <motion.li key={p.id} {...pop(reduced, i * 0.12)} className={`aspect-[4/5] ${stagger[i]}`}>
          <Link to={`/projets/${p.id}`} aria-label={p.title} className="relative block h-full w-full overflow-hidden rounded-card bg-line">
            <ProjectArtwork project={p} mode="card" className="h-full w-full object-cover" />
          </Link>
        </motion.li>
      ))}
    </ul>
  );
};

/** Chapitre 3 : la boîte à outils, en pastilles qui apparaissent en cascade. */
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
 * à mesure qu'on défile (Reveal), accompagnée d'un visuel (dessous sur téléphone, à côté dès 768 px, en alternance).
 * Avec « réduire les animations », le texte est affiché en entier.
 */
const Chapter: React.FC<{ icon: LucideIcon; question: string; text: string; visual: React.ReactNode; flip?: boolean }> = ({
  icon: Icon,
  question,
  text,
  visual,
  flip,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  // la réponse s'écrit pendant que le chapitre monte du bas de l'écran vers son milieu
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.88', 'end 0.5'] });
  return (
    <div ref={ref} className="grid gap-8 md:grid-cols-2 md:items-center md:gap-16">
      <div className={`flex flex-col gap-5 sm:gap-6 ${flip ? 'md:order-2' : ''}`}>
        <div className="flex items-center gap-3.5">
          <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-ink/25 text-ink">
            <Icon className="h-5 w-5" strokeWidth={1.5} />
          </span>
          <h3 className="font-ui text-label uppercase tracking-label text-ink/70 sm:text-xs">{question}</h3>
        </div>
        <p className="max-w-[22ch] font-accent text-[clamp(1.75rem,6.8vw,3.1rem)] font-light italic leading-[1.14] sm:max-w-[26ch]">
          {reduced ? text : <Reveal text={text} progress={scrollYProgress} range={[0, 1]} write />}
        </p>
      </div>
      <div className={flip ? 'md:order-1' : ''}>{visual}</div>
    </div>
  );
};

/**
 * « En bref » raconté en trois chapitres (d'où je viens, ce que je fais, avec quoi), chacun avec son visuel, puis les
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
  const chapters: { icon: LucideIcon; question: string; text: string; visual: React.ReactNode }[] = fr
    ? [
        {
          icon: Compass,
          question: 'D’où je viens ?',
          text: 'Musique depuis 2018 : producteur electro, DJ, sound designer. Cinq ans de cuisine, chef de ramen. Aujourd’hui développeur front-end autodidacte : OpenClassrooms, tutoriels et pratique.',
          visual: <JourneyVisual fr />,
        },
        {
          icon: PenTool,
          question: 'Que fais-je ?',
          text: 'Sites et interfaces web sur mesure : direction visuelle, intégration fidèle au pixel, animation et 3D quand elle sert le propos.',
          visual: <WorkVisual projects={projects} />,
        },
        { icon: Wrench, question: 'Avec quoi ?', text: 'React, Next.js, TypeScript, Tailwind, GSAP, Three.js, GLSL.', visual: <StackVisual /> },
      ]
    : [
        {
          icon: Compass,
          question: 'Where from?',
          text: 'Music since 2018: electro producer, DJ, sound designer. Five years in kitchens, as a ramen chef. Today a self-taught front-end developer: OpenClassrooms, tutorials and practice.',
          visual: <JourneyVisual fr={false} />,
        },
        {
          icon: PenTool,
          question: 'What do I do?',
          text: 'Custom websites and interfaces: art direction, pixel-perfect integration, animation and 3D when it serves the idea.',
          visual: <WorkVisual projects={projects} />,
        },
        { icon: Wrench, question: 'With what?', text: 'React, Next.js, TypeScript, Tailwind, GSAP, Three.js, GLSL.', visual: <StackVisual /> },
      ];
  return (
    <section aria-labelledby="home-about-title" className="relative z-10 bg-paper pb-section pt-8 text-ink sm:pt-12">
      <div className={DA_CONTAINER}>
        {/* titre de la section : masqué à l'écran (l'histoire se suffit), conservé pour les lecteurs d'écran */}
        <h2 id="home-about-title" className="sr-only">
          {fr ? 'En bref' : 'In short'}
        </h2>
        <div className="flex flex-col gap-24 sm:gap-32">
          {chapters.map((c, i) => (
            <Chapter key={c.question} {...c} flip={i % 2 === 1} />
          ))}
        </div>
        {/* conclusion : les chiffres vérifiables (sites réellement en ligne, dont combien pour des clients), qui gonflent de 0 à leur valeur */}
        <ul className="mt-24 flex gap-10 border-t border-ink pt-10 sm:mt-32 sm:gap-20">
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
