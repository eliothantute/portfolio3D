import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

export type UniverseCategory = 'all' | 'artisans' | 'therapeutes' | 'hotellerie';

interface PortfolioHero3DProps {
  activeCategory?: UniverseCategory;
}

// Décalages de teinte (en degrés) appliqués aux bulles à chaque survol
const BUBBLE_HUES = [130, 185, 245, 300, 55];

// Injecte une rotation de teinte dans le shader du matériau, uniquement sur les pixels "bulles"
// (cyan dans la texture) : le tronc (noir) et le pot (orange) gardent leurs couleurs.
const applyBubbleHueShader = (material: THREE.MeshStandardMaterial, hueUniform: { value: number }) => {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uBubbleHue = hueUniform;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        'void main() {',
        `uniform float uBubbleHue;
vec3 bubbleHueRotate(vec3 color, float angle) {
  const vec3 k = vec3(0.57735);
  float c = cos(angle);
  return color * c + cross(k, color) * sin(angle) + k * dot(k, color) * (1.0 - c);
}
void main() {`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
float bubbleMask = smoothstep(0.05, 0.25, min(diffuseColor.g, diffuseColor.b) - diffuseColor.r);
diffuseColor.rgb = mix(diffuseColor.rgb, max(bubbleHueRotate(diffuseColor.rgb, uBubbleHue), 0.0), bubbleMask);`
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
  const targetHueRef = useRef(0);
  const hueUniform = useMemo(() => ({ value: 0 }), []);
  const previousPointerRef = useRef(new THREE.Vector2());
  const { scene } = useGLTF('/models/bubble_bonsai.glb');

  const model = useMemo(() => {
    const clone = scene.clone(true);
    // Matériau cloné pour ne pas modifier celui mis en cache par useGLTF
    clone.traverse((child) => {
      if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
        child.material = child.material.clone();
        applyBubbleHueShader(child.material, hueUniform);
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
  }, [scene, hueUniform]);

  const cycleBubbleColor = () => {
    colorIndexRef.current = (colorIndexRef.current + 1) % BUBBLE_HUES.length;
    targetHueRef.current = THREE.MathUtils.degToRad(BUBBLE_HUES[colorIndexRef.current]);
  };

  useFrame((_, delta) => {
    hoverRef.current = THREE.MathUtils.damp(hoverRef.current, pointerOverRef.current ? 1 : 0, 5, delta);
    hueUniform.value = THREE.MathUtils.damp(hueUniform.value, targetHueRef.current, 6, delta);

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
        targetHueRef.current = 0;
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
