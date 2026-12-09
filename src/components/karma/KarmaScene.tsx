import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, PerformanceMonitor } from '@react-three/drei';
import { Bloom, EffectComposer, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import { Language } from '../../types';
import { KarmaEngine, KarmaState } from './KarmaEngine';
import { CORE_RADIUS, KARMA_COLORS, MAX_PULSES, MAX_RIPPLES, MAX_TRACES, pickQuality, KarmaQuality } from './karmaConfig';
import { buildCore, buildDust } from './geometry';
import { coreVertex, dustVertex, filamentVertex, lineFragment, nebulaFragment, nebulaVertex, pointFragment } from './shaders';
import { hyphaVertex, sporeVertex } from './myceliumShaders';
import { MyceliumNetwork } from './MyceliumNetwork';
import { useUniverse } from './useUniverse';
import { KarmaOverlay } from './KarmaOverlay';
import { CoreHalo, Galaxy, GALAXY_RADIUS, Starfield } from './Galaxy';
import { CameraDirector, introStartPosition } from './CameraDirector';

const LABEL = {
  fr: 'Œuvre générative interactive et partagée : un cœur de particules d’où pousse un mycélium lumineux. Chaque geste y laisse une trace.',
  en: 'Interactive, shared generative artwork: a particle heart from which a luminous mycelium grows. Every gesture leaves a trace.',
} as const;

const DEFINES = { MAX_RIPPLES, MAX_TRACES, MAX_PULSES };

/** Matériau additif : les lumières s'additionnent là où les particules se superposent. */
const additive = (uniforms: Record<string, THREE.IUniform>, vertexShader: string, fragmentShader: string) =>
  new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    defines: DEFINES,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

/**
 * Pilote : met à jour le moteur une fois par image, avec la caméra à jour (le voyage d'arrivée,
 * puis la navigation libre, s'occupent de la caméra).
 */
const Driver: React.FC<{
  engine: KarmaEngine;
  onState: (s: KarmaState) => void;
  onFirstGesture: () => void;
}> = ({ engine, onState, onFirstGesture }) => {
  const { camera, gl } = useThree();
  const last = useRef<KarmaState>(engine.state);
  const touched = useRef(false);
  const landedAt = useRef(Infinity);

  useFrame((_, delta) => {
    const cam = camera as THREE.PerspectiveCamera;
    if (engine.acceptGestures && landedAt.current === Infinity) landedAt.current = performance.now() / 1000;
    engine.uniforms.uCamDist.value = cam.position.length();
    engine.uniforms.uPixelRatio.value = gl.getPixelRatio();
    engine.update(delta, cam);

    if (engine.state !== last.current) {
      last.current = engine.state;
      onState(engine.state);
    }
    // Premier vrai geste (après l'atterrissage) : l'indication d'usage peut s'effacer
    if (!touched.current && engine.acceptGestures && engine.interaction.lastGesture > landedAt.current) {
      touched.current = true;
      onFirstGesture();
    }
  });

  return null;
};

/** Fond plein écran (nébuleuse + halo derrière le cœur). Dessiné en premier, sans profondeur. */
const Nebula: React.FC<{ engine: KarmaEngine }> = ({ engine }) => {
  const { size, camera } = useThree();
  const center = useMemo(() => new THREE.Vector3(), []);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: engine.uniforms.uTime,
          uBreath: engine.uniforms.uBreath,
          uEnergy: engine.uniforms.uEnergy,
          uDim: engine.uniforms.uDim,
          uLight: engine.uniforms.uLight,
          uLunar: engine.uniforms.uLunar,
          uVoid: { value: new THREE.Color(KARMA_COLORS.void) },
          uAspect: { value: 1 },
          uCenter: { value: new THREE.Vector2(0.5, 0.5) },
        },
        vertexShader: nebulaVertex,
        fragmentShader: nebulaFragment,
        depthWrite: false,
        depthTest: false,
      }),
    [engine],
  );

  useFrame(() => {
    material.uniforms.uAspect.value = size.width / Math.max(1, size.height);
    center.set(0, 0, 0).project(camera);
    material.uniforms.uCenter.value.set(center.x * 0.5 + 0.5, center.y * 0.5 + 0.5);
  });

  useEffect(() => () => material.dispose(), [material]);

  return (
    <mesh frustumCulled={false} renderOrder={-1} material={material}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
};

/** Le cœur : sphère de particules + filaments, qui s'efface peu à peu sous le mycélium. */
const CoreEntity: React.FC<{ engine: KarmaEngine; quality: KarmaQuality }> = ({ engine, quality }) => {
  const group = useRef<THREE.Group>(null);
  const { points, filaments } = useMemo(() => buildCore(quality), [quality]);
  const pointMaterial = useMemo(() => additive({ ...engine.uniforms, uSize: { value: 2.3 } }, coreVertex, pointFragment), [engine]);
  const lineMaterial = useMemo(() => additive({ ...engine.uniforms, uFilament: { value: 1 } }, filamentVertex, lineFragment), [engine]);

  useFrame(() => {
    const g = group.current;
    if (!g) return;
    const t = engine.time;
    g.rotation.y = t * 0.045;
    g.rotation.x = Math.sin(t * 0.021) * 0.25;
    g.rotation.z = Math.cos(t * 0.017) * 0.12;
  });

  useEffect(
    () => () => {
      points.dispose();
      filaments.dispose();
      pointMaterial.dispose();
      lineMaterial.dispose();
    },
    [points, filaments, pointMaterial, lineMaterial],
  );

  return (
    <group ref={group}>
      <lineSegments geometry={filaments} material={lineMaterial} />
      <points geometry={points} material={pointMaterial} />
    </group>
  );
};

/** Le mycélium : filaments + spores. Il continue de pousser seul, lentement, même sans geste. */
const Mycelium: React.FC<{ engine: KarmaEngine; network: MyceliumNetwork; reducedMotion: boolean }> = ({
  engine,
  network,
  reducedMotion,
}) => {
  const lineMaterial = useMemo(() => additive({ ...engine.uniforms, ...network.uniforms }, hyphaVertex, lineFragment), [engine, network]);
  const sporeMaterial = useMemo(
    () => additive({ ...engine.uniforms, ...network.uniforms, uSize: { value: 2.6 } }, sporeVertex, pointFragment),
    [engine, network],
  );
  const nextAuto = useRef(4);

  useFrame(() => {
    engine.targetRadius = network.radius;
    if (engine.time > nextAuto.current) {
      network.auto();
      nextAuto.current = engine.time + (reducedMotion ? 4 : 1.6) + Math.random() * 1.6;
    }
  });

  useEffect(
    () => () => {
      lineMaterial.dispose();
      sporeMaterial.dispose();
    },
    [lineMaterial, sporeMaterial],
  );

  return (
    <>
      <lineSegments geometry={network.lines} material={lineMaterial} frustumCulled={false} />
      <points geometry={network.spores} material={sporeMaterial} frustumCulled={false} />
    </>
  );
};

/** Poussière cosmique : tourne lentement en sens inverse et s'élargit avec le réseau. */
const CosmicDust: React.FC<{ engine: KarmaEngine; quality: KarmaQuality }> = ({ engine, quality }) => {
  const group = useRef<THREE.Group>(null);
  const geometry = useMemo(() => buildDust(quality), [quality]);
  const material = useMemo(() => additive({ ...engine.uniforms, uSize: { value: 1.6 } }, dustVertex, pointFragment), [engine]);

  useFrame(() => {
    const g = group.current;
    if (!g) return;
    g.rotation.y = -engine.time * 0.012;
    g.scale.setScalar(Math.max(1, engine.networkRadius / (CORE_RADIUS * 2)));
  });

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  return (
    <group ref={group}>
      <points geometry={geometry} material={material} />
    </group>
  );
};

export const KarmaScene: React.FC<{ lang: Language }> = ({ lang }) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [reducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [coarse] = useState(() => window.matchMedia('(pointer: coarse)').matches);
  const [quality] = useState(pickQuality);
  const engine = useMemo(() => new KarmaEngine(reducedMotion), [reducedMotion]);
  // Créé dans un effet (et non pendant le rendu) : en développement, React monte / démonte / remonte
  // chaque composant une fois pour test ; le Web Worker doit être recréé proprement à chaque montage.
  const [network, setNetwork] = useState<MyceliumNetwork | null>(null);
  useEffect(() => {
    const n = new MyceliumNetwork(quality.segments, () => engine.time);
    setNetwork(n);
    return () => n.dispose();
  }, [quality, engine]);
  const universe = useUniverse(engine, network);
  const [state, setState] = useState<KarmaState>('equilibrium');
  const [touched, setTouched] = useState(false);
  // Voyage d'arrivée : tant qu'on n'a pas atterri, la caméra est pilotée et les gestes accélèrent le voyage
  const [landed, setLanded] = useState(false);
  // Distance de la vue principale : c'est aussi le zoom maximum (plus près, les étoiles de la galaxie se dégradent)
  const [closest, setClosest] = useState(10);
  const hurry = useRef(false);
  // « ?direct » dans l'adresse : on saute le voyage (pratique pour régler la structure)
  const [instant] = useState(() => new URLSearchParams(window.location.search).has('direct'));
  useEffect(() => {
    engine.acceptGestures = landed;
  }, [engine, landed]);

  const maxDpr = Math.min(window.devicePixelRatio || 1, 2);
  const minDpr = Math.min(maxDpr, 1);
  const [dpr, setDpr] = useState(maxDpr);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    return engine.interaction.attach(stage);
  }, [engine]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Clavier : Espace ou Entrée crée une perturbation (et une trace) près du centre
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    if (!landed) {
      hurry.current = true;
      return;
    }
    engine.interaction.pulseAt(new THREE.Vector2((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6), 0.9);
  };

  return (
    <div
      ref={wrapRef}
      data-lenis-prevent
      className="relative h-full w-full overflow-hidden text-[#DCE6FF]"
      style={{ background: KARMA_COLORS.void }}
    >
      <div
        ref={stageRef}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerDown={() => {
          if (!landed) hurry.current = true;
        }}
        className="absolute inset-0 outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#DCE6FF]/40"
        style={{ touchAction: 'none', cursor: landed ? 'grab' : 'progress' }}
      >
        <Canvas
          frameloop={visible ? 'always' : 'never'}
          dpr={dpr}
          flat
          camera={{ position: introStartPosition().toArray(), fov: 55, near: 0.1, far: 6000 }}
          gl={{ antialias: false, alpha: false, powerPreference: 'high-performance' }}
          aria-label={LABEL[lang === 'fr' ? 'fr' : 'en']}
          role="img"
        >
          <color attach="background" args={[KARMA_COLORS.void]} />
          {/* Qualité adaptative : si la fréquence d'images baisse, on réduit la résolution de rendu */}
          <PerformanceMonitor
            bounds={() => [48, Infinity]}
            onDecline={() => setDpr((d) => Math.max(minDpr, +(d - 0.25).toFixed(2)))}
          />
          <Driver engine={engine} onState={setState} onFirstGesture={() => setTouched(true)} />
          <Nebula engine={engine} />
          <Suspense fallback={null}>
            <Galaxy engine={engine} />
            {/* Le voyage ne commence qu'une fois la galaxie chargée */}
            <CameraDirector engine={engine} reducedMotion={reducedMotion} instant={instant} hurry={hurry} onLanded={(distance) => {
                setClosest(distance);
                setLanded(true);
              }} />
          </Suspense>
          {/* Après l'atterrissage : on tourne autour (glisser), on zoome (molette / pincer) jusqu'à voir la
              galaxie entière ; sans geste, la vue fait lentement le tour de la structure */}
          {landed && (
            <OrbitControls
              makeDefault
              target={[0, 0, 0]}
              enablePan={false}
              enableDamping
              dampingFactor={0.05}
              rotateSpeed={0.55}
              zoomSpeed={0.7}
              minDistance={closest}
              maxDistance={GALAXY_RADIUS * 8}
              autoRotate={!reducedMotion}
              autoRotateSpeed={0.35}
            />
          )}
          <CoreHalo engine={engine} />
          {/* Fond d'étoiles lointaines (comme le fond de scène du modèle sur Sketchfab) */}
          <Starfield engine={engine} />
          <CoreEntity engine={engine} quality={quality} />
          {network && <Mycelium engine={engine} network={network} reducedMotion={reducedMotion} />}
          {/* Halo lumineux : seules les zones plus claires que le seuil « débordent » en lumière douce */}
          <EffectComposer multisampling={0}>
            {/* Bloom sélectif par la luminosité : seul ce qui dépasse le blanc (impulsions, nœuds qui
                clignotent, croissance, vos traces) s'auréole. Les étoiles de la galaxie restent nettes. */}
            <Bloom mipmapBlur intensity={coarse ? 1.1 : 1.4} luminanceThreshold={0.9} luminanceSmoothing={0.15} radius={0.78} />
            <ToneMapping mode={ToneMappingMode.NEUTRAL} />
          </EffectComposer>
        </Canvas>
      </div>

      <KarmaOverlay lang={lang} state={state} universe={universe} touched={touched} coarse={coarse} landed={landed} />
    </div>
  );
};

export default KarmaScene;
