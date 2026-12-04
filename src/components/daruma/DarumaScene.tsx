import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, useGLTF, useTexture } from '@react-three/drei';
import * as THREE from 'three';

// Modèle « Daruma » de patrakeevasveta (Sketchfab, CC BY 4.0), allégé : une seule poupée,
// textures 1024 px. Chaque daruma a sa propre texture, avec son kanji peint au pinceau sur le dos.
const MODEL_URL = '/models/daruma/daruma.glb';
export const DARUMA_TEXTURES = [
  '/models/daruma/daruma-projets.webp', // 作 sur daruma rouge
  '/models/daruma/daruma-labo.webp', // 研 sur daruma blanc
  '/models/daruma/daruma-contact.webp', // 話 sur daruma or
];

/**
 * Reflets : un petit studio photo virtuel. Les Lightformers sont des panneaux lumineux invisibles
 * à l'écran, mais qui se reflètent dans le vernis des poupées (comme les softbox d'un photographe).
 * Le studio est « photographié » une seule fois (frames=1) puis sert de carte de reflets.
 */
const StudioEnvironment: React.FC = () => (
  <Environment resolution={256} frames={1} environmentIntensity={0.8}>
    {/* Grande softbox au-dessus : le reflet blanc arrondi sur le haut de la tête */}
    <Lightformer form="rect" intensity={3} position={[0, 5, 3]} scale={[8, 3, 1]} />
    {/* Deux bandes verticales sur les côtés : les reflets allongés sur les flancs */}
    <Lightformer form="rect" intensity={2.2} position={[-5, 1, 3]} scale={[1.2, 6, 1]} />
    <Lightformer form="rect" intensity={1.4} position={[5, 1, 2]} scale={[1.2, 6, 1]} />
    {/* Bande chaude derrière : liseré lumineux sur le contour */}
    <Lightformer form="rect" intensity={1.5} color="#ffd9b0" position={[0, 2, -6]} scale={[10, 1.5, 1]} />
  </Environment>
);

/** Mise en page commune : trois colonnes égales, poupées posées sur une même ligne de sol. */
const useLayout = () => {
  const { viewport } = useThree();
  const column = viewport.width / 3;
  const height = Math.min(column * 0.7, viewport.height * 0.78); // hauteur d'une poupée
  return { column, height, scale: height / 0.58, groundY: -viewport.height * 0.4, width: viewport.width };
};

/**
 * Un daruma. Au repos, il montre son visage et se balance doucement.
 * Survolé, il fait un petit saut et oscille comme une vraie poupée okiagari
 * (un ressort amorti : il penche, revient, dépasse un peu, puis se stabilise).
 */
const Daruma: React.FC<{ index: number; active: boolean; pulse: number }> = ({ index, active, pulse }) => {
  const { scene } = useGLTF(MODEL_URL);
  const texture = useTexture(DARUMA_TEXTURES[index]);
  const { column, scale, groundY } = useLayout();
  const group = useRef<THREE.Group>(null);
  const tilt = useRef({ angle: 0, velocity: 0 });

  // Chaque daruma clone le modèle et reçoit sa texture (le glTF attend des textures non retournées)
  const model = useMemo(() => {
    texture.flipY = false;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const clone = scene.clone(true);
    clone.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      // Matériau « physique » : la peinture d'origine + un vernis transparent (clearcoat) par-dessus,
      // comme la laque brillante des vrais darumas en papier mâché
      const source = object.material as THREE.MeshStandardMaterial;
      object.material = new THREE.MeshPhysicalMaterial({
        map: texture,
        normalMap: source.normalMap,
        roughnessMap: source.roughnessMap,
        metalnessMap: source.metalnessMap,
        roughness: 0.85,
        metalness: source.metalness,
        clearcoat: 1,
        clearcoatRoughness: 0.12,
      });
      object.castShadow = true;
    });
    return clone;
  }, [scene, texture]);

  // Pichenette quand on survole ou clique : on donne de la vitesse au balancier
  useEffect(() => {
    if (pulse > 0) tilt.current.velocity += index % 2 === 0 ? 3.2 : -3.2;
  }, [pulse, index]);

  useFrame((state, delta) => {
    const g = group.current;
    if (!g) return;
    const dt = Math.min(delta, 1 / 30);
    // Ressort amorti (raideur 60, frottement 4) + léger balancement permanent, décalé pour chaque poupée
    const t = tilt.current;
    const idle = Math.sin(state.clock.elapsedTime * 1.3 + index * 1.7) * 0.035;
    t.velocity += (-60 * (t.angle - idle) - 4 * t.velocity) * dt;
    t.angle += t.velocity * dt;
    g.rotation.z = t.angle;
    // Survol : la poupée se soulève un peu (l'ombre au sol s'élargit et pâlit d'elle-même)
    g.position.y = THREE.MathUtils.damp(g.position.y, active ? 0.05 : 0, 7, dt);
  });

  // Chaque poupée est centrée sur sa colonne HTML
  const x = (index - 1) * column;
  return (
    // Légère rotation vers la caméra : les poupées des côtés ne sont pas vues de biais (caméra à z = 6)
    <group position={[x, groundY, 0]} rotation={[0, -Math.atan2(x, 6), 0]} scale={scale}>
      {/* Le balancier pivote autour de la base arrondie, comme une vraie poupée lestée */}
      <group ref={group}>
        <primitive object={model} />
      </group>
    </group>
  );
};

/**
 * Ombres de contact : une caméra regarde la scène par en dessous, et la silhouette obtenue est floutée
 * puis posée au sol. Ombre nette et foncée au point de contact, plus diffuse quand la poupée saute.
 */
const GroundShadow: React.FC = () => {
  const { height, groundY, width } = useLayout();
  return (
    <ContactShadows
      position={[0, groundY + 0.001, 0]}
      scale={[width, height * 1.2]}
      resolution={512}
      far={height * 0.8}
      blur={2.2}
      opacity={0.55}
      color="#1a0e08"
    />
  );
};

export const DarumaScene: React.FC<{ active: number | null; pulses: number[]; visible: boolean }> = ({ active, pulses, visible }) => {
  const [dpr] = useState(() => Math.min(window.devicePixelRatio || 1, 2));
  return (
    <Canvas
      frameloop={visible ? 'always' : 'never'}
      dpr={dpr}
      camera={{ position: [0, 0.7, 6], fov: 26 }} /* légèrement en surplomb : on voit l’ombre au sol */
      gl={{ antialias: dpr < 2, alpha: true, powerPreference: 'high-performance' }}
      style={{ pointerEvents: 'none' }}
      aria-hidden="true"
    >
      <StudioEnvironment />
      {/* Éclairage trois points : principale chaude, contre-jour derrière, remplissage doux */}
      <directionalLight position={[3, 5, 4]} intensity={2.4} color="#fff3e2" />
      <directionalLight position={[-2, 3, -4]} intensity={2.6} color="#e4ecff" />
      <ambientLight intensity={0.2} />
      <React.Suspense fallback={null}>
        {[0, 1, 2].map((i) => (
          <Daruma key={i} index={i} active={active === i} pulse={pulses[i]} />
        ))}
        <GroundShadow />
      </React.Suspense>
    </Canvas>
  );
};

useGLTF.preload(MODEL_URL);

export default DarumaScene;
