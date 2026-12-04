import React, { useEffect, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { createPolishedMarble, injectMarbleDry } from '../aquarium/marble';
import { CAUSTIC_GLSL } from '../aquarium/water';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { AudioSample } from './audioBands';
import { COOL_WHITE, FLOCK_COLORS, ROOM, STATUE } from './flockConfig';

/**
 * Orientation : la statue tourne le dos à l'angle des deux murs et regarde vers la pièce (image de référence).
 * Un angle autour de l'axe vertical se mesure ici avec atan2(x, z) (0 = regarde vers +z, la caméra de départ).
 * - MODEL_FACING : direction du regard du modèle tel qu'il est livré (vers l'avant gauche) ;
 * - AWAY_FROM_CORNER : direction qui part de l'angle et passe par la statue.
 * La rotation à appliquer est la différence des deux.
 */
const MODEL_FACING = -0.5; // mesuré en comparant deux rendus à des rotations connues
const AWAY_FROM_CORNER = Math.atan2(STATUE.x - ROOM.cornerX, STATUE.z - ROOM.backZ);
const STATUE_YAW = AWAY_FROM_CORNER - MODEL_FACING;
import { PlinthContactShading } from './ContactShading';

interface FlockStatueProps {
  audioSampleRef: React.MutableRefObject<AudioSample>;
}

const computeBounds = (root: THREE.Object3D) => {
  root.updateMatrixWorld(true);
  const xs: number[] = [];
  const ys: number[] = [];
  const zs: number[] = [];
  const v = new THREE.Vector3();

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const pos = obj.geometry.attributes.position;
    if (!pos) return;
    const step = Math.max(1, Math.floor(pos.count / 1200));
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
      xs.push(v.x);
      ys.push(v.y);
      zs.push(v.z);
    }
  });

  if (xs.length === 0) {
    return new THREE.Box3(new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 2, 0.5));
  }
  const at = (arr: number[], q: number) => {
    arr.sort((a, b) => a - b);
    return arr[Math.floor(q * (arr.length - 1))];
  };
  return new THREE.Box3(
    new THREE.Vector3(at(xs, 0.002), at(ys, 0.002), at(zs, 0.002)),
    new THREE.Vector3(at(xs, 0.998), at(ys, 0.998), at(zs, 0.998))
  );
};

/**
 * Trois rendus de marbre à comparer (temporaire : choisi par l'adresse, ?marbre=poli | aquarium | caustiques) :
 * - poli : shader physique standard de Three.js, poli et luisant (vernis, légère lueur interne) ;
 * - aquarium : le marbre des Trois Grâces (createPolishedMarble + auto-éclairage + éclats scintillants) ;
 * - caustiques : le marbre de l'aquarium + les reflets d'eau ondulants qui dansent sur la pierre.
 */
export type MarbleLook = 'poli' | 'aquarium' | 'caustiques';
const LOOKS: MarbleLook[] = ['poli', 'aquarium', 'caustiques'];
const pickLook = (): MarbleLook => {
  const asked = new URLSearchParams(window.location.search).get('marbre') as MarbleLook | null;
  return asked && LOOKS.includes(asked) ? asked : 'aquarium';
};

/**
 * Relief sculpté adouci et net sur les bords :
 * le relief du scan (normal map) assombrissait la silhouette (liseré sombre) et rendait la surface bosselée.
 * On le garde à 55 %, et on l'efface sur les bords vus de profil (là où la surface « fuit » le regard),
 * pour un contour net et propre. `nonPerturbedNormal` = la normale lisse du maillage, sans relief.
 */
const SHARP_EDGES_GLSL = `#include <normal_fragment_maps>
{
  float facingView = abs(dot(nonPerturbedNormal, normalize(vViewPosition)));
  normal = normalize(mix(nonPerturbedNormal, normal, smoothstep(0.08, 0.45, facingView)));
}`;

const createThinkerMarble = (
  source: THREE.Material,
  look: MarbleLook,
  time: { value: number },
  maxAnisotropy: number
) => {
  const scan = source as THREE.MeshStandardMaterial;
  let material: THREE.MeshPhysicalMaterial;

  if (look === 'poli') {
    // Shader standard : vernis presque miroir sur une pierre polie
    material = new THREE.MeshPhysicalMaterial({
      color: COOL_WHITE,
      normalMap: scan.normalMap,
      aoMap: scan.aoMap,
      roughness: 0.24,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      envMapIntensity: 0.9,
      // très faible lueur interne : la lumière qui pénètre un peu dans le marbre adoucit les bords
      emissive: new THREE.Color('#fff6ec'),
      emissiveIntensity: 0.05,
    });
  } else {
    // Le fini des Trois Grâces (marble.ts), en blanc : la patine bronze du scan est retirée
    material = createPolishedMarble(source);
    material.map = null;
    material.color.set(COOL_WHITE); // même blanc bleuté que le reste de la scène
  }
  material.roughnessMap = null; // brillance uniforme : surface lisse
  material.normalScale.set(0.55, 0.55);
  material.aoMapIntensity = 1;

  [material.normalMap, material.aoMap].forEach((tex) => {
    if (!tex || tex.anisotropy >= maxAnisotropy) return;
    tex.anisotropy = maxAnisotropy;
    tex.needsUpdate = true;
  });

  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', SHARP_EDGES_GLSL);
    if (look === 'poli') return;
    injectMarbleDry(shader, time);
    // Auto-éclairage du marbre réduit (35 % → 15 %) : sinon il éclaircit les ombres de la statue
    shader.fragmentShader = shader.fragmentShader.replace('diffuseColor.rgb * 0.35', 'diffuseColor.rgb * 0.15');
    if (look !== 'caustiques') return;
    // Caustiques de l'aquarium : la lumière « traversée par l'eau » ondule sur la pierre,
    // plus fort sur les surfaces tournées vers le haut, et seulement là où la lumière directe arrive
    shader.vertexShader =
      'varying float vCausticUp;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
vCausticUp = normalize(mat3(modelMatrix) * objectNormal).y;`
      );
    shader.fragmentShader = ('varying float vCausticUp;\n' + CAUSTIC_GLSL + shader.fragmentShader).replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
{
  vec2 cp = vWaterWorld.xz * 1.9 + vWaterWorld.y * vec2(0.22, 0.12);
  float c = causticLayer(cp, uWaterTime * 0.9) * 0.65 + causticLayer(cp * 1.7 + 3.1, uWaterTime * 1.25) * 0.45;
  float caustic = c * (0.3 + 0.7 * max(vCausticUp, 0.0)) * 0.42;
  reflectedLight.directDiffuse *= 1.0 + caustic * 2.2;
  reflectedLight.directSpecular *= 1.0 + caustic * 3.0;
}`
    );
  };
  material.customProgramCacheKey = () => `thinker-marble-${look}-v4`;
  material.needsUpdate = true;
  return material;
};

export const FlockStatue: React.FC<FlockStatueProps> = ({ audioSampleRef }) => {
  const { scene } = useGLTF(STATUE.modelUrl);
  const { gl } = useThree();
  const maxAnisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
  const haloLightRef = useRef<THREE.PointLight>(null);
  const timeUniform = useMemo(() => ({ value: 0 }), []);
  const look = useMemo(pickLook, []);

  const statue = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.castShadow = true;
      obj.receiveShadow = true;
      // S'assure que uv2 existe si aoMap est présent
      if (!obj.geometry.attributes.uv2 && obj.geometry.attributes.uv) {
        obj.geometry.setAttribute('uv2', obj.geometry.attributes.uv);
      }
      const source = Array.isArray(obj.material) ? obj.material[0] : obj.material;
      obj.material = createThinkerMarble(source, look, timeUniform, maxAnisotropy);
    });
    return clone;
  }, [scene, look, timeUniform, maxAnisotropy]);

  const frame = useMemo(() => {
    const bounds = computeBounds(statue);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    bounds.getSize(size);
    bounds.getCenter(center);

    const plinthTop = STATUE.floorY + STATUE.plinthHeight;
    const scale = (STATUE.topY - plinthTop) / Math.max(size.y, 0.001);
    return {
      scale,
      position: new THREE.Vector3(
        -center.x * scale,
        plinthTop - bounds.min.y * scale,
        -center.z * scale
      ),
    };
  }, [statue]);

  useEffect(() => {
    gl.shadowMap.needsUpdate = true;
  }, [gl, statue, frame]);

  useEffect(
    () => () => {
      statue.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m.dispose());
      });
    },
    [statue]
  );

  useFrame((state) => {
    const audio = audioSampleRef.current;
    timeUniform.value = state.clock.elapsedTime;

    if (haloLightRef.current) {
      haloLightRef.current.intensity = 1.6 + audio.bass * 3.8 + audio.beatPulse * 2.5;
    }
  });

  return (
    <group>
      {/* Groupe centré sur la statue */}
      <group position={[STATUE.x, 0, STATUE.z]}>
        {/* Socle : bloc de marbre carré, comme sur l'image de référence */}
        <mesh position={[0, STATUE.floorY + STATUE.plinthHeight / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[STATUE.plinthRadius * 2, STATUE.plinthHeight, STATUE.plinthRadius * 1.7]} />
          <meshStandardMaterial color={FLOCK_COLORS.plinth} roughness={0.45} metalness={0} />
        </mesh>

        {/* Ombre de contact autour du socle */}
        <PlinthContactShading width={STATUE.plinthRadius * 2} depth={STATUE.plinthRadius * 1.7} />

        {/* Lumière d'ambiance qui respire avec les basses */}
        <pointLight
          ref={haloLightRef}
          position={[0, STATUE.topY + 0.6, 0.8]}
          color="#dbe6ff"
          intensity={1.6}
          distance={7}
          decay={2}
        />

        <group position={frame.position} scale={frame.scale} rotation={[0, STATUE_YAW, 0]}>
          <primitive object={statue} dispose={null} />
        </group>
      </group>
    </group>
  );
};

useGLTF.preload(STATUE.modelUrl);
