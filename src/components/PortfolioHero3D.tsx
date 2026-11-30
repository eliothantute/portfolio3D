import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

export type UniverseCategory = 'all' | 'artisans' | 'therapeutes' | 'hotellerie';

interface PortfolioHero3DProps {
  activeCategory?: UniverseCategory;
  /** Appelé quand le modèle est chargé et affiché (sert au fondu poster → 3D). */
  onReady?: () => void;
}

// Deux versions optimisées du modèle (gltf-transform : maillage simplifié, compression meshopt,
// textures WebP réduites). Le mobile reçoit la plus légère : moins de données et de mémoire GPU.
const MODEL_URL = {
  desktop: '/models/bubble_bonsai-desktop.glb',
  mobile: '/models/bubble_bonsai-mobile.glb',
};
const pickModelUrl = () =>
  window.matchMedia('(max-width: 767px)').matches ? MODEL_URL.mobile : MODEL_URL.desktop;

// Dégradés à 3 couleurs appliqués aux bulles (un nouveau à chaque survol).
// Les couleurs s'enchaînent du bas vers le haut de l'arbre, et l'angle de vue les fait glisser (effet irisé).
const BUBBLE_GRADIENTS: [string, string, string][] = [
  ['#ff4e50', '#fc913a', '#f9d423'], // coucher de soleil
  ['#00c9a7', '#92fe9d', '#f9f871'], // tropical
  ['#1fa2ff', '#12d8fa', '#a6ffcb'], // océan
  ['#8e2de2', '#e040fb', '#ff6ec4'], // baie
  ['#7f00ff', '#3a86ff', '#00f5d4'], // aurore boréale
  ['#ff6ec4', '#7873f5', '#4adede'], // bonbon
  ['#c31432', '#ff512f', '#ffb347'], // feu
  ['#56ab2f', '#a8e063', '#fff95b'], // citron vert
  ['#ff3cac', '#784ba0', '#2b86c5'], // néon
];
const BUBBLE_PALETTES = BUBBLE_GRADIENTS.map((stops) => stops.map((hex) => new THREE.Color(hex)));

type BubbleUniforms = {
  uBubbleColors: { value: THREE.Color[] };
  uBubbleMix: { value: number };
};

// Injecte un dégradé dans le shader du matériau, uniquement sur les pixels "bulles"
// (cyan dans la texture) : le tronc (noir) et le pot (orange) gardent leurs couleurs.
const applyBubbleTintShader = (material: THREE.MeshStandardMaterial, uniforms: BubbleUniforms) => {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    // Vertex shader : on transmet la hauteur "monde" de chaque point au fragment shader
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', `varying float vBubbleY;\nvoid main() {`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\nvBubbleY = (modelMatrix * vec4(transformed, 1.0)).y;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        'void main() {',
        `uniform vec3 uBubbleColors[3];\nuniform float uBubbleMix;\nvarying float vBubbleY;\nvoid main() {`
      )
      // 1) Détection des bulles à partir de la couleur de la texture
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
float bubbleMask = smoothstep(0.05, 0.25, min(diffuseColor.g, diffuseColor.b) - diffuseColor.r);
float bubbleLight = clamp(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)) / 0.75, 0.7, 1.15);`
      )
      // 2) Dégradé 3 couleurs : hauteur + fresnel (angle de vue), une fois la normale connue
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
float bubbleFresnel = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 1.4);
float bubbleT = clamp(smoothstep(-0.6, 1.2, vBubbleY) + (bubbleFresnel - 0.4) * 0.45, 0.0, 1.0);
vec3 bubbleTint = bubbleT < 0.5
  ? mix(uBubbleColors[0], uBubbleColors[1], bubbleT * 2.0)
  : mix(uBubbleColors[1], uBubbleColors[2], bubbleT * 2.0 - 1.0);
diffuseColor.rgb = mix(diffuseColor.rgb, bubbleTint * bubbleLight, bubbleMask * uBubbleMix);`
      );
  };
  material.needsUpdate = true;
};

// 1. Modèle central chargé depuis le GLB et normalisé pour rester cadré dans le hero
const OrganicCore: React.FC<{ url: string; onReady?: () => void }> = ({ url, onReady }) => {
  const { gl } = useThree();
  // Accessibilité : pas de rotation automatique si l'utilisateur a demandé moins d'animations
  const autoRotate = useMemo(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const rotationRef = useRef<THREE.Group>(null);
  const pointerOverRef = useRef(false);
  const draggingRef = useRef(false);
  const hoverRef = useRef(0);
  const colorIndexRef = useRef(-1);
  const targetColorsRef = useRef([new THREE.Color(), new THREE.Color(), new THREE.Color()]);
  const targetMixRef = useRef(0);
  const bubbleUniforms = useMemo<BubbleUniforms>(
    () => ({
      uBubbleColors: { value: [new THREE.Color(), new THREE.Color(), new THREE.Color()] },
      uBubbleMix: { value: 0 },
    }),
    []
  );
  const previousPointerRef = useRef(new THREE.Vector2());
  const { scene } = useGLTF(url);

  // Prévient le parent une fois la première image réellement dessinée (2 frames après le montage)
  useEffect(() => {
    let raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(() => onReady?.());
    });
    return () => cancelAnimationFrame(raf);
  }, [onReady]);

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
    colorIndexRef.current = (colorIndexRef.current + 1) % BUBBLE_PALETTES.length;
    const palette = BUBBLE_PALETTES[colorIndexRef.current];
    targetColorsRef.current.forEach((color, i) => color.copy(palette[i]));
    // Au tout premier survol, on part directement du dégradé cible pour éviter un flash depuis le noir
    if (targetMixRef.current === 0) {
      bubbleUniforms.uBubbleColors.value.forEach((color, i) => color.copy(palette[i]));
    }
    targetMixRef.current = 1;
  };

  useFrame((_, delta) => {
    hoverRef.current = THREE.MathUtils.damp(hoverRef.current, pointerOverRef.current ? 1 : 0, 5, delta);
    // Transition douce vers la couleur cible (lerp amorti, indépendant du framerate)
    const colorBlend = 1 - Math.exp(-6 * delta);
    bubbleUniforms.uBubbleColors.value.forEach((color, i) => color.lerp(targetColorsRef.current[i], colorBlend));
    bubbleUniforms.uBubbleMix.value = THREE.MathUtils.damp(bubbleUniforms.uBubbleMix.value, targetMixRef.current, 6, delta);

    if (rotationRef.current) {
      if (!draggingRef.current && autoRotate) {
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
export const PortfolioHero3D: React.FC<PortfolioHero3DProps> = ({ activeCategory = 'all', onReady }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [url] = useState(pickModelUrl);
  const [visible, setVisible] = useState(true);

  // Le rendu s'arrête quand le hero sort de l'écran : CPU/GPU libres pendant le scroll.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full min-h-[380px] select-none cursor-grab active:cursor-grabbing md:min-h-[520px]"
    >
      <Canvas
        frameloop={visible ? 'always' : 'never'}
        dpr={[1, 1.5]}
        camera={{ position: [0, 0.35, 6.1], fov: 36 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      >
        <ambientLight intensity={0.85} />
        <directionalLight position={[4, 6, 5]} intensity={1.4} color="#ffffff" />
        <directionalLight position={[-4, -3, -2]} intensity={0.45} color="#cbd5e1" />

        <Suspense fallback={null}>
          <OrganicCore url={url} onReady={onReady} />
        </Suspense>
      </Canvas>
    </div>
  );
};

export default PortfolioHero3D;
