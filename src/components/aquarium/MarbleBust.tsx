import React, { useEffect, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { BUST, TANK, addToObjectLayer } from './aquariumConfig';
import { injectWater } from './water';

const STATUE_MODEL_URL = '/models/aquarium/the-three-graces.glb';

type LiquidUniforms = {
  uLiquidTime: { value: number };
  uLiquidStrength: { value: number };
};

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

const withLiquidShader = (
  source: THREE.Material,
  uniforms: LiquidUniforms,
  maxAnisotropy: number
) => {
  const material = source.clone();
  setMaxAnisotropy(material, maxAnisotropy);
  if (material instanceof THREE.MeshStandardMaterial) {
    // Le scan Sketchfab est « auto-éclairé » (émission = 75 % de sa couleur) : ça écrase les ombres
    // et le relief. On coupe l'émission pour que seules les lumières de la scène le modèlent,
    // et on réduit la rugosité pour que le marbre accroche des reflets doux.
    material.emissive.set(0, 0, 0);
    material.emissiveMap = null;
    material.emissiveIntensity = 0;
    material.roughness = 0.62;
  }

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uLiquidTime;\nuniform float uLiquidStrength;'
      )
      .replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
#ifdef USE_MAP
vMapUv += vec2(
  sin(position.y * 0.38 + uLiquidTime * 1.7),
  cos(position.x * 0.35 - uLiquidTime * 1.3)
) * 0.009 * uLiquidStrength;
#endif`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
float liquidWave = sin(position.y * 0.35 + uLiquidTime * 1.7)
  * cos(position.x * 0.42 - uLiquidTime);
transformed += normal * liquidWave * 0.055 * uLiquidStrength;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uLiquidTime;\nuniform float uLiquidStrength;'
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
// Marbre blanc comme sur la vidéo : on éclaircit la texture du scan (gris-bleu) sans perdre ses détails
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.94, 0.935, 0.92), 0.32);
float liquidFlow = sin(vViewPosition.x * 2.7 + uLiquidTime * 1.6)
  * cos(vViewPosition.y * 3.1 - uLiquidTime);
float liquidSheen = smoothstep(0.55, 0.95, liquidFlow);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.91, 0.98), liquidSheen * 0.14 * uLiquidStrength);`
      );
    // Immersion : caustiques et teinte de l'eau sous la surface, marbre sec au-dessus (le front émerge)
    injectWater(shader, { caustics: 0.42, scale: 1.9, waterline: true });
  };
  material.customProgramCacheKey = () => 'three-graces-liquid-hover-water-v3';
  material.needsUpdate = true;
  return material;
};

export const MarbleBust: React.FC = () => {
  const { scene } = useGLTF(STATUE_MODEL_URL);
  const { gl } = useThree();
  const maxAnisotropy = gl.capabilities.getMaxAnisotropy();
  const modelRef = useRef<THREE.Group>(null);
  const lightRef = useRef<THREE.SpotLight>(null);
  const rippleRef = useRef<THREE.Mesh>(null);
  const blurRef = useRef<THREE.Mesh>(null);
  const rippleMaterialRef = useRef<THREE.MeshBasicMaterial>(null);
  const hoverTarget = useRef(new THREE.Vector3());
  const lightPosition = useRef(new THREE.Vector3());
  const hoverTime = useRef(0);
  const elapsedTime = useRef(0);
  const isHovered = useRef(false);
  const liquidUniforms = useMemo<LiquidUniforms>(
    () => ({ uLiquidTime: { value: 0 }, uLiquidStrength: { value: 0 } }),
    []
  );
  const spotlightTarget = useMemo(() => new THREE.Object3D(), []);
  const liquidBlurMaterial = useMemo(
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
        fragmentShader: `
          uniform float uTime;
          uniform float uOpacity;
          varying vec2 vUv;
          void main() {
            vec2 point = vUv - 0.5;
            float radius = length(point) * 2.0;
            float angle = atan(point.y, point.x);
            float wobble = sin(angle * 7.0 + uTime * 2.3) * 0.035
              + sin(angle * 3.0 - uTime) * 0.025;
            float edge = 1.0 - smoothstep(0.42 + wobble, 0.98 + wobble, radius);
            float wave = 0.5 + 0.5 * sin(radius * 27.0 - uTime * 4.0);
            float alpha = edge * (0.05 + wave * 0.07) * uOpacity;
            gl_FragColor = vec4(0.68, 0.86, 0.92, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    []
  );

  const interactiveScene = useMemo(() => {
    const model = scene.clone(true);
    model.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      // La statue projette son ombre sur le sable et s'ombre elle-même (plis, creux des bras)
      object.castShadow = true;
      object.receiveShadow = true;
      addToObjectLayer(object); // silhouette protégée de l'effet « toucher l'eau »
      object.material = Array.isArray(object.material)
        ? object.material.map((material) => withLiquidShader(material, liquidUniforms, maxAnisotropy))
        : withLiquidShader(object.material, liquidUniforms, maxAnisotropy);
    });
    return model;
  }, [liquidUniforms, maxAnisotropy, scene]);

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

  useEffect(() => () => {
    interactiveScene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach((material) => material.dispose());
    });
    liquidBlurMaterial.dispose();
  }, [interactiveScene, liquidBlurMaterial]);

  const updateHoverPoint = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    const point = event.point.clone();
    point.x -= BUST.x;
    point.z -= BUST.z;
    hoverTarget.current.copy(point);
    lightPosition.current.copy(point).add(new THREE.Vector3(0.35, 0.65, 1.15));
    hoverTime.current = elapsedTime.current;
  };

  const handlePointerOut = (event: ThreeEvent<PointerEvent>) => {
    const stillOnModel = event.intersections.some(({ object }) => {
      let current: THREE.Object3D | null = object;
      while (current) {
        if (current === interactiveScene) return true;
        current = current.parent;
      }
      return false;
    });
    if (!stillOnModel) isHovered.current = false;
  };

  useFrame((_, delta) => {
    elapsedTime.current += delta;
    liquidUniforms.uLiquidTime.value += delta;
    liquidUniforms.uLiquidStrength.value = THREE.MathUtils.damp(
      liquidUniforms.uLiquidStrength.value,
      isHovered.current ? 1 : 0,
      isHovered.current ? 5 : 3,
      delta
    );

    const strength = liquidUniforms.uLiquidStrength.value;
    spotlightTarget.position.lerp(hoverTarget.current, 1 - Math.exp(-delta * 9));
    if (lightRef.current) {
      lightRef.current.position.lerp(lightPosition.current, 1 - Math.exp(-delta * 7));
      lightRef.current.intensity = strength * 24;
    }

    if (rippleRef.current && rippleMaterialRef.current) {
      if (strength > 0.01) {
        const phase = ((elapsedTime.current - hoverTime.current) % 1.2) / 1.2;
        rippleRef.current.visible = true;
        rippleRef.current.position.copy(hoverTarget.current);
        rippleRef.current.position.z += 0.025;
        rippleRef.current.scale.setScalar(0.8 + phase * 3);
        rippleMaterialRef.current.opacity = Math.sin(phase * Math.PI) * strength * 0.32;
        if (blurRef.current) {
          blurRef.current.visible = true;
          blurRef.current.position.copy(hoverTarget.current);
          blurRef.current.position.z += 0.02;
          blurRef.current.scale.setScalar(1 + Math.sin(phase * Math.PI) * 0.18);
        }
      } else {
        rippleRef.current.visible = false;
        if (blurRef.current) blurRef.current.visible = false;
      }
    }

    liquidBlurMaterial.uniforms.uTime.value = elapsedTime.current;
    liquidBlurMaterial.uniforms.uOpacity.value = strength;

    if (modelRef.current) {
      modelRef.current.scale.setScalar(modelFrame.scale * (1 + strength * 0.004));
    }
  });

  return (
    <group position={[BUST.x, 0, BUST.z]}>
      <group ref={modelRef} position={modelFrame.position} scale={modelFrame.scale}>
        <group
          onPointerOver={(event) => {
            isHovered.current = true;
            updateHoverPoint(event);
          }}
          onPointerMove={updateHoverPoint}
          onPointerOut={handlePointerOut}
        >
          <primitive object={interactiveScene} dispose={null} />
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
      <primitive object={spotlightTarget} position={hoverTarget.current} />
      <mesh ref={rippleRef} visible={false} renderOrder={10}>
        <ringGeometry args={[0.06, 0.085, 64]} />
        <meshBasicMaterial
          ref={rippleMaterialRef}
          color="#b4dde6"
          transparent
          opacity={0}
          depthWrite={false}
          depthTest={false}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh ref={blurRef} visible={false} renderOrder={9}>
        <circleGeometry args={[0.32, 64]} />
        <primitive object={liquidBlurMaterial} attach="material" />
      </mesh>
    </group>
  );
};
