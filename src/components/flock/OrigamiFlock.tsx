import React, { useEffect, useMemo, useRef } from 'react';
import { useGLTF, useTexture } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { FLIGHT, FLOCK_COLORS, HEAD, INK, ROOM, STATUE } from './flockConfig';
import { AudioSample } from './audioBands';

interface OrigamiFlockProps {
  count: number;
  audioSampleRef: React.MutableRefObject<AudioSample>;
  pointerWorldRef: React.MutableRefObject<THREE.Vector3>;
  pointerActiveRef: React.MutableRefObject<boolean>;
  pulseRef: React.MutableRefObject<{ origin: THREE.Vector3; strength: number }>;
  /** Clarté de l'esprit, mise à jour ici selon la dispersion de la nuée (voir INK) */
  clarityRef: React.MutableRefObject<number>;
  reducedMotion: boolean;
}

// Mouette en origami de carlcapu9 (Sketchfab, CC BY 4.0), allégée : 1 134 triangles au lieu de 5 733,
// un seul maillage, ailes le long de X, tête vers +Z, demi-envergure 0,185.
const SEAGULL_URL = '/models/flock/origami-seagull.glb';

/**
 * Prépare la mouette pour la nuée :
 * - triangles « dépliés » (non indexés) : chaque face a sa propre normale, d'où le rendu facetté du papier plié ;
 * - attribut `aWing` : 0 sur le corps, jusqu'à 1 au bout des ailes, pour que seules les ailes battent ;
 * - coordonnées de texture projetées du dessus, pour poser la texture papier.
 */
const prepareSeagullGeometry = (source: THREE.BufferGeometry) => {
  const geometry = (source.index ? source.toNonIndexed() : source.clone()) as THREE.BufferGeometry;
  geometry.deleteAttribute('normal');
  const position = geometry.attributes.position;
  const wings = new Float32Array(position.count);
  const uvs = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    // Le corps fait environ 2 cm de large : la flexion commence juste après, et culmine en bout d'aile
    wings[i] = THREE.MathUtils.smoothstep(Math.abs(x), 0.02, 0.185);
    // ≈ une feuille de papier par oiseau : les plis de la texture se voient bien sur chaque aile
    uvs[i * 2] = x * 3.2 + 0.5;
    uvs[i * 2 + 1] = position.getZ(i) * 3.2 + 0.5;
  }
  geometry.setAttribute('aWing', new THREE.BufferAttribute(wings, 1));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
};

/**
 * Forme de la nuée : un vortex, spirale serrée et rapide autour de la statue.
 */
const VORTEX_SHAPE = { radius: 0.72, speed: 1.7, spread: 0.6, turns: 1.6 } as const;

const smooth01 = (t: number) => t * t * (3 - 2 * t);

export const OrigamiFlock: React.FC<OrigamiFlockProps> = ({
  count,
  audioSampleRef,
  pulseRef,
  clarityRef,
  reducedMotion,
}) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const { gl } = useThree();
  const { scene: seagull } = useGLTF(SEAGULL_URL);

  const paperTex = useTexture({
    map: '/textures/flock/paper-color.jpg',
    normalMap: '/textures/flock/paper-normal.jpg',
    roughnessMap: '/textures/flock/paper-roughness.jpg',
  });

  useEffect(() => {
    paperTex.map.colorSpace = THREE.SRGBColorSpace;
    paperTex.normalMap.colorSpace = THREE.NoColorSpace;
    paperTex.roughnessMap.colorSpace = THREE.NoColorSpace;
    Object.values(paperTex).forEach((tex) => {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.needsUpdate = true;
    });
  }, [paperTex]);

  // Uniformes partagés avec le vertex shader sans recréer le matériau
  const shaderUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uFlapClock: { value: 0 }, // phase des ailes, accumulée image par image (voir useFrame)
      uFlapAmp: { value: 0.7 },
    }),
    []
  );

  /**
   * Place de chaque oiseau dans le ruban, tirée une fois :
   * - `offset` : sa position le long de la spirale (répartis sur tout le trajet, avec un peu de désordre) ;
   * - `lane` / `lift` : son écart latéral et vertical dans l'épaisseur du ruban ;
   * - `scale` : sa taille ; `phase` : son rythme de battement ; `pace` : sa vitesse ;
   * - `disp` : décalage temporaire (curseur, clic) qui revient doucement à zéro.
   */
  const birds = useMemo(() => {
    const offset = new Float32Array(count);
    const lane = new Float32Array(count);
    const lift = new Float32Array(count);
    const wobble = new Float32Array(count);
    const scales = new Float32Array(count);
    const phase = new Float32Array(count);
    const pace = new Float32Array(count);
    const disp = new Float32Array(count * 3);
    const dvel = new Float32Array(count * 3); // vitesse de l'écart : l'oiseau s'enfuit puis revient (ressort)
    const fear = new Float32Array(count); // 1 = vient d'être effrayé, redescend vers 0
    const alarm = new Float32Array(count).fill(-1); // compte à rebours avant d'être effrayé par un voisin
    for (let i = 0; i < count; i += 1) {
      offset[i] = (i + Math.random() * 0.7) / count;
      lane[i] = (Math.random() - 0.5) * 2;
      lift[i] = (Math.random() - 0.5) * 2;
      wobble[i] = Math.random() * Math.PI * 2;
      scales[i] = THREE.MathUtils.lerp(FLIGHT.scaleMin, FLIGHT.scaleMax, Math.random());
      phase[i] = Math.random() * Math.PI * 2;
      pace[i] = 0.88 + Math.random() * 0.24; // chacun sa vitesse : certains en doublent d'autres
    }
    return { offset, lane, lift, wobble, scales, phase, pace, disp, dvel, fear, alarm };
  }, [count]);

  // Géométrie + attribut d'instance `aPhase` pour décaler le battement de chaque oiseau
  const geometry = useMemo(() => {
    let source: THREE.BufferGeometry | null = null;
    seagull.traverse((obj) => {
      if (!source && obj instanceof THREE.Mesh) source = obj.geometry;
    });
    const geo = prepareSeagullGeometry(source ?? new THREE.BufferGeometry());
    geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(birds.phase, 1));
    // Peur de chaque oiseau, envoyée au shader à chaque image (64 nombres : coût négligeable)
    const fearAttr = new THREE.InstancedBufferAttribute(birds.fear, 1);
    fearAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aFear', fearAttr);
    return geo;
  }, [birds, seagull]);

  const material = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      color: FLOCK_COLORS.paper, // corbeaux noirs
      map: paperTex.map,
      normalMap: paperTex.normalMap,
      normalScale: new THREE.Vector2(1.3, 1.3), // plis du papier froissé bien marqués
      roughnessMap: paperTex.roughnessMap,
      roughness: 0.5, // plumage de corbeau : satiné, il accroche la lumière
      metalness: 0.1,
      side: THREE.DoubleSide,
    });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = shaderUniforms.uTime;
      shader.uniforms.uFlapClock = shaderUniforms.uFlapClock;
      shader.uniforms.uFlapAmp = shaderUniforms.uFlapAmp;
      shader.uniforms.uSheen = { value: new THREE.Color(FLOCK_COLORS.crowSheen) };
      // Reflet de corbeau : sur les faces vues en biais (bords des ailes), un éclat bleu-violet froid,
      // comme les plumes noires irisées ; le reste de l'oiseau reste d'un noir profond
      shader.fragmentShader = 'uniform vec3 uSheen;\n' + shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
{
  float grazing = 1.0 - abs(dot(normal, normalize(vViewPosition)));
  totalEmissiveRadiance += uSheen * pow(grazing, 3.0) * 0.55;
}`
      );
      // Texture papier (Paper003) : sa couleur varie très peu (223 ± 3 sur 255), on renforce ses nuances
      // pour que le grain et les marques du papier se lisent, autour d'un blanc cassé
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
#ifdef USE_MAP
{
  float paper = sampledDiffuseColor.r;
  diffuseColor.rgb *= clamp(0.93 + (paper - 0.74) * 3.0, 0.7, 1.08) / max(paper, 0.05);
}
#endif`
      );
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
attribute float aWing;
attribute float aPhase;
attribute float aFear;
uniform float uTime;
uniform float uFlapClock;
uniform float uFlapAmp;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
{
  // Battement de corbeau (vol lourd et menaçant, peu de vol plané) :
  // - « flap » : séries de battements (1) puis vol plané (0), chacun à son rythme (aPhase) ;
  // - les bouts d'ailes suivent avec un léger retard (lag) : l'aile ondule au lieu de pivoter d'un bloc ;
  // - descente rapide et puissante, remontée plus lente (onde « penchée » par le cos) ;
  // - à la remontée, l'aile se replie un peu (bout rapproché du corps) ;
  // - en vol plané, ailes immobiles légèrement relevées en V ;
  // - le corps monte quand les ailes descendent.
  // Un oiseau effrayé (aFear) ne plane plus : il bat des ailes, plus amplement
  float flap = max(smoothstep(-0.6, 0.2, sin(uTime * 0.45 + aPhase * 2.3)), aFear);
  float phase = uFlapClock + aPhase;
  float lagged = phase - aWing * 0.9;
  float stroke = sin(lagged + 0.45 * cos(lagged));
  float rising = max(0.0, cos(lagged));
  float angle = aWing * (stroke * uFlapAmp * (1.0 + 0.35 * aFear) * flap + 0.14 * (1.0 - flap) + 0.08);
  transformed.x *= 1.0 - 0.2 * aWing * rising * flap;
  float side = sign(transformed.x);
  float c = cos(angle * side);
  float s = sin(angle * side);
  transformed.xy = vec2(
    transformed.x * c - transformed.y * s,
    transformed.x * s + transformed.y * c
  );
  transformed.y -= 0.012 * sin(phase) * flap;
}`
        );
    };
    mat.customProgramCacheKey = () => 'origami-flock-crow-v1';
    return mat;
  }, [shaderUniforms, paperTex]);


  // Couleurs papier de base + accents audio pré-alloués
  const palette = useMemo(
    () => ({
      paper: new THREE.Color(FLOCK_COLORS.paper),
      accent: new THREE.Color(FLOCK_COLORS.paperAccent),
      peak: new THREE.Color(FLOCK_COLORS.paperPeak),
      work: new THREE.Color(),
    }),
    []
  );

  // Objets temporaires réutilisés à chaque image (aucune allocation dans la boucle)
  const math = useMemo(
    () => ({
      pos: new THREE.Vector3(),
      ahead: new THREE.Vector3(),
      dir: new THREE.Vector3(),
      forward: new THREE.Vector3(0, 0, 1),
      quat: new THREE.Quaternion(),
      rollQuat: new THREE.Quaternion(),
      pitchQuat: new THREE.Quaternion(),
      prevQuat: new THREE.Quaternion(),
      zAxis: new THREE.Vector3(0, 0, 1),
      xAxis: new THREE.Vector3(1, 0, 0),
      scale: new THREE.Vector3(),
      matrix: new THREE.Matrix4(),
    }),
    []
  );

  // Forme de la spirale (vortex)
  const shape = useRef({ ...VORTEX_SHAPE });
  const flapClock = useRef(0);
  // Dernière position du curseur et « présence » : 1 quand il bouge, redescend doucement à 0 quand il s'arrête
  const hover = useRef({ x: 0, y: 0, presence: 0, lastMove: -10 }); // lastMove : instant du dernier mouvement
  // Orientation de chaque oiseau à l'image précédente (lissage des virages)
  const heading = useMemo(() => ({ quats: new Float32Array(count * 4), ready: false }), [count]);
  // Pendant un glisser (rotation de la caméra), la souris bouge mais ne doit pas effrayer la nuée
  const dragging = useRef(false);
  const pointerInside = useRef(false);
  useEffect(() => {
    const dom = gl.domElement;
    const down = () => (dragging.current = true);
    const up = () => (dragging.current = false);
    const enter = () => (pointerInside.current = true);
    const leave = () => (pointerInside.current = false);
    const move = () => (pointerInside.current = true);
    window.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    dom.addEventListener('pointerenter', enter);
    dom.addEventListener('pointerleave', leave);
    dom.addEventListener('pointermove', move, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      dom.removeEventListener('pointerenter', enter);
      dom.removeEventListener('pointerleave', leave);
      dom.removeEventListener('pointermove', move);
    };
  }, [gl]);
  const travel = useRef(0); // avancée commune le long de la spirale (accélère avec la musique)

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    // Le noir des corbeaux est porté par le matériau (color = paper) ; les couleurs par oiseau ne font
    // qu'une légère variation (multipliée par ce noir). Elles sont créées après la première compilation
    // du shader : `material.needsUpdate` le recompile pour qu'il les prenne en compte.
    for (let i = 0; i < count; i += 1) {
      palette.work.setRGB(1, 1, 1).lerp(palette.accent, ((i % 7) / 6) * 0.3);
      mesh.setColorAt(i, palette.work);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    material.needsUpdate = true;
    gl.shadowMap.needsUpdate = true;
  }, [count, gl, palette, material]);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material]
  );

  /**
   * Point de la spirale pour une avancée `s` (0 = naissance au-dessus de la tête, 1 = sortie en haut).
   * - Naissance : au début (`birthSpan`), le centre et le rayon partent de la tête : la pensée en sort
   *   en un point, monte un peu, puis s'élargit en spirale ;
   * - hauteur : elle redescend autour de la statue (`dip`) avant de monter de plus en plus vite vers la lumière ;
   * - angle : `turns` tours autour de la statue ; `lane` / `lift` écartent l'oiseau dans l'épaisseur du ruban.
   */
  const spiralPoint = (
    out: THREE.Vector3,
    s: number,
    lane: number,
    lift: number,
    wob: number,
    time: number,
    radiusBoost: number
  ) => {
    const sh = shape.current;
    // 0 sur la tête → 1 une fois la pensée entrée dans la spirale (démarrage et arrivée en douceur)
    const birth = smooth01(Math.min(1, s / FLIGHT.birthSpan));
    const angle = s * Math.PI * 2 * FLIGHT.turns * sh.turns + time * 0.08;
    const radius =
      ((FLIGHT.radiusMin + (FLIGHT.radiusMax - FLIGHT.radiusMin) * Math.sin(Math.PI * Math.min(1, s * 1.15))) *
        sh.radius *
        radiusBoost +
        lane * FLIGHT.ribbonWidth * sh.spread +
        Math.sin(time * 0.6 + wob) * 0.06) * // ondulation lente propre à chaque oiseau
      birth;
    const y =
      HEAD.y +
      FLIGHT.birthPuff * Math.sin(Math.PI * Math.min(1, s / FLIGHT.birthSpan)) -
      FLIGHT.dip * Math.sin(Math.PI * THREE.MathUtils.clamp((s - 0.08) / 0.55, 0, 1)) +
      (FLIGHT.endY - HEAD.y) * Math.pow(s, 2.2) +
      (lift * FLIGHT.ribbonWidth * 0.6 * sh.spread + Math.sin(time * 0.8 + wob * 1.7) * 0.04) * birth;
    // Le centre glisse de la tête vers l'axe de la spirale (décalé vers la pièce)
    const cx = THREE.MathUtils.lerp(HEAD.x, STATUE.x + FLIGHT.centerOffsetX, birth);
    const cz = THREE.MathUtils.lerp(HEAD.z, STATUE.z + FLIGHT.centerOffsetZ, birth);
    out.set(cx + Math.cos(angle) * radius, y, cz + Math.sin(angle) * radius);
    return out;
  };

  useFrame((state, rawDelta) => {
    const mesh = meshRef.current;
    if (!mesh) return;

    const delta = Math.min(rawDelta, 0.04);
    const time = state.clock.elapsedTime;
    const audio = audioSampleRef.current;
    const sh = shape.current;

    // Battement : plus ample et plus rapide sur les aigus et les temps forts
    shaderUniforms.uTime.value = reducedMotion ? time * 0.25 : time;
    // Battements lents, amples et puissants, comme un corbeau ; un peu plus vifs avec la musique
    // La phase est accumulée (vitesse × durée de l'image) : si la vitesse change avec la musique,
    // les ailes accélèrent en douceur au lieu de sauter d'une position à une autre
    const flapSpeed = reducedMotion ? 4.0 : 11.0 + audio.highs * 4.0 + audio.mids * 1.5; // corbeau : battements lourds et puissants
    flapClock.current += delta * flapSpeed;
    shaderUniforms.uFlapClock.value = flapClock.current;
    shaderUniforms.uFlapAmp.value = reducedMotion ? 0.3 : 0.85 + audio.highs * 0.15 + audio.beatPulse * 0.1;
    const wingTime = shaderUniforms.uTime.value;

    const speed = (reducedMotion ? 0.2 : 1 + audio.mids * 0.6 + audio.beatPulse * 0.3) * sh.speed;
    travel.current += (delta * speed) / FLIGHT.loopSeconds;
    const radiusBoost = 1 + audio.bass * 0.18 + audio.beatPulse * 0.1;

    // Survol : les oiseaux proches du curseur s'en écartent (répulsion 360° le long du rayon caméra → curseur).
    const h = hover.current;
    if (dragging.current || !pointerInside.current) {
      h.presence = Math.max(0, h.presence - delta * 6);
    } else if (Math.abs(state.pointer.x - h.x) + Math.abs(state.pointer.y - h.y) > 0.0015) {
      h.presence = 1;
      h.lastMove = time;
    } else {
      // Garde une présence modérée même curseur immobile pour dévier les oiseaux qui passent dessus
      h.presence = Math.max(0.55, h.presence - delta * 0.6);
    }
    h.x = state.pointer.x;
    h.y = state.pointer.y;
    if (h.presence > 0) state.raycaster.setFromCamera(state.pointer, state.camera);
    const ray = state.raycaster.ray;

    const pulse = pulseRef.current;
    const clicked = pulse.strength > 0.95;
    if (clicked) pulse.strength = 0.9; // un clic = une seule bouffée
    if (pulse.strength > 0.02) pulse.strength = Math.max(0, pulse.strength - delta * 1.6);

    const { offset, lane, lift, wobble, scales, phase, pace, disp, dvel, fear, alarm } = birds;
    const turnK = 1 - Math.exp(-delta * 7); // vitesse à laquelle un oiseau tourne vers sa nouvelle direction

    /** Effraie l'oiseau i : il part dans une direction au hasard, loin de la menace et plutôt vers le haut. */
    const scare = (i: number, awayX: number, awayY: number, awayZ: number, strength: number) => {
      const i3 = i * 3;
      const rx = Math.random() * 2 - 1;
      const ry = Math.random() * 1.6 - 0.3;
      const rz = Math.random() * 2 - 1;
      const sp = (3.2 + Math.random() * 2.6) * strength;
      const len = Math.hypot(rx + awayX, ry + awayY + 0.5, rz + awayZ) || 1;
      dvel[i3] += ((rx + awayX) / len) * sp;
      dvel[i3 + 1] += ((ry + awayY + 0.5) / len) * sp;
      dvel[i3 + 2] += ((rz + awayZ) / len) * sp;
      fear[i] = Math.max(fear[i], strength);
      // La frayeur se propage aux voisins dans le ruban, avec un petit retard : la nuée « éclate »
      for (const j of [i - 2, i - 1, i + 1, i + 2]) {
        const n = (j + count) % count;
        if (fear[n] < 0.3 && alarm[n] < 0) alarm[n] = 0.08 + Math.random() * 0.18;
      }
    };
    let scatterSum = 0; // somme des écarts des oiseaux hors du ruban (mesure de la dispersion)
    for (let i = 0; i < count; i += 1) {
      const s = (offset[i] + travel.current * pace[i]) % 1;
      // Même rythme battement / plané que dans le shader : l'oiseau prend un peu d'altitude
      // quand il bat des ailes et en perd en plané, en levant légèrement le bec en montée
      const flap = THREE.MathUtils.smoothstep(Math.sin(wingTime * 0.45 + phase[i] * 2.3), -0.6, 0.2);
      const climb = (flap - 0.5) * 0.12;
      spiralPoint(math.pos, s, lane[i], lift[i], wobble[i], time, radiusBoost);
      // Un point un peu plus loin sur la trajectoire donne la direction de vol
      spiralPoint(math.ahead, Math.min(s + 0.004, 0.9999), lane[i], lift[i], wobble[i], time + 0.05, radiusBoost);

      // --- Répulsion au survol : l'oiseau s'écarte du curseur puis revient dans le ruban par ressort
      const i3 = i * 3;
      const bx = math.pos.x + disp[i3];
      const by = math.pos.y + disp[i3 + 1];
      const bz = math.pos.z + disp[i3 + 2];
      if (h.presence > 0.02 && s > FLIGHT.birthSpan * 0.4 && s < 0.96) {
        math.pos.set(bx, by, bz); // (variable temporaire, remise en place juste après)
        const d = ray.distanceToPoint(math.pos);
        if (d < FLIGHT.pointerRadius) {
          ray.closestPointToPoint(math.pos, math.dir);
          let awayX = bx - math.dir.x;
          let awayY = by - math.dir.y;
          let awayZ = bz - math.dir.z;
          let al = Math.hypot(awayX, awayY, awayZ);
          if (al < 0.05) {
            awayX = bx - STATUE.x;
            awayY = 0.6;
            awayZ = bz - STATUE.z;
            al = Math.hypot(awayX, awayY, awayZ) || 1;
          }
          const nx = awayX / al;
          const ny = awayY / al;
          const nz = awayZ / al;
          const falloff = 1 - d / FLIGHT.pointerRadius;
          const push = falloff * falloff * h.presence * 24 * delta;
          dvel[i3] += nx * push;
          dvel[i3 + 1] += (ny + 0.35) * push;
          dvel[i3 + 2] += nz * push;
          fear[i] = Math.max(fear[i], falloff * 0.85 * h.presence);
          if (d < 0.9 && h.presence > 0.78 && fear[i] < 0.55) {
            scare(i, nx, ny, nz, 0.72 * falloff);
          }
        }
        spiralPoint(math.pos, s, lane[i], lift[i], wobble[i], time, radiusBoost);
      }
      // Un clic souffle les oiseaux autour du point cliqué
      if (clicked) {
        const dx = bx - pulse.origin.x;
        const dy = by - pulse.origin.y;
        const dz = bz - pulse.origin.z;
        const d = Math.hypot(dx, dy, dz) || 0.001;
        if (d < 3.5) scare(i, (dx / d) * 1.5, (dy / d) * 1.5, (dz / d) * 1.5, 1 - d / 5);
      }
      // Voisin effrayé : l'alarme se déclenche après son petit retard
      if (alarm[i] >= 0) {
        alarm[i] -= delta;
        if (alarm[i] < 0) scare(i, 0, 0, 0, 0.7);
      }
      // Ressort amorti : l'écart revient vers 0 (retour dans le ruban) en oscillant à peine ;
      // tant qu'il a peur, l'oiseau zigzague un peu (petites accélérations au hasard)
      // (oscillation douce et continue, pas de secousses au hasard : le vol reste fluide)
      const weave = fear[i] * 2.2 * delta;
      dvel[i3] += (-2.1 * disp[i3] - 1.7 * dvel[i3]) * delta + Math.sin(time * 3.1 + wobble[i] * 5) * weave;
      dvel[i3 + 1] += (-2.1 * disp[i3 + 1] - 1.7 * dvel[i3 + 1]) * delta + Math.sin(time * 2.3 + wobble[i] * 3) * weave * 0.5;
      dvel[i3 + 2] += (-2.1 * disp[i3 + 2] - 1.7 * dvel[i3 + 2]) * delta + Math.cos(time * 2.7 + wobble[i] * 4) * weave;
      disp[i3] += dvel[i3] * delta;
      disp[i3 + 1] += dvel[i3 + 1] * delta;
      disp[i3 + 2] += dvel[i3 + 2] * delta;
      fear[i] = Math.max(0, fear[i] - delta * 0.5);
      scatterSum += Math.hypot(disp[i3], disp[i3 + 1], disp[i3 + 2]);

      // Vitesse le long de la spirale (pour orienter l'oiseau dans sa vraie direction de vol)
      const pathScale = (speed * pace[i]) / (0.004 * FLIGHT.loopSeconds);
      math.dir.subVectors(math.ahead, math.pos).multiplyScalar(pathScale);
      math.dir.x += dvel[i3];
      math.dir.y += dvel[i3 + 1];
      math.dir.z += dvel[i3 + 2];

      math.pos.x += disp[i3];
      math.pos.y += disp[i3 + 1];
      math.pos.z += disp[i3 + 2];
      math.pos.y += climb;
      // Garde-fou : un oiseau ne traverse jamais les deux murs de l'angle
      math.pos.x = Math.max(math.pos.x, ROOM.cornerX + 0.3);
      math.pos.z = Math.max(math.pos.z, ROOM.backZ + 0.3);

      // Orientation dans le sens du vol réel (trajectoire + fuite), inclinée vers l'intérieur du virage
      if (math.dir.lengthSq() < 1e-6) math.dir.set(0, 0, 1);
      math.dir.normalize();
      math.quat.setFromUnitVectors(math.forward, math.dir);
      math.rollQuat.setFromAxisAngle(math.zAxis, -0.38 * sh.radius + Math.sin(time * 0.5 + wobble[i]) * 0.05);
      math.quat.multiply(math.rollQuat);
      math.pitchQuat.setFromAxisAngle(math.xAxis, -(flap - 0.4) * 0.12);
      math.quat.multiply(math.pitchQuat);

      // Naissance : la pensée sort de la tête minuscule, ailes repliées, grandit puis déplie ses ailes ;
      // elle se replie à nouveau en sortant par le haut
      const grow = smooth01(Math.min(1, s / (FLIGHT.birthSpan * 0.7))) * smooth01(Math.min(1, (1 - s) / 0.06));
      const unfold = 0.2 + 0.8 * smooth01(Math.min(1, s / FLIGHT.birthSpan)); // envergure (axe X = ailes)
      const sc = scales[i] * grow * (1 + audio.beatPulse * 0.1);
      math.scale.set(sc * unfold, sc, sc);
      // Lissage : on tourne progressivement de l'orientation précédente vers la nouvelle (slerp)
      const q = i * 4;
      if (heading.ready) {
        math.prevQuat.set(heading.quats[q], heading.quats[q + 1], heading.quats[q + 2], heading.quats[q + 3]);
        math.quat.copy(math.prevQuat.slerp(math.quat, turnK));
      }
      heading.quats[q] = math.quat.x;
      heading.quats[q + 1] = math.quat.y;
      heading.quats[q + 2] = math.quat.z;
      heading.quats[q + 3] = math.quat.w;
      math.matrix.compose(math.pos, math.quat, math.scale);
      mesh.setMatrixAt(i, math.matrix);

      // Teinte papier qui capte un reflet doré / bleuté sur les pics audio
      if (audio.isLive && i % 3 === 0) {
        const sparkle = Math.max(0, Math.sin(wobble[i] + time * 4.0)) * audio.highs;
        palette.work
          .copy(palette.paper)
          .lerp(palette.accent, ((i % 5) / 4) * 0.25 + audio.mids * 0.18)
          .lerp(palette.peak, Math.min(1, sparkle * 0.85 + audio.beatPulse * 0.35));
        mesh.setColorAt(i, palette.work);
      }
    }

    // --- Influence sur la statue : écarter activement la nuée lave l'encre ; dès qu'on arrête,
    // les pensées noires reprennent le dessus et la statue redevient noire en INK.returnRate⁻¹ secondes.
    // « Activement » = le curseur bouge (ou vient de bouger) au-dessus de la scène, ou un clic récent.
    // Sans ça, un curseur immobile (qui dévie encore les oiseaux qui passent) gardait la statue blanche.
    const scattering =
      (!dragging.current && pointerInside.current && time - h.lastMove < 0.35) || pulse.strength > 0.3;
    const scattered = Math.min(1, scatterSum / count / INK.scatterDistance);
    const change = scattering
      ? scattered * INK.cleanRate - (1 - scattered) * INK.returnRate
      : -INK.returnRate;
    clarityRef.current = THREE.MathUtils.clamp(clarityRef.current + change * delta, 0, 1);

    heading.ready = true;
    mesh.instanceMatrix.needsUpdate = true;
    (geometry.attributes.aFear as THREE.InstancedBufferAttribute).needsUpdate = true;
    if (audio.isLive && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[geometry, material, count]} castShadow receiveShadow frustumCulled={false} />
  );
};

useGLTF.preload(SEAGULL_URL);
