import * as THREE from "three";
import { EMAIL, GITHUB, LINKEDIN, PHONE, PHONE_TEL } from "@/src/components/Contact";

// Les deux écrans de l'iPhone, dessinés dans un canvas 512 × 1024 (le format de la dalle) :
//  - l'écran de verrouillage (téléphone posé sur le bureau) ;
//  - la fiche de contact façon WhatsApp Business (téléphone ouvert) : photo, boutons, infos, avec des zones cliquables.
export const W = 512, H = 1024;
const SANS = "Roboto, 'Helvetica Neue', Helvetica, Arial, sans-serif";
const MONO = "'Space Mono', ui-monospace, Menlo, monospace";

export type Action = "back" | "mail" | "tel" | "linkedin" | "github" | "copy" | "projects";
export type Region = { id: Action; x: number; y: number; w: number; h: number };

function island(g: CanvasRenderingContext2D) {
  g.fillStyle = "#000"; g.beginPath(); g.roundRect(W / 2 - 62, 26, 124, 36, 18); g.fill();
}

// Écran de verrouillage façon iOS : fond sombre sobre, date + heure en police système (San Francisco sur Apple, Helvetica / Arial ailleurs),
// une notification (appel manqué), puis la lampe torche et l'appareil photo en bas, comme sur un vrai iPhone.
const IOS = "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Helvetica Neue', Helvetica, Arial, sans-serif";
// Heure réelle du visiteur (fuseau de son appareil = sa localisation), au format 24 h français : « 09:41 »
export const clock = () => new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
export function paintLock(g: CanvasRenderingContext2D) {
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#1b2433"); bg.addColorStop(0.55, "#10151f"); bg.addColorStop(1, "#07090d");
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(W * 0.25, H * 0.12, 10, W * 0.25, H * 0.12, W * 0.95);
  glow.addColorStop(0, "rgba(90,120,190,.22)"); glow.addColorStop(1, "rgba(90,120,190,0)");
  g.fillStyle = glow; g.fillRect(0, 0, W, H);
  island(g);
  g.textAlign = "center"; g.fillStyle = "#fff";
  const date = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  g.globalAlpha = 0.85; g.font = `600 30px ${IOS}`;
  g.fillText(date.charAt(0).toUpperCase() + date.slice(1), W / 2, 200);
  g.globalAlpha = 0.95; g.font = `600 150px ${IOS}`;
  g.fillText(clock(), W / 2, 340);
  g.globalAlpha = 1;
  // notification : carte en verre dépoli sombre, sans icône colorée
  const x = 28, y = 470, w = W - 56, h = 132;
  g.fillStyle = "rgba(70,74,84,.55)"; g.beginPath(); g.roundRect(x, y, w, h, 30); g.fill();
  g.strokeStyle = "rgba(255,255,255,.08)"; g.lineWidth = 2; g.stroke();
  g.textAlign = "left"; g.fillStyle = "#fff"; g.font = `600 30px ${IOS}`; g.fillText("Maman", x + 28, y + 52);
  g.fillStyle = "rgba(255,255,255,.8)"; g.font = `400 27px ${IOS}`; g.fillText("Appel manqué (3)", x + 28, y + 94);
  g.textAlign = "right"; g.fillStyle = "rgba(255,255,255,.5)"; g.font = `400 23px ${IOS}`; g.fillText("il y a 2 min", x + w - 26, y + 50);
  // lampe torche et appareil photo
  for (const cx of [72, W - 72]) {
    g.fillStyle = "rgba(60,64,74,.6)"; g.beginPath(); g.arc(cx, H - 128, 38, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = "#fff"; g.globalAlpha = 0.92;
  g.beginPath(); g.roundRect(62, H - 150, 20, 14, 3); g.fill();        // torche : tête
  g.beginPath(); g.roundRect(66, H - 134, 12, 30, 3); g.fill();        // torche : manche
  g.beginPath(); g.roundRect(W - 96, H - 144, 48, 34, 7); g.fill();     // appareil : boîtier
  g.fillStyle = "rgba(60,64,74,1)"; g.beginPath(); g.arc(W - 72, H - 127, 10, 0, Math.PI * 2); g.fill();
  g.globalAlpha = 1;
  g.fillStyle = "rgba(255,255,255,.55)"; g.beginPath(); g.roundRect(W / 2 - 80, H - 36, 160, 8, 4); g.fill();
}

// couleurs de la fiche : thème sombre de WhatsApp, vert du site
const C = { bg: "#111b21", band: "#0a1014", text: "#e9edef", grey: "#8696a0", green: "#25c58a", hover: "rgba(255,255,255,.08)" };

const ACTIONS: { id: Action; label: string }[] = [
  { id: "mail", label: "E-mail" },
  { id: "tel", label: "Appeler" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "github", label: "GitHub" },
];
export const REGIONS: Region[] = [
  { id: "back", x: 0, y: 84, w: 130, h: 80 },
  ...ACTIONS.map((a, i) => ({ id: a.id, x: i * 128, y: 436, w: 128, h: 150 })),
  { id: "copy", x: 0, y: 822, w: W, h: 92 },
  { id: "projects", x: 0, y: 914, w: W, h: 92 },
];

function icon(g: CanvasRenderingContext2D, id: Action, cx: number, cy: number) {
  g.save(); g.strokeStyle = C.green; g.fillStyle = C.green; g.lineWidth = 4.5; g.lineCap = "round"; g.lineJoin = "round"; g.textAlign = "center";
  if (id === "mail") {
    g.beginPath(); g.roundRect(cx - 24, cy - 17, 48, 34, 5); g.stroke();
    g.beginPath(); g.moveTo(cx - 22, cy - 14); g.lineTo(cx, cy + 4); g.lineTo(cx + 22, cy - 14); g.stroke();
  } else if (id === "tel") {
    g.font = `700 54px ${SANS}`; g.fillText("☎", cx, cy + 18);
  } else if (id === "linkedin") {
    g.font = `800 46px ${SANS}`; g.fillText("in", cx, cy + 16);
    g.beginPath(); g.roundRect(cx - 26, cy - 26, 52, 52, 8); g.stroke();
  } else if (id === "github") {
    g.font = `700 40px ${MONO}`; g.fillText("</>", cx, cy + 13);
  } else if (id === "copy") {
    g.beginPath(); g.roundRect(cx - 9, cy - 4, 22, 24, 4); g.stroke();
    g.beginPath(); g.moveTo(cx - 14, cy + 10); g.lineTo(cx - 14, cy - 14); g.quadraticCurveTo(cx - 14, cy - 18, cx - 10, cy - 18); g.lineTo(cx + 8, cy - 18); g.stroke();
  } else if (id === "projects") {
    g.beginPath(); g.roundRect(cx - 17, cy - 15, 34, 30, 4); g.stroke();
    g.beginPath(); g.moveTo(cx - 17, cy - 5); g.lineTo(cx + 17, cy - 5); g.stroke();
  }
  g.restore();
}

export function paintContact(g: CanvasRenderingContext2D, o: { avatar: HTMLImageElement | null; hover: Action | null; copied: boolean }) {
  g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
  // barre d'état
  g.textAlign = "left"; g.fillStyle = C.text; g.font = `600 26px ${SANS}`; g.fillText(clock(), 40, 52);
  island(g);
  g.textAlign = "right"; g.fillStyle = C.text; g.fillText("62 %", W - 78, 52);
  g.strokeStyle = C.text; g.lineWidth = 2.5; g.beginPath(); g.roundRect(W - 66, 32, 34, 20, 5); g.stroke();
  g.fillStyle = C.text; g.beginPath(); g.roundRect(W - 63, 35, 20, 14, 3); g.fill();
  // retour + menu
  const back = o.hover === "back";
  if (back) { g.fillStyle = C.hover; g.beginPath(); g.arc(58, 124, 34, 0, Math.PI * 2); g.fill(); }
  g.strokeStyle = C.text; g.lineWidth = 5; g.lineCap = "round"; g.lineJoin = "round";
  g.beginPath(); g.moveTo(74, 124); g.lineTo(44, 124); g.moveTo(58, 108); g.lineTo(42, 124); g.lineTo(58, 140); g.stroke();
  g.fillStyle = C.text; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(W - 44, 108 + i * 16, 3.6, 0, Math.PI * 2); g.fill(); }
  // photo de profil
  const cx = W / 2, cy = 232, r = 84;
  g.save(); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip();
  g.fillStyle = "#2a3942"; g.fillRect(cx - r, cy - r, r * 2, r * 2);
  if (o.avatar) g.drawImage(o.avatar, cx - r, cy - r, r * 2, r * 2);
  g.restore();
  // nom + numéro
  g.textAlign = "center"; g.fillStyle = C.text; g.font = `500 42px ${SANS}`; g.fillText("Eliot Hantute", cx, 372);
  g.fillStyle = C.grey; g.font = `400 26px ${SANS}`; g.fillText(PHONE, cx, 412);
  // boutons d'action
  for (const [i, a] of ACTIONS.entries()) {
    const x = i * 128 + 64;
    if (o.hover === a.id) { g.fillStyle = C.hover; g.beginPath(); g.roundRect(i * 128 + 8, 444, 112, 134, 18); g.fill(); }
    icon(g, a.id, x, 496);
    g.textAlign = "center"; g.fillStyle = C.green; g.font = `500 23px ${SANS}`; g.fillText(a.label, x, 560);
  }
  // bandeau + statut
  g.fillStyle = C.band; g.fillRect(0, 610, W, 16);
  g.textAlign = "left"; g.fillStyle = C.text; g.font = `400 27px ${SANS}`;
  g.fillText("Développeur front-end créatif.", 36, 676);
  g.fillText("Disponible : freelance et missions", 36, 712);
  g.fillText("en agence.", 36, 746 - 0);
  g.fillStyle = C.grey; g.font = `400 22px ${SANS}`; g.fillText("Paris · sites sur mesure, 3D, animation", 36, 784);
  g.fillStyle = C.band; g.fillRect(0, 806, W, 16);
  // lignes
  const row = (id: Action, y: number, title: string, sub: string, subColor = C.grey) => {
    if (o.hover === id) { g.fillStyle = C.hover; g.fillRect(0, y, W, 92); }
    icon(g, id, 62, y + 46);
    g.textAlign = "left"; g.fillStyle = C.text; g.font = `400 28px ${SANS}`; g.fillText(title, 114, y + 40);
    g.fillStyle = subColor; g.font = `400 22px ${SANS}`; g.fillText(sub, 114, y + 70);
  };
  row("copy", 822, o.copied ? "Adresse copiée ✓" : "Copier l’adresse e-mail", EMAIL, o.copied ? C.green : C.grey);
  row("projects", 914, "Voir les projets", "Sites clients, 3D, expériences");
  g.fillStyle = "rgba(255,255,255,.5)"; g.fillRect(W / 2 - 80, H - 18, 160, 7);
}

export function hitRegion(u: number, v: number): Region | null {
  const x = u * W, y = (1 - v) * H;
  return REGIONS.find((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) ?? null;
}

export function runAction(a: Action) {
  switch (a) {
    case "mail": window.location.href = `mailto:${EMAIL}`; break;
    case "tel": window.location.href = `tel:${PHONE_TEL}`; break;
    case "linkedin": window.open(LINKEDIN, "_blank", "noopener"); break;
    case "github": window.open(GITHUB, "_blank", "noopener"); break;
  }
}

export function canvasTexture(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.flipY = true; // les UV de l'écran de ce modèle sont à l'envers de la convention glTF
  t.anisotropy = 8;
  return t;
}
