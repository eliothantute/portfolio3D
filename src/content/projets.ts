// Étiquettes, statut et études de cas des projets.
// Modifiez les textes ici : aucune autre partie du code n'est à toucher.
// Règle : jamais de client, de chiffre ou de témoignage inventé. Si une info manque, laissez [À COMPLÉTER].

import { CHOUQUETTE_IMAGES, type FoodImage } from './chouquetteImages';
import disfocusLive1 from '../assets/images/disfocus/disfocus-live-1.webp';
import disfocusLive2 from '../assets/images/disfocus/disfocus-live-2.webp';
import disfocusMockup from '../assets/images/disfocus/disfocus-mockup.webp';

export type ProjectTag = 'startup' | 'food' | 'marque-blanche' | 'experimentation-3d' | 'e-commerce';

export const TAG_LABELS: Record<ProjectTag, string> = {
  startup: 'Tech Startup',
  food: 'Food',
  'marque-blanche': 'Marque blanche',
  'experimentation-3d': 'Expérimentation 3D',
  'e-commerce': 'E-commerce',
};

/**
 * client : commande d'un vrai client. proposition : proposé de ma propre initiative à une vraie entreprise.
 * concept : marque inventée, projet de démonstration. personnel : création personnelle.
 */
export type ProjectKind = 'client' | 'proposition' | 'concept' | 'personnel';

export const KIND_LABELS: Record<ProjectKind, string> = {
  client: 'Projet client',
  proposition: 'Proposition',
  concept: 'Projet concept',
  personnel: 'Projet personnel',
};

export interface CaseStudy {
  contexte: string;
  besoin: string;
  role: string;
  choixTechniques: string[];
  resultat: string;
  /** Le défi technique : une phrase, et la chaîne d'outils utilisée (affichée en pastilles). */
  defi?: { texte: string; outils: string[] };
  /** Déroulé du travail, étape par étape (affiché dans « Processus »). */
  processus?: string[];
  /** Retour d'un client : texte, auteur et sa qualité. Jamais inventé : rien ne s'affiche sans ce champ. */
  temoignage?: { texte: string; auteur: string; role: string };
  /** Captures supplémentaires (chemins dans /public ou images importées). La capture principale vient de projects.ts. */
  captures?: string[];
  /** Remplace la capture principale par une image qui change à chaque survol. */
  galerie?: FoodImage[];
  /**
   * Réglages de la mosaïque de la page :
   * - `colonnes` : images côte à côte en colonnes hautes (idéal pour des portraits verticaux) ;
   * - `cadrages` : point de cadrage de chaque image, dans l'ordre (valeur CSS object-position, ex. '70% 20%').
   */
  mosaique?: { colonnes?: boolean; cadrages?: string[] };
}

export interface ProjectContent {
  tags: ProjectTag[];
  kind: ProjectKind;
  caseStudy: CaseStudy;
}

export const PROJETS: Record<string, ProjectContent> = {
  diorama: {
    tags: ['experimentation-3d'],
    kind: 'personnel',
    caseStudy: {
      contexte: "Un portfolio de développeur front-end créatif doit montrer le métier avant de le raconter. L'entrée du site est donc un bureau en 3D, plutôt qu'un écran de chargement.",
      besoin: "Une première impression qui prouve la maîtrise de la 3D temps réel, sans bloquer un visiteur pressé : le choix Visiteur / Recruteur est sur l'écran de l'ordinateur dès l'ouverture.",
      role: 'Conception, direction artistique, développement React Three Fiber, shaders GLSL, audio.',
      choixTechniques: [
        "React Three Fiber : chaque objet du bureau est un composant React ; la caméra suit un parcours piloté par le défilement (un balayage = un plan sur mobile).",
        "Shaders GLSL écrits à la main : ciel de la fenêtre (parallaxe, jour / nuit, étoiles), bouillon du ramen, secousse des stylos.",
        "Post-traitement : occlusion ambiante, bloom, tone mapping ACES, vignette, anticrénelage ; trois niveaux de qualité qui s'adaptent à la machine.",
        "GSAP et Lenis pour le défilement, Web Audio pour les bruitages synthétisés, interfaces de l'écran et du téléphone dessinées dans des textures.",
      ],
      resultat: "En ligne : c'est l'entrée de ce site. Le détail technique complet est dans le README du dépôt.",
    },
  },
  'spirit-of-siam': {
    tags: ['e-commerce', 'experimentation-3d'],
    kind: 'client',
    caseStudy: {
      contexte:
        'Spirit of Siam est un club de Muay Thai en Thaïlande qui vend son propre merchandising : t-shirts, shorts et une veste varsity aux couleurs du club.',
      besoin:
        'Une boutique en ligne où les clients thaïlandais paient facilement, et une présentation à la hauteur de la veste varsity, la pièce phare de la collection.',
      defi: {
        texte:
          'Faire passer une veste simulée comme un vrai vêtement dans le navigateur : du patronage à un viewer 360° léger, puis aux vidéos produit, avec une seule chaîne d’outils et en quelques jours.',
        outils: [
          'CLO 3D',
          'Scripts Python',
          'Blender + MCP',
          'Cycles',
          'EEVEE',
          'Textures PBR cuites',
          'Three.js',
          'Shaders GLSL',
          'Compression Meshopt',
        ],
      },
      role: 'Conception, développement full-stack de la boutique, intégration du paiement, viewer 3D et rendus produit pour les réseaux sociaux.',
      choixTechniques: [
        'Next.js, React 19 et Tailwind CSS, déployés sur Vercel.',
        "Paiement Stripe toujours en bahts (conversion automatique de devise désactivée) pour éviter les refus de cartes thaïlandaises.",
        "Veste modélisée dans CLO 3D, recolorée aux couleurs du club (laine verte, manches en daim crème, patchs brodés et logo du dos) par des scripts Python.",
        'Viewer Three.js à 360° dans un studio noir : sol réfléchissant, éclairage studio, shader daim sur mesure, chargé uniquement à l’ouverture pour garder la page légère.',
        'Vidéos 360° au format 16:9 et 9:16 rendues avec Blender Cycles pour les réseaux sociaux du club.',
      ],
      processus: [
        'Départ : le client avait déjà ses assets et son ancien design. J’ai repris ses images, je les ai améliorées et mises aux bonnes dimensions et aux bons formats.',
        'Jour 1 : designs pour l’impression, création d’assets et d’images pour la boutique.',
        'Jour 2 : boutique en ligne avec tunnel de paiement Stripe et webhook. Le client est prêt à vendre ses produits.',
        'Jour 3 : visuels 3D et vidéos teaser. D’autres vidéos sont en cours.',
      ],
      resultat: 'Trois jours de travail. Le client était prêt à vendre à la fin du deuxième jour ; d’autres vidéos sont en cours.',
      temoignage: {
        texte: 'Très rapide et content du résultat.',
        auteur: 'Marco Pelo',
        role: 'Professeur et coach de Muay Thai, compétiteur depuis 20 ans',
      },
    },
  },
  'atelier-berger': {
    tags: ['marque-blanche', 'experimentation-3d'],
    kind: 'proposition',
    caseStudy: {
      contexte:
        "L'Atelier Berger réalise des projets d'architecture intérieure et de joaillerie dans le monde entier. Ses réalisations étaient présentées dans une grille classique, qui ne rendait pas compte de cette dimension internationale.",
      besoin:
        "Faire découvrir les projets à travers une navigation spatiale intuitive et mémorable, qui mette en avant le rayonnement de l'atelier.",
      role: "Direction artistique, architecture Three.js, design de l'interface et intégration React.",
      choixTechniques: [
        'Globe 3D généré de façon procédurale avec Three.js et React Globe GL, pour situer chaque réalisation sur la carte.',
        'Lumières volumétriques et orbites lumineuses géolocalisées pour guider le regard.',
        'React 19, Vite et Tailwind CSS pour une base légère et rapide à faire évoluer.',
      ],
      resultat: 'Prototype fonctionnel déployé et consultable en ligne. [À COMPLÉTER : retour du client ou suite donnée au projet]',
    },
  },
  'le-7-5-club': {
    tags: ['marque-blanche'],
    kind: 'client',
    caseStudy: {
      contexte:
        'Le 7.5 club est un espace parisien fondé par Isabelle Suret, à la croisée des arts plastiques et de la pensée contemporaine.',
      besoin:
        'Redesign + Tunnel billeterie. Présenter clairement l’esprit du club, ses activités et sa programmation, tout en donnant accès aux informations pratiques et à l’adhésion.',
      role: 'Refonte de l’expérience éditoriale, direction artistique, design d’interface et développement front-end.',
      choixTechniques: [
        'HTML, CSS et JavaScript pour une expérience web légère.',
        'Navigation structurée autour du manifeste, des activités, de la programmation et de l’adhésion.',
        'Mise en valeur des événements et des artistes avec des visuels immersifs.',
        'Tunnel de paiement Stripe pour la billetterie.',
      ],
      processus: [
        'Refonte et rebranding du site du club.',
        'Mise en place du tunnel de paiement Stripe et de la billetterie.',
        'Le tout livré en une demi-journée.',
      ],
      resultat: 'Refonte, rebranding et billetterie en ligne livrés en une demi-journée, pour centraliser la collecte de fonds des prochains événements.',
      temoignage: {
        texte: 'C’est sublime et va être utile pour centraliser la récolte des fonds pour les futurs événements.',
        auteur: 'Isabelle Suret',
        role: 'Fondatrice du 7.5 club',
      },
    },
  },
  elora: {
    tags: ['marque-blanche'],
    kind: 'client',
    caseStudy: {
      contexte:
        'Le designer UI Dylan Rambinaising avait conçu une maquette Figma détaillée pour le site Elora et cherchait un développeur pour la mettre en ligne.',
      besoin: 'Traduire fidèlement la maquette en un site réactif et performant, sans perdre les détails du design.',
      role: 'Développement front-end et intégration de la maquette Figma, en lien avec le designer (sans passer par le client final).',
      choixTechniques: [
        'React et TypeScript pour des composants fiables et réutilisables.',
        'Tailwind CSS pour reproduire au pixel près les espacements et la typographie de la maquette.',
        'Responsive pensé dès le départ pour le mobile.',
        'Intégration menée avec le MCP Figma, directement à partir de la maquette.',
      ],
      defi: {
        texte:
          'Des animations fluides et un rendu fidèle à la maquette. Certaines mises en page ont dû être adaptées pour que la version mobile reste accessible et cohérente.',
        outils: ['Figma', 'MCP Figma', 'Animations', 'Responsive mobile', 'Accessibilité'],
      },
      processus: [
        'Le designer et responsable du branding m’a remis la maquette Figma, ainsi que les assets et les effets.',
        'Je n’étais pas en contact avec le client final : tout est passé par le designer.',
        'Intégration complète du site en 3 jours, avec le MCP Figma.',
      ],
      resultat: 'Site intégré en 3 jours à partir de la maquette et des assets fournis. Le designer était content du résultat.',
      // Deux portraits verticaux : côte à côte, cadrés sur les visages pour voir toute la tête
      mosaique: { colonnes: true, cadrages: ['72% 50%', '100% 50%'] },
    },
  },
  'nari-os': {
    tags: ['startup'],
    kind: 'concept',
    caseStudy: {
      contexte:
        "Expérimentation de landing page pour une startup développant un agent vocal IA français, capable de piloter un ordinateur par la voix.",
      besoin: "Rendre crédible et désirable une technologie nouvelle, avec une offre mensuelle et une offre à vie.",
      role: "Identité visuelle et développement front-end.",
      choixTechniques: [
        'Direction artistique spatiale et sobre : fond galactique et typographie condensée.',
        'React, TypeScript, Tailwind CSS et Vite.',
      ],
      resultat: 'Landing page en ligne. Projet concept, réalisé hors commande client.',
    },
  },
  'ping-paris': {
    tags: ['startup'],
    kind: 'personnel',
    caseStudy: {
      contexte: 'Les joueurs de ping-pong parisiens ne savent pas facilement où trouver une table libre, ni s’il va pleuvoir.',
      besoin: 'Un utilitaire rapide, géolocalisé et consultable sur smartphone en plein air.',
      role: 'Conception produit, développement front-end et intégration des API cartographique et météo.',
      choixTechniques: [
        'Carte Leaflet pour afficher les tables autour de soi.',
        "API Open-Meteo pour anticiper le vent et la pluie avant chaque partie.",
        "Application installable (PWA) pour un accès rapide depuis l'écran d'accueil.",
      ],
      resultat: 'Application en ligne. [À COMPLÉTER : nombre de tables référencées et score Lighthouse, à vérifier]',
    },
  },
  roadmap: {
    tags: ['startup'],
    kind: 'personnel',
    caseStudy: {
      contexte: "Beaucoup d'objectifs restent au stade d'intention : trop gros, trop flous, et on décroche après quelques jours.",
      besoin: "Passer de l'intention à l'action en n'affichant qu'une seule prochaine étape, toujours à portée.",
      role: "Conception produit, développement React Native, intégration de l'IA et design sonore.",
      choixTechniques: [
        "IA (Gemini, avec Claude en secours) pour découper chaque objectif en étapes et en tâches concrètes.",
        'React Native et Expo pour une seule base de code sur iOS, Android et le web.',
        'Séance de cohérence cardiaque guidée : bulle animée, nappe musicale générée et voix synthétisée.',
      ],
      resultat: 'Application en ligne sur le web. Projet concept.',
    },
  },
  mindheart: {
    tags: ['startup'],
    kind: 'proposition',
    caseStudy: {
      contexte:
        "MindHeart est une startup qui aide chacun à mieux comprendre sa manière d'aimer grâce à un test assisté par l'IA, qui aboutit à un portrait personnalisé.",
      besoin: "Présenter clairement une offre nouvelle et donner envie de commencer le test.",
      role: "[À COMPLÉTER : rôle exact sur la landing page et sur le test assisté par l'IA]",
      choixTechniques: [
        "Site statique d'une page, sans dépendance, généré à partir d'une maquette Claude Design par un script de build Node.",
        'Hero vidéo plein écran, sections méthode, portrait, tarifs et questions fréquentes.',
        "[À COMPLÉTER : technique utilisée pour le test assisté par l'IA]",
      ],
      resultat: 'Landing page en ligne. [À COMPLÉTER : résultats si disponibles]',
    },
  },
  'qwerty-studio': {
    tags: ['startup'],
    kind: 'proposition',
    caseStudy: {
      contexte:
        "QWERTY Studio est une application Mac qui transforme une idée en série verticale : elle écrit, découpe, chiffre et monte des épisodes pour TikTok, Reels et Shorts.",
      besoin: "Expliquer en quelques secondes ce que fait l'application et pousser au téléchargement.",
      role: '[À COMPLÉTER : rôle exact sur la landing page]',
      choixTechniques: [
        'Next.js 16 et React 19, déployés sur Vercel.',
        'Hero vidéo plein écran et typographie monospace géante pour une identité forte.',
      ],
      resultat: 'Landing page en ligne. [À COMPLÉTER : résultats si disponibles]',
    },
  },
  'aum-paris': {
    tags: ['marque-blanche'],
    kind: 'proposition',
    caseStudy: {
      contexte: 'AUM Paris est une marque de soins corporels bio haut de gamme qui avait besoin de sa boutique en ligne.',
      besoin: "Une expérience d'achat digne d'une maison de luxe, rapide et sans friction.",
      role: 'Conception et développement de la boutique e-commerce.',
      choixTechniques: [
        'Panier en tiroir instantané et tunnel de commande sans friction.',
        'Interface en quatre langues (français, anglais, espagnol, italien).',
        'Micro-interactions de déformation fluide au survol des produits.',
      ],
      resultat: 'Boutique en ligne. [À COMPLÉTER : résultats si disponibles]',
    },
  },
  disfocus: {
    tags: ['experimentation-3d'],
    kind: 'proposition',
    caseStudy: {
      contexte: "DISFOCUS est un artiste et producteur de musique électronique qui avait besoin d'un site à la hauteur de son énergie sur scène.",
      besoin: 'Un univers visuel marquant et interactif pour captiver les labels et les bookers.',
      role: 'Direction artistique et développement front-end (Three.js, shaders GLSL).',
      choixTechniques: [
        'Three.js et shaders GLSL sur mesure : distorsion glitch en temps réel.',
        'Visualiseur audio interactif avec la Web Audio API, lecteur SoundCloud intégré.',
        "GSAP pour les animations au scroll, galerie d'archives vidéo et espace booking.",
      ],
      resultat: 'Site en ligne. [À COMPLÉTER : retour de l’artiste]',
      captures: [disfocusLive1, disfocusLive2, disfocusMockup],
    },
  },
  chouquette: {
    tags: ['food'],
    kind: 'proposition',
    caseStudy: {
      // Photos sans texte incrusté d'abord (pain, confitures, épicerie) : elles forment la mosaïque de la page ;
      // les salades, dont les photos portent leur nom en grand, viennent ensuite
      galerie: [1, 2, 4, 7, 0, 3, 5, 6, 8].map((i) => CHOUQUETTE_IMAGES[i]),
      contexte:
        'Chouquette — La Manufacture est une boulangerie-traiteur artisanale installée au Marché couvert Saint-Martin, à Paris.',
      besoin: 'Une vitrine en ligne à la hauteur de son savoir-faire : carte claire, horaires fiables et contact en un geste.',
      role: 'Conception, design mobile-first, développement front-end et mise en ligne.',
      choixTechniques: [
        'Carte filtrable par catégorie : pâtisseries, salades, boulangerie, épicerie.',
        "Statut d'ouverture calculé en temps réel à partir des horaires.",
        'Appel direct en un geste pour les commandes traiteur, données structurées Schema.org pour le référencement local.',
      ],
      resultat: 'Site en ligne. [À COMPLÉTER : retour du client ou effet sur les commandes]',
    },
  },
  'motion-study': {
    tags: [],
    kind: 'personnel',
    caseStudy: {
      contexte: "Étude de mouvement en grand format, mise en musique.",
      besoin: 'Composer une œuvre sonore cinématique, synchronisée avec des mouvements visuels précis.',
      role: 'Composition musicale, sound design et production.',
      choixTechniques: ['Textures électroniques, rythmes minimaux et ambiance cinématique, produits dans un DAW.'],
      resultat: 'Vidéo publiée sur YouTube.',
    },
  },
};

export const contentFor = (id: string): ProjectContent | undefined => PROJETS[id];
