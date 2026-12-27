import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import OptionalModel from "./OptionalModel";
import { normalizer } from "@/src/diorama/lib/tuneModel";
import { PEN_KIT } from "@/src/diorama/lib/cameraKeyframes";
import { useTap } from "@/src/diorama/lib/useTap";
import { deskCursor } from "@/src/diorama/lib/scroll";
import { play } from "@/src/diorama/lib/sound";

/**
 * Pot à stylos. Il n'a pas de squelette : les stylos vibrent « dans le shader » (les sommets au-dessus du bord du pot oscillent, d'autant
 * plus qu'ils sont hauts, chacun avec sa phase). Au clic, ils s'entrechoquent dans le pot (secousse qui s'amortit en ~1,5 s) ;
 * de temps en temps, tout seul, un petit frisson les fait cliqueter, comme si on avait effleuré la table.
 * Dimensions du modèle (non normalisé) : ≈ 0,69 × 1 × 0,64 ; le bord du pot est vers y ≈ 0,5, les stylos montent jusqu'à ≈ 0,83.
 */
const RIM = 0.58, TOP = 0.95;

export function PenKit() {
  const uni = useRef({ uShake: { value: 0 }, uTime: { value: 0 } }).current;
  const shake = useRef({ t0: -10, amp: 0, nextIdle: 6 });
  const clock = useRef(0);

  const kick = (amp: number) => { shake.current.t0 = clock.current; shake.current.amp = amp; };
  const tap = useTap((e) => {
    if (deskCursor.grabbed) return;
    e.stopPropagation();
    kick(1);
    play("pen");
  });

  useFrame((st) => {
    clock.current = st.clock.elapsedTime;
    const s = shake.current, t = clock.current - s.t0;
    // frisson spontané, léger, toutes les 10 à 20 s
    if (clock.current > s.nextIdle) { if (t > 2) kick(0.35); s.nextIdle = clock.current + 10 + Math.random() * 10; }
    uni.uShake.value = t > 2 ? 0 : s.amp * Math.exp(-3.2 * t);
    uni.uTime.value = clock.current;
  });

  const prepare = (scene: THREE.Group) => {
    normalizer("figurine")(scene);
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.normalMap = null; // la normal map compressée rendait le pot noir à distance ; la couleur seule suffit à cette taille
      mat.onBeforeCompile = (sh) => {
        sh.uniforms.uShake = uni.uShake; sh.uniforms.uTime = uni.uTime;
        sh.vertexShader = sh.vertexShader
          .replace("#include <common>", `#include <common>\nuniform float uShake; uniform float uTime;`)
          .replace("#include <begin_vertex>", `#include <begin_vertex>
            float w = smoothstep(${RIM.toFixed(2)}, ${TOP.toFixed(2)}, position.y);
            float ph = position.x * 23.0 + position.z * 31.0;
            float osc = sin(uTime * 38.0 + ph) * 0.6 + sin(uTime * 53.0 + ph * 1.7) * 0.4;
            transformed.x += w * uShake * 0.035 * osc;
            transformed.z += w * uShake * 0.03 * sin(uTime * 45.0 + ph * 2.3);
            transformed.y += w * uShake * 0.006 * osc;`);
      };
      mat.needsUpdate = true;
    });
  };

  return (
    <group position={PEN_KIT.position} rotation={[0, PEN_KIT.rotationY, 0]} scale={PEN_KIT.scale}>
      <group
        {...tap}
        onPointerOver={(e) => { if (deskCursor.grabbed) return; e.stopPropagation(); document.body.style.cursor = "pointer"; }}
        onPointerOut={() => { if (!deskCursor.grabbed) document.body.style.cursor = ""; }}
      >
        <OptionalModel name="pen_kit" onLoad={prepare} />
      </group>
    </group>
  );
}
