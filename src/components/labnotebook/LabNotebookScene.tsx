import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import type { MotionValue } from 'framer-motion';
import * as THREE from 'three';
import { Language } from '../../types';
import { BOOK, PHOTO, PW, PH, drawPages, type BookPages } from './pages';

/**
 * Scène du « carnet de labo » : la transition racontée entre les Projets et le Labo de l'accueil.
 * Tout est piloté par le défilement (progress 0 → 1, voir LabNotebook.tsx) :
 *   0    → 0,12  le carnet fermé, vu de loin, de trois quarts ;
 *   0,12 → 0,38  la caméra s'approche, la couverture s'ouvre (page de garde « Carnet d'expériences ») ;
 *   0,42 → 0,66  on feuillette : N°03 Karma, puis N°02 Aquarium — un compte à rebours ;
 *   0,66 → 0,93  N°01 Whispers : la caméra plonge dans la photo (une vraie vidéo) jusqu'à ce qu'elle remplisse
 *                l'écran, au cadrage exact de la première scène du Labo qui prend le relais.
 *
 * Repère : le dos (spirale) du carnet est en x = 0, la page de droite s'étend vers +x ; haut de page vers −z.
 */
const { W, D } = BOOK;
const T = 0.008; // épaisseur du bloc de pages
const COVER_T = 0.0012;
const PAPER_MAT = { metalness: 0, roughness: 0.88 } as const;

// verso d'une feuille : une fois tournée de π autour de z, elle doit se lire à l'endroit (même base que le carnet de l'intro)
const BACK_FACE_Q = new THREE.Quaternion().setFromRotationMatrix(
  new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, -1, 0))
);

/** Centre et taille de la photo de Whispers sur la page du dessous, en coordonnées du monde. */
const PHOTO_W = (PHOTO.w / PW) * W;
const PHOTO_H = (PHOTO.h / PH) * D;
const PHOTO_C = new THREE.Vector3(((PHOTO.x + PHOTO.w / 2) / PW) * W, T + 0.0004, -D / 2 + ((PHOTO.y + PHOTO.h / 2) / PH) * D);

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const range = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const smooth = (x: number) => x * x * (3 - 2 * x);

/** Progression lissée partagée par la scène (inertie : la caméra glisse au lieu de suivre la molette au cran près). */
function useSmoothed(progress: MotionValue<number>) {
  const s = useRef({ p: progress.get() });
  useFrame((_, dt) => {
    s.current.p += (progress.get() - s.current.p) * (1 - Math.exp(-Math.min(dt, 0.05) * 6));
  });
  return s;
}

/** Une feuille qui tourne autour de la spirale : recto à droite, verso lisible une fois rabattue à gauche. */
function Leaf({
  front,
  back,
  amount,
  yRight,
  yLeft,
  cover = false,
}: {
  front: THREE.Texture;
  back: THREE.Texture;
  amount: () => number;
  yRight: number;
  yLeft: number;
  cover?: boolean;
}) {
  const pivot = useRef<THREE.Group>(null);
  useFrame(() => {
    const g = pivot.current;
    if (!g) return;
    const f = amount();
    g.rotation.z = f * Math.PI;
    // la feuille se soulève en tournant, puis se pose sur la pile de gauche (au-dessus des précédentes)
    g.position.y = THREE.MathUtils.lerp(yRight, yLeft, smooth(range(f, 0.4, 0.6))) + Math.sin(f * Math.PI) * 0.01;
  });
  return (
    <group ref={pivot} position={[0, yRight, 0]}>
      <group position={[W / 2, 0, 0]}>
        {cover && (
          <mesh castShadow>
            <boxGeometry args={[W, COVER_T, D]} />
            <meshStandardMaterial color="#e9e3d4" {...PAPER_MAT} />
          </mesh>
        )}
        <mesh position={[0, (cover ? COVER_T / 2 : 0) + 0.0001, 0]} rotation={[-Math.PI / 2, 0, 0]} castShadow={!cover}>
          <planeGeometry args={[W, D]} />
          <meshStandardMaterial map={front} {...PAPER_MAT} />
        </mesh>
        <mesh position={[0, -(cover ? COVER_T / 2 : 0) - 0.0001, 0]} quaternion={BACK_FACE_Q}>
          <planeGeometry args={[W, D]} />
          <meshStandardMaterial map={back} {...PAPER_MAT} />
        </mesh>
      </group>
    </group>
  );
}

function Spiral() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const COUNT = 24;
  useEffect(() => {
    const m = new THREE.Matrix4();
    for (let i = 0; i < COUNT; i++) {
      m.makeTranslation(0, T + 0.002, -D / 2 + 0.012 + (i * (D - 0.024)) / (COUNT - 1));
      ref.current?.setMatrixAt(i, m);
    }
    if (ref.current) ref.current.instanceMatrix.needsUpdate = true;
  }, []);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, COUNT]}>
      <torusGeometry args={[0.0065, 0.0008, 6, 20]} />
      <meshStandardMaterial color="#1b1c1f" metalness={0.8} roughness={0.35} />
    </instancedMesh>
  );
}

/**
 * Vidéo de Whispers collée sur la page N°01 (l'image fixe en attendant qu'elle tourne).
 * Source : la vidéo même de la première scène du Labo (HomeExperiments, repérée par data-lab-first) — une seule
 * vidéo pour les deux, donc exactement la même image au moment du relais. À défaut (mouvement réduit : image fixe
 * à la place de la vidéo), le carnet lit sa propre copie.
 */
function WhispersPhoto({ playing }: { playing: boolean }) {
  const poster = useTexture('/video/lab/whispers-poster.jpg');
  const [videoTex, setVideoTex] = useState<THREE.VideoTexture | null>(null);
  const video = useMemo(() => {
    const shared = document.querySelector<HTMLVideoElement>('[data-lab-first] video');
    if (shared) return shared;
    const v = document.createElement('video');
    v.src = '/video/lab/whispers.mp4';
    v.muted = true;
    v.loop = true;
    v.playsInline = true;
    return v;
  }, []);
  useEffect(() => {
    poster.colorSpace = THREE.SRGBColorSpace;
    const t = new THREE.VideoTexture(video);
    t.colorSpace = THREE.SRGBColorSpace;
    const ready = () => setVideoTex(t);
    if (video.readyState >= 2 && !video.paused) ready();
    else video.addEventListener('playing', ready, { once: true });
    return () => {
      video.removeEventListener('playing', ready);
      t.dispose();
    };
  }, [video, poster]);
  // tant que le carnet est à l'écran, la vidéo tourne (la scène du Labo la met en pause quand elle la croit
  // hors de l'écran : on la relance)
  useFrame(() => {
    if (playing && video.paused) {
      video.preload = 'auto';
      video.play().catch(() => {});
    }
  });
  return (
    <mesh position={PHOTO_C} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[PHOTO_W, PHOTO_H]} />
      {/* key : matériau recréé au passage image fixe → vidéo (le shader doit être recompilé pour décoder les couleurs
          de la vidéo, sinon elle sort délavée par rapport à la même vidéo dans la page) */}
      <meshBasicMaterial key={videoTex ? 'video' : 'poster'} map={videoTex ?? poster} toneMapped={false} />
    </mesh>
  );
}

/** Ombre douce dessinée (dégradé flou), posée sous le carnet : plus stable et moins chère qu'une ombre calculée. */
function softShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const g = c.getContext('2d')!;
  g.filter = 'blur(18px)';
  g.fillStyle = 'rgba(42,36,28,1)';
  g.fillRect(40, 40, 176, 240);
  const t = new THREE.CanvasTexture(c);
  return t;
}

function Shadow({ x, opacity }: { x: number; opacity: () => number }) {
  const tex = useMemo(softShadowTexture, []);
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(() => {
    if (mat.current) mat.current.opacity = opacity();
  });
  return (
    <mesh position={[x, 0.0004, 0.004]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[W * 1.45, D * 1.33]} />
      <meshBasicMaterial ref={mat} map={tex} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

function Book({ pages, p, playing }: { pages: BookPages; p: React.MutableRefObject<{ p: number }>; playing: boolean }) {
  const [cover] = useTexture(['/diorama/textures/notebook_cover.jpg']);
  useMemo(() => {
    cover.colorSpace = THREE.SRGBColorSpace;
    cover.anisotropy = 8;
  }, [cover]);
  // hauteurs des feuilles : à droite (pile du dessus = couverture), puis à gauche (ordre inversé une fois tournées)
  const coverOpen = () => easeInOut(range(p.current.p, 0.12, 0.38));
  return (
    <group>
      {/* ombres : sous le bloc, et à gauche sous la couverture une fois ouverte */}
      <Shadow x={W / 2 + 0.004} opacity={() => 0.42} />
      <Shadow x={-W / 2 + 0.004} opacity={() => 0.36 * smooth(range(coverOpen(), 0.75, 1))} />
      {/* bloc de pages */}
      <mesh position={[W / 2, T / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[W, T, D]} />
        <meshStandardMaterial color="#ece8de" {...PAPER_MAT} />
      </mesh>
      {/* page du dessous : N°01 Whispers + la vidéo */}
      <mesh position={[W / 2, T + 0.0002, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[W, D]} />
        <meshStandardMaterial map={pages.base} {...PAPER_MAT} />
      </mesh>
      <WhispersPhoto playing={playing} />
      <Leaf front={pages.leaf2Front} back={pages.leaf2Back} amount={() => easeInOut(range(p.current.p, 0.54, 0.66))} yRight={T + 0.0007} yLeft={T + 0.0024} />
      <Leaf front={pages.leaf1Front} back={pages.leaf1Back} amount={() => easeInOut(range(p.current.p, 0.42, 0.54))} yRight={T + 0.0012} yLeft={T + 0.0019} />
      <Leaf
        cover
        front={cover}
        back={pages.coverBack}
        amount={coverOpen}
        yRight={T + COVER_T / 2 + 0.0016}
        yLeft={T + COVER_T / 2 + 0.0002}
      />
      <Spiral />
    </group>
  );
}

/*
 * Caméra : des plans clés (cible + direction de vue + cadre à faire tenir à l'écran), reliés par une courbe douce.
 * La distance est calculée pour chaque format d'écran : le même cadrage tient sur un écran large comme sur un téléphone.
 * `cover` : le cadre remplit tout l'écran (on déborde du cadre plutôt que de laisser des bords) — le plan final.
 */
type Key = { t: number; target: [number, number, number]; dir: [number, number, number]; w: number; h: number; cover?: boolean };
const PHOTO_T: [number, number, number] = [PHOTO_C.x, PHOTO_C.y, PHOTO_C.z];
const KEYS: Key[] = [
  { t: 0, target: [W / 2, 0, 0], dir: [0.45, 1, 1.15], w: 0.6, h: 0.46 },
  { t: 0.3, target: [W * 0.25, 0, 0], dir: [0.2, 1, 0.55], w: 0.47, h: 0.34 },
  { t: 0.46, target: [0, 0, 0.005], dir: [0, 1, 0.22], w: 0.42, h: 0.3 },
  { t: 0.66, target: [0.01, 0, 0.005], dir: [0.02, 1, 0.16], w: 0.41, h: 0.29 },
  { t: 0.8, target: PHOTO_T, dir: [-0.04, 1, 0.1], w: PHOTO_W * 1.7, h: PHOTO_H * 1.7 },
  { t: 0.93, target: PHOTO_T, dir: [0, 1, 0], w: PHOTO_W, h: PHOTO_H, cover: true },
  { t: 1, target: PHOTO_T, dir: [0, 1, 0], w: PHOTO_W, h: PHOTO_H, cover: true },
];
const FOV = 32;

function CameraRig({ p }: { p: React.MutableRefObject<{ p: number }> }) {
  const { camera, size } = useThree();
  const aspect = size.width / Math.max(1, size.height);
  const { pos, tgt } = useMemo(() => {
    const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const positions: THREE.Vector3[] = [];
    const targets: THREE.Vector3[] = [];
    for (const k of KEYS) {
      const byH = k.h / (2 * tan);
      const byW = k.w / (2 * tan * aspect);
      const dist = k.cover ? Math.min(byH, byW) : Math.max(byH, byW);
      const target = new THREE.Vector3(...k.target);
      targets.push(target);
      positions.push(target.clone().addScaledVector(new THREE.Vector3(...k.dir).normalize(), dist));
    }
    return {
      pos: new THREE.CatmullRomCurve3(positions, false, 'centripetal'),
      tgt: new THREE.CatmullRomCurve3(targets, false, 'centripetal'),
    };
  }, [aspect]);
  const look = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    camera.up.set(0, 0, -1); // vue plongeante : le haut de l'écran = le haut des pages (pas de bascule à la verticale)
  }, [camera]);

  useFrame(() => {
    const v = p.current.p;
    // plan clé courant → paramètre de la courbe (les plans clés y sont régulièrement espacés)
    let i = 0;
    while (i < KEYS.length - 2 && v > KEYS[i + 1].t) i++;
    const local = range(v, KEYS[i].t, KEYS[i + 1].t);
    const u = (i + local) / (KEYS.length - 1);
    pos.getPoint(u, camera.position);
    tgt.getPoint(u, look);
    camera.lookAt(look);
  });
  return null;
}

function Scene({ progress, lang, playing }: { progress: MotionValue<number>; lang: Language; playing: boolean }) {
  const p = useSmoothed(progress);
  const [pages, setPages] = useState<BookPages | null>(null);
  useEffect(() => {
    let alive = true;
    let made: BookPages | null = null;
    drawPages(lang).then((pg) => {
      made = pg;
      if (alive) setPages(pg);
      else Object.values(pg).forEach((t) => t.dispose());
    });
    return () => {
      alive = false;
      if (made) Object.values(made).forEach((t) => t.dispose());
    };
  }, [lang]);

  return (
    <>
      <CameraRig p={p} />
      <ambientLight intensity={1.15} />
      <directionalLight position={[-0.6, 1.4, 0.7]} intensity={1.5} />
      <directionalLight position={[0.8, 0.6, -0.4]} intensity={0.35} color="#ffeedd" />
      {pages && <Book pages={pages} p={p} playing={playing} />}
    </>
  );
}

export default function LabNotebookScene({
  progress,
  lang,
  playing,
}: {
  progress: MotionValue<number>;
  lang: Language;
  playing: boolean;
}) {
  const coarse = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
  return (
    <Canvas
      flat // pas de « tone mapping » : les pages gardent leurs vraies couleurs (papier, encre, vert)
      dpr={coarse ? [1, 1.6] : [1, 2]}
      gl={{ antialias: !coarse, alpha: true, powerPreference: 'high-performance' }}
      camera={{ fov: FOV, near: 0.005, far: 5, position: [0.4, 0.6, 0.7] }}
      frameloop={playing ? 'always' : 'never'}
      style={{ position: 'absolute', inset: 0 }}
    >
      <Scene progress={progress} lang={lang} playing={playing} />
    </Canvas>
  );
}
