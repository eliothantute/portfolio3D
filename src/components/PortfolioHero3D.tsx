import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

export type UniverseCategory = 'all' | 'artisans' | 'therapeutes' | 'hotellerie';

interface PortfolioHero3DProps {
  activeCategory?: UniverseCategory;
}

// Couleurs vives mais adoucies (tons "candy") appliquées aux bulles, une nouvelle à chaque survol
const BUBBLE_COLORS = ['#ff7eb6', '#ffb37a', '#fff27a', '#8ef5c4', '#7cc8ff', '#c3a2ff'].map(
  (hex) => new THREE.Color(hex)
);

type BubbleUniforms = {
  uBubbleColor: { value: THREE.Color };
  uBubbleMix: { value: number };
};

// Injecte une teinte dans le shader du matériau, uniquement sur les pixels "bulles"
// (cyan dans la texture) : le tronc (noir) et le pot (orange) gardent leurs couleurs.
const applyBubbleTintShader = (material: THREE.MeshStandardMaterial, uniforms: BubbleUniforms) => {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `uniform vec3 uBubbleColor;\nuniform float uBubbleMix;\nvoid main() {`)
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
float bubbleMask = smoothstep(0.05, 0.25, min(diffuseColor.g, diffuseColor.b) - diffuseColor.r);
float bubbleLight = clamp(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)) / 0.75, 0.55, 1.3);
diffuseColor.rgb = mix(diffuseColor.rgb, uBubbleColor * bubbleLight, bubbleMask * uBubbleMix * 0.85);`
      );
  };
  material.needsUpdate = true;
};

// 1. Modèle central chargé depuis le GLB et normalisé pour rester cadré dans le hero
const OrganicCore = () => {
  const { gl } = useThree();
  const rotationRef = useRef<THREE.Group>(null);
  const pointerOverRef = useRef(false);
  const draggingRef = useRef(false);
  const hoverRef = useRef(0);
  const colorIndexRef = useRef(-1);
  const targetColorRef = useRef(new THREE.Color());
  const targetMixRef = useRef(0);
  const bubbleUniforms = useMemo<BubbleUniforms>(
    () => ({ uBubbleColor: { value: new THREE.Color() }, uBubbleMix: { value: 0 } }),
    []
  );
  const previousPointerRef = useRef(new THREE.Vector2());
  const { scene } = useGLTF('/models/bubble_bonsai.glb');

  const model = useMemo(() => {
    const clone = scene.clone(true);
    // Matériau cloné pour ne pas modifier celui mis en cache par useGLTF
    clone.traverse((child) => {
      if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
        child.material = child.material.clone();
        applyBubbleTintShader(child.material, bubbleUniforms);
      }
    });
    const bounds = new THREE.Box3().setFromObject(clone);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const scale = 2.6 / Math.max(size.x, size.y, size.z);
    const normalizedModel = new THREE.Group();

    normalizedModel.scale.setScalar(scale);
    normalizedModel.position.copy(center).multiplyScalar(-scale);
    normalizedModel.add(clone);

    return normalizedModel;
  }, [scene, bubbleUniforms]);

  const cycleBubbleColor = () => {
    colorIndexRef.current = (colorIndexRef.current + 1) % BUBBLE_COLORS.length;
    targetColorRef.current.copy(BUBBLE_COLORS[colorIndexRef.current]);
    // Au tout premier survol, on part de la couleur actuelle pour éviter un flash depuis le noir
    if (targetMixRef.current === 0) bubbleUniforms.uBubbleColor.value.copy(targetColorRef.current);
    targetMixRef.current = 1;
  };

  useFrame((_, delta) => {
    hoverRef.current = THREE.MathUtils.damp(hoverRef.current, pointerOverRef.current ? 1 : 0, 5, delta);
    // Transition douce vers la couleur cible (lerp amorti, indépendant du framerate)
    const colorBlend = 1 - Math.exp(-6 * delta);
    bubbleUniforms.uBubbleColor.value.lerp(targetColorRef.current, colorBlend);
    bubbleUniforms.uBubbleMix.value = THREE.MathUtils.damp(bubbleUniforms.uBubbleMix.value, targetMixRef.current, 6, delta);

    if (rotationRef.current) {
      if (!draggingRef.current) {
        rotationRef.current.rotation.y += delta * 0.25 * (1 - hoverRef.current);
      }
      const targetScale = 1 + hoverRef.current * 0.035;
      rotationRef.current.scale.setScalar(
        THREE.MathUtils.damp(rotationRef.current.scale.x, targetScale, 4, delta)
      );
      rotationRef.current.position.y = THREE.MathUtils.damp(
        rotationRef.current.position.y,
        hoverRef.current * 0.055,
        4,
        delta
      );
    }
  });

  return (
    <group
      ref={rotationRef}
      onPointerEnter={(event) => {
        event.stopPropagation();
        pointerOverRef.current = true;
        cycleBubbleColor();
      }}
      onPointerDown={(event) => {
        event.stopPropagation();
        draggingRef.current = true;
        previousPointerRef.current.set(event.clientX, event.clientY);
        gl.domElement.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        if (!draggingRef.current || !rotationRef.current) return;
        event.stopPropagation();
        const deltaX = event.clientX - previousPointerRef.current.x;
        const deltaY = event.clientY - previousPointerRef.current.y;
        rotationRef.current.rotation.y += deltaX * 0.008;
        rotationRef.current.rotation.x = THREE.MathUtils.clamp(
          rotationRef.current.rotation.x + deltaY * 0.006,
          -0.5,
          0.5
        );
        previousPointerRef.current.set(event.clientX, event.clientY);
      }}
      onPointerUp={(event) => {
        draggingRef.current = false;
        gl.domElement.releasePointerCapture(event.pointerId);
      }}
      onPointerCancel={() => {
        draggingRef.current = false;
      }}
      onPointerLeave={(event) => {
        event.stopPropagation();
        pointerOverRef.current = false;
      }}
    >
      <primitive object={model} />
    </group>
  );
};

// 3. Composant principal exportable
export const PortfolioHero3D: React.FC<PortfolioHero3DProps> = ({ activeCategory = 'all' }) => {
  return (
    <div className="relative h-full w-full min-h-[380px] select-none cursor-grab active:cursor-grabbing md:min-h-[520px]">
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0.35, 6.1], fov: 36 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      >
        <ambientLight intensity={0.85} />
        <directionalLight position={[4, 6, 5]} intensity={1.4} color="#ffffff" />
        <directionalLight position={[-4, -3, -2]} intensity={0.45} color="#cbd5e1" />

        <Suspense fallback={null}>
          <OrganicCore />
        </Suspense>
      </Canvas>
    </div>
  );
};

export default PortfolioHero3D;
