import React, { useMemo } from 'react';
import * as THREE from 'three';
import { ROOM, STATUE } from './flockConfig';

/**
 * Ombres de contact (« occlusion ambiante ») : là où deux surfaces se rejoignent, la lumière entre mal
 * et il se forme un léger assombrissement — au pied des murs, dans les angles, autour du socle.
 * Le moteur ne le calcule pas tout seul : on le pose avec de fins dégradés transparents.
 */
const AO_COLOR = new THREE.Color('#1b2944');

const GRADIENT_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Dégradé : opaque côté jonction (t = 0), transparent à l'opposé ; courbe douce, comme une vraie pénombre
const GRADIENT_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform int uAxis; // 0 : jonction en bas (v = 0) ; 1 : à gauche (u = 0) ; 2 : à droite (u = 1)
  varying vec2 vUv;
  void main() {
    float t = uAxis == 0 ? vUv.y : uAxis == 1 ? vUv.x : 1.0 - vUv.x;
    float a = pow(1.0 - t, 2.4) * uOpacity;
    gl_FragColor = vec4(uColor, a);
  }
`;

// Autour du socle : pénombre qui s'éloigne de ses bords (distance à un rectangle)
const PLINTH_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform vec2 uHalf;   // demi-taille du socle
  uniform vec2 uExtent; // demi-taille du dégradé
  uniform float uSpread;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * 2.0 * uExtent;
    vec2 q = abs(p) - uHalf;
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
    float a = pow(1.0 - smoothstep(0.0, uSpread, d), 2.0) * uOpacity;
    gl_FragColor = vec4(uColor, a);
  }
`;

const useAOMaterial = (fragment: string, uniforms: Record<string, THREE.IUniform>, side: THREE.Side) =>
  useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uColor: { value: AO_COLOR }, ...uniforms },
        vertexShader: GRADIENT_VERTEX,
        fragmentShader: fragment,
        transparent: true,
        depthWrite: false,
        side,
        // Dessiné juste « devant » la surface sur laquelle il est posé (évite le scintillement)
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

/** Une bande de dégradé (axe : où se trouve la jonction). */
const AOStrip: React.FC<{
  size: [number, number];
  position: [number, number, number];
  rotation?: [number, number, number];
  axis?: 0 | 1 | 2;
  opacity: number;
}> = ({ size, position, rotation = [0, 0, 0], axis = 0, opacity }) => {
  const material = useAOMaterial(GRADIENT_FRAGMENT, { uOpacity: { value: opacity }, uAxis: { value: axis } }, THREE.FrontSide);
  return (
    <mesh position={position} rotation={rotation} material={material} renderOrder={1}>
      <planeGeometry args={size} />
    </mesh>
  );
};

export const RoomContactShading: React.FC = () => {
  const { cornerX, backZ, length, height, floorY: y0 } = ROOM;
  const band = 0.9; // largeur de la pénombre au pied des murs
  const corner = 0.8; // largeur dans l'angle vertical
  const e = 0.004; // décollement de la surface
  const alongBack = cornerX + length / 2; // milieu du mur du fond
  const alongLeft = backZ + length / 2; // milieu du mur de gauche

  return (
    <group>
      {/* Pied des murs, côté mur (jonction en bas) */}
      <AOStrip size={[length, band]} position={[alongBack, y0 + band / 2, backZ + e]} opacity={0.3} />
      <AOStrip size={[length, band]} position={[cornerX + e, y0 + band / 2, alongLeft]} rotation={[0, Math.PI / 2, 0]} opacity={0.3} />

      {/* Pied des murs, côté sol (le dégradé part du mur vers la pièce) */}
      <AOStrip size={[length, band]} position={[alongBack, y0 + e, backZ + band / 2]} rotation={[-Math.PI / 2, 0, Math.PI]} opacity={0.26} />
      <AOStrip size={[length, band]} position={[cornerX + band / 2, y0 + e, alongLeft]} rotation={[-Math.PI / 2, 0, -Math.PI / 2]} opacity={0.26} />

      {/* Angle vertical entre les deux murs (un dégradé sur chacun) */}
      <AOStrip size={[corner, height]} position={[cornerX + corner / 2, y0 + height / 2, backZ + e]} axis={1} opacity={0.22} />
      <AOStrip size={[corner, height]} position={[cornerX + e, y0 + height / 2, backZ + corner / 2]} rotation={[0, Math.PI / 2, 0]} axis={2} opacity={0.22} />
    </group>
  );
};

/** Pénombre au sol tout autour du socle : la statue « pèse » sur le sol. */
export const PlinthContactShading: React.FC<{ width: number; depth: number }> = ({ width, depth }) => {
  const spread = 0.55;
  const extent: [number, number] = [width / 2 + spread, depth / 2 + spread];
  const material = useAOMaterial(
    PLINTH_FRAGMENT,
    {
      uOpacity: { value: 0.55 },
      uHalf: { value: new THREE.Vector2(width / 2, depth / 2) },
      uExtent: { value: new THREE.Vector2(...extent) },
      uSpread: { value: spread },
    },
    THREE.FrontSide
  );
  return (
    <mesh position={[0, STATUE.floorY + 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]} material={material} renderOrder={1}>
      <planeGeometry args={[extent[0] * 2, extent[1] * 2]} />
    </mesh>
  );
};
