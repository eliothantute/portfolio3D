# Eliot Lab — portfolio & diorama 3D

Portfolio d'Eliot Hantute, développeur front-end créatif (Paris). L'entrée du site est un **diorama 3D interactif** : un bureau où chaque objet réagit, construit avec **React Three Fiber**, des **shaders GLSL** écrits à la main et un **pipeline de post-traitement**.

**▶ Voir la scène en ligne : [eliotlab.fr](https://eliotlab.fr)**

[![Démo de 20 secondes du diorama : choix Visiteur / Recruteur sur l'écran, dézoom sur le bureau, passage en mode nuit](docs/diorama-20s.webp)](docs/diorama-20s.mp4)

*Démo de 20 s (cliquer l'image pour la version vidéo haute qualité, [`docs/diorama-20s.mp4`](docs/diorama-20s.mp4)) : l'écran d'accueil du MacBook, le dézoom sur le bureau, puis le passage en mode nuit. Capture image par image sur la vraie trajectoire de caméra du site.*

## Ce qui est fait en React Three Fiber

Tout le code du diorama est dans [`src/diorama/`](src/diorama) (~30 composants, `@react-three/fiber` 9, `@react-three/drei` 10, `three` 0.185).

- **Scène déclarative** : chaque objet du bureau est un composant React (lampe, ventilateur, carnet, iPhone, bol de ramen, chips, rouleau, souris…). Modèles glTF compressés (meshopt), chargés avec `useGLTF`, avec des **variantes mobiles allégées**.
- **Caméra pilotée par le défilement** : trajectoire par plans clés ([`cameraKeyframes.ts`](src/diorama/lib/cameraKeyframes.ts), [`CameraRig.tsx`](src/diorama/components/CameraRig.tsx)), parcours dédié en portrait ; au tactile, un balayage = un plan.
- **Interactions par raycast** : toucher ≠ glisser (`useTap`), clic sur les objets, souris du bureau « saisissable » qui pilote un curseur virtuel sur l'écran du MacBook.
- **Objets animés et simulés** : lampe articulée, ventilateur oscillant, rouleau de papier qui se déroule feuille par feuille, **paquet de chips froissable** (déformation des sommets côté CPU, plis, retour élastique), pot à stylos qui vibre, carnet à couverture pivotante et pages tournantes, vapeur du bol.
- **Interfaces dessinées dans des textures** : l'écran du MacBook (choix Visiteur / Recruteur, projets phares), l'iPhone (écran de verrouillage à l'heure réelle du visiteur, fiche de contact) et le carnet sont des canvas 2D utilisés comme textures, cliquables via les coordonnées UV.
- **Éclairage** : soleil filtré par des palmes (`SpotLight` avec `light.map` animée), halo de l'écran (`RectAreaLight`), `Environment` + `Lightformer`, ombres portées et `ContactShadows`.
- **Fenêtre en portail stencil** : un ciel complet (jour / nuit, avion, soucoupe, étoiles filantes) visible uniquement à travers la vitre.
- **Cycle jour / nuit** partagé avec le reste du site (thème, ambiance, éclairage).
- **Performance** : `PerformanceMonitor` (baisse de qualité automatique), **mode « lite »** mobile, chargement différé du ciel, de l'avion et de la soucoupe, chunk dédié téléchargé seulement quand l'intro est jouée.
- **Audio procédural (Web Audio)** : bruitages des objets synthétisés, oiseaux le jour, criquets la nuit, ventilateur, musique de fond le jour.

## Ce qui est fait en shaders (GLSL)

| Shader | Fichier | Ce qu'il fait |
| --- | --- | --- |
| Ciel de la fenêtre | [`WindowScene.tsx`](src/diorama/components/WindowScene.tsx) | `ShaderMaterial` qui échantillonne une texture équirectangulaire selon la direction du regard (vraie parallaxe derrière la vitre), filtrage bicubique, masque de netteté, fondu jour / nuit ; la nuit : voile de Voie lactée par mipmaps et étoiles procédurales |
| Étoiles et étoiles filantes | [`NightStars.tsx`](src/diorama/components/NightStars.tsx) | ~9 000 points avec scintillement (vertex + fragment) et traînées de météores |
| Traînée de l'avion, lueur de la soucoupe | [`WindowScene.tsx`](src/diorama/components/WindowScene.tsx) | Bouffées qui s'élargissent et s'effacent, quad additif lumineux |
| Bouillon du ramen | [`NoodlesBowl.tsx`](src/diorama/components/NoodlesBowl.tsx) | `MeshPhysicalMaterial` étendu par `onBeforeCompile` : émulsion marbrée procédurale, gouttes d'huile (couverture et reflet), dérive lente ; correction HSV du jaune d'œuf |
| Pot à stylos | [`PenKit.tsx`](src/diorama/components/PenKit.tsx) | Vertex shader (`onBeforeCompile`) qui secoue le haut des stylos, pondéré par la hauteur |

## Post-traitement

Via `@react-three/postprocessing` / `postprocessing` ([`Effects.tsx`](src/diorama/components/Effects.tsx)) :

- **N8AO** : occlusion ambiante ;
- **Bloom** (flou par mipmaps) ;
- **Tone mapping ACES Filmic** ;
- **Vignette** ;
- **SMAA** : anticrénelage.

Trois niveaux de qualité (complet, allégé, minimal) : le niveau baisse tout seul si la machine peine. Sur mobile, le post-traitement est remplacé par le tone mapping du moteur, un anticrénelage MSAA et des ombres portées.

## Le reste du site

React 19, React Router 7, Tailwind 4, Framer Motion, GSAP et Lenis ; pré-rendu statique au build ; hébergé sur GitHub Pages (déploiement à chaque `push` sur `main`).

## Lancer en local

```bash
npm install
npm run dev      # http://localhost:3005 (ajouter ?intro=1 pour rejouer l'intro 3D)
npm run build    # build + pré-rendu statique
npm run lint     # vérification TypeScript
```

Paramètres de test : `?lite=1` force le mode mobile, `?q=0|1|2` force le niveau de qualité du post-traitement.
