import { Project, StackCategory, ProfilePillar } from '../types';
import pingParisImg from '../assets/images/regenerated_image_1782446553640.webp';
import pingParisHoverImg from '../assets/images/ping-paris-hover.webp';
import atelierBergerImg from '../assets/images/atelierberger-chaumet.jpg'; // mur d'épis d'or (Chaumet Vendôme), photo de la carte interactive
import atelierBergerHoverImg from '../assets/images/atelierberger-map-card.webp'; // capture du globe du site (version allégée)
import eloraImg from '../assets/images/elora-header-crop.webp'; // sans la bande blanche du bas de l'original
import eloraHoverImg from '../assets/images/elora-services.webp'; // photo de la page Services du site Elora
import mindheartImg from '../assets/images/mindheart-photo.webp';
import qwertyImg from '../assets/images/qwerty-card.webp'; // la photo seule, sans le texte de la capture
import qwertyHoverImg from '../assets/images/qwerty-project.webp';
import nariOsImg from '../assets/images/nari-os-animation.webp';
import nariOsProjectImg from '../assets/images/nari-os-project.webp';
import mindheartProjectImg from '../assets/images/mindheart-project.webp';
import aumParisImg from '../assets/images/aum-paris-product.webp';
import aumParisHoverImg from '../assets/images/aum-paris-hand.webp';
import disfocusImg from '../assets/images/disfocus/disfocus-portrait.webp'; // portrait recadré en 16/10 (tête entière)
import disfocusHoverImg from '../assets/images/hover/disfocus-detail.webp';
import chouquetteImg from '../assets/chouquette/pains.webp'; // 2e photo de la mosaïque Food & Hôtellerie
import chouquetteHoverImg from '../assets/chouquette.webp';
import roadmapImg from '../assets/images/roadmap-project.webp';
import roadmapHoverImg from '../assets/images/roadmap-hover.webp';
import spiritOfSiamImg from '../assets/images/spirit-of-siam/varsity-front.webp'; // rendu 3D Cycles de la veste varsity, studio noir
import spiritOfSiamHoverImg from '../assets/images/spirit-of-siam/varsity-back.webp';
const motionStudyHoverImg = 'https://img.youtube.com/vi/p_tCq55WbfA/hqdefault.jpg';
// Rendus 3D nets (1024 px) : le néon « 7·5 » en image principale (il se lit tout de suite), la pierre et le verre au survol
const septCinqImg = '/leseptcinq/images/hero_75_neon.webp';
const septCinqHoverImg = '/leseptcinq/images/hero_75_pierre_verre.webp';

export const projectsData: Record<'fr' | 'en', Project[]> = {
  fr: [
    {
      id: 'diorama',
      title: 'Diorama R3F',
      subtitle: 'Un bureau en 3D temps réel où chaque objet réagit',
      description: "3D temps réel avec React Three Fiber et GSAP : l'entrée de ce site est un bureau interactif, avec shaders GLSL et post-traitement.",
      longDescription: "L'entrée du portfolio est elle-même un projet : un bureau en 3D temps réel construit avec React Three Fiber. La caméra suit un parcours piloté par le défilement, les objets réagissent (lampe, ventilateur, carnet, iPhone, chips froissables), le ciel de la fenêtre et le bouillon du ramen sont des shaders GLSL écrits à la main, et une chaîne de post-traitement (occlusion ambiante, bloom, tone mapping ACES) donne sa matière à l'image.",
      year: '2026',
      category: 'Front-End // WebGL 3D',
      skillType: 'frontend',
      role: ['Conception', 'Développement React Three Fiber', 'Shaders GLSL', 'Direction artistique'],
      stack: ['React Three Fiber', 'Three.js', 'GLSL', 'GSAP', 'Post-traitement', 'Web Audio'],
      objective: "Faire de l'entrée du site une démonstration : montrer le travail en 3D temps réel avant même d'ouvrir un projet.",
      status: "En ligne : c'est l'entrée de ce site",
      image: '/video/diorama-20s-poster.jpg',
      video: '/video/diorama-20s.mp4',
      featured: true,
      isThreeD: true,
      metrics: [
        { label: 'Rôle', value: 'Design / Développeur' },
        { label: 'Client', value: 'Projet personnel' }
      ]
    },
    {
      id: 'atelier-berger',
      title: 'Atelier Berger',
      client: 'Atelier Berger Paris',
      subtitle: 'Explorer les projets d’un atelier sur un globe 3D',
      description: "Carte interactive WebGL/Three.js présentant les réalisations d'architecture intérieure et de joaillerie de prestige à travers le monde.",
      longDescription: "Refonte complète de l'expérience de découverte des projets de l'Atelier Berger. Au lieu d'une grille classique, les visiteurs explorent un globe planétaire interactif en 3D généré procéduralement avec des lumières volumétriques et des orbites lumineuses géolocalisées.",
      year: '2026',
      category: 'Front-End // WebGL 3D',
      skillType: 'frontend',
      role: ['Direction Artistique', 'Architecture Three.js', 'UI/UX Design', 'Intégration React'],
      stack: ['React 19', 'Three.js', 'React Globe GL', 'Tailwind CSS', 'Vite', 'Motion'],
      objective: "Sublimer le rayonnement international de l'agence à travers une navigation spatiale intuitive et mémorable.",
      status: 'Prototype fonctionnel déployé',
      liveUrl: 'https://globemap3-dberger.vercel.app/tactical-globe.html',
      githubUrl: 'https://github.com/eliothantute/Atelier-Berger-Carte-Interactive-',
      image: atelierBergerImg,
      hoverImage: atelierBergerHoverImg,
      featured: true,
      isThreeD: true,
      coordinates: { lat: 48.8566, lng: 2.3522, locationName: 'Paris // Dubaï // Tokyo' },
      metrics: [
        { label: 'Rôle', value: 'Design' },
        { label: 'Client', value: 'Atelier Berger' }
      ]
    },
    {
      id: 'spirit-of-siam',
      title: 'Spirit of Siam',
      client: 'Spirit of Siam Muay Thai Gym',
      subtitle: 'La boutique en ligne d’un club de Muay Thai, avec sa veste en 3D',
      description: "Boutique e-commerce d'un club de Muay Thai en Thaïlande : paiement Stripe en bahts et veste varsity explorable à 360° en 3D.",
      longDescription: "Conception et développement de la boutique en ligne du club Spirit of Siam. Pages produit, panier et paiement Stripe en bahts, puis un viewer 3D à 360° de la veste varsity dans un studio noir, et des vidéos produit rendues dans Blender pour les réseaux sociaux du club.",
      year: '2026',
      category: 'E-commerce // 3D produit',
      skillType: 'frontend',
      role: ['Développement Full-Stack', 'Intégration Stripe', 'Viewer 3D Three.js', 'Rendus 3D Blender'],
      stack: ['Next.js', 'React 19', 'TypeScript', 'Tailwind CSS', 'Stripe', 'Three.js', 'GLSL', 'Blender', 'CLO 3D', 'Vercel'],
      objective: "Permettre au club de vendre son merchandising en ligne, avec un paiement simple pour les clients thaïlandais et une présentation produit premium.",
      status: 'Projet client en ligne',
      liveUrl: 'https://spiritofsiamgym.com/shop',
      image: spiritOfSiamImg,
      hoverImage: spiritOfSiamHoverImg,
      featured: true,
      isThreeD: true,
      metrics: [
        { label: 'Type', value: 'Projet client' },
        { label: 'Secteur', value: 'E-commerce' }
      ]
    },
    {
      id: 'le-7-5-club',
      title: 'Le Sept Cinq Paris',
      client: 'Le 7.5 club',
      subtitle: 'Faire ressentir un lieu d’art avant d’y entrer',
      description: 'Une expérience immersive pour découvrir le lieu, sa programmation artistique et ses activités.',
      longDescription: 'Refonte du site du Sept Cinq Paris, un espace d’art hybride. L’expérience présente le lieu, sa programmation et ses activités à travers une direction visuelle immersive.',
      year: '2026',
      category: 'Redesign Site vitrine + tunnel billeterie // Culture & lieux',
      skillType: 'frontend',
      role: ['Direction artistique', 'Design d’interface', 'Développement front-end'],
      stack: ['HTML', 'CSS', 'JavaScript', 'Motion design'],
      objective: 'Faire découvrir l’identité du lieu et rendre sa programmation facile à explorer.',
      status: 'En cours',
      liveUrl: 'https://eliotlab.fr/leseptcinq/',
      image: septCinqImg,
      hoverImage: septCinqHoverImg,
      video: '/leseptcinq/video/hero-mix-1.mp4',
      featured: true,
    },
    {
      id: 'elora',
      title: 'Elora',
      client: 'Elora',
      subtitle: 'Une maquette Figma devenue site, au pixel près',
      description: "Intégration front-end fidèle d'une maquette Figma conçue par le designer UI Dylan Rambinaising.",
      longDescription: "Développement complet du site Elora à partir d'une maquette Figma détaillée, réalisée par le designer UI Dylan Rambinaising. Un travail de collaboration étroite entre design et développement pour retranscrire fidèlement chaque interaction, espacement et micro-détail visuel de la maquette dans une expérience web performante.",
      year: '2026',
      category: 'Design // Figma vers Code',
      skillType: 'design',
      role: ['Développement Front-End', 'Intégration Figma vers Code', 'Responsive Design'],
      stack: ['React', 'TypeScript', 'Tailwind CSS', 'Vite', 'Figma'],
      objective: "Traduire fidèlement une maquette Figma en un site web réactif et performant, en étroite collaboration avec le designer UI.",
      status: 'Projet client arrêté avant la mise en ligne',
      liveUrl: 'https://elora-sitev3.vercel.app/',
      image: eloraImg,
      hoverImage: eloraHoverImg,
      featured: false,
      metrics: [
        { label: 'Rôle', value: 'Développeur' },
        { label: 'Design UI', value: 'Dylan Rambinaising' }
      ]
    },
    {
      id: 'ping-paris',
      title: 'Ping Paris',
      client: 'Projet Personnel / PWA',
      subtitle: 'Localisateur Urbain & Météo API',
      description: "Application mobile interactive pour localiser instantanément les tables de tennis de table à Paris avec météo en temps réel.",
      longDescription: "Ping Paris résout la frustration des joueurs urbains en agrégeant l'ensemble des tables de ping-pong de la capitale sur une carte dynamique Leaflet synchronisée avec l'API Open-Meteo pour anticiper le vent et la pluie avant chaque partie.",
      year: '2026',
      category: 'App // Mobile & PWA',
      skillType: 'app',
      role: ['Product Design', 'Développement Front-End', 'Intégration API Cartographique'],
      stack: ['React', 'Leaflet Map', 'Open-Meteo API', 'PWA', 'Tailwind CSS', 'Geolocation'],
      objective: "Offrir un utilitaire urbain ultra-rapide, géolocalisé et consultable directement sur smartphone en plein air.",
      status: 'En constante évolution',
      liveUrl: 'https://pingparisapp.vercel.app/',
      githubUrl: 'https://github.com/eliothantute/pingparisapp',
      image: pingParisImg,
      hoverImage: pingParisHoverImg,
      featured: true,
      metrics: [
        { label: 'Précision Météo', value: 'Temps Réel' }
      ]
    },
    {
      id: 'mindheart',
      title: 'MindHeart',
      client: 'MindHeart (startup)',
      subtitle: 'Landing Page & Test de Personnalité Amoureuse',
      description: "Landing page d'une startup qui propose un test assisté par l'IA pour mieux comprendre sa manière d'aimer, avec un portrait personnalisé à la clé.",
      longDescription: "Site vitrine d'une page pour MindHeart : hero vidéo, présentation des 4 moteurs et de la méthode, aperçu du portrait, tarifs et questions fréquentes, construit à partir d'une maquette Claude Design. Le parcours de test est assisté par l'IA.",
      year: '2026',
      category: 'Startup // Landing Page',
      skillType: 'frontend',
      role: ['Intégration de maquette', 'Développement Front-End', 'Déploiement'],
      stack: ['HTML5', 'CSS3', 'JavaScript', 'Script de build Node', 'Vercel'],
      objective: "Présenter clairement une offre nouvelle et donner envie de commencer le test.",
      status: 'En ligne',
      liveUrl: 'https://mindheart-site.vercel.app/',
      image: mindheartImg,
      hoverImage: mindheartProjectImg,
      featured: true,
    },
    {
      id: 'qwerty-studio',
      title: 'QWERTY Studio',
      client: 'QWERTY Studio (startup)',
      subtitle: 'Landing Page de Réalisateur IA pour Séries Verticales',
      description: "Landing page d'une application Mac qui écrit, découpe, chiffre et monte des épisodes TikTok, Reels et Shorts à partir d'une idée.",
      longDescription: "Site public de QWERTY Studio : hero vidéo plein écran, typographie monospace géante, présentation des épisodes, de la méthode, des fonctions et des tarifs, avec téléchargement de l'application pour Mac.",
      year: '2026',
      category: 'Startup // Landing Page',
      skillType: 'frontend',
      role: ['Développement Front-End', 'Design d\'interface', 'Déploiement'],
      stack: ['Next.js 16', 'React 19', 'TypeScript', 'Vercel'],
      objective: "Expliquer en quelques secondes ce que fait l'application et pousser au téléchargement.",
      status: 'En ligne',
      liveUrl: 'https://landing-site-chi-two.vercel.app/',
      image: qwertyImg,
      hoverImage: qwertyHoverImg,
      featured: true,
    },
    {
      id: 'aum-paris',
      title: 'AUM Paris',
      client: 'AUM Paris',
      subtitle: 'Une boutique de soins au niveau d’une maison de luxe',
      description: "Boutique en ligne moderne pour soins corporels bio d’exception avec panier tiroir, sélecteur multidevise et effets liquides.",
      longDescription: "Conception et développement complet de la boutique e-commerce AUM Paris. Interface haut de gamme axée sur le Baume Sublime Baiser d’Été, intégrant un panier tiroir instantané, la prise en charge multilingue (FR, EN, ES, IT), des micro-interactions de déformation fluide au survol des produits et un tunnel de commande sans friction.",
      year: '2026',
      category: 'E-Commerce // Cosmétique de Luxe',
      skillType: 'frontend',
      role: ['Développement Front-End', 'UI/UX E-Commerce', 'Tunnel d\'Achat', 'Performance Web'],
      stack: ['JavaScript (ES6+)', 'CSS3 Moderne', 'Panier Drawer', 'i18n Multi-langues', 'Vite', 'Vercel'],
      objective: "Offrir une expérience d'achat en ligne digne d'une maison de luxe avec une vitesse de chargement instantanée et une ergonomie irréprochable.",
      status: 'En ligne',
      liveUrl: 'https://aum-paris.vercel.app/',
      image: aumParisImg,
      hoverImage: aumParisHoverImg,
      featured: true,
      metrics: [
        { label: 'Type', value: 'E-Commerce' },
        { label: 'Langues', value: 'FR • EN • ES • IT' },
        { label: 'Panier', value: 'Tiroir Instantané' }
      ]
    },
    {
      id: 'disfocus',
      title: 'DISFOCUS',
      client: 'DISFOCUS',
      subtitle: 'Un univers 3D à l’image de la musique d’un artiste',
      description: "Expérience web 3D cyberpunk avec shaders WebGL réactifs, lecteur SoundCloud intégré, archives vidéo et espace booking.",
      longDescription: "Direction artistique et développement front-end du site vitrine de l'artiste et producteur électronique DISFOCUS. Univers sombre et électrisant propulsé par Three.js et des shaders GLSL personnalisés : distorsion glitch en temps réel, visualiseur audio interactif, intégration fluide du flux SoundCloud et grilles vidéo d'archives.",
      year: '2026',
      category: 'Site Vitrine // WebGL 3D & Musique',
      skillType: 'frontend',
      role: ['Direction Artistique', 'Développement Three.js / WebGL', 'Shaders GLSL', 'UI Cyberpunk'],
      stack: ['Three.js', 'WebGL & Shaders GLSL', 'Audio Web API', 'GSAP', 'Vite', 'Vercel'],
      objective: "Créer un univers visuel marquant et interactif à la hauteur de l'énergie scénique de l'artiste pour captiver les labels et bookers.",
      status: 'En ligne',
      liveUrl: 'https://disfocus.vercel.app/',
      image: disfocusImg,
      hoverImage: disfocusHoverImg,
      featured: true,
      isThreeD: true,
      metrics: [
        { label: 'Rôle', value: 'Design / Développeur' },
        { label: 'Client', value: 'Disfocus (DJ Producer)' }
      ]
    },
    {
      id: 'chouquette',
      title: 'Chouquette — La Manufacture',
      client: 'Chouquette — La Manufacture',
      subtitle: 'Donner envie de passer à la boutique, depuis un téléphone',
      description: "Site vitrine mobile-first pour une boulangerie-traiteur artisanale du Marché couvert Saint-Martin : carte de saison, horaires en temps réel et appel direct.",
      longDescription: "Conception et déploiement d'un site vitrine chaleureux pour une boulangerie-traiteur parisienne installée au cœur du Marché couvert Saint-Martin. Hero vidéo immersif, carte filtrable par catégorie (pâtisseries, salades, boulangerie, épicerie), statut d'ouverture calculé en temps réel, avis clients mis en avant et appel direct en un geste pour les commandes traiteur.",
      year: '2026',
      category: 'Site Vitrine // Artisanat & Mobile-First',
      skillType: 'frontend',
      role: ['Product Design', 'UI/UX Mobile-First', 'Développement Front-End', 'Performance Web'],
      stack: ['HTML5 Sémantique', 'CSS3 Moderne', 'JavaScript Pur (ES6+)', 'Moteur Horaires Temps Réel', 'SEO Schema.org', 'Vercel'],
      objective: "Donner à une adresse artisanale de marché une vitrine en ligne à la hauteur de son savoir-faire : carte claire, horaires fiables et contact en un geste.",
      status: 'En ligne',
      liveUrl: 'https://chouquette-la-manufacture.vercel.app/',
      image: chouquetteImg,
      hoverImage: chouquetteHoverImg,
      featured: true,
      metrics: [
        { label: 'Carte', value: '4 catégories' },
        { label: 'Horaires', value: 'Temps réel' },
        { label: 'Commande', value: 'Appel direct' }
      ]
    },
    {
      id: 'motion-study',
      title: 'Son à l’Image',
      client: 'Composition & Motion',
      subtitle: 'Composition Musicale & Rythme Cinématique',
      description: "Rythme cinématique, chorégraphie lumineuse et tension architecturale au service d'une composition sonore immersive.",
      longDescription: "Création sonore originale et composition musicale synchronisée sur une étude de mouvement en grand format. Exploration de textures électroniques, de rythmes minimaux et d'une ambiance cinématique spatiale.",
      year: '2026',
      category: 'Composition Musicale // Sound Design',
      skillType: 'music',
      role: ['Composition Musicale', 'Sound Design', 'Production Sonore', 'Direction Artistique'],
      stack: ['Production Audio', 'Sound Design', 'Cinematic Scoring', 'Ableton / DAW'],
      objective: "Composer une œuvre sonore cinématique et immersive synchronisée avec des mouvements visuels de haute précision.",
      status: 'Vidéo YouTube disponible',
      liveUrl: 'https://www.youtube.com/watch?v=p_tCq55WbfA',
      youtubeId: 'p_tCq55WbfA',
      image: 'https://img.youtube.com/vi/p_tCq55WbfA/maxresdefault.jpg',
      hoverImage: motionStudyHoverImg,
      featured: true,
      metrics: [
        { label: 'Format', value: '4K Vidéo' },
        { label: 'Plateforme', value: 'YouTube' },
        { label: 'Style', value: 'Cinematic' }
      ]
    },
    {
      id: 'nari-os',
      title: 'NARI OS',
      client: 'NARI',
      subtitle: 'Landing Page Agent Vocal Autonome',
      description: "Site vitrine pour un agent vocal IA souverain français capable de piloter un ordinateur par la voix.",
      longDescription: "Création de l'identité visuelle et intégration front-end du site NARI, un agent vocal autonome orchestrant plusieurs IA. Direction artistique spatiale et sobre (fond galactique, typographie condensée) pour incarner une technologie souveraine française premium, avec structure d'offres mensuelle et à vie.",
      year: '2026',
      category: 'Design // Brand & UI/UX',
      skillType: 'design',
      role: ['Brand Design', 'Développement Front-End', 'UI/UX'],
      stack: ['React', 'TypeScript', 'Tailwind CSS', 'Vite'],
      objective: "Traduire la promesse d'une IA vocale souveraine et premium en une expérience web sobre et crédible.",
      status: 'En ligne',
      liveUrl: 'https://nari-os-sigma.vercel.app/',
      image: nariOsImg,
      hoverImage: nariOsProjectImg,
      featured: false,
      metrics: [
        { label: 'Positionnement', value: '🇫🇷 Souverain' },
        { label: 'Rôle', value: 'Brand + Front-End' }
      ]
    },
    {
      id: 'roadmap',
      title: 'Roadmap',
      client: 'Projet Personnel / App Mobile',
      subtitle: "Objectifs découpés par l'IA & Cohérence Cardiaque",
      description: "Application iOS, Android et web qui transforme un objectif en chemin de petites étapes générées par l'IA, avec une séance de visualisation guidée.",
      longDescription: "Roadmap découpe chaque objectif en étapes et en tâches concrètes grâce à l'IA (Gemini, avec Claude en secours) et n'affiche que la prochaine action. Si l'utilisateur décroche quelques jours, le chemin se recalcule sans culpabiliser. Après chaque objectif, une séance de cohérence cardiaque d'1 min 30 guide la respiration (4 s / 6 s) avec une bulle animée, une nappe musicale générée et une voix douce synthétisée, pour visualiser l'objectif atteint.",
      year: '2026',
      category: 'App // Mobile & IA',
      skillType: 'app',
      role: ['Product Design', 'Développement React Native', 'Intégration IA', 'Design Sonore'],
      stack: ['React Native', 'Expo', 'TypeScript', 'Expo Router', 'Gemini API', 'Expo Audio', 'Vercel'],
      objective: "Aider à passer de l'intention à l'action : une seule prochaine étape, toujours à portée.",
      status: 'En ligne, en constante évolution',
      liveUrl: 'https://roadmap-sooty-two.vercel.app',
      githubUrl: 'https://github.com/eliothantute/roadmap',
      image: roadmapImg,
      hoverImage: roadmapHoverImg,
      featured: true,
      metrics: [
        { label: 'Plateformes', value: 'iOS · Android · Web' },
        { label: 'Langues', value: 'FR · EN' },
        { label: 'Séance guidée', value: '6 respirations' }
      ]
    },
  ],
  en: [
    {
      id: 'diorama',
      title: 'R3F diorama',
      subtitle: 'A real-time 3D desk where every object reacts',
      description: "Real-time 3D with React Three Fiber and GSAP: this site's entrance is an interactive desk, with GLSL shaders and post-processing.",
      longDescription: "The portfolio's entrance is a project in itself: a real-time 3D desk built with React Three Fiber. The camera follows a scroll-driven path, objects react (lamp, fan, notebook, iPhone, crumpled chips bag), the window sky and the ramen broth are hand-written GLSL shaders, and a post-processing chain (ambient occlusion, bloom, ACES tone mapping) gives the image its material.",
      year: '2026',
      category: 'Front-End // WebGL 3D',
      skillType: 'frontend',
      role: ['Concept', 'React Three Fiber development', 'GLSL shaders', 'Art direction'],
      stack: ['React Three Fiber', 'Three.js', 'GLSL', 'GSAP', 'Post-processing', 'Web Audio'],
      objective: "Turn the site's entrance into a demonstration: show real-time 3D work before a project is even opened.",
      status: "Live: it is this site's entrance",
      image: '/video/diorama-20s-poster.jpg',
      video: '/video/diorama-20s.mp4',
      featured: true,
      isThreeD: true,
      metrics: [
        { label: 'Role', value: 'Design / Developer' },
        { label: 'Client', value: 'Personal project' }
      ]
    },
    {
      id: 'atelier-berger',
      title: 'Atelier Berger',
      client: 'Atelier Berger Paris',
      subtitle: 'Exploring a studio’s work on a 3D globe',
      description: "WebGL/Three.js interactive experience showcasing luxury interior architecture and high jewellery projects worldwide.",
      longDescription: "A complete redesign of Atelier Berger's portfolio showcase. Replacing standard grids with a live procedural 3D planetary globe featuring volumetric lighting and geolocated orbital glows.",
      year: '2026',
      category: 'Front-End // WebGL 3D',
      skillType: 'frontend',
      role: ['AI Art Direction', 'Three.js Engineering', 'UI/UX Design', 'React Integration'],
      stack: ['React 19', 'Three.js', 'React Globe GL', 'Tailwind CSS', 'Vite', 'Motion'],
      objective: "Elevate the agency's global prestige through intuitive, cinematic spatial navigation.",
      status: 'Deployed Functional Prototype',
      liveUrl: 'https://globemap3-dberger.vercel.app/tactical-globe.html',
      githubUrl: 'https://github.com/eliothantute/Atelier-Berger-Carte-Interactive-',
      image: atelierBergerImg,
      hoverImage: atelierBergerHoverImg,
      featured: true,
      isThreeD: true,
      coordinates: { lat: 48.8566, lng: 2.3522, locationName: 'Paris // Dubai // Tokyo' },
      metrics: [
        { label: 'Role', value: 'Design' },
        { label: 'Client', value: 'Atelier Berger' }
      ]
    },
    {
      id: 'spirit-of-siam',
      title: 'Spirit of Siam',
      client: 'Spirit of Siam Muay Thai Gym',
      subtitle: 'A Muay Thai gym’s online store, with its jacket in 3D',
      description: "E-commerce store for a Muay Thai gym in Thailand: Stripe checkout in Thai baht and a varsity jacket you can explore in 360° 3D.",
      longDescription: "Design and development of the Spirit of Siam gym's online store. Product pages, cart and Stripe checkout in Thai baht, a 360° 3D viewer of the varsity jacket in a black studio, and product videos rendered in Blender for the gym's social media.",
      year: '2026',
      category: 'E-commerce // Product 3D',
      skillType: 'frontend',
      role: ['Full-Stack Development', 'Stripe Integration', 'Three.js 3D Viewer', 'Blender 3D Renders'],
      stack: ['Next.js', 'React 19', 'TypeScript', 'Tailwind CSS', 'Stripe', 'Three.js', 'GLSL', 'Blender', 'CLO 3D', 'Vercel'],
      objective: "Let the gym sell its merchandise online, with an easy checkout for Thai customers and a premium product presentation.",
      status: 'Live client project',
      liveUrl: 'https://spiritofsiamgym.com/shop',
      image: spiritOfSiamImg,
      hoverImage: spiritOfSiamHoverImg,
      featured: true,
      isThreeD: true,
      metrics: [
        { label: 'Type', value: 'Client project' },
        { label: 'Sector', value: 'E-commerce' }
      ]
    },
    {
      id: 'le-7-5-club',
      title: 'Le Sept Cinq Paris',
      client: 'Le 7.5 club',
      subtitle: 'Letting people feel an art venue before they step in',
      description: 'An immersive experience to explore the venue, its artistic programme, and activities.',
      longDescription: 'A redesign of the Sept Cinq Paris website, an independent hybrid art space. The experience introduces the venue, its programme, and activities through immersive art direction.',
      year: '2026',
      category: 'Showcase // Culture & venues',
      skillType: 'frontend',
      role: ['Art direction', 'Interface design', 'Front-end development'],
      stack: ['HTML', 'CSS', 'JavaScript', 'Motion design'],
      objective: 'Introduce the venue’s identity and make its programme easy to explore.',
      status: 'Redesign live',
      liveUrl: 'https://eliotlab.fr/leseptcinq/',
      image: septCinqImg,
      hoverImage: septCinqHoverImg,
      video: '/leseptcinq/video/hero-mix-1.mp4',
      featured: true,
    },
    {
      id: 'elora',
      title: 'Elora',
      client: 'Elora',
      subtitle: 'A Figma design turned into a pixel-perfect site',
      description: "Pixel-faithful front-end build of a Figma design crafted by UI designer Dylan Rambinaising.",
      longDescription: "Full development of the Elora website from a detailed Figma design created by UI designer Dylan Rambinaising. A close collaboration between design and development to faithfully translate every interaction, spacing rule, and visual micro-detail into a performant web experience.",
      year: '2026',
      category: 'Design // Figma to Code',
      skillType: 'design',
      role: ['Front-End Development', 'Figma-to-Code Integration', 'Responsive Design'],
      stack: ['React', 'TypeScript', 'Tailwind CSS', 'Vite', 'Figma'],
      objective: "Faithfully translate a Figma design into a responsive, high-performance website in close collaboration with the UI designer.",
      status: 'Client project, stopped before launch',
      liveUrl: 'https://elora-sitev3.vercel.app/',
      image: eloraImg,
      hoverImage: eloraHoverImg,
      featured: false,
      metrics: [
        { label: 'Role', value: 'Developer' },
        { label: 'UI Design', value: 'Dylan Rambinaising' }
      ]
    },
    {
      id: 'ping-paris',
      title: 'Ping Paris',
      client: 'Personal Project / PWA',
      subtitle: 'Urban Locator & Weather API',
      description: "Interactive mobile app to instantly locate outdoor ping-pong tables across Paris with live wind/rain data.",
      longDescription: "Ping Paris solves urban players' frustration by mapping all public table tennis spots on a Leaflet canvas synchronized with Open-Meteo live forecasts.",
      year: '2026',
      category: 'App // Mobile & PWA',
      skillType: 'app',
      role: ['Product Design', 'Front-End Development', 'Mapping API Integration'],
      stack: ['React', 'Leaflet Map', 'Open-Meteo API', 'PWA', 'Tailwind CSS', 'Geolocation'],
      objective: "Provide an ultra-fast outdoor utility accessible directly from any smartphone.",
      status: 'Active Iteration',
      liveUrl: 'https://pingparisapp.vercel.app/',
      githubUrl: 'https://github.com/eliothantute/pingparisapp',
      image: pingParisImg,
      hoverImage: pingParisHoverImg,
      featured: true,
      metrics: [
        { label: 'Weather Feed', value: 'Real-Time' }
      ]
    },
    {
      id: 'mindheart',
      title: 'MindHeart',
      client: 'MindHeart (startup)',
      subtitle: 'Landing Page & Love Personality Test',
      description: "Landing page for a startup offering an AI-assisted test to better understand the way you love, ending with a personal portrait.",
      longDescription: "One-page showcase for MindHeart: video hero, the 4 drivers and the method, a preview of the portrait, pricing and FAQ, built from a Claude Design mockup. The test flow is AI-assisted.",
      year: '2026',
      category: 'Startup // Landing Page',
      skillType: 'frontend',
      role: ['Mockup integration', 'Front-End Development', 'Deployment'],
      stack: ['HTML5', 'CSS3', 'JavaScript', 'Node build script', 'Vercel'],
      objective: "Present a new offer clearly and make people want to start the test.",
      status: 'Live',
      liveUrl: 'https://mindheart-site.vercel.app/',
      image: mindheartImg,
      hoverImage: mindheartProjectImg,
      featured: true,
    },
    {
      id: 'qwerty-studio',
      title: 'QWERTY Studio',
      client: 'QWERTY Studio (startup)',
      subtitle: 'Landing Page for an AI Director of Vertical Series',
      description: "Landing page for a Mac app that writes, cuts, budgets and edits TikTok, Reels and Shorts episodes from a single idea.",
      longDescription: "QWERTY Studio's public site: full-screen video hero, giant monospace type, episodes, method, features and pricing, with a Mac app download.",
      year: '2026',
      category: 'Startup // Landing Page',
      skillType: 'frontend',
      role: ['Front-End Development', 'Interface Design', 'Deployment'],
      stack: ['Next.js 16', 'React 19', 'TypeScript', 'Vercel'],
      objective: "Explain what the app does within seconds and drive downloads.",
      status: 'Live',
      liveUrl: 'https://landing-site-chi-two.vercel.app/',
      image: qwertyImg,
      hoverImage: qwertyHoverImg,
      featured: true,
    },
    {
      id: 'aum-paris',
      title: 'AUM Paris',
      client: 'AUM Paris',
      subtitle: 'A skincare shop on par with a luxury house',
      description: "Modern e-commerce showcase for luxury organic skincare with cart drawer, multi-currency selector and fluid visual interactions.",
      longDescription: "Full design and front-end development of the AUM Paris e-commerce flagship. Premium aesthetic focused on organic luxury skincare, featuring an instant cart drawer, multilingual localization (FR, EN, ES, IT), fluid liquid hover interactions, and friction-free checkout architecture.",
      year: '2026',
      category: 'E-Commerce // Luxury Skincare',
      skillType: 'frontend',
      role: ['Front-End Development', 'E-Commerce UI/UX', 'Checkout Flow', 'Web Performance'],
      stack: ['JavaScript (ES6+)', 'Modern CSS3', 'Cart Drawer', 'i18n Localization', 'Vite', 'Vercel'],
      objective: "Deliver a luxury shopping experience with instant load times, refined typography, and intuitive customer checkout.",
      status: 'Live',
      liveUrl: 'https://aum-paris.vercel.app/',
      image: aumParisImg,
      hoverImage: aumParisHoverImg,
      featured: true,
      metrics: [
        { label: 'Type', value: 'E-Commerce' },
        { label: 'Languages', value: 'FR • EN • ES • IT' },
        { label: 'Cart', value: 'Instant Drawer' }
      ]
    },
    {
      id: 'disfocus',
      title: 'DISFOCUS',
      client: 'DISFOCUS',
      subtitle: 'A 3D world shaped by an artist’s music',
      description: "Cyberpunk spatial 3D web experience with reactive WebGL shaders, integrated SoundCloud streaming, live video sets, and booking portal.",
      longDescription: "Art direction and creative front-end engineering for electronic music producer DISFOCUS. Dark, high-octane spatial universe powered by Three.js and custom GLSL shaders: real-time glitch distortion, reactive audio visualizer, seamless SoundCloud streaming integration, and live video archives.",
      year: '2026',
      category: 'Artist Showcase // 3D WebGL & Audio',
      skillType: 'frontend',
      role: ['Art Direction', 'Three.js / WebGL Development', 'Custom GLSL Shaders', 'Cyberpunk UI'],
      stack: ['Three.js', 'WebGL & Shaders GLSL', 'Audio Web API', 'GSAP', 'Vite', 'Vercel'],
      objective: "Engineer a striking visual identity and interactive spatial universe matching the artist's live energy to engage labels and bookers.",
      status: 'Live',
      liveUrl: 'https://disfocus.vercel.app/',
      image: disfocusImg,
      hoverImage: disfocusHoverImg,
      featured: true,
      isThreeD: true,
      metrics: [
        { label: 'Role', value: 'Design / Developer' },
        { label: 'Client', value: 'Disfocus (DJ Producer)' }
      ]
    },
    {
      id: 'chouquette',
      title: 'Chouquette — La Manufacture',
      client: 'Chouquette — La Manufacture',
      subtitle: 'Making people want to visit the shop, from their phone',
      description: "Mobile-first showcase site for an artisan bakery-caterer inside the covered Marché Saint-Martin: seasonal menu, live opening hours, and 1-tap calling.",
      longDescription: "A warm, mobile-first showcase built for a Parisian bakery-caterer at the heart of the covered Marché Saint-Martin. Immersive video hero, category-filterable menu (pastries, salads, bakery, grocery), live real-time opening-hours status, featured customer reviews, and 1-tap calling for catering orders.",
      year: '2026',
      category: 'Showcase // Craft & Mobile-First',
      skillType: 'frontend',
      role: ['Product Design', 'Mobile-First UI/UX', 'Front-End Engineering', 'Web Performance'],
      stack: ['Semantic HTML5', 'Modern CSS3', 'Vanilla JavaScript', 'Live Hours Engine', 'Schema.org SEO', 'Vercel'],
      objective: "Give a craft market address an online showcase worthy of its know-how: a clear menu, reliable hours, and one-tap contact.",
      status: 'Live',
      liveUrl: 'https://chouquette-la-manufacture.vercel.app/',
      image: chouquetteImg,
      hoverImage: chouquetteHoverImg,
      featured: true,
      metrics: [
        { label: 'Menu', value: '4 categories' },
        { label: 'Hours', value: 'Real-time' },
        { label: 'Order', value: '1-tap call' }
      ]
    },
    {
      id: 'motion-study',
      title: 'Sound to Picture',
      client: 'Composition & Motion',
      subtitle: 'Music Composition & Cinematic Rhythm',
      description: 'Cinematic pacing, light choreography, and architectural tension driving an immersive sound composition.',
      longDescription: 'Original music score and sound design synchronized to a large-format motion study. Exploring electronic textures, minimal rhythms, and spatial cinematic atmosphere.',
      year: '2026',
      category: 'Music Composition // Sound Design',
      skillType: 'music',
      role: ['Music Composition', 'Sound Design', 'Audio Production', 'Art Direction'],
      stack: ['Audio Production', 'Sound Design', 'Cinematic Scoring', 'Ableton / DAW'],
      objective: 'Score an immersive cinematic piece synchronized with precision visual motion.',
      status: 'YouTube Video Available',
      liveUrl: 'https://www.youtube.com/watch?v=p_tCq55WbfA',
      youtubeId: 'p_tCq55WbfA',
      image: 'https://img.youtube.com/vi/p_tCq55WbfA/maxresdefault.jpg',
      hoverImage: motionStudyHoverImg,
      featured: true,
      metrics: [
        { label: 'Format', value: '4K Video' },
        { label: 'Platform', value: 'YouTube' },
        { label: 'Style', value: 'Cinematic' }
      ]
    },
    {
      id: 'nari-os',
      title: 'NARI OS',
      client: 'NARI',
      subtitle: 'Autonomous Voice Agent Landing Page',
      description: "Showcase site for a sovereign French voice AI agent able to operate a computer through voice commands.",
      longDescription: "Visual identity creation and front-end integration for NARI, an autonomous voice agent orchestrating multiple AIs. A sober, spatial art direction (galaxy background, condensed typography) embodies a premium, sovereign French technology, paired with a monthly and lifetime pricing structure.",
      year: '2026',
      category: 'Design // Brand & UI/UX',
      skillType: 'design',
      role: ['Brand Design', 'Front-End Development', 'UI/UX'],
      stack: ['React', 'TypeScript', 'Tailwind CSS', 'Vite'],
      objective: "Translate the promise of a premium, sovereign voice AI into a sober and credible web experience.",
      status: 'Live',
      liveUrl: 'https://nari-os-sigma.vercel.app/',
      image: nariOsImg,
      hoverImage: nariOsProjectImg,
      featured: false,
      metrics: [
        { label: 'Positioning', value: '🇫🇷 Sovereign' },
        { label: 'Role', value: 'Brand + Front-End' }
      ]
    },
    {
      id: 'roadmap',
      title: 'Roadmap',
      client: 'Personal Project / Mobile App',
      subtitle: 'AI Goal Planning & Heart Coherence',
      description: "iOS, Android and web app that turns a goal into a path of small AI-generated steps, with a guided visualization session.",
      longDescription: "Roadmap breaks each goal into stages and concrete tasks using AI (Gemini, with Claude as fallback) and only shows the next action. If the user drops off for a few days, the path recalculates without guilt. After each goal, a 90-second heart-coherence session guides breathing (4 s / 6 s) with an animated bubble, a generated ambient pad and a soft synthesized voice, to visualize the goal already achieved.",
      year: '2026',
      category: 'App // Mobile & AI',
      skillType: 'app',
      role: ['Product Design', 'React Native Development', 'AI Integration', 'Sound Design'],
      stack: ['React Native', 'Expo', 'TypeScript', 'Expo Router', 'Gemini API', 'Expo Audio', 'Vercel'],
      objective: "Help people move from intention to action: one next step, always within reach.",
      status: 'Live, Active Iteration',
      liveUrl: 'https://roadmap-sooty-two.vercel.app',
      githubUrl: 'https://github.com/eliothantute/roadmap',
      image: roadmapImg,
      hoverImage: roadmapHoverImg,
      featured: true,
      metrics: [
        { label: 'Platforms', value: 'iOS · Android · Web' },
        { label: 'Languages', value: 'FR · EN' },
        { label: 'Guided Session', value: '6 Breaths' }
      ]
    },
  ]
};

export interface ProfileContent {
  name: string;
  role: string;
  badge: string;
  heroPitch: string;
  heroHighlight: string[];
  aboutTitle: string;
  aboutParagraph1: string;
  aboutParagraph2: string;
  pillars: ProfilePillar[];
}

export const profileData: Record<'fr' | 'en', ProfileContent> = {
  fr: {
    name: 'Eliot Hantute',
    role: 'Creative Front-End Developer & UI Designer',
    badge: 'Disponible pour missions & CDI',
    heroPitch:
      "J'aime concevoir des interfaces soignées, des sites vitrines et des landing pages captivantes, sublimés par des animations fluides et de la 3D interactive.",
    heroHighlight: [
      'React & Three.js / R3F',
      'Développement Assisté par IA',
      'UI/UX & Design Systems',
      'Intégration & Déploiement Continu'
    ],
    aboutTitle: 'Développeur Créatif & Front-End Augmenté par l’IA',
    aboutParagraph1:
      'Basé à Paris, je combine direction artistique, rigueur du design et flux d’ingénierie augmentés par l’IA pour concevoir des expériences web immersives, performantes et prêtes pour la production.',
    aboutParagraph2:
      'Du design system Figma au code de production, j’orchestre les outils IA de dernière génération (Gemini, Claude, Antigravity) pour itérer 3× plus vite tout en maintenant des standards de code irréprochables.',
    pillars: [
      {
        id: 'creative-dev',
        title: 'Front-End Créatif',
        subtitle: 'Web 3D, R3F & micro-interactions',
        description:
          'Maîtrise du trio React 19 + Tailwind CSS + Three.js / React Three Fiber (R3F) pour concevoir des scènes spatiales, shaders et animations interactives fluides.',
        highlight: 'React 19 • Three.js / R3F • Motion'
      },
      {
        id: 'ai-augmented',
        title: 'Design UI/UX & Systèmes',
        subtitle: 'De Figma au code haute fidélité',
        description:
          'Direction artistique, typographie, design systems et intégration fidèle de maquettes Figma avec attention extrême aux détails et micro-animations.',
        highlight: 'Figma → Code • Design Systems • UI/UX'
      },
      {
        id: 'full-lifecycle',
        title: 'Applications & IA',
        subtitle: 'PWA, agents autonomes & cloud',
        description:
          'Applications web complètes, PWA hors-ligne, orchestration de modèles LLM et déploiement continu à haute disponibilité sur Vercel.',
        highlight: 'PWA • LLMs & Agents • CI/CD Vercel'
      }
    ]
  },
  en: {
    name: 'Eliot Hantute',
    role: 'Creative Front-End Developer & UI Designer',
    badge: 'Available for Missions & Full-Time',
    heroPitch:
      'I love crafting polished interfaces, showcase websites, and immersive landing pages brought to life with fluid animations and interactive 3D.',
    heroHighlight: [
      'React & Three.js / R3F',
      'AI-Augmented Engineering',
      'UI/UX & Design Systems',
      'Full-Lifecycle Delivery'
    ],
    aboutTitle: 'Creative Developer & AI-Augmented Front-End',
    aboutParagraph1:
      'Based in Paris, I bridge art direction, detail-oriented design, and AI-augmented engineering workflows to build immersive, performant, and production-ready web experiences.',
    aboutParagraph2:
      'From Figma design systems to production-grade code, I orchestrate modern AI tooling (Gemini, Claude, Antigravity) to iterate 3× faster while maintaining uncompromising standards of code quality.',
    pillars: [
      {
        id: 'creative-dev',
        title: 'Creative Front-End',
        subtitle: '3D Web, R3F & micro-interactions',
        description:
          'Mastery of React 19 + Tailwind CSS + Three.js / React Three Fiber (R3F) to deliver spatial experiences, custom shaders, and polished interactive motion.',
        highlight: 'React 19 • Three.js / R3F • Motion'
      },
      {
        id: 'ai-augmented',
        title: 'UI/UX Design & Systems',
        subtitle: 'From Figma to high-fidelity code',
        description:
          'Art direction, typography, design systems, and pixel-perfect Figma integration with extreme care for micro-interactions.',
        highlight: 'Figma → Code • Design Systems • UI/UX'
      },
      {
        id: 'full-lifecycle',
        title: 'Applications & AI',
        subtitle: 'PWA, autonomous agents & cloud',
        description:
          'Full web applications, offline PWAs, LLM orchestration, and continuous high-availability deployment on Vercel.',
        highlight: 'PWA • LLMs & Agents • CI/CD Vercel'
      }
    ]
  }
};

export const skillsCategories = [
  {
    type: 'frontend' as const,
    title: { fr: 'Front-End & 3D', en: 'Front-End & 3D' },
    subtitle: { fr: 'React 19, Three.js, R3F & Motion', en: 'React 19, Three.js, R3F & Motion' },
    description: {
      fr: 'Développement d’interfaces immersives, animations fluides au 60 FPS, WebGL, Three.js et composants réactifs modernes.',
      en: 'Immersive UI engineering, smooth 60 FPS animations, WebGL, Three.js and modern reactive components.'
    },
    skills: ['React 19', 'TypeScript', 'Three.js / R3F', 'Tailwind CSS', 'Framer Motion', 'Vite / Next.js', 'WebGL Shaders'],
    projectIds: ['atelier-berger']
  },
  {
    type: 'design' as const,
    title: { fr: 'Design & UI/UX', en: 'Design & UI/UX' },
    subtitle: { fr: 'Figma, Design Systems & DA', en: 'Figma, Design Systems & Art Direction' },
    description: {
      fr: 'Direction artistique contemporaine, conception de design systems scalables, prototypage Figma haute fidélité et intégration pixel-perfect.',
      en: 'Contemporary art direction, scalable design systems, high-fidelity Figma prototyping and pixel-perfect integration.'
    },
    skills: ['UI/UX Design', 'Figma vers Code', 'Design Systems', 'Micro-interactions', 'Typographie', 'Wireframing', 'Brand Identity'],
    projectIds: ['elora', 'nari-os']
  },
  {
    type: 'app' as const,
    title: { fr: 'Applications & IA', en: 'Applications & AI' },
    subtitle: { fr: 'PWA, Logiciels & Agents IA', en: 'PWA, Software & AI Agents' },
    description: {
      fr: 'Applications web complètes, PWA géolocalisées, intégration de modèles LLMs (Claude, Gemini), agents autonomes et déploiement cloud CI/CD.',
      en: 'Full-stack web applications, geolocated PWAs, LLM integration (Claude, Gemini), autonomous agents and CI/CD cloud deployment.'
    },
    skills: ['PWA & Mobile', 'APIs & Geolocation', 'LLMs & Agents IA', 'Claude Code / Antigravity', 'CI/CD & Vercel', 'Performance Optimization'],
    projectIds: ['ping-paris']
  },
  {
    type: 'music' as const,
    title: { fr: 'Composition Musicale', en: 'Music Composition' },
    subtitle: { fr: 'Sound Design & Musique à l’Image', en: 'Sound Design & Scoring' },
    description: {
      fr: 'Composition originale, paysages sonores immersifs, arrangements cinématiques et synchronisation sur créations visuelles.',
      en: 'Original composition, immersive soundscapes, cinematic arrangements and scoring synchronized to visual motion.'
    },
    skills: ['Sound Design', 'Composition Musicale', 'Production Sonore', 'Arrangements', 'Mixage & Mastering', 'Atmosphère & Synthèse'],
    projectIds: ['motion-study', 'spatial-flow']
  }
];

export const stackCategoriesData: Record<'fr' | 'en', StackCategory[]> = {
  fr: [
    {
      id: 'frontend-creative',
      name: 'Front-End & Creative',
      tag: 'Core Technologies',
      description: 'Développement d’interfaces réactives, animations soignées et scènes 3D interactives.',
      skills: [
        'React',
        'Vite',
        'Tailwind CSS',
        'Three.js / React Three Fiber (R3F)',
        'HTML5 & CSS3',
        'JavaScript / TypeScript'
      ]
    },
    {
      id: 'ai-agentic',
      name: 'IA & Applications agentiques',
      tag: 'AI-Augmented Power',
      description: 'Intégration de modèles fondateurs, agents autonomes et flux de code augmentés.',
      skills: [
        'Intégration de LLMs (Gemini, Claude)',
        'Architecture d’agents',
        'Prototypage assisté par IA',
        'Tooling IA (Claude Code, Antigravity)',
        'Prompt Engineering & Orchestration'
      ]
    },
    {
      id: 'design-prototyping',
      name: 'Design & Prototypage',
      tag: 'Visual Craft',
      description: 'Direction artistique, ergonomie utilisateur, design systems et maquettes haute fidélité.',
      skills: [
        'UI/UX Design',
        'Design Systems',
        'Antigravity',
        'Figma',
        'Micro-interactions',
        'Wireframing & Spécifications'
      ]
    },
    {
      id: 'workflow-deployment',
      name: 'Workflow & Déploiement',
      tag: 'Production Ready',
      description: 'Outillage professionnel, intégration continue et déploiement cloud haute disponibilité.',
      skills: [
        'Git / GitHub',
        'VS Code',
        'CI/CD Pipelines',
        'Déploiement web (Vercel, Netlify...)',
        'Optimisation & Performance (Lighthouse)'
      ]
    }
  ],
  en: [
    {
      id: 'frontend-creative',
      name: 'Front-End & Creative',
      tag: 'Core Technologies',
      description: 'Responsive UI engineering, fluid motion, and interactive 3D spatial scenes.',
      skills: [
        'React',
        'Vite',
        'Tailwind CSS',
        'Three.js / React Three Fiber (R3F)',
        'HTML5 & CSS3',
        'JavaScript / TypeScript'
      ]
    },
    {
      id: 'ai-agentic',
      name: 'AI & Agentic Systems',
      tag: 'AI-Augmented Power',
      description: 'Foundation model integration, autonomous agent architectures, and augmented code flows.',
      skills: [
        'LLM Integration (Gemini, Claude)',
        'Agent Architecture',
        'AI-Assisted Prototyping',
        'AI Tooling (Claude Code, Antigravity)',
        'Prompt Engineering & Orchestration'
      ]
    },
    {
      id: 'design-prototyping',
      name: 'Design & Prototyping',
      tag: 'Visual Craft',
      description: 'Art direction, user experience, scalable design systems, and high-fidelity prototypes.',
      skills: [
        'UI/UX Design',
        'Design Systems',
        'Antigravity',
        'Figma',
        'Micro-interactions',
        'Wireframing & Spec Design'
      ]
    },
    {
      id: 'workflow-deployment',
      name: 'Workflow & Deployment',
      tag: 'Production Ready',
      description: 'Modern developer tooling, continuous integration, and scalable cloud deployment.',
      skills: [
        'Git / GitHub',
        'VS Code',
        'CI/CD Pipelines',
        'Web Deployment (Vercel, Netlify...)',
        'Performance & Auditing (Lighthouse)'
      ]
    }
  ]
};

export const skillsList = [
  { name: 'React 19 / Vite', level: '96%', cat: 'Core Front-End' },
  { name: 'Three.js / R3F', level: '94%', cat: '3D Web & Shaders' },
  { name: 'Tailwind CSS', level: '98%', cat: 'UI Craft & Systems' },
  { name: 'AI Tooling & LLMs', level: '95%', cat: 'Agentic Workflows' },
  { name: 'UI/UX & Figma', level: '92%', cat: 'Product Design' },
  { name: 'TypeScript', level: '90%', cat: 'Type Safety' },
  { name: 'CI/CD & Vercel', level: '92%', cat: 'Deployment & Ops' }
];
