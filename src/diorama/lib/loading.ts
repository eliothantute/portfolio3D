// Chargement de la scène : progression des assets (LOAD_PROGRESS, detail = 0..1) puis SCENE_READY une fois tout
// téléchargé, les shaders compilés et les premières images rendues (l'écran de chargement de Diorama.tsx se retire alors).
export const LOAD_PROGRESS = "diorama-progress";
export const SCENE_READY = "diorama-ready";
export const loadState = { ready: false };

// Mobile (mode lite) : variantes allégées des modèles (textures ≤ 1024 px, sans normal maps), générées depuis les
// originaux — moins à télécharger et 4× moins de mémoire GPU par texture (l'iPhone ferme l'onglet au-delà de son quota).
// index.html applique la même règle pour lancer les téléchargements avant le JS.
import { LITE } from "./device";
export const modelUrl = (name: string) => `/diorama/models/${LITE ? "mobile/" : ""}${name}.glb`;

// Assets de la première image, préchargés dès le HTML (layout.tsx) pour ne pas attendre le JS de la scène.
export const PRELOAD_MODELS = ["macbook", "noodles_bowl_sf", "lays_bag", "mini_figurine", "iphone"].map(modelUrl);
export const PRELOAD_TEXTURES = ["/diorama/textures/notebook_cover.jpg", "/diorama/textures/notebook_spread.jpg", "/diorama/textures/pocari_label.jpg", "/diorama/textures/bit_studio_flyer.jpg"];
