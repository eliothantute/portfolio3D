import React, { useEffect, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { createPolishedMarble, injectMarbleDry } from '../aquarium/marble';
import { CAUSTIC_GLSL } from '../aquarium/water';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { AudioSample } from './audioBands';
import { COOL_WHITE, INK, ROOM, STATUE } from './flockConfig';

/**
 * Orientation : la statue tourne le dos à l'angle des deux murs et regarde vers la pièce (image de référence).
 * Un angle autour de l'axe vertical se mesure ici avec atan2(x, z) (0 = regarde vers +z, la caméra de départ).
 * - MODEL_FACING : direction du regard du modèle tel qu'il est livré (vers l'avant gauche) ;
 * - AWAY_FROM_CORNER : direction qui part de l'angle et passe par la statue.
 * La rotation à appliquer est la différence des deux.
 */
const MODEL_FACING = -0.5; // mesuré en comparant deux rendus à des rotations connues
const AWAY_FROM_CORNER = Math.atan2(STATUE.x - ROOM.cornerX, STATUE.z - ROOM.backZ);
const STATUE_YAW = AWAY_FROM_CORNER - MODEL_FACING;
import { PlinthContactShading } from './ContactShading';

interface FlockStatueProps {
  audioSampleRef: React.MutableRefObject<AudioSample>;
  /** 0 = recouverte d'encre noire, 1 = marbre blanc lumineux (calculé par la nuée) */
  clarityRef: React.MutableRefObject<number>;
}

/** Uniformes de l'encre, partagés par tous les morceaux de la statue */
type InkUniforms = { uInk: { value: number }; uGlow: { value: number } };

const toGlsl = (n: number) => n.toFixed(3);
const inkRgb = new THREE.Color(INK.color);
const sheenRgb = new THREE.Color(INK.sheen);

/**
 * Encre noire brillante (pensées sombres) :
 * - un « niveau » d'encre monte des pieds jusqu'à la tête quand uInk passe de 0 à 1 ;
 *   quand l'esprit s'éclaircit, l'encre s'écoule vers le bas et la tête redevient blanche en premier ;
 * - le bord n'est pas une ligne droite : un bruit étiré verticalement dessine des coulures, un autre des taches ;
 * - là où il y a de l'encre : couleur presque noire, surface lisse et vernis miroir (aspect liquide) ;
 * - uGlow : légère lueur propre du marbre blanc quand l'esprit est clair.
 */
const INK_VERTEX = `#include <project_vertex>
vInkWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`;

const INK_FRAGMENT_HEADER = `varying vec3 vInkWorld;
uniform float uInk;
uniform float uGlow;
float inkHash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float inkNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(inkHash(i), inkHash(i + vec3(1, 0, 0)), f.x), mix(inkHash(i + vec3(0, 1, 0)), inkHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(inkHash(i + vec3(0, 0, 1)), inkHash(i + vec3(1, 0, 1)), f.x), mix(inkHash(i + vec3(0, 1, 1)), inkHash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z
  );
}
`;

const INK_COLOR_GLSL = `#include <color_fragment>
// Hauteur sur la statue : 0 au pied (dessus du socle), 1 au sommet de la tête
float inkHeight = clamp((vInkWorld.y - ${toGlsl(STATUE.floorY + STATUE.plinthHeight)}) / ${toGlsl(STATUE.topY - STATUE.floorY - STATUE.plinthHeight)}, 0.0, 1.0);
float inkDrip = inkNoise(vec3(vInkWorld.x * 11.0, vInkWorld.y * 1.3, vInkWorld.z * 11.0)); // coulures verticales
float inkBlot = inkNoise(vInkWorld * 4.0); // taches irrégulières
float inkLevel = uInk * 1.55 - 0.28; // assez large pour couvrir/découvrir entièrement malgré le bruit
float inkMask = smoothstep(inkLevel + 0.025, inkLevel - 0.025, inkHeight + (inkDrip - 0.5) * 0.35 + (inkBlot - 0.5) * 0.15);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${toGlsl(inkRgb.r)}, ${toGlsl(inkRgb.g)}, ${toGlsl(inkRgb.b)}), inkMask);`;

const INK_ROUGHNESS_GLSL = `#include <roughnessmap_fragment>
// Base un peu moins lisse que le vernis : les reflets des lumières s'étalent sur les courbes (muscles, plis)
// et dessinent les volumes ; le vernis par-dessus garde l'éclat miroir du liquide
roughnessFactor = mix(roughnessFactor, 0.24, inkMask);`;

/**
 * Relief renforcé sous l'encre : sur du noir, seuls les reflets montrent la forme. On amplifie l'écart
 * entre la normale sculptée (normal map) et la normale lisse du maillage pour que chaque détail capte la lumière.
 */
const INK_RELIEF_GLSL = `#include <clearcoat_normal_fragment_begin>
normal = normalize(mix(normal, normal + (normal - nonPerturbedNormal) * 1.4, inkMask));`;

const INK_CLEARCOAT_GLSL = `#include <lights_physical_fragment>
#ifdef USE_CLEARCOAT
material.clearcoat = mix(material.clearcoat, 1.0, inkMask); // vernis miroir : reflets nets sur l'encre
material.clearcoatRoughness = mix(material.clearcoatRoughness, 0.03, inkMask);
#endif`;

const INK_GLOW_GLSL = `#include <emissivemap_fragment>
totalEmissiveRadiance += vec3(0.86, 0.91, 1.0) * uGlow * (1.0 - inkMask);
{
  // Liseré froid sur l'encre (effet fresnel) : plus la surface est vue de biais, plus elle s'éclaire.
  // Calculé avec la normale sculptée, il suit chaque relief ; l'occlusion du scan l'éteint dans les creux,
  // ce qui garde le contraste entre bosses et cavités.
  float inkFacing = abs(dot(normal, normalize(vViewPosition)));
  float inkRim = pow(1.0 - inkFacing, 2.2);
  float inkCavity = 1.0;
  #ifdef USE_AOMAP
    inkCavity = texture2D(aoMap, vAoMapUv).r;
  #endif
  totalEmissiveRadiance += vec3(${toGlsl(sheenRgb.r)}, ${toGlsl(sheenRgb.g)}, ${toGlsl(sheenRgb.b)}) * (inkRim * 0.55 + 0.04) * inkCavity * inkMask;
}`;

const injectInk = (shader: THREE.WebGLProgramParametersWithUniforms, ink: InkUniforms) => {
  shader.uniforms.uInk = ink.uInk;
  shader.uniforms.uGlow = ink.uGlow;
  shader.vertexShader = 'varying vec3 vInkWorld;\n' + shader.vertexShader.replace('#include <project_vertex>', INK_VERTEX);
  shader.fragmentShader = (INK_FRAGMENT_HEADER + shader.fragmentShader)
    .replace('#include <color_fragment>', INK_COLOR_GLSL)
    .replace('#include <roughnessmap_fragment>', INK_ROUGHNESS_GLSL)
    .replace('#include <clearcoat_normal_fragment_begin>', INK_RELIEF_GLSL)
    .replace('#include <lights_physical_fragment>', INK_CLEARCOAT_GLSL)
    .replace('#include <emissivemap_fragment>', INK_GLOW_GLSL);
};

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

/**
 * Trois rendus de marbre à comparer (temporaire : choisi par l'adresse, ?marbre=poli | aquarium | caustiques) :
 * - poli : shader physique standard de Three.js, poli et luisant (vernis, légère lueur interne) ;
 * - aquarium : le marbre des Trois Grâces (createPolishedMarble + auto-éclairage + éclats scintillants) ;
 * - caustiques : le marbre de l'aquarium + les reflets d'eau ondulants qui dansent sur la pierre.
 */
export type MarbleLook = 'poli' | 'aquarium' | 'caustiques';
const LOOKS: MarbleLook[] = ['poli', 'aquarium', 'caustiques'];
const pickLook = (): MarbleLook => {
  const asked = new URLSearchParams(window.location.search).get('marbre') as MarbleLook | null;
  return asked && LOOKS.includes(asked) ? asked : 'aquarium';
};

/**
 * Relief sculpté adouci et net sur les bords :
 * le relief du scan (normal map) assombrissait la silhouette (liseré sombre) et rendait la surface bosselée.
 * On le garde à 55 %, et on l'efface sur les bords vus de profil (là où la surface « fuit » le regard),
 * pour un contour net et propre. `nonPerturbedNormal` = la normale lisse du maillage, sans relief.
 */
const SHARP_EDGES_GLSL = `#include <normal_fragment_maps>
{
  float facingView = abs(dot(nonPerturbedNormal, normalize(vViewPosition)));
  normal = normalize(mix(nonPerturbedNormal, normal, smoothstep(0.08, 0.45, facingView)));
}`;

const createThinkerMarble = (
  source: THREE.Material,
  look: MarbleLook,
  time: { value: number },
  maxAnisotropy: number,
  ink: InkUniforms
) => {
  const scan = source as THREE.MeshStandardMaterial;
  let material: THREE.MeshPhysicalMaterial;

  if (look === 'poli') {
    // Shader standard : vernis presque miroir sur une pierre polie
    material = new THREE.MeshPhysicalMaterial({
      color: COOL_WHITE,
      normalMap: scan.normalMap,
      aoMap: scan.aoMap,
      roughness: 0.24,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      envMapIntensity: 0.9,
      // très faible lueur interne : la lumière qui pénètre un peu dans le marbre adoucit les bords
      emissive: new THREE.Color('#fff6ec'),
      emissiveIntensity: 0.05,
    });
  } else {
    // Le fini des Trois Grâces (marble.ts), en blanc : la patine bronze du scan est retirée
    material = createPolishedMarble(source);
    material.map = null;
    material.color.set(COOL_WHITE); // même blanc bleuté que le reste de la scène
  }
  material.roughnessMap = null; // brillance uniforme : surface lisse
  material.normalScale.set(0.55, 0.55);
  material.aoMapIntensity = 1;

  [material.normalMap, material.aoMap].forEach((tex) => {
    if (!tex || tex.anisotropy >= maxAnisotropy) return;
    tex.anisotropy = maxAnisotropy;
    tex.needsUpdate = true;
  });

  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', SHARP_EDGES_GLSL);
    injectInk(shader, ink);
    if (look === 'poli') return;
    injectMarbleDry(shader, time);
    // Auto-éclairage du marbre réduit (35 % → 15 %) : sinon il éclaircit les ombres de la statue
    shader.fragmentShader = shader.fragmentShader.replace('diffuseColor.rgb * 0.35', 'diffuseColor.rgb * 0.15');
    if (look !== 'caustiques') return;
    // Caustiques de l'aquarium : la lumière « traversée par l'eau » ondule sur la pierre,
    // plus fort sur les surfaces tournées vers le haut, et seulement là où la lumière directe arrive
    shader.vertexShader =
      'varying float vCausticUp;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
vCausticUp = normalize(mat3(modelMatrix) * objectNormal).y;`
      );
    shader.fragmentShader = ('varying float vCausticUp;\n' + CAUSTIC_GLSL + shader.fragmentShader).replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
{
  vec2 cp = vWaterWorld.xz * 1.9 + vWaterWorld.y * vec2(0.22, 0.12);
  float c = causticLayer(cp, uWaterTime * 0.9) * 0.65 + causticLayer(cp * 1.7 + 3.1, uWaterTime * 1.25) * 0.45;
  float caustic = c * (0.3 + 0.7 * max(vCausticUp, 0.0)) * 0.42;
  reflectedLight.directDiffuse *= 1.0 + caustic * 2.2;
  reflectedLight.directSpecular *= 1.0 + caustic * 3.0;
}`
    );
  };
  material.customProgramCacheKey = () => `thinker-marble-${look}-ink-v2`;
  material.needsUpdate = true;
  return material;
};

export const FlockStatue: React.FC<FlockStatueProps> = ({ audioSampleRef, clarityRef }) => {
  const { scene } = useGLTF(STATUE.modelUrl);
  const { gl } = useThree();
  const maxAnisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
  const haloLightRef = useRef<THREE.PointLight>(null);
  const timeUniform = useMemo(() => ({ value: 0 }), []);
  const look = useMemo(pickLook, []);
  // Au départ, la statue est entièrement noire : les pensées sombres l'habitent déjà
  const inkUniforms = useMemo<InkUniforms>(() => ({ uInk: { value: 1 }, uGlow: { value: 0 } }), []);
  const shownClarity = useRef(0); // clarté affichée, lissée pour que l'encre coule sans à-coups
  // Socle : exactement le même matériau que la statue (marbre, éclats, encre), sans les cartes du scan
  // (leurs coordonnées de texture ne correspondent pas à un bloc). L'encre étant calculée selon la hauteur,
  // le socle, plus bas que la statue, noircit en premier et redevient blanc en dernier.
  const plinthMaterial = useMemo(
    () => createThinkerMarble(new THREE.MeshStandardMaterial(), look, timeUniform, maxAnisotropy, inkUniforms),
    [look, timeUniform, maxAnisotropy, inkUniforms]
  );
  useEffect(() => () => plinthMaterial.dispose(), [plinthMaterial]);

  const statue = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.castShadow = true;
      obj.receiveShadow = true;
      // S'assure que uv2 existe si aoMap est présent
      if (!obj.geometry.attributes.uv2 && obj.geometry.attributes.uv) {
        obj.geometry.setAttribute('uv2', obj.geometry.attributes.uv);
      }
      const source = Array.isArray(obj.material) ? obj.material[0] : obj.material;
      obj.material = createThinkerMarble(source, look, timeUniform, maxAnisotropy, inkUniforms);
    });
    return clone;
  }, [scene, look, timeUniform, maxAnisotropy, inkUniforms]);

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

  useEffect(() => {
    gl.shadowMap.needsUpdate = true;
  }, [gl, statue, frame]);

  useEffect(
    () => () => {
      statue.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m.dispose());
      });
    },
    [statue]
  );

  useFrame((state, delta) => {
    const audio = audioSampleRef.current;
    timeUniform.value = state.clock.elapsedTime;

    // Lissage : la clarté affichée rejoint la clarté réelle en ~0,5 s
    shownClarity.current += (clarityRef.current - shownClarity.current) * (1 - Math.exp(-Math.min(delta, 0.1) * 3));
    const clarity = shownClarity.current;
    inkUniforms.uInk.value = 1 - clarity;
    inkUniforms.uGlow.value = clarity * clarity * 0.24; // la lueur blanche éclot une fois l'encre bien lavée

    if (haloLightRef.current) {
      // Esprit sombre : halo faible ; esprit clair : la statue redevient blanche et lumineuse
      haloLightRef.current.intensity = (1.6 + audio.bass * 3.8 + audio.beatPulse * 2.5) * (0.3 + 1.45 * clarity);
    }
  });

  return (
    <group>
      {/* Groupe centré sur la statue */}
      <group position={[STATUE.x, 0, STATUE.z]}>
        {/* Socle : bloc de marbre carré, comme sur l'image de référence */}
        <mesh
          position={[0, STATUE.floorY + STATUE.plinthHeight / 2, 0]}
          material={plinthMaterial}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[STATUE.plinthRadius * 2, STATUE.plinthHeight, STATUE.plinthRadius * 1.7]} />
        </mesh>

        {/* Ombre de contact autour du socle */}
        <PlinthContactShading width={STATUE.plinthRadius * 2} depth={STATUE.plinthRadius * 1.7} />

        {/* Lumière d'ambiance qui respire avec les basses */}
        <pointLight
          ref={haloLightRef}
          position={[0, STATUE.topY + 0.6, 0.8]}
          color="#dbe6ff"
          intensity={1.6}
          distance={7}
          decay={2}
        />

        <group position={frame.position} scale={frame.scale} rotation={[0, STATUE_YAW, 0]}>
          <primitive object={statue} dispose={null} />
        </group>
      </group>
    </group>
  );
};

useGLTF.preload(STATUE.modelUrl);
