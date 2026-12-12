import React, { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * Sablier 3D de l'écran de chargement, dans le style de l'arbre du hero :
 * - le « sable » : les bulles de l'arbre (turquoise brillant, vernis, reflets irisés) ;
 * - la structure : des montants dorés légèrement ondulés, comme le tronc, et deux socles en pierre sombre ;
 * - le verre : fin et translucide.
 *
 * Les bulles passent du bulbe du haut au bulbe du bas AU RYTHME DU CHARGEMENT : le sablier est la barre de progression.
 * La progression (0 → 1) est lue dans une ref à chaque image : aucun rendu React pendant l'animation.
 *
 * Comment c'est construit :
 * - le verre est une « LatheGeometry » : un profil 2D (rayon selon la hauteur) qu'on fait tourner autour de l'axe,
 *   comme une pièce tournée sur un tour de potier ;
 * - les bulles sont un « InstancedMesh » : une seule géométrie dessinée N fois en un seul appel à la carte graphique ;
 * - chaque bulle a une place fixe en haut et une place fixe en bas. Quand la progression la « libère », elle tombe
 *   par le goulot jusqu'à sa place en bas. Les places du haut se vident par le centre (petit cratère),
 *   celles du bas se remplissent par le centre (petit monticule), comme du vrai sable.
 */

const N = 64; // nombre de bulles
const BR = 0.058; // rayon moyen d'une bulle
const FALL = 0.6; // durée d'une chute (s)
const NECK_Y = 0.02;

// Profil du verre : [rayon, hauteur], du bas vers le haut
const PROFILE: [number, number][] = [
  [0.4, -0.92], [0.48, -0.8], [0.52, -0.6], [0.48, -0.38], [0.32, -0.18], [0.12, -0.06], [0.055, 0],
  [0.12, 0.06], [0.32, 0.18], [0.48, 0.38], [0.52, 0.6], [0.48, 0.8], [0.4, 0.92],
];

/** Rayon intérieur du verre à une hauteur donnée (interpolation du profil). */
const radiusAt = (y: number) => {
  for (let i = 0; i < PROFILE.length - 1; i++) {
    const [r0, y0] = PROFILE[i];
    const [r1, y1] = PROFILE[i + 1];
    if (y >= y0 && y <= y1) return r0 + ((y - y0) / (y1 - y0)) * (r1 - r0);
  }
  return 0;
};

// Pseudo-hasard déterministe (même dessin à chaque visite)
const seeded = (i: number, o: number) => {
  const x = Math.sin(i * 12.9898 + o * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

type Slot = { x: number; y: number; z: number; rr: number };

/** Places possibles dans un bulbe : couches empilées, anneaux concentriques dans chaque couche. */
const slotsIn = (yFrom: number, yTo: number) => {
  const out: Slot[] = [];
  const step = BR * 1.75;
  for (let y = yFrom, layer = 0; y <= yTo; y += step, layer++) {
    const R = radiusAt(y) - BR - 0.02;
    if (R < 0) continue;
    for (let rr = 0; rr <= R + 1e-6; rr += step) {
      const count = rr === 0 ? 1 : Math.floor((2 * Math.PI * rr) / step);
      for (let k = 0; k < count; k++) {
        const a = (k / count) * Math.PI * 2 + layer * 0.5;
        out.push({ x: Math.cos(a) * rr, y, z: Math.sin(a) * rr, rr });
      }
    }
  }
  return out;
};

const easeIn = (t: number) => t * t;
const easeOut = (t: number) => 1 - (1 - t) * (1 - t);

const Bubbles: React.FC<{ progressRef: React.MutableRefObject<number>; still: boolean }> = ({ progressRef, still }) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const { top, bottom, sizes } = useMemo(() => {
    // En bas : on remplit d'abord le centre (monticule) ; en haut : le tas repose au fond, et se vide par le centre
    const bottomSlots = slotsIn(-0.86, -0.1).sort((a, b) => a.y + 0.5 * a.rr - (b.y + 0.5 * b.rr)).slice(0, N);
    const topPile = slotsIn(0.12, 0.86).sort((a, b) => a.y + 0.5 * a.rr - (b.y + 0.5 * b.rr)).slice(0, N);
    const topOrder = [...topPile].sort((a, b) => b.y - 0.5 * b.rr - (a.y - 0.5 * a.rr)); // 1re libérée = la plus haute au centre
    return {
      top: topOrder,
      bottom: bottomSlots,
      sizes: Array.from({ length: N }, (_, i) => BR * (0.78 + seeded(i, 3) * 0.36)),
    };
  }, []);

  const released = useRef<number[]>(Array(N).fill(-1)); // instant où chaque bulle a été libérée (s), -1 = encore en haut

  useFrame((state) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const now = state.clock.elapsedTime;
    const k = Math.min(N, Math.floor(progressRef.current * N + 1e-6)); // nombre de bulles déjà passées
    for (let j = 0; j < N; j++) {
      if (j < k && released.current[j] < 0) released.current[j] = still ? now - FALL : now;
      if (j >= k) released.current[j] = -1;
      const t0 = released.current[j];
      const a = top[j];
      const b = bottom[j];
      let x = a.x, y = a.y, z = a.z;
      if (t0 >= 0) {
        const t = Math.min(1, (now - t0) / FALL);
        if (t < 0.35) {
          // glisse vers le goulot
          const u = easeIn(t / 0.35);
          x = a.x * (1 - u); y = a.y + (NECK_Y - a.y) * u; z = a.z * (1 - u);
        } else {
          // tombe du goulot jusqu'à sa place en bas
          const u = easeOut((t - 0.35) / 0.65);
          x = b.x * u; y = NECK_Y + (b.y - NECK_Y) * u; z = b.z * u;
        }
      }
      // Légère respiration, comme les bulles de l'arbre
      const breathe = still ? 1 : 1 + Math.sin(now * 2 + j) * 0.04;
      dummy.position.set(x, y, z);
      dummy.scale.setScalar(sizes[j] * breathe);
      dummy.updateMatrix();
      mesh.setMatrixAt(j, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, N]} frustumCulled={false}>
      <sphereGeometry args={[1, 18, 14]} />
      {/* Même matière que les bulles de l'arbre (PortfolioHero3D) */}
      <meshPhysicalMaterial
        color="#2dd4bf"
        emissive="#2dd4bf"
        emissiveIntensity={0.28}
        roughness={0.06}
        metalness={0.08}
        clearcoat={1}
        clearcoatRoughness={0.04}
        iridescence={0.85}
        iridescenceIOR={1.32}
      />
    </instancedMesh>
  );
};

/** Filet de bulles minuscules qui coule en continu par le goulot pendant le chargement. */
const Stream: React.FC<{ progressRef: React.MutableRefObject<number> }> = ({ progressRef }) => {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const flowing = progressRef.current < 0.999;
    refs.current.forEach((m, i) => {
      if (!m) return;
      const u = (t * 1.6 + i / 3) % 1;
      m.visible = flowing;
      m.position.set(0, NECK_Y - u * 0.55, 0);
      m.scale.setScalar(BR * 0.38 * (1 - u * 0.4));
    });
  });
  return (
    <>
      {[0, 1, 2].map((i) => (
        <mesh key={i} ref={(m) => (refs.current[i] = m)}>
          <sphereGeometry args={[1, 10, 8]} />
          <meshPhysicalMaterial color="#2dd4bf" emissive="#2dd4bf" emissiveIntensity={0.4} roughness={0.1} clearcoat={1} />
        </mesh>
      ))}
    </>
  );
};

// Or chaud comme le tronc. Sans carte d'environnement, un métal pur ne reflète que du noir :
// on garde donc un métal partiel, avec une légère lueur dorée propre.
const GOLD = {
  color: '#d9ad4f',
  metalness: 0.55,
  roughness: 0.26,
  clearcoat: 0.8,
  clearcoatRoughness: 0.08,
  emissive: '#5c3d08',
  emissiveIntensity: 0.35,
} as const;

/** Structure : deux socles en pierre cerclés d'or, trois montants dorés qui ondulent comme le tronc. */
const Frame: React.FC = () => {
  const posts = useMemo(
    () =>
      [0, 1, 2].map((i) => {
        const a0 = (i / 3) * Math.PI * 2 + 0.3;
        const pts = Array.from({ length: 9 }, (_, k) => {
          const y = -0.96 + (k / 8) * 1.92;
          const a = a0 + Math.sin(y * Math.PI) * 0.22; // léger vrillage
          const r = 0.62 + Math.cos(y * Math.PI * 1.5) * 0.025;
          return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
        });
        return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.034, 10, false);
      }),
    []
  );
  return (
    <>
      {[-1, 1].map((s) => (
        <group key={s} position={[0, s * 1.0, 0]}>
          <mesh>
            <cylinderGeometry args={[0.74, 0.74, 0.12, 48]} />
            {/* Pierre grise comme le socle de l'arbre */}
            <meshStandardMaterial color="#8a8a90" roughness={0.7} metalness={0.08} />
          </mesh>
          <mesh position={[0, -s * 0.06, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.7, 0.022, 10, 64]} />
            <meshPhysicalMaterial {...GOLD} />
          </mesh>
        </group>
      ))}
      {posts.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshPhysicalMaterial {...GOLD} />
        </mesh>
      ))}
    </>
  );
};

/** Verre : deux couches (intérieur un peu plus soutenu) pour qu'il se lise sur le fond blanc. */
const Glass: React.FC = () => {
  const geometry = useMemo(() => {
    const curve = new THREE.SplineCurve(PROFILE.map(([r, y]) => new THREE.Vector2(r + 0.012, y)));
    return new THREE.LatheGeometry(curve.getPoints(80), 64);
  }, []);
  return (
    <>
      <mesh geometry={geometry}>
        <meshPhysicalMaterial color="#cbd5e1" transparent opacity={0.22} roughness={0.08} side={THREE.BackSide} depthWrite={false} />
      </mesh>
      <mesh geometry={geometry}>
        <meshPhysicalMaterial
          color="#f1f5f9"
          transparent
          opacity={0.16}
          roughness={0.04}
          clearcoat={1}
          iridescence={0.5}
          side={THREE.FrontSide}
          depthWrite={false}
        />
      </mesh>
    </>
  );
};

const Hourglass: React.FC<{ progressRef: React.MutableRefObject<number>; still: boolean }> = ({ progressRef, still }) => {
  const group = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (group.current && !still) group.current.rotation.y += Math.min(delta, 0.05) * 0.45;
  });
  return (
    <group ref={group} rotation={[0.1, 0.4, 0]}>
      <Frame />
      <Bubbles progressRef={progressRef} still={still} />
      {!still && <Stream progressRef={progressRef} />}
      <Glass />
    </group>
  );
};

export const LoaderHourglass3D: React.FC<{ progressRef: React.MutableRefObject<number>; onReady?: () => void }> = ({
  progressRef,
  onReady,
}) => {
  const still = useMemo(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [0, 0.15, 4.6], fov: 36 }}
      gl={{ antialias: true, alpha: true }}
      onCreated={() => onReady?.()}
      aria-hidden="true"
    >
      {/* Mêmes lumières que l'arbre du hero */}
      <ambientLight intensity={0.85} />
      <directionalLight position={[4, 6, 5]} intensity={1.4} color="#ffffff" />
      <directionalLight position={[-4, -3, -2]} intensity={0.45} color="#cbd5e1" />
      <directionalLight position={[-3, 5, -4]} intensity={0.95} color="#e0f2fe" />
      <pointLight position={[0, 0, 0.6]} intensity={1.2} distance={2.2} decay={2} color="#2dd4bf" />
      <Hourglass progressRef={progressRef} still={still} />
    </Canvas>
  );
};

export default LoaderHourglass3D;
