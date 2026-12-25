import React, { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ArrowUpRight } from 'lucide-react';
import { Language, Project } from '../types';
import { DA_CONTAINER } from './da';
import { ProjectMedia } from './ProjectCardGrid';
import { SELECTED } from '../content/siteMenu';
import { KIND_LABELS, contentFor } from '../content/projets';
import { prefetchPath } from '../routes/pageLoaders';

/** Projets phares de l'accueil, dans l'ordre d'affichage (les autres de SELECTED vont dans la liste compacte). */
const FEATURED = ['elora', 'spirit-of-siam', 'le-7-5-club', 'chouquette'];

const TEXT = {
  fr: { featured: 'Projets phares', others: 'Autres projets', all: 'Tous les projets', caseStudy: 'Étude de cas', site: 'Voir le site', preview: 'Aperçu du site', role: 'Rôle', stack: 'Outils', status: 'Statut', goal: 'Objectif' },
  en: { featured: 'Featured work', others: 'More projects', all: 'All projects', caseStudy: 'Case study', site: 'Visit the site', preview: 'Site preview', role: 'Role', stack: 'Tools', status: 'Status', goal: 'Goal' },
} as const;

const pad = (i: number) => String(i + 1).padStart(2, '0');
const host = (url?: string) => {
  try {
    return url ? new URL(url).host.replace(/^www\./, '') + new URL(url).pathname.replace(/\/$/, '') : '';
  } catch {
    return '';
  }
};
/**
 * Type de projet (client, proposition…), statut et outils, tels qu'écrits dans les données : un recruteur sait ce
 * qu'il regarde. Le type est omis quand le statut le dit déjà (« Projet client en ligne »).
 */
const metaLine = (p: Project) => {
  const kind = contentFor(p.id)?.kind;
  const label = kind ? KIND_LABELS[kind] : '';
  const showKind = label && !p.status.toLowerCase().includes(label.toLowerCase());
  return [showKind && label, p.status, p.stack.slice(0, 3).join(' · ')].filter(Boolean).join(' · ');
};

/** Cadre d'écran (bord sombre, barre d'adresse) : l'écran du MacBook de l'intro. */
const Screen: React.FC<{ url?: string; children: React.ReactNode; compact?: boolean }> = ({ url, children, compact }) => (
  <div className={`bg-[#0f1012] shadow-[0_40px_80px_-40px_rgba(0,0,0,0.55)] ${compact ? 'rounded-xl p-2 pb-3' : 'rounded-[20px] p-3.5 pb-5'}`}>
    {!compact && (
      <div className="flex items-center gap-1.5 px-1 pb-2.5">
        {[0, 1, 2].map((i) => (
          <span key={i} className="h-2 w-2 rounded-full bg-[#2c2d31]" />
        ))}
        {url && <span className="ml-2.5 truncate font-ui text-[10px] tracking-wider text-[#8a8a90]">{url}</span>}
      </div>
    )}
    <div className="relative aspect-[16/10] overflow-hidden rounded-md bg-[#1b1c20]">{children}</div>
  </div>
);

/**
 * Accueil, section Projets « écran » (pensée pour les recruteurs : voir un projet et ouvrir le site en quelques
 * secondes, sans défilement imposé).
 * - Les projets phares en grand : nom, phrase, type et statut, et deux actions (étude de cas, site en ligne).
 * - Sur ordinateur, un grand écran fixe à droite montre le projet survolé (ses vidéos ou photos animées) et sa fiche.
 * - Les autres projets en liste compacte, avec leur lien direct ; « Tous les projets » mène à la page Projets.
 * - Sur téléphone, chaque projet phare a sa miniature (pas de survol).
 */
export const HomeProjectsIndex: React.FC<{
  lang: Language;
  projects: Project[];
  onHoverItem?: (text: string) => void;
  onLeaveItem?: () => void;
}> = ({ lang, projects, onHoverItem, onLeaveItem }) => {
  const t = TEXT[lang === 'fr' ? 'fr' : 'en'];
  const byId = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const featured = FEATURED.flatMap((id) => byId.get(id) ?? []);
  const others = SELECTED.filter((id) => !FEATURED.includes(id)).flatMap((id) => byId.get(id) ?? []);
  const [active, setActive] = useState(0);
  const current = featured[active];

  const enter = (i: number, p: Project) => {
    setActive(i);
    prefetchPath(`/projets/${p.id}`);
    onHoverItem?.(p.title.toUpperCase());
  };

  return (
    // z-10 + fond papier : la section glisse par-dessus l'arbre du haut de page, comme une feuille posée dessus
    <section id="projets" aria-labelledby="home-projects-title" className="relative z-10 bg-paper py-section text-ink">
      {/* bord haut fondu : l'arbre disparaît en douceur sous la feuille, sans coupure nette */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 -top-32 h-32 bg-gradient-to-b from-transparent to-paper" />
      <div className={`${DA_CONTAINER} grid gap-10 lg:grid-cols-[1.2fr_1fr] lg:gap-14`}>
        <div className="min-w-0">
          <h2 id="home-projects-title" className="mb-6 flex items-center gap-2.5 font-ui text-label font-normal uppercase tracking-label text-ink/80">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-accent" />
            01 — {t.featured}
          </h2>

          <ol>
            {featured.map((p, i) => {
              const on = i === active;
              return (
                <li
                  key={p.id}
                  onMouseEnter={() => enter(i, p)}
                  onMouseLeave={onLeaveItem}
                  onFocus={() => setActive(i)}
                  className={`grid grid-cols-1 gap-1 border-t border-line py-6 transition-opacity duration-500 lg:grid-cols-[56px_1fr] ${on ? '' : 'lg:opacity-40'}`}
                >
                  {/* téléphone : la miniature du projet, dans son écran */}
                  <Link to={`/projets/${p.id}`} tabIndex={-1} aria-hidden="true" className="mb-4 block lg:hidden">
                    <Screen compact>
                      <ProjectMedia project={p} index={i} />
                    </Screen>
                  </Link>
                  <span className={`font-title text-sm transition-colors lg:pt-3 ${on ? 'text-accent' : 'text-ink-muted'}`}>{pad(i)}</span>
                  <div className="min-w-0">
                    <h3 className="font-title text-[clamp(1.9rem,4.2vw,3.5rem)] font-bold uppercase leading-none tracking-title">
                      <Link to={`/projets/${p.id}`} className="outline-none focus-visible:underline">
                        {p.title}
                      </Link>
                    </h3>
                    <p className="mt-2 font-accent text-lg font-light italic leading-snug sm:text-xl">{p.subtitle}</p>
                    <p className="mt-3 font-ui text-label uppercase leading-relaxed tracking-[0.18em] text-ink-muted">{metaLine(p)}</p>
                    <div className={`mt-4 flex flex-wrap items-center gap-4 font-ui text-label uppercase tracking-[0.18em] transition-opacity duration-500 ${on ? '' : 'lg:pointer-events-none lg:opacity-0'}`}>
                      <Link to={`/projets/${p.id}`} className="border-b border-ink pb-0.5 transition-opacity hover:opacity-60">
                        {t.caseStudy} →
                      </Link>
                      {p.liveUrl && (
                        <a
                          href={p.liveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-2 text-paper transition-opacity hover:opacity-80"
                        >
                          {t.site} <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>

          {others.length > 0 && (
            <div className="mt-12">
              <h3 className="mb-3 font-ui text-label font-normal uppercase tracking-label text-ink/70">{t.others}</h3>
              <ul>
                {others.map((p, i) => (
                  <li key={p.id} className="grid grid-cols-[34px_1fr_auto] items-baseline gap-3 border-t border-line py-3 text-sm sm:grid-cols-[56px_1fr_1fr_auto]">
                    <span className="font-ui text-xs text-ink-muted">{pad(featured.length + i)}</span>
                    <Link
                      to={`/projets/${p.id}`}
                      onPointerEnter={() => prefetchPath(`/projets/${p.id}`)}
                      onMouseEnter={() => onHoverItem?.(p.title.toUpperCase())}
                      onMouseLeave={onLeaveItem}
                      className="truncate font-title font-bold uppercase transition-opacity hover:opacity-60"
                    >
                      {p.title}
                    </Link>
                    <span className="hidden truncate font-ui text-xs text-ink-muted sm:block">{p.subtitle}</span>
                    {p.liveUrl ? (
                      <a href={p.liveUrl} target="_blank" rel="noopener noreferrer" className="font-ui text-xs tracking-[0.12em] transition-opacity hover:opacity-60">
                        {lang === 'fr' ? 'Site' : 'Site'} ↗
                      </a>
                    ) : (
                      <span />
                    )}
                  </li>
                ))}
              </ul>
              <Link to="/projets" className="mt-6 inline-block border-b border-ink pb-0.5 font-ui text-label uppercase tracking-[0.2em] transition-opacity hover:opacity-60">
                {t.all} →
              </Link>
            </div>
          )}
        </div>

        {/* ordinateur : le grand écran, fixe pendant qu'on parcourt la liste */}
        {current && (
          <aside className="hidden lg:block" aria-label={t.preview}>
            <div className="sticky top-24">
              <div className="mb-3.5 flex justify-between font-ui text-label uppercase tracking-[0.22em] text-ink-muted">
                <span>{t.preview}</span>
                <span>
                  {pad(active)} / {pad(featured.length - 1)}
                </span>
              </div>
              <Link to={`/projets/${current.id}`} aria-label={`${t.caseStudy} : ${current.title}`} className="block">
                <Screen url={host(current.liveUrl)}>
                  {featured.map((p, i) => (
                    <span
                      key={p.id}
                      aria-hidden="true"
                      className={`absolute inset-0 block transition-opacity duration-500 ${i === active ? 'opacity-100' : 'opacity-0'}`}
                    >
                      <ProjectMedia project={p} index={i} />
                    </span>
                  ))}
                </Screen>
              </Link>
              {/* socle du portable */}
              <div aria-hidden="true" className="-mx-6 h-3.5 rounded-b-[18px] bg-gradient-to-b from-[#cfcac1] to-[#b9b3a8]" />
              <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 font-ui text-xs leading-relaxed">
                {[
                  [t.role, current.role.slice(0, 3).join(' · ')],
                  [t.stack, current.stack.slice(0, 4).join(' · ')],
                  [t.status, `${current.status} · ${current.year}`],
                  [t.goal, current.objective],
                ].map(([k, v]) => (
                  <div key={k} className="min-w-0">
                    <dt className="mb-1.5 text-[10px] uppercase tracking-[0.22em] text-ink-muted">{k}</dt>
                    <dd className="line-clamp-3">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </aside>
        )}
      </div>
    </section>
  );
};
