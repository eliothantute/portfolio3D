import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { BUBBLE_GRADIENTS } from '../content/bubbleGradients';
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

// Dégradés à 3 couleurs appliqués aux bulles (un nouveau à chaque survol), définis dans content/bubbleGradients.
// Les couleurs s'enchaînent du bas vers le haut de l'arbre, et l'angle de vue les fait glisser (effet irisé).
const BUBBLE_PALETTES = BUBBLE_GRADIENTS.map((stops) => stops.map((hex) => new THREE.Color(hex)));
// vert émeraude : l'accent du site et de l'intro (--color-accent, pastilles vertes du bureau)
const DEFAULT_BOIL_COLOR = new THREE.Color('#34d399');
const WHITE_COLOR = new THREE.Color('#ffffff');

type BubbleUniforms = {
  uBubbleColors: { value: THREE.Color[] };
  uBubbleMix: { value: number };
  uTime: { value: number };
  uBoilIntensity: { value: number };
  uCanopyY: { value: THREE.Vector2 };
  /** Teinte des bulles au repos (la texture du modèle est turquoise ; le site est vert émeraude) */
  uRestColor: { value: THREE.Color };
};

// Injecte un dégradé et une ébullition chimique dans le shader du matériau, uniquement sur les
// bulles de la partie haute : le tronc et le socle restent totalement immobiles et conservent leurs couleurs.
const applyBubbleTintShader = (material: THREE.MeshStandardMaterial, uniforms: BubbleUniforms) => {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    // Vertex shader : déplace les sommets de la canopée haute par vagues convectives et cloques d'ébullition
    shader.vertexShader = shader.vertexShader
      .replace(
        'void main() {',
        `uniform float uTime;
uniform float uBoilIntensity;
uniform vec2 uCanopyY;
varying float vBubbleY;
varying float vCanopyMask;
varying float vBoilEnergy;
void main() {`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
float canopyMask = smoothstep(uCanopyY.x, uCanopyY.y, transformed.y);
vCanopyMask = canopyMask;
vec3 boilP = transformed;
float swell = sin(boilP.x * 7.5 + uTime * 0.65) * cos(boilP.z * 7.5 - uTime * 0.55) * sin(boilP.y * 6.0 + uTime * 0.48);
float cell = max(0.0, sin(boilP.x * 16.0 + uTime * 1.35) * sin(boilP.y * 15.0 - uTime * 1.15) * sin(boilP.z * 16.0 + uTime * 0.95));
float blister = cell * cell;
float boilEnergy = clamp(0.35 * (swell * 0.5 + 0.5) + 0.85 * blister, 0.0, 1.0);
vBoilEnergy = boilEnergy;
float boilDisp = (swell * 0.016 + blister * 0.044) * canopyMask * uBoilIntensity;
transformed += normalize(objectNormal) * boilDisp;
vBubbleY = (modelMatrix * vec4(transformed, 1.0)).y;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        'void main() {',
        `uniform vec3 uBubbleColors[3];
uniform vec3 uRestColor;
uniform float uBubbleMix;
uniform float uTime;
uniform float uBoilIntensity;
varying float vBubbleY;
varying float vCanopyMask;
varying float vBoilEnergy;
void main() {`
      )
      // 1) Détection des bulles à partir de la couleur de la texture
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
float bubbleMask = smoothstep(0.05, 0.25, min(diffuseColor.g, diffuseColor.b) - diffuseColor.r);
float bubbleLight = clamp(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)) / 0.75, 0.7, 1.15);
// au repos : les bulles passent du turquoise de la texture au vert du site, en gardant leur modelé (luminosité)
diffuseColor.rgb = mix(diffuseColor.rgb, uRestColor * bubbleLight, bubbleMask);`
      )
      // 2) Dégradé 3 couleurs + mousse d'effervescence sur la partie haute en ébullition
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
float bubbleFresnel = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 1.4);
float bubbleT = clamp(smoothstep(-0.6, 1.2, vBubbleY) + (bubbleFresnel - 0.4) * 0.45, 0.0, 1.0);
vec3 bubbleTint = bubbleT < 0.5
  ? mix(uBubbleColors[0], uBubbleColors[1], bubbleT * 2.0)
  : mix(uBubbleColors[1], uBubbleColors[2], bubbleT * 2.0 - 1.0);
float fizz = pow(clamp(vBoilEnergy + bubbleFresnel * 0.28, 0.0, 1.0), 2.3);
vec3 activeHue = mix(diffuseColor.rgb, bubbleTint, uBubbleMix);
vec3 foamColor = mix(activeHue * 1.35, vec3(0.86, 1.0, 0.96), 0.35);
diffuseColor.rgb = mix(diffuseColor.rgb, bubbleTint * bubbleLight, bubbleMask * uBubbleMix);
diffuseColor.rgb = mix(diffuseColor.rgb, foamColor, bubbleMask * vCanopyMask * fizz * 0.42 * uBoilIntensity);`
      )
      // 3) Lueur chimique lente sur les crêtes des bulles
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
float boilPulse = 0.55 + 0.45 * sin(uTime * 1.1 + vBubbleY * 4.0);
totalEmissiveRadiance += activeHue * (bubbleMask * vCanopyMask * fizz * (0.42 + 0.32 * boilPulse) * uBoilIntensity);`
      );
  };
  material.needsUpdate = true;
};

interface BubbleParticleSeed {
  angle: number;
  rad: number;
  speed: number;
  maxRise: number;
  baseSize: number;
  wobbleFreq: number;
  phase: number;
}

// Générateur pseudo-aléatoire déterministe pour éviter Math.random() dans le rendu
const seeded = (index: number, offset: number) => {
  const x = Math.sin(index * 12.9898 + offset * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

const BUBBLE_COUNT = 48;

/** Bulles effervescentes qui montent, oscillent et éclatent au-dessus de la canopée du bonsaï (1 seul draw call). */
const ChemicalBoilBubbles: React.FC<{
  uniforms: BubbleUniforms;
  hoverRef: React.MutableRefObject<number>;
}> = ({ uniforms, hoverRef }) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const materialRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const crownLightRef = useRef<THREE.PointLight>(null);
  const sparkLightRef = useRef<THREE.PointLight>(null);

  const particles = useMemo<BubbleParticleSeed[]>(
    () =>
      Array.from({ length: BUBBLE_COUNT }, (_, i) => ({
        angle: seeded(i, 1) * Math.PI * 2,
        rad: Math.sqrt(seeded(i, 2)),
        speed: 0.055 + seeded(i, 3) * 0.075,
        maxRise: 0.45 + seeded(i, 4) * 0.7,
        baseSize: 0.016 + seeded(i, 5) * 0.036,
        wobbleFreq: 0.65 + seeded(i, 6) * 0.8,
        phase: seeded(i, 7),
      })),
    []
  );

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const liveColor = useMemo(() => new THREE.Color(), []);
  const simTimeRef = useRef(0);

  useFrame((_, delta) => {
    const mesh = meshRef.current;
    if (!mesh) return;

    const safeDelta = Math.min(delta, 0.05);
    // Temps intégré par delta : accélère nettement au survol sans jamais sauter ni reculer quand on quitte
    const speedScale = 1 + hoverRef.current * 0.95;
    simTimeRef.current += safeDelta * speedScale;
    const simT = simTimeRef.current;
    const lightBoost = 1 + hoverRef.current * 0.45;

    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      const life = (simT * p.speed + p.phase) % 1;

      const x0 = p.rad * 1.02 * Math.cos(p.angle);
      const z0 = p.rad * 0.64 * Math.sin(p.angle);
      // Profil en dôme correspondant à la partie haute de la canopée normalisée
      const y0 = 0.14 + (1 - p.rad * p.rad * 0.62) * 0.68;

      // Apesanteur : élévation ralentie vers le sommet + dérive flottante lente
      const rise = (1 - Math.pow(1 - life, 2.2)) * p.maxRise;
      const driftA = Math.sin(simT * p.wobbleFreq + i * 1.1) * 0.095 * Math.sin(life * Math.PI);
      const driftB = Math.cos(simT * p.wobbleFreq * 0.72 + i * 1.7) * 0.07 * Math.sin(life * Math.PI);

      dummy.position.set(
        x0 + driftA * Math.cos(p.angle + 1.1) - driftB * Math.sin(p.angle),
        y0 + rise,
        z0 + driftA * Math.sin(p.angle + 1.1) + driftB * Math.cos(p.angle)
      );

      // Apparition douce, respiration lente en suspension, puis dissolution progressive
      let scaleFactor = 1;
      if (life < 0.22) {
        const u = life / 0.22;
        scaleFactor = u * u * (3 - 2 * u);
      } else if (life > 0.74) {
        const u = (life - 0.74) / 0.26;
        scaleFactor = 1 - u * u * (3 - 2 * u);
      } else {
        scaleFactor = 0.92 + 0.1 * Math.sin(simT * 1.8 + i);
      }

      dummy.scale.setScalar(p.baseSize * scaleFactor);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }

    mesh.instanceMatrix.needsUpdate = true;

    const mat = materialRef.current;
    liveColor.copy(DEFAULT_BOIL_COLOR).lerp(uniforms.uBubbleColors.value[2], uniforms.uBubbleMix.value);
    if (mat) {
      mat.color.copy(liveColor);
      mat.emissive.copy(liveColor);
    }

    const pulse = 0.5 + 0.5 * Math.sin(simT * 1.1);
    if (crownLightRef.current) {
      crownLightRef.current.color.copy(liveColor);
      crownLightRef.current.intensity = (1.6 + pulse * 0.85) * lightBoost;
    }
    if (sparkLightRef.current) {
      sparkLightRef.current.color.copy(liveColor).lerp(WHITE_COLOR, 0.35);
      sparkLightRef.current.position.set(
        Math.cos(simT * 0.45) * 0.6,
        1.1 + Math.sin(simT * 0.62) * 0.24,
        Math.sin(simT * 0.38) * 0.45
      );
      sparkLightRef.current.intensity = (1.1 + (1 - pulse) * 0.7) * lightBoost;
    }
  });

  return (
    <>
      {/* Lumières locales de la réaction : éclairent les bulles en vol et la canopée supérieure */}
      <pointLight ref={crownLightRef} position={[0, 0.95, 0.15]} intensity={2.0} distance={3.2} decay={2} />
      <pointLight ref={sparkLightRef} position={[0.3, 1.15, 0]} intensity={1.3} distance={2.4} decay={2} />

      <instancedMesh ref={meshRef} args={[undefined, undefined, BUBBLE_COUNT]} frustumCulled={false}>
        <sphereGeometry args={[1, 18, 14]} />
        <meshPhysicalMaterial
          ref={materialRef}
          color={DEFAULT_BOIL_COLOR}
          emissive={DEFAULT_BOIL_COLOR}
          emissiveIntensity={0.28}
          roughness={0.06}
          metalness={0.08}
          clearcoat={1}
          clearcoatRoughness={0.04}
          iridescence={0.85}
          iridescenceIOR={1.32}
          transparent
          opacity={0.82}
        />
      </instancedMesh>
    </>
  );
};

// 1. Modèle central chargé depuis le GLB et normalisé pour rester cadré dans le hero
const OrganicCore: React.FC<{ url: string; onReady?: () => void }> = ({ url, onReady }) => {
  const { gl } = useThree();
  // Accessibilité : pas d'animation automatique ni d'ébullition si l'utilisateur a demandé moins d'animations
  const allowMotion = useMemo(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);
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
      uTime: { value: 0 },
      uBoilIntensity: { value: allowMotion ? 1 : 0 },
      uCanopyY: { value: new THREE.Vector2(-0.05, 0.35) },
      uRestColor: { value: DEFAULT_BOIL_COLOR.clone() },
    }),
    [allowMotion]
  );
  const previousPointerRef = useRef(new THREE.Vector2());
  const boilTimeRef = useRef(0);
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
    const bounds = new THREE.Box3().setFromObject(clone);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());

    // Zone d'ébullition limitée à la partie haute du bonsaï (au-dessus des branches du tronc)
    const canopyStartY = THREE.MathUtils.lerp(bounds.min.y, bounds.max.y, 0.46);
    const canopyFullY = THREE.MathUtils.lerp(bounds.min.y, bounds.max.y, 0.72);
    bubbleUniforms.uCanopyY.value.set(canopyStartY, canopyFullY);

    // Matériau cloné pour ne pas modifier celui mis en cache par useGLTF
    clone.traverse((child) => {
      if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
        child.material = child.material.clone();
        applyBubbleTintShader(child.material, bubbleUniforms);
      }
    });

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
    const safeDelta = Math.min(delta, 0.05);
    hoverRef.current = THREE.MathUtils.damp(
      hoverRef.current,
      pointerOverRef.current ? 1 : 0,
      pointerOverRef.current ? 7 : 4,
      safeDelta
    );
    // Transition douce vers la couleur cible (lerp amorti, indépendant du framerate)
    const colorBlend = 1 - Math.exp(-6 * safeDelta);
    bubbleUniforms.uBubbleColors.value.forEach((color, i) => color.lerp(targetColorsRef.current[i], colorBlend));
    bubbleUniforms.uBubbleMix.value = THREE.MathUtils.damp(bubbleUniforms.uBubbleMix.value, targetMixRef.current, 6, safeDelta);

    if (allowMotion) {
      boilTimeRef.current += safeDelta * (1 + hoverRef.current * 0.9);
      bubbleUniforms.uTime.value = boilTimeRef.current;
      bubbleUniforms.uBoilIntensity.value = THREE.MathUtils.damp(
        bubbleUniforms.uBoilIntensity.value,
        1 + hoverRef.current * 0.75,
        6,
        safeDelta
      );
    }

    if (rotationRef.current) {
      if (!draggingRef.current && allowMotion) {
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
      {allowMotion && <ChemicalBoilBubbles uniforms={bubbleUniforms} hoverRef={hoverRef} />}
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
        {/* Contre-jour haut pour souligner le contour brillant des bulles en vol */}
        <directionalLight position={[-3, 5, -4]} intensity={0.95} color="#e0f2fe" />

        <Suspense fallback={null}>
          <OrganicCore url={url} onReady={onReady} />
        </Suspense>
      </Canvas>
    </div>
  );
};

export default PortfolioHero3D;
