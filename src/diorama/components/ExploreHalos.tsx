import { Billboard } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { NOTEBOOK_POSE, PHONE_POSE, PHONE_POSE_PORTRAIT, WIN, WINDOW_POSE } from "@/src/diorama/lib/cameraKeyframes";
import { VISIT } from "@/src/diorama/lib/enter";

// Après « Explorer le bureau » : un halo doux pulse 4 s sur les objets cliquables majeurs (carnet, téléphone, fenêtre),
// pour que l'invitation se comprenne sans lire. S'éteint au premier clic ou au bout de 4 s ; invisible avec « réduire les animations ».
// À placer dans le même groupe que le carnet et le téléphone (mêmes coordonnées locales).
const DURATION = 4;
export default function ExploreHalos() {
  const mats = useRef<THREE.MeshBasicMaterial[]>([]);
  const group = useRef<THREE.Group>(null);
  const t0 = useRef(-1);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const start = () => { t0.current = performance.now() / 1000 + 1.4; }; // après le vol de caméra
    const stop = () => { t0.current = -1; };
    window.addEventListener(VISIT, start);
    window.addEventListener("pointerdown", stop);
    return () => { window.removeEventListener(VISIT, start); window.removeEventListener("pointerdown", stop); };
  }, []);
  useFrame((state) => {
    const g = group.current;
    if (!g) return;
    const t = performance.now() / 1000 - t0.current;
    const on = t0.current > 0 && t >= 0 && t < DURATION;
    g.visible = on;
    if (!on) return;
    const fade = Math.min(1, t / 0.5) * Math.min(1, (DURATION - t) / 0.7);
    const pulse = 0.5 + 0.5 * Math.sin(t * 4.2);
    g.children.forEach((c, i) => {
      c.scale.setScalar(1 + 0.18 * pulse);
      const m = mats.current[i];
      if (m) m.opacity = fade * (0.35 + 0.45 * pulse);
    });
    void state;
  });
  const portrait = typeof window !== "undefined" && window.innerWidth / window.innerHeight < 0.8;
  const phone = (portrait ? PHONE_POSE_PORTRAIT : PHONE_POSE).position;
  const spots: { p: [number, number, number]; r: number }[] = [
    { p: [NOTEBOOK_POSE.position[0], 0.05, NOTEBOOK_POSE.position[2]], r: 0.1 },
    { p: [phone[0], 0.05, phone[2]], r: 0.06 },
    { p: [WINDOW_POSE.position[0], WIN.cy, WINDOW_POSE.position[2]], r: 0.14 },
  ];
  return (
    <group ref={group} visible={false}>
      {spots.map((s, i) => (
        <Billboard key={i} position={s.p}>
          <mesh renderOrder={999}>
            <ringGeometry args={[s.r * 0.86, s.r, 48]} />
            <meshBasicMaterial ref={(m) => { if (m) mats.current[i] = m; }} color="#ffffff" transparent opacity={0} depthTest={false} depthWrite={false} toneMapped={false} />
          </mesh>
        </Billboard>
      ))}
    </group>
  );
}
