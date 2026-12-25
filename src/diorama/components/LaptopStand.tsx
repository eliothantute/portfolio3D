import { useMemo } from "react";
import * as THREE from "three";
import { STAND } from "@/src/diorama/lib/stand";

/**
 * Support d'ordinateur en aluminium brossé : un plateau incliné (même plan que le clavier) porté par deux flancs
 * pleins, qui forment des cales. Procédural : rien à télécharger.
 */
const Z_FRONT = 0.02, Z_BACK = -0.24; // étendue du support (m)
const HALF_W = 0.155; // flancs et plateau un peu plus larges que le MacBook (±15,2 cm) : on voit le support dépasser

export function LaptopStand() {
  const { wedge, material } = useMemo(() => {
    const t = STAND.thickness, a = STAND.angle;
    // hauteur du dessous du plateau à la profondeur z (le plateau suit le plan du clavier)
    const under = (z: number) => STAND.lift - t * Math.cos(a) - (z - STAND.z) * Math.sin(a);
    // profil d'un flanc, vu de côté : x = z du monde, y = hauteur (le shape est extrudé le long de x du monde)
    const shape = new THREE.Shape();
    shape.moveTo(Z_FRONT, 0);
    shape.lineTo(Z_BACK, 0);
    shape.lineTo(Z_BACK, under(Z_BACK));
    shape.lineTo(Z_FRONT, under(Z_FRONT));
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.006, bevelEnabled: true, bevelSize: 0.0008, bevelThickness: 0.0008, bevelSegments: 2 });
    return {
      wedge: geo,
      material: new THREE.MeshStandardMaterial({ color: "#c9ccd2", metalness: 0.92, roughness: 0.34 }),
    };
  }, []);

  const plateLen = Z_FRONT - Z_BACK;
  const plateZ = (Z_FRONT + Z_BACK) / 2;
  return (
    <group>
      {/* flancs : le profil est dessiné dans le plan (z, y) ; on le tourne d'un quart de tour pour l'extruder selon x */}
      {[-HALF_W, HALF_W].map((x) => (
        <mesh key={x} geometry={wedge} material={material} position={[x + 0.003, 0, 0]} rotation={[0, -Math.PI / 2, 0]} castShadow receiveShadow />
      ))}
      {/* plateau, dans le plan incliné du clavier, juste sous le MacBook */}
      <group position={[0, STAND.lift, STAND.z]} rotation={[STAND.angle, 0, 0]}>
        <mesh position={[0, -STAND.thickness / 2, plateZ - STAND.z]} material={material} castShadow receiveShadow>
          <boxGeometry args={[2 * HALF_W + 0.014, STAND.thickness, plateLen]} />
        </mesh>
      </group>
    </group>
  );
}
