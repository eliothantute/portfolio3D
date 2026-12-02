import React, { useEffect, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { BUST, TANK, addToObjectLayer } from './aquariumConfig';
import { injectWater } from './water';
import { createPolishedMarble, injectMarble } from './marble';

const STATUE_MODEL_URL = '/models/aquarium/the-three-graces.glb';

/**
 * Boîte englobante « robuste » : le scan contient quelques points parasites loin de la statue
 * (ex. y = -4,8 alors que le socle commence à 4,2), qui faussaient la mise à l'échelle.
 * On ignore les 0,2 % de sommets les plus extrêmes sur chaque axe.
 */
const robustBounds = (root: THREE.Object3D) => {
  root.updateMatrixWorld(true);
  const xs: number[] = [];
  const ys: number[] = [];
  const zs: number[] = [];
  const v = new THREE.Vector3();
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const position = object.geometry.attributes.position;
    for (let i = 0; i < position.count; i += 5) {
      v.fromBufferAttribute(position, i).applyMatrix4(object.matrixWorld);
      xs.push(v.x);
      ys.push(v.y);
      zs.push(v.z);
    }
  });
  const range = (values: number[]) => {
    values.sort((a, b) => a - b);
    const at = (q: number) => values[Math.floor(q * (values.length - 1))];
    return [at(0.002), at(0.998)];
  };
  const [minX, maxX] = range(xs);
  const [minY, maxY] = range(ys);
  const [minZ, maxZ] = range(zs);
  return new THREE.Box3(new THREE.Vector3(minX, minY, minZ), new THREE.Vector3(maxX, maxY, maxZ));
};

const setMaxAnisotropy = (material: THREE.Material, maxAnisotropy: number) => {
  if (!(material instanceof THREE.MeshStandardMaterial)) return;
  const textures = [
    material.map,
    material.normalMap,
    material.roughnessMap,
    material.metalnessMap,
    material.aoMap,
    material.emissiveMap,
  ];
  if (material instanceof THREE.MeshPhysicalMaterial) {
    textures.push(material.specularIntensityMap, material.specularColorMap);
  }
  textures.forEach((texture) => {
    if (!texture || texture.anisotropy >= maxAnisotropy) return;
    texture.anisotropy = maxAnisotropy;
    texture.needsUpdate = true;
  });
};

/**
 * Matériau de la statue : la texture du scan telle quelle (fidèle au modèle original), sur un marbre
 * poli — peau lisse et brillante — avec des éclats qui scintillent (fini partagé avec les poissons).
 */
const withMarbleShader = (source: THREE.Material, maxAnisotropy: number) => {
  const material = createPolishedMarble(source);
  setMaxAnisotropy(material, maxAnisotropy);
  material.onBeforeCompile = (shader) => {
    // Immersion : caustiques et teinte de l'eau sous la surface, marbre sec au-dessus (le front émerge)
    injectWater(shader, { caustics: 0.42, scale: 1.9, waterline: true });
    injectMarble(shader);
  };
  material.customProgramCacheKey = () => 'three-graces-polished-marble-v7';
  material.needsUpdate = true;
  return material;
};

// Lueur douce sous le curseur (disque additif aux bords ondulants)
const GLOW_FRAGMENT = `
  uniform float uTime;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    vec2 point = vUv - 0.5;
    float radius = length(point) * 2.0;
    float angle = atan(point.y, point.x);
    float wobble = sin(angle * 7.0 + uTime * 2.3) * 0.035 + sin(angle * 3.0 - uTime) * 0.025;
    float edge = 1.0 - smoothstep(0.42 + wobble, 0.98 + wobble, radius);
    float wave = 0.5 + 0.5 * sin(radius * 27.0 - uTime * 4.0);
    float alpha = edge * (0.05 + wave * 0.07) * uOpacity;
    gl_FragColor = vec4(0.68, 0.86, 0.92, alpha);
  }
`;

export const MarbleBust: React.FC = () => {
  const { scene } = useGLTF(STATUE_MODEL_URL);
  const { gl } = useThree();
  const maxAnisotropy = gl.capabilities.getMaxAnisotropy();

  // --- Halo lumineux au survol : un projecteur chaud suit le curseur sur le marbre, avec une lueur
  // douce et un fin cercle qui s'élargit. Uniquement de la lumière : la statue ne se déforme pas.
  const lightRef = useRef<THREE.SpotLight>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const glowRef = useRef<THREE.Mesh>(null);
  const ringMaterialRef = useRef<THREE.MeshBasicMaterial>(null);
  const hoverTarget = useRef(new THREE.Vector3());
  const lightPosition = useRef(new THREE.Vector3());
  const hoverTime = useRef(0);
  const elapsed = useRef(0);
  const isHovered = useRef(false);
  const strength = useRef(0);
  const spotlightTarget = useMemo(() => new THREE.Object3D(), []);
  const glowMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 } },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: GLOW_FRAGMENT,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    []
  );
  useEffect(() => () => glowMaterial.dispose(), [glowMaterial]);

  const statue = useMemo(() => {
    const model = scene.clone(true);
    model.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      // La statue projette son ombre et s'ombre elle-même (plis, creux des bras)
      object.castShadow = true;
      object.receiveShadow = true;
      addToObjectLayer(object); // silhouette protégée de l'effet « toucher l'eau »
      object.material = Array.isArray(object.material)
        ? object.material.map((material) => withMarbleShader(material, maxAnisotropy))
        : withMarbleShader(object.material, maxAnisotropy);
    });
    return model;
  }, [maxAnisotropy, scene]);

  const modelFrame = useMemo(() => {
    const bounds = robustBounds(scene);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    if (bounds.isEmpty() || size.y === 0) {
      throw new Error('The Three Graces model has invalid bounds.');
    }

    const scale = (BUST.topY - TANK.sandY) / size.y;
    return {
      scale,
      position: new THREE.Vector3(
        -center.x * scale,
        TANK.sandY - bounds.min.y * scale,
        -center.z * scale
      ),
    };
  }, [scene]);

  // Les ombres sont figées (voir WaterTouch) : on demande un nouveau calcul quand la statue apparaît
  useEffect(() => {
    gl.shadowMap.needsUpdate = true;
  }, [gl, statue, modelFrame]);

  useEffect(
    () => () => {
      statue.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => material.dispose());
      });
    },
    [statue]
  );

  const updateHoverPoint = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    // Point survolé, dans le repère du groupe (centré sur la statue)
    hoverTarget.current.set(event.point.x - BUST.x, event.point.y, event.point.z - BUST.z);
    lightPosition.current.copy(hoverTarget.current).add(new THREE.Vector3(0.35, 0.65, 1.15));
    hoverTime.current = elapsed.current;
  };

  const handlePointerOut = (event: ThreeEvent<PointerEvent>) => {
    const stillOnStatue = event.intersections.some(({ object }) => {
      let current: THREE.Object3D | null = object;
      while (current) {
        if (current === statue) return true;
        current = current.parent;
      }
      return false;
    });
    if (!stillOnStatue) isHovered.current = false;
  };

  useFrame((_, delta) => {
    elapsed.current += delta;
    // Le halo apparaît vite et s'éteint en douceur
    strength.current = THREE.MathUtils.damp(strength.current, isHovered.current ? 1 : 0, isHovered.current ? 5 : 3, delta);
    const s = strength.current;

    spotlightTarget.position.lerp(hoverTarget.current, 1 - Math.exp(-delta * 9));
    if (lightRef.current) {
      lightRef.current.position.lerp(lightPosition.current, 1 - Math.exp(-delta * 7));
      lightRef.current.intensity = s * 24;
    }

    const visible = s > 0.01;
    if (ringRef.current && ringMaterialRef.current) {
      ringRef.current.visible = visible;
      if (visible) {
        const phase = ((elapsed.current - hoverTime.current) % 1.2) / 1.2;
        ringRef.current.position.copy(hoverTarget.current);
        ringRef.current.position.z += 0.025;
        ringRef.current.scale.setScalar(0.8 + phase * 3);
        ringMaterialRef.current.opacity = Math.sin(phase * Math.PI) * s * 0.32;
      }
    }
    if (glowRef.current) {
      glowRef.current.visible = visible;
      if (visible) {
        const phase = ((elapsed.current - hoverTime.current) % 1.2) / 1.2;
        glowRef.current.position.copy(hoverTarget.current);
        glowRef.current.position.z += 0.02;
        glowRef.current.scale.setScalar(1 + Math.sin(phase * Math.PI) * 0.18);
      }
    }
    glowMaterial.uniforms.uTime.value = elapsed.current;
    glowMaterial.uniforms.uOpacity.value = s;
  });

  return (
    <group position={[BUST.x, 0, BUST.z]}>
      <group position={modelFrame.position} scale={modelFrame.scale}>
        <group
          onPointerOver={(event) => {
            isHovered.current = true;
            updateHoverPoint(event);
          }}
          onPointerMove={updateHoverPoint}
          onPointerOut={handlePointerOut}
        >
          <primitive object={statue} dispose={null} />
        </group>
      </group>
      <spotLight
        ref={lightRef}
        target={spotlightTarget}
        color="#fff1d2"
        intensity={0}
        distance={4.5}
        angle={0.52}
        penumbra={0.8}
        decay={2}
      />
      <primitive object={spotlightTarget} />
      <mesh ref={ringRef} visible={false} renderOrder={10}>
        <ringGeometry args={[0.06, 0.085, 64]} />
        <meshBasicMaterial
          ref={ringMaterialRef}
          color="#b4dde6"
          transparent
          opacity={0}
          depthWrite={false}
          depthTest={false}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh ref={glowRef} visible={false} renderOrder={9} material={glowMaterial}>
        <circleGeometry args={[0.32, 64]} />
      </mesh>
    </group>
  );
};
