import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import type { MotionValue } from 'framer-motion';
import * as THREE from 'three';
import { BOOK, disposePages, type BookPages } from './draw';
import { T, pageRectToWorld, type Key, type Story } from './book';
import { Language, Project } from '../../types';
import { labStory, projectsStory } from './stories';

/**
 * Scène d'un carnet de l'accueil, pilotée par le défilement (progress 0 → 1, voir NotebookStory.tsx).
 * Le carnet est générique : sa couverture, ses feuillets et la caméra viennent de la « story » (projets ou labo).
 *
 * Repère : le dos (spirale) du carnet est en x = 0, la page de droite s'étend vers +x ; haut de page vers −z.
 */
const { W, D } = BOOK;
const COVER_T = 0.0012;
const STEP = 0.0005; // écart vertical entre deux feuillets empilés
const PAPER_MAT = { metalness: 0, roughness: 0.88 } as const;

// verso d'une feuille : une fois tournée de π autour de z, elle doit se lire à l'endroit (même base que le carnet de l'intro)
const BACK_FACE_Q = new THREE.Quaternion().setFromRotationMatrix(
  new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, -1, 0))
);

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const range = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const smooth = (x: number) => x * x * (3 - 2 * x);

/** Progression lissée (inertie : la caméra glisse au lieu de suivre la molette au cran près). */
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
  coverColor,
}: {
  front: THREE.Texture;
  back: THREE.Texture;
  amount: () => number;
  yRight: number;
  yLeft: number;
  coverColor?: string;
}) {
  const pivot = useRef<THREE.Group>(null);
  const isCover = !!coverColor;
  useFrame(() => {
    const g = pivot.current;
    if (!g) return;
    const f = amount();
    g.rotation.z = f * Math.PI;
    // la feuille se soulève en tournant, puis se pose sur la pile de gauche (au-dessus des précédentes)
    g.position.y = THREE.MathUtils.lerp(yRight, yLeft, smooth(range(f, 0.4, 0.6))) + Math.sin(f * Math.PI) * 0.01;
  });
  const half = isCover ? COVER_T / 2 : 0;
  return (
    <group ref={pivot} position={[0, yRight, 0]}>
      <group position={[W / 2, 0, 0]}>
        {isCover && (
          <mesh castShadow>
            <boxGeometry args={[W, COVER_T, D]} />
            <meshStandardMaterial color={coverColor} {...PAPER_MAT} />
          </mesh>
        )}
        <mesh position={[0, half + 0.0001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[W, D]} />
          <meshStandardMaterial map={front} {...PAPER_MAT} />
        </mesh>
        <mesh position={[0, -half - 0.0001, 0]} quaternion={BACK_FACE_Q}>
          <planeGeometry args={[W, D]} />
          <meshStandardMaterial map={back} {...PAPER_MAT} />
        </mesh>
      </group>
    </group>
  );
}

function Spiral({ y }: { y: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const COUNT = 24;
  useEffect(() => {
    const m = new THREE.Matrix4();
    for (let i = 0; i < COUNT; i++) {
      m.makeTranslation(0, y, -D / 2 + 0.012 + (i * (D - 0.024)) / (COUNT - 1));
      ref.current?.setMatrixAt(i, m);
    }
    if (ref.current) ref.current.instanceMatrix.needsUpdate = true;
  }, [y]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, COUNT]}>
      <torusGeometry args={[0.0065, 0.0008, 6, 20]} />
      <meshStandardMaterial color="#1b1c1f" metalness={0.8} roughness={0.35} />
    </instancedMesh>
  );
}

/**
 * Vidéo collée sur la page du dessous (l'image fixe en attendant qu'elle tourne).
 * Source : la vidéo de la page elle-même si `selector` la trouve (carnet du labo : la vidéo de la première scène du
 * Labo — une seule vidéo pour les deux, donc exactement la même image au relais) ; sinon, une copie.
 */
function PagePhoto({ video: cfg, playing }: { video: NonNullable<Story['video']>; playing: boolean }) {
  const poster = useTexture(cfg.poster);
  const [videoTex, setVideoTex] = useState<THREE.VideoTexture | null>(null);
  const { center, w, h } = useMemo(() => pageRectToWorld(cfg.rect), [cfg.rect]);
  const video = useMemo(() => {
    const found = document.querySelector<HTMLVideoElement>(cfg.selector);
    if (found) return found;
    const v = document.createElement('video');
    v.src = cfg.src;
    v.muted = true;
    v.loop = true;
    v.playsInline = true;
    return v;
  }, [cfg.selector, cfg.src]);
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
  // tant que le carnet est à l'écran, la vidéo tourne (la scène du Labo la met en pause quand elle la croit hors
  // de l'écran : on la relance)
  useFrame(() => {
    if (playing && video.paused) {
      video.preload = 'auto';
      video.play().catch(() => {});
    }
  });
  return (
    <mesh position={center} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[w, h]} />
      {/* key : matériau recréé au passage image fixe → vidéo (le shader doit être recompilé pour décoder les couleurs
          de la vidéo, sinon elle sort délavée par rapport à la même vidéo dans la page) */}
      <meshBasicMaterial key={videoTex ? 'video' : 'poster'} map={videoTex ?? poster} toneMapped={false} />
    </mesh>
  );
}

/** Ombre douce dessinée (dégradé flou), posée sous le carnet : stable et peu coûteuse. */
function softShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const g = c.getContext('2d')!;
  g.filter = 'blur(18px)';
  g.fillStyle = 'rgba(42,36,28,1)';
  g.fillRect(40, 40, 176, 240);
  return new THREE.CanvasTexture(c);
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

function Book({ story, pages, p, playing }: { story: Story; pages: BookPages; p: React.MutableRefObject<{ p: number }>; playing: boolean }) {
  const n = pages.leaves.length;
  const [o0, o1] = story.open;
  const coverOpen = () => easeInOut(range(p.current.p, o0, o1));
  // feuillets : répartis sur la plage de feuilletage, chacun chevauchant un peu le suivant
  const flip = (i: number) => {
    const [a, b] = story.flips ?? [o1, o1];
    const span = (b - a) / Math.max(1, n);
    return () => easeInOut(range(p.current.p, a + i * span, a + (i + 1) * span + span * 0.25));
  };
  return (
    <group>
      {/* ombres : sous le bloc, et à gauche sous la couverture une fois ouverte */}
      <Shadow x={W / 2 + 0.004} opacity={() => 0.42} />
      <Shadow x={-W / 2 + 0.004} opacity={() => 0.36 * smooth(range(coverOpen(), 0.75, 1))} />
      {/* bloc de pages + page du dessous */}
      <mesh position={[W / 2, T / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[W, T, D]} />
        <meshStandardMaterial color="#ece8de" {...PAPER_MAT} />
      </mesh>
      <mesh position={[W / 2, T + 0.0002, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[W, D]} />
        <meshStandardMaterial map={pages.base} {...PAPER_MAT} />
      </mesh>
      {story.video && <PagePhoto video={story.video} playing={playing} />}
      {/* feuillets : le premier tourné est en haut de la pile de droite, et finit en bas de celle de gauche… */}
      {pages.leaves.map((leaf, i) => (
        <Leaf
          key={i}
          front={leaf.front}
          back={leaf.back}
          amount={flip(i)}
          yRight={T + 0.0007 + (n - 1 - i) * STEP}
          yLeft={T + COVER_T + 0.0006 + i * STEP}
        />
      ))}
      {/* …et la couverture, tout en haut à droite, finit tout en bas à gauche */}
      <Leaf
        coverColor={story.coverColor}
        front={pages.cover}
        back={pages.coverBack}
        amount={coverOpen}
        yRight={T + COVER_T / 2 + 0.0011 + n * STEP}
        yLeft={T + COVER_T / 2 + 0.0002}
      />
      <Spiral y={T + 0.002 + n * 0.0003} />
    </group>
  );
}

const FOV = 32;

function CameraRig({ keys, p }: { keys: Key[]; p: React.MutableRefObject<{ p: number }> }) {
  const { camera, size } = useThree();
  const aspect = size.width / Math.max(1, size.height);
  const { pos, tgt } = useMemo(() => {
    const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const positions: THREE.Vector3[] = [];
    const targets: THREE.Vector3[] = [];
    for (const key of keys) {
      const k = aspect < 0.8 && key.portrait ? { ...key, ...key.portrait } : key;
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
  }, [aspect, keys]);
  const look = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    camera.up.set(0, 0, -1); // vue plongeante : le haut de l'écran = le haut des pages (pas de bascule à la verticale)
  }, [camera]);

  useFrame(() => {
    const v = p.current.p;
    // plan clé courant → paramètre de la courbe (les plans clés y sont régulièrement espacés)
    let i = 0;
    while (i < keys.length - 2 && v > keys[i + 1].t) i++;
    const u = (i + range(v, keys[i].t, keys[i + 1].t)) / (keys.length - 1);
    pos.getPoint(u, camera.position);
    tgt.getPoint(u, look);
    camera.lookAt(look);
  });
  return null;
}

function Scene({ story, progress, playing }: { story: Story; progress: MotionValue<number>; playing: boolean }) {
  const p = useSmoothed(progress);
  const [pages, setPages] = useState<BookPages | null>(null);
  useEffect(() => {
    let alive = true;
    let made: BookPages | null = null;
    story.pages().then((pg) => {
      made = pg;
      if (alive) setPages(pg);
      else disposePages(pg);
    });
    return () => {
      alive = false;
      if (made) disposePages(made);
    };
  }, [story]);

  return (
    <>
      <CameraRig keys={story.keys} p={p} />
      <ambientLight intensity={1.15} />
      <directionalLight position={[-0.6, 1.4, 0.7]} intensity={1.5} />
      <directionalLight position={[0.8, 0.6, -0.4]} intensity={0.35} color="#ffeedd" />
      {pages && <Book story={story} pages={pages} p={p} playing={playing} />}
    </>
  );
}

export type NotebookKind = { kind: 'projects'; lang: Language; projects: Project[] } | { kind: 'lab'; lang: Language };

export default function NotebookScene({ book, progress, playing }: { book: NotebookKind; progress: MotionValue<number>; playing: boolean }) {
  // la configuration du carnet est construite ici, dans le chunk de la scène (Three.js reste hors du code de départ)
  const projects = book.kind === 'projects' ? book.projects : null;
  const story = useMemo(
    () => (projects ? projectsStory(book.lang, projects) : labStory(book.lang)),
    [book.lang, projects] // eslint-disable-line react-hooks/exhaustive-deps
  );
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
      <Scene story={story} progress={progress} playing={playing} />
    </Canvas>
  );
}
