import { projectsData } from "@/src/data/projects";

// Pages dessinées du carnet (canvas 2D → texture). La page 1 « Labo » remplace la page de droite de la double page.
// Même ratio que la page réelle (B5 : 0,19 × 0,253 m).
export const PAGE_W = 1024, PAGE_H = 1363;
const INK = "#1d1b18", GREY = "#7a756b", ACCENT = "#34d399";
const SERIF = `"Fraunces", Georgia, "Times New Roman", serif`;
const MONO = `"Space Mono", ui-monospace, Menlo, Consolas, monospace`;

// Expériences du labo (routes du site : /lab/…) et projets 3D (ceux marqués « 3D » dans les données du site)
const EXPERIMENTS = ["Aquarium", "Whispers", "Karma"];
const PROJECTS_3D = projectsData.fr
  .filter((p) => p.isThreeD)
  .map((p) => ({ title: p.title, kind: (p.category.split("//")[1] ?? p.category).trim() }));

const label = (g: CanvasRenderingContext2D, text: string, y: number) => {
  g.font = `500 26px ${MONO}`; g.fillStyle = GREY; g.textAlign = "left";
  g.fillText(text.split("").join(" "), 96, y);
  g.fillStyle = INK; g.fillRect(96, y + 20, PAGE_W - 192, 2);
};

export function paintLabo(g: CanvasRenderingContext2D) {
  g.fillStyle = "#f1ece0"; g.fillRect(0, 0, PAGE_W, PAGE_H);
  // lignes très discrètes du papier
  g.fillStyle = "rgba(60,50,30,.06)";
  for (let y = 120; y < PAGE_H; y += 56) g.fillRect(0, y, PAGE_W, 2);
  g.textBaseline = "alphabetic";
  // titre
  g.fillStyle = ACCENT; g.beginPath(); g.arc(104, 132, 11, 0, Math.PI * 2); g.fill();
  g.fillStyle = INK; g.textAlign = "left";
  g.font = `italic 300 210px ${SERIF}`; g.fillText("Labo", 90, 340);
  g.font = `500 30px ${MONO}`; g.fillStyle = GREY;
  g.fillText("EXPÉRIENCES & PROJETS 3D", 96, 410);
  // expériences
  label(g, "EXPÉRIENCES", 520);
  EXPERIMENTS.forEach((name, i) => {
    const y = 600 + i * 84;
    g.font = `500 28px ${MONO}`; g.fillStyle = GREY; g.fillText(String(i + 1).padStart(2, "0"), 96, y);
    g.font = `italic 400 62px ${SERIF}`; g.fillStyle = INK; g.fillText(name, 190, y + 6);
  });
  // projets 3D
  const y0 = 600 + EXPERIMENTS.length * 84 + 40;
  label(g, "PROJETS 3D", y0);
  PROJECTS_3D.forEach((p, i) => {
    const y = y0 + 84 + i * 108;
    g.font = `500 28px ${MONO}`; g.fillStyle = GREY; g.fillText(String(i + 1).padStart(2, "0"), 96, y);
    g.font = `italic 400 62px ${SERIF}`; g.fillStyle = INK; g.fillText(p.title, 190, y + 6);
    g.font = `500 26px ${MONO}`; g.fillStyle = GREY; g.fillText(p.kind.toUpperCase(), 190, y + 46);
  });
  g.font = `500 24px ${MONO}`; g.fillStyle = GREY; g.textAlign = "right";
  g.fillText("ELIOTLAB.FR / LABO", PAGE_W - 96, PAGE_H - 60);
}
