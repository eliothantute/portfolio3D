import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { toDesk } from "@/src/diorama/lib/stand";
import { deskCursor, notebook, scroll, site } from "@/src/diorama/lib/scroll";

// Points cliquables sur la vue d'ensemble : un repère pulsant sur chaque objet qui réagit au clic, pour que l'invitation
// se comprenne sans chercher. Les positions sont lues dans la scène (les objets qui ont des gestionnaires de clic), donc
// un objet ajouté plus tard a son point sans rien écrire ici. Un point touché disparaît.
const FROM = 0.4, TO = 0.84; // plage de défilement où le bureau entier est à l'écran

function dotTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d")!;
  g.beginPath(); g.arc(64, 64, 52, 0, Math.PI * 2); g.fillStyle = "rgba(255,255,255,0.55)"; g.fill();
  g.lineWidth = 6; g.strokeStyle = "rgba(20,20,20,0.75)"; g.stroke();
  g.beginPath(); g.arc(64, 64, 20, 0, Math.PI * 2); g.fillStyle = "#141414"; g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export default function ExploreHalos() {
  const group = useRef<THREE.Group>(null);
  const get = useThree((s) => s.get);
  const map = useMemo(dotTexture, []);
  const built = useRef(false);
  const still = useMemo(() => matchMedia("(prefers-reduced-motion: reduce)").matches, []);

  // un objet touché : son point (le plus proche du doigt à l'écran) disparaît
  useEffect(() => {
    const v = new THREE.Vector3();
    const down = (e: PointerEvent) => {
      const g = group.current, { camera, gl } = get();
      if (!g || !g.visible) return;
      const r = gl.domElement.getBoundingClientRect();
      let best: THREE.Object3D | null = null, dist = 70;
      for (const dot of g.children) {
        if (!dot.visible) continue;
        dot.getWorldPosition(v).project(camera);
        const d = Math.hypot(r.left + ((v.x + 1) / 2) * r.width - e.clientX, r.top + ((1 - v.y) / 2) * r.height - e.clientY);
        if (d < dist) { best = dot; dist = d; }
      }
      if (best) best.visible = false;
    };
    window.addEventListener("pointerdown", down);
    return () => window.removeEventListener("pointerdown", down);
  }, [get]);

  useFrame((state) => {
    const g = group.current;
    if (!g) return;
    const p = scroll.progress;
    g.visible = p > FROM && p < TO && !deskCursor.grabbed && !notebook.open && site.e < 0.01;
    if (!g.visible) return;
    if (!built.current) {
      built.current = true;
      const box = new THREE.Box3(), size = new THREE.Vector3(), at = new THREE.Vector3();
      const seen: THREE.Vector3[] = [];
      for (const o of state.internal.interaction) {
        box.setFromObject(o);
        if (box.isEmpty()) continue;
        box.getSize(size);
        if (Math.max(size.x, size.y, size.z) > 0.7) continue; // la table et le décor ne sont pas des objets à découvrir
        box.getCenter(at); at.y = box.max.y;
        if (seen.some((s) => s.distanceTo(at) < 0.08)) continue;
        seen.push(at.clone());
      }
      // le MacBook a plusieurs zones cliquables (écran, capot) : un seul point, posé sur le bord haut du capot pour ne pas couvrir les boutons de l'écran
      const screen = toDesk(new THREE.Vector3(0, 0.114, -0.237));
      const others = seen.filter((s) => s.distanceTo(screen) >= 0.18);
      if (others.length < seen.length) others.push(toDesk(new THREE.Vector3(0, 0.225, -0.237)));
      for (const pos of others) {
        const dot = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, sizeAttenuation: false, toneMapped: false }));
        dot.position.copy(g.worldToLocal(pos.clone()));
        dot.renderOrder = 999;
        dot.raycast = () => {}; // le point ne bloque jamais le toucher de l'objet
        g.add(dot);
      }
    }
    // taille constante à l'écran : environ 22 px
    const base = (22 / state.size.height) * 2 * Math.tan(THREE.MathUtils.degToRad((state.camera as THREE.PerspectiveCamera).fov) / 2);
    const k = base * (still ? 1 : 1 + 0.18 * Math.sin(state.clock.elapsedTime * 3.2));
    for (const dot of g.children) dot.scale.setScalar(k);
  });

  return <group ref={group} visible={false} />;
}
