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
import { cleanName, useUniverse } from './useUniverse';
import { WordNodes, starTintCss } from './WordNodes';
import { WordPrompt } from './WordPrompt';
import { SMOKE_DURATION, SmokeText } from './SmokeText';
import { KarmaOverlay } from './KarmaOverlay';
import { PoeticText } from './PoeticText';
import { SharePrompt } from './SharePrompt';
import { JourneyGuide } from './JourneyGuide';
import { readMemory } from './universeStore';
import { CoreHalo, Galaxy, GALAXY_RADIUS, Starfield } from './Galaxy';
import { CosmicNebula } from './Nebulae';
import { CameraCycle, CameraDirector, FocusCamera, introStartPosition } from './CameraDirector';
import { KarmaAudio, musicUrl } from './KarmaAudio';

/** Citation d'ouverture (laissée dans sa langue d'origine) */
const QUOTE = {
  text: 'Every thought you produce, anything you say, any action you do, it bears your signature.',
  author: 'Thich Nhat Hanh',
} as const;

/**
 * Introduction poétique : après la citation, pendant que la caméra plonge vers le cœur, quelques
 * phrases disent ce qu'est cet univers et ce qu'on peut y faire, puis partent en fumée l'une après l'autre.
 * Elle ne se joue qu'à la première visite ; un geste la fait passer.
 */
const INTRO = {
  fr: (visitors: number) => [
    'Au cœur de cet univers, une lumière respire.',
    'Chaque geste y laisse une trace.',
    'De chaque trace naît un fil, qui rejoint celles des autres.',
    visitors > 1 ? `${visitors} visiteurs sont passés avant vous.` : 'D’autres sont passés avant vous.',
    'À votre tour.',
  ],
  en: (visitors: number) => [
    'At the heart of this universe, a light is breathing.',
    'Every gesture leaves a trace.',
    'From every trace grows a thread, reaching for the others.',
    visitors > 1 ? `${visitors} visitors came before you.` : 'Others came before you.',
    'Your turn.',
  ],
} as const;
const INTRO_SEEN = 'karma-intro-seen';

const LABEL = {
  fr: 'Œuvre générative interactive et partagée : un cœur de particules d’où pousse un mycélium lumineux. Chaque geste y laisse une trace.',
  en: 'Interactive, shared generative artwork: a particle heart from which a luminous mycelium grows. Every gesture leaves a trace.',
} as const;

const DEFINES = { MAX_RIPPLES, MAX_TRACES, MAX_PULSES };

/** Matériau additif : les lumières s'additionnent là où les particules se superposent. */
export const additive = (uniforms: Record<string, THREE.IUniform>, vertexShader: string, fragmentShader: string) =>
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
  audio: KarmaAudio | null;
  onState: (s: KarmaState) => void;
  onFirstGesture: () => void;
}> = ({ engine, audio, onState, onFirstGesture }) => {
  const { camera, gl } = useThree();
  const last = useRef<KarmaState>(engine.state);
  const touched = useRef(false);

  useFrame((_, delta) => {
    const cam = camera as THREE.PerspectiveCamera;
    engine.uniforms.uCamDist.value = cam.position.length();
    engine.uniforms.uPixelRatio.value = gl.getPixelRatio();
    // Musique : analyse du son, transmise au moteur avant sa mise à jour
    if (audio) {
      audio.update(delta);
      engine.setAudio(audio.levels, audio.beat);
    }
    engine.update(delta, cam);

    if (engine.state !== last.current) {
      last.current = engine.state;
      onState(engine.state);
    }
    // Première trace laissée (un vrai clic, pas un simple survol) : l'étape suivante peut s'ouvrir
    if (!touched.current && engine.traces > 0) {
      touched.current = true;
      onFirstGesture();
    }
  });

  return null;
};

/** Fond plein écran (nébuleuse + halo derrière le cœur). Dessiné en premier, sans profondeur. */
export const Nebula: React.FC<{ engine: KarmaEngine }> = ({ engine }) => {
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
          uReveal: engine.uniforms.uReveal,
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
export const CoreEntity: React.FC<{ engine: KarmaEngine; quality: KarmaQuality }> = ({ engine, quality }) => {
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
export const Mycelium: React.FC<{
  engine: KarmaEngine;
  network: MyceliumNetwork;
  reducedMotion: boolean;
  /** Croissance autonome (vrai par défaut) ; le récit « Cycle » la coupe : son réseau est écrit d'avance */
  autoGrow?: boolean;
}> = ({ engine, network, reducedMotion, autoGrow = true }) => {
  const lineMaterial = useMemo(() => additive({ ...engine.uniforms, ...network.uniforms }, hyphaVertex, lineFragment), [engine, network]);
  const sporeMaterial = useMemo(
    () => additive({ ...engine.uniforms, ...network.uniforms, uSize: { value: 2.6 } }, sporeVertex, pointFragment),
    [engine, network],
  );
  const nextAuto = useRef(4);

  useFrame(() => {
    engine.targetRadius = network.radius;
    // La croissance autonome s'arrête avant de remplir la mémoire : elle n'efface jamais les traces des visiteurs
    if (autoGrow && engine.time > nextAuto.current && network.fill < 0.8) {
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
export const CosmicDust: React.FC<{ engine: KarmaEngine; quality: KarmaQuality }> = ({ engine, quality }) => {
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
  const { view: universe, words, leaveWord, readMessage } = useUniverse(engine, network);
  // Nom survolé (index dans `words`, position de la souris) et mots en train de partir en fumée
  const [hovered, setHovered] = useState<{ index: number; x: number; y: number } | null>(null);
  const [smoke, setSmoke] = useState<{ name: string; message: string } | null>(null);
  const hoveredWord = hovered ? words[hovered.index] : undefined;
  // Lecture d'une étoile : la caméra s'en approche, puis ses mots apparaissent
  const [reading, setReading] = useState<{ name: string; message: string | null; mine: boolean; tint: string } | null>(null);
  const [focus, setFocus] = useState<THREE.Vector3 | null>(null);
  // Vrai tant que la caméra est partie vers une étoile (aller, lecture, retour)
  const [flying, setFlying] = useState(false);

  // Pendant le vol vers une étoile et la lecture, les clics ne laissent pas de trace. Dès que les mots
  // se referment, on peut de nouveau en laisser, même pendant le retour de la caméra.
  // (Un clic sur une étoile annule lui-même sa trace : on ne dépend pas de l'état de survol, qui peut
  // rester figé quand la caméra tourne sous une souris immobile.)
  useEffect(() => {
    engine.interaction.blockClicks = focus !== null;
  }, [engine, focus]);

  const selectWord = async (index: number) => {
    const word = words[index];
    if (!word || flying) return;
    const at = new THREE.Vector3(...word.position);
    setFlying(true);
    setFocus(at);
    setHovered(null);
    // L'univers répond : une onde part de l'étoile
    engine.addRipple(at.clone(), 0.8);
    engine.pulse();
    // Les mots s'affichent une fois la caméra presque arrivée
    const [message] = await Promise.all([
      readMessage(word).catch(() => null),
      new Promise((r) => window.setTimeout(r, 1500)),
    ]);
    setReading({ name: word.name, message, mine: word.mine, tint: starTintCss(word.id) });
  };

  // En développement : window.__karmaSelect(i) ouvre l'étoile i (tests automatiques)
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as unknown as { __karmaSelect?: (i: number) => void }).__karmaSelect = (i) => void selectWord(i);
  });
  const [state, setState] = useState<KarmaState>('equilibrium');
  const [touched, setTouched] = useState(false);
  // Musique (facultative : seulement si un fichier .mp3 est présent dans src/assets)
  const [audio, setAudio] = useState<KarmaAudio | null>(null);
  const [sound, setSound] = useState({ playing: false, muted: false, blocked: false });
  useEffect(() => {
    if (!musicUrl) return;
    const a = new KarmaAudio(musicUrl);
    a.onChange = () => setSound({ playing: a.playing, muted: a.muted, blocked: a.blocked });
    a.start();
    setAudio(a);
    return () => {
      a.dispose();
      setAudio(null);
    };
  }, []);
  // Voyage d'arrivée : tant qu'on n'a pas atterri, la caméra est pilotée et les gestes accélèrent le voyage
  const [landed, setLanded] = useState(false);
  // Distance de la vue principale : c'est aussi le zoom maximum (plus près, les étoiles de la galaxie se dégradent)
  const [closest, setClosest] = useState(10);
  const hurry = useRef(false);
  // « ?direct » dans l'adresse : on saute le voyage (pratique pour régler la structure)
  const [instant] = useState(() => new URLSearchParams(window.location.search).has('direct'));
  // Citation d'ouverture : elle apparaît, s'évapore en fumée, puis le voyage commence
  const [quote, setQuote] = useState(() => !instant && !reducedMotion);
  const [quoteRush, setQuoteRush] = useState(false);
  const [voyage, setVoyage] = useState(() => instant || reducedMotion);
  // Introduction : les phrases en cours (une qui part en fumée, la suivante qui apparaît), ou null quand c'est fini
  const [intro, setIntro] = useState<number[] | null>(() => {
    if (instant || reducedMotion) return null;
    // « ?intro » dans l'adresse : on la rejoue même si elle a déjà été vue
    if (new URLSearchParams(window.location.search).has('intro')) return [];
    try {
      if (window.localStorage.getItem(INTRO_SEEN)) return null;
    } catch {
      /* stockage indisponible : on joue l'introduction */
    }
    return [];
  });
  const [introRush, setIntroRush] = useState(false);
  const introSkipped = useRef(false);
  const endIntro = () => {
    setIntro(null);
    try {
      window.localStorage.setItem(INTRO_SEEN, '1');
    } catch {
      /* rien */
    }
  };
  /** Un geste pendant l'introduction : la phrase en cours part en fumée, et l'on n'en montre plus d'autre */
  const skipIntro = () => {
    introSkipped.current = true;
    setIntroRush(true);
  };
  useEffect(() => {
    engine.acceptGestures = landed;
  }, [engine, landed]);

  // Lien partagé (?star=…) : à l'arrivée, on vole jusqu'à l'étoile de la personne qui l'a envoyé
  const [sharedStar] = useState(() => new URLSearchParams(window.location.search).get('star'));
  const sharedOpened = useRef(false);
  useEffect(() => {
    if (!landed || !sharedStar || sharedOpened.current) return;
    const index = words.findIndex((w) => w.id === sharedStar);
    if (index < 0) return;
    sharedOpened.current = true;
    const id = window.setTimeout(() => void selectWord(index), 1800);
    return () => window.clearTimeout(id);
    // selectWord change à chaque rendu ; on ne réagit qu'à l'arrivée et au chargement des étoiles
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [landed, words, sharedStar]);


  // Pendant la citation : l'univers est caché, sauf quelques astres ; il apparaît quand le voyage commence
  useEffect(() => {
    const u = engine.uniforms.uReveal;
    if (!voyage) {
      u.value = 0;
      return;
    }
    let raf = 0;
    const from = performance.now();
    const step = () => {
      const t = Math.min(1, (performance.now() - from) / 3200);
      u.value = t * t * (3 - 2 * t);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [engine, voyage]);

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
    if (intro && intro.length) skipIntro();
    if (!landed) {
      if (!voyage) setQuoteRush(true);
      else hurry.current = true;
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
          if (intro && intro.length) skipIntro();
          if (landed) return;
          // Pendant la citation, un geste la fait partir en fumée ; pendant le voyage, il l'accélère
          if (!voyage) setQuoteRush(true);
          else hurry.current = true;
        }}
        className="absolute inset-0 outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#DCE6FF]/40"
        style={{ touchAction: 'none', cursor: !landed ? 'progress' : hoveredWord ? 'pointer' : 'grab' }}
      >
        <Canvas
          frameloop={visible ? 'always' : 'never'}
          dpr={dpr}
          flat
          camera={{ position: introStartPosition().toArray(), fov: 55, near: 0.1, far: 6000 }}
          gl={{ antialias: false, alpha: false, powerPreference: 'high-performance' }}
          aria-label={LABEL[lang === 'fr' ? 'fr' : 'en']}
          role="img"
          // Toucher ailleurs que sur un nom : on referme l'étiquette du nom
          onPointerMissed={() => setHovered(null)}
        >
          <color attach="background" args={[KARMA_COLORS.void]} />
          {/* Qualité adaptative : si la fréquence d'images baisse, on réduit la résolution de rendu */}
          <PerformanceMonitor
            bounds={() => [48, Infinity]}
            onDecline={() => setDpr((d) => Math.max(minDpr, +(d - 0.25).toFixed(2)))}
          />
          <Driver engine={engine} audio={audio} onState={setState} onFirstGesture={() => setTouched(true)} />
          <Nebula engine={engine} />
          <CosmicNebula engine={engine} />
          <Suspense fallback={null}>
            <Galaxy engine={engine} home={closest} />
            {/* Le voyage ne commence qu'une fois la galaxie chargée */}
            <CameraDirector engine={engine} reducedMotion={reducedMotion} instant={instant} hurry={hurry} paused={!voyage} onLanded={(distance) => {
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
              // Bien plus près que la vue principale (40 % de sa distance) ; sans limite pendant le voyage vers une étoile
              minDistance={flying ? 0.5 : closest * 0.4}
              maxDistance={GALAXY_RADIUS * 8}
              enabled={!flying}
              autoRotate={!reducedMotion && !flying}
              autoRotateSpeed={0.35}
            />
          )}
          {/* Trois angles de vue qui alternent toutes les 7 s (principale, intermédiaire, éloignée), en pause dès que le visiteur prend la main */}
          {landed && <CameraCycle enabled={!reducedMotion && !flying} baseDistance={closest} lastPointer={() => engine.interaction.lastGesture} />}
          {landed && <FocusCamera focus={focus} home={closest} onReturned={() => setFlying(false)} />}
          <CoreHalo engine={engine} />
          {/* Fond d'étoiles lointaines (comme le fond de scène du modèle sur Sketchfab) */}
          <Starfield engine={engine} />
          <CoreEntity engine={engine} quality={quality} />
          {network && <Mycelium engine={engine} network={network} reducedMotion={reducedMotion} />}
          <WordNodes engine={engine} words={words} hovered={hovered?.index ?? -1} onHover={setHovered} onSelect={selectWord} showLabels={false} />
          {/* Halo lumineux : seules les zones plus claires que le seuil « débordent » en lumière douce */}
          <EffectComposer multisampling={0}>
            {/* Bloom sélectif par la luminosité : seul ce qui dépasse le blanc (impulsions, nœuds qui
                clignotent, croissance, vos traces) s'auréole. Les étoiles de la galaxie restent nettes. */}
            <Bloom mipmapBlur intensity={coarse ? 0.9 : 1.1} luminanceThreshold={0.95} luminanceSmoothing={0.15} radius={0.78} />
            <ToneMapping mode={ToneMappingMode.NEUTRAL} />
          </EffectComposer>
        </Canvas>
      </div>

      <KarmaOverlay
        lang={lang}
        state={state}
        universe={universe}
        touched={touched}
        coarse={coarse}
        landed={landed}
        quote={!voyage || intro !== null}
        stars={words.length}
        sound={audio ? sound : null}
        onToggleSound={() => audio?.toggleMute()}
      />

      {/* Nom d'un visiteur, au survol de son point */}
      {hoveredWord && hovered && (
        <div
          role="tooltip"
          className="pointer-events-none fixed z-40 -translate-y-full font-ui text-[10px] uppercase tracking-[0.25em] text-[#FFFFFF]"
          style={{ left: hovered.x + 14, top: hovered.y - 10 }}
        >
          <span className="rounded-full border border-[#DCE6FF]/20 bg-[#03040A]/70 px-3 py-1.5 backdrop-blur">
            {hoveredWord.name}
            {hoveredWord.mine && <span className="text-[#DCE6FF]/50">{lang === 'fr' ? ' · vous' : ' · you'}</span>}
          </span>
          {!flying && (
            <span className="mt-2 block pl-3 text-[8px] tracking-[0.3em] text-[#DCE6FF]/50">
              {hoveredWord.mine
                ? lang === 'fr' ? 'Cliquez pour relire vos mots' : 'Click to read your words again'
                : lang === 'fr' ? 'Cliquez pour lire ses mots' : 'Click to read their words'}
            </span>
          )}
        </div>
      )}

      {/* Le parcours, dans l'ordre : 1. cliquer pour laisser une trace, 2. écrire, 3. partager */}
      <JourneyGuide
        lang={lang}
        visible={landed && !intro && universe.mode !== 'loading' && !smoke && !reading && !focus}
        step={universe.wordLeft ? 3 : touched ? 2 : 1}
        coarse={coarse}
      />
      {/* Trace écrite : une par visiteur, proposée seulement après une première trace (un vrai clic) */}
      <WordPrompt
        lang={lang}
        visible={landed && !intro && touched && universe.mode !== 'loading' && !universe.wordLeft && !smoke && !reading && !focus}
        shared={universe.mode === 'shared'}
        onSubmit={(name, message) => leaveWord(name, message, SMOKE_DURATION)}
        onSent={(name, message) => setSmoke({ name: cleanName(name), message: message.trim() })}
      />
      {/* Pendant la citation, un léger voile derrière les mots (la galaxie reste visible) ; il se lève avec la fumée */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-30 transition-opacity duration-[2600ms] ease-out ${quote && !voyage ? 'opacity-100' : 'opacity-0'}`}
        style={{ background: 'radial-gradient(ellipse 60% 45% at center, rgba(3,4,10,0.55) 0%, rgba(3,4,10,0.25) 60%, rgba(3,4,10,0) 100%)' }}
      />
      {quote && (
        <SmokeText
          message={QUOTE.text}
          name={QUOTE.author}
          serif
          fadeIn={2.8}
          readTime={7.5}
          rush={quoteRush}
          releaseAfter={1.8}
          onRelease={() => setVoyage(true)}
          onDone={() => {
            setQuote(false);
            setIntro((v) => (v ? [0] : v));
          }}
        />
      )}
      {intro &&
        intro.map((i) => {
          // Le même nombre que la pastille ; chaque phrase garde le texte qu'elle avait en apparaissant
          const lines = INTRO[lang === 'fr' ? 'fr' : 'en'](universe.mode === 'shared' ? universe.visitors : 0);
          return (
            <SmokeText
              key={`intro-${i}`}
              message={lines[i]}
              name=""
              serif
              anchorY={0.76}
              fadeIn={1.6}
              readTime={i === lines.length - 1 ? 2.6 : 3.4}
              rush={introRush}
              releaseAfter={1.5}
              onRelease={() => {
                if (i + 1 < lines.length && !introSkipped.current) setIntro((v) => (v ? [...v, i + 1] : v));
              }}
              onDone={() =>
                setIntro((v) => {
                  if (!v) return v;
                  const rest = v.filter((k) => k !== i);
                  if (rest.length === 0 && (i === lines.length - 1 || introSkipped.current)) {
                    window.setTimeout(endIntro, 0);
                    return v;
                  }
                  return rest;
                })
              }
            />
          );
        })}
      {reading && (
        <PoeticText
          lang={lang}
          name={reading.name}
          message={reading.message}
          mine={reading.mine}
          tint={reading.tint}
          onClose={() => {
            setReading(null);
            setFocus(null);
          }}
        />
      )}
      {/* Une fois sa trace laissée : la partager avec quelqu'un qu'on porte dans son cœur */}
      <SharePrompt
        lang={lang}
        visible={landed && !intro && universe.wordLeft && !smoke && !reading && !flying}
        starId={universe.wordLeft ? (readMemory().word?.id ?? null) : null}
      />
      {smoke && <SmokeText name={smoke.name} message={smoke.message} onDone={() => setSmoke(null)} />}
    </div>
  );
};

export default KarmaScene;
