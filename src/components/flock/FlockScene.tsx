import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { Link } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Language } from '../../types';
import { AudioBandTracker, AudioSample } from './audioBands';
import { BOIDS, FLOCK_COLORS, FLOCK_MODES, FlockMode, STATUE } from './flockConfig';
import { FlockStatue } from './FlockStatue';
import { OrigamiFlock } from './OrigamiFlock';

const LABELS = {
  fr: {
    back: 'Retour au Labo',
    modesLabel: 'Comportement de la nuée',
    modes: { orbit: 'Orbite', vortex: 'Vortex', scatter: 'Dispersion' },
    audioLive: 'Synchro audio active',
    audioIdle: 'Mode autonome · lancez le lecteur audio',
    canvas:
      'Expérimentation 3D interactive : une nuée d’oiseaux en origami vole autour d’une statue en marbre et réagit au son et au curseur.',
  },
  en: {
    back: 'Back to Lab',
    modesLabel: 'Flock behaviour',
    modes: { orbit: 'Orbit', vortex: 'Vortex', scatter: 'Scatter' },
    audioLive: 'Audio sync active',
    audioIdle: 'Ambient mode · start the audio player',
    canvas:
      'Interactive 3D experiment: a murmuration of origami birds flying around a marble statue, reacting to audio and cursor.',
  },
} as const;

const SceneEnvironment: React.FC = () => {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const target = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = target.texture;
    scene.environmentIntensity = 0.55;
    return () => {
      scene.environment = null;
      target.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
};

const CameraRig: React.FC<{
  reducedMotion: boolean;
  audioSampleRef: React.MutableRefObject<AudioSample>;
}> = ({ reducedMotion, audioSampleRef }) => {
  const { camera, size } = useThree();
  const baseZ = size.width / Math.max(1, size.height) < 0.9 ? 11.4 : 8.6;

  useFrame(({ pointer }, delta) => {
    if (!(camera instanceof THREE.PerspectiveCamera)) return;
    const audio = audioSampleRef.current;
    const parallaxX = reducedMotion ? 0 : pointer.x * 0.45;
    const parallaxY = reducedMotion ? 0 : pointer.y * 0.25;
    const breathZ = reducedMotion ? 0 : -audio.bass * 0.35;

    const k = 1 - Math.exp(-delta * 4);
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, parallaxX, k);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, 0.38 + parallaxY, k);
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, baseZ + breathZ, k);
    camera.lookAt(STATUE.x * 0.5, 0.12, STATUE.z);
  });

  return null;
};

const AudioDriver: React.FC<{
  analyserRef: React.MutableRefObject<AnalyserNode | null>;
  audioSampleRef: React.MutableRefObject<AudioSample>;
  reducedMotion: boolean;
  onLiveChange: (live: boolean) => void;
}> = ({ analyserRef, audioSampleRef, reducedMotion, onLiveChange }) => {
  const tracker = useMemo(() => new AudioBandTracker(), []);
  const lastLive = useRef(false);

  useFrame((state, delta) => {
    const sample = tracker.update(analyserRef.current, state.clock.elapsedTime, delta, reducedMotion);
    audioSampleRef.current = sample;
    if (sample.isLive !== lastLive.current) {
      lastLive.current = sample.isLive;
      onLiveChange(sample.isLive);
    }
  });

  return null;
};

const InteractionLayer: React.FC<{
  pointerWorldRef: React.MutableRefObject<THREE.Vector3>;
  pointerActiveRef: React.MutableRefObject<boolean>;
  pulseRef: React.MutableRefObject<{ origin: THREE.Vector3; strength: number }>;
}> = ({ pointerWorldRef, pointerActiveRef, pulseRef }) => {
  const handleMove = (e: ThreeEvent<PointerEvent>) => {
    pointerWorldRef.current.copy(e.point);
    pointerActiveRef.current = true;
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    pulseRef.current.origin.copy(e.point);
    pulseRef.current.strength = 1;
  };

  return (
    <mesh
      position={[0, 0.2, 0]}
      onPointerMove={handleMove}
      onPointerOut={() => {
        pointerActiveRef.current = false;
      }}
      onClick={handleClick}
    >
      <planeGeometry args={[28, 18]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  );
};

export const FlockScene: React.FC<{
  lang: Language;
  analyserRef: React.MutableRefObject<AnalyserNode | null>;
}> = ({ lang, analyserRef }) => {
  const t = LABELS[lang === 'fr' ? 'fr' : 'en'];
  const wrapRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<FlockMode>('orbit');
  const [audioLive, setAudioLive] = useState(false);
  const [visible, setVisible] = useState(true);
  const [reducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [isMobile] = useState(() => window.matchMedia('(max-width: 767px)').matches);

  const maxDpr = Math.min(window.devicePixelRatio || 1, 2);
  const minDpr = Math.min(maxDpr, 1.25);
  const [dpr, setDpr] = useState(maxDpr);

  const audioSampleRef = useRef<AudioSample>({
    bass: 0,
    mids: 0,
    highs: 0,
    energy: 0,
    beatPulse: 0,
    isLive: false,
  });
  const pointerWorldRef = useRef(new THREE.Vector3());
  const pointerActiveRef = useRef(false);
  const pulseRef = useRef({ origin: new THREE.Vector3(STATUE.x, 0.2, STATUE.z), strength: 0 });

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const birdCount = isMobile ? BOIDS.mobileCount : BOIDS.desktopCount;

  return (
    <div ref={wrapRef} className="relative h-full w-full overflow-hidden bg-[#d6dde8]">
      <Canvas
        frameloop={visible ? 'always' : 'never'}
        dpr={dpr}
        camera={{ position: [0, 0.38, 8.6], fov: 34 }}
        gl={{ antialias: maxDpr < 2, toneMappingExposure: 0.96, powerPreference: 'high-performance' }}
        shadows
        style={{ cursor: 'crosshair' }}
        aria-label={t.canvas}
        role="img"
      >
        <color attach="background" args={[FLOCK_COLORS.bg]} />
        <fog attach="fog" args={[FLOCK_COLORS.fog, 7.5, 22]} />

        <PerformanceMonitor
          bounds={() => [45, Infinity]}
          onDecline={() => setDpr((d) => Math.max(minDpr, +(d - 0.25).toFixed(2)))}
        />

        <SceneEnvironment />
        <ambientLight intensity={0.28} />
        <hemisphereLight args={['#ffffff', '#94a2b8', 0.65]} />
        <directionalLight
          position={[-4.5, 6.5, 4.5]}
          intensity={1.55}
          color="#fffaf0"
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-near={1}
          shadow-camera-far={20}
          shadow-camera-left={-5.5}
          shadow-camera-right={5.5}
          shadow-camera-top={5.5}
          shadow-camera-bottom={-5.5}
          shadow-bias={-0.0005}
        />
        <directionalLight position={[4.5, 2.5, -4.5]} intensity={0.55} color="#cfe0ff" />

        <AudioDriver
          analyserRef={analyserRef}
          audioSampleRef={audioSampleRef}
          reducedMotion={reducedMotion}
          onLiveChange={setAudioLive}
        />
        <CameraRig reducedMotion={reducedMotion} audioSampleRef={audioSampleRef} />
        <InteractionLayer
          pointerWorldRef={pointerWorldRef}
          pointerActiveRef={pointerActiveRef}
          pulseRef={pulseRef}
        />
        <FlockStatue audioSampleRef={audioSampleRef} />
        <OrigamiFlock
          count={birdCount}
          mode={mode}
          audioSampleRef={audioSampleRef}
          pointerWorldRef={pointerWorldRef}
          pointerActiveRef={pointerActiveRef}
          pulseRef={pulseRef}
          reducedMotion={reducedMotion}
        />
      </Canvas>

      {/* Vignettage galerie très doux */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ background: 'radial-gradient(ellipse 80% 75% at 52% 48%, transparent 56%, rgba(84,99,124,0.22) 100%)' }}
      />

      {/* Retour discret au Labo */}
      <Link
        to="/labo"
        className="fixed left-5 top-20 z-30 inline-flex min-h-10 items-center gap-2 rounded-full bg-white/75 px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-800 shadow-xs backdrop-blur transition-colors hover:bg-white sm:top-24"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        {t.back}
      </Link>

      {/* Contrôles minimalistes : comportement de la nuée + statut audio réactif */}
      <div className="fixed bottom-20 left-1/2 z-30 flex -translate-x-1/2 flex-col items-center gap-2 sm:bottom-6">
        <div className="inline-flex items-center gap-2 rounded-full bg-white/70 px-3 py-1 font-mono text-[9px] uppercase tracking-[0.2em] text-zinc-700 backdrop-blur">
          <span
            className={`h-1.5 w-1.5 rounded-full ${audioLive ? 'animate-pulse bg-emerald-500' : 'bg-zinc-400'}`}
            aria-hidden="true"
          />
          <span>{audioLive ? t.audioLive : t.audioIdle}</span>
        </div>

        <div
          role="radiogroup"
          aria-label={t.modesLabel}
          className="flex items-center gap-1 rounded-full bg-white/75 p-1 shadow-sm backdrop-blur"
        >
          {FLOCK_MODES.map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={mode === m}
              onClick={() => setMode(m)}
              className={`min-h-9 rounded-full px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.18em] transition-colors ${
                mode === m ? 'bg-zinc-900 text-white' : 'text-zinc-700 hover:bg-zinc-900/5'
              }`}
            >
              {t.modes[m]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default FlockScene;
