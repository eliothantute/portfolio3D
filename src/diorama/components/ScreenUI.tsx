import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { ThreeEvent } from "@react-three/fiber";
import { DESK_CLICK, deskCursor, scroll, site } from "@/src/diorama/lib/scroll";
import { ENTER, VISIT } from "@/src/diorama/lib/enter";
import { raycastIfVisible, useTap } from "@/src/diorama/lib/useTap";
import { laptop } from "@/src/diorama/lib/laptop";
import { landing } from "@/src/diorama/intro";
import { projectsData } from "@/src/data/projects";
import { SELECTED } from "@/src/content/siteMenu";

// Interface « sur » l'écran du MacBook : un plan collé à la dalle (centre/orientation lus dans macbook.glb :
// nœud MacBook_Screen, rotation −18° en X ; dalle 0,286 × 0,186 m). Deux écrans, dessinés sur un canvas 2D → texture
// (même post-traitement que le reste de la scène) :
//  1. le choix : deux gros boutons « Visiteur » (entrer dans le site) / « Recruteur » (les projets phares) ;
//  2. les projets phares : une ligne par projet (clic = ouvre sa page), « Tous les projets », « Retour ».
const CW = 2048, CH = 1331;
const SHOW_FROM = 0; // visible dès l'ouverture (plan serré sur l'écran) : le choix Visiteur / Recruteur est la première chose qu'on voit
const MONO = `"Space Mono", ui-monospace, Menlo, Consolas, monospace`;
// projets phares montrés au recruteur : les premiers de la sélection du site, dans son ordre
const PICKS = SELECTED.filter((id) => id !== 'diorama').slice(0, 4)
  .map((id) => projectsData.fr.find((p) => p.id === id))
  .filter((p): p is NonNullable<typeof p> => !!p);

type Mode = "choice" | "picks" | "hero" | "enter"; // "enter" : tout en bas du défilement, un seul bouton « Accéder au site »
// après « Explorer le bureau » : l'écran affiche l'accueil du portfolio (capture du hero), toucher l'écran y entre
const HERO_BOXES: Box[] = [[0, 0, 2048, 1331]];
const heroImg = typeof Image !== "undefined" ? new Image() : null;
// zones cliquables, en pixels du canvas (x0, y0, x1, y1)
type Box = [number, number, number, number];
const CHOICE_BOXES: Box[] = [[96, 300, 1010, 1090], [1038, 300, 1952, 1090]]; // 0 visiteur, 1 recruteur
const ROW_Y0 = 330, ROW_H = 165;
const PICK_BOXES: Box[] = [
  ...PICKS.map((_, i): Box => [96, ROW_Y0 + i * ROW_H, CW - 96, ROW_Y0 + (i + 1) * ROW_H]),
  [96, ROW_Y0 + PICKS.length * ROW_H + 50, CW - 96, ROW_Y0 + PICKS.length * ROW_H + 210], // « tous les projets »
  [1480, 70, CW - 80, 190], // « retour »
];
const ALL_INDEX = PICKS.length, BACK_INDEX = PICKS.length + 1;
const boxesFor = (mode: Mode) => (mode === "choice" ? CHOICE_BOXES : mode === "hero" || mode === "enter" ? HERO_BOXES : PICK_BOXES);

// même papier que le site (index.css, --paper) : on plonge dans l'écran et on arrive sur la même matière
const PAPER = "#eae6df";
const INK = "#0a0a0c";
const GREY = "#737373";

function frame(ctx: CanvasRenderingContext2D, right: string) {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, CW, CH);
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#34d399";
  ctx.beginPath(); ctx.arc(112, 128, 18, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = `800 64px ${MONO}`;
  ctx.textAlign = "left";
  ctx.fillText("ELIOT LAB", 146, 150);
  ctx.fillStyle = GREY;
  ctx.font = `500 48px ${MONO}`;
  ctx.textAlign = "right";
  ctx.fillText(right, CW - 96, 150);
  ctx.textAlign = "left";
  ctx.font = `500 42px ${MONO}`;
  ctx.fillText("DÉVELOPPEUR FRONT-END CRÉATIF — PARIS", 96, CH - 70);
}

const outline = (ctx: CanvasRenderingContext2D, [x0, y0, x1, y1]: Box, on: boolean) => {
  ctx.fillStyle = on ? INK : PAPER;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  ctx.strokeStyle = INK; ctx.lineWidth = 6;
  ctx.strokeRect(x0 + 3, y0 + 3, x1 - x0 - 6, y1 - y0 - 6);
};

// « Chouquette — La Manufacture » → « Chouquette » ; « Redesign Site vitrine + tunnel billeterie // Culture » → « REDESIGN SITE VITRINE »
const shortTitle = (t: string) => t.split(" — ")[0];
const shortCategory = (c: string) => {
  const t = c.split("//")[0].split(" + ")[0].trim().toUpperCase();
  return t.length > 22 ? t.slice(0, 21).trimEnd() + "…" : t;
};

function draw(ctx: CanvasRenderingContext2D, hover: number, mode: Mode) {
  if (mode === "enter") {
    frame(ctx, "P O R T F O L I O");
    const box: Box = [96, 420, CW - 96, 960];
    const on = hover === 0;
    ctx.fillStyle = on ? PAPER : INK;
    ctx.fillRect(box[0], box[1], box[2] - box[0], box[3] - box[1]);
    ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.strokeRect(box[0] + 4, box[1] + 4, box[2] - box[0] - 8, box[3] - box[1] - 8);
    ctx.textAlign = "center";
    ctx.fillStyle = on ? INK : PAPER;
    ctx.font = `800 140px ${MONO}`;
    ctx.fillText("ACCÉDER AU SITE →", CW / 2, 740, CW - 300);
    ctx.textAlign = "left";
    return;
  }
  if (mode === "hero") {
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, CW, CH);
    if (heroImg?.complete && heroImg.naturalWidth) ctx.drawImage(heroImg, 0, 0, CW, CH);
    if (hover === 0) { ctx.strokeStyle = INK; ctx.lineWidth = 14; ctx.strokeRect(7, 7, CW - 14, CH - 14); }
    return;
  }
  if (mode === "choice") {
    frame(ctx, "P O R T F O L I O");
    const labels = [[["EXPLORER", "LE BUREAU"], "CLIQUE SUR LES OBJETS ↓"], [["ALLER", "AU SITE"], "PROJETS ET CONTACT ↗"]];
    CHOICE_BOXES.forEach((box, i) => {
      const on = hover === i;
      outline(ctx, box, on);
      const cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2;
      ctx.textAlign = "center";
      ctx.fillStyle = on ? PAPER : INK;
      ctx.font = `800 118px ${MONO}`;
      (labels[i][0] as string[]).forEach((line, k) => ctx.fillText(line, cx, cy - 40 + k * 120));
      ctx.fillStyle = on ? "#a3a3a3" : GREY;
      ctx.font = `500 46px ${MONO}`;
      ctx.fillText(labels[i][1] as string, cx, cy + 190);
    });
    return;
  }
  frame(ctx, "← RETOUR");
  if (hover === BACK_INDEX) { // « retour » survolé : souligné
    ctx.fillStyle = INK; ctx.fillRect(CW - 96 - 300, 172, 300, 6);
  }
  ctx.textAlign = "left"; ctx.fillStyle = GREY; ctx.font = `500 46px ${MONO}`;
  ctx.fillText("PROJETS PHARES", 96, 268);
  PICKS.forEach((p, i) => {
    const [x0, y0, x1, y1] = PICK_BOXES[i];
    const on = hover === i;
    ctx.fillStyle = on ? INK : PAPER; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    ctx.fillStyle = INK; ctx.fillRect(x0, y0, x1 - x0, 4); // filet du haut
    const cy = (y0 + y1) / 2;
    ctx.textAlign = "left";
    ctx.fillStyle = on ? "#a3a3a3" : GREY; ctx.font = `500 46px ${MONO}`;
    ctx.fillText(String(i + 1).padStart(2, "0"), x0 + 28, cy + 16);
    ctx.fillStyle = on ? PAPER : INK; ctx.font = `800 84px ${MONO}`;
    ctx.fillText(shortTitle(p.title), x0 + 190, cy + 28);
    ctx.textAlign = "right";
    ctx.fillStyle = on ? "#a3a3a3" : GREY; ctx.font = `500 36px ${MONO}`;
    ctx.fillText(shortCategory(p.category) + "  ↗", x1 - 28, cy + 14);
  });
  const last = PICK_BOXES[ALL_INDEX];
  ctx.fillStyle = INK; ctx.fillRect(96, ROW_Y0 + PICKS.length * ROW_H, CW - 192, 4);
  outline(ctx, last, hover === ALL_INDEX);
  ctx.textAlign = "center"; ctx.fillStyle = hover === ALL_INDEX ? PAPER : INK; ctx.font = `800 70px ${MONO}`;
  ctx.fillText("TOUS LES PROJETS →", CW / 2, (last[1] + last[3]) / 2 + 24);
}

// index de la zone sous (u, v) (coordonnées de texture, v = 0 en bas), -1 si aucune
const rowAt = (u: number, v: number, mode: Mode) => {
  const x = u * CW, y = (1 - v) * CH;
  return boxesFor(mode).findIndex(([x0, y0, x1, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1);
};

// curseur macOS (flèche noire bordée de blanc) dessiné une fois sur un petit canvas
function makeCursorTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  g.translate(8, 4); g.scale(2.2, 2.2);
  g.beginPath();
  g.moveTo(0, 0); g.lineTo(0, 22); g.lineTo(5.5, 17); g.lineTo(9, 25); g.lineTo(12.5, 23.5); g.lineTo(9, 15.5); g.lineTo(16, 15.5); g.closePath();
  g.fillStyle = "#000"; g.strokeStyle = "#fff"; g.lineWidth = 1.6; g.lineJoin = "round";
  g.stroke(); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const COARSE = typeof window !== "undefined" && matchMedia("(pointer: coarse)").matches;
// flèche ≈ 40 px sur une dalle de 1280 px ; au doigt (petit écran) un peu plus grande pour rester visible
const SCREEN_W = 0.286, SCREEN_H = 0.186, CURSOR = COARSE ? 0.017 : 0.011;

export default function ScreenUI() {
  const cursorRef = useRef<THREE.Mesh>(null);
  const cursorTex = useMemo(makeCursorTexture, []);
  const realHover = useRef(false); // vrai pointeur au-dessus du bouton : il a la priorité sur le curseur virtuel
  const mesh = useRef<THREE.Mesh>(null);
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const hover = useRef(-1);
  const mode = useRef<Mode>("choice");
  const before = useRef<Mode>("choice"); // écran à rétablir quand on remonte depuis le bas
  const { canvas, ctx, tex } = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = CW; canvas.height = CH;
    const ctx = canvas.getContext("2d")!;
    draw(ctx, -1, "choice");
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return { canvas, ctx, tex };
  }, []);
  useEffect(() => () => { tex.dispose(); document.body.style.cursor = ""; }, [tex]);
  // « Explorer le bureau » (bouton de l'écran ou du bas) : l'écran passe sur le hero du site
  useEffect(() => {
    const show = () => { mode.current = "hero"; hover.current = -1; draw(ctx, -1, "hero"); tex.needsUpdate = true; };
    if (heroImg && !heroImg.src) heroImg.src = "/diorama/textures/screen_hero.jpg";
    window.addEventListener(VISIT, show);
    return () => window.removeEventListener(VISIT, show);
  }, [ctx, tex]);
  // la police mono peut arriver après le premier dessin
  useEffect(() => { document.fonts?.ready.then(() => { draw(ctx, hover.current, mode.current); tex.needsUpdate = true; }); }, [ctx, tex]);

  const setHover = (i: number) => {
    if (i === hover.current) return;
    hover.current = i;
    draw(ctx, i, mode.current);
    tex.needsUpdate = true;
    document.body.style.cursor = i >= 0 ? "pointer" : "";
  };

  useFrame((_, dt) => {
    if (!mesh.current || !mat.current) return;
    // écran rabattu, ou plongée en cours : bouton masqué (on voit alors l'accueil du site, la vidéo de l'écran)
    const target = scroll.progress >= SHOW_FROM && !laptop.closed && laptop.c < 0.01 && site.index < 0 ? 1 : 0;
    const o = THREE.MathUtils.damp(mat.current.opacity, target, 6, dt);
    mat.current.opacity = o;
    mesh.current.visible = o > 0.01; // masqué = non cliquable
    if (target === 0 && hover.current >= 0) setHover(-1);
    // écran masqué (on est remonté) : le prochain passage recommence par le choix Visiteur / Recruteur
    if (target === 0 && o < 0.02 && mode.current !== "choice") { mode.current = "choice"; draw(ctx, -1, "choice"); tex.needsUpdate = true; }

    // tout en bas du défilement : l'écran propose d'accéder au site ; on remonte : il reprend ce qu'il affichait
    const end = scroll.progress >= 0.88;
    if (end !== (mode.current === "enter") && (end || scroll.progress < 0.85)) {
      if (end) before.current = mode.current;
      mode.current = end ? "enter" : before.current;
      hover.current = -1; draw(ctx, -1, mode.current); tex.needsUpdate = true;
    }

    // curseur virtuel piloté par la souris du bureau (Mouse.tsx)
    const c = cursorRef.current;
    if (c) {
      c.visible = deskCursor.active;
      c.position.set((deskCursor.u - 0.5) * SCREEN_W + CURSOR / 2, (deskCursor.v - 0.5) * SCREEN_H - CURSOR / 2, 0.0012);
      // il survole aussi le bouton quand il est affiché (sans toucher au curseur du navigateur)
      if (deskCursor.active && o > 0.5 && !realHover.current) {
        const i = rowAt(deskCursor.u, deskCursor.v, mode.current);
        if (i !== hover.current) { hover.current = i; draw(ctx, i, mode.current); tex.needsUpdate = true; }
      } else if (!deskCursor.active && !realHover.current && hover.current >= 0) {
        // curseur sorti de l'écran ou souris lâchée : plus de surbrillance
        hover.current = -1; draw(ctx, -1, mode.current); tex.needsUpdate = true;
      }
    }
  });

  if (import.meta.env.DEV) (globalThis as { __screenMode?: (m: Mode) => void; __screenAct?: (i: number) => void }).__screenMode = (m) => { mode.current = m; draw(ctx, -1, m); tex.needsUpdate = true; }; // dev : forcer l'écran
  // action d'une zone : choix du profil, ouverture d'un projet, retour. Entrer dans le site = événement ENTER (la caméra plonge dans l'écran) ;
  // `landing` dit où atterrir ensuite (page d'un projet, liste des projets, ou l'accueil).
  const activate = (i: number) => {
    if (i < 0) return;
    if (mode.current === "hero" || mode.current === "enter") { landing.to = null; landing.projects = false; window.dispatchEvent(new Event(ENTER)); return; }
    if (mode.current === "choice") {
      if (i === 0) window.dispatchEvent(new Event(VISIT)); // visiteur : on explore le bureau (la souris est relâchée, caméra sur la vue d'ensemble)
      else { landing.to = null; landing.projects = false; window.dispatchEvent(new Event(ENTER)); } // recruteur : direct sur le site normal
      return;
    }
    if (i === BACK_INDEX) { mode.current = "choice"; setHover(-1); draw(ctx, -1, "choice"); tex.needsUpdate = true; return; }
    if (i === ALL_INDEX) landing.projects = true;
    else landing.to = `/projets/${PICKS[i].id}`;
    window.dispatchEvent(new Event(ENTER));
  };

  if (import.meta.env.DEV) (globalThis as { __screenAct?: (i: number) => void }).__screenAct = activate; // dev : simuler un clic sur une zone

  // clic dans le vide de la scène = clic de la souris du bureau sur le projet sous le curseur virtuel
  useEffect(() => {
    const click = () => {
      if (!deskCursor.active || !mat.current || mat.current.opacity < 0.5) return;
      activate(rowAt(deskCursor.u, deskCursor.v, mode.current));
    };
    window.addEventListener(DESK_CLICK, click);
    return () => window.removeEventListener(DESK_CLICK, click);
  }, []);

  // survol réel : souris uniquement (au doigt, un « survol » resterait bloqué et masquerait la flèche de la souris du bureau)
  const onMove = (e: ThreeEvent<PointerEvent>) => { if (deskCursor.grabbed || e.nativeEvent.pointerType !== "mouse") return; e.stopPropagation(); realHover.current = true; setHover(e.uv ? rowAt(e.uv.x, e.uv.y, mode.current) : -1); };
  const tap = useTap((e) => {
    if (deskCursor.grabbed) return; // la souris du bureau gère le clic (DESK_CLICK)
    const i = e.uv ? rowAt(e.uv.x, e.uv.y, mode.current) : -1;
    if (i < 0) return;
    e.stopPropagation();
    activate(i);
  });

  return (
    <group position={[0, 0.122, -0.24]} rotation={[(-18 * Math.PI) / 180, 0, 0]}>
      <mesh ref={mesh} position={[0, 0, 0.0007]} visible={false} raycast={raycastIfVisible} onPointerMove={onMove} onPointerOut={() => { realHover.current = false; setHover(-1); }} {...tap}>
        <planeGeometry args={[0.286, 0.186]} />
        <meshBasicMaterial ref={mat} map={tex} transparent opacity={0} color={new THREE.Color(1.08, 1.08, 1.08)} depthWrite={false} />
      </mesh>
      {/* curseur de la souris du bureau, au-dessus de la vidéo et du bouton */}
      <mesh ref={cursorRef} visible={false} raycast={() => null} renderOrder={10}>
        <planeGeometry args={[CURSOR, CURSOR]} />
        <meshBasicMaterial map={cursorTex} transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}
