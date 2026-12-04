import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { OrbitControls, PerformanceMonitor } from '@react-three/drei';
import { Link } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import * as THREE from 'three';
import { Language } from '../../types';
import { AudioBandTracker, AudioSample } from './audioBands';
import { FLIGHT, FLOCK_COLORS, FLOCK_MODES, FlockMode, STATUE } from './flockConfig';
import { FlockStatue } from './FlockStatue';
import { OrigamiFlock } from './OrigamiFlock';
import { WhiteGalleryRoom } from './WhiteGalleryRoom';
import { SkylightEnvironment } from './SkylightEnvironment';
import { SoftShadowsPCSS } from './SoftShadowsPCSS';

const LABELS = {
  fr: {
    back: 'Retour au Labo',
    modesLabel: 'Comportement de la nuée',
    modes: { orbit: 'Orbite', vortex: 'Vortex', scatter: 'Dispersion' },
    audioLive: 'Synchro audio active',
    audioIdle: 'Mode autonome · lancez le lecteur audio',
    credits: ['« Le Penseur » par', '« Origami Seagull » par'],
    canvas:
      'Expérimentation 3D interactive : une nuée d’oiseaux en origami vole autour d’une statue en marbre et réagit au son et au curseur.',
  },
  en: {
    back: 'Back to Lab',
    modesLabel: 'Flock behaviour',
    modes: { orbit: 'Orbit', vortex: 'Vortex', scatter: 'Scatter' },
    audioLive: 'Audio sync active',
    audioIdle: 'Ambient mode · start the audio player',
    credits: ['“Thinker Rodin” by', '“Origami Seagull” by'],
    canvas:
      'Interactive 3D experiment: a murmuration of origami birds flying around a marble statue, reacting to audio and cursor.',
  },
} as const;

/**
 * Lumière principale : elle tombe du puits de lumière, presque à la verticale (légèrement de l'avant droit
 * pour garder du relief), comme sur l'image de référence. Les ombres sont courtes, sous les objets.
 */
const GallerySunLight: React.FC<{ isMobile: boolean }> = ({ isMobile }) => {
  const lightRef = useRef<THREE.DirectionalLight>(null);

  useEffect(() => {
    const light = lightRef.current;
    if (!light) return;
    light.target.position.set(STATUE.x - 0.3, -1.5, STATUE.z - 0.4);
    light.target.updateMatrixWorld();
    const cam = light.shadow.camera;
    cam.left = -7.5;
    cam.right = 7.5;
    cam.top = 6.5;
    cam.bottom = -5.0;
    cam.near = 1;
    cam.far = 26;
    cam.updateProjectionMatrix();
    light.shadow.bias = -0.0004;
    light.shadow.normalBias = 0.025; // comme l'aquarium : pas d'« acné » d'ombre sur le scan
    // (le flou des ombres est calculé par SoftShadowsPCSS selon la distance objet / surface)
  }, []);

  return (
    <>
      <directionalLight
        ref={lightRef}
        position={[STATUE.x + 1.3, 9.5, STATUE.z + 1.8]}
        // Lumière principale froide et forte : c'est elle qui sculpte les ombres
        intensity={3.8}
        color="#e2ebff"
        castShadow
        shadow-mapSize={isMobile ? [1024, 1024] : [2048, 2048]}
      />
    </>
  );
};

/**
 * Caméra pilotée à la souris (ou au doigt) : on fait glisser pour faire le tour complet (360°) de la statue,
 * la molette rapproche ou éloigne. OrbitControls garde la caméra tournée vers la statue ;
 * les limites verticales empêchent de passer sous le sol ou au-dessus du plafond.
 * L'amortissement (damping) donne un mouvement qui glisse et ralentit doucement.
 */
const CameraControls: React.FC = () => {
  const { camera, size } = useThree();
  const wide = size.width / Math.max(1, size.height) >= 0.9;

  useEffect(() => {
    camera.position.set(0, 0.38, wide ? 8.6 : 11.4);
  }, [camera, wide]);

  return (
    <OrbitControls
      makeDefault
      target={[STATUE.x * 0.5, 0.12, STATUE.z]}
      enablePan={false}
      enableDamping
      dampingFactor={0.06}
      rotateSpeed={0.5}
      zoomSpeed={0.6}
      minDistance={wide ? 5.5 : 8}
      maxDistance={wide ? 11 : 14}
      minPolarAngle={Math.PI * 0.3}
      maxPolarAngle={Math.PI * 0.53}
    />
  );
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
    // Un glisser (rotation de la caméra) n'est pas un clic : pas de souffle sur les oiseaux
    if (e.delta > 6) return;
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

  const birdCount = isMobile ? FLIGHT.mobileCount : FLIGHT.desktopCount;

  return (
    <div ref={wrapRef} data-lenis-prevent className="relative h-full w-full overflow-hidden bg-[#9dadc4]">
      <Canvas
        frameloop={visible ? 'always' : 'never'}
        dpr={dpr}
        camera={{ position: [0, 0.38, 8.6], fov: 34 }}
        gl={{ antialias: true, toneMappingExposure: 0.92, powerPreference: 'high-performance' }}
        shadows="basic" /* ombres « basiques », adoucies par SoftShadowsPCSS (pénombre selon la distance) */
        style={{ cursor: 'grab', touchAction: 'none' }}
        aria-label={t.canvas}
        role="img"
      >
        <color attach="background" args={[FLOCK_COLORS.bg]} />
        <fog attach="fog" args={[FLOCK_COLORS.fog, 12.5, 28]} />

        <PerformanceMonitor
          bounds={() => [45, Infinity]}
          onDecline={() => setDpr((d) => Math.max(minDpr, +(d - 0.25).toFixed(2)))}
        />

        {/* Éclairage froid et contrasté : peu de lumière « de remplissage » (ambiance, ciel, reflets de la pièce),
            pour que les ombres restent profondes ; lumière principale forte ; contre-jour bleu qui détache les formes */}
        <SoftShadowsPCSS />
        {/* Éclairage d'environnement venu du haut (puits de lumière) : reflets et lumière douce */}
        <SkylightEnvironment />
        <ambientLight intensity={0.04} color="#c9d6ee" />
        {/* Rebond de lumière simulé : le « sol » de l'hémisphère éclaire par en dessous (lumière renvoyée par le sol clair) */}
        <hemisphereLight args={['#d6e2f5', '#7d8fae', 0.5]} />
        <GallerySunLight isMobile={isMobile} />
        <directionalLight position={[3.5, 3, -4]} intensity={0.7} color="#9fb6e2" />
        {/* Rebond sur le mur opposé à la lumière principale : éclaircit le côté ombré sans l'aplatir */}
        <directionalLight position={[5, 1.2, 2.5]} intensity={0.42} color="#b7c7e4" />

        <AudioDriver
          analyserRef={analyserRef}
          audioSampleRef={audioSampleRef}
          reducedMotion={reducedMotion}
          onLiveChange={setAudioLive}
        />
        <CameraControls />
        <InteractionLayer
          pointerWorldRef={pointerWorldRef}
          pointerActiveRef={pointerActiveRef}
          pulseRef={pulseRef}
        />
        <WhiteGalleryRoom audioSampleRef={audioSampleRef} />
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

      {/* Vignettage bleu nuit, un peu plus marqué que dans l'aquarium pour le contraste */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ background: 'radial-gradient(ellipse 72% 68% at 55% 48%, transparent 50%, rgba(24,36,60,0.5) 100%)' }}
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

      {/* Crédits obligatoires des licences CC BY 4.0 des modèles 3D */}
      <p className="pointer-events-auto fixed bottom-3 right-4 z-30 max-w-[60vw] text-right max-sm:bottom-auto max-sm:left-5 max-sm:right-auto max-sm:top-36 max-sm:max-w-[80vw] max-sm:text-left font-mono text-[8px] uppercase leading-relaxed tracking-[0.15em] text-zinc-500 sm:text-[9px]">
        {t.credits[0]}{' '}
        <a href="https://sketchfab.com/3d-models/thinker-rodin-4k-tris-921384c784ed4b569c61c896c4b8fbbe" target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">
          Silas Merlin
        </a>{' '}
        · {t.credits[1]}{' '}
        <a href="https://sketchfab.com/3d-models/origami-seagull-00c37833629d4033a4029a2a3e25f2f1" target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">
          carlcapu9
        </a>{' '}
        · CC BY 4.0
      </p>
    </div>
  );
};

export default FlockScene;
