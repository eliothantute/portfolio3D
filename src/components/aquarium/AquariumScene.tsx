import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Language } from '../../types';
import {
  BALL_COLORS,
  BALL_RADIUS,
  BUST,
  FISH_COUNT,
  MAX_BALLS,
  PRIMARIES,
  Primary,
  SWIM,
  TANK,
  VIEW,
  addToObjectLayer,
  fishColorFor,
} from './aquariumConfig';
import { HALO, WATER_GLSL, waterUniforms } from './water';
import { FISH_MODEL_URLS, Fish, FishHandle } from './Fish';
import { MarbleBust } from './MarbleBust';
import { LightHalo } from './LightHalo';
import { WaterTouch } from './WaterTouch';

// Scène « Aquarium » : un buste en marbre dans un bassin, des poissons blancs qui nagent autour.
// Chaque bille lâchée coule vers le sable ; le poisson le plus proche fonce dessus, l'avale et
// prend sa couleur (les couleurs se mélangent comme de la peinture).
//
// Tout ce qui bouge est simulé dans un seul useFrame, en modifiant directement les objets Three.js
// (pas de setState par image) : c'est la façon performante d'animer avec React Three Fiber.

// Eau plus profonde et bleutée : c'est le contraste avec le faisceau qui rend le halo visible
const WATER_COLOR = '#a9b8cc';
const RIPPLE_POOL = 8;

type FishState = {
  handle: FishHandle | null;
  scale: number;
  pos: THREE.Vector3;
  heading: THREE.Vector3; // direction du museau (vecteur unitaire) : un poisson avance toujours tête la première
  speed: number;
  yaw: number;
  yawRate: number; // vitesse de virage lissée (rad/s), sert à la courbure du corps et à l'inclinaison
  roll: number;
  target: THREE.Vector3;
  retargetAt: number;
  chase: number; // index de la bille poursuivie, -1 sinon
  pigments: Set<Primary>;
  targetColor: THREE.Color;
  phase: number;
  rhythm: number; // décalage du cycle « coup de queue / glisse », propre à chaque poisson
};

type BallSlot = {
  active: boolean;
  resting: boolean;
  inWater: boolean;
  color: Primary;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  bornAt: number;
  seed: number;
  mesh: THREE.Mesh | null;
};

type RippleSlot = { active: boolean; age: number; mesh: THREE.Mesh | null };

export interface AquariumController {
  /** Lâche une bille à la position x (ou au hasard si null). */
  drop: (x: number | null) => void;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** Cadre visible, partagé entre la caméra et la simulation (centre et demi-largeur en x). */
type ViewFrame = { centerX: number; halfWidth: number };

/** Point de nage au hasard, hors du buste, dans la partie visible de l'aquarium. */
const randomSwimPoint = (out: THREE.Vector3, view: ViewFrame = { centerX: 0, halfWidth: TANK.maxX - 0.7 }) => {
  const minX = Math.max(TANK.minX + 0.6, view.centerX - view.halfWidth);
  const maxX = Math.min(TANK.maxX - 0.6, view.centerX + view.halfWidth);
  for (let i = 0; i < 12; i++) {
    out.set(rand(minX, maxX), rand(SWIM.minY, SWIM.maxY), rand(TANK.minZ + 0.3, TANK.maxZ - 0.2));
    const farFromBust = Math.hypot(out.x - BUST.x, out.z - BUST.z) > BUST.radius + 0.35;
    if (farFromBust || out.y > BUST.topY) break;
  }
  return out;
};

/**
 * Caméra cinématique, cadrée sur la statue :
 * - le champ de vision s'adapte au format d'écran (sur mobile, la statue reste entière) ;
 * - à l'arrivée, un lent travelling avant (« dolly-in ») ;
 * - ensuite une dérive très douce, comme une caméra tenue sur un rail, plus une légère
 *   parallaxe qui suit la souris. Tout est désactivé si l'utilisateur préfère réduire les animations.
 */
// Caméra juste sous la ligne d'eau (comme le téléphone de la vidéo) : on voit le corps des statues
// à travers l'eau, leur front émerger à travers l'air, et la surface par en dessous.
const CAMERA_Y = TANK.surfaceY - 0.13;

const CameraRig: React.FC<{ view: React.MutableRefObject<ViewFrame>; reducedMotion: boolean }> = ({
  view,
  reducedMotion,
}) => {
  const { camera, size } = useThree();
  const frame = useRef({ centerX: VIEW.x, distance: 9 });
  const pointer = useRef(new THREE.Vector2());
  const smoothPointer = useRef(new THREE.Vector2());
  const lookAt = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / size.height;
    // Écran étroit : on recentre sur la statue et on garde sa largeur (≈ ±1,15) dans le cadre
    const narrow = THREE.MathUtils.clamp((aspect - 0.6) / 0.8, 0, 1);
    const centerX = THREE.MathUtils.lerp(BUST.x, VIEW.x, narrow);
    const halfHeight = Math.max(VIEW.halfHeight, 1.2 / aspect);
    cam.fov = THREE.MathUtils.radToDeg(2 * Math.atan(halfHeight / frame.current.distance));
    cam.updateProjectionMatrix();
    frame.current.centerX = centerX;
    view.current = { centerX, halfWidth: Math.min((TANK.maxX - TANK.minX) / 2, halfHeight * aspect) };
  }, [camera, size, view]);

  useEffect(() => {
    if (reducedMotion) return;
    const onMove = (e: PointerEvent) => {
      pointer.current.set((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [reducedMotion]);

  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime;
    const { centerX, distance } = frame.current;
    if (reducedMotion) {
      camera.position.set(centerX, CAMERA_Y, distance);
    } else {
      smoothPointer.current.lerp(pointer.current, 1 - Math.exp(-1.5 * delta));
      // Travelling avant de 4 s, avec une courbe qui ralentit à la fin (ease-out cubique)
      const intro = 1 - Math.pow(1 - Math.min(t / 4, 1), 3);
      camera.position.set(
        centerX + Math.sin(t * 0.09) * 0.32 + smoothPointer.current.x * 0.28 + (1 - intro) * 0.6,
        CAMERA_Y + Math.sin(t * 0.07 + 1.3) * 0.035 - smoothPointer.current.y * 0.04,
        distance + Math.cos(t * 0.06) * 0.25 + (1 - intro) * 3.2
      );
    }
    lookAt.set(centerX + (BUST.x - centerX) * 0.25, VIEW.y, BUST.z * 0.5);
    camera.lookAt(lookAt);
  });

  return null;
};

/**
 * Surface de l'eau, vue d'en dessous (la caméra est juste sous la ligne d'eau, comme sur la vidéo).
 * Effets physiques reproduits dans le shader :
 * - vagues : la même fonction `waterHeight` que la ligne d'eau sur la statue ;
 * - réflexion totale : vue sous un angle rasant, la surface agit comme un miroir argenté qui
 *   renvoie l'intérieur de l'aquarium (c'est la bande brillante en haut de la vidéo) ;
 * - fenêtre de Snell : en regardant plus verticalement (angle < 48,6°), on voit à travers, vers le ciel.
 */
const WaterSurface: React.FC = () => {
  const back = TANK.minZ - 1.2; // le mur du fond
  const front = TANK.maxZ + 0.3; // la vitre avant
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(14, front - back, 220, 70);
    g.rotateX(-Math.PI / 2);
    return g;
  }, [back, front]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: waterUniforms,
        vertexShader: `
          ${WATER_GLSL}
          varying vec3 vWorld;
          void main() {
            vec4 w = modelMatrix * vec4(position, 1.0);
            w.y += waterHeight(w.xz, uWaterTime);
            vWorld = w.xyz;
            gl_Position = projectionMatrix * viewMatrix * w;
          }
        `,
        fragmentShader: `
          ${WATER_GLSL}
          varying vec3 vWorld;
          void main() {
            vec2 p = vWorld.xz;
            float t = uWaterTime;
            // Normale de la surface par différences finies sur la hauteur des vagues
            float e = 0.015;
            float hx = waterHeight(p + vec2(e, 0.0), t) - waterHeight(p - vec2(e, 0.0), t);
            float hz = waterHeight(p + vec2(0.0, e), t) - waterHeight(p - vec2(0.0, e), t);
            // Micro-rides pour le détail
            hx += sin(p.x * 31.0 + p.y * 7.0 + t * 3.1) * 0.0007;
            hz += sin(p.y * 27.0 - p.x * 11.0 - t * 2.7) * 0.0007;
            vec3 n = normalize(vec3(-hx / (2.0 * e), 1.0, -hz / (2.0 * e)));
            vec3 V = normalize(cameraPosition - vWorld);
            bool fromBelow = cameraPosition.y < vWorld.y;
            vec3 nn = fromBelow ? -n : n;
            float cosT = clamp(dot(V, nn), 0.0, 1.0);

            // Reflet de l'intérieur : alternance de zones sombres et claires selon la pente des vagues
            float ripple = clamp((n.x * 0.7 + n.z * 0.5) * 18.0, -1.0, 1.0);
            vec3 refl = mix(vec3(0.60, 0.66, 0.75), vec3(0.92, 0.94, 0.97), 0.55 + 0.45 * ripple);
            refl += pow(max(ripple, 0.0), 6.0) * 0.22; // scintillement
            vec3 sky = vec3(0.97, 0.98, 1.0);
            float window = smoothstep(0.60, 0.72, cosT);
            vec3 col = mix(refl, sky, window);
            // Au loin, la surface se fond dans l'eau (même distance que le brouillard de la scène)
            // Là où le faisceau entre dans l'eau, la surface s'illumine (halo vu par en dessous)
            vec2 toSun = vWorld.xz - uHaloOrigin.xz;
            float sunSpot = exp(-dot(toSun, toSun) / (uHaloR0 * uHaloR0 * 1.6));
            col += vec3(1.0, 0.98, 0.94) * sunSpot * (0.35 + 0.25 * max(ripple, 0.0));
            col = mix(col, vec3(0.80, 0.84, 0.89), smoothstep(9.0, 17.0, length(cameraPosition - vWorld)));
            float alpha = fromBelow ? 0.72 : 0.3;
            if (!fromBelow) col = mix(vec3(0.86, 0.90, 0.95), sky, 1.0 - cosT);
            gl_FragColor = vec4(col, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    []
  );
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material]
  );

  return (
    <>
      <mesh geometry={geometry} material={material} position={[0, TANK.surfaceY, (back + front) / 2]} renderOrder={2} />
      {/* Ligne d'eau sur la vitre avant : un trait sombre (ménisque) surmonté d'un liseré clair */}
      <mesh position={[0, TANK.surfaceY - 0.004, front]} renderOrder={3}>
        <planeGeometry args={[14, 0.014]} />
        <meshBasicMaterial color="#76818f" transparent opacity={0.55} depthWrite={false} />
      </mesh>
      <mesh position={[0, TANK.surfaceY + 0.008, front]} renderOrder={3}>
        <planeGeometry args={[14, 0.006]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.6} depthWrite={false} />
      </mesh>
    </>
  );
};

/** Décor : fond (eau et air) et surface de l'eau. */
const Tank: React.FC = () => {
  // Fond : dégradé sous l'eau (plus sombre en profondeur), et au-dessus de la ligne d'eau
  // l'air, plus clair, séparé par une démarcation nette comme sur la vidéo.
  const wallY = 0.3;
  const backWall = useMemo(() => {
    const g = new THREE.PlaneGeometry(16, 7, 1, 140);
    const p = g.attributes.position;
    const colors: number[] = [];
    const deep = new THREE.Color('#7d90aa');
    const shallow = new THREE.Color('#bfcbdc');
    const air = new THREE.Color('#f1f3f6');
    const c = new THREE.Color();
    // La surface de l'eau rejoint le mur à sa hauteur (en coordonnées locales du mur)
    const waterline = TANK.surfaceY - wallY;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y > waterline) c.copy(air);
      else c.copy(deep).lerp(shallow, THREE.MathUtils.smoothstep(y, -3.5, waterline));
      colors.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return g;
  }, []);

  // Une seule horloge pour toute l'eau (vagues, ligne d'eau, caustiques)
  useFrame(({ clock }) => {
    waterUniforms.uWaterTime.value = clock.elapsedTime;
  });

  return (
    <>
      <color attach="background" args={[WATER_COLOR]} />
      <fog attach="fog" args={[WATER_COLOR, 9, 17]} />
      <mesh geometry={backWall} position={[0, wallY, TANK.minZ - 1.2]}>
        <meshBasicMaterial vertexColors />
      </mesh>
      <WaterSurface />
    </>
  );
};

/**
 * Particules en suspension qui dérivent lentement : elles donnent la sensation de volume d'eau.
 * Comme dans la réalité, elles s'illuminent quand elles traversent le faisceau de lumière
 * (même fonction `haloAmount` que les matériaux) et restent sombres et discrètes en dehors.
 * Le mouvement est calculé dans le shader (GPU) : aucun coût côté JavaScript par particule.
 */
const MOTE_COUNT = 260;
const WaterAmbience: React.FC = () => {
  const motes = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(MOTE_COUNT * 3);
    const seed = new Float32Array(MOTE_COUNT);
    for (let i = 0; i < MOTE_COUNT; i++) {
      pos[i * 3] = rand(TANK.minX, TANK.maxX);
      pos[i * 3 + 1] = rand(TANK.sandY, TANK.surfaceY);
      pos[i * 3 + 2] = rand(TANK.minZ - 0.5, TANK.maxZ + 0.6);
      seed[i] = Math.random();
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    return g;
  }, []);

  const moteMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { ...waterUniforms, uPixelRatio: { value: 1 } },
        vertexShader: `
          ${WATER_GLSL}
          uniform float uPixelRatio;
          attribute float aSeed;
          varying float vAlpha;
          void main() {
            vec3 p = position;
            float uTime = uWaterTime;
            // Montée très lente en boucle + petit tourbillon propre à chaque particule
            float h = ${(TANK.surfaceY - TANK.sandY).toFixed(2)};
            p.y = ${TANK.sandY.toFixed(2)} + mod(p.y - ${TANK.sandY.toFixed(2)} + uTime * (0.015 + aSeed * 0.03), h);
            p.x += sin(uTime * 0.3 + aSeed * 40.0) * 0.12;
            p.z += cos(uTime * 0.25 + aSeed * 30.0) * 0.08;
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * mv;
            float lit = haloAmount((modelMatrix * vec4(p, 1.0)).xyz);
            gl_PointSize = (1.2 + aSeed * 2.4) * (0.8 + lit * 0.5) * uPixelRatio * (6.0 / -mv.z);
            // Disparaît en douceur près du fond et de la surface
            float edge = smoothstep(0.0, 0.3, p.y - ${TANK.sandY.toFixed(2)}) * smoothstep(0.0, 0.25, ${TANK.surfaceY.toFixed(2)} - p.y);
            // Scintillement quand une particule tourne dans la lumière
            float glint = 0.75 + 0.25 * sin(uTime * (1.0 + aSeed * 2.0) + aSeed * 50.0);
            vAlpha = edge * (0.12 + aSeed * 0.18 + lit * (0.35 + aSeed * 0.35) * glint);
          }
        `,
        fragmentShader: `
          varying float vAlpha;
          void main() {
            float d = length(gl_PointCoord - 0.5);
            gl_FragColor = vec4(1.0, 0.99, 0.96, vAlpha * smoothstep(0.5, 0.1, d));
          }
        `,
        transparent: true,
        depthWrite: false,
      }),
    []
  );

  useEffect(
    () => () => {
      motes.dispose();
      moteMaterial.dispose();
    },
    [motes, moteMaterial]
  );

  useFrame(({ gl }) => {
    moteMaterial.uniforms.uPixelRatio.value = gl.getPixelRatio();
  });

  return <points geometry={motes} material={moteMaterial} />;
};

/**
 * Sol invisible qui ne fait que recevoir les ombres (ShadowMaterial) : le sable est retiré,
 * mais la statue et les poissons gardent leurs ombres portées, qui ancrent la scène.
 */
const ShadowFloor: React.FC = () => (
  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, TANK.sandY, (TANK.minZ + TANK.maxZ) / 2]} receiveShadow>
    <planeGeometry args={[14, 5]} />
    {/* depthWrite false : le sol invisible ne doit pas masquer la lueur du fond derrière lui */}
    <shadowMaterial transparent opacity={0.24} color="#26324a" depthWrite={false} />
  </mesh>
);

/** Poissons, billes et rides : toute la simulation. */
const Simulation: React.FC<{
  colorRef: React.MutableRefObject<Primary>;
  controllerRef: React.MutableRefObject<AquariumController | null>;
  view: React.MutableRefObject<ViewFrame>;
  reducedMotion: boolean;
}> = ({ colorRef, controllerRef, view, reducedMotion }) => {
  const fish = useMemo<FishState[]>(
    () =>
      Array.from({ length: FISH_COUNT }, (_, i) => {
        const start = { centerX: VIEW.x, halfWidth: 2.4 };
        const yaw = Math.random() < 0.5 ? rand(-0.4, 0.4) : Math.PI + rand(-0.4, 0.4);
        return {
          handle: null,
          scale: 0.62 + ((i * 7) % 5) * 0.05,
          pos: randomSwimPoint(new THREE.Vector3(), start),
          heading: new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)),
          speed: rand(0.2, 0.35),
          yaw,
          yawRate: 0,
          roll: 0,
          target: randomSwimPoint(new THREE.Vector3(), start),
          retargetAt: rand(2, 6),
          chase: -1,
          pigments: new Set<Primary>(),
          targetColor: new THREE.Color(fishColorFor(new Set())),
          phase: Math.random() * Math.PI * 2,
          rhythm: Math.random() * Math.PI * 2,
        };
      }),
    []
  );

  const balls = useMemo<BallSlot[]>(
    () =>
      Array.from({ length: MAX_BALLS }, () => ({
        active: false,
        resting: false,
        inWater: false,
        color: 'red' as Primary,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        bornAt: 0,
        seed: Math.random() * 10,
        mesh: null,
      })),
    []
  );

  const ripples = useMemo<RippleSlot[]>(
    () => Array.from({ length: RIPPLE_POOL }, () => ({ active: false, age: 0, mesh: null })),
    []
  );

  // Un callback stable par poisson pour récupérer ses objets Three.js
  const registerFish = useMemo(
    () => fish.map((f) => (handle: FishHandle) => {
      f.handle = handle;
    }),
    [fish]
  );

  const clockRef = useRef(0);

  const spawnRipple = useCallback(
    (x: number, z: number) => {
      const slot = ripples.find((r) => !r.active) ?? ripples.reduce((a, b) => (a.age > b.age ? a : b));
      slot.active = true;
      slot.age = 0;
      if (slot.mesh) {
        slot.mesh.position.set(x, TANK.surfaceY - 0.02, z);
        slot.mesh.visible = true;
      }
    },
    [ripples]
  );

  const drop = useCallback(
    (x: number | null) => {
      const free = balls.find((b) => !b.active);
      const slot = free ?? balls.reduce((a, b) => (a.bornAt < b.bornAt ? a : b));
      const index = balls.indexOf(slot);
      fish.forEach((f) => {
        if (f.chase === index) f.chase = -1;
      });
      // Au hasard : seulement dans la partie visible de l'aquarium (plus étroite sur mobile)
      const { centerX, halfWidth } = view.current;
      const spread = Math.max(0.5, halfWidth - 0.5);
      const px = x === null ? centerX + rand(-spread, spread) : THREE.MathUtils.clamp(x, TANK.minX + 0.3, TANK.maxX - 0.3);
      slot.active = true;
      slot.resting = false;
      slot.inWater = false;
      slot.color = colorRef.current;
      slot.pos.set(px, TANK.surfaceY + 0.55, rand(-0.4, 0.7));
      slot.vel.set(0, -2.2, 0);
      slot.bornAt = clockRef.current;
      if (slot.mesh) {
        (slot.mesh.material as THREE.MeshStandardMaterial).color.set(BALL_COLORS[slot.color]);
        slot.mesh.position.copy(slot.pos);
        slot.mesh.visible = true;
      }
    },
    [balls, fish, colorRef, view]
  );

  useEffect(() => {
    controllerRef.current = { drop };
    return () => {
      controllerRef.current = null;
    };
  }, [controllerRef, drop]);

  // Objets temporaires réutilisés à chaque image (évite de créer des objets en boucle)
  const tmp = useMemo(
    () => ({
      desired: new THREE.Vector3(),
      away: new THREE.Vector3(),
      head: new THREE.Vector3(),
      axis: new THREE.Vector3(),
      euler: new THREE.Euler(0, 0, 0, 'YZX'),
    }),
    []
  );

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.elapsedTime;
    clockRef.current = t;
    const pace = reducedMotion ? 0.55 : 1;
    // Zone de nage = partie visible, avec une marge pour que les poissons ne sortent pas du cadre
    const swimView: ViewFrame = { centerX: view.current.centerX, halfWidth: Math.max(1, view.current.halfWidth - 0.55) };

    // 1. Billes : chute dans l'air, ralentissement dans l'eau, repos sur le sable
    balls.forEach((b) => {
      if (!b.active || b.resting) return;
      if (!b.inWater) {
        b.vel.y -= 9.8 * dt;
        if (b.pos.y <= TANK.surfaceY) {
          b.inWater = true;
          b.vel.y *= 0.3; // l'eau freine l'entrée
          spawnRipple(b.pos.x, b.pos.z);
        }
      } else {
        b.vel.y += (-0.7 - b.vel.y) * Math.min(1, 2.2 * dt); // vitesse limite dans l'eau
        b.vel.x = Math.sin(t * 2.4 + b.seed) * 0.08;
      }
      b.pos.addScaledVector(b.vel, dt);
      // La bille glisse sur le buste au lieu de le traverser
      if (b.pos.y < BUST.topY) {
        const bx = b.pos.x - BUST.x;
        const bz = b.pos.z - BUST.z;
        const br = Math.hypot(bx, bz);
        const minR = BUST.radius + BALL_RADIUS;
        if (br < minR) {
          const nx = br > 0.01 ? bx / br : 0;
          const nz = br > 0.01 ? bz / br : 1;
          b.pos.x = BUST.x + nx * minR;
          b.pos.z = BUST.z + nz * minR;
        }
      }
      if (b.pos.y <= TANK.sandY + BALL_RADIUS) {
        b.pos.y = TANK.sandY + BALL_RADIUS;
        b.vel.set(0, 0, 0);
        b.resting = true;
      }
      b.mesh?.position.copy(b.pos);
    });

    // 2. Chaque bille dans l'eau attire le poisson libre le plus proche
    balls.forEach((b, bi) => {
      if (!b.active || !b.inWater || fish.some((f) => f.chase === bi)) return;
      let best: FishState | null = null;
      let bestDist = 4.5;
      fish.forEach((f) => {
        if (f.chase !== -1) return;
        const d = f.pos.distanceTo(b.pos);
        if (d < bestDist) {
          bestDist = d;
          best = f;
        }
      });
      if (best) (best as FishState).chase = bi;
    });

    // 3. Nage des poissons
    // Modèle « cap + vitesse » : on calcule une direction souhaitée, puis le poisson tourne vers elle
    // avec une vitesse de virage limitée (comme un vrai poisson), et avance toujours tête la première.
    const minX = swimView.centerX - swimView.halfWidth;
    const maxX = swimView.centerX + swimView.halfWidth;
    fish.forEach((f, fi) => {
      if (!f.handle) return;
      const chasing = f.chase !== -1 && balls[f.chase].active ? balls[f.chase] : null;
      if (!chasing) f.chase = -1;

      if (chasing) {
        f.target.copy(chasing.pos);
      } else if (t > f.retargetAt || f.pos.distanceTo(f.target) < 0.5) {
        randomSwimPoint(f.target, swimView);
        f.retargetAt = t + rand(5, 11);
      }

      // a. Direction souhaitée : vers la cible…
      tmp.desired.copy(f.target).sub(f.pos);
      const dist = tmp.desired.length();
      tmp.desired.divideScalar(dist || 1);

      // …en évitant doucement les bords (zone visible, sable, surface, vitre)
      const edge = (v: number, lo: number, hi: number, margin: number) =>
        v < lo + margin ? Math.min(1, (lo + margin - v) / margin) : v > hi - margin ? -Math.min(1, (v - (hi - margin)) / margin) : 0;
      tmp.desired.x += edge(f.pos.x, minX, maxX, 0.6) * 1.5;
      // (en chasse, le poisson a le droit de descendre jusqu'au sable pour attraper la bille)
      if (!chasing) tmp.desired.y += edge(f.pos.y, SWIM.minY, SWIM.maxY, 0.35) * 1.5;
      tmp.desired.z += edge(f.pos.z, TANK.minZ, TANK.maxZ, 0.35) * 1.5;

      // …en contournant la statue (cylindre vertical approximatif)
      const dx = f.pos.x - BUST.x;
      const dz = f.pos.z - BUST.z;
      const r = Math.hypot(dx, dz);
      if (r < BUST.radius + 0.45 && f.pos.y < BUST.topY) {
        const k = ((BUST.radius + 0.45 - r) / 0.45) * 2.2;
        tmp.desired.x += (dx / (r || 1)) * k;
        tmp.desired.z += (dz / (r || 1)) * k;
      }

      // …et sans se rentrer dedans entre poissons
      fish.forEach((o, oi) => {
        if (oi === fi) return;
        const d = f.pos.distanceTo(o.pos);
        if (d > 0 && d < 0.7) tmp.desired.addScaledVector(tmp.away.copy(f.pos).sub(o.pos).divideScalar(d), (0.7 - d) / 0.7);
      });

      // Les poissons nagent surtout à l'horizontale : on limite la pente
      if (!chasing) tmp.desired.y = THREE.MathUtils.clamp(tmp.desired.y, -0.45, 0.45);
      if (tmp.desired.lengthSq() < 1e-6) tmp.desired.copy(f.heading);
      tmp.desired.normalize();

      // b. Virage progressif vers la direction souhaitée (rotation autour de l'axe heading × desired)
      const angle = f.heading.angleTo(tmp.desired);
      if (angle > 1e-4) {
        tmp.axis.crossVectors(f.heading, tmp.desired);
        if (tmp.axis.lengthSq() < 1e-8) tmp.axis.set(0, 1, 0);
        const turnRate = (chasing ? 2.4 : 1.05) * pace;
        f.heading.applyAxisAngle(tmp.axis.normalize(), Math.min(angle, turnRate * dt)).normalize();
      }
      // Pente maximale (≈ 17° en balade, ≈ 37° en chasse) : un poisson ne se cabre jamais à la verticale
      const MAX_SLOPE = chasing ? 0.6 : 0.3;
      if (Math.abs(f.heading.y) > MAX_SLOPE) {
        const up = Math.sign(f.heading.y);
        const flat = Math.hypot(f.heading.x, f.heading.z);
        if (flat < 1e-3) f.heading.set(Math.cos(f.yaw), 0, -Math.sin(f.yaw));
        else f.heading.set(f.heading.x / flat, 0, f.heading.z / flat);
        f.heading.multiplyScalar(Math.sqrt(1 - MAX_SLOPE * MAX_SLOPE));
        f.heading.y = up * MAX_SLOPE;
      }

      // c. Vitesse : en balade, alternance « coups de queue / glisse » ; en chasse, sprint qui ralentit à l'arrivée
      const pulse = 0.5 + 0.5 * Math.sin(t * 0.8 + f.rhythm);
      const cruise = 0.26 * (0.55 + 0.9 * pulse * pulse);
      const targetSpeed = (chasing ? 1.05 * THREE.MathUtils.clamp(dist / 0.7, 0.35, 1) : cruise) * pace;
      f.speed += (targetSpeed - f.speed) * (1 - Math.exp(-(chasing ? 3 : 1.2) * dt));
      f.pos.addScaledVector(f.heading, f.speed * dt);

      // Garde-fous : dans l'aquarium et jamais dans la statue
      f.pos.x = THREE.MathUtils.clamp(f.pos.x, TANK.minX + 0.4, TANK.maxX - 0.4);
      f.pos.y = THREE.MathUtils.clamp(f.pos.y, TANK.sandY + 0.14, TANK.surfaceY - 0.2);
      f.pos.z = THREE.MathUtils.clamp(f.pos.z, TANK.minZ, TANK.maxZ + 0.3);
      const rr = Math.hypot(f.pos.x - BUST.x, f.pos.z - BUST.z);
      if (rr < BUST.radius - 0.1 && f.pos.y < BUST.topY - 0.1) {
        const k = (BUST.radius - 0.1) / (rr || 1);
        f.pos.x = BUST.x + (f.pos.x - BUST.x) * k;
        f.pos.z = BUST.z + (rr > 0.01 ? (f.pos.z - BUST.z) * k : BUST.radius);
      }

      // d. Orientation : lacet (gauche/droite), tangage (haut/bas) et roulis (inclinaison dans les virages)
      const yaw = Math.atan2(-f.heading.z, f.heading.x);
      let dYaw = yaw - f.yaw;
      if (dYaw > Math.PI) dYaw -= Math.PI * 2;
      if (dYaw < -Math.PI) dYaw += Math.PI * 2;
      f.yaw = yaw;
      f.yawRate += (dYaw / Math.max(dt, 1e-4) - f.yawRate) * (1 - Math.exp(-6 * dt));
      f.roll += (THREE.MathUtils.clamp(-f.yawRate * 0.18, -0.28, 0.28) - f.roll) * (1 - Math.exp(-3 * dt));
      const pitch = Math.asin(THREE.MathUtils.clamp(f.heading.y, -1, 1));
      tmp.euler.set(f.roll, yaw, pitch);

      // Avaler la bille quand la bouche la touche
      if (chasing) {
        tmp.head.copy(f.pos).addScaledVector(f.heading, 0.45 * f.scale);
        if (tmp.head.distanceTo(chasing.pos) < 0.28 || f.pos.distanceTo(chasing.pos) < 0.22) {
          f.pigments.add(chasing.color);
          if (f.pigments.size >= PRIMARIES.length) f.pigments.clear();
          f.targetColor.set(fishColorFor(f.pigments));
          chasing.active = false;
          if (chasing.mesh) chasing.mesh.visible = false;
          f.chase = -1;
          f.retargetAt = t + rand(1, 3);
          randomSwimPoint(f.target, swimView);
        }
      }

      // e. Ondulation du corps : fréquence et amplitude des battements suivent la vitesse,
      // et le corps se courbe en « C » dans les virages
      const effort = THREE.MathUtils.clamp(f.speed / 0.9, 0, 1);
      f.phase += dt * Math.PI * 2 * (0.75 + effort * 2.4 + Math.abs(f.yawRate) * 0.25);
      const amp = THREE.MathUtils.clamp(0.045 + effort * 0.06 + Math.abs(f.yawRate) * 0.025, 0.04, 0.13);
      f.handle.swimAmp.value += (amp - f.handle.swimAmp.value) * (1 - Math.exp(-4 * dt));
      // (signe positif : le modèle est retourné d'un demi-tour, son axe latéral est inversé)
      f.handle.swimBend.value = THREE.MathUtils.clamp(f.yawRate * 0.07, -0.14, 0.14);
      f.handle.swimPhase.value = f.phase;

      // Application aux objets 3D
      f.handle.group.position.copy(f.pos);
      f.handle.group.quaternion.setFromEuler(tmp.euler);
      f.handle.material.color.lerp(f.targetColor, 1 - Math.exp(-3 * dt));
    });

    // 4. Rides à la surface
    ripples.forEach((r) => {
      if (!r.active || !r.mesh) return;
      r.age += dt;
      const life = r.age / 1.6;
      if (life >= 1) {
        r.active = false;
        r.mesh.visible = false;
        return;
      }
      r.mesh.scale.setScalar(0.25 + life * 1.6);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - life);
    });
  });

  const onPointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    drop(e.point.x);
  };

  return (
    <>
      {fish.map((f, i) => (
        <Fish
          key={i}
          scale={f.scale}
          modelIndex={i % FISH_MODEL_URLS.length}
          onReady={registerFish[i]}
        />
      ))}

      {balls.map((b, i) => (
        <mesh
          key={`ball-${i}`}
          visible={false}
          ref={(m) => {
            b.mesh = m;
            if (m) addToObjectLayer(m);
          }}
        >
          <sphereGeometry args={[BALL_RADIUS, 24, 16]} />
          <meshStandardMaterial color={BALL_COLORS.red} roughness={0.35} />
        </mesh>
      ))}

      {ripples.map((r, i) => (
        <mesh
          key={`ripple-${i}`}
          visible={false}
          rotation={[-Math.PI / 2, 0, 0]}
          ref={(m) => {
            r.mesh = m;
          }}
        >
          <ringGeometry args={[0.32, 0.36, 48]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
      ))}

      {/* Surface cliquable invisible devant l'aquarium : un clic lâche une bille à cet endroit */}
      <mesh position={[0, (TANK.sandY + TANK.surfaceY) / 2 + 0.3, TANK.maxZ + 0.1]} onPointerDown={onPointerDown}>
        <planeGeometry args={[TANK.maxX - TANK.minX + 1, TANK.surfaceY - TANK.sandY + 1.4]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </>
  );
};

/**
 * Lumière zénithale : le soleil qui traverse la surface, en haut à gauche de la statue. Venant de biais
 * (lumière rasante), elle sculpte les volumes : ombres des bras sur les corps, plis du drapé.
 * C'est la seule qui projette des ombres (une ombre coûte un rendu supplémentaire de la scène).
 * La « caméra d'ombre » est un cadre orthographique serré autour de l'aquarium : plus il est petit,
 * plus l'ombre est nette pour une même résolution de texture.
 */
const TopLight: React.FC = () => {
  const lightRef = useRef<THREE.DirectionalLight>(null);
  const isMobile = useMemo(() => window.matchMedia('(max-width: 767px)').matches, []);
  useEffect(() => {
    const light = lightRef.current;
    if (!light) return;
    light.target.position.copy(HALO.lightTo);
    light.target.updateMatrixWorld();
    const cam = light.shadow.camera;
    cam.left = -4.2;
    cam.right = 4.2;
    cam.top = 3.2;
    cam.bottom = -3.2;
    cam.near = 1;
    cam.far = 16;
    cam.updateProjectionMatrix();
    light.shadow.bias = -0.0004;
    light.shadow.normalBias = 0.025; // évite l'« acné » d'ombre sur la surface scannée de la statue
    light.shadow.radius = 5; // bords d'ombre adoucis, comme sous l'eau
  }, []);
  return (
    <directionalLight
      ref={lightRef}
      position={HALO.lightFrom}
      intensity={3.2}
      color="#fff6e8"
      castShadow
      // Ombre figée (calculée une fois, voir WaterTouch) et en 1024 : la statue est immobile
      shadow-mapSize={isMobile ? [512, 512] : [1024, 1024]}
    />
  );
};

/**
 * Reflets : une carte d'environnement générée en code (une « pièce » virtuelle éclairée),
 * convertie par PMREM en reflets flous selon la rugosité. Tous les matériaux standard en profitent :
 * le marbre et les poissons gagnent des reflets doux, sans aucun fichier à télécharger.
 */
const SceneEnvironment: React.FC = () => {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const envMap = pmrem.fromScene(room, 0.04).texture;
    scene.environment = envMap;
    scene.environmentIntensity = 0.3; // reflets doux sur le marbre poli
    return () => {
      scene.environment = null;
      envMap.dispose();
      pmrem.dispose();
      room.traverse((object) => {
        if (object instanceof THREE.Mesh) object.geometry.dispose();
      });
    };
  }, [gl, scene]);
  return null;
};

const LABELS = {
  fr: {
    colors: 'Couleur de la bille',
    names: { red: 'Bille rouge', yellow: 'Bille jaune', blue: 'Bille bleue' },
    canvas: 'Aquarium 3D interactif : un buste en marbre entouré de poissons blancs qui prennent la couleur des billes qu’ils attrapent.',
  },
  en: {
    colors: 'Ball colour',
    names: { red: 'Red ball', yellow: 'Yellow ball', blue: 'Blue ball' },
    canvas: 'Interactive 3D aquarium: a marble bust surrounded by white fish that take on the colour of the balls they catch.',
  },
} as const;

export const AquariumScene: React.FC<{ lang: Language }> = ({ lang }) => {
  const t = LABELS[lang === 'fr' ? 'fr' : 'en'];
  const wrapRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<AquariumController | null>(null);
  const colorRef = useRef<Primary>('red');
  const view = useRef<ViewFrame>({ centerX: VIEW.x, halfWidth: (TANK.maxX - TANK.minX) / 2 });
  const [color, setColor] = useState<Primary>('red');
  const [visible, setVisible] = useState(true);
  const [reducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  // Résolution adaptative : on part de la pleine densité de l'écran (plafonnée à 2, comme un Retina),
  // et PerformanceMonitor ne la baisse que si l'appareil peine vraiment (sous 45 images/s pendant
  // plusieurs secondes), par pas de 0,25 et jamais sous 1,25 : l'image reste nette.
  const maxDpr = Math.min(window.devicePixelRatio || 1, 2);
  const minDpr = Math.min(maxDpr, 1.25);
  const [dpr, setDpr] = useState(maxDpr);

  useEffect(() => {
    colorRef.current = color;
  }, [color]);

  // Le rendu s'arrête quand l'aquarium sort de l'écran
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={wrapRef} className="relative h-full w-full overflow-hidden bg-[#a9b8cc]">
      <Canvas
        frameloop={visible ? 'always' : 'never'}
        dpr={dpr}
        camera={{ position: [0, 0.2, 9], fov: 30 }}
        // Exposition légèrement réduite : des tons moyens plus riches et des blancs qui ne « brûlent » pas.
        // Antialiasing (MSAA) seulement sous 2× : sur un écran Retina les pixels sont déjà assez fins
        // pour que les bords restent lisses, et sans MSAA chaque image coûte presque deux fois moins.
        gl={{ antialias: maxDpr < 2, toneMappingExposure: 0.92, powerPreference: 'high-performance' }}
        shadows="percentage"
        style={{ cursor: 'crosshair' }}
        aria-label={t.canvas}
        role="img"
      >
        <PerformanceMonitor
          // La résolution ne fait que baisser (si < 45 img/s pendant ~2,5 s), jamais remonter : pas
          // d'oscillation net / flou. Avant, le « mode de secours » de drei se déclenchait même à 60 img/s
          // (chaque « je pourrais monter » comptait comme un changement) et passait l'image à 0,75.
          bounds={() => [45, Infinity]}
          onDecline={() => setDpr((d) => Math.max(minDpr, +(d - 0.25).toFixed(2)))}
        />
        <CameraRig view={view} reducedMotion={reducedMotion} />
        {/* Éclairage « studio » : une lumière principale venant d'en haut à gauche, un contre-jour froid
            derrière la statue pour détacher sa silhouette, et un remplissage doux. */}
        <SceneEnvironment />
        <ambientLight intensity={0.12} />
        <hemisphereLight args={['#ffffff', '#8f9bb0', 0.55]} />
        <TopLight />
        <directionalLight position={[3.5, 3, -4]} intensity={0.55} color="#dbe8ff" />
        <directionalLight position={[4, 0.5, 4]} intensity={0.18} color="#e8eef8" />
        <Tank />
        <ShadowFloor />
        <LightHalo />
        {/* Toucher l'eau : ondes au survol, même effet que les images du site Elora */}
        <WaterTouch enabled={!reducedMotion} />
        <WaterAmbience />
        <MarbleBust />
        <Simulation colorRef={colorRef} controllerRef={controllerRef} view={view} reducedMotion={reducedMotion} />
      </Canvas>

      {/* Vignettage : assombrit légèrement les bords pour concentrer le regard sur la statue */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ background: 'radial-gradient(ellipse 75% 70% at 55% 48%, transparent 55%, rgba(40,52,74,0.38) 100%)' }}
      />

      {/* Choix de la couleur, sans texte : en bas au centre, au-dessus des boutons flottants du site sur mobile */}
      <div
        role="radiogroup"
        aria-label={t.colors}
        className="absolute bottom-24 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-white/70 p-1 shadow-sm backdrop-blur sm:bottom-6"
      >
          {PRIMARIES.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={color === c}
              aria-label={t.names[c]}
              onClick={() => setColor(c)}
              className={`flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
                color === c ? 'bg-zinc-950/10' : 'hover:bg-zinc-950/5'
              }`}
            >
              <span
                className={`block rounded-full transition-transform ${color === c ? 'h-7 w-7 scale-100' : 'h-6 w-6 scale-90'}`}
                style={{ backgroundColor: BALL_COLORS[c] }}
              />
            </button>
          ))}
      </div>
    </div>
  );
};

export default AquariumScene;
