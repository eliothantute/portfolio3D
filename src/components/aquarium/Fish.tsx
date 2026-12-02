import React, { useEffect, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { injectWater } from './water';
import { addToObjectLayer } from './aquariumConfig';

const STATUE_MODEL_URL = '/models/aquarium/the-three-graces.glb';
export const FISH_MODEL_URLS = [
  '/models/aquarium/ayu-sweetfish.glb',
  '/models/aquarium/flathead-mullet.glb',
  '/models/aquarium/oriental-goby.glb',
  '/models/aquarium/yellowfin-goby.glb',
];

const NORMALIZED_FISH_LENGTH = 1.25;
const MARBLE_PATCH_OFFSET = new THREE.Vector2(44 / 1024, 62 / 1024);
const MARBLE_PATCH_SIZE = 32 / 1024;
const marbleTextureCache = new WeakMap<THREE.Texture, THREE.Texture>();

type SwimUniforms = {
  uFishPhase: { value: number };
  uFishMinX: { value: number };
  uFishLength: { value: number };
  uFishAmp: { value: number };
  uFishBend: { value: number };
};

export interface FishHandle {
  group: THREE.Group;
  material: THREE.MeshStandardMaterial;
  /** Phase de l'onde de nage (avance avec la fréquence des battements de queue). */
  swimPhase: SwimUniforms['uFishPhase'];
  /** Amplitude de l'ondulation, en fraction de la longueur du poisson. */
  swimAmp: SwimUniforms['uFishAmp'];
  /** Courbure du corps dans les virages (négatif = virage à gauche). */
  swimBend: SwimUniforms['uFishBend'];
}

const getMarbleMaterial = (scene: THREE.Object3D) => {
  let marbleMaterial: THREE.MeshStandardMaterial | null = null;
  scene.traverse((object) => {
    if (marbleMaterial || !(object instanceof THREE.Mesh)) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    marbleMaterial = materials.find(
      (material): material is THREE.MeshStandardMaterial =>
        material instanceof THREE.MeshStandardMaterial
    ) ?? null;
  });

  if (!marbleMaterial) {
    throw new Error('The Three Graces model does not contain a standard marble material.');
  }
  return marbleMaterial;
};

const getMarblePatch = (source: THREE.Texture | null, maxAnisotropy: number) => {
  if (!source) return null;
  const cached = marbleTextureCache.get(source);
  if (cached) {
    if (cached.anisotropy < maxAnisotropy) {
      cached.anisotropy = maxAnisotropy;
      cached.needsUpdate = true;
    }
    return cached;
  }

  const texture = source.clone();
  texture.offset.copy(MARBLE_PATCH_OFFSET);
  texture.repeat.set(MARBLE_PATCH_SIZE, MARBLE_PATCH_SIZE);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  marbleTextureCache.set(source, texture);
  return texture;
};

const withMarbleSwim = (
  source: THREE.MeshStandardMaterial,
  uniforms: SwimUniforms,
  maxAnisotropy: number
) => {
  const material = source.clone();
  material.map = getMarblePatch(source.map, maxAnisotropy);
  material.roughnessMap = getMarblePatch(source.roughnessMap, maxAnisotropy);
  material.metalnessMap = getMarblePatch(source.metalnessMap, maxAnisotropy);
  material.aoMap = getMarblePatch(source.aoMap, maxAnisotropy);
  material.emissiveMap = null;
  material.emissive.set(0, 0, 0);
  material.emissiveIntensity = 0;
  if (material instanceof THREE.MeshPhysicalMaterial) {
    material.specularIntensityMap = null;
    material.specularColorMap = null;
  }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uFishPhase;\nuniform float uFishMinX;\nuniform float uFishLength;\nuniform float uFishAmp;\nuniform float uFishBend;'
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
// s = 0 au bout du museau, 1 au bout de la queue (dans les modèles, la tête est du côté des x minimum)
float s = clamp((position.x - uFishMinX) / uFishLength, 0.0, 1.0);
// Nage « carangiforme » : la tête bouge à peine, l'amplitude croît vers la queue
float envelope = 0.1 + 0.9 * s * s;
// Onde qui voyage de la tête vers la queue (≈ une longueur d'onde sur le corps)
float wave = sin(uFishPhase - s * 5.6);
transformed.z += (wave * envelope * uFishAmp + uFishBend * s * s) * uFishLength;`
      );
    // Marbre blanc comme la statue : on éclaircit la texture tout en gardant la teinte du poisson
    // (`diffuse` = couleur du matériau, qui change quand le poisson mange une bille)
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * 0.95, 0.55);`
    );
    // Les poissons sont sous l'eau : mêmes caustiques et même teinte que la statue
    injectWater(shader, { caustics: 0.25, scale: 2.2 });
  };
  material.customProgramCacheKey = () => 'marble-fish-swim-v6';
  material.needsUpdate = true;
  return material;
};

export const Fish: React.FC<{
  scale: number;
  modelIndex: number;
  onReady: (handle: FishHandle) => void;
}> = ({ scale, modelIndex, onReady }) => {
  const groupRef = useRef<THREE.Group>(null);
  const fishScene = useGLTF(FISH_MODEL_URLS[modelIndex]).scene;
  const statueScene = useGLTF(STATUE_MODEL_URL).scene;
  const { gl } = useThree();
  const maxAnisotropy = gl.capabilities.getMaxAnisotropy();

  const modelFrame = useMemo(() => {
    const bounds = new THREE.Box3().setFromObject(fishScene);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    if (bounds.isEmpty() || size.x === 0) {
      throw new Error(`Fish model ${FISH_MODEL_URLS[modelIndex]} has invalid bounds.`);
    }

    const modelScale = NORMALIZED_FISH_LENGTH / size.x;
    return {
      modelScale,
      minX: bounds.min.x,
      length: size.x,
      position: center.multiplyScalar(-modelScale),
    };
  }, [fishScene, modelIndex]);

  const swimUniforms = useMemo<SwimUniforms>(
    () => ({
      uFishPhase: { value: 0 },
      uFishMinX: { value: modelFrame.minX },
      uFishLength: { value: modelFrame.length },
      uFishAmp: { value: 0.06 },
      uFishBend: { value: 0 },
    }),
    [modelFrame]
  );
  const marbleSource = useMemo(() => getMarbleMaterial(statueScene), [statueScene]);
  const material = useMemo(
    () => withMarbleSwim(marbleSource, swimUniforms, maxAnisotropy),
    [marbleSource, maxAnisotropy, swimUniforms]
  );
  const fishModel = useMemo(() => {
    const model = fishScene.clone(true);
    model.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.material = material;
      object.castShadow = true;
      object.receiveShadow = true;
      addToObjectLayer(object); // silhouette protégée de l'effet « toucher l'eau »
    });
    return model;
  }, [fishScene, material]);

  useEffect(() => {
    if (groupRef.current) {
      onReady({
        group: groupRef.current,
        material,
        swimPhase: swimUniforms.uFishPhase,
        swimAmp: swimUniforms.uFishAmp,
        swimBend: swimUniforms.uFishBend,
      });
    }
    return () => material.dispose();
  }, [material, onReady, swimUniforms]);

  return (
    <group ref={groupRef} scale={scale}>
      {/* Les modèles regardent vers -X ; la simulation attend une tête vers +X : demi-tour */}
      <group rotation={[0, Math.PI, 0]}>
        <group position={modelFrame.position} scale={modelFrame.modelScale}>
          <primitive object={fishModel} dispose={null} />
        </group>
      </group>
    </group>
  );
};
