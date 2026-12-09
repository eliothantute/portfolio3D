import React, { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { CORE_RADIUS } from './karmaConfig';
import { GALAXY_RADIUS } from './Galaxy';
import type { KarmaEngine } from './KarmaEngine';

/** Durée du voyage d'arrivée (s) */
const INTRO_DURATION = 7.5;
/**
 * Point de départ du voyage (coordonnées sphériques autour du cœur) : loin au-dessus de la galaxie,
 * qu'on voit entière. `phi` est l'angle depuis la verticale.
 */
export const INTRO_START = { radius: 190, phi: THREE.MathUtils.degToRad(36), theta: 0.9 };
/** Vue principale : la galaxie vue en biais (comme l'image du modèle sur Sketchfab), la structure en son cœur */
const END_PHI = THREE.MathUtils.degToRad(60);
const SWEEP = 1.6;
const FOV_START = 55;
export const FOV_END = 35;

export const introStartPosition = () =>
  new THREE.Vector3().setFromSphericalCoords(INTRO_START.radius, INTRO_START.phi, INTRO_START.theta);

const easeInOutCubic = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Distance de la vue principale : la galaxie remplit l'écran (cadrage de l'image Sketchfab) et la
 * structure, au centre, reste bien visible ; si la structure grandit beaucoup, on recule pour la garder entière.
 */
export const landingDistance = (fov: number, aspect: number, networkRadius: number) => {
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(fov / 2));
  const reach = Math.max(GALAXY_RADIUS * 0.22, CORE_RADIUS * 2.6, networkRadius * 0.85);
  return reach / (tanHalf * Math.min(1, aspect) * (aspect < 1 ? 0.62 : 0.45));
};

/**
 * Le voyage d'arrivée : la caméra part au-dessus de la galaxie entière et plonge vers son cœur en
 * spirale. La distance diminue en progression logarithmique (chaque seconde couvre bien moins de
 * chemin que la précédente) : on traverse les étoiles, puis on ralentit pour se poser devant la
 * structure. Un clic accélère l'arrivée.
 */
export const CameraDirector: React.FC<{
  engine: KarmaEngine;
  reducedMotion: boolean;
  /** Sans voyage : on se pose directement (adresse « ?direct », ou animations réduites) */
  instant?: boolean;
  hurry: React.MutableRefObject<boolean>;
  /** En attente (la citation d'ouverture est à l'écran) : le voyage ne part pas encore */
  paused?: boolean;
  /** Appelé à l'arrivée, avec la distance de la vue principale (qui devient le zoom maximum) */
  onLanded: (distance: number) => void;
}> = ({ engine, reducedMotion, instant = false, hurry, paused = false, onLanded }) => {
  const { camera, size } = useThree();
  const progress = useRef(0);
  const done = useRef(false);

  useFrame((_, rawDelta) => {
    if (done.current || paused) return;
    const cam = camera as THREE.PerspectiveCamera;
    const delta = Math.min(rawDelta, 1 / 20);
    const duration = reducedMotion || instant ? 0.001 : INTRO_DURATION;
    progress.current = Math.min(1, progress.current + (delta * (hurry.current ? 5 : 1)) / duration);
    const e = easeInOutCubic(progress.current);

    const end = landingDistance(FOV_END, size.width / Math.max(1, size.height), engine.networkRadius);
    const radius = Math.exp(lerp(Math.log(INTRO_START.radius), Math.log(end), e));
    cam.position.setFromSphericalCoords(radius, lerp(INTRO_START.phi, END_PHI, e), INTRO_START.theta + SWEEP * e);
    cam.fov = lerp(FOV_START, FOV_END, e);
    cam.updateProjectionMatrix();
    cam.lookAt(0, 0, 0);

    if (progress.current >= 1) {
      done.current = true;
      onLanded(cam.position.length());
    }
  });

  return null;
};

/**
 * Les deux plans, qui alternent en coupe franche :
 * - normal : la vue d'arrivée, la structure au premier plan (c'est aussi le zoom maximum) ;
 * - intermédiaire : plus loin, la structure dans le cœur de la galaxie.
 * L'angle change à chaque coupe : orientation tirée au hasard, inclinaison choisie dans une plage
 * (`phi` : angle depuis la verticale, plus petit = plus en surplomb).
 */
const deg = THREE.MathUtils.degToRad;
const VIEWS = [
  { name: 'normal', distance: (base: number) => base, phi: [48, 74] },
  { name: 'intermédiaire', distance: (base: number) => Math.max(base * 2.2, GALAXY_RADIUS * 0.9), phi: [28, 82] },
] as const;
const VIEW_DURATION = 7;
/** Après un geste du visiteur (glisser, zoomer), l'alternance attend ce temps sans geste avant de reprendre */
const IDLE_BEFORE_RESUME = 12;

type ControlsLike = THREE.EventDispatcher<{ start: object; end: object }> & { update?: () => void };

/**
 * Alternance automatique des plans (après l'atterrissage), en coupe franche, comme un montage :
 * toutes les 7 s, la caméra saute vers le plan suivant, sous un angle toujours différent
 * (l'orientation tourne d'un grand angle à chaque coupe, l'inclinaison varie un peu).
 * Entre deux coupes, la rotation lente continue. Dès que le visiteur prend la main, on s'efface.
 */
export const CameraCycle: React.FC<{ enabled: boolean; baseDistance: number }> = ({ enabled, baseDistance }) => {
  const { camera, controls } = useThree();
  const spherical = useRef(new THREE.Spherical());
  // En développement, `?view=1` ouvre sur le plan intermédiaire et y reste, pour le régler
  const forced = import.meta.env.DEV ? Number(new URLSearchParams(window.location.search).get('view')) : NaN;
  const step = useRef(forced > 0 && forced < VIEWS.length ? forced - 1 : 0);
  const viewStart = useRef(forced > 0 && forced < VIEWS.length ? -Infinity : performance.now() / 1000);
  const lastUser = useRef(-Infinity);
  const userActive = useRef(false);

  // Le visiteur fait glisser / zoome : l'alternance se met en pause
  React.useEffect(() => {
    const c = controls as unknown as ControlsLike | null;
    if (!c) return;
    const start = () => {
      userActive.current = true;
      lastUser.current = performance.now() / 1000;
    };
    const end = () => {
      userActive.current = false;
      lastUser.current = performance.now() / 1000;
    };
    c.addEventListener('start', start);
    c.addEventListener('end', end);
    return () => {
      c.removeEventListener('start', start);
      c.removeEventListener('end', end);
    };
  }, [controls]);

  useFrame(() => {
    if (!enabled) return;
    const now = performance.now() / 1000;
    if (userActive.current || now - lastUser.current < IDLE_BEFORE_RESUME) {
      viewStart.current = now;
      return;
    }
    if (now - viewStart.current < VIEW_DURATION || (forced > 0 && viewStart.current > 0)) return;

    // Coupe : plan suivant, nouvel angle
    step.current = (step.current + 1) % VIEWS.length;
    viewStart.current = now;
    const view = VIEWS[step.current];
    const s = spherical.current.setFromVector3(camera.position);
    s.radius = view.distance(baseDistance);
    s.phi = deg(THREE.MathUtils.randFloat(view.phi[0], view.phi[1]));
    // Grand saut d'orientation (70° à 200°), dans un sens ou dans l'autre : jamais deux fois le même angle
    s.theta += deg(70 + Math.random() * 130) * (Math.random() < 0.5 ? -1 : 1);
    camera.position.setFromSpherical(s);
    camera.lookAt(0, 0, 0);
    (controls as unknown as ControlsLike | null)?.update?.();
  });

  return null;
};
