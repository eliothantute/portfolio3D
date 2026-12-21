import React, { useEffect, useMemo, useRef } from 'react';
import { useTexture } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { AudioSample } from './audioBands';
import { FLOCK_COLORS, ROOM, STATUE } from './flockConfig';
import { RoomContactShading } from './ContactShading';

interface WhiteGalleryRoomProps {
  audioSampleRef: React.MutableRefObject<AudioSample>;
  clarityRef: React.MutableRefObject<number>;
}

const BEAM_VERTEX = `
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vWorld;
  void main() {
    vUv = uv;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const BEAM_FRAGMENT = `
  uniform float uEnergy;
  uniform float uBeat;
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vWorld;

  void main() {
    vec3 V = normalize(cameraPosition - vWorld);
    float edgeSoftness = pow(abs(dot(normalize(vNormalW), V)), 1.9);
    float alongFade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
    float alpha = edgeSoftness * alongFade * (0.045 + uEnergy * 0.055 + uBeat * 0.035);
    gl_FragColor = vec4(1.0, 0.985, 0.94, alpha);
  }
`;

const createConcreteMaterial = (
  base: { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture },
  repeatX: number,
  repeatY: number,
  whitewash: number,
  anisotropy: number,
  tone: string
) => {
  // Teinte du lavis en couleurs linéaires (celles que manipule le shader)
  const wash = new THREE.Color(tone);
  const cloneTex = (tex: THREE.Texture, isColor: boolean) => {
    const t = tex.clone();
    t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
    t.anisotropy = anisotropy;
    t.needsUpdate = true;
    return t;
  };

  const map = cloneTex(base.map, true);
  const normalMap = cloneTex(base.normalMap, false);
  const roughnessMap = cloneTex(base.roughnessMap, false);

  const mat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map,
    normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap,
    roughness: 0.92,
    metalness: 0.02,
  });

  // Lavis blanc architectural : conserve les joints et le grain du béton tout en gardant la pièce blanche
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${wash.r.toFixed(3)}, ${wash.g.toFixed(3)}, ${wash.b.toFixed(3)}), ${whitewash.toFixed(2)});`
    );
  };
  mat.customProgramCacheKey = () => `washed-concrete-${tone}-${whitewash.toFixed(2)}`;

  return {
    material: mat,
    dispose: () => {
      map.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
      mat.dispose();
    },
  };
};

/**
 * Décor architectural de galerie blanche :
 * - sol mat et deux murs en angle (béton architectural PBR lavé de bleu), comme l'image de référence ;
 * - faisceau de lumière du jour discret dont l'intensité respire avec la musique.
 */
export const WhiteGalleryRoom: React.FC<WhiteGalleryRoomProps> = ({ audioSampleRef, clarityRef }) => {
  const { gl } = useThree();
  const maxAnisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
  const wallCenterY = ROOM.floorY + ROOM.height / 2;

  const wallTex = useTexture({
    map: '/textures/flock/wall-color.jpg',
    normalMap: '/textures/flock/wall-normal.jpg',
    roughnessMap: '/textures/flock/wall-roughness.jpg',
  });

  const materials = useMemo(() => {
    // Lavis bleuté de l'aquarium sur le béton : on garde le grain, on change la couleur
    const backWall = createConcreteMaterial(wallTex, 4.2, 2.6, 0.82, maxAnisotropy, FLOCK_COLORS.wallTone);
    const sideWall = createConcreteMaterial(wallTex, 4.2, 2.6, 0.8, maxAnisotropy, FLOCK_COLORS.wallTone);
    const floor = createConcreteMaterial(wallTex, 4.8, 4.8, 0.84, maxAnisotropy, FLOCK_COLORS.floorTone);
    return { backWall, sideWall, floor };
  }, [wallTex, maxAnisotropy]);

  const beamMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uEnergy: { value: 0 },
          uBeat: { value: 0 },
        },
        vertexShader: BEAM_VERTEX,
        fragmentShader: BEAM_FRAGMENT,
      }),
    []
  );

  // Faisceau presque vertical : du puits de lumière (au-dessus, côté droit) vers le pied de la statue
  const beamTransform = useMemo(() => {
    const from = new THREE.Vector3(STATUE.x + 1.4, 5.2, STATUE.z + 1.2);
    const to = new THREE.Vector3(STATUE.x, STATUE.floorY + 0.4, STATUE.z);
    const dir = to.clone().sub(from);
    const length = dir.length();
    dir.normalize();
    const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
    const position = from.clone().addScaledVector(dir, length * 0.5);
    return { position, quaternion, length };
  }, []);

  const beamMeshRef = useRef<THREE.Mesh>(null);

  useEffect(
    () => () => {
      beamMat.dispose();
      materials.backWall.dispose();
      materials.sideWall.dispose();
      materials.floor.dispose();
    },
    [beamMat, materials]
  );

  useFrame(() => {
    const audio = audioSampleRef.current;
    beamMat.uniforms.uEnergy.value = audio.energy * 0.45 + clarityRef.current * 0.95;
    beamMat.uniforms.uBeat.value = audio.beatPulse;
  });

  return (
    <group>
      {/* Sol mat qui reçoit toutes les ombres (statue, oiseaux). Très grand : en tournant à 360°
          autour de la statue, on n'en voit jamais le bord (la brume le fond dans le décor) */}
      <mesh
        position={[STATUE.x, ROOM.floorY, STATUE.z]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={materials.floor.material}
        receiveShadow
      >
        <planeGeometry args={[44, 44]} />
      </mesh>

      {/* Deux murs en angle, posés directement sur le sol (sans joint). Chaque mur n'est visible que de
          l'intérieur : quand la caméra passe derrière, il devient transparent (vue à 360°). */}
      {/* Mur du fond */}
      <mesh position={[ROOM.cornerX + ROOM.length / 2, wallCenterY, ROOM.backZ]} material={materials.backWall.material} receiveShadow>
        <planeGeometry args={[ROOM.length, ROOM.height]} />
      </mesh>

      {/* Mur de gauche */}
      <mesh
        position={[ROOM.cornerX, wallCenterY, ROOM.backZ + ROOM.length / 2]}
        rotation={[0, Math.PI / 2, 0]}
        material={materials.sideWall.material}
        receiveShadow
      >
        <planeGeometry args={[ROOM.length, ROOM.height]} />
      </mesh>

      {/* Plafond partiel, avec le puits de lumière au-dessus de la statue */}
      <mesh
        position={[ROOM.cornerX + ROOM.length / 2, ROOM.floorY + ROOM.height - 0.5, ROOM.backZ + 0.9]}
        rotation={[Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[ROOM.length, 1.8]} />
        <meshStandardMaterial color={FLOCK_COLORS.wallShade} roughness={0.95} />
      </mesh>

      {/* Ombres de contact : pied des deux murs et angle */}
      <RoomContactShading />

      {/* Faisceau doux de lumière naturelle qui descend du puits de lumière */}
      <mesh
        ref={beamMeshRef}
        position={beamTransform.position}
        quaternion={beamTransform.quaternion}
        material={beamMat}
        renderOrder={4}
      >
        <cylinderGeometry args={[0.85, 2.45, beamTransform.length, 48, 1, true]} />
      </mesh>
    </group>
  );
};
