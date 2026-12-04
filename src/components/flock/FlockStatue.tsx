import React, { useEffect, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { createPolishedMarble } from '../aquarium/marble';
import { AudioSample } from './audioBands';
import { FLOCK_COLORS, STATUE } from './flockConfig';

interface FlockStatueProps {
  audioSampleRef: React.MutableRefObject<AudioSample>;
}

const computeBounds = (root: THREE.Object3D) => {
  root.updateMatrixWorld(true);
  const xs: number[] = [];
  const ys: number[] = [];
  const zs: number[] = [];
  const v = new THREE.Vector3();

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const pos = obj.geometry.attributes.position;
    if (!pos) return;
    const step = Math.max(1, Math.floor(pos.count / 1200));
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
      xs.push(v.x);
      ys.push(v.y);
      zs.push(v.z);
    }
  });

  if (xs.length === 0) {
    return new THREE.Box3(new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 2, 0.5));
  }
  const at = (arr: number[], q: number) => {
    arr.sort((a, b) => a - b);
    return arr[Math.floor(q * (arr.length - 1))];
  };
  return new THREE.Box3(
    new THREE.Vector3(at(xs, 0.002), at(ys, 0.002), at(zs, 0.002)),
    new THREE.Vector3(at(xs, 0.998), at(ys, 0.998), at(zs, 0.998))
  );
};

const RING_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RING_FRAGMENT = `
  uniform float uTime;
  uniform float uBass;
  uniform float uBeat;
  uniform vec3 uColor;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;

    // Ondes acoustiques concentriques qui se propagent vers l'extérieur
    float wavePhase = r * (14.0 - uBass * 3.0) - uTime * (1.8 + uBass * 2.4);
    float ripples = pow(max(0.0, sin(wavePhase)), 6.0);
    float innerMask = smoothstep(0.11, 0.2, r);
    float outerFade = 1.0 - smoothstep(0.32, 1.0, r);
    float intensity = ripples * innerMask * outerFade * (0.14 + uBass * 0.42 + uBeat * 0.35);

    // Halo doux sous le socle
    float coreGlow = (1.0 - smoothstep(0.1, 0.55, r)) * (0.08 + uBass * 0.16);
    gl_FragColor = vec4(uColor, clamp(intensity + coreGlow, 0.0, 0.65));
  }
`;

export const FlockStatue: React.FC<FlockStatueProps> = ({ audioSampleRef }) => {
  const { scene } = useGLTF(STATUE.modelUrl);
  const { gl } = useThree();
  const maxAnisotropy = gl.capabilities.getMaxAnisotropy();
  const haloLightRef = useRef<THREE.PointLight>(null);

  const statue = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.castShadow = true;
      obj.receiveShadow = true;
      const source = Array.isArray(obj.material) ? obj.material[0] : obj.material;
      const marble = createPolishedMarble(source);
      if (marble.map && marble.map.anisotropy < maxAnisotropy) {
        marble.map.anisotropy = maxAnisotropy;
        marble.map.needsUpdate = true;
      }
      // Légèrement plus clair/froid pour se fondre dans l'éclairage galerie
      marble.color.lerp(new THREE.Color('#f4f4f1'), 0.25);
      obj.material = marble;
    });
    return clone;
  }, [scene, maxAnisotropy]);

  const frame = useMemo(() => {
    const bounds = computeBounds(statue);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    bounds.getSize(size);
    bounds.getCenter(center);

    const plinthTop = STATUE.floorY + STATUE.plinthHeight;
    const scale = (STATUE.topY - plinthTop) / Math.max(size.y, 0.001);
    return {
      scale,
      position: new THREE.Vector3(
        -center.x * scale,
        plinthTop - bounds.min.y * scale,
        -center.z * scale
      ),
    };
  }, [statue]);

  const ringMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uBass: { value: 0 },
          uBeat: { value: 0 },
          uColor: { value: new THREE.Color(FLOCK_COLORS.ring) },
        },
        vertexShader: RING_VERTEX,
        fragmentShader: RING_FRAGMENT,
      }),
    []
  );

  useEffect(() => {
    gl.shadowMap.needsUpdate = true;
  }, [gl, statue, frame]);

  useEffect(
    () => () => {
      ringMaterial.dispose();
      statue.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m.dispose());
      });
    },
    [statue, ringMaterial]
  );

  useFrame((state) => {
    const audio = audioSampleRef.current;
    ringMaterial.uniforms.uTime.value = state.clock.elapsedTime;
    ringMaterial.uniforms.uBass.value = audio.bass;
    ringMaterial.uniforms.uBeat.value = audio.beatPulse;

    if (haloLightRef.current) {
      haloLightRef.current.intensity = 1.6 + audio.bass * 3.8 + audio.beatPulse * 2.5;
    }
  });

  return (
    <group>
      {/* Sol qui reçoit les ombres portées des oiseaux et de la statue */}
      <mesh position={[0, STATUE.floorY, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[48, 48]} />
        <shadowMaterial transparent opacity={0.18} color="#4e5d75" />
      </mesh>

      {/* Groupe centré sur la statue */}
      <group position={[STATUE.x, 0, STATUE.z]}>
        {/* Socle cylindrique minimaliste */}
        <mesh position={[0, STATUE.floorY + STATUE.plinthHeight / 2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[STATUE.plinthRadius, STATUE.plinthRadius * 1.04, STATUE.plinthHeight, 64]} />
          <meshStandardMaterial color="#e5e9f0" roughness={0.55} metalness={0.02} />
        </mesh>

        {/* Anneau d'ondes acoustiques sur le sol autour du socle */}
        <mesh
          position={[0, STATUE.floorY + 0.004, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          material={ringMaterial}
          renderOrder={2}
        >
          <planeGeometry args={[10.5, 10.5]} />
        </mesh>

        {/* Lumière d'ambiance qui respire avec les basses */}
        <pointLight
          ref={haloLightRef}
          position={[0, STATUE.topY + 0.6, 0.8]}
          color="#fff4e0"
          intensity={1.6}
          distance={7}
          decay={2}
        />

        <group position={frame.position} scale={frame.scale}>
          <primitive object={statue} dispose={null} />
        </group>
      </group>
    </group>
  );
};

useGLTF.preload(STATUE.modelUrl);
