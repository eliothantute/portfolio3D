import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

export type UniverseCategory = 'all' | 'artisans' | 'therapeutes' | 'hotellerie';

interface PortfolioHero3DProps {
  activeCategory?: UniverseCategory;
}

const HOVER_FILTERS = [130, 185, 245, 300, 55];

// 1. Modèle central chargé depuis le GLB et normalisé pour rester cadré dans le hero
const OrganicCore = () => {
  const { gl } = useThree();
  const rotationRef = useRef<THREE.Group>(null);
  const pointerOverRef = useRef(false);
  const draggingRef = useRef(false);
  const hoverRef = useRef(0);
  const colorIndexRef = useRef(-1);
  const previousPointerRef = useRef(new THREE.Vector2());
  const { scene } = useGLTF('/models/bubble_bonsai.glb');

  const model = useMemo(() => {
    const clone = scene.clone(true);
    const bounds = new THREE.Box3().setFromObject(clone);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const scale = 2.6 / Math.max(size.x, size.y, size.z);
    const normalizedModel = new THREE.Group();

    normalizedModel.scale.setScalar(scale);
    normalizedModel.position.copy(center).multiplyScalar(-scale);
    normalizedModel.add(clone);

    return normalizedModel;
  }, [scene]);

  const cycleTreeColor = () => {
    colorIndexRef.current = (colorIndexRef.current + 1) % HOVER_FILTERS.length;
    const hue = HOVER_FILTERS[colorIndexRef.current];
    gl.domElement.style.transition = 'filter 350ms ease';
    gl.domElement.style.filter = `hue-rotate(${hue}deg) saturate(1.25)`;
  };

  useFrame((_, delta) => {
    hoverRef.current = THREE.MathUtils.damp(hoverRef.current, pointerOverRef.current ? 1 : 0, 5, delta);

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
        cycleTreeColor();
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
        gl.domElement.style.filter = 'none';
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
