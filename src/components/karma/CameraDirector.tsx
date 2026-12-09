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
export const INTRO_START = { radius: 320, phi: THREE.MathUtils.degToRad(30), theta: 0.9 };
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
  /** Appelé à l'arrivée, avec la distance de la vue principale (qui devient le zoom maximum) */
  onLanded: (distance: number) => void;
}> = ({ engine, reducedMotion, instant = false, hurry, onLanded }) => {
  const { camera, size } = useThree();
  const progress = useRef(0);
  const done = useRef(false);

  useFrame((_, rawDelta) => {
    if (done.current) return;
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
