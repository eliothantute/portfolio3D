import { useEffect, useRef } from "react";
import { CLOSE_PHONE, PHONE_HOVER } from "@/src/diorama/lib/phone";
import { EMAIL, GITHUB, LINKEDIN, PHONE, PHONE_TEL } from "@/src/components/Contact";

// Bulle qui suit le curseur quand il survole l'iPhone du bureau (souris seulement : au doigt, l'écran du téléphone dit déjà tout).
export function PhoneTip({ night }: { night: boolean }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const on = (e: Event) => {
      const { on, x, y } = (e as CustomEvent<{ on: boolean; x: number; y: number }>).detail;
      const d = el.current;
      if (!d) return;
      d.style.opacity = on ? "1" : "0";
      d.style.transform = `translate(${x + 18}px, ${y - 44}px)`;
    };
    window.addEventListener(PHONE_HOVER, on);
    return () => window.removeEventListener(PHONE_HOVER, on);
  }, []);
  return (
    <div
      ref={el}
      aria-hidden="true"
      className={`pointer-events-none fixed left-0 top-0 z-30 whitespace-nowrap rounded-full border px-3.5 py-2 text-xs uppercase tracking-wider opacity-0 transition-opacity duration-200 pointer-coarse:hidden ${night ? "border-zinc-100/25 bg-[#0b0d14]/85 text-zinc-100" : "border-zinc-900/20 bg-[#eae6df]/90 text-zinc-900"} backdrop-blur`}
    >
      📞 Appel manqué de maman…
    </div>
  );
}

// Version accessible de la fiche du téléphone (invisible à l'écran) : la vraie fiche est dessinée sur le modèle 3D,
// ces liens servent au clavier et aux lecteurs d'écran.
export function PhoneSheet({ open }: { open: boolean }) {
  const first = useRef<HTMLAnchorElement>(null);
  useEffect(() => { if (open) first.current?.focus({ preventScroll: true }); }, [open]);
  return (
    <div role="dialog" aria-label="Contact — Eliot Hantute" aria-hidden={!open} className={open ? "sr-only fixed left-0 top-0" : "hidden"}>
      <p>Eliot Hantute, développeur front-end créatif. Disponible : freelance et missions en agence.</p>
      <a ref={first} href={`mailto:${EMAIL}`}>Écrire un e-mail : {EMAIL}</a>
      <a href={`tel:${PHONE_TEL}`}>Appeler {PHONE}</a>
      <a href={LINKEDIN} target="_blank" rel="noreferrer">LinkedIn</a>
      <a href={GITHUB} target="_blank" rel="noreferrer">GitHub</a>
      <button type="button" onClick={() => window.dispatchEvent(new Event(CLOSE_PHONE))}>Fermer</button>
    </div>
  );
}
